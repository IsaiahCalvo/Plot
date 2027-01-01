# LiftMaster CSL24UL slide gate operator: the inputs an access control device lands on

Researched 2026-10-13 for bughunt 23 (the vehicle gate Typical, D2). The operator is the gate installer's (by others); EDC lands one dry contact on it. Only the facts below are used; nothing else about the operator is drawn.

**Part.** LiftMaster CSL24UL, a commercial 24 VDC vehicular slide gate operator (Class I to IV). Plot names it on D2 as an example of the maker's access control input ("Slide gate operator (by others), e.g. LiftMaster CSL24UL"), not as a specified part.

**Source.** LiftMaster, *Commercial DC Vehicular Slide Gate Operator Installation Manual*, CSL24UL (56 pages), the copy hosted at <https://ismartgate.com/manuals/LiftMaster_CSL24UL_manual.pdf> (also at afence.com). Saved in the session scratchpad, not in the repo.

| Fact | Value | Page |
|---|---|---|
| Where an access control device lands | Control board EXIT and Com ("Access control device wiring" figure) | 30 |
| What EXIT does | A soft open: it opens a closed gate, opens a closing gate and holds an open one open; a maintained contact does not override the external safeties or reset an alarm. "Used for exit probe, telephone entry, external exit loop detector, or any device that would command the gate to open." | 30 |
| Cable on its inputs | Class 2 power-limited cable, Type CL2, CL2P, CL2R or CL2X, or better | 30 |
| Hard open | OPEN and COM (three-button control station): overrides the external safeties | 31 |
| Fire department | Fire Dept Open input (2 terminals): acts as a hard open | 31 |
| Exit loop | Plug-in loop detector input on the expansion board (Model LOOPDETLM): opens the gate from inside | 32, 34 |
| Accessory power | 24 VDC, 500 mA max, switched and unswitched | 31 |
| Box size | **not published** in this manual (not read elsewhere) | |

**Why EXIT, not OPEN.** The maker draws the access control device on EXIT (p.30), a soft open that keeps the safeties (photo eyes, edges) working. OPEN is a hard open for a staffed control station (p.31).

## The other side: Verkada TD53

The intercom's facts (two dry relays at 30 VDC 1 A, PoE, IP66, "Connect as an access controller" on install guide p.20) are in `verkada-access.md` and `verkada.md`. Verkada publishes no intercom mounting height.
