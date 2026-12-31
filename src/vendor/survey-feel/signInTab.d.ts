export function signInTabState(): string;
export function openSignInTab(company: string): Window | null;
export function signInTabAnswer(state: string, options?: { signal?: AbortSignal; waitMs?: number; everyMs?: number }): Promise<{ code?: string; error?: string } | null>;
