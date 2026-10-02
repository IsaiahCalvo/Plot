# Brief for the independent visual check

You are checking a Plot typical someone else built. You did not build it. Be strict; report what you see, not what the data says.

You get:

1. `render.png`: Plot's generated typical (elevation or section, keyed parts list, notes, wiring diagram).
2. `maker.png`: the maker's own wiring diagram page for the product.
3. `facts.md`: the product facts with sources (terminal names as printed, ratings).
4. Optionally `reference.png`: the Schneider typical it copies, when there is one.

Check, region by region:

- **Terminals**: every terminal in the wiring box is named as the maker prints it, in the maker's order. None missing that the typical uses.
- **Landings**: every conductor lands where the maker's diagram says. Polarity: + to +, − to −. Relay contacts: the right set, NO or NC as the operation needs (fail safe or fail secure).
- **Cables**: codes and conductor counts follow `docs/spec/v2/cable-codes.md` and Isaiah's rules (REX four, lock two, contact two, reader four or six, CAT 6 = A1). Every home run has its label box and home words.
- **Drawing**: no wire crosses a device box or a word; no words overlap; every part in the key list is on the drawing; heights are inside ADA reach for operable parts.
- **Words**: plain English per `docs/ui/writing-rules.md`; no typos; the operation notes say what the wiring does.
- **Fidelity**: anything that differs from the reference typical other than the device itself.

Reply with a numbered list. Each item: where (region), what is wrong, what it should be, and the source (maker page or rule). End with one line: `VERDICT: PASS` when you found nothing, else `VERDICT: FIX`.
