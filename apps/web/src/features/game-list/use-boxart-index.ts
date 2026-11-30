import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MAX_GAME_DETAILS_IDS } from '@shared/game-details.js';
import type { GameDetails } from '@shared/game-details.js';
import { fetchGameDetails } from '@/lib/api.js';
import { queryKeys } from '@/lib/query-keys.js';
import { runLimited, toBatches } from './run-in-batches.js';

// Two requests at a time: the server probes the thumbnail host for games it
// has never seen, a few at a time per request, and should stay polite.
const CONCURRENT_REQUESTS = 2;
// Smaller than the server's MAX_GAME_DETAILS_IDS: a request answers only
// once every game in it is probed, so on a system never shown, batches of
// 100 kept the page without a single boxart for seconds. Games already
// known cost nothing either way.
const BATCH_SIZE = 25;

/**
 * Which games of a DAT have a boxart, as far as this tab has asked. One
 * index per DAT, not one cache entry per page: a page of other games, or
 * another page size, shows the games already known straight away and asks
 * only about the others.
 *
 * `session` is a fresh object each time the index starts over (first use,
 * or an invalidation after the DAT was reloaded), so the games asked about
 * in an earlier session are asked again.
 */
interface BoxartIndex {
  hasBoxart: ReadonlyMap<string, boolean>;
  session: object;
}

function emptyIndex(): BoxartIndex {
  return { hasBoxart: new Map(), session: {} };
}

function withDetails(index: BoxartIndex, details: readonly GameDetails[]): BoxartIndex {
  const hasBoxart = new Map(index.hasBoxart);
  for (const detail of details) hasBoxart.set(detail.gameId, detail.hasBoxart);
  return { ...index, hasBoxart };
}

/**
 * Whether each of `gameIds` has a boxart, asking the server about the ones
 * not known yet, by batches the server accepts. A game is asked about once
 * per session: one the server could not answer (a failed request, or a
 * probe that failed upstream) keeps its placeholder until the page is
 * reloaded, rather than being asked again on every render.
 */
export function useBoxartIndex(
  datId: string,
  gameIds: readonly string[],
  enabled: boolean,
): { hasBoxart: ReadonlyMap<string, boolean> | undefined; hasFailed: boolean } {
  const queryClient = useQueryClient();
  const { data: index } = useQuery({
    queryKey: queryKeys.gameDetails(datId),
    queryFn: emptyIndex,
    enabled,
    // Filled by the effect below, never by refetching: only an invalidation
    // starts it over.
    staleTime: Infinity,
    gcTime: Infinity,
    // Structural sharing would hand back the old `session` (two empty
    // objects compare equal), and the games asked about before the
    // invalidation would never be asked again.
    structuralSharing: false,
  });
  const askedBySession = useRef(new WeakMap<object, Set<string>>());
  const [failedSession, setFailedSession] = useState<object | null>(null);

  useEffect(() => {
    if (!enabled || index === undefined) return;
    const asked = askedBySession.current.get(index.session) ?? new Set<string>();
    askedBySession.current.set(index.session, asked);

    const unknown = gameIds.filter((id) => !index.hasBoxart.has(id) && !asked.has(id));
    if (unknown.length === 0) return;
    for (const id of unknown) asked.add(id);

    const key = queryKeys.gameDetails(datId);
    const session = index.session;
    void runLimited(
      toBatches(unknown, Math.min(BATCH_SIZE, MAX_GAME_DETAILS_IDS)),
      CONCURRENT_REQUESTS,
      async (batch) => {
        const response = await fetchGameDetails(datId, batch);
        queryClient.setQueryData<BoxartIndex>(key, (current) => {
          // Started over meanwhile: this answer belongs to the old session.
          if (current === undefined || current.session !== session) return current;
          return withDetails(current, response.details);
        });
      },
    ).then(({ failed }) => {
      if (failed > 0) setFailedSession(session);
    });
  }, [enabled, index, gameIds, datId, queryClient]);

  const hasFailed = index !== undefined && failedSession === index.session;
  return { hasBoxart: index?.hasBoxart, hasFailed };
}
