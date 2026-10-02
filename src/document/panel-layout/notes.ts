import type { PanelBuild } from "./build.ts";

/** The plain notes printed on a Panel Type page (docs/ui/writing-rules.md). */
export function panelNotes(build: PanelBuild): string[] {
  const notes: string[] = [];
  if (build.family === "verkada") {
    notes.push("Each Verkada controller comes as one sealed box: its board, power supply and battery are inside. Do not open it to add parts.");
    notes.push("Leave 2 in clear on the left of each AC42, AC43 and AC62 so its door opens.");
    notes.push("Locks are wet: each door port's relay powers its lock at 12 VDC. Set the door's voltage switch to 12VDC.");
    if (build.supplies.length > 0) notes.push("Maglocks and other locks marked for a lock power supply land on the Altronix lock power supply beside the controller. Its fire alarm input releases them.");
    notes.push("Wire the fire alarm relay (by others) to the controller's FAI. On a fire alarm the controller cuts its wet lock power: fail-safe locks release, fail-secure strikes stay locked and the lever still lets people out. The AC12 has no FAI: put the relay's NC contact in series with the lock.");
  } else if (build.family === "amag") {
    notes.push("The panel shop mounts the AMAG controller, its AC8/4 module and the AMAG power supply in the enclosure. The AC8/4 takes the supplies' AC fail and battery fail contacts.");
    notes.push("The transformer feeds the AMAG power supply. Land 120 VAC on the transformer, not the board.");
    notes.push("Each door's lock relay triggers its output on the Altronix lock power supply beside the panel. Wire the fire alarm relay (by others) to that supply's FACP input.");
    notes.push("AMAG does not publish board current draw or the supply's and transformer's size. They are drawn dashed. Confirm them against AMAG's submittal.");
  } else if (build.family === "lens") {
    notes.push("LENS parts and sizes are to be confirmed. Plot has no photo or parts list of a LENS build yet, so this layout shows names only.");
  } else {
    notes.push("The panel shop builds this backplate and wires the boards to the terminal blocks. The field lands each cable on the terminal blocks.");
    notes.push("Each board's lock relay switches its lock output on the lock power supply. That wiring is pre-wired in the panel shop.");
    notes.push("Wire the fire alarm relay (by others) to the lock power supply's fire alarm input. A fire alarm then drops every fail-safe lock.");
    if (build.family === "mercury") notes.push("Mercury prints no door roles on the inputs. Plot lands each door's contact on the odd input and its REX on the even one (Reader 1: IN1 and IN2). Set the same in the host software.");
  }
  if (build.boards.some((b) => b.where === "door")) notes.push("Run the cables to the door backplate across the hinge in a cable sleeve.");
  if (build.boards.some((b) => b.product.check) || build.supplies.some((s) => s.product.check)) {
    notes.push("Part sizes and board draws are from the makers' sheets as Plot knows them. Check them against the submittal before the shop builds the panel.");
  }
  return notes;
}
