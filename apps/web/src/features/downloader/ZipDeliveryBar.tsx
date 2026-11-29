import { css } from '@/styled-system/css';
import { Button } from '@/components/Button.js';
import { triggerBrowserSave } from '@/lib/browser-save.js';
import { plural } from '@/lib/plural.js';
import { zipDeliverySave } from './zip-save.js';
import type { JobState } from './job-state.js';

/**
 * A lot saved as one .zip: while it runs, when the archive will come; once
 * it ends, a button to save it again — the automatic save can be refused,
 * cut short, or missed with the tab closed. Nothing for any other job.
 */
export function ZipDeliveryBar({ state }: { state: JobState }) {
  const isZip = state.target === 'browser' && state.delivery === 'zip';
  if (!isZip) return null;

  if (state.status === 'running') {
    return (
      <p className={css({ px: '4', pt: '2', fontSize: 'xs', color: 'fg.subtle' })}>
        Le .zip partira à la fin du lot.
      </p>
    );
  }

  const save = zipDeliverySave(state.jobId, state.readyFiles);
  if (save === null) return null;
  const count = state.readyFiles.length;
  const label =
    count === 1
      ? 'Télécharger le fichier'
      : `Télécharger le .zip (${count} ${plural(count, 'fichier')})`;

  return (
    <div className={css({ px: '4', pt: '3' })}>
      <Button variant="secondary" size="sm" onClick={() => triggerBrowserSave(save.url, save.name)}>
        {label}
      </Button>
    </div>
  );
}
