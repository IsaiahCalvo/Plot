# pass-b click log

Result: FAIL

| Viewport | Phase | Control | Result | Note |
| --- | --- | --- | --- | --- |
| desktop | empty desk | page overflow hidden | OK | overflow=hidden scrollWidth=1440 |
| desktop | empty desk | paper or pad on desk | OK | {"w":736,"h":491,"y":210} |
| desktop | empty desk | HUD is not a capsule | OK | radius=8px size=109x40@7,6 |
| desktop | empty desk | labeled empty actions | OK | "Create Project\nOpen" |
| desktop | empty desk | Create Project vs HUD overlap | OK | clear |
| desktop | empty desk | Open vs HUD overlap | OK | clear |
| desktop | empty desk | File | OK | parent=BODY box=307x281@12,50 |
| desktop | empty desk | File menu vs desk actions | FAIL | File covers Create/Open |
| desktop | empty desk | Open (File menu) | OK | File form still up |
| desktop | empty desk | Create Project | OK | parent=BODY box=307x301@12,50 |
| desktop | empty desk | Create (File menu) | OK | Project on desk |
| desktop | after create | paper or pad on empty project desk | OK | {"w":736,"h":491,"y":210} |
| desktop | project, no sheet | File | OK | parent=BODY box=307x498@12,50 |
| desktop | project, no sheet | Save | OK | clicked |
| desktop | project, no sheet | Rename | OK | clicked |
| desktop | project, no sheet | Open | OK | clicked |
| desktop | project, no sheet | Issue | OK | Issue dialog |
| desktop | project, no sheet | Stencil | OK | Stencil rail |
| desktop | project, no sheet | Stencil · Close | OK | closed |
| desktop | project, no sheet | Add Sheet | OK | Sheet on desk |
| desktop | sheet | Arch D paper larger than HUD | OK | paper={"w":1278,"h":852,"y":24} hud=453x40 |
| desktop | sheet | Select | OK | pressed |
| desktop | sheet | Draw | OK | parent=BODY box=224x533@121,50 |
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
| desktop | sheet | Notes | OK | parent=BODY box=352x80@178,50 |
| desktop | sheet | Layers | OK | parent=BODY box=204x333@230,50 |
| desktop | sheet | Layers · eye | OK | eye |
| desktop | sheet | Layers · lock | OK | lock |
| desktop | sheet | Stencil | OK | rail |
| desktop | sheet | Stencil vs paper (allowed overlay rail) | OK | rail 208px |
| desktop | sheet | Stencil · block | OK | closed after pick |
| desktop | sheet | Sheets | OK | parent=BODY box=252x130@340,50 |
| desktop | sheet | More | OK | parent=BODY box=224x385@412,50 |
| desktop | sheet | More · Erase | OK | clicked |
| desktop | sheet | More · Trim | OK | clicked |
| desktop | sheet | More · Group | OK | clicked |
| desktop | sheet | More · Ungroup | OK | clicked |
| desktop | sheet | More · Duplicate | OK | Duplicate dialog |
| desktop | sheet | Schedules | OK | parent=BODY box=224x144@403,50 |
| desktop | sheet | Schedules · camera | OK | dock |
| desktop | sheet | Schedules · door | OK | dock |
| desktop | sheet | Schedules · patching | OK | dock |
| desktop | sheet | File | OK | parent=BODY box=307x498@97,50 |
| desktop | sheet | Issue | OK | Issue dialog |
| desktop | sheet | Add Sheet | OK | clicked |
| desktop | sheet | page scrollWidth | OK | scrollWidth=1440 |
| phone | empty desk | page overflow hidden | OK | overflow=hidden scrollWidth=390 |
| phone | empty desk | paper or pad on desk | OK | {"w":363,"h":242,"y":304} |
| phone | empty desk | HUD is not a capsule | OK | radius=8px size=379x35@6,6 |
| phone | empty desk | labeled empty actions | OK | "Create Project\nOpen" |
| phone | empty desk | Create Project vs HUD overlap | OK | clear |
| phone | empty desk | Open vs HUD overlap | OK | clear |
| phone | empty desk | File | OK | parent=BODY box=307x281@12,45 |
| phone | empty desk | File menu vs desk actions | FAIL | File covers Create/Open |
| phone | empty desk | Open (File menu) | OK | File form still up |
| phone | empty desk | Create Project | OK | parent=BODY box=307x301@12,45 |
| phone | empty desk | Create (File menu) | OK | Project on desk |
| phone | after create | paper or pad on empty project desk | OK | {"w":363,"h":242,"y":304} |
| phone | project, no sheet | File | OK | parent=BODY box=307x498@12,45 |
| phone | project, no sheet | Save | OK | clicked |
| phone | project, no sheet | Rename | OK | clicked |
| phone | project, no sheet | Open | OK | clicked |
| phone | project, no sheet | Issue | OK | Issue dialog |
| phone | project, no sheet | Stencil | OK | Stencil rail |
| phone | project, no sheet | Stencil · Close | OK | closed |
| phone | project, no sheet | Add Sheet | OK | Sheet on desk |
| phone | sheet | Arch D paper larger than HUD | OK | paper={"w":1242,"h":828,"y":8} hud=379x35 |
| phone | sheet | Select | OK | pressed |
| phone | sheet | Draw | OK | parent=BODY box=224x533@61,45 |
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
| phone | sheet | Notes | OK | parent=BODY box=224x193@111,45 |
| phone | sheet | Layers | OK | parent=BODY box=204x333@156,45 |
| phone | sheet | Layers · eye | OK | eye |
| phone | sheet | Layers · lock | OK | lock |
| phone | sheet | Stencil | OK | rail |
| phone | sheet | Stencil vs paper (allowed overlay rail) | OK | rail 216px |
| phone | sheet | Stencil · block | OK | closed after pick |
| phone | sheet | Sheets | OK | parent=BODY box=252x130@126,45 |
| phone | sheet | More | OK | parent=BODY box=224x385@154,45 |
| phone | sheet | More · Erase | OK | clicked |
| phone | sheet | More · Trim | OK | clicked |
| phone | sheet | More · Group | OK | clicked |
| phone | sheet | More · Ungroup | OK | clicked |
| phone | sheet | More · Duplicate | OK | Duplicate dialog |
| phone | sheet | Schedules | OK | parent=BODY box=224x144@154,45 |
| phone | sheet | Schedules · camera | OK | dock |
| phone | sheet | Schedules · door | OK | dock |
| phone | sheet | Schedules · patching | OK | dock |
| phone | sheet | File | OK | parent=BODY box=307x498@12,45 |
| phone | sheet | Issue | OK | Issue dialog |
| phone | sheet | Add Sheet | OK | clicked |
| phone | sheet | page scrollWidth | OK | scrollWidth=390 |
