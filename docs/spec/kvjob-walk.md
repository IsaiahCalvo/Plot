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
    goes on the Sheet as that one page alone.
  - `widthPt`, `heightPt`: the page as drawn. Plot sizes the plan from the PDF itself.
  - `title` (or `name`): the Sheet's title. Absent, the floor's plan title ("Second Floor Plan").
  - `building`, `wing`, `floor`: the Sheet's. `floor` reads as Plot's floors do (2, P1, LL, G,
    M1, R); one Plot can't read makes floor 1 and says so.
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
  - `pageId`, `position {x, y}`: the spot, 0 to 1 from the page's top left. Plot places the
    Device at that spot of the page under the Sheet, wherever the plan sits.
  - `wing`: kept on the Device when it is not its page's Wing. `location`: the Device's Location.
  - `building`, `floor`: the Device takes its page's. One that differs is listed in the notes.
  - `mediaIds`: counted in the notes; photos and notes stay in Walkthru for now.
- `annotations[]`: Walkthru marks. Counted in the notes; Plot doesn't bring them in yet.

## What Plot does

`plot job import-kvjob <job> <walk.kvjob> [--dry-run]`, or File, Import a walk (.kvjob) on the
desk, which shows the same counts with Import and Not now.

| Case | What happens |
| --- | --- |
| A page no Sheet came from | A new plan Sheet, next free number in Section B, with the page's PDF under it, fitted |
| A page a Sheet came from (`Sheet.suitePage`) | That Sheet, as it is |
| An item Plot finds a Block for | A Device on its page's Sheet, with its shared id, Tag, Wing and Location |
| An item whose Category Plot can't match | Listed under "Not in this job" with its count; not placed |
| An item whose shared id a Device has | Skipped and counted under "Already here" |

It all lands in one undo step. `--dry-run` lists the pages, the Devices by Block, the items not
matched and those already here, and writes nothing. A second import of the same file adds
nothing.
