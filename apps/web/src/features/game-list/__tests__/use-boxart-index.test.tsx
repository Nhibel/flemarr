import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fetchGameDetails } from '@/lib/api.js';
import { queryKeys } from '@/lib/query-keys.js';
import { useBoxartIndex } from '../use-boxart-index.js';

vi.mock('@/lib/api.js', () => ({ fetchGameDetails: vi.fn() }));

const fetchMock = vi.mocked(fetchGameDetails);

// Every game asked about has a boxart, except those whose id ends in "x".
function answerEveryId() {
  fetchMock.mockImplementation(async (_datId, gameIds) => ({
    details: gameIds.map((gameId) => ({ gameId, hasBoxart: !gameId.endsWith('x') })),
  }));
}

function ids(count: number, prefix = 'g'): string[] {
  return Array.from({ length: count }, (_, index) => `${prefix}${index}`);
}

let client: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  fetchMock.mockReset();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe('useBoxartIndex', () => {
  it('answers for every game asked about', async () => {
    answerEveryId();
    const { result } = renderHook(() => useBoxartIndex('dat-1', ['a', 'bx'], true), { wrapper });
    await waitFor(() => expect(result.current.hasBoxart?.size).toBe(2));
    expect(result.current.hasBoxart?.get('a')).toBe(true);
    expect(result.current.hasBoxart?.get('bx')).toBe(false);
  });

  // Small batches, so the first boxarts show before the whole page is probed.
  it('asks in batches of 25', async () => {
    answerEveryId();
    const { result } = renderHook(() => useBoxartIndex('dat-1', ids(60), true), { wrapper });
    await waitFor(() => expect(result.current.hasBoxart?.size).toBe(60));
    const sizes = fetchMock.mock.calls.map(([, gameIds]) => gameIds.length);
    expect(sizes.sort((a, b) => b - a)).toEqual([25, 25, 10]);
  });

  it('asks only about the games it does not know yet', async () => {
    answerEveryId();
    const { result, rerender } = renderHook(
      ({ gameIds }) => useBoxartIndex('dat-1', gameIds, true),
      { wrapper, initialProps: { gameIds: ids(50) } },
    );
    await waitFor(() => expect(result.current.hasBoxart?.size).toBe(50));

    // The same games and 50 more, as when the page grows from 50 to 100.
    rerender({ gameIds: ids(100) });
    await waitFor(() => expect(result.current.hasBoxart?.size).toBe(100));
    const asked = fetchMock.mock.calls.slice(2).flatMap(([, gameIds]) => gameIds);
    expect(asked.sort()).toEqual(ids(100).slice(50).sort());
  });

  it('asks nothing again for games already known', async () => {
    answerEveryId();
    const { result, rerender } = renderHook(
      ({ gameIds }) => useBoxartIndex('dat-1', gameIds, true),
      { wrapper, initialProps: { gameIds: ids(100) } },
    );
    await waitFor(() => expect(result.current.hasBoxart?.size).toBe(100));
    const callsBefore = fetchMock.mock.calls.length;
    rerender({ gameIds: ids(20) });
    expect(fetchMock).toHaveBeenCalledTimes(callsBefore);
  });

  it('keeps the answers of the batches that came back when another failed', async () => {
    fetchMock.mockImplementation(async (_datId, gameIds) => {
      if (gameIds.includes('g100')) throw new Error('502');
      return { details: gameIds.map((gameId) => ({ gameId, hasBoxart: true })) };
    });
    const { result } = renderHook(() => useBoxartIndex('dat-1', ids(150), true), { wrapper });
    await waitFor(() => expect(result.current.hasFailed).toBe(true));
    // Only the batch holding g100 (g100–g124) is missing.
    expect(result.current.hasBoxart?.size).toBe(125);
  });

  it('asks nothing while disabled', async () => {
    answerEveryId();
    renderHook(() => useBoxartIndex('dat-1', ids(10), false), { wrapper });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks again from scratch once the DAT is invalidated', async () => {
    answerEveryId();
    const { result } = renderHook(() => useBoxartIndex('dat-1', ids(5), true), { wrapper });
    await waitFor(() => expect(result.current.hasBoxart?.size).toBe(5));

    await client.invalidateQueries({ queryKey: queryKeys.gameDetails('dat-1') });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.hasBoxart?.size).toBe(5));
  });
});
