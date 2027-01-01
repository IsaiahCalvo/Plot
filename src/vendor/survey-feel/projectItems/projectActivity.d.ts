// Plot's types for Survey's projectActivity.js (copied byte for byte; see README.md).
export type ProjectEvent = {
  id: string;
  actor_id: string | null;
  action: string;
  subject_id: string | null;
  subject_name: string | null;
  from_value: string | null;
  to_value: string | null;
  created_at: string;
};
export declare const ACTIVITY_PAGE: number;
export declare function describeProjectEvent(event: ProjectEvent, options?: { memberName?: (id: string) => string }): string;
export declare function groupActivity(events: readonly ProjectEvent[]): { at: number; events: ProjectEvent[] }[];
export declare function bucketLabel(at: number, now?: number, locale?: string): string;
export declare function eventDocumentId(event: ProjectEvent): string | null;
export declare function namesInEvents(events: readonly ProjectEvent[]): Map<string, string>;
