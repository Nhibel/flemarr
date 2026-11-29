import { createReadStream } from 'node:fs';
import { extname } from 'node:path';
import { ZipFile } from 'yazl';

export interface ArchiveFile {
  path: string;
  /** The name the file takes inside the archive. */
  filename: string;
  size: number;
}

/**
 * The names the files take inside the archive: their own, except that a
 * second file of the same name gets " (2)" before its extension, a third
 * " (3)" — two games can ship a track or a .cue under the same name.
 */
export function archiveEntryNames(filenames: string[]): string[] {
  const seen = new Map<string, number>();
  return filenames.map((filename) => {
    const key = filename.toLowerCase();
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    if (count === 1) return filename;
    const extension = extname(filename);
    return `${filename.slice(0, filename.length - extension.length)} (${count})${extension}`;
  });
}

/**
 * A .zip of the files, streamed as it is read from disk: nothing is written
 * on the server. Stored without compression, since ROMs are compressed
 * already (or are .chd), which also makes its exact size known up front —
 * the browser can show a real progress bar. yazl switches to ZIP64 by
 * itself past 4 GB, which a lot of disc games reaches.
 */
export function streamBrowserArchive(
  files: ArchiveFile[],
): Promise<{ stream: NodeJS.ReadableStream; size: number }> {
  const zip = new ZipFile();
  const names = archiveEntryNames(files.map((file) => file.filename));
  files.forEach((file, i) => {
    zip.addReadStreamLazy(
      names[i]!,
      { size: file.size, compress: false, mtime: new Date() },
      (callback) => callback(null, createReadStream(file.path)),
    );
  });

  return new Promise((resolve, reject) => {
    // yazl's typings leave the size out of this callback; it always passes
    // one, and -1 only when an entry's size or compression is unknown.
    const onSize = (size: number) => {
      if (size < 0) reject(new Error('archive size unknown'));
      else resolve({ stream: zip.outputStream, size });
    };
    zip.end({ forceZip64Format: false, comment: '' }, onSize as () => void);
  });
}
