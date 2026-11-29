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
      { url: '/api/a', name: 'a.nes' },
      { url: '/api/b', name: 'b.nes' },
    ],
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
    render(<ZipDeliveryBar state={job({ readyFiles: [{ url: '/api/a', name: 'a.nes' }] })} />);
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
});
