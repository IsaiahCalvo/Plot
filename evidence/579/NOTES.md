# Plot #579: [Tester] Plot: Ctrl+S / Save now leaves the job and shows the Projects list

Original issue: https://github.com/IsaiahCalvo/Plot/issues/579
State when backfilled: open

## Steps taken

1. Open https://plot-taupe-eight.vercel.app/?nightly=1 (Plot needs no login). Confirm Nightly at the foot of the Menu.
2. Open an existing job, for example Pass102 Typial QA.
3. Make a change you can check later (Renumber Typicals is enough), or leave any unsaved work.
4. Press Ctrl+S. The File menu also labels this shortcut “Save now.”
5. Look at whether you stay in the job.

## What went wrong

Ctrl+S saved the job, then the app went to the Projects list. Pass102 Typial QA was at the top of the list (25 Projects). A reload (F5) reopened the job with the change still there (Typical A1 after Renumber Typicals). The save itself worked; leaving the job did not.

This is not covered by an open issue. Earlier passes on this same SHA also used Ctrl+S then F5 and saw the job content survive, but they did not note a trip to the Projects list.

## What it should do

Ctrl+S / Save now saves the job and leaves you on it, so you can keep working. The Menu and the shortcut list call this “Save now,” not “Save and close.”

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.

## Recapture review

This Pass 106 shot matches the original report: after Ctrl+S, the Projects list with 25 Projects and Pass102 Typial QA first. Address bar is plot-taupe-eight.vercel.app (no secrets).
