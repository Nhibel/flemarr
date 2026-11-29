import { describe, it, expect } from 'vitest';
import { access, mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { clearBrowserStaging } from '../services/downloader/staging-cleanup.js';

describe('clearBrowserStaging', () => {
  it('removes every file a past process left, nested ones included', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'flemarr-clear-staging-'));
    await writeFile(join(dir, 'job-Game.chd'), 'chd');
    await mkdir(join(dir, 'scratch'));
    await writeFile(join(dir, 'scratch', 'Game.bin'), 'bin');

    await clearBrowserStaging(dir);
    await expect(access(dir)).rejects.toThrow();
  });

  it('is fine with a dir that does not exist yet', async () => {
    const missing = join(tmpdir(), 'flemarr-clear-staging-missing');
    await expect(clearBrowserStaging(missing)).resolves.toBeUndefined();
  });
});
