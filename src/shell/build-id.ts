declare const __PLOT_BUILD__: string | undefined;

/** The commit this copy of Plot was built from (build-id.config.ts), or "dev" when it was not built by Vite. */
export function plotBuild(): string {
  return typeof __PLOT_BUILD__ === "string" && __PLOT_BUILD__ ? __PLOT_BUILD__ : "dev";
}

/** Puts the build on <html data-plot-build>, so a tester or a script can read it without opening Settings. */
export function markPlotBuild(): void {
  if (typeof document !== "undefined") document.documentElement.dataset.plotBuild = plotBuild();
}
