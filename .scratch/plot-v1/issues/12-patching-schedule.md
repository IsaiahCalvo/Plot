# 12: Unified Patching Schedule and auto Excel

**What to build:** One Project-wide Patching Schedule of IP Devices only. Columns are tag, description, location, switch, switch port, patch-panel port, VLAN, IP, subnet mask, gateway, and MAC. Plot writes that table to Excel next to the `.plt` on save. Excel edits come back by tag. A door does not get a row. The ACP does.

**Blocked by:** 11 Camera and door Schedules, Excel both ways.

**Status:** ready-for-agent

- [ ] Only IP Devices appear. Doors, contacts, motions, and push buttons do not.
- [ ] An ACP appears. A door that homes to it does not.
- [ ] Columns match the locked RCH slice. No passwords, licenses, BACnet, or servers.
- [ ] Saving the Project writes a patching `.xlsx` next to the `.plt`.
- [ ] Editing that workbook and applying it updates Devices by tag. Excel never places on the plan.
- [ ] A switch or WAP that was never dropped still gets a row if it is an Unplaced IP Device.

**Parent:** KAL-458. Contract: `docs/spec/plot-v1.md`. Glossary: `CONTEXT.md`.
