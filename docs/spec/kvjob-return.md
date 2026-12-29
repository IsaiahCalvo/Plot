# Field changes back to Plot (.kvjob from Survey)

KAL-619. The suite spec: Plot owns each Device's Tag and spot; field changes come back as
suggestions the designer accepts or rejects, then makes the as-built. This is the file Survey
writes for that, and how Plot reads it. Words follow `docs/suite/SUITE-RULES.md`.

## The file

The same `.kvjob` Plot sends (KAL-558, `src/document/kvjob.ts`), with `sourceApp: "survey"`.
Only `package.json` and the new `media/*` are needed; `pages/*.pdf` may be left out.
Survey sends only what changed: a Device, Tag, Location or position it leaves out is as Plot sent it.

- `pages[]`: keep Plot's `pageId` (the drawing number, B01) and `source` (`app: "plot"`,
  `nativeId` = Plot's Sheet id) for each page Plot sent. Plot finds the Sheet by `source.nativeId`
  first, else by `pageId`, else by a Sheet whose `suitePage` names the page (a Survey send-back
  that kept a Walkthru page's `source` and P01, #619). `widthPt` and `heightPt` as sent.
- A file Walkthru wrote itself (`sourceApp: "walkthru"`, a walk read back) is read as the import
  read it (GitHub #534). Each page is found only by the Sheet `plot job import-kvjob` made from it:
  `Sheet.suitePage` is `walkthru:` plus its `source.nativeId` (else its `pageId`), and its P01 is
  never read as a drawing number. Its spots are on the plan, upright, turned by the page PDF's
  `/Rotate`: the turn of the plan on that Sheet, else of the page in the file.
- `items[]`: one per Survey Marker with a Category.
  - `suiteId`: the shared id Plot sent. Never rewrite it. A Marker the field added has its own
    new shared id (its own id), as SUITE-RULES says.
  - `tag`, `location`: as they are now in Survey.
  - `pageId`, `position {x, y}`: the Marker's spot now, 0 to 1 from the page's top left, the page
    as drawn. Keep the position Plot sent unless someone moved the Marker; a Marker that landed on
    its tag outline keeps Plot's spot as its position.
  - `library { categoryName, typeName, categoryEntryId?, typeEntryId? }`. A found Device takes
    the Block whose library id is `typeEntryId`; else the Block named `typeName` in the Category
    (by `categoryEntryId`, else `categoryName`); else, with no `typeName`, the Category's one
    Block when it has only one; else, when `categoryName` is a Typical's code and name ("A6 Verkada
    Door, Electric Strike", what Survey calls a door type), the Block this job uses for that Typical,
    with the Typical set; else the Category's plain Block, as a walk's devices take. Else the
    designer adds it by hand. The Category is found as a walk's is
    (`docs/spec/kvjob-walk.md`): by name, then with case and a plural s aside, then by an everyday word.
  - `building`, `wing`, `floor`: only when the field changed them.
- `removed[]`: `{ suiteId, tag, pageId }` for each Device Survey had from this job and the field
  deleted (KAL-1055). Survey names only a Device it knows it brought in.
- `media[]`: the photos (and videos and voice notes) the field added, `{ mediaId, kind: "photo", file:
  "media/...", suiteId, capturedAt?, caption? }`, each with its file in the zip. `suiteId` is the device's; it
  need not have an item of its own. Plot skips one whose `mediaId` or whose picture the Device has already.
- `annotations[]`: red lines, each a markup:

```json
{ "kind": "markup", "shape": "cloud", "pageId": "B01",
  "points": [{ "x": 0.21, "y": 0.18 }, { "x": 0.33, "y": 0.27 }],
  "text": "Conduit here", "color": "#d32f2f", "author": "J. Smith", "createdAt": "2026-11-17T15:00:00Z" }
```

  `shape` is one of `line`, `arrow` (head at the last point), `polyline`, `pen` (a freehand
  stroke: send every point of its path, not just its ends), `polygon`, `rectangle`, `ellipse`
  and `cloud` (two corners of the box, or every point of the outline), and `text` (`points[0]` is the top left). Points are page fractions, as items are.
  Plot leaves out any other shape and says so.

## What Plot does

`plot job field-changes <job> <back.kvjob>` lists numbered suggestions and changes nothing:

| Suggestion | When | Accepting it |
| --- | --- | --- |
| Move | Same shared id, same page, spot more than 1 PDF pt away on the exported page (matching Survey) | Moves the Device there |
| Retag | Same shared id, another Tag | Sets the Tag |
| Location | Same shared id, another Location (blank in the file is no change) | Sets the Location |
| Wing | Same shared id, another Wing | Sets the Device's Wing |
| Description | Same shared id, other notes, description or checklist | Sets the Description and keeps the field's own words |
| Add | A shared id Plot doesn't have | Drops the Block whose name is exactly the item's Category Type (inside its Category); with none, it is listed but can't be accepted |
| Delete | In `removed[]`, this job's file, and no item for it | Deletes the Device; the others keep their Tags |
| Photos | Media the Device does not have, by its shared id: "2 photos on Camera 3" | Keeps them on the Device as Import a walk does (`src/document/walk-media.ts`); the first fills the Photo field when it is empty |
| Red line | Each markup | Draws it on the Field marks Layer, in its own color (red if none) |

`--accept all` takes every suggestion that can be accepted, in one undo step, and lists a
found Device with no matching Block under `skipped` so you add it by hand. `--accept 1,3`
takes the ones named: if one of those has no Block, none of them are taken. A Device Plot
has that the file leaves out is not a delete: nothing is suggested for it unless `removed[]` names it.
A Building or Floor the field changed is said, not suggested: Plot reads both off the Sheet. An item, or a photo,
for a device this job no longer has is listed under Left out by its Tag, else its Category and Location. Reading the
same file again after accepting lists only what was not taken.
