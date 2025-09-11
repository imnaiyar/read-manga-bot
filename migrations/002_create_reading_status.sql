-- D1 migration: create reading_status table
CREATE TABLE IF NOT EXISTS reading_status (
    user_id TEXT NOT NULL,
    manga_id TEXT NOT NULL,
    manga_name TEXT NOT NULL,
    chapter_id TEXT NOT NULL,
    chapter_name TEXT NOT NULL,
    page INTEGER NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, manga_id)
);
