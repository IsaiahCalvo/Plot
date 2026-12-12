# Job 77: Manasquan DPW: two Verkada exterior cameras added to an existing system (ClickUp 86ahkrf3g)

- Job: jobs/Manasquan DPW/ ("Manasquan DPW.plt", "Manasquan DPW Video Surveillance.pdf"). Built Nov 14. 9 Pages, job check passes.
- Originals: 77-manasquan-dpw/originals/ (layout.pdf: EDC Visio, rev A May 26, marks over a street map in two picture strips; calc.xlsm: Verkada calculator 3.8; sow.docx). Not downloaded: the .vsdm and seven site photos (the SOW says what they show). Work: clean.pdf (the two map strips put back together).
- Built: C-1-01 CD53-E (N1, was N19, patched flat to the wall: SOW says included hardware, no junction box) aimed up the driveway; C-1-02 CY53-E (R1, was R7, patched the same way) with its two heads on the rear field and side lot; MDF on the office shelf beside the router (rack "existing"), JL681A typed, no patch panel (EZ-RJ45 plugs); cable, connectors and the LD5 wire-mold option as hand BOM lines; 5-year licenses. Scale ~1.4 ft/pt off road width and house sizes (1" = 40' as drawn); map kept in Color at 50 %.

1. OPEN No "flat to exterior wall" Typical for the CD53-E or CY53-E (the library has soffit junction box, wall arm, corner, pole). WORKAROUND: N19 and R7 rows and notes patched; the drawings still show the junction boxes.
2. OPEN Wire-mold option lines (delete for free-air price) have no "option" flag on the BOM: they print as plain lines.
3. NOTE The existing Verkada cameras and gear in the other building are not drawn (the design doesn't show them either). Plot's System Diagram could show them as existing if their tags were known.
4. NOTE `sheet display --tone auto` took a street map (green park, gray roads) for a line drawing and screened it dark gray; Color at 50 % reads right. Auto should know a colored map.

- Re-issued Nov 14 on db07e6a2: MDF set `--rack none` (switch on the office shelf), no Existing Rack line. 9 Pages, check passes, no Issue warnings. N25 (CD53-E on an L-bracket) is new but is not this job's flat mount.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 9 Pages, check passes, no warnings. 2 still: no option flag on BOM lines.
- 2 BY DESIGN: mark an option line with its Item cell, `bom add <job> --item "Option (delete for free-air price)" ...`; the Item column prints it.
