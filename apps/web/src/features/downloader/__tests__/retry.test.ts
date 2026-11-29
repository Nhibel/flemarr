import { describe, expect, it } from 'vitest';
import { buildRetryRequest, itemsOfGame, itemsToRelaunch } from '../retry.js';
import { initJobState } from '../job-state.js';
import type { JobState, QueuedDownload } from '../job-state.js';

const SOURCE = { url: 'https://example.invalid/a.zip', extractFromZip: false };

function queued(target: 'server' | 'browser'): QueuedDownload {
  return {
    jobId: 'job-1',
    datId: 'dat-1',
    target,
    destinationDir: target === 'server' ? '/roms/snes' : undefined,
    delivery: 'files',
    items: [
      { gameId: 'g1', romName: 'a.sfc', expectedCrc: 'aabbccdd', sources: [SOURCE] },
      { gameId: 'g2', romName: 'b.sfc', expectedCrc: 'aabbccde', sources: [SOURCE] },
    ],
  };
}

describe('itemsOfGame', () => {
  it('keeps only the retried game, with its sources', () => {
    expect(itemsOfGame(queued('server'), 'g2')).toEqual([
      { gameId: 'g2', romName: 'b.sfc', expectedCrc: 'aabbccde', sources: [SOURCE] },
    ]);
  });
});

describe('buildRetryRequest', () => {
  it('sends a server retry to the same folder', () => {
    const job = queued('server');
    expect(buildRetryRequest(job, job.items)).toEqual({
      datId: 'dat-1',
      items: job.items,
      target: 'server',
      delivery: 'files',
      destinationDir: '/roms/snes',
    });
  });

  it('sends a browser retry without a folder', () => {
    const job = queued('browser');
    expect(buildRetryRequest(job, job.items)).toEqual({
      datId: 'dat-1',
      items: job.items,
      target: 'browser',
      delivery: 'files',
    });
  });
});

describe('itemsToRelaunch', () => {
  function lostWithFirstGameDone(job: QueuedDownload): JobState {
    const state = initJobState(job);
    return {
      ...state,
      status: 'lost',
      items: state.items.map((item) =>
        item.gameId === 'g1' ? { ...item, status: 'done', progress: 100 } : item,
      ),
    };
  }

  it('leaves out the games that already reached the library', () => {
    const job = queued('server');
    expect(itemsToRelaunch(job, lostWithFirstGameDone(job)).map((item) => item.gameId)).toEqual([
      'g2',
    ]);
  });

  // Nothing reached the browser: the .zip is made at the end only.
  it('downloads the whole lot again for a .zip delivery', () => {
    const job: QueuedDownload = { ...queued('browser'), delivery: 'zip' };
    expect(itemsToRelaunch(job, lostWithFirstGameDone(job))).toEqual(job.items);
  });
});
