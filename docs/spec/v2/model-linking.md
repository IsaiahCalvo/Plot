# Model linking

How every part of a job points at every other part: Devices, Typicals, cable
codes, cable runs, their two ends, closets and the equipment in them. One
source of truth, stable ids, nothing copied that can drift. Code:
`src/document/links/`. Tests: `test/links/`.

Other sessions (schedules, risers, wall fields, panel layouts, floor plans)
read this model. The interface they rebase onto is the **Read API** below.
Keep to it; ask here before adding a stored field.

## Today's model, before this change

| From | To | How | Problem |
|---|---|---|---|
| Device | Block, Series, Layer, Sheet | id | none |
| Device | Typical | `device.typical` id, or follows `block.defaultTypicalId` | none |
| Device | cable codes | `device.cable` items by `cableTypeId` | none |
| Typical | cable codes | `defaultCable` by `cableTypeId` | none |
| Typical wiring | cable codes | `wiring.cables[].code`, a **copied code string** | a renamed or deleted code leaves it pointing at nothing |
| Device | switch, switch port, patch panel port | `device.patch` **free text** | two Devices can claim one port; renaming a switch means retyping every row; risers and rack elevations cannot count ports |
| Device | room | `fields.location` **free text**, or the Zone it sits in | text drifts from the Zone (left as is, see open questions) |
| Device | closet | nothing | riser decision 3 needs it |
| Cable | its two ends | nothing; a cable is only a code in the bubble | no cable tag, no termination, no pathway |
| Panel on a floor plan | panel on a wall field | nothing | wall-field decision 11 says they are the same thing |

## The model after this change

Three new lists on the Project, all optional in the file. A PLT without them
opens unchanged; Plot builds them from what it already has (see Migration).

```ts
type Closet = { id; name; buildingFloor: number; room: string };

type Equipment = {
  id; kind: "switch" | "patchPanel" | "panel" | "power" | "other";
  name: string;            // "SW1", "ACP-2"
  closetId: string | null; // which closet it sits in
  portCount?: number;      // switches and patch panels
  deviceId?: string;       // the placed Device it is (a panel on the plan)
  maker?: string; model?: string; byOthers?: boolean;
};

type RunEnd =
  | { kind: "open" }                                   // not landed yet
  | { kind: "device"; deviceId }                       // a Device's own end; its terminals come from the Typical's wiring
  | { kind: "port"; equipmentId; port: string }        // a switch or patch panel port ("12"); "" = port not chosen
  | { kind: "equipment"; equipmentId; terminal?: string }; // a panel's terminals ("Reader 1")

type CableRun = {
  id; cableTypeId: string | null;
  a: RunEnd; b: RunEnd;     // a is the Device end for a Device's cable
  slot?: string;            // "<cableTypeId>#<n>" or "patch": one of a Device's cables
  cord?: true;              // a patch cord between two ports
  label?: string;           // a cable tag he typed; absent = derived
  pathway?: { legs: { sheetId; points: { xIn; yIn }[] }[] };
  lengthFt?: number;
};

// On PlotDocument, all optional:
closets?: Closet[]; equipment?: Equipment[]; cableRuns?: CableRun[];
closetFloorRules?: { buildingFloor: number; closetId: string }[];
// On Device, optional:
homeClosetId?: string;      // the Device override from riser decision 4
```

### Who owns what

- **A Device's cables are runs.** Each cable in the Device's cable list
  (`L,D1` is two, `(2)E1` is two) is one run with `slot` set and `a` on the
  Device. Plot adds and removes these runs as the cable list changes. A run
  that changes code keeps its id, its far end and its pathway.
- **The far end is the truth for patching.** A Device's data run (`A1`, `A4`,
  `A7`, or the `patch` slot when its cable is blank) lands on a port. A patch
  panel port reaches a switch port by a cord run.
- **`device.patch.switch`, `switchPort` and `patchPanelPort` are a view.**
  Plot writes them from the runs after every edit. Typing in those cells, or
  an Excel import, moves the run instead: a new switch name makes a switch, a
  port moves the run's end. So the Patching Schedule, its Excel and the
  schedule grid keep working, and every reader sees one answer.
  VLAN, IP, mask, gateway and MAC stay on the Device; they are its facts.
- **Cable tags are derived.** A Device's run takes its Typical's label rule
  (`CR-D-xx-yy`): the wiring cable's head, then the rule's tail with each
  placeholder filled from the Typical's label legend ("yy-Floor Number",
  "zz-Device Number", "zz-Port Number", "yy-Rack Number"). With no legend,
  xx is the floor and yy the Device number. With no rule the tag is the
  Device tag, plus the code when it has more than one cable. A second cable
  of one code adds `-2`. A typed `label` wins.
- **Equipment that is a placed Device** (`deviceId`) takes the Device's tag
  as its name, so a retag carries through.
- **Typed equipment and cords** (`typed: true`) are the ones Plot made from
  patch text. Plot drops them again once no cable uses them. Equipment he
  edits or adds by hand is never dropped.
- **Device terminals are derived.** A run's Device end lands on the terminals
  its Typical's wiring gives the cable with the same code, the n-th of that
  code for the n-th run.
- **Home closet**: the Device's `homeClosetId`, else the floor rule, else the
  nearest closet on or below its floor, else none (riser decision 4).

## Read API

Import from `src/document/links/index.ts`. Every function is pure.

- `closetsOf(doc)`, `equipmentOf(doc)`, `runsOf(doc)`: the lists, empty when absent.
- `runsOfDevice(doc, deviceId)`: the Device's runs, in slot order.
- `runsAtEquipment(doc, equipmentId)`: every run with an end on it.
- `deviceCables(doc, deviceId)`: per run: `{ run, cableType, tag, home, homeText, terminals }`.
  `home` is the resolved far end (switch and port through a cord), `homeText`
  is how a schedule prints it ("SW1 port 12").
- `homeClosetOf(doc, device)`: the closet, with `why: "device" | "rule" | "nearest"`.
- `devicePortView(doc, deviceId)`: `{ switch, switchPort, patchPanelPort }` as the Patching Schedule shows it.
- `cableTag(doc, run)`: the tag.
- `checkModel(doc)`: the integrity findings (below).

Writes go through `LinkAction` (`src/document/links/actions.ts`), dispatched by
`applyAction` like every other edit: `addCloset`, `editCloset`,
`deleteCloset`, `addEquipment`, `editEquipment`, `deleteEquipment`,
`setRunEnd`, `landRun`, `setRunPathway`, `setRunLabel`, `addRun`, `deleteRun`,
`setHomeCloset`, `setFloorRule`. Deleting a closet or equipment opens every
end that pointed at it; it never leaves a dangling id.

## Migration

`PLOT_VERSION` stays 1; the new lists are optional. On open (`parsePlot`) and
after every edit (`applyAction`):

1. Every Device gets one run per cable in its list. Old jobs have none, so they
   get them now, open at the far end.
2. A Device with switch or patch panel text gets a switch (one per distinct
   name), a patch panel per switch when a patch panel port is typed, its data
   run landed on that port, and a cord from the panel port to the switch port.
3. Nothing a PLT already says is rewritten on open: the patch text reads back
   the same, the cable list is untouched.

## The model checker

`checkModel(doc)` returns findings. Each reads by `docs/ui/writing-rules.md`:
a bold label, then one plain sentence. It shows in the **Links** pane on the
left rail (on the phone, the Links tab in the Layers drawer), the same way the
circuit checker shows in the terminal editor, and its problems also show in
the Issue dialog. **Show** opens the Device's Sheet with it picked. A cable
that is not landed has a **Land on** list (the job's equipment, and each
placed panel or switch Device); a switch or patch panel then asks for the port.

A Typical's wiring calls a patch cord `PC`. It plugs in at the Device and is
never on the cable legend, so the checker does not report it as missing.

| Label | When |
|---|---|
| **Missing** | any id that points at nothing: a Device's Block, Series, Layer, Sheet, Typical, cable code or closet; a Typical's cable code (in its default cable or its wiring); a run's code, Device, equipment or pathway Sheet; equipment's closet or Device; a floor rule's closet |
| **Not landed** | a Device's cable with an open far end |
| **No terminal** | a Device's cable its Typical's wiring does not carry |
| **Port taken** | two cables on one port; on a patch panel port, one cable behind and one cord in front is normal, so two cables or two cords |
| **No such port** | a numbered port above the equipment's port count |
| **Wrong closet** | a cable lands on equipment in another closet than the Device's home closet |
| **Wrong Typical** | the Typical is for another kind of Device (a door Typical on a camera) |
| **Cable differs** | the Device's cable is set by hand and differs from its Typical's |
| **Tag** | two Devices with one tag, or two cables with one tag (a problem); a tag typed by hand that its Series would not give (a note) |

## Open questions for Isaiah

1. Location text: I recommend the Zone wins when the Device sits in one, and the typed text only fills in when it does not; today both exist.
2. Patch panel names: I recommend one patch panel per switch until the rack session splits them into 24-port panels.
3. Cable tags with no label rule: I recommend the Device tag, plus the code when the Device has more than one cable.
