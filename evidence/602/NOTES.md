# Plot #602: [UI] Plot: inspector Cover placeholders use the disabled grey (about 2.5:1) on enabled fields

Original issue: https://github.com/IsaiahCalvo/Plot/issues/602
State when backfilled: open

## Steps taken

1. Open a Plot job (Light mode) and select the Cover page (A01).
2. Look at the "Cover" section of the right inspector.

## What went wrong

In the right inspector, under "Cover", the empty fields Job no., Submittal and More sites show "None" and Reflects shows "Up to Bulletin 8" in a pale grey of about #A3A3A3 on white. That is roughly 2.5:1 contrast, hard to read. #A3A3A3 is exactly the suite's "text-off" (disabled) colour in light mode, but these fields are enabled.

## What it should do

SUITE-RULES, "The colours": text-off is "disabled, too faint to read, on purpose". Placeholders in an enabled field should use a caption colour, text-3 (light #666666), which is checked at 4.5:1 or better on panel and raised. No new colour. If placeholders are meant to be exempt, please note that in the rules.

## Files

- `11-inspector.png`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
