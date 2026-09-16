# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Isaiah Calvo, owner of Eastern DataComm, a low-voltage systems contractor in Hackensack, New Jersey. He is the only user, and both of the following are him:

- **At the desk, drafting.** Windows, a real mouse and keyboard, a wide monitor, in an office under normal interior light. This is where a drawing gets made: a floor-plan PDF goes under the sheet, devices get placed, notes get written, the title block gets filled in, and the set gets issued. Sessions are long and repeated over days. He is not a drafter by trade; he is an owner who has to produce drafter-quality output.
- **On the phone, on the job site.** iPhone, outdoors or inside a partially built building, often in direct sun, one hand holding the phone, the other holding something else. He is not drafting here. He is checking: what device number is that camera, where was it supposed to go, what does note 4 say, is this the current sheet. Read-first, with the occasional correction.

There is no second user, no team, no client login, no reviewer. Nobody else opens the app. Every audience assumption beyond Isaiah is unconfirmed and must not be designed for.

## Product Purpose

Plot turns a floor-plan PDF into an issuable shop drawing set without a CAD seat and without a drafter. It exists because the alternative for a contractor Eastern DataComm's size is either paying a drafter per revision or hand-marking PDFs that no longer match the schedule.

Success is one sentence: Isaiah can go from a floor-plan PDF to a PDF he is willing to hand a general contractor, in one sitting, without asking anyone how the app works.

The device schedule and the drawing are the same data. A camera placed on the plan is a row in the Camera Schedule; a row edited in the schedule is the same device. Nothing is transcribed twice, so the schedule and the drawing cannot disagree.

## Positioning

A general drawing tool does not know what a shop drawing is, and a CAD package does not know what Eastern DataComm's title block is. Plot knows both: it ships one paper size (Arch D), one company title block matched to the format the firm already issues, one device-numbering scheme, and one issued PDF. The narrowness is the product. Anything a competitor would have to make configurable, Plot has already decided.

Isaiah's stencils are Visio stencils and his mental model of "drawing on a computer" is Visio. That inheritance is a positioning fact, not an accident to design away.

## Operating Context

- **The document.** One job is one Project, stored as a single `.plt` file in a job folder on local disk. Projects contain Sheets. The app is served locally over HTTP; there is no cloud, no account, no sync.
- **The sheet.** Arch D, 36 × 24 inches, landscape. Every sheet carries the Eastern DataComm title block as a strip stood up along the right edge, read from the right, which is how the firm's existing sets are drawn. Its typeface is Arial and its sizes derive from the source set at a fixed 36/17 scale. The title block is drawing content, not interface: it prints.
- **The underlay.** An architect's floor-plan PDF or image, placed inside the sheet's Viewport, then calibrated by drawing a line of known length so device positions carry real dimensions.
- **The devices.** Cameras, card readers, door contacts, motions, push buttons, access control panels, switches, WAPs. Each is dropped from a Stencil as a Block, lands with a tag, and belongs to a Sheet or sits Unplaced. Tags follow the type-floor-sequence pattern (`C-1-01`, `CR-1-02`).
- **The deliverable.** One issued PDF per set. A unified Patching Schedule ships as both an Excel file and an installer-facing PDF. Camera and Door schedules round-trip through `.xlsx` so the estimating side can work in Excel.
- **The set is revised.** The title block's revision table and the red "For Record" stamp are how a set's history is recorded. Sheets get duplicated per floor.
- **Shift-snap is 15°.** Job files are `.plt`.

## Capabilities and Constraints

Confirmed and shipped in version 1: project create/open/save/rename; multi-sheet with per-sheet floor numbers and duplication; PDF and image underlay placement with drawing-scale calibration; a stencil of device blocks with drag-to-place and an Unplaced well; device selection, move, resize, and delete; a draw set of line, arrow, polyline, polygon, rectangle, circle, arc, pen, freehand, revision cloud, text, and callout, with stroke weight and dash; erase and trim; group and ungroup; window, crossing, and lasso selection; layers with per-layer visibility and lock; a movable, resizable Notes frame with numbered notes and numbered plan markers that point at them; Camera, Door, and unified Patching schedules with Excel export, import, copy, paste, and clash resolution; in-place title block editing including the revision table and the For Record stamp; and one issued PDF print set.

Constraints that bind future work:

- **Vanilla TypeScript and Vite. No framework.** SVG for the sheet, plain DOM for the chrome, `pdfjs-dist` for underlay rendering, `fflate` for the `.plt` container. Adding a UI framework is not a design decision anyone has approved.
- **The sheet's own rendering is settled and correct.** `prototype/sheet-sketch.html` is the visual contract for the paper, the title block, and the notes block, and Isaiah has accepted it. Redesign work touches the chrome around the paper, never the paper's own geometry, typeface, or title block layout.
- **Local-first, single-user, offline.** No network calls, no telemetry, no multi-user state.
- **One paper size and one title block.** Arch D and the Eastern DataComm block. Not configurable in v1.
- **Terminology is fixed.** `CONTEXT.md` is the glossary and its words are the words the interface uses: Project, Sheet, Viewport, Device, Block, Stencil, Layer, Schedule, Underlay, Issue. "Canvas," "artboard," "document," and "export" are not Plot words.

Open and deliberately undecided: whether the version 2 map adds Visio stencil import (under investigation), and whether more paper sizes are ever needed.

## Brand Commitments

- **Eastern DataComm** is the firm. Its logo (`prototype/assets/edc-logo.svg`), address, phone, site, and the confidentiality legal line appear in every title block and are not editable design material.
- The title block's format is inherited from the engineering sets the firm already works alongside, down to type sizes. It looks the way it looks because the industry expects it to.
- **Isaiah named two quality references himself:** [impeccable.style](https://impeccable.style/) and [Mobbin's iOS gallery](https://mobbin.com/discover/apps/ios/latest). These are a craft bar, not a style instruction.
- He asked for the interface in his own words: "an easy no-brainer, with almost no guesswork as to how to use the app and what to expect... elegant." He explicitly asked for a top toolbar, a left rail for stencils, possibly a right rail, and proper horizontal and vertical scrollbars. Those four are binding structural constraints.

## Evidence on Hand

- The real firm's real title block, logo, and legal line, in the repo.
- A real floor plan, `prototype/assets/woodland-library.png` — the Alfred H. Baumann Free Public Library in Woodland Park, New Jersey — used throughout the prototype with real device tags and real note text.
- The version 1 app, running, with every feature listed above shipped: it is the honest inventory of what a redesign must carry.
- `docs/ui/design-v2/current/` holds screenshots and measured box geometry of version 1 at 1440×900 and 390×844, captured for this redesign. It is the anti-reference.
- Two prior adversarial UI audits, `docs/UI-REVIEW-desk-chrome.md` and `docs/UI-REVIEW-adversarial.md`, which scored the chrome as passing shortly before Isaiah called it ugly. Their checks were presence and non-overlap, never craft. Future audits must not repeat that mistake.
- **Not on hand and not to be invented:** any other project, any other client, any usage numbers, any pricing, any second user, any performance benchmark.

## Product Principles

1. **One user, decided for.** Every setting Plot could offer is a question Isaiah would have to answer. Ship the decision instead. Configurability is a cost, not a feature.
2. **The paper is the product.** Everything on screen exists to serve a 36 × 24 sheet that will be printed and handed to a general contractor. Interface that covers the paper, or that changes how the paper looks, is working against the deliverable.
3. **The schedule and the drawing are one thing.** A device is one object with one identity. Any feature that lets the plan and the schedule drift apart is wrong regardless of how convenient it is.
4. **Visio is the prior.** When there is a choice between a novel interaction and the one Isaiah already knows from Visio or from a PDF markup tool, take the familiar one. He should never have to learn Plot's opinion about something.
5. **Issuable or it did not happen.** A feature is finished when it survives into the issued PDF correctly, not when it looks right on screen.

## Accessibility & Inclusion

No formal standard has been imposed by a client or a contract. The requirements are the ones this user's real situation creates:

- **Sunlight on a phone.** Site checking happens outdoors. Text and controls need contrast that survives a dimmed, glare-washed screen: body text at 7:1 against its background where it can be had, never below 4.5:1, and never relying on a low-contrast gray for anything he has to read.
- **Keyboard-complete at the desk.** Drafting is a two-hand job. Every action reachable by mouse has a keyboard path, and focus is always visible — including over the dark desk surround, where a dark focus ring disappears.
- **Color is never the only signal.** Layer visibility, layer lock, the active tool, device state, and the For Record stamp all carry a shape, an icon, or a text label in addition to color. Isaiah has not reported a color vision difference; the drawings get printed in black and white, which imposes the same discipline.
- **Touch targets on the phone at 44 × 44 points minimum,** with the controls he actually uses on site inside thumb reach of the bottom of the screen.
- **Motion is functional only.** No decorative animation. Respect `prefers-reduced-motion` by dropping to instant state changes.

---

**Provenance note.** This record was written from Isaiah's own words in the redesign brief plus direct evidence in the repository. He was not interviewed for it; no question channel reached him during this session. Everything above is either quoted from the brief, read out of the code, or read out of `CONTEXT.md` and `docs/spec/plot-v1.md`. The two facts most worth confirming with him are the phone job (read-first checking, not drafting) and whether the Visio-as-prior principle is how he actually thinks about it.
