# A walk from Walkthru into Plot (.kvjob from Walkthru)

KAL-616. Sales walks the site in Walkthru and drops Nodes on the drawing. Plot reads the
`.kvjob` Walkthru writes and brings the walk in as plan Sheets and Devices. Words follow
`docs/suite/SUITE-RULES.md`. Code: `src/document/walk-import.ts`.

## The file

A zip, as Plot's own `.kvjob` (`src/document/kvjob.ts`): `package.json`, `pages/*.pdf`,
optional `media/*` and `library.json`. Plot reads `package.json` and the page PDFs.

- `format: "kalvoe.job"`, `version: 1`, `sourceApp: "walkthru"`. Plot refuses any other
  `sourceApp`; a file from Survey goes through Import field changes.
- `job.name`: shown in the review and in the undo step's name.
- `pages[]`: one per walk drawing page.
  - `pageId`: the items name their page by it.
  - `file`, `pageIndex`: the PDF in the zip and the page in it, from 0. A PDF of several pages
    goes on the Sheet as that one page alone. Walkthru turns a PNG or JPEG plan into a one-page
    PDF; a HEIC or WebP picture comes as it is, and Plot leaves that page out and says so.
  - `widthPt`, `heightPt`: the page upright, before its turn. Plot sizes the plan from the PDF
    itself, as the page shows (after `/Rotate`).
  - `title` (or `name`): the Sheet's title. Absent, the floor's plan title ("Second Floor Plan").
  - `building`, `wing`, `floor`: the Sheet's. Plot reads floor codes such as 2, P1, LL, G,
    M1 and R. It keeps names such as “Cellar” and “Penthouse” in the Sheet's Floor field
    and in later exports. If Plot can't read the name as a code, it uses floor 1 for tags
    and schedules and says so in the review. Set a code in Page Floor to replace the label.
  - `source { app: "walkthru", nativeId }`: Walkthru's page id. Plot keeps
    `walkthru:<nativeId>` on the Sheet (`Sheet.suitePage`; `pageId` when there is no
    `nativeId`), so a second import finds the Sheet and makes no new one.
- `items[]`: one per Node with a Category. Plain Nodes don't travel.
  - `suiteId`: Walkthru's `nodes.suite_device_id`. The Device keeps it. An item with none is
    left out and listed.
  - `tag`: the Node's title, kept as the Device's Tag. A blank Tag, or one the job already has,
    gets Plot's next Tag, and the reply says so.
  - `library { categoryName, typeName?, categoryEntryId?, typeEntryId? }`: the Block, found as
    field changes find one (`blockForItem`): the Block whose library id is `typeEntryId`; else
    the Block named `typeName` in the Category (by `categoryEntryId`, else `categoryName`); else,
    with no `typeName`, the Category's one Block when it has only one. Never a guess.
    Plot checks the exact Category name first, then recognizes Camera/Cameras, Door/Doors
    and Intercom/Intercoms when there is one match.
    Walkthru has no Category Types, so its items carry `categoryName` (and `categoryEntryId`
    once linked) only. A Category with several Blocks here waits for you to pick one, once a
    Category: the review lists it under "Not in this job" with a menu of its Blocks (every Block
    in a Category when the job has no such Category), and `--block "Cameras=Verkada CD43"` does
    the same on the command line.
  - `pageId`, `position {x, y}`: the spot, 0 to 1 from the top left of the page upright, before
    its `/Rotate` turn (Walkthru's canonical `x_pct`, `y_pct`, as Survey reads them). Plot turns
    it to the page as it shows (`shownSpot`: a 90° page takes `x, y` to `1 - y, x`) and places
    the Device at that spot of the plan under the Sheet, wherever the plan sits.
  - `wing`: kept on the Device when it is not its page's Wing. `location`: the Device's Location.
  - `building`, `floor`: the Device takes its page's. One that differs is listed in the notes.
  - `mediaIds`: counted in the notes; photos and notes stay in Walkthru for now.
- `annotations[]`: Walkthru marks. Counted in the notes; Plot doesn't bring them in yet.
- `notes[]`: what Walkthru says about the file (a picture page, a drawing it couldn't read).
  Plot shows them first among its own notes.

## A file Plot wrote

`sourceApp: "plot"` comes in the same way, with these differences (GitHub #882):

- Only the plan pages come in. Plot makes the cover, schedule, diagram and detail pages itself, so
  it leaves those out and names them in the notes.
- `pages[].plan`, on a plan page: `box { x, y, width, height }` is the drawing's frame on the printed
  page, 0 to 1 from the top left. Plot brings in that part alone, so no title block sits inside a title
  block, and moves the items and marks to match. For a file from before `plan`, Plot takes the usual
  frame, which every plan had, and says that its symbols may show twice.
- `plan.itemLayers` and `plan.markLayers`: the page PDF's layers that the items and marks draw again.
  Plot switches them off in the picture once every item on that page is placed. `plan.notes { layer, texts }`
  is the Keynotes box, switched off when the new Page writes the same Keynotes.
- The Sheet's title drops its old drawing number: "B01 First Floor Plan" is "First Floor Plan".

A Plot job that Survey sent back (`sourceApp: "survey"`, `job.source.app: "plot"`), opened from Home, opens the
document it came from and lists its changes (`docs/spec/kvjob-return.md`).

## What Plot does

`plot job import-kvjob <job> <walk.kvjob> [--block <Category>=<Block>]... [--dry-run]`, or File, Import a walk (.kvjob) on the
desk, which shows the same counts with Import and Not now.

| Case | What happens |
| --- | --- |
| A page no Sheet came from | A new plan Sheet, next free number in Section B, with the page's PDF under it, fitted |
| A page a Sheet came from (`Sheet.suitePage`) | That Sheet, as it is |
| An item Plot finds a Block for | A Device on its page's Sheet, with its shared id, Tag, Wing and Location |
| An item whose Category Plot can't match | Listed under "Not in this job" with its count and the Blocks to pick from; not placed until one is picked for its Category |
| An item whose shared id a Device has | Skipped and counted under "Already here" |

It all lands in one undo step. `--dry-run` lists the pages, the Devices by Block, the items not
matched and those already here, and writes nothing. A second import of the same file adds
nothing.
