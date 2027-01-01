# Review: Door Type B1 (Altronix AL600ULACM, Securitron M62D)

1. **Elevation, exit side (callout 3).** The maglock is drawn on the latch jamb at 42 in, while its built-in door contact (callout 1) sits at the frame head. Both callouts should sit at the frame head, in the corner away from the hinges. Source: Securitron 500-10420 p. 2 (header mount); facts.md M62D table. The B1 job carries the same `latchJamb` slot, so fix it there too.
2. **Wiring, card reader box.** "RS:485: B: 11" has a colon where the hyphen goes. It should read "RS-485: B: 11" to match "RS-485:A: 12" next to it. Source: writing-rules.md (no typos). Inherited from the B1 job's text override.
3. **Wiring, card reader box.** "Power In +24DV" should read "Power In +24VDC". Source: writing-rules.md. Inherited from the B1 job.
4. **Wiring, REX box.** "Normal Closed (NC)" and "Normal Open (NO)" should read "Normally Closed (NC)" and "Normally Open (NO)". Source: writing-rules.md (natural English).
5. **Notes, lock power paragraph.** "set to 24 VDC (SW1 OFF)" and the next paragraph's "FACP switch for Output 1 OFF" both point at a switch named SW1 on different boards. Write "power supply board SW1 OFF" so an installer does not flip the ACM8's SW1. Source: facts.md (the two SW1s), guide p. 2-4.
6. **Notes, egress paragraph.** "provide(s)", "unlock(s)" and "allow(s)" and "In the event of fire alarm" are not plain English. Use "The motion sensor or push button tells the panel and cuts lock power" and "When the fire alarm trips". Source: writing-rules.md.

Checked and correct: L4 Red to OUTPUT 1 NC (+) and Black to COM (−), fail safe, matching guide p. 7 Fig. 1. The panel relay lands on TRIGGER INPUT IN/GND. Lock + runs in series through REX Relay 2 NC and the push button NC. L3 lands on Yellow (C) and Blue (NC). Conductor counts are L1 4, L2 4, L3 2, L4 2, D1 4, E1 2, and every home run has a label box. No wire crosses a box or a word. Reader and button are at 42 in.

VERDICT: FIX
