import { css } from '@/styled-system/css';
import type { Game } from '@shared/dat.js';
import { StatusTag } from '@/components/StatusTag.js';
import type { Ownership } from '@/lib/missing-games.js';
import { gameMetaLine } from './game-meta.js';
import { MobyGamesLink } from './MobyGamesLink.js';
import { useBoxartSrc } from './use-boxart-src.js';

interface Props {
  game: Game;
  isSelected: boolean;
  isFocused: boolean;
  onToggle: (id: string) => void;
  /** Claims the keyboard focus before the browser moves it: see GameRow. */
  onPointerDown?: () => void;
  /** Backend proxy URL of the boxart; undefined = none known (placeholder). */
  boxartSrc?: string;
  /** Ownership from the last scan; undefined = no scan, no tag (see GameRow). */
  ownership?: Ownership;
}

// Selection wins over keyboard focus, as on a row.
const TILE_FILL = {
  selected: css.raw({ bg: 'accent.subtle' }),
  focused: css.raw({ bg: 'bg.muted' }),
  plain: css.raw({ bg: 'transparent' }),
} as const;

function tileFillState(isSelected: boolean, isFocused: boolean): keyof typeof TILE_FILL {
  if (isSelected) return 'selected';
  if (isFocused) return 'focused';
  return 'plain';
}

const tileClass = css.raw({
  display: 'flex',
  flexDirection: 'column',
  gap: '2',
  p: '2',
  minW: '0',
  // Literal px, as on a row: corners and the art slot must not follow the
  // live font-size control.
  borderRadius: '14px',
  cursor: 'pointer',
  userSelect: 'none',
});

// One slot shape for every tile, whatever the box: SNES USA boxes are wide,
// PAL and NES ones tall, CD cases square. `contain` shows each one whole
// inside it, so a row of tiles stays aligned.
const artSlotClass = css({
  position: 'relative',
  aspectRatio: '3 / 4',
  bg: 'bg.slot',
  borderRadius: '10px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  overflow: 'hidden',
});

/**
 * One game in the grid display mode: its boxart first and as large as the
 * column allows, then its name, region and size. The tile is the toggle,
 * like a row; the MobyGames link is the one control inside it.
 */
export function GameTile({
  game,
  isSelected,
  isFocused,
  onToggle,
  onPointerDown,
  boxartSrc,
  ownership,
}: Props) {
  return (
    <div
      role="option"
      aria-selected={isSelected}
      data-focused={isFocused || undefined}
      className={css(
        tileClass,
        {
          outline: isFocused ? '2px solid token(colors.accent.solid)' : 'none',
          outlineOffset: '-2px',
          _hover: { bg: isSelected ? 'accent.subtle' : 'bg.muted' },
        },
        TILE_FILL[tileFillState(isSelected, isFocused)],
      )}
      onPointerDown={onPointerDown}
      onClick={() => onToggle(game.id)}
    >
      <span className={artSlotClass}>
        <TileArt game={game} boxartSrc={boxartSrc} />
        {/* Decorative, as on a row: the tile's own onClick is the toggle. */}
        <input
          type="checkbox"
          checked={isSelected}
          aria-hidden
          tabIndex={-1}
          readOnly
          className={css({
            position: 'absolute',
            top: '2',
            left: '2',
            w: '18px',
            h: '18px',
            m: '0',
            pointerEvents: 'none',
          })}
        />
        {/* "Manquant" stays off the art: on a fresh collection it would sit
            on almost every tile, and a row already keeps it quiet. The
            surface behind the tag keeps its pale wash readable over a
            busy cover. */}
        {ownership !== undefined && ownership !== 'missing' && (
          <span
            className={css({
              position: 'absolute',
              left: '2',
              bottom: '2',
              maxW: 'calc(100% - token(spacing.4))',
              bg: 'bg.surface',
              borderRadius: '8px',
            })}
          >
            <StatusTag state={ownership} />
          </span>
        )}
        <MobyGamesLink gameName={game.name} placement="overlay" />
      </span>

      <span
        className={css({
          fontSize: 'sm',
          lineHeight: '1.35',
          lineClamp: '2',
          // Two lines' room even for a short name, so the meta lines of a
          // row of tiles stay level.
          minH: '2.7em',
        })}
        title={game.name}
      >
        {game.name}
      </span>

      <span
        className={css({
          mt: '-1',
          fontFamily: 'mono',
          fontSize: 'xs',
          color: 'fg.data',
          truncate: true,
        })}
        title={gameMetaLine(game)}
      >
        {gameMetaLine(game)}
      </span>
    </div>
  );
}

function TileArt({ game, boxartSrc }: { game: Game; boxartSrc?: string }) {
  const boxart = useBoxartSrc(boxartSrc);
  if (boxart.src) {
    return (
      <img
        src={boxart.src}
        alt=""
        onError={boxart.onError}
        loading="lazy"
        className={css({ w: '100%', h: '100%', objectFit: 'contain' })}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={css({
        color: 'fg.faint',
        fontFamily: 'display',
        fontSize: '4xl',
        fontWeight: 'bold',
      })}
    >
      {game.name.slice(0, 1).toUpperCase()}
    </span>
  );
}
