import { typicalSheetOf, typicalsInSet, type DetailHost } from "./detail-sheets.ts";
import { drawingNumber } from "./sheet.ts";
import { fireAlarmWords, fireWordsAgainst, lockFail, type LockFail } from "./typical-gen/lock-fail.ts";
import { partsWithRowWords } from "./typical-gen-input.ts";
import { typicalCode } from "./typicals.ts";

/**
 * A Typical whose fire alarm words talk about the other kind of lock (UI audit 13, Left 2):
 * A1 is Fail Safe, and it keeps Schneider's second sentence, "Fail-secure lock allows free
 * egress and no ingress." The words print as written (the fidelity rule); Issue names the page.
 */
export type LockWordsClash = {
  readonly typical: string;
  readonly number: string;
  readonly sheetId: string;
  readonly fail: Exclude<LockFail, "">;
  readonly sentence: string;
};

export function lockWordsClashes(host: Pick<DetailHost, "typicals" | "devices" | "sections">): LockWordsClash[] {
  return typicalsInSet(host).flatMap((typical) => {
    if (!typical.wiring) return [];
    const words = typical.operation.fireAlarm || fireAlarmWords(typical.wiring);
    const fail = lockFail(partsWithRowWords(typical), typical.wiring.cables, words);
    const against = fireWordsAgainst(words, fail);
    const number = typicalSheetOf(host, typical.id);
    if (!fail || against.length === 0 || !number) return [];
    const sheet = host.sections.flatMap((section) => section.sheets).find((item) => drawingNumber(item.id) === number);
    return [{ typical: typicalCode(typical), number, sheetId: sheet?.id ?? "", fail, sentence: against[0]! }];
  });
}

/** One line for Issue and the agent: answer first, the sentence, then what to do. */
export function lockWordsText(clash: LockWordsClash): string {
  const said = clash.fail === "Fail Safe" ? "fail secure" : "fail safe";
  return `${clash.number}: ${clash.typical}'s wording says ${said}; this Typical is ${clash.fail} ("${clash.sentence}"). It prints as written. Change ${clash.typical}'s fire alarm words if they are wrong.`;
}
