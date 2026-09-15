# 10: Duplicate Sheet

**What to build:** Duplicate Sheet asks for the new building floor and whether to bring Devices (default yes, remember). Copies are new Devices at the same spots, renamed from the new floor.

**Blocked by:** 05 Drop a Device from a Block.

**Status:** ready-for-agent

- [ ] Duplicate asks building floor and bring-devices. Default bring-devices is yes. The choice is remembered.
- [ ] Copied Devices are new Devices. `C-1-01` becomes `C-2-01` when the copy is floor 2.
- [ ] Title block, Underlay, and Notes on the copy are independent of the source after the copy.
- [ ] Open, duplicate, save, open again. Both Sheets and both Device sets are there.

**Parent:** KAL-458. Contract: `docs/spec/plot-v1.md`. Glossary: `CONTEXT.md`.
