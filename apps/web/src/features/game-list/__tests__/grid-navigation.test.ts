import { describe, it, expect } from 'vitest';
import { moveFocus, resolveLanding } from '../grid-navigation.js';

// A page of 10 games in 4 columns:
//   0 1 2 3
//   4 5 6 7
//   8 9
describe('moveFocus in a grid', () => {
  it('moves by one game left and right', () => {
    expect(moveFocus('ArrowRight', 1, 10, 4)).toEqual({ kind: 'focus', index: 2 });
    expect(moveFocus('ArrowLeft', 4, 10, 4)).toEqual({ kind: 'focus', index: 3 });
  });

  it('moves by a row up and down', () => {
    expect(moveFocus('ArrowDown', 1, 10, 4)).toEqual({ kind: 'focus', index: 5 });
    expect(moveFocus('ArrowUp', 6, 10, 4)).toEqual({ kind: 'focus', index: 2 });
  });

  it('lands on the last game when the short last row has nothing below', () => {
    expect(moveFocus('ArrowDown', 6, 10, 4)).toEqual({ kind: 'focus', index: 9 });
  });

  it('crosses to the next page from the last row, in the same column', () => {
    expect(moveFocus('ArrowDown', 9, 10, 4)).toEqual({
      kind: 'page',
      direction: 'next',
      landing: { row: 'first', column: 1, columns: 4 },
    });
  });

  it('crosses to the previous page from the first row, in the same column', () => {
    expect(moveFocus('ArrowUp', 2, 10, 4)).toEqual({
      kind: 'page',
      direction: 'prev',
      landing: { row: 'last', column: 2, columns: 4 },
    });
  });

  it('continues past the page ends left and right', () => {
    expect(moveFocus('ArrowRight', 9, 10, 4)).toMatchObject({ kind: 'page', direction: 'next' });
    expect(moveFocus('ArrowLeft', 0, 10, 4)).toMatchObject({ kind: 'page', direction: 'prev' });
  });

  it('starts on the first game when nothing is focused yet', () => {
    expect(moveFocus('ArrowUp', -1, 10, 4)).toEqual({ kind: 'focus', index: 0 });
  });

  it('does nothing on an empty page', () => {
    expect(moveFocus('ArrowDown', 0, 0, 4)).toEqual({ kind: 'none' });
  });
});

describe('moveFocus in a list (one column)', () => {
  it('ignores left and right', () => {
    expect(moveFocus('ArrowRight', 1, 10, 1)).toEqual({ kind: 'none' });
    expect(moveFocus('ArrowLeft', 1, 10, 1)).toEqual({ kind: 'none' });
  });

  it('moves one row at a time and crosses pages at the ends', () => {
    expect(moveFocus('ArrowDown', 3, 10, 1)).toEqual({ kind: 'focus', index: 4 });
    expect(moveFocus('ArrowDown', 9, 10, 1)).toMatchObject({ kind: 'page', direction: 'next' });
    expect(moveFocus('ArrowUp', 0, 10, 1)).toMatchObject({ kind: 'page', direction: 'prev' });
  });
});

describe('resolveLanding', () => {
  it('lands in the column asked for, on the first or the last row', () => {
    expect(resolveLanding({ row: 'first', column: 2, columns: 4 }, 50)).toBe(2);
    // 50 games in 4 columns: the last row starts at 48.
    expect(resolveLanding({ row: 'last', column: 1, columns: 4 }, 50)).toBe(49);
  });

  it('falls back to the last game when the row is too short for the column', () => {
    expect(resolveLanding({ row: 'last', column: 3, columns: 4 }, 50)).toBe(49);
    expect(resolveLanding({ row: 'first', column: 3, columns: 4 }, 2)).toBe(1);
  });

  it('is the last game of the page in a list', () => {
    expect(resolveLanding({ row: 'last', column: 0, columns: 1 }, 50)).toBe(49);
  });

  it('is nothing on an empty page', () => {
    expect(resolveLanding({ row: 'first', column: 0, columns: 4 }, 0)).toBe(-1);
  });
});
