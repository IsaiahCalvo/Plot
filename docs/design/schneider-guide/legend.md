# Legend page (SEC-A02) and ACS Terminations Legend (SEC-A03)

The legend explains every mark on the plans: symbols, abbreviations, the tag bubble, and the cable codes. SE-011 adds a second legend for panel naming and wire colors (SEC-A03, printed again as SEC-I01).

![Schneider SEC-A02 above Plot A02 at 11 x 17](img/legend.png)

Measured on SE-011 p2 and p3 (PyMuPDF spans and strokes, `table.py` for the tables). What each column holds and how sets differ: `docs/reference/schneider/study/cover-and-front.md`.

## SEC-A02 layout [M p2]

Three columns, each with a bold heading on a 1.2 pt rule:

| Column | x (pt) | Width | Heading (Calibri Bold 9.96) at y 29 to 39 | Rule |
|---|---|---|---|---|
| 1 | 72 to 342 | 270 (3.75 in) | `Symbols` | y 42.5, 1.2 pt |
| 2 | 351 to 621 | 270 (3.75 in) | `Abbreviations`; then `Device Labeling` at y 551 | y 42.5 and 564.5, 1.2 pt |
| 3 | 630 to 1107 | 477 (6.63 in) | `Cable Types` | y 42.5, 1.2 pt |

Gutters are 9 pt. The headings start 4 to 6 pt right of their rule's left end (x 76, 355, 634). The columns fill from the top; the bottom of column 1 and 3 is left empty.

### Symbols column [M p2]

- One row per device kind, **24 pt pitch** (Card Reader y 56.9, Push Button y 80.8).
- Symbol drawn at x 76 to 97 (about 14 x 13 pt), black line work 0.72 pt, no fill, no color. Boxed abbreviations (JB, PS, CPS, UPS, ACP, NVR, RACK, SW) are 6 pt Calibri in a 14 pt box.
- Name at x 112, Calibri 8.04. Subtype marks ("T1", "T2", "T") at the symbol's corner in Calibri 6.
- Subtype key at x 184, Calibri Italic 6, one line per mark: `T1:  N- Online; F- Offline (Use for Wireless Card Reader Only)`, `T:  P-Panic; R- Door Release; X- Request-To-Exit`.

### Abbreviations column [M p2]

- Code at x 355, meaning at x 409, both Calibri 8.04, **11.3 pt pitch** (ADO y 52.3, ACF y 63.6). Alphabetical, about 45 rows.
- Ends with Calibri Italic 8.04: `For other abbreviations see Symbols`.

### Device Labeling box [M p2]

- The tag bubble drawn at x 351 to 387, 36 pt (0.5 in) across, ring and split lines 0.72 pt, words Calibri 6: `XX-YY-ZZ`, `AA`, `BB`. It is a third larger than the plan bubble (27.1 pt).
- Leaders 0.72 pt run from the bubble's three fields to three bold Calibri 8.04 heads at x 409: `Point Name`, `Device Typical Reference`, `Cable Type Reference`.
- Explanations in Arial 8.04 with the code in Arial Bold: "**XX** refers to the device type:", a two-column code list (D, DC, PB, C, CR, GB, MD | IC, ICM, IN, OUT, WG, KS, LA), "**YY** refers to the floor number (optional)", "**ZZ** refers to the unique device number (per type)", "**BB** refers to the wiring and installation detail associated with the specific device type.", "**AA** refers to the wiring associated with the specific device type."

### Cable Types table [M p2]

- No rules: column heads are underlined Calibri 8.04 words (`Type`, `Description`, `Applications`, `Installation`, `Manufacturer`, `Part No.`), rows Calibri 8.04 at **11.2 pt pitch** (A1 y 70.4, C1 y 81.6), a little extra space before composite types (`L`).
- Type centered under its head (x 643.7); other columns left-aligned on their heads.
- Description reads gauge, en dash, count: `23AWG – 4P`, `18AWG – 6C`. Applications: `Ethernet, Data (CAT 6)`, `Low Voltage Power, Discrete Wiring`, `Access Control Card Reader Door`, `Card Reader (OSDP)`. Installation `Plenum, Indoor`.
- Footnote Calibri Italic 8.04: `Equivalent cable may be substituted with prior approval`.

## SEC-A03 ACS Terminations Legend [M p3]

- Three zones: naming conventions down the left (x 67), the Wire Color Abbreviations Chart in the middle (x 371), the board communication bus and power diagram top right (x 658).
- Headings Arial Bold 8.04 (`Enclosure and Board Naming Convention`, `Wire Color Abbreviations Chart`, `Access Control System Board Communication Bus and Power Wiring`, `Wire Label Abbreviations`); sub-heads Arial Bold 6 (`Enclosure Types (XX#)`); body Arial 6 with codes indented to x 103.
- Color chart: 0.25 pt grid, columns 27 / 36 / 36 pt (`COLOR`, `2 LETTER`, `3 LETTER`, Calibri Bold 6), rows 9 pt (Beige BG BGE, Black BK BLK …).
- Bus diagram: board boxes 0.5 pt, legend lines `Category 6 Network Cables` dashed 0.5 pt (4 / 2) and `Power` solid 0.5 pt, words Arial 8.04.
- Naming wording to keep: `XX#-YY-ZZ – used for enclosures, access control system boards`, `Ex.: ACP-02-01 – access control panel 1 on 2nd floor`.

## Plot today vs Schneider

Sample School A02, 11 x 17 (Arch D in brackets).

1. **Symbols are colored.** Plot's legend prints a blue card reader cross, green ACP and SW boxes, a red Wi-Fi ring; Schneider's are black line work at 0.72 pt with no fill.
2. **Column grid differs:** Plot's columns start at x 40.4, 354.1 and 667.7 (three of about 300 pt); Schneider's are 270, 270 and 477 pt from x 72, giving the cable table the wide column.
3. **Heading rule 0.84 pt against 1.2 pt** (600 dpi pixel scan: 7 px against 10 px). Plot headings Helvetica Bold 9.6 pt (21), Schneider Calibri Bold 10.
4. **Body text 7.3 pt (16) against 8.0 pt;** symbol rows 18.1 pt apart against 24, so Plot's symbol list is denser and shorter.
5. **No subtype key** beside the symbols (Schneider's italic "T1: …" lines). Known, deferred (fidelity round 3, item 2).
6. **Tag bubble words are 5 pt (11) against 6 pt.** The bubble itself matches: 37 pt with a 0.73 pt ring against 36 pt and 0.72 pt.
7. **Plot adds a Typicals table** under Cable Types (Typical, Description, Sheet). Schneider has none; keep it, but set it in the cable table's style (underlined heads, no rules).
8. **No ACS Terminations Legend.** Plot has no SEC-A03 page; panel naming and wire colors are not explained anywhere in the set.
