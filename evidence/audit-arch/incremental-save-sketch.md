# Incremental save sketch (#809)

Auditor only. Local notes, not a product patch. Nightly `8092e8708`.

## What is true today

- On-disk `.plt` is JSON. `version` 1 is the document. `version` 2 adds a top-level `files` map of shared `bytesBase64` (`plot-file:fN` refs). Giant Hospital is version 2 (2 file blobs).
- `writePlot` always `serializePlot` then `writeFileAtomic` (temp + `fsync` + `rename`). Revision is SHA-256 of the whole text. A crash mid-write leaves the previous file.
- Giant serialize is **62–77 ms**, atomic write **38 ms**. Save is not the stall. Open is: `parsePlot` **86–99 s**, desk **127–206 s**.
- Unknown keys are dropped on parse (#771). A new field must be parsed on purpose or it will not round-trip.

## What incremental save cannot do by itself

Chunked or delta writes do not cut `parsePlot`. The 86 s is sheet layout after JSON.parse (21 ms): `withSetScheduleSheets` **19–20 s** (AV `cableRunsOf`) and `withWallFieldSheets` **67 s** (`enclosureRiders` / `enclosureBlockHeightIn`). Those run on every open, including a file that already holds generated pages.

## Recommended shape (compatible)

Keep version 2 as the only file Isaiah’s Plot writes until skip-layout is proven.

1. **Atomic full snapshot stays the source of truth.** Same `writeFileAtomic`. Old Plot still opens version 1 and 2. Version 3 is refused today (`A newer Plot saved this file`) — do not bump until readers exist.
2. **Add `layoutStamp` (parsed, not dropped).** Hash of `jobKeyLessPlotPages` (devices, cables, typicals, closets, overrides; not generated sections). On save, generated sheets already sit in `sections`. On open, if the stamp matches the live key, skip `withSetScheduleSheets` and `withWallFieldSheets`. Expected re-open: **~86 s → ~2 s** (lock-copy parse on Giant is 2.0 s).
3. **Optional sidecar WAL, not a new version.** `.plot-wal.json` next to the job: actions since the last full serialize, compacted on idle. Open = parsePlot(base) + replay. Helps a crash between autosaves; does not help first parse. The `.plt` remains a complete job if the WAL is missing.
4. **Do not split `devices` into a second file yet.** A version-3 `files.devices` blob would need a reader and would break old Plot. Giant devices are 19% of bytes; rewriting them is already inside the 100 ms save. Sync size is a later hosted problem (#809 gzip ~3× is the cheaper wire cut).

## Compatibility matrix

| Writer | File | Old Plot | New Plot |
| --- | --- | --- | --- |
| Today | version 1 or 2 | opens | opens |
| New Plot with `layoutStamp` | version 2 + known field | opens, ignores stamp, still 86 s layout | skip layout when stamp matches |
| Version 3 split parts | version 3 | refused | only after a reader ships |

Never write version 3 from a sketch. Persist generated pages that are already in the file; only skip rebuilding them.

## What to build first (same work as #812)

`enclosureBlockHeightIn` currently calls `enclosureScheduleRows` twice (32.9 s + 32.5 s on Giant). `enclosureScheduleRowCount` is **1.2 s** for the same 1,809 rows. That plus skipping full AV `cableRunsOf` when only emptiness is needed is the open-path win. Incremental save of bytes is optional after that.
