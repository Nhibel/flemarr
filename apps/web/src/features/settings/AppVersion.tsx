import { useQuery } from '@tanstack/react-query';
import { css } from '@/styled-system/css';
import { fetchHealth } from '@/lib/api.js';
import { queryKeys } from '@/lib/query-keys.js';

/** The running version, so a bug report can say which one it is about. */
export function AppVersion() {
  // The server cannot change version without a restart, which reloads the page.
  const { data } = useQuery({
    queryKey: queryKeys.health(),
    queryFn: fetchHealth,
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
  });

  if (data === undefined) return null;
  return (
    <p className={css({ mt: '8', fontSize: 'xs', color: 'fg.faint' })}>Flemarr {data.version}</p>
  );
}
