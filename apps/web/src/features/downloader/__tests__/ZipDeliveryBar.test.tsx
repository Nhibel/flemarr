import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { triggerBrowserSave } from '@/lib/browser-save.js';
import { ZipDeliveryBar } from '../ZipDeliveryBar.js';
import type { JobState } from '../job-state.js';

vi.mock('@/lib/browser-save.js', () => ({ triggerBrowserSave: vi.fn() }));

function job(over: Partial<JobState> = {}): JobState {
  return {
    jobId: 'j1',
    target: 'browser',
    delivery: 'zip',
    readyFiles: [
      { url: '/api/a', name: 'a.nes', gameId: 'g1' },
      { url: '/api/b', name: 'b.nes', gameId: 'g2' },
    ],
    cancelledGameIds: new Set(),
    status: 'done',
    items: [],
    gameConversions: new Map(),
    ...over,
  };
}

beforeEach(() => vi.clearAllMocks());

describe('ZipDeliveryBar', () => {
  it('says the archive comes at the end while the lot runs', () => {
    render(<ZipDeliveryBar state={job({ status: 'running' })} />);
    expect(screen.getByText('Le .zip partira à la fin du lot.')).toBeInTheDocument();
  });

  it('offers to save the archive again once the lot ended', async () => {
    render(<ZipDeliveryBar state={job()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Télécharger le .zip (2 fichiers)' }));
    expect(triggerBrowserSave).toHaveBeenCalledWith('/api/downloads/j1/archive', '');
  });

  it('offers the file itself when the lot holds only one', async () => {
    render(<ZipDeliveryBar state={job({ readyFiles: [{ url: '/api/a', name: 'a.nes', gameId: 'g1' }] })} />);
    await userEvent.click(screen.getByRole('button', { name: 'Télécharger le fichier' }));
    expect(triggerBrowserSave).toHaveBeenCalledWith('/api/a', 'a.nes');
  });

  it('shows nothing for a lot saved file by file', () => {
    const { container } = render(<ZipDeliveryBar state={job({ delivery: 'files' })} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows nothing when no file came through', () => {
    const { container } = render(<ZipDeliveryBar state={job({ readyFiles: [] })} />);
    expect(container).toBeEmptyDOMElement();
  });

  // A cancel saves nothing by itself: the bar is where the finished games are.
  it('offers the finished games of a cancelled lot, counted in games', async () => {
    render(<ZipDeliveryBar state={job({ status: 'cancelled' })} />);
    expect(screen.getByText(/rien n'a été envoyé/)).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Télécharger les 2 jeux terminés (.zip)' }),
    );
    expect(triggerBrowserSave).toHaveBeenCalledWith('/api/downloads/j1/archive', '');
  });

  it('leaves out a game with a cancelled file', async () => {
    render(
      <ZipDeliveryBar state={job({ status: 'cancelled', cancelledGameIds: new Set(['g2']) })} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Télécharger le jeu terminé' }));
    expect(triggerBrowserSave).toHaveBeenCalledWith('/api/a', 'a.nes');
  });

  it('shows nothing for a lost lot: the server no longer has its files', () => {
    const { container } = render(<ZipDeliveryBar state={job({ status: 'lost' })} />);
    expect(container).toBeEmptyDOMElement();
  });
});
