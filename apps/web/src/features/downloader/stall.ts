/**
 * No byte for this long and a download counts as stuck. A slow archive.org
 * datanode still trickles bytes; two minutes of nothing at all is a
 * connection that will not recover by itself. Shown, never acted on: the
 * user decides whether to relaunch (Camille, 2026-11-29).
 */
export const STALL_AFTER_MS = 2 * 60_000;

/**
 * How long a download has been stuck, or undefined while bytes still come
 * (or before the first sample, which a page reload resets).
 */
export function stallDuration(lastProgressAt: number | undefined, now: number): number | undefined {
  if (lastProgressAt === undefined) return undefined;
  const silentFor = now - lastProgressAt;
  return silentFor >= STALL_AFTER_MS ? silentFor : undefined;
}

/** "Bloqué depuis 3 min", in whole minutes. */
export function stallLabel(durationMs: number): string {
  return `Bloqué depuis ${Math.floor(durationMs / 60_000)} min`;
}
