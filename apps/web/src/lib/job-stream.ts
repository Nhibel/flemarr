const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000, 16_000];

/**
 * The server pings a silent stream every 30 s. Nothing at all for this long
 * means the connection is dead even though it was never closed — what the
 * Vite dev proxy does when the server behind it restarts.
 */
export const SILENCE_LIMIT_MS = 75_000;

interface JobStreamOptions {
  open: () => EventSource;
  onMessage: (data: string) => void;
  /**
   * The stream is back after a cut, its first message about to be delivered.
   * The server replays every event from the start.
   */
  onReplay: () => void;
  /** Every attempt failed. */
  onLost: () => void;
}

export interface JobStream {
  close: () => void;
}

/**
 * Follows a server-side job over SSE, reopening the stream when it is cut:
 * the job goes on without its listener. EventSource retries by itself on a
 * dropped connection, but gives up on an error answer (a proxy's 502), and
 * never notices a connection that stays open with nothing coming through.
 */
export function openJobStream({ open, onMessage, onReplay, onLost }: JobStreamOptions): JobStream {
  let source: EventSource;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let silenceTimer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let isClosed = false;

  const close = () => {
    isClosed = true;
    clearTimeout(retryTimer);
    clearTimeout(silenceTimer);
    source.close();
  };

  const reconnectLater = () => {
    clearTimeout(silenceTimer);
    source.close();
    const delayMs = RETRY_DELAYS_MS[failures];
    failures++;
    if (delayMs === undefined) {
      close();
      onLost();
      return;
    }
    retryTimer = setTimeout(() => connect(true), delayMs);
  };

  const watchSilence = () => {
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(() => {
      if (!isClosed) reconnectLater();
    }, SILENCE_LIMIT_MS);
  };

  const connect = (isReconnection: boolean) => {
    let isReplayPending = isReconnection;
    source = open();
    watchSilence();
    source.addEventListener('ping', watchSilence);
    source.onmessage = (message: MessageEvent<string>) => {
      if (isClosed) return;
      watchSilence();
      failures = 0;
      if (isReplayPending) onReplay();
      isReplayPending = false;
      onMessage(message.data);
    };
    source.onerror = () => {
      if (isClosed) return;
      reconnectLater();
    };
  };

  connect(false);
  return { close };
}
