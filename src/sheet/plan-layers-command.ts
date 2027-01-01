import { registerCommand } from "../shell/command-registry.ts";

let installed = false;

/**
 * PLANLAYERS on the command line and in Search: opens the Plan layers list for the Page on the desk
 * (shell/plan-layers-panel.ts). Registered when the desk's keys install, not when this file loads, so it
 * never runs inside command-registry.ts's own import chain (PR 483). The panel loads when it runs.
 */
export function installPlanLayersCommand(): void {
  if (installed) return;
  installed = true;
  registerCommand({
    id: "plan-layers",
    label: "Plan layers",
    icon: "layers",
    alias: "PLANLAYERS",
    words: "plan layers xref layer freeze thaw off on furniture dimensions hatch architect cad pdf layers optional content ocg floor plan underlay",
    run: () => void import("../shell/plan-layers-panel.ts").then((panel) => panel.openPlanLayers()),
  });
}
