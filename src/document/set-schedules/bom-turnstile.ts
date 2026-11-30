/**
 * A bank of turnstile lanes on the Bill of Materials, as Schneider's 550 Madison turnstile system diagram counts it
 * (SEC-T01, p.73): five lanes stand between six pedestals, PED 1 to PED 5 "Master" (each with its lane's controller)
 * and PED 6 the end pedestal; three turnstile power supplies in the security room feed the masters two at a time
 * ("Turnstile Power Supply 1 (PED 1 and 2)", "2 (PED 3 and 4)", "3 (PED 5)"), each on "Power Cable for PED (Max 75
 * feet), 3C#12"; and the lobby desk's push button controller, on its "24VDC Plug-in Power Supply", runs a "Turnstile
 * Control Cable, 16C#22" to each master ("(5) 16C#22"). The pedestals, supplies and desk controller are the turnstile
 * maker's ("Cables by turnstile manufacturer" covers only the interconnects between pedestals); the control and power
 * cables are on the contractor's cable tables. T1 is one lane, so its own key row ("Turnstile Pedestals and Lane
 * Controller") read one pedestal a lane: 5 for 6 (blind test set 6, job 04 round 4 gap 7).
 *
 * Lanes on one Sheet stand side by side as one bank: n lanes take n + 1 pedestals.
 */

/** T1's own key row, which these rows stand in for. */
export const TURNSTILE_LANE_ROW = /^Turnstile Pedestals and Lane Controller\b/i;

export type TurnstileRow = { readonly description: string; readonly qty: number; readonly byOthers: boolean };

/** The bank rows for lanes grouped by Sheet: each group's size is its lane count. */
export function turnstileBankRows(lanesPerBank: readonly number[]): TurnstileRow[] {
  const banks = lanesPerBank.filter((n) => n > 0);
  if (banks.length === 0) return [];
  const masters = banks.reduce((sum, n) => sum + n, 0);
  const supplies = banks.reduce((sum, n) => sum + Math.ceil(n / 2), 0);
  return [
    { description: "Turnstile Pedestal, Master, with its Lane Controller (by turnstile maker)", qty: masters, byOthers: true },
    { description: `Turnstile Pedestal, End, ${banks.length === 1 ? "closes the bank" : "one closes each bank"} (by turnstile maker)`, qty: banks.length, byOthers: true },
    { description: "Turnstile Power Supply, one for two master pedestals, 120 VAC by the electrician (by turnstile maker)", qty: supplies, byOthers: true },
    { description: "Turnstile Push Button Controller at the desk, with its 24 VDC plug-in supply (by turnstile maker)", qty: banks.length, byOthers: true },
    { description: "Turnstile Control Cable, 16 conductor 22 AWG, from the desk push button controller to each master pedestal", qty: masters, byOthers: false },
    { description: "Turnstile Power Cable, 3 conductor 12 AWG, from its power supply to each master pedestal, 75 ft at most", qty: masters, byOthers: false },
  ];
}
