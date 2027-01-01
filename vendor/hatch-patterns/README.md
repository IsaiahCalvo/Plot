# Hatch patterns (vendored)

`plot.pat` holds the 24 drafting hatches Plot offers in the AutoCAD `.pat` text format, in inches at scale 1.

## ezdxf (20 patterns)

ANSI31 to ANSI38, AR-CONC, AR-SAND, BRICK, CROSS, DOTS, EARTH, GRAVEL, HONEY, INSUL, NET, LINE and SQUARE.

Source: [ezdxf](https://github.com/mozman/ezdxf) `src/ezdxf/tools/_iso_pattern.py`, MIT, Copyright (c) 2020 Manfred Moitzi (see `LICENSE`). ezdxf keeps them in millimetres with each offset turned into world axes (the DXF form). `plot.pat` is the same numbers divided by 25.4, with each offset turned back into the line's own frame, so the file reads like any `acad.pat` (ANSI31 is `45,0,0,0,0.125`).

## CADCraft (4 patterns and two algorithms)

DASH, NET3, ZIGZAG and GRASS, from [CADCraft](https://github.com/storytold/cadcraft) `crates/doc/src/library.rs` (v0.6.2), MIT OR Apache-2.0, Copyright (c) 2026 ArtCraft Team and the CADCraft contributors (see `LICENSE-CADCRAFT`). They are already in inches there. Plot keeps ezdxf's versions of the patterns both sources carry.

Two algorithms are ported from the same project to TypeScript, each file headed with the CADCraft line:

- `src/document/hatch.ts` `hatchRuns`: the scan-line sweep of `crates/render/src/hatch.rs`, which cuts each family of hatch lines exactly at the shape's edges and holes (even-odd) before dashing.
- `src/document/hatch-region.ts`: the pick-point boundary tracer of `crates/geom/src/region.rs` (split crossings, follow the sharpest left turn, find islands), with its tests in `test/hatch-region.test.ts`.

## Reading and adding

Plot reads the same text from `src/document/hatch-pat.ts` (`test/hatch.test.ts` fails when the two differ) and parses it with `src/document/hatch.ts`, a port of ezdxf's `PatternFileCompiler`. To add a pattern, copy its lines from ezdxf, CADCraft or any MIT, BSD or public-domain `.pat` into both files. Why these sources: `docs/research/hatch-and-color.md`.
