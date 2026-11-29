# Plot #599: [UI] Plot: empty Projects screen mixes "jobs folder", "job folder", ".plt file" and "Project"

Original issue: https://github.com/IsaiahCalvo/Plot/issues/599
State when backfilled: open

## Steps taken

1. Open Plot on the web with no saved projects.
2. Read the empty Projects screen.

## What went wrong

The empty Projects screen uses four different names for the same thing in two sentences:
"No Projects in the jobs folder yet" / "Start with New Project. It makes the job folder and its .plt file. Open finds a .plt that is already there."
The button says "New Project", the heading says "Projects", the body says "jobs folder", "job folder" and ".plt file". A new user cannot tell whether a Project, a job and a .plt file are one thing or three.

Two more wording slips were also noted on the same pass (no screenshot):
- The page chip "B01 · Up to date" has the accessible name "Pages" instead of the page it shows.
- A brand-new project's title block shows "Page in Set 4 of 4".

## What it should do

One word for one thing. SUITE-RULES, "Shared words": the apps use one word per meaning (Page, Tag, Building/Wing/Floor...). Pick one of Project or job for the thing the user sees and use it in the heading, body and buttons. I am not proposing which word; that is for Isaiah.

Note: Plot is desktop-only by the owner's decision (#542). This is wording, not phone layout.

## Files

- `01-phone-home-empty.png`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
