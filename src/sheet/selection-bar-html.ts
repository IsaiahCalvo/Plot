import { icon, type IconName } from "../shell/icons.ts";
import { keyText } from "../shell/keymap.ts";
import { tipAttrs } from "../shell/tooltip.ts";

/**
 * Survey's selection bar (components/SelectionQuickBar.jsx): a card just above
 * the pick with what is picked, its color, line and fill, then the few actions
 * used most: Move to Sheet, Duplicate, Send to closet, Typical, Delete, and
 * More (three stacked dots) for the right-click menu. The look shows whether
 * the right panel is open or shut (KAL-1001); while it is shut, Expand menu
 * opens it.
 */

export type SelectionBarFacts = {
  /** Every picked item. */
  readonly count: number;
  /** How many of them are Devices. */
  readonly devices: number;
  /** The one Device's tag, or the one Shape's kind word, when one thing is picked. */
  readonly oneName?: string;
  /** Another plan Sheet to move the Devices to. */
  readonly canMoveSheet: boolean;
  /** The job has a closet to send Devices to. */
  readonly hasClosets: boolean;
  /** Read-only job: the bar names the pick but offers no changes. */
  readonly readOnly?: boolean;
  /**
   * The pick is on the open plan Sheet. False for a pick from a page Plot
   * draws or from a table (slice 16): Duplicate stays on the plan, where the
   * copies land in view.
   */
  readonly onPlan?: boolean;
  /**
   * A riser group runs over two plan Sheets but a pick is on one: how many of
   * its Devices are left out, and on which Sheets ("B02").
   */
  readonly elsewhere?: { readonly count: number; readonly sheets: string };
  /** A door or window picked in its Wall: the bar names it, and Delete takes it alone, as the Del key does (UI audit 29). */
  readonly opening?: true;
  /** The right panel is collapsed: Expand menu opens it, as on Survey's quick bar (props-fold.ts). */
  readonly expand?: boolean;
  /** The color, line, fill and words buttons (selection-bar-style.ts), already drawn. */
  readonly style?: string;
  /** Who drew the picked marks and when ("You · Dec 24, 2026"), as Survey's bar starts with (mark-who.ts). */
  readonly who?: string;
  /** One Note is picked: the bar opens its words. */
  readonly note?: true;
  /** One Hyperlink is picked: where it goes, in words ("Go to page B03"). */
  readonly goTo?: string;
};

export type SelectionBarAction = "note" | "go-to" | "link" | "move-sheet" | "duplicate" | "closet" | "typical" | "status" | "delete" | "expand" | "more";

/** What the bar says is picked: "C101", "Line", "3 Devices", "2 Shapes", "4 items". */
export function selectionWord(facts: SelectionBarFacts): string {
  if (facts.count === 1 && facts.oneName) return facts.oneName;
  if (facts.devices === facts.count) return facts.count === 1 ? "1 Block" : `${facts.count} Blocks`;
  if (facts.devices === 0) return facts.count === 1 ? "1 Annotation" : `${facts.count} Annotations`;
  return `${facts.count} items`;
}

type Button = { readonly id: SelectionBarAction; readonly label: string; readonly icon: IconName; readonly key?: string; readonly menu?: boolean; /** Words in place of an icon. */ readonly words?: true };

/** The buttons this pick gets, in the bar's order. Device rows only when Devices are picked. */
export function selectionBarButtons(facts: SelectionBarFacts): Button[] {
  if (facts.count === 0) return [];
  // Survey's quick bar ends with Expand menu while its panel is shut; a read-only job still reads it.
  const expand: Button[] = facts.expand ? [{ id: "expand", label: "Expand menu", icon: "expandMenu" }] : [];
  // A Note's words and where a Hyperlink goes are for reading too.
  const reads: Button[] = [...(facts.note ? [{ id: "note", label: "Note", icon: "stickyNote" } as const] : []), ...(facts.goTo ? [{ id: "go-to", label: facts.goTo, icon: "link", words: true } as const] : [])];
  if (facts.readOnly) return [...reads, ...expand];
  const out: Button[] = [...reads];
  if (facts.goTo) out.push({ id: "link", label: "Link", icon: "link" });
  if (facts.devices > 0 && facts.canMoveSheet) out.push({ id: "move-sheet", label: "Move to Page", icon: "sheet", menu: true });
  if (facts.onPlan !== false && !facts.opening) out.push({ id: "duplicate", label: "Duplicate", icon: "duplicate", key: keyText("duplicate") });
  if (facts.devices > 0 && facts.hasClosets) out.push({ id: "closet", label: "Send to closet", icon: "network", menu: true });
  if (facts.devices > 0) out.push({ id: "typical", label: "Typical", icon: "typical", menu: true });
  // New, existing, relocate or remove, for every picked Device at once (device-status.ts).
  if (facts.devices > 0) out.push({ id: "status", label: "Status", icon: "hammer", menu: true });
  out.push({ id: "delete", label: "Delete", icon: "trash", key: keyText("delete") });
  // More opens the right-click menu, as on Survey's bar.
  const more: Button[] = facts.onPlan === true ? [{ id: "more", label: "More", icon: "sMore", menu: true }] : [];
  return [...out, ...expand, ...more];
}

/** Why a Device verb is not on the bar, and what the pick left out, a sentence each; empty when nothing is missing. */
export function missingVerbs(facts: SelectionBarFacts): string {
  if (facts.readOnly || facts.devices === 0) return "";
  const them = facts.devices === 1 ? "it" : "them";
  const out: string[] = [];
  if (!facts.canMoveSheet) out.push("Move to Page shows once the job has a second plan Page.");
  if (facts.onPlan === false) out.push(`To duplicate, pick ${them} on the plan.`);
  if (!facts.hasClosets) out.push("Send to closet shows once the job has a closet.");
  // After "To duplicate, pick them on the plan." a second "Pick them there" said it twice (UI audit 6).
  const there = facts.onPlan === false ? "" : ` Pick ${facts.elsewhere?.count === 1 ? "it" : "them"} there.`;
  if (facts.elsewhere && facts.elsewhere.count > 0) out.push(`${facts.elsewhere.count} more ${facts.elsewhere.count === 1 ? "is" : "are"} on ${facts.elsewhere.sheets}.${there}`);
  return out.join(" ");
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** The bar's inside: the words, a rule, then one 28 px icon button per action. */
export function selectionBarHtml(facts: SelectionBarFacts): string {
  const buttons = selectionBarButtons(facts)
    .map((b) => `<button type="button" class="dock-btn sel-bar-btn${b.words ? " is-words" : ""}" data-sel-bar="${b.id}" ${b.menu ? `aria-haspopup="menu"` : ""} ${tipAttrs(b.menu && b.id !== "more" ? `${b.label}…` : b.label, b.key ?? null)}>${b.words ? `<span>${esc(b.label)}</span>` : icon(b.icon)}</button>`)
    .join("");
  const why = missingVerbs(facts);
  // A verb that is not on the bar says why on hover of the small info mark (writing rules: answer first).
  const note = why ? `<span class="sel-bar-why" data-sel-bar-why data-tip="${esc(why)}" aria-label="${esc(why)}" role="note">${icon("info", 14)}</span>` : "";
  // One mark: who and when stand in for its kind, as on Survey's bar; the kind is the button's tip.
  const who = facts.who ? `<button type="button" class="sel-bar-who" data-sel-style="people" aria-haspopup="dialog" aria-expanded="false" ${tipAttrs(facts.count === 1 ? `${selectionWord(facts)}: who drew it` : "Who drew these")}>${esc(facts.who)}</button>` : "";
  const words = `<span class="sel-bar-words"><span class="sel-bar-lead">Selecting</span> <span class="sel-bar-what" data-sel-bar-what>${esc(selectionWord(facts))}</span></span>${note}`;
  const style = facts.style && !facts.readOnly ? `<span class="sel-bar-rule" aria-hidden="true"></span>${facts.style}` : "";
  return `${who}${facts.who && facts.count === 1 ? words.replace('class="sel-bar-words"', 'class="sel-bar-words is-heard"') : words}${style}${buttons ? `<span class="sel-bar-rule" aria-hidden="true"></span>${buttons}` : ""}`;
}
