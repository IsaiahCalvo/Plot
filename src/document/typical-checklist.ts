import { partQty, type Typical, type TypicalPart } from "./typicals.ts";

/**
 * The checklist a Typical gives its devices in Survey (KAL-1012): plain rules read off its parts and its kind, one
 * question a step, in the order an installer works. Survey puts it on the Category it makes from the job.
 */
export type TypicalChecklist = {
  /** What the Typical is called: "Verkada Door, Electrified Mortise Lock with REX Switch". Survey names a door type's Category this. */
  readonly name: string;
  readonly code: string;
  /** A door type: Survey keeps each one as a Category of its own. */
  readonly door?: true;
  readonly checklist: readonly string[];
};

/** Makers and product lines that part names use: they keep their capital. */
const NAMES = new Set(("Aiphone Algo Altronix American Avigilon Axis Bogen Bosch Brivo Camden Chatsworth Cisco Gemini Genetec Honeywell Interlogix Lenel Leviton "
  + "Mercury Milestone Nyquist Panduit Pelco Primex Sapling Schlage Signo Stouchi Streamvault Symmetry Synergis Tomar Ubiquiti Verkada Viking").split(" "));

/** "Electrified Mortise Lock with REX Switch" in a sentence: "electrified mortise lock with REX switch". A word with a second capital or a digit stays, and so does a name. */
export function partWords(description: string): string {
  return description.trim().replace(/[A-Za-z][\w'’-]*/g, (word) => (!NAMES.has(word) && /^[A-Z][a-z'’]+(-[A-Z]?[a-z'’]+)*$/.test(word) ? word.toLowerCase() : word));
}

function partStep(part: TypicalPart): string | null {
  const words = partWords(part.description);
  const count = partQty(part);
  if (!words || count === 0 || part.partOfLock) return null;
  const many = count > 1 ? ` (${count} of them)` : part.perLeaf ? " (one on each leaf)" : "";
  if (part.existing) return `Does the existing ${words} still work?${many}`;
  return part.byOthers ? `Did others install the ${words}?${many}` : `Is the ${words} installed?${many}`;
}

/** What proves the finished work, by kind. A door is asked only about what it has. */
function proofSteps(typical: Typical): string[] {
  const parts = typical.parts.filter((part) => partQty(part) > 0).map((part) => part.description).join("\n");
  switch (typical.kind) {
    case "door": {
      const lock = /\block|strike|maglock|exit device|hinge/i.test(parts);
      return [
        ...(/reader|keypad|credential/i.test(parts) ? [lock ? "Does a good card unlock the door?" : "Does the reader read a card?"] : []),
        ...(/contact|position switch/i.test(parts) ? ["Does the system show the door open and closed?"] : []),
        ...(/\brex\b|request[- ]to[- ]exit/i.test(parts) ? ["Can you walk out with no alarm?"] : []),
      ];
    }
    case "camera": return ["Is the camera online?", "Is the camera aimed and in focus?"];
    case "intercom": return ["Does a call go through, with clear sound both ways?"];
    case "lens":
    case "av": return /speaker|horn/i.test(`${parts}\n${typical.subtitle}`) ? ["Does it play a page loud and clear?"] : ["Does it work?"];
    case "clock": return ["Does the clock show the right time?"];
    case "network": return ["Is it online?"];
    case "alarm": return ["Did you test it with the alarm panel?"];
    case "misc": return ["Does it work?"];
  }
}

export const typicalName = (typical: Pick<Typical, "title" | "subtitle">): string => typical.subtitle.trim() || typical.title.trim();

export function typicalChecklist(typical: Typical): string[] {
  const { defaultCable: cable } = typical;
  const cabled = cable.kind === "tbd" || (cable.kind === "list" && cable.items.length > 0);
  const steps = [
    ...(cabled ? ["Is the cable pulled and labeled?"] : []),
    ...typical.parts.map(partStep).filter((step): step is string => step !== null),
    ...(cabled ? ["Is the cable landed on its port?"] : []),
    ...proofSteps(typical),
  ];
  return [...new Set(steps)];
}
