# Job 91: Precision Textiles: reception door Verkada TD63 intercom with an iPad desk station (ClickUp 17tn9e9h7ne)

- Job: jobs/Precision Textiles/ ("Precision Textiles Reception Door.pdf"). Built Nov 14 on bf4c8522. 7 Pages, job check passes.
- Originals: 91-precision-textiles/originals/calc.xlsm (Access Control Quote Tool 06.15.2026, Oct 6 copy: 1 door, new intercom reader, recessed strike, new wiring far <300 ft; TD63-HW, ACC-INT-ANGLE-3, LIC-TD-5Y-CAP, iPad ACCX-TBL-3 + stand, AL175ULX, 18/2, 25 ft composite, HES 5000-12/24D-501-630; $10,125). No drawing; the SOW template and two small photos not pulled.
- Built: plan-less (B01 deleted). MDF = IT Room (existing, network by others). IC-1-01 on A1 (library A20 TD63 keypad intercom door; rows set to TD63-HW on its angle mount and the HES 5000 strike), cable length 150 ft (task). DS-1-01 iPad desk station (stand comes with the Block). LPS-1 retyped AL175ULX (`gear set`). 5-year licenses. Angle mount as a BOM row.

1. OPEN No TD63 door Typical without a REX: A20 buys a Bosch DS160 and a door contact the calc does not (reception to office, free egress). A11 is the no-REX one but for the TD33. Same "pick parts off a Typical" need as earlier jobs.
2. OPEN Plot buys a 5-year desk station license (LIC-TX-5Y-CAP) the calc does not list. Either the calc missed it or the iPad answers on the intercom license; worth a rule check against Verkada's licensing.
3. OPEN Plot's lock supply defaults to an AL600ULACM with two batteries for one strike; the calc buys an AL175ULX. `gear set` retypes the model but the two BT126 batteries stay.
4. NOTE (design finding) The IT Room door ("keypad only, cost-effective") is in the task but not in the calc (1 door). Left out; the job shows only the reception door.
5. NOTE (design finding) Task says cabling to the door is done (150 ft); the calc prices new wiring. Built as one Cat6 home run at 150 ft.

## Rev 1 (Nov 14): back employee door add-on (ClickUp 17tn9e9uycj, design text Oct 30)
- Added to the same job as revision 1 (revision 0 = reception door, Oct 6): ACP-1-01 AC12 on the IDF wall (A1, 25 ft) with a PoE++ injector BOM row; D-1-01 on A2 (library A6: AD64 keypad + fob, HES 5000C-630 recessed strike, GRI contact, Bosch DS150i REX), 25 ft; 20 ft EMT row. 9 Pages, check passes. Calc, SOW and photos not pulled (the task text carries the design).
6. OPEN One license term per job: the add-on buys a 3-year door license while the reception intercom is 5-year; `schedule licenses` sets one term for the whole job, so the BOM prints LIC-AC-5Y-CAP.
7. OPEN No drawn DS150i (Issue warns the drawing still shows the DS160), and no drawn AD64.

## Fixed in Plot (Nov 14, PR #395)
- Gap 2: not a Plot gap. Verkada: "A desk station license is needed for every iPad running the Verkada Desk Station app" (help.verkada.com, Add a Desk Station). The calc missed it.
- Gap 1: new library Typical A26, "Verkada TD63 Intercom Door with Keypad, Electric Strike, No REX": no REX, no door contact; cables A1, E1, L4.
- Left: 3 (AL175ULX batteries).

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 8 Pages, check passes.
- 1 FIXED: library A26, TD63 no REX.
- 7 FIXED for the AD64 (swapped). DS150i still has no part (warning).
- 3 still: the AL600 + 2 BT126 default.
- 6 still: one license term per job.
- 2 not re-tested.

## Lead thread, Nov 15 (1485428a)
- 7 FIXED: Bosch DS150i (26 mA at 12 VDC, two form C, 1.5 x 6.25 x 1.5 in) is library part bosch-ds150i, on the DS160's strip. `typical swap-part <job> A2 <REX key> --part bosch-ds150i`.

## Lead thread, Nov 15
- 3 FIXED (554349f4): the AL175ULX buys no BT126; retype with `gear set <job> <closet> <LPS> --model AL175ULX`.
- 7 FIXED for the DS150i (1485428a, library part bosch-ds150i). A29 (d16ac9a2) is the TD53 door with no REX or contact; A26 the TD63 one.


## Re-check Nov 15 on lead 554349f4 (rebuild thread)
- 7 FIXED and applied: A2 key 3 swapped to bosch-ds150i; warning gone.
- 3 FIXED and applied: `panel supply <job> ACP-1-01 LPS1 --model AL175ULX` (gear set refuses a panel's supply); BT126 gone. 8 Pages, check passes.
- 6 still; 2 not re-tested.
- 6 BY DESIGN, help clarified (dbb90bef): one system takes its own term with `schedule licenses <job> 5 --part LIC-AC-5Y-CAP=LIC-AC-3Y-CAP` (the line's words follow the new term).
- 3 closed: AL600ULACM stays the default lock supply (Isaiah 2026-10-02, edc-standard-parts.md); retype one with `gear set ... --model AL175ULX` (or `panel supply` on a panel), and since 554349f4 it buys no batteries.
