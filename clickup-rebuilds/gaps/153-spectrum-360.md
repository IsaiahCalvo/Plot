# Job 153: Spectrum 360 Lower School relocation, Verkada cameras and intercoms (ClickUp 86ag6yyx9)

- Job: jobs/Spectrum 360/. Built Nov 15 on lead c4034192. 22 Pages, job check passes, Issue has no warnings.
- Source: one vector PDF, the architect's 42x30 composite construction plan (1/16" = 1'-0", one floor, about 580 x 230 ft) with the customer's IT director's Verkada symbols and legend: TD53 intercom, CH63-E multisensor, CD53 interior, CD63-E exterior, CB62-E exterior bullet. Task status "project on hold"; no calc.
- Built: B01 at 1" = 50' (scale from the drawing's own 1/16" at 42x30 = 4.5 pt per ft). Symbols read from the PDF's vector fills (work/ext.py): 65 CD53, 15 CD63-E, 11 CB62-E, 4 CH63-E on the corners, 5 TD53 (library A29, TD53 with strike). Closets are guesses (none on the plan): MDF at the center lobby, IDF-1 west, IDF-2 east (180 to 190 ft apart, CAT6 backbone), EDC switch and 12U rack in each.

1. GAP Five TD53 strikes spread over three closets buy three AL600ULACM lock supplies with six batteries (1 or 2 strikes each). For an intercom door, a supply at the door (or one closet supply with longer power runs) is the usual buy; Plot could suggest --lockPower "at door" when a closet's supply would drive 2 or fewer locks, or say in Issue that a supply serves only one lock.
2. NOTE The TD53 symbol in the IT director's markup holds a green arrow drawn the same as the CD63-E arrow; my reader took 4 of them as cameras (deleted by hand). Not a Plot fault, but a vector-markup import would need to group a symbol's parts.
3. NOTE "Access Control" in the task name, but the markup draws only the 5 intercoms; no card readers were drawn, so none were built.
4. NOTE Every CD53 buys ACC-MNT-REC-2 (recessed). The plan marks most classrooms with ceiling grids, so recessed fits; the corridor ceiling type is unknown.


## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)
- 1 FIXED 868b0be7: Issue lists lock supplies Plot hung for one or two locks and gives the device set --lockPower "at door" command. A stand-in supply now lists the doors it powers.
