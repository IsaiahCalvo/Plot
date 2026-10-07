# mxGraph (resize rule only)

Plot ports one rule from mxGraph, the engine under draw.io: `mxVertexHandler.prototype.union`, which decides how a box handle moves the box's edges, how Shift keeps the proportions, and how a centered resize holds the middle still.

- Source: https://github.com/jgraph/mxgraph, `javascript/src/js/handler/mxVertexHandler.js`
- License: Apache License 2.0 (`LICENSE` here). Copyright (c) 2006-2020 JGraph Ltd.
- Port: `resizeAbout` in `src/sheet/handle-kit.ts`. No mxGraph file ships in Plot; the rule is rewritten in TypeScript and generalized from "the center holds" to "the anchor holds".
- Centered resize on Ctrl or Cmd comes from draw.io's `Graph.js` override of `isCenteredEvent` (https://github.com/jgraph/drawio, Apache License 2.0).
