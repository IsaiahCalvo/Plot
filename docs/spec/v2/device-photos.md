# Device photos and the photo pages

Built 2026-11-10 (competitor gap (a) in the polish plan).

## Why

System Surveyor keeps a photo on each element and prints the photos in its
report. Schneider's SE-011 set has no photo page, so a set with one beats it:
the installer sees the spot before he gets there. Plot could only place a
loose picture on a Sheet (`drawPicture`), tied to no Device.

## Rules

- One photo per Device, with a note of up to 160 letters ("Mount left of the
  conduit"). The photo is kept on the job (`document.photos`), not on the
  Device, so a copied Device does not carry the photo of another spot.
- Add, replace or remove it in the Device's right panel (Photo, Photo note),
  or with `plot device photo`. The desk draws a large photo down to 1600 px on
  its long side and saves it as a JPEG; the command line keeps the file as it is.
- Plot lays the photos out on **Device Photos** Sheets in Section P ("Photos"),
  in Sheet then tag order. Eight to a Sheet, four across. A job with fewer
  than eight cuts the page into fewer, larger boxes (1, 2 or 3 across one row,
  2 by 2, 3 by 2), and every page of one job is cut the same way.
- A photo is fitted whole in its box, never cropped or stretched.
- Under each: the tag in bold, the Block and model, the Sheet number, floor and
  location, then the note.
- The Sheets are generated pages: they follow the job, take their place in the
  Drawing List and Issue, lock like the others, and go when the last photo
  goes. A photo whose Device is deleted leaves the page (and comes back with Undo).
- A double-click on a photo picks its Device on its plan, where the photo and
  note are changed.

## Code

- `src/document/photo-page/photos.ts`: the photo list, parse, one-per-Device rule.
- `src/document/photo-page/photo-layout.ts`: the grid and the items (front Sheet items).
- `src/document/photo-page/photo-sheets.ts`: the Sheets (recipe `photos`, keys `photos:1`…).
- `src/document/photo-page/print-photos.ts`, `src/sheet/photo-sheet-view.ts`: PDF and desk.
- `src/shell/device-photo-panel.ts`: the panel rows.
- Actions `setDevicePhoto`, `setDevicePhotoNote`. Test: `test/device-photos.test.ts`.

## Not built

- Several photos per Device.
- A callout from the plan to the photo, or a camera's view photo beside its cone.
- Photo pages do not Detach to Shapes.
