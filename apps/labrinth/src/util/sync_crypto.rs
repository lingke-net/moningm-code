use aes_gcm::aead::Aead;
use aes_gcm::{Aes256Gcm, KeyInit, Nonce};
use anyhow::{Context, Result, anyhow};
use base64::Engine;
use base64::engine::general_purpose::STANDARD;

use crate::env::ENV;

fn key() -> Result<Vec<u8>> {
    let encoded = &ENV.SYNC_TOKEN_ENCRYPTION_KEY;
    if encoded.is_empty() {
        return Err(anyhow!("`SYNC_TOKEN_ENCRYPTION_KEY` is not configured"));
    }
    let key = STANDARD
        .decode(encoded)
        .context("decoding `SYNC_TOKEN_ENCRYPTION_KEY`")?;
    if key.len() != 32 {
        return Err(anyhow!(
            "`SYNC_TOKEN_ENCRYPTION_KEY` must decode to 32 bytes"
        ));
    }
    Ok(key)
}

pub fn encrypt_sync_token(token: &str) -> Result<String> {
    let cipher = Aes256Gcm::new_from_slice(&key()?)
        .map_err(|err| anyhow!("invalid sync encryption key: {err}"))?;
    let nonce = rand::random::<[u8; 12]>();
    let ciphertext = cipher
        .encrypt(Nonce::from_slice(&nonce), token.as_bytes())
        .map_err(|err| anyhow!("encrypting sync token: {err}"))?;
    let mut combined = nonce.to_vec();
    combined.extend_from_slice(&ciphertext);
    Ok(STANDARD.encode(combined))
}

pub fn decrypt_sync_token(encrypted: &str) -> Result<String> {
    let cipher = Aes256Gcm::new_from_slice(&key()?)
        .map_err(|err| anyhow!("invalid sync encryption key: {err}"))?;
    let combined = STANDARD
        .decode(encrypted)
        .context("decoding encrypted sync token")?;
    if combined.len() < 13 {
        return Err(anyhow!("encrypted sync token is too short"));
    }
    let (nonce, ciphertext) = combined.split_at(12);
    let plaintext = cipher
        .decrypt(Nonce::from_slice(nonce), ciphertext)
        .map_err(|err| anyhow!("decrypting sync token: {err}"))?;
    String::from_utf8(plaintext).context("sync token is not valid UTF-8")
}
