import { accessSync, constants } from 'node:fs';
import { logger } from '@/lib/logger.js';

/**
 * Logs a folder the server cannot write to: in Docker it runs as UID 1000,
 * and a Docker volume mounted on a path the image does not own belongs to
 * root — every download or rename would then fail one by one with EACCES,
 * far from the cause. `what` names the folder in the log line.
 */
export function warnIfNotWritable(directory: string, what: string): void {
  try {
    accessSync(directory, constants.R_OK | constants.W_OK);
  } catch (err) {
    logger.warn(
      { directory, what, uid: process.getuid?.(), err },
      `${what} missing or not writable by the server`,
    );
  }
}
