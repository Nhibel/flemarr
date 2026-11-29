import type { Game } from '@shared/dat.js';
import { formatSize } from '@/lib/format.js';

export function totalSize(game: Game): number {
  return game.roms.reduce((sum, rom) => sum + rom.size, 0);
}

/** Region and size on one line, as the list and the grid show them. */
export function gameMetaLine(game: Game): string {
  return [game.region.join('/'), formatSize(totalSize(game))].filter(Boolean).join(' · ');
}
