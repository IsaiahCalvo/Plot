/**
 * What `typical swap-part` can't carry over by itself, said in its reply (blind test set 9, fixes 146):
 * - job 03: a glass break swapped over I29's motion sensor left wires on terminals the new part lacks, and check failed;
 * - job 02: `--as "Bosch DS1101i"` kept the label "Motion Sensor" (Plot can't tell what kind of part a typed name is);
 * - job 01: the heading and notes kept the old maker's words and the old part's name.
 * `--part-name` names what the new part is; the reply lists the words still left for you to read.
 */
import { rowWords } from "../document/typical-actions.ts";
import { droppedLabelWords, nameLinesOf, namesAnyWord, relabelWords } from "../document/part-label-words.ts";
import type { PartSpec, TypicalSpec } from "../document/typical-gen/types.ts";
import { namesModel, type OldProduct } from "./typed-swap-words.ts";

/** The part named as `label`: its label, its stacked name lines and its row's words. */
export function withLabel(part: PartSpec, label: string): PartSpec {
  const was = part.label.trim();
  const words = rowWords(part);
  const lines = part.nameLines ?? [];
  // The line that names the product ("(Bosch DS1101i)") stays; the words above it named the old kind of part.
  const model = (part.productId ?? "").trim().split(/\s+/).pop() ?? "";
  const product = model ? lines.findIndex((line) => line.includes(model)) : -1;
  const named = product > 0 ? [label, ...lines.slice(product)] : lines.length && lines.join(" ").trim().toLowerCase() === was.toLowerCase() ? nameLinesOf(label) : lines.map((line) => relabelWords(line, was, label));
  const description = relabelWords(words.description, was, label);
  const keyText = [words.maker, description !== words.description ? description : label, words.partNumber].filter(Boolean).join(", ");
  return { ...part, label, keyText, ...(lines.length ? { nameLines: named } : {}) };
}

/** Wires left on terminals the swapped part does not have: "Red of D4 on +". */
export function unlandedWires(after: TypicalSpec, partId: string): string[] {
  const part = after.parts.find((item) => item.id === partId);
  if (!part) return [];
  const names = new Set(part.terminals.map((terminal) => terminal.name));
  const wires = after.cables.flatMap((cable) => cable.conductors.flatMap((conductor) => conductor.to.filter((at) => at.part === partId && !names.has(at.terminal)).map((at) => `${conductor.color} of ${cable.code} on ${at.terminal}`)));
  const lines = (after.avLines ?? []).flatMap((line) => [...(line.from ? [line.from] : []), ...line.drops].filter((at) => at.part === partId).flatMap((at) => at.lands.filter((land): land is string => !!land && !names.has(land)).map((land) => `${line.cable} on ${land}`)));
  return [...new Set([...wires, ...lines])];
}

export interface Leftovers {
  readonly code: string;
  /** The drawn part's id, for the terminal command. */
  readonly partId?: string;
  /** Terminal names the typed product kept from the old maker's part ("OPEN 1"). */
  readonly terminals?: readonly string[];
  readonly job: string;
  readonly oldLabel: string;
  readonly newLabel: string;
  readonly old: OldProduct;
  /** No part the Typical still draws or lists is the old maker's. */
  readonly makerGone: boolean;
  /** The swap drew another kind of part (a motion sensor to a glass break). */
  readonly kindChanged: boolean;
  readonly heading: readonly string[];
  readonly operation: readonly string[];
  /** A door Typical's ingress, egress and fire alarm words (typical edit --ingress and the rest). */
  readonly doorOperation?: readonly string[];
  readonly notes: readonly string[];
}

/**
 * Where the words still name the old part after a swap: the heading, the operation paragraph, and each note by its
 * place, with the command that retypes them. Null when nothing is left.
 */
export function leftoverWords(left: Leftovers): string | null {
  const dropped = droppedLabelWords(left.oldLabel, left.newLabel);
  const maker = left.makerGone && left.old.maker.trim() ? new RegExp(`(^|[^A-Za-z0-9])${left.old.maker.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9])`, "i") : null;
  const terminals = left.terminals ?? [];
  const namesTerminal = (text: string): boolean => terminals.some((name) => new RegExp(`(^|[^A-Za-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9])`).test(text));
  const stale = (text: string): boolean => namesModel(text, left.old.model) || (!!maker && maker.test(text)) || namesAnyWord(text, dropped) || namesTerminal(text);
  const where: string[] = [];
  if (left.heading.some(stale)) where.push("the heading");
  if (left.operation.some(stale)) where.push("the operation words");
  const doorWords = (left.doorOperation ?? []).some((text) => !!text && stale(text));
  if (doorWords) where.push("the ingress, egress or fire alarm words");
  // A part of another kind: every note the swap kept was written for the old one.
  const notes = left.notes.flatMap((note, at) => (!/^cable label:/i.test(note.trim()) && (left.kindChanged || stale(note)) ? [at + 1] : []));
  if (notes.length) where.push(notes.length === 1 ? `note ${notes[0]}` : `notes ${notes.join(", ")}`);
  // Fox Lane MS (blind test set 9 job 01 bug 3): a LiftMaster arm swapped for a DoorKing 1601 kept "OPEN 1" on its wiring
  // label and in the ingress words, and the reply listed nothing.
  const renames = terminals.length && left.partId
    ? ` The wiring still names the old part's ${terminals.length === 1 ? "terminal" : "terminals"} ${terminals.join(", ")}. Rename ${terminals.length === 1 ? "it" : "each"} to the new part's own with plot typical terminal ${left.job} ${left.code} --edit '{"op":"renameTerminal","part":"${left.partId}","terminal":"${terminals[0]}","label":"<its name on the new part>"}'.`
    : "";
  if (!where.length) return renames ? renames.trim() : null;
  const was = [left.old.maker, left.old.model].filter((bit) => bit.trim()).join(" ") || left.oldLabel;
  const list = where.length === 1 ? where[0]! : `${where.slice(0, -1).join(", ")} and ${where[where.length - 1]}`;
  const wiring = left.operation.some(stale) ? ` The operation words are in the wiring: change them with plot spec from and plot typical wiring.` : "";
  return `${list[0]!.toUpperCase()}${list.slice(1)} may still describe the old ${was}. Read them in plot typical show ${left.job} ${left.code}, then retype what no longer fits with plot typical edit ${left.job} ${left.code} --subtitle "..." --note "..." (one --note for each note to keep)${doorWords ? `, and --ingress, --egress or --fireAlarm "..."` : ""}.${wiring}${renames}`;
}
