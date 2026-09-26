/** The drawing `npm run dev` opens so a refresh is not an empty landing page. */
export const DEV_SAMPLE_PLOT = "Plot Test/Test.plt";

export function normalizePlotPath(value: string): string {
  return value.replaceAll("\\", "/");
}

function findPlot(plots: readonly string[], wanted: string | null | undefined): string | null {
  if (!wanted) {
    return null;
  }
  const key = normalizePlotPath(wanted);
  return plots.find((plot) => normalizePlotPath(plot) === key) ?? null;
}

/**
 * Which .plt to open on boot. A `?plot=` link wins, then the last file in this
 * tab, then the sample drawing while developing.
 */
export function plotPathForBoot(input: {
  dev: boolean;
  requested: string | null;
  savedPath?: string;
  plots: readonly string[];
}): string | null {
  if (input.requested) {
    return (
      findPlot(input.plots, input.requested) ??
      findPlot(input.plots, input.savedPath) ??
      input.savedPath ??
      (input.dev ? findPlot(input.plots, DEV_SAMPLE_PLOT) : null)
    );
  }
  if (input.savedPath) {
    return findPlot(input.plots, input.savedPath) ?? input.savedPath;
  }
  return input.dev ? findPlot(input.plots, DEV_SAMPLE_PLOT) : null;
}
