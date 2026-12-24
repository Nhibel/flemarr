import { describe, it, expect } from 'vitest';
import { resolveTempDir } from '@/lib/temp-dir.js';

describe('resolveTempDir', () => {
  it('uses FLEMARR_TEMP_DIR when set', () => {
    expect(resolveTempDir({ FLEMARR_TEMP_DIR: '/scratch' }, '/tmp')).toBe('/scratch');
  });

  it('defaults to the OS temp dir', () => {
    expect(resolveTempDir({}, '/tmp')).toBe('/tmp');
  });

  it('ignores a blank value', () => {
    expect(resolveTempDir({ FLEMARR_TEMP_DIR: '   ' }, '/tmp')).toBe('/tmp');
  });
});
