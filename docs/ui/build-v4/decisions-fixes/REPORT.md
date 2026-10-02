# Decisions fixes: report

All seven audit findings are fixed, the three unowned items are built, and Isaiah's 2026-10-02 answers are in.

## Fixed

- **Default typicals:** camera N1, card reader A6, intercom A9, WAP W1. The first device copies its typical in and gets its cable, on the desk and in the CLI.
- **`plot job new`** makes A01 to A03 and B01.
- **ADA moves** show in the typical editor: "Plot moved the card reader down to 48 in so it stays within reach range."
- **11x17 half size:** a Paper choice when you issue, and `--paper 11x17`.
- **Galaxy D2's D1** draws four wires; White and Green read "Spare".
- **A5** prints the DS160 switches: 1, 3, 7 ON.
- **File errors:** about 125 now say what is damaged and what you can do.

## Built

- **Job mounting heights:** in the Typicals panel and `plot heights`. Every typical redraws.
- **System diagram starter sheet:** a network bar and one box per product.
- **Enlarged closet plans:** drag a box around a closet; it draws at 1/2" = 1'-0" and prints.

## Isaiah's answers

- The title block prints the job number only when typed.
- CD63 and CD63-E use the shared CD43 stencil, without the vertical lines.
- Logged: the termination table stays, no phone features, typical floors wait.

## Proof

- `tsc` is clean. Full vitest: 2,133 pass. The browser tests ran against the older Chromium here.
- Each slice was used at 1440 px on a scratch jobs root; screenshots are beside this file.
- A separate auditor compared D2 and A5 with Schneider at 400 dpi and found no defects.

## Left

- Diagram words are small on Arch D, and lines don't follow a dragged box.
- Enlarged plans: you always drag the box, Plot's own walls don't show inside, and Duplicate Sheet drops them.
- New devices copy the built-in typical, not your edited library copy.

## Open questions

- Should a plain Door Block get a typical? It gets none now.
- Should a half-size print's title block say 11x17? It says Arch D.
