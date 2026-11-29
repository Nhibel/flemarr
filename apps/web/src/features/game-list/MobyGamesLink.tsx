import { css } from '@/styled-system/css';
import { ExternalLinkIcon } from '@/components/icons.js';
import { mobyGamesSearchUrl, searchTitle } from './search-title.js';

const linkBaseRaw = css.raw({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  // Literal px: a touch target, not text the font-size control rescales.
  w: '32px',
  h: '32px',
  borderRadius: '9px',
  color: 'fg.subtle',
  transition: 'background-color 0.15s, color 0.15s',
  _hover: { bg: 'bg.muted', color: 'fg.default' },
  _focusVisible: { outline: '2px solid token(colors.accent.solid)', outlineOffset: '-2px' },
});

// `inline` beside a row's text; `overlay` on a tile's boxart, on a surface
// that keeps the icon readable over any cover, where it leaves the line
// under the art its full width for the region and size.
const LINK_CLASS = {
  inline: css(linkBaseRaw),
  overlay: css(linkBaseRaw, {
    position: 'absolute',
    top: '1.5',
    right: '1.5',
    bg: 'bg.surface',
    _hover: { bg: 'bg.muted' },
  }),
} as const;

/**
 * Opens MobyGames' search for the game in a new tab. It sits inside a row
 * or a tile whose own click toggles the selection: neither the press nor
 * the click may reach it, or following the link would also (un)select the
 * game and move the list's keyboard focus.
 *
 * Out of the Tab order: a page holds one per game, often 50, between the list
 * and its pagination. From the keyboard, Enter on the focused game opens
 * the same search (GameList's key handler).
 */
export function MobyGamesLink({
  gameName,
  placement = 'inline',
}: {
  gameName: string;
  placement?: keyof typeof LINK_CLASS;
}) {
  return (
    <a
      href={mobyGamesSearchUrl(gameName)}
      target="_blank"
      rel="noreferrer"
      tabIndex={-1}
      aria-label={`Chercher ${searchTitle(gameName)} sur MobyGames`}
      title="Chercher sur MobyGames"
      className={LINK_CLASS[placement]}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <ExternalLinkIcon />
    </a>
  );
}
