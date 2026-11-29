import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { unzipSync } from 'fflate';
import { archiveEntryNames, streamBrowserArchive } from '../services/downloader/browser-archive.js';

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'flemarr-archive-test-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function file(name: string, content: string) {
  const path = join(dir, `${Math.random()}-${name}`);
  await writeFile(path, content);
  return { path, filename: name, size: Buffer.byteLength(content) };
}

async function readAll(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk as Buffer));
  return Buffer.concat(chunks);
}

describe('archiveEntryNames', () => {
  it('keeps distinct names as they are', () => {
    expect(archiveEntryNames(['Metroid (USA).nes', 'Tetris (USA).nes'])).toEqual([
      'Metroid (USA).nes',
      'Tetris (USA).nes',
    ]);
  });

  it('numbers a name met again, before its extension, whatever its case', () => {
    expect(archiveEntryNames(['Disc.cue', 'disc.cue', 'Disc.cue'])).toEqual([
      'Disc.cue',
      'disc (2).cue',
      'Disc (3).cue',
    ]);
  });
});

describe('streamBrowserArchive', () => {
  it('holds every file, unchanged, and announces its exact size', async () => {
    const files = [
      await file('Metroid (USA).nes', 'metroid bytes'),
      await file('Tetris (USA).nes', 'tetris bytes'),
    ];

    const { stream, size } = await streamBrowserArchive(files);
    const zip = await readAll(stream);

    expect(zip.length).toBe(size);
    const entries = unzipSync(new Uint8Array(zip));
    expect(Object.keys(entries)).toEqual(['Metroid (USA).nes', 'Tetris (USA).nes']);
    expect(Buffer.from(entries['Tetris (USA).nes']!).toString()).toBe('tetris bytes');
  });

  it('keeps both files that share a name', async () => {
    const files = [await file('Track 01.bin', 'one'), await file('Track 01.bin', 'two')];

    const { stream } = await streamBrowserArchive(files);
    const entries = unzipSync(new Uint8Array(await readAll(stream)));

    expect(Buffer.from(entries['Track 01 (2).bin']!).toString()).toBe('two');
  });
});
