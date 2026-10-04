# Typical details (SEC-L, M, K02 to K04, O sheets)

Numbered install-and-wiring details the bubbles point at: door types on L sheets (p81 to p88), miscellaneous devices on M01 (p89), intercom details on K02 to K04 (p78 to p80), camera types on O sheets (p95 to p99). Each detail is a column: mounting views on top, then operation notes, then the wiring diagram down to each device. Fidelity rules for the drawing itself: `docs/spec/v2/typicals-decisions.md`.

![Schneider SEC-L01 above Plot L01 at 11 x 17](img/typical-detail.png)

Measured on SE-011 p81 (L01), p89 (M01), p80 (K04), p95 (O01): PyMuPDF strokes and spans, `segs.py` for the column rules.

## Layout [M p81, p95, p89]

- Visio template, 1.2 pt frame, Drawing Scale `None`.
- **Columns:** full-height rules from y 27 to 756 split the sheet into one column per detail. L01: three columns, rules 0.5 pt at x 337.5 and 666, so **283.5, 328.5 and 453.6 pt wide** (each as wide as its detail needs, not equal). O01: two columns, one 0.72 pt rule at x 576 (522 and 544 pt). M01: four columns.
- **Title** at the top of each column, y 25 to 37, centered over the detail [I: within 7 pt of the column's middle]: `Door Type A1` in Calibri Bold 9.96 pt then ` Layout and Wiring` in Arial Bold 9.96 pt on one line; `Camera Type N1 Detail`, `Miscellaneous Type M1 Layout and Wiring`, `AOR Intercom Head-end Distribution Wiring Detail` in Arial Bold 9.96 pt. No subtitle after the type.
- **Mounting views** across the top third (y 45 to 180): door elevation entry and exit sides, ceiling and wall mounts, each captioned in Arial Bold 5.04 pt (`Recessed Ceiling Mounted - Interior`), parts keyed by circled numbers with a key list beside them in Calibri 6 pt.
- **Operation notes** under the views (y 185 to 230): heading Calibri Bold 5.04 pt (`Door Operation`), paragraphs Arial 5.04 pt (`Ingress: Valid card read releases electric lock and allows ingress.`).
- **Wiring diagram** fills the lower 60 %: home runs from the top (`To Access Control Panel`, cable codes and the `Cable Label:` legend in Arial Italic 5.04 pt), through a dashed junction box, down to each device drawn at the bottom with its terminals.
- `Note:` lists under the views on O sheets: `Reference to SEC-N series drawings for mounting type.`

## Line work [M p81, p95, p89]

| Role | Weight |
|---|---|
| Column rules | 0.5 pt (L), 0.72 pt (O) |
| Device bodies, conduit, terminal strips | 0.5 pt |
| The two heavy verticals in each wiring diagram (y 310 to 617) | 1.0 pt |
| Wires and conductors, mounting views | 0.25 pt |
| Junction box | 0.25 pt dashed 1.75 / 1.25 |
| "For door …" grouping box on M01 | 0.72 pt dashed 13.68 / 3.6 / 5 |
| Key-number circles | 0.72 pt |

## Type [M p81, p95, p89, p80]

| Role | Face | Size | Weight |
|---|---|---|---|
| Detail titles | Calibri Bold + Arial Bold (L), Arial Bold (M, O, K) | 9.96 | bold |
| Device names under the diagram, key lists | Calibri or Arial | 6.0 | regular |
| Body: notes, conductor colors, terminal names, captions | Calibri and Arial | 5.04 | regular |
| Operation heading | Calibri | 5.04 | bold |
| View captions, `Ceiling Slab`, `Wall` | Arial | 5.04 | bold or bold italic |
| Cable label legend (`yy-Floor Number`) | Arial | 5.04 | italic |
| Intercom board ports (K04) | Arial | 6.0 | bold; wire colors Calibri 6 |

One body size (5.04 pt) on every detail sheet in the set, whatever the detail's width. [M]

## Wording to keep [M]

`Door Type A1 Layout and Wiring`, `Camera Type N1 Detail`, `Door Operation`, `Ingress:`, `Egress: Free egress at all times.`, `Fire Alarm Condition:`, `Entry (unsecured side)`, `Exit (secured side)`, `Junction Box (by others)`, `To Access Control Panel`, `Cable Label:`, `xx-Floor Number`, `yy-Device Number`, `Reference to SEC-N series drawings for mounting type.`

## Plot today vs Schneider

Sample School L01, O01, T01, 11 x 17 (Arch D in brackets). Plot's details are drawn from Schneider's (fidelity rounds 1 to 5) and match closely inside each column.

1. **Body size varies by column:** A1 at 5.24 pt, A5 at 4.84 pt, A9 at 4.16 pt (11.4, 10.6, 9.1) on one sheet, because each detail scales to fit its column; Schneider prints 5.04 pt in every column. Round 5's one-scale rule covers drawn details only when heights allow.
2. **Equal columns:** three of 358.6 pt split by 0.33 pt rules at x 385.8 and 744.4; Schneider sizes columns to their details (283.5 / 328.5 / 453.6) and rules them at 0.5 pt.
3. **Titles are longer and smaller:** `Door Type A1 Layout and Wiring: Card Reader Door, Electrified Mortise Lock` in Helvetica Bold 8.25 pt (18); Schneider stops at `Layout and Wiring`, 9.96 pt.
4. **Line weights match:** wires 0.21 to 0.26 pt (Schneider 0.25), device bodies 0.41 to 0.52 pt (0.5), the two heavy verticals in the wiring diagram 1.04 pt at the same place as Schneider's 1.0 pt (x 127 and 193.7 against 126 and 190).
5. **O01 holds one camera detail** in the sample, centered, title `Camera Type N1 Detail: Interior Fixed Mini-Dome` 8.25 pt; body 5.28 pt against 5.04 (close).
6. **Captions use capital S:** `Entry (Unsecured Side)` where SE-011 prints `Entry (unsecured side)` (fidelity round 5, low).
