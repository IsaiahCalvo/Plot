import { connectGoogleInTab, disconnectGoogleDrive, googleDriveAvailable, readGoogleLink } from "../shell/google-drive-picker.ts";
import type { ConnectedActions, ConnectedAgent } from "../shell/settings-connected.ts";
import { connectMicrosoft, disconnectMicrosoft, microsoftAccountName, microsoftConnected } from "./microsoft-drive.ts";
import { suiteRpc } from "./suite-account.ts";

type Answer = { data: unknown; error: { message?: string } | null };

/**
 * What Settings > Connected services asks and does (KAL-1088). OneDrive is connected in this browser alone; Google
 * Drive and the AI agents belong to the Kal Voe account, so the server is asked.
 */
export const connectedActions: Omit<ConnectedActions, "books" | "dropBook"> = {
  oneDrive: () => ({ connected: microsoftConnected(), email: microsoftAccountName() }),
  connectOneDrive: (signal) => connectMicrosoft("account", null, { signal }),
  disconnectOneDrive: () => disconnectMicrosoft(),
  readGoogle: async () => (googleDriveAvailable() ? await readGoogleLink() : null),
  connectGoogle: (signal) => connectGoogleInTab({ stopped: () => signal.aborted }),
  disconnectGoogle: () => disconnectGoogleDrive(),
  readAgents: async () => {
    const { data, error } = (await suiteRpc("list_connected_agent_links", {})) as Answer;
    if (error) throw new Error(error.message || "No answer.");
    return (data as ConnectedAgent[] | null) ?? [];
  },
  removeAgent: async (id) => {
    const { error } = (await suiteRpc("revoke_agent_link", { p_id: id })) as Answer;
    if (error) throw new Error(error.message || "No answer.");
  },
};
