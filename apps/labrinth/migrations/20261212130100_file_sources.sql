ALTER TABLE files
    ADD COLUMN source TEXT NOT NULL DEFAULT 'local'
    CHECK (source IN ('local', 'modrinth', 'curseforge', 'external'));
