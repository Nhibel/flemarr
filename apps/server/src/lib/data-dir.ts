import { join } from 'node:path';

/** Where the database and the DAT/icon cache live. */
export const DATA_DIR_ENV = 'FLEMARR_DATA_DIR';
export const DB_FILE_NAME = 'flemarr.db';

const DEFAULT_DIR_NAME = '.flemarr';

/** Pure: the configured data dir, or ~/.flemarr when none is set. */
export function resolveDataDir(env: Record<string, string | undefined>, home: string): string {
  const configured = env[DATA_DIR_ENV];
  if (configured) return configured;
  return join(home, DEFAULT_DIR_NAME);
}
