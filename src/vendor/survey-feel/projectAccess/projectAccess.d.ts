// Plot's types for Survey's projectAccess.js (copied byte for byte; see README.md).
type AccessKind = "private" | "company";
type AccessRole = "viewer" | "editor";
type AccessProject = { name?: string | null; description?: string | null; company_access?: string | null; cover_path?: string | null; user_id?: string | null } | null | undefined;
type AccessDraft = { name?: string; description?: string; access?: AccessKind; role?: AccessRole; coverFile?: File | null; removeCover?: boolean };
export declare function coverPath(projectId: string, previousPath: string | null | undefined, mime: string): string | null;
export declare const COMPANY_ROLES: readonly { value: AccessRole; label: string }[];
export declare function accessOf(project: AccessProject): { kind: AccessKind; role: AccessRole };
export declare function accessSummary(project: AccessProject, companyName?: string | null): string;
export declare function settingsChanges(project: AccessProject, draft: AccessDraft): { name?: string; description?: string; access?: AccessRole | null; coverFile?: File; removeCover?: boolean };
export declare const NAME_MAX: number;
export declare const DESCRIPTION_MAX: number;
export declare function settingsProblem(draft: AccessDraft): string | null;
export declare function leaveBlock(project: AccessProject, userId: string | null, role: string | null | undefined): string | null;
export declare const ROLE_GUIDE: readonly { can: string; owner: boolean; editor: boolean; viewer: boolean }[];
