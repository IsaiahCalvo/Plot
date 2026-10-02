# Front of the set: report 2

## Audit rounds

Four fresh auditors compared the Cover, Legend and Drawing List against the front sheets of SE-011, 550 Madison, Columbia and Galaxy at 400 dpi. Rounds 1 to 3 failed. Round 4 passed, with six low findings, and I fixed five of them.

## What I fixed

- **Cover:** the stack now sits at SE-011's place, size and spacing. It prints "Project Number", the year in four digits, and the en dash.
- **Legend:**
  - Device Labeling has its three leaders with arrowheads.
  - Symbols show the name only and are larger.
  - Cable Types is an open table, as Schneider's is: underlined headers, no rules, gaps between cable families.
- **Drawing List:** columns, type and rows match SE-011. A heavy line splits the Sections.
- **Status word:** the status you pick prints in red in every Sheet's strip.
- **Title facts:** you type the site, address and Systems once. Every Sheet follows, except a Sheet for another building.
- **Revision cloud:** the newest column gets a cloud and a delta.
- **Long lists:** a long list never runs past the frame. The panel offers "Add a Drawing List Sheet", and the list runs on to it. Issue warns you until it fits.
- **PDF names:** Issue names the PDF by revision, like "Lincoln Elementary Rev 1.pdf", so older PDFs stay in the job folder. An issue you don't record is named "Check Print".

## Proof

- `tsc` is clean.
- 117 front-of-set, duplicate and print tests pass.
- The walk passes 19 of 19 checks at desktop and phone widths, including Rev 0 and Rev 1 PDFs side by side.
- Five browser suites fail on the base commit too.

## What is left

- The Revision Log only moves to the added Drawing List Sheet once you add it.
- Ordinals like "48th" don't print as superscript.
- Schneider leaves a wider binding margin. That is the frame's job, not this area's.

## Questions for Isaiah

1. Cloud the newest Drawing List column? I recommend yes, as 550 Madison does.
2. Show two blank future revision columns, as SE-011 does? I recommend no.
3. Keep the Typicals table on the Legend, though no Schneider Legend has one? I recommend yes.
4. Should the Revision Log keep "Reflects Changes Up To" in place of SE-011's project columns? I recommend yes.
5. Name a check print "Check Print" and let the next check print replace it? I recommend yes.
