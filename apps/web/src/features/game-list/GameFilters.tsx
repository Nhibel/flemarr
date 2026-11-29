import { useRef } from 'react';
import { css } from '@/styled-system/css';
import type { FilterState, SortBy } from './use-game-filters.js';
import { useExclusiveDetails } from '@/lib/use-exclusive-details.js';

const REGIONS = ['Europe', 'USA', 'Japan', 'World'];
const CATEGORIES = ['Game', 'Demo', 'Proto', 'Beta', 'Unl', 'Aftermarket'];
const SORT_OPTIONS: { value: SortBy; label: string }[] = [
  { value: 'name', label: 'Nom' },
  { value: 'region', label: 'Région' },
  { value: 'size', label: 'Taille' },
];

interface Props {
  filterState: FilterState;
  totalCount: number;
  filteredCount: number;
  selectedOnly: boolean;
  selectedCount: number;
  onToggleSelectedOnly: () => void;
  onToggleRegion: (r: string) => void;
  onToggleCategory: (c: string) => void;
  onSetSortBy: (s: SortBy) => void;
  onToggleSortDir: () => void;
  onSelectAll: () => void;
  onClearAll: () => void;
  isAllSelected: boolean;
  /** Where a menu opens: over the page, or in place. */
  menuPlacement?: MenuPlacement;
}

// One trigger button shape for every control in the row, so the row reads
// as a single band of equal-weight controls rather than a mix of pills,
// selects and chips. Filled, not outlined — same reason the card lost its
// border. Literal px for the radius and the height: both are rescaled by
// the live font-size control if expressed in rem, which would round these
// into pills and shrink the tap targets exactly when the text was made
// bigger to help (this app is used on a Steam Deck).
const triggerRaw = css.raw({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '1.5',
  px: '3',
  minH: '34px',
  bg: 'bg.muted',
  color: 'fg.default',
  border: 'none',
  borderRadius: '11px',
  fontSize: 'xs',
  fontWeight: 'medium',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  listStyle: 'none',
  _hover: { bg: 'bg.surface' },
  // <summary> renders a disclosure triangle by default in every engine.
  '&::marker, &::-webkit-details-marker': { display: 'none', content: '""' },
});

// The panel each menu opens. As a popover, absolutely positioned so opening one never
// reflows the row — a <details> that pushed the list down every time it
// was opened was the reason the filters used to be three permanently
// expanded rows in the first place.
const panelRaw = css.raw({
  minW: '44',
  display: 'flex',
  flexWrap: 'wrap',
  gap: '1.5',
  p: '2',
  bg: 'bg.surface',
  borderRadius: '14px',
});

export type MenuPlacement = 'popover' | 'inline';

// `inline` is for the game view's sidebar: a popover there opens past the
// column's right edge, and the column, which scrolls, cuts it off. Opened
// in place, a menu pushes the rest of the sidebar down instead.
const PANEL_PLACEMENT: Record<MenuPlacement, ReturnType<typeof css.raw>> = {
  popover: css.raw({
    position: 'absolute',
    zIndex: '10',
    top: 'calc(100% + 4px)',
    left: '0',
    shadow: 'lg',
  }),
  inline: css.raw({ position: 'static', mt: '1.5' }),
};

// The "Ma sélection" / "Tout" segments: exactly one is pressed.
const SEGMENT_STATE = {
  pressed: css.raw({
    bg: 'accent.solid',
    color: 'accent.fg',
    fontWeight: 'bold',
    _hover: { color: 'accent.fg' },
  }),
  released: css.raw({
    bg: 'transparent',
    color: 'fg.subtle',
    fontWeight: 'medium',
    _hover: { color: 'fg.default' },
  }),
};

function segmentState(pressed: boolean) {
  return pressed ? SEGMENT_STATE.pressed : SEGMENT_STATE.released;
}

const chipBase = css.raw({
  px: '2.5',
  minH: '30px',
  display: 'inline-flex',
  alignItems: 'center',
  borderRadius: '9px',
  fontSize: 'xs',
  fontWeight: 'medium',
  border: 'none',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  transition: 'background-color 0.1s, color 0.1s, box-shadow 0.1s',
});

// The three themes drawn from the Cyberpunk 2077 palette only: a menu
// that is filtering something tints its own trigger by family — Région in
// the info hue, Catégorie in the second accent's. This is the one place
// those themes spend a vivid hue on something that is neither the primary
// action nor the selection, which the phase-14 palette rules otherwise
// forbid; it is on their artboards and was accepted with that cost named.
// The other six themes keep a filtering trigger in bg.muted like an idle
// one — there, the active count alone says it.
//
// Which hues those are differs per theme, and deliberately: the tint reads
// from status.info and accent2, so each theme supplies its own. See the
// info and accent2 comments in panda.config.ts.
const triggerTintRegion = css.raw({
  _nightdrive: { bg: 'status.info.subtle', color: 'status.info.text' },
  _lemongrid: { bg: 'status.info.subtle', color: 'status.info.text' },
  _keppel: { bg: 'status.info.subtle', color: 'status.info.text' },
});
const triggerTintCategory = css.raw({
  _nightdrive: { bg: 'accent2.subtle', color: 'accent2.text' },
  _lemongrid: { bg: 'accent2.subtle', color: 'accent2.text' },
  _keppel: { bg: 'accent2.subtle', color: 'accent2.text' },
});

/** Count of active values, shown on a closed menu so nothing hides. */
function ActiveCount({ n }: { n: number }) {
  if (n === 0) return null;
  return (
    <span
      className={css({
        fontFamily: 'mono',
        fontSize: '2xs',
        px: '1',
        minW: '4',
        textAlign: 'center',
        borderRadius: '5px',
        bg: 'accent.solid',
        color: 'accent.fg',
      })}
    >
      {n}
    </span>
  );
}

function Caret() {
  return (
    <svg
      width="9"
      height="9"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M5 9l7 7 7-7" />
    </svg>
  );
}

export function GameFilters({
  filterState,
  totalCount,
  filteredCount,
  selectedOnly,
  selectedCount,
  onToggleSelectedOnly,
  onToggleRegion,
  onToggleCategory,
  onSetSortBy,
  onToggleSortDir,
  onSelectAll,
  onClearAll,
  isAllSelected,
  menuPlacement = 'popover',
}: Props) {
  const placement = PANEL_PLACEMENT[menuPlacement];
  const sortLabel = SORT_OPTIONS.find((o) => o.value === filterState.sortBy)?.label ?? '';
  // Native <details> is a disclosure widget, not a menu: without this,
  // opening one leaves the others open and none closes on an outside
  // click.
  const rowRef = useRef<HTMLDivElement>(null);
  useExclusiveDetails(rowRef);

  return (
    // One row instead of the three stacked ones this used to be (region
    // chips, category chips, then sort plus the selection actions), as the
    // design comps show it. Every chip is still a multi-select toggle with
    // the same behaviour — they moved inside menus rather than being
    // replaced by single-choice dropdowns, and a closed menu shows how
    // many of its values are active so nothing is hidden.
    //
    // flexWrap, because at Steam Deck width (1280px) with a long sort
    // label this row still has to degrade to two lines rather than
    // overflow.
    <div
      ref={rowRef}
      className={css({
        display: 'flex',
        alignItems: 'center',
        gap: '2',
        flexWrap: 'wrap',
        pb: '3',
      })}
    >
      {/* Mutually exclusive, so a segmented control with one filled thumb
          rather than a toggle button that only looks pressed. */}
      <div
        className={css({
          display: 'inline-flex',
          gap: '0.5',
          p: '0.5',
          bg: 'bg.muted',
          borderRadius: '12px',
        })}
      >
        <button
          type="button"
          aria-pressed={selectedOnly}
          onClick={() => {
            if (!selectedOnly) onToggleSelectedOnly();
          }}
          className={css(chipBase, segmentState(selectedOnly))}
        >
          Ma sélection&nbsp;
          <span className={css({ fontFamily: 'mono' })}>({selectedCount})</span>
        </button>
        <button
          type="button"
          aria-pressed={!selectedOnly}
          onClick={() => {
            if (selectedOnly) onToggleSelectedOnly();
          }}
          className={css(chipBase, segmentState(!selectedOnly))}
        >
          Tout
        </button>
      </div>

      <details className={css({ position: 'relative' })}>
        <summary
          className={css(triggerRaw, filterState.regions.length > 0 ? triggerTintRegion : {})}
        >
          Région
          <ActiveCount n={filterState.regions.length} />
          <Caret />
        </summary>
        <div className={css(panelRaw, placement)}>
          {REGIONS.map((r) => {
            const active = filterState.regions.includes(r);
            return (
              <button
                key={r}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleRegion(r)}
                className={css(chipBase, {
                  bg: active ? 'accent.solid' : 'bg.muted',
                  color: active ? 'accent.fg' : 'fg.muted',
                  _hover: { color: active ? 'accent.fg' : 'fg.default' },
                })}
              >
                {r}
              </button>
            );
          })}
        </div>
      </details>

      <details className={css({ position: 'relative' })}>
        <summary
          className={css(triggerRaw, filterState.categories.length > 0 ? triggerTintCategory : {})}
        >
          Catégorie
          <ActiveCount n={filterState.categories.length} />
          <Caret />
        </summary>
        <div className={css(panelRaw, placement)}>
          {CATEGORIES.map((c) => {
            const active = filterState.categories.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleCategory(c)}
                className={css(chipBase, {
                  bg: active ? 'accent2.solid' : 'bg.muted',
                  color: active ? 'accent2.fg' : 'fg.muted',
                  _hover: { color: active ? 'accent2.fg' : 'fg.default' },
                })}
              >
                {c}
              </button>
            );
          })}
        </div>
      </details>

      <details className={css({ position: 'relative' })}>
        <summary className={css(triggerRaw)}>
          Tri&nbsp;: {sortLabel} {filterState.sortDir === 'asc' ? '↑' : '↓'}
          <Caret />
        </summary>
        <div className={css(panelRaw, placement, { flexDirection: 'column', flexWrap: 'nowrap' })}>
          {SORT_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={filterState.sortBy === o.value}
              onClick={() => onSetSortBy(o.value)}
              className={css(chipBase, {
                justifyContent: 'flex-start',
                bg: filterState.sortBy === o.value ? 'accent.solid' : 'bg.muted',
                color: filterState.sortBy === o.value ? 'accent.fg' : 'fg.muted',
              })}
            >
              {o.label}
            </button>
          ))}
          <button
            type="button"
            onClick={onToggleSortDir}
            aria-label={filterState.sortDir === 'asc' ? 'Tri décroissant' : 'Tri croissant'}
            className={css(chipBase, {
              justifyContent: 'flex-start',
              bg: 'bg.muted',
              color: 'fg.muted',
              _hover: { color: 'fg.default' },
            })}
          >
            {filterState.sortDir === 'asc' ? '↑ Croissant' : '↓ Décroissant'}
          </button>
        </div>
      </details>

      {/* Mono: the two counts are technical data, and a proportional face
          made the row jitter as they changed width. ml:auto pushes them
          and the bulk actions to the right edge, as in the comps. */}
      <span
        className={css({
          ml: 'auto',
          fontFamily: 'mono',
          fontSize: 'xs',
          color: 'fg.data',
        })}
      >
        {filteredCount} / {totalCount}
      </span>

      <button
        type="button"
        onClick={onSelectAll}
        disabled={isAllSelected}
        className={css(chipBase, {
          bg: 'transparent',
          color: 'fg.subtle',
          _hover: { bg: 'bg.muted', color: 'fg.default' },
          _disabled: { opacity: 0.4, cursor: 'not-allowed', _hover: { bg: 'transparent' } },
        })}
      >
        Tout sélectionner
      </button>
      <button
        type="button"
        onClick={onClearAll}
        className={css(chipBase, {
          bg: 'transparent',
          color: 'fg.subtle',
          _hover: { bg: 'status.danger.subtle', color: 'status.danger.text' },
        })}
      >
        Désélectionner
      </button>
    </div>
  );
}
