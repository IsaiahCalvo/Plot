# Control sweep, last run

Made by scripts/control-sweep.mjs. 3356 tries, 323 to look at.

| Verdict | Where | Control | Did | What moved | Note |
| --- | --- | --- | --- | --- | --- |
| quiet | Page tabs | B01 | clicked | dom | -id="B1" data-focus="sheet" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: => -id="B1" data-focus="sheet" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-sl |
| quiet | Right panel: door | Issue | clicked, then answered "Cancel" | dom | ="B1" data-focus="viewport" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: 900px; --desk-zoom: => ="B1" data-focus="viewport" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566 |
| quiet | Right panel: cloud | Issue | clicked, then answered "Cancel" | dom | ="B1" data-focus="viewport" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: 900px; --desk-zoom: => ="B1" data-focus="viewport" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566 |
| unseen | Right panel: cloud | Layer | picked Cameras | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel: cloud | Layer | picked Doors | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel: cloud | Layer | picked Motions | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel: cloud | Layer | picked Buttons | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel: cloud | Layer | picked ACP | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel: cloud | Layer | picked Intercoms | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| dead | Right panel, wall tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| dead | Right panel, rectangle tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| dead | Right panel, matchline tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| quiet | Issue dialog | on | clicked | dom | bindScrollbars fills this. --> <div class="scroll-rails is-visible is-painted" data-scroll-rails="true" aria-hidden="true"><div class="scroll-rail" data-sc => bindScrollbars fills this. --> <div class="scroll-rails" data-scroll-rails="true" aria-hidden="true"><div class="scroll-rail" data- |
| quiet | Right panel on B2 | Color | clicked | dom | -id="B2" data-focus="sheet" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: => -id="B2" data-focus="sheet" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-sl |
| quiet | Right panel on O1 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on O1 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| broken | Right panel on O1 | Detach | press | dom, pixels, desk, saved | could not use it: locator.evaluate: Timeout 30000ms exceeded. · saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 · PDF: words on page 2, 21; drawing on page 22 |
| quiet | Right panel on a paging riser | Issue | clicked, then answered "Cancel" | dom | ved</span><!--chip-save]--> </button> <!--[toast--><div class="toast-stack"></div><!--toast]--> <!--[readout--> <div class="canvas-readout" da => ved</span><!--chip-save]--> </button> <!--[toast--><!--toast]--> <!--[readout--> <div class="canvas-readout" data-canv |
| refused | Schedule card: access | Import .xlsx | clicked | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Point Name column. Keep the header row the export wrote. |
| refused | Schedule card: access | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk | said: Plot can't find the Point Name column. Keep the header row the export wrote. |
| offpaper | Schedule card: access | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: access | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Point Name column. Keep the header row the export wrote. |
| refused | Schedule card: clocks | Import .xlsx | clicked | dom, pixels, desk, saved | file chooser: gave it sweep-rows.xlsx · said: Imported from sweep-rows.xlsx. Nothing changed. Plot could not match 2 rows: C-1-01, CR-1-01. · saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: clocks | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk, saved | said: Imported from sweep-rows.xlsx. Nothing changed. Plot could not match 2 rows: C-1-01, CR-1-01. · saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: clocks | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: clocks | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk, saved | file chooser: gave it sweep-rows.xlsx · said: Imported from sweep-rows.xlsx. Nothing changed. Plot could not match 2 rows: C-1-01, CR-1-01. · saved: the job's first save, plot.site.revisions.v1 |
| offpaper | Fill type and hatch menu | None | clicked | dom, pixels, desk, saved | saved: project, sections, plot.site.revisions.v1 |
| offpaper | View card on the desk | None MDF (120) IDF 1 (110) | picked None | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | View card on the desk | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | View card on the desk | on | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | View card on the desk | on | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | View card, view turned 30° | None MDF (120) IDF 1 (110) | picked None | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | View card, view turned 30° | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| refused | Schedule card: cableTypes, real values | Import .xlsx | clicked | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Type column. Keep the header row the export wrote. |
| refused | Schedule card: cableTypes, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk | said: Plot can't find the Type column. Keep the header row the export wrote. |
| refused | Schedule card: cableTypes, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Type column. Keep the header row the export wrote. |
| refused | Schedule card: cableTypes, real values | A1 | typed "A4" in the Type cell | dom, pixels, desk | said: Cable A4 is already in this Project |
| quiet | Right panel on G5 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| broken | Right panel on G5 | Sheet name | type | nothing | could not finish: mouse.move: Target page, context or browser has been closed |
| quiet | Right panel: window | Issue | clicked, then answered "Cancel" | dom | ="B1" data-focus="viewport" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: 900px; --desk-zoom: => ="B1" data-focus="viewport" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566 |
| quiet | Right panel: dimension | Issue | clicked, then answered "Cancel" | dom | ="B1" data-focus="viewport" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: 900px; --desk-zoom: => ="B1" data-focus="viewport" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566 |
| unseen | Right panel: dimension | Layer | picked Cameras | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel: dimension | Layer | picked Doors | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel: dimension | Layer | picked Motions | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel: dimension | Layer | picked Buttons | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel: dimension | Layer | picked ACP | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel: dimension | Layer | picked Intercoms | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| dead | Right panel, opening tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| dead | Right panel, circle tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| quiet | Right panel on C1 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on C1 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on G6 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on G6 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on G6 | Device Count and Bill of Materials | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on O2 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on O2 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on a clock riser | Issue | clicked, then answered "Cancel" | dom | ved</span><!--chip-save]--> </button> <!--[toast--><div class="toast-stack"></div><!--toast]--> <!--[readout--> <div class="canvas-readout" da => ved</span><!--chip-save]--> </button> <!--[toast--><!--toast]--> <!--[readout--> <div class="canvas-readout" data-canv |
| broken | Right panel on a clock riser | Building floor | type | nothing | could not finish: page.evaluate: Target page, context or browser has been closed |
| quiet | Right panel, nothing selected | Faded | clicked | dom | -id="B1" data-focus="sheet" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: => -id="B1" data-focus="sheet" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-sl |
| quiet | Right panel: zone | Issue | clicked, then answered "Cancel" | dom | ="B1" data-focus="viewport" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: 900px; --desk-zoom: => ="B1" data-focus="viewport" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566 |
| unseen | Right panel: zone | Layer | picked Cameras | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: zone | Layer | picked Doors | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel: zone | Layer | picked Motions | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel: zone | Layer | picked Buttons | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel: zone | Layer | picked ACP | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel: zone | Layer | picked Intercoms | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| quiet | Right panel: text | Issue | clicked, then answered "Cancel" | dom | ="B1" data-focus="viewport" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: 900px; --desk-zoom: => ="B1" data-focus="viewport" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566 |
| unseen | Right panel: text | Layer | picked Cameras | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: text | Layer | picked Doors | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: text | Layer | picked Motions | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: text | Layer | picked Buttons | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: text | Layer | picked ACP | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: text | Layer | picked Intercoms | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| broken | Right panel, zone tool armed | (setup) | setup | nothing | setup failed: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:38391/index.html?reset |
| dead | Right panel, polygon tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| refused | Dock menu: edit | Group Ctrl G | clicked | dom, pixels, desk | said: Pick something before you Group |
| refused | Dock menu: edit | Ungroup Ctrl ⇧ G | clicked | dom, pixels, desk | said: Pick a Group to ungroup |
| broken | Whole set view | G03 · Wall Layouts and Rack Elevations 2 of 2 | press | nothing | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:38391/index.html?reset |
| quiet | Right panel on D1 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on D1 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on D1 | Patching Schedule | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on H1 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on H1 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| broken | Right panel on H1 | More For Record, How it is made | press | nothing | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:38391/index.html?reset |
| quiet | Right panel on T1 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on T1 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on a locked G02 | Unlock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, lockedSources, plot.site.revisions.v1 |
| refused | Bottom dock | Group | clicked | dom, pixels, desk | said: Pick something before you Group |
| refused | Bottom dock | Ungroup | clicked | dom, pixels, desk | said: Pick a Group to ungroup |
| quiet | Right panel: line | Issue | clicked, then answered "Cancel" | dom | ="B1" data-focus="viewport" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: 900px; --desk-zoom: => ="B1" data-focus="viewport" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566 |
| unseen | Right panel: line | Layer | picked Cameras | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: line | Layer | picked Doors | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: line | Layer | picked Motions | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: line | Layer | picked Buttons | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: line | Layer | picked ACP | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: line | Layer | picked Intercoms | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| broken | Right panel: line | Zoom and Drawing Scale | press | nothing | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:38929/index.html?reset |
| quiet | Right panel: callout | Issue | clicked, then answered "Cancel" | dom | ="B1" data-focus="viewport" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: 900px; --desk-zoom: => ="B1" data-focus="viewport" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566 |
| unseen | Right panel: callout | Layer | picked Cameras | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1, plot.site.backups.v1 |
| unseen | Right panel: callout | Layer | picked Doors | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1, plot.site.backups.v1 |
| unseen | Right panel: callout | Layer | picked Motions | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1, plot.site.backups.v1 |
| unseen | Right panel: callout | Layer | picked Buttons | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: callout | Layer | picked ACP | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1, plot.site.backups.v1 |
| unseen | Right panel: callout | Layer | picked Intercoms | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| dead | Right panel, divider tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| dead | Right panel, cloud tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| broken | Right panel, cloud tool armed | Blue | press | nothing | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:38929/index.html?reset |
| broken | Right panel, cloud tool armed | More colors | press | nothing | could not finish: page.evaluate: Target page, context or browser has been closed |
| broken | Selection bar (device) | Delete | press | nothing | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:38929/index.html?reset |
| quiet | Right panel on D2 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on D2 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on D2 | Patching Schedule | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| broken | Right panel on D2 | More For Record, How it is made | press | nothing | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:38929/index.html?reset |
| quiet | Right panel on H2 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on H2 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| broken | Right panel on H2 | A2 Card Reader Door, Electric Strike, REX Motion Sensor | press | nothing | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:38929/index.html?reset |
| broken | Right panel on H2 | More For Record, How it is made | press | nothing | could not finish: page.evaluate: Target page, context or browser has been closed |
| offpaper | Right panel on your own table | Open Your table | clicked | dom, saved | saved: plot.site.backups.v1, project, plot.site.revisions.v1 |
| offpaper | Right panel on a locked C01 | Unlock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, lockedSources, plot.site.revisions.v1 |
| quiet | Right panel: arrow | Issue | clicked, then answered "Cancel" | dom | ="B1" data-focus="viewport" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: 900px; --desk-zoom: => ="B1" data-focus="viewport" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566 |
| unseen | Right panel: arrow | Layer | picked Cameras | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: arrow | Layer | picked Doors | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: arrow | Layer | picked Motions | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: arrow | Layer | picked Buttons | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: arrow | Layer | picked ACP | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: arrow | Layer | picked Intercoms | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: arrow | Arrowhead at the start | picked Solid | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: arrow | Arrowhead at the start | picked Open | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: arrow | Arrowhead at the start | picked Circle | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: arrow | Arrowhead at the end | picked None | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: arrow | Arrowhead at the end | picked Open | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: arrow | Arrowhead at the end | picked Circle | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| quiet | Right panel: several devices | Issue | clicked, then answered "Cancel" | dom | se href="#ic-splitColumns"></use></svg></button> </div><div class="mode-strip" data-edit-crumbs="viewport" role="group" aria-label="Viewport mode"> <s => se href="#ic-splitColumns"></use></svg></button> </div><!--mode-strip--><div class="mode-strip" data-edit-crumbs="viewport" role="gr |
| unseen | Right panel: several devices | Layer | picked Cameras | dom, pixels, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| unseen | Right panel: several devices | Layer | picked Motions | dom, pixels, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| unseen | Right panel: several devices | Layer | picked Buttons | dom, pixels, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| unseen | Right panel: several devices | Layer | picked ACP | dom, pixels, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| unseen | Right panel: several devices | Layer | picked Intercoms | dom, pixels, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| unseen | Right panel: several devices | Layer | picked Switches | dom, pixels, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| dead | Right panel, line tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| dead | Right panel, dimension tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| quiet | Right panel on A1 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| quiet | Right panel on G1 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on G1 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on I1 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on I1 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on I1 | Access Control Point Schedule | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on a wall layout you draw | Issue | clicked, then answered "Cancel" | dom | ved</span><!--chip-save]--> </button> <!--[toast--><div class="toast-stack"></div><!--toast]--> <!--[readout--> <div class="canvas-readout" da => ved</span><!--chip-save]--> </button> <!--[toast--><!--toast]--> <!--[readout--> <div class="canvas-readout" data-canv |
| offpaper | Right panel on a wall layout you draw | This is the wall for | picked MDF (120) | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | Right panel on a wall layout you draw | This is the wall for | picked IDF 1 (110) | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| refused | Schedule card: lens | Import .xlsx | clicked | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Device Name column. Keep the header row the export wrote. |
| refused | Schedule card: lens | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk | said: Plot can't find the Device Name column. Keep the header row the export wrote. |
| offpaper | Schedule card: lens | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: lens | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Device Name column. Keep the header row the export wrote. |
| refused | Schedule card: cableTypes | Import .xlsx | clicked | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Type column. Keep the header row the export wrote. |
| refused | Schedule card: cableTypes | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk | said: Plot can't find the Type column. Keep the header row the export wrote. |
| offpaper | Schedule card: cableTypes | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: cableTypes | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Type column. Keep the header row the export wrote. |
| refused | Schedule card: cableTypes | A1 | typed "A4" in the Type cell | dom, pixels, desk | said: Cable A4 is already in this Project |
| offpaper | Schedule card: patching, real values | select\|data-print-sort=\|#0 | picked Switch port | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: patching, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: patching, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | saved: the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: patching, real values | button\|data-paste-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | saved: the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: patching, real values | button\|data-apply-job-patching=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk | said: The test site keeps no job Excel file. Use Import Excel instead. |
| quiet | Right panel on A3 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on A3 | Own Sheet | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on a draft Sheet | Sheet name | typed "Patching Schedule 2 of 2 2" | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | Right panel on a draft Sheet | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, lockedSources, plot.site.revisions.v1 |
| offpaper | Right panel on a draft Sheet | Detach | clicked | dom, pixels, desk, saved | saved: project, sections, groups, plot.site.revisions.v1 |
| offpaper | Right panel on a draft Sheet | Patching Schedule | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, scheduleView, plot.site.revisions.v1 |
| unseen | Right panel on paper: zone | Layer | picked Cameras | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel on paper: zone | Layer | picked Doors | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel on paper: zone | Layer | picked Motions | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| unseen | Right panel on paper: zone | Layer | picked Buttons | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel on paper: zone | Layer | picked ACP | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel on paper: zone | Layer | picked Intercoms | dom, pixels, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | Color popover: outline, circle | Navy | clicked | dom, pixels, desk, saved | saved: project, plot.site.revisions.v1, plot.recentColors |
| quiet | Right panel: polyline | Issue | clicked, then answered "Cancel" | dom | ="B1" data-focus="viewport" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: 900px; --desk-zoom: => ="B1" data-focus="viewport" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566 |
| unseen | Right panel: polyline | Layer | picked Cameras | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1, plot.site.backups.v1 |
| unseen | Right panel: polyline | Layer | picked Doors | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1, plot.site.backups.v1 |
| unseen | Right panel: polyline | Layer | picked Motions | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1, plot.site.backups.v1 |
| unseen | Right panel: polyline | Layer | picked Buttons | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1, plot.site.backups.v1 |
| unseen | Right panel: polyline | Layer | picked ACP | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1, plot.site.backups.v1 |
| unseen | Right panel: polyline | Layer | picked Intercoms | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1, plot.site.backups.v1 |
| quiet | Right panel: viewport | Faded | clicked | dom | s="seg-item" data-underlay-tone="faded" aria-pressed="true" title="Gray, for line drawings, so your work stands out">Faded</button><button type="button" class=" => s="seg-item" data-underlay-tone="faded" aria-pressed="true" data-tip="Gray, for line drawings, so your work stands out">Faded</button><b |
| dead | Right panel, polyline tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| dead | Right panel, callout tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| quiet | Right panel on A2 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on A2 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on A2 | 12 kinds | clicked | dom | -id="A2" data-focus="sheet" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: => -id="A2" data-focus="sheet" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-sl |
| offpaper | Right panel on A2 | Own Sheet | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on G2 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on G2 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on K1 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on K1 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on K1 | AV and Paging Schedule | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on a panel layout you draw | Issue | clicked, then answered "Cancel" | dom | ved</span><!--chip-save]--> </button> <!--[toast--><div class="toast-stack"></div><!--toast]--> <!--[readout--> <div class="canvas-readout" da => ved</span><!--chip-save]--> </button> <!--[toast--><!--toast]--> <!--[readout--> <div class="canvas-readout" data-canv |
| offpaper | Right panel on a panel layout you draw | This panel is in | picked MDF (120) | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | Right panel on a panel layout you draw | This panel is in | picked IDF 1 (110) | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | Schedule card: camera | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: camera | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: camera | button\|data-paste-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Schedule card: your own table | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom | ved</span><!--chip-save]--> </button> <!--[toast--><div class="toast-stack"></div><!--toast]--> <!--[readout--> <div class="canvas-readout" da => ved</span><!--chip-save]--> </button> <!--[toast--><!--toast]--> <!--[readout--> <div class="canvas-readout" data-canv |
| offpaper | Schedule card: your own table | select\|data-print-sort=\|#0 | picked Item | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, tableViews, plot.site.revisions.v1 |
| offpaper | Schedule card: your own table | select\|data-print-sort=\|#0 | picked Description | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, tableViews, plot.site.revisions.v1 |
| offpaper | Schedule card: your own table | select\|data-print-sort=\|#0 | picked Location | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, tableViews, plot.site.revisions.v1 |
| offpaper | Schedule card: your own table | select\|data-print-sort=\|#0 | picked Notes | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, tableViews, plot.site.revisions.v1 |
| offpaper | Schedule card: your own table | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: scheduleCopies, plot.site.revisions.v1 |
| refused | Schedule card: access, real values | Import .xlsx | clicked | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Point Name column. Keep the header row the export wrote. |
| refused | Schedule card: access, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk | said: Plot can't find the Point Name column. Keep the header row the export wrote. |
| offpaper | Schedule card: access, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: access, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Point Name column. Keep the header row the export wrote. |
| quiet | Right panel on G1 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on G1 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Fill type and hatch menu, circle | None | clicked | dom, pixels, desk, saved | saved: project, sections, plot.site.revisions.v1 |
| offpaper | Selection bar Status menu, several Devices | New | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Left panel on paper: layers | Add a Layer | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Left panel on paper: layers | Show Coverage | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| broken | Hatch and tracking, used on a drawing | Polar tracking, F10 | the strip's button turns on or off, and back | nothing | could not finish: locator.getAttribute: Timeout 30000ms exceeded. |
| broken | Hatch and tracking, used on a drawing | Snap tracking, F11 | the strip's button turns on or off, and back | nothing | could not finish: locator.getAttribute: Timeout 30000ms exceeded. |
| broken | Hatch and tracking, used on a drawing | Polar tracking button | the strip's button turns on or off, and back | nothing | could not finish: locator.getAttribute: Timeout 30000ms exceeded. |
| broken | Hatch and tracking, used on a drawing | Snap tracking button | the strip's button turns on or off, and back | nothing | could not finish: locator.getAttribute: Timeout 30000ms exceeded. |
| quiet | The Libraries placing bar | Loop | clicked | dom | -id="B1" data-focus="sheet" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 305px; --desk-phone-slack: => -id="B1" data-focus="sheet" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 305px; --desk-phone-sl |
| broken | Right panel: device | Issue | clicked | dom, pixels, desk, download | could not answer "Issue PDF": locator.click: Timeout 3000ms exceeded. |
| quiet | Right panel: rectangle | Issue | clicked, then answered "Cancel" | dom | ="B1" data-focus="viewport" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: 900px; --desk-zoom: => ="B1" data-focus="viewport" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566 |
| unseen | Right panel: rectangle | Layer | picked Cameras | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: rectangle | Layer | picked Doors | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: rectangle | Layer | picked Motions | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: rectangle | Layer | picked Buttons | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: rectangle | Layer | picked ACP | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: rectangle | Layer | picked Intercoms | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| dead | Right panel, arc tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| dead | Right panel, text tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| quiet | Right panel on A3 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on A3 | Own Sheet | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on G3 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on G3 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on L1 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on L1 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on a system diagram | Issue | clicked, then answered "Cancel" | dom | ved</span><!--chip-save]--> </button> <!--[toast--><div class="toast-stack"></div><!--toast]--> <!--[readout--> <div class="canvas-readout" da => ved</span><!--chip-save]--> </button> <!--[toast--><!--toast]--> <!--[readout--> <div class="canvas-readout" data-canv |
| offpaper | Schedule card: door | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: door | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: amps | Import .xlsx | clicked | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Amp Tag column. Keep the header row the export wrote. |
| refused | Schedule card: amps | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk | said: Plot can't find the Amp Tag column. Keep the header row the export wrote. |
| offpaper | Schedule card: amps | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: amps | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Amp Tag column. Keep the header row the export wrote. |
| quiet | Issue dialog, whole set | on | clicked | dom | ="Underlay opacity" aria-valuetext="100%" style="--fill-pct:100% => ="Underlay opacity" aria-valuetext="100%" style="--fill-pct: 100%; |
| broken | Issue dialog, whole set | Issue PDF | press | dom, pixels, desk, saved, download | could not use it: locator.evaluate: Timeout 30000ms exceeded. · saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: cable, real values | Import .xlsx | clicked | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Cable Tag column. Keep the header row the export wrote. |
| refused | Schedule card: cable, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk | said: Plot can't find the Cable Tag column. Keep the header row the export wrote. |
| offpaper | Schedule card: cable, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: cable, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Cable Tag column. Keep the header row the export wrote. |
| quiet | Right panel on G2 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on G2 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| dead | Right panel on a locked A3 that is out of date | Issue | clicked, then answered "Cancel" | nothing |  |
| offpaper | Right panel on a locked A3 that is out of date | Own Sheet | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, lastOpenSheetId, plot.site.revisions.v1 |
| unseen | Right panel on paper: arrow | Arrowhead at the start | picked Solid | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 · PDF: drawing on page 4 |
| unseen | Right panel on paper: arrow | Arrowhead at the start | picked Open | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 · PDF: drawing on page 4 |
| unseen | Right panel on paper: arrow | Arrowhead at the start | picked Circle | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 · PDF: drawing on page 4 |
| unseen | Right panel on paper: arrow | Arrowhead at the end | picked None | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 · PDF: drawing on page 4 |
| unseen | Right panel on paper: arrow | Arrowhead at the end | picked Open | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 · PDF: drawing on page 4 |
| unseen | Right panel on paper: arrow | Arrowhead at the end | picked Circle | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 · PDF: drawing on page 4 |
| offpaper | Rectangle context menu | Group Ctrl G | clicked | dom, pixels, desk, saved | saved: project, groups, plot.site.revisions.v1 |
| offpaper | Rectangle context menu | Lock its Layer | clicked | dom, pixels, desk, saved | saved: project, sections, plot.site.revisions.v1 |
| quiet | Selection bar (several devices) | Delete | clicked, then answered "Cancel" | dom | se href="#ic-splitColumns"></use></svg></button> </div><div class="mode-strip" data-edit-crumbs="viewport" role="group" aria-label="Viewport mode"> <s => se href="#ic-splitColumns"></use></svg></button> </div><!--mode-strip--><div class="mode-strip" data-edit-crumbs="viewport" role="gr |
| dead | More beside the rail on C01, the riser | On | clicked | nothing |  |
| offpaper | Cable Types window | Open the Cable Types table | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel: wall | Issue | clicked, then answered "Cancel" | dom | ="B1" data-focus="viewport" data-tool="select" tabindex="0" style="--desk-overscroll: 450px; --desk-overscroll-x: 566px; --desk-phone-slack: 900px; --desk-zoom: => ="B1" data-focus="viewport" data-tool="select" tabindex="0" data-auto-focus="" style="--desk-overscroll: 450px; --desk-overscroll-x: 566 |
| broken | Right panel: wall | Issue | clicked | dom, pixels, desk, download | could not answer "Issue PDF": locator.click: Timeout 3000ms exceeded. |
| unseen | Right panel: wall | Layer | picked Cameras | dom, pixels, saved | saved: project, sections, selection, plot.site.revisions.v1 |
| unseen | Right panel: wall | Layer | picked Doors | dom, pixels, saved | saved: project, sections, selection, plot.site.revisions.v1, plot.site.backups.v1 |
| unseen | Right panel: wall | Layer | picked Motions | dom, pixels, saved | saved: project, sections, selection, plot.site.revisions.v1 |
| unseen | Right panel: wall | Layer | picked Buttons | dom, pixels, saved | saved: project, sections, selection, plot.site.revisions.v1 |
| unseen | Right panel: wall | Layer | picked ACP | dom, pixels, saved | saved: project, sections, selection, plot.site.revisions.v1 |
| unseen | Right panel: wall | Layer | picked Intercoms | dom, pixels, saved | saved: project, sections, selection, plot.site.revisions.v1 |
| quiet | Right panel: circle | Issue | clicked, then answered "Cancel" | dom | ="B1" data-focus="viewport" data-tool="select" tabindex="0" => ="B1" data-focus="viewport" data-tool="select" tabindex="0" data-auto-focus="" |
| broken | Right panel: circle | Layer | pick | nothing | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:39343/index.html?reset |
| unseen | Right panel: circle | Layer | picked Doors | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: circle | Layer | picked Motions | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: circle | Layer | picked Buttons | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: circle | Layer | picked ACP | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| unseen | Right panel: circle | Layer | picked Intercoms | dom, pixels, saved | saved: project, sections, plot.site.revisions.v1 |
| quiet | Right panel: table | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| broken | Right panel: table | Detach | press | dom, pixels, desk, saved | could not use it: locator.evaluate: Timeout 30000ms exceeded. · saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| dead | Right panel, arrow tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| broken | Right panel, arrow tool armed | Red | press | nothing | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:39343/index.html?reset |
| broken | Right panel, arrow tool armed | Blue | press | nothing | could not finish: page.evaluate: Target page, context or browser has been closed |
| dead | Right panel, pathway tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| quiet | Right panel on B1 | Faded | clicked | dom | --kit-f: 0.6466914848234897; --kit-pad: 0.9999999999999999;" data-auto-focus=""> <div class="desk-space"> <div class="paper-slot" style="width: 10 => --kit-f: 0.6466914848234897; --kit-pad: 0.9999999999999999;"> <div class="desk-space"> <div class="paper-slot" style="widt |
| quiet | Right panel on G4 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on G4 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| broken | Right panel on G4 | Detach | press | dom, pixels, desk, saved | could not use it: locator.evaluate: Timeout 30000ms exceeded. · saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 · PDF: drawing on page 12 |
| offpaper | Right panel on G4 | Cable Schedule | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on N1 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on N1 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on N1 | Camera Schedule | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| quiet | Right panel on a LENS riser | Issue | clicked, then answered "Cancel" | dom | ved</span><!--chip-save]--> </button> <!--[toast--><div class="toast-stack"></div><!--toast]--> <!--[readout--> <div class="canvas-readout" da => ved</span><!--chip-save]--> </button> <!--[toast--><!--toast]--> <!--[readout--> <div class="canvas-readout" data-canv |
| offpaper | Schedule card: patching | select\|data-print-sort=\|#0 | picked Switch port | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: patching | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: patching | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | saved: the job's first save, plot.site.revisions.v1 |
| offpaper | Schedule card: patching | button\|data-paste-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | saved: the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: patching | button\|data-apply-job-patching=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk | said: The test site keeps no job Excel file. Use Import Excel instead. |
| refused | Schedule card: stations | Import .xlsx | clicked | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Device Name column. Keep the header row the export wrote. |
| refused | Schedule card: stations | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk | said: Plot can't find the Device Name column. Keep the header row the export wrote. |
| offpaper | Schedule card: stations | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: stations | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Device Name column. Keep the header row the export wrote. |
| offpaper | Color popover: outline | Navy | clicked | dom, pixels, desk, saved | saved: project, plot.site.revisions.v1, plot.recentColors |
| offpaper | View card over Devices | None MDF (120) IDF 1 (110) | picked None | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| offpaper | View card over Devices | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, sections, plot.site.revisions.v1 |
| refused | Schedule card: av, real values | Import .xlsx | clicked | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Device Name column. Keep the header row the export wrote. |
| refused | Schedule card: av, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk | said: Plot can't find the Device Name column. Keep the header row the export wrote. |
| offpaper | Schedule card: av, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| refused | Schedule card: av, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk | file chooser: gave it sweep-rows.xlsx · said: Plot can't find the Device Name column. Keep the header row the export wrote. |
| refused | Schedule card: av, real values | A3 | typed "A3 2" in the Type cell | dom, pixels, desk | said: Typical A3 2 is not in this Project |
| quiet | Right panel on G3 | Issue | clicked, then answered "Cancel" | dom | <p class="menu-group"><!--[scale-menu-->Drawing Scale · 3/64" = 1'-0" => <p class="menu-group"><!--[scale-menu-->Drawing Scale · No scale |
| offpaper | Right panel on G3 | Lock | clicked | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | Right panel on a locked A1 | Submittal number, like SE-011. Blank does not print | typed "SUB-001 2" | dom, pixels, desk, saved | saved: plot.site.backups.v1, project, front, plot.site.revisions.v1 |
| offpaper | Door context menu | Group Ctrl G | clicked | dom, pixels, desk, saved | saved: project, groups, plot.site.revisions.v1 |
| offpaper | Door context menu | Lock the Openings Layer | clicked | dom, pixels, desk, saved | saved: project, sections, plot.site.revisions.v1 |
| offpaper | More beside the rail on G04, a Cable Schedule | How each cable length rounds to whole feet | picked Up, unless a tenth of a foot over | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| offpaper | More beside the rail on G04, a Cable Schedule | How each cable length rounds to whole feet | picked To the nearest foot | dom, pixels, desk, saved | saved: plot.site.backups.v1, the job's first save, plot.site.revisions.v1 |
| dead | More beside the rail on G04, a Cable Schedule | On | clicked | nothing |  |
| wrong | A02's links into its Legend rows window | A02's Symbols link (12 kinds) | the Legend rows window opens, with that row in focus | nothing | window closed; focus on "" |

## Every try

| Verdict | Where | Control | Did | What moved | PDF |
| --- | --- | --- | --- | --- | --- |
| ok | Page tabs | A01 | clicked | dom, pixels, desk |  |
| ok | Page tabs | A02 | clicked | dom, pixels, desk |  |
| ok | Page tabs | A03 | clicked | dom, pixels, desk |  |
| quiet | Page tabs | B01 | clicked | dom |  |
| ok | Page tabs | B02 | clicked | dom, pixels, desk, saved |  |
| ok | Page tabs | C01 | clicked | dom, pixels, desk |  |
| ok | Page tabs | D01 | clicked | dom, pixels, desk |  |
| ok | Page tabs | D02 | clicked | dom, pixels, desk |  |
| ok | Page tabs | G01 | clicked | dom, pixels, desk |  |
| ok | Page tabs | G02 | clicked | dom, pixels, desk |  |
| ok | Page tabs | G03 | clicked | dom, pixels, desk |  |
| ok | Page tabs | G04 | clicked | dom, pixels, desk |  |
| ok | Page tabs | G05 | clicked | dom, pixels, desk |  |
| ok | Page tabs | G06 | clicked | dom, pixels, desk |  |
| ok | Page tabs | H01 | clicked | dom, pixels, desk |  |
| ok | Page tabs | H02 | clicked | dom, pixels, desk |  |
| ok | Page tabs | I01 | clicked | dom, pixels, desk |  |
| ok | Page tabs | K01 | clicked | dom, pixels, desk |  |
| ok | Page tabs | L01 | clicked | dom, pixels, desk |  |
| ok | Page tabs | L02 | clicked | dom, pixels, desk |  |
| ok | Page tabs | N01 | clicked | dom, pixels, desk |  |
| ok | Page tabs | O01 | clicked | dom, pixels, desk |  |
| ok | Page tabs | O02 | clicked | dom, pixels, desk |  |
| ok | Page tabs | O03 | clicked | dom, pixels, desk |  |
| ok | Page tabs | T01 | clicked | dom, pixels, desk |  |
| ok | Page tabs | Add Sheet | clicked | dom, pixels, desk |  |
| ok | Page tabs | All 25 Sheets | clicked | dom, pixels, desk |  |
| ok | Page tabs | Views | clicked | dom, pixels, desk |  |
| ok | Left panel: typicals | Auto | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Name | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Bubble | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Kind of the new Typical | picked Camera | dom, pixels |  |
| ok | Left panel: typicals | Kind of the new Typical | picked Intercom | dom, pixels |  |
| ok | Left panel: typicals | Kind of the new Typical | picked Miscellaneous | dom, pixels |  |
| ok | Left panel: typicals | Kind of the new Typical | picked Paging | dom, pixels |  |
| ok | Left panel: typicals | Kind of the new Typical | picked Network | dom, pixels |  |
| ok | Left panel: typicals | Kind of the new Typical | picked LENS | dom, pixels |  |
| ok | Left panel: typicals | Add | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | A1 Card Reader Door, Electrified Mortise Lock, 5 Devices · L | clicked | dom, pixels, desk |  |
| ok | Left panel: typicals | A2 Card Reader Door, Electric Strike, REX Motion Sensor, 1 D | clicked | dom, pixels, desk |  |
| ok | Left panel: typicals | A3 Verkada Main-Entrance Intercom Door, Electric Strike, REX | clicked | dom, pixels, desk |  |
| ok | Left panel: typicals | N1 Interior Fixed Mini-Dome, 5 Devices · O01 | clicked | dom, pixels, desk |  |
| ok | Left panel: typicals | N2 Verkada Outdoor Dome – Pole, Outdoor CAT6, 3 Devices · O0 | clicked | dom, pixels, desk |  |
| ok | Left panel: typicals | N3 Verkada CD53 Fixed Dome – Recessed or Surface Ceiling, 5 | clicked | dom, pixels, desk |  |
| ok | Left panel: typicals | Q1 Verkada Bullet – Exterior Wall, 7 Devices · O02 | clicked | dom, pixels, desk |  |
| ok | Left panel: typicals | R1 Verkada Multisensor – Pendant, 3 Devices · O03 | clicked | dom, pixels, desk |  |
| ok | Left panel: typicals | W1 Wi-Fi Access Point, Ceiling (Grid and Hard Lid), CAT6, 14 | clicked | dom, pixels, desk |  |
| ok | Left panel: typicals | Search by code or name | typed "Test 1" | dom, pixels |  |
| skip | Left panel: typicals | button\|data-ty-copy=lib-door-a1\|type=button\|#0 | disabled | disabled here |  |
| ok | Left panel: typicals | button\|data-ty-copy=lib-door-a2\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | button\|data-ty-copy=lib-door-a3\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Card reader height in inches above the floor | typed "52.5" | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Intercom height in inches above the floor | typed "54.38" | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | REX motion sensor height in inches above the door frame | typed "5" | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | A1 code | typed "A1 2" | dom, pixels |  |
| ok | Left panel: typicals | A1 conductors | typed "23AWG – 4P 2" | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable A1 | clicked | dom, pixels |  |
| ok | Left panel: typicals | A1 application | typed "Ethernet, Data (CAT 6) 2" | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable A4 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable A7 | clicked | dom, pixels |  |
| ok | Left panel: typicals | Delete cable C1 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable D1 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable D2 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable D3 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable D4 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable E1 | clicked | dom, pixels |  |
| ok | Left panel: typicals | Delete cable E2 | clicked | dom, pixels |  |
| ok | Left panel: typicals | Delete cable F1 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable G1 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable G4 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable J1 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable J2 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable L | clicked | dom, pixels |  |
| ok | Left panel: typicals | Delete cable LW | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable L1 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable L2 | clicked | dom, pixels |  |
| ok | Left panel: typicals | Delete cable L3 | clicked | dom, pixels |  |
| ok | Left panel: typicals | Delete cable L4 | clicked | dom, pixels |  |
| ok | Left panel: typicals | Delete cable L5 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable L6 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable N1 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable N2 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable S1 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable S2 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable S3 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable S4 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable U1 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable U1H | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable U2 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable U3 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable U4 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable U5 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable Y1 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | Delete cable Y2 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: typicals | button\|data-ty-cable-add=\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: door | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: door | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel: door | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel: door | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel: door | Selection Door | clicked | dom, pixels |  |
| ok | Right panel: door | Opening kind | picked Double door | dom, pixels, desk, saved |  |
| ok | Right panel: door | Opening kind | picked Sliding door | dom, pixels, desk, saved |  |
| ok | Right panel: door | Opening kind | picked Window | dom, pixels, desk, saved |  |
| ok | Right panel: door | Door number | typed "Test 1" | dom, pixels, desk, saved |  |
| ok | Right panel: door | Modify | clicked | dom, pixels |  |
| ok | Right panel: door | Opening width | typed "3.75" | dom, pixels, desk, saved |  |
| ok | Right panel: door | Distance from the wall start to the opening | typed "58.75" | dom, pixels, desk, saved |  |
| ok | Right panel: door | Side | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: door | Hinge | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: door | Delete door | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: door | Undo Place Door | clicked | dom, pixels, desk, saved |  |
| skip | Right panel: door | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: door | Snap is on | clicked | dom, pixels |  |
| ok | Right panel: door | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel: door | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel: cloud | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: cloud | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel: cloud | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel: cloud | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel: cloud | Selection Cloud | clicked | dom, pixels |  |
| unseen | Right panel: cloud | Layer | picked Cameras | dom, pixels, saved |  |
| unseen | Right panel: cloud | Layer | picked Doors | dom, pixels, saved |  |
| unseen | Right panel: cloud | Layer | picked Motions | dom, pixels, saved |  |
| unseen | Right panel: cloud | Layer | picked Buttons | dom, pixels, saved |  |
| unseen | Right panel: cloud | Layer | picked ACP | dom, pixels, saved |  |
| unseen | Right panel: cloud | Layer | picked Intercoms | dom, pixels, saved |  |
| ok | Right panel: cloud | Show in Layers | clicked | dom, pixels, desk |  |
| ok | Right panel: cloud | Modify | clicked | dom, pixels |  |
| ok | Right panel: cloud | X | typed "9.61" | dom, pixels, desk, saved |  |
| ok | Right panel: cloud | Y | typed "3.35" | dom, pixels, desk, saved |  |
| ok | Right panel: cloud | Width | typed "63.75" | dom, pixels, desk, saved |  |
| ok | Right panel: cloud | Height | typed "35" | dom, pixels, desk, saved |  |
| ok | Right panel: cloud | Style | clicked | dom, pixels |  |
| ok | Right panel: cloud | Fill color: none | clicked | dom, pixels, desk |  |
| ok | Right panel: cloud | Fill type | clicked | pixels |  |
| ok | Right panel: cloud | Outline color | clicked by script: the pointer could not reach it | pixels, desk |  |
| ok | Right panel: cloud | Outline weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel: cloud | Outline weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel: cloud | Outline weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel: cloud | Outline weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel: cloud | Outline weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel: cloud | Outline weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel: cloud | Outline dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel: cloud | Outline dash | picked Dash-dot | dom, pixels, desk, saved |  |
| ok | Right panel: cloud | Revision number in the cloud's triangle | typed "2" | dom, pixels, desk, saved |  |
| ok | Right panel: cloud | Undo Draw Cloud | clicked | dom, pixels, desk, saved |  |
| skip | Right panel: cloud | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: cloud | Snap is on | clicked | dom, pixels |  |
| ok | Right panel: cloud | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel: cloud | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel, wall tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, wall tool armed | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel, wall tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel, wall tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, wall tool armed | Next wall | clicked | dom, pixels |  |
| ok | Right panel, wall tool armed | Next wall thickness | typed "7.5" | dom, pixels, desk |  |
| ok | Right panel, wall tool armed | Fill color | clicked | dom, pixels, desk |  |
| ok | Right panel, wall tool armed | Fill type | clicked | dom, pixels |  |
| skip | Right panel, wall tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, wall tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, wall tool armed | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, wall tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, wall tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel, rectangle tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, rectangle tool armed | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel, rectangle tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel, rectangle tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, rectangle tool armed | Next shape | clicked | dom, pixels |  |
| ok | Right panel, rectangle tool armed | Navy | clicked | dom, pixels, saved |  |
| ok | Right panel, rectangle tool armed | Black | clicked | dom, pixels, saved |  |
| ok | Right panel, rectangle tool armed | Red | clicked | dom, pixels, saved |  |
| ok | Right panel, rectangle tool armed | Blue | clicked | dom, pixels, saved |  |
| ok | Right panel, rectangle tool armed | More colors | clicked | dom, pixels, desk |  |
| ok | Right panel, rectangle tool armed | Stroke weight | picked 0.008 in | dom, pixels, saved |  |
| ok | Right panel, rectangle tool armed | Stroke weight | picked 0.010 in | dom, pixels, saved |  |
| ok | Right panel, rectangle tool armed | Stroke weight | picked 0.012 in | dom, pixels, saved |  |
| ok | Right panel, rectangle tool armed | Stroke weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel, rectangle tool armed | Stroke weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel, rectangle tool armed | Stroke weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel, rectangle tool armed | Dash | picked Dashed | dom, pixels, saved |  |
| ok | Right panel, rectangle tool armed | Dash | picked Dash-dot | dom, pixels, desk, saved |  |
| ok | Right panel, rectangle tool armed | Fill color: none | clicked | dom, pixels, desk |  |
| ok | Right panel, rectangle tool armed | Fill type | clicked | dom, pixels |  |
| skip | Right panel, rectangle tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, rectangle tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, rectangle tool armed | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, rectangle tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, rectangle tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel, matchline tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, matchline tool armed | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel, matchline tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel, matchline tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, matchline tool armed | Next match line | clicked | dom, pixels |  |
| ok | Right panel, matchline tool armed | Sheet the plan carries on to | picked None | pixels |  |
| ok | Right panel, matchline tool armed | Sheet the plan carries on to | picked A01 · Cover Page | pixels |  |
| ok | Right panel, matchline tool armed | Sheet the plan carries on to | picked A02 · Legend | pixels |  |
| ok | Right panel, matchline tool armed | Sheet the plan carries on to | picked A03 · Drawing List | pixels |  |
| ok | Right panel, matchline tool armed | Sheet the plan carries on to | picked C01 · Security Systems Riser | pixels |  |
| ok | Right panel, matchline tool armed | Sheet the plan carries on to | picked D01 · Patching Schedule 1 of 2 | pixels |  |
| skip | Right panel, matchline tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, matchline tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, matchline tool armed | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, matchline tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, matchline tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Issue dialog | ACP-1-02, Access panel, IDF 110 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Issue dialog | Close | clicked | dom, pixels, desk |  |
| quiet | Issue dialog | on | clicked | dom |  |
| ok | Issue dialog | on | clicked | dom, pixels, desk |  |
| ok | Issue dialog | Show me | clicked | dom, pixels, desk |  |
| ok | Issue dialog | on | clicked | dom, pixels, desk |  |
| ok | Issue dialog | Revision | typed "1.25" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog | Date | typed "10/07/26" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog | Description | typed "Revision 1 2" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog | Reflects | typed "Sample drawings 2" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog | By | typed "EDC 2" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog | on | clicked | dom, pixels, desk |  |
| ok | Issue dialog | 10 | typed "12.5" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog | 0.3 | typed "0.38" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog | 0.06 | typed "0.08" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog | 0.35 | typed "0.44" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog | 0.48 | typed "0.6" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog | 0.28 | typed "0.35" | dom, pixels, desk, saved, download |  |
| ok | Issue dialog | Cancel | clicked | dom, pixels, desk |  |
| ok | Issue dialog | Issue PDF | clicked | dom, pixels, desk, saved, download |  |
| ok | Dock menu: place | Replace floor plan… | clicked | dom, pixels, desk |  |
| ok | Dock menu: place | Replace floor plan… | clicked, then answered "Fit and calibrate" | dom, pixels, desk, saved |  |
| ok | Dock menu: place | Replace floor plan… | clicked, then answered "Keep 3/64" = 1'-0"" | dom, pixels, desk, saved |  |
| ok | Dock menu: place | Map background… | clicked | dom, pixels, desk |  |
| ok | Dock menu: place | Map background… | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Dock menu: place | Map background… | clicked, then answered "Get map" | dom, pixels, desk |  |
| ok | Dock menu: place | Calibrate Drawing Scale | clicked | dom, pixels, desk |  |
| ok | Dock menu: place | Block / | clicked | dom, pixels, desk |  |
| ok | Dock menu: place | Notes frame N ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: place | Marker B ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: place | View | clicked | dom, pixels, desk |  |
| skip | Viewport context menu | Copy Ctrl C | disabled | disabled here |  |
| skip | Viewport context menu | Cut Ctrl X | disabled | disabled here |  |
| skip | Viewport context menu | Paste Ctrl V | disabled | disabled here |  |
| skip | Viewport context menu | Paste in place Ctrl ⇧ V | disabled | disabled here |  |
| skip | Viewport context menu | Duplicate Ctrl D | disabled | disabled here |  |
| skip | Viewport context menu | Delete Del | disabled | disabled here |  |
| ok | Viewport context menu | Select all Ctrl A | clicked | dom, pixels, desk |  |
| skip | Viewport context menu | Show all Layers | disabled | disabled here |  |
| skip | Viewport context menu | Unlock all Layers | disabled | disabled here |  |
| ok | Viewport context menu | Resize everything by ratio… | clicked | dom, pixels, desk |  |
| ok | Viewport context menu | Resize everything by ratio… | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Viewport context menu | Resize everything by ratio… | clicked, then answered "Apply" | dom, pixels, desk, saved |  |
| ok | Viewport context menu | Move plan | clicked | dom, pixels, desk |  |
| ok | Viewport context menu | Lock plan | clicked | dom, pixels, desk, saved |  |
| ok | Right panel on B2 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on B2 | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel on B2 | Issue | clicked, then answered "Cancel" | dom, pixels |  |
| ok | Right panel on B2 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on B2 | Your Sheet | clicked | dom, pixels |  |
| ok | Right panel on B2 | Sheet name | typed "Site Plan 2" | dom, pixels, desk, saved | words on page 3, 5 |
| ok | Right panel on B2 | Building floor | typed "1.25" | dom, pixels |  |
| ok | Right panel on B2 | Calibrate Drawing Scale | clicked | dom, pixels, desk |  |
| ok | Right panel on B2 | Faded | clicked | dom, pixels, desk, saved | drawing on page 5 |
| quiet | Right panel on B2 | Color | clicked | dom |  |
| ok | Right panel on B2 | Underlay opacity | set 40 | dom, pixels, desk, saved | drawing on page 5 |
| ok | Right panel on B2 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on B2 | More Floor plan, Trace, For Record, Duplicate | clicked | dom, pixels, desk |  |
| ok | Right panel on O1 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on O1 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on O1 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on O1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on O1 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on O1 | Sheet name | typed "Camera Details 1 of 3 2" | dom, pixels, desk, saved | words on page 3, 22 |
| offpaper | Right panel on O1 | Lock | clicked | dom, pixels, desk, saved | no change |
| broken | Right panel on O1 | Detach | press | dom, pixels, desk, saved | words on page 2, 21; drawing on page 22 |
| ok | Right panel on O1 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on O1 | Interior Fixed Mini-Dome, 5 Devices | clicked | dom, pixels, desk |  |
| ok | Right panel on O1 | Verkada Outdoor Dome – Pole, Outdoor CAT6, 3 Devices | clicked | dom, pixels, desk |  |
| ok | Right panel on O1 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on a paging riser | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on a paging riser | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on a paging riser | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on a paging riser | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a paging riser | Your Sheet | clicked | dom, pixels |  |
| ok | Right panel on a paging riser | Sheet name | typed "Paging Riser 2" | dom, pixels, desk, saved | words on page 3, 7 |
| ok | Right panel on a paging riser | Building floor | typed "1.25" | dom, pixels |  |
| ok | Right panel on a paging riser | on | clicked | dom, pixels, desk, saved | 26 pages became 25; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a paging riser | More For Record, Duplicate | clicked | dom, pixels, desk |  |
| ok | Schedule card: access | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: access | Full width | clicked | dom, pixels, saved |  |
| ok | Schedule card: access | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: access | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Schedule card: access | on | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | on | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | Print Termination Enclosure earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| skip | Schedule card: access | on | disabled | disabled here |  |
| ok | Schedule card: access | Print Point Name earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | Print Floor earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | Print Point Description earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | Print Access Control Board earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | Print Device List earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | Print Cables earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | Print Access Control Board Terminations earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | Print Lock Power Terminations earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | Print Device Power Terminations earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | Print Typical Wiring Detail earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | Print Lock Type (Fail Safe/Secure) earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | Print Unlock on FA earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | Print Notes earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | select\|data-print-sort=\|#0 | picked Termination Location | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | select\|data-print-sort=\|#0 | picked Termination Enclosure | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | select\|data-print-sort=\|#0 | picked Point Name | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | select\|data-print-sort=\|#0 | picked Floor | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | select\|data-print-sort=\|#0 | picked Point Description | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access | select\|data-print-sort=\|#0 | picked Access Control Board | dom, pixels, desk, saved | words on page 17 |
| skip | Schedule card: access | on | disabled | disabled here |  |
| refused | Schedule card: access | Import .xlsx | clicked | dom, pixels, desk |  |
| refused | Schedule card: access | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| offpaper | Schedule card: access | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: access | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: access | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, saved |  |
| refused | Schedule card: access | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: access | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: access | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: access | Close the schedule | clicked | dom, pixels, desk |  |
| skip | Schedule card: access | IDF 1 (110) | disabled | disabled here |  |
| ok | Schedule card: access | ACP-1-02 | typed "ACP-1-01" in the Termination Enclosure cell | dom, pixels, desk, saved | words on page 6, 10, 11, 12, 14, 15… |
| ok | Schedule card: access | D-1-02 | typed "D-1-92" in the Point Name cell | dom, pixels, desk, saved | words on page 11, 17 |
| skip | Schedule card: access | 1 | disabled | disabled here |  |
| ok | Schedule card: access | Exterior | typed "Exterior 2" in the Point Description cell | dom, pixels, desk, saved | words on page 12, 17 |
| skip | Schedule card: access | A (LP1502) | disabled | disabled here |  |
| skip | Schedule card: access | CR(T1),DC(T1),REX(T1),LU(T1) | disabled | disabled here |  |
| ok | Schedule card: access | L | typed "A1, L2, L3, L4, E1, E2" in the Cables cell | dom, pixels, desk, saved | words on page 4, 6, 11, 12, 13, 14… |
| ok | Schedule card: access | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Schedule card: clocks | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: clocks | Full width | clicked | dom, pixels, saved |  |
| ok | Schedule card: clocks | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | words on page 17 |
| refused | Schedule card: clocks | Import .xlsx | clicked | dom, pixels, desk, saved | no change |
| refused | Schedule card: clocks | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk, saved | no change |
| offpaper | Schedule card: clocks | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: clocks | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: clocks | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, saved |  |
| refused | Schedule card: clocks | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk, saved | no change |
| ok | Schedule card: clocks | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: clocks | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: clocks | Close the schedule | clicked | dom, pixels, desk |  |
| offpaper | Fill type and hatch menu | None | clicked | dom, pixels, desk, saved | no change |
| ok | Fill type and hatch menu | Solid | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Diagonal lines | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Steel | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Bronze | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Plastic | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Fire brick | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Marble | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Crosshatch | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Aluminum | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Concrete | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Sand | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Brick | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Crosses | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Dots | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Earth | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Gravel | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Honeycomb | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Insulation | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Grid | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Lines | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Squares | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Dashes | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Triangle grid | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Zigzag | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu | Grass | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | View card on the desk | MDF (120) | typed "MDF (120) 2" | dom, pixels, desk, saved | words on page 4 |
| offpaper | View card on the desk | None MDF (120) IDF 1 (110) | picked None | dom, pixels, desk, saved | no change |
| ok | View card on the desk | None MDF (120) IDF 1 (110) | picked IDF 1 (110) | dom, pixels, desk, saved | words on page 4 |
| ok | View card on the desk | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 1/32" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card on the desk | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 3/64" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card on the desk | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 1/16" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card on the desk | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 3/32" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card on the desk | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 1/8" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card on the desk | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 1/4" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card on the desk | 0° 90° 180° 270° | picked 90° | dom, pixels, desk, saved | words on page 4 |
| ok | View card on the desk | 0° 90° 180° 270° | picked 180° | dom, pixels, desk, saved | words on page 4 |
| ok | View card on the desk | 0° 90° 180° 270° | picked 270° | dom, pixels, desk, saved | words on page 4 |
| ok | View card on the desk | None Box Cloud | picked Box | dom, pixels, desk, saved | words on page 4 |
| ok | View card on the desk | None Box Cloud | picked Cloud | dom, pixels, desk, saved | words on page 4 |
| ok | View card on the desk | Rectangle Draw a shape Notch top left Notch top right Notch | picked Draw a shape | dom, pixels, desk |  |
| ok | View card on the desk | Rectangle Draw a shape Notch top left Notch top right Notch | picked Notch top left | dom, pixels, desk, saved | drawing on page 4 |
| ok | View card on the desk | Rectangle Draw a shape Notch top left Notch top right Notch | picked Notch top right | dom, pixels, desk, saved | drawing on page 4 |
| ok | View card on the desk | Rectangle Draw a shape Notch top left Notch top right Notch | picked Notch bottom right | dom, pixels, desk, saved | drawing on page 4 |
| ok | View card on the desk | Rectangle Draw a shape Notch top left Notch top right Notch | picked Notch bottom left | dom, pixels, desk, saved | drawing on page 4 |
| offpaper | View card on the desk | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | View card on the desk | Pan | clicked | dom, pixels, desk |  |
| ok | View card on the desk | on | clicked | dom, pixels, desk, saved | words on page 4 |
| offpaper | View card on the desk | on | clicked | dom, pixels, desk, saved | no change |
| offpaper | View card on the desk | on | clicked | dom, pixels, desk, saved | no change |
| ok | View card on the desk | Delete | clicked | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | MDF (120) | typed "MDF (120) 2" | dom, pixels, desk, saved | words on page 4 |
| offpaper | View card, view turned 30° | None MDF (120) IDF 1 (110) | picked None | dom, pixels, desk, saved | no change |
| ok | View card, view turned 30° | None MDF (120) IDF 1 (110) | picked IDF 1 (110) | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 1/32" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 3/64" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 1/16" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 3/32" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 3/16" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 1/4" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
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
| ok | View card, view turned 30° | on | clicked | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | on | clicked | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | on | clicked | dom, pixels, desk, saved | words on page 4 |
| ok | View card, view turned 30° | Delete | clicked | dom, pixels, desk, saved | words on page 4 |
| ok | Schedule card: cableTypes, real values | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: cableTypes, real values | Full width | clicked | dom, pixels, saved |  |
| ok | Schedule card: cableTypes, real values | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| refused | Schedule card: cableTypes, real values | Import .xlsx | clicked | dom, pixels, desk |  |
| refused | Schedule card: cableTypes, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| ok | Schedule card: cableTypes, real values | Export .xlsx | clicked | dom, pixels, desk, download |  |
| ok | Schedule card: cableTypes, real values | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: cableTypes, real values | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, saved |  |
| refused | Schedule card: cableTypes, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: cableTypes, real values | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: cableTypes, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: cableTypes, real values | Close the schedule | clicked | dom, pixels, desk |  |
| refused | Schedule card: cableTypes, real values | A1 | typed "A4" in the Type cell | dom, pixels, desk |  |
| ok | Schedule card: cableTypes, real values | 23AWG – 4P | typed "23AWG – 4P 2" in the Description cell | dom, pixels, desk, saved | words on page 2, 12, 13, 14, 17 |
| ok | Schedule card: cableTypes, real values | Ethernet, Data (CAT 6) | typed "Ethernet, Data (CAT 6) 2" in the Applications cell | dom, pixels, desk, saved | words on page 2, 12, 13, 14, 17 |
| ok | Schedule card: cableTypes, real values | Plenum, Indoor | typed "Plenum, Indoor 2" in the Installation cell | dom, pixels, desk, saved | words on page 2, 17 |
| ok | Schedule card: cableTypes, real values | Belden | typed "Belden 2" in the Manufacturer cell | dom, pixels, desk, saved | words on page 2, 14, 17 |
| ok | Schedule card: cableTypes, real values | 24130091000 | typed "24130091000 2" in the Part No. cell | dom, pixels, desk, saved | words on page 2, 14, 17 |
| skip | Schedule card: cableTypes, real values | Yes | disabled | disabled here |  |
| ok | Schedule card: cableTypes, real values | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Right panel on G5 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on G5 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on G5 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on G5 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G5 | Made by Plot | clicked | dom, pixels |  |
| broken | Right panel on G5 | Sheet name | type | could not finish: mouse.move: Target page, context or browser has been closed |  |
| ok | Left rail | Menu | clicked | dom, pixels, desk |  |
| ok | Left rail | Sheets | clicked | dom, pixels, desk |  |
| ok | Left rail | Layers | clicked | dom, pixels, desk |  |
| ok | Left rail | Stencil | clicked | dom, pixels, desk |  |
| ok | Left rail | Schedules | clicked | dom, pixels, desk |  |
| ok | Left rail | Typicals | clicked | dom, pixels, desk |  |
| ok | Left rail | Closets and riser | clicked | dom, pixels, desk |  |
| ok | Left rail | Links | clicked | dom, pixels, desk |  |
| ok | Left rail | Notes | clicked | dom, pixels, desk |  |
| ok | Left rail | Markups | clicked | dom, pixels, desk |  |
| ok | Left rail | History | clicked | dom, pixels, desk |  |
| ok | Left rail | Keyboard shortcuts | clicked | dom, pixels, desk |  |
| ok | Left panel: closets | Closet name | typed "MDF 2" | dom, pixels, desk, saved |  |
| ok | Left panel: closets | Main | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: closets | Delete MDF | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: closets | Room number off the plan, like 120 | typed "150" | dom, pixels, desk, saved |  |
| ok | Left panel: closets | Floor | typed "1.25" | dom, pixels |  |
| ok | Left panel: closets | What kind of closet | picked Pole enclosure | dom, pixels, desk, saved |  |
| ok | Left panel: closets | What kind of closet | picked Outdoor enclosure | dom, pixels, desk, saved |  |
| ok | Left panel: closets | Show on plan | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: closets | Add backbone | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: closets | Make main | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: closets | Delete IDF 1 | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: closets | What kind of closet | picked Pole enclosure | dom, pixels, desk, saved |  |
| ok | Left panel: closets | What kind of closet | picked Outdoor enclosure | dom, pixels, desk, saved |  |
| ok | Left panel: closets | Show on plan | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: closets | IDF 1 backbone cables, like N1 or (2)N1, A4 | typed "A1 2" | dom, pixels |  |
| ok | Left panel: closets | Delete IDF 1 backbone | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: closets | IDF 1 backbone length in feet, when no plan shows both close | typed "Test 1" | dom, pixels |  |
| ok | Left panel: closets | Add backbone | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: closets | Add closet on 1st Floor | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: closets | 1st Floor runs to | picked MDF (120) | dom, pixels, desk, saved |  |
| ok | Left panel: closets | 1st Floor runs to | picked IDF 1 (110) | dom, pixels, desk, saved |  |
| ok | Left panel: closets | on | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: closets | on | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: closets | on | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: closets | Building for B01 | typed "Test 1" | dom, pixels, desk, saved |  |
| ok | Left panel: closets | Building for B02 | typed "Test 1" | dom, pixels, desk, saved |  |
| ok | Right panel: window | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: window | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel: window | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel: window | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel: window | Selection Door | clicked | dom, pixels |  |
| ok | Right panel: window | Opening kind | picked Double door | dom, pixels, desk, saved |  |
| ok | Right panel: window | Opening kind | picked Sliding door | dom, pixels, desk, saved |  |
| ok | Right panel: window | Opening kind | picked Window | dom, pixels, desk, saved |  |
| ok | Right panel: window | Door number | typed "Test 1" | dom, pixels, desk, saved |  |
| ok | Right panel: window | Modify | clicked | dom, pixels |  |
| ok | Right panel: window | Opening width | typed "3.75" | dom, pixels, desk, saved |  |
| ok | Right panel: window | Distance from the wall start to the opening | typed "58.75" | dom, pixels, desk, saved |  |
| ok | Right panel: window | Side | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: window | Hinge | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: window | Delete door | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: window | Undo Place Door | clicked | dom, pixels, desk, saved |  |
| skip | Right panel: window | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: window | Snap is on | clicked | dom, pixels |  |
| ok | Right panel: window | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel: window | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel: dimension | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: dimension | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel: dimension | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel: dimension | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel: dimension | Selection Dimension | clicked | dom, pixels, desk |  |
| unseen | Right panel: dimension | Layer | picked Cameras | dom, pixels, saved |  |
| unseen | Right panel: dimension | Layer | picked Doors | dom, pixels, saved |  |
| unseen | Right panel: dimension | Layer | picked Motions | dom, pixels, saved |  |
| unseen | Right panel: dimension | Layer | picked Buttons | dom, pixels, saved |  |
| unseen | Right panel: dimension | Layer | picked ACP | dom, pixels, saved |  |
| unseen | Right panel: dimension | Layer | picked Intercoms | dom, pixels, saved |  |
| ok | Right panel: dimension | Show in Layers | clicked | dom, pixels, desk |  |
| ok | Right panel: dimension | Style | clicked | dom, pixels |  |
| ok | Right panel: dimension | Text size | picked 6 pt | dom, pixels, desk, saved |  |
| ok | Right panel: dimension | Text size | picked 10 pt | dom, pixels, desk, saved |  |
| ok | Right panel: dimension | Text size | picked 12 pt | dom, pixels, desk, saved |  |
| ok | Right panel: dimension | Text size | picked 14 pt | dom, pixels, desk, saved |  |
| ok | Right panel: dimension | Ends | picked Ticks | dom, pixels, desk, saved |  |
| ok | Right panel: dimension | Ends | picked Dots | dom, pixels, desk, saved |  |
| ok | Right panel: dimension | Round to | picked 1/16 in | dom, pixels, desk, saved |  |
| ok | Right panel: dimension | Round to | picked 1/4 in | dom, pixels, desk, saved |  |
| ok | Right panel: dimension | Round to | picked 1/2 in | dom, pixels, desk, saved |  |
| ok | Right panel: dimension | Round to | picked 1 in | dom, pixels, desk, saved |  |
| ok | Right panel: dimension | Offset from the points | typed "11.25" | dom, pixels, desk, saved |  |
| ok | Right panel: dimension | Properties | clicked | dom, pixels |  |
| ok | Right panel: dimension | Delete | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: dimension | Undo Draw Dimension | clicked | dom, pixels, desk, saved |  |
| skip | Right panel: dimension | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: dimension | Snap is on | clicked | dom, pixels |  |
| ok | Right panel: dimension | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel: dimension | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel, opening tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, opening tool armed | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel, opening tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel, opening tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, opening tool armed | Next opening | clicked | dom, pixels |  |
| ok | Right panel, opening tool armed | Next opening kind | picked Double door | dom, pixels, desk |  |
| ok | Right panel, opening tool armed | Next opening kind | picked Sliding door | dom, pixels, desk |  |
| ok | Right panel, opening tool armed | Next opening kind | picked Window | dom, pixels, desk |  |
| ok | Right panel, opening tool armed | Next opening width | typed "3.75" | dom, pixels, desk |  |
| skip | Right panel, opening tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, opening tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, opening tool armed | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, opening tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, opening tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel, circle tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, circle tool armed | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel, circle tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel, circle tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, circle tool armed | Next shape | clicked | dom, pixels |  |
| ok | Right panel, circle tool armed | Navy | clicked | dom, pixels, saved |  |
| ok | Right panel, circle tool armed | Black | clicked | dom, pixels, saved |  |
| ok | Right panel, circle tool armed | Red | clicked | dom, pixels, saved |  |
| ok | Right panel, circle tool armed | Blue | clicked | dom, pixels, saved |  |
| ok | Right panel, circle tool armed | More colors | clicked | dom, pixels, desk |  |
| ok | Right panel, circle tool armed | Stroke weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel, circle tool armed | Stroke weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel, circle tool armed | Stroke weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel, circle tool armed | Stroke weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel, circle tool armed | Stroke weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel, circle tool armed | Stroke weight | picked 0.050 in | dom, pixels, saved |  |
| ok | Right panel, circle tool armed | Dash | picked Dashed | dom, pixels, saved |  |
| ok | Right panel, circle tool armed | Dash | picked Dash-dot | dom, pixels, desk, saved |  |
| ok | Right panel, circle tool armed | Fill color: none | clicked | dom, pixels, desk |  |
| ok | Right panel, circle tool armed | Fill type | clicked | dom, pixels |  |
| skip | Right panel, circle tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, circle tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, circle tool armed | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, circle tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, circle tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel, pen tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, pen tool armed | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel, pen tool armed | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel, pen tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, pen tool armed | Next shape | clicked | dom, pixels, desk |  |
| ok | Right panel, pen tool armed | Navy | clicked | dom, pixels, desk, saved |  |
| ok | Right panel, pen tool armed | Black | clicked | dom, pixels, desk, saved |  |
| ok | Right panel, pen tool armed | Red | clicked | dom, pixels, desk, saved |  |
| ok | Right panel, pen tool armed | Blue | clicked | dom, pixels, desk, saved |  |
| ok | Right panel, pen tool armed | More colors | clicked | dom, pixels, desk |  |
| ok | Right panel, pen tool armed | Stroke weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel, pen tool armed | Stroke weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel, pen tool armed | Stroke weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel, pen tool armed | Stroke weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel, pen tool armed | Stroke weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel, pen tool armed | Stroke weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel, pen tool armed | Dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel, pen tool armed | Dash | picked Dash-dot | dom, pixels, desk, saved |  |
| skip | Right panel, pen tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, pen tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, pen tool armed | Snap is on | clicked | dom, pixels, desk |  |
| ok | Right panel, pen tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, pen tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Keyboard shortcuts | Close | clicked | dom, pixels, desk |  |
| ok | Dock menu: modify | Move M ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: modify | Copy CO ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: modify | Rotate RO ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: modify | Scale SC ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: modify | Mirror MI ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: modify | Array AR ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: modify | Polar array | clicked | dom, pixels, desk |  |
| ok | Dock menu: modify | Align AL ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: modify | Offset O ↵ | clicked | dom, pixels, desk |  |
| ok | Split view | ACP-1-02, Access panel, IDF 110 | clicked | dom, pixels, desk |  |
| ok | Split view | B02 · Site Plan | clicked | dom, pixels |  |
| ok | Split view | Work in this pane | clicked | dom, pixels, desk, saved |  |
| ok | Split view | Close this pane | clicked | dom, pixels, desk, saved |  |
| ok | Right panel on C1 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on C1 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on C1 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on C1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on C1 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on C1 | Sheet name | typed "Security Systems Riser 2" | dom, pixels, desk, saved | words on page 3, 6 |
| offpaper | Right panel on C1 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on C1 | Detach | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Right panel on C1 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on C1 | MDF (120), IDF 1 (110) | clicked | dom, pixels, desk |  |
| ok | Right panel on C1 | 1 backbone | clicked | dom, pixels, desk |  |
| ok | Right panel on C1 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on G6 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on G6 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on G6 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on G6 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G6 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on G6 | Sheet name | typed "Device Count and Bill of Materials 2" | dom, pixels, desk, saved | words on page 3, 14 |
| offpaper | Right panel on G6 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on G6 | Detach | clicked | dom, pixels, desk, saved | words on page 2; drawing on page 14 |
| ok | Right panel on G6 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| offpaper | Right panel on G6 | Device Count and Bill of Materials | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on G6 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on O2 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on O2 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on O2 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on O2 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on O2 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on O2 | Sheet name | typed "Camera Details 2 of 3 2" | dom, pixels, desk, saved | words on page 3, 23 |
| offpaper | Right panel on O2 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on O2 | Detach | clicked | dom, pixels, desk, saved | words on page 2, 21; drawing on page 23 |
| ok | Right panel on O2 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on O2 | Verkada CD53 Fixed Dome – Recessed or Surface Ceiling, 5 Dev | clicked | dom, pixels, desk |  |
| ok | Right panel on O2 | Verkada Bullet – Exterior Wall, 7 Devices | clicked | dom, pixels, desk |  |
| ok | Right panel on O2 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on a clock riser | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on a clock riser | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on a clock riser | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on a clock riser | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a clock riser | Your Sheet | clicked | dom, pixels |  |
| ok | Right panel on a clock riser | Sheet name | typed "Clock Riser 2" | dom, pixels, desk, saved | words on page 3, 7 |
| broken | Right panel on a clock riser | Building floor | type | could not finish: page.evaluate: Target page, context or browser has been closed |  |
| ok | Right panel, nothing selected | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, nothing selected | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel, nothing selected | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel, nothing selected | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, nothing selected | Your Sheet | clicked | dom, pixels |  |
| ok | Right panel, nothing selected | Sheet name | typed "First Floor Plan 2" | dom, pixels, desk, saved |  |
| ok | Right panel, nothing selected | Building floor | typed "1.25" | dom, pixels |  |
| ok | Right panel, nothing selected | Calibrate Drawing Scale | clicked | dom, pixels, desk |  |
| quiet | Right panel, nothing selected | Faded | clicked | dom |  |
| ok | Right panel, nothing selected | Color | clicked | dom, pixels, desk, saved |  |
| ok | Right panel, nothing selected | Underlay opacity | set 40 | dom, pixels, desk, saved |  |
| ok | Right panel, nothing selected | on | clicked | dom, pixels, desk, saved |  |
| ok | Right panel, nothing selected | More Floor plan, Trace, For Record, Duplicate | clicked | dom, pixels, desk |  |
| skip | Right panel, nothing selected | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, nothing selected | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, nothing selected | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, nothing selected | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, nothing selected | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel: zone | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: zone | Issue | clicked | dom, pixels, desk, saved |  |
| quiet | Right panel: zone | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel: zone | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel: zone | Selection Zone | clicked | dom, pixels, saved |  |
| ok | Right panel: zone | Zone name | typed "Room 1 2" | dom, pixels, desk, saved |  |
| ok | Right panel: zone | Room number | typed "Test 1" | dom, pixels, desk, saved |  |
| unseen | Right panel: zone | Layer | picked Cameras | dom, pixels, saved |  |
| unseen | Right panel: zone | Layer | picked Doors | dom, pixels, saved |  |
| unseen | Right panel: zone | Layer | picked Motions | dom, pixels, saved |  |
| unseen | Right panel: zone | Layer | picked Buttons | dom, pixels, saved |  |
| unseen | Right panel: zone | Layer | picked ACP | dom, pixels, saved |  |
| unseen | Right panel: zone | Layer | picked Intercoms | dom, pixels, saved |  |
| ok | Right panel: zone | Show in Layers | clicked | dom, pixels, desk |  |
| ok | Right panel: zone | Properties | clicked | dom, pixels |  |
| ok | Right panel: zone | Undo Add Zone | clicked | dom, pixels, desk, saved |  |
| skip | Right panel: zone | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: zone | Snap is on | clicked | dom, pixels, saved |  |
| ok | Right panel: zone | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel: zone | Zoom and Drawing Scale | clicked | dom, pixels, saved |  |
| ok | Right panel: text | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: text | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel: text | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel: text | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel: text | Selection Text | clicked | dom, pixels |  |
| unseen | Right panel: text | Layer | picked Cameras | dom, pixels, saved |  |
| unseen | Right panel: text | Layer | picked Doors | dom, pixels, saved |  |
| unseen | Right panel: text | Layer | picked Motions | dom, pixels, saved |  |
| unseen | Right panel: text | Layer | picked Buttons | dom, pixels, saved |  |
| unseen | Right panel: text | Layer | picked ACP | dom, pixels, saved |  |
| unseen | Right panel: text | Layer | picked Intercoms | dom, pixels, saved |  |
| ok | Right panel: text | Show in Layers | clicked | dom, pixels, desk |  |
| ok | Right panel: text | Text | typed "Test note 2" | dom, pixels, desk, saved |  |
| ok | Right panel: text | Modify | clicked | dom, pixels, saved |  |
| ok | Right panel: text | X | typed "11.86" | dom, pixels, desk, saved |  |
| ok | Right panel: text | Y | typed "4.35" | dom, pixels, desk, saved |  |
| ok | Right panel: text | Width | typed "2.5" | dom, pixels, desk, saved |  |
| ok | Right panel: text | Style | clicked | dom, pixels |  |
| ok | Right panel: text | Outline color | clicked | dom, pixels, desk |  |
| ok | Right panel: text | Outline weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel: text | Outline weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel: text | Outline weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel: text | Outline weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel: text | Outline weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel: text | Outline weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel: text | Outline dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel: text | Outline dash | picked Dash-dot | dom, pixels, desk, saved |  |
| ok | Right panel: text | Text size | picked 4.5 pt | dom, pixels, desk, saved |  |
| ok | Right panel: text | Text size | picked 5 pt | dom, pixels, desk, saved |  |
| ok | Right panel: text | Text size | picked 8 pt | dom, pixels, desk, saved |  |
| ok | Right panel: text | Text size | picked 10 pt | dom, pixels, desk, saved |  |
| ok | Right panel: text | Text size | picked 12 pt | dom, pixels, desk, saved |  |
| ok | Right panel: text | Text size | picked 18 pt | dom, pixels, desk, saved |  |
| ok | Right panel: text | Text background | picked None | dom, pixels, desk, saved |  |
| ok | Right panel: text | Text background | picked White | dom, pixels, desk, saved |  |
| ok | Right panel: text | Undo Add Text box | clicked | dom, pixels, desk, saved |  |
| skip | Right panel: text | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: text | Snap is on | clicked | dom, pixels |  |
| ok | Right panel: text | Snap settings | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: text | Zoom and Drawing Scale | clicked | dom, pixels, saved |  |
| broken | Right panel, zone tool armed | (setup) | setup | setup failed: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:38391/index.html?reset |  |
| ok | Right panel, polygon tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, polygon tool armed | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel, polygon tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel, polygon tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, polygon tool armed | Next shape | clicked | dom, pixels |  |
| ok | Right panel, polygon tool armed | Navy | clicked | dom, saved |  |
| ok | Right panel, polygon tool armed | Black | clicked | dom, pixels, saved |  |
| ok | Right panel, polygon tool armed | Red | clicked | dom, pixels, saved |  |
| ok | Right panel, polygon tool armed | Blue | clicked | dom, pixels, saved |  |
| ok | Right panel, polygon tool armed | More colors | clicked | dom, pixels, desk |  |
| ok | Right panel, polygon tool armed | Stroke weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel, polygon tool armed | Stroke weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel, polygon tool armed | Stroke weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel, polygon tool armed | Stroke weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel, polygon tool armed | Stroke weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel, polygon tool armed | Stroke weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel, polygon tool armed | Dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel, polygon tool armed | Dash | picked Dash-dot | dom, pixels, desk, saved |  |
| ok | Right panel, polygon tool armed | Fill color: none | clicked | dom, pixels, desk |  |
| ok | Right panel, polygon tool armed | Fill type | clicked | dom, pixels |  |
| skip | Right panel, polygon tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, polygon tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, polygon tool armed | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, polygon tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, polygon tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Main menu | Sample School | typed "Sample School 2" | dom, pixels, desk, saved |  |
| ok | Main menu | Rename | clicked | dom, pixels, desk, saved |  |
| ok | Main menu | Project settings… | clicked | dom, pixels, desk |  |
| ok | Main menu | Save now Ctrl S | clicked | dom, pixels, saved |  |
| ok | Main menu | Add a Sheet | clicked | dom, pixels, desk, saved |  |
| ok | Main menu | New Project… | clicked | dom, pixels, desk |  |
| ok | Main menu | New Project… | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Main menu | New Project… | clicked, then answered "Create" | dom, pixels, desk |  |
| ok | Main menu | Open another job… | clicked | dom, pixels, desk |  |
| ok | Main menu | Open another job… | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Main menu | Keyboard shortcuts Alt Q | clicked | dom, pixels, desk |  |
| ok | Main menu | About Plot… | clicked | dom, pixels, desk |  |
| ok | Main menu | About Plot… | clicked, then answered "Close" | dom, pixels, desk |  |
| ok | Main menu | ACP-1-02, Access panel, IDF 110 | clicked | dom, pixels, desk |  |
| ok | Duplicate sheet dialog | ACP-1-02, Access panel, IDF 110 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Duplicate sheet dialog | Close | clicked | dom, pixels, desk |  |
| ok | Duplicate sheet dialog | 2 | typed "2.5" | dom, pixels, desk |  |
| ok | Duplicate sheet dialog | Second Floor Plan | typed "Second Floor Plan 2" | dom, pixels, desk, saved |  |
| ok | Duplicate sheet dialog | on | clicked | dom, pixels, desk |  |
| ok | Duplicate sheet dialog | on | clicked | dom, pixels, desk |  |
| ok | Duplicate sheet dialog | on | clicked | dom, pixels, desk |  |
| ok | Duplicate sheet dialog | Cancel | clicked | dom, pixels, desk |  |
| ok | Duplicate sheet dialog | Duplicate | clicked | dom, pixels, desk, saved |  |
| ok | Dock menu: edit | Trim X ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: edit | Extend EX ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: edit | Erase E ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: edit | Fillet F ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: edit | Chamfer CHA ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: edit | Join J ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: edit | Explode | clicked | dom, pixels, desk |  |
| ok | Dock menu: edit | Break BR ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: edit | Divide DIV ↵ | clicked | dom, pixels, desk |  |
| refused | Dock menu: edit | Group Ctrl G | clicked | dom, pixels, desk |  |
| refused | Dock menu: edit | Ungroup Ctrl ⇧ G | clicked | dom, pixels, desk |  |
| ok | Whole set view | ACP-1-02, Access panel, IDF 110 | clicked | dom, pixels, desk |  |
| ok | Whole set view | A01 · Cover Page | clicked | dom, pixels, desk |  |
| ok | Whole set view | A02 · Legend | clicked | dom, pixels, desk |  |
| ok | Whole set view | A03 · Drawing List | clicked | dom, pixels, desk |  |
| ok | Whole set view | B01 · First Floor Plan | clicked | dom, pixels |  |
| ok | Whole set view | B02 · Site Plan | clicked | dom, pixels, desk, saved |  |
| ok | Whole set view | C01 · Security Systems Riser | clicked | dom, pixels, desk |  |
| ok | Whole set view | D01 · Patching Schedule 1 of 2 | clicked | dom, pixels, desk |  |
| ok | Whole set view | D02 · Patching Schedule 2 of 2 | clicked | dom, pixels, desk |  |
| ok | Whole set view | G01 · Enclosure Schedule | clicked | dom, pixels, desk |  |
| ok | Whole set view | G02 · Wall Layouts and Rack Elevations 1 of 2 | clicked | dom, pixels, desk |  |
| broken | Whole set view | G03 · Wall Layouts and Rack Elevations 2 of 2 | press | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:38391/index.html?reset |  |
| ok | Whole set view | G04 · Cable Schedule 1 of 2 | clicked | dom, pixels, desk |  |
| ok | Whole set view | G05 · Cable Schedule 2 of 2 | clicked | dom, pixels, desk |  |
| ok | Whole set view | G06 · Device Count and Bill of Materials | clicked | dom, pixels, desk |  |
| ok | Whole set view | H01 · Access Control Board Schedule | clicked | dom, pixels, desk |  |
| ok | Whole set view | H02 · Panel Type A Layout Details | clicked | dom, pixels, desk |  |
| ok | Whole set view | I01 · Access Control Point Schedule | clicked | dom, pixels, desk |  |
| ok | Whole set view | K01 · AV and Paging Schedule | clicked | dom, pixels, desk |  |
| ok | Whole set view | L01 · Door Details 1 of 2 | clicked | dom, pixels, desk |  |
| ok | Whole set view | L02 · Door Details 2 of 2 | clicked | dom, pixels, desk |  |
| ok | Whole set view | N01 · Camera Schedule | clicked | dom, pixels, desk |  |
| ok | Whole set view | O01 · Camera Details 1 of 3 | clicked | dom, pixels, desk |  |
| ok | Whole set view | O02 · Camera Details 2 of 3 | clicked | dom, pixels, desk |  |
| ok | Whole set view | O03 · Camera Details 3 of 3 | clicked | dom, pixels, desk |  |
| ok | Whole set view | T01 · Network Details | clicked | dom, pixels, desk |  |
| ok | Right panel on D1 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on D1 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on D1 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on D1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on D1 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on D1 | Sheet name | typed "Patching Schedule 1 of 2 2" | dom, pixels, desk, saved | words on page 3, 7 |
| offpaper | Right panel on D1 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on D1 | Detach | clicked | dom, pixels, desk, saved | drawing on page 7 |
| ok | Right panel on D1 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| offpaper | Right panel on D1 | Patching Schedule | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on D1 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on H1 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on H1 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on H1 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on H1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on H1 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on H1 | Sheet name | typed "Access Control Board Schedule 2" | dom, pixels, desk, saved | words on page 3, 15 |
| offpaper | Right panel on H1 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on H1 | Detach | clicked | dom, pixels, desk, saved | words on page 2; drawing on page 15 |
| ok | Right panel on H1 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on H1 | ACP-1-01 | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Right panel on H1 | ACP-1-02 | clicked | dom, pixels, desk, saved | words on page 17 |
| broken | Right panel on H1 | More For Record, How it is made | press | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:38391/index.html?reset |  |
| ok | Right panel on T1 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on T1 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on T1 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on T1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on T1 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on T1 | Sheet name | typed "Network Details 2" | dom, pixels, desk, saved | words on page 3, 25 |
| offpaper | Right panel on T1 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on T1 | Detach | clicked | dom, pixels, desk, saved | words on page 2; drawing on page 25 |
| ok | Right panel on T1 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on T1 | Wi-Fi Access Point, Ceiling (Grid and Hard Lid), CAT6, 14 De | clicked | dom, pixels, desk |  |
| ok | Right panel on T1 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked G02 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked G02 | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked G02 | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel on a locked G02 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked G02 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on a locked G02 | Sheet name | typed "Wall Layouts and Rack Elevations 1 of 2 2" | dom, pixels, desk, saved | words on page 3, 10 |
| offpaper | Right panel on a locked G02 | Unlock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on a locked G02 | Detach | clicked | dom, pixels, desk, saved | words on page 4; drawing on page 10 |
| ok | Right panel on a locked G02 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked G02 | 28 Devices home here | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked G02 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Select | clicked | dom, pixels |  |
| ok | Bottom dock | Search | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Wall | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Opening | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Zone | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Zone divider | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Elements tools | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Line | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Polyline | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Arc | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Arrow | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Lines tools | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Rectangle | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Circle | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Polygon | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Cloud | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Shapes tools | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Dimension | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Callout | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Text box | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Measure | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Annotate tools | clicked | dom, pixels, desk |  |
| ok | Bottom dock | input\|data-underlay-file=\|type=file\|#0 | gave it sweep-plan.pdf | dom, pixels, desk |  |
| ok | Bottom dock | input\|data-underlay-file=\|type=file\|#0 | gave it sweep-plan.pdf, then answered "Fit and calibrate" | dom, pixels, desk, saved |  |
| ok | Bottom dock | input\|data-underlay-file=\|type=file\|#0 | gave it sweep-plan.pdf, then answered "Keep 3/64" = 1'-0"" | dom, pixels, desk, saved |  |
| ok | Bottom dock | Block | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Notes frame | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Marker | clicked | dom, pixels, desk |  |
| ok | Bottom dock | input\|data-underlay-file=\|type=file\|#1 | gave it sweep-plan.pdf | dom, pixels, desk |  |
| ok | Bottom dock | input\|data-underlay-file=\|type=file\|#1 | gave it sweep-plan.pdf, then answered "Fit and calibrate" | dom, pixels, desk, saved |  |
| ok | Bottom dock | input\|data-underlay-file=\|type=file\|#1 | gave it sweep-plan.pdf, then answered "Keep 3/64" = 1'-0"" | dom, pixels, desk, saved |  |
| ok | Bottom dock | Place tools | clicked | dom, pixels, desk |  |
| ok | Bottom dock | input\|data-underlay-file=\|type=file\|#2 | gave it sweep-plan.pdf | dom, pixels, desk |  |
| ok | Bottom dock | input\|data-underlay-file=\|type=file\|#2 | gave it sweep-plan.pdf, then answered "Fit and calibrate" | dom, pixels, desk, saved |  |
| ok | Bottom dock | input\|data-underlay-file=\|type=file\|#2 | gave it sweep-plan.pdf, then answered "Keep 3/64" = 1'-0"" | dom, pixels, desk, saved |  |
| ok | Bottom dock | Move | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Copy | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Rotate | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Erase | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Modify tools | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Trim | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Fillet | clicked | dom, pixels, desk |  |
| refused | Bottom dock | Group | clicked | dom, pixels, desk |  |
| refused | Bottom dock | Ungroup | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Edit tools | clicked | dom, pixels, desk |  |
| ok | Bottom dock | Tool sets | clicked | dom, pixels, desk |  |
| ok | Bottom dock | input\|data-underlay-file=\|data-underlay-proxy=\|type=file\|#0 | gave it sweep-plan.pdf | dom, pixels, desk |  |
| ok | Bottom dock | input\|data-underlay-file=\|data-underlay-proxy=\|type=file\|#0 | gave it sweep-plan.pdf, then answered "Fit and calibrate" | dom, pixels, desk, saved |  |
| ok | Bottom dock | input\|data-underlay-file=\|data-underlay-proxy=\|type=file\|#0 | gave it sweep-plan.pdf, then answered "Keep 3/64" = 1'-0"" | dom, pixels, desk, saved |  |
| ok | Left panel: notes | Note 1 | typed "Home run each cable to the closet the Cable Schedule names for it. Label both ends with the cable tag. 2" | dom, pixels, desk, saved |  |
| ok | Left panel: notes | Note 2 | typed "Mount each device at the height its typical detail shows, unless noted otherwise. 2" | dom, pixels, desk, saved |  |
| ok | Left panel: notes | Note 3 | typed "See {sheet:riser} for closets, backbones and head-end equipment. 2" | dom, pixels, desk, saved |  |
| ok | Left panel: notes | Add note | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: notes | Insert page | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: notes | Place marker | clicked | dom, pixels, desk |  |
| ok | Left panel: notes | on | clicked | dom, pixels |  |
| ok | Left panel: notes | Delete Notes frame | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: notes | Make page numbers live | clicked | dom, pixels, desk |  |
| ok | Left panel: notes | A note from the EDC library | picked Mounting heights | dom, pixels |  |
| ok | Left panel: notes | A note from the EDC library | picked Riser | dom, pixels |  |
| ok | Left panel: notes | A note from the EDC library | picked Field verify | dom, pixels |  |
| ok | Left panel: notes | A note from the EDC library | picked Door hardware by others | dom, pixels |  |
| ok | Left panel: notes | A note from the EDC library | picked ACP power by others | dom, pixels |  |
| ok | Left panel: notes | A note from the EDC library | picked Fire alarm relay by others | dom, pixels |  |
| ok | Left panel: notes | Add | clicked | dom, pixels, desk, saved |  |
| skip | Left panel: notes | Remove | disabled | disabled here |  |
| ok | Right panel: line | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: line | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel: line | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel: line | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, download |  |
| ok | Right panel: line | Selection Line | clicked | dom, pixels |  |
| unseen | Right panel: line | Layer | picked Cameras | dom, pixels, saved |  |
| unseen | Right panel: line | Layer | picked Doors | dom, pixels, saved |  |
| unseen | Right panel: line | Layer | picked Motions | dom, pixels, saved |  |
| unseen | Right panel: line | Layer | picked Buttons | dom, pixels, saved |  |
| unseen | Right panel: line | Layer | picked ACP | dom, pixels, saved |  |
| unseen | Right panel: line | Layer | picked Intercoms | dom, pixels, saved |  |
| ok | Right panel: line | Show in Layers | clicked | dom, pixels, desk |  |
| ok | Right panel: line | Modify | clicked | dom, pixels |  |
| ok | Right panel: line | X | typed "9.79" | dom, pixels, desk, saved |  |
| ok | Right panel: line | Y | typed "4.77" | dom, pixels, desk, saved |  |
| ok | Right panel: line | Width | typed "80" | dom, pixels |  |
| ok | Right panel: line | Height | typed "2" | dom, pixels, desk, saved |  |
| ok | Right panel: line | Style | clicked | dom, pixels |  |
| ok | Right panel: line | Outline color | clicked | dom, pixels, desk |  |
| ok | Right panel: line | Outline weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel: line | Outline weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel: line | Outline weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel: line | Outline weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel: line | Outline weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel: line | Outline weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel: line | Outline dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel: line | Outline dash | picked Dash-dot | dom, pixels, desk, saved |  |
| ok | Right panel: line | Properties | clicked | dom, pixels |  |
| ok | Right panel: line | Undo Draw Line | clicked | dom, pixels, desk, saved |  |
| skip | Right panel: line | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: line | Snap is on | clicked | dom, pixels |  |
| ok | Right panel: line | Snap settings | clicked | dom, pixels, desk |  |
| broken | Right panel: line | Zoom and Drawing Scale | press | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:38929/index.html?reset |  |
| ok | Right panel: callout | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: callout | Issue | clicked | dom, pixels, desk, saved |  |
| quiet | Right panel: callout | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel: callout | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel: callout | Selection Callout | clicked | dom, pixels |  |
| unseen | Right panel: callout | Layer | picked Cameras | dom, pixels, saved |  |
| unseen | Right panel: callout | Layer | picked Doors | dom, pixels, saved |  |
| unseen | Right panel: callout | Layer | picked Motions | dom, pixels, saved |  |
| unseen | Right panel: callout | Layer | picked Buttons | dom, pixels, saved |  |
| unseen | Right panel: callout | Layer | picked ACP | dom, pixels, saved |  |
| unseen | Right panel: callout | Layer | picked Intercoms | dom, pixels, saved |  |
| ok | Right panel: callout | Show in Layers | clicked | dom, pixels, desk |  |
| ok | Right panel: callout | Text | typed "Callout 2" | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Modify | clicked | dom, pixels |  |
| ok | Right panel: callout | X | typed "11.86" | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Y | typed "3.53" | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Width | typed "5.83" | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Style | clicked | dom, pixels, saved |  |
| ok | Right panel: callout | Outline color | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Outline weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Outline weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Outline weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Outline weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Outline weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Outline weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Outline dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Outline dash | picked Dash-dot | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Text size | picked 4.5 pt | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Text size | picked 5 pt | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Text size | picked 8 pt | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Text size | picked 10 pt | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Text size | picked 12 pt | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Text size | picked 18 pt | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Text background | picked None | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Text background | picked White | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Undo Add Callout | clicked | dom, pixels, desk, saved |  |
| skip | Right panel: callout | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: callout | Snap is on | clicked | dom, pixels |  |
| ok | Right panel: callout | Snap settings | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: callout | Zoom and Drawing Scale | clicked | dom, pixels, saved |  |
| ok | Right panel, divider tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, divider tool armed | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel, divider tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel, divider tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, divider tool armed | Next shape | clicked | dom, pixels |  |
| skip | Right panel, divider tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, divider tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, divider tool armed | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, divider tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, divider tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel, cloud tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, cloud tool armed | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel, cloud tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel, cloud tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, cloud tool armed | Next shape | clicked | dom, pixels |  |
| ok | Right panel, cloud tool armed | Navy | clicked | dom, saved |  |
| ok | Right panel, cloud tool armed | Black | clicked | dom, pixels, saved |  |
| ok | Right panel, cloud tool armed | Red | clicked | dom, pixels, saved |  |
| broken | Right panel, cloud tool armed | Blue | press | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:38929/index.html?reset |  |
| broken | Right panel, cloud tool armed | More colors | press | could not finish: page.evaluate: Target page, context or browser has been closed |  |
| ok | Right panel, cloud tool armed | Stroke weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel, cloud tool armed | Stroke weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel, cloud tool armed | Stroke weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel, cloud tool armed | Stroke weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel, cloud tool armed | Stroke weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel, cloud tool armed | Stroke weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel, cloud tool armed | Dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel, cloud tool armed | Dash | picked Dash-dot | dom, pixels, desk, saved |  |
| ok | Right panel, cloud tool armed | Fill color: none | clicked | dom, pixels, desk |  |
| ok | Right panel, cloud tool armed | Fill type | clicked | dom, pixels |  |
| skip | Right panel, cloud tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, cloud tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, cloud tool armed | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, cloud tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, cloud tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Views menu | One view | clicked | dom, pixels, desk |  |
| ok | Views menu | Split left and right | clicked | dom, pixels, desk, saved |  |
| ok | Views menu | Split top and bottom | clicked | dom, pixels, desk, saved |  |
| ok | Views menu | Split in four | clicked | dom, pixels, desk, saved |  |
| ok | Views menu | Zoom plans together | clicked | dom, pixels, desk, saved |  |
| ok | Views menu | Whole set: one column | clicked | dom, pixels, desk, saved |  |
| ok | Views menu | Whole set: grid | clicked | dom, pixels, desk, saved |  |
| ok | Map and outline dialog | Close | clicked | dom, pixels, desk |  |
| ok | Map and outline dialog | Address, or latitude, longitude | typed "Test 1" | dom, pixels, desk |  |
| ok | Map and outline dialog | Background | picked Aerial photo (USGS) | dom, pixels, desk |  |
| ok | Map and outline dialog | Background | picked Light gray map (Esri) | dom, pixels, desk |  |
| ok | Map and outline dialog | Background | picked Street map (Esri) | dom, pixels, desk |  |
| ok | Map and outline dialog | Background | picked None: keep what is on the Sheet | dom, pixels, desk |  |
| ok | Map and outline dialog | Map width in feet | typed "750" | dom, pixels, desk |  |
| ok | Map and outline dialog | on | clicked | dom, pixels, desk |  |
| ok | Map and outline dialog | Paste your ArcGIS key | typed "Test 1" | dom, pixels, desk |  |
| ok | Map and outline dialog | button\|data-map-key-save=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Map and outline dialog | Cancel | clicked | dom, pixels, desk |  |
| ok | Map and outline dialog | Get map | clicked | dom, pixels, desk |  |
| skip | Page tab context menu | Open | disabled | disabled here |  |
| ok | Page tab context menu | Rename F2 | clicked | dom, pixels, desk |  |
| ok | Page tab context menu | Duplicate… | clicked | dom, pixels, desk |  |
| ok | Page tab context menu | Duplicate… | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Page tab context menu | Duplicate… | clicked, then answered "Duplicate" | dom, pixels, desk, saved |  |
| ok | Page tab context menu | Add Sheet after B01 | clicked | dom, pixels, desk, saved |  |
| skip | Page tab context menu | Move earlier Alt ↑ | disabled | disabled here |  |
| ok | Page tab context menu | Move later Alt ↓ | clicked | dom, pixels, desk, saved |  |
| ok | Page tab context menu | Move to Section | picked A · Cover | dom, pixels, desk, saved |  |
| ok | Page tab context menu | Move to Section | picked C · Risers | dom, pixels, desk, saved |  |
| ok | Page tab context menu | Move to Section | picked D · Schedules | dom, pixels, desk, saved |  |
| ok | Page tab context menu | Move to Section | picked Section E | dom, pixels, desk, saved |  |
| ok | Page tab context menu | Move to Section | picked Section F | dom, pixels, desk, saved |  |
| ok | Page tab context menu | Move to Section | picked G · Wall Layouts and Rack Elevations | dom, pixels, desk, saved |  |
| ok | Page tab context menu | 1 | typed "1.25" | dom, pixels, desk |  |
| ok | Page tab context menu | In the set | clicked | dom, pixels, desk, saved |  |
| ok | Page tab context menu | Delete… Del | clicked | dom, pixels, desk |  |
| ok | Page tab context menu | Delete… Del | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Page tab context menu | Delete… Del | clicked, then answered "Delete Sheet" | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | Leave Viewport | clicked | dom, pixels, desk |  |
| ok | Selection bar (device) | Move to Sheet… | clicked | pixels, desk |  |
| ok | Selection bar (device) | Duplicate | clicked | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | Send to closet… | clicked | pixels, desk |  |
| ok | Selection bar (device) | Typical… | clicked | pixels, desk |  |
| ok | Selection bar (device) | Status… | clicked | pixels, desk |  |
| broken | Selection bar (device) | Delete | press | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:38929/index.html?reset |  |
| ok | Selection bar (device) | ACP-1-02, Access panel, IDF 110 | clicked | dom, pixels, desk |  |
| ok | Selection bar (device) | Device ACP | clicked | dom, pixels |  |
| ok | Selection bar (device) | Location | typed "IDF 110 2" | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | Status | picked Existing to remain | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | Status | picked Existing to relocate | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | Status | picked Remove | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | Description | typed "Test 1" | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | Panel | clicked | dom, pixels |  |
| ok | Selection bar (device) | Model | typed "Test 1" | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | LPS1-1-02 model | picked Altronix AL400ULPD8 | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | LPS1-1-02 model | picked LifeSafety Power FPO250-M8 | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | LPS1-1-02 model | picked LifeSafety Power FPO150-D8P | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | DPS1-1-02 model | picked Altronix AL600ULACM | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | DPS1-1-02 model | picked LifeSafety Power FPO250-M8 | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | DPS1-1-02 model | picked LifeSafety Power FPO150-D8P | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | Board A | picked Hidden | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | Board B | picked Hidden | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | Add a board | picked Mercury LP1502 | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | Add a board | picked Mercury MR52 | dom, pixels, desk, saved |  |
| ok | Selection bar (device) | More Typical and cable, Position, Shows on, Layer, Network | clicked | dom, pixels, desk |  |
| ok | Right panel on D2 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on D2 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on D2 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on D2 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on D2 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on D2 | Sheet name | typed "Patching Schedule 2 of 2 2" | dom, pixels, desk, saved | words on page 3, 8 |
| offpaper | Right panel on D2 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on D2 | Detach | clicked | dom, pixels, desk, saved | drawing on page 8 |
| ok | Right panel on D2 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| offpaper | Right panel on D2 | Patching Schedule | clicked | dom, pixels, desk, saved | no change |
| broken | Right panel on D2 | More For Record, How it is made | press | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:38929/index.html?reset |  |
| ok | Right panel on H2 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on H2 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on H2 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on H2 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on H2 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on H2 | Sheet name | typed "Panel Type A Layout Details 2" | dom, pixels, desk, saved | words on page 3, 16 |
| offpaper | Right panel on H2 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on H2 | Detach | clicked | dom, pixels, desk, saved | words on page 9, 16 |
| ok | Right panel on H2 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on H2 | ACP-1-01, 3 doors | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Right panel on H2 | ACP-1-02, 3 doors | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Right panel on H2 | A1 Card Reader Door, Electrified Mortise Lock | clicked | dom, pixels, desk |  |
| broken | Right panel on H2 | A2 Card Reader Door, Electric Strike, REX Motion Sensor | press | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:38929/index.html?reset |  |
| broken | Right panel on H2 | More For Record, How it is made | press | could not finish: page.evaluate: Target page, context or browser has been closed |  |
| ok | Right panel on your own table | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on your own table | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel on your own table | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel on your own table | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on your own table | Your table | clicked | dom, pixels |  |
| ok | Right panel on your own table | Sheet name | typed "Your table 2" | dom, pixels, desk, saved | words on page 3, 6 |
| ok | Right panel on your own table | Building floor | typed "1.25" | dom, pixels |  |
| ok | Right panel on your own table | on | clicked | dom, pixels, desk, saved | 26 pages became 25; words on page 1, 2, 3, 4, 5, 6… |
| offpaper | Right panel on your own table | Open Your table | clicked | dom, saved | no change |
| ok | Right panel on your own table | More For Record, Duplicate | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel on a locked C01 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked C01 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on a locked C01 | Sheet name | typed "Security Systems Riser 2" | dom, pixels, desk, saved | words on page 3, 6 |
| offpaper | Right panel on a locked C01 | Unlock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on a locked C01 | Detach | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Right panel on a locked C01 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked C01 | MDF (120), IDF 1 (110) | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 | 1 backbone | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | Add a Sheet | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | Add a Sheet to Section A | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: sheets | More for Section A | clicked | dom, pixels |  |
| ok | Left panel: sheets | A01 Cover Page | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for A01 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | A02 Legend | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for A02 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | A03 Drawing List | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for A03 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | Add a Sheet to Section B | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: sheets | More for Section B | clicked | dom, pixels |  |
| ok | Left panel: sheets | B01 First Floor Plan | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for B01 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | B02 Site Plan | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: sheets | More for B02 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | Add a Sheet to Section C | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: sheets | More for Section C | clicked | dom, pixels |  |
| ok | Left panel: sheets | C01 Security Systems Riser | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for C01 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | Add a Sheet to Section D | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: sheets | D01 Patching Schedule 1 of 2 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for D01 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | D02 Patching Schedule 2 of 2 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for D02 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | Add a Sheet to Section G | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: sheets | More for Section G | clicked | dom, pixels |  |
| ok | Left panel: sheets | G01 Enclosure Schedule | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for G01 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | G02 Wall Layouts and Rack Elevations 1 of 2 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for G02 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | G03 Wall Layouts and Rack Elevations 2 of 2 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for G03 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | G04 Cable Schedule 1 of 2 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for G04 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | G05 Cable Schedule 2 of 2 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for G05 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | G06 Device Count and Bill of Materials | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for G06 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | Add a Sheet to Section H | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: sheets | More for Section H | clicked | dom, pixels |  |
| ok | Left panel: sheets | H01 Access Control Board Schedule | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for H01 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | H02 Panel Type A Layout Details | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for H02 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | Add a Sheet to Section I | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: sheets | More for Section I | clicked | dom, pixels |  |
| ok | Left panel: sheets | I01 Access Control Point Schedule | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for I01 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | Add a Sheet to Section K | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: sheets | More for Section K | clicked | dom, pixels |  |
| ok | Left panel: sheets | K01 AV and Paging Schedule | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for K01 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | Add a Sheet to Section L | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: sheets | More for Section L | clicked | dom, pixels |  |
| ok | Left panel: sheets | L01 Door Details 1 of 2 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for L01 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | L02 Door Details 2 of 2 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for L02 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | Add a Sheet to Section N | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: sheets | More for Section N | clicked | dom, pixels |  |
| ok | Left panel: sheets | N01 Camera Schedule | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for N01 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | Add a Sheet to Section O | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: sheets | More for Section O | clicked | dom, pixels |  |
| ok | Left panel: sheets | O01 Camera Details 1 of 3 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for O01 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | O02 Camera Details 2 of 3 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for O02 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | O03 Camera Details 3 of 3 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for O03 | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | Add a Sheet to Section T | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: sheets | More for Section T | clicked | dom, pixels |  |
| ok | Left panel: sheets | T01 Network Details | clicked | dom, pixels, desk |  |
| ok | Left panel: sheets | More for T01 | clicked | dom, pixels, desk |  |
| ok | Left panel: markups | Filter markups | typed "Test 1" | dom, pixels |  |
| ok | Left panel: markups | Type | picked Lines | dom, pixels |  |
| ok | Left panel: markups | Type | picked Shapes | dom, pixels |  |
| ok | Left panel: markups | Type | picked Text and callouts | dom, pixels |  |
| ok | Left panel: markups | Type | picked Dimensions | dom, pixels |  |
| ok | Left panel: markups | Type | picked Symbols | dom, pixels |  |
| ok | Left panel: markups | Type | picked Walls and zones | dom, pixels |  |
| ok | Right panel: arrow | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: arrow | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel: arrow | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel: arrow | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel: arrow | Selection Arrow | clicked | dom, pixels |  |
| unseen | Right panel: arrow | Layer | picked Cameras | dom, pixels, saved |  |
| unseen | Right panel: arrow | Layer | picked Doors | dom, pixels, saved |  |
| unseen | Right panel: arrow | Layer | picked Motions | dom, pixels, saved |  |
| unseen | Right panel: arrow | Layer | picked Buttons | dom, pixels, saved |  |
| unseen | Right panel: arrow | Layer | picked ACP | dom, pixels, saved |  |
| unseen | Right panel: arrow | Layer | picked Intercoms | dom, pixels, saved |  |
| ok | Right panel: arrow | Show in Layers | clicked | dom, pixels, desk |  |
| ok | Right panel: arrow | Modify | clicked | dom, pixels |  |
| ok | Right panel: arrow | X | typed "9.79" | dom, pixels, desk, saved |  |
| ok | Right panel: arrow | Y | typed "4.77" | dom, pixels, desk, saved |  |
| ok | Right panel: arrow | Width | typed "80" | dom, pixels |  |
| ok | Right panel: arrow | Height | typed "2" | dom, pixels, desk, saved |  |
| ok | Right panel: arrow | Style | clicked | dom, pixels |  |
| ok | Right panel: arrow | Outline color | clicked | dom, pixels, desk |  |
| ok | Right panel: arrow | Outline weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel: arrow | Outline weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel: arrow | Outline weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel: arrow | Outline weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel: arrow | Outline weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel: arrow | Outline weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel: arrow | Outline dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel: arrow | Outline dash | picked Dash-dot | dom, pixels, desk, saved |  |
| unseen | Right panel: arrow | Arrowhead at the start | picked Solid | dom, pixels, saved |  |
| unseen | Right panel: arrow | Arrowhead at the start | picked Open | dom, pixels, saved |  |
| unseen | Right panel: arrow | Arrowhead at the start | picked Circle | dom, pixels, saved |  |
| unseen | Right panel: arrow | Arrowhead at the end | picked None | dom, pixels, saved |  |
| unseen | Right panel: arrow | Arrowhead at the end | picked Open | dom, pixels, saved |  |
| unseen | Right panel: arrow | Arrowhead at the end | picked Circle | dom, pixels, saved |  |
| ok | Right panel: arrow | Properties | clicked | dom, pixels |  |
| ok | Right panel: arrow | Undo Draw Arrow | clicked | dom, pixels, desk, saved |  |
| skip | Right panel: arrow | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: arrow | Snap is on | clicked | dom, pixels |  |
| ok | Right panel: arrow | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel: arrow | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel: several devices | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: several devices | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel: several devices | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel: several devices | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel: several devices | Selection 2 Devices | clicked | dom, pixels |  |
| unseen | Right panel: several devices | Layer | picked Cameras | dom, pixels, saved |  |
| unseen | Right panel: several devices | Layer | picked Motions | dom, pixels, saved |  |
| unseen | Right panel: several devices | Layer | picked Buttons | dom, pixels, saved |  |
| unseen | Right panel: several devices | Layer | picked ACP | dom, pixels, saved |  |
| unseen | Right panel: several devices | Layer | picked Intercoms | dom, pixels, saved |  |
| unseen | Right panel: several devices | Layer | picked Switches | dom, pixels, saved |  |
| ok | Right panel: several devices | Show in Layers | clicked | dom, pixels, desk |  |
| ok | Right panel: several devices | Renumber… | clicked | dom, pixels, desk |  |
| ok | Right panel: several devices | Typical and cable | clicked | dom, pixels |  |
| ok | Right panel: several devices | Typical | picked Same as the Block: A1 | dom, pixels, desk, saved |  |
| ok | Right panel: several devices | Typical | picked A1 Door, Card Reader Door, Electrified Mortise Lock | dom, pixels, desk, saved |  |
| ok | Right panel: several devices | Typical | picked A2 Door, Card Reader Door, Electric Strike, REX Motion Sensor | dom, pixels, desk, saved |  |
| ok | Right panel: several devices | Typical | picked A3 Door, Verkada Main-Entrance Intercom Door, Electric Strike, REX Motion Sensor | dom, pixels, desk, saved |  |
| ok | Right panel: several devices | Typical | picked N1 Camera, Interior Fixed Mini-Dome | dom, pixels, desk, saved |  |
| ok | Right panel: several devices | Typical | picked N2 Camera, Verkada Outdoor Dome – Pole, Outdoor CAT6 | dom, pixels, desk, saved |  |
| ok | Right panel: several devices | Cable | typed "M" | dom, pixels |  |
| ok | Right panel: several devices | Modify | clicked | dom, pixels |  |
| ok | Right panel: several devices | Align left | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: several devices | Align centers | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: several devices | Align right | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: several devices | Align tops | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: several devices | Align middles | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: several devices | Align bottoms | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: several devices | More Shows on | clicked | dom, pixels, desk |  |
| skip | Right panel: several devices | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel: several devices | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: several devices | Snap is on | clicked | dom, pixels |  |
| ok | Right panel: several devices | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel: several devices | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel, line tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, line tool armed | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel, line tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel, line tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, line tool armed | Next shape | clicked | dom, pixels |  |
| ok | Right panel, line tool armed | Navy | clicked | dom, saved |  |
| ok | Right panel, line tool armed | Black | clicked | dom, pixels, saved |  |
| ok | Right panel, line tool armed | Red | clicked | dom, pixels, saved |  |
| ok | Right panel, line tool armed | Blue | clicked | dom, pixels, saved |  |
| ok | Right panel, line tool armed | More colors | clicked | dom, pixels, desk |  |
| ok | Right panel, line tool armed | Stroke weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel, line tool armed | Stroke weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel, line tool armed | Stroke weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel, line tool armed | Stroke weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel, line tool armed | Stroke weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel, line tool armed | Stroke weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel, line tool armed | Dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel, line tool armed | Dash | picked Dash-dot | dom, pixels, desk, saved |  |
| skip | Right panel, line tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, line tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, line tool armed | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, line tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, line tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel, dimension tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, dimension tool armed | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel, dimension tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel, dimension tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, dimension tool armed | Next dimension | clicked | dom, pixels |  |
| ok | Right panel, dimension tool armed | Text size | picked 6 pt | pixels |  |
| ok | Right panel, dimension tool armed | Text size | picked 10 pt | pixels |  |
| ok | Right panel, dimension tool armed | Text size | picked 12 pt | pixels |  |
| ok | Right panel, dimension tool armed | Text size | picked 14 pt | pixels |  |
| ok | Right panel, dimension tool armed | Ends | picked Ticks | pixels |  |
| ok | Right panel, dimension tool armed | Ends | picked Dots | pixels |  |
| ok | Right panel, dimension tool armed | Round to | picked 1/16 in | pixels |  |
| ok | Right panel, dimension tool armed | Round to | picked 1/4 in | pixels |  |
| ok | Right panel, dimension tool armed | Round to | picked 1/2 in | pixels |  |
| ok | Right panel, dimension tool armed | Round to | picked 1 in | pixels |  |
| skip | Right panel, dimension tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, dimension tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, dimension tool armed | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, dimension tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, dimension tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | All Sheets menu | A01 · Cover Page | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | A02 · Legend | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | A03 · Drawing List | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | B01 · First Floor Plan | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | B02 · Site Plan | clicked | dom, pixels, desk, saved |  |
| ok | All Sheets menu | C01 · Security Systems Riser | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | D01 · Patching Schedule 1 of 2 | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | D02 · Patching Schedule 2 of 2 | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | G01 · Enclosure Schedule | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | G02 · Wall Layouts and Rack Elevations 1 of 2 | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | G03 · Wall Layouts and Rack Elevations 2 of 2 | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | G04 · Cable Schedule 1 of 2 | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | G05 · Cable Schedule 2 of 2 | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | G06 · Device Count and Bill of Materials | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | H01 · Access Control Board Schedule | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | H02 · Panel Type A Layout Details | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | I01 · Access Control Point Schedule | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | K01 · AV and Paging Schedule | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | L01 · Door Details 1 of 2 | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | L02 · Door Details 2 of 2 | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | N01 · Camera Schedule | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | O01 · Camera Details 1 of 3 | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | O02 · Camera Details 2 of 3 | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | O03 · Camera Details 3 of 3 | clicked | dom, pixels, desk |  |
| ok | All Sheets menu | T01 · Network Details | clicked | dom, pixels, desk |  |
| ok | Dock menu: elements | Wall W ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: elements | Opening OP ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: elements | Zone Z ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: elements | Zone divider DV ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: elements | Pathway PW ↵ | clicked | dom, pixels, desk |  |
| ok | Sheet context menu (outside the plan) | Add a note | clicked | dom, pixels, desk, saved |  |
| ok | Sheet context menu (outside the plan) | Delete Notes frame Del | clicked | dom, pixels, desk, saved |  |
| ok | Right panel on A1 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on A1 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on A1 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on A1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A1 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on A1 | Sheet name | typed "Cover Page 2" | dom, pixels, desk, saved | words on page 1, 3 |
| ok | Right panel on A1 | Lock | clicked | dom, pixels, desk, saved | words on page 1 |
| ok | Right panel on A1 | Detach | clicked | dom, pixels, desk, saved | words on page 1 |
| ok | Right panel on A1 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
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
| ok | Right panel on A1 | Status | picked None | dom, pixels, desk, saved | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A1 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on G1 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on G1 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on G1 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on G1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G1 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on G1 | Sheet name | typed "Enclosure Schedule 2" | dom, pixels, desk, saved | words on page 3, 9 |
| offpaper | Right panel on G1 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on G1 | Detach | clicked | dom, pixels, desk, saved | drawing on page 9 |
| ok | Right panel on G1 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G1 | Wall Layouts and Rack Elevations 1 of 2 | clicked | dom, pixels, desk |  |
| ok | Right panel on G1 | Wall Layouts and Rack Elevations 2 of 2 | clicked | dom, pixels, desk |  |
| ok | Right panel on G1 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on I1 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on I1 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on I1 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on I1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on I1 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on I1 | Sheet name | typed "Access Control Point Schedule 2" | dom, pixels, desk, saved | words on page 3, 17 |
| offpaper | Right panel on I1 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on I1 | Detach | clicked | dom, pixels, desk, saved | drawing on page 17 |
| ok | Right panel on I1 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| offpaper | Right panel on I1 | Access Control Point Schedule | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on I1 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on a wall layout you draw | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on a wall layout you draw | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on a wall layout you draw | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on a wall layout you draw | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a wall layout you draw | Your Sheet | clicked | dom, pixels |  |
| ok | Right panel on a wall layout you draw | Sheet name | typed "Wall Layout 2" | dom, pixels, desk, saved | words on page 3, 15 |
| ok | Right panel on a wall layout you draw | Building floor | typed "1.25" | dom, pixels |  |
| ok | Right panel on a wall layout you draw | on | clicked | dom, pixels, desk, saved | 26 pages became 25; words on page 1, 2, 3, 4, 5, 6… |
| offpaper | Right panel on a wall layout you draw | This is the wall for | picked MDF (120) | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a wall layout you draw | This is the wall for | picked IDF 1 (110) | dom, pixels, desk, saved | no change |
| ok | Right panel on a wall layout you draw | More For Record, Duplicate | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 that is out of date | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 that is out of date | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 that is out of date | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel on a locked C01 that is out of date | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked C01 that is out of date | Made by Plot | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 that is out of date | Sheet name | typed "Security Systems Riser 2" | dom, pixels, desk, saved | words on page 3, 6 |
| ok | Right panel on a locked C01 that is out of date | Update | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Right panel on a locked C01 that is out of date | Compare | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 that is out of date | Detach | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Right panel on a locked C01 that is out of date | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked C01 that is out of date | MDF (120), IDF 1 (110) | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 that is out of date | 1 backbone | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked C01 that is out of date | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Schedule card: lens | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: lens | Full width | clicked | dom, pixels, saved |  |
| ok | Schedule card: lens | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | words on page 17 |
| refused | Schedule card: lens | Import .xlsx | clicked | dom, pixels, desk |  |
| refused | Schedule card: lens | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| offpaper | Schedule card: lens | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: lens | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: lens | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, saved |  |
| refused | Schedule card: lens | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: lens | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: lens | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: lens | Close the schedule | clicked | dom, pixels, desk |  |
| ok | Schedule card: cableTypes | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: cableTypes | Full width | clicked | dom, pixels, saved |  |
| ok | Schedule card: cableTypes | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| refused | Schedule card: cableTypes | Import .xlsx | clicked | dom, pixels, desk |  |
| refused | Schedule card: cableTypes | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| offpaper | Schedule card: cableTypes | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: cableTypes | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: cableTypes | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, saved |  |
| refused | Schedule card: cableTypes | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: cableTypes | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: cableTypes | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: cableTypes | Close the schedule | clicked | dom, pixels, desk |  |
| refused | Schedule card: cableTypes | A1 | typed "A4" in the Type cell | dom, pixels, desk |  |
| ok | Schedule card: cableTypes | 23AWG – 4P | typed "23AWG – 4P 2" in the Description cell | dom, pixels, desk, saved | words on page 2, 12, 13, 14, 17 |
| ok | Schedule card: cableTypes | Ethernet, Data (CAT 6) | typed "Ethernet, Data (CAT 6) 2" in the Applications cell | dom, pixels, desk, saved | words on page 2, 12, 13, 14, 17 |
| ok | Schedule card: cableTypes | Plenum, Indoor | typed "Plenum, Indoor 2" in the Installation cell | dom, pixels, desk, saved | words on page 2, 17 |
| ok | Schedule card: cableTypes | Belden | typed "Belden 2" in the Manufacturer cell | dom, pixels, desk, saved | words on page 2, 14, 17 |
| ok | Schedule card: cableTypes | 24130091000 | typed "24130091000 2" in the Part No. cell | dom, pixels, desk, saved | words on page 2, 14, 17 |
| skip | Schedule card: cableTypes | Yes | disabled | disabled here |  |
| ok | Schedule card: cableTypes | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Mode strip: Title block | Expand | clicked | dom, pixels, desk |  |
| ok | Mode strip: Title block | Leave Title block | clicked | dom, pixels, desk |  |
| ok | Mode strip: Title block | ACP-1-02, Access panel, IDF 110 | clicked | dom, pixels, desk |  |
| ok | Mode strip: Title block | Title block | clicked | dom, pixels, desk |  |
| ok | Mode strip: Title block | Systems | typed "Security and Network Systems 2" | dom, pixels, desk, saved |  |
| ok | Mode strip: Title block | Project | typed "Sample School 2" | dom, pixels, desk, saved |  |
| ok | Mode strip: Title block | Site | typed "Main Campus 2" | dom, pixels, desk, saved |  |
| ok | Mode strip: Title block | Site and address | picked This Sheet only | dom, pixels, desk, saved |  |
| ok | Mode strip: Title block | Revisions 1 of 5 | clicked | dom, pixels, desk |  |
| ok | Mode strip: Title block | Revision 0, 10/01/26, Submittal, EDC | clicked | dom, pixels, desk |  |
| ok | Mode strip: Title block | Take this Sheet out of revision 0 | clicked | dom, pixels, desk, saved |  |
| ok | Mode strip: Title block | Add revision | clicked | dom, pixels, desk, saved |  |
| ok | Split view panes | ACP-1-02, Access panel, IDF 110 | clicked | dom, pixels, desk |  |
| ok | Split view panes | B02 · Site Plan | clicked | dom, pixels |  |
| ok | Split view panes | Work in this pane | clicked | dom, pixels, desk, saved |  |
| ok | Split view panes | Close this pane | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: patching, real values | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | Full width | clicked | dom, pixels, saved |  |
| ok | Schedule card: patching, real values | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | 25 pages became 23; words on page 1, 2, 3, 4, 5, 6… |
| skip | Schedule card: patching, real values | on | disabled | disabled here |  |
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
| ok | Schedule card: patching, real values | select\|data-print-sort=\|#0 | picked Switch | dom, pixels, desk, saved | words on page 7, 8 |
| offpaper | Schedule card: patching, real values | select\|data-print-sort=\|#0 | picked Switch port | dom, pixels, desk, saved | no change |
| ok | Schedule card: patching, real values | select\|data-print-sort=\|#0 | picked Patch-panel port | dom, pixels, desk, saved | words on page 7, 8 |
| skip | Schedule card: patching, real values | on | disabled | disabled here |  |
| ok | Schedule card: patching, real values | Import .xlsx | clicked | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx, then answered "Cancel" | dom, pixels, desk |  |
| offpaper | Schedule card: patching, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: patching, real values | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, saved |  |
| ok | Schedule card: patching, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| offpaper | Schedule card: patching, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | no change |
| offpaper | Schedule card: patching, real values | button\|data-paste-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | no change |
| ok | Schedule card: patching, real values | button\|data-fill-rooms=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| refused | Schedule card: patching, real values | button\|data-apply-job-patching=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: patching, real values | Close the schedule | clicked | dom, pixels, desk |  |
| skip | Schedule card: patching, real values | MDF (120) | disabled | disabled here |  |
| ok | Schedule card: patching, real values | ACP-1-01 | typed "ACP-1-91" in the Tag cell | dom, pixels, desk, saved | words on page 3, 4, 6, 7, 9, 10… |
| ok | Schedule card: patching, real values | td\|data-x=2\|data-y=0\|#0 | typed "Sweep 3" in the Description cell | dom, pixels, desk, saved | words on page 7 |
| skip | Schedule card: patching, real values | B01 | disabled | disabled here |  |
| ok | Schedule card: patching, real values | MDF 120 | typed "MDF 120 2" in the Location cell | dom, pixels, desk, saved | words on page 7 |
| ok | Schedule card: patching, real values | SW-1-01 | typed "SW-1-02" in the Switch cell | dom, pixels, desk, saved | words on page 7 |
| ok | Schedule card: patching, real values | 26 | typed "33" in the Switch port cell | dom, pixels, desk, saved | words on page 7 |
| ok | Schedule card: patching, real values | td\|data-x=7\|data-y=0\|#0 | typed "7" in the Patch-panel port cell | dom, pixels, desk, saved | words on page 7 |
| ok | Schedule card: patching, real values | td\|data-x=8\|data-y=0\|#0 | typed "20" in the VLAN cell | dom, pixels, desk, saved | words on page 7 |
| ok | Schedule card: patching, real values | Blank | picked "A1" in the Typical cell | dom, pixels, desk, saved | words on page 4, 6, 10, 12, 13, 14… |
| ok | Schedule card: patching, real values | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Right panel on A3 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on A3 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on A3 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on A3 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A3 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on A3 | Sheet name | typed "Drawing List 2" | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on A3 | Lock | clicked | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on A3 | Detach | clicked | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on A3 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A3 | 25 Sheets | clicked | dom, pixels, desk |  |
| ok | Right panel on A3 | Drawing List | clicked | dom, pixels |  |
| offpaper | Right panel on A3 | Own Sheet | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on A3 | On Legend | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A3 | Lists | clicked | dom, pixels |  |
| ok | Right panel on A3 | Attached documents 0 | clicked | dom, pixels, desk |  |
| ok | Right panel on A3 | Pending RFIs 0 | clicked | dom, pixels, desk |  |
| ok | Right panel on A3 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on A3 | Attach a PDF as a new row | gave it sweep-plan.pdf | dom, pixels, desk, saved | 25 pages became 26; words on page 3 |
| ok | Right panel on a draft Sheet | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on a draft Sheet | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel on a draft Sheet | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel on a draft Sheet | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a draft Sheet | Made by Plot | clicked | dom, pixels |  |
| offpaper | Right panel on a draft Sheet | Sheet name | typed "Patching Schedule 2 of 2 2" | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a draft Sheet | Lock | clicked | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a draft Sheet | Detach | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on a draft Sheet | on | clicked | dom, pixels, desk, saved | 24 pages became 25; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a draft Sheet | Print this draft | clicked | dom, pixels, desk, download |  |
| offpaper | Right panel on a draft Sheet | Patching Schedule | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on a draft Sheet | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on paper: zone | Zone name | typed "Room 1 2" | dom, pixels, desk, saved | words on page 4 |
| ok | Right panel on paper: zone | Room number | typed "Test 1" | dom, pixels, desk, saved | words on page 4 |
| unseen | Right panel on paper: zone | Layer | picked Cameras | dom, pixels, saved | no change |
| unseen | Right panel on paper: zone | Layer | picked Doors | dom, pixels, saved | no change |
| unseen | Right panel on paper: zone | Layer | picked Motions | dom, pixels, saved | no change |
| unseen | Right panel on paper: zone | Layer | picked Buttons | dom, pixels, saved | no change |
| unseen | Right panel on paper: zone | Layer | picked ACP | dom, pixels, saved | no change |
| unseen | Right panel on paper: zone | Layer | picked Intercoms | dom, pixels, saved | no change |
| ok | Right panel on paper: zone | Show in Layers | clicked | dom, pixels, desk, saved |  |
| ok | Right panel on paper: text | Outline color | clicked | dom, pixels, desk |  |
| ok | Right panel on paper: text | Outline weight | picked 0.008 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: text | Outline weight | picked 0.010 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: text | Outline weight | picked 0.012 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: text | Outline weight | picked 0.020 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: text | Outline weight | picked 0.030 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: text | Outline weight | picked 0.050 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: text | Outline dash | picked Dashed | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: text | Outline dash | picked Dash-dot | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: text | Text size | picked 4.5 pt | dom, pixels, desk, saved | words on page 4 |
| ok | Right panel on paper: text | Text size | picked 5 pt | dom, pixels, desk, saved | words on page 4 |
| ok | Right panel on paper: text | Text size | picked 8 pt | dom, pixels, desk, saved | words on page 4 |
| ok | Right panel on paper: text | Text size | picked 10 pt | dom, pixels, desk, saved | words on page 4 |
| ok | Right panel on paper: text | Text size | picked 12 pt | dom, pixels, desk, saved | words on page 4 |
| ok | Right panel on paper: text | Text size | picked 18 pt | dom, pixels, desk, saved | words on page 4 |
| ok | Right panel on paper: text | Text background | picked None | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: text | Text background | picked White | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline, circle | Black | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline, circle | Dark gray | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline, circle | Gray | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline, circle | Light gray | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline, circle | White | clicked | dom, pixels, desk, saved | drawing on page 4 |
| offpaper | Color popover: outline, circle | Navy | clicked | dom, pixels, desk, saved | no change |
| ok | Color popover: outline, circle | Red | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline, circle | Orange | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline, circle | Yellow | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline, circle | Green | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline, circle | Blue | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline, circle | Purple | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline, circle | Pick a color from the screen | clicked | pixels, desk |  |
| ok | Left panel: layers | Add a Layer | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: layers | Color of Cameras | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of Doors | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of Motions | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of Buttons | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of ACP | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of Intercoms | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of Switches | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of WAPs | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of Paging | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of LENS | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of Clocks | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of Furniture | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of Notes | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of Markers | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of Underlay | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of Shapes | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of Dimensions | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of Walls | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of Openings | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of Zones | clicked | dom, pixels |  |
| ok | Left panel: layers | Color of View cones | clicked | dom, pixels |  |
| ok | Left panel: layers | Show View cones | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: layers | Color of Coverage | clicked | dom, pixels |  |
| ok | Left panel: layers | Show Coverage | clicked | dom, pixels, desk, saved |  |
| ok | Left panel: layers | Color of Pathways | clicked | dom, pixels |  |
| skip | Left panel: history | Nothing to undo | disabled | disabled here |  |
| skip | Left panel: history | Nothing to redo | disabled | disabled here |  |
| ok | Left panel: history | Opened 11:15 PM | clicked | dom, pixels |  |
| ok | Right panel: polyline | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: polyline | Issue | clicked | dom, pixels, desk, saved |  |
| quiet | Right panel: polyline | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel: polyline | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel: polyline | Selection Polyline | clicked | dom, pixels, saved |  |
| unseen | Right panel: polyline | Layer | picked Cameras | dom, pixels, saved |  |
| unseen | Right panel: polyline | Layer | picked Doors | dom, pixels, saved |  |
| unseen | Right panel: polyline | Layer | picked Motions | dom, pixels, saved |  |
| unseen | Right panel: polyline | Layer | picked Buttons | dom, pixels, saved |  |
| unseen | Right panel: polyline | Layer | picked ACP | dom, pixels, saved |  |
| unseen | Right panel: polyline | Layer | picked Intercoms | dom, pixels, saved |  |
| ok | Right panel: polyline | Show in Layers | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: polyline | Modify | clicked | dom, pixels, saved |  |
| ok | Right panel: polyline | X | typed "9.79" | dom, pixels, desk, saved |  |
| ok | Right panel: polyline | Y | typed "2.7" | dom, pixels, desk, saved |  |
| ok | Right panel: polyline | Width | typed "76.25" | dom, pixels, desk, saved |  |
| ok | Right panel: polyline | Height | typed "20" | dom, pixels, desk, saved |  |
| ok | Right panel: polyline | Style | clicked | dom, pixels, saved |  |
| ok | Right panel: polyline | Outline color | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: polyline | Outline weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel: polyline | Outline weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel: polyline | Outline weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel: polyline | Outline weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel: polyline | Outline weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel: polyline | Outline weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel: polyline | Outline dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel: polyline | Outline dash | picked Dash-dot | dom, pixels, desk, saved |  |
| ok | Right panel: polyline | Properties | clicked | dom, pixels, saved |  |
| ok | Right panel: polyline | Undo Draw Polyline | clicked | dom, pixels, desk, saved |  |
| skip | Right panel: polyline | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: polyline | Snap is on | clicked | dom, pixels, saved |  |
| ok | Right panel: polyline | Snap settings | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: polyline | Zoom and Drawing Scale | clicked | dom, pixels, saved |  |
| ok | Right panel: viewport | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: viewport | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel: viewport | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel: viewport | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel: viewport | Your Sheet | clicked | dom, pixels |  |
| ok | Right panel: viewport | Sheet name | typed "First Floor Plan 2" | dom, pixels, desk, saved |  |
| ok | Right panel: viewport | Building floor | typed "1.25" | dom, pixels |  |
| ok | Right panel: viewport | Calibrate Drawing Scale | clicked | dom, pixels, desk |  |
| quiet | Right panel: viewport | Faded | clicked | dom |  |
| ok | Right panel: viewport | Color | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: viewport | Underlay opacity | set 40 | dom, pixels, desk, saved |  |
| ok | Right panel: viewport | on | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: viewport | More Floor plan, Trace, For Record, Duplicate | clicked | dom, pixels, desk |  |
| skip | Right panel: viewport | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel: viewport | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: viewport | Snap is on | clicked | dom, pixels |  |
| ok | Right panel: viewport | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel: viewport | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel, polyline tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, polyline tool armed | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel, polyline tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel, polyline tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, polyline tool armed | Next shape | clicked | dom, pixels |  |
| ok | Right panel, polyline tool armed | Navy | clicked | dom, saved |  |
| ok | Right panel, polyline tool armed | Black | clicked | dom, pixels, saved |  |
| ok | Right panel, polyline tool armed | Red | clicked | dom, pixels, saved |  |
| ok | Right panel, polyline tool armed | Blue | clicked | dom, pixels, saved |  |
| ok | Right panel, polyline tool armed | More colors | clicked | dom, pixels, desk |  |
| ok | Right panel, polyline tool armed | Stroke weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel, polyline tool armed | Stroke weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel, polyline tool armed | Stroke weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel, polyline tool armed | Stroke weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel, polyline tool armed | Stroke weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel, polyline tool armed | Stroke weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel, polyline tool armed | Dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel, polyline tool armed | Dash | picked Dash-dot | dom, pixels, desk, saved |  |
| skip | Right panel, polyline tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, polyline tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, polyline tool armed | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, polyline tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, polyline tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel, callout tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, callout tool armed | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel, callout tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel, callout tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, callout tool armed | Next shape | clicked | dom, pixels |  |
| ok | Right panel, callout tool armed | Navy | clicked | dom, saved |  |
| ok | Right panel, callout tool armed | Black | clicked | dom, pixels, saved |  |
| ok | Right panel, callout tool armed | Red | clicked | dom, pixels, saved |  |
| ok | Right panel, callout tool armed | Blue | clicked | dom, pixels, saved |  |
| ok | Right panel, callout tool armed | More colors | clicked | dom, pixels, desk |  |
| ok | Right panel, callout tool armed | Stroke weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel, callout tool armed | Stroke weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel, callout tool armed | Stroke weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel, callout tool armed | Stroke weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel, callout tool armed | Stroke weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel, callout tool armed | Stroke weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel, callout tool armed | Dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel, callout tool armed | Dash | picked Dash-dot | dom, pixels, desk, saved |  |
| ok | Right panel, callout tool armed | Text size | picked 4.5 pt | dom, pixels, desk, saved |  |
| ok | Right panel, callout tool armed | Text size | picked 5 pt | dom, pixels, desk, saved |  |
| ok | Right panel, callout tool armed | Text size | picked 8 pt | dom, pixels, desk, saved |  |
| ok | Right panel, callout tool armed | Text size | picked 10 pt | dom, pixels, desk, saved |  |
| ok | Right panel, callout tool armed | Text size | picked 12 pt | dom, pixels, desk, saved |  |
| ok | Right panel, callout tool armed | Text size | picked 18 pt | dom, pixels, desk, saved |  |
| skip | Right panel, callout tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, callout tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, callout tool armed | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, callout tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, callout tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Add Sheet menu | Start with | picked A system diagram | dom, pixels, desk |  |
| ok | Add Sheet menu | Start with | picked A LENS riser | dom, pixels, desk |  |
| ok | Add Sheet menu | Start with | picked A paging riser | dom, pixels, desk |  |
| ok | Add Sheet menu | Start with | picked A clock riser | dom, pixels, desk |  |
| ok | Add Sheet menu | Start with | picked A table you make yourself | dom, pixels, desk |  |
| ok | Add Sheet menu | Start with | picked A wall layout you draw yourself | dom, pixels, desk |  |
| ok | Add Sheet menu | Section | picked A · Cover | dom, pixels, desk |  |
| ok | Add Sheet menu | Section | picked C · Risers | dom, pixels, desk |  |
| ok | Add Sheet menu | Section | picked D · Schedules | dom, pixels, desk |  |
| ok | Add Sheet menu | Section | picked Section E | dom, pixels, desk |  |
| ok | Add Sheet menu | Section | picked Section F | dom, pixels, desk |  |
| ok | Add Sheet menu | Section | picked G · Wall Layouts and Rack Elevations | dom, pixels, desk |  |
| ok | Add Sheet menu | 2 | typed "2.5" | dom, pixels, desk |  |
| ok | Add Sheet menu | Sheet B03 | typed "Test 1" | dom, pixels, desk, saved |  |
| ok | Add Sheet menu | Cancel | clicked | dom, pixels, desk |  |
| ok | Add Sheet menu | Add Sheet | clicked | dom, pixels, desk, saved |  |
| ok | Dock menu: lines | Line L ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: lines | Polyline PL ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: lines | Arc U ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: lines | Arrow A ↵ | clicked | dom, pixels, desk |  |
| ok | Plan context menu (empty spot) | Leave Viewport | clicked | dom, pixels, desk |  |
| skip | Plan context menu (empty spot) | Copy Ctrl C | disabled | disabled here |  |
| skip | Plan context menu (empty spot) | Cut Ctrl X | disabled | disabled here |  |
| skip | Plan context menu (empty spot) | Paste Ctrl V | disabled | disabled here |  |
| skip | Plan context menu (empty spot) | Paste in place Ctrl ⇧ V | disabled | disabled here |  |
| skip | Plan context menu (empty spot) | Duplicate Ctrl D | disabled | disabled here |  |
| skip | Plan context menu (empty spot) | Delete Del | disabled | disabled here |  |
| ok | Plan context menu (empty spot) | Select all Ctrl A | clicked | dom, pixels, desk |  |
| skip | Plan context menu (empty spot) | Show all Layers | disabled | disabled here |  |
| skip | Plan context menu (empty spot) | Unlock all Layers | disabled | disabled here |  |
| ok | Plan context menu (empty spot) | Resize everything by ratio… | clicked | dom, pixels, desk |  |
| ok | Plan context menu (empty spot) | Resize everything by ratio… | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Plan context menu (empty spot) | Resize everything by ratio… | clicked, then answered "Apply" | dom, pixels, desk, saved |  |
| ok | Plan context menu (empty spot) | Move plan | clicked | dom, pixels, desk |  |
| ok | Plan context menu (empty spot) | Lock plan | clicked | dom, pixels, desk, saved |  |
| ok | Right panel on A2 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on A2 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on A2 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on A2 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A2 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on A2 | Sheet name | typed "Legend 2" | dom, pixels, desk, saved | words on page 2, 3 |
| offpaper | Right panel on A2 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on A2 | Detach | clicked | dom, pixels, desk, saved | words on page 2, 17 |
| ok | Right panel on A2 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| quiet | Right panel on A2 | 12 kinds | clicked | dom |  |
| ok | Right panel on A2 | 37 cable types | clicked | dom, pixels, desk |  |
| ok | Right panel on A2 | 9 Typicals | clicked | dom, pixels, desk |  |
| ok | Right panel on A2 | Legend | clicked | dom, pixels |  |
| ok | Right panel on A2 | Legend rows 12 | clicked | dom, pixels, desk |  |
| ok | Right panel on A2 | Cable Types 9 | clicked | dom, pixels, desk |  |
| ok | Right panel on A2 | Abbreviations 29 | clicked | dom, pixels, desk |  |
| ok | Right panel on A2 | Drawing List | clicked | dom, pixels |  |
| offpaper | Right panel on A2 | Own Sheet | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on A2 | On Legend | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A2 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on A2 | Attach a PDF as a new row | gave it sweep-plan.pdf | dom, pixels, desk, saved | 25 pages became 26; words on page 3 |
| ok | Right panel on G2 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on G2 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on G2 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on G2 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G2 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on G2 | Sheet name | typed "Wall Layouts and Rack Elevations 1 of 2 2" | dom, pixels, desk, saved | words on page 3, 10 |
| offpaper | Right panel on G2 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on G2 | Detach | clicked | dom, pixels, desk, saved | words on page 4; drawing on page 10 |
| ok | Right panel on G2 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G2 | 28 Devices home here | clicked | dom, pixels, desk |  |
| ok | Right panel on G2 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on K1 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on K1 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on K1 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on K1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on K1 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on K1 | Sheet name | typed "AV and Paging Schedule 2" | dom, pixels, desk, saved | words on page 3, 18 |
| offpaper | Right panel on K1 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on K1 | Detach | clicked | dom, pixels, desk, saved | drawing on page 18 |
| ok | Right panel on K1 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| offpaper | Right panel on K1 | AV and Paging Schedule | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on K1 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on a panel layout you draw | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on a panel layout you draw | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on a panel layout you draw | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on a panel layout you draw | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a panel layout you draw | Your Sheet | clicked | dom, pixels |  |
| ok | Right panel on a panel layout you draw | Sheet name | typed "Panel Layout 2" | dom, pixels, desk, saved | words on page 3, 17 |
| ok | Right panel on a panel layout you draw | Building floor | typed "1.25" | dom, pixels |  |
| ok | Right panel on a panel layout you draw | on | clicked | dom, pixels, desk, saved | 26 pages became 25; words on page 1, 2, 3, 4, 5, 6… |
| offpaper | Right panel on a panel layout you draw | This panel is in | picked MDF (120) | dom, pixels, desk, saved | no change |
| offpaper | Right panel on a panel layout you draw | This panel is in | picked IDF 1 (110) | dom, pixels, desk, saved | no change |
| ok | Right panel on a panel layout you draw | More For Record, Duplicate | clicked | dom, pixels, desk |  |
| ok | Schedule card: camera | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: camera | Full width | clicked | dom, pixels, saved |  |
| ok | Schedule card: camera | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: camera | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| skip | Schedule card: camera | on | disabled | disabled here |  |
| ok | Schedule card: camera | on | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Floor earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | on | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Location earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Camera Type earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Device Description earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print In/Out earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Surface earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Ceiling Type earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Wall Type earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Installation earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Cables earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Manufacturer earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Camera Part Number earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Part Number 1 earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Part Number 2 earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Installation Detail earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Termination Location earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Mount Height earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Lens (H) earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print View Angle earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Heading earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Purpose earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | Print Reach earlier | clicked | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | select\|data-print-sort=\|#0 | picked Device Name | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: camera | select\|data-print-sort=\|#0 | picked Floor | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: camera | select\|data-print-sort=\|#0 | picked Location | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | select\|data-print-sort=\|#0 | picked Camera Type | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | select\|data-print-sort=\|#0 | picked Device Description | dom, pixels, desk, saved | words on page 17, 21 |
| ok | Schedule card: camera | select\|data-print-sort=\|#0 | picked In/Out | dom, pixels, desk, saved | words on page 17 |
| skip | Schedule card: camera | on | disabled | disabled here |  |
| ok | Schedule card: camera | Import .xlsx | clicked | dom, desk |  |
| ok | Schedule card: camera | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| ok | Schedule card: camera | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx, then answered "Cancel" | dom, pixels, desk |  |
| offpaper | Schedule card: camera | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: camera | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: camera | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, saved |  |
| ok | Schedule card: camera | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: camera | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| offpaper | Schedule card: camera | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | no change |
| offpaper | Schedule card: camera | button\|data-paste-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | no change |
| ok | Schedule card: camera | button\|data-fill-rooms=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: camera | Close the schedule | clicked | dom, pixels, desk |  |
| ok | Schedule card: camera | C-1-01 | typed "C-1-91" in the Tag cell | dom, pixels, desk, saved | words on page 4, 6, 8, 11, 12, 21 |
| ok | Schedule card: camera | Camera (C) | picked "VERKADA CD43" in the Type cell | dom, pixels, desk, saved | words on page 2, 4, 6, 8, 12, 14… |
| skip | Schedule card: camera | B01 | disabled | disabled here |  |
| ok | Schedule card: camera | Corridor | typed "Corridor 2" in the Location cell | dom, pixels, desk, saved | words on page 8, 12, 21 |
| ok | Schedule card: camera | td\|data-x=4\|data-y=0\|#0 | typed "Sweep 3" in the Model cell | dom, pixels, desk, saved | words on page 21 |
| ok | Schedule card: camera | td\|data-x=5\|data-y=0\|#0 | typed "10'-0"" in the Mount height cell | dom, pixels, desk, saved | words on page 21 |
| ok | Schedule card: camera | td\|data-x=6\|data-y=0\|#0 | typed "Sweep 3" in the Description cell | dom, pixels, desk, saved | words on page 8, 21 |
| ok | Schedule card: camera | A1 | typed "A7" in the Cable cell | dom, pixels, desk, saved | words on page 4, 6, 11, 12, 14, 21 |
| ok | Schedule card: camera | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Schedule card: zones | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: zones | Full width | clicked | dom, pixels, saved |  |
| ok | Schedule card: zones | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: zones | Export .xlsx | clicked | dom, pixels, desk, download |  |
| ok | Schedule card: zones | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: zones | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, saved |  |
| ok | Schedule card: zones | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: zones | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: zones | Close the schedule | clicked | dom, pixels, desk |  |
| ok | Schedule card: your own table | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: your own table | Full width | clicked | dom, pixels, saved |  |
| ok | Schedule card: your own table | Your table | typed "Your table 2" | dom, pixels, desk, saved | words on page 3, 6 |
| ok | Schedule card: your own table | Name of column 1 | typed "Item 2" | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | Remove the Item column | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | Name of column 2 | typed "Description 2" | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | Move Description left | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | Remove the Description column | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | Name of column 3 | typed "Location 2" | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | Move Location left | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | Remove the Location column | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | Move Notes left | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | Remove the Notes column | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | button\|data-ct-add=\|type=button\|#0 | clicked | dom, pixels, desk, saved | words on page 6 |
| quiet | Schedule card: your own table | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom |  |
| ok | Schedule card: your own table | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | 26 pages became 25; words on page 1, 2, 3, 4, 5, 6… |
| ok | Schedule card: your own table | on | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | on | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | Print Description earlier | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | on | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | Print Location earlier | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | Print Notes earlier | clicked | dom, pixels, desk, saved | words on page 6 |
| offpaper | Schedule card: your own table | select\|data-print-sort=\|#0 | picked Item | dom, pixels, desk, saved | no change |
| offpaper | Schedule card: your own table | select\|data-print-sort=\|#0 | picked Description | dom, pixels, desk, saved | no change |
| offpaper | Schedule card: your own table | select\|data-print-sort=\|#0 | picked Location | dom, pixels, desk, saved | no change |
| offpaper | Schedule card: your own table | select\|data-print-sort=\|#0 | picked Notes | dom, pixels, desk, saved | no change |
| skip | Schedule card: your own table | on | disabled | disabled here |  |
| ok | Schedule card: your own table | Import .xlsx | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk, saved | words on page 6 |
| offpaper | Schedule card: your own table | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: your own table | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: your own table | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, saved |  |
| ok | Schedule card: your own table | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: your own table | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: your own table | Close the schedule | clicked | dom, pixels, desk |  |
| ok | Schedule card: your own table | td\|data-x=0\|data-y=0\|#0 | typed "Sweep 3" in the Item cell | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | td\|data-x=1\|data-y=0\|#0 | typed "Sweep 3" in the Description cell | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | td\|data-x=2\|data-y=0\|#0 | typed "Sweep 3" in the Location cell | dom, pixels, desk, saved | words on page 6 |
| ok | Schedule card: your own table | Schedule cells | typed "Test 1" | dom, pixels, desk |  |
| ok | Mode strip: Move plan | Lock plan | clicked | dom, pixels, desk, saved |  |
| ok | Mode strip: Move plan | Leave Move plan | clicked | dom, pixels, desk |  |
| ok | Typical drawing import | Close A1 | clicked | dom, pixels |  |
| ok | Typical drawing import | Family letter | typed "B" | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Number | typed "1.25" | dom, pixels |  |
| ok | Typical drawing import | Close gaps in A | clicked | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Title | typed "Layout and Wiring 2" | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Generated | clicked | dom, pixels |  |
| ok | Typical drawing import | Picture | clicked | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Other firm | clicked | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Import a picture or PDF page for this Typical's drawing | gave it sweep-plan.pdf | dom, pixels, desk |  |
| ok | Typical drawing import | Import a picture or PDF page for this Typical's drawing | gave it sweep-plan.pdf, then answered "Cancel" | dom, pixels |  |
| ok | Typical drawing import | Import a picture or PDF page for this Typical's drawing | gave it sweep-plan.pdf, then answered "Whole page" | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Part 1 description | typed "Door Contact 2" | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Delete part 1 | clicked | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Part 1 maker | typed "Test 1" | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Part 1 part number | typed "Test 1" | dom, pixels, desk, saved |  |
| ok | Typical drawing import | on | clicked | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Delete part 2 | clicked | dom, pixels, desk, saved |  |
| ok | Typical drawing import | on | clicked | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Delete part 3 | clicked | dom, pixels, desk, saved |  |
| ok | Typical drawing import | on | clicked | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Delete part 4 | clicked | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Delete part 5 | clicked | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Add part | clicked | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Edit terminals of the Door Contact | clicked | dom, pixels, desk |  |
| ok | Typical drawing import | Edit terminals of the Card Reader | clicked | dom, pixels, desk |  |
| ok | Typical drawing import | Edit terminals of the Electric Lock w/ Built-in REX Switch | clicked | dom, pixels, desk |  |
| ok | Typical drawing import | Change the job's heights | clicked | dom, pixels |  |
| ok | Typical drawing import | Ingress | typed "Valid card read releases electric lock and allows ingress. 2" | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Egress | typed "Free egress at all times. Request-to-exit switch in electric lock provides request-to-exit signal to security system. 2" | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Fire alarm condition | typed "In the event of fire alarm, fail-safe lock allows free ingress and egress. Fail-secure lock allows free egress and no ingress. 2" | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Stop giving A1 to new CR Devices | clicked | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Make this the default Typical of a Block | picked Verkada CD43 | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Make this the default Typical of a Block | picked Verkada CD53 | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Make this the default Typical of a Block | picked Verkada CD63 | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Make this the default Typical of a Block | picked Verkada CM42 | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Make this the default Typical of a Block | picked Verkada CB53-E | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Make this the default Typical of a Block | picked Verkada CB63-E | dom, pixels, desk, saved |  |
| ok | Typical drawing import | on | clicked | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Save back to library | clicked | dom, pixels, desk, saved |  |
| ok | Typical drawing import | Delete | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: access, real values | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: access, real values | Full width | clicked | dom, pixels, saved |  |
| ok | Schedule card: access, real values | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: access, real values | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Schedule card: access, real values | on | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | on | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | Print Termination Enclosure earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| skip | Schedule card: access, real values | on | disabled | disabled here |  |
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
| skip | Schedule card: access, real values | on | disabled | disabled here |  |
| refused | Schedule card: access, real values | Import .xlsx | clicked | dom, pixels, desk |  |
| refused | Schedule card: access, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| offpaper | Schedule card: access, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: access, real values | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: access, real values | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, saved |  |
| refused | Schedule card: access, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: access, real values | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: access, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: access, real values | Close the schedule | clicked | dom, pixels, desk |  |
| skip | Schedule card: access, real values | IDF 1 (110) | disabled | disabled here |  |
| ok | Schedule card: access, real values | ACP-1-02 | typed "ACP-1-01" in the Termination Enclosure cell | dom, pixels, desk, saved | words on page 6, 10, 11, 12, 14, 15… |
| ok | Schedule card: access, real values | D-1-02 | typed "D-1-92" in the Point Name cell | dom, pixels, desk, saved | words on page 11, 17 |
| skip | Schedule card: access, real values | 1 | disabled | disabled here |  |
| ok | Schedule card: access, real values | Exterior | typed "Exterior 2" in the Point Description cell | dom, pixels, desk, saved | words on page 12, 17 |
| skip | Schedule card: access, real values | A (LP1502) | disabled | disabled here |  |
| skip | Schedule card: access, real values | CR(T1),DC(T1),REX(T1),LU(T1) | disabled | disabled here |  |
| ok | Schedule card: access, real values | L | typed "A1, L2, L3, L4, E1, E2" in the Cables cell | dom, pixels, desk, saved | words on page 4, 6, 11, 12, 13, 14… |
| skip | Schedule card: access, real values | CR(L1)-Reader 2 / DC(L3)-Reader 2 IN3 / REX(L2)-Reader 2 IN4 | disabled | disabled here |  |
| skip | Schedule card: access, real values | LPS1-1-02 / LU(L4)-Output 2 | disabled | disabled here |  |
| skip | Schedule card: access, real values | td\|data-x=10\|data-y=0\|#0 | disabled | disabled here |  |
| ok | Schedule card: access, real values | A1(L01) | typed "A2(L01)" in the Typical Wiring Detail cell | dom, pixels, desk, saved | words on page 4, 12, 14, 15, 17 |
| skip | Schedule card: access, real values | Fail Safe | disabled | disabled here |  |
| ok | Schedule card: access, real values | Yes | typed "No" in the Unlock on FA cell | dom, pixels, desk, saved | words on page 12, 15, 17 |
| ok | Schedule card: access, real values | td\|data-x=14\|data-y=0\|#0 | typed "Sweep 3" in the Notes cell | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: access, real values | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Right panel on G1 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on G1 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on G1 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on G1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G1 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on G1 | Sheet name | typed "Enclosure Schedule 2" | dom, pixels, desk, saved | words on page 3, 9 |
| offpaper | Right panel on G1 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on G1 | Detach | clicked | dom, pixels, desk, saved | drawing on page 9 |
| ok | Right panel on G1 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G1 | Wall Layouts and Rack Elevations 1 of 2 | clicked | dom, pixels, desk |  |
| ok | Right panel on G1 | Wall Layouts and Rack Elevations 2 of 2 | clicked | dom, pixels, desk |  |
| ok | Right panel on G1 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on a wall layout with gear | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on a wall layout with gear | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel on a wall layout with gear | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel on a wall layout with gear | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a wall layout with gear | Your Sheet | clicked | dom, pixels, desk |  |
| ok | Right panel on a wall layout with gear | Sheet name | typed "Wall Layout 2" | dom, pixels, desk, saved | words on page 3, 15 |
| ok | Right panel on a wall layout with gear | Building floor | typed "1.25" | dom, pixels, desk |  |
| ok | Right panel on a wall layout with gear | on | clicked | dom, pixels, desk, saved | 26 pages became 25; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a wall layout with gear | This is the wall for | picked MDF (120) | dom, pixels, desk, saved | words on page 6 |
| ok | Right panel on a wall layout with gear | This is the wall for | picked IDF 1 (110) | dom, pixels, desk, saved | words on page 6 |
| ok | Right panel on a wall layout with gear | More For Record, Duplicate | clicked | dom, pixels, desk |  |
| ok | Right panel on paper: line | Outline color | clicked | dom, pixels, desk |  |
| ok | Right panel on paper: line | Outline weight | picked 0.008 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: line | Outline weight | picked 0.010 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: line | Outline weight | picked 0.012 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: line | Outline weight | picked 0.020 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: line | Outline weight | picked 0.030 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: line | Outline weight | picked 0.050 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: line | Outline dash | picked Dashed | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: line | Outline dash | picked Dash-dot | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: callout | Outline color | clicked | dom, pixels, desk |  |
| ok | Right panel on paper: callout | Outline weight | picked 0.008 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: callout | Outline weight | picked 0.010 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: callout | Outline weight | picked 0.012 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: callout | Outline weight | picked 0.020 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: callout | Outline weight | picked 0.030 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: callout | Outline weight | picked 0.050 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: callout | Outline dash | picked Dashed | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: callout | Outline dash | picked Dash-dot | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: callout | Text size | picked 4.5 pt | dom, pixels, desk, saved | words on page 4 |
| ok | Right panel on paper: callout | Text size | picked 5 pt | dom, pixels, desk, saved | words on page 4 |
| ok | Right panel on paper: callout | Text size | picked 8 pt | dom, pixels, desk, saved | words on page 4 |
| ok | Right panel on paper: callout | Text size | picked 10 pt | dom, pixels, desk, saved | words on page 4 |
| ok | Right panel on paper: callout | Text size | picked 12 pt | dom, pixels, desk, saved | words on page 4 |
| ok | Right panel on paper: callout | Text size | picked 18 pt | dom, pixels, desk, saved | words on page 4 |
| ok | Right panel on paper: callout | Text background | picked None | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: callout | Text background | picked White | dom, pixels, desk, saved | drawing on page 4 |
| offpaper | Fill type and hatch menu, circle | None | clicked | dom, pixels, desk, saved | no change |
| ok | Fill type and hatch menu, circle | Solid | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Diagonal lines | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Steel | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Bronze | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Plastic | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Fire brick | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Marble | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Crosshatch | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Aluminum | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Concrete | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Sand | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Brick | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Crosses | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Dots | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Earth | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Gravel | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Honeycomb | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Insulation | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Grid | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Lines | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Squares | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Dashes | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Triangle grid | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Zigzag | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Fill type and hatch menu, circle | Grass | clicked | dom, pixels, desk, saved | drawing on page 4 |
| offpaper | Selection bar Status menu, several Devices | New | clicked | dom, pixels, desk, saved | no change |
| ok | Selection bar Status menu, several Devices | Existing to remain | clicked | dom, pixels, desk, saved | 25 pages became 23; words on page 1, 2, 3, 4, 5, 6… |
| ok | Selection bar Status menu, several Devices | Existing to relocate | clicked | dom, pixels, desk, saved | words on page 2, 4, 14, 17 |
| ok | Selection bar Status menu, several Devices | Remove | clicked | dom, pixels, desk, saved | words on page 2, 3, 4, 6, 9, 10… |
| offpaper | Left panel on paper: layers | Add a Layer | clicked | dom, pixels, desk, saved | no change |
| ok | Left panel on paper: layers | Color of Cameras | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of Doors | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of Motions | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of Buttons | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of ACP | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of Intercoms | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of Switches | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of WAPs | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of Paging | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of LENS | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of Clocks | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of Furniture | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of Notes | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of Markers | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of Underlay | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of Shapes | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of Dimensions | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of Walls | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of Openings | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of Zones | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Color of View cones | clicked | dom, pixels |  |
| ok | Left panel on paper: layers | Show View cones | clicked | dom, pixels, desk, saved | words on page 4 |
| ok | Left panel on paper: layers | Color of Coverage | clicked | dom, pixels |  |
| offpaper | Left panel on paper: layers | Show Coverage | clicked | dom, pixels, desk, saved | no change |
| ok | Left panel on paper: layers | Color of Pathways | clicked | dom, pixels |  |
| ok | Polyline corners and Align, used on a drawing | Fillet a Polyline's corner | changes the drawing the way the tool says, and B01 prints it | 0 made, 1 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Polyline corners and Align, used on a drawing | Chamfer a Polyline's corner | changes the drawing the way the tool says, and B01 prints it | 0 made, 1 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Polyline corners and Align, used on a drawing | Fillet a Rectangle's corner | changes the drawing the way the tool says, and B01 prints it | 0 made, 1 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Polyline corners and Align, used on a drawing | Chamfer a Rectangle's corner | changes the drawing the way the tool says, and B01 prints it | 0 made, 1 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Polyline corners and Align, used on a drawing | Align, typed AL | changes the drawing the way the tool says, and B01 prints it | 0 made, 1 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Polyline corners and Align, used on a drawing | Align, typed ALIGN | changes the drawing the way the tool says, and B01 prints it | 0 made, 1 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Color popover: a Layer's color | Color #2f6fde | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Layer's color | Color #0891b2 | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Layer's color | Color #15803d | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Layer's color | Color #a16207 | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Layer's color | Color #b7791f | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Layer's color | Color #c2410c | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Layer's color | Color #dc2626 | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Layer's color | Color #be185d | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Layer's color | Color #6d28d9 | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Layer's color | Color #7c3aed | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Layer's color | Color #4b5563 | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Layer's color | Color #131313 | clicked | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Close | clicked | dom, pixels, desk |  |
| ok | More beside the rail, a camera | Position on the plan | clicked | dom, pixels, desk |  |
| ok | More beside the rail, a camera | X | typed "10.59" | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Y | typed "15.98" | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Width | typed "0.31" | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Height | typed "0.31" | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Rotation, degrees clockwise | typed "2" | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Show on 7 places | clicked | dom, pixels, desk |  |
| ok | More beside the rail, a camera | B01 First Floor Plan | clicked | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | C01 IDF 1 (110), Cameras | clicked | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | G03 PP-1 and SW-1-02 | clicked | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | G04 row 2 | clicked | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Open the Cable Schedule table | clicked | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | N01 row 2 | clicked | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Open the Camera Schedule table | clicked | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | O02 N3, Verkada CD53 Fixed Dome – Recessed or Surface Ceilin | clicked | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Patching Schedule | clicked | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Open the Patching Schedule table | clicked | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Kind and Layer | clicked | dom, pixels, desk |  |
| ok | More beside the rail, a camera | Layer | picked Doors | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Layer | picked Motions | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Layer | picked Buttons | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Layer | picked ACP | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Layer | picked Intercoms | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Layer | picked Switches | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Show in Layers | clicked | dom, pixels, desk |  |
| ok | More beside the rail, a camera | Cable run | clicked | dom, pixels, desk |  |
| ok | More beside the rail, a camera | Home run to IDF 1 | clicked | dom, pixels, desk, saved |  |
| ok | More beside the rail, a camera | Network | clicked | dom, pixels, desk |  |
| ok | Hatch and tracking, used on a drawing | Layer row: eye (Hide) | the button turns on, the job keeps it, and a second press turns it back | layer-cameras: pressed false → true → false; saved: changed |  |
| ok | Hatch and tracking, used on a drawing | Layer row: lock | the button turns on, the job keeps it, and a second press turns it back | layer-cameras: pressed false → true → false; saved: changed |  |
| ok | Hatch and tracking, used on a drawing | Layer row: Don't print | the button turns on, the job keeps it, and a second press turns it back | layer-cameras: pressed false → true → false; saved: changed |  |
| ok | Hatch and tracking, used on a drawing | Layer row: hide in this view only | the button turns on, the job keeps it, and a second press turns it back | layer-cameras: pressed false → true → false; saved: changed |  |
| ok | Hatch and tracking, used on a drawing | Hatch, typed H | a click inside a closed Rectangle fills it: one new hatch region | made 1: polyline (hatch) |  |
| ok | Hatch and tracking, used on a drawing | Hatch, typed BH | a click inside a closed Rectangle fills it: one new hatch region | made 1: polyline (hatch) |  |
| broken | Hatch and tracking, used on a drawing | Polar tracking, F10 | the strip's button turns on or off, and back | could not finish: locator.getAttribute: Timeout 30000ms exceeded. |  |
| broken | Hatch and tracking, used on a drawing | Snap tracking, F11 | the strip's button turns on or off, and back | could not finish: locator.getAttribute: Timeout 30000ms exceeded. |  |
| broken | Hatch and tracking, used on a drawing | Polar tracking button | the strip's button turns on or off, and back | could not finish: locator.getAttribute: Timeout 30000ms exceeded. |  |
| broken | Hatch and tracking, used on a drawing | Snap tracking button | the strip's button turns on or off, and back | could not finish: locator.getAttribute: Timeout 30000ms exceeded. |  |
| ok | The Libraries placing bar | Once | clicked | dom, pixels, desk |  |
| quiet | The Libraries placing bar | Loop | clicked | dom |  |
| ok | The Libraries placing bar | Done | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Blocks | clicked | dom, pixels |  |
| ok | Left panel: stencil | Libraries | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Search Blocks | typed "Test 1" | dom, pixels |  |
| ok | Left panel: stencil | Cameras | clicked | dom, pixels |  |
| ok | Left panel: stencil | Verkada CD43 | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Verkada CD53 | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Verkada CD63 | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Verkada CB53-E | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Verkada CH53-E | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Camera | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | More cameras (7) | clicked | dom, pixels |  |
| ok | Left panel: stencil | Doors | clicked | dom, pixels |  |
| ok | Left panel: stencil | Card reader | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Door | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Door contact | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Motion | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Push button | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Access panel | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Intercom | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Switch | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Wireless AP | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Data outlet | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Furniture | clicked | dom, pixels |  |
| ok | Left panel: stencil | Chair | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Table | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Sofa | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Paging | clicked | dom, pixels |  |
| ok | Left panel: stencil | Speaker | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Amplifier | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Paging adapter | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | LENS IP | clicked | dom, pixels |  |
| ok | Left panel: stencil | LENS IP | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Lockdown button | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | LENS | clicked | dom, pixels |  |
| ok | Left panel: stencil | LENS-2 | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | LENS expansion | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Lockdown station | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Exterior strobe | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Interior strobe | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | BB (2 Buttons) | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | More lens (3) | clicked | dom, pixels |  |
| ok | Left panel: stencil | Clocks | clicked | dom, pixels |  |
| ok | Left panel: stencil | Wireless clock | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Gym clock (guard) | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Two-sided clock | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Digital clock | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Wired clock | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Clock repeater | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Clock converter box | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Clocks IP | clicked | dom, pixels |  |
| ok | Left panel: stencil | IP clock | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Two-sided IP clock | clicked | dom, pixels, desk |  |
| ok | Left panel: stencil | Master clock | clicked | dom, pixels, desk |  |
| ok | Right panel: device | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: device | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel: device | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| broken | Right panel: device | Issue | clicked | dom, pixels, desk, download |  |
| ok | Right panel: device | Device ACP | clicked | dom, pixels |  |
| ok | Right panel: device | Location | typed "IDF 110 2" | dom, pixels, desk, saved |  |
| ok | Right panel: device | Status | picked Existing to remain | dom, pixels, desk, saved |  |
| ok | Right panel: device | Status | picked Existing to relocate | dom, pixels, desk, saved |  |
| ok | Right panel: device | Status | picked Remove | dom, pixels, desk, saved |  |
| ok | Right panel: device | Description | typed "Test 1" | dom, pixels, desk, saved |  |
| ok | Right panel: device | Panel | clicked | dom, pixels |  |
| ok | Right panel: device | Model | typed "Test 1" | dom, pixels, desk, saved |  |
| ok | Right panel: device | LPS1-1-02 model | picked Altronix AL400ULPD8 | dom, pixels, desk, saved |  |
| ok | Right panel: device | LPS1-1-02 model | picked LifeSafety Power FPO250-M8 | dom, pixels, desk, saved |  |
| ok | Right panel: device | LPS1-1-02 model | picked LifeSafety Power FPO150-D8P | dom, pixels, desk, saved |  |
| ok | Right panel: device | DPS1-1-02 model | picked Altronix AL600ULACM | dom, pixels, desk, saved |  |
| ok | Right panel: device | DPS1-1-02 model | picked LifeSafety Power FPO250-M8 | dom, pixels, desk, saved |  |
| ok | Right panel: device | DPS1-1-02 model | picked LifeSafety Power FPO150-D8P | dom, pixels, desk, saved |  |
| ok | Right panel: device | Board A | picked Hidden | dom, pixels, desk, saved |  |
| ok | Right panel: device | Board B | picked Hidden | dom, pixels, desk, saved |  |
| ok | Right panel: device | Add a board | picked Mercury LP1502 | dom, pixels, desk, saved |  |
| ok | Right panel: device | Add a board | picked Mercury MR52 | dom, pixels, desk, saved |  |
| ok | Right panel: device | More Typical and cable, Position, Shows on, Layer, Network | clicked | dom, pixels, desk |  |
| skip | Right panel: device | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel: device | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: device | Snap is on | clicked | dom, pixels |  |
| ok | Right panel: device | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel: device | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel: rectangle | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: rectangle | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel: rectangle | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel: rectangle | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel: rectangle | Selection Rectangle | clicked | dom, pixels |  |
| unseen | Right panel: rectangle | Layer | picked Cameras | dom, pixels, saved |  |
| unseen | Right panel: rectangle | Layer | picked Doors | dom, pixels, saved |  |
| unseen | Right panel: rectangle | Layer | picked Motions | dom, pixels, saved |  |
| unseen | Right panel: rectangle | Layer | picked Buttons | dom, pixels, saved |  |
| unseen | Right panel: rectangle | Layer | picked ACP | dom, pixels, saved |  |
| unseen | Right panel: rectangle | Layer | picked Intercoms | dom, pixels, saved |  |
| ok | Right panel: rectangle | Show in Layers | clicked | dom, pixels, desk |  |
| ok | Right panel: rectangle | Modify | clicked | dom, pixels |  |
| ok | Right panel: rectangle | X | typed "9.79" | dom, pixels, desk, saved |  |
| ok | Right panel: rectangle | Y | typed "3.53" | dom, pixels, desk, saved |  |
| ok | Right panel: rectangle | Width | typed "60" | dom, pixels, desk, saved |  |
| ok | Right panel: rectangle | Height | typed "31.25" | dom, pixels, desk, saved |  |
| ok | Right panel: rectangle | Style | clicked | dom, pixels |  |
| ok | Right panel: rectangle | Fill color: none | clicked | dom, pixels, desk |  |
| ok | Right panel: rectangle | Fill type | clicked | pixels |  |
| ok | Right panel: rectangle | Outline color | clicked by script: the pointer could not reach it | pixels, desk |  |
| ok | Right panel: rectangle | Outline weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel: rectangle | Outline weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel: rectangle | Outline weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel: rectangle | Outline weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel: rectangle | Outline weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel: rectangle | Outline weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel: rectangle | Outline dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel: rectangle | Outline dash | picked Dash-dot | dom, pixels, desk, saved |  |
| ok | Right panel: rectangle | Border | picked Cloud | dom, pixels, desk, saved |  |
| ok | Right panel: rectangle | Undo Draw Rectangle | clicked | dom, pixels, desk, saved |  |
| skip | Right panel: rectangle | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: rectangle | Snap is on | clicked | dom, pixels |  |
| ok | Right panel: rectangle | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel: rectangle | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel: title block | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: title block | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel: title block | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel: title block | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel: title block | Title block | clicked | dom, pixels, desk |  |
| ok | Right panel: title block | Systems | typed "Security and Network Systems 2" | dom, pixels, desk, saved |  |
| ok | Right panel: title block | Project | typed "Sample School 2" | dom, pixels, desk, saved |  |
| ok | Right panel: title block | Site | typed "Main Campus 2" | dom, pixels, desk, saved |  |
| ok | Right panel: title block | Site and address | picked This Sheet only | dom, pixels, desk, saved |  |
| ok | Right panel: title block | Revisions 1 of 5 | clicked | dom, pixels, desk |  |
| ok | Right panel: title block | Revision 0, 10/01/26, Submittal, EDC | clicked | dom, pixels, desk |  |
| ok | Right panel: title block | Take this Sheet out of revision 0 | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: title block | Add revision | clicked | dom, pixels, desk, saved |  |
| skip | Right panel: title block | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel: title block | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: title block | Snap is on | clicked | dom, pixels, desk |  |
| ok | Right panel: title block | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel: title block | Zoom and Drawing Scale | clicked | dom, pixels, desk |  |
| ok | Right panel, arc tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, arc tool armed | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel, arc tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel, arc tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, arc tool armed | Next shape | clicked | dom, pixels |  |
| ok | Right panel, arc tool armed | Navy | clicked | dom, pixels, saved |  |
| ok | Right panel, arc tool armed | Black | clicked | dom, pixels, saved |  |
| ok | Right panel, arc tool armed | Red | clicked | dom, pixels, saved |  |
| ok | Right panel, arc tool armed | Blue | clicked | dom, pixels, saved |  |
| ok | Right panel, arc tool armed | More colors | clicked | dom, pixels, desk |  |
| ok | Right panel, arc tool armed | Stroke weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel, arc tool armed | Stroke weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel, arc tool armed | Stroke weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel, arc tool armed | Stroke weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel, arc tool armed | Stroke weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel, arc tool armed | Stroke weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel, arc tool armed | Dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel, arc tool armed | Dash | picked Dash-dot | dom, pixels, desk, saved |  |
| skip | Right panel, arc tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, arc tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, arc tool armed | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, arc tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, arc tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel, text tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, text tool armed | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel, text tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel, text tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, text tool armed | Next shape | clicked | dom, pixels |  |
| ok | Right panel, text tool armed | Navy | clicked | dom, saved |  |
| ok | Right panel, text tool armed | Black | clicked | dom, pixels, saved |  |
| ok | Right panel, text tool armed | Red | clicked | dom, pixels, saved |  |
| ok | Right panel, text tool armed | Blue | clicked | dom, pixels, saved |  |
| ok | Right panel, text tool armed | More colors | clicked | dom, pixels, desk |  |
| ok | Right panel, text tool armed | Stroke weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel, text tool armed | Stroke weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel, text tool armed | Stroke weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel, text tool armed | Stroke weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel, text tool armed | Stroke weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel, text tool armed | Stroke weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel, text tool armed | Dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel, text tool armed | Dash | picked Dash-dot | dom, pixels, desk, saved |  |
| ok | Right panel, text tool armed | Text size | picked 4.5 pt | dom, pixels, desk, saved |  |
| ok | Right panel, text tool armed | Text size | picked 5 pt | dom, pixels, desk, saved |  |
| ok | Right panel, text tool armed | Text size | picked 8 pt | dom, pixels, desk, saved |  |
| ok | Right panel, text tool armed | Text size | picked 10 pt | dom, pixels, desk, saved |  |
| ok | Right panel, text tool armed | Text size | picked 12 pt | dom, pixels, desk, saved |  |
| ok | Right panel, text tool armed | Text size | picked 18 pt | dom, pixels, desk, saved |  |
| skip | Right panel, text tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, text tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, text tool armed | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, text tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, text tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Snap settings | Snapping F3 | clicked | dom, pixels |  |
| ok | Snap settings | Lock to 45° | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Snap tracking F11 | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Polar tracking F10 | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Every 90° | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Every 45° | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Every 30° | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Every 22.5° | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Every 15° | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Every 10° | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Every 5° | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Endpoint | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Midpoint | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Center | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Intersection | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Quadrant | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Perpendicular | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Tangent | clicked | dom, pixels, desk, saved |  |
| ok | Snap settings | Nearest | clicked | dom, pixels, desk, saved |  |
| ok | Dock menu: shapes | Rectangle R ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: shapes | Circle C ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: shapes | Circle tangent to 2 TTR ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: shapes | Circle tangent to 3 TTT ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: shapes | Polygon POL ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: shapes | Cloud G ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: shapes | Hatch H ↵ | clicked | dom, pixels, desk |  |
| ok | Device context menu | Leave Viewport | clicked | dom, pixels, desk |  |
| ok | Device context menu | Move to Sheet… | clicked | pixels, desk |  |
| ok | Device context menu | Duplicate | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | Send to closet… | clicked by script: the pointer could not reach it | pixels, desk |  |
| ok | Device context menu | Typical… | clicked | pixels, desk |  |
| ok | Device context menu | Status… | clicked | pixels, desk |  |
| ok | Device context menu | Delete | clicked | dom, pixels, desk |  |
| ok | Device context menu | Delete | clicked by script: the pointer could not reach it, then answered "Cancel" | dom, pixels, desk |  |
| ok | Device context menu | Delete | clicked by script: the pointer could not reach it, then answered "Leave a gap" | dom, pixels, desk, saved |  |
| ok | Device context menu | Delete | clicked by script: the pointer could not reach it, then answered "Renumber" | dom, pixels, desk, saved |  |
| ok | Device context menu | ACP-1-02, Access panel, IDF 110 | clicked | dom, pixels, desk |  |
| ok | Device context menu | Device Door | clicked | dom, pixels, desk |  |
| ok | Device context menu | Block | picked Door (D) | dom, pixels, desk, saved |  |
| ok | Device context menu | Block | picked Door contact (DC) | dom, pixels, desk, saved |  |
| ok | Device context menu | Location | typed "Exterior 2" | dom, pixels, desk, saved |  |
| ok | Device context menu | Status | picked Existing to remain | dom, pixels, desk, saved |  |
| ok | Device context menu | Status | picked Existing to relocate | dom, pixels, desk, saved |  |
| ok | Device context menu | Status | picked Remove | dom, pixels, desk, saved |  |
| ok | Device context menu | Description | typed "Test 1" | dom, pixels, desk, saved |  |
| ok | Device context menu | Panel | clicked | dom, pixels, desk |  |
| ok | Device context menu | Panel | typed "Test 1" | dom, pixels, desk, saved |  |
| ok | Device context menu | Board and port | picked Reader 1 on board A (has CR-1-03 (D-1-03)) | dom, pixels, desk, saved |  |
| ok | Device context menu | Board and port | picked Reader 2 on board A (has CR-1-04 (D-1-04)) | dom, pixels, desk, saved |  |
| ok | Device context menu | Board and port | picked Reader 1 on board B | dom, pixels, desk, saved |  |
| ok | Device context menu | Board and port | picked Reader 2 on board B | dom, pixels, desk, saved |  |
| ok | Device context menu | Typical and cable | clicked | dom, pixels, desk |  |
| ok | Device context menu | Typical | picked Same as the Block: A1 | dom, pixels, desk, saved |  |
| ok | Device context menu | Typical | picked A1 Door, Card Reader Door, Electrified Mortise Lock | dom, pixels, desk, saved |  |
| ok | Device context menu | Typical | picked A3 Door, Verkada Main-Entrance Intercom Door, Electric Strike, REX Motion Sensor | dom, pixels, desk, saved |  |
| ok | Device context menu | Typical | picked N1 Camera, Interior Fixed Mini-Dome | dom, pixels, desk, saved |  |
| ok | Device context menu | Typical | picked N2 Camera, Verkada Outdoor Dome – Pole, Outdoor CAT6 | dom, pixels, desk, saved |  |
| ok | Device context menu | Typical | picked N3 Camera, Verkada CD53 Fixed Dome – Recessed or Surface Ceiling | dom, pixels, desk, saved |  |
| ok | Device context menu | Use default | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | Cable | typed "M" | dom, pixels |  |
| ok | Device context menu | More Position, Shows on, Layer | clicked | dom, pixels, desk |  |
| ok | Device context menu | Copy Ctrl C | clicked | dom, pixels, desk |  |
| ok | Device context menu | Cut Ctrl X | clicked | dom, pixels, desk |  |
| ok | Device context menu | Cut Ctrl X | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Device context menu | Cut Ctrl X | clicked, then answered "Leave a gap" | dom, pixels, desk, saved |  |
| ok | Device context menu | Cut Ctrl X | clicked, then answered "Renumber" | dom, pixels, desk, saved |  |
| skip | Device context menu | Paste Ctrl V | disabled | disabled here |  |
| skip | Device context menu | Paste in place Ctrl ⇧ V | disabled | disabled here |  |
| ok | Device context menu | Duplicate Ctrl D | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | Delete Del | clicked | dom, pixels, desk |  |
| ok | Device context menu | Delete Del | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Device context menu | Delete Del | clicked, then answered "Leave a gap" | dom, pixels, desk, saved |  |
| ok | Device context menu | Delete Del | clicked, then answered "Renumber" | dom, pixels, desk, saved |  |
| ok | Device context menu | Select similar | clicked | pixels, desk |  |
| ok | Device context menu | Transform | clicked | pixels, desk |  |
| ok | Device context menu | Group Ctrl G | clicked | dom, pixels, desk, saved |  |
| skip | Device context menu | Ungroup Ctrl ⇧ G | disabled | disabled here |  |
| ok | Device context menu | Arrange | clicked | pixels, desk |  |
| ok | Device context menu | Hide its Layer | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | Lock its Layer | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | Isolate its Layer | clicked | dom, pixels, desk, saved |  |
| ok | Device context menu | Match Layer… | clicked | dom, pixels, desk |  |
| ok | Device context menu | Move to Layer | clicked | pixels, desk |  |
| ok | Device context menu | Move to Sheet | clicked | pixels, desk |  |
| ok | Device context menu | Zoom to selection ⇧ Z | clicked | dom, pixels, desk |  |
| ok | Device context menu | Resize this Block… | clicked | pixels, desk |  |
| ok | Device context menu | Resize this Block… | clicked, then answered "Cancel" | pixels, desk |  |
| ok | Device context menu | Resize this Block… | clicked, then answered "Apply" | dom, pixels, desk, saved |  |
| ok | Device context menu | Renumber… | clicked | dom, pixels, desk |  |
| ok | Right panel on A3 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on A3 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on A3 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on A3 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A3 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on A3 | Sheet name | typed "Drawing List 2" | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on A3 | Lock | clicked | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on A3 | Detach | clicked | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on A3 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A3 | 25 Sheets | clicked | dom, pixels, desk |  |
| ok | Right panel on A3 | Drawing List | clicked | dom, pixels |  |
| offpaper | Right panel on A3 | Own Sheet | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on A3 | On Legend | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on A3 | Lists | clicked | dom, pixels |  |
| ok | Right panel on A3 | Attached documents 0 | clicked | dom, pixels, desk |  |
| ok | Right panel on A3 | Pending RFIs 0 | clicked | dom, pixels, desk |  |
| ok | Right panel on A3 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on A3 | Attach a PDF as a new row | gave it sweep-plan.pdf | dom, pixels, desk, saved | 25 pages became 26; words on page 3 |
| ok | Right panel on G3 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on G3 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on G3 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on G3 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G3 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on G3 | Sheet name | typed "Wall Layouts and Rack Elevations 2 of 2 2" | dom, pixels, desk, saved | words on page 3, 11 |
| offpaper | Right panel on G3 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on G3 | Detach | clicked | dom, pixels, desk, saved | words on page 4; drawing on page 11 |
| ok | Right panel on G3 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G3 | 16 Devices home here | clicked | dom, pixels, desk |  |
| ok | Right panel on G3 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on L1 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on L1 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on L1 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on L1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on L1 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on L1 | Sheet name | typed "Door Details 1 of 2 2" | dom, pixels, desk, saved | words on page 3, 19 |
| offpaper | Right panel on L1 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on L1 | Detach | clicked | dom, pixels, desk, saved | words on page 2, 15, 16, 17, 19 |
| ok | Right panel on L1 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on L1 | Card Reader Door, Electrified Mortise Lock, 5 Devices | clicked | dom, pixels, desk |  |
| ok | Right panel on L1 | Card Reader Door, Electric Strike, REX Motion Sensor, 1 Devi | clicked | dom, pixels, desk |  |
| ok | Right panel on L1 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on a system diagram | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on a system diagram | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on a system diagram | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on a system diagram | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a system diagram | Your Sheet | clicked | dom, pixels |  |
| ok | Right panel on a system diagram | Sheet name | typed "System Diagram 2" | dom, pixels, desk, saved | words on page 3, 7 |
| ok | Right panel on a system diagram | Building floor | typed "1.25" | dom, pixels |  |
| ok | Right panel on a system diagram | on | clicked | dom, pixels, desk, saved | 26 pages became 25; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a system diagram | More For Record, Duplicate | clicked | dom, pixels, desk |  |
| ok | Schedule card: door | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: door | Full width | clicked | dom, pixels, saved |  |
| ok | Schedule card: door | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: door | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Schedule card: door | on | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | on | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | Print Termination Enclosure earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| skip | Schedule card: door | on | disabled | disabled here |  |
| ok | Schedule card: door | Print Point Name earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | Print Floor earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | Print Point Description earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | Print Access Control Board earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | Print Device List earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | Print Cables earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | Print Access Control Board Terminations earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | Print Lock Power Terminations earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | Print Device Power Terminations earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | Print Typical Wiring Detail earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | Print Lock Type (Fail Safe/Secure) earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | Print Unlock on FA earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | Print Notes earlier | clicked | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | select\|data-print-sort=\|#0 | picked Termination Location | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | select\|data-print-sort=\|#0 | picked Termination Enclosure | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | select\|data-print-sort=\|#0 | picked Point Name | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | select\|data-print-sort=\|#0 | picked Floor | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | select\|data-print-sort=\|#0 | picked Point Description | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: door | select\|data-print-sort=\|#0 | picked Access Control Board | dom, pixels, desk, saved | words on page 17 |
| skip | Schedule card: door | on | disabled | disabled here |  |
| ok | Schedule card: door | Import .xlsx | clicked | dom, pixels, desk |  |
| ok | Schedule card: door | Import .xlsx | clicked | dom, pixels, desk |  |
| ok | Schedule card: door | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| ok | Schedule card: door | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx, then answered "Cancel" | dom, pixels, desk |  |
| offpaper | Schedule card: door | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: door | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: door | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, saved |  |
| ok | Schedule card: door | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: door | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it, then answered "Cancel" | dom, pixels, desk |  |
| ok | Schedule card: door | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| offpaper | Schedule card: door | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | no change |
| ok | Schedule card: door | button\|data-paste-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | words on page 10, 11, 14, 15, 16, 17 |
| ok | Schedule card: door | button\|data-fill-rooms=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: door | Close the schedule | clicked | dom, pixels, desk |  |
| ok | Schedule card: door | CR-1-01 | typed "CR-1-91" in the Tag cell | dom, pixels, desk, saved | words on page 4, 6, 12 |
| ok | Schedule card: door | Card reader (CR) | picked "DOOR (D)" in the Type cell | dom, pixels, desk, saved | words on page 2, 4, 6, 12 |
| skip | Schedule card: door | B01 | disabled | disabled here |  |
| ok | Schedule card: door | Main Entry | typed "Main Entry 2" in the Door cell | dom, pixels, desk, saved | words on page 4, 6, 10, 14, 15, 16… |
| skip | Schedule card: door | CR-1-01 | disabled | disabled here |  |
| skip | Schedule card: door | DC-1-01 | disabled | disabled here |  |
| skip | Schedule card: door | MD-1-01 | disabled | disabled here |  |
| ok | Schedule card: door | Exterior | typed "Exterior 2" in the Location cell | dom, pixels, desk, saved | words on page 12, 17 |
| ok | Schedule card: door | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Schedule card: amps | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: amps | Full width | clicked | dom, pixels, saved |  |
| ok | Schedule card: amps | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | words on page 17 |
| refused | Schedule card: amps | Import .xlsx | clicked | dom, pixels, desk |  |
| refused | Schedule card: amps | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| offpaper | Schedule card: amps | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: amps | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: amps | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, saved |  |
| refused | Schedule card: amps | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: amps | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: amps | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: amps | Close the schedule | clicked | dom, pixels, desk |  |
| ok | Color popover: fill | Black | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: fill | Dark gray | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: fill | Gray | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: fill | Light gray | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: fill | White | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: fill | Navy | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: fill | Red | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: fill | Orange | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: fill | Yellow | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: fill | Green | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: fill | Blue | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: fill | Purple | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: fill | Hex code | typed "#d03030" | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: fill | Opacity in percent | typed "125" | pixels, desk |  |
| ok | Equipment Stencil | Search parts | typed "Test 1" | dom, pixels |  |
| ok | Equipment Stencil | Plywood, 4 x 8 48 x 96 in | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Plywood, 4 x 4 48 x 48 in | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Wiring Trough, 4 ft 48 x 4 in | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Wall Rack, 6U Middle Atlantic · 6U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Wall Rack, 12U Middle Atlantic EWR-12-17SD · 12U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Wall Rack, 18U Middle Atlantic · 18U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Wall Rack, 40U Chatsworth 11792-712 · 40U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Two-Post Rack Panduit R2P · 45U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Patch Panel, 24P, CAT6 Panduit CPP24FMWBLY + CJ688TGBL · 1U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Patch Panel, 24P, CAT6A Panduit CPP24FMWBLY + CJ6X88TGBL · 1 | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | PoE Switch, 48P HPE Aruba JL675A · 1U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | PoE Switch, 48P Cisco Meraki MS130-48P · 1U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | PoE Switch, 24P Cisco Meraki MS130-24P · 1U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Cable Manager Panduit NM2 · 2U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Fiber Enclosure Leviton 5R1UD-S12 · 1U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | PDU APC AP9562 · 1U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | UPS APC SMX2000LVUS · 2U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | NVR 2U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | UPS APC SMT1500RM2U · 2U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | UPS APC SMT3000RM2U · 2U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | PDU APC AP7900B · 1U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Fiber Enclosure Belden ECX-02U · 2U | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | AC12 Verkada AC12 · 6.9 x 6.9 in | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | AC41 Verkada AC41 · 12.6 x 16.4 in | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | AC42 Verkada AC42 · 12.6 x 16.4 in | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | AC43 Verkada AC43 · 12.6 x 16.4 in | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | AC62 Verkada AC62 · 19.7 x 30.5 in | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Lock Power Altronix AL600ULACM · 12.2 x 15.5 in | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | BP52 Verkada BP52 · 12.7 x 21.9 in | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Trove2M2 Altronix Trove2M2 · 21.5 x 27.3 in | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | E8M2 LifeSafety Power E8M2 · 30 x 36 in | clicked | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | OWN-NVR-9 | typed "Test 1" | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | input\|name=maker\|type=text\|#0 | typed "Test 1" | dom, pixels |  |
| ok | Equipment Stencil | Owner's recorder | typed "Test 1" | dom, pixels |  |
| ok | Equipment Stencil | button\|type=submit\|#0 | clicked | dom, pixels |  |
| ok | Equipment Stencil | Scale | picked 1/2" = 1'-0" | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Scale | picked 3/4" = 1'-0" | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Scale | picked 1 1/2" = 1'-0" | dom, pixels, desk, saved |  |
| ok | Equipment Stencil | Scale | picked 3" = 1'-0" | dom, pixels, desk, saved |  |
| ok | Issue dialog, whole set | ACP-1-02, Access panel, IDF 110 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Issue dialog, whole set | Close | clicked | dom, pixels, desk |  |
| quiet | Issue dialog, whole set | on | clicked | dom |  |
| ok | Issue dialog, whole set | on | clicked | dom, pixels, desk |  |
| ok | Issue dialog, whole set | Show me | clicked | dom, pixels, desk |  |
| ok | Issue dialog, whole set | on | clicked | dom, pixels, desk |  |
| ok | Issue dialog, whole set | Revision | typed "1.25" | dom, pixels, desk, download |  |
| ok | Issue dialog, whole set | Date | typed "10/07/26" | dom, pixels, desk, download |  |
| ok | Issue dialog, whole set | Description | typed "Revision 1 2" | dom, pixels, desk, download |  |
| ok | Issue dialog, whole set | Reflects | typed "Sample drawings 2" | dom, pixels, desk, download |  |
| ok | Issue dialog, whole set | By | typed "EDC 2" | dom, pixels, desk, download |  |
| ok | Issue dialog, whole set | on | clicked | dom, pixels, desk |  |
| ok | Issue dialog, whole set | 10 | typed "12.5" | dom, pixels, desk, download |  |
| ok | Issue dialog, whole set | 0.3 | typed "0.38" | dom, pixels, desk, download |  |
| ok | Issue dialog, whole set | 0.06 | typed "0.08" | dom, pixels, desk, download |  |
| ok | Issue dialog, whole set | 0.35 | typed "0.44" | dom, pixels, desk, download |  |
| ok | Issue dialog, whole set | 0.48 | typed "0.6" | dom, pixels, desk, download |  |
| ok | Issue dialog, whole set | 0.28 | typed "0.35" | dom, pixels, desk, download |  |
| ok | Issue dialog, whole set | Cancel | clicked | dom, pixels, desk |  |
| broken | Issue dialog, whole set | Issue PDF | press | dom, pixels, desk, saved, download |  |
| ok | Schedule card: cable, real values | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: cable, real values | Full width | clicked | dom, pixels, saved |  |
| ok | Schedule card: cable, real values | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: cable, real values | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | 25 pages became 23; words on page 1, 2, 3, 4, 5, 6… |
| skip | Schedule card: cable, real values | on | disabled | disabled here |  |
| ok | Schedule card: cable, real values | on | clicked | dom, pixels, desk, saved | words on page 12, 13, 17 |
| ok | Schedule card: cable, real values | Print Cable earlier | clicked | dom, pixels, desk, saved | words on page 12, 13, 17 |
| ok | Schedule card: cable, real values | on | clicked | dom, pixels, desk, saved | words on page 12, 13, 17 |
| ok | Schedule card: cable, real values | Print Cable Type earlier | clicked | dom, pixels, desk, saved | words on page 12, 13, 17 |
| ok | Schedule card: cable, real values | Print From earlier | clicked | dom, pixels, desk, saved | words on page 12, 13, 17 |
| ok | Schedule card: cable, real values | Print Location earlier | clicked | dom, pixels, desk, saved | words on page 12, 13, 17 |
| ok | Schedule card: cable, real values | Print Termination Location earlier | clicked | dom, pixels, desk, saved | words on page 12, 13, 17 |
| ok | Schedule card: cable, real values | Print To earlier | clicked | dom, pixels, desk, saved | words on page 12, 13, 17 |
| ok | Schedule card: cable, real values | Print Terminations earlier | clicked | dom, pixels, desk, saved | words on page 12, 13, 17 |
| ok | Schedule card: cable, real values | Print Pathway earlier | clicked | dom, pixels, desk, saved | words on page 12, 13, 17 |
| ok | Schedule card: cable, real values | Print Length earlier | clicked | dom, pixels, desk, saved | words on page 12, 13, 17 |
| ok | Schedule card: cable, real values | Print Typical earlier | clicked | dom, pixels, desk, saved | words on page 12, 13, 17 |
| ok | Schedule card: cable, real values | Print Sheet earlier | clicked | dom, pixels, desk, saved | words on page 12, 13, 17 |
| ok | Schedule card: cable, real values | select\|data-print-sort=\|#0 | picked Cable Tag | dom, pixels, desk, saved | words on page 12, 17 |
| ok | Schedule card: cable, real values | select\|data-print-sort=\|#0 | picked Cable | dom, pixels, desk, saved | words on page 12, 13, 17 |
| ok | Schedule card: cable, real values | select\|data-print-sort=\|#0 | picked Cable Type | dom, pixels, desk, saved | words on page 12, 13, 17 |
| ok | Schedule card: cable, real values | select\|data-print-sort=\|#0 | picked From | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: cable, real values | select\|data-print-sort=\|#0 | picked Location | dom, pixels, desk, saved | words on page 12, 13, 17 |
| ok | Schedule card: cable, real values | select\|data-print-sort=\|#0 | picked Termination Location | dom, pixels, desk, saved | words on page 12, 17 |
| skip | Schedule card: cable, real values | on | disabled | disabled here |  |
| refused | Schedule card: cable, real values | Import .xlsx | clicked | dom, pixels, desk |  |
| refused | Schedule card: cable, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| offpaper | Schedule card: cable, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: cable, real values | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: cable, real values | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, saved |  |
| refused | Schedule card: cable, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: cable, real values | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: cable, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: cable, real values | Close the schedule | clicked | dom, pixels, desk |  |
| ok | Schedule card: cable, real values | C-01-01 | typed "C-01-91" in the Cable Tag cell | dom, pixels, desk, saved | words on page 12, 17 |
| skip | Schedule card: cable, real values | A1 | disabled | disabled here |  |
| skip | Schedule card: cable, real values | Ethernet, Data (CAT 6), 23AWG – 4P | disabled | disabled here |  |
| skip | Schedule card: cable, real values | C-1-01 | disabled | disabled here |  |
| ok | Schedule card: cable, real values | Corridor | typed "Corridor 2" in the Location cell | dom, pixels, desk, saved | words on page 8, 12, 21 |
| skip | Schedule card: cable, real values | IDF 1 (110) | disabled | disabled here |  |
| skip | Schedule card: cable, real values | SW-1-02 port 1 | disabled | disabled here |  |
| skip | Schedule card: cable, real values | td\|data-x=7\|data-y=0\|#0 | disabled | disabled here |  |
| skip | Schedule card: cable, real values | Home run to IDF 1 | disabled | disabled here |  |
| skip | Schedule card: cable, real values | 137 ft | disabled | disabled here |  |
| skip | Schedule card: cable, real values | N1 | disabled | disabled here |  |
| skip | Schedule card: cable, real values | B01 | disabled | disabled here |  |
| ok | Schedule card: cable, real values | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Right panel on G2 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on G2 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on G2 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on G2 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G2 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on G2 | Sheet name | typed "Wall Layouts and Rack Elevations 1 of 2 2" | dom, pixels, desk, saved | words on page 3, 10 |
| offpaper | Right panel on G2 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on G2 | Detach | clicked | dom, pixels, desk, saved | words on page 4; drawing on page 10 |
| ok | Right panel on G2 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G2 | 28 Devices home here | clicked | dom, pixels, desk |  |
| ok | Right panel on G2 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A3 that is out of date | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A3 that is out of date | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel on a locked A3 that is out of date | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel on a locked A3 that is out of date | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A3 that is out of date | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on a locked A3 that is out of date | Sheet name | typed "Drawing List 2" | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on a locked A3 that is out of date | Update | clicked | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on a locked A3 that is out of date | Compare | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A3 that is out of date | Detach | clicked | dom, pixels, desk, saved | drawing on page 3 |
| ok | Right panel on a locked A3 that is out of date | on | clicked | dom, pixels, desk, saved | 26 pages became 25; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A3 that is out of date | 26 Sheets | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A3 that is out of date | Drawing List | clicked | dom, pixels |  |
| offpaper | Right panel on a locked A3 that is out of date | Own Sheet | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on a locked A3 that is out of date | On Legend | clicked | dom, pixels, desk, saved | 26 pages became 25; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A3 that is out of date | Lists | clicked | dom, pixels |  |
| ok | Right panel on a locked A3 that is out of date | Attached documents 0 | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A3 that is out of date | Pending RFIs 0 | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A3 that is out of date | More For Record, How it is made | clicked | dom, pixels |  |
| ok | Right panel on a locked A3 that is out of date | Attach a PDF as a new row | gave it sweep-plan.pdf | dom, pixels, desk, saved | 26 pages became 27 |
| ok | Right panel on paper: arrow | Outline color | clicked | dom, pixels, desk |  |
| ok | Right panel on paper: arrow | Outline weight | picked 0.008 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: arrow | Outline weight | picked 0.010 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: arrow | Outline weight | picked 0.012 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: arrow | Outline weight | picked 0.020 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: arrow | Outline weight | picked 0.030 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: arrow | Outline weight | picked 0.050 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: arrow | Outline dash | picked Dashed | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: arrow | Outline dash | picked Dash-dot | dom, pixels, desk, saved | drawing on page 4 |
| unseen | Right panel on paper: arrow | Arrowhead at the start | picked Solid | dom, pixels, saved | drawing on page 4 |
| unseen | Right panel on paper: arrow | Arrowhead at the start | picked Open | dom, pixels, saved | drawing on page 4 |
| unseen | Right panel on paper: arrow | Arrowhead at the start | picked Circle | dom, pixels, saved | drawing on page 4 |
| unseen | Right panel on paper: arrow | Arrowhead at the end | picked None | dom, pixels, saved | drawing on page 4 |
| unseen | Right panel on paper: arrow | Arrowhead at the end | picked Open | dom, pixels, saved | drawing on page 4 |
| unseen | Right panel on paper: arrow | Arrowhead at the end | picked Circle | dom, pixels, saved | drawing on page 4 |
| ok | Rectangle context menu | Copy Ctrl C | clicked | dom, pixels, desk |  |
| ok | Rectangle context menu | Cut Ctrl X | clicked | dom, pixels, desk, saved | drawing on page 4 |
| skip | Rectangle context menu | Paste Ctrl V | disabled | disabled here |  |
| skip | Rectangle context menu | Paste in place Ctrl ⇧ V | disabled | disabled here |  |
| ok | Rectangle context menu | Duplicate Ctrl D | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Rectangle context menu | Delete Del | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Rectangle context menu | Select similar | clicked | pixels, desk |  |
| ok | Rectangle context menu | Transform | clicked | pixels, desk |  |
| offpaper | Rectangle context menu | Group Ctrl G | clicked | dom, pixels, desk, saved | no change |
| skip | Rectangle context menu | Ungroup Ctrl ⇧ G | disabled | disabled here |  |
| ok | Rectangle context menu | Arrange | clicked | pixels, desk |  |
| ok | Rectangle context menu | Hide its Layer | clicked | dom, pixels, desk, saved | drawing on page 4 |
| offpaper | Rectangle context menu | Lock its Layer | clicked | dom, pixels, desk, saved | no change |
| ok | Rectangle context menu | Isolate its Layer | clicked | dom, pixels, desk, saved | words on page 4 |
| ok | Rectangle context menu | Match Layer… | clicked | dom, pixels, desk |  |
| ok | Rectangle context menu | Move to Layer | clicked | pixels, desk |  |
| ok | Rectangle context menu | Zoom to selection ⇧ Z | clicked | dom, pixels, desk |  |
| ok | Selection bar (several devices) | Move to Sheet… | clicked | pixels, desk |  |
| ok | Selection bar (several devices) | Duplicate | clicked | dom, pixels, desk, saved | words on page 4, 6, 10, 11, 12, 13… |
| ok | Selection bar (several devices) | Send to closet… | clicked | pixels, desk |  |
| ok | Selection bar (several devices) | Typical… | clicked | pixels, desk |  |
| ok | Selection bar (several devices) | Status… | clicked | pixels, desk |  |
| ok | Selection bar (several devices) | Delete | clicked | dom, pixels, desk |  |
| quiet | Selection bar (several devices) | Delete | clicked, then answered "Cancel" | dom |  |
| ok | Selection bar (several devices) | Delete | clicked, then answered "Leave a gap" | dom, pixels, desk, saved | 25 pages became 23; words on page 1, 2, 3, 4, 5, 6… |
| ok | Selection bar (several devices) | Delete | clicked, then answered "Renumber" | dom, pixels, desk, saved | 25 pages became 23; words on page 1, 2, 3, 4, 5, 6… |
| ok | Left panel on paper: schedules | Camera Schedule 23 cameras | clicked | dom, pixels, desk |  |
| ok | Left panel on paper: schedules | Door Schedule 6 doors | clicked | dom, pixels, desk |  |
| ok | Left panel on paper: schedules | Patching Schedule 42 IP Devices | clicked | dom, pixels, desk |  |
| ok | Left panel on paper: schedules | Access Control Point Schedule Card readers · 7 doors | clicked | dom, pixels, desk |  |
| ok | Left panel on paper: schedules | Cable Schedule 67 cables | clicked | dom, pixels, desk |  |
| ok | Left panel on paper: schedules | AV and Paging Schedule 1 Device | clicked | dom, pixels, desk |  |
| ok | Left panel on paper: schedules | Device Count and BOM 55 Devices | clicked | dom, pixels, desk |  |
| ok | Left panel on paper: schedules | LENS Device Schedule 0 Devices | clicked | dom, pixels, desk |  |
| ok | Left panel on paper: schedules | Paging Zone Schedule 0 zones | clicked | dom, pixels, desk |  |
| ok | Left panel on paper: schedules | Amplifier Schedule 0 channels | clicked | dom, pixels, desk |  |
| ok | Left panel on paper: schedules | Station Schedule 0 stations | clicked | dom, pixels, desk |  |
| ok | Left panel on paper: schedules | Clock Schedule 0 clocks | clicked | dom, pixels, desk |  |
| ok | Left panel on paper: schedules | Demolition List 0 Devices to remove | clicked | dom, pixels, desk |  |
| ok | Left panel on paper: schedules | Enclosure Schedule 6 enclosures | clicked | dom, pixels, desk |  |
| ok | Left panel on paper: schedules | Board and Power Supply 12 boards | clicked | dom, pixels, desk |  |
| ok | Left panel on paper: schedules | Termination 7 doors | clicked | dom, pixels, desk |  |
| ok | Left panel on paper: schedules | Cable Types 37 cable types | clicked | dom, pixels, desk |  |
| ok | Color popover: a Rectangle's fill | Black | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Rectangle's fill | Dark gray | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Rectangle's fill | Gray | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Rectangle's fill | Light gray | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Rectangle's fill | White | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Rectangle's fill | Navy | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Rectangle's fill | Red | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Rectangle's fill | Orange | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Rectangle's fill | Yellow | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Rectangle's fill | Green | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Rectangle's fill | Blue | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Rectangle's fill | Purple | clicked | dom, pixels, desk, saved |  |
| ok | Color popover: a Rectangle's fill | Hex code | typed "#d03030" | dom, pixels, desk, saved |  |
| ok | Color popover: a Rectangle's fill | Opacity in percent | typed "125" | pixels, desk |  |
| ok | More beside the rail on C01, the riser | Close | clicked | dom, pixels, desk |  |
| ok | More beside the rail on C01, the riser | Made by Plot | clicked | dom, pixels, desk |  |
| ok | More beside the rail on C01, the riser | Main closet. Backbone cables run here. | picked IDF 1 (110) | dom, pixels, desk, saved | words on page 4, 6, 7, 8, 9, 10… |
| ok | More beside the rail on C01, the riser | on | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | More beside the rail on C01, the riser | on | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | More beside the rail on C01, the riser | on | clicked | dom, pixels, desk, saved | words on page 6 |
| ok | More beside the rail on C01, the riser | This Sheet | clicked | dom, pixels, desk |  |
| ok | More beside the rail on C01, the riser | Off | clicked | dom, pixels, desk, saved | words on page 6 |
| dead | More beside the rail on C01, the riser | On | clicked | nothing |  |
| ok | Cable Types window | Close | clicked | dom, pixels, desk |  |
| offpaper | Cable Types window | Open the Cable Types table | clicked | dom, pixels, desk, saved | no change |
| ok | Cable Types window | New Cable Type code. Enter adds it | typed "Test 1" | dom, pixels, desk |  |
| ok | Print menu on the Cable Schedule | Go to G04 | clicked | dom, pixels, desk |  |
| ok | Print menu on the Cable Schedule | Take off the set | clicked | dom, pixels, desk, saved | 25 pages became 23; words on page 1, 2, 3, 4, 5, 6… |
| ok | Left panel: schedules | Camera Schedule 23 cameras | clicked | dom, pixels, desk |  |
| ok | Left panel: schedules | Door Schedule 6 doors | clicked | dom, pixels, desk |  |
| ok | Left panel: schedules | Patching Schedule 42 IP Devices | clicked | dom, pixels, desk |  |
| ok | Left panel: schedules | Access Control Point Schedule Card readers · 7 doors | clicked | dom, pixels, desk |  |
| ok | Left panel: schedules | Cable Schedule 67 cables | clicked | dom, pixels, desk |  |
| ok | Left panel: schedules | AV and Paging Schedule 1 Device | clicked | dom, pixels, desk |  |
| ok | Left panel: schedules | Device Count and BOM 55 Devices | clicked | dom, pixels, desk |  |
| ok | Left panel: schedules | LENS Device Schedule 0 Devices | clicked | dom, pixels, desk |  |
| ok | Left panel: schedules | Paging Zone Schedule 0 zones | clicked | dom, pixels, desk |  |
| ok | Left panel: schedules | Amplifier Schedule 0 channels | clicked | dom, pixels, desk |  |
| ok | Left panel: schedules | Station Schedule 0 stations | clicked | dom, pixels, desk |  |
| ok | Left panel: schedules | Clock Schedule 0 clocks | clicked | dom, pixels, desk |  |
| ok | Left panel: schedules | Demolition List 0 Devices to remove | clicked | dom, pixels, desk |  |
| ok | Left panel: schedules | Enclosure Schedule 6 enclosures | clicked | dom, pixels, desk |  |
| ok | Left panel: schedules | Board and Power Supply 12 boards | clicked | dom, pixels, desk |  |
| ok | Left panel: schedules | Termination 7 doors | clicked | dom, pixels, desk |  |
| ok | Left panel: schedules | Cable Types 37 cable types | clicked | dom, pixels, desk |  |
| ok | Right panel: wall | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: wall | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel: wall | Issue | clicked, then answered "Cancel" | dom |  |
| broken | Right panel: wall | Issue | clicked | dom, pixels, desk, download |  |
| ok | Right panel: wall | Selection Wall | clicked | dom, pixels |  |
| unseen | Right panel: wall | Layer | picked Cameras | dom, pixels, saved |  |
| unseen | Right panel: wall | Layer | picked Doors | dom, pixels, saved |  |
| unseen | Right panel: wall | Layer | picked Motions | dom, pixels, saved |  |
| unseen | Right panel: wall | Layer | picked Buttons | dom, pixels, saved |  |
| unseen | Right panel: wall | Layer | picked ACP | dom, pixels, saved |  |
| unseen | Right panel: wall | Layer | picked Intercoms | dom, pixels, saved |  |
| ok | Right panel: wall | Show in Layers | clicked | dom, pixels, desk |  |
| ok | Right panel: wall | Modify | clicked | dom, pixels |  |
| ok | Right panel: wall | Wall length | typed "121.25" | dom, pixels, desk, saved |  |
| ok | Right panel: wall | Wall thickness | typed "7.5" | dom, pixels, desk, saved |  |
| ok | Right panel: wall | Style | clicked | dom, pixels, saved |  |
| ok | Right panel: wall | Fill color | clicked | dom, pixels, desk |  |
| ok | Right panel: wall | Fill type | clicked | pixels |  |
| ok | Right panel: wall | Outline color | clicked by script: the pointer could not reach it | pixels, desk |  |
| ok | Right panel: wall | Outline weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel: wall | Outline weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel: wall | Outline weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel: wall | Outline weight | picked 0.015 in | dom, pixels, desk, saved |  |
| ok | Right panel: wall | Outline weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel: wall | Outline weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel: wall | Outline dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel: wall | Outline dash | picked Dash-dot | dom, pixels, desk, saved |  |
| ok | Right panel: wall | Openings 0 | clicked | dom, pixels, saved |  |
| ok | Right panel: wall | Undo Draw Walls | clicked | dom, pixels, desk, saved |  |
| skip | Right panel: wall | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: wall | Snap is on | clicked | dom, pixels |  |
| ok | Right panel: wall | Snap settings | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: wall | Zoom and Drawing Scale | clicked | dom, pixels, saved |  |
| ok | Right panel: circle | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: circle | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel: circle | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel: circle | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel: circle | Selection Circle | clicked | dom, pixels |  |
| broken | Right panel: circle | Layer | pick | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:39343/index.html?reset |  |
| unseen | Right panel: circle | Layer | picked Doors | dom, pixels, saved |  |
| unseen | Right panel: circle | Layer | picked Motions | dom, pixels, saved |  |
| unseen | Right panel: circle | Layer | picked Buttons | dom, pixels, saved |  |
| unseen | Right panel: circle | Layer | picked ACP | dom, pixels, saved |  |
| unseen | Right panel: circle | Layer | picked Intercoms | dom, pixels, saved |  |
| ok | Right panel: circle | Show in Layers | clicked | dom, pixels, desk |  |
| ok | Right panel: circle | Modify | clicked | dom, pixels |  |
| ok | Right panel: circle | X | typed "2.74" | dom, pixels, desk, saved |  |
| ok | Right panel: circle | Y | typed "-3.54" | dom, pixels, desk, saved |  |
| ok | Right panel: circle | Width | typed "137.5" | dom, pixels, desk, saved |  |
| ok | Right panel: circle | Height | typed "137.5" | dom, pixels, desk, saved |  |
| ok | Right panel: circle | Style | clicked | dom, pixels |  |
| ok | Right panel: circle | Fill color: none | clicked | dom, pixels, desk |  |
| ok | Right panel: circle | Fill type | clicked | pixels |  |
| ok | Right panel: circle | Outline color | clicked by script: the pointer could not reach it | pixels, desk |  |
| ok | Right panel: circle | Outline weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel: circle | Outline weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel: circle | Outline weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel: circle | Outline weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel: circle | Outline weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel: circle | Outline weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel: circle | Outline dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel: circle | Outline dash | picked Dash-dot | dom, pixels, desk, saved |  |
| ok | Right panel: circle | Border | picked Cloud | dom, pixels, desk, saved |  |
| ok | Right panel: circle | Undo Draw Circle | clicked | dom, pixels, desk, saved |  |
| skip | Right panel: circle | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: circle | Snap is on | clicked | dom, pixels |  |
| ok | Right panel: circle | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel: circle | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel: table | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: table | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel: table | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel: table | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel: table | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel: table | Sheet name | typed "Cable Schedule 1 of 2 2" | dom, pixels, desk, saved |  |
| ok | Right panel: table | Lock | clicked | dom, pixels, desk, saved |  |
| broken | Right panel: table | Detach | press | dom, pixels, desk, saved |  |
| ok | Right panel: table | on | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: table | Cable Schedule | clicked | dom, pixels, desk, saved |  |
| ok | Right panel: table | More For Record, How it is made | clicked | dom, pixels, desk |  |
| skip | Right panel: table | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel: table | Nothing to redo | disabled | disabled here |  |
| ok | Right panel: table | Snap is on | clicked | dom, pixels |  |
| ok | Right panel: table | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel: table | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel, arrow tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, arrow tool armed | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel, arrow tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel, arrow tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, arrow tool armed | Next shape | clicked | dom, pixels |  |
| ok | Right panel, arrow tool armed | Navy | clicked | dom, saved |  |
| ok | Right panel, arrow tool armed | Black | clicked | dom, pixels, saved |  |
| broken | Right panel, arrow tool armed | Red | press | could not finish: page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at http://127.0.0.1:39343/index.html?reset |  |
| broken | Right panel, arrow tool armed | Blue | press | could not finish: page.evaluate: Target page, context or browser has been closed |  |
| ok | Right panel, arrow tool armed | More colors | clicked | dom, pixels, desk |  |
| ok | Right panel, arrow tool armed | Stroke weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Right panel, arrow tool armed | Stroke weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Right panel, arrow tool armed | Stroke weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Right panel, arrow tool armed | Stroke weight | picked 0.020 in | dom, pixels, desk, saved |  |
| ok | Right panel, arrow tool armed | Stroke weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Right panel, arrow tool armed | Stroke weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Right panel, arrow tool armed | Dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Right panel, arrow tool armed | Dash | picked Dash-dot | dom, pixels, desk, saved |  |
| skip | Right panel, arrow tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, arrow tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, arrow tool armed | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, arrow tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, arrow tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Right panel, pathway tool armed | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel, pathway tool armed | Issue | clicked | dom, pixels, desk |  |
| dead | Right panel, pathway tool armed | Issue | clicked, then answered "Cancel" | nothing |  |
| ok | Right panel, pathway tool armed | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download |  |
| ok | Right panel, pathway tool armed | Next shape | clicked | dom, pixels |  |
| skip | Right panel, pathway tool armed | Nothing to undo yet | disabled | disabled here |  |
| skip | Right panel, pathway tool armed | Nothing to redo | disabled | disabled here |  |
| ok | Right panel, pathway tool armed | Snap is on | clicked | dom, pixels |  |
| ok | Right panel, pathway tool armed | Snap settings | clicked | dom, pixels, desk |  |
| ok | Right panel, pathway tool armed | Zoom and Drawing Scale | clicked | dom, pixels |  |
| ok | Zoom and Drawing Scale | Zoom in Ctrl + | clicked | dom, pixels, desk |  |
| ok | Zoom and Drawing Scale | Zoom out Ctrl − | clicked | dom, pixels |  |
| ok | Zoom and Drawing Scale | Zoom to selection ⇧ Z | clicked | dom, pixels |  |
| ok | Zoom and Drawing Scale | Fit sheet Ctrl 0 | clicked | dom, pixels |  |
| ok | Zoom and Drawing Scale | Fit width | clicked | dom, pixels, desk |  |
| ok | Zoom and Drawing Scale | Zoom to 100% Ctrl 1 | clicked | dom, pixels, desk |  |
| ok | Zoom and Drawing Scale | Zoom to 50% | clicked | dom, pixels, desk |  |
| ok | Zoom and Drawing Scale | Zoom to 75% | clicked | dom, pixels, desk |  |
| ok | Zoom and Drawing Scale | Zoom to 150% | clicked | dom, pixels, desk |  |
| ok | Zoom and Drawing Scale | Zoom to 200% | clicked | dom, pixels, desk |  |
| ok | Zoom and Drawing Scale | Zoom to 400% | clicked | dom, pixels, desk |  |
| ok | Zoom and Drawing Scale | Minimap ⇧ M | clicked | dom, pixels, desk, saved |  |
| ok | Zoom and Drawing Scale | Calibrate Drawing Scale… | clicked | dom, pixels, desk |  |
| ok | Dock menu: annotate | Dimension D ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: annotate | Measure DI ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: annotate | Text box T ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: annotate | Callout K ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: annotate | Match line ML ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: annotate | Arrow A ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: annotate | Pen P ↵ | clicked | dom, pixels, desk |  |
| ok | Dock menu: annotate | Freehand | clicked | dom, pixels, desk |  |
| ok | Wall context menu | Leave Viewport | clicked | dom, pixels, desk |  |
| ok | Wall context menu | Duplicate | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Delete | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Selection Wall | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Layer | picked Cameras | dom, pixels, saved |  |
| ok | Wall context menu | Layer | picked Doors | dom, pixels, saved |  |
| ok | Wall context menu | Layer | picked Motions | dom, pixels, saved |  |
| ok | Wall context menu | Layer | picked Buttons | dom, pixels, saved |  |
| ok | Wall context menu | Layer | picked ACP | dom, pixels, saved |  |
| ok | Wall context menu | Layer | picked Intercoms | dom, pixels, saved |  |
| ok | Wall context menu | Show in Layers | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Modify | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Wall length | typed "121.25" | dom, pixels, desk, saved |  |
| ok | Wall context menu | Wall thickness | typed "7.5" | dom, pixels, desk, saved |  |
| ok | Wall context menu | Style | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Fill color | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Fill type | clicked | pixels, desk, saved |  |
| ok | Wall context menu | Outline color | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Outline weight | picked 0.008 in | dom, pixels, desk, saved |  |
| ok | Wall context menu | Outline weight | picked 0.010 in | dom, pixels, desk, saved |  |
| ok | Wall context menu | Outline weight | picked 0.012 in | dom, pixels, desk, saved |  |
| ok | Wall context menu | Outline weight | picked 0.015 in | dom, pixels, desk, saved |  |
| ok | Wall context menu | Outline weight | picked 0.030 in | dom, pixels, desk, saved |  |
| ok | Wall context menu | Outline weight | picked 0.050 in | dom, pixels, desk, saved |  |
| ok | Wall context menu | Outline dash | picked Dashed | dom, pixels, desk, saved |  |
| ok | Wall context menu | Outline dash | picked Dash-dot | dom, pixels, desk, saved |  |
| ok | Wall context menu | Openings 0 | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Undo Draw Walls | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Copy Ctrl C | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Cut Ctrl X | clicked | dom, pixels, desk, saved |  |
| skip | Wall context menu | Paste Ctrl V | disabled | disabled here |  |
| skip | Wall context menu | Paste in place Ctrl ⇧ V | disabled | disabled here |  |
| ok | Wall context menu | Duplicate Ctrl D | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Delete Del | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Select similar | clicked | pixels, desk |  |
| ok | Wall context menu | Transform | clicked | pixels, desk |  |
| ok | Wall context menu | Group Ctrl G | clicked | dom, pixels, desk, saved |  |
| skip | Wall context menu | Ungroup Ctrl ⇧ G | disabled | disabled here |  |
| ok | Wall context menu | Arrange | clicked | pixels, desk, saved |  |
| ok | Wall context menu | Hide its Layer | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Lock its Layer | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Isolate its Layer | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Match Layer… | clicked | dom, pixels, desk, saved |  |
| ok | Wall context menu | Move to Layer | clicked | pixels, desk, saved |  |
| ok | Wall context menu | Zoom to selection ⇧ Z | clicked | dom, pixels, desk, saved |  |
| ok | Right panel on B1 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on B1 | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel on B1 | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel on B1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on B1 | Your Sheet | clicked | dom, pixels |  |
| ok | Right panel on B1 | Sheet name | typed "First Floor Plan 2" | dom, pixels, desk, saved | words on page 3, 4 |
| ok | Right panel on B1 | Building floor | typed "1.25" | dom, pixels |  |
| ok | Right panel on B1 | Calibrate Drawing Scale | clicked | dom, pixels, desk |  |
| quiet | Right panel on B1 | Faded | clicked | dom |  |
| ok | Right panel on B1 | Color | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on B1 | Underlay opacity | set 40 | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on B1 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on B1 | More Floor plan, Trace, For Record, Duplicate | clicked | dom, pixels, desk |  |
| ok | Right panel on G4 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on G4 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on G4 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on G4 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G4 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on G4 | Sheet name | typed "Cable Schedule 1 of 2 2" | dom, pixels, desk, saved | words on page 3, 12 |
| offpaper | Right panel on G4 | Lock | clicked | dom, pixels, desk, saved | no change |
| broken | Right panel on G4 | Detach | press | dom, pixels, desk, saved | drawing on page 12 |
| ok | Right panel on G4 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| offpaper | Right panel on G4 | Cable Schedule | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on G4 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on N1 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on N1 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on N1 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on N1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on N1 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on N1 | Sheet name | typed "Camera Schedule 2" | dom, pixels, desk, saved | words on page 3, 21 |
| offpaper | Right panel on N1 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on N1 | Detach | clicked | dom, pixels, desk, saved | drawing on page 21 |
| ok | Right panel on N1 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| offpaper | Right panel on N1 | Camera Schedule | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on N1 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on a LENS riser | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on a LENS riser | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on a LENS riser | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on a LENS riser | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a LENS riser | Your Sheet | clicked | dom, pixels |  |
| ok | Right panel on a LENS riser | Sheet name | typed "LENS IP Riser 2" | dom, pixels, desk, saved | words on page 3, 7 |
| ok | Right panel on a LENS riser | Building floor | typed "1.25" | dom, pixels |  |
| ok | Right panel on a LENS riser | on | clicked | dom, pixels, desk, saved | 26 pages became 25; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a LENS riser | More For Record, Duplicate | clicked | dom, pixels, desk |  |
| ok | Schedule card: patching | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: patching | Full width | clicked | dom, pixels, saved |  |
| ok | Schedule card: patching | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: patching | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | 25 pages became 23; words on page 1, 2, 3, 4, 5, 6… |
| skip | Schedule card: patching | on | disabled | disabled here |  |
| ok | Schedule card: patching | on | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching | Print Description earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching | on | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching | Print Location earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching | Print Switch earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching | Print Switch port earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching | Print Patch-panel port earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching | Print VLAN earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching | Print IP earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching | Print Subnet mask earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching | Print Gateway earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching | Print MAC earlier | clicked | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching | select\|data-print-sort=\|#0 | picked Tag | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching | select\|data-print-sort=\|#0 | picked Description | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching | select\|data-print-sort=\|#0 | picked Location | dom, pixels, desk, saved | words on page 7, 8 |
| ok | Schedule card: patching | select\|data-print-sort=\|#0 | picked Switch | dom, pixels, desk, saved | words on page 7, 8 |
| offpaper | Schedule card: patching | select\|data-print-sort=\|#0 | picked Switch port | dom, pixels, desk, saved | no change |
| ok | Schedule card: patching | select\|data-print-sort=\|#0 | picked Patch-panel port | dom, pixels, desk, saved | words on page 7, 8 |
| skip | Schedule card: patching | on | disabled | disabled here |  |
| ok | Schedule card: patching | Import .xlsx | clicked | dom, pixels, desk |  |
| ok | Schedule card: patching | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| ok | Schedule card: patching | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx, then answered "Cancel" | dom, pixels, desk |  |
| offpaper | Schedule card: patching | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: patching | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: patching | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, saved |  |
| ok | Schedule card: patching | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: patching | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| offpaper | Schedule card: patching | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | no change |
| offpaper | Schedule card: patching | button\|data-paste-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved | no change |
| ok | Schedule card: patching | button\|data-fill-rooms=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| refused | Schedule card: patching | button\|data-apply-job-patching=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: patching | Close the schedule | clicked | dom, pixels, desk |  |
| skip | Schedule card: patching | MDF (120) | disabled | disabled here |  |
| ok | Schedule card: patching | ACP-1-01 | typed "ACP-1-91" in the Tag cell | dom, pixels, desk, saved | words on page 3, 4, 6, 7, 9, 10… |
| ok | Schedule card: patching | td\|data-x=2\|data-y=0\|#0 | typed "Sweep 3" in the Description cell | dom, pixels, desk, saved | words on page 7 |
| skip | Schedule card: patching | B01 | disabled | disabled here |  |
| ok | Schedule card: patching | MDF 120 | typed "MDF 120 2" in the Location cell | dom, pixels, desk, saved | words on page 7 |
| ok | Schedule card: patching | SW-1-01 | typed "SW-1-02" in the Switch cell | dom, pixels, desk, saved | words on page 7 |
| ok | Schedule card: patching | 26 | typed "33" in the Switch port cell | dom, pixels, desk, saved | words on page 7 |
| ok | Schedule card: patching | td\|data-x=7\|data-y=0\|#0 | typed "7" in the Patch-panel port cell | dom, pixels, desk, saved | words on page 7 |
| ok | Schedule card: patching | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Schedule card: stations | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: stations | Full width | clicked | dom, pixels, saved |  |
| ok | Schedule card: stations | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | words on page 17 |
| refused | Schedule card: stations | Import .xlsx | clicked | dom, pixels, desk |  |
| refused | Schedule card: stations | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| offpaper | Schedule card: stations | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: stations | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: stations | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, saved |  |
| refused | Schedule card: stations | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: stations | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: stations | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: stations | Close the schedule | clicked | dom, pixels, desk |  |
| ok | Color popover: outline | Black | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline | Dark gray | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline | Gray | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline | Light gray | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline | White | clicked | dom, pixels, desk, saved | drawing on page 4 |
| offpaper | Color popover: outline | Navy | clicked | dom, pixels, desk, saved | no change |
| ok | Color popover: outline | Red | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline | Orange | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline | Yellow | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline | Green | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline | Blue | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline | Purple | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline | Hex code | typed "#d03030" | dom, pixels, desk, saved | drawing on page 4 |
| ok | Color popover: outline | Opacity in percent | typed "125" | pixels, desk |  |
| ok | Right panel: a part on a hand wall layout | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel: a part on a hand wall layout | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel: a part on a hand wall layout | Issue | clicked, then answered "Cancel" | dom, pixels, desk |  |
| ok | Right panel: a part on a hand wall layout | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel: a part on a hand wall layout | Your Sheet | clicked | dom, pixels, desk |  |
| ok | Right panel: a part on a hand wall layout | Sheet name | typed "Wall Layout 2" | dom, pixels, desk, saved | words on page 3, 15 |
| ok | Right panel: a part on a hand wall layout | Building floor | typed "1.25" | dom, pixels, desk |  |
| ok | Right panel: a part on a hand wall layout | on | clicked | dom, pixels, desk, saved | 26 pages became 25; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel: a part on a hand wall layout | This is the wall for | picked MDF (120) | dom, pixels, desk, saved | words on page 6 |
| ok | Right panel: a part on a hand wall layout | This is the wall for | picked IDF 1 (110) | dom, pixels, desk, saved | words on page 6 |
| ok | Right panel: a part on a hand wall layout | More For Record, Duplicate | clicked | dom, pixels, desk |  |
| ok | View card over Devices | MDF (120) | typed "MDF (120) 2" | dom, pixels, desk, saved | words on page 4 |
| offpaper | View card over Devices | None MDF (120) IDF 1 (110) | picked None | dom, pixels, desk, saved | no change |
| ok | View card over Devices | None MDF (120) IDF 1 (110) | picked IDF 1 (110) | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 1/32" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 3/64" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 1/16" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 3/32" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 3/16" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 1/32" = 1'-0" 3/64" = 1'-0" 1/16" = 1'-0" 3/32" = 1'-0" 1/8" | picked 1/4" = 1'-0" | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 0° 90° 180° 270° | picked 90° | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 0° 90° 180° 270° | picked 180° | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | 0° 90° 180° 270° | picked 270° | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | None Box Cloud | picked Box | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | None Box Cloud | picked Cloud | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | Rectangle Draw a shape Notch top left Notch top right Notch | picked Draw a shape | dom, pixels, desk |  |
| ok | View card over Devices | Rectangle Draw a shape Notch top left Notch top right Notch | picked Notch top left | dom, pixels, desk, saved | drawing on page 4 |
| ok | View card over Devices | Rectangle Draw a shape Notch top left Notch top right Notch | picked Notch top right | dom, pixels, desk, saved | drawing on page 4 |
| ok | View card over Devices | Rectangle Draw a shape Notch top left Notch top right Notch | picked Notch bottom right | dom, pixels, desk, saved | drawing on page 4 |
| ok | View card over Devices | Rectangle Draw a shape Notch top left Notch top right Notch | picked Notch bottom left | dom, pixels, desk, saved | words on page 4 |
| offpaper | View card over Devices | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | View card over Devices | Pan | clicked | dom, pixels |  |
| ok | View card over Devices | on | clicked | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | on | clicked | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | on | clicked | dom, pixels, desk, saved | words on page 4 |
| ok | View card over Devices | Delete | clicked | dom, pixels, desk, saved | words on page 4 |
| ok | Schedule card: av, real values | Find a tag, room or IP | clicked | dom, pixels, desk |  |
| ok | Schedule card: av, real values | Full width | clicked | dom, pixels, saved |  |
| ok | Schedule card: av, real values | button\|data-put-schedule-sheets=\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: av, real values | button\|data-print-set=off\|type=button\|#0 | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Schedule card: av, real values | on | clicked | dom, pixels, desk, saved | words on page 17, 18 |
| ok | Schedule card: av, real values | on | clicked | dom, pixels, desk, saved | words on page 17, 18 |
| ok | Schedule card: av, real values | Print Floor earlier | clicked | dom, pixels, desk, saved | words on page 17, 18 |
| skip | Schedule card: av, real values | on | disabled | disabled here |  |
| ok | Schedule card: av, real values | Print Device Name earlier | clicked | dom, pixels, desk, saved | words on page 17, 18 |
| ok | Schedule card: av, real values | Print Description earlier | clicked | dom, pixels, desk, saved | words on page 17, 18 |
| ok | Schedule card: av, real values | Print Termination Location earlier | clicked | dom, pixels, desk, saved | words on page 17, 18 |
| ok | Schedule card: av, real values | Print Termination Board earlier | clicked | dom, pixels, desk, saved | words on page 17, 18 |
| ok | Schedule card: av, real values | Print Termination Port earlier | clicked | dom, pixels, desk, saved | words on page 17, 18 |
| ok | Schedule card: av, real values | Print Cable earlier | clicked | dom, pixels, desk, saved | words on page 17, 18 |
| ok | Schedule card: av, real values | Print Type earlier | clicked | dom, pixels, desk, saved | words on page 17, 18 |
| ok | Schedule card: av, real values | Print Manufacturer earlier | clicked | dom, pixels, desk, saved | words on page 17, 18 |
| ok | Schedule card: av, real values | Print Model Number earlier | clicked | dom, pixels, desk, saved | words on page 17, 18 |
| ok | Schedule card: av, real values | Print Tap earlier | clicked | dom, pixels, desk, saved | words on page 17, 18 |
| ok | Schedule card: av, real values | Print Cable Tag earlier | clicked | dom, pixels, desk, saved | words on page 17, 18 |
| ok | Schedule card: av, real values | Print IP Address earlier | clicked | dom, pixels, desk, saved | words on page 17, 18 |
| ok | Schedule card: av, real values | Print Notes earlier | clicked | dom, pixels, desk, saved | words on page 17, 18 |
| ok | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Location | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Floor | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Device Name | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Description | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Termination Location | dom, pixels, desk, saved | words on page 17 |
| ok | Schedule card: av, real values | select\|data-print-sort=\|#0 | picked Termination Board | dom, pixels, desk, saved | words on page 17 |
| skip | Schedule card: av, real values | on | disabled | disabled here |  |
| refused | Schedule card: av, real values | Import .xlsx | clicked | dom, pixels, desk |  |
| refused | Schedule card: av, real values | input\|data-import-schedule-xlsx=\|type=file\|#0 | gave it sweep-rows.xlsx | dom, pixels, desk |  |
| offpaper | Schedule card: av, real values | Export .xlsx | clicked | dom, pixels, desk, saved, download | no change |
| ok | Schedule card: av, real values | button\|data-forward=.schedule-card [data-open-find]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: av, real values | button\|data-forward=.schedule-card [data-schedule-wide]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, saved |  |
| refused | Schedule card: av, real values | button\|data-forward=.schedule-card [data-import-pick]\|role=menuitem\|type=button\|#0 | clicked by script: the pointer could not reach it | dom, pixels, desk |  |
| ok | Schedule card: av, real values | button\|data-schedule-to-pane=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk, saved |  |
| ok | Schedule card: av, real values | button\|data-copy-schedule=\|role=menuitem\|type=button\|#0 | clicked | dom, pixels, desk |  |
| ok | Schedule card: av, real values | Close the schedule | clicked | dom, pixels, desk |  |
| ok | Schedule card: av, real values | Exterior | typed "Exterior 2" in the Location cell | dom, pixels, desk, saved | words on page 7, 12, 13, 17, 18 |
| skip | Schedule card: av, real values | 1 | disabled | disabled here |  |
| ok | Schedule card: av, real values | IC-1-01 | typed "IC-1-91" in the Device Name cell | dom, pixels, desk, saved | words on page 4, 6, 7, 10, 12, 16… |
| ok | Schedule card: av, real values | Video Intercom | typed "Video Intercom 2" in the Description cell | dom, pixels, desk, saved | words on page 7, 17, 18 |
| skip | Schedule card: av, real values | MDF (120) | disabled | disabled here |  |
| skip | Schedule card: av, real values | SW-1-01 | disabled | disabled here |  |
| skip | Schedule card: av, real values | 25 | disabled | disabled here |  |
| ok | Schedule card: av, real values | A1, L2, L3, L4, E1, E2 | typed "A4" in the Cable cell | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| refused | Schedule card: av, real values | A3 | typed "A3 2" in the Type cell | dom, pixels, desk |  |
| skip | Schedule card: av, real values | Verkada | disabled | disabled here |  |
| skip | Schedule card: av, real values | TD53 | disabled | disabled here |  |
| skip | Schedule card: av, real values | td\|data-x=11\|data-y=0\|#0 | disabled | disabled here |  |
| skip | Schedule card: av, real values | IC-01-07, REX-D-01-07, DC-D-01-07, LU-D-01-07, IC-D-01-07, R | disabled | disabled here |  |
| ok | Schedule card: av, real values | td\|data-x=13\|data-y=0\|#0 | typed "10.1.20.45" in the IP Address cell | dom, pixels, desk, saved | words on page 7, 18 |
| skip | Schedule card: av, real values | td\|data-x=14\|data-y=0\|#0 | disabled | disabled here |  |
| ok | Schedule card: av, real values | Schedule cells | typed "Test 1" | dom, pixels |  |
| ok | Right panel on G3 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on G3 | Issue | clicked | dom, pixels, desk |  |
| quiet | Right panel on G3 | Issue | clicked, then answered "Cancel" | dom |  |
| ok | Right panel on G3 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G3 | Made by Plot | clicked | dom, pixels |  |
| ok | Right panel on G3 | Sheet name | typed "Wall Layouts and Rack Elevations 2 of 2 2" | dom, pixels, desk, saved | words on page 3, 11 |
| offpaper | Right panel on G3 | Lock | clicked | dom, pixels, desk, saved | no change |
| ok | Right panel on G3 | Detach | clicked | dom, pixels, desk, saved | words on page 4; drawing on page 11 |
| ok | Right panel on G3 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on G3 | 16 Devices home here | clicked | dom, pixels, desk |  |
| ok | Right panel on G3 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A1 | Sample School · open file Sample School.plt · click for the | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A1 | Issue | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A1 | Issue | clicked, then answered "Cancel" | dom, pixels |  |
| ok | Right panel on a locked A1 | Issue | clicked, then answered "Issue PDF" | dom, pixels, desk, saved, download | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A1 | Made by Plot | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A1 | Sheet name | typed "Cover Page 2" | dom, pixels, desk, saved | words on page 1, 3 |
| ok | Right panel on a locked A1 | Unlock | clicked | dom, pixels, desk, saved | words on page 1 |
| ok | Right panel on a locked A1 | Detach | clicked | dom, pixels, desk, saved | drawing on page 1 |
| ok | Right panel on a locked A1 | on | clicked | dom, pixels, desk, saved | 25 pages became 24; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A1 | Sample School | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A1 | Title block, on every Sheet | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A1 | Cover settings below | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A1 | Cover | clicked | dom, pixels, desk |  |
| ok | Right panel on a locked A1 | Job number. Prints as Project Number only when you type one | typed "SAMPLE-01 2" | dom, pixels, desk, saved | words on page 1, 2, 3, 4, 5, 6… |
| offpaper | Right panel on a locked A1 | Submittal number, like SE-011. Blank does not print | typed "SUB-001 2" | dom, pixels, desk, saved | no change |
| ok | Right panel on a locked A1 | What the set reflects, like Up to Bulletin 8 | typed "Sample drawings 2" | dom, pixels, desk, saved | words on page 3 |
| ok | Right panel on a locked A1 | Status | picked Submitted | dom, pixels, desk, saved | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A1 | Status | picked For Record | dom, pixels, desk, saved | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A1 | Status | picked As Built | dom, pixels, desk, saved | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A1 | Status | picked None | dom, pixels, desk, saved | words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on a locked A1 | More For Record, How it is made | clicked | dom, pixels, desk |  |
| ok | Right panel on paper: polyline | Outline color | clicked | dom, pixels, desk |  |
| ok | Right panel on paper: polyline | Outline weight | picked 0.008 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: polyline | Outline weight | picked 0.010 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: polyline | Outline weight | picked 0.012 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: polyline | Outline weight | picked 0.020 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: polyline | Outline weight | picked 0.030 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: polyline | Outline weight | picked 0.050 in | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: polyline | Outline dash | picked Dashed | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: polyline | Outline dash | picked Dash-dot | dom, pixels, desk, saved | drawing on page 4 |
| ok | Right panel on paper: several devices | Align left | clicked | dom, pixels, desk, saved | 25 pages became 26; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on paper: several devices | Align centers | clicked | dom, pixels, desk, saved | 25 pages became 26; words on page 1, 2, 3, 4, 5, 6… |
| ok | Right panel on paper: several devices | Align right | clicked | dom, pixels, desk, saved | words on page 4, 6, 10, 11, 12, 14… |
| ok | Right panel on paper: several devices | Align tops | clicked | dom, pixels, desk, saved | words on page 4, 12, 14, 17 |
| ok | Right panel on paper: several devices | Align middles | clicked | dom, pixels, desk, saved | words on page 4, 6, 11, 12, 14, 15… |
| ok | Right panel on paper: several devices | Align bottoms | clicked | dom, pixels, desk, saved | words on page 4, 6, 11, 12, 14, 15… |
| ok | Door context menu | Copy Ctrl C | clicked | dom, pixels, desk |  |
| ok | Door context menu | Cut Ctrl X | clicked | dom, pixels, desk, saved | drawing on page 4 |
| skip | Door context menu | Paste Ctrl V | disabled | disabled here |  |
| skip | Door context menu | Paste in place Ctrl ⇧ V | disabled | disabled here |  |
| ok | Door context menu | Duplicate Ctrl D | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Door context menu | Delete door Del | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Door context menu | Select similar | clicked | pixels, desk |  |
| ok | Door context menu | Transform | clicked | pixels, desk |  |
| offpaper | Door context menu | Group Ctrl G | clicked | dom, pixels, desk, saved | no change |
| skip | Door context menu | Ungroup Ctrl ⇧ G | disabled | disabled here |  |
| ok | Door context menu | Arrange | clicked | pixels, desk |  |
| ok | Door context menu | Hide the Openings Layer | clicked | dom, pixels, desk, saved | drawing on page 4 |
| offpaper | Door context menu | Lock the Openings Layer | clicked | dom, pixels, desk, saved | no change |
| ok | Door context menu | Zoom to selection ⇧ Z | clicked | dom, pixels, desk |  |
| ok | Selection bar (wall) | Duplicate | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Selection bar (wall) | Delete | clicked | dom, pixels, desk, saved | drawing on page 4 |
| ok | Every Done | Done on the Viewport strip | leaves Viewport mode; the Device he moved stays moved | the strip went; the Device kept its new spot |  |
| ok | Every Done | Done on the Title block strip | leaves Title block mode; the typed field is kept | the strip went; the systemsDescription field kept "Sweep Four" |  |
| ok | Every Done | Done on the Move plan strip | leaves Move plan for Viewport mode; the plan stays where he dragged it | the strip went; the plan kept its new place; back in Viewport mode |  |
| ok | Every Done | Done on a polyline's command bar | finishes the polyline with the points clicked, and puts the tool down | the strip went; 1 new Shape |  |
| ok | Every Done | Done on the place bar | stops placing; the block placed stays | the strip went; 1 Device placed |  |
| ok | Every Done | Done on Renumber, in click order | closes Renumber and gives the three Devices their new tags | Renumber closed; CR-1-01, DC-1-01, CR-1-02 became CR-1-02, DC-1-01, CR-1-01 |  |
| ok | Every Done | Done on a Typical's terminal editor | closes the editor and leaves the Typical as it was | it opened; Done closed it; the Typical is as it was |  |
| ok | Every Done | Done on a closet's card, after picking a rack | closes the card and keeps the rack picked | the card closed; the rack was kept |  |
| ok | Start to end, sweep 4 | Status… Remove on the selection bar | the Device prints its demolition X on B01 and is listed on the Demolition List | B01: words on page 1; Demolition List lists CR-1-01 |  |
| ok | Start to end, sweep 4 | Status Existing on a Device's right panel | B01 prints the Device screened with its E, and its schedule row says Existing | B01: words on page 1; a schedule says (Existing); saved status existing |  |
| ok | Start to end, sweep 4 | Duplicate B01 onto its own floor (page tab menu, Duplicate…) | both plans of the floor print a KEY PLAN | 2 pages print KEY PLAN |  |
| ok | Start to end, sweep 4 | Callout Box on a view's card | B01's plan draws the callout and its 1/B01 tag | B01: words on page 1 |  |
| ok | Start to end, sweep 4 | Callout Cloud on a view's card | B01's plan draws the callout and its 1/B01 tag | B01: words on page 1 |  |
| ok | Start to end, sweep 4 | Lock G04 (Cable Schedule), then move C-1-01 far | G04 prints as it was locked and its card offers Update | G04: no change; Update shows |  |
| ok | Start to end, sweep 4 | Update on a locked G04 after C-1-01 moved | G04 prints C-1-01's new length | G04: words on page 1 |  |
| ok | Start to end, sweep 4 | Compare on a locked G04 after C-1-01 moved | clouds the row that changed | 21 clouds |  |
| ok | Start to end, sweep 4 | Rename a page tab (double-click B02) | the Drawing List and B02's title block print the new name | Drawing List lists it; B02 prints it |  |
| ok | Start to end, sweep 4 | In the set off on G06 | G06 leaves the issued set and the Drawing List | 24 pages; G06 not printed; Drawing List drops G06 |  |
| ok | Start to end, sweep 4 | Every page in the note picker (Insert page) | each picked page prints its number in the note, never the {sheet:…} code | 44 pages picked; each printed its number |  |
| ok | Start to end, sweep 4 | A block found in the dock search (Blocks tab), then a click on the plan | places that block as a new Device | found "Camera"; 1 Device placed |  |
| ok | Note box, moved and resized | Note box: drag its body | the whole box moves, and the job keeps where | the box went -161 px across, 119 px down; saved: yes |  |
| ok | Note box, moved and resized | Note box: resize from the left side | the box grows to the left and its right side stays | left side -60 px; right side 0 px |  |
| ok | Title block Expand and floors below grade | Title block Expand: type in the big copy | the words land on the Sheet's title block and in the job | the Sheet reads "First Floor Plan Sweep"; saved: yes |  |
| ok | Title block Expand and floors below grade | Title block Expand: press it again | the big copy closes and the Sheet is back | the big copy closed |  |
| ok | Title block Expand and floors below grade | Add a Sheet on floor P1 | a Sheet one level below grade | 1 new Sheet; its floor is -1 (none) |  |
| ok | Title block Expand and floors below grade | Add a Sheet on floor 0 | it says how to type a floor and adds nothing | it said: Type a building floor of 1 or more, P1 for the first level below grade, M1 for a mezzanine or R for the roof.; 0 added |  |
| ok | More beside the rail on G04, a Cable Schedule | Close | clicked | dom, pixels, desk |  |
| ok | More beside the rail on G04, a Cable Schedule | Made by Plot | clicked | dom, pixels, desk |  |
| offpaper | More beside the rail on G04, a Cable Schedule | How each cable length rounds to whole feet | picked Up, unless a tenth of a foot over | dom, pixels, desk, saved | no change |
| offpaper | More beside the rail on G04, a Cable Schedule | How each cable length rounds to whole feet | picked To the nearest foot | dom, pixels, desk, saved | no change |
| ok | More beside the rail on G04, a Cable Schedule | This Sheet | clicked | dom, pixels, desk |  |
| ok | More beside the rail on G04, a Cable Schedule | Off | clicked | dom, pixels, desk, saved | words on page 12 |
| dead | More beside the rail on G04, a Cable Schedule | On | clicked | nothing |  |
| ok | Abbreviations window | Close | clicked | dom, pixels, desk |  |
| ok | Abbreviations window | Abbreviations | clicked | dom, pixels, desk |  |
| ok | Abbreviations window | Hide ACP on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide AP on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide C on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide CAT6 on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide CR on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide D on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide DC on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide FACP on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide GND on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide IC on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide IDF on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide IN on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide IP on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide LPS on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide MD on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide MDF on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide NC on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide NO on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide NVR on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide OSDP on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide OUT on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide PoE on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide PP on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide REX on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide SW on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide TBD on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide UPS on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide VLAN on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | Hide WAP on the Legend | clicked | dom, pixels, desk, saved | words on page 2 |
| ok | Abbreviations window | New abbreviation code | typed "Test 1" | dom, pixels, desk |  |
| ok | Abbreviations window | What the code means. Enter adds it | typed "Test 1" | dom, pixels, desk |  |
| wrong | A02's links into its Legend rows window | A02's Symbols link (12 kinds) | the Legend rows window opens, with that row in focus | window closed; focus on "" |  |
| ok | A02's links into its Legend rows window | A02: double-click a name on the Legend | the Legend rows window opens, with that row in focus | window open; focus on "Hide Fixed camera, interior (CD53) on the Legend", in it |  |
