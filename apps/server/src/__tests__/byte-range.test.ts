import { describe, it, expect } from 'vitest';
import { parseByteRange, servedWindow } from '@/lib/byte-range.js';

const SIZE = 1000;

describe('parseByteRange', () => {
  it('asks for the whole file when there is no header', () => {
    expect(parseByteRange(undefined, SIZE)).toEqual({ kind: 'full' });
  });

  it('reads an explicit range', () => {
    expect(parseByteRange('bytes=500-999', SIZE)).toEqual({
      kind: 'partial',
      start: 500,
      end: 999,
    });
  });

  it('reads an open-ended range as everything left', () => {
    expect(parseByteRange('bytes=500-', SIZE)).toEqual({ kind: 'partial', start: 500, end: 999 });
  });

  it('reads a suffix range as the last bytes', () => {
    expect(parseByteRange('bytes=-200', SIZE)).toEqual({ kind: 'partial', start: 800, end: 999 });
  });

  it('clamps a suffix range longer than the file', () => {
    expect(parseByteRange('bytes=-5000', SIZE)).toEqual({ kind: 'partial', start: 0, end: 999 });
  });

  it('clamps a last byte past the end', () => {
    expect(parseByteRange('bytes=900-5000', SIZE)).toEqual({
      kind: 'partial',
      start: 900,
      end: 999,
    });
  });

  it('reports a start past the end as unsatisfiable', () => {
    expect(parseByteRange('bytes=1000-', SIZE)).toEqual({ kind: 'unsatisfiable' });
  });

  it('reports an empty suffix range as unsatisfiable', () => {
    expect(parseByteRange('bytes=-0', SIZE)).toEqual({ kind: 'unsatisfiable' });
  });

  it.each([
    ['bytes=0-99, 200-299', 'several ranges'],
    ['items=0-99', 'another unit'],
    ['bytes=abc-99', 'a start that is not a number'],
    ['bytes=99-10', 'a last byte before the start'],
    ['bytes=1-2-3', 'too many parts'],
    ['nonsense', 'no unit at all'],
  ])('falls back to the whole file for %s (%s)', (header) => {
    expect(parseByteRange(header, SIZE)).toEqual({ kind: 'full' });
  });

  it('ignores case and surrounding spaces', () => {
    expect(parseByteRange('  BYTES=0-9  ', SIZE)).toEqual({ kind: 'partial', start: 0, end: 9 });
  });
});

describe('servedWindow', () => {
  it('spans the whole file for a full range', () => {
    expect(servedWindow({ kind: 'full' }, SIZE)).toEqual({ start: 0, end: 999 });
  });

  it('keeps a partial range as it is', () => {
    expect(servedWindow({ kind: 'partial', start: 10, end: 20 }, SIZE)).toEqual({
      start: 10,
      end: 20,
    });
  });
});
