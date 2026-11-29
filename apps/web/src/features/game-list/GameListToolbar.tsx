import { css } from '@/styled-system/css';
import { SearchIcon } from '@/components/icons.js';
import { plural } from '@/lib/plural.js';
import { DISPLAY_MODES } from './use-display-mode.js';
import type { DisplayMode } from './use-display-mode.js';
import { PAGE_SIZES } from './use-page-size.js';
import type { PageSize } from './use-page-size.js';

const MODE_LABELS: Record<DisplayMode, string> = {
  compact: 'Compact',
  normal: 'Normal',
  grid: 'Grille',
};

interface Props {
  search: string;
  onSearch: (value: string) => void;
  totalGames: number;
  pageSize: PageSize;
  onPageSize: (size: PageSize) => void;
  mode: DisplayMode;
  onMode: (mode: DisplayMode) => void;
}

/**
 * The bar above the game list: the library search, the page size and the
 * display mode.
 *
 * The toolbar renders in both the empty and non-empty cases on purpose:
 * it holds the search field, and a search that filters everything out
 * must still leave the user a box to clear.
 */
export function GameListToolbar({
  search,
  onSearch,
  totalGames,
  pageSize,
  onPageSize,
  mode,
  onMode,
}: Props) {
  return (
    <div
      className={css({
        display: 'flex',
        alignItems: 'center',
        gap: '2',
        justifyContent: 'space-between',
        mb: '2',
        flexShrink: '0',
      })}
    >
      <label
        className={css({
          display: 'flex',
          alignItems: 'center',
          gap: '2',
          flex: '1',
          minWidth: '0',
          px: '3',
          bg: 'bg.inset',
          borderRadius: '12px',
          color: 'fg.subtle',
          _focusWithin: {
            _nightdrive: { boxShadow: '0 0 0 1px #37EBF3' },
            _contraste: { boxShadow: '0 0 0 1px #37EBF3' },
          },
        })}
      >
        <SearchIcon />
        <span className={css({ srOnly: true })}>Rechercher un jeu</span>
        <input
          type="search"
          placeholder={`Rechercher parmi ${totalGames} ${plural(totalGames, 'jeu', 'jeux')}…`}
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          className={css({
            flex: '1',
            minWidth: '0',
            py: '2',
            bg: 'transparent',
            border: 'none',
            outline: 'none',
            color: 'fg.default',
            fontSize: 'sm',
          })}
        />
      </label>

      {/* How many games per page. "Tout" renders every filtered game at
          once with no virtualisation — fine on a desktop, heavy on the
          Deck past a thousand rows, which is why 50 stays the default. */}
      <label
        className={css({
          display: 'inline-flex',
          alignItems: 'center',
          gap: '1.5',
          flexShrink: '0',
          fontSize: 'xs',
          color: 'fg.subtle',
        })}
      >
        Par page
        <select
          value={String(pageSize)}
          onChange={(e) =>
            onPageSize(e.target.value === 'all' ? 'all' : (Number(e.target.value) as 20 | 50 | 100))
          }
          className={css({
            px: '2',
            minH: '28px',
            fontSize: 'xs',
            fontFamily: 'mono',
            cursor: 'pointer',
            borderRadius: '9px',
          })}
        >
          {PAGE_SIZES.map((s) => (
            <option key={String(s)} value={String(s)}>
              {s === 'all' ? 'Tout' : s}
            </option>
          ))}
        </select>
      </label>

      {/* A segmented control, not two separate outlined buttons: the two
          modes are mutually exclusive, and one track with a sliding filled
          thumb says that where two bordered pills did not. */}
      <div
        className={css({
          display: 'inline-flex',
          gap: '0.5',
          flexShrink: '0',
          p: '0.5',
          bg: 'bg.muted',
          borderRadius: '12px',
        })}
      >
        {DISPLAY_MODES.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => onMode(m)}
            className={css({
              px: '2.5',
              py: '1',
              minH: '28px',
              fontSize: 'xs',
              fontWeight: mode === m ? 'bold' : 'medium',
              border: 'none',
              borderRadius: '9px',
              cursor: 'pointer',
              bg: mode === m ? 'accent.solid' : 'transparent',
              color: mode === m ? 'accent.fg' : 'fg.subtle',
              _hover: { color: mode === m ? 'accent.fg' : 'fg.default' },
            })}
          >
            {MODE_LABELS[m]}
          </button>
        ))}
      </div>
    </div>
  );
}
