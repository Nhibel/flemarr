import { z } from 'zod';

// One ordered candidate for fetching a rom. Different candidates can need
// different extraction instructions (e.g. a fast whole-container fetch
// first, falling back to the slower already-working zip-view resolution),
// which a flat downloadUrls[] + single extractFromZip couldn't express.
const downloadSourceSchema = z.object({
  url: z.string().url(),
  // The fetched bytes are a ZIP wrapping the ROM (restricted re-zipped
  // collections) — the downloader extracts the single entry before validating.
  extractFromZip: z.boolean().default(false),
  // Present only when this candidate is a whole archive container
  // (.zip/.7z/.rar) that must be downloaded in full and extracted locally —
  // see ResolvedSource's archive-container kind in archive.ts.
  innerPath: z.string().optional(),
  archiveFormat: z.enum(['zip', '7z', 'rar']).optional(),
});
export type DownloadSource = z.infer<typeof downloadSourceSchema>;

const downloadItemSchema = z.object({
  gameId: z.string().min(1),
  romName: z.string().min(1),
  expectedCrc: z.string().length(8),
  // Ordered candidates — the downloader falls back to the next one on
  // HTTP/network failure (never on CRC mismatch: bad source, user decides).
  sources: z.array(downloadSourceSchema).min(1),
});
/** One rom to fetch, with its ordered candidate sources. */
export type DownloadItem = z.infer<typeof downloadItemSchema>;
export const deliverySchema = z.enum(['files', 'zip']);
export type Delivery = z.infer<typeof deliverySchema>;

export const downloadRequestSchema = z
  .object({
    datId: z.string().min(1),
    items: z.array(downloadItemSchema).min(1),
    // 'server' places validated files under destinationDir (a configured
    // library root); 'browser' stages them for the client to save locally —
    // destinationDir is meaningless there, since nothing lands on this host.
    target: z.enum(['server', 'browser']).default('server'),
    destinationDir: z.string().min(1).optional(),
    // Browser target only: 'files' saves each file as it is ready, 'zip'
    // saves the whole job as one archive once it ends. The server stages
    // and announces the files the same way in both; only the client acts
    // differently.
    delivery: deliverySchema.default('files'),
  })
  .refine((v) => v.target === 'browser' || v.destinationDir !== undefined, {
    message: 'destinationDir is required when target is "server"',
    path: ['destinationDir'],
  });
export type DownloadRequest = z.infer<typeof downloadRequestSchema>;
export type DownloadTarget = DownloadRequest['target'];

export const downloadJobSchema = z.object({
  jobId: z.string(),
});

// A job still running on the server, for a page that reloaded mid-download
// to pick it up again. eventCount: events emitted so far — the event stream
// replays them all, and the ones already handled (a browser save, notably)
// must not act twice.
const runningDownloadSchema = z.object({
  jobId: z.string(),
  datId: z.string(),
  items: z.array(downloadItemSchema),
  target: z.enum(['server', 'browser']),
  destinationDir: z.string().optional(),
  delivery: deliverySchema,
  eventCount: z.number().int().nonnegative(),
});
export type RunningDownload = z.infer<typeof runningDownloadSchema>;

// One past download attempt of a rom. completedAt in ms since epoch;
// destination is the folder, or "<browser>" for a browser download.
const downloadHistoryEntrySchema = z.object({
  gameId: z.string(),
  romName: z.string(),
  destination: z.string(),
  status: z.enum(['done', 'failed']),
  errorMessage: z.string().nullable(),
  completedAt: z.number(),
});
export type DownloadHistoryEntry = z.infer<typeof downloadHistoryEntrySchema>;

export const downloadHistoryResponseSchema = z.object({
  entries: z.array(downloadHistoryEntrySchema),
});

export const runningDownloadsResponseSchema = z.object({
  jobs: z.array(runningDownloadSchema),
});

export const downloadEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('progress'),
    gameId: z.string(),
    // A multi-disc game downloads one item per ROM under the same gameId —
    // romName disambiguates which one is progressing.
    romName: z.string(),
    bytesDownloaded: z.number(),
    totalBytes: z.number(),
  }),
  // The archive-container fast path's whole container finished downloading
  // (100%) and is now being decompressed locally to pull out this rom's own
  // entry — a real, sometimes multi-second step for a large per-game
  // archive, distinct from "downloading" (no percentage to report here).
  z.object({
    type: z.literal('file-extracting'),
    gameId: z.string(),
    romName: z.string(),
  }),
  z.object({
    type: z.literal('file-done'),
    gameId: z.string(),
    romName: z.string(),
  }),
  z.object({
    type: z.literal('file-ready'),
    gameId: z.string(),
    romName: z.string(),
    // Relative API URL the browser fetches to save the already-validated file.
    downloadUrl: z.string(),
  }),
  z.object({
    type: z.literal('file-failed'),
    gameId: z.string(),
    romName: z.string(),
    reason: z.string(),
  }),
  // Deliberately cancelled (one item, or every unfinished item when the
  // whole job is cancelled) — distinct from file-failed: a cancelled item
  // isn't a bad source, so the UI drops it from the list instead of
  // showing it as an error to investigate.
  z.object({
    type: z.literal('file-cancelled'),
    gameId: z.string(),
    romName: z.string(),
  }),
  // Every rom of a disc game (anything with a .cue) finished downloading
  // and `autoConvertChd` is on — keyed by gameId alone, not romName: this
  // is the one event in the stream about a whole game, not one file of it.
  z.object({ type: z.literal('game-converting'), gameId: z.string() }),
  z.object({ type: z.literal('game-converted'), gameId: z.string() }),
  z.object({ type: z.literal('game-convert-failed'), gameId: z.string(), reason: z.string() }),
  z.object({ type: z.literal('cancelled') }),
  z.object({ type: z.literal('complete') }),
  z.object({
    type: z.literal('error'),
    message: z.string(),
    // The server no longer knows the job: it restarted, and jobs live in
    // memory only. The client keeps what it saw instead of wiping the card.
    code: z.literal('job-not-found').optional(),
  }),
]);
export type DownloadEvent = z.infer<typeof downloadEventSchema>;
