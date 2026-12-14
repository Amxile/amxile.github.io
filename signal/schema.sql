-- BUREAU OF OBSERVATION · receiving addresses (waitlist). One row per address.
CREATE TABLE IF NOT EXISTS receivers (
  n          INTEGER PRIMARY KEY AUTOINCREMENT,   -- record number shown on the receipt (RCV 0001 …)
  email      TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,                       -- ISO 8601, UTC
  fixity     TEXT NOT NULL,                       -- first 8 hex of SHA-256(n|email|created_at)
  lang       TEXT,                                -- browser language, for writing the one notice
  src        TEXT                                 -- which page: root, rinko, qr …
);
-- Rate limit: one row per (hashed IP, hour). No raw IP is kept.
CREATE TABLE IF NOT EXISTS hits (
  k     TEXT PRIMARY KEY,
  count INTEGER NOT NULL
);
