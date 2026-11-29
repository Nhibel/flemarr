import { useRef } from 'react';
import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { css } from '@/styled-system/css';
import { GameRow } from './GameRow.js';
import { GameTile } from './GameTile.js';
import { GameListToolbar } from './GameListToolbar.js';
import { usePagination } from './use-pagination.js';
import { useDisplayMode } from './use-display-mode.js';
import { usePageSize, resolvePageSize } from './use-page-size.js';
import { useListFocus } from './use-list-focus.js';
import { fetchGameDetails } from '@/lib/api.js';
import { gameBoxartUrl } from '@/lib/asset-urls.js';
import { queryKeys } from '@/lib/query-keys.js';
import type { Game } from '@shared/dat.js';
import type { Ownership } from '@/lib/missing-games.js';

interface Props {
  datId: string;
  games: Game[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  /**
   * Per-game ownership from the last scan, keyed by game id. Omitted (or a
   * game absent from it) renders no status tag on that row — which is the
   * state in browser mode and before any scan has run.
   */
  ownership?: Map<string, Ownership>;
  /**
   * The library search. It lives on this component's own toolbar rather
   * than in the page header, where its width (and therefore everything
   * after it) moved with the length of the system name. Here it sits
   * directly above the list it filters, on a row that was otherwise half
   * empty, and `total` is the unfiltered count for the placeholder — this
   * component only ever receives the already-filtered games.
   */
  search: string;
  onSearch: (v: string) => void;
  totalGames: number;
  /**
   * `inCard` for the game view's sidebar layout: the list fills the column
   * and the pagination sits in its own foot, so the card's bottom edge lines
   * up with the selection dock beside it.
   */
  pagination?: PaginationPlacement;
}

export type PaginationPlacement = 'below' | 'inCard';

const pageBtnClass = css({
  px: '3',
  py: '1',
  minH: '32px',
  fontSize: 'sm',
  borderRadius: '11px',
  cursor: 'pointer',
  bg: 'bg.surface',
  border: 'none',
  color: 'fg.default',
  shadow: 'sm',
  _hover: { bg: 'bg.muted' },
  _disabled: { opacity: 0.4, cursor: 'default', shadow: 'none', _hover: { bg: 'bg.surface' } },
});

const listboxBelowClass = css({
  // Flex child, not a viewport-relative calc — an earlier version
  // subtracted a fixed rem budget from 100vh for "everything else
  // on screen", but that budget was tuned against one specific
  // window (1400×900) and either overflowed (more chrome added
  // above/below) or hit its floor and showed as few as 3 rows on a
  // short screen (Steam Deck's ~800px).
  //
  // flexGrow: 0 (not 1) — this box sizes to its own content (however
  // many rows actually render) and only *shrinks* under pressure; a
  // short filtered list no longer stretches to fill the whole tab on
  // a tall screen just because the space is there. flexShrink: 1 is
  // what actually bounds it to "whatever's left" when content is
  // taller than available space (every sibling in the parent tab
  // panel — App.tsx — is pinned to its natural size, so this is the
  // only thing left to shrink); minHeight overrides a flex item's
  // normal content-based shrink floor so that shrinking — and the
  // overflowY below — can actually kick in instead of forcing the
  // page itself to grow past the viewport.
  //
  // The 180px floor on minHeight is a *different* bound, on top of
  // that: on a short viewport with a lot of filter chrome above
  // (Steam Deck's ~800px, wrapped filter rows), shrinking with no
  // floor at all could squeeze this down to a sliver — unusable,
  // not just cramped. 180px keeps the list itself always usable;
  // the page (already scrollable — see the 100dvh container in
  // App.tsx) scrolls a little further to reach the footer below
  // instead.
  flexGrow: '0',
  flexShrink: '1',
  flexBasis: 'auto',
  minHeight: '180px',
  overflowY: 'auto',
  bg: 'bg.surface',
  // A floating surface: shadow and tone for depth, no 1px outline,
  // and literal-px radii so they don't scale with the live
  // font-size control. The small padding is what lets each row's
  // inset selection highlight (GameRow) stay clear of these
  // rounded corners.
  borderRadius: '18px',
  shadow: 'md',
  p: '1',
  outline: 'none',
  _focusVisible: {
    ring: '2px',
    ringColor: 'accent.subtleBorder',
    ringOffset: '2px',
    _nightdrive: { ringColor: '#37EBF3' },
    _contraste: { ringColor: '#37EBF3' },
  },
});

// As many columns as fit at 160px or more: four beside the Steam Deck's
// sidebar, six on a desktop, two on a phone.
const gridClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
  gap: '1',
});

const LISTBOX_CLASS: Record<PaginationPlacement, string> = {
  below: listboxBelowClass,
  // Inside the card: the card draws the surface, this only scrolls.
  inCard: css({
    flex: '1',
    minHeight: '0',
    overflowY: 'auto',
    p: '1',
    outline: 'none',
  }),
};

const paginationRaw = css.raw({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '4',
  fontSize: 'sm',
  color: 'fg.muted',
  flexShrink: '0',
});

const PAGINATION_CLASS: Record<PaginationPlacement, string> = {
  below: css(paginationRaw, { mt: '2' }),
  inCard: css(paginationRaw, { py: '2' }),
};

// The surface the listbox draws itself below, here around the listbox and
// the pagination together. It fills the column, down to the dock's line.
// The focus ring moves here too: the listbox's own offset ring would be
// cut by the card's rounded clip.
const cardClass = css({
  flex: '1',
  minHeight: '180px',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  bg: 'bg.surface',
  borderRadius: '18px',
  shadow: 'md',
  '&:has([role=listbox]:focus-visible)': {
    ring: '2px',
    ringColor: 'accent.subtleBorder',
    ringOffset: '2px',
    _nightdrive: { ringColor: '#37EBF3' },
    _contraste: { ringColor: '#37EBF3' },
  },
});

/** The card around the list and its pagination, or nothing when below. */
function ListFrame({
  placement,
  children,
}: {
  placement: PaginationPlacement;
  children: ReactNode;
}) {
  if (placement === 'below') return <>{children}</>;
  return <div className={cardClass}>{children}</div>;
}

export function GameList({
  datId,
  games,
  selected,
  onToggle,
  ownership,
  search,
  onSearch,
  totalGames,
  pagination = 'below',
}: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useDisplayMode();
  const [pageSize, setPageSize] = usePageSize();
  const { pageItems, page, pageCount, start, total, next, prev } = usePagination(
    games,
    resolvePageSize(pageSize, games.length),
  );

  // Details for the displayed page only. The backend caches per game in
  // SQLite, so a page is cheap after its first visit; staleTime Infinity
  // because the answer never changes within a session. Compact mode shows
  // no details at all, so it doesn't ask for any.
  const pageIds = pageItems.map((g) => g.id);
  const { data: details } = useQuery({
    queryKey: queryKeys.gameDetails(datId, pageIds),
    queryFn: async () => {
      const res = await fetchGameDetails(datId, pageIds);
      return new Map(res.details.map((d) => [d.gameId, d]));
    },
    enabled: pageIds.length > 0 && mode !== 'compact',
    staleTime: Infinity,
    // gcTime >= staleTime: otherwise a page left alone for 5 minutes is
    // purged and refetched despite being "fresh forever".
    gcTime: Infinity,
  });

  const {
    focusedIndex: resolvedFocus,
    setFocusedIndex,
    handleKeyDown,
  } = useListFocus({ pageItems, page, pageCount, next, prev, onToggle, itemsRef: listRef });

  function goToPage(dir: 'next' | 'prev') {
    (dir === 'next' ? next : prev)();
    setFocusedIndex(-1);
    listRef.current?.parentElement?.scrollTo?.({ top: 0 });
  }

  // Rendered in the empty case too: see GameListToolbar.
  const toolbar = (
    <GameListToolbar
      search={search}
      onSearch={onSearch}
      totalGames={totalGames}
      pageSize={pageSize}
      onPageSize={setPageSize}
      mode={mode}
      onMode={setMode}
    />
  );

  if (games.length === 0) {
    return (
      <>
        {toolbar}
        <div className={css({ py: '12', textAlign: 'center', color: 'fg.faint', fontSize: 'sm' })}>
          Aucun jeu ne correspond aux filtres actuels.
        </div>
      </>
    );
  }

  return (
    <>
      {toolbar}

      <ListFrame placement={pagination}>
        <div
          role="listbox"
          aria-label="Liste des jeux"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (resolvedFocus < 0 && pageItems.length > 0) setFocusedIndex(0);
          }}
          className={LISTBOX_CLASS[pagination]}
        >
          <div ref={listRef} className={mode === 'grid' ? gridClass : undefined}>
            {pageItems.map((game, i) => {
              const itemProps = {
                game,
                isSelected: selected.has(game.id),
                isFocused: resolvedFocus === i,
                // POINTERDOWN, not click, and this is the whole fix. Tiles
                // too: they are the same plain, non-focusable divs.
                //
                // A row is a plain, non-focusable div, so pressing one moves
                // the browser's focus to the nearest focusable ancestor —
                // this listbox — not to the row. The listbox's onFocus below
                // then falls back to "focus row 0" whenever nothing was
                // focused yet (the first press after mounting, and the first
                // press after Suivant/Précédent, which reset the index to
                // -1), and useListFocus scrolls row 0 into view.
                //
                // All of that happens while the button is still down. The
                // list has therefore scrolled to the top before the user
                // releases, so mouseup lands on a different row and the
                // click fires on their common ancestor — the listbox —
                // instead of on a row. The result the user sees: the row is
                // not selected AND the list jumps back to the start.
                //
                // Claiming the index on click was the previous attempt at
                // this and could not work: that click never reaches a row.
                // pointerdown runs before the focus moves, so onFocus finds
                // an index already set and leaves it alone.
                onPointerDown: () => setFocusedIndex(i),
                onToggle: (id: string) => {
                  // Still set here for the paths that produce no pointerdown
                  // at all: a synthetic click, and assistive tech that
                  // activates the row directly.
                  setFocusedIndex(i);
                  onToggle(id);
                },
                boxartSrc: details?.get(game.id)?.hasBoxart
                  ? gameBoxartUrl(datId, game.id)
                  : undefined,
                ownership: ownership?.get(game.id),
              };
              if (mode === 'grid') return <GameTile key={game.id} {...itemProps} />;
              return <GameRow key={game.id} {...itemProps} mode={mode} />;
            })}
          </div>
        </div>

        {pageCount > 1 && (
          <div className={PAGINATION_CLASS[pagination]}>
            <button
              type="button"
              className={pageBtnClass}
              disabled={page === 0}
              onClick={() => goToPage('prev')}
            >
              ‹ Précédent
            </button>
            {/* Counts in mono — they are technical data, and the fixed
              advance stops the whole row from shifting as the numbers
              change width between pages. */}
            <span className={css({ fontFamily: 'mono', fontSize: 'xs', color: 'fg.data' })}>
              {start + 1}–{Math.min(start + pageItems.length, total)} sur {total}
              {' · '}page {page + 1} / {pageCount}
            </span>
            <button
              type="button"
              className={pageBtnClass}
              disabled={page >= pageCount - 1}
              onClick={() => goToPage('next')}
            >
              Suivant ›
            </button>
          </div>
        )}
      </ListFrame>
    </>
  );
}
