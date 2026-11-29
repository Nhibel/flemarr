import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LostJobNotice } from '../LostJobNotice.js';

function renderNotice(over: Partial<Parameters<typeof LostJobNotice>[0]> = {}) {
  const onRelaunch = vi.fn();
  render(
    <LostJobNotice
      target="server"
      isZip={false}
      relaunchCount={2}
      relaunching={false}
      onRelaunch={onRelaunch}
      {...over}
    />,
  );
  return { onRelaunch };
}

describe('LostJobNotice', () => {
  it('says the finished games are safe in the library, and relaunches the rest', async () => {
    const { onRelaunch } = renderNotice();
    expect(screen.getByText(/sont dans ta bibliothèque/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Relancer les 2 jeux non terminés' }));
    expect(onRelaunch).toHaveBeenCalledOnce();
  });

  it('says a .zip lot sent nothing, and offers the whole lot again', () => {
    renderNotice({ target: 'browser', isZip: true, relaunchCount: 3 });
    expect(screen.getByText(/aucun jeu n’a été envoyé/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Relancer le lot (3 jeux)' })).toBeInTheDocument();
  });

  it('offers no relaunch when every game made it', () => {
    renderNotice({ relaunchCount: 0 });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
