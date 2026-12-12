use std::collections::HashMap;

use anyhow::{Result, anyhow};
use chrono::{DateTime, Utc};
use reqwest::header::HeaderValue;
use serde::Deserialize;
use serde_json::json;
use uuid::Uuid;

use crate::database::models::DBUserId;
use crate::database::PgPool;
use crate::env::ENV;
use crate::search::SearchState;
use crate::util::error::Context as _;
use crate::util::http::HTTP_CLIENT;

use super::import;
use super::modrinth::{
    RemoteDependency, RemoteFile, RemoteGalleryItem, RemoteLicense,
    RemoteProject, RemoteVersion,
};

#[derive(Debug, Deserialize)]
struct CfResponse<T> {
    data: T,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CfMod {
    id: i64,
    name: String,
    slug: String,
    summary: String,
    #[serde(default)]
    download_count: i64,
    #[serde(default)]
    links: CfLinks,
    #[serde(default)]
    logo: Option<CfLogo>,
    #[serde(default)]
    categories: Vec<CfCategory>,
    #[serde(default)]
    class_id: Option<i64>,
    #[serde(default)]
    date_modified: Option<DateTime<Utc>>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CfLinks {
    website_url: Option<String>,
    source_url: Option<String>,
    issues_url: Option<String>,
    wiki_url: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CfLogo {
    thumbnail_url: String,
}

#[derive(Debug, Deserialize)]
struct CfCategory {
    name: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CfFile {
    id: i64,
    display_name: String,
    file_name: String,
    #[serde(default)]
    release_type: i64,
    #[serde(default)]
    file_length: u64,
    #[serde(default)]
    download_url: Option<String>,
    #[serde(default)]
    game_versions: Vec<String>,
    #[serde(default)]
    hashes: Vec<CfHash>,
    #[serde(default)]
    dependencies: Vec<CfDependency>,
    #[serde(default)]
    file_date: Option<DateTime<Utc>>,
}

#[derive(Debug, Deserialize)]
struct CfHash {
    value: String,
    algo: i64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CfDependency {
    mod_id: Option<i64>,
    relation_type: i64,
}

pub fn spawn_job(
    job_id: Uuid,
    project_ids: Vec<i64>,
    author_ids: Vec<i64>,
    primary_author_ids: Vec<i64>,
    owner_id: DBUserId,
    pool: actix_web::web::Data<PgPool>,
    redis: actix_web::web::Data<xredis::RedisPool>,
    search_state: actix_web::web::Data<SearchState>,
) {
    actix_rt::spawn(async move {
        if let Err(err) = run_job(
            job_id,
            project_ids,
            author_ids,
            primary_author_ids,
            owner_id,
            &pool,
            &redis,
            &search_state,
        )
        .await
        {
            tracing::error!("CurseForge sync job {job_id} failed: {err:#}");
            let _ = fail_job(job_id, &format!("{err:#}"), &pool).await;
        }
    });
}

async fn run_job(
    job_id: Uuid,
    project_ids: Vec<i64>,
    author_ids: Vec<i64>,
    primary_author_ids: Vec<i64>,
    owner_id: DBUserId,
    pool: &PgPool,
    redis: &xredis::RedisPool,
    search_state: &SearchState,
) -> Result<()> {
    mark_running(job_id, pool).await?;

    let mut mod_ids = project_ids;
    for author_id in author_ids {
        mod_ids.extend(search_mods(
            json!({"gameId": ENV.CURSEFORGE_GAME_ID, "authorId": author_id}),
        )
        .await?);
    }
    for author_id in primary_author_ids {
        mod_ids.extend(search_mods(
            json!({"gameId": ENV.CURSEFORGE_GAME_ID, "primaryAuthorId": author_id}),
        )
        .await?);
    }
    mod_ids.sort_unstable();
    mod_ids.dedup();
    mod_ids.truncate(ENV.SYNC_MAX_PROJECTS_PER_JOB as usize);

    let total = mod_ids.len() as i64;
    let mut done = 0i64;
    let mut failed = 0i64;
    let mut versions_imported = 0i64;
    let mut files_imported = 0i64;

    for mod_id in mod_ids {
        match import_mod(mod_id, owner_id, pool, redis).await {
            Ok((versions, files, local_project_id)) => {
                versions_imported += versions;
                files_imported += files;
                search_state
                    .queue
                    .push_project_change(local_project_id.into())
                    .await;
                done += 1;
            }
            Err(err) => {
                failed += 1;
                record_error(job_id, &mod_id.to_string(), &format!("{err:#}"), pool)
                    .await?;
            }
        }
        update_stats(
            job_id,
            json!({
                "projects_total": total,
                "projects_done": done,
                "projects_failed": failed,
                "versions_imported": versions_imported,
                "files_imported": files_imported,
            }),
            pool,
        )
        .await?;
    }

    complete_job(
        job_id,
        if failed == 0 { "completed" } else { "partial" },
        pool,
    )
    .await
}

async fn import_mod(
    mod_id: i64,
    owner_id: DBUserId,
    pool: &PgPool,
    redis: &xredis::RedisPool,
) -> Result<(i64, i64, crate::database::models::ids::DBProjectId)> {
    let project = fetch_mod(mod_id).await?;
    let versions = fetch_files(mod_id).await?;
    let remote_project = convert_project(&project).await?;
    let mut remote_versions = Vec::new();
    for file in versions {
        let download_url = if let Some(url) = &file.download_url {
            Some(url.clone())
        } else {
            fetch_download_url(mod_id, file.id).await.ok().flatten()
        };
        remote_versions.push(convert_version(mod_id, &file, download_url));
    }
    import::import_project(
        "curseforge",
        &remote_project,
        &remote_versions,
        owner_id,
        pool,
        redis,
    )
    .await
}

async fn search_mods(params: serde_json::Value) -> Result<Vec<i64>> {
    let mut all = Vec::new();
    let mut index = 0;
    loop {
        let mut query = vec![
            ("gameId", ENV.CURSEFORGE_GAME_ID.to_string()),
            ("pageSize", "50".to_string()),
            ("index", index.to_string()),
        ];
        for (key, value) in params.as_object().into_iter().flatten() {
            if let Some(value) = value.as_i64() {
                query.push((key.as_str(), value.to_string()));
            }
        }
        let response = cf_get::<Vec<CfMod>>("/v1/mods/search", &query).await?;
        let count = response.len();
        all.extend(response.into_iter().map(|item| item.id));
        if count < 50 {
            break;
        }
        index += 50;
    }
    Ok(all)
}

async fn fetch_mod(mod_id: i64) -> Result<CfMod> {
    cf_get(&format!("/v1/mods/{mod_id}"), &[]).await
}

async fn fetch_files(mod_id: i64) -> Result<Vec<CfFile>> {
    let mut all = Vec::new();
    let mut index = 0;
    loop {
        let response = cf_get::<Vec<CfFile>>(
            &format!("/v1/mods/{mod_id}/files"),
            &[
                ("pageSize", "50".to_string()),
                ("index", index.to_string()),
            ],
        )
        .await?;
        let count = response.len();
        all.extend(response);
        if count < 50 {
            break;
        }
        index += 50;
    }
    Ok(all)
}

async fn fetch_download_url(mod_id: i64, file_id: i64) -> Result<Option<String>> {
    #[derive(Deserialize)]
    struct DownloadUrl {
        url: Option<String>,
    }
    let response = cf_get::<DownloadUrl>(
        &format!("/v1/mods/{mod_id}/files/{file_id}/download-url"),
        &[],
    )
    .await?;
    Ok(response.url)
}

async fn cf_get<T: serde::de::DeserializeOwned>(
    path: &str,
    query: &[(&str, String)],
) -> Result<T> {
    if ENV.CURSEFORGE_API_KEY.is_empty() {
        return Err(anyhow!("`CURSEFORGE_API_KEY` is not configured"));
    }
    let url = format!(
        "{}{path}",
        ENV.CURSEFORGE_API_URL.trim_end_matches('/')
    );
    let response = HTTP_CLIENT
        .get(&url)
        .query(query)
        .header(
            "x-api-key",
            HeaderValue::from_str(&ENV.CURSEFORGE_API_KEY)
                .map_err(|_| anyhow!("invalid CurseForge API key"))?,
        )
        .send()
        .await?;
    if !response.status().is_success() {
        return Err(anyhow!(
            "CurseForge API request `{path}` failed with {}",
            response.status()
        ));
    }
    let response: CfResponse<T> = response.json().await?;
    Ok(response.data)
}

async fn convert_project(project: &CfMod) -> Result<RemoteProject> {
    let body = if project.summary.is_empty() {
        project.name.clone()
    } else {
        html2md::parse_html(&project.summary)
    };
    let categories = project
        .categories
        .iter()
        .map(|category| category.name.clone())
        .collect();
    Ok(RemoteProject {
        id: project.id.to_string(),
        slug: Some(project.slug.clone()),
        title: project.name.clone(),
        description: project.summary.clone(),
        body,
        categories,
        additional_categories: Vec::new(),
        project_type: cf_project_type(project.class_id).to_string(),
        icon_url: project.logo.as_ref().map(|logo| logo.thumbnail_url.clone()),
        license: RemoteLicense {
            id: "LicenseRef-Unknown".to_string(),
            url: project.links.website_url.clone(),
        },
        source_url: project.links.source_url.clone(),
        issues_url: project.links.issues_url.clone(),
        wiki_url: project.links.wiki_url.clone(),
        discord_url: None,
        donation_urls: Vec::new(),
        gallery: Vec::<RemoteGalleryItem>::new(),
        updated: project.date_modified.unwrap_or_else(Utc::now),
    })
}

fn convert_version(
    mod_id: i64,
    file: &CfFile,
    download_url: Option<String>,
) -> RemoteVersion {
    let mut game_versions = Vec::new();
    let mut loaders = Vec::new();
    for value in &file.game_versions {
        let lower = value.to_ascii_lowercase();
        if matches!(
            lower.as_str(),
            "forge" | "fabric" | "quilt" | "neoforge" | "neoforge"
        ) {
            loaders.push(lower);
        } else if value
            .chars()
            .next()
            .is_some_and(|c| c.is_ascii_digit())
            && value.contains('.')
        {
            game_versions.push(value.clone());
        }
    }

    let mut hashes = HashMap::new();
    for hash in &file.hashes {
        match hash.algo {
            1 => {
                hashes.insert("sha1".to_string(), hash.value.clone());
            }
            2 => {
                hashes.insert("md5".to_string(), hash.value.clone());
            }
            _ => {}
        }
    }

    let dependencies = file
        .dependencies
        .iter()
        .filter_map(|dependency| {
            let project_id = dependency.mod_id.map(|id| id.to_string());
            let dependency_type = match dependency.relation_type {
                1 => "embedded",
                2 => "optional",
                3 => "required",
                4 => "optional",
                5 => "incompatible",
                6 => "required",
                _ => "optional",
            };
            project_id.map(|project_id| RemoteDependency {
                version_id: None,
                project_id: Some(project_id),
                dependency_type: dependency_type.to_string(),
            })
        })
        .collect();

    let url = download_url.unwrap_or_default();
    let _ = mod_id;

    RemoteVersion {
        id: file.id.to_string(),
        name: file.display_name.clone(),
        version_number: file.file_name.clone(),
        changelog: None,
        version_type: match file.release_type {
            1 => "release",
            2 => "beta",
            3 => "alpha",
            _ => "release",
        }
        .to_string(),
        loaders,
        game_versions,
        environment: None,
        dependencies,
        files: vec![RemoteFile {
            hashes,
            url,
            filename: file.file_name.clone(),
            primary: true,
            size: u32::try_from(file.file_length).unwrap_or(u32::MAX),
        }],
        featured: false,
    }
}

fn cf_project_type(class_id: Option<i64>) -> &'static str {
    match class_id {
        Some(4471) => "modpack",
        Some(12) => "resourcepack",
        Some(6552) => "shader",
        Some(6945) => "datapack",
        Some(5) => "plugin",
        _ => "mod",
    }
}

async fn mark_running(job_id: Uuid, pool: &PgPool) -> Result<()> {
    sqlx::query!(
        "UPDATE sync_jobs SET status = 'running', started_at = NOW() WHERE id = $1",
        job_id,
    )
    .execute(pool)
    .await
    .context("marking CurseForge sync job running")?;
    Ok(())
}

async fn update_stats(
    job_id: Uuid,
    stats: serde_json::Value,
    pool: &PgPool,
) -> Result<()> {
    sqlx::query!(
        "UPDATE sync_jobs SET stats = $2 WHERE id = $1",
        job_id,
        sqlx::types::Json(stats),
    )
    .execute(pool)
    .await
    .context("updating CurseForge sync job stats")?;
    Ok(())
}

async fn complete_job(job_id: Uuid, status: &str, pool: &PgPool) -> Result<()> {
    sqlx::query!(
        "UPDATE sync_jobs SET status = $2, finished_at = NOW() WHERE id = $1",
        job_id,
        status,
    )
    .execute(pool)
    .await
    .context("completing CurseForge sync job")?;
    Ok(())
}

async fn fail_job(job_id: Uuid, error: &str, pool: &PgPool) -> Result<()> {
    sqlx::query!(
        "UPDATE sync_jobs SET status = 'failed', error = $2, finished_at = NOW() WHERE id = $1",
        job_id,
        error,
    )
    .execute(pool)
    .await
    .context("failing CurseForge sync job")?;
    Ok(())
}

async fn record_error(
    job_id: Uuid,
    external_project_id: &str,
    message: &str,
    pool: &PgPool,
) -> Result<()> {
    sqlx::query!(
        "INSERT INTO sync_job_errors (job_id, external_project_id, message) VALUES ($1, $2, $3)",
        job_id,
        external_project_id,
        message,
    )
    .execute(pool)
    .await
    .context("recording CurseForge sync error")?;
    Ok(())
}
