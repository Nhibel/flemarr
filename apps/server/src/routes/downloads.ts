import { createReadStream } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { Readable } from 'node:stream';
// Node 20.6+: the global's typings in this project do not list `from`.
import { ReadableStream as NodeReadableStream } from 'node:stream/web';
import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { streamJobEvents } from '@/lib/job-event-stream.js';
import { downloadRequestSchema } from '@shared/download.js';
import {
  startDownload,
  cancelJob,
  cancelItem,
  downloadJobs,
  findBrowserFile,
  listBrowserFiles,
  runningDownloads,
} from '@/services/downloader/index.js';
import { streamBrowserArchive } from '@/services/downloader/browser-archive.js';
import { listDats } from '@/services/dat/index.js';
import { listDownloadHistory } from '@/services/downloader/history.js';
import { PathTraversalError, NoRootsConfiguredError } from '@/lib/fs-safety.js';
import { errorJson, errorMessage, parseJsonBody } from '@/lib/http.js';

export const downloadsRoute = new Hono();

downloadsRoute.post('/downloads', async (c) => {
  const body = await parseJsonBody(c, downloadRequestSchema);
  if (!body.ok) return body.response;

  let jobId: string;
  try {
    jobId = await startDownload(body.data);
  } catch (err) {
    if (err instanceof NoRootsConfiguredError) {
      return errorJson(c, 400, 'NO_ROOTS_CONFIGURED', err.message);
    }
    if (err instanceof PathTraversalError) {
      return errorJson(c, 400, 'PATH_TRAVERSAL', err.message);
    }
    return errorJson(c, 500, 'START_ERROR', errorMessage(err, 'Failed to start download'));
  }

  return c.json({ jobId }, 202);
});

// The DAT's jobs still running: a page reloaded mid-download picks them up.
downloadsRoute.get('/dats/:id/downloads', (c) => {
  return c.json({ jobs: runningDownloads(c.req.param('id')) });
});

const HISTORY_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

// The DAT's download attempts of the last 30 days, newest first.
downloadsRoute.get('/dats/:id/download-history', (c) => {
  const since = Date.now() - HISTORY_WINDOW_MS;
  return c.json({ entries: listDownloadHistory(c.req.param('id'), since) });
});

downloadsRoute.get('/downloads/:jobId/events', (c) => {
  const jobId = c.req.param('jobId');

  return streamSSE(c, (stream) =>
    streamJobEvents(
      stream,
      jobId,
      (id) => downloadJobs.get(id),
      (job) => job.status === 'done' || job.status === 'cancelled',
    ),
  );
});

// Serves a validated browser-target file exactly once, then deletes the
// staged copy — nothing in this flow is meant to persist on the server.
downloadsRoute.get('/downloads/:jobId/items/:gameId/:romName', async (c) => {
  const jobId = c.req.param('jobId');
  const gameId = c.req.param('gameId');
  const romName = decodeURIComponent(c.req.param('romName'));

  const file = findBrowserFile(jobId, gameId, romName);
  if (!file) {
    return errorJson(c, 404, 'NOT_FOUND', 'File not found or not ready');
  }

  const nodeStream = createReadStream(file.path);
  nodeStream.on('close', () => {
    void unlink(file.path).catch(() => undefined);
  });

  return c.body(Readable.toWeb(nodeStream) as ReadableStream, 200, {
    'Content-Type': 'application/octet-stream',
    'Content-Disposition': attachmentHeader(file.filename),
  });
});

/** `attachment` with a plain-ASCII fallback name and the real one beside it. */
function attachmentHeader(filename: string): string {
  const asciiName = filename.replace(/[^\x20-\x7E]/g, '_');
  return `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

/** "Flemarr - <system> - <date>.zip", the system as the DAT names it. */
function archiveName(datId: string): string {
  const system = listDats().find((dat) => dat.id === datId)?.system ?? 'jeux';
  const date = new Date().toISOString().slice(0, 10);
  // A file name must not hold a path separator, whatever the DAT says.
  return `Flemarr - ${system.replace(/[/\\]/g, '-')} - ${date}.zip`;
}

// Every file of a finished browser-target job as one .zip, streamed. The
// files are deleted once the whole archive went out, and only then: an
// interrupted download can be started again.
downloadsRoute.get('/downloads/:jobId/archive', async (c) => {
  const jobId = c.req.param('jobId');
  const job = downloadJobs.get(jobId);
  if (!job || job.target !== 'browser') {
    return errorJson(c, 404, 'NOT_FOUND', 'Job not found');
  }
  if (job.status === 'running') {
    return errorJson(c, 409, 'JOB_RUNNING', 'The job is still running');
  }

  const files = await listBrowserFiles(jobId);
  if (files.length === 0) {
    return errorJson(c, 404, 'NOT_FOUND', 'No file left to save');
  }

  const { stream, size } = await streamBrowserArchive(files);
  stream.on('end', () => {
    for (const file of files) void unlink(file.path).catch(() => undefined);
  });

  // ReadableStream.from, not Readable.toWeb: it reads only as fast as the
  // client takes, and a client that stops the download ends it cleanly
  // instead of leaving the converter writing into a closed stream.
  const body = NodeReadableStream.from(stream as AsyncIterable<Uint8Array>);
  return c.body(body as unknown as ReadableStream, 200, {
    'Content-Type': 'application/zip',
    'Content-Length': String(size),
    'Content-Disposition': attachmentHeader(archiveName(job.datId)),
  });
});

downloadsRoute.post('/downloads/:jobId/cancel', async (c) => {
  const jobId = c.req.param('jobId');
  const cancelled = await cancelJob(jobId);

  if (!cancelled) {
    return errorJson(c, 404, 'NOT_FOUND', `Job ${jobId} not found or already finished`);
  }

  return c.json({ ok: true });
});

downloadsRoute.post('/downloads/:jobId/items/:gameId/:romName/cancel', async (c) => {
  const jobId = c.req.param('jobId');
  const gameId = c.req.param('gameId');
  const romName = decodeURIComponent(c.req.param('romName'));

  const cancelled = await cancelItem(jobId, gameId, romName);
  if (!cancelled) {
    return errorJson(c, 404, 'NOT_FOUND', 'Item not found, already settled, or job finished');
  }

  return c.json({ ok: true });
});
