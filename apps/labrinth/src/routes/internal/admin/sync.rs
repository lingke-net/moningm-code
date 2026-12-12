use crate::auth::get_user_from_headers;
use crate::database::PgPool;
use crate::database::models::{DBUser, DBUserId};
use crate::env::ENV;
use crate::models::pats::Scopes;
use crate::queue::session::AuthQueue;
use crate::routes::ApiError;
use crate::routes::v3::sync;
use crate::search::SearchState;
use crate::util::error::{ApiContext as _, Context as _};
use actix_web::{HttpRequest, post, web};
use anyhow::anyhow;
use serde::{Deserialize, Serialize};
use uuid::Uuid;
use xredis::RedisPool;

pub fn config(cfg: &mut web::ServiceConfig) {
    cfg.service(start_curseforge_sync);
}

#[derive(Debug, Deserialize, Serialize)]
pub struct CurseForgeSyncRequest {
    #[serde(default)]
    pub owner_user_id: Option<String>,
    #[serde(default)]
    pub project_ids: Vec<i64>,
    #[serde(default)]
    pub author_ids: Vec<i64>,
    #[serde(default)]
    pub primary_author_ids: Vec<i64>,
}

#[derive(Debug, Serialize, utoipa::ToSchema)]
pub struct CurseForgeSyncResponse {
    pub job_id: Uuid,
}

#[post("/sync/curseforge")]
pub async fn start_curseforge_sync(
    req: HttpRequest,
    body: web::Json<CurseForgeSyncRequest>,
    pool: web::Data<PgPool>,
    redis: web::Data<RedisPool>,
    search_state: web::Data<SearchState>,
    session_queue: web::Data<AuthQueue>,
) -> Result<web::Json<CurseForgeSyncResponse>, ApiError> {
    let actor = get_user_from_headers(
        &req,
        &**pool,
        &redis,
        &session_queue,
        Scopes::ADMIN_WRITE,
    )
    .await
    .auth_context("authenticating admin API request")?;

    let body = body.into_inner();
    if body.project_ids.is_empty()
        && body.author_ids.is_empty()
        && body.primary_author_ids.is_empty()
    {
        return Err(ApiError::Request(anyhow!(
            "at least one CurseForge project or author id is required"
        )));
    }
    if ENV.CURSEFORGE_API_KEY.is_empty() {
        return Err(ApiError::Internal(anyhow!(
            "`CURSEFORGE_API_KEY` is not configured"
        )));
    }

    let owner_id = body
        .owner_user_id
        .as_deref()
        .or({
            if ENV.CURSEFORGE_SYNC_OWNER_USER_ID.is_empty() {
                None
            } else {
                Some(ENV.CURSEFORGE_SYNC_OWNER_USER_ID.as_str())
            }
        })
        .ok_or_else(|| {
            ApiError::Request(anyhow!(
                "owner_user_id or CURSEFORGE_SYNC_OWNER_USER_ID is required"
            ))
        })?;

    let owner_id = ariadne::ids::base62_impl::parse_base62(owner_id)
        .map_err(|_| ApiError::Request(anyhow!("invalid owner user id")))?;
    let owner_id = DBUserId(owner_id as i64);
    DBUser::get_id(owner_id, &**pool, &redis)
        .await
        .internal_context("fetching CurseForge sync owner")?
        .ok_or_else(|| ApiError::NotFound(anyhow!("owner user not found")))?;

    let job_id = sync::create_admin_job(
        "curseforge",
        owner_id,
        Some(actor.user.id.into()),
        serde_json::to_value(&body).expect("sync request should serialize"),
        &pool,
    )
    .await?;

    sync::curseforge::spawn_job(
        job_id,
        body.project_ids,
        body.author_ids,
        body.primary_author_ids,
        owner_id,
        pool,
        redis,
        search_state,
    );

    Ok(web::Json(CurseForgeSyncResponse { job_id }))
}
