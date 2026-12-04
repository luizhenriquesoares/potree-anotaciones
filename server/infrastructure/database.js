import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const MIGRATIONS = [
  `CREATE TABLE annotations (
     id              TEXT PRIMARY KEY,
     scene_id        TEXT NOT NULL,
     name            TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
     description     TEXT NOT NULL DEFAULT '',
     position_x      REAL NOT NULL,
     position_y      REAL NOT NULL,
     position_z      REAL NOT NULL,
     camera_json     TEXT,
     version         INTEGER NOT NULL DEFAULT 1,
     created_at      TEXT NOT NULL,
     updated_at      TEXT NOT NULL
   );
   CREATE INDEX idx_annotations_scene ON annotations (scene_id, created_at);

   CREATE TABLE attachments (
     id              TEXT PRIMARY KEY,
     annotation_id   TEXT NOT NULL REFERENCES annotations (id) ON DELETE CASCADE,
     kind            TEXT NOT NULL CHECK (kind IN ('image', 'file')),
     original_name   TEXT NOT NULL,
     mime_type       TEXT NOT NULL,
     size_bytes      INTEGER NOT NULL,
     storage_key     TEXT NOT NULL UNIQUE,
     created_at      TEXT NOT NULL
   );
   CREATE INDEX idx_attachments_annotation ON attachments (annotation_id, created_at);`,
];

/**
 * Abre (o crea) la base SQLite y aplica las migraciones pendientes.
 * La versión del esquema se guarda en PRAGMA user_version.
 */
export function openDatabase(filePath) {
  if (filePath !== ':memory:') mkdirSync(dirname(filePath), { recursive: true });
  const db = new DatabaseSync(filePath);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  migrate(db);
  return db;
}

function migrate(db) {
  const { user_version: current } = db.prepare('PRAGMA user_version').get();
  for (let version = current; version < MIGRATIONS.length; version++) {
    runInTransaction(db, () => {
      db.exec(MIGRATIONS[version]);
      db.exec(`PRAGMA user_version = ${version + 1}`);
    });
  }
}

export function runInTransaction(db, work) {
  db.exec('BEGIN');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
