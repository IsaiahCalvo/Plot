import { isExistingCable } from "./cable-types.ts";
import { panelJob } from "./panel-layout/index.ts";
import { panelOffCloset } from "./panel-at-door.ts";
import { jobTexts } from "./retrofit-hint.ts";
import type { PlotDocument } from "./model.ts";

/**
 * Words that name an access system with an IP reader at each door, on its own network cable: ISONAS (EDC writes
 * "iSonos" on Ringwood, blind test 2 job 07), Pure IP readers, PoE readers.
 */
const IP_READER_WORDS = /\b(i-?son[ao]s|pure ?ip|ip (?:card )?readers?|poe (?:card )?readers?)\b/i;

/**
 * A `job check` hint (KAL-612 fixes 36): Verkada doors home run to a closet panel on a job that either names a per-door IP
 * reader system or keeps a door's old cable. EDC puts a Verkada AC12 at such a door, on its old drop: Ringwood (Rev A,
 * 3-2-2026, pp.1 to 4: "Cat5e wiring used for iSonos IP reader to be reused for AC12 door controller"), and Lopatcong MS
 * (blind test 01: "AC12 for the gym reader. With existing wiring"). A hint, never a fault: a closet panel may still be
 * right. Null when no Verkada door lands on a closet panel, or neither sign is there.
 */
export function atDoorHint(doc: PlotDocument): string | null {
  // A door is one landing, however many Devices it has, and its exit reader is part of it (Lopatcong's 7th Wing door:
  // CR-1-01 in, CR-1-02 out). A panel off any closet (an AC12 placed in "C125 (assumed)" by the gym door) is already
  // at its door (blind test 01, fcb6907a: the hint named CR-1-06 and counted 7 doors where 4 run to the closet).
  const doors = panelJob(doc as never)
    .builds.filter((build) => build.family === "verkada" && !panelOffCloset(doc, build.panel.device))
    .flatMap((build) => build.landings.filter((landing) => !landing.input && !landing.door.exitOf).map((landing) => landing.door));
  if (doors.length === 0) return null;
  const kept = (device: (typeof doors)[number]["members"][number]): boolean => device.cable?.kind === "list" && device.cable.items.some((item) => isExistingCable(doc.cableTypes.find((type) => type.id === item.cableTypeId)));
  const keptCable = doors.filter((door) => door.members.some(kept)).map((door) => door.members.find(kept)!);
  const hit = jobTexts(doc).map((text) => IP_READER_WORDS.exec(text ?? "")?.[0]).find(Boolean);
  if (!hit && keptCable.length === 0) return null;
  const why = hit ? `The job names "${hit}", an IP reader on its own cable at each door` : `${keptCable.map((device) => device.name).slice(0, 4).join(", ")}${keptCable.length > 4 ? " and more" : ""} ${keptCable.length === 1 ? "keeps its" : "keep their"} old cable`;
  return `${why}, but ${doors.length === 1 ? "its door runs" : `${doors.length} doors run`} home to a closet panel. EDC puts a Verkada AC12 at each such door, on the old drop. To do that: plot panel at-door <job> <doors|all> --reuse-cable.`;
}
