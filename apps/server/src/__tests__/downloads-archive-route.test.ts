import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtemp, writeFile, rm, access } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Hono } from 'hono';
import { unzipSync } from 'fflate';
import { downloadsRoute } from '../routes/downloads.js';
import type { DownloadJobState } from '../services/downloader/index.js';

vi.mock('../services/downloader/index.js', () => ({
  startDownload: vi.fn(),
  cancelJob: vi.fn(),
  cancelItem: vi.fn(),
  findBrowserFile: vi.fn(),
  listBrowserFiles: vi.fn(),
  runningDownloads: vi.fn(),
  downloadJobs: new Map(),
}));
vi.mock('../services/dat/index.js', () => ({
  listDats: () => [{ id: 'dat-001', system: 'Nintendo - NES', source: 'no-intro', gameCount: 2 }],
}));

import { downloadJobs, listBrowserFiles } from '../services/downloader/index.js';

const app = new Hono().route('/api', downloadsRoute);
let dir: string;

function browserJob(status: DownloadJobState['status']): DownloadJobState {
  return {
    status,
    datId: 'dat-001',
    target: 'browser',
    delivery: 'zip',
    items: [],
    events: [],
    controller: new AbortController(),
    containerCache: new Map(),
    convertedFiles: new Map(),
  };
}

async function stagedFile(name: string, content: string) {
  const path = join(dir, name);
  await writeFile(path, content);
  return { path, filename: name, size: Buffer.byteLength(content) };
}

const exists = (path: string) =>
  access(path).then(
    () => true,
    () => false,
  );

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'flemarr-archive-route-'));
  downloadJobs.clear();
  vi.mocked(listBrowserFiles).mockReset();
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('GET /api/downloads/:jobId/archive', () => {
  it('sends every ready file as one .zip, then deletes them', async () => {
    downloadJobs.set('j1', browserJob('done'));
    const files = [await stagedFile('a.nes', 'aaa'), await stagedFile('b.nes', 'bbbb')];
    vi.mocked(listBrowserFiles).mockResolvedValue(files);

    const res = await app.request('/api/downloads/j1/archive');

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/zip');
    expect(res.headers.get('Content-Disposition')).toContain('Flemarr - Nintendo - NES - ');
    const body = new Uint8Array(await res.arrayBuffer());
    expect(String(body.length)).toBe(res.headers.get('Content-Length'));
    expect(Object.keys(unzipSync(body))).toEqual(['a.nes', 'b.nes']);
    await vi.waitFor(async () => expect(await exists(files[0]!.path)).toBe(false));
  });

  it('refuses while the job still runs', async () => {
    downloadJobs.set('j1', browserJob('running'));
    const res = await app.request('/api/downloads/j1/archive');
    expect(res.status).toBe(409);
  });

  it('says so when nothing is left to send', async () => {
    downloadJobs.set('j1', browserJob('done'));
    vi.mocked(listBrowserFiles).mockResolvedValue([]);
    const res = await app.request('/api/downloads/j1/archive');
    expect(res.status).toBe(404);
  });

  it('knows no archive for an unknown job', async () => {
    const res = await app.request('/api/downloads/nope/archive');
    expect(res.status).toBe(404);
  });

  it('keeps the files when the download is cut short', async () => {
    downloadJobs.set('j1', browserJob('done'));
    const files = [await stagedFile('a.nes', 'x'.repeat(200_000))];
    vi.mocked(listBrowserFiles).mockResolvedValue(files);

    const res = await app.request('/api/downloads/j1/archive');
    await res.body!.cancel();

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(await exists(files[0]!.path)).toBe(true);
  });
});
