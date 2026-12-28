// Plot's types for Survey's inviteSendSummary.js (copied byte for byte; see README.md).
export type InviteSendEntry<Invite> = { email: string; result: { success: boolean; invite?: Invite | null; accessGranted?: boolean; emailSent?: boolean; retryable?: boolean; deliveryUncertain?: boolean; error?: string } };
export type InviteSendItem<Invite> = { email: string; state: string; text: string; invite: Invite | null; canCopyLink: boolean; canRetry: boolean };
export declare function summarizeInviteSend<Invite>(entries: readonly InviteSendEntry<Invite>[], options?: { roleLabel?: string }): { tone: "success" | "warning" | "danger" | null; message: string; items: InviteSendItem<Invite>[]; sent: number; total: number };
export declare function mergeRetryResult<Invite>(original: InviteSendEntry<Invite>, retry: { success?: boolean; emailSent?: boolean; retryable?: boolean; error?: string }): InviteSendEntry<Invite>;
/** The addresses typed in an "Invite by email" box, each once, and the pieces that are not one. */
export declare function splitInviteEmails(raw: string): { emails: string[]; bad: string[] };
export declare function badInviteEmailsText(bad: readonly string[]): string;
export declare function ownInviteEmailText(emails: readonly string[], ownEmail: string | null | undefined): string;
