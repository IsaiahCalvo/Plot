import type { SuiteLink } from "./suite-link.ts";

/** A job's details for Survey's job list (KAL-580): its own id, where it is shared, and its size. */
export type PlotShareFacts = {
  projectId: string;
  suite: SuiteLink | null;
  sheets: number;
  devices: number;
  revision: string;
};
