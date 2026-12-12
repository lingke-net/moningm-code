use crate::env::ENV;
use crate::routes::ApiError;
use crate::util::error::Context as _;
use crate::util::http::HTTP_CLIENT;
use actix_web::HttpRequest;
use anyhow::anyhow;
use chrono::Utc;
use hmac::{Hmac, KeyInit, Mac};
use serde::{Deserialize, Serialize};
use sha2::Sha256;
use std::collections::HashMap;
use xredis::RedisPool;

const USED_GEETEST_NAMESPACE: &str = "used_geetest:v1";
const CAPTCHA_TOKEN_LIFETIME_SECS: i64 = 300;
const CAPTCHA_MAX_AGE_SECS: i64 = 300;
const CAPTCHA_MAX_FUTURE_SKEW_SECS: i64 = 60;

/// Captcha result returned by the GeeTest v4 client after a successful
/// challenge.
#[derive(Debug, Clone, Serialize, Deserialize, utoipa::ToSchema)]
pub struct GeetestCaptcha {
    pub lot_number: String,
    pub captcha_output: String,
    pub pass_token: String,
    pub gen_time: String,
}

pub fn captcha_enabled() -> bool {
    !ENV.GEETEST_CAPTCHA_KEY.is_empty()
        && ENV.GEETEST_CAPTCHA_KEY != "none"
}

pub async fn check_captcha(
    _req: &HttpRequest,
    captcha: &GeetestCaptcha,
    redis: &RedisPool,
) -> Result<bool, ApiError> {
    let key = &ENV.GEETEST_CAPTCHA_KEY;

    if key.is_empty() || key == "none" {
        tracing::info!("GeeTest captcha key not set, skipping check");
        return Ok(true);
    }

    let captcha_id = &ENV.GEETEST_CAPTCHA_ID;
    if captcha_id.is_empty() {
        return Err(ApiError::Internal(anyhow!(
            "GeeTest captcha id is not configured"
        )));
    }

    if !captcha_is_fresh(&captcha.gen_time) {
        return Ok(false);
    }

    let mut mac: Hmac<Sha256> = Hmac::new_from_slice(key.as_bytes())
        .map_err(|err| ApiError::Internal(anyhow!(err)))?;
    mac.update(captcha.lot_number.as_bytes());
    let sign_token = hex::encode(mac.finalize().into_bytes());

    let mut form = HashMap::new();
    form.insert("lot_number", captcha.lot_number.as_str());
    form.insert("captcha_output", captcha.captcha_output.as_str());
    form.insert("pass_token", captcha.pass_token.as_str());
    form.insert("gen_time", captcha.gen_time.as_str());
    form.insert("sign_token", sign_token.as_str());

    #[derive(Deserialize)]
    struct Response {
        status: String,
        result: String,
        reason: Option<String>,
    }

    let url = format!(
        "{}/validate?captcha_id={}",
        ENV.GEETEST_API_SERVER.trim_end_matches('/'),
        urlencoding::encode(captcha_id),
    );

    let response = HTTP_CLIENT.post(&url).form(&form).send().await;

    let response = match response {
        Ok(response) => response,
        Err(err) => {
            tracing::error!("GeeTest validate request failed: {err:#}");
            return Ok(ENV.GEETEST_FAIL_OPEN);
        }
    };

    let response = match response.error_for_status() {
        Ok(response) => response,
        Err(err) => {
            tracing::error!("GeeTest validate response was not successful: {err:#}");
            return Ok(ENV.GEETEST_FAIL_OPEN);
        }
    };

    let response: Response = match response.json().await {
        Ok(response) => response,
        Err(err) => {
            tracing::error!("GeeTest validate response was invalid: {err:#}");
            return Ok(ENV.GEETEST_FAIL_OPEN);
        }
    };

    if response.status != "success" || response.result != "success" {
        tracing::warn!(
            reason = response.reason.unwrap_or_default(),
            "GeeTest captcha validation failed"
        );
        return Ok(false);
    }

    mark_token_used(&captcha.lot_number, redis).await
}

fn captcha_is_fresh(gen_time: &str) -> bool {
    let Ok(gen_time) = gen_time.parse::<i64>() else {
        return false;
    };
    let now = Utc::now().timestamp();
    let age = now.saturating_sub(gen_time);
    age <= CAPTCHA_MAX_AGE_SECS
        && gen_time.saturating_sub(now) <= CAPTCHA_MAX_FUTURE_SKEW_SECS
}

/// GeeTest has been observed accepting replayed challenges, so single use is
/// enforced here as well. Returns `false` if the challenge was already used.
async fn mark_token_used(
    lot_number: &str,
    redis: &RedisPool,
) -> Result<bool, ApiError> {
    let mut conn = redis
        .connect()
        .await
        .internal_context("connecting to Redis")?;
    let key = conn
        .key()
        .with_slot(USED_GEETEST_NAMESPACE, lot_number, lot_number);

    let newly_set: Option<String> = redis::cmd("SET")
        .arg(&key)
        .arg("")
        .arg("NX")
        .arg("EX")
        .arg(CAPTCHA_TOKEN_LIFETIME_SECS)
        .query_async(&mut conn)
        .await
        .internal_context("marking captcha token as used")?;

    Ok(newly_set.is_some())
}

#[cfg(test)]
mod tests {
    use super::captcha_is_fresh;

    #[test]
    fn rejects_stale_and_future_captcha_timestamps() {
        let now = chrono::Utc::now().timestamp();
        assert!(captcha_is_fresh(&now.to_string()));
        assert!(!captcha_is_fresh(&(now - 301).to_string()));
        assert!(!captcha_is_fresh(&(now + 61).to_string()));
        assert!(!captcha_is_fresh("not-a-number"));
    }
}
