# Camera view cones (groundwork)

Built 2026-10-01. Isaiah: "I'm not convinced that we need view cones yet ... maybe we can start building the infrastructure. And this doesn't just have to apply to iPro ... You define the camera by its typical, and you can just spin the cone around." This is that groundwork, kept off by default so no drawing changes until someone turns it on.

## What was built

- **Lens data, vendor-neutral.** `src/document/typical-gen/camera-lens.ts` holds one small record per camera model Plot already lists in `CAMERAS` (`camera-catalog.ts`): horizontal angle of view (one value, or wide and tele for a varifocal lens), horizontal pixels, a layout (single lens, separate heads, stitched panorama, fisheye) and the head count. It is keyed the way a typical's camera part names its product (`"Axis P3265-LV"`), so a Verkada and an i-PRO camera with the same optics get the same cone.
- **Camera resolves from its typical.** Device, then its Typical (set on it, or the Block's default), then the camera part in that Typical's wiring (`productId`), then the lens. No new product picker on the Device. `src/document/view-cone-resolve.ts`.
- **Per-Device view settings, all optional, saved in the PLT** as `device.view`: `headingDeg` (compass on the sheet: 0 points up, 90 right, clockwise), `zoomDeg` (an angle inside the lens range; absent means the widest), `purpose` (DORI, default Observe). One action, `setDeviceView`, with a null to clear a setting. Old PLTs load unchanged: no `view` means the defaults, and bad values are dropped on read.
- **Height** comes from the Typical's mount height (`resolveHeights` in `typical-gen/heights.ts`, the camera part's height above the floor). It only turns slant reach into floor reach, `sqrt(d^2 - h^2)`. With no height the cone uses `d`.
- **Pure geometry** in `src/document/view-cone-geometry.ts`, tested in `test/view-cones.test.ts` and `test/view-cones-document.test.ts`.
- **UI**
  - A **View cones** Layer, off on every Sheet by default (the Layer list knows that some Layers start hidden). Turning it on is per Sheet, like every Layer. It holds no items, so it is left out of the Layer pickers in the panels.
  - With the Layer on, every camera on that Sheet whose Typical names a camera with lens data, on a plan with a Drawing Scale, draws a pale fan in the Layer's color (16% fill), over the Underlay and under walls, Shapes and Devices. The Layer's color pill recolors the cones.
  - A picked camera shows one round turn handle on its heading line, at the cone's tip or 96 screen px out when the tip is farther (a 40 ft cone's tip is often off screen). Drag it to turn the camera; Shift snaps to 15°. The whole drag is one undo step.
  - The right panel gets a **View** section on camera Devices: Camera (read only, from the Typical), Heading, Zoom (varifocal only; other lenses show their angle), Purpose, and Reach in feet. Short notes when something is missing: "Give this camera a Typical to see its view.", "Plot has no lens figures for this camera yet.", "Set the plan's scale to see this camera's view." A **Show view cones** button turns the Layer on for that Sheet when it is off.
  - Cones print (`src/document/print-view-cones.ts`) only on Sheets where the Layer is on, in the same place in the stack as on the desk.
  - Chrome follows the existing patterns: the panel's `section` / `row` / `input` / `selectBox` kit, the Rayon 8 px handle look (`.handle`), Layer rows unchanged. No new icons.

## The math

Reach is how far the camera still puts the purpose's pixel density on a target (i-PRO's stencil uses the same rule):

`reach = horizontal pixels / (pixels per meter x 2 x tan(angle / 2))`

- Check, from i-PRO's stencil: WV-S22500-V3L, 3072 px, 33°, 100 px/m gives **51.85 m**, the stencil's `51854.3627mm`. A unit test holds Plot to it.
- A stitched panorama (180° or 360°) spreads its pixels along an arc: `reach = pixels / (density x angle in radians)`.
- A fisheye looks down. At plan distance r its picture holds `(circle px / lens angle) x atan(r / h) / r` px/m around the circle; reach is where that meets the purpose (no height: the h -> 0 limit). For the WV-S4556L at 5 m and 100 px/m this gives 5.8 m against i-PRO's 6.85 m; i-PRO does not publish its fisheye formula, so Plot's is the plainer, shorter answer.
- Floor reach `sqrt(d^2 - h^2)` uses the camera's height above the floor, not above a face, so it is a little short. Easy to change in one place (`floorReachM`).
- A multi-head camera draws one fan per head, spaced evenly around the heading (4 heads at 90°, 2 heads opposite). Real heads are aimed one by one; see "Later".

## DORI table

IEC 62676-4 densities, in one place: `DORI_PURPOSES` in `src/document/view-cone.ts`.

| Purpose | px/m | What it means |
|---|---|---|
| Detect | 25 | A person is there |
| Observe (default) | 62 | What they are doing |
| Recognize | 125 | Someone you know |
| Identify | 250 | Who they are, beyond doubt |

i-PRO's stencil offers seven purposes in px/ft (30 to 210, plus plates and bills); Axis's shapes take a "resolution guide" in px/ft. Plot keeps the four standard ones. Change the numbers there and every cone, the panel and the print follow.

## DORI bands

Added 2026-11-09 (polish plan W1). **A plan with no Walls draws its cones short.** With nothing to stop it a cone runs its whole lens reach (58 ft for Observe) through every wall and past the building; on Cape May PD's first floor at 3/32" the cones were 11 to 18 Viewport inches long and buried the plan. Schneider's plans carry no cones, and System Surveyor leaves the depth to the user (its Boundaries are Plot's Walls), so this is Plot's own rule: while a Sheet has no traced Wall and the camera has no typed Stop at, the cone is drawn no longer than `CONE_DRAW_MOST_IN` (2.5 Viewport inches, 1.1 in on 11 x 17), and a camera that sees more than a half turn round to 0.6 of that (`WIDE_CONE_SHARE`), so a disc covers no more paper than a wedge. The cone then shows aim and angle. Its true reach still reads in the View panel, the Camera Schedule and `plot range`; `ViewCone.drawnM` says how far it is drawn, DORI bands past that are left out, and the View panel says "Drawn to N ft to keep the plan clear. Trace Walls or type Stop at to draw the full reach." Either of those draws the cone to its real length.

Added 2026-11-09 (polish plan item 12; JVSG, IPVM and System Surveyor all draw these zones on the field of view). A **DORI bands** Layer (`layer-dori`), off on every Sheet, with its own box beside Camera views in the plan Sheet card's Show row. It needs Camera views on. With it on, each cone is split where the picture stops holding the density of each purpose stricter than the cone's own: a cone drawn for Observe gets Identify (250 px/m) and Recognize (125 px/m) bands inside it, and its outer edge is Observe. Each purpose has one tone of the cone's color on every cone (`DORI_TONE`: Detect 0.10, Observe 0.16, Recognize 0.26, Identify 0.38 of the color over the paper), so the cone steps darker toward the camera and a set with cones drawn for different purposes still reads one way. The distances are the same `floorReachM` figures as Reach, from the camera's own lens, view angle and mount height, and bands stop at drawn Walls and a typed Stop at like the cone. A band out of reach from the mount height, or past where the cone stops, is not drawn. They print as their own PDF layer. The View panel's Reach tooltip lists all four distances. While any plan in the set draws the bands, the Legend keys them under the Symbols: "Camera View (IEC 62676-4)", a swatch at each zone's tone and its density ("Identify, 250 px/m (76 px/ft)"), strictest first, only the zones some cone on those plans has.

## Lens data and sources

37 of the 38 cameras in `CAMERAS` have lens data. One is blank on purpose: **Axis F1035-E** (fisheye sensor unit) has a published lens angle (194°) but no published image-circle size, and Plot does not guess.

Policy: the maker's own spec page or datasheet first; a reseller copy of the datasheet only where the maker's page did not load. Verkada publishes two angles, before and after lens distortion correction (LDC); Plot keeps the lens angle (before LDC), the number other makers print. i-PRO figures are 16:9 mode and agree with i-PRO's Visio stencil.

| Model | Angle (°) | H px | Layout | Source |
|---|---|---|---|---|
| Axis P3265-LV | 100 to 36 | 1920 | single | axis.com/products/axis-p3265-lv |
| Axis P3265-LVE | 100 to 36 | 1920 | single (9 mm lens; the 22 mm variant is 35 to 15) | axis.com/products/axis-p3265-lve |
| Axis P3245-LV | 100 to 36 | 1920 | single | axis.com/products/axis-p3245-lv |
| Axis P3245-V | 100 to 36 | 1920 | single | axis.com/products/axis-p3245-v |
| Axis P3245-LVE | 100 to 36 | 1920 | single (9 mm lens) | axis.com/products/axis-p3245-lve |
| Axis P3247-LVE | 104 to 40 | 2592 | single | axis.com/products/axis-p3247-lve |
| Axis M3045-V | 106 | 1920 | single | axis.com/products/axis-m3045-v |
| Axis M3065-V | 102 | 1920 | single | axis.com/products/axis-m3065-v |
| Axis M3075-V | 102 | 1920 | single | axis.com/products/axis-m3075-v |
| Axis M3068-P | 185 fisheye | 2880 circle | fisheye | axis.com/products/axis-m3068-p |
| Axis P3807-PVE | 180 | 4320 | panorama | axis.com/products/axis-p3807-pve |
| Axis P3827-PVE | 180 | 3712 | panorama | axis.com/products/axis-p3827-pve |
| Axis P3727-PLE | 96 to 49 a head | 1920 | heads, 4 (KAL-612 fixes 173: each head aims on its own, so a corner camera faces away from the walls) | Axis datasheet T10165527 |
| Axis M3086-V | 130 | 2688 | single | Axis datasheet T10180096 |
| Axis P3277-LV, P3287-LVE | 104 to 34 | 2592 | single | Axis datasheets T10214441, T10214434 |
| Axis P3748-PLVE | 103 to 41 a head | 3840 | heads, 4 | Axis datasheet T10209475 |
| Axis P4707-PLVE | 98 to 36 a head | 2592 | heads, 2 | Axis datasheet T10178522 |
| Axis Q1808-LE | 90 to 21 | 3712 | single | Axis datasheet T10193975 |
| Axis Q4809-PVE | 180 | 10240 | panorama, 4 sensors | Axis datasheet T10197090 |
| Axis P3818-PVE | 180 | 5120 | panorama, 3 sensors | Axis datasheet T10162909 |
| Axis P4705-PLVE | 180 | 1920 | panorama (two sensors, one stitched view) | axis.com/products/axis-p4705-plve |
| Axis P1445-LE | 110 to 38 | 1920 | single | axis.com/products/axis-p1445-le |
| Axis Q8414-LVS | 105 to 49 | 1280 | single | axis.com/products/axis-q8414-lvs |
| Axis F2105-RE | 108 | 1920 | single | axis.com/products/axis-f2105-re-standard-sensor |
| Axis FA1105 | 111 | 1920 | single | axis.com/products/axis-fa1105-sensor-unit |
| Axis F1035-E | blank | | | image circle not published |
| Verkada CD43 | 101 | 2688 | single | Verkada datasheet as listed by SHI (verkada.com/security-cameras/dome/cd43 shows 84° after LDC) |
| Verkada CD63-E | 109 to 49 | 3840 | single | verkada.com/security-cameras/dome/cd63-e |
| Verkada CM42 | 95 | 2592 | single | verkada.com/security-cameras/mini/cm42 |
| Verkada CM42-S | 99 | 2592 | single | verkada.com/security-cameras/mini/cm42-s |
| Verkada CF83-E | 180 fisheye | 3520 circle | fisheye | verkada.com/security-cameras/fisheye/cf83-e |
| Verkada CB53-E | 109 to 38 | 2688 | single | verkada.com/security-cameras/bullet/cb53-e |
| Verkada CH53-E | 105 to 39 per head | 2592 | 4 heads | verkada.com/security-cameras/multisensor/ch53-e |
| Verkada CY53-E | 103 to 40 per head | 2592 | 2 heads | verkada.com/security-cameras/multisensor/cy53-e |
| Verkada CP63-E | 64 to 2 | 3840 | single (PTZ: the cone shows the lens at its current zoom; pan is the heading) | CP63-E datasheet p.2, docs.verkada.com/docs/video-security-cp63-e-datasheet.pdf |
| Verkada CB63-TE | 48 to 13 | 3840 | single (telephoto bullet for LPR) | CB63-TE datasheet p.2, docs.verkada.com/docs/video-security-cb63-te-datasheet.pdf |
| i-PRO WV-S22500-V3L | 105 to 33 | 3072 | single | i-pro.com WV-S22500-V3L datasheet; i-PRO Visio stencil |
| i-PRO WV-S25500-V3LN | 103 to 33 | 3072 | single | i-pro.com/products_and_solutions/en/surveillance/products/wv-s25500-v3ln |
| i-PRO WV-S35402-F2L | 121 | 2688 | single | i-pro.com .../wv-s35402-f2l |
| i-PRO WV-S15500-V3LN | 106 to 34 | 3072 | single | i-pro.com .../wv-s15500-v3ln |
| i-PRO WV-S4556L | 186 fisheye | 2192 circle | fisheye | i-pro.com .../wv-s4556l |
| i-PRO WV-S8544L | 100 to 43 per head | 2688 | 4 heads | i-pro.com .../wv-s8544l |
| Hanwha XND-C6083RV | 119.5 to 27.9 | 1920 | single | Hanwha datasheet (reseller copies: SHI, panacompu.com PDF) |
| Hanwha PNM-9080VQ | 119.5 to 27.9 per head | 1920 | 4 heads | hanwhavision.com product page (4 x 2.8 to 12 mm, 4 x 1920 x 1080); angles from the datasheet as listed by networkcamerastore.com |
| Hanwha PNM-7000VD | 50.4 per head | 1920 | 2 heads | the head angle depends on the lens module; Schneider's typical fits the 6 mm SLA-2M6000D (Hanwha lens spec, 50.4° H) |

Worth a second look before anyone relies on them: the two Hanwha rows taken from reseller copies, Verkada CD43 (reseller copy), and the three Axis panoramas, where Axis states the total angle only.

## i-PRO vs Axis vs Plot

Axis Coverage Shapes for Visio 1.4.21 (US units, downloaded to the session scratchpad, not the repo) was read alongside i-PRO's stencil (`docs/reference/products/i-pro-visio.md`). Axis discontinued the shapes; support ended 2024-12-15 and Axis points to AXIS Site Designer. What the package shows: 12 stencils by camera family, a sample drawing, and a user manual. The shape data rows sit in compressed Visio cells that libvisio does not expose, so Axis's per-model lens rows could not be pulled; Plot's Axis rows come from axis.com instead. The stencils do list most of the Schneider Axis models (P3265-LV, P3265-LVE 9 mm and 22 mm, P3727-PLE, P3807-PVE, P4705-PLVE, Q8414-LVS, F2105-RE, F1035-E, FA1105); M3068-P was dropped in 1.4.21.

| | i-PRO Visio | Axis Coverage Shapes | Plot |
|---|---|---|---|
| Cone shape | Fan from the lens, arc at reach | Trapezoid: near edge cut by the blind spot under the camera, straight far edge | Fan from the camera, arc at floor reach |
| What sets the length | Purpose (px/m), angle, aspect | You drag the far edge; the shape reports the density you get there | Purpose (DORI px/m), zoom angle, mount height |
| Uses height | Fisheye and multi-sensor only | Yes, with tilt ("Tilt: 29.2 deg down") | Yes when the Typical has it; works without |
| Tilt | No | Yes, computed from where you drag | No (later) |
| Bands | One fan | One shape, labeled with the minimum px/ft at the far edge against a "Res. guide" px/ft | One fan per purpose |
| Turning | Rotate the Visio shape | Yellow handles on the shape | Round handle on the heading line; Shift 15° |
| Zoom | Typed angle | Yellow handle sets width | Typed angle, held to the lens range |
| Lens data | Per master, hidden rows | Per master, hidden rows | Per model, one vendor-neutral table, keyed by the Typical's camera |
| Labels | Debug dump on the plan | "Horiz. FoV = 72 deg, Min res. 76 px/foot, Res. guide 40 px/foot, Tilt 29.2 deg down" | Panel only: Camera, Heading, Zoom, Purpose, Reach |
| Off switch | Right-click "Show FoV" | Right-click "Show FOV" | View cones Layer, per Sheet, off by default |

What Plot took: i-PRO's density formula (checked to the millimeter) and its "pick a purpose" model, which is one setting instead of Axis's drag-then-read loop. What Axis does better and Plot could take later: the blind spot under a high camera (Axis cuts the near edge) and tilt.

**Bands, for Isaiah to decide.** Axis does not draw several DORI bands in one shape; it draws one shape and labels the density at its far edge. Plot could draw all four DORI arcs inside one cone (Identify nearest, Detect farthest) with no extra setting, since the geometry already computes reach per density. That reads at a glance and drops the Purpose field, but four arcs per camera is busy on a dense plan and on paper. Recommendation: keep one Purpose per camera now, and try bands as a Sheet option once Isaiah has used the cones on a real job. Not built.

## Later

- **Walls blocking the view.** Clip each fan against the Sheet's walls (`walls.ts`, a 2D visibility polygon). Walls already exist as data, so this is geometry, not new input.
- **Vertical view and tilt.** The blind spot under the camera, the near edge, and tilt, as Axis draws them. Needs the vertical angle per lens and a tilt per Device.
- **Multi-sensor layouts.** Aim each head on its own (CH53-E, WV-S8544L, PNM-9080VQ, PNM-7000VD) instead of even spacing; per-head angle for Axis's panoramas.
- **Height override.** Use the Device's typed Mount height when it parses, before the Typical's.
- **Target height.** Measure floor reach to a face height, not the floor.
- **Bands** (above), a Reach column on the Camera Schedule, and a count by model.
- **Phone card.** The phone's Device card does not show the View fields yet.

Added 2026-11-09 (look pass 2, item 5). **Cone colors.** EDC's System Surveyor surveys (YMCA Camp Mason `layout.pdf`, Maria Varisco `cameras-233-243-woodside-18-heller.pdf`) color a cone by its camera model and give each sensor of a multi-lens camera its own color (green, blue, yellow, purple), so overlapping views tell apart. Plot does the same while the View cones Layer keeps its own color (`view-cone-colors.ts`): the job's first model, by name, draws in the Layer's color, each further model takes the next of six, and a multi-head camera's heads take the four head colors. Once he picks a color for the Layer, every cone is that color. Cones stop at the Viewport frame on the desk and in the Issue.

## A camera with no model

An existing camera the job does not buy has no Typical, so no lens. A Device of a camera Block with no camera part can still be aimed: `plot device view <job> C-1-12 --heading 210 --reach 10`, or the Device card's View section. Its cone draws with a stand-in lens, 90° across, and only once it is aimed. The Camera Schedule and storage tables print no lens figures for it (`aimOptics` in `src/document/view-cone-resolve.ts`).
