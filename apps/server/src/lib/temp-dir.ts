/**
 * Where every large scratch area lives: browser-target staged files and the
 * chdman scratch dirs (conversion, verification, scan matching). They hold
 * whole disc images, so in a container they must not sit on the writable
 * overlay layer of the system disk — point this at a volume instead.
 *
 * The default is the OS temp dir, which is what these paths used before the
 * variable existed: an install that sets nothing keeps its current layout.
 */
export const TEMP_DIR_ENV = 'FLEMARR_TEMP_DIR';

/** Pure: the configured temp dir, or the OS temp dir when none is set. */
export function resolveTempDir(env: Record<string, string | undefined>, osTempDir: string): string {
  const configured = env[TEMP_DIR_ENV]?.trim();
  if (configured) return configured;
  return osTempDir;
}
