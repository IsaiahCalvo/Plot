# Typical audit protocol

Isaiah's rule (docs/spec/v2/typicals-decisions.md, "Fidelity rule"): a Plot typical is one-to-one with the Schneider detail it reproduces. The auditor did not build the typical and has no stake in it.

## Allowed differences (the only ones)
1. **Device swap**: only where the preset deliberately uses a different product than Schneider (an EDC library typical). Schneider reproductions keep Schneider's device.
2. **Crisp art**: vector line work in place of Schneider's raster crops, same outline, size and position.
3. **Approved text formatting**: "Entry (Unsecured Side)" / "Exit (Secured Side)" on one line each. Everything else about text (words, case, abbreviations, line breaks, size, position, alignment) matches Schneider.
4. **Fonts**: Carlito for Calibri and Liberation Sans for Arial (metric-identical substitutes).

Anything else is a defect, including differences a builder wrote up as "justified" in manifest.json or COMPARE.md. Those notes are claims to check, not permissions.

## How to look
- Render Schneider's page straight from the source PDF with PyMuPDF at 300 dpi or more (paths in docs/reference/schneider/README.md and scripts/typical-gen/review.mjs); do not trust the review crops' resolution. Render Plot's SVG (docs/ui/build-v3/typical-gen/review/<region>-plot.svg) at the same scale (Playwright, executablePath /opt/pw-browsers/chromium; never playwright install).
- Compare every region in tiles at high zoom, side by side and as an overlay/difference image, then read both with your own eyes.
- Check all of it: wall, floor, ceiling and slab construction and hatching; how the ceiling meets the wall; door, frame, leaf and hardware geometry; mounting heights and dimension lines; device art; key circles and numbers; callouts, leaders and arrowheads; conduit; junction boxes and what passes through them; splices, terminals, terminal names; every conductor and its color; cable codes, tags and label boxes; series and parallel; resistors; notes, operation text, titles; spacing, alignment, line weights, line types (dashed, hidden, center), text sizes.
- Also read Schneider's notes and wiring as an engineer: if Plot's wiring does something electrically different (for example a lock power loop not taken through the junction box, a DPDT button not sending REX), that is a defect even if it looks tidy.

## Output
Write docs/ui/build-v3/typical-gen/audit/<family>.md. For each region: PASS, or a numbered list of defects, each with where it is (view and position), what Schneider shows, what Plot shows, and what to change. Put a crop pair for each defect in audit/<family>/ (PNG, small). End with a count per region. Do not edit app code.
