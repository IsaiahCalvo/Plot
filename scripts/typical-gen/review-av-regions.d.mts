/** Types for review-av-regions.mjs (the AV regions of the typical review set). */
export interface AvReviewRef {
  src: "bogen" | "rch" | "se011";
  file?: string;
  page: number;
  rect: [number, number, number, number];
}

export interface AvReviewRegion {
  job: string;
  plot: "views" | "wiring";
  device?: string;
  name: string;
  title: string;
  ref: AvReviewRef;
  changed: string;
  justified: string[];
}

export declare const AV_REVIEW: AvReviewRegion[];
