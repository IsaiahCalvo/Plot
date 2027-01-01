# Page by page spot read of issued sets (Nov 10, build v319)

Read each listed set's issued PDF page by page as printed pictures and report anything broken or wrong. Read only: change no job file, do not use ClickUp, do not use the person's device, ask nobody anything. /mnt/project-files is a network mount: trailing slashes on folders, never search the whole folder.

Sets are under /mnt/project-files/clickup-rebuilds/jobs/<Job>/ (one PDF each; take the newest .pdf if there are two).

Method: render every page with pdftoppm into your own scratch folder (about 80 dpi whole page; 200 dpi crops where you need to read) and look at every page. Use pdftotext to check Drawing List numbers against title blocks and against every cross reference ("See B03", Sheet columns in schedules, notes naming a Sheet or a Typical code like "Type V17").

Look for: words printing through symbols or other words; anything cut by the frame, title block or a white box; Drawing numbers or Typical codes that skip or that are named but do not exist; a schedule's Sheet column naming the wrong Sheet; counts that disagree between Legend, Device Count, schedules and Bill of Materials; blank or near-blank Sheets; "TBD", "undefined", "NaN", doubled words, stray brackets; the word "Plot" anywhere on a customer Sheet; title block fields that differ between Sheets (job name, address, scale label against bar scale); Devices off the plan or in an impossible spot; cable rows with no length or no To end; tiny type (under about 4.5 pt).

Not faults (already ruled): "--" in a bubble or Cables cell; "Unplaced" in a Sheet column; typed gear with no maker printing "TBD" is by design but still list it once per job as job data; pale or dirty backdrops on Avon, Calvary, Hazlet, South Amboy, Specialty Steel, St Leos (known, waiting on source plans); no site plan on Camden and the three Cape May satellites (known); Davion B01 ACP-1-01 under the IDF words and Kent B03 CR-2-02 under "IDF 1" (known, waiting on code).

Write your part to /mnt/project-files/clickup-rebuilds/audit-nov9/look11/spot-<your letter>.md: per job, a line per finding with page and Sheet number, what is wrong, how bad (high/medium/low), and owner (job data or code); write "clean" where a set is clean. Hand back a short summary: highs and mediums first.
