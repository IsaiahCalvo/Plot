import { abbreviationMeaning } from "./abbreviations.ts";
import type { Block } from "./device.ts";

/**
 * The plain name of a Block that is named by its tag prefix ("C" reads as
 * "Camera"). The Blocks panel shows it on each tile; the Legend prints it when
 * the master abbreviation list has no meaning for the code (bughunt 1: the
 * Legend printed "SPK", "ST-I" and "CW" for a speaker, strobe and clock).
 */
const FIGURE_WORD: Readonly<Record<string, string>> = {
  camera: "Camera",
  cardReader: "Card reader",
  door: "Door",
  contact: "Door contact",
  motion: "Motion",
  button: "Push button",
  acp: "Access panel",
  intercom: "Intercom",
  switch: "Switch",
  wap: "Wireless AP",
  chair: "Chair",
  table: "Table",
  sofa: "Sofa",
  speaker: "Speaker",
  equipment: "Equipment",
  lockdown: "Lockdown button",
  strobe: "Strobe",
  buttonBox: "Button box",
  lensPanel: "LENS cabinet",
  sign: "Signboard",
  clock: "Wireless clock",
  clockIp: "IP clock",
  clockWired: "Wired clock",
  clockTwo: "Two-sided clock",
  clockGuard: "Gym clock (guard)",
  clockDigital: "Digital clock",
  clockMaster: "Master clock",
  repeater: "Clock repeater",
  keypad: "Keypad",
  rex: "Request to exit",
  hub: "Alarm hub",
  gateway: "Gateway",
  airSensor: "Air sensor",
  dataOutlet: "Data outlet",
  alarmPanel: "Alarm panel",
  siren: "Siren strobe",
  alarmContact: "Alarm door contact",
  alarmMotion: "Alarm motion sensor",
  alarmGlass: "Glass break detector",
  deskStation: "Intercom desk station",
  viewingStation: "Video viewing station",
  lock: "Electronic lock",
  handhole: "Ground hand-hole",
  cameraPole: "Camera pole",
  illuminator: "IR illuminator",
};

/** Blocks that share a figure but not a job: the two paging boxes both draw as "equipment". */
const SERIES_WORD: Readonly<Record<string, string>> = {
  AMP: "Amplifier",
  HRN: "Horn",
  IPS: "IP speaker",
  PA: "Paging adapter",
  // LENS: two strobes share one figure, so each reads by its job.
  "ST-E": "Exterior strobe",
  "ST-I": "Interior strobe",
  // The wireless panic button draws as a button, read by its job (Cape May, Verkada BR33).
  DB: "Wireless panic button",
  // The battery door sensor shares the wired contact's figure (Verkada QC11-W).
  WDS: "Wireless door sensor",
  // A monitor point shares the door contact figure but watches a relay (Coffman E001, Ptarmigan ES: BO, PL; fix 170).
  MP: "Monitor point",
  EXP: "LENS expansion",
  // LENS-3 wireless (KAL-670): the receiver, the solar panel and the antenna all draw as equipment.
  WR: "LENS-3 RF receiver",
  WHN: "LENS-3 wireless horn",
  SPC: "LENS-3 solar panel charger",
  ANT: "LENS-3 antenna",
  LDB: "Lockdown button",
  LDS: "Lockdown station",
  RSS: "Status station",
  ATS: "ATS signboard",
  "CP-2": "Two-sided IP clock",
  CPD: "Two-sided IP clock",
  CB: "Clock converter box",
  // Intrusion: the panel and its expander share one figure.
  BP: "Alarm panel",
  BE: "Alarm expander",
  KP: "Alarm keypad",
  WH: "Wireless alarm hub",
  // The wireless lock gateway draws as equipment, read by its job (Verkada WH32, Schlage GWE).
  GW: "Wireless lock gateway",
  PTP: "Point-to-point radio",
};

/**
 * One name per Block. A Block named by its tag prefix reads as its job or its
 * figure; a Block with a real name ("Chair") keeps it.
 */
/**
 * A Series word that holds only on Plot's own figure for it: Plot's PH Block is the desk paging mic on the equipment
 * figure (KAL-612 fixes 164), while a PH a job made itself on the desk station figure (Amity, blind test set 1 job 04,
 * a LENS desk station) still reads "Intercom desk station".
 */
const SERIES_FIGURE_WORD: Readonly<Record<string, { readonly figure: string; readonly word: string }>> = {
  PH: { figure: "equipment", word: "Paging microphone" },
};

export function blockWord(block: Pick<Block, "name" | "figure">, seriesName: string): string {
  if (block.name !== seriesName) return block.name;
  const own = SERIES_FIGURE_WORD[seriesName];
  if (own && own.figure === block.figure) return own.word;
  return SERIES_WORD[seriesName] ?? FIGURE_WORD[block.figure] ?? block.name;
}

/** "Interior strobe" as a Legend row reads, "Interior Strobe"; capitals inside a word stay. */
export function titleWords(text: string): string {
  return text.replace(/(^|[\s(])([a-z])/g, (_, lead: string, letter: string) => `${lead}${letter.toUpperCase()}`);
}

/** A Block named by a code ("C", "WAP"): capitals and digits, six at most. */
export const isBlockCode = (name: string): boolean => /^[A-Z][A-Z0-9/-]{0,5}$/.test(name.trim());

/**
 * A Block's name in words, as the Legend prints it before he rewords a row: a code's
 * meaning ("C" is "Camera"), else its Series' word, else the name as typed.
 */
export function blockPlainName(block: Pick<Block, "name" | "figure">, seriesName: string): string {
  const code = isBlockCode(block.name) ? block.name.trim() : "";
  return (code && abbreviationMeaning(code)) || (code ? titleWords(blockWord(block, seriesName)) : block.name);
}
