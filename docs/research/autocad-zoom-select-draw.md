# AutoCAD zoom, select, and draw — official catalog for Plot

**Researched:** 2026-08-23  
**Primary source:** Autodesk AutoCAD 2026 Help on help.autodesk.com (a few pages cited from 2025 Help when that is the live official page).  
**Not used:** blogs, forums, Reddit, third-party tutorials.

Every factual claim has its Autodesk URL under it. Plot words in this note: **Sheet**, **Viewport**, **Underlay**, **Device**, **Group**. AutoCAD’s own word *viewport* means the current drawing window (model space or a layout viewport). That is not the same object as Plot’s Viewport (the title-block window that holds the Underlay and Devices). Mapping is called out where it matters.

Isaiah asked to catalog everything first, then narrow. The last section lists the **full catalog**, then marks a recommended Plot v1 day-one cut.

---

## How AutoCAD words map onto Plot

AutoCAD ZOOM changes magnification of the *current viewport*. It does not change object size.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm)

On a layout, AutoCAD distinguishes paper space (the sheet / title block) from a layout viewport (the window into the model). Double-click outside the layout viewports to pan and zoom the entire layout, including the title block. Double-click inside a layout viewport to pan and zoom the model view. A layout viewport can be locked so scale and position do not move by accident.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-FC9DE424-67E0-46E8-BCD7-C08B716F392D.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-FC9DE424-67E0-46E8-BCD7-C08B716F392D.htm)

Plot already made that split: wheel zoom is the **Sheet** (paper). Double-click in the **Viewport** to work Underlay, Devices, Markers, and text boxes. Double-click the title block to work the Sheet frame. Esc returns to the Sheet. Do not copy AutoCAD’s layout-viewport zoom as “zoom the architect PDF.” The Underlay is background.

---

## 1. ZOOM command family

Official command: **ZOOM**. Alias in the Getting Started guide: **Z**. ZOOM increases or decreases the magnification of the view in the current viewport. It does not change the absolute size of objects.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-FFD36F14-5A5E-4DF3-86E9-4B811B158138.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-FFD36F14-5A5E-4DF3-86E9-4B811B158138.htm)

The ZOOM command page lists these options. **In** and **Out** are not named options on that page. They are the wheel, Realtime plus/minus cursor, and Scale factors such as `2x` / `.5x`.

### Named ZOOM options

**All.** Zooms to display all visible objects and visual aids, using whichever is larger: object extents or grid limits (`LIMITS`). Always regenerates, so it cannot run transparently.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm)

**Extents.** Zooms to the maximum extents of all objects so the model fills the window. Includes objects on layers that are temporarily turned off. Does not include objects on frozen layers.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-FC9DE424-67E0-46E8-BCD7-C08B716F392D.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-FC9DE424-67E0-46E8-BCD7-C08B716F392D.htm)

**Window.** Zooms to a rectangular area you pick with the cursor so that area fills the window.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm)

**Previous.** Restores the previous view. You can restore up to 10 previous views.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm)

**Realtime.** Zooms interactively. The cursor becomes a magnifying glass with plus (+) and minus (−). Hold the pick button and drag vertically: midpoint-to-top zooms in 100 percent; midpoint-to-bottom zooms out 100 percent. Release to stop; press again elsewhere to continue. At the zoom-in limit the plus disappears; at the zoom-out limit the minus disappears. Exit with Enter or Esc. Right-click opens the Zoom shortcut menu (Exit, Pan, Zoom, Zoom Window, Zoom Object, Zoom Original, Zoom Extents).

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm)
- [https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-Core/files/GUID-7C05698A-624A-423A-A330-FF89C8BC44C2.htm](https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-Core/files/GUID-7C05698A-624A-423A-A330-FF89C8BC44C2.htm)

**Object.** Zooms so one or more selected objects display as large as possible and centered. You can select objects before or after starting ZOOM.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm)

**Center.** Zooms to a view defined by a center point and a magnification value or a height. A smaller height increases magnification. Not available in perspective projection.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm)

**Scale / Scale factor.** Changes magnification by a scale factor. A number plus `x` is relative to the current view (`.5x` is half the current size on screen). A number plus `xp` is relative to paper space units. A bare number is relative to the grid limits (rarely used).

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm)

**In / Out (not named options).** Official Help does not list “Zoom In” or “Zoom Out” as ZOOM prompts. In/Out is how Autodesk describes wheel zoom and Realtime: roll or drag toward plus to magnify, toward minus to shrink. Scale `2x` / `.5x` is the command-line equivalent.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-FFD36F14-5A5E-4DF3-86E9-4B811B158138.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-FFD36F14-5A5E-4DF3-86E9-4B811B158138.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm)

**Dynamic (extra, on the same command).** Pans and zooms with a rectangular view box you resize and drag, then press Enter to fill the viewport. Not available in perspective projection.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm)

### Cursor and wheel

**Wheel zoom.** Typically you pan and zoom the current view with a wheel mouse: rolling the wheel zooms; pressing and dragging the wheel pans.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-FC9DE424-67E0-46E8-BCD7-C08B716F392D.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-FC9DE424-67E0-46E8-BCD7-C08B716F392D.htm)

**Cursor is the magnifying glass.** When you zoom with the wheel, cursor location matters: the area under the cursor stays put and magnifies. Autodesk’s Getting Started text: think of the cursor as a magnifying glass.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-FFD36F14-5A5E-4DF3-86E9-4B811B158138.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-FFD36F14-5A5E-4DF3-86E9-4B811B158138.htm)

**Wheel direction.** `ZOOMWHEEL` 0 (default): roll forward zooms in, backward zooms out. `ZOOMWHEEL` 1 reverses that.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-94E589B5-E9B2-4E88-9525-EC802BDEE9E9.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-94E589B5-E9B2-4E88-9525-EC802BDEE9E9.htm)

**Wheel speed.** `ZOOMFACTOR` is an integer from 3 to 100 (initial 60). Higher means a larger magnification change per notch. Since AutoCAD 2013-based products, zooming in and out the same number of notches returns to the same magnification.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-6A77AD55-6035-42FF-8FB1-FB0D8EFE1278.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-6A77AD55-6035-42FF-8FB1-FB0D8EFE1278.htm)

**Wheel pan.** `PAN` shifts the view without changing direction or magnification. You can drag with the left button, or press the scroll wheel / middle button and drag. `MBUTTONPAN` 1 (default) makes the wheel/middle button pan; 0 uses the customization file instead.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-2F05DC89-7065-4655-BA49-AC149B0F5E1A.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-2F05DC89-7065-4655-BA49-AC149B0F5E1A.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-07122CB7-EC98-4D5F-B3BE-16EA6FB54CED.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-07122CB7-EC98-4D5F-B3BE-16EA6FB54CED.htm)

**Plot takeaway.** Steal cursor-centric wheel zoom and wheel-drag pan. Own them on the **Sheet**. A later “fit this Device” or “fit selection” is ZOOM Object. “Fit the plan work” is closer to Extents. “Show the whole paper including empty title-block margin” is closer to All (extents or limits, whichever is larger).

---

## 2. Selection

### Window vs Crossing (left-to-right vs right-to-left)

**Window selection.** Drag from **left to right**. Only objects **entirely enclosed** by the rectangle (or lasso) are selected.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-531FB60D-833B-4813-927A-42275CF6777D.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-531FB60D-833B-4813-927A-42275CF6777D.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-243E4DD0-8947-4905-AFE2-BE9B903A8C3F.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-243E4DD0-8947-4905-AFE2-BE9B903A8C3F.htm)

**Crossing selection.** Drag from **right to left**. Objects the rectangle (or lasso) **encloses or crosses** are selected. A crossing selection is displayed dashed or otherwise highlighted so you can tell it from a window.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-531FB60D-833B-4813-927A-42275CF6777D.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-531FB60D-833B-4813-927A-42275CF6777D.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0DD5DA73-9DC5-4424-8FED-7BBE3BE52A4D.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0DD5DA73-9DC5-4424-8FED-7BBE3BE52A4D.htm)

Getting Started colors the hint: crossing is the green area (within or touching); window is the blue area (completely contained).

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-29B2169B-01D9-429B-9DCD-5D3552E5E68E.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-29B2169B-01D9-429B-9DCD-5D3552E5E68E.htm)

Dashed-linetype exception: if a noncontinuous linetype is only partly visible in the viewport and every visible dash lies inside a window, AutoCAD selects the whole object.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-531FB60D-833B-4813-927A-42275CF6777D.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-531FB60D-833B-4813-927A-42275CF6777D.htm)

### Lasso

**How you draw it.** Click, drag, and release. The lasso is an irregular path, not a rectangle.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-243E4DD0-8947-4905-AFE2-BE9B903A8C3F.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-243E4DD0-8947-4905-AFE2-BE9B903A8C3F.htm)

**Same left/right rule.** Left-to-right lasso = window (fully inside). Right-to-left lasso = crossing (touched or inside).

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-243E4DD0-8947-4905-AFE2-BE9B903A8C3F.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-243E4DD0-8947-4905-AFE2-BE9B903A8C3F.htm)

**Spacebar while lassoing.** Cycles Window, Crossing, and Fence modes.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-243E4DD0-8947-4905-AFE2-BE9B903A8C3F.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-243E4DD0-8947-4905-AFE2-BE9B903A8C3F.htm)

Fence (also a SELECT option) is an open polyline that selects only what it passes through. It can cross itself. It is not a closed loop.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-531FB60D-833B-4813-927A-42275CF6777D.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-531FB60D-833B-4813-927A-42275CF6777D.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0DD5DA73-9DC5-4424-8FED-7BBE3BE52A4D.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0DD5DA73-9DC5-4424-8FED-7BBE3BE52A4D.htm)

### How AutoCAD switches rectangle vs lasso

Official gesture, from **To Select Objects**:

- Rectangle: **click and release**, move, **click again**.
- Lasso: **click, drag, and release**.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-243E4DD0-8947-4905-AFE2-BE9B903A8C3F.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-243E4DD0-8947-4905-AFE2-BE9B903A8C3F.htm)

`PICKDRAG` (initial value **2**) chooses the method:

| Value | Behavior |
| --- | --- |
| 0 | Two-point rectangle only (click, click) |
| 1 | Lasso only (click and drag, release to finish) |
| 2 | Either method (default) |

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-46CBF4EF-E210-447D-AE6E-793249551640.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-46CBF4EF-E210-447D-AE6E-793249551640.htm)

`PICKAUTO` (bitcode, initial value **5** = 1 + 4) controls automatic windowing:

| Bit | Meaning |
| --- | --- |
| 0 | Automatic window/crossing off |
| 1 | Start window/crossing if the click is not on an object |
| 2 | Start window/crossing even on an object (noun-verb click-drag-release only) |
| 4 | Start window/crossing **lasso** if you click-drag off an object (or a free-form fence if Fence mode is active) |

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-7BAAA374-8409-4296-B520-C5355941C836.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-7BAAA374-8409-4296-B520-C5355941C836.htm)

Options dialog labels the same switches: **Implied Windowing**, **Allow Press and Drag on Object**, **Allow Press and Drag for Lasso**, and **Window Selection Method** (`PICKDRAG`).

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-DD2A36B6-1196-4205-9A07-32056292F0B5.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-DD2A36B6-1196-4205-9A07-32056292F0B5.htm)

### Implied window / implied crossing

**Implied Windowing** starts a selection window when you pick a point **outside an object**. Left-to-right = window (entirely inside). Right-to-left = crossing (inside or touching). Controlled by `PICKAUTO`.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-DD2A36B6-1196-4205-9A07-32056292F0B5.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-DD2A36B6-1196-4205-9A07-32056292F0B5.htm)

SELECT’s **Auto** option is the same idea: pointing at an object selects it; pointing at a blank area starts the first corner of a Box. **Box** is Crossing if the second point is left of the first, otherwise Window.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0DD5DA73-9DC5-4424-8FED-7BBE3BE52A4D.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0DD5DA73-9DC5-4424-8FED-7BBE3BE52A4D.htm)

Getting Started: click an empty location, move right or left, click again — that is implied window/crossing without typing Window or Crossing.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-29B2169B-01D9-429B-9DCD-5D3552E5E68E.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-29B2169B-01D9-429B-9DCD-5D3552E5E68E.htm)

### Other official selection facts Plot should steal

- Click individual objects; Shift-click or Shift-drag to remove; Esc clears all.
  - [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-243E4DD0-8947-4905-AFE2-BE9B903A8C3F.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-243E4DD0-8947-4905-AFE2-BE9B903A8C3F.htm)
- WPolygon / CPolygon: irregular closed polygon, fully inside vs inside-or-crossed. Polygon cannot cross or touch itself.
  - [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0DD5DA73-9DC5-4424-8FED-7BBE3BE52A4D.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0DD5DA73-9DC5-4424-8FED-7BBE3BE52A4D.htm)
- SELECT **Group** option selects all objects in a named or unnamed group.
  - [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0DD5DA73-9DC5-4424-8FED-7BBE3BE52A4D.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0DD5DA73-9DC5-4424-8FED-7BBE3BE52A4D.htm)
- Noun/verb: `PICKFIRST` lets you select first, then run a command.
  - [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-DD2A36B6-1196-4205-9A07-32056292F0B5.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-DD2A36B6-1196-4205-9A07-32056292F0B5.htm)

**Plot takeaway.** Implied window / crossing / lasso is the pick. **Group** is the saved bundle after the pick — Autodesk says the same: GROUP creates a saved set; selecting any member selects the whole set; UNGROUP deletes the group.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-C20C24AD-81F5-4E4A-A414-B1A2BC71E041.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-C20C24AD-81F5-4E4A-A414-B1A2BC71E041.htm)

### Plot's QSELECT and OVERKILL on Blocks (KAL-749)

- **Quick Select** (QSELECT) picks Blocks by Status, Category, Typical, Closet (home run), Floor, Location and Mount height, as well as Layer and Block. Equals and Not equal to offer only the values the job holds; Is empty and Is not empty find the gaps. "Closet is empty" finds the Blocks with no home run. Logic: `src/document/device-filter.ts`.
- **Delete duplicates** (OVERKILL) also finds doubled Blocks: the same Block, with the same Status, on one spot of one Page, centres under 1/16" apart. A plan pasted twice is the usual cause, and each copy would be a row in the Schedules and the BOM. Different Blocks on one spot (a reader and a REX, a camera pair) stay. It keeps the copy with the most typed in, else the first placed, and deletes the extras in one step. Logic: `src/document/device-doubles.ts`. Issue checks do not flag doubles yet.
- Walk: `scripts/qselect-doubles-walk.mjs`.

### Show only these, Hide these, and pick cycling (KAL-749)

- **Show only these** (ISOLATEOBJECTS) and **Hide these** (HIDEOBJECTS): pick Blocks or Shapes, right-click, and the rest of the Page (or the pick) hides. **Show all again** (UNISOLATEOBJECTS, the right-click menu, or Show all on the chip at the desk's bottom left, "Showing 6 of 214") brings it back. It is a look at your screen only: nothing goes in the .plt, nothing prints differently, no Undo step. Another Page or a reload ends it. Hidden things can't be picked, boxed, snapped to or taken by Select all. Something you draw after Show only these still shows, as in AutoCAD. Rules: `src/document/object-isolate.ts`; the one view the desk reads: `src/sheet/object-view.ts`; menu, commands and chip: `src/sheet/object-isolate-ui.ts`.
- **Pick cycling** (AutoCAD's selection cycling) now steps through overlapping Shapes, not just stacked Blocks: click the same spot again (not a double-click), or Alt+click, for the next one down. The order is every Block under the pointer, then every Shape (strokes first, then the closed Shapes the point is inside), each top first. The status strip says "2 of 3 here". `src/sheet/stack-pick.ts`.

---

## 3–4. Draw and edit catalog

For each tool: official name, one-sentence behavior, whether it **creates geometry** or **needs a target object** (and what kind).

### Create geometry (no existing object required)

| Official name | One-sentence behavior | Target? |
| --- | --- | --- |
| **LINE** | Creates a series of contiguous line segments; each segment is its own line object. | Creates. Optional osnap/grid snap for points. Enter at first prompt continues from the last line, polyline, or arc (tangent if that last object is an arc). |
| **PLINE** | Creates one 2D polyline object made of line and/or arc segments, with optional width. | Creates. Enter at start continues from the last polyline, line, or arc. |
| **RECTANG** | Creates a closed rectangular polyline from opposite corners, dimensions, area, or rotation; corners can be filleted or chamfered. | Creates. |
| **CIRCLE** | Creates a circle from center+radius/diameter, 2P, 3P, TTR, or tan-tan-tan. | Creates. TTR / tan-tan-tan need existing objects only as tangent references, not as objects to edit. |
| **ARC** | Creates an arc from combinations of start, center, end, radius, angle, chord, or direction; default draw is counterclockwise (Ctrl while dragging for clockwise). | Creates. Enter at first prompt makes an arc tangent to the last line, arc, or polyline. |
| **SPLINE** | Creates a NURBS curve through fit points or from control vertices. | Creates. Object option converts a spline-fit polyline into a spline. |
| **TEXT** | Creates single-line text; each line is an independent object. | Creates. |
| **MTEXT** | Creates one multiline text object (several paragraphs, columns, in-place editor) after you pick a text-box diagonal. | Creates. |
| **LEADER** | Creates a line that connects annotation (text, tolerance, or block) to a feature. Autodesk recommends MLEADER instead. | Creates. Optionally copies an existing annotation onto the tail. |
| **MLEADER** | Creates a multileader: arrowhead, landing, leader line or curve, plus mtext or a block. Can start arrow first, landing first, or content first. | Creates. Can attach to an existing mtext. One note can grow extra leader lines. |

Citations:

- LINE: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-E8C1190C-A26C-484C-ADDD-DDF81666F69F.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-E8C1190C-A26C-484C-ADDD-DDF81666F69F.htm)
- PLINE: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-11883C70-6435-4F80-8FB4-F6E933B8FD94.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-11883C70-6435-4F80-8FB4-F6E933B8FD94.htm)
- RECTANG: [https://help.autodesk.com/cloudhelp/2025/ENU/AutoCAD-LT/files/GUID-188B2DDA-6CD8-4D37-BF26-E6CF27C34C75.htm](https://help.autodesk.com/cloudhelp/2025/ENU/AutoCAD-LT/files/GUID-188B2DDA-6CD8-4D37-BF26-E6CF27C34C75.htm)
- CIRCLE: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-C60B6D5D-AAEB-420F-917F-6E6B47E92F48.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-C60B6D5D-AAEB-420F-917F-6E6B47E92F48.htm)
- ARC: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-30ECFD30-A1D6-4D60-9DD1-B487603F6772.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-30ECFD30-A1D6-4D60-9DD1-B487603F6772.htm)
- SPLINE: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-5E7D51E2-1595-4E0C-85F8-2D7CBD166A08.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-5E7D51E2-1595-4E0C-85F8-2D7CBD166A08.htm)
- TEXT: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-D1C664DD-63D9-467E-8EC1-2F5A1777A924.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-D1C664DD-63D9-467E-8EC1-2F5A1777A924.htm)
- MTEXT: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-E6BCE05D-B9E3-4875-BBBC-29134EA6FD51.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-E6BCE05D-B9E3-4875-BBBC-29134EA6FD51.htm)
- LEADER: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-BC466DEE-ACD8-419A-B017-AB3065336AD7.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-BC466DEE-ACD8-419A-B017-AB3065336AD7.htm)
- MLEADER: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-764DA12B-1280-4D1A-8673-F9F8A136CB83.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-764DA12B-1280-4D1A-8673-F9F8A136CB83.htm)
- Annotate / callouts: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-9399B4F7-F500-4FEF-9D2E-4C4E0E391656.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-9399B4F7-F500-4FEF-9D2E-4C4E0E391656.htm)

**Plot mapping.** LINE / PLINE / RECTANG / CIRCLE / ARC are author geometry on the **Viewport** (and later on other Sheets). TEXT / MTEXT are Plot **text boxes**. MLEADER is the AutoCAD analog of a callout; Plot already has **Notes** on the Sheet and **Markers** in the Viewport. Autodesk says one multileader can have several leader lines so one note points at many objects — that is the same ownership Plot already locked (one Note, many Markers).

- [https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-Core/files/GUID-8E2FF7CD-1DF9-49F8-AA10-A614C7E63F68.htm](https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-Core/files/GUID-8E2FF7CD-1DF9-49F8-AA10-A614C7E63F68.htm)

### Need a target object (edit)

| Official name | One-sentence behavior | Target? |
| --- | --- | --- |
| **TRIM** | Trims objects to meet the edges of other objects. Quick mode: every object is a cutting edge; pick the part to throw away (or freehand / crossing fence). Standard mode: pick cutting edges first, then the parts to trim. Shift-select extends instead. An object that cannot be trimmed is deleted in Quick mode. | Needs objects to trim. Quick mode uses all geometry as edges; Standard mode also needs you to pick edges (or Enter for all). |
| **EXTEND** | Extends objects to meet the edges of other objects. Same Quick / Standard split as TRIM (`TRIMEXTENDMODE`). | Needs objects to extend. Boundaries are all objects (Quick) or the ones you pick (Standard). |
| **OFFSET** | Creates concentric circles, parallel lines, and parallel curves at a distance or through a point. Repeats until Enter. | Needs a source object. Creates new geometry from it. Can erase the source. |
| **FILLET** | Creates a rounded corner by adding an arc tangent to two selected objects. Where you click on each object matters. Shift on the second pick makes a sharp corner instead. | Needs two objects (or two polyline segments). Creates an arc (or a sharp join). |
| **MIRROR** | Creates a mirrored copy of selected objects across a two-point mirror line. Asks whether to erase the source. Text direction is not reversed unless `MIRRTEXT` is 1. | Needs objects to mirror. Creates copies unless you erase the source. |
| **ROTATE** | Rotates selected objects around a base point to an angle. Copy option keeps the original. Reference option goes from one angle to another. | Needs objects to rotate. |
| **STRETCH** | Stretches objects crossed by a crossing window or polygon: vertices inside the crossing move, vertices outside stay. Fully enclosed or individually picked objects move instead of stretch. Circles, ellipses, and blocks cannot be stretched. | Needs a crossing selection of the objects to reshape. |
| **EXPLODE** | Breaks a compound object into its parts (polyline → lines/arcs; block → contents; mtext → text; and so on). Color, linetype, and lineweight may change. | Needs a compound object. |
| **GROUP** | Creates a saved set of objects (named or unnamed). By default, picking any member picks the whole Group. You can then move, copy, rotate, and modify the set as a unit. | Needs objects to bundle. Does not create geometry. |
| **UNGROUP** | Deletes the group the selected objects belonged to (objects remain). | Needs a Group. |

Citations:

- TRIM: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-B1A185EF-07C6-4C53-A76F-05ADE11F5C32.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-B1A185EF-07C6-4C53-A76F-05ADE11F5C32.htm)
- EXTEND: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-89DD7B0F-F4F1-410D-9A3A-5847CA5F8744.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-89DD7B0F-F4F1-410D-9A3A-5847CA5F8744.htm)
- OFFSET: [https://help.autodesk.com/cloudhelp/2025/ENU/AutoCAD-LT/files/GUID-C0E4246D-C420-42BD-A6FC-8B1852EFD005.htm](https://help.autodesk.com/cloudhelp/2025/ENU/AutoCAD-LT/files/GUID-C0E4246D-C420-42BD-A6FC-8B1852EFD005.htm)
- FILLET / EXTEND / OFFSET / MIRROR / STRETCH / EXPLODE (Getting Started Modify): [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-29B2169B-01D9-429B-9DCD-5D3552E5E68E.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-29B2169B-01D9-429B-9DCD-5D3552E5E68E.htm)
- FILLET also listed as “Rounds and fillets the edges of objects”: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-4FEBA606-95E0-4DC4-A116-257ED86DCD58.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-4FEBA606-95E0-4DC4-A116-257ED86DCD58.htm)
- MIRROR: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-595277C8-9B87-4CFB-A3AF-769537A22F3D.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-595277C8-9B87-4CFB-A3AF-769537A22F3D.htm)
- ROTATE: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-1C265537-FBAC-48D5-B448-B72E777071E5.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-1C265537-FBAC-48D5-B448-B72E777071E5.htm)
- STRETCH: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-F000A502-D39E-4D31-A8E2-4A626473FB72.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-F000A502-D39E-4D31-A8E2-4A626473FB72.htm)
- EXPLODE: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-E98BCEF4-DED6-48A6-87EB-10FE87188083.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-E98BCEF4-DED6-48A6-87EB-10FE87188083.htm)
- GROUP: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-23E1D601-0814-46A4-BC1D-02162957BF7B.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-23E1D601-0814-46A4-BC1D-02162957BF7B.htm)
- About Groups / UNGROUP: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-C20C24AD-81F5-4E4A-A414-B1A2BC71E041.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-C20C24AD-81F5-4E4A-A414-B1A2BC71E041.htm)
- To Ungroup Objects: [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-FD273B49-0AB5-4916-B641-B24A65E56989.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-FD273B49-0AB5-4916-B641-B24A65E56989.htm)

STRETCH requires a **crossing** selection. That is mandatory in Getting Started.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-29B2169B-01D9-429B-9DCD-5D3552E5E68E.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-29B2169B-01D9-429B-9DCD-5D3552E5E68E.htm)

OFFSET then TRIM/EXTEND is Autodesk’s stated pattern for drawings with many parallel lines.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-29B2169B-01D9-429B-9DCD-5D3552E5E68E.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-29B2169B-01D9-429B-9DCD-5D3552E5E68E.htm)
- [https://help.autodesk.com/cloudhelp/2025/ENU/AutoCAD-LT/files/GUID-C0E4246D-C420-42BD-A6FC-8B1852EFD005.htm](https://help.autodesk.com/cloudhelp/2025/ENU/AutoCAD-LT/files/GUID-C0E4246D-C420-42BD-A6FC-8B1852EFD005.htm)

**Plot mapping.** These edits act on author geometry and on **Devices** only where a Device is a compound (like a block). EXPLODE on a Device would break a Block drop into shapes — that fights Plot’s Device/Schedule identity, so keep EXPLODE for construction geometry, not for numbered Devices. GROUP is canvas-only (copy, paste, cut, z-order, group, ungroup), not a numbering concept.

### Lineweight and linetype

**LWEIGHT.** Sets the current lineweight, display options, and units (opens Lineweight Settings). `-LWEIGHT` is the command-line form.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-DFDA9EE3-D303-44AE-973F-1AA57A9BB06E.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-DFDA9EE3-D303-44AE-973F-1AA57A9BB06E.htm)

**Lineweight property.** Thickness stays constant regardless of view scale. In a layout, lineweights display and print in real-world units. Model space uses a proportional pixel width. You can leave it ByLayer or override per object. Autodesk’s tip: leave display off while drafting so heavy weights do not hide osnap points; turn them on before print. Objects still print at the assigned weight even if the monitor preview is approximate.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-0621F211-3587-4932-BB3D-4D92ECB58042.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-0621F211-3587-4932-BB3D-4D92ECB58042.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-E3B34B0A-EA98-45E9-937A-BF5FEF4152DB.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-E3B34B0A-EA98-45E9-937A-BF5FEF4152DB.htm)

**LINETYPE.** Loads, sets, and modifies linetypes (Linetype Manager). `-LINETYPE` is the command-line form. New objects use the current linetype. Scale is per object (`Current Object Scale`) and global (`Global Scale Factor`). Dashed types must be loaded from a LIN file before you can assign them.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-1D3817A0-C5C7-4D52-99A9-F0922F09D4CD.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-1D3817A0-C5C7-4D52-99A9-F0922F09D4CD.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-45EABA0C-6558-4CEF-940F-023170207587.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-45EABA0C-6558-4CEF-940F-023170207587.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-0621F211-3587-4932-BB3D-4D92ECB58042.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-0621F211-3587-4932-BB3D-4D92ECB58042.htm)

**Plot takeaway.** These are properties, not tools you click to draw. Day-one can ship solid continuous strokes. Dashed homerun / matchline / existing-vs-new can wait until print or a style pass.

### Object snap (OSNAP)

**OSNAP.** Sets running object snap modes (Drafting Settings, Object Snap tab). `-OSNAP` takes a comma list of modes, or `none` / `off`.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-CF5780AD-D1AB-4526-9608-83D7952749E7.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-CF5780AD-D1AB-4526-9608-83D7952749E7.htm)

**What osnap is.** A way to specify a precise location on an object whenever a command asks for a point (example: line from a circle center to a line midpoint). Object snaps work only at a point prompt.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-8F5E5431-9EFB-414E-BC6D-2C65EFB2DAC3.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-8F5E5431-9EFB-414E-BC6D-2C65EFB2DAC3.htm)

**One-shot vs running.** A snap you pick from Shift+right-click, the Snap Overrides menu, a toolbar button, or by typing the name lasts for the **next point only**. Running snaps persist across commands. Status bar Object Snap or **F3** toggles running snaps. Tab cycles candidates when several snaps are eligible.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-8F5E5431-9EFB-414E-BC6D-2C65EFB2DAC3.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-8F5E5431-9EFB-414E-BC6D-2C65EFB2DAC3.htm)

**AutoSnap.** Marker, tooltip, and magnet confirm which snap is active (`AUTOSNAP`).

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-8F5E5431-9EFB-414E-BC6D-2C65EFB2DAC3.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-8F5E5431-9EFB-414E-BC6D-2C65EFB2DAC3.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-BE7947EB-2A08-4406-A169-4C5E125B1F4D.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-BE7947EB-2A08-4406-A169-4C5E125B1F4D.htm)

Official 2D modes from OSNAP:

| Mode | Snaps to |
| --- | --- |
| ENDpoint | Closest endpoint or corner |
| MIDpoint | Midpoint of a geometric object |
| CENter | Center of an arc, circle, ellipse, or elliptical arc |
| Geometric CEnter | Centroid of a closed polyline or spline |
| NODe | Point object, dimension definition point, or dimension text origin |
| QUAdrant | Quadrant of an arc, circle, ellipse, or elliptical arc |
| INTersection | Intersection of geometric objects |
| EXTension | Temporary extension of a line or arc from an endpoint |
| INSertion | Insertion point of an attribute, block, or text |
| PERpendicular | A point perpendicular to the selected object |
| TANgent | Tangent of an arc, circle, ellipse, elliptical arc, polyline arc, or spline |
| NEArest | Nearest point on an arc, circle, ellipse, line, point, polyline, ray, spline, or xline |
| APParent intersection | Visual intersection of two objects that do not meet in 3D |
| PARallel | Constrains a new linear segment parallel to an existing linear object you hover |
| NONe | Turns modes off |

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-CF5780AD-D1AB-4526-9608-83D7952749E7.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-CF5780AD-D1AB-4526-9608-83D7952749E7.htm)

`OSMODE` stores the running set as a bitcode (initial 4133).

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-DD9B3216-A533-4D47-95D8-7585F738FD75.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-DD9B3216-A533-4D47-95D8-7585F738FD75.htm)

LINE’s first-point prompt states that with object snaps or grid snap on, points land precisely.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-E8C1190C-A26C-484C-ADDD-DDF81666F69F.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-E8C1190C-A26C-484C-ADDD-DDF81666F69F.htm)

**Plot takeaway.** Osnap is a point filter while a command is asking for a point — Device drop, line end, Underlay nudge handle, Marker tip. It is not a selection mode. Do not snap author geometry to ink that is only on the Underlay raster unless Plot later exposes snap-to-underlay as its own feature; Autodesk osnap is about vector objects.

---

## Full catalog, then recommended day-one cut

Isaiah: catalog everything, we can narrow. Below is the full official set from this research. **Day-one** is the recommended Plot v1 first cut for a security floor-plan Sheet. **Later** stays in the catalog so the authoring map does not forget it.

### Zoom — full catalog

| Item | Day-one? | Why |
| --- | --- | --- |
| Wheel zoom, cursor as magnifying glass | **Yes** | Autodesk’s default navigation; Plot already owns this on the Sheet |
| Wheel / middle-button pan | **Yes** | Official pair with wheel zoom |
| Extents (fit all objects) | **Yes** | Fit Devices + Markers + author geometry in the Viewport, or fit the Sheet |
| Window | **Yes** | “Show me this room” |
| Previous (stack of 10) | **Yes** | Cheap undo for the view |
| Object (fit selection) | **Yes** | Fit this Device or this Group |
| All (objects or limits, larger of the two) | Later | Useful once Plot has empty paper margins / grid limits as a Sheet concept |
| Scale `nx` / `.5x` In-Out | Later | Wheel already does In/Out; keep a typed 2× if the UI wants buttons |
| Realtime (+/− drag) | Later | Wheel covers it |
| Center | Later | Rare on a shop Sheet |
| Dynamic view box | Later | Extra UI |
| `xp` paper-space scale | Out of v1 | That is AutoCAD layout viewport scale, not Plot Sheet zoom |
| Lock layout viewport | Later | Plot’s “Esc back to Sheet” is the equivalent of leaving the Viewport |

### Selection — full catalog

| Item | Day-one? | Why |
| --- | --- | --- |
| Click pick | **Yes** | Baseline |
| Implied Window (left → right, fully inside) | **Yes** | Locked for this cluster |
| Implied Crossing (right → left, touches) | **Yes** | Locked for this cluster |
| Lasso (click-drag-release; same L/R rule) | **Yes** | Locked for this cluster |
| Shift-remove / Esc-clear | **Yes** | Official companion |
| Group / Ungroup as a saved bundle | **Yes** | Autodesk Group; Plot Group is this, not the lasso gesture |
| Spacebar cycle Window / Crossing / Fence during lasso | Later | Nice; not required to ship lasso |
| Fence as a first-class tool | Later | Covered enough by crossing + lasso |
| WPolygon / CPolygon | Later | Lasso is the irregular pick |
| SELECT Last / Previous / All / Single | Later | Power-user |
| Noun/verb (`PICKFIRST`) | **Yes** | Select Devices, then rotate / group / delete |

### Draw / edit — full catalog

| Item | Day-one? | Why |
| --- | --- | --- |
| LINE | **Yes** | Matchlines, homeruns, leader construction, room outlines we author |
| PLINE | **Yes** | One object for a closed or wide path (clouds are later; a polyline path is day-one) |
| RECTANG | **Yes** | Locked author geometry |
| CIRCLE | **Yes** | Locked author geometry |
| ARC | **Yes** | Locked author geometry |
| SPLINE | Later | Soft curves; not day-one shop work |
| TRIM | **Yes** | Needs a target; everyday after OFFSET |
| OFFSET | **Yes** | Needs a target; Autodesk’s parallel-line method |
| FILLET | **Yes** | Needs two targets; rounded or (Shift) sharp corner |
| EXTEND | Later | Same family as TRIM; TRIM Shift-select already extends |
| MIRROR | **Yes** | Symmetric door / room work |
| ROTATE | **Yes** | Devices and geometry |
| STRETCH | Later | Crossing-only reshape; easy to misuse on Devices |
| EXPLODE | Later | Useful on imported construction; do not explode numbered Devices |
| GROUP / UNGROUP | **Yes** | Saved bundle on the Viewport |
| TEXT | Later | Single-line; MTEXT / text box is enough |
| MTEXT | **Yes** | Plot text box analog (In-Place Editor after a two-click box) |
| LEADER | Skip | Autodesk recommends MLEADER |
| MLEADER | Later | Catalog it; Plot Notes + Markers already cover “one note, many pointers.” Revisit if a callout must be a single movable object with a landing |
| LWEIGHT display / assign | Later | Print/style. Keep strokes simple on day one |
| LINETYPE load / scale | Later | Dashed styles after solid geometry works |
| OSNAP running + F3 | **Yes** | Endpoint, Midpoint, Center, Intersection, Perpendicular, Nearest |
| OSNAP one-shot (Shift+right-click) | **Yes** | Same six, plus others as you need them |
| OSNAP Quadrant / Tangent / Insertion / Extension / Parallel / Apparent / Node / Geometric Center | Later | Keep the first-cut snap set small |
| Snap to Underlay raster | Not AutoCAD | Autodesk osnap is vector-to-vector. Treat Underlay snap as a Plot invention if we want it |

### Recommended first cut (one list)

Ship this as Plot v1 authoring, inside the **Viewport**, on top of the **Underlay**:

1. **View:** wheel zoom (cursor-centric, on the **Sheet**), wheel-drag pan, Extents, Window, Previous, Object.
2. **Pick:** click; implied Window; implied Crossing; lasso; Shift-remove; then **Group** / Ungroup as a saved bundle.
3. **Draw:** LINE, PLINE, RECTANG, CIRCLE, ARC.
4. **Edit:** TRIM, OFFSET, FILLET, MIRROR, ROTATE.
5. **Words:** MTEXT as the text-box tool. Keep Notes + Markers for numbered callouts.
6. **Snap:** running Endpoint, Midpoint, Center, Intersection, Perpendicular, Nearest; F3 to toggle; one-shot override.

Everything else in the tables stays in the catalog for a later pass. Do not drop it from the wayfinder map.

---

## Sources (official only)

AutoCAD 2026 Help unless noted.

- ZOOM: https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-66E7DB72-B2A7-4166-9970-9E19CC06F739.htm
- About Panning and Zooming: https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-FC9DE424-67E0-46E8-BCD7-C08B716F392D.htm
- Getting Started — View: https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-FFD36F14-5A5E-4DF3-86E9-4B811B158138.htm
- PAN: https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-2F05DC89-7065-4655-BA49-AC149B0F5E1A.htm
- ZOOMWHEEL: https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-94E589B5-E9B2-4E88-9525-EC802BDEE9E9.htm
- ZOOMFACTOR: https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-6A77AD55-6035-42FF-8FB1-FB0D8EFE1278.htm
- MBUTTONPAN: https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-07122CB7-EC98-4D5F-B3BE-16EA6FB54CED.htm
- Zoom Realtime Shortcut Menu (2027 Help): https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-Core/files/GUID-7C05698A-624A-423A-A330-FF89C8BC44C2.htm
- About Selecting Multiple Objects: https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-531FB60D-833B-4813-927A-42275CF6777D.htm
- To Select Objects: https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-243E4DD0-8947-4905-AFE2-BE9B903A8C3F.htm
- SELECT: https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0DD5DA73-9DC5-4424-8FED-7BBE3BE52A4D.htm
- Selection Tab (Options): https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-DD2A36B6-1196-4205-9A07-32056292F0B5.htm
- PICKAUTO: https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-7BAAA374-8409-4296-B520-C5355941C836.htm
- PICKDRAG: https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-46CBF4EF-E210-447D-AE6E-793249551640.htm
- Getting Started — Modify: https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-29B2169B-01D9-429B-9DCD-5D3552E5E68E.htm
- LINE, PLINE, CIRCLE, ARC, SPLINE, TRIM, MIRROR, ROTATE, STRETCH, EXPLODE, GROUP, TEXT, MTEXT, LEADER, MLEADER, LWEIGHT, LINETYPE, OSNAP, About Using Object Snaps, About Groups: URLs inline above
- OFFSET, RECTANG: 2025 AutoCAD LT Help (same Autodesk command pages)
- About Creating Leaders: https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-Core/files/GUID-8E2FF7CD-1DF9-49F8-AA10-A614C7E63F68.htm
- Getting Started — Properties / Annotate: URLs inline above

## Line styles with letters (2026-11-17, KAL-749)

AutoCAD's lettered linetypes mark a run's kind in the line itself, as —C—
for cable and —FO— for fibre. In Plot, pick a Line or Polyline and type
up to 8 letters in Style › Letters. The line breaks about every 2 in of
paper and the letters sit in each gap, 8 pt Helvetica in the line's
colour. They turn with the line but never read upside down, and they never
sit across a corner. A leg too short for them stays whole. The desk and
print lay them out from one place (`src/document/letter-line.ts`), so the
sheet matches the screen. Clear the field to go back to a plain line.

## Dimension words and baseline dimensions (2026-11-17, KAL-749)

AutoCAD lets you type over a dimension's number, with `<>` standing for
the measured length (text override), and stacks dimensions off one first
point with DIMBASELINE.

- **Words.** Pick a Dimension and type in Properties › Words. `<>` is the
  live length, so `<> TYP.` reads `12'-6" TYP.` and still follows the
  ends. Words alone, such as `VIF`, replace the number. Clear the field to
  show the length alone. The desk and the issued PDF read the same text
  (`dimensionWordsText` in `src/document/dimension.ts`). Saved as an
  optional `words` field in the `.plt`; older jobs open as before.
- **Baseline.** In the Dimension bar pick Baseline next to Chained, or
  type `DBA` (`DIMBASELINE`). Each next click measures from the run's
  first point, and each new line sits one step farther out: 3/8 in of
  paper, AutoCAD's DIMDLI, or more for big text (`baselineLineOf` in
  `src/sheet/dimension-draft.ts`). With one Dimension picked, `DBA` and
  `DCO` (`DIMCONTINUE`) go on from it, as AutoCAD does with the last one.
  The first point's link carries to every Dimension in the run.

## Angle, radius and diameter dimensions (2026-11-17, KAL-749)

AutoCAD's DIMANGULAR, DIMRADIUS and DIMDIAMETER. In the Dimension bar,
the three buttons after Linear and Aligned pick them, or type `DAN`
(`DIMANGULAR`), `DRA` (`DIMRADIUS`) or `DDI` (`DIMDIAMETER`). Press the
lit one again, or Single, Linear or Aligned, to go back to a length.

- **Angle.** Click two lines (Shape lines or the floor plan's own), then
  place the arc. Two crossing lines make four corners; the one the arc
  sits in is the one measured, as in AutoCAD. Or click bare paper for the
  corner, then a point on each side; an arc placed outside those sides
  measures the angle outside them (over 180°). The text is in degrees,
  rounded to 1° unless Properties › Round to says 0.5°, 0.1° or 0.01°.
  Use it for a camera's field of view or an angled corridor.
- **Radius and diameter.** Click a Circle or an Arc, then place the
  words. Outside the circle they hang off a leader with its arrow at the
  circle; inside, they sit on the line from the center (radius) or across
  the circle (diameter). They read `R 4'-0"` and `Ø 8'-0"` on a scaled
  Page, and a small cross marks the center.
- **Editing.** Each is one undo step. Words (`<> TYP.`) work as on a
  length, with `<>` as the angle or the R / Ø value. Grips move the corner,
  the sides and the arc (an angle), or the center, the circle and the words.
- **Where it lives.** Saved as an optional `measure` (`angle`, `radius`,
  `diameter`) with `vertex` and `at` on the Dimension; a job without it
  opens as before, and a kind a newer Plot writes is left out on open.
  One figure (`src/document/dimension-figure.ts`, geometry ported from
  CADCraft) feeds the desk, the issued PDF and the DXF, where the angle's
  arc is a real ARC.

## More Measure modes (2026-11-17, KAL-749)

AutoCAD's MEASUREGEOM measures an angle, keeps a running area total, and
has a Quick mode that reads gaps as you hover. Plot's Measure bar now has
Distance, Area, Angle and Quick.

- **Angle.** Click the corner, then a point on each side. Or click two
  lines, Shape lines or the floor plan's own lines, and Plot measures
  where they meet, on the side you clicked. A click on a snapped end or
  middle sets the corner; a click along a line picks the line, and the
  line under the pointer shows heavy before you click. The arc and the
  degrees ("37.5°") follow the pointer. Parallel lines say so.
- **Area total.** In Area, Add and Subtract pick how the next outline
  counts. Each closed Shape you click inside, or outline you set, adds to
  or comes off the total. Pieces taken away show red and dashed. The bar
  reads the total and the last piece ("Total 1,154 sq ft · last −190 sq
  ft"). Backspace takes the last piece off; Esc or a mode switch clears
  the run. Keep as text drops the total.
- **Quick.** Hover and Plot draws thin guides from the pointer to the
  nearest line left, right, above and below, with each gap on its guide.
  The bar reads the width and height between them. It reads Shape lines
  and the floor plan's own lines (the same lines as the "Floor plan
  lines" snap), only inside the Viewport, and never snaps the pointer.
  It reads along the Page's level and upright, not a turned view's.
- Numbers use the Page's Drawing Scale, as Distance does. Nothing here is
  saved and nothing makes an Undo step, until you press Keep as text.
- Math ported from CADCraft (MIT/Apache-2.0; `vertex_angle`,
  `lines_vertex`, AREA's Add and Subtract): `src/document/measure-geom.ts`.
  Line lookups: `src/sheet/measure-lines.ts`. Marks:
  `src/sheet/measure-overlay.ts`. Tests: `test/measure-geom.test.ts`,
  `test/measure-modes.test.ts`.

## Purge: clean up unused items (2026-11-17, KAL-749)

AutoCAD's PURGE takes out named things a drawing holds that nothing uses.
Plot's version is **Clean up unused items**: type `PURGE`, or open the File
menu. It lists, by kind, with a count and a tick box on each:

- **Blocks** in the job's Template that no Device is.
- **Categories** with no Block left in them.
- **Typicals** no Device, Block or note names ("Type A3" or a live
  `{sheet:typical:A3}` keeps it).
- **Layers** you made with nothing on them on any Page. Hiding or locking a
  Layer on a Page does not count as use.
- **Layer sets** that name only Layers you have since deleted.

Every box starts ticked, except a Typical you made or changed and a Block or
Category linked to the company library. Purge takes the ticked ones out in
one step, so one Undo brings them all back. A job with nothing to take out
says "Nothing to clean up."

It never takes Plot's built-in Layers, Blocks or Categories, a pinned
Typical, or anything the job still names anywhere: each check searches the
whole job for the item's id, so a Device, Schedule, Riser, Keynote, title
block or Template that names it keeps it. It only changes the job, never the
libraries outside it. A Category goes only with its last Block, so keeping a
Block keeps its Category. Agents run `plot job purge <job> [--dry-run]`.
Logic: `src/document/purge.ts`. Dialog: `src/sheet/purge-dialog.ts`. Tests:
`test/purge.test.ts`.

## Text tools, dash presets and Block verbs (2026-11-17, KAL-749)

Small wins from the Open CAD Studio and CADCraft studies.

- **Change case** (AutoCAD's Express `TCASE`). Pick Text boxes or
  Callouts, right-click › Change case › UPPER CASE, lower case, Title Case
  or Sentence case. Typed `TCASE` opens the same four as a dialog. Title
  and Sentence keep codes such as WAP, AFF and IDF in capitals, and leave
  words with figures alone (`10'-0"`, `C-1-01`, `CAT6`), so
  `WAP AT 10'-0" AFF` reads `WAP at 10'-0" AFF`. Title leaves short words
  (at, of, the) small unless they start a line. One undo step for the
  whole pick (`src/document/text-tools.ts`).
- **Number text boxes** (`TCOUNT`). Pick two or more, right-click ›
  Number text boxes…, or type `TCOUNT`. Order: left to right then down,
  top to bottom then right (Renumber's banding, `orderByPosition` in
  `src/document/renumber.ts`), or the order you picked. Start, Step, words
  before and after the number, and the number in place of, in front of or
  behind the text. Start `01` pads to two figures. The dialog shows the
  first three results before you press OK. One undo step.
- **Dash presets.** Dash now offers Hidden, Center, Phantom and Dotted
  beside Solid, Dashed and Dash-dot: AutoCAD's acad.lin patterns at 0.24
  of their size, so a Center line's long dash is 0.3 in of paper
  (`src/document/dash-presets.ts`). Dotted is a 0 dash that the round caps
  draw as dots, on the desk and in the PDF. Lettered lines dash each run.
  `plot shape style --line-dash` takes the same names.
- **Place another** (`ADDSELECTED`) and **Change Block…** on a picked
  Block's right-click menu. Place another arms the drop with that Block,
  as picking it in the Template does. Change Block… is the Properties
  panel's Block list as a dialog, for Blocks of one Category; tags stay
  (`src/sheet/block-swap-ui.ts`).

## Find and replace words (2026-11-17, KAL-749)

AutoCAD's `FIND` dialog with Replace, in Plot's Find box.

- **Open it.** `Ctrl H`, typed `REPLACE`, or the chevron at the left of
  the Find field (`Ctrl F`). A Schedule cell keeps `Ctrl H` for Excel's
  own Find and Replace. A "Replace with" field opens under Find, with
  **Match case**, **Whole word**, **Replace** and **Replace all (7)**.
  Find on its own works as before; the two options show only with Replace.
- **The list** shows each place the words are, the words you can change:
  Text boxes, Callouts, Dimension words, Keynotes and a Device's
  Description, Location, Model, Door and Hardware. Never a Tag. Each row
  shows the words before (found words struck) and after (new words marked).
  A hit on a Layer locked on its Page is dimmed and says so; Replace leaves
  it. One that would leave a box with no words says "Deletes the box".
  Words printed on the plan PDF can't change: a quiet line under the list
  counts them.
- **Replace** (or `Enter` in "Replace with") changes the row you stand on,
  then goes to the next one. **Replace all** (or `Ctrl ↵`) changes every
  unlocked one in one step and says "Replaced 7 in 5 places. Ctrl Z undoes
  it." Right after, `Ctrl Z` in the box undoes it and the list follows.
- With Replace open the box stays up when you click a hit: it goes there
  as Find does, and the box moves to the plan's top right so the hit is in
  view. Model: `src/document/text-replace.ts`; box: `src/sheet/find-ui.ts`,
  `src/sheet/find-replace-ui.ts`, marks `src/sheet/find-replace.ts`.

## Merge Layers, draw order by kind, copy with base point (2026-11-17, KAL-749)

- **Merge Layers** (`LAYMRG`). A Layer's ⋯ menu › Merge into…, or type
  `LAYMRG` (it starts on the Layer of what you picked). Pick the Layer it
  goes into. Every Shape, route and Block on it, on every Page, moves over,
  the Layer is deleted, and saved Layer sets forget it. One undo step.
  Plot's own Layers can take things in but can't be merged away
  (`mergeLayer` in `src/document/layer-actions.ts`,
  `src/sheet/layer-merge.ts`). Deleting a Layer now also sends its routes
  on and drops it from saved sets.
- **Words to front** (`TEXTTOFRONT`) and **Hatches to back**
  (`HATCHTOBACK`), in the right-click Arrange menu, picked or not. Every
  Text box, Callout and Dimension on the Page goes above the other
  Annotations, or every hatch under them, each keeping its own order.
  Shapes on a locked Layer stay put. One undo step each (`orderKindOn` in
  `src/document/edit-arrange.ts`). Plot already paints Text boxes and
  Dimension words over other Annotations on the desk and on paper, so
  Words to front mostly shows on Callout leaders and in exports; Hatches
  to back shows at once.
- **Copy with base point** (`COPYBASE`). Pick, type `COPYBASE`, click the
  base point (snaps work). Ctrl+V then puts that point under the pointer.
  **Paste at point** (`PASTEAT`, or the right-click menu) shows the copy
  on the pointer and drops its base point where you click; with a plain
  copy it holds the copy by its middle. Esc stops either one
  (`src/sheet/copy-base.ts`, `pasteShift` in `src/document/edit-arrange.ts`).
