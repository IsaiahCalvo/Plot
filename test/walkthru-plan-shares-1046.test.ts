import { afterEach, describe, expect, it, vi } from "vitest";
import * as account from "../src/suite/suite-account.ts";
import { canInvitePlan, projectLimitWords } from "../src/suite/suite-projects.ts";

// KAL-1046: someone on Free here who pays for Walkthru may make any number of projects and invite
// people to them, as Survey's row rules say. Plot told them to upgrade first.
const counted = vi.hoisted(() => ({ owned: 1 }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ from: () => ({ select: () => ({ eq: async () => ({ count: counted.owned, error: null }) }) }) }),
}));

const as = (over: object) => vi.spyOn(account, "suiteState").mockReturnValue({ ...account.suiteState(), userId: "me", tier: "free", ...over } as never);
afterEach(() => vi.restoreAllMocks());

describe("a Walkthru plan in Plot", () => {
  it("may invite people and make more than one project", async () => {
    as({ walkthruPlan: true });
    expect(canInvitePlan()).toBe(true);
    expect(await projectLimitWords()).toBeNull();
  });

  it("leaves a Free account with neither where it was", async () => {
    as({ walkthruPlan: false });
    expect(canInvitePlan()).toBe(false);
    expect(await projectLimitWords()).toContain("limit of 1 project");
  });
});
