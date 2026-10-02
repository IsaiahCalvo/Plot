# Front of the set: report 2

## Audit rounds

Four fresh auditors compared the Cover, Legend and Drawing List with SE-011, 550 Madison, Columbia and Galaxy at 400 dpi. Rounds 1 to 3 failed. Round 4 passed with six low findings, and I fixed five.

## What I fixed

- **Cover:** sits where SE-011's does, at its sizes and spacing. It prints "Project Number", four-digit years and the en dash.
- **Legend:** Device Labeling has its three leaders. Symbols are larger and show names only. Cable Types is an open table, as Schneider's is.
- **Drawing List:** columns, type and rows match SE-011.
- **Status word:** prints in red in every Sheet's strip.
- **Title facts:** type the site, address and Systems once, and every Sheet follows. A Sheet for another building keeps its own.
- **Revision cloud:** the newest column gets a cloud and a delta.
- **Long lists:** never run past the frame. The panel offers "Add a Drawing List Sheet" and the list runs on to it. Issue warns until it fits.
- **PDF names:** Issue names the PDF by revision, like "Lincoln Elementary Rev 1.pdf", so older ones stay. An issue you don't record is a "Check Print".

## Proof

`tsc` is clean, and 117 tests pass. The walk passes 19 of 19 at desktop and phone widths, and leaves the Rev 0 and Rev 1 PDFs side by side. Five browser suites also fail on the base commit.

## What is left

- On a long list, the Revision Log prints only once you add the second Drawing List Sheet.
- "48th" doesn't print as superscript.
- Schneider's binding margin is wider. That belongs to the frame.

## Questions for Isaiah

1. Cloud the newest Drawing List column? I recommend yes, as 550 Madison does.
2. Show blank future revision columns, as SE-011 does? I recommend no.
3. Keep the Typicals table on the Legend, though Schneider's has none? I recommend yes.
4. Keep "Reflects Changes Up To" in the Revision Log? I recommend yes.
5. Let each check print replace the last? I recommend yes.
