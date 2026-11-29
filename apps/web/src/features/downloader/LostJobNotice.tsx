import { css } from '@/styled-system/css';
import { Button } from '@/components/Button.js';
import { plural } from '@/lib/plural.js';

interface Props {
  target: 'server' | 'browser';
  isZip: boolean;
  /** Games a relaunch would download again; 0 hides the button. */
  relaunchCount: number;
  relaunching: boolean;
  onRelaunch: () => void;
}

/**
 * Says what a server restart cost, which depends on where the files were
 * going, and offers to start the rest again. Nothing is relaunched on its
 * own: the user may have restarted the server on purpose.
 */
export function LostJobNotice({ target, isZip, relaunchCount, relaunching, onRelaunch }: Props) {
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
      <p className={css({ flex: '1 1 16rem', fontSize: 'xs', color: 'fg.data', lineHeight: '1.5' })}>
        {lostExplanation(target, isZip)}
      </p>
      {relaunchCount > 0 && (
        <Button variant="secondary" size="sm" onClick={onRelaunch} disabled={relaunching}>
          {relaunching ? 'Relance…' : relaunchLabel(isZip, relaunchCount)}
        </Button>
      )}
    </div>
  );
}

function lostExplanation(target: 'server' | 'browser', isZip: boolean): string {
  if (target === 'server') {
    return 'Le serveur a redémarré pendant le lot. Les jeux terminés sont dans ta bibliothèque ; les autres se sont arrêtés.';
  }
  if (isZip) {
    return 'Le serveur a redémarré avant la fin du lot : le .zip ne peut plus être créé, aucun jeu n’a été envoyé.';
  }
  return 'Le serveur a redémarré pendant le lot. Les jeux terminés sont dans tes téléchargements ; les autres se sont arrêtés.';
}

function relaunchLabel(isZip: boolean, count: number): string {
  if (isZip) return `Relancer le lot (${count} ${plural(count, 'jeu', 'jeux')})`;
  return `Relancer ${plural(count, 'le jeu non terminé', `les ${count} jeux non terminés`)}`;
}
