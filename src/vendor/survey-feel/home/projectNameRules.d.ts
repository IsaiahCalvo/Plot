// Plot's types for Survey's projectNameRules.js (copied byte for byte; see README.md).
export declare const PROJECT_NAME_MAX: number;
export declare const PROJECT_NAME_TOO_LONG: string;
export declare const PROJECT_NAME_TAKEN: string;
export declare function cleanProjectName(value: unknown): string;
export declare function projectNameKey(value: unknown): string;
export declare function projectNameProblem(value: unknown): string | null;
export declare function projectNameTaken(value: unknown, rows: readonly { readonly id: string; readonly name: string }[], ownId?: string): boolean;
export declare function freeProjectName(name: string, takenNames?: Iterable<string>): string;
export declare function freeCopyName(base: string, takenNames?: Iterable<string>): string;
export declare function renameRestoredProjectIfTaken(client: unknown, projectId: string): Promise<{ from: string; to: string } | null>;
export declare function restoredRenameNote(names: { from: string; to: string }): string;
