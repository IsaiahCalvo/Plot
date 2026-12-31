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
  - `inPerRealIn`: the scale the page is set to in Walkthru, as inches on its PDF for each real inch. Left out
    when none is set. It beats a scale printed on the page (KAL-1016).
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
  - `library { categoryName, typeName?, categoryEntryId?, typeEntryId? }`: the Category, then
    the Block in it.
    - **Category**: the one whose library id is `categoryEntryId`; else the one of that name;
      else the one name that differs only by case or a plural s; else the one Category an
      everyday word means (`suiteCategoryNames` in `field-changes.ts`): Network drop, Data drop,
      Drop, Data or Network outlet for Data outlets; CCTV, CCTV camera or Cam for Cameras; Card
      reader or Access control door for Doors; Access point or Wireless access point for WAPs;
      Speaker, Horn or IP speaker for Paging.
      Two that fit are no match.
    - **Block**: the one whose library id is `typeEntryId`; else the one named `typeName` in the
      Category; else, with no `typeName`, the Category's only Block.
    - Walkthru has no Category Types, so its items carry `categoryName` only. When the walk
      doesn't settle the Block, the Category starts on the Block picked for it last time
      (the company's pick, else this computer's), else on its plain Block (`plainBlocks`: Cameras C, Doors the Access Control Door
      (D), or the Card reader (CR) when the walk says Card reader, Data outlets the Data outlet, Paging the
      ceiling speaker (SPK), or HRN and IPS when the walk says Horn or IP speaker). A bare "Door" is a D
      because it is a door on the door schedule with no Typical: a CR brings the full card reader Typical. The review lists each such Category with a menu of Blocks, marked "Picked for you",
      and the designer may change it or pick Leave out. A Category with no such Block starts on
      Leave out. On the command line, `--block "Camera=Verkada CD43"` picks and `--block
      "Camera="` leaves out.
    - **Typical** (KAL-1011, `src/document/walk-typicals.ts`): the review lists every Category that comes in once, also
      one the walk settles by itself, with the Typicals of its kind: the Block's own first, then the job's, then the
      library's. The one picked goes on every Device of the Category, and comes in from the library when the job lacks it.
      On the command line, `--typical "Card reader=A7"`. Another Block picked takes the Typical pick away.
    - **Kept picks** (`src/suite/company-picks.ts`): on Import, what the designer picked goes to the company
      (`plot_category_picks` in the shared database: Category, Block id, Typical library id), and the company's picks
      come before the computer's own. A Block or Typical only one job has isn't offered in the next. With no company, no
      account or no internet, the picks stay on the computer.
    - The Device remembers the walk's Category name (`Device.walkCategory`, with the Category it
      landed in). Plot's own `.kvjob` writes it as `library.aliases: ["Network drop"]` when it is
      not the Category's name, so Survey can match its Template by either. A Device added in Plot
      takes the alias when all the aliased Devices of its Category share one; one swapped to a
      Block of another Category loses it.
    - What is left out is counted beside the Import button and in the message after the import. While any
      device would be left out, the review opens with the focus on that Category's menu, not on Import.
  - `pageId`, `position {x, y}`: the spot, 0 to 1 from the top left of the page upright, before
    its `/Rotate` turn (Walkthru's canonical `x_pct`, `y_pct`, as Survey reads them). Plot turns
    it to the page as it shows (`shownSpot`: a 90° page takes `x, y` to `1 - y, x`) and places
    the Device at that spot of the plan under the Sheet, wherever the plan sits.
  - `wing`: kept on the Device when it is not its page's Wing. `location`: the Device's Location.
  - `building`, `floor`: the Device takes its page's. One that differs is listed in the notes.
  - `notes`, `mediaIds`: the notes become the Device's Description; its photos, audio and video stay with it.
- **IT closets** (KAL-1010, `src/document/walk-closets.ts`): an item whose Category is a closet's word this job has no
  Category for (MDF, IDF, IT closet, Network room), or whose name is a closet's ("MDF", "IDF 2") and whose Category this job
  doesn't know, comes in as a Closet, not a Device. It takes the item's name, its page's floor (and building, when the walk
  has more than one), its Location as the room, and its tag goes on the same spot. An MDF comes in first, so it is the main
  closet. A closet the job has by that name on that floor is the same one: it only gets its tag on the plan.
  Its photos stay in Walkthru, and the notes say so.
- `job.copiedFrom`: the walk is a duplicate of that one, made for a second visit say. Its pages, items and marks go by the
  first walk's ids, so they land on the Sheets and Devices the first walk brought. `job.gone` lists the shared ids of
  the devices deleted in the duplicate: Plot names those it has as gone from the walk, and keeps them.
- `pages[].job`: in a whole Project sent at once, the walk each page is from, with the same two fields. A walk and its
  duplicates in one file are read as one (`walk-family.ts`): each page, item and mark once, as the last of them has it.
- `closets[]`: a Node with no Category whose name is a closet's: `closetId` (the Node's id), `name`, `pageId`, `position`,
  `location`. The same rules. Survey, and a Plot from before this, skip the list.
  The job keeps which Closet each Node is (`WalkRecord.closets`), so the walk sent again makes no second one, and one deleted
  here comes back only when ticked. A closet moved or renamed in the walk later doesn't move here.
- `annotations[]`: Walkthru marks, drawn on the Field marks Layer. One Plot can't draw (a counter pin) is
  counted in the notes, one note a page. A `link` comes in as Plot's Hyperlink (`link`: a web address, a page by its
  `pageId`, or an area of one as a share of that page before its turn) and an `image` as a picture on the Pictures Layer
  (`src/document/walk-placed-marks.ts`). A link to a page that isn't in the job waits for the user to pick a Page, and the
  notes say so. A mark's `note`, `subject`, `author` and `createdAt` come along. `style` is the mark's look in points (KAL-1000,
  `src/document/walk-mark-look.ts`): width, opacity, dash, Fill, Hatch, all ten line endings, a line's bend, the pen type with
  its widths, and for words their size, bold, italic, underline, strikethrough, side and color, apart from the box's border.
  Marks on words come with `boxes`, one a line of words. A mark with no `style` is a plain red line. Plot writes `style` too when it sends a mark on.
  A box's color and cloud border stay on its words, and go on to Survey with them (KAL-1030).
  Points count from the page before its `/Rotate` turn, as an item's do: Walkthru keeps a drawn mark on the page as it
  shows, and turns it when it writes the file. `boxes` are upright on that page; the way the words run is the way
  `points` go, from their top left along their top. `quads`, when a mark has them, are the same lines as four corners each,
  from the words' own top left round: Survey sends them for words that don't run level, and Walkthru from KAL-1030 on.
  A measurement has `measure` and `reading`, the words it shows in Walkthru. Plot draws a length as a Dimension and puts
  any other reading in the middle of the mark. The words are the walk's own: Plot never works them out again.
- `job.note`: what the person wrote about the whole walk ("Work over spring break"). Plot has no place for job notes, so
  the review shows it, the job keeps it on the walk's record (`WalkRecord.note`), and Plot's own `.kvjob` carries it on to
  Survey as `job.note`. Sent again unchanged, it is not shown again.
- `notes[]`: what Walkthru says about the file (a picture page, a drawing it couldn't read).
  Plot shows them first among its own notes.

## The same walk, sent again

Plot keeps what each walk last sent on the job (`PlotDocument.walks`, `src/document/walk-record.ts`): its
pages, and each device's Tag, spot, Location, note and media. An import adds to it. The next
send is read against it (`src/document/walk-resend.ts`, on `fieldSuggestions`, the code Import field changes uses):

- **Changed in the walk**: a device moved (also to another page), renamed, or with a new Location or note, a
  tick each. It starts ticked when the job still says what the walk last sent. When the designer has changed it
  here since, it is listed with "You changed this here." and not ticked. A file older than the last one ticks
  nothing. A Tag another Device has can't be ticked.
- **New photos** (New Media with a voice note or video among them): what the walk now has for a device already here,
  counted by device, in the line at the top and in the message after.
- **Media the walk took off a device** ("Take 1 photo off DO-11-02"): deleted in the walk, or on another device there
  now. A tick each, ticked unless the file is older than the last one. Only media the walk had on the device when it
  last came counts, so a photo from the field or the designer stays. One that is not in the file is gone only when the
  file has `mediaLeftOut`, the ids it could not take (too big, unreadable), and the id is not in it. A walk's job file
  made with no internet has no such list.
- **You deleted these here**: devices, or whole pages, the job had from the walk and the designer deleted. Not
  ticked; a tick brings one back.
- **Gone from the walk**: pages and devices the walk no longer has. They stay; Plot deletes nothing by itself.
- A Category left out the last time starts on Leave out.
- New devices on a page the job has land by the turn of the plan on its Sheet, not by the turn of the page in
  the new file, so a page turned in Walkthru since moves nothing.
- A job from before Plot kept this has no last send to compare: differences are listed, not ticked, save a note
  the Device still holds as the walk wrote it.
- A job that started in Survey and is sent again before Plot answers is read the same way (`app: "survey"` in
  `PlotDocument.walks`), and the words say Survey. With no Project, Plot finds the document by `share.surveyIds`.

## A new document from a walk

A walk opened from Home, or sent from Walkthru to a Project that has no document of it, makes a new document. It
holds the front pages and the walk's plans only, from B01, and opens on the first one.

- Opened from Home as a file, when a document on this device has that walk already (its id is in the job's `walks`, and
  the job list says so in `share.walkIds`), Plot asks: **Update it** opens that document and lists what changed; **New
  document** makes a second one. A document imported before Plot kept `walks` has no id to match, so Plot doesn't ask.
- New / Import, Walkthru lists the walks sent to Plot. Import brings the copy last sent, not the walk as it is now, and
  the row says when that copy was sent. A walk never sent is read as it is now.

## A file Plot wrote

`sourceApp: "plot"` comes in the same way, with these differences (GitHub #882):

- Only the plan pages come in. Plot makes the cover, schedule, diagram and detail pages itself, so
  it leaves those out and names them in the notes.
- `pages[].plan`, on a plan page: `box { x, y, width, height }` is the drawing's frame on the printed
  page, 0 to 1 from the top left. Plot brings in that part alone, so no title block sits inside a title
  block, and moves the items and marks to match. For a file from before `plan`, Plot takes the usual
  frame, which every plan had, and says that its symbols may show twice.
- `plan.walk { page, box, widthPt, heightPt, turn?, rotate?, fromSurvey? }`, on a Sheet made from a walk's page: where that whole page sits on the
  printed one, 0 to 1 from the top left (under 0 or over 1 where it runs off the Sheet), and its size upright. Survey
  moves what is drawn on the walk's file by it when the Sheet takes that file's place (KAL-1055). `turn` is
  how far the designer turned the plan, about the middle of the box. `rotate` is the /Rotate the page came with: Survey
  may have turned its page since. `fromSurvey` is the drawing in Survey the walk's page was made from,
  `<document id>:<page>` as Survey named it, so Survey knows the drawing with nothing on it too. Absent when
  the plan is shown turned.
- `plan.itemLayers`: the page PDF's layers that the items draw again. Plot switches them off in the picture once every
  item on that page is placed. A Field mark is in one place only (KAL-1030): one the file sends in `annotations` is not on
  the page PDF, and one only Plot draws whole (a Dimension, a Note, words turned in Plot) is on the PDF and not sent.
  A file from before has every mark in both, and `plan.markLayers` names the layer to switch off. `plan.notes { layer, texts }`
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
| An item whose Block the walk doesn't settle | Its Category is listed with the Block it starts on, to change; with none it is left out, and the review and the message after say so |
| An item whose shared id a Device has | Counted under "Already here", with what the walk changed on it listed with a tick each |

It all lands in one undo step. `--dry-run` lists the pages, the Devices by Block, the items not
matched, those already here and what changed on them, and writes nothing. It takes the changes that start
ticked; `plot job field-changes` takes one of the others. A second import of the same file adds nothing.

## What Plot adds for Survey (KAL-1012)

Plot's own job file says where each device lands and how to check it. Survey reads these; Plot skips them on an import.

- `items[].landing`: `closet`, `panel` (the access panel, the switch, or a speaker's amplifier) and `port`, in the words
  Plot's Schedules print (`src/document/kvjob-landing.ts`). A part Plot doesn't know yet is left out.
- `items[].typicalCode`: the device's Typical. Left out when it has none.
- `typicals[]`: each Typical the items use, once: `code`, `name`, `door` (true for a door type) and `checklist`, a list of
  questions. Plain rules write them from the Typical's parts and kind (`src/document/typical-checklist.ts`).
