CREATE TABLE IF NOT EXISTS board_shapes (
    board_id TEXT NOT NULL,
    shape_id TEXT NOT NULL,
    content TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (board_id, shape_id),
    FOREIGN KEY (board_id)
        REFERENCES boards(id)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS board_sync_state (
    board_id TEXT PRIMARY KEY,
    revision INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (board_id)
        REFERENCES boards(id)
        ON DELETE CASCADE
);
