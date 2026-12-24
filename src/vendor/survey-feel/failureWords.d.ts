// Plot's types for Survey's failureWords.js (copied byte for byte; see README.md).
export declare function isRawWords(message: unknown): boolean;
export declare function isOwnSentence(message: unknown): boolean;
export declare function failureReason(err: unknown, options?: { isOnline?: boolean }): string;
export declare function failureWords(what: string, err: unknown, options?: { alwaysSay?: boolean; isOnline?: boolean }): string;
