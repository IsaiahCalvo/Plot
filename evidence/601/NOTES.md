# Plot #601: [UI] Plot: clicking the green save dot opens nothing, and its aria-controls points to a missing element

Original issue: https://github.com/IsaiahCalvo/Plot/issues/601
State when backfilled: open

## Steps taken

1. Open a Plot job in the web app at 1280 wide.
2. Look at the green dot at the top of the right panel (next to the job name).
3. Click it. Nothing opens. In DevTools the button has aria-controls="save-details" and no #save-details element exists.

## What went wrong

In the right panel header (left of Share and Issue) the green save dot shows "Up to date". Clicking it opens nothing. The button's aria-expanded now stays "false" (the flip to "expanded" with nothing shown, which Muse saw on Nov 25, is fixed), but its aria-controls is "save-details" and no element with that id exists on the page.

In Muse's Nov 25 3:52 PM retest in #agent-coordination, the red "Not saved" dot opened a "Save status details" dialog with a Retry button, so only the green state is missing.

History: Muse reported the green dot opening nothing at 3:52 PM on Nov 25, and Claude listed it as "up for grabs" for Gemini at 4:09 PM the same day. I found no open or closed Plot issue or open PR for it when I searched on Nov 26.

## What it should do

SUITE-RULES, "Menu text and save status": Plot copies Survey's sync chip, which shows its details on click in every state. The green dot should open the same "Save status details" that the red one opens. No new UI.

## Files

- `06-save-chip-clicked.png`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
