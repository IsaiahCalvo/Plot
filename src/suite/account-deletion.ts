/**
 * Delete account (KAL-907, Survey is the standard): Survey's words, its typed
 * DELETE confirm and its one server call, the delete-account edge function in
 * Survey's project (supabase/functions/delete-account). The Kal Voe account is
 * one account for Survey, Walkthru and Plot, so this removes it in all three.
 *
 * Survey's sources: components/accountDeletionConfirm.js (the typed word and
 * the button), components/AccountSettings.jsx handleDeleteAccount (the two
 * dialogs) and utils/accountPlatform.js requestAccountDeletion (the call and
 * its error words).
 */

/** The word typed to go on; the edge function refuses anything but `confirmation: "DELETE"`. */
export const ACCOUNT_DELETION_CONFIRMATION = "DELETE";

export function isAccountDeletionConfirmed(typed: unknown): boolean {
  return typeof typed === "string" && typed.trim() === ACCOUNT_DELETION_CONFIRMATION;
}

/** The button is self-serve: only a request on its way turns it off. */
export function deleteAccountButtonState({ loading = false }: { loading?: boolean } = {}): { disabled: boolean; label: string } {
  return { disabled: !!loading, label: loading ? "Deleting account…" : "Delete account" };
}

/** The row, in Survey's words. */
export const DELETE_ACCOUNT_ROW = { title: "Delete account", hint: "Permanently remove your account and its data." } as const;

/**
 * The first dialog: Survey's words, then one sentence Survey does not need to
 * say, that the one account goes from all three apps.
 */
export const DELETE_ACCOUNT_PROMPT = {
  title: "Delete account",
  message:
    "This permanently removes your account, your documents, projects, issues, survey photos and audio, and the Walkthru walks you own, also for everyone you shared them with. Documents other people own stay with them, and walks in a shared Walkthru organization go to its next member. " +
    "It is one account for Survey, Walkthru and Plot, so it is removed from all three.",
  label: `Type ${ACCOUNT_DELETION_CONFIRMATION} to continue`,
  confirm: "Continue",
} as const;

/** The second dialog, Survey's last word before the call. */
export const DELETE_ACCOUNT_CONFIRM = {
  title: "Delete account?",
  message: "This can't be undone. Your account and its data will be removed and you will be signed out.",
  confirm: "Delete account",
} as const;

/** Survey's note when the typed word is wrong. */
export const DELETE_ACCOUNT_NOT_TYPED = `Type ${ACCOUNT_DELETION_CONFIRMATION} to confirm account deletion.`;

/** Survey's fallback when a failure carries no words. */
export const DELETE_ACCOUNT_FAILED = "Failed to delete account";

// delete-account contract (owned by Survey's backend): 200 {deleted:true}; 400
// missing confirmation; 401 signed out; 403 agent token; 503 billing could not
// be cancelled safely (nothing deleted); 500 otherwise.
export const ACCOUNT_DELETION_ERROR_TEXT: Readonly<Record<number, string>> = {
  400: "Account deletion wasn't confirmed, so nothing was deleted. Try again.",
  401: "You were signed out. Sign in again, then delete your account.",
  403: "Your account can't be deleted from a connected agent. Sign in yourself to delete it.",
  409: "You're the only owner of a company. Make someone else an owner, or cancel its plan and delete it, then delete your account. Nothing was deleted.",
  503: "We couldn't cancel your subscription safely, so nothing was deleted. Try again or contact support.",
  500: "Your account couldn't be fully deleted. Try again or contact support.",
};

export const ACCOUNT_DELETION_NETWORK_ERROR_TEXT = "We couldn't reach the server, so nothing was deleted. Check your connection and try again.";

export function accountDeletionErrorMessage(status: number): string {
  return ACCOUNT_DELETION_ERROR_TEXT[status] ?? ACCOUNT_DELETION_ERROR_TEXT[500]!;
}

/** What Plot hands in: supabase-js's functions client (`client.functions`). */
export type FunctionsClient = {
  invoke: (name: string, options: { body: Record<string, unknown> }) => Promise<{ data: unknown; error: unknown }>;
};

/**
 * Survey's requestAccountDeletion: one POST to delete-account with
 * `{ confirmation: "DELETE" }`, as the signed-in account (supabase-js sends
 * the session's bearer token). A reply with a status reads Survey's words for
 * it; no reply at all reads the network words.
 */
export async function requestAccountDeletion(functionsClient: FunctionsClient): Promise<{ deleted: true }> {
  const { data, error } = await functionsClient.invoke("delete-account", {
    body: { confirmation: ACCOUNT_DELETION_CONFIRMATION },
  });
  if (error) {
    // supabase-js FunctionsHttpError carries the Response as `context`.
    const status = (error as { context?: { status?: unknown } } | null)?.context?.status;
    if (typeof status === "number") {
      const mapped = new Error(accountDeletionErrorMessage(status)) as Error & { status?: number };
      mapped.status = status;
      throw mapped;
    }
    throw new Error(ACCOUNT_DELETION_NETWORK_ERROR_TEXT);
  }
  const reply = data as { error?: unknown; deleted?: unknown } | null;
  if (reply?.error) throw new Error(String(reply.error));
  if (reply?.deleted !== true) throw new Error("Account deletion did not complete.");
  return { deleted: true };
}
