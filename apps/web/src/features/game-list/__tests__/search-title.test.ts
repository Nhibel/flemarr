import { describe, it, expect } from 'vitest';
import { mobyGamesSearchUrl, searchTitle } from '../search-title.js';

describe('searchTitle', () => {
  it('drops the region, revision and language tags', () => {
    expect(searchTitle('Mega Man X (USA) (Rev 1)')).toBe('Mega Man X');
    expect(searchTitle('Super Metroid (Japan, USA) (En,Ja)')).toBe('Super Metroid');
  });

  it('drops the disc of a multi-disc game', () => {
    expect(searchTitle('Final Fantasy VII (USA) (Disc 1)')).toBe('Final Fantasy VII');
  });

  it('puts a trailing article back in front of the main title, before the subtitle', () => {
    expect(searchTitle('Legend of Zelda, The - A Link to the Past (USA)')).toBe(
      'The Legend of Zelda - A Link to the Past',
    );
    expect(searchTitle('Aventures de Tintin, Les - Le Temple du Soleil (France)')).toBe(
      'Les Aventures de Tintin - Le Temple du Soleil',
    );
  });

  it('keeps a comma that is not before an article', () => {
    expect(searchTitle('Hello, World (USA)')).toBe('Hello, World');
  });

  it('keeps a name without any tag as it is', () => {
    expect(searchTitle('Tetris')).toBe('Tetris');
  });
});

describe('mobyGamesSearchUrl', () => {
  it('searches MobyGames for the cleaned title, encoded', () => {
    expect(mobyGamesSearchUrl('Legend of Zelda, The - A Link to the Past (USA)')).toBe(
      'https://www.mobygames.com/search/?q=The%20Legend%20of%20Zelda%20-%20A%20Link%20to%20the%20Past',
    );
  });
});
