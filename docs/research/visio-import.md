# How Plot will import Visio stencils and drawings

Ticket: [KAL-449](https://linear.app/kal-voe/issue/KAL-449/how-do-we-import-visio-stencils-and-drawings)

Question: how will Plot import Visio stencils, blocks, and drawings (`.vssx`, `.vsdx`, and older formats if needed) so version 2 is a real migration path from a company that lives in Visio?

**Verdict: treat `.vsdx` / `.vssx` as the import surface. A stencil is a package of masters. A drawing is pages of shape instances that inherit from those masters, plus a document stencil of every master used on the pages.** Version 1 must store a Block as a master (stable IDs, geometry, connection points, shape data, optional formulas), not as a flattened picture. Older `.vsd` / `.vss` files have no public Microsoft spec; convert them first.

Plot language (from `CONTEXT.md`): **Block** is the reusable master you place; **Stencil** is a library of blocks, including a Visio stencil file; **Figure** is the geometry inside a block (older notes in this file may still say Shape for that). Those three words map onto Visio `Master`, stencil package, and `Shape` / `Geometry`. A Plot **Shape** is now a drawn line, rectangle, circle, or callout on the Sheet, not Block internals.

Primary sources: Microsoft Visio 2013 file format docs, [MS-VSDX], ShapeSheet reference, and library READMEs / licenses in their repos. Checked 2026-08-20.

## 1. What the files actually contain

### One package family, six extensions

Visio 2013 replaced the binary drawing (`.vsd`) and the standalone XML drawing (`.vdx`, DatadiagramML) with an Open Packaging Conventions (OPC, ISO 29500 Part 2) ZIP of XML parts and relationships. Microsoft names six extensions in the same family:

| Extension | What Microsoft calls it |
| --- | --- |
| `.vsdx` | Visio drawing |
| `.vsdm` | Macro-enabled drawing |
| `.vssx` | Visio stencil |
| `.vssm` | Macro-enabled stencil |
| `.vstx` | Visio template |
| `.vstm` | Macro-enabled template |

Only the `*m` files can store VBA macros. `.vsdx`, `.vssx`, and `.vstx` cannot.

Sources: [Introduction to the Visio file format (.vsdx)](https://learn.microsoft.com/en-us/office/client-developer/visio/introduction-to-the-visio-file-formatvsdx), [New in Visio for developers](https://learn.microsoft.com/en-us/office/client-developer/visio/new-in-visio-for-developers).

Under the hood the file is a ZIP. Rename to `.zip` and you see parts. Relationship parts (`*.rels` in `_rels`) say which masters belong to the file, how pages relate, and how images and objects attach to a page. A drawing's document part uses content type `application/vnd.ms-visio.drawing.main+xml` (or the macro-enabled sibling). The document part may relate to Masters, Pages, Theme, Comments, Recordsets, Extensions, and a **Connections** part that is *data-source* connections, not the shape-to-shape graph.

Sources: [Introduction](https://learn.microsoft.com/en-us/office/client-developer/visio/introduction-to-the-visio-file-formatvsdx), [How to manipulate the Visio file format programmatically](https://learn.microsoft.com/en-us/office/client-developer/visio/how-to-manipulate-the-visio-file-format-programmatically), [MS-VSDX Document XML Part](https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/7ec3d7b0-0de2-4711-a7b6-92daa2020d71), [MS-VSDX File Structure Overview](https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/30536deb-d7b2-4b72-b59c-e80b34b87c6e).

[MS-VSDX] describes a web drawing as "a collection of Drawing Pages, Masters, Shapes, Images, Comments, Data Connections, and recalculation information that can be rendered as a drawing." The same XML schema (`VisioSchema15.xsd`) is what the client file format reference documents.

Sources: [MS-VSDX](https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/50c23601-c943-4ff2-b4a1-02445f52daf0), [Visio file format reference](https://learn.microsoft.com/en-us/office/client-developer/visio/visio-file-format-reference).

### Drawing file versus stencil file

A **drawing** (`.vsdx` / `.vsdm`) is pages plus the document stencil. When you drop a master onto a page, Visio copies that master into the drawing and the page shape *inherits* from it. Microsoft says an instance inherits formulas from "its master on the document stencil."

A **stencil** (`.vssx` / `.vssm`) is the same OPC/XML family, but the payload that matters is the Masters collection: reusable masters with icons, names, and master contents. That is Plot's Stencil: a library of Blocks.

A **template** (`.vstx` / `.vstm`) is a starting drawing (pages, styles, already-attached stencils). Treat it as a drawing for import.

Visio 2013 still *reads* older files (`.vsd`, `.vss`, `.vst`, `.vdx`, `.vsx`, `.vtx`, `.vdw`, `.vwi`) and does **not** write `.vdx`. There is no public Microsoft spec for the binary `.vsd` / `.vss` container. The last public XML-before-OPC format is DatadiagramML (`.vdx` / `.vsx` / `.vtx`).

Sources: [About Formulas](https://learn.microsoft.com/en-us/office/client-developer/visio/about-formulas) (document stencil inheritance), [New in Visio for developers](https://learn.microsoft.com/en-us/office/client-developer/visio/new-in-visio-for-developers) (old formats readable, `.vdx` no longer written), [Introduction](https://learn.microsoft.com/en-us/office/client-developer/visio/introduction-to-the-visio-file-formatvsdx) (VDX / DatadiagramML).

### Masters

`masters.xml` lists `Master` elements. Each master has:

- Required `ID` (unique inside the parent)
- Optional `Name` / `NameU` (display name and universal name)
- Optional `UniqueID` (GUID inside the document)
- Optional `BaseID` (GUID that identifies the master *across documents*)
- Optional `MatchByName` (how Visio decides a document master is already present when you drop another instance)
- Optional `Icon` (MIME-encoded `.ico`)
- `PageSheet`, `Shapes`, and `Connects` (connections *inside* the master, for grouped / multi-shape masters)
- A related `master#.xml` part whose root is `MasterContents`: the same `Shapes` + `Connects` model as a page

`MasterContents` is typed as `PageContents_Type`. A master is a mini-page of shapes.

Sources: [Master element](https://learn.microsoft.com/en-us/office/client-developer/visio/master-element-masters_type-complextypevisio-xml), [MasterContents element](https://learn.microsoft.com/en-us/office/client-developer/visio/mastercontents-elementvisio-xml), [MS-VSDX Masters XML Part](https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/ac2cee21-ca0e-459b-85e3-35908a476f70).

### Shapes

A `Shape` lives in a Master, a Page, or a group. Type is `Group`, `Shape`, `Guide`, or `Foreign`. Children include `Cell` (singleton ShapeSheet cells such as `PinX`), `Section` / `Row` (tabular ShapeSheet, including Geometry), nested `Shapes` (groups), `Text`, `ForeignData`, and `Data1`/`Data2`/`Data3`.

The instance-to-master link is the `Master` attribute on the page shape. [MS-VSDX] Master-to-Shape Inheritance:

- A shape has zero or one master.
- If `Shape/@Master` equals `Master/@ID`, the shape is an instance. Any section, row, cell, or subshape *not* specified on the instance is inherited from the master.
- The instance can override with local properties.
- A subshape with `MasterShape` matching a master subshape ID overrides that subshape only.
- A one-shape master donates that shape's descendants. A multi-shape master donates those shapes as subshapes.

`UniqueID` on a shape is a GUID for that shape.

Sources: [Shape element](https://learn.microsoft.com/en-us/office/client-developer/visio/shape-element-shapes_type-complextypevisio-xml), [MS-VSDX Master-to-Shape Inheritance](https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/74428617-9833-4d73-aa7f-f3a6f043a12d).

### Geometry

Geometry is not SVG. It is one or more ShapeSheet `Geometry` sections of rows: `MoveTo`, `LineTo`, `ArcTo`, `EllipticalArcTo`, `PolylineTo`, `NURBSTo`, `SplineStart`, `SplineKnot`, `InfiniteLine`, `Ellipse`, plus relative variants (`RelMoveTo`, `RelLineTo`, `RelCubBezTo`, `RelQuadBezTo`, `RelEllipticalArcTo`). Multiple Geometry sections are legal (different path properties, clipping).

In the 2013 XML, a `LineTo` looks like:

```xml
<Section N="Geometry" IX="0">
  <Row IX="1" T="LineTo">
    <Cell N="X" V="0" F="Width*0" />
    <Cell N="Y" V="0" F="Height*0" />
  </Row>
</Section>
```

`V` is the evaluated value. `F` is the formula (or `Inh` if inherited, or `No Formula` if locally deleted). Coordinates are often formulas against `Width` and `Height`, not absolute page units.

Sources: [Geometry Section](https://learn.microsoft.com/en-us/office/client-developer/visio/geometry-section), [Introduction](https://learn.microsoft.com/en-us/office/client-developer/visio/introduction-to-the-visio-file-formatvsdx) (Cell / Row / Section rewrite from VDX).

### Text

`Text` holds the shape's text, with runs: `cp` (character properties), `pp` (paragraph), `tp` (tabs), `fld` (field insertion points). Fields are live (page number, shape data, custom formulas), not just strings.

Source: [Text element](https://learn.microsoft.com/en-us/office/client-developer/visio/text-element-shapesheet_type-complextypevisio-xml).

### Connections (two different things)

**Shape connection graph.** Each page or master contents part can have `Connects` / `Connect`. A `Connect` is an edge: required `FromSheet` and `ToSheet` (shape IDs), optional `FromCell` / `ToCell` / `FromPart` / `ToPart` (which cell or part of the shape). Example in the schema docs: a line glued to a box.

**Connection points.** The ShapeSheet `Connection` section stores ports on a shape: `X`, `Y` (local coordinates), `DirX` / `DirY` (alignment vector for a dynamic connector), `Type` (inward / outward / both), optional `AutoGen`. These are the glue targets. They often live on the *master* and are inherited.

**Data connections.** The package-level Connections XML part (`application/vnd.ms-visio.connections+xml`) is refreshable data sources (`DataConnections`), not the glue graph. Do not confuse the two.

Sources: [Connect element](https://learn.microsoft.com/en-us/office/client-developer/visio/connect-element-connects_type-complextypevisio-xml), [Connects element](https://learn.microsoft.com/en-us/office/client-developer/visio/connects-element-pagecontents_type-complextypevisio-xml), [Connection Points Section](https://learn.microsoft.com/en-us/office/client-developer/visio/connection-points-section), [Cell element (Connection Row)](https://learn.microsoft.com/en-us/office/client-developer/visio/cell-element-connection-rowvisio-xml), [MS-VSDX Connections XML Part](https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/3f772fce-5191-4e50-8454-5086060dfd87).

### Shape data (the custom properties on a camera, device, title block)

The Shape Data section (older name: Custom Properties) is `Prop.name` rows: `Label`, `Prompt`, `Type` (string, list, number, Boolean, date, duration, currency), `Format`, `Value`, `SortKey`, `Invisible`, `Ask`. This is how EDC symbols carry device IDs and schedule fields. It is first-class XML, not an add-on.

Source: [Shape Data Section](https://learn.microsoft.com/en-us/office/client-developer/visio/shape-data-section), [Shape Data row](https://learn.microsoft.com/en-us/office/client-developer/visio/shape-data-row-shape-data-section).

### Images and foreign objects

A shape with `Type="Foreign"` and a `ForeignData` child is not native Visio geometry. `ForeignType` is `metafile`, `EnhMetaFile`, `Bitmap`, `Object`, or `Ink`. Raster types may be DIB, JPG, PNG, TIFF, or GIF. OLE2 embedded objects use `ObjectWidth` / `ObjectHeight` / `ObjectType` / `ShowAsIcon`. The actual bytes live in a related part (`Rel`).

[MS-VSDX] Image lists first-class embedded formats: BMP, EMF, GIF, JPEG, PNG, TIFF. "Other embedded image formats and embedded objects are supported using fallback images." A DWG pasted into Visio is an OLE `Object`, not a Geometry section. The web-drawing viewer will show the fallback bitmap, not Autodesk geometry.

Sources: [ForeignData element](https://learn.microsoft.com/en-us/office/client-developer/visio/foreigndata-element-shapesheet_type-complextypevisio-xml), [MS-VSDX Image](https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/c7915a6e-1cd8-4633-ad57-261c2da081ae), [MS-VSDX Image Part](https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/949e69ec-fcd6-4ca0-be82-c30421c1f9a0), [Shape.ForeignType](https://learn.microsoft.com/en-us/office/vba/api/visio.shape.foreigntype) (`visTypeIsOLE2`, `visTypeIsEmbedded`).

### Themes

Themes were redesigned in Visio 2013 (variants, Quick Styles, Shape Art). In the package, a Theme XML part uses the Office DrawingML theme content type `application/vnd.openxmlformats-officedocument.theme+xml`. Shapes also inherit a dynamic theme style sheet named `Theme` through style-to-shape, style-to-master, and style-to-style inheritance. Fill, line, and effect you *see* may not be stored on the shape at all.

Sources: [New in Visio for developers](https://learn.microsoft.com/en-us/office/client-developer/visio/new-in-visio-for-developers), [MS-VSDX Theme XML Part](https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/24711011-cb57-4f6d-8de8-5b95ac64f40a), [MS-VSDX Theme Inheritance](https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/9c650d6d-3806-4e3d-b76e-ad30b20f237a).

### Formulas (what people mean by SmartShapes)

Microsoft does not store a separate "SmartShape" binary. Behavior is ShapeSheet formulas. Anything in a cell is a formula. Formulas inherit from the master or a style unless the instance writes a local override. Visio rewrites `PinX` / `PinY` / `Width` / `Height` when the user resizes in the window unless the formula is wrapped in `GUARD`. The Actions section holds shortcut-menu commands (older name: smart tags). Evaluating this is a spreadsheet engine with Visio-specific functions, not a path parser.

Sources: [About Formulas](https://learn.microsoft.com/en-us/office/client-developer/visio/about-formulas), [GUARD Function](https://learn.microsoft.com/en-us/office/client-developer/visio/guard-function), [Action Cell (Actions Section)](https://learn.microsoft.com/en-us/office/client-developer/visio/action-cell-actions-section).

### VBA

Macros live only in `.vsdm` / `.vssm` / `.vstm`. The storage is the Office VBA File Format ([MS-OVBA]): a `VBA` storage with `_VBA_PROJECT`, `dir`, and per-module streams (the usual `vbaProject.bin` pattern). Plot should refuse to execute this. Import of geometry and masters does not require it.

Sources: [Introduction](https://learn.microsoft.com/en-us/office/client-developer/visio/introduction-to-the-visio-file-formatvsdx), [MS-OVBA](https://learn.microsoft.com/en-us/openspecs/office_file_formats/ms-ovba/575462ba-bf67-4190-9fac-c275523c75fc), [MS-OVBA VBA Storage](https://learn.microsoft.com/en-us/openspecs/office_file_formats/ms-ovba/b693e0ba-489f-4ac8-ac9d-6387fb5779bb).

## 2. Named libraries and tools, with license

Microsoft's own advice for `.vsdx` is: open the ZIP with `System.IO.Packaging` and parse the XML. That is a container API, not a Visio object model. Schema and elements are in the [Visio file format reference](https://learn.microsoft.com/en-us/office/client-developer/visio/visio-file-format-reference).

| Name | What it actually reads | License (from the repo or vendor docs) | Notes |
| --- | --- | --- | --- |
| **libvisio** ([LibreOffice/libvisio](https://github.com/LibreOffice/libvisio), [README](https://raw.githubusercontent.com/LibreOffice/libvisio/master/README)) | Binary Visio *and* OPC/XML. `VisioDocument::parse` for drawings, `VisioDocument::parseStencils` for stencils. Ships `vsd2text`, SVG/XHTML converters (`vss2xhtml.cpp` calls `parseStencils` and `RVNGSVGDrawingGenerator`). | **MPL 2.0** (README; source files cite `http://mozilla.org/MPL/2.0/`) | C++. Needs librevenge, libxml2, ICU, Boost. MPL is file-level copyleft: you can use it in a closed Plot binary if you publish modifications to libvisio files. Best open path for old `.vsd` / `.vss`. Output is a drawing callback (SVG/text), not a round-trippable master model. |
| **vsdx** ([dave-howard/vsdx](https://github.com/dave-howard/vsdx), [LICENSE](https://raw.githubusercontent.com/dave-howard/vsdx/master/LICENSE), [README](https://raw.githubusercontent.com/dave-howard/vsdx/master/README.md)) | `.vsdx` pages, shapes, text, connectors, master-shape inheritance, shape data, a `Geometry` class. Changelog: read (not write) `.vsdm`. | **BSD 3-Clause** | Python. Does not advertise `.vssx` or binary `.vsd`. Good for probing files and extracting the connection graph. Connector *creation* is documented as incomplete. |
| **ts-visio** ([zimmermanw84/ts-visio](https://github.com/zimmermanw84/ts-visio), [LICENSE](https://raw.githubusercontent.com/zimmermanw84/ts-visio/master/LICENSE), [README](https://raw.githubusercontent.com/zimmermanw84/ts-visio/master/README.md)) | Load `.vsdx`; `importMastersFromStencil` on `.vssx`; ShapeSheet cells/rows/sections; `VisioConnect`; named connection points; groups; custom properties. | **MIT** | TypeScript. README warning: "Under Construction", "experimental", "heavy assistance from AI". Treat as a reference implementation, not a v2 dependency, until it is proven on EDC stencils. |
| **vsdx-js** ([jgreywolf/vsdx-js](https://github.com/jgreywolf/vsdx-js), [LICENSE](https://raw.githubusercontent.com/jgreywolf/vsdx-js/main/LICENSE)) | Parse `.vsdx` into JS objects (pages, shapes). | **MIT** | Thin reader. No stencil or binary claims in the README. |
| **Aspose.Diagram** ([Supported File Formats](https://docs.aspose.com/diagram/net/supported-file-formats/), [Open Visio document](https://docs.aspose.com/diagram/net/open-visio-document/), [Licensing](https://docs.aspose.com/diagram/net/licensing/)) | Load VSDX, VSD, VSDM, VSS, VSSX, VSSM, VDX, VSX, VST, VSTX, VSTM, VDW, and more. Save SVG, PNG, PDF, EMF, HTML, and Visio XML variants. Explicit constructor for a VSS stencil. | **Commercial** (paid license XML; unlicensed build watermarks output and reads only the first ten shapes of the first page) | Closest "pay money, read everything including old binary" option that does not require Visio installed. |
| **Visio COM / VBA object model** ([Visio VBA reference](https://learn.microsoft.com/en-us/office/vba/api/overview/visio)) | Whatever the installed Visio version can open, including formula evaluation, themes, OLE, and macros. | **Commercial** (licensed Microsoft Visio on the machine). Not an open parser. | Highest fidelity. Not shippable inside Plot: needs Visio, Windows COM, and a user license. Useful as a one-time converter (save-as `.vsdx` / `.vssx`) for a shop's old `.vsd` / `.vss` pile. |

No GPL-licensed library showed up in these primary sources as the default Visio reader. libvisio is MPL 2.0, not GPL.

There is no first-party Microsoft "Visio Open XML SDK" the way Word/Excel have the Open XML SDK. The documented path is OPC + `VisioSchema15.xsd`.

## 3. What we can extract well

These are the parts the public XML actually stores as data, so a Plot importer can get them without Visio:

**Native geometry.** `Geometry` rows are a path language. Lines, arcs, ellipses, polylines, NURBS, and width/height-relative Beziers map cleanly onto a vector canvas *after* you resolve `V` (and, if you care about resize behavior, `F`). Multiple sections and groups stay as a tree, not one path.

**Masters and the instance graph.** `Master` + `BaseID` / `UniqueID` / `NameU` + `Shape/@Master` + `MasterShape` is enough to rebuild "this Block, placed N times, with these local overrides." A `.vssx` import is "walk Masters, each `MasterContents` becomes a Block." A `.vsdx` import is "walk the document stencil for Blocks, walk pages for placements and `Connect` edges."

**Connection graph.** `Connects`/`Connect` is an explicit edge list (from shape, to shape, optional cell/part). Connection Points give named or indexed ports with local X/Y and inward/outward type. Together that is a real device-and-cable graph, not a guess from overlapping bounds.

**Text.** Plain runs and most field display values (the `V` side) come out. Character/paragraph runs are in the same part.

**Bitmaps and first-class images.** PNG/JPEG/GIF/TIFF/BMP/EMF parts related from `ForeignData` are ordinary image bytes. [MS-VSDX] Image Part lists the MIME types. Thumbnails (`/docProps/thumbnail.emv`, EMF) are also in the package.

**SVG as a *preview*, not as the Block.** libvisio's SVG generator and Aspose's `Save(..., SVG)` rasterize-or-vectorize a *view* of a page or stencil. That is a good underlay or picker icon. It is a bad source of truth for a Block. Use it when you need pixels or a fallback drawing, then keep the master XML beside it.

**Shape data.** `Prop.*` rows are labeled, typed fields. That is the migration path into Plot Device / Schedule columns.

Libraries that already expose some of this without Visio: **vsdx** (BSD, geometry + connects + master inheritance + shape data), **ts-visio** (MIT, stencil masters + connects + connection points; experimental), **libvisio** (MPL, SVG/text from drawings *and* stencils, including binary), **Aspose.Diagram** (commercial, load + SVG/PNG).

## 4. What will be ugly

**Themes and Quick Styles.** Color and effects often live on the DrawingML theme part and a style sheet named `Theme`, then inherit. A shape with empty fill cells is not "unfilled"; it is themed. Recreating the look means implementing theme inheritance, not reading `FillForegnd` on every shape. [MS-VSDX] is explicit that SharePoint's web renderer ignores some editor-only theme behavior. Expect "looks right in Visio, looks plain in Plot" unless we invest here.

**SmartShapes (ShapeSheet formulas).** `GUARD(TEXTWIDTH(TheText)+0.5in)` in Width, `Actions` menus, controls, user-defined cells, events, and `DEPENDSON`-style recalc are a formula language. [MS-VSDX] even lists "recalculation information" as part of the file. No open library in section 2 claims a complete Visio formula engine. Import the *current* `V` values and keep `F` strings if we want v2 behavior later. Do not pretend Plot evaluates `GUARD` in v1.

**VBA.** Macro-enabled packages hold [MS-OVBA] streams. That is executable Office VBA, not drawing data. Do not run it. Shapes whose *only* intelligence is a macro will import as dumb geometry.

**DWG (and other OLE) inside Visio.** `ForeignType="Object"` plus OLE2. [MS-VSDX] says non-listed formats and embedded objects use **fallback images**. Plot will get a bitmap (or an icon if `ShowAsIcon` is true), not CAD entities. Native DWG import is a different problem (the underlay), not Visio-stencil import.

**Groups, multiple geometry sections, and relative geometry.** A master is often a group of subshapes, each with its own transform and 2+ Geometry sections. Flattening to one SVG path loses ports, data, and overrides.

**Older binary `.vsd` / `.vss`.** Microsoft documents read support in Visio itself and does not publish the binary layout. libvisio reverse-engineers it and emits a drawing, not a master-faithful OPC package. Aspose claims load of VSD/VSS. The honest v2 path for a shop still on binary files is: open in Visio or Aspose, save as `.vsdx` / `.vssx`, then import.

**Data-linked drawings.** Package Connections + Recordsets refresh from external sources. Imported values may be stale the moment the Excel/SQL source moves. Import the stored shape data; do not take on Visio's refresh runtime.

**Fields in text.** `fld` points at Field rows. Page number and `Prop` references can be reconstructed. Date/user/document fields need our own evaluator.

## 5. What version 1 must not do

Plot v1 does not need to *import* Visio. It must not paint the Block format into a corner that makes v2 import a rewrite. Related ticket: [KAL-457](https://linear.app/kal-voe/issue/KAL-457) (what a Block is so Visio masters can import).

Do not:

1. **Store a Block as only SVG, PNG, or a single path.** A Visio master is identity (`BaseID` / `UniqueID` / `NameU`) plus a shape tree plus Geometry sections whose coordinates are often formulas, plus Connection Points, plus Shape Data, plus optional local overrides on instances. A picture cannot round-trip a master. You cannot re-place it, glue to its ports, or drive a schedule from `Prop` rows.

2. **Collapse master and instance into one record.** A drawing stores the master once (document stencil) and N instances with `Master` / `MasterShape` and sparse local cells. If v1's placed Device *is* the Block (copied geometry, no pointer), v2 cannot update the stencil and have instances follow, which is the whole Visio workflow.

3. **Drop stable IDs.** Persist room for `NameU`, `UniqueID`, and `BaseID` on every Block. `BaseID` is how Visio matches a master across documents when someone drops from the company stencil again. `MatchByName` is the fallback. A Block whose only key is a Plot-generated UUID cannot merge with "Camera.45" from `Security.vssx`.

4. **Drop connection points and the connect edge list.** Ports (`X`/`Y`/`Type`/`DirX`/`DirY`, named rows) belong on the Block. `Connect` edges belong on the sheet. A Block format with "bounding-box snap only" cannot import a cable plant.

5. **Drop Shape Data.** `Prop.*` is how device symbols carry typed fields. If v1's Block is "name + artwork," Device/Schedule in v2 has nothing to bind. Keep a property bag with name, label, type, and value even if the v1 UI only shows two of them.

6. **Throw away the formula string.** Keep `V` (what it looks like now) and, if cheap, `F` (why). Evaluating `GUARD` is v2+. Deleting `F` makes SmartShapes unrecoverable.

7. **Flatten groups.** A `Type="Group"` master with children is one Block with Shapes inside, not one outline. Nested `Shapes` is in the schema on purpose.

8. **Treat the page as the library.** Importing a `.vsdx` by screenshotting pages loses the document stencil. The library is `masters.xml` + `master#.xml`. Pages are placements.

9. **Assume every file is OPC.** v1 file pickers and internal types should not hard-code "Visio = zip of XML." Binary `.vss` will appear. The conversion step (Visio save-as, Aspose, or libvisio) is outside the Block format, but the Block format must still accept the *result* of that conversion (a master with IDs and props), not only a PNG from libvisio's SVG dump.

10. **Bake theme-resolved colors as the only fill.** If we snapshot theme RGB onto the Block and drop the style link, a later theme-aware importer has nothing to inherit. Store local cells when present; leave "from theme" as a distinct state.

11. **Execute or require VBA** for a successful import path. Macro-enabled is a container flag, not a feature Plot should depend on.

If v1's Block is: **identity + shape tree + geometry records + connection points + property bag + optional formula strings + optional preview image**, v2 can unzip a `.vssx`, map each `Master` onto that record, then unzip a `.vsdx` and place instances. If v1's Block is a bitmap in a gallery, v2 starts over.

## Practical import path (facts only)

1. **Company daily files already on Visio 2013+:** read `.vssx` / `.vsdx` as ZIP, parse Masters / Pages / Connects / ForeignData. Microsoft documents this without automating Visio. vsdx (BSD) or a small in-house OPC reader is enough to *extract*. ts-visio (MIT) is the same idea in TypeScript, still experimental.
2. **Need a picture fast (picker, underlay, "what is this stencil"):** libvisio `parse` / `parseStencils` to SVG (MPL 2.0), or Aspose `Save` to SVG/PNG (commercial).
3. **Old `.vsd` / `.vss`:** do not write a binary parser. Convert with licensed Visio (save as `.vsdx` / `.vssx`) or Aspose load, then take path 1. libvisio is the fallback if we only need a drawing, not a master.
4. **Do not wait for a formula engine, theme engine, VBA, or DWG-in-OLE** to call import "started." Those are fidelity layers on top of masters, instances, geometry, ports, and props.

## Sources

- https://learn.microsoft.com/en-us/office/client-developer/visio/introduction-to-the-visio-file-formatvsdx
- https://learn.microsoft.com/en-us/office/client-developer/visio/visio-file-format-reference
- https://learn.microsoft.com/en-us/office/client-developer/visio/new-in-visio-for-developers
- https://learn.microsoft.com/en-us/office/client-developer/visio/how-to-manipulate-the-visio-file-format-programmatically
- https://learn.microsoft.com/en-us/office/client-developer/visio/schema-mapvisio-xml
- https://learn.microsoft.com/en-us/office/client-developer/visio/master-element-masters_type-complextypevisio-xml
- https://learn.microsoft.com/en-us/office/client-developer/visio/mastercontents-elementvisio-xml
- https://learn.microsoft.com/en-us/office/client-developer/visio/shape-element-shapes_type-complextypevisio-xml
- https://learn.microsoft.com/en-us/office/client-developer/visio/text-element-shapesheet_type-complextypevisio-xml
- https://learn.microsoft.com/en-us/office/client-developer/visio/connect-element-connects_type-complextypevisio-xml
- https://learn.microsoft.com/en-us/office/client-developer/visio/connects-element-pagecontents_type-complextypevisio-xml
- https://learn.microsoft.com/en-us/office/client-developer/visio/connection-points-section
- https://learn.microsoft.com/en-us/office/client-developer/visio/cell-element-connection-rowvisio-xml
- https://learn.microsoft.com/en-us/office/client-developer/visio/geometry-section
- https://learn.microsoft.com/en-us/office/client-developer/visio/foreigndata-element-shapesheet_type-complextypevisio-xml
- https://learn.microsoft.com/en-us/office/client-developer/visio/shape-data-section
- https://learn.microsoft.com/en-us/office/client-developer/visio/shape-data-row-shape-data-section
- https://learn.microsoft.com/en-us/office/client-developer/visio/about-formulas
- https://learn.microsoft.com/en-us/office/client-developer/visio/guard-function
- https://learn.microsoft.com/en-us/office/client-developer/visio/action-cell-actions-section
- https://learn.microsoft.com/en-us/office/vba/api/overview/visio
- https://learn.microsoft.com/en-us/office/vba/api/visio.shape.foreigntype
- https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/50c23601-c943-4ff2-b4a1-02445f52daf0
- https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/30536deb-d7b2-4b72-b59c-e80b34b87c6e
- https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/7ec3d7b0-0de2-4711-a7b6-92daa2020d71
- https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/ac2cee21-ca0e-459b-85e3-35908a476f70
- https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/74428617-9833-4d73-aa7f-f3a6f043a12d
- https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/c7915a6e-1cd8-4633-ad57-261c2da081ae
- https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/949e69ec-fcd6-4ca0-be82-c30421c1f9a0
- https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/24711011-cb57-4f6d-8de8-5b95ac64f40a
- https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/9c650d6d-3806-4e3d-b76e-ad30b20f237a
- https://learn.microsoft.com/en-us/openspecs/sharepoint_protocols/ms-vsdx/3f772fce-5191-4e50-8454-5086060dfd87
- https://learn.microsoft.com/en-us/openspecs/office_file_formats/ms-ovba/575462ba-bf67-4190-9fac-c275523c75fc
- https://learn.microsoft.com/en-us/openspecs/office_file_formats/ms-ovba/b693e0ba-489f-4ac8-ac9d-6387fb5779bb
- https://github.com/LibreOffice/libvisio
- https://raw.githubusercontent.com/LibreOffice/libvisio/master/README
- https://github.com/LibreOffice/libvisio/blob/master/src/conv/svg/vss2xhtml.cpp
- https://github.com/dave-howard/vsdx
- https://raw.githubusercontent.com/dave-howard/vsdx/master/LICENSE
- https://raw.githubusercontent.com/dave-howard/vsdx/master/README.md
- https://github.com/zimmermanw84/ts-visio
- https://raw.githubusercontent.com/zimmermanw84/ts-visio/master/LICENSE
- https://raw.githubusercontent.com/zimmermanw84/ts-visio/master/README.md
- https://github.com/jgreywolf/vsdx-js
- https://raw.githubusercontent.com/jgreywolf/vsdx-js/main/LICENSE
- https://docs.aspose.com/diagram/net/supported-file-formats/
- https://docs.aspose.com/diagram/net/open-visio-document/
- https://docs.aspose.com/diagram/net/licensing/
