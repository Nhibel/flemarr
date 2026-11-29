/**
 * Where an arrow key takes the keyboard focus in a page of games laid out
 * in `columns` columns — 1 for the list modes, where ←→ do nothing.
 *
 * Past the page's first or last row, the move continues on the neighbouring
 * page, in the same column: its length is not known until it renders, so
 * the move says which row and column to land on, and `resolveLanding`
 * turns that into an index once it has.
 */
export type FocusMove =
  | { kind: 'focus'; index: number }
  | { kind: 'page'; direction: 'next' | 'prev'; landing: Landing }
  | { kind: 'none' };

export interface Landing {
  row: 'first' | 'last';
  column: number;
  columns: number;
}

export type ArrowKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

export function isArrowKey(key: string): key is ArrowKey {
  return key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight';
}

export function moveFocus(key: ArrowKey, index: number, count: number, columns: number): FocusMove {
  if (count === 0) return { kind: 'none' };
  // Nothing focused yet: any arrow starts on the first game.
  if (index < 0) return { kind: 'focus', index: 0 };

  const column = index % columns;
  switch (key) {
    case 'ArrowRight':
      if (columns === 1) return { kind: 'none' };
      if (index < count - 1) return { kind: 'focus', index: index + 1 };
      return pageMove('next', 'first', 0, columns);
    case 'ArrowLeft':
      if (columns === 1) return { kind: 'none' };
      if (index > 0) return { kind: 'focus', index: index - 1 };
      return pageMove('prev', 'last', columns - 1, columns);
    case 'ArrowDown':
      return moveDown(index, count, columns, column);
    case 'ArrowUp':
      if (index - columns >= 0) return { kind: 'focus', index: index - columns };
      return pageMove('prev', 'last', column, columns);
  }
}

function moveDown(index: number, count: number, columns: number, column: number): FocusMove {
  if (index + columns < count) return { kind: 'focus', index: index + columns };
  // A row above the last one, with nothing straight below it: the last row
  // is short. Land on its last game rather than skip the row.
  const isAboveLastRow = rowOf(index, columns) < rowOf(count - 1, columns);
  if (isAboveLastRow) return { kind: 'focus', index: count - 1 };
  return pageMove('next', 'first', column, columns);
}

function pageMove(
  direction: 'next' | 'prev',
  row: Landing['row'],
  column: number,
  columns: number,
): FocusMove {
  return { kind: 'page', direction, landing: { row, column, columns } };
}

function rowOf(index: number, columns: number): number {
  return Math.floor(index / columns);
}

/** The index a page move lands on, once the new page's length is known. */
export function resolveLanding(landing: Landing, count: number): number {
  if (count === 0) return -1;
  const rowStart =
    landing.row === 'first' ? 0 : rowOf(count - 1, landing.columns) * landing.columns;
  return Math.min(rowStart + landing.column, count - 1);
}
