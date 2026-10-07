# Control sweep 3, every try

Made by `node scripts/control-sweep.mjs --round 3`, in three parts (see SWEEP-3.md). 970 tries, 114 to look at.

| Verdict | Where | Control | Did | What moved | Note |
| --- | --- | --- | --- | --- | --- |
| offpaper | Right panel on a locked G02 | Unlock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, lockedSources, plot.site.revisions.v1 |
| offpaper | Right panel on a locked C01 that is out of date | on | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, riser, plot.site.revisions.v1 |
| offpaper | Right panel on a locked C01 that is out of date | on | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, riser, plot.site.revisions.v1 |
| offpaper | Right panel on a locked C01 that is out of date | on | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, riser, plot.site.revisions.v1 |
| quiet | Issue dialog, whole set | on | clicked | dom | ="Underlay opacity" aria-valuetext="100%" style="--fill-pct:100% => ="Underlay opacity" aria-valuetext="100%" style="--fill-pct: 100%; |
| offpaper | View card, view turned 30° | None MDF (120) IDF 1 (110) | picked None | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | View card, view turned 30° | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | View card, view turned 30° | on | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | View card, view turned 30° | on | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | View card, view turned 30° | on | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | Schedule card: patching, real values | select\|data-print-sort=\|#0 | picked Switch port | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: patching, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: patching, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk | said: Failed to execute 'writeText' on 'Clipboard': Write permission denied. |
| offpaper | Schedule card: patching, real values | button\|data-paste-schedule=\|role=menuitem\|type=button\|#0 | clicked, then answered "Apply paste" | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: patching, real values | button\|data-apply-job-patching=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk | said: The test site keeps no job Excel file. Use Import Excel instead. |
| nottaken | Schedule card: patching, real values | Blank | picked "BLANK" in the Typical cell | dom, pixels, desk | the Typical cell does not show "BLANK" |
| refused | Schedule card: access, real values | Import .xlsx | clicked | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Point Name column. Keep the header row the export wrote. |
| refused | Schedule card: access, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk | said: Plot can't find the Point Name column. Keep the header row the export wrote. |
| offpaper | Schedule card: access, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: access, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Point Name column. Keep the header row the export wrote. |
| refused | Schedule card: access, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk | said: Failed to execute 'writeText' on 'Clipboard': Write permission denied. |
| nottaken | Schedule card: access, real values | ACP-1-01 | typed "ACP-1-01 2" in the Termination Enclosure cell | dom, pixels, desk, saved | the Termination Enclosure cell does not show "ACP-1-01 2" · saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 · PDF: words on page 9, 10, 12, 15, 16, 17 |
| refused | Schedule card: access, real values | L | typed "L 2" in the Cables cell | dom, pixels, desk | said: Cable L 2 is not in this Project's Cable Types |
| offpaper | Schedule card: cable, real values | select\|data-print-sort=\|#0 | picked From | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: cable, real values | Import .xlsx | clicked | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Cable Tag column. Keep the header row the export wrote. |
| refused | Schedule card: cable, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk | said: Plot can't find the Cable Tag column. Keep the header row the export wrote. |
| offpaper | Schedule card: cable, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: cable, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Cable Tag column. Keep the header row the export wrote. |
| refused | Schedule card: cable, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk | said: Failed to execute 'writeText' on 'Clipboard': Write permission denied. |
| offpaper | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Location | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Floor | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Device Name | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Description | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Termination Location | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Termination Board | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: av, real values | Import .xlsx | clicked | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Device Name column. Keep the header row the export wrote. |
| refused | Schedule card: av, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk | said: Plot can't find the Device Name column. Keep the header row the export wrote. |
| offpaper | Schedule card: av, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: av, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Device Name column. Keep the header row the export wrote. |
| refused | Schedule card: av, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk | said: Failed to execute 'writeText' on 'Clipboard': Write permission denied. |
| refused | Schedule card: av, real values | A1,L2,L3,L4,E1,E2 | typed "A1,L2,L3,L4,E1,E2 2" in the Cable cell | dom, pixels, desk | said: Cable E2 2 is not in this Project's Cable Types |
| refused | Schedule card: av, real values | A3 | typed "A3 2" in the Type cell | dom, pixels, desk | said: Typical A3 2 is not in this Project |
| refused | Schedule card: termination, real values | Import .xlsx | clicked | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Door column. Keep the header row the export wrote. |
| refused | Schedule card: termination, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk | said: Plot can't find the Door column. Keep the header row the export wrote. |
| offpaper | Schedule card: termination, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: termination, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Door column. Keep the header row the export wrote. |
| refused | Schedule card: termination, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk | said: Failed to execute 'writeText' on 'Clipboard': Write permission denied. |
| refused | Schedule card: cableTypes, real values | Import .xlsx | clicked | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Type column. Keep the header row the export wrote. |
| refused | Schedule card: cableTypes, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk | said: Plot can't find the Type column. Keep the header row the export wrote. |
| offpaper | Schedule card: cableTypes, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: cableTypes, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Type column. Keep the header row the export wrote. |
| refused | Schedule card: cableTypes, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk | said: Failed to execute 'writeText' on 'Clipboard': Write permission denied. |
| refused | Schedule card: cableTypes, real values | A1 | typed "A4" in the Type cell | dom, pixels, desk | said: Cable A4 is already in this Project |
| quiet | Right panel on A1 | Issue | clicked, then answered "Cancel" | dom | -rule"></div> <p class="menu-group">Drawing Scale · 3/64" = 1'-0" => -rule"></div> <p class="menu-group">Drawing Scale · No scale |
| quiet | Right panel on A2 | Issue | clicked, then answered "Cancel" | dom | -rule"></div> <p class="menu-group">Drawing Scale · 3/64" = 1'-0" => -rule"></div> <p class="menu-group">Drawing Scale · No scale |
| offpaper | Right panel on A2 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on A2 | 11 kinds | clicked | dom | -id="A2" data-focus="sheet" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: => -id="A2" data-focus="sheet" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-sl |
| offpaper | Right panel on A2 | Open the Cable Types table | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on A2 | Own Sheet | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on A3 | Issue | clicked, then answered "Cancel" | dom | -rule"></div> <p class="menu-group">Drawing Scale · 3/64" = 1'-0" => -rule"></div> <p class="menu-group">Drawing Scale · No scale |
| offpaper | Right panel on A3 | Own Sheet | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on G1 | Issue | clicked, then answered "Cancel" | dom | -rule"></div> <p class="menu-group">Drawing Scale · 3/64" = 1'-0" => -rule"></div> <p class="menu-group">Drawing Scale · No scale |
| offpaper | Right panel on G1 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on G2 | Issue | clicked, then answered "Cancel" | dom | -rule"></div> <p class="menu-group">Drawing Scale · 3/64" = 1'-0" => -rule"></div> <p class="menu-group">Drawing Scale · No scale |
| offpaper | Right panel on G2 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on G3 | Issue | clicked, then answered "Cancel" | dom | -rule"></div> <p class="menu-group">Drawing Scale · 3/64" = 1'-0" => -rule"></div> <p class="menu-group">Drawing Scale · No scale |
| offpaper | Right panel on G3 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | View card over Devices | None MDF (120) IDF 1 (110) | picked None | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | View card over Devices | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | Schedule card: camera, real values | select\|data-print-sort=\|#0 | picked Device Name | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: camera, real values | select\|data-print-sort=\|#0 | picked Floor | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: camera, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: camera, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: camera, real values | button\|data-paste-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: door, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: door, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | saved: the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on G4 | Issue | clicked, then answered "Cancel" | dom | -rule"></div> <p class="menu-group">Drawing Scale · 3/64" = 1'-0" => -rule"></div> <p class="menu-group">Drawing Scale · No scale |
| offpaper | Right panel on G4 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| broken | Right panel on G4 | Detach | press | dom, pixels, desk, saved | could not use it: locator.evaluate: Timeout 30000ms exceeded. · saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 · PDF: drawing on page 12 |
| offpaper | Right panel on G4 | Cable Schedule | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on G4 | How each cable length rounds to whole feet | picked Up, unless a tenth of a foot over | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on G4 | How each cable length rounds to whole feet | picked To the nearest foot | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on G5 | Issue | clicked, then answered "Cancel" | dom | -rule"></div> <p class="menu-group">Drawing Scale · 3/64" = 1'-0" => -rule"></div> <p class="menu-group">Drawing Scale · No scale |
| offpaper | Right panel on G5 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on G5 | Cable Schedule | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on G5 | How each cable length rounds to whole feet | picked Up, unless a tenth of a foot over | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on G5 | How each cable length rounds to whole feet | picked To the nearest foot | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on G6 | Issue | clicked, then answered "Cancel" | dom | -rule"></div> <p class="menu-group">Drawing Scale · 3/64" = 1'-0" => -rule"></div> <p class="menu-group">Drawing Scale · No scale |
| offpaper | Right panel on G6 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on G6 | Device Count and Bill of Materials | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on B1 | Lock plan | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on a draft Sheet | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, lockedSources, plot.site.revisions.v1 |
| offpaper | Right panel on a draft Sheet | Detach | clicked | dom, pixels, desk, saved | saved: project, sections, groups, plot.site.revisions.v1 |
| offpaper | Right panel on a draft Sheet | Patching Schedule | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, scheduleView, plot.site.revisions.v1 |
| offpaper | Right panel on a draft Sheet | Sheet name | typed "Patching Schedule 2 of 2 2" | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | Right panel on a draft Sheet | Off | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| dead | Right panel on a locked A3 that is out of date | Issue | clicked, then answered "Cancel" | nothing |  |
| offpaper | Right panel on a locked A3 that is out of date | Own Sheet | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, lastOpenSheetId, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A3 that is out of date | New attachment: its name. Enter adds it | typed "Test 1" | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, lastOpenSheetId, front, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A3 that is out of date | New RFI: what it asks. Enter adds it | typed "Test 1" | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, lastOpenSheetId, front, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A1 | Submittal number, like SE-011. Blank does not print | typed "SUB-001 2" | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, front, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A2 | Unlock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, lockedSources, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A2 | Open the Cable Types table | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, scheduleView, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A2 | ACP Access Control Panel | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, front, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A2 | C Camera | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, front, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A2 | CAT6 Category 6 Cable | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, front, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A2 | CR Card Reader | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, front, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A2 | DC Door Contact (Door Position Switch) | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, front, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A2 | IC Intercom | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, front, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A2 | MD Motion Detector | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, front, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A2 | OSDP Open Supervised Device Protocol | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, front, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A2 | REX Request to Exit | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, front, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A2 | SW Network Switch | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, front, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A2 | WAP Wireless Access Point | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, front, plot.site.revisions.v1 |

## Every try

| Verdict | Where | Control | Did | What moved | PDF |
| --- | --- | --- | --- | --- | --- |
| skip | Page tab context menu | Open | disabled | nothing |  |
| ok | Page tab context menu | Rename F2 | clicked | dom, pixels, desk |  |
| ok | Page tab context menu | Duplicate… | clicked | dom, pixels, desk |  |
| ok | Page tab context menu | Duplicate… | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Page tab context menu | Duplicate… | clicked, then answered "Duplicate" | dom, pixels, desk, saved |  |
| ok | Page tab context menu | Add Sheet after B01 | clicked | dom, pixels, desk, saved |  |
| skip | Page tab context menu | Move earlier Alt ↑ | disabled | nothing |  |
| ok | Page tab context menu | Move later Alt ↓ | clicked | dom, pixels, desk, saved |  |
| ok | Page tab context menu | Move to Section | picked A · Cover | dom, pixels, desk, saved |  |
| ok | Page tab context menu | Move to Section | picked C · Risers | dom, pixels, desk, saved |  |
| ok | Page tab context menu | Move to Section | picked D · Schedules | dom, pixels, desk, saved |  |
| ok | Page tab context menu | Move to Section | picked E | dom, pixels, desk, saved |  |
| ok | Page tab context menu | Move to Section | picked F | dom, pixels, desk, saved |  |
| ok | Page tab context menu | Move to Section | picked G · Wall Layouts and Rack Elevations | dom, pixels, desk, saved |  |
| ok | Page tab context menu | 1 | typed "1.25" | dom, pixels, desk |  |
| ok | Page tab context menu | In the set | clicked | dom, pixels, desk, saved |  |
| ok | Page tab context menu | Delete… Del | clicked | dom, pixels, desk |  |
| ok | Page tab context menu | Delete… Del | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Page tab context menu | Delete… Del | clicked, then answered "Delete Sheet" | dom, pixels, desk, saved |  |
| ok | Right panel on a locked G02 | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked G02 | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked G02 | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel on a locked G02 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked G02 | Made by Plot | clicked | dom, pixels |  |
| offpaper | Right panel on a locked G02 | Unlock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on a locked G02 | Detach | clicked | dom, pixels, desk, saved | words on page 4; drawing on page 10 |
| ok | Right panel on a locked G02 | on | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked G02 | 30 Devices home here | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked G02 | Sheet | clicked | dom, pixels |  |
| ok | Right panel on a locked G02 | Sheet name | typed "Wall Layouts and Rack Elevations 1 of 2 2" | dom, pixels, desk, saved | words on page 3, 10 |
| ok | Right panel on a locked G02 | Off | clicked | dom, pixels, desk, saved | words on page 10 |
| ok | Right panel on a locked G02 | On | clicked | dom, pixels |  |
| ok | Right panel on a locked C01 that is out of date | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 that is out of date | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 that is out of date | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel on a locked C01 that is out of date | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked C01 that is out of date | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on a locked C01 that is out of date | Update | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Right panel on a locked C01 that is out of date | Compare | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 that is out of date | Detach | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Right panel on a locked C01 that is out of date | on | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked C01 that is out of date | MDF (120), IDF 1 (110) | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 that is out of date | 1 backbone | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 that is out of date | Main closet. Backbone cables run here. | picked MDF (120) | dom, pixels, desk, saved | words on page 4, 7, 8, 9, 10, 11… |
| offpaper | Right panel on a locked C01 that is out of date | on | clicked | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a locked C01 that is out of date | on | clicked | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a locked C01 that is out of date | on | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on a locked C01 that is out of date | Sheet | clicked | dom, pixels |  |
| ok | Right panel on a locked C01 that is out of date | Sheet name | typed "Security Systems Riser 2" | dom, pixels, desk, saved | words on page 3, 6 |
| ok | Right panel on a locked C01 that is out of date | Off | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Right panel on a locked C01 that is out of date | On | clicked | dom, pixels |  |
| ok | Issue dialog, whole set | Close | clicked | dom, pixels, desk |  |
| quiet | Issue dialog, whole set | on | clicked | dom |  |
| ok | Issue dialog, whole set | on | clicked | dom, pixels, desk |  |
| ok | Issue dialog, whole set | Show me | clicked | dom, pixels, desk |  |
| ok | Issue dialog, whole set | on | clicked | dom, pixels, desk |  |
| ok | Issue dialog, whole set | Revision | typed "1.25" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog, whole set | Date | typed "12.5" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog, whole set | Description | typed "Revision 1 2" | dom, pixels, desk, download |  |
| ok | Issue dialog, whole set | Reflects | typed "Sample drawings 2" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog, whole set | By | typed "EDC 2" | dom, pixels, desk, download |  |
| ok | Issue dialog, whole set | on | clicked | dom, pixels, desk |  |
| ok | Issue dialog, whole set | 10 | typed "12.5" | dom, pixels, desk, download |  |
| ok | Issue dialog, whole set | 0.3 | typed "0.38" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog, whole set | 0.06 | typed "0.08" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog, whole set | 0.35 | typed "0.44" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog, whole set | 0.48 | typed "0.6" | dom, pixels, desk, download |  |
| ok | Issue dialog, whole set | 0.28 | typed "0.35" | dom, pixels, desk, download |  |
| ok | Issue dialog, whole set | Cancel | clicked | dom, pixels, desk |  |
| ok | Issue dialog, whole set | Issue PDF | clicked | dom, pixels, desk, download |  |
| ok | View card, view turned 30° | MDF (120) | typed "MDF (120) 2" | dom, pixels, desk, saved | words on page 4 |
| offpaper | View card, view turned 30° | None MDF (120) IDF 1 (110) | picked None | dom, pixels, desk, saved | no change |
| ok | View card, view turned 30° | None MDF (120) IDF 1 (110) | picked IDF 1 (110) | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 1/32" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 3/64" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 1/16" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 3/32" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 3/16" = 1'-0" | dom, pixels, desk, saved | words on page 4; drawing on page 6, 10, 11, 16, 19, 21… |
| ok | View card, view turned 30° | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 1/4" = 1'-0" | dom, pixels, desk, saved | words on page 4; drawing on page 6, 10, 11, 16, 19, 21… |
| ok | View card, view turned 30° | 0° 30° 90° 180° 270° | picked 0° | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | 0° 30° 90° 180° 270° | picked 90° | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | 0° 30° 90° 180° 270° | picked 180° | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | 0° 30° 90° 180° 270° | picked 270° | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | None Box Cloud | picked Box | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | None Box Cloud | picked Cloud | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | Rectangle Draw a shape Notch top left Notch top right Notch | picked Draw a shape | dom, pixels, desk |  |
| ok | View card, view turned 30° | Rectangle Draw a shape Notch top left Notch top right Notch | picked Notch top left | dom, pixels, desk, saved | drawing on page 4 |
| ok | View card, view turned 30° | Rectangle Draw a shape Notch top left Notch top right Notch | picked Notch top right | dom, pixels, desk, saved | drawing on page 4 |
| ok | View card, view turned 30° | Rectangle Draw a shape Notch top left Notch top right Notch | picked Notch bottom right | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | Rectangle Draw a shape Notch top left Notch top right Notch | picked Notch bottom left | dom, pixels, desk, saved | drawing on page 4 |
| offpaper | View card, view turned 30° | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | View card, view turned 30° | Pan | clicked | dom, pixels, desk |  |
| offpaper | View card, view turned 30° | on | clicked | dom, pixels, desk, saved | no change |
| offpaper | View card, view turned 30° | on | clicked | dom, pixels, desk, saved | no change |
| offpaper | View card, view turned 30° | on | clicked | dom, pixels, desk, saved | no change |
| ok | View card, view turned 30° | Delete | clicked | dom, pixels, desk, saved | words on page 4 |
| ok | Working inside a view turned 30° | Marquee around SW-1-01 | picks SW-1-01, the Device that looks inside the box | nothing |  |
| ok | Working inside a view turned 30° | Drag SW-1-01 70 px | the Device lands under the cursor | nothing |  |
| ok | Working inside a view turned 30° | Resize SW-1-01 from its corner | the Device grows the way the handle is pulled | nothing |  |
| ok | Working inside a view turned 30° | Drop a library block | the block lands with its middle under the click | nothing |  |
| ok | Schedule card: patching, real values | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | Full width | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: patching, real values | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | 23 pages became 21; words on page 1, 2, 3, 4, 5, 6… |
| skip | Schedule card: patching, real values | on | disabled | nothing |  |
| ok | Schedule card: patching, real values | on | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching, real values | Print Description earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching, real values | on | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching, real values | Print Location earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching, real values | Print Switch earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching, real values | Print Switch port earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching, real values | Print Patch-panel port earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching, real values | Print VLAN earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching, real values | Print IP earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching, real values | Print Subnet mask earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching, real values | Print Gateway earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching, real values | Print MAC earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching, real values | select\|data-print-sort=\|#0 | picked Tag | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching, real values | select\|data-print-sort=\|#0 | picked Description | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching, real values | select\|data-print-sort=\|#0 | picked Location | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching, real values | select\|data-print-sort=\|#0 | picked Switch | dom, pixels, desk, saved | words on page 7 |
| offpaper | Schedule card: patching, real values | select\|data-print-sort=\|#0 | picked Switch port | dom, pixels, desk, saved | no change |
| ok | Schedule card: patching, real values | select\|data-print-sort=\|#0 | picked Patch-panel port | dom, pixels, desk, saved | words on page 7, 8 |
| skip | Schedule card: patching, real values | on | disabled | nothing |  |
| ok | Schedule card: patching, real values | Import .xlsx | clicked | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | Import .xlsx | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx, then answered "Cancel" | dom, pixels, desk |  |
| offpaper | Schedule card: patching, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: patching, real values | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk, saved |  |
| ok | Schedule card: patching, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it, then answered "Cancel" | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| refused | Schedule card: patching, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | button\|data-paste-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | button\|data-paste-schedule=\|role=menuitem\|type=button\|#0 | clicked, then answered "Cancel" | dom, pixels, desk |  |
| offpaper | Schedule card: patching, real values | button\|data-paste-schedule=\|role=menuitem\|type=button\|#0 | clicked, then answered "Apply paste" | dom, pixels, desk, saved | no change |
| ok | Schedule card: patching, real values | button\|data-fill-rooms=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| refused | Schedule card: patching, real values | button\|data-apply-job-patching=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | Close the schedule | clicked | dom, pixels, desk |  |
| skip | Schedule card: patching, real values | MDF (120) | disabled | nothing |  |
| ok | Schedule card: patching, real values | ACP-1-01 | typed "ACP-1-91" in the Tag cell | dom, pixels, desk, saved | drawing on page 4, 6, 7, 9, 10, 12… |
| ok | Schedule card: patching, real values | td\|data-x=2\|data-y=0\|#0 | typed "Sweep 3" in the Description cell | dom, pixels, desk, saved | words on page 7 |
| skip | Schedule card: patching, real values | B01 | disabled | nothing |  |
| ok | Schedule card: patching, real values | MDF 120 | typed "MDF 120 2" in the Location cell | dom, pixels, desk, saved | words on page 7 |
| ok | Schedule card: patching, real values | td\|data-x=5\|data-y=0\|#0 | typed "SW-1-01" in the Switch cell | dom, pixels, desk, saved | words on page 7 |
| ok | Schedule card: patching, real values | td\|data-x=6\|data-y=0\|#0 | typed "7" in the Switch port cell | dom, pixels, desk, saved | words on page 7 |
| nottaken | Schedule card: patching, real values | Blank | picked "BLANK" in the Typical cell | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Schedule card: access, real values | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: access, real values | Full width | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: access, real values | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: access, real values | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| ok | Schedule card: access, real values | on | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | on | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | Print Termination Enclosure earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| skip | Schedule card: access, real values | on | disabled | nothing |  |
| ok | Schedule card: access, real values | Print Point Name earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | Print Floor earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | Print Point Description earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | Print Access Control Board earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | Print Device List earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | Print Cables earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | Print Access Control Board Terminations earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | Print Lock Power Terminations earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | Print Device Power Terminations earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | Print Typical Wiring Detail earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | Print Lock Type (Fail Safe/Secure) earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | Print Unlock on FA earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | Print Notes earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | select\|data-print-sort=\|#0 | picked Termination Location | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | select\|data-print-sort=\|#0 | picked Termination Enclosure | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | select\|data-print-sort=\|#0 | picked Point Name | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | select\|data-print-sort=\|#0 | picked Floor | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | select\|data-print-sort=\|#0 | picked Point Description | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | select\|data-print-sort=\|#0 | picked Access Control Board | dom, pixels, desk, saved | words on page 17 |
| skip | Schedule card: access, real values | on | disabled | nothing |  |
| refused | Schedule card: access, real values | Import .xlsx | clicked | dom, pixels, desk |  |
| refused | Schedule card: access, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| offpaper | Schedule card: access, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: access, real values | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: access, real values | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk, saved |  |
| refused | Schedule card: access, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: access, real values | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| refused | Schedule card: access, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: access, real values | Close the schedule | clicked | dom, pixels, desk |  |
| skip | Schedule card: access, real values | MDF (120) | disabled | nothing |  |
| nottaken | Schedule card: access, real values | ACP-1-01 | typed "ACP-1-01 2" in the Termination Enclosure cell | dom, pixels, desk, saved | words on page 9, 10, 12, 15, 16, 17 |
| ok | Schedule card: access, real values | D-1-02 | typed "D-1-92" in the Point Name cell | dom, pixels, desk, saved | words on page 10, 17; drawing on page 16 |
| skip | Schedule card: access, real values | 1 | disabled | nothing |  |
| ok | Schedule card: access, real values | Exterior | typed "Exterior 2" in the Point Description cell | dom, pixels, desk, saved | words on page 12, 17 |
| skip | Schedule card: access, real values | A (LP1502) | disabled | nothing |  |
| skip | Schedule card: access, real values | CR(T1),DC(T1),REX(T1),LU(T1) | disabled | nothing |  |
| refused | Schedule card: access, real values | L | typed "L 2" in the Cables cell | dom, pixels, desk |  |
| skip | Schedule card: access, real values | CR(L1)-Reader 2 / DC(L3)-Reader 2 IN3 / REX(L2)-Reader 2 IN4 | disabled | nothing |  |
| skip | Schedule card: access, real values | LPS1-1-01 / LU(L4)-Output 2 | disabled | nothing |  |
| skip | Schedule card: access, real values | td\|data-x=10\|data-y=0\|#0 | disabled | nothing |  |
| ok | Schedule card: access, real values | A1(L01) | typed "A2(L01)" in the Typical Wiring Detail cell | dom, pixels, desk, saved | words on page 4, 12, 14, 15, 16, 17 |
| skip | Schedule card: access, real values | Fail Safe | disabled | nothing |  |
| ok | Schedule card: access, real values | Yes | typed "No" in the Unlock on FA cell | dom, pixels, desk, saved | words on page 12, 15, 17 |
| ok | Schedule card: access, real values | td\|data-x=14\|data-y=0\|#0 | typed "Sweep 3" in the Notes cell | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Schedule card: cable, real values | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: cable, real values | Full width | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: cable, real values | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: cable, real values | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | 23 pages became 21; words on page 1, 2, 3, 4, 5, 6… |
| skip | Schedule card: cable, real values | on | disabled | nothing |  |
| ok | Schedule card: cable, real values | on | clicked | dom, pixels, desk, saved | words on page 12, 13 |
| ok | Schedule card: cable, real values | Print Cable earlier | clicked | dom, pixels, desk, saved | words on page 12, 13 |
| ok | Schedule card: cable, real values | on | clicked | dom, pixels, desk, saved | words on page 12, 13 |
| ok | Schedule card: cable, real values | Print Cable Type earlier | clicked | dom, pixels, desk, saved | words on page 12, 13 |
| ok | Schedule card: cable, real values | Print From earlier | clicked | dom, pixels, desk, saved | words on page 12, 13 |
| ok | Schedule card: cable, real values | Print Location earlier | clicked | dom, pixels, desk, saved | words on page 12, 13 |
| ok | Schedule card: cable, real values | Print Termination Location earlier | clicked | dom, pixels, desk, saved | words on page 12, 13 |
| ok | Schedule card: cable, real values | Print To earlier | clicked | dom, pixels, desk, saved | words on page 12, 13 |
| ok | Schedule card: cable, real values | Print Terminations earlier | clicked | dom, pixels, desk, saved | words on page 12, 13 |
| ok | Schedule card: cable, real values | Print Pathway earlier | clicked | dom, pixels, desk, saved | words on page 12, 13 |
| ok | Schedule card: cable, real values | Print Length earlier | clicked | dom, pixels, desk, saved | words on page 12, 13 |
| ok | Schedule card: cable, real values | Print Typical earlier | clicked | dom, pixels, desk, saved | words on page 12, 13 |
| ok | Schedule card: cable, real values | Print Sheet earlier | clicked | dom, pixels, desk, saved | words on page 12, 13 |
| ok | Schedule card: cable, real values | select\|data-print-sort=\|#0 | picked Cable Tag | dom, pixels, desk, saved | words on page 12 |
| ok | Schedule card: cable, real values | select\|data-print-sort=\|#0 | picked Cable | dom, pixels, desk, saved | words on page 12, 13 |
| ok | Schedule card: cable, real values | select\|data-print-sort=\|#0 | picked Cable Type | dom, pixels, desk, saved | words on page 12, 13 |
| offpaper | Schedule card: cable, real values | select\|data-print-sort=\|#0 | picked From | dom, pixels, desk, saved | no change |
| ok | Schedule card: cable, real values | select\|data-print-sort=\|#0 | picked Location | dom, pixels, desk, saved | words on page 12, 13 |
| ok | Schedule card: cable, real values | select\|data-print-sort=\|#0 | picked Termination Location | dom, pixels, desk, saved | words on page 12 |
| skip | Schedule card: cable, real values | on | disabled | nothing |  |
| refused | Schedule card: cable, real values | Import .xlsx | clicked | dom, pixels, desk |  |
| refused | Schedule card: cable, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| offpaper | Schedule card: cable, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: cable, real values | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: cable, real values | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk, saved |  |
| refused | Schedule card: cable, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: cable, real values | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| refused | Schedule card: cable, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: cable, real values | Close the schedule | clicked | dom, pixels, desk |  |
| ok | Schedule card: cable, real values | C-01-01 | typed "C-01-91" in the Cable Tag cell | dom, pixels, desk, saved | drawing on page 12 |
| skip | Schedule card: cable, real values | A1 | disabled | nothing |  |
| skip | Schedule card: cable, real values | Ethernet, Data (CAT 6), 23AWG – 4P | disabled | nothing |  |
| skip | Schedule card: cable, real values | C-1-01 | disabled | nothing |  |
| ok | Schedule card: cable, real values | Corridor | typed "Corridor 2" in the Location cell | dom, pixels, desk, saved | words on page 8, 12, 20 |
| skip | Schedule card: cable, real values | IDF 1 (110) | disabled | nothing |  |
| skip | Schedule card: cable, real values | SW-1-02 port 1 | disabled | nothing |  |
| skip | Schedule card: cable, real values | td\|data-x=7\|data-y=0\|#0 | disabled | nothing |  |
| skip | Schedule card: cable, real values | Home run to IDF 1 | disabled | nothing |  |
| skip | Schedule card: cable, real values | 137 ft | disabled | nothing |  |
| skip | Schedule card: cable, real values | N1 | disabled | nothing |  |
| skip | Schedule card: cable, real values | B01 | disabled | nothing |  |
| ok | Schedule card: cable, real values | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Schedule card: av, real values | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: av, real values | Full width | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: av, real values | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: av, real values | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| ok | Schedule card: av, real values | on | clicked | dom, pixels, desk, saved | words on page 18 |
| ok | Schedule card: av, real values | on | clicked | dom, pixels, desk, saved | words on page 18 |
| ok | Schedule card: av, real values | Print Floor earlier | clicked | dom, pixels, desk, saved | words on page 18 |
| skip | Schedule card: av, real values | on | disabled | nothing |  |
| ok | Schedule card: av, real values | Print Device Name earlier | clicked | dom, pixels, desk, saved | words on page 18 |
| ok | Schedule card: av, real values | Print Description earlier | clicked | dom, pixels, desk, saved | words on page 18 |
| ok | Schedule card: av, real values | Print Termination Location earlier | clicked | dom, pixels, desk, saved | words on page 18 |
| ok | Schedule card: av, real values | Print Termination Board earlier | clicked | dom, pixels, desk, saved | words on page 18 |
| ok | Schedule card: av, real values | Print Termination Port earlier | clicked | dom, pixels, desk, saved | words on page 18 |
| ok | Schedule card: av, real values | Print Cable earlier | clicked | dom, pixels, desk, saved | words on page 18 |
| ok | Schedule card: av, real values | Print Type earlier | clicked | dom, pixels, desk, saved | words on page 18 |
| ok | Schedule card: av, real values | Print Manufacturer earlier | clicked | dom, pixels, desk, saved | words on page 18 |
| ok | Schedule card: av, real values | Print Model Number earlier | clicked | dom, pixels, desk, saved | words on page 18 |
| ok | Schedule card: av, real values | Print Tap earlier | clicked | dom, pixels, desk, saved | words on page 18 |
| ok | Schedule card: av, real values | Print Cable Tag earlier | clicked | dom, pixels, desk, saved | words on page 18 |
| ok | Schedule card: av, real values | Print IP Address earlier | clicked | dom, pixels, desk, saved | words on page 18 |
| ok | Schedule card: av, real values | Print Notes earlier | clicked | dom, pixels, desk, saved | words on page 18 |
| offpaper | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Location | dom, pixels, desk, saved | no change |
| offpaper | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Floor | dom, pixels, desk, saved | no change |
| offpaper | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Device Name | dom, pixels, desk, saved | no change |
| offpaper | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Description | dom, pixels, desk, saved | no change |
| offpaper | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Termination Location | dom, pixels, desk, saved | no change |
| offpaper | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Termination Board | dom, pixels, desk, saved | no change |
| skip | Schedule card: av, real values | on | disabled | nothing |  |
| refused | Schedule card: av, real values | Import .xlsx | clicked | dom, pixels, desk |  |
| refused | Schedule card: av, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| offpaper | Schedule card: av, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: av, real values | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: av, real values | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk, saved |  |
| refused | Schedule card: av, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: av, real values | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| refused | Schedule card: av, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: av, real values | Close the schedule | clicked | dom, pixels, desk |  |
| ok | Schedule card: av, real values | Exterior | typed "Exterior 2" in the Location cell | dom, pixels, desk, saved | words on page 7, 12, 18 |
| skip | Schedule card: av, real values | 1 | disabled | nothing |  |
| ok | Schedule card: av, real values | IC-1-01 | typed "IC-1-91" in the Device Name cell | dom, pixels, desk, saved | drawing on page 4, 6, 7, 10, 12, 18 |
| ok | Schedule card: av, real values | Video Intercom | typed "Video Intercom 2" in the Description cell | dom, pixels, desk, saved | words on page 7, 18 |
| skip | Schedule card: av, real values | MDF (120) | disabled | nothing |  |
| skip | Schedule card: av, real values | SW-1-01 | disabled | nothing |  |
| skip | Schedule card: av, real values | 25 | disabled | nothing |  |
| refused | Schedule card: av, real values | A1,L2,L3,L4,E1,E2 | typed "A1,L2,L3,L4,E1,E2 2" in the Cable cell | dom, pixels, desk |  |
| refused | Schedule card: av, real values | A3 | typed "A3 2" in the Type cell | dom, pixels, desk |  |
| skip | Schedule card: av, real values | Verkada | disabled | nothing |  |
| skip | Schedule card: av, real values | TD53 | disabled | nothing |  |
| skip | Schedule card: av, real values | td\|data-x=11\|data-y=0\|#0 | disabled | nothing |  |
| skip | Schedule card: av, real values | IC-01-07, REX-D-01-07, DC-D-01-07, LU-D-01-07, IC-D-01-07, R | disabled | nothing |  |
| ok | Schedule card: av, real values | td\|data-x=13\|data-y=0\|#0 | typed "10.1.20.45" in the IP Address cell | dom, pixels, desk, saved | words on page 7, 18 |
| skip | Schedule card: av, real values | td\|data-x=14\|data-y=0\|#0 | disabled | nothing |  |
| ok | Schedule card: av, real values | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Schedule card: termination, real values | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: termination, real values | Full width | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: termination, real values | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| refused | Schedule card: termination, real values | Import .xlsx | clicked | dom, pixels, desk |  |
| refused | Schedule card: termination, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| offpaper | Schedule card: termination, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: termination, real values | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: termination, real values | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk, saved |  |
| refused | Schedule card: termination, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: termination, real values | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| refused | Schedule card: termination, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: termination, real values | Close the schedule | clicked | dom, pixels, desk |  |
| skip | Schedule card: termination, real values | ACP-1-01 | disabled | nothing |  |
| ok | Schedule card: termination, real values | A | typed "B" in the Position cell | dom, pixels, desk, saved | words on page 10, 12, 16, 17 |
| skip | Schedule card: termination, real values | LP1502 | disabled | nothing |  |
| ok | Schedule card: termination, real values | D-1-06 | typed "D-1-06 2" in the Door cell | dom, pixels, desk, saved | words on page 10, 16, 17 |
| ok | Schedule card: termination, real values | Reader 1 | typed "Reader 2" in the Port cell | dom, pixels, desk, saved | words on page 10, 12, 16, 17 |
| skip | Schedule card: termination, real values | A1 (L01) | disabled | nothing |  |
| skip | Schedule card: termination, real values | L1, L3, L4, L2 | disabled | nothing |  |
| skip | Schedule card: termination, real values | LPS1-1-01-PDB1 Output 1 | disabled | nothing |  |
| ok | Schedule card: termination, real values | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Schedule card: cableTypes, real values | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: cableTypes, real values | Full width | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: cableTypes, real values | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| refused | Schedule card: cableTypes, real values | Import .xlsx | clicked | dom, pixels, desk |  |
| refused | Schedule card: cableTypes, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| offpaper | Schedule card: cableTypes, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: cableTypes, real values | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: cableTypes, real values | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk, saved |  |
| refused | Schedule card: cableTypes, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: cableTypes, real values | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| refused | Schedule card: cableTypes, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: cableTypes, real values | Close the schedule | clicked | dom, pixels, desk |  |
| refused | Schedule card: cableTypes, real values | A1 | typed "A4" in the Type cell | dom, pixels, desk |  |
| ok | Schedule card: cableTypes, real values | 23AWG – 4P | typed "23AWG – 4P 2" in the Description cell | dom, pixels, desk, saved | words on page 2, 12, 13, 14 |
| ok | Schedule card: cableTypes, real values | Ethernet, Data (CAT 6) | typed "Ethernet, Data (CAT 6) 2" in the Applications cell | dom, pixels, desk, saved | words on page 2, 12, 13, 14 |
| ok | Schedule card: cableTypes, real values | Plenum, Indoor | typed "Plenum, Indoor 2" in the Installation cell | dom, pixels, desk, saved | words on page 2 |
| ok | Schedule card: cableTypes, real values | Belden | typed "Belden 2" in the Manufacturer cell | dom, pixels, desk, saved | words on page 2, 14 |
| ok | Schedule card: cableTypes, real values | 24130091000 | typed "24130091000 2" in the Part No. cell | dom, pixels, desk, saved | words on page 2, 14 |
| skip | Schedule card: cableTypes, real values | Yes | disabled | nothing |  |
| ok | Schedule card: cableTypes, real values | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Right panel on A1 | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on A1 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on A1 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on A1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A1 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on A1 | Lock | clicked | dom, pixels, desk, saved | words on page 1 |
| ok | Right panel on A1 | Detach | clicked | dom, pixels, desk, saved | words on page 1 |
| ok | Right panel on A1 | on | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A1 | Sample School | clicked | dom, pixels, desk |  |
| ok | Right panel on A1 | Title block, on every Sheet | clicked | dom, pixels, desk |  |
| ok | Right panel on A1 | Cover settings below | clicked | dom, pixels |  |
| ok | Right panel on A1 | Cover | clicked | dom, pixels |  |
| ok | Right panel on A1 | Job number. Prints as Project Number only when you type one | typed "SAMPLE-01 2" | dom, pixels, desk, saved | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A1 | Submittal number, like SE-011. Blank does not print | typed "SUB-001 2" | dom, pixels, desk, saved | words on page 1 |
| ok | Right panel on A1 | What the set reflects, like Up to Bulletin 8 | typed "Sample drawings 2" | dom, pixels, desk, saved | words on page 1, 3 |
| ok | Right panel on A1 | Status | picked Submitted | dom, pixels, desk, saved | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A1 | Status | picked For Record | dom, pixels, desk, saved | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A1 | Status | picked As Built | dom, pixels, desk, saved | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A1 | Status | picked Custom | dom, pixels, desk, saved | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A1 | Sheet | clicked | dom, pixels |  |
| ok | Right panel on A1 | Sheet name | typed "Cover Page 2" | dom, pixels, desk, saved | words on page 1, 3 |
| ok | Right panel on A1 | Off | clicked | dom, pixels, desk, saved | words on page 1 |
| ok | Right panel on A1 | On | clicked | dom, pixels |  |
| ok | Right panel on A2 | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on A2 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on A2 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on A2 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A2 | Made by Plot | clicked | dom, pixels |  |
| offpaper | Right panel on A2 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on A2 | Detach | clicked | dom, pixels, desk, saved | drawing on page 2 |
| ok | Right panel on A2 | on | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| quiet | Right panel on A2 | 11 kinds | clicked | dom |  |
| ok | Right panel on A2 | 37 cable types | clicked | dom, pixels, desk |  |
| ok | Right panel on A2 | 8 Typicals | clicked | dom, pixels, desk |  |
| ok | Right panel on A2 | Legend symbols | clicked | dom, pixels |  |
| ok | Right panel on A2 | Verkada CD53 5 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Verkada CB53-E 3 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Verkada CH53-E 3 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | C Camera 12 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | CR Card Reader 6 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | DC Door Contact (Door Position Switch) 6 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | MD Motion Detector 1 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | ACP Access Control Panel 1 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | IC Intercom 1 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Switch 2 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | WAP Wireless Access Point 14 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Legend rows | clicked | dom, pixels |  |
| ok | Right panel on A2 | Words for row 1. Clear it for Plot's words | typed "Verkada CD53 2" | dom, pixels, desk, saved | words on page 2 |
| skip | Right panel on A2 | Move Verkada CD53 up | disabled | nothing |  |
| ok | Right panel on A2 | Move Verkada CD53 down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Words for row 2. Clear it for Plot's words | typed "Verkada CB53-E 2" | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Verkada CB53-E up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Verkada CB53-E down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Words for row 3. Clear it for Plot's words | typed "Verkada CH53-E 2" | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Verkada CH53-E up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Verkada CH53-E down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Camera up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Camera down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Card Reader up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Card Reader down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Door Contact (Door Position Switch) up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Door Contact (Door Position Switch) down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Motion Detector up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Motion Detector down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Access Control Panel up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Access Control Panel down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Intercom up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Intercom down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Switch up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Switch down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | Move Wireless Access Point up | clicked | dom, pixels, desk, saved | words on page 2 |
| skip | Right panel on A2 | Move Wireless Access Point down | disabled | nothing |  |
| ok | Right panel on A2 | Cable Types | clicked | dom, pixels |  |
| offpaper | Right panel on A2 | Open the Cable Types table | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on A2 | New Cable Type code. Enter adds it | typed "Test 1" | dom, pixels |  |
| ok | Right panel on A2 | Abbreviations | clicked | dom, pixels |  |
| ok | Right panel on A2 | ACP Access Control Panel | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | C Camera | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | CAT6 Category 6 Cable | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | CR Card Reader | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | DC Door Contact (Door Position Switch) | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | IC Intercom | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | MD Motion Detector | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | OSDP Open Supervised Device Protocol | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | REX Request to Exit | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | SW Network Switch | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | WAP Wireless Access Point | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | New abbreviation code | typed "Test 1" | dom, pixels |  |
| ok | Right panel on A2 | What the code means. Enter adds it | typed "Test 1" | dom, pixels |  |
| ok | Right panel on A2 | Drawing List | clicked | dom, pixels |  |
| offpaper | Right panel on A2 | Own Sheet | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on A2 | On Legend | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A2 | Sheet | clicked | dom, pixels |  |
| ok | Right panel on A2 | Sheet name | typed "Legend 2" | dom, pixels, desk, saved | words on page 2, 3 |
| ok | Right panel on A2 | Off | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on A2 | On | clicked | dom, pixels |  |
| ok | Right panel on A3 | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on A3 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on A3 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on A3 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A3 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on A3 | Lock | clicked | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on A3 | Detach | clicked | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on A3 | on | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A3 | 23 Sheets | clicked | dom, pixels, desk |  |
| ok | Right panel on A3 | Drawing List | clicked | dom, pixels |  |
| offpaper | Right panel on A3 | Own Sheet | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on A3 | On Legend | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A3 | Attached documents | clicked | dom, pixels |  |
| ok | Right panel on A3 | New attachment: its name. Enter adds it | typed "Test 1" | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on A3 | Attach a PDF as a new row | gave it sweep-plan.pdf | dom, pixels, desk, saved | 23 pages became 24; words on page 3 |
| ok | Right panel on A3 | Pending RFIs | clicked | dom, pixels |  |
| ok | Right panel on A3 | New RFI: the GC's number | typed "Test 1" | dom, pixels |  |
| ok | Right panel on A3 | New RFI: your number | typed "Test 1" | dom, pixels |  |
| ok | Right panel on A3 | New RFI: what it asks. Enter adds it | typed "Test 1" | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on A3 | Sheet | clicked | dom, pixels |  |
| ok | Right panel on A3 | Sheet name | typed "Drawing List 2" | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on A3 | Off | clicked | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on A3 | On | clicked | dom, pixels |  |
| ok | Right panel on G1 | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on G1 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on G1 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on G1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G1 | Made by Plot | clicked | dom, pixels |  |
| offpaper | Right panel on G1 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on G1 | Detach | clicked | dom, pixels, desk, saved | drawing on page 9 |
| ok | Right panel on G1 | on | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G1 | Wall Layouts and Rack Elevations 1 of 2 | clicked | dom, pixels, desk |  |
| ok | Right panel on G1 | Wall Layouts and Rack Elevations 2 of 2 | clicked | dom, pixels, desk |  |
| ok | Right panel on G1 | Sheet | clicked | dom, pixels |  |
| ok | Right panel on G1 | Sheet name | typed "Enclosure Schedule 2" | dom, pixels, desk, saved | words on page 3, 9 |
| ok | Right panel on G1 | Off | clicked | dom, pixels, desk, saved | words on page 9 |
| ok | Right panel on G1 | On | clicked | dom, pixels |  |
| ok | Right panel on G2 | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on G2 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on G2 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on G2 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G2 | Made by Plot | clicked | dom, pixels |  |
| offpaper | Right panel on G2 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on G2 | Detach | clicked | dom, pixels, desk, saved | words on page 4; drawing on page 10 |
| ok | Right panel on G2 | on | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G2 | 30 Devices home here | clicked | dom, pixels, desk |  |
| ok | Right panel on G2 | Sheet | clicked | dom, pixels |  |
| ok | Right panel on G2 | Sheet name | typed "Wall Layouts and Rack Elevations 1 of 2 2" | dom, pixels, desk, saved | words on page 3, 10 |
| ok | Right panel on G2 | Off | clicked | dom, pixels, desk, saved | words on page 10 |
| ok | Right panel on G2 | On | clicked | dom, pixels |  |
| ok | Right panel on G3 | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on G3 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on G3 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on G3 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G3 | Made by Plot | clicked | dom, pixels |  |
| offpaper | Right panel on G3 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on G3 | Detach | clicked | dom, pixels, desk, saved | words on page 4; drawing on page 11 |
| ok | Right panel on G3 | on | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G3 | 14 Devices home here | clicked | dom, pixels, desk |  |
| ok | Right panel on G3 | Sheet | clicked | dom, pixels |  |
| ok | Right panel on G3 | Sheet name | typed "Wall Layouts and Rack Elevations 2 of 2 2" | dom, pixels, desk, saved | words on page 3, 11 |
| ok | Right panel on G3 | Off | clicked | dom, pixels, desk, saved | words on page 11 |
| ok | Right panel on G3 | On | clicked | dom, pixels |  |
| ok | Device context menu | Leave Viewport | clicked | dom, pixels, desk |  |
| ok | Device context menu | Move to Sheet… | clicked | pixels, desk |  |
| ok | Device context menu | Duplicate | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | Send to closet… | clicked by script: the pointer could not reach it | pixels, desk |  |
| ok | Device context menu | Typical… | clicked | pixels, desk |  |
| ok | Device context menu | Delete | clicked | dom, pixels, desk |  |
| ok | Device context menu | Delete | clicked by script: the pointer could not reach it, then answered "Cancel" | dom, pixels, desk |  |
| ok | Device context menu | Delete | clicked by script: the pointer could not reach it, then answered "Leave a gap" | dom, pixels, desk, saved |  |
| ok | Device context menu | Delete | clicked by script: the pointer could not reach it, then answered "Renumber" | dom, pixels, desk, saved |  |
| ok | Device context menu | Selection Device | clicked | dom, pixels, desk |  |
| ok | Device context menu | Block | picked Door (D) | dom, pixels, desk, saved |  |
| ok | Device context menu | Block | picked Door contact (DC) | dom, pixels, desk, saved |  |
| ok | Device context menu | Layer | picked Cameras | dom, pixels, saved |  |
| ok | Device context menu | Layer | picked Motions | dom, pixels, saved |  |
| ok | Device context menu | Layer | picked Buttons | dom, pixels, saved |  |
| ok | Device context menu | Layer | picked ACP | dom, pixels, saved |  |
| ok | Device context menu | Layer | picked Intercoms | dom, pixels, saved |  |
| ok | Device context menu | Layer | picked Switches | dom, pixels, saved |  |
| ok | Device context menu | Show in Layers | clicked | dom, pixels, desk |  |
| ok | Device context menu | Description | typed "Test 1" | dom, pixels, desk, saved |  |
| ok | Device context menu | Show on 8 places | clicked | dom, pixels, desk |  |
| ok | Device context menu | B01 First Floor Plan | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | C01 MDF (120), Card Readers | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | G02 ACP-1-01 and LPS-1-01 | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | G04 rows 24 to 27 | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | Open the Cable Schedule table | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | H02 Board C, Reader 2 | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | I01 row 6 | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | Open the Access Control Point Schedule table | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | L01 A2, Card Reader Door, Electric Strike, REX Motion Sensor | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | Door Schedule | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | Open the Door Schedule table | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | Modify | clicked | dom, pixels, desk |  |
| ok | Device context menu | X | typed "30.34" | dom, pixels, desk, saved |  |
| ok | Device context menu | Y | typed "21.03" | dom, pixels, desk, saved |  |
| ok | Device context menu | Width | typed "0.31" | dom, pixels, desk, saved |  |
| ok | Device context menu | Height | typed "0.31" | dom, pixels, desk, saved |  |
| ok | Device context menu | Rotation, degrees clockwise | typed "2" | dom, pixels, desk, saved |  |
| ok | Device context menu | Properties | clicked | dom, pixels, desk |  |
| ok | Device context menu | Typical and cable | clicked | dom, pixels, desk |  |
| ok | Device context menu | Typical | picked Same as the Block: A1 | dom, pixels, desk, saved |  |
| ok | Device context menu | Typical | picked A1 Door, Card Reader Door, Electrified Mortise Lock | dom, pixels, desk, saved |  |
| ok | Device context menu | Typical | picked A3 Door, Verkada Main-Entrance Intercom Door, Electric Strike, REX Motion Sensor | dom, pixels, desk, saved |  |
| ok | Device context menu | Typical | picked N1 Camera, Interior Fixed Mini-Dome | dom, pixels, desk, saved |  |
| ok | Device context menu | Typical | picked N2 Camera, Verkada CD53 Fixed Dome – Recessed or Surface Ceiling | dom, pixels, desk, saved |  |
| ok | Device context menu | Typical | picked Q1 Camera, Verkada Bullet – Exterior Wall | dom, pixels, desk, saved |  |
| ok | Device context menu | Use default | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | Panel | clicked | dom, pixels, desk |  |
| ok | Device context menu | Board and port | picked Reader 1 on board A (has CR-1-06 (D-1-06)) | dom, pixels, desk, saved |  |
| ok | Device context menu | Board and port | picked Reader 2 on board A (has CR-1-02 (D-1-02)) | dom, pixels, desk, saved |  |
| ok | Device context menu | Board and port | picked Reader 1 on board B (has CR-1-03 (D-1-03)) | dom, pixels, desk, saved |  |
| ok | Device context menu | Board and port | picked Reader 2 on board B (has CR-1-04 (D-1-04)) | dom, pixels, desk, saved |  |
| ok | Device context menu | Board and port | picked Reader 1 on board C (has CR-1-05 (D-1-05)) | dom, pixels, desk, saved |  |
| ok | Device context menu | Board and port | picked Reader 2 on board C | dom, pixels, desk, saved |  |
| ok | Device context menu | Delete | clicked | dom, pixels, desk |  |
| ok | Device context menu | Delete | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Device context menu | Delete | clicked, then answered "Leave a gap" | dom, pixels, desk, saved |  |
| ok | Device context menu | Delete | clicked, then answered "Renumber" | dom, pixels, desk, saved |  |
| ok | Device context menu | Copy Ctrl C | clicked | dom, pixels, desk |  |
| ok | Device context menu | Cut Ctrl X | clicked | dom, pixels, desk |  |
| ok | Device context menu | Cut Ctrl X | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Device context menu | Cut Ctrl X | clicked, then answered "Leave a gap" | dom, pixels, desk, saved |  |
| ok | Device context menu | Cut Ctrl X | clicked, then answered "Renumber" | dom, pixels, desk, saved |  |
| skip | Device context menu | Paste Ctrl V | disabled | nothing |  |
| skip | Device context menu | Paste in place Ctrl ⇧ V | disabled | nothing |  |
| ok | Device context menu | Duplicate Ctrl D | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | Delete Del | clicked | dom, pixels, desk |  |
| ok | Device context menu | Delete Del | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Device context menu | Delete Del | clicked, then answered "Leave a gap" | dom, pixels, desk, saved |  |
| ok | Device context menu | Delete Del | clicked, then answered "Renumber" | dom, pixels, desk, saved |  |
| ok | Device context menu | Select similar | clicked | pixels, desk |  |
| ok | Device context menu | Transform | clicked | pixels, desk |  |
| ok | Device context menu | Group Ctrl G | clicked | dom, pixels, desk, saved |  |
| skip | Device context menu | Ungroup Ctrl ⇧ G | disabled | nothing |  |
| ok | Device context menu | Arrange | clicked | pixels, desk |  |
| ok | Device context menu | Hide its Layer | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | Lock its Layer | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | Move to Layer | clicked | pixels, desk |  |
| ok | Device context menu | Move to Sheet | clicked | pixels, desk |  |
| ok | Device context menu | Zoom to selection ⇧ Z | clicked | dom, pixels, desk |  |
| ok | Device context menu | Resize this Block… | clicked | pixels, desk |  |
| ok | Device context menu | Resize this Block… | clicked, then answered "Cancel" | pixels, desk |  |
| ok | Device context menu | Resize this Block… | clicked, then answered "Apply" | dom, pixels, desk, saved |  |
| ok | Device context menu | Renumber… | clicked | dom, pixels, desk |  |
| ok | View card over Devices | MDF (120) | typed "MDF (120) 2" | dom, pixels, desk, saved | words on page 4 |
| offpaper | View card over Devices | None MDF (120) IDF 1 (110) | picked None | dom, pixels, desk, saved | no change |
| ok | View card over Devices | None MDF (120) IDF 1 (110) | picked IDF 1 (110) | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 1/32" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 3/64" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 1/16" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 3/32" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 3/16" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 1/4" = 1'-0" | dom, pixels, desk, saved | words on page 4; drawing on page 6, 10, 11, 16, 19, 21… |
| ok | View card over Devices | 0° 90° 180° 270° | picked 90° | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 0° 90° 180° 270° | picked 180° | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 0° 90° 180° 270° | picked 270° | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | None Box Cloud | picked Box | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | None Box Cloud | picked Cloud | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | Rectangle Draw a shape Notch top left Notch top right Notch | picked Draw a shape | dom, pixels, desk |  |
| ok | View card over Devices | Rectangle Draw a shape Notch top left Notch top right Notch | picked Notch top left | dom, pixels, desk, saved | drawing on page 4 |
| ok | View card over Devices | Rectangle Draw a shape Notch top left Notch top right Notch | picked Notch top right | dom, pixels, desk, saved | drawing on page 4 |
| ok | View card over Devices | Rectangle Draw a shape Notch top left Notch top right Notch | picked Notch bottom right | dom, pixels, desk, saved | drawing on page 4 |
| ok | View card over Devices | Rectangle Draw a shape Notch top left Notch top right Notch | picked Notch bottom left | dom, pixels, desk, saved | words on page 4; drawing on page 6, 10, 11, 16, 19, 21… |
| offpaper | View card over Devices | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | View card over Devices | Pan | clicked | dom, pixels, desk |  |
| ok | View card over Devices | on | clicked | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | on | clicked | dom, pixels, desk, saved | words on page 4; drawing on page 6, 10, 11, 16, 19, 21… |
| ok | View card over Devices | on | clicked | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | Delete | clicked | dom, pixels, desk, saved | words on page 4 |
| ok | Schedule card: camera, real values | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: camera, real values | Full width | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: camera, real values | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: camera, real values | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| skip | Schedule card: camera, real values | on | disabled | nothing |  |
| ok | Schedule card: camera, real values | on | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Floor earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | on | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Location earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Camera Type earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Device Description earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print In/Out earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Surface earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Ceiling Type earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Wall Type earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Installation earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Cables earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Manufacturer earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Camera Part Number earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Part Number 1 earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Part Number 2 earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Installation Detail earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Termination Location earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Mount Height earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Lens (H) earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Set To earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Heading earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Purpose earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | Print Reach earlier | clicked | dom, pixels, desk, saved | words on page 20 |
| offpaper | Schedule card: camera, real values | select\|data-print-sort=\|#0 | picked Device Name | dom, pixels, desk, saved | no change |
| offpaper | Schedule card: camera, real values | select\|data-print-sort=\|#0 | picked Floor | dom, pixels, desk, saved | no change |
| ok | Schedule card: camera, real values | select\|data-print-sort=\|#0 | picked Location | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | select\|data-print-sort=\|#0 | picked Camera Type | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | select\|data-print-sort=\|#0 | picked Device Description | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | select\|data-print-sort=\|#0 | picked In/Out | dom, pixels, desk, saved | words on page 20 |
| skip | Schedule card: camera, real values | on | disabled | nothing |  |
| ok | Schedule card: camera, real values | Import .xlsx | clicked | dom, pixels, desk |  |
| ok | Schedule card: camera, real values | Import .xlsx | clicked | dom, pixels, desk |  |
| ok | Schedule card: camera, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| ok | Schedule card: camera, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx, then answered "Cancel" | dom, pixels, desk |  |
| offpaper | Schedule card: camera, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: camera, real values | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: camera, real values | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk, saved |  |
| ok | Schedule card: camera, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: camera, real values | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| offpaper | Schedule card: camera, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | no change |
| offpaper | Schedule card: camera, real values | button\|data-paste-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | no change |
| ok | Schedule card: camera, real values | button\|data-fill-rooms=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: camera, real values | Close the schedule | clicked | dom, pixels, desk |  |
| ok | Schedule card: camera, real values | C-1-01 | typed "C-1-91" in the Tag cell | dom, pixels, desk, saved | words on page 11; drawing on page 4, 6, 8, 12, 20 |
| ok | Schedule card: camera, real values | Camera (C) | picked "VERKADA CD43" in the Type cell | dom, pixels, desk, saved | words on page 2, 4, 6, 12, 14, 20 |
| skip | Schedule card: camera, real values | B01 | disabled | nothing |  |
| ok | Schedule card: camera, real values | Corridor | typed "Corridor 2" in the Location cell | dom, pixels, desk, saved | words on page 8, 12, 20 |
| ok | Schedule card: camera, real values | td\|data-x=4\|data-y=0\|#0 | typed "Sweep 3" in the Model cell | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | td\|data-x=5\|data-y=0\|#0 | typed "10'-0"" in the Mount height cell | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | td\|data-x=6\|data-y=0\|#0 | typed "Sweep 3" in the Description cell | dom, pixels, desk, saved | words on page 8, 20 |
| ok | Schedule card: camera, real values | A1 | typed "A4" in the Cable cell | dom, pixels, desk, saved | words on page 2, 4, 6, 11, 12, 14… |
| ok | Schedule card: camera, real values | N1 | picked "BLANK" in the Typical cell | dom, pixels, desk, saved | words on page 2, 4, 6, 12, 14, 20 |
| ok | Schedule card: camera, real values | Ceiling | typed "Wall" in the Surface cell | dom, pixels, desk, saved | words on page 20 |
| ok | Schedule card: camera, real values | N/A | typed "N/A 2" in the Wall type cell | dom, pixels, desk, saved | words on page 20 |
| skip | Schedule card: camera, real values | 36° to 100° | disabled | nothing |  |
| skip | Schedule card: camera, real values | 100° | disabled | nothing |  |
| skip | Schedule card: camera, real values | 0° | disabled | nothing |  |
| skip | Schedule card: camera, real values | Observe | disabled | nothing |  |
| skip | Schedule card: camera, real values | 42 ft | disabled | nothing |  |
| skip | Schedule card: camera, real values | SW-1-02 | disabled | nothing |  |
| skip | Schedule card: camera, real values | 1 | disabled | nothing |  |
| skip | Schedule card: camera, real values | 137 ft | disabled | nothing |  |
| skip | Schedule card: camera, real values | Home run to IDF 1 | disabled | nothing |  |
| ok | Schedule card: camera, real values | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Schedule card: door, real values | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: door, real values | Full width | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: door, real values | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: door, real values | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| ok | Schedule card: door, real values | on | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | on | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | Print Termination Enclosure earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| skip | Schedule card: door, real values | on | disabled | nothing |  |
| ok | Schedule card: door, real values | Print Point Name earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | Print Floor earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | Print Point Description earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | Print Access Control Board earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | Print Device List earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | Print Cables earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | Print Access Control Board Terminations earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | Print Lock Power Terminations earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | Print Device Power Terminations earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | Print Typical Wiring Detail earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | Print Lock Type (Fail Safe/Secure) earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | Print Unlock on FA earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | Print Notes earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | select\|data-print-sort=\|#0 | picked Termination Location | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | select\|data-print-sort=\|#0 | picked Termination Enclosure | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | select\|data-print-sort=\|#0 | picked Point Name | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | select\|data-print-sort=\|#0 | picked Floor | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | select\|data-print-sort=\|#0 | picked Point Description | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | select\|data-print-sort=\|#0 | picked Access Control Board | dom, pixels, desk, saved | words on page 17 |
| skip | Schedule card: door, real values | on | disabled | nothing |  |
| ok | Schedule card: door, real values | Import .xlsx | clicked | dom, pixels, desk |  |
| ok | Schedule card: door, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| ok | Schedule card: door, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx, then answered "Cancel" | dom, pixels, desk |  |
| offpaper | Schedule card: door, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: door, real values | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: door, real values | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk, saved |  |
| ok | Schedule card: door, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: door, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it, then answered "Cancel" | dom, pixels, desk |  |
| ok | Schedule card: door, real values | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| offpaper | Schedule card: door, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | no change |
| ok | Schedule card: door, real values | button\|data-paste-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | words on page 9, 10, 12, 14, 15, 16…; drawing on page 18 |
| ok | Schedule card: door, real values | button\|data-fill-rooms=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: door, real values | Close the schedule | clicked | dom, pixels, desk |  |
| ok | Schedule card: door, real values | CR-1-01 | typed "CR-1-91" in the Tag cell | dom, pixels, desk, saved | drawing on page 4, 6, 12 |
| ok | Schedule card: door, real values | Card reader (CR) | picked "DOOR (D)" in the Type cell | dom, pixels, desk, saved | words on page 2, 4, 6, 12 |
| skip | Schedule card: door, real values | B01 | disabled | nothing |  |
| ok | Schedule card: door, real values | Main Entry | typed "Main Entry 2" in the Door cell | dom, pixels, desk, saved | words on page 4, 6, 10, 12, 14, 15…; drawing on page 18 |
| skip | Schedule card: door, real values | CR-1-01 | disabled | nothing |  |
| skip | Schedule card: door, real values | DC-1-01 | disabled | nothing |  |
| skip | Schedule card: door, real values | MD-1-01 | disabled | nothing |  |
| ok | Schedule card: door, real values | Exterior | typed "Exterior 2" in the Location cell | dom, pixels, desk, saved | words on page 12, 17 |
| ok | Schedule card: door, real values | td\|data-x=8\|data-y=0\|#0 | typed "Sweep 3" in the Description cell | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door, real values | L | typed "A4" in the Cable cell | dom, pixels, desk, saved | words on page 2, 4, 6, 10, 12, 13… |
| ok | Schedule card: door, real values | A2 | picked "BLANK" in the Typical cell | dom, pixels, desk, saved | words on page 2, 4, 6, 10, 12, 13…; drawing on page 18 |
| skip | Schedule card: door, real values | td\|data-x=11\|data-y=0\|#0 | disabled | nothing |  |
| skip | Schedule card: door, real values | td\|data-x=12\|data-y=0\|#0 | disabled | nothing |  |
| ok | Schedule card: door, real values | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Right panel on G4 | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on G4 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on G4 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on G4 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G4 | Made by Plot | clicked | dom, pixels |  |
| offpaper | Right panel on G4 | Lock | clicked | dom, pixels, desk, saved | no change |
| broken | Right panel on G4 | Detach | press | dom, pixels, desk, saved | drawing on page 12 |
| ok | Right panel on G4 | on | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| offpaper | Right panel on G4 | Cable Schedule | clicked | dom, pixels, desk, saved | no change |
| offpaper | Right panel on G4 | How each cable length rounds to whole feet | picked Up, unless a tenth of a foot over | dom, pixels, desk, saved | no change |
| offpaper | Right panel on G4 | How each cable length rounds to whole feet | picked To the nearest foot | dom, pixels, desk, saved | no change |
| ok | Right panel on G4 | Sheet | clicked | dom, pixels |  |
| ok | Right panel on G4 | Sheet name | typed "Cable Schedule 1 of 2 2" | dom, pixels, desk, saved | words on page 3, 12 |
| ok | Right panel on G4 | Off | clicked | dom, pixels, desk, saved | words on page 12 |
| ok | Right panel on G4 | On | clicked | dom, pixels |  |
| ok | Right panel on G5 | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on G5 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on G5 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on G5 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G5 | Made by Plot | clicked | dom, pixels |  |
| offpaper | Right panel on G5 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on G5 | Detach | clicked | dom, pixels, desk, saved | drawing on page 13 |
| ok | Right panel on G5 | on | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| offpaper | Right panel on G5 | Cable Schedule | clicked | dom, pixels, desk, saved | no change |
| offpaper | Right panel on G5 | How each cable length rounds to whole feet | picked Up, unless a tenth of a foot over | dom, pixels, desk, saved | no change |
| offpaper | Right panel on G5 | How each cable length rounds to whole feet | picked To the nearest foot | dom, pixels, desk, saved | no change |
| ok | Right panel on G5 | Sheet | clicked | dom, pixels |  |
| ok | Right panel on G5 | Sheet name | typed "Cable Schedule 2 of 2 2" | dom, pixels, desk, saved | words on page 3, 13 |
| ok | Right panel on G5 | Off | clicked | dom, pixels, desk, saved | words on page 13 |
| ok | Right panel on G5 | On | clicked | dom, pixels |  |
| ok | Right panel on G6 | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on G6 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on G6 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on G6 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G6 | Made by Plot | clicked | dom, pixels |  |
| offpaper | Right panel on G6 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on G6 | Detach | clicked | dom, pixels, desk, saved | drawing on page 14 |
| ok | Right panel on G6 | on | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| offpaper | Right panel on G6 | Device Count and Bill of Materials | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on G6 | Sheet | clicked | dom, pixels |  |
| ok | Right panel on G6 | Sheet name | typed "Device Count and Bill of Materials 2" | dom, pixels, desk, saved | words on page 3, 14 |
| ok | Right panel on G6 | Off | clicked | dom, pixels, desk, saved | words on page 14 |
| ok | Right panel on G6 | On | clicked | dom, pixels |  |
| ok | Right panel on B1 | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on B1 | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel on B1 | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel on B1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on B1 | Your Sheet | clicked | dom, pixels |  |
| ok | Right panel on B1 | on | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on B1 | Sheet | clicked | dom, pixels |  |
| ok | Right panel on B1 | Sheet name | typed "First Floor Plan 2" | dom, pixels, desk, saved | words on page 3, 4 |
| ok | Right panel on B1 | Building floor | typed "1.25" | dom, pixels |  |
| ok | Right panel on B1 | Calibrate Drawing Scale | clicked | dom, pixels, desk |  |
| ok | Right panel on B1 | Off | clicked | dom, pixels, desk, saved | words on page 4 |
| ok | Right panel on B1 | On | clicked | dom, pixels |  |
| ok | Right panel on B1 | Underlay | clicked | dom, pixels |  |
| ok | Right panel on B1 | Faded | clicked | dom, pixels |  |
| ok | Right panel on B1 | Color | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on B1 | Underlay opacity | set 40 | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on B1 | Move plan | clicked | dom, pixels, desk |  |
| offpaper | Right panel on B1 | Lock plan | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on B1 | Replace… | clicked | dom, pixels, desk |  |
| ok | Right panel on B1 | Replace… | clicked, then answered "Fit and calibrate" | dom, pixels, desk, saved | words on page 4, 12, 14; drawing on page 6, 10, 11, 16, 19, 21… |
| ok | Right panel on B1 | Replace… | clicked, then answered "Keep 3/64" = 1'-0"" | dom, pixels, desk, saved | words on page 4; drawing on page 6, 10, 11, 16, 19, 21… |
| ok | Right panel on B1 | Remove | clicked | dom, pixels, desk, saved | words on page 4, 12, 14; drawing on page 6, 10, 11, 16, 19, 21… |
| ok | Right panel on B1 | Trace | clicked | dom, pixels |  |
| ok | Right panel on B1 | Trace outline | clicked | dom, pixels, desk |  |
| ok | Right panel on B1 | Map and outline… | clicked | dom, pixels, desk |  |
| ok | Right panel on B1 | Map and outline… | clicked, then answered "Cancel" | dom, pixels |  |
| ok | Right panel on B1 | Map and outline… | clicked, then answered "Get map" | dom, pixels, desk |  |
| ok | Right panel on B1 | Photo | clicked | dom, pixels |  |
| ok | Right panel on B1 | No photo | clicked | dom, pixels, desk, saved | words on page 4; drawing on page 6, 10, 11, 16, 19, 21… |
| ok | Right panel on B1 | Duplicate sheet | clicked | dom, pixels, desk |  |
| ok | Right panel on B1 | Duplicate sheet | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel on B1 | Duplicate sheet | clicked, then answered "Duplicate" | dom, pixels, desk, saved | 23 pages became 26; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a draft Sheet | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on a draft Sheet | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel on a draft Sheet | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel on a draft Sheet | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a draft Sheet | Made by Plot | clicked | dom, pixels |  |
| offpaper | Right panel on a draft Sheet | Lock | clicked | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a draft Sheet | Detach | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on a draft Sheet | on | clicked | dom, pixels, desk, saved | 22 pages became 23; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a draft Sheet | Print this draft | clicked | dom, pixels, desk, download |  |
| offpaper | Right panel on a draft Sheet | Patching Schedule | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on a draft Sheet | Sheet | clicked | dom, pixels |  |
| offpaper | Right panel on a draft Sheet | Sheet name | typed "Patching Schedule 2 of 2 2" | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a draft Sheet | Off | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on a draft Sheet | On | clicked | dom, pixels |  |
| ok | Right panel on a wall layout with gear | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on a wall layout with gear | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel on a wall layout with gear | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel on a wall layout with gear | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a wall layout with gear | Your Sheet | clicked | dom, pixels, desk |  |
| ok | Right panel on a wall layout with gear | on | clicked | dom, pixels, desk, saved | 24 pages became 23; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a wall layout with gear | This is the wall for | picked MDF (120) | dom, pixels, desk, saved | words on page 6 |
| ok | Right panel on a wall layout with gear | This is the wall for | picked IDF 1 (110) | dom, pixels, desk, saved | words on page 6 |
| ok | Right panel on a wall layout with gear | Sheet | clicked | dom, pixels, desk |  |
| ok | Right panel on a wall layout with gear | Sheet name | typed "Wall Layout 2" | dom, pixels, desk, saved | words on page 3, 15 |
| ok | Right panel on a wall layout with gear | Building floor | typed "1.25" | dom, pixels, desk |  |
| ok | Right panel on a wall layout with gear | Off | clicked | dom, pixels, desk, saved | words on page 15 |
| ok | Right panel on a wall layout with gear | On | clicked | dom, pixels, desk |  |
| ok | Right panel on a wall layout with gear | Duplicate sheet | clicked | dom, pixels, desk |  |
| ok | Right panel on a wall layout with gear | Duplicate sheet | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel on a wall layout with gear | Duplicate sheet | clicked, then answered "Duplicate" | dom, pixels, desk, saved | 24 pages became 25; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A3 that is out of date | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A3 that is out of date | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel on a locked A3 that is out of date | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel on a locked A3 that is out of date | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A3 that is out of date | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on a locked A3 that is out of date | Update | clicked | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on a locked A3 that is out of date | Compare | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A3 that is out of date | Detach | clicked | dom, pixels, desk, saved | drawing on page 3 |
| ok | Right panel on a locked A3 that is out of date | on | clicked | dom, pixels, desk, saved | 24 pages became 23; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A3 that is out of date | 24 Sheets | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A3 that is out of date | Drawing List | clicked | dom, pixels |  |
| offpaper | Right panel on a locked A3 that is out of date | Own Sheet | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on a locked A3 that is out of date | On Legend | clicked | dom, pixels, desk, saved | 24 pages became 23; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A3 that is out of date | Attached documents | clicked | dom, pixels |  |
| offpaper | Right panel on a locked A3 that is out of date | New attachment: its name. Enter adds it | typed "Test 1" | dom, pixels, desk, saved | no change |
| ok | Right panel on a locked A3 that is out of date | Attach a PDF as a new row | gave it sweep-plan.pdf | dom, pixels, desk, saved | 24 pages became 25 |
| ok | Right panel on a locked A3 that is out of date | Pending RFIs | clicked | dom, pixels |  |
| ok | Right panel on a locked A3 that is out of date | New RFI: the GC's number | typed "Test 1" | dom, pixels |  |
| ok | Right panel on a locked A3 that is out of date | New RFI: your number | typed "Test 1" | dom, pixels |  |
| offpaper | Right panel on a locked A3 that is out of date | New RFI: what it asks. Enter adds it | typed "Test 1" | dom, pixels, desk, saved | no change |
| ok | Right panel on a locked A3 that is out of date | Sheet | clicked | dom, pixels |  |
| ok | Right panel on a locked A3 that is out of date | Sheet name | typed "Drawing List 2" | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on a locked A3 that is out of date | Off | clicked | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on a locked A3 that is out of date | On | clicked | dom, pixels |  |
| ok | Right panel on a locked A1 | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A1 | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A1 | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel on a locked A1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A1 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on a locked A1 | Unlock | clicked | dom, pixels, desk, saved | words on page 1 |
| ok | Right panel on a locked A1 | Detach | clicked | dom, pixels, desk, saved | drawing on page 1 |
| ok | Right panel on a locked A1 | on | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A1 | Sample School | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A1 | Title block, on every Sheet | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A1 | Cover settings below | clicked | dom, pixels |  |
| ok | Right panel on a locked A1 | Cover | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A1 | Job number. Prints as Project Number only when you type one | typed "SAMPLE-01 2" | dom, pixels, desk, saved | words on page 1, 2, 3, 4, 5, 6… |
| offpaper | Right panel on a locked A1 | Submittal number, like SE-011. Blank does not print | typed "SUB-001 2" | dom, pixels, desk, saved | no change |
| ok | Right panel on a locked A1 | What the set reflects, like Up to Bulletin 8 | typed "Sample drawings 2" | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on a locked A1 | Status | picked Submitted | dom, pixels, desk, saved | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A1 | Status | picked For Record | dom, pixels, desk, saved | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A1 | Status | picked As Built | dom, pixels, desk, saved | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A1 | Status | picked Custom | dom, pixels, desk, saved | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A1 | Sheet | clicked | dom, pixels |  |
| ok | Right panel on a locked A1 | Sheet name | typed "Cover Page 2" | dom, pixels, desk, saved | words on page 1, 3 |
| ok | Right panel on a locked A1 | Off | clicked | dom, pixels, desk, saved | words on page 1 |
| ok | Right panel on a locked A1 | On | clicked | dom, pixels |  |
| ok | Right panel on a locked A2 | Sample School · open file Sample School.plt · rename in the | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A2 | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A2 | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel on a locked A2 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A2 | Made by Plot | clicked | dom, pixels |  |
| offpaper | Right panel on a locked A2 | Unlock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on a locked A2 | Detach | clicked | dom, pixels, desk, saved | drawing on page 2 |
| ok | Right panel on a locked A2 | on | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A2 | 11 kinds | clicked | dom, pixels |  |
| ok | Right panel on a locked A2 | 37 cable types | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A2 | 8 Typicals | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A2 | Legend symbols | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A2 | Verkada CD53 5 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Verkada CB53-E 3 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Verkada CH53-E 3 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | C Camera 12 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | CR Card Reader 6 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | DC Door Contact (Door Position Switch) 6 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | MD Motion Detector 1 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | ACP Access Control Panel 1 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | IC Intercom 1 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Switch 2 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | WAP Wireless Access Point 14 placed | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Legend rows | clicked | dom, pixels |  |
| ok | Right panel on a locked A2 | Words for row 1. Clear it for Plot's words | typed "Verkada CD53 2" | dom, pixels, desk, saved | words on page 2 |
| skip | Right panel on a locked A2 | Move Verkada CD53 up | disabled | nothing |  |
| ok | Right panel on a locked A2 | Move Verkada CD53 down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Words for row 2. Clear it for Plot's words | typed "Verkada CB53-E 2" | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Verkada CB53-E up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Verkada CB53-E down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Words for row 3. Clear it for Plot's words | typed "Verkada CH53-E 2" | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Verkada CH53-E up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Verkada CH53-E down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Camera up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Camera down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Card Reader up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Card Reader down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Door Contact (Door Position Switch) up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Door Contact (Door Position Switch) down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Motion Detector up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Motion Detector down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Access Control Panel up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Access Control Panel down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Intercom up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Intercom down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Switch up | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Switch down | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | Move Wireless Access Point up | clicked | dom, pixels, desk, saved | words on page 2 |
| skip | Right panel on a locked A2 | Move Wireless Access Point down | disabled | nothing |  |
| ok | Right panel on a locked A2 | Cable Types | clicked | dom, pixels, desk |  |
| offpaper | Right panel on a locked A2 | Open the Cable Types table | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on a locked A2 | New Cable Type code. Enter adds it | typed "Test 1" | dom, pixels |  |
| ok | Right panel on a locked A2 | Abbreviations | clicked | dom, pixels |  |
| offpaper | Right panel on a locked A2 | ACP Access Control Panel | clicked | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a locked A2 | C Camera | clicked | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a locked A2 | CAT6 Category 6 Cable | clicked | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a locked A2 | CR Card Reader | clicked | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a locked A2 | DC Door Contact (Door Position Switch) | clicked | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a locked A2 | IC Intercom | clicked | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a locked A2 | MD Motion Detector | clicked | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a locked A2 | OSDP Open Supervised Device Protocol | clicked | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a locked A2 | REX Request to Exit | clicked | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a locked A2 | SW Network Switch | clicked | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a locked A2 | WAP Wireless Access Point | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on a locked A2 | New abbreviation code | typed "Test 1" | dom, pixels |  |
| ok | Right panel on a locked A2 | What the code means. Enter adds it | typed "Test 1" | dom, pixels |  |
| ok | Right panel on a locked A2 | Drawing List | clicked | dom, pixels |  |
| ok | Right panel on a locked A2 | Own Sheet | clicked | dom, pixels, desk, saved |  |
| ok | Right panel on a locked A2 | On Legend | clicked | dom, pixels, desk, saved | 23 pages became 22; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A2 | Sheet | clicked | dom, pixels |  |
| ok | Right panel on a locked A2 | Sheet name | typed "Legend 2" | dom, pixels, desk, saved | words on page 2, 3 |
| ok | Right panel on a locked A2 | Off | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Right panel on a locked A2 | On | clicked | dom, pixels |  |
| ok | What landed since sweep 2 | Compare on a locked Drawing List after adding a Sheet | clouds the new row and strikes nothing, since no row went away | nothing |  |
| ok | What landed since sweep 2 | A note's Insert page chip, then Issue | the note prints the page's number, not the {sheet:…} code | nothing |  |
| ok | What landed since sweep 2 | Delete C-1-01 with Renumber after an issue, then open Issue | Issue lists the cable tags that moved, to re-label | nothing |  |
| ok | What landed since sweep 2 | Unlock on FA: Yes on a fail-secure door, then open Issue | Issue warns that a fail-secure lock stays locked in a fire alarm | nothing |  |
| ok | What landed since sweep 2 | Detach on a locked A1 (the cover) | the page prints as it did before Detach | nothing |  |
| ok | What landed since sweep 2 | Detach on a locked A2 (the Legend) | the page prints as it did before Detach | nothing |  |
| ok | What landed since sweep 2 | Detach on a locked A3 (the Drawing List) | the page prints as it did before Detach | nothing |  |
| ok | What landed since sweep 2 | Print this draft on a Sheet taken out of the set | one PDF of that Sheet, marked DRAFT | nothing |  |
