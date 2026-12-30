import { describe, expect, it } from "vitest";
import { saysNoSuchFunction } from "../src/suite/suite-account.ts";
import { transferTrouble } from "../src/suite/suite-transfer.ts";

describe("a server in trouble (KAL-1016)", () => {
  it("is not taken for one that lacks the Archive list", () => {
    expect(saysNoSuchFunction({ code: "PGRST202", message: "Could not find the function public.plot_list_jobs_with_state" })).toBe(true);
    expect(saysNoSuchFunction({ code: "42883", message: "function plot_list_jobs_with_state() does not exist" })).toBe(true);
    expect(saysNoSuchFunction({ code: "XX000", message: "internal error: relation x does not exist" })).toBe(false);
  });

  it("does not blame his access when a send fails on the server's side", () => {
    expect(transferTrouble(500)).toContain("on our side");
    expect(transferTrouble(500)).not.toContain("access");
    expect(transferTrouble(401)).toContain("Sign in again");
    expect(transferTrouble(403)).toContain("project access");
  });
});
