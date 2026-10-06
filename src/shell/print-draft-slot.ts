import { createSlot } from "./store.ts";

/**
 * "Print this draft" (slice 19), on a draft's page card and in the Sheet menu:
 * main.ts fills it. It prints that one Sheet to a PDF marked "DRAFT — NOT FOR
 * CONSTRUCTION" and changes nothing in the job.
 */
export const printDraftNow = createSlot<(sheetId: string) => void>("printDraftNow");
