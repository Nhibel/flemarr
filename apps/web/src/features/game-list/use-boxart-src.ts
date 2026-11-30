import { useState } from 'react';

/**
 * The boxart to show, dropped once the browser failed to load it: the
 * slot then shows the same placeholder as a game without a boxart, never
 * the browser's broken-image icon.
 */
export function useBoxartSrc(boxartSrc: string | undefined): {
  src: string | undefined;
  onError: () => void;
} {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  // Remembers the failed URL rather than a flag, so a new URL is tried.
  const src = boxartSrc === failedSrc ? undefined : boxartSrc;
  return { src, onError: () => setFailedSrc(boxartSrc ?? null) };
}
