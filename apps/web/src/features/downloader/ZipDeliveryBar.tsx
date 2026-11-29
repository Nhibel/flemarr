import { css } from '@/styled-system/css';
import { Button } from '@/components/Button.js';
import { triggerBrowserSave } from '@/lib/browser-save.js';
import { plural } from '@/lib/plural.js';
import { deliverableFiles, zipDeliverySave } from './zip-save.js';
import type { ReadyFile } from './zip-save.js';
import type { JobState } from './job-state.js';

/**
 * A lot saved as one .zip: while it runs, when the archive will come; once
 * it is over, a button to save it — again after the automatic save, which
 * can be refused, cut short, or missed with the tab closed, and for the
 * first time after a cancel, which saves nothing by itself. Nothing for any
 * other job, nor for a lost one: the server no longer has its files.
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
  const isOver = state.status === 'done' || state.status === 'cancelled';
  if (!isOver) return null;

  const files = deliverableFiles(state.readyFiles, state.cancelledGameIds);
  const save = zipDeliverySave(state.jobId, files);
  if (save === null) return null;
  const isCancelled = state.status === 'cancelled';

  return (
    <div
      className={css({
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '3',
        px: '4',
        pt: '3',
      })}
    >
      {isCancelled && (
        <p className={css({ fontSize: 'xs', color: 'fg.data' })}>
          Lot annulé : rien n&apos;a été envoyé à ton navigateur.
        </p>
      )}
      <Button variant="secondary" size="sm" onClick={() => triggerBrowserSave(save.url, save.name)}>
        {isCancelled ? cancelledLabel(files) : doneLabel(files.length)}
      </Button>
    </div>
  );
}

function doneLabel(fileCount: number): string {
  if (fileCount === 1) return 'Télécharger le fichier';
  return `Télécharger le .zip (${fileCount} ${plural(fileCount, 'fichier')})`;
}

/** Counted in games: after a cancel, what matters is which games made it. */
function cancelledLabel(files: readonly ReadyFile[]): string {
  const gameCount = new Set(files.map((file) => file.gameId)).size;
  if (gameCount === 1) return 'Télécharger le jeu terminé';
  return `Télécharger les ${gameCount} jeux terminés (.zip)`;
}
