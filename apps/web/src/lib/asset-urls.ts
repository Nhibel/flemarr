/**
 * URLs of images the server proxies. Pure string builders, kept out of
 * api.ts so a shared component can show an image without depending on the
 * API layer. The browser never talks to the image providers directly.
 */

// The proxy lets the browser cache a boxart for a week. Bump this when
// boxarts served before were wrong, so every browser asks for them again:
// v2 dropped the git symlinks served as text before 0.1.10.
const BOXART_VERSION = '2';

/** Boxart of one game of a loaded DAT. */
export function gameBoxartUrl(datId: string, gameId: string): string {
  const path = `/api/dats/${encodeURIComponent(datId)}/games/${encodeURIComponent(gameId)}/boxart`;
  return `${path}?v=${BOXART_VERSION}`;
}

/** Icon of a system, by its DAT system name. */
export function systemIconUrl(system: string): string {
  return `/api/systems/icon?system=${encodeURIComponent(system)}`;
}
