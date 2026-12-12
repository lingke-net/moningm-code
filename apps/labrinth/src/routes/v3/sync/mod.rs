pub mod curseforge;
mod import;
pub mod modrinth;

use crate::auth::{get_user_from_headers, require_verified_email};
use crate::database::PgPool;
use crate::database::models::{DBUser, DBUserId};
use crate::file_hosting::FileHost;
use crate::search::SearchState;
use crate::env::ENV;
use crate::models::pats::Scopes;
use crate::queue::session::AuthQueue;
use crate::routes::ApiError;
use crate::util::error::{ApiContext as _, Context as _};
use crate::util::http::HTTP_CLIENT;
use crate::util::sync_crypto::encrypt_sync_token;
use actix_web::{HttpRequest, HttpResponse, delete, get, post, web};
use anyhow::anyhow;
use chrono::{DateTime, Duration, Utc};
use serde::{Deserialize, Serialize};
use sqlx::types::Json;
use uuid::Uuid;
use xredis::RedisPool;

const SYNC_STATE_NAMESPACE: &str = "sync_oauth_state:v1";
const SYNC_STATE_TTL_SECS: i64 = 600;

pub fn config(cfg: &mut web::ServiceConfig) {
    cfg.service(connect_modrinth)
        .service(modrinth_callback)
        .service(get_modrinth_connection)
        .service(disconnect_modrinth)
        .service(list_modrinth_projects)
        .service(start_modrinth_sync)
        .service(get_sync_job);
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SyncConnection {
    pub connected: bool,
    pub provider: String,
    pub external_user_id: Option<String>,
    pub external_username: Option<String>,
    pub external_avatar_url: Option<String>,
    pub connected_at: Option<DateTime<Utc>>,
    pub token_expires_at: Option<DateTime<Utc>>,
    pub needs_reconnect: bool,
    pub last_synced_at: Option<DateTime<Utc>>,
    pub synced_projects: i64,
    pub synced_versions: i64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ModrinthConnectResponse {
    pub url: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct StartSyncRequest {
    #[serde(default)]
    pub project_ids: Option<Vec<String>>,
    #[serde(default)]
    pub dry_run: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct StartSyncResponse {
    pub job_id: Uuid,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SyncJobError {
    pub external_project_id: Option<String>,
    pub message: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SyncJob {
    pub id: Uuid,
    pub provider: String,
    pub status: String,
    pub stats: serde_json::Value,
    pub error: Option<String>,
    pub created_at: DateTime<Utc>,
    pub started_at: Option<DateTime<Utc>>,
    pub finished_at: Option<DateTime<Utc>>,
    #[serde(default)]
    pub errors: Vec<SyncJobError>,
}

#[derive(Debug, Serialize, Deserialize)]
struct OAuthState {
    user_id: String,
    redirect_path: String,
    created_at: DateTime<Utc>,
}

#[derive(Deserialize)]
struct ModrinthConnectQuery {
    #[serde(default = "default_redirect_path")]
    redirect: String,
}

fn default_redirect_path() -> String {
    "/settings/connections".to_string()
}

#[get("/sync/modrinth/connect")]
pub async fn connect_modrinth(
    req: HttpRequest,
    query: web::Query<ModrinthConnectQuery>,
    pool: web::Data<PgPool>,
    redis: web::Data<RedisPool>,
    session_queue: web::Data<AuthQueue>,
) -> Result<web::Json<ModrinthConnectResponse>, ApiError> {
    let auth = get_user_from_headers(
        &req,
        &**pool,
        &redis,
        &session_queue,
        Scopes::PROJECT_CREATE | Scopes::VERSION_CREATE,
    )
    .await
    .auth_context("authenticating API request")?;
    require_verified_email(&auth.user)?;
    let user = auth.user;

    if ENV.MODRINTH_OAUTH_CLIENT_ID.is_empty()
        || ENV.MODRINTH_OAUTH_REDIRECT_URI.is_empty()
    {
        return Err(ApiError::Internal(anyhow!(
            "Modrinth OAuth is not configured"
        )));
    }

    let redirect_path = query.redirect.trim().to_string();
    if !redirect_path.starts_with("/settings/") {
        return Err(ApiError::Request(anyhow!(
            "invalid sync redirect path"
        )));
    }

    let state = format!(
        "{}{}",
        Uuid::new_v4().simple(),
        Uuid::new_v4().simple()
    );
    let payload = OAuthState {
        user_id: user.id.to_string(),
        redirect_path,
        created_at: Utc::now(),
    };
    let mut conn = redis
        .connect()
        .await
        .internal_context("connecting to Redis")?;
    let key = conn
        .key()
        .with_slot(SYNC_STATE_NAMESPACE, &state, &state);
    let _: Option<String> = redis::cmd("SET")
        .arg(&key)
        .arg(serde_json::to_string(&payload).expect("state should serialize"))
        .arg("EX")
        .arg(SYNC_STATE_TTL_SECS)
        .query_async(&mut conn)
        .await
        .internal_context("storing sync OAuth state")?;

    let scope = urlencoding::encode(
        "USER_READ PROJECT_READ VERSION_READ",
    );
    let url = format!(
        "https://modrinth.com/auth/authorize?response_type=code&client_id={}&scope={}&state={}&redirect_uri={}",
        urlencoding::encode(&ENV.MODRINTH_OAUTH_CLIENT_ID),
        scope,
        urlencoding::encode(&state),
        urlencoding::encode(&ENV.MODRINTH_OAUTH_REDIRECT_URI),
    );

    Ok(web::Json(ModrinthConnectResponse { url }))
}

#[get("/sync/modrinth/callback")]
pub async fn modrinth_callback(
    query: web::Query<std::collections::HashMap<String, String>>,
    pool: web::Data<PgPool>,
    redis: web::Data<RedisPool>,
) -> Result<HttpResponse, ApiError> {
    let state = query
        .get("state")
        .cloned()
        .ok_or_else(|| ApiError::Request(anyhow!("missing OAuth state")))?;
    let code = query
        .get("code")
        .cloned()
        .ok_or_else(|| ApiError::Request(anyhow!("missing OAuth code")))?;

    let mut conn = redis
        .connect()
        .await
        .internal_context("connecting to Redis")?;
    let key = conn
        .key()
        .with_slot(SYNC_STATE_NAMESPACE, &state, &state);
    let raw_state: Option<String> = redis::cmd("GETDEL")
        .arg(&key)
        .query_async(&mut conn)
        .await
        .internal_context("taking sync OAuth state")?;
    let raw_state = raw_state
        .ok_or_else(|| ApiError::Request(anyhow!("invalid or expired OAuth state")))?;
    let state_data: OAuthState = serde_json::from_str(&raw_state)
        .request_context("invalid sync OAuth state")?;

    if Utc::now() - state_data.created_at
        > Duration::seconds(SYNC_STATE_TTL_SECS)
    {
        return Err(ApiError::Request(anyhow!("expired OAuth state")));
    }

    let token = modrinth::exchange_code(&code).await?;
    let remote_user = modrinth::get_user(&token.access_token).await?;

    let user_id = ariadne::ids::base62_impl::parse_base62(
        &state_data.user_id,
    )
    .map_err(|_| ApiError::Request(anyhow!("invalid sync user id")))?;
    let db_user_id = DBUserId(user_id as i64);
    let db_user = DBUser::get_id(db_user_id, &**pool, &redis)
        .await
        .internal_context("fetching sync user")?
        .ok_or_else(|| ApiError::NotFound(anyhow!("user not found")))?;

    let expires_at =
        token.expires_in.map(|seconds| Utc::now() + Duration::seconds(seconds));
    let encrypted = encrypt_sync_token(&token.access_token)
        .map_err(ApiError::Internal)?;

    sqlx::query!(
        r#"
        INSERT INTO sync_accounts (
            user_id, provider, external_user_id, external_username,
            external_avatar_url, access_token_encrypted, token_expires_at
        )
        VALUES ($1, 'modrinth', $2, $3, $4, $5, $6)
        ON CONFLICT (user_id, provider) DO UPDATE SET
            external_user_id = EXCLUDED.external_user_id,
            external_username = EXCLUDED.external_username,
            external_avatar_url = EXCLUDED.external_avatar_url,
            access_token_encrypted = EXCLUDED.access_token_encrypted,
            token_expires_at = EXCLUDED.token_expires_at,
            updated_at = NOW()
        "#,
        db_user.id.0,
        remote_user.id,
        remote_user.username,
        remote_user.avatar_url,
        encrypted,
        expires_at,
    )
    .execute(&**pool)
    .await
    .internal_context("saving Modrinth sync account")?;

    let redirect = format!(
        "{}{}?modrinth=connected",
        ENV.SITE_URL.trim_end_matches('/'),
        state_data.redirect_path
    );
    Ok(HttpResponse::TemporaryRedirect()
        .append_header(("Location", redirect))
        .finish())
}

#[get("/sync/modrinth")]
pub async fn get_modrinth_connection(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    redis: web::Data<RedisPool>,
    session_queue: web::Data<AuthQueue>,
) -> Result<web::Json<SyncConnection>, ApiError> {
    let user = get_user_from_headers(
        &req,
        &**pool,
        &redis,
        &session_queue,
        Scopes::PROJECT_CREATE | Scopes::VERSION_CREATE,
    )
    .await
    .auth_context("authenticating API request")?
    .user;
    let db_user_id: DBUserId = user.id.into();

    let account = sqlx::query!(
        r#"
        SELECT external_user_id, external_username, external_avatar_url,
            connected_at, token_expires_at, updated_at
        FROM sync_accounts
        WHERE user_id = $1 AND provider = 'modrinth'
        "#,
        db_user_id.0,
    )
    .fetch_optional(&**pool)
    .await
    .internal_context("fetching Modrinth sync account")?;

    let Some(account) = account else {
        return Ok(web::Json(SyncConnection {
            connected: false,
            provider: "modrinth".to_string(),
            external_user_id: None,
            external_username: None,
            external_avatar_url: None,
            connected_at: None,
            token_expires_at: None,
            needs_reconnect: false,
            last_synced_at: None,
            synced_projects: 0,
            synced_versions: 0,
        }));
    };

    let counts = sqlx::query!(
        r#"
        SELECT
            COUNT(DISTINCT sm.local_project_id) FILTER (WHERE sm.local_project_id IS NOT NULL) AS "projects!",
            COUNT(DISTINCT sm.local_version_id) FILTER (WHERE sm.local_version_id IS NOT NULL) AS "versions!"
        FROM sync_mappings sm
        INNER JOIN mods m ON m.id = sm.local_project_id
        INNER JOIN team_members tm ON tm.team_id = m.team_id AND tm.is_owner = TRUE
        WHERE sm.provider = 'modrinth' AND tm.user_id = $1
        "#,
        db_user_id.0,
    )
    .fetch_one(&**pool)
    .await
    .internal_context("counting synced projects")?;

    let needs_reconnect = account
        .token_expires_at
        .is_some_and(|expires_at| expires_at <= Utc::now());

    Ok(web::Json(SyncConnection {
        connected: true,
        provider: "modrinth".to_string(),
        external_user_id: Some(account.external_user_id),
        external_username: account.external_username,
        external_avatar_url: account.external_avatar_url,
        connected_at: Some(account.connected_at),
        token_expires_at: account.token_expires_at,
        needs_reconnect,
        last_synced_at: Some(account.updated_at),
        synced_projects: counts.projects,
        synced_versions: counts.versions,
    }))
}

#[delete("/sync/modrinth")]
pub async fn disconnect_modrinth(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    redis: web::Data<RedisPool>,
    session_queue: web::Data<AuthQueue>,
) -> Result<(), ApiError> {
    let user = get_user_from_headers(
        &req,
        &**pool,
        &redis,
        &session_queue,
        Scopes::PROJECT_CREATE | Scopes::VERSION_CREATE,
    )
    .await
    .auth_context("authenticating API request")?
    .user;
    let db_user_id: DBUserId = user.id.into();

    sqlx::query!(
        "DELETE FROM sync_accounts WHERE user_id = $1 AND provider = 'modrinth'",
        db_user_id.0,
    )
    .execute(&**pool)
    .await
    .internal_context("deleting Modrinth sync account")?;

    Ok(())
}

#[get("/sync/modrinth/projects")]
pub async fn list_modrinth_projects(
    req: HttpRequest,
    pool: web::Data<PgPool>,
    redis: web::Data<RedisPool>,
    session_queue: web::Data<AuthQueue>,
) -> Result<web::Json<Vec<modrinth::RemoteProjectSummary>>, ApiError> {
    let user = get_user_from_headers(
        &req,
        &**pool,
        &redis,
        &session_queue,
        Scopes::PROJECT_CREATE | Scopes::VERSION_CREATE,
    )
    .await
    .auth_context("authenticating API request")?
    .user;
    let db_user_id: DBUserId = user.id.into();

    let account = load_account(db_user_id, &pool, &redis).await?;
    let token = modrinth::valid_token(&account)?;
    let projects = modrinth::list_user_projects(
        &token,
        &account.external_user_id,
    )
    .await?;

    Ok(web::Json(projects))
}

#[post("/sync/modrinth")]
pub async fn start_modrinth_sync(
    req: HttpRequest,
    body: web::Json<StartSyncRequest>,
    pool: web::Data<PgPool>,
    redis: web::Data<RedisPool>,
    file_host: web::Data<dyn FileHost>,
    search_state: web::Data<SearchState>,
    session_queue: web::Data<AuthQueue>,
) -> Result<web::Json<StartSyncResponse>, ApiError> {
    let auth = get_user_from_headers(
        &req,
        &**pool,
        &redis,
        &session_queue,
        Scopes::PROJECT_CREATE | Scopes::VERSION_CREATE,
    )
    .await
    .auth_context("authenticating API request")?;
    require_verified_email(&auth.user)?;
    let user = auth.user;
    let db_user_id: DBUserId = user.id.into();

    let account = load_account(db_user_id, &pool, &redis).await?;
    if account.token_expires_at.is_some_and(|expires| expires <= Utc::now()) {
        return Err(ApiError::Request(anyhow!(
            "Modrinth connection expired, reconnect required"
        )));
    }

    let job_id = create_job(
        "modrinth",
        db_user_id,
        Some(db_user_id),
        serde_json::to_value(&*body).expect("sync request should serialize"),
        &pool,
    )
    .await?;

    let token = modrinth::valid_token(&account)?;
    import::spawn_modrinth_job(
        job_id,
        token,
        body.project_ids.clone(),
        body.dry_run,
        pool,
        redis,
        file_host,
        search_state,
    );

    Ok(web::Json(StartSyncResponse { job_id }))
}

#[get("/sync/jobs/{job_id}")]
pub async fn get_sync_job(
    req: HttpRequest,
    path: web::Path<Uuid>,
    pool: web::Data<PgPool>,
    redis: web::Data<RedisPool>,
    session_queue: web::Data<AuthQueue>,
) -> Result<web::Json<SyncJob>, ApiError> {
    let user = get_user_from_headers(
        &req,
        &**pool,
        &redis,
        &session_queue,
        Scopes::PROJECT_READ,
    )
    .await
    .auth_context("authenticating API request")?;

    let job = load_job(*path, &pool, &redis).await?;
    if job.target_user_id != user.user.id
        && !user.scopes.contains(Scopes::MODERATION_READ)
    {
        return Err(ApiError::NotFound(anyhow!("sync job not found")));
    }

    Ok(web::Json(job.response))
}

pub(crate) struct SyncAccount {
    pub user_id: i64,
    pub external_user_id: String,
    pub access_token_encrypted: String,
    pub token_expires_at: Option<DateTime<Utc>>,
}

pub(crate) async fn load_account(
    user_id: DBUserId,
    pool: &PgPool,
    _redis: &RedisPool,
) -> Result<SyncAccount, ApiError> {
    let row = sqlx::query!(
        r#"
        SELECT user_id, external_user_id, access_token_encrypted, token_expires_at
        FROM sync_accounts
        WHERE user_id = $1 AND provider = 'modrinth'
        "#,
        user_id.0,
    )
    .fetch_optional(pool)
    .await
    .internal_context("fetching sync account")?
    .ok_or_else(|| {
        ApiError::Request(anyhow!(
            "Modrinth account is not connected; connect it first"
        ))
    })?;

    Ok(SyncAccount {
        user_id: row.user_id,
        // note: stored as a database id, used only for diagnostics
        // by callers that already know the account owner

        external_user_id: row.external_user_id,
        access_token_encrypted: row.access_token_encrypted,
        token_expires_at: row.token_expires_at,
    })
}

pub(crate) async fn create_job(
    provider: &str,
    target_user_id: DBUserId,
    created_by: Option<DBUserId>,
    request: serde_json::Value,
    pool: &PgPool,
) -> Result<Uuid, ApiError> {
    let id = Uuid::new_v4();
    sqlx::query!(
        r#"
        INSERT INTO sync_jobs (id, provider, target_user_id, created_by, request)
        VALUES ($1, $2, $3, $4, $5)
        "#,
        id,
        provider,
        target_user_id.0,
        created_by.map(|id| id.0),
        request,
    )
    .execute(pool)
    .await
    .map_err(|err| {
        if err.as_database_error().is_some_and(|err| {
            err.constraint() == Some("sync_jobs_active_per_target")
        }) {
            ApiError::Request(anyhow!(
                "a sync job is already running for this provider"
            ))
        } else {
            ApiError::Internal(err.into())
        }
    })?;
    Ok(id)
}

struct LoadedJob {
    target_user_id: ariadne::ids::UserId,
    response: SyncJob,
}

async fn load_job(
    job_id: Uuid,
    pool: &PgPool,
    _redis: &RedisPool,
) -> Result<LoadedJob, ApiError> {
    let job = sqlx::query!(
        r#"
        SELECT id, provider, target_user_id, status,
            stats AS "stats: sqlx::types::Json<serde_json::Value>",
            error, created_at, started_at, finished_at
        FROM sync_jobs
        WHERE id = $1
        "#,
        job_id,
    )
    .fetch_optional(pool)
    .await
    .internal_context("fetching sync job")?
    .ok_or_else(|| ApiError::NotFound(anyhow!("sync job not found")))?;

    let errors = sqlx::query!(
        r#"
        SELECT external_project_id, message, created_at
        FROM sync_job_errors
        WHERE job_id = $1
        ORDER BY created_at ASC
        LIMIT 100
        "#,
        job_id,
    )
    .fetch_all(pool)
    .await
    .internal_context("fetching sync job errors")?
    .into_iter()
    .map(|row| SyncJobError {
        external_project_id: row.external_project_id,
        message: row.message,
        created_at: row.created_at,
    })
    .collect();

    Ok(LoadedJob {
        target_user_id: ariadne::ids::UserId(row_user_id(job.target_user_id)),
        response: SyncJob {
            id: job.id,
            provider: job.provider,
            status: job.status,
            stats: job.stats.0,
            error: job.error,
            created_at: job.created_at,
            started_at: job.started_at,
            finished_at: job.finished_at,
            errors,
        },
    })
}

fn row_user_id(id: i64) -> u64 {
    id as u64
}

pub(crate) use modrinth::ModrinthUser;

/// Used by the admin CurseForge sync endpoint.
pub(crate) async fn create_admin_job(
    provider: &str,
    target_user_id: DBUserId,
    created_by: Option<DBUserId>,
    request: serde_json::Value,
    pool: &PgPool,
) -> Result<Uuid, ApiError> {
    create_job(provider, target_user_id, created_by, request, pool).await
}
