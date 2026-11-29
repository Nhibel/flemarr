import type { DownloadItem, DownloadRequest } from '@shared/download.js';
import { fullyDownloadedGameIds } from './completed-games.js';
import type { JobState, QueuedDownload } from './job-state.js';

/**
 * 'same' retries the sources the game already had — the usual case, since
 * most failures are a collection being briefly unreachable. 'elsewhere'
 * re-resolves against every configured source, for when that collection is
 * actually gone.
 */
export type RetryMode = 'same' | 'elsewhere';

/** The items of one game from a past job, sources included, for a 'same' retry. */
export function itemsOfGame(queued: QueuedDownload, gameId: string): DownloadItem[] {
  return queued.items.filter((item) => item.gameId === gameId);
}

/**
 * A retry is a new download to the same place as the job it comes from:
 * same DAT, same target, same folder when the target is the server, same
 * way of saving when it is the browser.
 */
export function buildRetryRequest(queued: QueuedDownload, items: DownloadItem[]): DownloadRequest {
  if (queued.target === 'server') {
    return {
      datId: queued.datId,
      items,
      target: 'server',
      destinationDir: queued.destinationDir,
      delivery: 'files',
    };
  }
  return { datId: queued.datId, items, target: 'browser', delivery: queued.delivery };
}

/**
 * What to download again once a job was lost to a server restart. A game
 * already in the library, or already saved by the browser, is kept; with a
 * .zip delivery nothing reached the browser yet, so the whole lot goes again.
 */
export function itemsToRelaunch(queued: QueuedDownload, state: JobState): DownloadItem[] {
  const isZip = queued.target === 'browser' && queued.delivery === 'zip';
  if (isZip) return queued.items;
  const finished = new Set(fullyDownloadedGameIds(state.items));
  return queued.items.filter((item) => !finished.has(item.gameId));
}
