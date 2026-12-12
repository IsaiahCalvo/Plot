import { describe, expect, it, vi } from "vitest";

// The "Revision 0 is out" card repeated the header's Issue button (Plot audit, Dec 7): whatever the
// job's issue step says, the rail draws no card for it. Every other step keeps its card.
const step = vi.hoisted(() => ({ now: { kind: "issue", word: "Issued", label: "Revision 0 is out", why: "Press to issue again." } as Record<string, string> }));
vi.mock("../src/document/next-step.ts", async (load) => ({ ...(await load<typeof import("../src/document/next-step.ts")>()), nextStep: () => step.now }));

const { applyAction, createProject } = await import("../src/document/model.ts");
const { nextStepHtml } = await import("../src/shell/page-rail.ts");

function job() {
  const document = applyAction({ document: createProject({ name: "Maple" }), action: { type: "createSheet", section: "B", name: "Sheet B1", buildingFloor: 1 } });
  return { document, sheet: document.sections.flatMap((section) => section.sheets).find((item) => item.id === "B1")! };
}

describe("the Next card", () => {
  it("draws nothing for the issue step, issued or not", () => {
    const { document, sheet } = job();
    expect(nextStepHtml(document, sheet)).toBe("");
    step.now = { kind: "issue", label: "Issue the changes", why: "The set has changed since revision 0." };
    expect(nextStepHtml(document, sheet)).toBe("");
  });

  it("keeps the other steps", () => {
    const { document, sheet } = job();
    step.now = { kind: "address", label: "Type the site address", why: "It prints on the cover and in every title block." };
    expect(nextStepHtml(document, sheet)).toContain('data-next-step="address"');
  });
});
