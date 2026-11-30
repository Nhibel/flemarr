/**
 * libretro-thumbnails boxart provider. No API and no quota: thumbnails are
 * plain files at
 *   https://thumbnails.libretro.com/<System>/Named_Boxarts/<Game>.png
 * where <System> follows the No-Intro/Redump "Vendor - System" naming and
 * <Game> is the canonical game name with forbidden characters replaced.
 */

import { loggedFetch } from '@/lib/logged-fetch.js';
import { stripDatSystemTags } from '@/lib/dat-system.js';

const BASE_URL = 'https://thumbnails.libretro.com';

// DAT header names and libretro-thumbnails directory names diverge for a few
// systems. Verified live against thumbnails.libretro.com (2026-07-11); extend
// as more divergent systems show 100% misses.
const DIR_ALIASES: Record<string, string> = {
  'Sega - Mega CD & Sega CD': 'Sega - Mega-CD - Sega CD',
  'NEC - PC Engine CD & TurboGrafx CD': 'NEC - PC Engine CD - TurboGrafx-CD',
};

/**
 * DAT system name → libretro system directory: drop the trailing
 * parenthesized tags Retool appends ("(Retool)", dates…) but keep the
 * "Vendor - System" form, which is what libretro-thumbnails uses.
 */
export function libretroSystemDir(datSystem: string): string {
  const name = stripDatSystemTags(datSystem);
  return DIR_ALIASES[name] ?? name;
}

/**
 * Game name → thumbnail filename, per the libretro-thumbnails convention:
 * the characters &*\/:`<>?\| and " are replaced with '_'.
 */
export function libretroThumbName(gameName: string): string {
  return `${gameName.replace(/[&*/:`<>?\\|"]/g, '_')}.png`;
}

export function boxartUrl(datSystem: string, gameName: string): string {
  const system = encodeURIComponent(libretroSystemDir(datSystem));
  const file = encodeURIComponent(libretroThumbName(gameName));
  return `${BASE_URL}/${system}/Named_Boxarts/${file}`;
}

// The same thumbnails, one GitHub repository per system directory (spaces
// become '_'). thumbnails.libretro.com went empty on 2026-11-21 while these
// kept serving (still empty on 2026-11-30, no word from libretro), so they
// are asked first: asking the provider first cost every image a 404.
const MIRROR_BASE_URL = 'https://raw.githubusercontent.com/libretro-thumbnails';

/** The GitHub copy of a thumbnails.libretro.com URL; null for any other URL. */
export function mirrorOf(url: string): string | null {
  const prefix = `${BASE_URL}/`;
  if (!url.startsWith(prefix)) return null;
  const [encodedSystem = '', ...path] = url.slice(prefix.length).split('/');
  const repository = decodeURIComponent(encodedSystem).replace(/ /g, '_');
  return `${MIRROR_BASE_URL}/${encodeURIComponent(repository)}/master/${path.join('/')}`;
}

// raw.githubusercontent.com does not follow git symlinks: for a link it
// answers 200 text/plain whose body is the target's file name. The
// thumbnail repositories use links for revisions sharing a cover ("Donkey
// Kong Country (USA) (Rev 2).png" -> "Donkey Kong Country (USA).png"), all
// pointing into the same directory in one hop. Two hops leave a margin.
const MAX_LINK_HOPS = 2;
// A link body is a file name, well under this; anything larger is not one.
const MAX_LINK_BYTES = 1024;
// A plain file name: no directory part, so a link cannot leave the
// thumbnail directory it was found in.
const LINK_TARGET = /^[^/\\]{1,255}\.png$/;

function contentType(response: Response): string {
  return response.headers.get('content-type') ?? '';
}

function isImage(response: Response): boolean {
  return contentType(response).startsWith('image/');
}

function mayBeLink(response: Response): boolean {
  const length = Number(response.headers.get('content-length') ?? 0);
  return contentType(response).startsWith('text/plain') && length <= MAX_LINK_BYTES;
}

/**
 * The URL a symlink body points to: the file it names, next to `url`.
 * Null when the body is not a plain thumbnail file name.
 */
export function linkTargetUrl(url: string, body: string): string | null {
  const target = body.trim();
  if (!LINK_TARGET.test(target)) return null;
  const directory = url.slice(0, url.lastIndexOf('/') + 1);
  return directory + encodeURIComponent(target);
}

/**
 * GET `url`, following the symlinks raw GitHub serves as text. The image
 * response and the URL it came from; null when there is no image there (a
 * miss, a body that is neither an image nor a link, too many hops).
 * Throws on a network failure.
 */
async function fetchImage(url: string): Promise<BoxartImage | null> {
  let current = url;
  for (let hop = 0; hop <= MAX_LINK_HOPS; hop += 1) {
    const response = await loggedFetch(current);
    if (response.ok && isImage(response)) return { url: current, response };
    if (!response.ok || !mayBeLink(response)) {
      await response.body?.cancel();
      return null;
    }
    const target = linkTargetUrl(current, await response.text());
    if (target === null) return null;
    current = target;
  }
  return null;
}

/**
 * Where the thumbnail at `url` really is: `url` itself, the file a
 * symlink there points to, or null when there is none. HEAD first, so
 * most probes transfer no body; only a link costs a GET.
 */
export async function probeBoxart(url: string): Promise<string | null> {
  const head = await loggedFetch(url, { method: 'HEAD', redirect: 'follow' });
  if (!head.ok) return null;
  if (!mayBeLink(head)) return url;
  const image = await fetchImage(url);
  if (image === null) return null;
  await image.response.body?.cancel();
  return image.url;
}

/**
 * Where to look for the thumbnail at `url`, in order: its GitHub mirror,
 * then the provider in case it serves again. Just `url` for another host.
 */
function candidatesOf(url: string): string[] {
  const mirror = mirrorOf(url);
  return mirror === null ? [url] : [mirror, url];
}

/**
 * Where the thumbnail is found: the mirror, else the provider, symlinks
 * resolved. Null when neither has it. Throws only when a probe failed on
 * the network and no probe found it, so an outage is never cached as "no
 * boxart".
 */
export async function findBoxart(url: string): Promise<string | null> {
  let networkError: unknown = null;
  for (const candidate of candidatesOf(url)) {
    try {
      const found = await probeBoxart(candidate);
      if (found !== null) return found;
    } catch (err) {
      networkError = err;
    }
  }
  if (networkError !== null) throw networkError;
  return null;
}

/** A thumbnail image and the URL that served it, symlinks resolved. */
export interface BoxartImage {
  url: string;
  response: Response;
}

/**
 * The thumbnail image, from the mirror, else the provider, symlinks
 * followed: a URL cached before links were resolved still serves the
 * image. Null when neither serves an image; throws when one failed on the
 * network and the other had nothing.
 */
export async function fetchBoxart(url: string): Promise<BoxartImage | null> {
  let networkError: unknown = null;
  for (const candidate of candidatesOf(url)) {
    try {
      const image = await fetchImage(candidate);
      if (image !== null) return image;
    } catch (err) {
      networkError = err;
    }
  }
  if (networkError !== null) throw networkError;
  return null;
}
