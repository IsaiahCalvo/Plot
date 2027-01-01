// Plot's types for Survey's keyboardLetters.js (copied byte for byte; see README.md).
export declare function agreedKey(
  event?: { key?: string; code?: string; shiftKey?: boolean; altKey?: boolean },
  at?: { typing?: boolean; inList?: boolean },
): { key?: string; code?: string; shiftKey?: boolean; altKey?: boolean } | null;
export declare function isWordBuildingKey(event: { key: string; keyCode?: number } | null | undefined): boolean;
export declare function installKeyboardLetters(typingSelector: string, win?: Window): () => void;
