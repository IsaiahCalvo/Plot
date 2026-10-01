# Free symbol libraries for Plot

Checked 2026-09-25 against each project’s own license file. Plot can ship a library only when the license allows a commercial app. Rayon’s KITS furniture set is theirs. We do not copy it.

## Use

| Library | License | What we take | Source |
|---|---|---|---|
| draw.io stencils | Apache 2.0. Extra ban is Atlassian products only. Plot is not one. | Floorplan shapes (walls, doors, windows, furniture) and network/rack shapes | https://github.com/jgraph/drawio/blob/dev/README.md |
| Isaiah’s Visio stencils | His files | Cameras, doors, patch panels, the real job symbols | Visio import, already planned |
| Electrical symbols, `src/symbols/` only | CC0 | Schematic marks if a riser sheet needs them | https://github.com/basverdoes/ElectricalSymbolLibrary |

Walls are not a downloaded picture. A wall is two parallel lines with a thickness. Doors and windows from the library cut an opening in that wall. Same idea as Rayon, our geometry.

## Do not use

| Library | Why |
|---|---|
| GSStnb/dxfBlocks | README is CC BY-NC-SA. Non-commercial. GitHub’s CC0 badge disagrees with the README. The README wins. https://github.com/GSStnb/dxfBlocks/blob/master/README.md |
| Sweet Home 3D furniture | GPL. Do not link it into Plot. |
| ConceptDraw / paid CAD block sites | Not free to ship. |
| Rayon KITS | Their product, not a downloadable library. |

## How it lands in the app

One stencil rail. Categories: Devices (Visio), Network (draw.io), Furniture (draw.io floorplan), Openings (doors and windows). Drop on the sheet like a Block. Walls are a tool in the bottom dock, not a stencil.

## Shipped

The Stencil's Libraries tab ships the draw.io Floorplan and draw.io Rack sets. Source, licence, author and what was skipped: `docs/research/symbol-library-sources.md`.
