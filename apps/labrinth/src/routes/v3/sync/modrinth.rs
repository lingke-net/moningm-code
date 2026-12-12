use std::collections::HashMap;

use crate::env::ENV;
use crate::routes::ApiError;
use crate::util::error::{ApiContext as _, Context as _};
use crate::util::http::HTTP_CLIENT;
use crate::util::sync_crypto::decrypt_sync_token;
use anyhow::anyhow;
use chrono::{DateTime, Utc};
use reqwest::header::AUTHORIZATION;
use serde::{Deserialize, Serialize};

use super::SyncAccount;

#[derive(Debug, Deserialize)]
pub struct TokenResponse {
    pub access_token: String,
    pub expires_in: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModrinthUser {
    pub id: String,
    pub username: String,
    pub avatar_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RemoteProjectSummary {
    pub id: String,
    pub slug: Option<String>,
    pub title: String,
    pub project_type: String,
    pub icon_url: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RemoteLicense {
    pub id: String,
    pub url: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RemoteGalleryItem {
    pub url: String,
    pub featured: bool,
    pub title: Option<String>,
    pub description: Option<String>,
    pub ordering: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RemoteDonationUrl {
    pub platform: String,
    pub url: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RemoteProject {
    pub id: String,
    pub slug: Option<String>,
    pub title: String,
    pub description: String,
    pub body: String,
    #[serde(default)]
    pub categories: Vec<String>,
    #[serde(default)]
    pub additional_categories: Vec<String>,
    pub project_type: String,
    pub icon_url: Option<String>,
    pub license: RemoteLicense,
    pub source_url: Option<String>,
    pub issues_url: Option<String>,
    pub wiki_url: Option<String>,
    pub discord_url: Option<String>,
    #[serde(default)]
    pub donation_urls: Vec<RemoteDonationUrl>,
    #[serde(default)]
    pub gallery: Vec<RemoteGalleryItem>,
    pub updated: DateTime<Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RemoteDependency {
    pub version_id: Option<String>,
    pub project_id: Option<String>,
    pub dependency_type: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RemoteFile {
    #[serde(default)]
    pub hashes: HashMap<String, String>,
    pub url: String,
    pub filename: String,
    #[serde(default)]
    pub primary: bool,
    pub size: u32,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RemoteVersion {
    pub id: String,
    pub name: String,
    pub version_number: String,
    #[serde(default)]
    pub changelog: Option<String>,
    pub version_type: String,
    #[serde(default)]
    pub loaders: Vec<String>,
    #[serde(default)]
    pub game_versions: Vec<String>,
    #[serde(default)]
    pub environment: Option<String>,
    #[serde(default)]
    pub dependencies: Vec<RemoteDependency>,
    #[serde(default)]
    pub files: Vec<RemoteFile>,
    #[serde(default)]
    pub featured: bool,
}

pub async fn exchange_code(code: &str) -> Result<TokenResponse, ApiError> {
    #[derive(Deserialize)]
    struct ErrorResponse {
        error: Option<String>,
        error_description: Option<String>,
    }

    let mut form = HashMap::new();
    form.insert("code", code);
    form.insert("client_id", ENV.MODRINTH_OAUTH_CLIENT_ID.as_str());
    form.insert(
        "redirect_uri",
        ENV.MODRINTH_OAUTH_REDIRECT_URI.as_str(),
    );
    form.insert("grant_type", "authorization_code");

    let response = HTTP_CLIENT
        .post("https://api.modrinth.com/_internal/oauth/token")
        .header(AUTHORIZATION, ENV.MODRINTH_OAUTH_CLIENT_SECRET.as_str())
        .form(&form)
        .send()
        .await
        .request_context("exchanging Modrinth OAuth code")?;

    if !response.status().is_success() {
        let status = response.status();
        let body = response.text().await.unwrap_or_default();
        let error = serde_json::from_str::<ErrorResponse>(&body).ok();
        return Err(ApiError::Request(anyhow!(
            "Modrinth OAuth token exchange failed ({status}): {}",
            error
                .and_then(|error| {
                    error
                        .error_description
                        .or(error.error)
                })
                .unwrap_or(body)
        )));
    }

    response
        .json()
        .await
        .map_err(|err| ApiError::Internal(anyhow!(err)))
}

pub async fn get_user(token: &str) -> Result<ModrinthUser, ApiError> {
    api_get(token, "/user").await
}

pub async fn list_user_projects(
    token: &str,
    user_id: &str,
) -> Result<Vec<RemoteProjectSummary>, ApiError> {
    api_get(token, &format!("/user/{user_id}/projects")).await
}

pub async fn fetch_projects(
    token: &str,
    user_id: &str,
    project_ids: Option<&[String]>,
) -> Result<Vec<RemoteProject>, ApiError> {
    let mut summaries = list_user_projects(token, user_id).await?;
    if let Some(project_ids) = project_ids {
        summaries.retain(|project| project_ids.contains(&project.id));
    }
    if summaries.is_empty() {
        return Ok(Vec::new());
    }

    let ids = summaries
        .into_iter()
        .map(|project| project.id)
        .collect::<Vec<_>>();
    let ids = serde_json::to_string(&ids).expect("ids should serialize");
    let ids = urlencoding::encode(&ids);
    api_get(token, &format!("/projects?ids={ids}")).await
}

pub async fn fetch_versions(
    token: &str,
    project_id: &str,
) -> Result<Vec<RemoteVersion>, ApiError> {
    api_get(token, &format!("/project/{project_id}/version")).await
}

async fn api_get<T: serde::de::DeserializeOwned>(
    token: &str,
    path: &str,
) -> Result<T, ApiError> {
    let url = format!("{}{path}", ENV.MODRINTH_API_URL.trim_end_matches('/'));
    let response = HTTP_CLIENT
        .get(&url)
        .header(AUTHORIZATION, format!("Bearer {token}"))
        .send()
        .await
        .request_context("requesting Modrinth API")?;

    if !response.status().is_success() {
        let status = response.status();
        let body = response.text().await.unwrap_or_default();
        return Err(ApiError::Internal(anyhow!(
            "Modrinth API request `{path}` failed ({status}): {body}"
        )));
    }

    response
        .json()
        .await
        .map_err(|err| ApiError::Internal(anyhow!(err)))
}

pub fn valid_token(account: &SyncAccount) -> Result<String, ApiError> {
    if account
        .token_expires_at
        .is_some_and(|expires| expires <= Utc::now())
    {
        return Err(ApiError::Request(anyhow!(
            "Modrinth connection expired, reconnect required"
        )));
    }
    decrypt_sync_token(&account.access_token_encrypted)
        .context("decrypting Modrinth access token")
        .map_err(ApiError::Internal)
}
