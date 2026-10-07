# Control sweep 4 (2026-10-07)

Isaiah's rule, 2026-10-06: every control does what it says. No dead buttons.

## How it was checked

`scripts/control-sweep.mjs --round 4`, on the built test site at 1440 x 900. Sweep 4 goes where sweeps 1 to 3 never went, and every try checks a real effect: the page, the saved job, or the issued PDF.

- **Paper checks compare words and marks, not commands** (`scripts/lib/control-sweep-geometry.mjs`). Each issued page is read as a bag of words with where each sits, and a sorted bag of marks: every path's outline in page points with its fill, stroke, width and dash, every image's place and size, every run of text's color. A page whose drawing commands only came in another order is the same page. Sweep 3's Intercoms case now reads right: hiding Intercoms in a view changes B01's words and nothing else; pages 6, 10, 11, 16, 19, 21, 22 and 23 drew the same marks in another order.
- **The date filter no longer eats tags.** Sweeps 2 and 3 dropped any "1-01" or "3/64" from the words before comparing, to skip the issue date. That also dropped every Device tag, scale and size, so a renamed tag read as no change on paper. Now only a real date (10/07/26) or time (9:05 AM) is dropped. Test: `test/control-sweep-4-paper.test.ts`.
- **Checks that do what he does, start to end** (`control-sweep-r4-*.mjs`): each says what should happen and reads the result from the saved job or the PDF.
- **Every action the command line has.** The list is read off the page (every two-letter start), 128 actions. Each runs on a fresh job, with a Device picked on B01, and is checked for what its name promises: a tool is armed (the dock gives way to its command bar), a panel opens, Issue opens its dialog, anything else changes the screen or the job.
- **Every dock draw tool, drawn and issued.** Each tool is used the way he draws with it on B01 (clicks, Enter, typed words, or a drag for Pen and Freehand), then the job and B01's printed page are compared with a fresh issue.

Run it: `node scripts/control-sweep.mjs --round 4`. Under the load this machine had, it ran in two halves:

- `node scripts/control-sweep.mjs --round 4 --only "right panel on paper,popover,hatch,context menu,selection bar"`
- `node scripts/control-sweep.mjs --round 4 --only "schedule card: demo,left panel on paper,every done,command line,dock draw tools,start to end"`

`--dry` sets each surface up and lists its controls without pressing them, to check the setups. Every try: `sweep-4-run.md`.
