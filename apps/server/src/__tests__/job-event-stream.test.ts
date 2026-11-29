import { describe, it, expect, vi } from 'vitest';
import { KEEP_ALIVE_MS, streamJobEvents } from '../lib/job-event-stream.js';

interface FakeJob {
  events: unknown[];
  finished: boolean;
}

/**
 * A stream whose sleep advances a fake clock and lets the test change the
 * job between polls, so no real time passes.
 */
function fakeStream(onPoll: (elapsedMs: number) => void) {
  let clock = 0;
  const written: string[] = [];
  const stream = {
    writeSSE: vi.fn(async (message: { data: string; event?: string }) => {
      written.push(
        message.event === undefined ? `data: ${message.data}` : `event: ${message.event}`,
      );
    }),
    sleep: vi.fn(async (ms: number) => {
      clock += ms;
      onPoll(clock);
    }),
  };
  return { stream, written, now: () => clock };
}

describe('streamJobEvents', () => {
  it('sends every event once, then stops when the job is finished', async () => {
    const job: FakeJob = { events: [{ n: 1 }], finished: false };
    const { stream, written, now } = fakeStream(() => {
      job.events.push({ n: 2 });
      job.finished = true;
    });
    await streamJobEvents(
      stream,
      'j1',
      () => job,
      (j) => j.finished,
      now,
    );
    expect(written).toEqual(['data: {"n":1}', 'data: {"n":2}']);
  });

  it('reports an unknown job, with a code the client can tell apart', async () => {
    const { stream, written, now } = fakeStream(() => {});
    await streamJobEvents(
      stream,
      'nope',
      () => undefined,
      () => true,
      now,
    );
    expect(written).toEqual([
      'data: {"type":"error","code":"job-not-found","message":"Job nope not found"}',
    ]);
  });

  // Cloudflare cuts a connection idle for ~100 s.
  it('pings a silent stream every 30 s', async () => {
    const job: FakeJob = { events: [], finished: false };
    const { stream, written, now } = fakeStream((elapsed) => {
      if (elapsed >= 95_000) job.finished = true;
    });
    await streamJobEvents(
      stream,
      'j1',
      () => job,
      (j) => j.finished,
      now,
    );
    expect(written).toEqual(['event: ping', 'event: ping', 'event: ping']);
  });

  it('does not ping while events keep flowing', async () => {
    const job: FakeJob = { events: [], finished: false };
    const { stream, written, now } = fakeStream((elapsed) => {
      if (elapsed % 10_000 === 0) job.events.push({ at: elapsed });
      if (elapsed >= KEEP_ALIVE_MS * 2) job.finished = true;
    });
    await streamJobEvents(
      stream,
      'j1',
      () => job,
      (j) => j.finished,
      now,
    );
    expect(written).not.toContain('event: ping');
  });
});
