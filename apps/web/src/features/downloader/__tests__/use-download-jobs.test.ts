import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import * as api from '@/lib/api.js';
import type * as ApiModule from '@/lib/api.js';
import { triggerBrowserSave } from '@/lib/browser-save.js';
import { useDownloadJobs } from '../use-download-jobs.js';
import type { QueuedDownload } from '../job-state.js';

vi.mock('@/lib/api.js', async (orig) => {
  const actual = await orig<typeof ApiModule>();
  return { ...actual, openDownloadEvents: vi.fn() };
});
vi.mock('@/lib/browser-save.js', () => ({ triggerBrowserSave: vi.fn() }));

class FakeEventSource {
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  close = vi.fn();
  addEventListener = vi.fn();
}

function browserJob(over: Partial<QueuedDownload> = {}): QueuedDownload {
  return {
    jobId: 'j1',
    datId: 'dat-1',
    target: 'browser',
    delivery: 'files',
    items: ['a.bin', 'b.bin'].map((romName) => ({
      gameId: 'g1',
      romName,
      expectedCrc: 'aabbccdd',
      sources: [{ url: 'https://example.invalid/x', extractFromZip: false }],
    })),
    ...over,
  };
}

function fileReady(romName: string) {
  return { type: 'file-ready', gameId: 'g1', romName, downloadUrl: `/api/x/${romName}` };
}

let stream: FakeEventSource;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.openDownloadEvents).mockImplementation(() => {
    stream = new FakeEventSource();
    return stream as unknown as EventSource;
  });
});

function emit(event: unknown) {
  act(() => stream.onmessage!({ data: JSON.stringify(event) }));
}

describe('useDownloadJobs — browser saves', () => {
  it('saves each file as it becomes ready', () => {
    renderHook(() => useDownloadJobs({ jobs: [browserJob()] }));
    emit(fileReady('a.bin'));
    expect(triggerBrowserSave).toHaveBeenCalledWith('/api/x/a.bin', 'a.bin');
  });

  // A job picked up after a reload replays its past events; the server
  // serves each file once, so a past save must not run again.
  it('does not save again the files an earlier page already saved', () => {
    renderHook(() => useDownloadJobs({ jobs: [browserJob({ handledEvents: 1 })] }));
    emit(fileReady('a.bin'));
    expect(triggerBrowserSave).not.toHaveBeenCalled();
    emit(fileReady('b.bin'));
    expect(triggerBrowserSave).toHaveBeenCalledOnce();
    expect(triggerBrowserSave).toHaveBeenCalledWith('/api/x/b.bin', 'b.bin');
  });

  it('still folds replayed events into the job state', () => {
    const { result } = renderHook(() =>
      useDownloadJobs({ jobs: [browserJob({ handledEvents: 1 })] }),
    );
    emit({ type: 'complete' });
    expect(result.current.jobStates.get('j1')?.status).toBe('done');
  });

  it('does not save a file twice when the stream is cut and replayed', () => {
    vi.useFakeTimers();
    try {
      const { result } = renderHook(() => useDownloadJobs({ jobs: [browserJob()] }));
      emit(fileReady('a.bin'));
      act(() => stream.onerror!());
      expect(result.current.jobStates.get('j1')?.status).toBe('running');

      act(() => void vi.advanceTimersByTime(1000));
      emit(fileReady('a.bin'));
      expect(triggerBrowserSave).toHaveBeenCalledOnce();
      emit(fileReady('b.bin'));
      expect(triggerBrowserSave).toHaveBeenCalledTimes(2);
      const statuses = result.current.jobStates.get('j1')?.items.map((item) => item.status);
      expect(statuses).toEqual(['done', 'done']);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('useDownloadJobs — one .zip for the lot', () => {
  const zipJob = (over: Partial<QueuedDownload> = {}) => browserJob({ delivery: 'zip', ...over });

  it('saves nothing while the lot runs, then the archive once it ends', () => {
    renderHook(() => useDownloadJobs({ jobs: [zipJob()] }));
    emit(fileReady('a.bin'));
    emit(fileReady('b.bin'));
    expect(triggerBrowserSave).not.toHaveBeenCalled();

    emit({ type: 'complete' });
    expect(triggerBrowserSave).toHaveBeenCalledOnce();
    expect(triggerBrowserSave).toHaveBeenCalledWith('/api/downloads/j1/archive', '');
  });

  it('saves the file itself when the lot holds only one', () => {
    renderHook(() => useDownloadJobs({ jobs: [zipJob()] }));
    emit(fileReady('a.bin'));
    emit({ type: 'complete' });
    expect(triggerBrowserSave).toHaveBeenCalledWith('/api/x/a.bin', 'a.bin');
  });

  // The user who cancelled may not want them: the card offers them instead.
  it('saves nothing by itself when the lot is cancelled', () => {
    renderHook(() => useDownloadJobs({ jobs: [zipJob()] }));
    emit(fileReady('a.bin'));
    emit(fileReady('b.bin'));
    emit({ type: 'cancelled' });
    expect(triggerBrowserSave).not.toHaveBeenCalled();
  });

  it('leaves a game with a cancelled file out of the archive', () => {
    renderHook(() => useDownloadJobs({ jobs: [zipJob()] }));
    emit(fileReady('a.bin'));
    emit({ type: 'file-ready', gameId: 'g2', romName: 'c.cue', downloadUrl: '/api/x/c.cue' });
    emit({ type: 'file-cancelled', gameId: 'g2', romName: 'c.bin' });
    emit({ type: 'complete' });
    expect(triggerBrowserSave).toHaveBeenCalledWith('/api/x/a.bin', 'a.bin');
  });

  it('saves nothing when no file came through', () => {
    renderHook(() => useDownloadJobs({ jobs: [zipJob()] }));
    emit({ type: 'complete' });
    expect(triggerBrowserSave).not.toHaveBeenCalled();
  });

  it('does not save again an end an earlier page already handled', () => {
    renderHook(() => useDownloadJobs({ jobs: [zipJob({ handledEvents: 3 })] }));
    emit(fileReady('a.bin'));
    emit(fileReady('b.bin'));
    emit({ type: 'complete' });
    expect(triggerBrowserSave).not.toHaveBeenCalled();
  });

  it('keeps the ready files in the job state, for the card to offer again', () => {
    const { result } = renderHook(() => useDownloadJobs({ jobs: [zipJob()] }));
    emit(fileReady('a.bin'));
    expect(result.current.jobStates.get('j1')?.readyFiles).toEqual([
      { url: '/api/x/a.bin', name: 'a.bin', gameId: 'g1' },
    ]);
  });
});

describe('useDownloadJobs — a server restart', () => {
  it('keeps what the card showed when the server no longer knows the job', () => {
    vi.useFakeTimers();
    try {
      const { result } = renderHook(() => useDownloadJobs({ jobs: [browserJob()] }));
      emit(fileReady('a.bin'));
      act(() => stream.onerror!());
      act(() => void vi.advanceTimersByTime(1000));
      emit({ type: 'error', code: 'job-not-found', message: 'Job j1 not found' });

      const job = result.current.jobStates.get('j1');
      expect(job?.status).toBe('lost');
      expect(job?.items.map((item) => item.status)).toEqual(['done', 'queued']);
    } finally {
      vi.useRealTimers();
    }
  });
});
