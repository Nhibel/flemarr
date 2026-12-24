import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { writeFile, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Hono } from 'hono';
import { downloadsRoute } from '../routes/downloads.js';
import { downloadJobs } from '../services/downloader/index.js';

vi.mock('../services/downloader/index.js', () => ({
  startDownload: vi.fn(),
  cancelJob: vi.fn(),
  findBrowserFile: vi.fn(),
  runningDownloads: vi.fn(),
  downloadJobs: new Map(),
}));

import {
  startDownload,
  cancelJob,
  findBrowserFile,
  runningDownloads,
} from '../services/downloader/index.js';

const app = new Hono().route('/api', downloadsRoute);

const VALID_BODY = {
  datId: 'dat-001',
  items: [
    {
      gameId: 'smw',
      romName: 'Super Mario World (USA).sfc',
      expectedCrc: 'b19ed489',
      sources: [{ url: 'https://archive.org/download/test/game.sfc', extractFromZip: false }],
    },
  ],
  destinationDir: '/roms/snes',
};

beforeEach(() => {
  vi.mocked(startDownload).mockReset();
  vi.mocked(cancelJob).mockReset();
  vi.mocked(findBrowserFile).mockReset();
  downloadJobs.clear();
});

describe('POST /api/downloads', () => {
  it('returns 400 for missing body fields', async () => {
    const res = await app.request('/api/downloads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(res.status).toBe(400);
  });

  it('returns 400 for invalid JSON', async () => {
    const res = await app.request('/api/downloads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: 'not json',
    });
    expect(res.status).toBe(400);
  });

  it('returns 400 when items array is empty', async () => {
    const res = await app.request('/api/downloads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...VALID_BODY, items: [] }),
    });
    expect(res.status).toBe(400);
  });

  it('returns 202 with jobId on success', async () => {
    vi.mocked(startDownload).mockResolvedValue('job-123');
    const res = await app.request('/api/downloads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
    });
    expect(res.status).toBe(202);
    const body = (await res.json()) as { jobId: string };
    expect(body.jobId).toBe('job-123');
  });

  it('returns 500 when startDownload throws', async () => {
    vi.mocked(startDownload).mockRejectedValue(new Error('fs error'));
    const res = await app.request('/api/downloads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
    });
    expect(res.status).toBe(500);
  });
});

describe('POST /api/downloads/:jobId/cancel', () => {
  it('returns 404 when job does not exist', async () => {
    vi.mocked(cancelJob).mockResolvedValue(false);
    const res = await app.request('/api/downloads/nonexistent/cancel', { method: 'POST' });
    expect(res.status).toBe(404);
  });

  it('returns 200 when job is cancelled', async () => {
    vi.mocked(cancelJob).mockResolvedValue(true);
    const res = await app.request('/api/downloads/job-123/cancel', { method: 'POST' });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean };
    expect(body.ok).toBe(true);
  });
});

describe('GET /api/dats/:id/downloads', () => {
  it("lists the DAT's running jobs", async () => {
    vi.mocked(runningDownloads).mockReturnValue([
      {
        jobId: 'j1',
        datId: 'dat-001',
        target: 'browser',
        delivery: 'files',
        items: [],
        eventCount: 3,
      },
    ]);
    const res = await app.request('/api/dats/dat-001/downloads');
    expect(runningDownloads).toHaveBeenCalledWith('dat-001');
    expect(await res.json()).toEqual({
      jobs: [
        {
          jobId: 'j1',
          datId: 'dat-001',
          target: 'browser',
          delivery: 'files',
          items: [],
          eventCount: 3,
        },
      ],
    });
  });
});

describe('GET /api/downloads/:jobId/events', () => {
  it('streams error event for unknown job', async () => {
    const res = await app.request('/api/downloads/unknown-job/events');
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain('not found');
  });

  it('streams buffered events from a known job', async () => {
    downloadJobs.set('job-456', {
      status: 'done',
      datId: 'dat-001',
      target: 'server',
      delivery: 'files',
      items: [],
      events: [{ type: 'complete' }],
      controller: new AbortController(),
      containerCache: new Map(),
      convertedFiles: new Map(),
    });

    const res = await app.request('/api/downloads/job-456/events');
    const text = await res.text();
    expect(text).toContain('complete');
  });
});

describe('GET /api/downloads/:jobId/items/:gameId/:romName', () => {
  const stagedPath = join(tmpdir(), 'flemarr-route-test.sfc');
  // 9 bytes: every expected Content-Range below is written out of this.
  const STAGED_BYTES = 'rom-bytes';
  const URL = '/api/downloads/job-456/items/smw/ignored.sfc';

  async function stageFile(): Promise<void> {
    await writeFile(stagedPath, STAGED_BYTES);
    vi.mocked(findBrowserFile).mockReturnValue({
      path: stagedPath,
      filename: 'Super Mario World (USA).sfc',
    });
  }

  async function stagedFileExists(): Promise<boolean> {
    return stat(stagedPath).then(
      () => true,
      () => false,
    );
  }

  /** The route unlinks without awaiting it, so the check has to be given time. */
  async function expectStagedFileGone(): Promise<void> {
    await vi.waitFor(async () => {
      expect(await stagedFileExists()).toBe(false);
    });
  }

  afterEach(async () => {
    await rm(stagedPath, { force: true });
  });

  it('returns 404 when the file is not ready', async () => {
    vi.mocked(findBrowserFile).mockReturnValue(null);
    const res = await app.request('/api/downloads/job-456/items/smw/Super%20Mario.sfc');
    expect(res.status).toBe(404);
  });

  it('returns 404 when the staged copy is gone', async () => {
    vi.mocked(findBrowserFile).mockReturnValue({ path: stagedPath, filename: 'gone.sfc' });
    const res = await app.request(URL);
    expect(res.status).toBe(404);
  });

  it('streams the staged file with a Content-Disposition header', async () => {
    await stageFile();

    const res = await app.request(URL);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toContain('Super Mario World (USA).sfc');
    expect(await res.text()).toBe(STAGED_BYTES);
  });

  it('announces resumability and the file size', async () => {
    await stageFile();

    const res = await app.request(URL);
    await res.text();
    expect(res.headers.get('accept-ranges')).toBe('bytes');
    expect(res.headers.get('content-length')).toBe('9');
  });

  it('serves a requested range as 206', async () => {
    await stageFile();

    const res = await app.request(URL, { headers: { Range: 'bytes=2-5' } });
    expect(res.status).toBe(206);
    expect(res.headers.get('content-range')).toBe('bytes 2-5/9');
    expect(res.headers.get('content-length')).toBe('4');
    expect(await res.text()).toBe('m-by');
  });

  it('refuses a range that starts past the end', async () => {
    await stageFile();

    const res = await app.request(URL, { headers: { Range: 'bytes=20-' } });
    expect(res.status).toBe(416);
    expect(res.headers.get('content-range')).toBe('bytes */9');
  });

  it('keeps the staged file after a partial response, so it can be resumed', async () => {
    await stageFile();

    const res = await app.request(URL, { headers: { Range: 'bytes=0-3' } });
    await res.text();
    expect(await stagedFileExists()).toBe(true);
  });

  it('deletes the staged file once a full response went out', async () => {
    await stageFile();

    const res = await app.request(URL);
    await res.text();
    await expectStagedFileGone();
  });

  it('deletes the staged file once a resumed range reached the last byte', async () => {
    await stageFile();

    const res = await app.request(URL, { headers: { Range: 'bytes=4-' } });
    expect(await res.text()).toBe('bytes');
    await expectStagedFileGone();
  });
});
