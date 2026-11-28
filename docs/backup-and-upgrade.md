# Backup, upgrade and rollback

Everything Flemarr knows lives in one Docker volume, `flemarr-data`, mounted at `/data`. Your ROMs are not in it: they stay in the library folder you mounted at `/roms`, which this page does not touch.

## What `/data` holds

| Path                                   | What                                                                                                                            | Lost if deleted                    |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `flemarr.db`, `flemarr.db-wal`, `-shm` | The SQLite database: loaded DATs, selections, settings, archive.org sources and login keys, last scans, links, download history | Everything you set up in the app   |
| `cache/`                               | DATs fetched from Fresh1G1R, the system icon index                                                                              | Nothing: fetched again when needed |

The three database files belong together. SQLite runs in WAL mode: recent writes may sit in `flemarr.db-wal` until they are folded into `flemarr.db`. Copy one without the others and you may get an older or a broken database.

The database holds your archive.org access keys (never your password). Keep the backup somewhere only you can read.

## Back up

Stop the container first: a copy taken while the database writes can be inconsistent.

```sh
docker compose stop flemarr
docker run --rm -v flemarr-data:/data -v "$PWD":/backup alpine \
  tar czf /backup/flemarr-data-$(date +%F).tar.gz -C /data .
docker compose start flemarr
```

This writes `flemarr-data-<date>.tar.gz` in the current folder.

## Restore

The restore replaces everything in the volume with the backup.

```sh
docker compose stop flemarr
docker run --rm -v flemarr-data:/data -v "$PWD":/backup alpine \
  sh -c 'rm -rf /data/* /data/.[!.]* ; tar xzf /backup/flemarr-data-<date>.tar.gz -C /data'
docker compose start flemarr
```

## Upgrade

```sh
docker compose pull && docker compose up -d
```

Then reload the browser tab, so it runs the new interface. The running version is shown at the bottom of the settings.

On start, the server upgrades the database in place: each version may add tables or columns. Your data is kept. These upgrades only go forward. Back up before an upgrade if you want a way back.

## Roll back

`latest` always follows the newest release. To run an older one, pin its tag in `docker-compose.yml`, for example `image: ghcr.io/nhibel/flemarr:0.1.5`, then `docker compose up -d`. The tags are listed on the package page of the GitHub repository.

An older version starts on a database a newer one has upgraded. It does not refuse it, and ignores what it does not know: a table added later stays there, unused. That is usually enough. An upgrade that changed existing data cannot be undone that way. The release notes ([CHANGELOG.md](../CHANGELOG.md)) say when an upgrade does. For a clean way back, restore the backup taken before the upgrade, then pin the old tag.
