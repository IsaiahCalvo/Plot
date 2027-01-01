/** Types for review-systems.mjs (LENS, school paging and clock typicals in the review set). */
export declare const SYS_JOBS: Record<string, [list: "LENS_TYPICALS" | "AV_TYPICALS" | "CLOCK_TYPICALS", code: string]>;

export interface SysPlotOnly {
  job: string;
  name: string;
  title: string;
  changed: string;
  justified: string[];
}

export declare const SYS_PLOT_ONLY: SysPlotOnly[];
