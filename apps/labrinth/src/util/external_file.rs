use std::collections::HashMap;
use std::time::Duration;

use anyhow::{Context, Result, bail};
use reqwest::header::RANGE;
use reqwest::redirect::Policy;
use serde::{Deserialize, Serialize};
use validator::Validate;

use crate::database::models::version_item::{
    HashBuilder, VersionFileBuilder,
};
use crate::env::ENV;
use crate::models::projects::{FileSource, FileType};
use crate::util::http::HTTP_CLIENT;

const MAX_EXTERNAL_FILE_SIZE: u32 = 500 * 1024 * 1024;
const EXTERNAL_FILE_TIMEOUT: Duration = Duration::from_secs(15);

/// A version file hosted outside our CDN.
#[derive(Debug, Clone, Serialize, Deserialize, Validate, utoipa::ToSchema)]
pub struct ExternalVersionFile {
    #[validate(length(min = 1, max = 256))]
    pub filename: String,
    pub url: String,
    pub size: u32,
    /// Hashes keyed by algorithm. `sha1` is required; `sha512` is optional.
    pub hashes: HashMap<String, String>,
    #[serde(default)]
    pub primary: bool,
    #[serde(default)]
    pub file_type: Option<FileType>,
}

pub async fn validate_external_file(
    file: &ExternalVersionFile,
) -> Result<VersionFileBuilder> {
    if !path_util::is_safe_file_name(&file.filename) {
        bail!("external file name `{}` is not a safe file name", file.filename);
    }
    if file.size == 0 || file.size > MAX_EXTERNAL_FILE_SIZE {
        bail!("external file size must be between 1 byte and 500MiB");
    }

    let url = url::Url::parse(&file.url)
        .with_context(|| format!("invalid external file URL `{}`", file.url))?;
    if url.scheme() != "https" {
        bail!("external file URL must use https");
    }
    if !url.username().is_empty() || url.password().is_some() {
        bail!("external file URL must not include credentials");
    }
    if url.port().is_some() {
        bail!("external file URL must not include an explicit port");
    }
    if url.fragment().is_some() {
        bail!("external file URL must not include a fragment");
    }

    let domain = url
        .domain()
        .map(str::to_ascii_lowercase)
        .context("external file URL must use a hostname")?;
    if !ENV
        .EXTERNAL_FILE_DOMAINS
        .iter()
        .any(|allowed| allowed.eq_ignore_ascii_case(&domain))
    {
        bail!("external file URL domain `{domain}` is not allowed");
    }

    validate_hashes(&file.hashes)?;
    verify_remote_size(&url, file.size).await?;

    let source = if domain.ends_with("modrinth.com") {
        FileSource::Modrinth
    } else if domain.ends_with("forgecdn.net") {
        FileSource::Curseforge
    } else {
        FileSource::External
    };

    Ok(VersionFileBuilder {
        url: url.to_string(),
        filename: file.filename.clone(),
        hashes: build_hashes(&file.hashes),
        primary: file.primary,
        size: file.size,
        file_type: file.file_type,
        source,
    })
}

fn validate_hashes(hashes: &HashMap<String, String>) -> Result<()> {
    let Some(sha1) = hashes.get("sha1") else {
        bail!("external files must include a `sha1` hash");
    };
    if sha1.len() != 40 || !sha1.chars().all(|c| c.is_ascii_hexdigit()) {
        bail!("external file `sha1` must be a 40 character hex string");
    }

    if let Some(sha512) = hashes.get("sha512") {
        if sha512.len() != 128
            || !sha512.chars().all(|c| c.is_ascii_hexdigit())
        {
            bail!("external file `sha512` must be a 128 character hex string");
        }
    }

    if let Some(algorithm) = hashes
        .keys()
        .find(|algorithm| !matches!(algorithm.as_str(), "sha1" | "sha512"))
    {
        bail!("unsupported external file hash algorithm `{algorithm}`");
    }

    Ok(())
}

fn build_hashes(hashes: &HashMap<String, String>) -> Vec<HashBuilder> {
    let mut values = Vec::with_capacity(hashes.len());
    if let Some(sha1) = hashes.get("sha1") {
        values.push(HashBuilder {
            algorithm: "sha1".to_string(),
            hash: sha1.as_bytes().to_vec(),
        });
    }
    if let Some(sha512) = hashes.get("sha512") {
        values.push(HashBuilder {
            algorithm: "sha512".to_string(),
            hash: sha512.as_bytes().to_vec(),
        });
    }
    values
}

async fn verify_remote_size(url: &url::Url, expected_size: u32) -> Result<()> {
    let response = HTTP_CLIENT
        .head(url.clone())
        .redirect(Policy::none())
        .timeout(EXTERNAL_FILE_TIMEOUT)
        .send()
        .await
        .with_context(|| format!("requesting external file metadata for `{url}`"))?;

    if matches!(
        response.status(),
        reqwest::StatusCode::METHOD_NOT_ALLOWED
            | reqwest::StatusCode::NOT_IMPLEMENTED
    ) {
        return verify_remote_size_with_range(url, expected_size).await;
    }

    if !response.status().is_success() {
        bail!(
            "external file URL returned HTTP status {}",
            response.status()
        );
    }

    if let Some(content_length) = response
        .headers()
        .get(reqwest::header::CONTENT_LENGTH)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.parse::<u64>().ok())
        && content_length != u64::from(expected_size)
    {
        bail!(
            "external file size mismatch: expected {expected_size}, got {content_length}"
        );
    }

    Ok(())
}

async fn verify_remote_size_with_range(
    url: &url::Url,
    expected_size: u32,
) -> Result<()> {
    let response = HTTP_CLIENT
        .get(url.clone())
        .redirect(Policy::none())
        .header(RANGE, "bytes=0-0")
        .timeout(EXTERNAL_FILE_TIMEOUT)
        .send()
        .await
        .with_context(|| format!("requesting external file metadata for `{url}`"))?;

    if !response.status().is_success() {
        bail!(
            "external file URL returned HTTP status {}",
            response.status()
        );
    }

    if let Some(content_range) = response
        .headers()
        .get(reqwest::header::CONTENT_RANGE)
        .and_then(|value| value.to_str().ok())
        && let Some(total) = content_range.rsplit('/').next()
        && let Ok(total) = total.parse::<u64>()
        && total != u64::from(expected_size)
    {
        bail!(
            "external file size mismatch: expected {expected_size}, got {total}"
        );
    }

    Ok(())
}
