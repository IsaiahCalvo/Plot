// Plot's types for Survey's focusRingSource.js (copied byte for byte; see README.md).
type FocusKey = Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey">;

export declare const LATE_FOCUS_MS: number;
export declare function focusSourceFromKey(event: FocusKey | null | undefined): "keyboard" | "maybe-keyboard" | null;
/** Starts listening once; later calls do nothing. */
export declare function installFocusRingSource(win?: Window): void;
export declare function resetFocusRingSourceForTests(): void;
