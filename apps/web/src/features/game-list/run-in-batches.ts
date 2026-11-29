/** `items` cut into consecutive batches of at most `size`. */
export function toBatches<T>(items: readonly T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let start = 0; start < items.length; start += size) {
    batches.push(items.slice(start, start + size));
  }
  return batches;
}

/**
 * Runs `work` on every batch, at most `limit` at a time. A batch that
 * fails does not stop the others: the result counts the failures, for the
 * caller to report.
 */
export async function runLimited<T>(
  batches: readonly T[],
  limit: number,
  work: (batch: T) => Promise<void>,
): Promise<{ failed: number }> {
  let next = 0;
  let failed = 0;

  async function worker(): Promise<void> {
    while (next < batches.length) {
      const batch = batches[next];
      next += 1;
      if (batch === undefined) return;
      try {
        await work(batch);
      } catch {
        failed += 1;
      }
    }
  }

  const workers = Array.from({ length: Math.min(limit, batches.length) }, () => worker());
  await Promise.all(workers);
  return { failed };
}
