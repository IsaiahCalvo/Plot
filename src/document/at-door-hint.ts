import { isExistingCable } from "./cable-types.ts";
import { panelJob } from "./panel-layout/index.ts";
import { panelAtDoor } from "./panel-at-door.ts";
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
  const doors = panelJob(doc as never)
    .builds.filter((build) => build.family === "verkada" && !panelAtDoor(build.panel.device))
    .flatMap((build) => build.landings.filter((landing) => !landing.input).flatMap((landing) => landing.door.members));
  if (doors.length === 0) return null;
  const keptCable = doors.filter((door) => door.cable?.kind === "list" && door.cable.items.some((item) => isExistingCable(doc.cableTypes.find((type) => type.id === item.cableTypeId))));
  const hit = jobTexts(doc).map((text) => IP_READER_WORDS.exec(text ?? "")?.[0]).find(Boolean);
  if (!hit && keptCable.length === 0) return null;
  const why = hit ? `The job names "${hit}", an IP reader on its own cable at each door` : `${keptCable.map((door) => door.name).slice(0, 4).join(", ")}${keptCable.length > 4 ? " and more" : ""} ${keptCable.length === 1 ? "keeps its" : "keep their"} old cable`;
  return `${why}, but ${doors.length === 1 ? "its door runs" : `${doors.length} doors run`} home to a closet panel. EDC puts a Verkada AC12 at each such door, on the old drop. To do that: plot panel at-door <job> <doors|all> --reuse-cable.`;
}
