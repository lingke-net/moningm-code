pub const MRPACK_MIME_TYPE: &str = "application/x-modrinth-modpack+zip";

pub fn get_image_content_type(extension: &str) -> Option<&'static str> {
    match extension {
        "bmp" => Some("image/bmp"),
        "gif" => Some("image/gif"),
        "jpeg" | "jpg" => Some("image/jpeg"),
        "png" => Some("image/png"),
        "webp" => Some("image/webp"),
        _ => None,
    }
}

pub fn get_image_ext(content_type: &str) -> Option<&'static str> {
    match content_type {
        "image/bmp" => Some("bmp"),
        "image/gif" => Some("gif"),
        "image/jpeg" => Some("jpg"),
        "image/png" => Some("png"),
        "image/webp" => Some("webp"),
        _ => None,
    }
}

pub fn project_file_type(ext: &str) -> Option<&str> {
    // Notify #mr-devops before adding new filetype.
    match ext.to_ascii_lowercase().as_str() {
        "jar" => Some("application/java-archive"),
        "zip" | "litemod" => Some("application/zip"),
        "mrpack" => Some(MRPACK_MIME_TYPE),
        "asc" | "gpg" | "sig" => Some("application/pgp-signature"),
        "exe" => Some("application/vnd.microsoft.portable-executable"),
        "msi" => Some("application/x-msi"),
        "dmg" => Some("application/x-apple-diskimage"),
        "pkg" | "appimage" => Some("application/octet-stream"),
        "deb" => Some("application/vnd.debian.binary-package"),
        "rpm" => Some("application/x-rpm"),
        "tar" => Some("application/x-tar"),
        "gz" => Some("application/gzip"),
        _ => None,
    }
}
