# Changelog

Every version published as a Docker image (`ghcr.io/nhibel/flemarr`). Upgrading keeps your data; see [docs/backup-and-upgrade.md](./docs/backup-and-upgrade.md).

## 0.1.13 — 2026-12-25

- Downloads failed with `EACCES: permission denied, mkdir '/tmp/flemarr/flemarr-browser-dl'` on a stack that took 0.1.12's `flemarr-temp` volume. A Docker volume mounted on a path the image does not know belongs to `root`, and the server runs as UID 1000. The image now creates and owns that folder, like `/data`, so a fresh volume inherits the right owner. An existing `flemarr-temp` volume created by 0.1.12 stays owned by `root` and has to be fixed once: `docker run --rm -v <stack>_flemarr-temp:/t alpine chown -R 1000:1000 /t`, then restart the container.
- The server says at startup when it cannot write to its scratch dir or to the library folder, instead of letting every download fail one by one later.

## 0.1.12 — 2026-12-24

- **Browser downloads can be resumed.** A transfer cut halfway — a flaky connection, a closed laptop, a phone leaving wifi — now restarts where it stopped instead of being fetched again from archive.org. The server keeps the file it staged until your browser has had its last byte, where it used to delete it the moment the transfer stopped, and holds a finished lot for 6 hours instead of 30 minutes so a retry still finds it. This is what makes a disc image of several GB practical when the app is reached from outside the house.
- Browser downloads announce their size, so the browser's download list shows real progress instead of an unknown total, and a truncated transfer is detected as one.
- A lot saved as a single .zip still cannot be resumed — it is built as it is sent — but it now says so, and a browser restarts it rather than producing a corrupt archive.
- **Scratch space moved off the container's own disk.** Files staged for your browser and the `.chd` conversion scratch go to the new `flemarr-temp` volume (`FLEMARR_TEMP_DIR=/tmp/flemarr`), so a lot of disc images fills that volume instead of the host's system disk. An existing stack that keeps its current `docker-compose.yml` behaves exactly as before; take the new one to get the volume.

## 0.1.11 — 2026-11-30

- Boxarts load about twice as fast: they are fetched from libretro-thumbnails' GitHub copy first, instead of first asking thumbnails.libretro.com, empty since 2026-11-21, for a 404 each.
- On a system shown for the first time, the first boxarts appear after 25 games are checked instead of 100.

## 0.1.10 — 2026-11-30

- Boxarts of revisions sharing their cover with another release ("Donkey Kong Country (USA) (Rev 2)", about 7% of SNES games) showed as a broken image: the GitHub copy of libretro-thumbnails serves them as git symlinks, which are now followed. Boxarts already cached repair themselves, no rescan needed.
- A boxart that fails to load shows the game's initial, like a game without one, instead of the browser's broken-image icon. Boxarts are asked for again once, so a browser that cached the broken ones gets the real images.
- The boxart proxy tells where each image came from, in an `X-Boxart-Source` response header (browser network tab).
- The search field of "Ajouter un système", and the fields of the archive.org source form and of the new-folder menu, had the same colour as their panel and could not be seen.
- Scrollbars take the theme's colours instead of the browser's grey ones (Chrome, Edge, Firefox; Safari keeps its own).

## 0.1.9 — 2026-11-29

- Changing the number of games per page no longer reloads the boxarts already shown; "Tout" shows them too (it showed none).

## 0.1.8 — 2026-11-29

- **Grid view.** A third display mode, "Grille", beside Compact and Normal: the games as tiles with large boxart. ← → move between games, ↑ ↓ between rows.
- Every game links to its MobyGames search (↗), in a new tab; Enter does the same for the game focused from the keyboard.

## 0.1.7 — 2026-11-29

- **Browser downloads as one .zip.** Beside the download button: "Un seul .zip" (the default) saves the whole lot as one archive when it ends — one save prompt instead of one per file — or "Par jeu", file by file as before. The server keeps the lot until the archive is sent: it needs the room for all of it.
- A cancelled .zip lot keeps its finished games: the card offers them as one .zip (or the file itself), instead of losing them. A game with a cancelled file is left out.
- A download lost to a server restart says so ("Lot perdu") instead of staying "en cours" forever, and offers to relaunch what did not make it.
- A game that received nothing for 2 minutes is flagged "Bloqué", with a button to relaunch it. Nothing is relaunched on its own.
- On a wide, short screen (Steam Deck, 1366×768 laptop), the console's header, folder, tabs, filters and selection move to a sidebar: the game list gets the full height.

## 0.1.6 — 2026-11-28

- The settings show the running version at the bottom.
- The image reports its health to Docker, Portainer or Uptime Kuma, from `/api/health`.
- New page: [backup, upgrade and rollback](./docs/backup-and-upgrade.md).
- Removed: the code that moved an install made under the app's former name, rom-curator. The `ROM_CURATOR_DATA_DIR` variable is no longer read.

## 0.1.5 — 2026-11-28

- **Tout rattacher**: attach every file absent from the DAT in one dialog. A file is ticked by default only when its title is exactly that of one game you do not own yet.
- archive.org uploads named before No-Intro changed a game's language list are found again (1080° Snowboarding on N64, for one).

## 0.1.4 — 2026-11-24

- NES files with an iNES header are recognised: the DAT gives the CRC of the ROM without its 16-byte header.
- Downloaded NES files keep their iNES header, which most emulators need.

## 0.1.3 — 2026-11-24

- A scan list unfolds from its tag in the summary. Attached files are counted apart from the files found in the DAT.

## 0.1.2 — 2026-11-23

- Disc tracks with the same content under several names (common on PlayStation and Saturn) are no longer offered a rename to another game's name.
- Renames go through for every file they can, and list the ones skipped with the reason.
- A file absent from the DAT, usually another version of a game, can be attached to that game: shown as "Autre version" and counted as owned. Database upgrade: one new table.
- The progress of a scan or a download reconnects after a cut instead of reporting the job as lost.
- The arm64 image is built on a native arm64 machine.

## 0.1.1 — 2026-11-23

- Fresh1G1R DATs are read from its GitHub releases.
- The server logs every step, so a deployed instance can be diagnosed from `docker logs`.

## 0.1.0 — 2026-11-23

First published image, for amd64 and arm64.
