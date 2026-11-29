import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { downloadJobs, listBrowserFiles } from '../services/downloader/index.js';
import type { DownloadJobState } from '../services/downloader/index.js';
import type { DownloadItemState } from '../services/downloader/job-store.js';

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'flemarr-list-files-'));
  downloadJobs.clear();
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

function item(gameId: string, romName: string): DownloadItemState {
  return {
    gameId,
    romName,
    expectedCrc: '00000000',
    sources: [],
    status: 'done',
    tempPath: join(dir, `job-${romName}`),
    controller: new AbortController(),
  };
}

function job(items: DownloadItemState[], events: DownloadJobState['events']): DownloadJobState {
  return {
    status: 'done',
    datId: 'dat-001',
    target: 'browser',
    delivery: 'zip',
    items,
    events,
    controller: new AbortController(),
    containerCache: new Map(),
    convertedFiles: new Map(),
  };
}

const ready = (gameId: string, romName: string) =>
  ({ type: 'file-ready', gameId, romName, downloadUrl: '' }) as const;

describe('listBrowserFiles', () => {
  it('lists the announced files still on disk, in announce order, with their size', async () => {
    const metroid = item('g1', 'Metroid.nes');
    const tetris = item('g2', 'Tetris.nes');
    await writeFile(metroid.tempPath, 'abc');
    await writeFile(tetris.tempPath, 'abcdef');
    downloadJobs.set(
      'j1',
      job([metroid, tetris], [ready('g2', 'Tetris.nes'), ready('g1', 'Metroid.nes')]),
    );

    expect(await listBrowserFiles('j1')).toEqual([
      { path: tetris.tempPath, filename: 'Tetris.nes', size: 6 },
      { path: metroid.tempPath, filename: 'Metroid.nes', size: 3 },
    ]);
  });

  it('leaves out a file already saved on its own, and one never announced', async () => {
    const saved = item('g1', 'Metroid.nes');
    const pending = item('g2', 'Tetris.nes');
    await writeFile(pending.tempPath, 'abc');
    downloadJobs.set('j1', job([saved, pending], [ready('g1', 'Metroid.nes')]));

    expect(await listBrowserFiles('j1')).toEqual([]);
  });

  it('includes a game converted to .chd', async () => {
    const chdPath = join(dir, 'job-Game.chd');
    await writeFile(chdPath, 'chd');
    const state = job([], [ready('g1', 'Game.chd')]);
    state.convertedFiles.set('g1', { path: chdPath, filename: 'Game.chd' });
    downloadJobs.set('j1', state);

    expect(await listBrowserFiles('j1')).toEqual([
      { path: chdPath, filename: 'Game.chd', size: 3 },
    ]);
  });

  it('leaves out every file of a game with a cancelled one', async () => {
    const cue = item('g1', 'Game.cue');
    const bin = { ...item('g1', 'Game.bin'), status: 'cancelled' as const };
    const other = item('g2', 'Tetris.nes');
    await writeFile(cue.tempPath, 'cue');
    await writeFile(other.tempPath, 'abc');
    const state = job([cue, bin, other], [ready('g1', 'Game.cue'), ready('g2', 'Tetris.nes')]);
    state.status = 'cancelled';
    downloadJobs.set('j1', state);

    expect((await listBrowserFiles('j1')).map((file) => file.filename)).toEqual(['Tetris.nes']);
  });
});
