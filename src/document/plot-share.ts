import type { SuiteLink } from "./suite-link.ts";

/** A job's details for Survey's job list (KAL-580): its own id, where it is shared, and its size. */
export type PlotShareFacts = {
  projectId: string;
  suite: SuiteLink | null;
  sheets: number;
  devices: number;
  revision: string;
  /** The walks this job came from or took in (KAL-1005), so Home can find the job a walk already has. */
  walkIds?: readonly string[];
  /** The same for the Survey documents and Projects it was made from (KAL-1055). */
  surveyIds?: readonly string[];
};
