# Re-audit: door typicals (part 2 of 2: B3, D2, T1, D5, G5, A1-OSDP, counts)

Method and conventions as in `doors-reaudit.md`. Crops in `audit/doors-reaudit/`.

## B3 (Galaxy page 127)

### b3-elevations: 4 defects
1. **Conduit between the two door contacts missing** (`b3-contact-conduit.png`). On the exit view Galaxy joins the two head bubbles 1 with a short double line (the conduit linking the pair's contacts). Plot draws the two bubbles with nothing between them. Fix: add the link.
2. **Home run too long** (`b3-home-run-half-inch.png`). Galaxy breaks the home run (slash) about 16 pt sooner; Plot's slash and "To Access Control Panel" sit 15.7 pt right of his. The `1” Conduit` callout is right.
3. **1/2" Conduit callout** (same crop). Galaxy's three leaders meet, then a short horizontal stub runs to the words. Plot's leaders meet about 7 pt further right and the words sit 6.7 pt right. Fix: his meeting point and stub.
4. **Entry-view run from the box** (`b3-entry-jb-run.png`). Galaxy's run to the reader leaves the junction box at its top edge; Plot's leaves 2.3 pt lower.

### b3-whole: 7 defects (the four above, plus)
5. **Breakout words collide with the hinge dots** (`b3-breakout-labels.png`). Below the box, the `Red` / `Black` words on both L2 legs (and L3's) sit about 5 pt lower than Galaxy's, so "Black" runs into the hinge's top pin dot. Galaxy keeps them clear above the dots. Same placement rule as A1.
6. **Inactive-leaf hinge: L2 tag on the wrong side** (`b3-inactive-hinge-l2.png`). Galaxy puts "L2" and its leader to the right of the oval under the second hinge. Plot puts it on the left.
7. **Exit device switch art** (`b3-exit-device-art.png`). In "Exit Device w/REX Switch" Galaxy draws the NO and NC contacts just under the terminals with the common bar at about a third of the box height. Plot draws them about 13 pt lower, with the bar near the box bottom.

Everything else matches within 1 pt: Galaxy's 8-pin reader, both GRI 6644-1 assemblies, the series contacts, both 10-pin hinges, Rd Bk Wt Gn / Wt Gn, the trim, labels, legend and Door Operation.

## D2 (Galaxy page 129)

### d2-whole: 4 defects
1. **Home run too long** (`d2-home-run.png`). As B3: Plot's slash and "To Access Control Panel" are 15 pt right of Galaxy's.
2. **Small callout offsets** (`d2-callouts.png`). `1” Conduit` 2.2 pt low and 1 pt left; "Armored Cable" 1.7 pt low. The exit view's right-hand conduit drops are about 1 pt left of his (within tolerance).
3. **L3 breakout words** (`d2-l3-labels.png`). `Red` / `Black` under the second L3 tag sit 4.5 pt lower than Galaxy's, close to the splice dots. Same rule as A1.
4. **Operator terminals** (`d2-operator-terminals.png`), counted again in d2-wiring.

### d2-wiring: 1 defect
1. **Roll-Up Door Operator terminals** sit 3.6 pt higher than Galaxy's circles (`d2-operator-terminals.png`). "Open / Input", the D1 leads and colour words match. Fix: lower the two circles to his y.

The reader, resistor assembly, contact, push button and captions all match. No ceiling and no wiring box, as Galaxy draws it.

## T1 (550 Madison page 76; EDC preset otherwise)

### t1-turnstile-io: 1 defect
1. **Returns not tied to Ground** (`t1-returns.png`). Madison brings two conductors from each of the four cables (TS-PEDX-IN-VALID, TS-PEDX-OUT-VALID, FACP 2C#18AWG, TS-PED1-IN-Alarm). One conductor of each runs to a common point and lands on **Ground** (labelled Black); the other goes to Enter, Exit, FACP and General Alarm. Plot lands only IN-VALID's Black on Ground. OUT-VALID's Black, FACP's Black and D1's Red stop as spare leads in the junction box. So Plot's Exit, FACP and General Alarm inputs have no return, and none of the three can work. The fixer's note ("Madison lands five conductors ... the rest stop in the box") misreads the page: five terminals are used, but eight conductors land. Fix: join the four returns onto Ground (splice in the box, or land them together), as Madison does.

Words, tags, the 2C#18AWG and D1 cables, "To TS FA Interface Panel", "To ACP I/O Module", and the Lane 1 note are now correct. The OSDP readers (+12 VDC) are EDC's choice in an EDC preset. That is allowed.

### t1-whole: 1 defect (the same).

## D5 (EDC preset, cage gate): PASS
The push button is two-pole and wired in the box: L4 Red to D1 Red (NC), D1 Black back to the lower L4 Red and on to the fail-safe strike. The NO pole (D1 White/Green) is spliced onto L2 Green/White. Lock power is broken by the button, and REX is sent. The Door Operation text says so. The cable IDs are unique and the title has mixed fonts.

## G5 (EDC preset, sliding glass): PASS
No lock and no button, so the lock-power and DPDT rules do not apply. The operator is on D1 and the glass-break detector is on its own L2 (V+, V-, NC, C). Every label box is unique and the title has mixed fonts.

## A1-OSDP (EDC library A3): PASS
It is A1's wiring and text with the 4-wire OSDP reader swapped in. The columns reflow because the reader is narrower, which follows from the swap. The 3'-0" x 7'-0" door under a 9'-0" ceiling is different from A1. The ruling names that door as one of the EDC choices that live in A1-OSDP. **For Isaiah:** if "only the device swapped" is meant strictly, the door goes back to 42 x 96 and this becomes one defect.

## Counts

| Region | Result |
|---|---|
| a1-elevations | PASS |
| a1-elevations-42x96 | PASS |
| a1-key-list | PASS |
| a1-home-runs-label-boxes | 1 |
| a1-card-reader | PASS |
| a1w-card-reader | PASS |
| a1-door-contact | 1 |
| a1-lock-rex | PASS |
| a1-hinge | 1 |
| a1-whole | 3 |
| b4-elevations | 2 |
| b4-motion | PASS |
| b4-push-maglock | 1 |
| b4-whole | 3 (+ Red/Black sign-off) |
| g1-elevations | 2 |
| g1-wiring | 2 |
| g1-whole | 4 |
| b3-elevations | 4 |
| b3-whole | 7 |
| d2-whole | 4 |
| d2-wiring | 1 |
| t1-turnstile-io | 1 |
| t1-whole | 1 |
| d5-whole | PASS |
| g5-whole | PASS |
| a1-osdp-whole | PASS |

10 of 26 regions pass. Distinct defects by typical: A1 3, B4 3, G1 4, B3 7, D2 4, T1 1, so **22 in total**. One placement rule (breakout colour words set low) accounts for 5 of them across A1, B4, G1, B3 and D2.

## Worst three
1. **T1 returns.** OUT-VALID, FACP and General Alarm have no return to Ground, so three of the controller's inputs can't work. This is the only electrical defect left.
2. **B3 exit view and head.** The conduit linking the two door contacts is missing, the home run is 16 pt long, the 1/2" callout is 7 pt off, and the exit device's switch art is 13 pt low.
3. **B4 cage mesh.** The leaf outline and heavy border are added, and the bars are at the wrong phase. Close behind: the 15 pt long home run on D2 (the same as B3), and G1's home run sharing one exit point with the conduit.
