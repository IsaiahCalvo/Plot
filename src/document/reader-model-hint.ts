import { cliWord } from "./cli-word.ts";
import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { keyNumbers } from "./typical-gen/parts.ts";
import { typicalCode, type Typical } from "./typicals.ts";

type HintHost = { readonly devices: readonly Device[]; readonly typicals: readonly Typical[] };

type ReaderRow = { readonly typical: Typical; readonly part: string; readonly model: string };

/** Each door Typical the job's work Devices use, with its card reader's drawn id and the model its row buys ("" for none). */
function readerRows(host: HintHost): ReaderRow[] {
  const used = new Set(host.devices.filter(isWork).flatMap((device) => (device.typical?.kind === "ref" ? [device.typical.typicalId] : [])));
  return host.typicals.flatMap((typical) => {
    if (!used.has(typical.id) || typical.kind !== "door" || !typical.wiring) return [];
    const keys = keyNumbers(typical.wiring);
    return typical.wiring.parts.flatMap((part) => {
      if (part.kind !== "cardReader" || part.existing || part.byOthers || !keys.has(part.id)) return [];
      const row = typical.parts.find((one) => one.key === keys.get(part.id));
      if (!row || row.byOthers || row.existing || (row.qty ?? 1) === 0) return [];
      return [{ typical, part: part.id, model: [row.maker.trim(), row.partNumber.trim()].filter(Boolean).join(" ") }];
    });
  });
}

/**
 * `job check`'s hint for a door Typical whose card reader names no maker or model, so its Bill of Materials row prints
 * TBD, on a job whose other door Typicals buy one reader. Blind test set 10 job 03 round 4 (B2): A1 (library A5) printed
 * "TBD / TBD" for its reader while the other nine reader doors bought the Schlage MT11. A hint that names the command,
 * never a change: Plot never guesses the reader (suite rules: plain rules, never a best guess).
 */
export function readerModelHint(host: HintHost, job = "<job>"): { readonly typicals: readonly string[]; readonly hint: string } | null {
  const rows = readerRows(host);
  const blank = rows.filter((row) => !row.model);
  if (blank.length === 0) return null;
  const named = [...new Set(rows.filter((row) => row.model).map((row) => row.model))];
  // Only where the job's other doors agree on one reader: a job that names none yet has nothing to point at.
  if (named.length !== 1) return null;
  const codes = [...new Set(blank.map((row) => typicalCode(row.typical)))];
  const first = blank[0]!;
  const who = codes.length === 1 ? `${codes[0]}'s card reader names no model, so its Bill of Materials row prints TBD.` : `${codes.slice(0, -1).join(", ")} and ${codes[codes.length - 1]} name no card reader model, so their Bill of Materials rows print TBD.`;
  const jobWord = job === "<job>" ? job : cliWord(job);
  const hint = `${who} Your other door Typicals buy the ${named[0]}. To buy it here too: plot typical swap-part ${jobWord} ${typicalCode(first.typical)} ${first.part} --as ${cliWord(named[0]!)}.`;
  return { typicals: codes, hint };
}
