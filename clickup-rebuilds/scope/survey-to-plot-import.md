# Read a Survey layout into Plot Devices (South Amboy gap 10, shared S28-10)

Written by thread "Add solar camera poles", Nov 3. Plot side BUILT (Nov 3, coordinator's go): `plot device import --survey`, src/agent/survey-import.ts, test/survey-import.test.ts. The Survey export is not built; the coordinator is asking Isaiah. No tickets filed.

## The problem

South Amboy's MS/HS layout reached Plot as one 15k x 13k px picture that Survey exported, with the icons and tags burned in. `plot plan text` reads words in a PDF, so it found nothing. The rebuild got the Devices back with four Python scripts in `clickup-rebuilds/20-south-amboy/work/`:

- `ocr.py` reads the tags with rapidocr, in tiles.
- `icons.py` finds the round icons by color and sorts them into kinds by hue and a white stem.
- `labels.py` pairs each tag with its icon.
- `merge.py` and `place.py` place them with `plot device add`.

It found 79 of 80 NDEB, 11 of 11 AD-400, 32 of 32 GWE, 4 of 4 PIM, 17 of 17 points and 5 of 5 wired. It still needed hand checks.

## Three ways to do it

**A. Put the OCR into Plot** (`plot plan read-raster`). This is the least work for Survey, but it is the worst for Plot:
- It needs a Python OCR stack (onnx, opencv) inside a TypeScript app.
- The icon rules hard-code Survey's colors for one job's kinds.
- It breaks when a symbol or a color changes.
- It never gets back data Survey already knows (the type, the row ID, the notes).

**B. Survey writes a file Plot can read (recommended).** Survey already knows each Survey Marker or Counter Pin:
- its page,
- its box (`left`, `top`, `width`, `height` in page points, the same fields `src/utils/spaceCSVExporter.js` writes for a Space),
- its Category (NDEB, GWE...),
- its label or row ID (ELOK-051).

The work has two parts:
1. Survey: an "Export for Plot" choice that writes one JSON next to the PDF it exports. The JSON holds the page size in points and one row per marker with page, x, y, tag, category and notes.
2. Plot: `plot device import <job> <sheet> --survey file.json [--page N] [--map "NDEB=Schlage NDEB,GWE=..."]`. It works like this:
   - The same PDF page must already be the Sheet's floor plan.
   - Plot places each marker through the Underlay's page-to-Sheet mapping (`underlayToViewport`, as `plan text --job --sheet` does).
   - It keeps the tag, and it reports any category with no Block.
   - It runs as one undo step, and `--dry-run` lists the result first.

The Plot side is about one CLI command plus tests, and the desk could get a "Place Survey points" button later. The Survey side is a small export in a high-risk app, so it needs a Linear ticket in the Survey project, and Survey's own thread or session should build it.

**C. Plot reads Survey's PDF annotations.** This works only if Survey's PDF export keeps real PDF annotations instead of flattening them. South Amboy's export came as a raster, so C does not help that job. It is worth one check of Survey's PDF export options before B.

## What I need decided

- B touches two repos: is it OK to file a Survey (KAL) ticket for the export, while Plot builds `device import` against a sample JSON now?
- Or should Plot only keep the scripts as a documented recipe (`docs/agents`), with no product change?

## The file Plot reads (what Survey's export must write)

```json
{ "format": "survey-points", "version": 1, "source": "MS-HS Layout.pdf",
  "pages": [{ "page": 1, "width": 2592, "height": 1728,
              "points": [{ "x": 1200, "y": 840, "tag": "ELOK-051", "category": "NDEB", "location": "Room 112" }] }] }
```

- `x`, `y`: the marker's center, from the page's top left as it shows (after /Rotate), in the same units as `width` and `height` (PDF points, or an image's pixels). Plot scales by the ratio, so another resolution of the same page still lines up; a page of another shape is refused.
- `category` (required): Survey's Category; it names a Plot Block, or `--map "NDEB=CR:C3"` gives the Block and Typical.
- `tag` (optional): kept as the Device's old tag; a second import skips tags already on the job.
- `location` (optional): the Device's Location.

Use: `plot device import <job> --survey points.json --sheet B01 [--page 1] [--map ...] [--dry-run]`. The reply gives `placed` per Block and `skipped` with why (no Block, already placed, outside the crop).
