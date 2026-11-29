import { describe, expect, it } from 'vitest';
import { STALL_AFTER_MS, stallDuration, stallLabel } from '../stall.js';

describe('stallDuration', () => {
  it('is undefined while the last byte is recent', () => {
    expect(stallDuration(1000, 1000 + STALL_AFTER_MS - 1)).toBeUndefined();
  });

  it('is how long nothing came once that reaches the limit', () => {
    expect(stallDuration(1000, 1000 + STALL_AFTER_MS)).toBe(STALL_AFTER_MS);
  });

  it('is undefined before the first sample', () => {
    expect(stallDuration(undefined, 10 * STALL_AFTER_MS)).toBeUndefined();
  });
});

describe('stallLabel', () => {
  it('counts whole minutes', () => {
    expect(stallLabel(2 * 60_000 + 59_000)).toBe('Bloqué depuis 2 min');
  });
});
