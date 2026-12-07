import type * as Teams from "@microsoft/teams-js";

let teams: typeof Teams | undefined;

export function startTeamsTab(): void {
  if (location.pathname !== "/teams" || window.parent === window) return;
  void import("@microsoft/teams-js").then(async (sdk) => {
    await sdk.app.initialize();
    teams = sdk;
  }).catch(() => {
    // The route also opens directly in a browser.
  });
}

export function teamsPopup(): typeof Teams.authentication | undefined {
  return teams?.authentication;
}

export async function finishTeamsPopup(result: { state: string | null; code: string | null }): Promise<void> {
  const sdk = await import("@microsoft/teams-js");
  await sdk.app.initialize();
  sdk.authentication.notifySuccess(JSON.stringify(result));
}
