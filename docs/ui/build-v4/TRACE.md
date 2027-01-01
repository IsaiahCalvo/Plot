# Trace and map backgrounds (build v4)

EDC often has no architect drawing. Isaiah screenshots Google Earth and uses the colored aerial as the floor plan. These two slices turn that into a clean black outline that prints on white, so the symbols read in black.

Background research: the ArchitecturalArtifact study (recommendation: a trace tool in Plot first, then an OpenStreetMap starter outline). A photo from above shows roofs, not floors, so the outline is the realistic goal.

## Slice 1: Trace

The Underlay section of the right panel gets a **Trace** section when the Sheet has a floor plan or photo.

- **Trace outline** arms Polygon in black (0.03 in). The first side he draws sets the **building axis**. After that, Line, Wall, Polyline and Polygon square to the building, not to the page, within 8°. Shift still steps by 15°, now counted from the building.
- **Edge snap**: while a side runs along the axis, the corner lands on the photo's nearest edge across that side. It reads a Sobel gradient of the photo (the first step of Canny). It takes the nearest edge, not the strongest one, because a roof's shadow on grass is often a stronger edge than the roof itself.
- **Square to** shows "The page" or "The building, 12°". **Clear** puts the page back.
- **PDF: Photo / No photo** is "Hide photo when printing". With No photo, the issued sheet prints only the lines on white, with no white casing. The desk still shows the photo.
- **Fill** on a picked Polygon: None, Gray, Hatch (45° lines) or White (for a courtyard over a filled building). Same on the desk and the PDF.

New `.plt` fields are optional: `underlay.trace = { axisDeg?, hideOnPrint? }` and a closed polyline's `fill?`. Old jobs open unchanged.

## Slice 2: Map background and starter outline

**Place → Map background**, or **Map and outline…** in the Trace section, opens one dialog:

- **Place**: an address, or "latitude, longitude".
- **Background**: Aerial photo (Esri), the default; Aerial photo (USGS); Light gray map (Esri); Street map (Esri); or None to keep what is on the Sheet.
- **Map width in feet** (100 to 5000; 600 by default). The height follows the Viewport.
- **Add the building outline from OpenStreetMap**.

What happens:

1. Plot finds the place (OpenStreetMap Nominatim, one request; a typed latitude and longitude skips it).
2. It gets the building footprints near the place (Overpass API, one request; a second public server if the first is down) and keeps the one under the point, or the nearest. A multipolygon's inner rings come in as courtyards.
3. With a background, it centers the map on that building and widens the map when the building is bigger than he asked. It stitches the tiles into one JPEG, places it as the Underlay in Color, and calibrates it to the largest standard site scale that fits (1" = 20', 30', 40' and so on).
4. It drops the outline in black, sets the building axis from its longest side, and leaves it picked. The map and the outline come from the same coordinates, so they line up.
5. With **None**, the outline lands in the middle of the Viewport at the Sheet's scale. **Line up: Match 2 points** in the right panel lines it up with his own photo: click a corner of the outline, the same corner on the photo, a second corner, and its spot. The outline moves, turns and grows as one undo step.

An outline from OpenStreetMap prints **"Outline from OpenStreetMap"** just under its lowest corner (6 pt, haloed). A hand-traced outline prints nothing. That is the ODbL credit; no credit prints for Esri or USGS (Isaiah's ruling, 2026-10-02: he read Esri's terms, and the prints are internal to EDC's work).

### Where requests go

With the local app, the desk never calls a map service itself. The local app (`src/node/map-api.ts`) does, with the User-Agent `Plot/0.1 (Eastern DataComm shop drawings; local desktop app)`, as the OpenStreetMap usage policies ask:

| Route | Service |
| --- | --- |
| `/api/map/find` | nominatim.openstreetmap.org (address only) |
| `/api/map/outline` | overpass-api.de, then overpass.private.coffee |
| `/api/map/tile` | services.arcgisonline.com (World_Imagery, World_Light_Gray_Base, World_Street_Map) or basemap.nationalmap.gov (USGSImageryOnly) |
| `/api/map/key` | the ArcGIS key file in the jobs root |

### On the web and in the desktop app (2026-12-27, KAL-1016)

There is no local app there, so the page asks the services itself (`src/shell/map-web.ts`), and `public/_headers` lists each one in `connect-src`. Until this date the command was in the menu there but could only say that it needs the Plot app.

- **Place** and **outline**: the same OpenStreetMap services as above.
- **Background**: one choice, Aerial photo (USGS), from the USGS NAIP photos (`USGSNAIPImagery`, public domain, about 1 to 2 feet a pixel, the lower 48 states). It comes as one picture. The service can take 20 to 60 seconds the first time a spot is asked for, or answer 504, so Plot asks up to three times.
- Esri's backgrounds and the ArcGIS key stay in the local app only. The ruling on Esri's terms was for EDC's own prints, not for a site anyone can use.

### Sources checked

- Esri World Imagery, World Light Gray Base and World Street Map tile URLs answered 200 with JPEG tiles on 2026-10-02.
- USGS Imagery Only answered 200. Its service description calls the imagery public domain (NAIP, USDA FSA). Its tile cache stops at zoom 16 (about 1.8 m a pixel at New Jersey's latitude), so it is blurry next to Esri. Esri stays the default.
- Overpass and Nominatim answered. Overpass was often down or busy from this machine (HTTP 502/504 and resets). The app says "OpenStreetMap did not answer. Try again in a minute." and still places the map.

### ArcGIS key: what Isaiah does to get one

None of today's backgrounds needs a key. The key is the hook for Esri services that do, like Esri's building footprints or the newer basemap styles service.

1. Make a free ArcGIS Location Platform account at developers.arcgis.com.
2. In the developer dashboard, create an API key (Esri now calls these "API key credentials") and give it the basemaps privilege, plus any other service he wants.
3. In Plot: Place → Map background → **ArcGIS key**, paste it, **Save key**.

Plot keeps the key in `Plot map settings.json` in the jobs root on his computer. It never goes in a `.plt`, never reaches the page, and is never committed. To add an Esri source that needs it, add an entry with `needsKey: true` to `MAP_SOURCES` in `src/document/map-sources.ts`; the local app adds `?token=` to its tile requests.

## How it was proven

At 1440 px, as Isaiah would use it:

- `scripts/trace-walk.mjs` on the test site's Sample School site plan (the made-up aerial): trace the L-shaped school with hand-wobbly corners (every side came out square), hatch it, set No photo, issue, reload. Then the breaks: a zero-length side draws nothing; Esc mid-trace draws nothing; Clear puts the page back and survives a reload; the Map dialog on the test site says it needs the app.
- `scripts/map-walk.mjs` in the local app on a throwaway jobs root: empty place, too small a width, an unknown address, offline (requests aborted), then a real Esri aerial of Hackensack High School, NJ, with its real OpenStreetMap outline (78 corners). The app widened the map to 1107 ft to fit the school and placed it at 1" = 40'; the outline sits on the roofs. Overpass was down at the moment of the final run, so the walk fed back the answer the app had fetched from it a few minutes earlier (`PLOT_WALK_OUTLINE`; it says so in its output). Then outline only, Line up by two points, and a USGS aerial.
- The issued PDFs were rasterized and looked at: with No photo, the traced site plan prints the black outline, hatch and Devices on white.

Screenshots are in `trace/`:

| File | What it shows |
| --- | --- |
| `01-site-plan-trace-panel.png` | The Trace section under Underlay |
| `02-first-side-sets-axis.png` | Mid-trace, after the first side |
| `03-outline-traced.png` | The traced L-shaped school |
| `05-photo-hidden-for-print.png` | PDF set to No photo; "The building, 0°" |
| `06-issue-preview.png` | Issue preview |
| `07-phone-width.png` | Phone width still renders |
| `08-issued-site-plan-pdf.png` | The issued site plan: black outline and hatch on white |
| `09-site-no-maps.png` | Test site: maps need the app |
| `m01-dialog.png` | The Map background dialog |
| `m02-not-found.png`, `m03-offline.png` | The two failures he will meet |
| `m04-map-and-outline.png` | Esri aerial at 1" = 40' with the real OpenStreetMap outline on the roofs |
| `m05-panel.png` | The panel after No photo |
| `m06-outline-only-picked.png`, `m07-lined-up.png` | Outline only, then Line up |
| `m08-usgs.png` | USGS aerial (blurrier) |
| `m10-real-outline-pdf.png` | The real Hackensack outline issued with No photo (two copies: the walk lines one up an inch off) |

## Limits

- Edge snap works on a picture Underlay, along the building axis. It does not find the first corner or snap on a PDF.
- Placing a new map replaces the Underlay and its scale; lines already drawn stay where they are on the paper.
- The outline is a roof outline. It shows wings and courtyards, not rooms.
- OpenStreetMap footprints can be a few feet off or miss a new wing. Check the outline against the photo.
