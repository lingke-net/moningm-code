use std::collections::{HashMap, HashSet};

use crate::database::models::categories::Category;
use crate::database::models::ids::DBProjectId;
use crate::database::models::loader_item::Loader;
use crate::database::models::project_item::{
    DBGalleryItem, LinkUrl, ProjectBuilder,
};
use crate::database::models::team_item::{TeamBuilder, TeamMemberBuilder};
use crate::database::models::thread_item::ThreadBuilder;
use crate::database::models::version_item::{
    DependencyBuilder, VersionBuilder,
};
use crate::database::models::{self, DBProject, DBUserId};
use crate::database::models::DBVersionId;
use crate::database::PgPool;
use crate::file_hosting::FileHost;
use crate::models::exp;
use crate::models::link_platform::LinkPlatform;
use crate::models::projects::{
    FileSource, MonetizationStatus, ProjectVisibility, ReviewOutcome,
    SideTypesMigrationReviewStatus, VersionStatus,
};
use crate::models::teams::{
    DEFAULT_ROLE, ProjectPermissions,
};
use crate::models::threads::ThreadType;
use crate::search::SearchState;
use crate::util::error::Context as _;
use anyhow::{Context, Result, anyhow};
use chrono::Utc;
use minecraft_meta_model::model::MinecraftVersionName;
use rust_decimal::Decimal;
use serde_json::json;
use sqlx::types::Json;
use uuid::Uuid;
use xredis::RedisPool;

use super::modrinth::{self, RemoteProject, RemoteVersion};

pub fn spawn_modrinth_job(
    job_id: Uuid,
    token: String,
    project_ids: Option<Vec<String>>,
    dry_run: bool,
    pool: actix_web::web::Data<PgPool>,
    redis: actix_web::web::Data<RedisPool>,
    _file_host: actix_web::web::Data<dyn FileHost>,
    search_state: actix_web::web::Data<SearchState>,
) {
    actix_rt::spawn(async move {
        if let Err(err) = run_modrinth_job(
            job_id,
            token,
            project_ids,
            dry_run,
            &pool,
            &redis,
            &search_state,
        )
        .await
        {
            tracing::error!("Modrinth sync job {job_id} failed: {err:#}");
            let _ = fail_job(job_id, &format!("{err:#}"), &pool).await;
        }
    });
}

async fn run_modrinth_job(
    job_id: Uuid,
    token: String,
    project_ids: Option<Vec<String>>,
    dry_run: bool,
    pool: &PgPool,
    redis: &RedisPool,
    search_state: &SearchState,
) -> Result<()> {
    let job = load_job(job_id, pool).await?;
    mark_running(job_id, pool).await?;

    let user = modrinth::get_user(&token)
        .await
        .map_err(|err| anyhow!("{err}"))?;
    let projects = modrinth::fetch_projects(
        &token,
        &user.id,
        project_ids.as_deref(),
    )
    .await
    .map_err(|err| anyhow!("{err}"))?;

    let total = projects.len() as i64;

    if dry_run {
        update_stats(
            job_id,
            json!({
                "projects_total": total,
                "projects_done": 0,
                "projects_failed": 0,
                "versions_imported": 0,
                "files_imported": 0,
                "dry_run": true,
            }),
            pool,
        )
        .await?;
        complete_job(job_id, "completed", pool).await?;
        return Ok(());
    }

    let mut done = 0i64;
    let mut failed = 0i64;
    let mut versions_imported = 0i64;
    let mut files_imported = 0i64;

    for project in projects {
        let versions = match modrinth::fetch_versions(&token, &project.id).await
        {
            Ok(versions) => versions,
            Err(err) => {
                failed += 1;
                record_error(job_id, &project.id, &format!("{err}"), pool)
                    .await?;
                continue;
            }
        };
        match import_project(
            "modrinth",
            &project,
            &versions,
            job.target_user_id,
            pool,
            redis,
        )
        .await
        {
            Ok((versions, files, local_project_id)) => {
                versions_imported += versions;
                files_imported += files;
                DBProject::clear_cache(
                    local_project_id,
                    project.slug.clone(),
                    Some(true),
                    redis,
                )
                .await
                .context("clearing imported project cache")?;
                search_state
                    .queue
                    .push_project_change(local_project_id.into())
                    .await;
                done += 1;
            }
            Err(err) => {
                failed += 1;
                record_error(job_id, &project.id, &format!("{err:#}"), pool)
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

    let status = if failed == 0 { "completed" } else { "partial" };
    complete_job(job_id, status, pool).await?;
    Ok(())
}

pub(crate) async fn import_project(
    provider: &str,
    project: &RemoteProject,
    versions: &[RemoteVersion],
    target_user_id: DBUserId,
    pool: &PgPool,
    redis: &RedisPool,
) -> Result<(i64, i64, DBProjectId)> {
    let mut txn = pool
        .begin()
        .await
        .context("starting sync import transaction")?;

    let local_project_id = if let Some(existing) = sqlx::query_scalar!(
        r#"
        SELECT local_project_id
        FROM sync_mappings
        WHERE provider = $1 AND external_project_id = $2
        "#,
        provider,
        project.id,
    )
    .fetch_optional(&mut *txn)
    .await
    .context("looking up imported project")?
    .flatten()
    {
        DBProjectId(existing)
    } else {
        create_project(&mut txn, project, target_user_id, redis).await?
    };

    let (versions_imported, files_imported) = import_versions(
        provider,
        &mut txn,
        project,
        versions,
        local_project_id,
        target_user_id,
        redis,
    )
    .await?;

    let external_url = if provider == "modrinth" {
        format!(
            "https://modrinth.com/project/{}",
            project.slug.as_deref().unwrap_or(project.id.as_str())
        )
    } else {
        format!(
            "https://www.curseforge.com/projects/{}",
            project.id
        )
    };

    sqlx::query!(
        r#"
        INSERT INTO sync_mappings (
            provider, external_project_id, external_project_url,
            local_project_id, remote_updated_at, last_synced_at
        )
        VALUES ($1, $2, $3, $4, $5, NOW())
        ON CONFLICT (provider, external_project_id) DO UPDATE SET
            local_project_id = EXCLUDED.local_project_id,
            external_project_url = EXCLUDED.external_project_url,
            remote_updated_at = EXCLUDED.remote_updated_at,
            last_synced_at = NOW()
        "#,
        provider,
        project.id,
        external_url,
        local_project_id,
        project.updated,
    )
    .execute(&mut *txn)
    .await
    .context("upserting project mapping")?;

    txn.commit()
        .await
        .context("committing sync import transaction")?;

    Ok((versions_imported, files_imported, local_project_id))
}

async fn create_project(
    txn: &mut crate::database::PgTransaction<'_>,
    project: &RemoteProject,
    owner_id: DBUserId,
    redis: &RedisPool,
) -> Result<DBProjectId> {
    let team_id = TeamBuilder {
        members: vec![TeamMemberBuilder {
            user_id: owner_id,
            role: DEFAULT_ROLE.to_string(),
            is_owner: true,
            permissions: ProjectPermissions::all(),
            organization_permissions: None,
            accepted: true,
            payouts_split: Decimal::ONE_HUNDRED,
            ordering: 0,
        }],
    }
    .insert(&mut *txn)
    .await
    .context("creating team for imported project")?;

    let project_id = models::generate_project_id(txn)
        .await
        .context("generating imported project id")?;

    let categories = category_ids(
        &mut *txn,
        &project.categories,
        redis,
        false,
    )
    .await?;
    let additional_categories = category_ids(
        &mut *txn,
        &project.additional_categories,
        redis,
        true,
    )
    .await?;

    let slug = unique_slug(
        &mut *txn,
        project.slug.as_deref().unwrap_or(project.id.as_str()),
        &project.id,
    )
    .await?;

    let mut links = Vec::new();
    for (platform, url) in [
        (LinkPlatform::Source, project.source_url.as_ref()),
        (LinkPlatform::Issues, project.issues_url.as_ref()),
        (LinkPlatform::Wiki, project.wiki_url.as_ref()),
        (LinkPlatform::Discord, project.discord_url.as_ref()),
    ] {
        if let Some(url) = url {
            links.push(LinkUrl {
                platform,
                url: url.clone(),
            });
        }
    }
    for donation in &project.donation_urls {
        if let Ok(platform) = donation
            .platform
            .parse::<LinkPlatform>()
        {
            links.push(LinkUrl {
                platform,
                url: donation.url.clone(),
            });
        }
    }

    let gallery = project
        .gallery
        .iter()
        .map(|item| DBGalleryItem {
            id: None,
            image_url: item.url.clone(),
            raw_image_url: item.url.clone(),
            featured: item.featured,
            name: item.title.clone(),
            description: item.description.clone(),
            created: Utc::now(),
            ordering: item.ordering,
        })
        .collect();

    let license = if project.license.id.is_empty() {
        "LicenseRef-Unknown".to_string()
    } else {
        project.license.id.clone()
    };

    ProjectBuilder {
        project_id,
        team_id,
        organization_id: None,
        name: project.title.clone(),
        summary: project.description.clone(),
        description: project.body.clone(),
        icon_url: project.icon_url.clone(),
        raw_icon_url: project.icon_url.clone(),
        license_url: project.license.url.clone(),
        categories,
        additional_categories,
        initial_versions: Vec::new(),
        visibility: ProjectVisibility::Private,
        in_review: false,
        review_outcome: ReviewOutcome::NeverReviewed,
        license,
        slug: Some(slug),
        link_urls: links,
        gallery_items: gallery,
        color: None,
        monetization_status: MonetizationStatus::ForceDemonetized,
        components: exp::ProjectSerial {
            minecraft_mod: Some(exp::minecraft::ModProject {}),
            ..Default::default()
        },
    }
    .insert(
        &mut *txn,
        redis,
        &crate::file_hosting::MockHost::new(),
        &mut Vec::new(),
    )
    .await
    .context("inserting imported project")?;

    ThreadBuilder {
        type_: ThreadType::Project,
        members: Vec::new(),
        project_id: Some(project_id),
        report_id: None,
    }
    .insert(&mut *txn)
    .await
    .context("creating thread for imported project")?;

    Ok(project_id)
}

async fn import_versions(
    provider: &str,
    txn: &mut crate::database::PgTransaction<'_>,
    project: &RemoteProject,
    versions: &[RemoteVersion],
    local_project_id: DBProjectId,
    author_id: DBUserId,
    redis: &RedisPool,
) -> Result<(i64, i64)> {
    let loaders = Loader::list(&mut *txn, redis)
        .await
        .context("fetching loaders")?;
    let loaders_by_name = loaders
        .into_iter()
        .map(|loader| (loader.loader.to_lowercase(), loader))
        .collect::<HashMap<_, _>>();

    let mut imported = 0i64;
    let mut files = 0i64;

    for version in versions {
        if sqlx::query_scalar!(
            r#"
            SELECT EXISTS(
                SELECT 1 FROM sync_mappings
                WHERE provider = $1 AND external_version_id = $2
            ) AS "exists!"
            "#,
            provider,
            version.id,
        )
        .fetch_one(&mut *txn)
        .await
        .context("checking imported version mapping")?
        {
            continue;
        }

        let mut loader_ids = Vec::new();
        for loader in &version.loaders {
            if let Some(loader) = loaders_by_name.get(&loader.to_lowercase())
            {
                loader_ids.push(loader.id);
            }
        }
        if loader_ids.is_empty() {
            continue;
        }

        let game_versions = version
            .game_versions
            .iter()
            .map(|name| MinecraftVersionName(name.clone()))
            .collect::<Vec<_>>();
        if game_versions.is_empty() {
            continue;
        }

        let environment = version
            .environment
            .as_deref()
            .and_then(|value| {
                serde_json::from_value::<exp::minecraft::Environment>(
                    serde_json::Value::String(value.to_owned()),
                )
                .ok()
            })
            .unwrap_or(exp::minecraft::Environment::Unknown);

        let dependencies = dependency_builders(
            provider,
            &mut *txn,
            &version.dependencies,
        )
        .await?;

        let mut version_files = Vec::new();
        for file in &version.files {
            let Some(sha1) = file.hashes.get("sha1").cloned() else {
                continue;
            };
            let mut hashes = HashMap::from([("sha1".to_string(), sha1)]);
            if let Some(sha512) = file.hashes.get("sha512") {
                hashes.insert("sha512".to_string(), sha512.clone());
            }
            if let Ok(file_builder) =
                crate::util::external_file::validate_external_file(
                    &crate::util::external_file::ExternalVersionFile {
                        filename: file.filename.clone(),
                        url: file.url.clone(),
                        size: file.size,
                        hashes,
                        primary: file.primary,
                        file_type: None,
                    },
                )
                .await
            {
                version_files.push(file_builder);
            }
        }
        if version_files.is_empty() {
            continue;
        }
        crate::routes::v3::version_creation::normalize_primary_file(
            &mut version_files,
        );
        files += version_files.len() as i64;

        let version_id = models::generate_version_id(txn)
            .await
            .context("generating imported version id")?;

        VersionBuilder {
            version_id,
            project_id: local_project_id,
            author_id,
            name: version.name.clone(),
            version_number: version.version_number.clone(),
            changelog: version.changelog.clone().unwrap_or_default(),
            files: version_files,
            dependencies,
            loaders: loader_ids,
            version_type: version.version_type.clone(),
            featured: version.featured,
            status: VersionStatus::Listed,
            requested_status: None,
            ordering: None,
            components: exp::VersionSerial {
                minecraft_mod: Some(exp::minecraft::ModVersion {
                    game_versions,
                    environment: Some(environment),
                    mrpack_loaders: Vec::new(),
                }),
                ..Default::default()
            },
        }
        .insert(
            &mut *txn,
            redis,
            &crate::file_hosting::MockHost::new(),
            &mut Vec::new(),
        )
        .await
        .context("inserting imported version")?;

        sqlx::query!(
            r#"
            INSERT INTO sync_mappings (
                provider, external_project_id, external_version_id,
                local_project_id, local_version_id, last_synced_at
            )
            VALUES ($1, $2, $3, $4, $5, NOW())
            ON CONFLICT (provider, external_version_id) DO UPDATE SET
                local_project_id = EXCLUDED.local_project_id,
                local_version_id = EXCLUDED.local_version_id,
                last_synced_at = NOW()
            "#,
            provider,
            project.id,
            version.id,
            local_project_id,
            version_id,
        )
        .execute(&mut *txn)
        .await
        .context("upserting version mapping")?;

        imported += 1;
    }

    Ok((imported, files))
}

async fn dependency_builders(
    provider: &str,
    txn: &mut crate::database::PgTransaction<'_>,
    dependencies: &[modrinth::RemoteDependency],
) -> Result<Vec<DependencyBuilder>> {
    let mut result = Vec::new();
    for dependency in dependencies {
        let project_id = if let Some(remote_id) = &dependency.project_id {
            sqlx::query_scalar!(
                r#"
                SELECT local_project_id FROM sync_mappings
                WHERE provider = $1 AND external_project_id = $2
                "#,
                provider,
                remote_id,
            )
            .fetch_optional(&mut *txn)
            .await
            .context("resolving imported dependency project")?
            .flatten()
            .map(DBProjectId)
        } else {
            None
        };
        let version_id = if let Some(remote_id) = &dependency.version_id {
            sqlx::query_scalar!(
                r#"
                SELECT local_version_id FROM sync_mappings
                WHERE provider = $1 AND external_version_id = $2
                "#,
                provider,
                remote_id,
            )
            .fetch_optional(&mut *txn)
            .await
            .context("resolving imported dependency version")?
            .flatten()
            .map(DBVersionId)
        } else {
            None
        };
        if project_id.is_none() && version_id.is_none() {
            continue;
        }
        result.push(DependencyBuilder {
            project_id,
            version_id,
            dependency_type: dependency.dependency_type.clone(),
            file_name: None,
        });
    }
    Ok(result)
}

async fn category_ids(
    txn: &mut crate::database::PgTransaction<'_>,
    names: &[String],
    _redis: &RedisPool,
    _additional: bool,
) -> Result<Vec<crate::database::models::ids::CategoryId>> {
    let mut ids = Vec::new();
    for name in names {
        if let Some(category) = Category::get_ids(name, &mut *txn)
            .await
            .context("fetching category")?
            .into_values()
            .next()
        {
            ids.push(category);
        }
    }
    Ok(ids)
}

async fn unique_slug(
    txn: &mut crate::database::PgTransaction<'_>,
    slug: &str,
    external_id: &str,
) -> Result<String> {
    let base = slug
        .chars()
        .map(|ch| {
            if ch.is_ascii_alphanumeric() || matches!(ch, '-' | '_' | '.') {
                ch.to_ascii_lowercase()
            } else {
                '-'
            }
        })
        .collect::<String>()
        .trim_matches('-')
        .to_string();
    let mut candidate = if base.len() >= 3 {
        base.chars().take(48).collect::<String>()
    } else {
        "imported-project".to_string()
    };

    for attempt in 0..10 {
        let exists = sqlx::query_scalar!(
            "SELECT EXISTS(SELECT 1 FROM mods WHERE slug = $1) AS \"exists!\"",
            &candidate,
        )
        .fetch_one(&mut *txn)
        .await
        .context("checking project slug")?;
        if !exists {
            return Ok(candidate);
        }
        let base = base.chars().take(40).collect::<String>();
        let base = base.trim_matches('-');
        candidate = format!("{base}-{}", attempt + 1);
        if attempt == 9 {
            candidate = format!("{}-{}", external_id, attempt + 1);
        }
    }

    Ok(candidate.chars().take(64).collect())
}

async fn load_job(job_id: Uuid, pool: &PgPool) -> Result<JobRow> {
    let row = sqlx::query!(
        r#"
        SELECT target_user_id
        FROM sync_jobs
        WHERE id = $1
        "#,
        job_id,
    )
    .fetch_one(pool)
    .await
    .context("loading sync job")?;
    Ok(JobRow {
        target_user_id: DBUserId(row.target_user_id),
    })
}

struct JobRow {
    target_user_id: DBUserId,
}

async fn mark_running(job_id: Uuid, pool: &PgPool) -> Result<()> {
    sqlx::query!(
        "UPDATE sync_jobs SET status = 'running', started_at = NOW() WHERE id = $1",
        job_id,
    )
    .execute(pool)
    .await
    .context("marking sync job running")?;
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
        Json(stats),
    )
    .execute(pool)
    .await
    .context("updating sync job stats")?;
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
    .context("completing sync job")?;
    Ok(())
}

async fn fail_job(job_id: Uuid, error: &str, pool: &PgPool) -> Result<()> {
    sqlx::query!(
        r#"
        UPDATE sync_jobs
        SET status = 'failed', error = $2, finished_at = NOW()
        WHERE id = $1
        "#,
        job_id,
        error,
    )
    .execute(pool)
    .await
    .context("failing sync job")?;
    Ok(())
}

async fn record_error(
    job_id: Uuid,
    external_project_id: &str,
    message: &str,
    pool: &PgPool,
) -> Result<()> {
    sqlx::query!(
        r#"
        INSERT INTO sync_job_errors (job_id, external_project_id, message)
        VALUES ($1, $2, $3)
        "#,
        job_id,
        external_project_id,
        message,
    )
    .execute(pool)
    .await
    .context("recording sync job error")?;
    Ok(())
}
