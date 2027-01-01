import { isNightly } from "../document/nightly.ts";
import { suiteAppOrigin } from "./suite-config.ts";

/** Where a plan is bought: Survey's Settings, on Subscription. Plot sells none of its own. */
export const plansAddress = (): string => `${suiteAppOrigin("survey", isNightly())}/?settings=subscription`;

/** After "Upgrade to Pro" in a window: the way to do it. A new tab, so what is typed in the window stays. */
export const seePlansHtml = (): string => ` <a class="see-plans-link" href="${plansAddress()}" target="_blank" rel="noopener">See plans</a>`;
