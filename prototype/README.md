THROW AWAY. Arch D sheet (36 in x 24 in). Woodland Park Library underlay. Schneider Electric title-block layout with Eastern DataComm logo and drawing fields.

Open `prototype/sheet-sketch.html` in Chrome. You can double-click the file, drag it onto Chrome, or paste its full path into Chrome's address bar.

- Scroll zooms the **paper**. Drag pans the paper.
- Double-click the plan to work in the Viewport (nudge the underlay, drag devices).
- Double-click the title block to work the frame.
- Esc returns to the sheet.

Title block is a bottom strip stood up on the right edge, same as Schneider. The title type uses the source PDF's Arial family and its measured point sizes, scaled from ANSI B to Arch D. Notes use Arial Narrow, as in the source. Notes are `Note:` plus a numbered list, glued to the sheet. Device labels are the name only.

Use `Sheet in Set` in place of Schneider's `Job Number`. It counts every Eastern DataComm drawing sheet in the issued set, including covers, keys, legends, plans, typicals, details, and schedules. For example, the first floor-plan sheet is `3 of 12` when a cover and key sheet come before it. Do not count transmittals, manufacturer cut sheets, or other attachments that are not authored drawing sheets. For Drawing Scale, enter the stated scale when one exists; otherwise enter `None`, matching Schneider's title-block rule.

Do not add a separate `Project Scope` field. Schneider's repeated floor-sheet title block uses `Systems Description`, the project and site information, and the drawing title. Those fields already state what the sheet covers, so another scope field would often repeat them. The company block includes `inquiry@easterndatacomm.com` and keeps the existing ownership warning with added confidential and proprietary wording.

The revision table uses `#`, `DATE`, `DESCRIPTION`, and `BY`. It has no approval column because this demo has no defined drawing approver.

Source review is recorded in `prototype/ref/source-inventory.md`. The demo uses the vector Eastern DataComm logo in `prototype/assets/edc-logo.svg`, traced from Eastern DataComm's official company PDF. No source PDF is stored in the repo.
