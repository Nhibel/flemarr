import { useCallback, useEffect, useState } from 'react';
import type { RefObject } from 'react';
import type { Game } from '@shared/dat.js';
import { isArrowKey, moveFocus, resolveLanding } from './grid-navigation.js';
import type { Landing } from './grid-navigation.js';
import { mobyGamesSearchUrl } from './search-title.js';

interface Options {
  pageItems: Game[];
  page: number;
  pageCount: number;
  next: () => void;
  prev: () => void;
  onToggle: (id: string) => void;
  /** The element whose children are the rows or tiles, in page order. */
  itemsRef: RefObject<HTMLElement | null>;
}

/**
 * The list's keyboard focus: which game of the page it is on, and the keys
 * that move it. Arrows walk the page and cross to the neighbouring page at
 * its edges, so the whole list can still be walked like before pagination;
 * in the grid, ↑↓ move by a row. Space toggles the focused game, Enter
 * opens its MobyGames search.
 *
 * The focus is an index, -1 when nothing is focused yet (first press after
 * mounting, or after Précédent/Suivant), or a `Landing` while a move waits
 * for the page it crossed to render.
 */
export function useListFocus({
  pageItems,
  page,
  pageCount,
  next,
  prev,
  onToggle,
  itemsRef,
}: Options) {
  const [focus, setFocus] = useState<number | Landing>(-1);
  const focusedIndex = typeof focus === 'number' ? focus : resolveLanding(focus, pageItems.length);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (pageItems.length === 0) return;
      const focused = pageItems[focusedIndex];

      if (event.key === ' ' && focused) {
        event.preventDefault();
        onToggle(focused.id);
        return;
      }
      if (event.key === 'Enter' && focused) {
        event.preventDefault();
        window.open(mobyGamesSearchUrl(focused.name), '_blank', 'noopener,noreferrer');
        return;
      }
      if (!isArrowKey(event.key)) return;

      event.preventDefault();
      const columns = columnCount(itemsRef.current);
      const move = moveFocus(event.key, focusedIndex, pageItems.length, columns);
      switch (move.kind) {
        case 'focus':
          setFocus(move.index);
          return;
        case 'page':
          if (move.direction === 'next' && page < pageCount - 1) {
            next();
            setFocus(move.landing);
          }
          if (move.direction === 'prev' && page > 0) {
            prev();
            setFocus(move.landing);
          }
          return;
        case 'none':
          return;
      }
    },
    [pageItems, focusedIndex, page, pageCount, next, prev, onToggle, itemsRef],
  );

  useEffect(() => {
    if (focusedIndex < 0) return;
    const element = itemsRef.current?.children[focusedIndex];
    if (element instanceof HTMLElement) element.scrollIntoView?.({ block: 'nearest' });
  }, [focusedIndex, page, itemsRef]);

  const setFocusedIndex = useCallback((index: number) => setFocus(index), []);
  return { focusedIndex, setFocusedIndex, handleKeyDown };
}

/**
 * How many columns the grid shows right now: the browser resolves
 * `repeat(auto-fill, …)` into one width per track, which the window's
 * width decides. A list (or no layout at all, as in tests) is one column.
 */
function columnCount(element: HTMLElement | null): number {
  if (element === null) return 1;
  const tracks = getComputedStyle(element).gridTemplateColumns.split(' ');
  const count = tracks.filter((track) => track.endsWith('px')).length;
  return Math.max(count, 1);
}
