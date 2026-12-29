# Plot's scores

One score out of 100 per area, read off the built site in a real browser. Run it before and after a change, fix the
lowest line, run it again.

```
npm run site:build
CHROME=<chromium> SITE=dist-site node scripts/eval/run.mjs            # every area, about 5 minutes
CHROME=<chromium> SITE=dist-site node scripts/eval/run.mjs look speed # some of them
```

`OUT=scores.json` keeps the numbers.

| Area | What it checks |
| --- | --- |
| `files-in` | Every kind of file opens; odd PDF pages; bad files refused in plain words |
| `files-out` | PDF, PowerPoint, Visio, Excel, CAD and job files hold every page and mark, and open again |
| `drawing` | Each tool draws, undoes, redoes, and is there after a reload; two windows; no internet |
| `keys` | Everything can be reached with keys alone, and shows its ring |
| `windows` | Every button's window fits the screen and shuts |
| `odd` | Faults found by hand once: Back, half-typed words, a quick stroke, Undo in a hurry, a full disk, a part that won't load, photos, memory |
| `look` | Contrast, cut words, hover, press, cursor, sizes, places and motion, in light and dark |
| `speed` | Waits in milliseconds and frames that came late. Runs alone, after the rest |

A line that falls short names what it saw. Speed depends on the computer: compare runs on the same one.
