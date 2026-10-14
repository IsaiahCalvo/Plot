import { createSlot, createStore } from "./store.ts";

/**
 * "Print this draft" (slice 19), on a draft's page card and in the Sheet menu:
 * main.ts fills it. It prints that one Sheet to a PDF marked "DRAFT — NOT FOR
 * CONSTRUCTION" and changes nothing in the job.
 */
export const printDraftNow = createSlot<(sheetId: string) => void>("printDraftNow");

/**
 * True while Plot is busy, as while it prints a draft or Issues the set.
 * main.ts sets it on each paint; Print this draft greys out while it is on,
 * as Issue does (UI audit 40).
 */
export const plotBusy = createStore(false);
