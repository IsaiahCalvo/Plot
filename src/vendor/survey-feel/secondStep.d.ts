// Types for Survey's secondStep.js (copied byte for byte; see README.md).
export type Factor = { readonly id: string; readonly status: string };
export declare const SECOND_STEP_REFUSED_MESSAGE: string;
export declare function tokenClaims(accessToken: string | null | undefined): Record<string, unknown> | null;
export declare function provenFactors(user: { factors?: unknown } | null | undefined): Factor[];
export declare function needsSecondStep(accessToken: string | null | undefined, user: { factors?: unknown } | null | undefined): boolean;
export declare function sessionNeedsSecondStep(session: { access_token?: string; user?: { factors?: unknown } | null } | null | undefined): boolean;
