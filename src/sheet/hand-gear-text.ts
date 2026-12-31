import { isReadOnlyTab } from "../shell/read-only.ts";
import { boxPart, findBox } from "../document/hand-gear.ts";
import { sheetHost } from "./sheet-manage.ts";
import { handSheetOf, runHand, setHandPick, type HandPick } from "./hand-gear-pick.ts";

/**
 * A box's tag typed where the box sits, as Visio edits a shape's text
 * (support.microsoft.com, "Add, edit, move, or rotate text"): a double-click
 * on the box or F2 opens it with the tag picked; a letter typed with the box
 * picked starts a new tag with that letter. Enter, Esc, Tab or a click away
 * finishes and keeps what he typed ("Select a blank area on the page or press
 * Esc to finish"). One finished edit is one undo step.
 */

let open: HTMLInputElement | null = null;

/** A plain letter, digit or tag mark with no Ctrl, Cmd or Alt: the start of typing. */
export function startsTyping(event: KeyboardEvent): boolean {
  return !event.ctrlKey && !event.metaKey && !event.altKey && /^[\p{L}\p{N}#._-]$/u.test(event.key);
}

export function editTagInPlace(pick: HandPick, first?: string): boolean {
  const host = sheetHost.peek();
  const sheet = handSheetOf(host?.document(), pick.sheetId);
  const box = sheet ? findBox(sheet.handLayout, pick.boxId) : undefined;
  const hit = document.querySelector<SVGRectElement>(`svg[data-hand-sheet="${CSS.escape(pick.sheetId)}"] [data-hand-box="${CSS.escape(pick.boxId)}"]`);
  if (!sheet || !box || !hit || isReadOnlyTab() || host?.current() !== sheet.id) return false;
  open?.blur();
  setHandPick(pick);
  const at = hit.getBoundingClientRect();
  const input = document.createElement("input");
  input.type = "text";
  input.className = "hand-tag-edit";
  input.dataset.kind = "name";
  input.dataset.handTagEdit = "";
  input.maxLength = 40;
  input.spellcheck = false;
  input.autocomplete = "off";
  input.setAttribute("aria-label", `Tag of ${box.tag || boxPart(box)?.label || "the box"}`);
  input.placeholder = "No tag";
  input.value = first ?? box.tag;
  // Over the tag's line at the top of the box, no wider than it needs.
  const w = Math.max(72, Math.min(at.width, 220));
  input.style.left = `${Math.round(at.left + at.width / 2 - w / 2)}px`;
  input.style.top = `${Math.round(at.top + 2)}px`;
  input.style.width = `${Math.round(w)}px`;
  let finished = false;
  const finish = (): void => {
    if (finished) return;
    finished = true;
    const text = input.value.trim();
    input.remove();
    if (open === input) open = null;
    document.body.classList.remove("is-hand-tag-editing");
    if (text === box.tag) return;
    runHand([{ type: "editHandBox", sheetId: sheet.id, box: box.id, tag: text }], "Change a box's tag", text ? `Tagged it ${text}` : "Took its tag off");
  };
  input.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Enter" || event.key === "Escape" || event.key === "Tab") {
      event.preventDefault();
      finish();
    }
  });
  input.addEventListener("pointerdown", (event) => event.stopPropagation());
  input.addEventListener("blur", finish);
  document.body.append(input);
  // The card's own Tag field steps back while the tag is typed on the box: one place to type.
  document.body.classList.add("is-hand-tag-editing");
  open = input;
  input.focus();
  if (first === undefined) input.select();
  else input.setSelectionRange(input.value.length, input.value.length);
  return true;
}
