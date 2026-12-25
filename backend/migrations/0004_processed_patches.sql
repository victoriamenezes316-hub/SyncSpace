CREATE TABLE IF NOT EXISTS processed_patches (
    board_id TEXT NOT NULL,
    patch_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    payload_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,

    PRIMARY KEY (board_id, patch_id),

    FOREIGN KEY (board_id)
        REFERENCES boards(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_processed_patches_created
ON processed_patches(created_at);
