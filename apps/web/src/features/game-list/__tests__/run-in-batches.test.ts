import { describe, it, expect } from 'vitest';
import { runLimited, toBatches } from '../run-in-batches.js';

describe('toBatches', () => {
  it('cuts the items into batches of at most the size', () => {
    expect(toBatches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it('gives no batch for no items', () => {
    expect(toBatches([], 100)).toEqual([]);
  });
});

describe('runLimited', () => {
  it('runs every batch, never more than the limit at once', async () => {
    let running = 0;
    let peak = 0;
    const done: number[] = [];
    await runLimited([1, 2, 3, 4, 5], 2, async (batch) => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, 5));
      done.push(batch);
      running -= 1;
    });
    expect(done.sort()).toEqual([1, 2, 3, 4, 5]);
    expect(peak).toBe(2);
  });

  it('keeps going past a failed batch and counts the failures', async () => {
    const done: number[] = [];
    const result = await runLimited([1, 2, 3], 1, async (batch) => {
      if (batch === 2) throw new Error('boom');
      done.push(batch);
    });
    expect(done).toEqual([1, 3]);
    expect(result).toEqual({ failed: 1 });
  });
});
