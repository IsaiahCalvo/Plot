/** Types for review-gaps.mjs (C1, M4, M8, M9 and V18 in the review set). */
export declare const GAP_JOBS: Record<string, string>;

export interface GapPlotOnly {
  job: string;
  name: string;
  title: string;
  changed: string;
  justified: string[];
}

export declare const GAP_PLOT_ONLY: GapPlotOnly[];
