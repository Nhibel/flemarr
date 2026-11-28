import { homedir } from 'node:os';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import DatabaseConstructor, { type Database } from 'better-sqlite3';
import { applyMigrations } from '@/lib/migrations.js';
import { DB_FILE_NAME, resolveDataDir } from '@/lib/data-dir.js';

let _db: Database | null = null;
let _dataDir: string | null = null;

/** Every path under the data dir goes through here. */
export function dataDir(): string {
  _dataDir ??= resolveDataDir(process.env, homedir());
  return _dataDir;
}

export function getDb(): Database {
  if (_db) return _db;
  const dir = dataDir();
  mkdirSync(dir, { recursive: true });
  _db = new DatabaseConstructor(join(dir, DB_FILE_NAME));
  applyMigrations(_db);
  return _db;
}

export function closeDb(): void {
  if (_db) {
    _db.close();
    _db = null;
  }
}

export function createDb(path: string): Database {
  const db = new DatabaseConstructor(path);
  applyMigrations(db);
  return db;
}
