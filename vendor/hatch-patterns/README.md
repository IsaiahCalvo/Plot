# Hatch patterns (vendored)

`plot.pat` holds the 20 standard drafting hatches Plot offers (ANSI31 to ANSI38, AR-CONC, AR-SAND, BRICK, CROSS, DOTS, EARTH, GRAVEL, HONEY, INSUL, NET, LINE, SQUARE) in the AutoCAD `.pat` text format, in inches at scale 1.

Source: [ezdxf](https://github.com/mozman/ezdxf) `src/ezdxf/tools/_iso_pattern.py`, MIT, Copyright (c) 2020 Manfred Moitzi (see `LICENSE`). ezdxf keeps them in millimetres with each offset turned into world axes (the DXF form). `plot.pat` is the same numbers divided by 25.4, with each offset turned back into the line's own frame, so the file reads like any `acad.pat` (ANSI31 is `45,0,0,0,0.125`).

Plot reads the same text from `src/document/hatch-pat.ts` (`test/hatch.test.ts` fails when the two differ) and parses it with `src/document/hatch.ts`, a port of ezdxf's `PatternFileCompiler`. To add a pattern, copy its lines from ezdxf (or any MIT, BSD or public-domain `.pat`) into both files. Why this source: `docs/research/hatch-and-color.md`.
