# pass-a click log

Result: FAIL

| Viewport | Phase | Control | Result | Note |
| --- | --- | --- | --- | --- |
| desktop | empty desk | page overflow hidden | OK | overflow=hidden scrollWidth=1440 |
| desktop | empty desk | paper or pad on desk | FAIL | no .paper or .desk-paper-ghost |
| desktop | empty desk | HUD is not a capsule | FAIL | radius=999px size=92x35@674,7 |
| desktop | empty desk | labeled empty actions | OK | "Create Project\nOpen" |
| desktop | empty desk | Create Project vs HUD overlap | OK | clear |
| desktop | empty desk | Open vs HUD overlap | OK | clear |
| desktop | empty desk | File | OK | parent=BODY box=307x281@454,46 |
| desktop | empty desk | File menu vs desk actions | OK | clear |
| desktop | empty desk | Open (File menu) | OK | File form still up |
| desktop | empty desk | Create Project | OK | parent=BODY box=307x301@454,46 |
| desktop | empty desk | Create (File menu) | OK | Project on desk |
| desktop | after create | paper or pad on empty project desk | FAIL | still no paper ghost |
| desktop | project, no sheet | File | OK | parent=BODY box=307x498@486,46 |
| desktop | project, no sheet | Save | OK | clicked |
| desktop | project, no sheet | Rename | OK | clicked |
| desktop | project, no sheet | Open | OK | clicked |
| desktop | project, no sheet | Issue | OK | Issue dialog |
| desktop | project, no sheet | Stencil | OK | Stencil rail |
| desktop | project, no sheet | Stencil · Close | OK | closed |
| desktop | project, no sheet | Add Sheet | OK | Sheet on desk |
| desktop | sheet | Arch D paper larger than HUD | OK | paper={"w":1278,"h":852,"y":24} hud=449x35 |
| desktop | sheet | Select | OK | pressed |
| desktop | sheet | Draw | OK | parent=BODY box=224x533@600,46 |
| desktop | sheet | Draw · line | OK | aria-pressed=true |
| desktop | sheet | Draw · arrow | OK | aria-pressed=true |
| desktop | sheet | Draw · polyline | OK | aria-pressed=true |
| desktop | sheet | Draw · polygon | OK | aria-pressed=true |
| desktop | sheet | Draw · rectangle | OK | aria-pressed=true |
| desktop | sheet | Draw · circle | OK | aria-pressed=true |
| desktop | sheet | Draw · arc | OK | aria-pressed=true |
| desktop | sheet | Draw · pen | OK | aria-pressed=true |
| desktop | sheet | Draw · freehand | OK | aria-pressed=true |
| desktop | sheet | Draw · cloud | OK | aria-pressed=true |
| desktop | sheet | Draw · text | OK | aria-pressed=true |
| desktop | sheet | Draw · callout | OK | aria-pressed=true |
| desktop | sheet | Notes | OK | parent=BODY box=352x80@653,46 |
| desktop | sheet | Layers | OK | parent=BODY box=216x348@707,46 |
| desktop | sheet | Layers · eye | OK | eye |
| desktop | sheet | Layers · lock | OK | lock |
| desktop | sheet | Stencil | OK | rail |
| desktop | sheet | Stencil vs paper (allowed overlay rail) | OK | rail 196px |
| desktop | sheet | Stencil · block | OK | closed after pick |
| desktop | sheet | Sheets | OK | parent=BODY box=252x130@821,46 |
| desktop | sheet | More | OK | parent=BODY box=224x385@897,46 |
| desktop | sheet | More · Erase | OK | clicked |
| desktop | sheet | More · Trim | OK | clicked |
| desktop | sheet | More · Group | OK | clicked |
| desktop | sheet | More · Ungroup | OK | clicked |
| desktop | sheet | More · Duplicate | OK | Duplicate dialog |
| desktop | sheet | Schedules | OK | parent=BODY box=224x144@892,46 |
| desktop | sheet | Schedules · camera | OK | dock |
| desktop | sheet | Schedules · door | OK | dock |
| desktop | sheet | Schedules · patching | OK | dock |
| desktop | sheet | File | OK | parent=BODY box=307x498@583,46 |
| desktop | sheet | Issue | OK | Issue dialog |
| desktop | sheet | Add Sheet | OK | clicked |
| desktop | sheet | page scrollWidth | OK | scrollWidth=1440 |
| phone | empty desk | page overflow hidden | OK | overflow=hidden scrollWidth=390 |
| phone | empty desk | paper or pad on desk | FAIL | no .paper or .desk-paper-ghost |
| phone | empty desk | HUD is not a capsule | OK | radius=10px size=379x35@6,7 |
| phone | empty desk | labeled empty actions | OK | "Create Project\nOpen" |
| phone | empty desk | Create Project vs HUD overlap | OK | clear |
| phone | empty desk | Open vs HUD overlap | OK | clear |
| phone | empty desk | File | OK | parent=BODY box=307x281@12,46 |
| phone | empty desk | File menu vs desk actions | OK | clear |
| phone | empty desk | Open (File menu) | OK | File form still up |
| phone | empty desk | Create Project | OK | parent=BODY box=307x301@12,46 |
| phone | empty desk | Create (File menu) | OK | Project on desk |
| phone | after create | paper or pad on empty project desk | FAIL | still no paper ghost |
| phone | project, no sheet | File | OK | parent=BODY box=307x498@12,46 |
| phone | project, no sheet | Save | OK | clicked |
| phone | project, no sheet | Rename | OK | clicked |
| phone | project, no sheet | Open | OK | clicked |
| phone | project, no sheet | Issue | OK | Issue dialog |
| phone | project, no sheet | Stencil | OK | Stencil rail |
| phone | project, no sheet | Stencil · Close | OK | closed |
| phone | project, no sheet | Add Sheet | OK | Sheet on desk |
| phone | sheet | Arch D paper larger than HUD | OK | paper={"w":1242,"h":828,"y":8} hud=379x35 |
| phone | sheet | Select | OK | pressed |
| phone | sheet | Draw | OK | parent=BODY box=224x533@54,46 |
| phone | sheet | Draw · line | OK | aria-pressed=true |
| phone | sheet | Draw · arrow | OK | aria-pressed=true |
| phone | sheet | Draw · polyline | OK | aria-pressed=true |
| phone | sheet | Draw · polygon | OK | aria-pressed=true |
| phone | sheet | Draw · rectangle | OK | aria-pressed=true |
| phone | sheet | Draw · circle | OK | aria-pressed=true |
| phone | sheet | Draw · arc | OK | aria-pressed=true |
| phone | sheet | Draw · pen | OK | aria-pressed=true |
| phone | sheet | Draw · freehand | OK | aria-pressed=true |
| phone | sheet | Draw · cloud | OK | aria-pressed=true |
| phone | sheet | Draw · text | OK | aria-pressed=true |
| phone | sheet | Draw · callout | OK | aria-pressed=true |
| phone | sheet | Notes | OK | parent=BODY box=224x193@105,46 |
| phone | sheet | Layers | OK | parent=BODY box=216x348@149,46 |
| phone | sheet | Layers · eye | OK | eye |
| phone | sheet | Layers · lock | OK | lock |
| phone | sheet | Stencil | OK | rail |
| phone | sheet | Stencil vs paper (allowed overlay rail) | OK | rail 232px |
| phone | sheet | Stencil · block | OK | closed after pick |
| phone | sheet | Sheets | OK | parent=BODY box=252x130@126,46 |
| phone | sheet | More | OK | parent=BODY box=224x385@154,46 |
| phone | sheet | More · Erase | OK | clicked |
| phone | sheet | More · Trim | OK | clicked |
| phone | sheet | More · Group | OK | clicked |
| phone | sheet | More · Ungroup | OK | clicked |
| phone | sheet | More · Duplicate | OK | Duplicate dialog |
| phone | sheet | Schedules | OK | parent=BODY box=224x144@154,46 |
| phone | sheet | Schedules · camera | OK | dock |
| phone | sheet | Schedules · door | OK | dock |
| phone | sheet | Schedules · patching | OK | dock |
| phone | sheet | File | OK | parent=BODY box=307x498@12,46 |
| phone | sheet | Issue | OK | Issue dialog |
| phone | sheet | Add Sheet | OK | clicked |
| phone | sheet | page scrollWidth | OK | scrollWidth=390 |
