# Workflow and experience: report

Full walk: `docs/ui/workflow-map.md`.

## What I found

I took a middle-school job from New Project to an issued PDF: plan placed at its own scale, cameras and doors dropped, a door given Typical A6, schedules filled. The core loop works, and so does a second PLT in one job folder. The rough spots were small:

- Every new Sheet started with a blank Systems Description, Site and Address.
- A new job's Typical picker had nothing in it and no way forward.
- Issue said nothing about Unplaced Devices, plans printing NTS, or a blank Systems Description.
- "Use default" ran off the panel, and a few lines broke the writing rules.

## What I fixed

- New Sheets, detail Sheets and Patching Sheets copy the set-wide title lines from the first Sheet that has them.
- Issue lists Unplaced Devices, plans with no Drawing Scale, and Sheets with a blank Systems Description, with Show me.
- The Typical picker says "No Typicals in this job yet. Add them in the Typicals panel."
- "Use default" wraps. Five passive messages now say "Plot can't …". Two empty-state lines match their buttons.

Typecheck is clean; 1855 tests pass. Five browser tests can't launch Chromium on this VM (wrong Playwright build) and fail before any Plot code runs.

Screenshots, desktop and phone: `docs/ui/build-v4/workflow-ux/shots/`.

## Backlog, most needed first

1. Front of the set: cover, legend with the Cable Types table, drawing list (cover session).
2. Set-wide revisions and title lines.
3. Pick a standard Drawing Scale from a list, or set NTS on purpose.
4. Issue names the PDF by revision and records what went out.
5. Closets, then the riser (risers session).
6. Wall fields, racks, panel layouts (their sessions).
7. Category, Series and tag-grammar editing (after KAL-496).
8. Schedule export saves into the job folder.
9. Titles for Sections G to O.
10. A writing-rules pass over the typical generator strings.

## Questions for Isaiah

1. Should editing Site or Address on one Sheet change every Sheet? I recommend yes, with Systems Description too.
2. Should Issue name the PDF by revision, like "Lincoln MS Rev B.pdf"? I recommend yes, keeping older ones.
3. Should Issue stop the set when a plan has no scale? I recommend a warning only, since aerial site plans print NTS on purpose.
