# Plot workflow map: one EDC job from start to issue

Walked on 2026-10-02 by the workflow session (branch `plot-v4/workflow-ux`), in the app, with a throwaway jobs folder. Screenshots: `docs/ui/build-v4/workflow-ux/shots/`.

Each step is marked:

- **Works**: you can do it today without help.
- **Rough**: you can do it, but something slows you down or confuses you.
- **Missing**: Plot can't do it yet.

## Short version

- The core loop works end to end: new job, place the architect PDF, take its scale, drop cameras and doors, give a door a Typical, see the schedules fill, and issue one Arch D PDF with the detail sheet built for you.
- What is missing is the front and back of a Schneider-grade set: cover, legend, drawing list, risers, wall fields, panel layouts. Other sessions own those.
- The rough spots are small: typing the same title-block lines on every sheet, a Typical picker with nothing in it, and Issue letting a set go out with plans that print NTS. This session fixed those (see the step notes).

## Which features which jobs use

From the ClickUp survey of about 370 EDC jobs (`docs/reference/edc-project-types*.md`).

| How often | Feature | Why |
|---|---|---|
| Every job | New job, floor plan PDF, Drawing Scale, Devices from the Stencil, tags, title block, Issue | Every design is a floor plan with devices on it |
| Every job | Camera or Door Schedule | 44 % of jobs are cameras, 32 % doors; most have both |
| Every job | Patching Schedule | Every camera, reader controller, speaker, AP and intercom is one Cat6 home run |
| Most jobs | Typicals and detail sheets | Doors always need one; cameras when the mount is not plain |
| Most jobs | Cables on Devices | The split bubble (name, cable, typical) is what the installer reads |
| Most jobs | Notes and Markers | "Field verify", "by others", "reuse existing wire" |
| Some jobs | More than one floor plan Sheet, Duplicate Sheet | Schools with two floors, district programs with many buildings |
| Some jobs | Revisions | Rev A, Rev B after GC comments |
| Most jobs | Riser | Jobs with more than one closet, or one closet with Devices placed (riser decision 1, widened Nov 3 from the ClickUp rebuilds: a Schneider set draws the riser even for one closet) |
| Some jobs | Wall fields and rack elevations | Only when EDC installs or coordinates the rack or wall |
| Rare | Panel layouts | LENS and i-PRO builds; Verkada panels are simple |
| Rare | Site plan over an aerial picture | Parks, DPW yards, water plants with pole cameras |
| Rare | Walls, Zones, furniture | Mostly to name rooms when the PDF has no room text |

## What Schneider changes job to job, and what stays

From his four sets (SE-011 Rock Center, 550 Madison, Columbia Site O, Galaxy). Detail in `docs/reference/schneider/study/`.

**Stays the same in every set:**

- The title block: vertical strip, revision table, company block, same on every sheet.
- The section letters: A front, B plans, C risers, G wall fields, H panels, I schedules, J terminations, K intercom, L doors, M misc, N camera schedule, O camera details.
- The legend layout: symbols, abbreviations with the tag grammar box, cable types table.
- The typical layout: bold title "Door Type A1 Layout and Wiring", elevation, keyed parts list, door operation text, wiring diagram with cable codes.
- The cable letter scheme: A data, C to F power, G buses, L door, N fiber.

**Changes per job:**

- Which sections exist. D, H and T come and go. Front sheets run three or four.
- Sheet count (68 to 158 pages) and how many typicals (12 to 24 door types).
- Plan scale (1/16" on most, 3/64" on Galaxy) and enlarged closet plans.
- The tag grammar (`XX-YY-ZZ`, `X-YY-ZZ`, `XXX-RYY-ZZ`).
- What a cable code means: A1 is Cat 6 on one job and Cat 6A on the next.
- Legend size (14 to 39 symbols): only the symbols the job uses.

**What this means for Plot:** keep the fixed parts fixed and built in (title block, letters, legend layout, typical layout). Make the changing parts per job and generated from the Devices (which sections, legend rows, cable meanings, tag grammar, sheet count).

## How EDC draws today, and the path to Schneider grade

**Today** (ClickUp): one Visio file per job plus a design PDF. Floor plans with devices, a headend per IDF, door IDs, coverage. Excel calculators make the bill of materials. A door schedule in Excel for the GC. Revisions lettered. As-built cable numbers, patching schedules and risers are usually missing.

**Edge cases from the survey** that the workflow must handle:

- One-door add-ons: one sheet, one typical, no riser. Plot must not force a big set.
- District programs: 80 to 120 doors per school, many buildings. Duplicate Sheet and the schedules carry this.
- Pole cameras on a site plan over a Google Earth picture: the plan is an image with no scale, so it prints NTS on purpose.
- Renovations where the closet is unknown: wall field says "Existing conditions, field verify".
- Cable by others: the typical marks parts "By others".
- Option sets (good, better, best): today that is three Visio files. In Plot it is two or three PLTs in one job folder, which works.

**The path, in order:**

1. **Now.** Floor plans with tags, Typicals on every door and odd camera, the Camera, Door and Patching Schedules. This alone beats today's Visio set: installers get details and patching they never had.
2. **Next.** The front of the set (cover, legend with cable table, drawing list) and set-wide revisions, so every PDF reads as one set.
3. **Then.** Closets on the Project, the riser built from Devices, and wall fields and racks from the Patching Schedule.
4. **Last.** Panel layouts for LENS and i-PRO, terminations sheets (Schneider's J), and as-builts with real cable numbers.

## The walk, step by step

The job: a middle school, cameras and doors, one floor to start.

### 1. New job — Works

- **How:** New Project. Type the job folder (it lists existing folders) and, if you want, a Project name. Plot makes the folder, the `.plt` and its first Sheet, B01.
- **Checked:** empty name says what to type; `/`, `:` and Windows device names are refused in plain words. A second PLT in the same job folder (an option set) works and both show on the Projects page.
- **Rough, left:** the jobs folder can't be seen or changed in the app. The Open dialog calls files "PLT" while the Projects page calls them "Projects".

### 2. Floor plans — Works

- **How:** drop a PDF or picture on the empty Viewport, or click Place floor plan. A multi-page PDF asks which page.
- **Checked:** Plot reads the plan's own scale note and offers the largest standard scale that fits ("Place at 3/16" = 1'-0""), or Fit the page.
- **Fixed:** the empty-plan card said "or use Place ▸ Place floor plan" next to a button that already says it. Now: "Drop a floor-plan PDF or picture here, or pick one."
- **Owner:** the floor plans session.

### 3. Drawing Scale — Rough

- **How:** taken from the plan on placing, or Calibrate Drawing Scale (click two points, type the real length).
- **Rough:** you can't pick a standard scale from a list, type one, or set NTS on purpose. "Fit the page" leaves the Sheet with no scale and nothing tells you at Issue.
- **Fixed:** Issue now warns "B01 has a floor plan but no Drawing Scale, so it prints NTS." with Show me.

### 4. Devices — Works

- **How:** click a Block in the Stencil, click the plan. Tags number themselves (`C-1-01`). Locations fill from the room names in the PDF.
- **Rough, left:** you can't make or edit a Category, Series or tag grammar in the app, so Schneider's per-job tag grammars can't be set. Waiting on the Visio stencil grilling (KAL-496).
- **Fixed:** Issue now lists Unplaced Devices ("2 Devices are Unplaced, so no plan shows them: …"), which used to go out silently.

### 5. Typicals — Works, one dead end fixed

- **How:** Typicals panel, open EDC library, Add. Then pick it on the Device under Typical and cable. Plot builds the detail Sheet (L01 for doors, O01 for cameras) and fills the cable code.
- **Fixed:** a new job has no Typicals, so the Device's Typical picker offered only "blank", "TBD" and "Blank" with no way forward. It now says "No Typicals in this job yet. Add them in the Typicals panel."
- **Fixed:** "Use default" ran off the right edge of the panel. It now wraps under "Set by hand".
- **Fixed:** the empty Typicals list said "make a new one with +" but the button says Add.
- **Rough, left:** 5 of 10 EDC library typicals still fail their audit (`docs/ui/build-v3/typical-gen/audit/edc-library-reaudit.md`).

### 6. Cables — Rough

- **How:** the Cable field on a Device, or the Typical's default. Cable Types live in the Typicals panel.
- **Rough:** the Cable Types table never prints. Schneider prints it on the Legend. That waits on the front-of-set work.
- **Rough:** the hint "A1, L,D1, (2)E1, --, TBD" is code, not words.

### 7. Schedules — Works

- **How:** Schedules panel: Camera, Door, Patching. Edit like Excel, paste from Excel, import or export `.xlsx`, Put on sheet.
- **Rough, left:** Export only downloads through the browser, so the file lands in Downloads, not the job folder. F11 also means full screen in the browser.
- **Owner:** the schedules session.

### 8. Risers — Missing

- Section C exists as an empty slot. Adding a Sheet there gives a plain plan Sheet.
- **Owner:** the risers session, after Closets exist on the Project (riser decision 3).

### 9. Wall fields, racks, panel layouts — Missing

- Racks exist only as typicals U1 and U2. Sections G and H have no titles and no generator.
- **Owner:** the wall fields and panel layouts sessions.

### 10. Title block and revisions — Rough, mostly fixed

- **How:** double-click the title block. Fields: Systems, Project, Site, Address, Title, company lines. Revisions: Add revision, up to 5.
- **Fixed:** every new Sheet started with a blank Systems Description, Site and Address, so on a 12-sheet set you typed them 12 times. New Sheets, detail Sheets and Patching Sheets now copy them from the first Sheet that has them.
- **Fixed:** Issue now warns when Systems Description is blank on any Sheet, with Show me.
- **Rough, left:** editing Site on one Sheet does not change the others. Revisions are per Sheet; the front-of-set decision says they belong to the set.

### 11. Issue — Works

- **How:** Issue (Ctrl P). Whole set or a page range. One Arch D PDF, saved next to the `.plt` and downloaded.
- **Checked:** the PDF opens and holds the plan and the generated door detail.
- **Rough, left:** every Issue overwrites the same `<job>.pdf`, even a page range, with no revision in the name. Issue does not record a revision.

## How the other sessions fit

| Session | Where it lands in the walk |
|---|---|
| Cover pages | Before step 2: A01 to A03 made with the job; legend fills from placed Blocks and the Cable Types |
| Floor plans | Step 2 and 3 |
| Model linking | Steps 4 to 9: one Device, the same on plan, schedule, riser, wall field |
| Schedules | Step 7 |
| Risers | Step 8 |
| Wall fields, panel layouts | Step 9 |
| Agent API | Any step: lets an agent do the clicks above |
