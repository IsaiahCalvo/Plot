import type { AccountPlan } from "../suite/suite-account.ts";
import { SURVEY_ORIGIN } from "../suite/suite-config.ts";
import { tierLabel } from "./home.ts";
import { drawSettings, showSettingValue } from "./settings-page.ts";
import { failed, link, part, row, waiting } from "./settings-rows.ts";

/**
 * Settings > Plan and billing (KAL-1088). The plan belongs to the Kal Voe account, and plans, cards and invoices live
 * in Survey's settings, so Plot says which plan it is and opens that page.
 */
let read: () => Promise<AccountPlan> = () => Promise.reject(new Error("No account."));
let plan: AccountPlan | "reading" | "failed" = "reading";
let turn = 0;

export const planWord = (now: AccountPlan): string => (now.suite && now.tier === "pro" ? "Kal Voe Suite" : tierLabel(now.tier));

function line(now: AccountPlan): string {
  if (now.tier === "free") return now.walkthru ? "For Survey and Plot. You have Walkthru Pro too." : "For your Kal Voe account.";
  return now.suite ? "One plan for Survey, Walkthru and Plot." : "For your Kal Voe account.";
}

export function planHtml(): string {
  if (plan === "reading") return part(waiting(1, "Loading your plan…"), { setting: "plan-current" });
  if (plan === "failed") return part(failed("We couldn’t load your plan. Check your connection.", 'data-settings-act="plan-again"'));
  return part(
    row({ id: "plan-current", line: line(plan), state: planWord(plan) })
    + row({ name: "Plans, cards and invoices", line: "In Survey’s settings, for all three apps.", control: link("See plans", `${SURVEY_ORIGIN}/?settings=plan`) }),
  );
}

export async function openPlan(): Promise<void> {
  const mine = ++turn;
  if (plan === "failed") {
    plan = "reading";
    drawSettings("plan");
  }
  const next = await read().catch(() => null);
  if (mine !== turn) return;
  // A plan read before still stands when this answer did not come.
  if (next) showSettingValue("plan-current", planWord(next));
  if (next) plan = next;
  else if (typeof plan !== "object") plan = "failed";
  drawSettings("plan");
}

/** Another account: nothing read before is its plan. */
export function forgetPlan(): void {
  turn += 1;
  plan = "reading";
}

export const planActs: Readonly<Record<string, () => void>> = { "plan-again": () => void openPlan() };

export function installPlan(next: (() => Promise<AccountPlan>) | undefined): void {
  if (next) read = next;
}
