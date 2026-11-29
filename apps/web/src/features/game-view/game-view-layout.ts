import { css } from '@/styled-system/css';
import { useMediaQuery } from '@/lib/use-media-query.js';

/**
 * A wide but short screen — the Steam Deck's 1280×800, a 1366×768 laptop.
 * Stacked, the header, folder bar, tabs, filters and dock leave the game
 * list about three rows there; beside them, it gets the full height.
 */
const SIDE_LAYOUT_QUERY = '(min-width: 1024px) and (max-height: 860px)';

export type Layout = 'stack' | 'side';

const mainBaseRaw = css.raw({
  maxW: '6xl',
  mx: 'auto',
  px: { base: '4', md: '6', lg: '8' },
});

/**
 * Both layouts render the same two wrappers, so switching between them (a
 * resized window) remounts nothing: the scan, the resolve results and the
 * download streams keep their state.
 */
export const LAYOUT_CLASS: Record<Layout, { main: string; aside: string; content: string }> = {
  stack: {
    main: css(mainBaseRaw, {
      // A real `height`, not `minHeight` — flex-grow only has space to
      // distribute when its container's own size is definite. With only
      // a minimum, this element simply grows to fit its content (its own
      // flex:1 child included), which defeats the point: the Games tab's
      // listbox would render at its full, unclipped content height
      // instead of being squeezed into the viewport. `overflowY: auto`
      // here (not on <html>/<body>) means the *other* tabs — plain block
      // children, not flex:1 — still scroll normally once their own
      // content exceeds 100vh, same as before this change.
      // Plain `vh`, not `dvh`: the dynamic unit exists specifically to
      // track a mobile browser's address bar showing/hiding, which
      // doesn't apply to Steam Deck's embedded/overlay browser context —
      // a likely candidate for an older engine that either doesn't
      // support `dvh` at all or computes it unreliably there (the
      // reported symptom, the list collapsing to a sliver instead of
      // over-filling or under-filling, didn't match either known flex
      // failure mode for a *missing* height — worth confirming this
      // actually fixes it rather than treating it as proven). `vh` has
      // been supported everywhere for well over a decade.
      //
      // No top margin either: the strip already spaces the header from
      // the top of the screen.
      overflowY: 'auto',
      display: 'flex',
      flexDirection: 'column',
    }),
    // No box of their own: their children are the column's flex items, as
    // they were before the sidebar layout existed.
    aside: css({ display: 'contents' }),
    content: css({ display: 'contents' }),
  },
  side: {
    main: css(mainBaseRaw, {
      display: 'grid',
      gridTemplateColumns: '300px minmax(0, 1fr)',
      gridTemplateRows: 'minmax(0, 1fr)',
      columnGap: '6',
      overflow: 'hidden',
    }),
    // Each column scrolls on its own: a long scan result does not drag the
    // tabs out of reach.
    // Never sideways: the column is 300px whatever its content.
    aside: css({
      display: 'flex',
      flexDirection: 'column',
      minH: '0',
      overflowY: 'auto',
      overflowX: 'hidden',
    }),
    content: css({ display: 'flex', flexDirection: 'column', minH: '0', overflowY: 'auto' }),
  },
};

export const LAYOUT_VARIANTS = {
  stack: { header: 'row', tabs: 'horizontal', filterMenus: 'popover', pagination: 'below' },
  side: { header: 'stacked', tabs: 'vertical', filterMenus: 'inline', pagination: 'inCard' },
} as const satisfies Record<
  Layout,
  { header: string; tabs: string; filterMenus: string; pagination: string }
>;

/** Which of the two layouts the viewport calls for, following resizes. */
export function useLayout(): Layout {
  return useMediaQuery(SIDE_LAYOUT_QUERY) ? 'side' : 'stack';
}
