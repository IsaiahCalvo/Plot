# Page states: Lock, Update, Compare, Detach (slice 13)

Design note for BUILD-PLAN slice 13. Read with `generated-pages.md` ("Three states").

## What locks

A page Plot draws (a Sheet with `generated`: riser, wall layout, Enclosure
Schedule, panel type, board schedule, schedule page, detail page, the Patching
Schedule, and the cover, Legend and Drawing List) can be **Live** (default),
**Locked**, or turned into a plain Sheet by **Detach**. The front pages carry
`generated` too (`recipes/front-marks.ts`): recipe and key `cover`, `legend`,
`drawingList`, and `drawingList:2` on for the Sheets the list runs on to. An
old job gets the mark when it opens.

## How a locked page remembers its drawing

Locking keeps the job as it stood, not a picture of the page. The document is
immutable, so a lock costs nothing in memory: `PlotDocument.lockedSources[id]`
holds that copy of the job (with plan images left out, since no generated page
draws them), and the page's mark gets `state: "locked"` and
`lock: { source, at, revision? }`. Every page locked in one step shares one
source, so "Lock the pages that went out" after an Issue stores one copy.

Drawing a locked page runs the same recipe code against that copy, with the
copy's page found by `(recipe, key)` (`drawSource` in
`src/document/recipes/page-state.ts`). The desk (`desk.ts`), Issue
(`print.ts`), `page show` and riser anchors (`riserItemsForSheet`) all read it,
so the screen, the PDF and the CLI agree. His Shapes, Notes and title block are
live on top, as on any page.

Why the copy and not drawn items: only the riser draws through an item list;
wall, panel, schedule and detail pages draw straight to SVG and PDF. One copy
locks every recipe with no new drawing code, and Compare and Out of date can
still be exact by drawing both.

## Out of date

A locked page is out of date when its drawing from the copy differs from its
live drawing. Plot compares the page's own PDF drawing (the content Issue would
draw, without the title block), so a change that does not touch the page never
marks it. It shows:

- on the page tab: a small amber dot, and the tip says "Locked. Out of date.";
- in the "Made by Plot" card: "Out of date. The job changed since you locked it."
  with **Update** and **Compare**;
- in Issue: "C01 is locked and out of date. It prints as you locked it." with
  Show.

## Update and Compare

**Update** puts the page back to Live (Plot's drawing now, his overrides kept)
and forgets the copy once no page uses it. **Compare** is a switch on the card:
the desk draws the live drawing and clouds what differs from the locked one,
new in red, gone clouded in grey dashed with its marks drawn in red, words
struck through. Riser pages cloud per group, closet and backbone. Other pages
diff their marks (`markDiff` in `recipes/compare.ts`) and cloud each changed box
or table row; words compare by what they say and the line they sit on, and a
table rule that only grew is not clouded. Compare is a desk view only; it never
prints.

## Detach

One way. A page Plot draws becomes a plain Sheet in its place whose drawing is
Shapes on its own Layer, that he can move and change; the copy it was locked to
is used if it is locked. Undo brings it back. Every page with a mark form
detaches (`recipes/page-marks.ts`): risers, wall layouts, the Enclosure
Schedule, panel and board pages, detail pages and the schedule pages. Lines stay
lines, boxes rectangles, curves curves, fills fills, and words Text boxes in the
page's own face, size, ink and turn (`TextGeom.face`, `rotDeg`). The Shapes of
one item come as one Group: a riser group, closet or backbone; elsewhere a box
with what sits in it, or a table row (`recipes/page-mark-groups.ts`).

The Patching Schedule, cover, Legend and Drawing List draw straight to the PDF,
so their marks are read back from the operators their page prints
(`recipes/ops-marks.ts`, `recipes/pdf-ops-read.ts`): paths become lines,
boxes, polylines and curves with their ink, width, dash and fill; words keep
their face, size, ink and turn; halos and the white page ground are left out.
A table's cells on one line that touch join into one row item (`groupRows`),
and the cover's logo and each Legend symbol are marked `/PlotItem BMC` in the
PDF so each is one item.

Words keep the page's typeface: a detail page's Calibri prints in Carlito and
its italics stay italic (`TextGeom.family`, `italic`; `print-lifted-text.ts`;
on the desk `data-family`, `data-italic`). A picture on a detail page becomes
a picture Shape (`ImageGeom`) with its own bytes; it moves and scales but does
not turn. A turned label picks by its turned box (`textCorners` in
`shapes.ts`). A detached cover, Legend or Drawing List stands for its page:
Plot does not add another, and the Drawing List Sheets after a detached one
keep their part of the list.

## Issue

The Issue dialog has "Lock the pages that went out" (off by default). Ticked,
Issue locks every page Plot draws in the issued range after the PDF is drawn,
with the revision number.

## CLI

`plot page lock <job> <sheet>... [--all]`, `page update`, `page detach`,
`page compare <job> <sheet>` (the changed groups or areas), and `page list`
shows `state` and `outOfDate`.

## Rulings (2026-10-06, made by Claude, Isaiah may overrule)

1. "Lock the pages that went out" starts off. A locked page prints as locked,
   so a page he forgot would go out stale; Issue warns, but off is safer.
2. A locked page whose source is gone (its closet deleted) stays as a plain
   Sheet with his work, as any generated page with hand work does.
3. Hand changes (a dragged riser label) still save on a locked page and show
   once he updates.
