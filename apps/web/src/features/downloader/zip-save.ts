/** A file the server holds for the browser, as a `file-ready` event announced it. */
export interface ReadyFile {
  url: string;
  name: string;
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
export function zipDeliverySave(jobId: string, readyFiles: ReadyFile[]): ReadyFile | null {
  if (readyFiles.length === 0) return null;
  if (readyFiles.length === 1) return readyFiles[0]!;
  return { url: archiveUrl(jobId), name: '' };
}
