import "server-only";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

/** Every friend who joins with your link moves you up this many places. */
export const REF_BUMP = 10;
/** Sort key for the line: lower is nearer the front. Each counted referral jumps you past REF_BUMP people (the extra half wins the tie). */
export const RANK_SQL = `(2 * id - ${2 * REF_BUMP + 1} * refs)`;

let db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (db) return db;
  const file = path.resolve(/*turbopackIgnore: true*/ process.env.WAITLIST_DB_PATH?.trim() || "./data/waitlist.db");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const d = new DatabaseSync(file);
  d.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS signups (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      email       TEXT    NOT NULL,
      email_norm  TEXT    NOT NULL UNIQUE,
      x_handle    TEXT,
      wallet      TEXT    UNIQUE,
      code        TEXT    NOT NULL UNIQUE,
      token_hash  TEXT    NOT NULL UNIQUE,
      referred_by INTEGER REFERENCES signups(id),
      ref_counted INTEGER NOT NULL DEFAULT 0,
      refs        INTEGER NOT NULL DEFAULT 0,
      ip_hash     TEXT,
      created_at  INTEGER NOT NULL
    );
    DROP INDEX IF EXISTS signups_rank;
    CREATE INDEX IF NOT EXISTS signups_rank2 ON signups (${RANK_SQL}, id);
    CREATE INDEX IF NOT EXISTS signups_ref ON signups (referred_by);
    CREATE TABLE IF NOT EXISTS rate (
      k  TEXT    NOT NULL,
      w  INTEGER NOT NULL,
      n  INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (k, w)
    );
  `);
  db = d;
  return d;
}

export interface Row {
  id: number; email: string; x_handle: string | null; wallet: string | null; code: string;
  referred_by: number | null; ref_counted: number; refs: number; created_at: number;
}

export interface Status {
  position: number; total: number; ahead: number; behind: number; refs: number; code: string; number: number; joinedAt: number;
}

export function statusFor(row: Row): Status {
  const d = getDb();
  const key = 2 * row.id - (2 * REF_BUMP + 1) * row.refs;
  const ahead = (d.prepare(`SELECT COUNT(*) AS c FROM signups WHERE ${RANK_SQL} < ? OR (${RANK_SQL} = ? AND id < ?)`).get(key, key, row.id) as { c: number }).c;
  const total = countAll();
  const position = ahead + 1;
  return { position, total, ahead, behind: Math.max(0, total - position), refs: row.refs, code: row.code, number: row.id, joinedAt: row.created_at };
}

export function countAll(): number {
  return (getDb().prepare("SELECT COUNT(*) AS c FROM signups").get() as { c: number }).c;
}
