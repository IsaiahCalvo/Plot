import type * as Teams from "@microsoft/teams-js";

type TeamsAuthentication = typeof Teams.authentication;

let initialization: Promise<TeamsAuthentication | undefined> | undefined;

export function isTeamsRoute(): boolean {
  return location.pathname === "/teams" || location.pathname === "/teams/";
}

export function startTeamsTab(): void {
  if (window.parent === window) return;
  initialization ??= import("@microsoft/teams-js").then(async (sdk) => {
    await sdk.app.initialize();
    return sdk.authentication;
  }).catch(() => undefined);
}

export async function waitForTeamsReady(): Promise<TeamsAuthentication | undefined> {
  startTeamsTab();
  const ready = initialization;
  if (!ready) return undefined;
  // An iframe outside Teams may never answer the SDK handshake.
  return new Promise((resolve) => {
    const timeout = setTimeout(() => resolve(undefined), 1000);
    void ready.then((authentication) => {
      clearTimeout(timeout);
      resolve(authentication);
    });
  });
}

export async function finishTeamsPopup(result: { state: string | null; code: string | null }): Promise<void> {
  const sdk = await import("@microsoft/teams-js");
  await sdk.app.initialize();
  sdk.authentication.notifySuccess(JSON.stringify(result));
}
