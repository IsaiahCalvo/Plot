# Field kinds: what each field may hold

Written Nov 9, 2026. Code: `src/shell/field-kinds.ts` (the rules, no DOM) and `src/shell/field-guard.ts` (one listener set on the document). A field names its kind with `data-kind`. `test/field-kinds.test.ts` fails when an `<input>` or `<textarea>` has no kind, whether it is written as markup or made in code, when a typeable strip field has none, or when someone adds a browser number box.

## The rules, and where they come from

| Question | Rule | Source |
|---|---|---|
| Block a bad key, or fix it on blur? | Block only a character the field can never hold (a letter in a number). Never a mask: the caret does not jump and Plot types nothing for you. Ranges and meaning are checked on commit, by the field's own code. | Windows' number box (`ES_NUMBER`) blocks non-digits as typed [Microsoft, The Old New Thing: https://devblogs.microsoft.com/oldnewthing/?p=101060]. Masks confuse: the caret jumps and marks can't be deleted [Adam Silver: https://adamsilver.io/blog/the-problem-with-input-masks-and-what-to-do-instead/]. Baymard: be "extremely cautious about restricting users' inputs"; a mask "must work flawlessly" [https://baymard.com/blog/input-masking-form-field]. |
| What does the user see when a key is refused? | A small tip under the field says what the field takes ("Numbers only"). It fades in, stays about 2.4 s, and a screen reader hears it. The field itself never moves, shakes or changes color, and the value is untouched. | Windows shows a balloon tip on a refused key in a number box **(check)**: known behavior, not re-read on a Microsoft page in this pass. Silently dropped keys read as a broken field and are not announced [GOV.UK: https://technology.blog.gov.uk/2020/02/24/why-the-gov-uk-design-system-team-changed-the-input-type-for-numbers/]; [Adam Silver, problem 3]. |
| Browser number box (`type="number"`)? | Never. Plot uses a text field with `inputmode` and a kind. | GOV.UK, same post: the number box drops letters in silence, takes "e", and hands the page an empty value when the text is not a number. |
| Paste of mixed text | Keep what fits, drop the rest, show the tip. Thousands marks, a dollar sign, the field's own unit ("60 ft" into a feet field) and the spaces round a number come off without a tip. Line breaks and tabs become spaces in a one-line field. Hidden characters from a PDF or Excel copy are dropped. A paste that leaves nothing changes nothing. | Windows leaves paste unchecked, which its own author calls a hole [The Old New Thing, above]. Baymard: accept the formats people really type. Excel takes "$1,234.50" typed into a number cell. |
| A comma for the decimals (8,5) | Where the browser's language writes numbers that way, the comma goes in as a point. In a US browser it marks thousands and is refused as before. A point ("4,2") and a list of degrees keep theirs. | Without it, 8,5 became 85 (Survey KAL-1053, Plot KAL-1016). |
| Undo | The cleaned text goes in with the browser's own insert, so Ctrl+Z takes it back out in one step. A refused key adds no undo step. | Checked in Chromium, Nov 9. |
| Min and max | Checked on commit, with a sentence that names the range. A half-typed "1" on the way to "12" must pass. Up and Down step a field that had browser spinners, and stop at its min and max. | Excel's Data Validation stops on commit, not per key. |
| Empty value | Allowed while typing, always. On commit the field's own rule decides: blank means "follow the Typical" where the placeholder says so, else the old value comes back. | Existing Plot rule, kept. |
| Old odd values | A value that already breaks its kind (an old job, an import) turns the guard off for that field until the value is good again. It can never freeze. Nothing is rewritten on load. | Plot's own rule: job data must still load. |
| Formatting | Tidy when the field is left, never while typing. Money shows `$1,234.50` at rest and the bare number while edited. A date typed 1/2/26 becomes 01/02/26. Ten bare digits become 201-555-0100; a phone typed with its own dots or brackets keeps them. | Excel shows the raw number in the cell being edited and the format once you leave. Baymard: do not reformat a format you have not verified. |
| Schedules | Cells follow Excel: any typing is taken, and a bad value is refused on Enter with the reason, the cell left open. One exception: a column that holds only a number (BOM Qty, Mount Height, Tap, and the camera table's Data rate, FPS, Motion % and Days) refuses a letter as it is typed, with the tip, the Windows number box rule above. Tap takes only the letters of W, watts and V ("5 W @ 70 V"); a tap it still can't read ("1/0", "5 W @ 25 V" on a 70 V line) is refused on Enter with the reason. Port ("Reader 2") and IP ("DHCP") mix numbers and words, so they keep the Enter rule. Typing over a cell empties it first (Excel); when that first key is refused, the old value comes back, picked, so Enter changes nothing and the cell is never cleared by a refused key. Cells take no formulas. | `/mnt/project-files/plot-ux/interaction-rules.md` §3; Excel's Stop alert. |
| Command line and search boxes | Free text. | AutoCAD's command line takes anything and answers on Enter. |

## The kinds

| Kind | Holds | Tip when refused |
|---|---|---|
| `whole` | digits | Whole numbers only |
| `number` | digits, one point | Numbers only |
| `signed` | a leading minus, digits, one point | Numbers only. A minus goes first |
| `degrees` | signed number (the ° sits beside the field) | Type degrees as a number, like 90 |
| `degrees-list` | signed numbers with commas | Type degrees with a comma between, like 0, 90 |
| `feet` | number (ft sits beside the field) | Type feet as a number, like 60 |
| `percent` | number (% sits beside the field) | Type a percent as a number, like 50 |
| `length` | a tape reading: digits, point, space, `'`, `"`, `-`, `/`, and the words ft, feet, foot, in, inch, inches; a leading minus | Type a length, like 12'-6" or 0.5 |
| `real-length` | a `length`, or metric: m, cm, mm, meters, metres (Set scale's length) | Type a length, like 20', 10'-6" or 6 m |
| `height` | a `length` that may end in AFF (schedule Mount Height cells) | Type a height, like 10 ft or 10'-0" |
| `tap` | a speaker tap in watts: digits, point, `/`, `@`, space, and the words W, watt, watts, V (the schedule's Tap cell and the right panel's Tap field) | Type the tap in watts, like 1 or 1/2 |
| `point` | a length, or a typed point: also `,` `@` `<` `#` `+` | Type a length like 12'-6", or a point like 4,2 |
| `hex` | 0-9, A-F, one leading # | A hex code uses 0 to 9 and A to F |
| `floor` | letters, digits, space, minus (2, P1, M1, R, LL, Level P1) | Type a floor like 2, P1, M1 or R |
| `prefix` | letters and digits, a letter first | Letters and numbers only, a letter first |
| `code` | anything but spaces, commas and brackets | No spaces, commas or brackets here |
| `date` | digits with `/`, `-` or `.` between | Type a date like 11/09/26 |
| `phone` | digits, space, `( ) + . -`, x and an extension | Type a phone number, like 201-555-0100 |
| `money` | digits, point, two decimals, `$`, thousands commas, a leading minus | Type an amount, like 1250.00 |
| `name` | one line of any text | (line breaks become spaces) |
| `file-name` | one line, none of `\ / : * ? " < > \|` | A name can't use \ / : * ? " < > \| |
| `text` | any text; a textarea keeps its lines | never refuses |

No field holds money today: the parts list has no prices (decision, Nov 3). The `money` kind is built and tested so the first price field gets it by naming the kind.

## Every field and its kind

**Properties panel (`ppKit.input`):** a number field reads its unit: ° is `degrees`, ft is `feet`, pt is `number`, % is `percent`, and in or no unit is `length` (X, Y, Width, Height take feet and inches once the Sheet has a scale). Anything else is `name`; a growing text box is `text`.

| Field | Kind |
|---|---|
| Device X, Y, Width, Height; Shape X, Y, Width, Height; symbol middle and size | `length` |
| Device Rotation; camera Heading and View angle; radio Beam width and Heading; symbol Angle; hatch Angle | `degrees` |
| Camera Heads | `degrees-list` |
| Cone "Stop at"; radio Reach; J-hook spacing (panel and command bar); Cable Type longest run; map width | `feet` |
| Project symbol size | `length` |
| Project tag size; hatch scale; resize ratio, width, height; typed gear width, height, amps; table print type, row, pad, margins | `number` |
| Wall length, thickness; opening width, offset; dimension offset; mounting heights; Overkill tolerance; Quick Select value; edit command Distance, Radius, Length, Change, Total | `length` |
| Set scale's length | `real-length` |
| Draw command Distance (takes `4,2`, `@4,2`, `10<45`) | `point` |
| Draw and edit command Angle | `degrees` |
| Edit command Factor | `number` |
| Edit command Percent; color opacity | `percent` |
| Array Count; note number; page From and To; calibrate range; rack units; closet counts | `whole` |
| Closet box offset X, Y | `signed` |
| Color hex | `hex` |
| Building floor (title bar, Sheet menu, Add Sheet, Duplicate, page rail) | `floor` |
| New Block tag prefix | `prefix` |
| Cable Type code (Legend and Typicals); revision number; cloud revision | `code` |
| Revision date (title block, Revisions panel, Issue box) | `date` |
| Company phone (title block and its panel) | `phone` |
| Project name; job folder; file rename | `file-name` |
| Names, tags, titles, models, locations, part numbers, ports, door and room numbers, Legend words, abbreviations, job and submittal numbers, find and filter text, table and column names | `name` |
| Descriptions, notes, shape text, Typical notes, RFI words, schedule cell notes, pasted rows | `text` |
| Title block words typed on the strip | `text` (they wrap as before) |

**A value refused on Enter or Tab** (the kind took every key, the field's own check did not: floor "1q", a size out of range) goes back to the old value, picked, and the reason shows in the tip under the field, the same chip a refused key shows. The tip floats, so no row under the field moves; it holds the reason's first sentence, two lines at most (`shortReason` in `field-guard.ts`; the floor rules read "Type a floor like 2, P1, LL, G, M1 or R"). The whole reason stays in a note only a screen reader meets. The red ring and the tip leave after 5 seconds or at the first key of the fix. The next Tab moves on. A refused value kept in the field held Tab there until it was fixed, which WCAG 2.1.2 (No Keyboard Trap) rules out, and it differed from a click away, which already put the old value back. This holds in the right panel, Project settings, the Closets and Typicals panes, the fill style fields, and the wall, opening and pathway pills. Forms with their own button (New Project, Rename, Issue, Duplicate) keep what was typed beside the error, as forms do, and a Layer rename stays open on a taken name as Windows' rename box does.

**Left free on purpose:** the command line, search boxes, the map key, check boxes, sliders, file picks, and schedule cells that mix numbers and words (Excel's rule above). `cellKindOf` in `src/sheet/schedule-grid-map.ts` names the number-only columns.

## Checked, Nov 9

- Chromium, Firefox 153 and WebKit (Playwright builds), same job, same steps, same results: typing junk, the tip, paste of mixed text, Ctrl+Z, Tab, Enter, Escape and arrow steps in Project settings, device fields, the title block strip, the Issue box, the Line tool's pills, in-place text on a Sheet, Sheet tab rename, Layer rename and schedule cells.
- A walk of the running app (every Sheet, every left pane, Project settings, Issue, title block, menus, four schedules) found 309 fields with a kind and none without, beyond the ones left free above and the grid's own cell editor.
- The list from that walk: `/mnt/project-files/plot-ux/field-list.md`.

## Adding a field

Give the `<input>` a `data-kind`. For a number that used browser spinners, add `data-step`, and `data-min` / `data-max` if it has them: Up and Down then step it. Keep the range check in the field's own commit code.
