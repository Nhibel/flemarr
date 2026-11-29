/** A file the server holds for the browser, as a `file-ready` event announced it. */
export interface ReadyFile {
  url: string;
  name: string;
  gameId: string;
}

/**
 * The ready files a .zip holds: none of a game the user cancelled even one
 * file of — a .cue without its .bin is no game. The server's archive route
 * applies the same rule.
 */
export function deliverableFiles(
  readyFiles: readonly ReadyFile[],
  cancelledGameIds: ReadonlySet<string>,
): ReadyFile[] {
  return readyFiles.filter((file) => !cancelledGameIds.has(file.gameId));
}

/** Where the server streams a finished browser job's files as one .zip. */
export function archiveUrl(jobId: string): string {
  return `/api/downloads/${jobId}/archive`;
}

/**
 * What a job saved as one .zip hands the browser once it ends: the archive,
 * or the file itself when there is only one — a .zip of a single file is
 * one more step for nothing. Nothing when no file came through.
 *
 * The archive's name is left empty: the server names it after the system
 * and the date, which the browser takes from Content-Disposition.
 */
export function zipDeliverySave(
  jobId: string,
  readyFiles: readonly ReadyFile[],
): Pick<ReadyFile, 'url' | 'name'> | null {
  if (readyFiles.length === 0) return null;
  if (readyFiles.length === 1) return readyFiles[0]!;
  return { url: archiveUrl(jobId), name: '' };
}
