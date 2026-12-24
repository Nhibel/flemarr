/**
 * Parsing of the `Range` request header, for the one route that serves a
 * staged file to the browser. Resumable downloads are what makes a
 * multi-gigabyte disc image reachable from outside the LAN: a transfer cut
 * at 80% restarts where it stopped instead of being fetched again from
 * archive.org.
 *
 * Only single byte ranges are honoured. Anything else (several ranges, an
 * unknown unit, a malformed spec) resolves to `full`: serving the whole
 * file is always a valid answer to a `Range` request, and the client
 * restarts from the beginning.
 */

export type ByteRange =
  { kind: 'full' } | { kind: 'partial'; start: number; end: number } | { kind: 'unsatisfiable' };

/** A range that has a body to serve — every kind but `unsatisfiable`. */
export type ServedRange = Exclude<ByteRange, { kind: 'unsatisfiable' }>;

const BYTES_UNIT = 'bytes=';

/** Pure: what the `Range` header asks of a file of `size` bytes. */
export function parseByteRange(header: string | undefined, size: number): ByteRange {
  if (header === undefined) return { kind: 'full' };

  const value = header.trim().toLowerCase();
  if (!value.startsWith(BYTES_UNIT)) return { kind: 'full' };

  const spec = value.slice(BYTES_UNIT.length);
  // Several ranges would mean a multipart/byteranges body — not worth it
  // for a route that serves one staged file to a browser.
  if (spec.includes(',')) return { kind: 'full' };

  const [rawFirst, rawLast, ...extra] = spec.split('-');
  if (rawFirst === undefined || rawLast === undefined || extra.length > 0) {
    return { kind: 'full' };
  }

  if (rawFirst === '') return suffixRange(rawLast, size);
  return explicitRange(rawFirst, rawLast, size);
}

/**
 * The byte window a response covers, last byte included. `unsatisfiable` is
 * excluded by the type: the caller answers it with a 416 and never gets
 * here.
 */
export function servedWindow(range: ServedRange, size: number): { start: number; end: number } {
  if (range.kind === 'partial') return { start: range.start, end: range.end };
  return { start: 0, end: size - 1 };
}

/** `bytes=-500`: the last 500 bytes of the file. */
function suffixRange(rawLength: string, size: number): ByteRange {
  const length = parseOffset(rawLength);
  if (length === null) return { kind: 'full' };
  if (length === 0 || size === 0) return { kind: 'unsatisfiable' };

  const start = Math.max(0, size - length);
  return { kind: 'partial', start, end: size - 1 };
}

/** `bytes=500-999`, or `bytes=500-` for everything from byte 500 on. */
function explicitRange(rawFirst: string, rawLast: string, size: number): ByteRange {
  const start = parseOffset(rawFirst);
  if (start === null) return { kind: 'full' };
  if (start >= size) return { kind: 'unsatisfiable' };

  if (rawLast === '') return { kind: 'partial', start, end: size - 1 };

  const last = parseOffset(rawLast);
  if (last === null || last < start) return { kind: 'full' };
  // A last byte past the end is not an error: it is clamped (RFC 9110).
  return { kind: 'partial', start, end: Math.min(last, size - 1) };
}

/** A non-negative integer, or null when the text is not one. */
function parseOffset(text: string): number | null {
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return Number.isSafeInteger(value) ? value : null;
}
