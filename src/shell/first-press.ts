/**
 * The first press on a button counts, with a change still open in a field
 * (KAL-1016; Walkthru had it too). The press takes the keys from the field,
 * the field saves, and the paint that follows puts a new button where the
 * pressed one stood, before the mouse is let go. The browser then drops the
 * click: he typed a page name, pressed Undo and nothing happened until he
 * pressed again. So when the mouse is let go on the same button drawn anew,
 * that one gets the click.
 */
const PRESSABLE = 'button, summary, a[href], label, input[type="checkbox"], input[type="radio"], [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="option"], [role="menuitem"], [role="treeitem"]';
const TYPED_IN = 'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"], [type="color"], [type="file"]), textarea, [contenteditable]:not([contenteditable="false"])';
/** What a button says, not which one it is: Undo names the last step. */
const SAYS = /^data-(tip|tip-key|tip-side|was|saved|state)$/;

/** The hooks a paint gives a button again; with none, its words. */
export function sameButtonKey(button: Element): string {
  const hooks = [...button.attributes].filter((attr) => attr.name.startsWith("data-") && !SAYS.test(attr.name)).map((attr) => `${attr.name}=${attr.value}`).sort();
  return `${button.localName} ${hooks.length ? hooks.join(" ") : (button.getAttribute("aria-label") ?? button.textContent ?? "").trim()}`;
}

type Press = { target: Element; button: Element; key: string };
let press: Press | null = null;

const pressable = (event: Event): Element | null => {
  const at = event.composedPath()[0];
  return at instanceof Element ? at.closest(PRESSABLE) : null;
};

function down(event: MouseEvent): void {
  press = null;
  const active = document.activeElement;
  // Only a press that takes the keys from a field: any other paint mid press is the button's own work.
  if (event.button !== 0 || !active?.matches(TYPED_IN)) return;
  const target = event.composedPath()[0];
  const button = pressable(event);
  if (!button || !(target instanceof Element) || !target.isConnected || button.contains(active)) return;
  press = { target, button, key: sameButtonKey(button) };
}

function up(event: MouseEvent): void {
  const held = press;
  press = null;
  // What was pressed still stands, so the browser sends the click itself.
  if (!held || event.button !== 0 || held.target.isConnected) return;
  const again = pressable(event);
  if (!(again instanceof HTMLElement) || (again !== held.button && sameButtonKey(again) !== held.key)) return;
  let clicked = false;
  const heard = (): void => void (clicked = true);
  window.addEventListener("click", heard, true);
  window.setTimeout(() => {
    window.removeEventListener("click", heard, true);
    if (!clicked && again.isConnected) again.click();
  }, 0);
}

/**
 * A press that starts on a button and slides off it cancels the click, and picks no words on the way (KAL-1016;
 * Walkthru had it too). The browser starts a text pick at the nearest word otherwise: a press on Cancel that slid
 * off painted the window's words blue. Words themselves can still be picked and copied. It holds for that press
 * alone: a key or the mouse let go ends it, or Ctrl+A in a field picked nothing after any click on a button.
 */
let onButton = false;
export function startsOnButton(event: MouseEvent): boolean {
  const at = event.composedPath()[0];
  return event.button === 0 && at instanceof Element && !at.closest(TYPED_IN) && at.closest('button, summary, [role="button"], [role="tab"], [role="switch"], [role="option"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]') !== null;
}
function pressOver(): void {
  onButton = false;
}
function pickWords(event: Event): void {
  if (onButton) event.preventDefault();
}

/** Once per page. */
export function installFirstPress(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotFirstPress) return;
  marks.__plotFirstPress = true;
  window.addEventListener("mousedown", down, true);
  window.addEventListener("mouseup", up, true);
  window.addEventListener("mousedown", (event) => { onButton = startsOnButton(event); }, true);
  for (const over of ["mouseup", "keydown", "dragend"]) window.addEventListener(over, pressOver, true);
  window.addEventListener("selectstart", pickWords, true);
}
