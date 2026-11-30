import { describe, it, expect, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Game } from '@shared/dat.js';
import { GameTile } from '../GameTile.js';

const GAME: Game = {
  id: 'zelda',
  name: 'Legend of Zelda, The - A Link to the Past (USA)',
  region: ['USA'],
  languages: [],
  category: 'Game',
  roms: [{ name: 'zelda.sfc', size: 1_048_576, crc: 'aabbccdd', status: 'good' }],
};

function renderTile(over: Partial<ComponentProps<typeof GameTile>> = {}) {
  return render(
    <GameTile game={GAME} isSelected={false} isFocused={false} onToggle={() => {}} {...over} />,
  );
}

describe('GameTile', () => {
  it('toggles the game by its id when clicked', async () => {
    const onToggle = vi.fn();
    renderTile({ onToggle });
    await userEvent.click(screen.getByText(GAME.name));
    expect(onToggle).toHaveBeenCalledWith('zelda');
  });

  it('exposes the selection to assistive tech and in the checkbox', () => {
    const { container } = renderTile({ isSelected: true });
    expect(screen.getByRole('option')).toHaveAttribute('aria-selected', 'true');
    expect(container.querySelector('input[type="checkbox"]')).toBeChecked();
  });

  it('shows the boxart when there is one, the initial otherwise', () => {
    const { container, rerender } = renderTile({ boxartSrc: '/api/boxart' });
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/api/boxart');

    rerender(<GameTile game={GAME} isSelected={false} isFocused={false} onToggle={() => {}} />);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('L')).toBeInTheDocument();
  });

  it('shows the initial when the boxart fails to load', () => {
    const { container } = renderTile({ boxartSrc: '/api/boxart' });
    const img = container.querySelector('img');
    if (img === null) throw new Error('no boxart image');
    fireEvent.error(img);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('L')).toBeInTheDocument();
  });

  it('shows the region and size', () => {
    renderTile();
    expect(screen.getByText('USA · 1.0 MB')).toBeInTheDocument();
  });

  it('tags an owned game, and leaves a missing one untagged', () => {
    const { rerender } = renderTile({ ownership: 'owned' });
    expect(screen.getByText('Sur ton disque')).toBeInTheDocument();

    rerender(
      <GameTile
        game={GAME}
        isSelected={false}
        isFocused={false}
        onToggle={() => {}}
        ownership="missing"
      />,
    );
    expect(screen.queryByText('Manquant')).not.toBeInTheDocument();
  });

  it('links to the MobyGames search without toggling the game', () => {
    const onToggle = vi.fn();
    const onPointerDown = vi.fn();
    renderTile({ onToggle, onPointerDown });
    const link = screen.getByRole('link', {
      name: 'Chercher The Legend of Zelda - A Link to the Past sur MobyGames',
    });
    expect(link).toHaveAttribute('target', '_blank');

    fireEvent.pointerDown(link);
    fireEvent.click(link);
    expect(onPointerDown).not.toHaveBeenCalled();
    expect(onToggle).not.toHaveBeenCalled();
  });
});
