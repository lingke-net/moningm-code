use crate::auth::get_user_from_headers;
use crate::database::PgPool;
use crate::database::models::session_item::DBSession;
use crate::database::models::user_lock_item::DBUserLock;
use crate::database::models::{DBUser, DBUserId};
use crate::models::pats::Scopes;
use crate::file_hosting::{FileHost, FileHostPublicity};
use crate::models::users::Role;
use crate::queue::session::AuthQueue;
use crate::routes::internal::globals::GLOBALS;
use crate::util::img::upload_image_optimized;
use crate::util::routes::read_limited_from_payload;
use crate::routes::ApiError;
use crate::util::error::{ApiContext as _, Context as _};
use actix_web::{HttpRequest, get, patch, put, web};
use anyhow::anyhow;
use argon2::{Argon2, PasswordHasher};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use validator::Validate;
use xredis::RedisPool;

pub fn config(cfg: &mut web::ServiceConfig) {
    cfg.service(list_users)
        .service(get_user)
        .service(edit_user)
        .service(set_role)
        .service(upload_avatar);
}

#[derive(Debug, Serialize, utoipa::ToSchema)]
pub struct AdminUser {
    pub id: String,
    pub username: String,
    pub email: Option<String>,
    pub email_verified: bool,
    pub role: String,
    pub badges: i64,
    pub avatar_url: Option<String>,
    pub created: DateTime<Utc>,
    pub has_password: bool,
    pub has_totp: bool,
    pub locked: bool,
    pub lock_reason: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UserListQuery {
    #[serde(default)]
    pub query: Option<String>,
    #[serde(default = "default_limit")]
    pub limit: i64,
    #[serde(default)]
    pub offset: i64,
}

fn default_limit() -> i64 {
    25
}

#[derive(Debug, Serialize)]
pub struct UserListResponse {
    pub users: Vec<AdminUser>,
    pub total: i64,
}

#[get("/users")]
pub async fn list_users(
    req: HttpRequest,
    query: web::Query<UserListQuery>,
    pool: web::Data<PgPool>,
    redis: web::Data<RedisPool>,
    session_queue: web::Data<AuthQueue>,
) -> Result<web::Json<UserListResponse>, ApiError> {
    require_admin(&req, &pool, &redis, &session_queue, false).await?;

    let query = query.into_inner();
    let limit = query.limit.clamp(1, 100);
    let offset = query.offset.max(0);
    let search = query
        .query
        .map(|query| format!("%{}%", query.trim().to_lowercase()))
        .filter(|query| query != "%%");

    let rows = sqlx::query!(
        r#"
        SELECT id, username, email, email_verified, role, badges, avatar_url,
            created, password IS NOT NULL AS "has_password!", totp_secret IS NOT NULL AS "has_totp!",
            ul.reason AS "lock_reason?"
        FROM users
        LEFT JOIN user_locks ul ON ul.user_id = users.id
        WHERE $1::text IS NULL
            OR LOWER(username) LIKE $1::text
            OR LOWER(COALESCE(email, '')) LIKE $1::text
        ORDER BY created DESC
        LIMIT $2 OFFSET $3
        "#,
        search.as_deref(),
        limit,
        offset,
    )
    .fetch_all(&**pool)
    .await
    .internal_context("listing admin users")?;

    let total = sqlx::query_scalar!(
        r#"
        SELECT COUNT(*) AS "count!"
        FROM users
        WHERE $1::text IS NULL
            OR LOWER(username) LIKE $1::text
            OR LOWER(COALESCE(email, '')) LIKE $1::text
        "#,
        search.as_deref(),
    )
    .fetch_one(&**pool)
    .await
    .internal_context("counting admin users")?;

    Ok(web::Json(UserListResponse {
        users: rows
            .into_iter()
            .map(|row| AdminUser {
                id: crate::models::ids::UserId(row.id as u64).to_string(),
                username: row.username,
                email: row.email,
                email_verified: row.email_verified,
                role: row.role,
                badges: row.badges,
                avatar_url: row.avatar_url,
                created: row.created,
                has_password: row.has_password,
                has_totp: row.has_totp,
                locked: row.lock_reason.is_some(),
                lock_reason: row.lock_reason,
            })
            .collect(),
        total,
    }))
}

#[get("/users/{id}")]
pub async fn get_user(
    req: HttpRequest,
    path: web::Path<String>,
    pool: web::Data<PgPool>,
    redis: web::Data<RedisPool>,
    session_queue: web::Data<AuthQueue>,
) -> Result<web::Json<AdminUser>, ApiError> {
    require_admin(&req, &pool, &redis, &session_queue, false).await?;
    let user = DBUser::get(&path.into_inner(), &**pool, &redis)
        .await
        .internal_context("fetching admin user")?
        .ok_or_else(|| ApiError::NotFound(anyhow!("user not found")))?;
    Ok(web::Json(admin_user(user)))
}

#[derive(Debug, Deserialize, Validate)]
pub struct EditAdminUser {
    #[validate(
        length(min = 1, max = 39),
        regex(path = *crate::util::validate::RE_URL_SAFE)
    )]
    pub username: Option<String>,
    pub email: Option<String>,
    pub email_verified: Option<bool>,
    pub password: Option<String>,
    pub avatar_url: Option<String>,
    pub role: Option<String>,
    pub badges: Option<i64>,
    pub banned: Option<bool>,
    pub ban_reason: Option<String>,
}

#[patch("/users/{id}")]
pub async fn edit_user(
    req: HttpRequest,
    path: web::Path<String>,
    body: web::Json<EditAdminUser>,
    pool: web::Data<PgPool>,
    redis: web::Data<RedisPool>,
    session_queue: web::Data<AuthQueue>,
) -> Result<(), ApiError> {
    let actor = require_admin(&req, &pool, &redis, &session_queue, true).await?;
    body.validate()
        .map_err(|err| ApiError::Request(anyhow!(err)))?;
    let target = DBUser::get(&path.into_inner(), &**pool, &redis)
        .await
        .internal_context("fetching admin user")?
        .ok_or_else(|| ApiError::NotFound(anyhow!("user not found")))?;

    if target.id == actor.user.id.into()
        && (body.banned == Some(true)
            || body
                .role
                .as_deref()
                .is_some_and(|role| role == "developer"))
    {
        return Err(ApiError::Request(anyhow!(
            "you cannot ban or demote yourself"
        )));
    }
    if matches!(Role::from_string(&target.role), Role::Admin)
        && !matches!(
            actor.scopes.contains(Scopes::ADMIN_WRITE),
            true
        )
    {
        return Err(ApiError::Auth(anyhow!("insufficient permissions")));
    }

    let mut txn = pool
        .begin()
        .await
        .internal_context("starting admin user update transaction")?;
    let mut old_username = None;

    if let Some(username) = &body.username {
        let existing = DBUser::get(username, &**pool, &redis)
            .await
            .internal_context("checking username")?;
        if existing.is_some_and(|user| user.id != target.id) {
            return Err(ApiError::Request(anyhow!("username is already taken")));
        }
        old_username = Some(target.username.clone());
        sqlx::query!(
            "UPDATE users SET username = $1 WHERE id = $2",
            username,
            target.id,
        )
        .execute(&mut *txn)
        .await
        .internal_context("updating username")?;
    }

    if let Some(email) = &body.email {
        let email = email.trim();
        if email.is_empty() {
            return Err(ApiError::Request(anyhow!("email cannot be empty")));
        }
        let existing = DBUser::get_by_case_insensitive_email(email, &**pool)
            .await
            .internal_context("checking email")?;
        if existing.iter().any(|id| *id != target.id) {
            return Err(ApiError::Request(anyhow!(
                "email address is already registered"
            )));
        }
        sqlx::query!(
            "UPDATE users SET email = $1 WHERE id = $2",
            email,
            target.id,
        )
        .execute(&mut *txn)
        .await
        .internal_context("updating email")?;
    }

    if let Some(email_verified) = body.email_verified {
        sqlx::query!(
            "UPDATE users SET email_verified = $1 WHERE id = $2",
            email_verified,
            target.id,
        )
        .execute(&mut *txn)
        .await
        .internal_context("updating email verification")?;
    }

    if let Some(password) = &body.password {
        if password.len() < 8 || password.len() > 256 {
            return Err(ApiError::Request(anyhow!(
                "password must be between 8 and 256 characters"
            )));
        }
        let hasher = Argon2::default();
        let salt = rand::random::<[u8; 16]>();
        let password_hash = hasher
            .hash_password_with_salt(password.as_bytes(), &salt)
            .internal_context("hashing password")?
            .to_string();
        sqlx::query!(
            "UPDATE users SET password = $1 WHERE id = $2",
            password_hash,
            target.id,
        )
        .execute(&mut *txn)
        .await
        .internal_context("updating password")?;
        DBSession::remove_all_for_user(target.id, &mut txn)
            .await
            .internal_context("revoking user sessions")?;
    }

    if let Some(avatar_url) = &body.avatar_url {
        let avatar_url = avatar_url.trim();
        let avatar_url = if avatar_url.is_empty() {
            None
        } else {
            Some(avatar_url)
        };
        if avatar_url.is_some_and(|url| {
            !(url.starts_with("https://") || url.starts_with("http://"))
                || url.len() > 2048
        }) {
            return Err(ApiError::Request(anyhow!("invalid avatar URL")));
        }
        sqlx::query!(
            "UPDATE users SET avatar_url = $1, raw_avatar_url = NULL WHERE id = $2",
            avatar_url,
            target.id,
        )
        .execute(&mut *txn)
        .await
        .internal_context("updating avatar URL")?;
    }

    if let Some(role) = &body.role {
        if !matches!(role.as_str(), "developer" | "moderator" | "admin") {
            return Err(ApiError::Request(anyhow!("invalid role")));
        }
        sqlx::query!(
            "UPDATE users SET role = $1 WHERE id = $2",
            role,
            target.id,
        )
        .execute(&mut *txn)
        .await
        .internal_context("updating role")?;
    }

    if let Some(badges) = body.badges {
        sqlx::query!(
            "UPDATE users SET badges = $1 WHERE id = $2",
            badges,
            target.id,
        )
        .execute(&mut *txn)
        .await
        .internal_context("updating badges")?;
    }

    if let Some(banned) = body.banned {
        if banned {
            if DBUserLock::exists(target.id, &mut *txn)
                .await
                .internal_context("checking user lock")?
            {
            } else {
                DBUserLock::upsert(
                    target.id,
                    actor.user.id.into(),
                    body.ban_reason
                        .as_deref()
                        .unwrap_or("No reason provided"),
                    &mut *txn,
                )
                .await
                .internal_context("locking user")?;
            }
            DBSession::remove_all_for_user(target.id, &mut txn)
                .await
                .internal_context("revoking banned user sessions")?;
        } else {
            DBUserLock::delete(target.id, &mut *txn)
                .await
                .internal_context("unlocking user")?;
        }
    }

    txn.commit()
        .await
        .internal_context("committing admin user update")?;

    DBUser::clear_caches(
        &[(target.id, old_username.or(Some(target.username.clone())))],
        &redis,
    )
    .await
    .internal_context("clearing user cache")?;

    Ok(())
}

#[derive(Debug, Deserialize)]
pub struct SetRoleRequest {
    pub role: String,
}

#[put("/users/{id}/role")]
pub async fn set_role(
    req: HttpRequest,
    path: web::Path<String>,
    body: web::Json<SetRoleRequest>,
    pool: web::Data<PgPool>,
    redis: web::Data<RedisPool>,
    session_queue: web::Data<AuthQueue>,
) -> Result<(), ApiError> {
    require_admin(&req, &pool, &redis, &session_queue, true).await?;
    if !matches!(
        body.role.as_str(),
        "developer" | "moderator" | "admin"
    ) {
        return Err(ApiError::Request(anyhow!("invalid role")));
    }
    let target = DBUser::get(&path.into_inner(), &**pool, &redis)
        .await
        .internal_context("fetching admin user")?
        .ok_or_else(|| ApiError::NotFound(anyhow!("user not found")))?;

    sqlx::query!(
        "UPDATE users SET role = $1 WHERE id = $2",
        body.role,
        target.id,
    )
    .execute(&**pool)
    .await
    .internal_context("updating role")?;

    DBUser::clear_caches(
        &[(target.id, Some(target.username))],
        &redis,
    )
    .await
    .internal_context("clearing user cache")?;
    Ok(())
}

#[derive(Deserialize)]
pub struct AvatarExtension {
    pub ext: String,
}

#[put("/users/{id}/avatar")]
pub async fn upload_avatar(
    req: HttpRequest,
    path: web::Path<String>,
    ext: web::Query<AvatarExtension>,
    pool: web::Data<PgPool>,
    redis: web::Data<RedisPool>,
    file_host: web::Data<dyn FileHost>,
    mut payload: web::Payload,
    session_queue: web::Data<AuthQueue>,
) -> Result<(), ApiError> {
    require_admin(&req, &pool, &redis, &session_queue, true).await?;
    let target = DBUser::get(&path.into_inner(), &**pool, &redis)
        .await
        .internal_context("fetching admin user")?
        .ok_or_else(|| ApiError::NotFound(anyhow!("user not found")))?;

    let bytes = read_limited_from_payload(
        &mut payload,
        GLOBALS.max_user_icon_size,
        format!(
            "icons must be smaller than {}",
            humansize::format_size(
                GLOBALS.max_user_icon_size,
                humansize::BINARY
            )
        ),
    )
    .await?;

    let user_id = crate::models::ids::UserId(target.id.0 as u64);
    let upload_result = upload_image_optimized(
        &format!("data/{user_id}"),
        FileHostPublicity::Public,
        bytes.freeze(),
        &ext.ext,
        Some(96),
        Some(1.0),
        &**file_host,
    )
    .await
    .internal_context("uploading avatar")?;

    sqlx::query!(
        "UPDATE users SET avatar_url = $1, raw_avatar_url = $2 WHERE id = $3",
        upload_result.url,
        upload_result.raw_url,
        target.id,
    )
    .execute(&**pool)
    .await
    .internal_context("updating avatar")?;

    DBUser::clear_caches(&[(target.id, Some(target.username))], &redis)
        .await
        .internal_context("clearing user cache")?;

    Ok(())
}

async fn require_admin(
    req: &HttpRequest,
    pool: &PgPool,
    redis: &RedisPool,
    session_queue: &AuthQueue,
    write: bool,
) -> Result<crate::auth::validate::UserWithScopes, ApiError> {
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

    Ok(user)
}

fn admin_user(user: DBUser) -> AdminUser {
    AdminUser {
        id: crate::models::ids::UserId(user.id.0 as u64).to_string(),
        username: user.username,
        email: user.email,
        email_verified: user.email_verified,
        role: user.role,
        badges: user.badges.bits() as i64,
        avatar_url: user.avatar_url,
        created: user.created,
        has_password: user.password.is_some(),
        has_totp: user.totp_secret.is_some(),
        locked: user.lock.is_some(),
        lock_reason: user.lock.map(|lock| lock.reason),
    }
}
