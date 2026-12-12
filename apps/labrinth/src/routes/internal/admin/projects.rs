use crate::auth::get_user_from_headers;
use crate::database::models::team_item::DBTeamMember;
use crate::database::models::{self, DBProject, DBUserId, DBUser};
use crate::database::PgPool;
use crate::models::pats::Scopes;
use crate::models::projects::{
    MonetizationStatus, ProjectVisibility, ReviewOutcome,
};
use crate::models::teams::{
    DEFAULT_ROLE, ProjectPermissions,
};
use crate::queue::session::AuthQueue;
use crate::routes::ApiError;
use crate::util::error::Context as _;
use actix_web::{HttpRequest, get, patch, web};
use anyhow::anyhow;
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use rust_decimal::Decimal;
use xredis::RedisPool;

pub fn config(cfg: &mut web::ServiceConfig) {
    cfg.service(list_projects)
        .service(get_project)
        .service(change_owner);
}

#[derive(Debug, Serialize, utoipa::ToSchema)]
pub struct AdminProject {
    pub id: String,
    pub slug: Option<String>,
    pub name: String,
    pub summary: String,
    pub icon_url: Option<String>,
    pub visibility: ProjectVisibility,
    pub review_outcome: ReviewOutcome,
    pub monetization_status: MonetizationStatus,
    pub team_id: String,
    pub owner_id: Option<String>,
    pub owner_username: Option<String>,
    pub provider: Option<String>,
    pub external_project_id: Option<String>,
    pub external_project_url: Option<String>,
    pub last_synced_at: Option<DateTime<Utc>>,
}

#[derive(Debug, Deserialize)]
pub struct ProjectListQuery {
    #[serde(default)]
    pub query: Option<String>,
    #[serde(default)]
    pub owner_id: Option<String>,
    #[serde(default)]
    pub provider: Option<String>,
    #[serde(default)]
    pub external_id: Option<String>,
    #[serde(default = "default_limit")]
    pub limit: i64,
    #[serde(default)]
    pub offset: i64,
}

fn default_limit() -> i64 {
    25
}

#[derive(Debug, Serialize)]
pub struct ProjectListResponse {
    pub projects: Vec<AdminProject>,
    pub total: i64,
}

#[get("/projects")]
pub async fn list_projects(
    req: HttpRequest,
    query: web::Query<ProjectListQuery>,
    pool: web::Data<PgPool>,
    redis: web::Data<RedisPool>,
    session_queue: web::Data<AuthQueue>,
) -> Result<web::Json<ProjectListResponse>, ApiError> {
    require_admin(&req, &pool, &redis, &session_queue, false).await?;
    let query = query.into_inner();
    let search = query
        .query
        .map(|query| format!("%{}%", query.trim().to_lowercase()))
        .filter(|query| query != "%%");
    let owner_id = query
        .owner_id
        .as_deref()
        .and_then(|id| {
            ariadne::ids::base62_impl::parse_base62(id).ok()
        })
        .map(|id| id as i64);
    let limit = query.limit.clamp(1, 100);
    let offset = query.offset.max(0);

    let rows = sqlx::query!(
        r#"
        SELECT m.id AS "id!", m.slug,
            m.name::text AS "name!", m.summary::text AS "summary!",
            m.icon_url,
            m.visibility::text AS "visibility!",
            m.review_outcome::text AS "review_outcome!",
            m.monetization_status::text AS "monetization_status!",
            m.team_id AS "team_id!",
            owner.user_id AS "owner_id?", owner_username.username AS "owner_username?",
            sm.provider AS "provider?", sm.external_project_id AS "external_project_id?",
            sm.external_project_url,
            sm.last_synced_at AS "last_synced_at?"
        FROM mods m
        LEFT JOIN sync_mappings sm ON sm.local_project_id = m.id
        LEFT JOIN team_members owner ON owner.team_id = m.team_id AND owner.is_owner = TRUE
        LEFT JOIN users owner_username ON owner_username.id = owner.user_id
        WHERE (
            $1::text IS NULL
            OR LOWER(m.name) LIKE $1::text
            OR LOWER(COALESCE(m.slug, '')) LIKE $1::text
            OR ($4::text IS NOT NULL AND sm.external_project_id = $4::text)
        )
            AND ($2::bigint IS NULL OR owner.user_id = $2::bigint)
            AND ($3::text IS NULL OR sm.provider = $3::text)
        ORDER BY m.updated DESC
        LIMIT $5 OFFSET $6
        "#,
        search.as_deref(),
        owner_id,
        query.provider.as_deref(),
        query.external_id.as_deref(),
        limit,
        offset,
    )
    .fetch_all(&**pool)
    .await
    .internal_context("listing admin projects")?;

    let total = sqlx::query_scalar!(
        r#"
        SELECT COUNT(*) AS "count!"
        FROM mods m
        LEFT JOIN sync_mappings sm ON sm.local_project_id = m.id
        LEFT JOIN team_members owner ON owner.team_id = m.team_id AND owner.is_owner = TRUE
        WHERE (
            $1::text IS NULL
            OR LOWER(m.name) LIKE $1::text
            OR LOWER(COALESCE(m.slug, '')) LIKE $1::text
            OR ($4::text IS NOT NULL AND sm.external_project_id = $4::text)
        )
            AND ($2::bigint IS NULL OR owner.user_id = $2::bigint)
            AND ($3::text IS NULL OR sm.provider = $3::text)
        "#,
        search.as_deref(),
        owner_id,
        query.provider.as_deref(),
        query.external_id.as_deref(),
    )
    .fetch_one(&**pool)
    .await
    .internal_context("counting admin projects")?;

    Ok(web::Json(ProjectListResponse {
        projects: rows
            .into_iter()
            .map(|row| AdminProject {
                id: crate::models::ids::ProjectId(row.id as u64).to_string(),
                slug: row.slug,
                name: row.name,
                summary: row.summary,
                icon_url: row.icon_url,
                visibility: ProjectVisibility::from_string(&row.visibility),
                review_outcome: ReviewOutcome::from_string(&row.review_outcome),
                monetization_status: MonetizationStatus::from_string(
                    &row.monetization_status,
                ),
                team_id: crate::models::ids::TeamId(row.team_id as u64).to_string(),
                owner_id: row.owner_id.map(|id| {
                    ariadne::ids::UserId(id as u64).to_string()
                }),
                owner_username: row.owner_username,
                provider: row.provider,
                external_project_id: row.external_project_id,
                external_project_url: row.external_project_url,
                last_synced_at: row.last_synced_at,
            })
            .collect(),
        total,
    }))
}

#[get("/projects/{id}")]
pub async fn get_project(
    req: HttpRequest,
    path: web::Path<String>,
    pool: web::Data<PgPool>,
    redis: web::Data<RedisPool>,
    session_queue: web::Data<AuthQueue>,
) -> Result<web::Json<AdminProject>, ApiError> {
    require_admin(&req, &pool, &redis, &session_queue, false).await?;
    let id = path.into_inner();
    let row = sqlx::query!(
        r#"
        SELECT m.id AS "id!", m.slug,
            m.name::text AS "name!", m.summary::text AS "summary!",
            m.icon_url,
            m.visibility::text AS "visibility!",
            m.review_outcome::text AS "review_outcome!",
            m.monetization_status::text AS "monetization_status!",
            m.team_id AS "team_id!",
            owner.user_id AS "owner_id?", owner_username.username AS "owner_username?",
            sm.provider AS "provider?", sm.external_project_id AS "external_project_id?",
            sm.external_project_url,
            sm.last_synced_at AS "last_synced_at?"
        FROM mods m
        LEFT JOIN sync_mappings sm ON sm.local_project_id = m.id
        LEFT JOIN team_members owner ON owner.team_id = m.team_id AND owner.is_owner = TRUE
        LEFT JOIN users owner_username ON owner_username.id = owner.user_id
        WHERE m.id::text = $1 OR m.slug = $1
        "#,
        id,
    )
    .fetch_optional(&**pool)
    .await
    .internal_context("fetching admin project")?
    .ok_or_else(|| ApiError::NotFound(anyhow!("project not found")))?;

    Ok(web::Json(AdminProject {
        id: crate::models::ids::ProjectId(row.id as u64).to_string(),
        slug: row.slug,
        name: row.name,
        summary: row.summary,
        icon_url: row.icon_url,
        visibility: ProjectVisibility::from_string(&row.visibility),
        review_outcome: ReviewOutcome::from_string(&row.review_outcome),
        monetization_status: MonetizationStatus::from_string(
            &row.monetization_status,
        ),
        team_id: crate::models::ids::TeamId(row.team_id as u64).to_string(),
        owner_id: row.owner_id.map(|id| {
            ariadne::ids::UserId(id as u64).to_string()
        }),
        owner_username: row.owner_username,
        provider: row.provider,
        external_project_id: row.external_project_id,
        external_project_url: row.external_project_url,
        last_synced_at: row.last_synced_at,
    }))
}

#[derive(Debug, Deserialize)]
pub struct ChangeOwnerRequest {
    pub owner_user_id: String,
    #[serde(default)]
    pub remove_previous_owner: bool,
}

#[patch("/projects/{id}/owner")]
pub async fn change_owner(
    req: HttpRequest,
    path: web::Path<String>,
    body: web::Json<ChangeOwnerRequest>,
    pool: web::Data<PgPool>,
    redis: web::Data<RedisPool>,
    session_queue: web::Data<AuthQueue>,
) -> Result<(), ApiError> {
    require_admin(&req, &pool, &redis, &session_queue, true).await?;
    let project = DBProject::get(&path.into_inner(), &**pool, &redis)
        .await
        .internal_context("fetching project")?
        .ok_or_else(|| ApiError::NotFound(anyhow!("project not found")))?;

    if project.inner.organization_id.is_some() {
        return Err(ApiError::Request(anyhow!(
            "organization projects cannot be reassigned here"
        )));
    }

    let new_owner_id = ariadne::ids::base62_impl::parse_base62(
        &body.owner_user_id,
    )
    .map_err(|_| ApiError::Request(anyhow!("invalid owner user id")))?;
    let new_owner_id = DBUserId(new_owner_id as i64);
    let new_owner = DBUser::get_id(new_owner_id, &**pool, &redis)
        .await
        .internal_context("fetching new owner")?
        .ok_or_else(|| ApiError::NotFound(anyhow!("user not found")))?;

    if new_owner.lock.is_some() {
        return Err(ApiError::Request(anyhow!(
            "cannot transfer a project to a locked user"
        )));
    }

    let team_id = project.inner.team_id;
    let existing_member =
        DBTeamMember::get_from_user_id(team_id, new_owner_id, &**pool)
            .await
            .internal_context("fetching new owner team membership")?;

    let mut txn = pool
        .begin()
        .await
        .internal_context("starting ownership transfer transaction")?;

    if existing_member.is_none() {
        let member_id = models::generate_team_member_id(&mut txn)
            .await
            .internal_context("generating team member id")?;
        DBTeamMember::insert(
            &DBTeamMember {
                id: member_id,
                team_id,
                user_id: new_owner_id,
                role: DEFAULT_ROLE.to_string(),
                is_owner: false,
                permissions: ProjectPermissions::all(),
                organization_permissions: None,
                accepted: true,
                payouts_split: Decimal::ZERO,
                ordering: 0,
            },
            &mut txn,
        )
        .await
        .internal_context("adding new owner to team")?;
    }

    let members = DBTeamMember::get_from_team_full(team_id, &**pool, &redis)
        .await
        .internal_context("fetching team members")?;
    if let Some(previous_owner) = members.iter().find(|member| member.is_owner)
    {
        DBTeamMember::edit_team_member(
            team_id,
            previous_owner.user_id,
            None,
            None,
            None,
            None,
            None,
            None,
            Some(false),
            &mut txn,
        )
        .await
        .internal_context("removing previous owner")?;
        if body.remove_previous_owner {
            DBTeamMember::delete(
                team_id,
                previous_owner.user_id,
                &mut txn,
            )
            .await
            .internal_context("removing previous owner membership")?;
        }
    }

    DBTeamMember::edit_team_member(
        team_id,
        new_owner_id,
        Some(ProjectPermissions::all()),
        None,
        None,
        Some(true),
        None,
        None,
        Some(true),
        &mut txn,
    )
    .await
    .internal_context("making user owner")?;

    txn.commit()
        .await
        .internal_context("committing ownership transfer")?;

    DBProject::clear_cache(
        project.inner.id,
        project.inner.slug.clone(),
        Some(true),
        &redis,
    )
    .await
    .internal_context("clearing project cache")?;
    DBTeamMember::clear_cache(team_id, &redis)
        .await
        .internal_context("clearing team cache")?;

    Ok(())
}

async fn require_admin(
    req: &HttpRequest,
    pool: &PgPool,
    redis: &RedisPool,
    session_queue: &AuthQueue,
    write: bool,
) -> Result<(), ApiError> {
    let user = get_user_from_headers(
        req,
        pool,
        redis,
        session_queue,
        if write {
            Scopes::ADMIN_WRITE
        } else {
            Scopes::ADMIN_READ
        },
    )
    .await
    .auth_context("authenticating admin API request")?;
    if write && !user.scopes.contains(Scopes::ADMIN_WRITE) {
        return Err(ApiError::Auth(anyhow!("admin write scope required")));
    }
    Ok(())
}
