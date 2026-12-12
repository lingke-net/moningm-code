CREATE TABLE sync_accounts (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK (provider IN ('modrinth')),
    external_user_id TEXT NOT NULL,
    external_username TEXT,
    external_avatar_url TEXT,
    access_token_encrypted TEXT NOT NULL,
    token_expires_at TIMESTAMPTZ,
    connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, provider),
    UNIQUE (provider, external_user_id)
);

CREATE TABLE sync_mappings (
    id BIGSERIAL PRIMARY KEY,
    provider TEXT NOT NULL CHECK (provider IN ('modrinth', 'curseforge')),
    external_project_id TEXT NOT NULL,
    external_version_id TEXT,
    external_project_url TEXT,
    local_project_id BIGINT REFERENCES mods(id) ON DELETE CASCADE,
    local_version_id BIGINT REFERENCES versions(id) ON DELETE SET NULL,
    remote_updated_at TIMESTAMPTZ,
    last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (provider, external_project_id),
    UNIQUE (provider, external_version_id)
);

CREATE INDEX sync_mappings_local_project_idx
    ON sync_mappings(local_project_id);

CREATE TABLE sync_jobs (
    id UUID PRIMARY KEY,
    provider TEXT NOT NULL CHECK (provider IN ('modrinth', 'curseforge')),
    target_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    request JSONB NOT NULL DEFAULT '{}',
    status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'completed', 'partial', 'failed')),
    stats JSONB NOT NULL DEFAULT '{}',
    error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    started_at TIMESTAMPTZ,
    finished_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX sync_jobs_active_per_target
    ON sync_jobs(provider, target_user_id)
    WHERE status IN ('queued', 'running');

CREATE TABLE sync_job_errors (
    id BIGSERIAL PRIMARY KEY,
    job_id UUID NOT NULL REFERENCES sync_jobs(id) ON DELETE CASCADE,
    external_project_id TEXT,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
