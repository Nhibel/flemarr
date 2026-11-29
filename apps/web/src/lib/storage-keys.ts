/**
 * Every localStorage key the app writes, in one place.
 *
 * index.html reads the theme key too, in an inline script that runs before
 * this module loads; keep it in step with `theme` here.
 */
export const STORAGE_KEYS = {
  theme: 'flemarr-theme',
  fontScale: 'flemarr-font-scale',
  displayMode: 'flemarr.display-mode',
  pageSize: 'flemarr.page-size',
  delivery: 'flemarr.browser-delivery',
} as const;

export type StorageKeyName = keyof typeof STORAGE_KEYS;
