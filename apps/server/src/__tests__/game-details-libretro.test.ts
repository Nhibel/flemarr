import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  libretroSystemDir,
  libretroThumbName,
  boxartUrl,
  mirrorOf,
  findBoxart,
  fetchBoxart,
  linkTargetUrl,
} from '../services/game-details/libretro.js';

describe('libretroSystemDir', () => {
  it('strips the Retool suffix', () => {
    expect(libretroSystemDir('Nintendo - Super Nintendo Entertainment System (Retool)')).toBe(
      'Nintendo - Super Nintendo Entertainment System',
    );
  });

  it('strips stacked trailing tags (dates, Retool)', () => {
    expect(libretroSystemDir('Sony - PlayStation (Retool 2026-07-10) (1G1R)')).toBe(
      'Sony - PlayStation',
    );
  });

  it('keeps names without tags unchanged', () => {
    expect(libretroSystemDir('Sega - Mega Drive - Genesis')).toBe('Sega - Mega Drive - Genesis');
  });

  it('keeps the vendor prefix (unlike the archive.org normalizer)', () => {
    expect(libretroSystemDir('Nintendo - Game Boy Advance (Retool)')).toBe(
      'Nintendo - Game Boy Advance',
    );
  });

  it('maps systems whose libretro directory name diverges from the DAT name', () => {
    expect(libretroSystemDir('Sega - Mega CD & Sega CD (Retool)')).toBe('Sega - Mega-CD - Sega CD');
    expect(libretroSystemDir('NEC - PC Engine CD & TurboGrafx CD')).toBe(
      'NEC - PC Engine CD - TurboGrafx-CD',
    );
  });
});

describe('libretroThumbName', () => {
  it('replaces forbidden characters with underscores', () => {
    expect(libretroThumbName("Legend of Zelda, The: A Link's Awakening")).toBe(
      "Legend of Zelda, The_ A Link's Awakening.png",
    );
    expect(libretroThumbName('Q*bert & Friends')).toBe('Q_bert _ Friends.png');
  });

  it('keeps parentheses and hyphens — they are part of canonical names', () => {
    expect(libretroThumbName('Super Mario World (USA)')).toBe('Super Mario World (USA).png');
  });
});

describe('boxartUrl', () => {
  it('builds the full encoded URL', () => {
    expect(boxartUrl('Nintendo - Game Boy (Retool)', 'Tetris (World) (Rev 1)')).toBe(
      'https://thumbnails.libretro.com/Nintendo%20-%20Game%20Boy/Named_Boxarts/Tetris%20(World)%20(Rev%201).png',
    );
  });
});

const SMW = boxartUrl('Nintendo - Super Nintendo Entertainment System', 'Super Mario World (USA)');
const SMW_MIRROR =
  'https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Super_Nintendo_Entertainment_System/master/Named_Boxarts/Super%20Mario%20World%20(USA).png';

describe('mirrorOf', () => {
  it('points at the GitHub repository of the system', () => {
    expect(mirrorOf(SMW)).toBe(SMW_MIRROR);
  });

  it('keeps the hyphens of an aliased directory', () => {
    const url = boxartUrl('Sega - Mega CD & Sega CD', 'Sonic CD (USA)');
    expect(mirrorOf(url)).toContain('/libretro-thumbnails/Sega_-_Mega-CD_-_Sega_CD/master/');
  });

  it('has no mirror for another host', () => {
    expect(mirrorOf('https://example.com/a.png')).toBeNull();
  });
});

describe('findBoxart / fetchBoxart', () => {
  afterEach(() => vi.unstubAllGlobals());

  // Each URL answers a status, or fails on the network.
  function stubFetch(answer: (url: string) => number | Error) {
    const fetchMock = vi.fn((url: string) => {
      const outcome = answer(url);
      if (outcome instanceof Error) return Promise.reject(outcome);
      const headers = { 'content-type': 'image/png' };
      return Promise.resolve(new Response(url, { status: outcome, headers }));
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  // The provider has served nothing since 2026-11-21: asking it first
  // cost every image a 404.
  it('asks the mirror first', async () => {
    const fetchMock = stubFetch(() => 200);
    expect(await findBoxart(SMW)).toBe(SMW_MIRROR);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('falls back to the provider when the mirror misses', async () => {
    stubFetch((url) => (url === SMW_MIRROR ? 404 : 200));
    expect(await findBoxart(SMW)).toBe(SMW);
  });

  it('falls back to the provider when the mirror is unreachable', async () => {
    stubFetch((url) => (url === SMW_MIRROR ? new Error('ECONNRESET') : 200));
    expect(await findBoxart(SMW)).toBe(SMW);
  });

  it('reports a miss only when both answered', async () => {
    stubFetch(() => 404);
    expect(await findBoxart(SMW)).toBeNull();
  });

  // An outage must not be cached as "no boxart".
  it('throws when a probe failed on the network and none found it', async () => {
    stubFetch((url) => (url === SMW ? new Error('ECONNRESET') : 404));
    await expect(findBoxart(SMW)).rejects.toThrow('ECONNRESET');
  });

  it('fetches the bytes from the provider when the mirror fails', async () => {
    stubFetch((url) => (url === SMW_MIRROR ? 404 : 200));
    const image = await fetchBoxart(SMW);
    expect(image?.url).toBe(SMW);
    expect(await image?.response.text()).toBe(SMW);
  });
});

const DKC_DIR =
  'https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_Super_Nintendo_Entertainment_System/master/Named_Boxarts/';
const DKC_REV2 = `${DKC_DIR}Donkey%20Kong%20Country%20(USA)%20(Rev%202).png`;
const DKC = `${DKC_DIR}Donkey%20Kong%20Country%20(USA).png`;

describe('linkTargetUrl', () => {
  it('points at the named file in the same directory', () => {
    expect(linkTargetUrl(DKC_REV2, 'Donkey Kong Country (USA).png')).toBe(DKC);
  });

  it('refuses a target outside the directory', () => {
    expect(linkTargetUrl(DKC_REV2, '../Named_Titles/Donkey Kong Country (USA).png')).toBeNull();
    expect(linkTargetUrl(DKC_REV2, '..\\secret.png')).toBeNull();
  });

  it('refuses a body that is not a thumbnail name', () => {
    expect(linkTargetUrl(DKC_REV2, '404: Not Found')).toBeNull();
    expect(linkTargetUrl(DKC_REV2, '')).toBeNull();
  });
});

describe('symlinks on the mirror', () => {
  afterEach(() => vi.unstubAllGlobals());

  const PNG = { 'content-type': 'image/png' };
  const TEXT = { 'content-type': 'text/plain; charset=utf-8' };

  // `links` maps a URL to the file name its symlink body holds; `images`
  // lists the URLs holding a real image. Everything else is a 404.
  function stubRaw(links: Record<string, string>, images: string[]) {
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      const body = init?.method === 'HEAD' ? null : undefined;
      const link = links[url];
      if (link !== undefined) return Promise.resolve(new Response(body ?? link, { headers: TEXT }));
      if (images.includes(url))
        return Promise.resolve(new Response(body ?? 'PNG', { headers: PNG }));
      return Promise.resolve(new Response(null, { status: 404 }));
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  it('finds the file a symlink points to', async () => {
    stubRaw({ [DKC_REV2]: 'Donkey Kong Country (USA).png' }, [DKC]);
    expect(await findBoxart(DKC_REV2)).toBe(DKC);
  });

  it('serves the image behind a symlink cached before links were followed', async () => {
    stubRaw({ [DKC_REV2]: 'Donkey Kong Country (USA).png' }, [DKC]);
    const image = await fetchBoxart(DKC_REV2);
    expect(image?.url).toBe(DKC);
    expect(image?.response.headers.get('content-type')).toBe('image/png');
    expect(await image?.response.text()).toBe('PNG');
  });

  it('reports a miss when a symlink points to a missing file', async () => {
    stubRaw({ [DKC_REV2]: 'Donkey Kong Country (USA).png' }, []);
    expect(await findBoxart(DKC_REV2)).toBeNull();
    expect(await fetchBoxart(DKC_REV2)).toBeNull();
  });

  it('gives up on a symlink loop', async () => {
    const fetchMock = stubRaw(
      {
        [DKC_REV2]: 'Donkey Kong Country (USA).png',
        [DKC]: 'Donkey Kong Country (USA) (Rev 2).png',
      },
      [],
    );
    expect(await fetchBoxart(DKC_REV2)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('never serves a text body as an image', async () => {
    stubRaw({ [DKC_REV2]: '404: Not Found' }, []);
    expect(await fetchBoxart(DKC_REV2)).toBeNull();
  });
});
