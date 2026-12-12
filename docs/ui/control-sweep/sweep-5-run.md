# Control sweep 5, every try

Made by scripts/control-sweep.mjs --round 5, in two parts (--shard 1/2 and 2/2, then --merge 2). One Chamfer try lost its page to the busy machine and ran again with --resume. 32 tries, 0 to look at.

| Verdict | Where | Control | Did | What moved | Note |
| --- | --- | --- | --- | --- | --- |

## Every try

| Verdict | Where | Control | Did | What moved | PDF |
| --- | --- | --- | --- | --- | --- |
| ok | Modify tools, used on a drawing | Trim | changes the drawing the way the tool says, and B01 prints it | 0 made, 1 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Extend | changes the drawing the way the tool says, and B01 prints it | 0 made, 1 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Offset a Line, typed distance | changes the drawing the way the tool says, and B01 prints it | 1 made, 0 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Offset a Rectangle | changes the drawing the way the tool says, and B01 prints it | 1 made, 0 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Offset a Circle | changes the drawing the way the tool says, and B01 prints it | 1 made, 0 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Fillet | changes the drawing the way the tool says, and B01 prints it | 1 made, 2 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Fillet, typed radius 0 | changes the drawing the way the tool says, and B01 prints it | 0 made, 2 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Move, typed distance | changes the drawing the way the tool says, and B01 prints it | 0 made, 1 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Copy | changes the drawing the way the tool says, and B01 prints it | 1 made, 0 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Rotate, typed angle | changes the drawing the way the tool says, and B01 prints it | 0 made, 1 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Scale, typed factor | changes the drawing the way the tool says, and B01 prints it | 0 made, 1 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Mirror | changes the drawing the way the tool says, and B01 prints it | 1 made, 0 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Array, typed count | changes the drawing the way the tool says, and B01 prints it | 3 made, 0 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Polar array | changes the drawing the way the tool says, and B01 prints it | 3 made, 0 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Break | changes the drawing the way the tool says, and B01 prints it | 2 made, 0 changed, 1 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Divide | changes the drawing the way the tool says, and B01 prints it | 3 made, 0 changed, 1 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Join | changes the drawing the way the tool says, and B01 prints it | 1 made, 0 changed, 2 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Explode | changes the drawing the way the tool says, and B01 prints it | 4 made, 0 changed, 1 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Erase | changes the drawing the way the tool says, and B01 prints it | 0 made, 0 changed, 1 gone; B01: drawing on page 1 |  |
| ok | Modify tools, used on a drawing | Chamfer | changes the drawing the way the tool says, and B01 prints it | 1 made, 2 changed, 0 gone; B01: drawing on page 1 |  |
| ok | Modify keys: undo, redo, Esc, Space | Undo after Trim | Ctrl Z puts the trimmed Line back whole | after Ctrl Z: 0 made, 0 changed, 0 gone |  |
| ok | Modify keys: undo, redo, Esc, Space | Redo after Trim | Ctrl Y trims it again | after Ctrl Z then Ctrl Y: 0 made, 1 changed, 0 gone |  |
| ok | Modify keys: undo, redo, Esc, Space | Esc in the middle of Move | nothing moves and the desk goes back to Select | 0 made, 0 changed, 0 gone; Select is back |  |
| ok | Modify keys: undo, redo, Esc, Space | Space repeats Move | Space brings Move back with the distance he typed | first move 0.205 in, the repeat 0.205 in |  |
| ok | An added view's right-click menu | View menu opens | a right-click on an added view opens its menu and picks it | 6 rows (Work in this view, Pan the plan inside, Turn to 90°, Lock the view, Add a callout on the plan, Delete the viewDel); picked: 1 |  |
| ok | An added view's right-click menu | View menu: Work in this view | Viewport mode in that view | Viewport mode is on |  |
| ok | An added view's right-click menu | View menu: Pan the plan inside | a drag in the view slides the plan | the plan inside slid; the frame stayed put |  |
| ok | An added view's right-click menu | View menu: Turn to 90° | the view turns a quarter | turned to 90° |  |
| ok | An added view's right-click menu | View menu: Lock the view | the view locks | locked: true; the menu now offers Work in this view, Pan the plan inside, Turn to 90°, Unlock the view, Add a callout on the plan, Delete the viewDel |  |
| ok | An added view's right-click menu | View menu: Add a callout on the plan | a box callout on the main plan | callout: box; 1 callout layers on the desk |  |
| ok | An added view's right-click menu | View menu: Delete the view | the view is gone from the Sheet | 0 views left on the desk; saved: gone |  |
| ok | An added view's right-click menu | View menu: Delete key | the Delete key the menu names takes the picked view off | Delete took it off |  |
