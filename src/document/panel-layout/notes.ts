import { wetLockVolts, type PanelBuild } from "./build.ts";
import { ownLockSupply } from "./budget.ts";
import { lockText } from "./draw-tables.ts";
import { batteriesText } from "./standby.ts";

/** A panel whose doors take no fire alarm tie-in (fire-alarm-tie.ts): a takeover keeps the release it has. */
export const NO_FIRE_TIE = "This job adds no fire alarm tie-in. Any fire alarm release the doors have now stays as it is.";

/** The plain notes printed on a Panel Type page (docs/ui/writing-rules.md); `builds`, every panel the type stands for. */
export function panelNotes(build: PanelBuild, builds: readonly PanelBuild[] = [build]): string[] {
  const notes: string[] = [];
  const fire = !build.noFireTie;
  if (build.family === "verkada") {
    // An AC12 runs on PoE with no battery (bughunt 28): a page of AC12s names none.
    const battery = build.boards.some((b) => b.product.model !== "AC12");
    notes.push(`Each Verkada controller comes as one sealed box: its board${battery ? ", power supply and battery are" : " and power supply are"} inside. Do not open it to add parts.`);
    const hinged = [...new Set(build.boards.map((b) => b.product.model).filter((m) => m !== "AC12"))];
    if (hinged.length > 0) notes.push(`Leave 2 in clear on the left of each ${hinged.length > 1 ? `${hinged.slice(0, -1).join(", ")} and ${hinged.at(-1)}` : hinged[0]} so its door opens.`);
    // A lock on its own supply takes a dry contact (KAL-699 gap 4: Mt Holly's exit devices on their own supplies).
    const locked = builds.flatMap((one) => one.landings).filter((l) => / relay \((wet|dry)\)/.test(lockText(l)));
    const dry = locked.filter((l) => ownLockSupply(l.door));
    if (locked.length > 0 && dry.length < locked.length) {
      const wet = locked.filter((l) => !ownLockSupply(l.door));
      const at24 = wet.filter((l) => wetLockVolts(l.door) === 24).length;
      notes.push(at24 === 0 || at24 === wet.length
        ? `Locks are wet: each door port's relay powers its lock at ${at24 ? 24 : 12} VDC. Set the door's voltage switch to ${at24 ? 24 : 12}VDC.`
        : "Locks are wet: each door port's relay powers its lock. Set the door's voltage switch to 24VDC where Lock Power says 24 VDC, and to 12VDC at the others.");
    }
    if (dry.length > 0 && dry.length === locked.length) notes.push("Each lock runs on its own supply at the door, such as an exit device's power supply. Set each door's voltage switch to None: its relay is a dry contact that triggers that supply.");
    else if (dry.length > 0) notes.push("Where Lock Power says dry, the lock runs on its own supply at the door, such as an exit device's power supply. Set that door's voltage switch to None: its relay is a dry contact that triggers that supply.");
    if (build.supplies.length > 0) notes.push(`Maglocks and other locks marked for a lock power supply land on the Altronix lock power supply beside the controller.${fire ? " Its fire alarm input releases them." : ""}`);
    // The AC12's line only where an AC12 is drawn (bughunt 7: an AC42 page told him about the AC12).
    // Only where an AC12 relay drives a lock: an AC12 that carries hubs alone has no lock to wire it to (job 171 gap 6).
    const ac12 = build.boards.some((b) => b.product.model === "AC12") && locked.some((l) => l.board?.product.model === "AC12");
    const faiBoards = build.boards.some((b) => b.product.model !== "AC41" && b.product.model !== "AC12");
    if (!fire) notes.push(NO_FIRE_TIE);
    else if (faiBoards) notes.push(`Wire the fire alarm relay (by others) to the controller's FAI. On a fire alarm the controller cuts its wet lock power: fail-safe locks release, fail-secure strikes stay locked and the lever still lets people out.${ac12 ? " The AC12 has no FAI: put the relay's NC contact in series with the lock." : ""}`);
    else if (ac12) notes.push("The AC12 has no FAI. Where a door ties into the fire alarm, put the fire alarm relay's NC contact (by others) in series with the lock.");
    // Bughunt 13: a sensor past the 12 V AUX's rating moves to AUX2 or its own reader port (rex-power.ts).
    const list = (names: string[]): string => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]!);
    const sensors = (names: string[]): string => (names.length > 1 ? `The motion sensors at doors ${list(names)} take` : `The motion sensor at door ${names[0]} takes`);
    for (const model of new Set(build.boards.map((b) => b.product.model))) {
      const mine = build.landings.filter((l) => l.board?.product.model === model);
      const reader = mine.filter((l) => l.rexPower === "reader").map((l) => l.door.name);
      const aux2 = mine.filter((l) => l.rexPower === "aux2").map((l) => l.door.name);
      const p = build.boards.find((b) => b.product.model === model)!.product;
      if (reader.length > 0) notes.push(`The ${model}'s 12 V AUX gives ${p.auxMa} mA, too little for every motion sensor. ${sensors(reader)} 12 V from ${reader.length > 1 ? "their own door's" : "its own door's"} reader + and −, which give ${p.readerMa} mA.`);
      if (aux2.length > 0) notes.push(`The ${model}'s AUX1 12 V is full. ${sensors(aux2)} 12 V from AUX2's 12V+ and 12V−.`);
    }
    // Verkada's "Fire Alarm Control Panel with AC41" page: no FACP input, so no wet locks where the fire alarm ties in.
    if (build.boards.some((b) => b.product.model === "AC41")) {
      if (fire) notes.push("The AC41 has no FAI. Where a door ties into the fire alarm, set its voltage switch to None and power the lock from a lock power supply with a fire alarm input.");
      notes.push("The AC41 has no 12 V AUX output. Power a door's motion sensor from that door's unused Wiegand + and −.");
    }
  } else if (build.family === "amag") {
    notes.push("The panel shop mounts the AMAG controller, its AC8/4 module and the AMAG power supply in the enclosure. The AC8/4 takes the supplies' AC fail and battery fail contacts.");
    notes.push("The transformer feeds the AMAG power supply. Land 120 VAC on the transformer, not the board.");
    notes.push(`Each door's lock relay triggers its output on the Altronix lock power supply beside the panel.${fire ? " Wire the fire alarm relay (by others) to that supply's FACP input." : ""}`);
    if (!fire) notes.push(NO_FIRE_TIE);
    notes.push("AMAG does not publish board current draw or the supply's and transformer's size. They are drawn dashed. Confirm them against AMAG's submittal.");
  } else if (build.family === "lens") {
    notes.push("LENS parts and sizes are to be confirmed. This layout shows names only; confirm the build against the LENS submittal.");
  } else {
    notes.push("The panel shop builds this backplate and wires the boards to the terminal blocks. The field lands each cable on the terminal blocks.");
    if (build.supplies.some((one) => one.role === "lock")) {
      notes.push("Each board's lock relay switches its lock output on the lock power supply. That wiring is pre-wired in the panel shop.");
      notes.push(fire ? "Wire the fire alarm relay (by others) to the lock power supply's fire alarm input. A fire alarm then drops every fail-safe lock." : NO_FIRE_TIE);
    } else if (build.landings.some((l) => l.pimBus !== undefined)) {
      // A wireless-only panel (Trove1 kit): battery locks, no lock power, nothing for a fire alarm to drop.
      notes.push("Every lock on this panel is a battery wireless lock: no lock power supply and no fire alarm tie-in. The locks stay as they are on a fire alarm, and the inside lever always lets people out.");
    }
    // One note a bus, its gateways in chain order: a second bus on another board or reader port gets its own (fixes 46).
    const buses = new Map<string, typeof build.landings>();
    for (const l of build.landings) if (l.pimBus !== undefined) buses.set(`${l.board?.position ?? ""}|${l.port}`, [...(buses.get(`${l.board?.position ?? ""}|${l.port}`) ?? []), l]);
    // A Type two or more panels share names no one panel's gateways: it says which ports carry a bus, and the
    // Termination Schedule lists each panel's chain (East Rockaway, blind test 3 job 02 round 2: H01 and H02 alike).
    const shared = builds.length > 1 && buses.size > 0;
    if (shared) {
      const ports = [...buses.values()].map((bus) => (bus[0]!.board ? `board ${bus[0]!.board.position}'s ${bus[0]!.board.product.portWord} ${bus[0]!.port || 1}` : "the controller's Reader 1"));
      const power = [...buses.values()][0]![0]!.boardPower ?? (build.supplies.find((one) => one.role === "board") ?? build.supplies.find((one) => one.role === "lock" && one.product.boardsToo))?.tag.split("-")[0] ?? "the board supply";
      notes.push(`On each panel, the wireless lock gateways on ${ports.length > 1 ? `${ports.slice(0, -1).join(", ")} and ${ports.at(-1)}` : ports[0]} share one RS-485 bus ${ports.length > 1 ? "a port" : "there"}, chained in the order the Termination Schedule lists them, each at its own address. Each takes 12 VDC from ${power}. Land the shield at the panel only.`);
    }
    for (const bus of shared ? [] : [...buses.values()].map((list) => [...list].sort((a, b) => a.pimBus! - b.pimBus!))) {
      const at = bus[0]!.board;
      const port = bus[0]!.port || 1;
      notes.push(`The wireless lock gateways (${bus.map((l) => l.door.name).join(", ")}) share one RS-485 bus on ${at ? `board ${at.position}'s ${at.product.portWord} ${port}` : "the controller's Reader 1"}, chained in that order, each at its own address. Each takes 12 VDC from ${bus[0]!.boardPower ?? (build.supplies.find((one) => one.role === "board") ?? build.supplies.find((one) => one.role === "lock" && one.product.boardsToo))?.tag.split("-")[0] ?? "the board supply"}. Land the shield at the panel only.`);
    }
    // A gateway on its own supply (Lock Power "at door", gateway-supply.ts) takes no power from the board supply, nor do
    // the gateways after it (blind test 3 job 02 round 3, bug 1: note 3 fed every gateway from DPS1).
    for (const supply of (shared ? builds : [build]).flatMap((one) => one.gatewaySupplies ?? [])) {
      const after = supply.feeds.filter((door) => door !== supply.at).map((door) => door.name);
      notes.push(`Except: ${supply.at.name} takes 12 VDC from its own supply beside it (${supply.product.maker} ${supply.product.model}, ${batteriesText(supply.batteries)} battery)${after.length ? `, and so ${after.length === 1 ? "does" : "do"} ${after.length > 1 ? `${after.slice(0, -1).join(", ")} and ${after.at(-1)}` : after[0]} after it` : ""}. Run only the RS-485 pair to ${supply.at.name}; land its Red and Black on that supply. Give the supply a 120 VAC outlet.`);
    }
    // Mountain Lakes HS gap 2: one controller, its MR52s in a second enclosure in another closet.
    const where = (one: { readonly tag: string; readonly room: string }) => (one.room ? `${one.tag}, in ${one.room}` : one.tag);
    if (build.controller) notes.push(`This enclosure holds subpanels only. They run on the controller in ${where(build.controller)}, over RS-485: run (1) 22/1P shielded from its controller's RS-485 port. The Board Schedule's addresses go on after the controller's own subpanels, so none repeats on that bus. Land the shield at the controller only.`);
    if (build.subpanels?.length) notes.push(`The controller also runs the subpanels in ${build.subpanels.map(where).join(" and ")}, over RS-485, on its own 22/1P shielded run. Set the end of line jumper only at the last subpanel on that run.`);
    // A panel of wireless lock gateways only lands no contact or REX: the locks report through their gateways.
    if (build.family === "mercury" && builds.some((one) => one.landings.some((l) => l.pimBus === undefined))) notes.push("Mercury prints no door roles on the inputs. Each door's contact lands on the odd input and its REX on the even one (Reader 1: IN1 and IN2). Set the same in the host software.");
  }
  if (build.boards.some((b) => b.where === "door")) notes.push("Run the cables to the door backplate across the hinge in a cable sleeve.");
  if (build.boards.some((b) => b.product.check) || build.supplies.some((s) => s.product.check)) {
    notes.push("Part sizes and board draws are from the makers' data sheets. Check them against the submittal before the shop builds the panel.");
  }
  return notes;
}
