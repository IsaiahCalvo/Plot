// Plot's types for Survey's libraryStore.js (copied byte for byte; see README.md).
import type { LibraryCompany, LibraryEntry, LibraryKind, LibraryScope } from "./libraryModel.js";
export type LibraryState = { entries: readonly LibraryEntry[]; outbox: readonly unknown[]; company: LibraryCompany | null; status: string; error: string };
export type LibraryAnswer = { ok: boolean; reason?: string };
export type LibraryStore = {
  getState(): LibraryState;
  subscribe(listener: () => void): () => void;
  ready(): Promise<unknown>;
  refresh(): Promise<unknown>;
  add(entry: { kind: LibraryKind; name: string; parentId?: string | null; scope: LibraryScope }): LibraryAnswer;
  rename(id: string, name: string): LibraryAnswer;
  remove(id: string): LibraryAnswer;
};
export declare function libraryStatusLine(state: Pick<LibraryState, "outbox" | "status">): string;
export declare function createLibraryStore(options: { client: unknown; userId: string; loadCompany?: () => Promise<unknown> }): LibraryStore;
export declare function libraryStoreFor(options: { client: unknown; userId: string; loadCompany?: () => Promise<unknown> }): LibraryStore;
