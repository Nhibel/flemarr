import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { resolveDataDir } from '@/lib/data-dir.js';

describe('resolveDataDir', () => {
  it('uses FLEMARR_DATA_DIR when set', () => {
    expect(resolveDataDir({ FLEMARR_DATA_DIR: '/data' }, '/home/u')).toBe('/data');
  });

  it('defaults to ~/.flemarr', () => {
    expect(resolveDataDir({}, '/home/u')).toBe(join('/home/u', '.flemarr'));
  });
});
