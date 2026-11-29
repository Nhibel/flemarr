import { useEffect, useState } from 'react';

/**
 * Whether the viewport matches a media query, kept up to date as the window
 * is resized. For layouts that change their structure, not just their style:
 * a style-only change belongs in a Panda condition instead.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);

  useEffect(() => {
    const list = window.matchMedia(query);
    const onChange = () => setMatches(list.matches);
    // The query may have changed since the first render read it.
    onChange();
    list.addEventListener('change', onChange);
    return () => list.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}
