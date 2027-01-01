# i-PRO Visio shapes: what they hold, and what Plot should take

Read 2026-10-01 from https://i-pro.com/products_and_solutions/us-en/surveillance/learning-and-support/tools/visio. Isaiah's ask: "Not only do we get iPro stencils, but look at how they're using them. Look at the metadata that they have."

## Short answer

- The stencil is a **coverage planner**, not a product catalog. Each camera shape carries optics data (resolution, horizontal angle of view and its zoom range, aspect ratio, purpose of use) and draws a **field-of-view fan sized from that data**. It carries no power, PoE class, weight, mount or IP rating.
- The fan length is not a guess. It is **how far the camera still gets the pixel density the job needs**: `distance = horizontal pixels / (pixels per metre × 2 × tan(angle ÷ 2))`. Pick "Recognize someone, 100 px/m" and the fan shows where that holds.
- One "Report" shape counts cameras by model, per page or for all pages. That is the whole reporting story.
- Art is **plan view only**, at true size. Domes, fisheyes and multi-sensors are plain circles. Bullets and box cameras are real outlines lifted from i-PRO's DWG files. There are no front or side views, so nothing here helps Plot's typicals.
- **Top three for Plot:** (1) a camera coverage fan on the plan, driven by angle, distance and heading on the Device; (2) a per-product optics record (resolution and angle range) so the fan and the Camera Schedule fill from the model; (3) a count-by-model Key or Schedule footer, which is the i-PRO report done properly.

## Files

All three are on the page, the same in every region. Saved outside the repo in this session's scratchpad (`ipro-visio/`):

| File | What | Size |
|---|---|---|
| `iPRO_NW_camera_Shapes_Metric_V22.vss` | The stencil. Visio 2003-2010 binary `.vss`, not `.vssx`. Version 22, 2022-04-20. Author a Panasonic engineer. Metric only. Has VBA macros | 8.5 MB |
| `visio-user-guide.pdf` | "i-PRO Visio Shape User Guide" ver 2.1, Dec 2016, 22 pages | 1.6 MB |
| `supported-list.pdf` | "Visio Shape Supported Products", April 2022, 166 models | 0.4 MB |

There is no sample drawing. The guide's screenshots are the only examples.

How it was opened: the `.vss` is binary, not a zip, so `libvisio` (`vss2raw`, `vss2xhtml`) gave the masters, geometry, text and SVG. Shape Data rows, labels and formula fragments came from a small Python reader that walks the Visio pointer tree and decompresses each stream. The VBA came out with `olevba`. Scripts sit in `ipro-visio/work/`.

## Masters

164 masters: 162 cameras and two report shapes. One master per model. The models are mostly the 2016 to 2022 lineup (WV-S/X/U 1xxx, 2xxx, 4xxx, 6xxx, 8xxx, plus older WV-SF/SP/SW).

| Group | Masters | Example | Plan art |
|---|---|---|---|
| Fixed dome, outdoor box/bullet (varifocal) | 104 | WV-S22500-V3L/G, WV-S15500-V3LN/K | Dome: a circle at true diameter. Bullet: a DWG outline |
| PTZ | 18 | WV-X6531N, WV-S6131 | Circle, plus a pale PTZ coverage disc |
| 360° fisheye | 18 | WV-S4556L/LM | Circle |
| Indoor box with C-mount lens | 12 | WV-SPN631, WV-S1132 | DWG outline |
| Multi-sensor (4 or 3 heads) | 10 | WV-S8544L/G | Circle with four blue fans |
| Report, Report (Page all) | 2 | | Text box |

Views: **one, the plan (top) view**. Each master is drawn at 1:100 on a metric page, so the outline is the camera's real footprint. Measured from the art: WV-S22500-V3L 129 mm (published Ø 129.5), WV-S25500-V3LN 151 to 154 mm (published Ø 154), WV-S4556L 150 mm (published Ø 154 with plate). WV-S8544L is drawn 230 mm, but the current model is published Ø 300 mm, so that art is from the older body. WV-S15500-V3LN is drawn 262 × 74 mm against a published 383 mm length, so it is the body without the full hood, or an older drawing.

Line work came in from DWG: layer and colour cells named `DWGEntityColorOverrideLayer`, entity names `LWPOLYLINE`, `SPLINE`, `CIRCLE`. One master (WV-F71300-F3) uses a PNG instead of lines.

Layers: each master has one Visio layer group for the body, filled white. The fan is not on its own layer; it is switched by a right-click action instead.

Connection points: **none**. Cables are not part of this stencil.

## Shape Data on a camera

Every camera master carries the same core rows. Labels are i-PRO's (typos kept). "Formula" means Visio computes the value; the user does not type it.

| Row (cell name) | Label in the dialog | Type and values | Formula? |
|---|---|---|---|
| `Prop.Camera_name` | Camera name | Text, e.g. `WV-S22500-V3L/G` | No |
| `User.MakerCode` | (hidden) | `Panasonic`. The report macro uses it to tell i-PRO shapes from others | No |
| The biggest resolution | The biggest resolution | Fixed list, horizontal pixels, e.g. `3072`, `1920;2048` (16:9 and 4:3) | No |
| `Prop.Aspect_Ratio` | Camera aspect ratio | List `16:9;4:3` | No |
| Horizontal angle of view | Horizontal angle of view | Number in degrees. Prompt shows the legal range, e.g. "Input range (16:9): from 33.0-deg to 105.0-deg" | Default is the tele end |
| `Prop.Horizontal_angle16_9Min_Ang` / `Max_Ang`, `..._Min_Dis` / `Max_Dis`, and the same for 4:3 | (hidden) | The zoom range of the lens and the distances at each end | Yes |
| `Prop.Purpose_of_use` | Purpose of use | List of seven targets, each with a pixel density (below) | No |
| `User.Distance_16_9`, `User.Distance_4_3` | (hidden) | Fan length for each aspect | Yes |
| Distance (automated calc) | Distance Type(mm) / Distance Type(ft) | Read-only, e.g. `51854.3627mm`, `170.13 ft` | Yes |
| Camera symbol scale | Camera symbol scale | List `50%;100%;200%;300%;400%;500%;1000%` | No |
| `Prop.Color` | Color | List `red;blue;orange;green;violet;yellow;light blue;pink` (fan colour) | No |

Extra rows by type:

- **Indoor box (C-mount):** `Prop.Lens_focal_length` (mm, typed), `Prop.The_level_sensor_size` (hidden sensor width). The angle is computed: `angle = 2 × atan(sensor width / (2 × focal length))`. WV-SPN631 at 8 mm gives 36.65°.
- **Fisheye:** `Prop.Installed_height` (m, default 5.00), `User.Max_Height` (e.g. 6.7 m, the highest mount that still meets the purpose). Prompt: "When watching a target in specified size, there might be limitation with the installed hight." Only three purposes offered.
- **PTZ:** same rows as a dome, plus a "Show PTZ Coverage" action that draws a second, paler disc.
- **Multi-sensor:** each head has its own row set, numbered 1 to 4 (`Prop.Color2..4`, `Prop.Purpose_of_use2..4`, "Horisontal angle of view(1..4)", "Installed height(1..4)"), plus a "Camera data select" list and "Camera Angle Reset(1..4)". Yellow handles (`Controls.X5..X8`) aim each head.

Purpose of use list (pixels per metre / pixels per foot), the heart of the stencil:

| Purpose | px/m | px/ft |
|---|---|---|
| Human: recognize someone | 100 | 30 |
| Human: recognize only a known person | 150 | 50 |
| Human: recognize | 300 | 100 |
| Human: identify a face by system | 630 | 210 |
| Number plate: recognize by eye | 150 | 50 |
| ANPR/LPR | 240 | 80 |
| Bill: recognize by eye | 400 | 130 |

**No product facts beyond optics.** No PoE class, watts, weight, size field, mount, bracket, IP or IK rating, lens part number, price, or description.

## The field-of-view fan

- A red fan at 25% opacity (multi-sensor heads are blue), drawn from the lens point. Its arc is the "Distance" above; its spread is the horizontal angle.
- `distance = horizontal pixels / (px per metre × 2 × tan(angle ÷ 2))`. Check: WV-S22500-V3L, 3072 px, 33°, 100 px/m → 30.72 m wide ÷ (2 × tan 16.5°) = **51.85 m**, which is exactly the stencil's `51854.3627mm`. The same camera opened to 103° only reaches 12.2 m.
- Change angle, aspect or purpose in Shape Data and the fan redraws. Rotate the shape to aim it. There are no handles on the fan itself for a single-head camera; the angle is typed. A yellow handle moves the text block.
- Fisheye: the fan is a full circle, sized from the installed height and purpose (WV-S4556L at 5 m, 100 px/m: distance 6.85 m).
- Right-click toggles: Show Text, Show FoV Visualization, Show PTZ Coverage, Edit Shape Data.
- Plan label: a text block next to the camera, built from the data, for example:
  `Camera Name = WV-S22500-V3L/G`, `Distance = 51854.3627mm`, `Aspect Raito = 16:9`, `The biggest resolution = 3072`, `Horizon angle of view = 33.00deg`, `Camera symbol scale = 100%`.

Previews: `ipro-visio/svg/*_fov.png`.

## The report

VBA module "Panasonic Camera Report" (`Main`, `PageData`, `CameraData`, `AppUtil`). Drop the Report shape and it walks the page (or all pages), keeps shapes whose `User.MakerCode` is `Panasonic`, groups by `Prop.Camera_name`, and writes text: file name, then per page `1.WV-S22500-V3L/G   4`. Right-click Update re-runs it. Copy the text into Word or Excel. No legend, no symbol key, no FOV table, no bill of materials beyond the count.

## What Plot stores today

| Fact | i-PRO Visio | Plot |
|---|---|---|
| Model on the placed camera | `Prop.Camera_name`, fixed per master | `Device.fields.model`, free text (`src/document/device.ts`), shown on the Camera Schedule |
| Mount height | Fisheye and multi-sensor only, drives the fan | `Device.fields.mountHeight`, free text, no math |
| Heading (which way it looks) | Shape rotation | **None.** A placed Device has x, y, width, height; no rotation |
| Resolution, angle range, aspect | Per master | **None** |
| Purpose / pixel density | Per shape, seven choices | **None** |
| Coverage drawing | Fan, coloured, toggled | **None** |
| Size, form, power, exterior | Size only, as art | `CAMERAS` in `src/document/typical-gen/camera-catalog.ts`: size, form (dome, bullet, fisheye...), PoE class and watts, exterior. Six i-PRO cameras and five i-PRO mounts |
| Art | Plan footprint only | Elevation art drawn from published sizes (`camera-shape-set.ts`) for typicals. No i-PRO entry in `PRODUCT_STENCILS` / `PRODUCT_MODELS`. Plan symbols are Blocks at annotation size, not true size |
| Patch, cable, typical | None | Patch fields, Cable and Typical links on every Device |
| Counts by model | Report shape (text) | Not built. The Schedule lists rows, it does not total them |

Plot is already ahead on everything that is not optics: tags, schedules, patching, power, typicals. What it lacks is the camera's view.

## Recommendations, ranked for EDC's drawings

### 1. Coverage fan on the plan (highest value)

Customers and GCs ask "what does this camera see?" A fan answers it on the sheet, and it catches bad layouts before the bid.

- **Device:** add an optional `view` on camera Devices: `headingDeg`, `angleDeg`, `reachFt` (and a `purpose` that sets reach). Needs a heading on the Device first; today only Shapes rotate (`src/document/edit-transform.ts`).
- **Draw:** a fan (or full circle for fisheye) as a pale fill under the symbol in the Viewport renderer, at true scale (it follows the Drawing Scale, unlike the symbol). Put it on its own Layer, "Camera coverage", so a sheet can hide it for the issued set. i-PRO's right-click toggle becomes the Layer toggle.
- **Edit:** two handles on the fan, one at the tip for reach and heading, one on the edge for angle. i-PRO types the angle; Rayon-style handles are better. Shift-snap the heading to 15°.
- Size: **medium**, about 3 to 5 days. Rotation on Device is the bulk of it.

### 2. Optics on the product, not typed per job

- **Product:** add `optics` to the camera `Product` in `camera-catalog.ts` (or to `StencilModel` when i-PRO joins `PRODUCT_MODELS`): `hPixels`, `angleDeg: [wide, tele]`, `aspect`, and for fisheyes a `maxHeightFt`. Pull from i-PRO datasheets; the Visio file gives a check set for the five Plot models it covers: WV-S22500-V3L 3072 px, 33 to 105°; WV-S25500-V3LN 3072 px, 33 to 103°; WV-S15500-V3LN 3072 px, 34 to 106°; WV-S8544L 4 heads, 40 to 100°; WV-S4556L fisheye. WV-S35402-F2L and WV-X66300-Z3S are not in the stencil.
- **Purpose list:** copy i-PRO's seven targets in px/ft (30, 50, 100, 210, 50, 80, 130). These are DORI-style industry numbers, safe to reuse as facts. Then reach = `hPixels / (pxPerFt × 2 × tan(angle/2))`, shown in feet.
- **Schedules:** add optional Camera Schedule columns: Lens angle, Purpose, Reach (ft). Model already exists; when Model matches a catalog product, fill the rest. Same for the Excel round trip by tag.
- Size: **small to medium**, 2 to 3 days with datasheet entry for EDC's stocked models.

### 3. Count by model (cheap win)

- i-PRO's report is just model plus count. Plot can do it better from `Device.fields.model`: a "Quantity" footer on the Camera Schedule, or a column on the future Key Sheet ("WV-S22500-V3L, Indoor Dome, 12"). Per Sheet and whole Project, as i-PRO does.
- Plug into `src/document/schedule.ts` (group rows by model) and the Key when it becomes a Sheet.
- Size: **small**, about 1 day.

### 4. Auto-labels (low)

i-PRO's label is a debug dump ("Aspect Raito = 16:9"). Plot's Tag and split bubble are already the better pattern. The one idea worth taking: an optional second line under the tag with lens angle or reach, off by default, from the same `view` data. Size: **small** once #1 exists.

### 5. Stencil art (lowest; skip for now)

- Only plan footprints. Domes, fisheyes, PTZ and multi-sensors are plain circles at true diameter, which Plot can draw from the published size in one line. The bullet and box outlines are real DWG line work, but Plot's plan symbols are annotation-size Blocks, not true-size footprints, and Plot's typicals need front and side views this file does not have.
- Two sizes disagree with today's datasheets (WV-S8544L drawn 230 mm vs Ø 300 mm; WV-S15500 drawn 262 mm long vs 383 mm), so the art is older than the models.
- Licence: the file carries no licence text, so i-PRO's site terms apply: no duplication or modification "without the authorization of the Author". Same rule as `stencils.md`. Not for shipping in Plot.
- Size if wanted later: **small** (an i-PRO folder in `PRODUCT_STENCILS` with a `plan` view), after written leave from EDC's i-PRO rep.

## SVGs pulled for comparison

In the scratchpad, `ipro-visio/svg/`, not in the repo: `WV-S22500-V3L_G`, `WV-S2550-V3LN` (the master for WV-S25500-V3LN, misnamed in the stencil), `WV-S15500-V3LN_K`, `WV-S4556L_LM`, `WV-S8544_L_G`, `WV-S6131`, `WV-SFV130`. Each has a body-only SVG at real size in mm, a PNG, and a `_fov` preview with the fan clipped to 12 m.

Against Plot's current i-PRO art (`camera-shape-set.ts`, drawn from published sizes): different views, so no overlap. Plot draws elevations; i-PRO draws footprints. The dome footprints match Plot's diameters within 1 to 2 mm. Nothing here is better than what Plot can draw itself, except the bullet's plan outline.
