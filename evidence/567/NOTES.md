# Plot #567: [Tester] Plot: the Floor field silently rewrites “Mezzanine” as “M1”

Original issue: https://github.com/IsaiahCalvo/Plot/issues/567
State when backfilled: open

## Steps taken

1. Open https://plot-taupe-eight.vercel.app/?nightly=1 (Plot needs no login). Confirm Nightly at the foot of the Menu.
2. Menu > New Project… named Pass27 Page QA (or reopen that job).
3. Add a Floor plans page and open Your Page (or the page’s … menu).
4. In Floor, type Mezzanine and leave the field (or save).
5. Look for any hint, toast, or helper text that explains the change.

## What went wrong

The Floor field silently rewrote “Mezzanine” as “M1.” The same M1 value appears in Your Page and in the page’s … menu. There was no toast, helper, or other hint. The rewrite survived a reload.

This is separate from #530. That issue is Walkthru import turning unparsed floor words into 1. Here the Floor field accepted Mezzanine as the M1 code, but it did not say so.

## What it should do

The Floor field keeps the words that were typed, or it explains that Mezzanine was saved as the code M1.

## Files

- `renamed-floor-M1-menu.png`
- `pages-after-reload.png`
- `pages-after-reload-2.png`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
