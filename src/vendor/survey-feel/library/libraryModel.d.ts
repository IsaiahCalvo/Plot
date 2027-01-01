// Plot's types for Survey's libraryModel.js (copied byte for byte; see README.md).
export type LibraryScope = "mine" | "company";
export type LibraryKind = "category" | "categoryType";
export type LibraryEntry = { id: string; kind: LibraryKind; name: string; parentId: string | null; scope: LibraryScope; companyId: string | null; createdBy: string | null };
export type LibraryCompany = { id: string; role: string };
export declare const LIBRARY_KIND: { readonly CATEGORY: "category"; readonly CATEGORY_TYPE: "categoryType" };
export declare const LIBRARY_SCOPE: { readonly MINE: "mine"; readonly COMPANY: "company" };
export declare const LIBRARY_WORDS: { readonly mine: string; readonly company: string };
export declare function manageRefusal(entry: LibraryEntry, who: { userId: string | null; company: LibraryCompany | null }): string;
export declare function libraryOutline(entries: readonly LibraryEntry[], library: { scope: LibraryScope; companyId?: string | null; userId?: string | null }): (LibraryEntry & { types: LibraryEntry[] })[];
