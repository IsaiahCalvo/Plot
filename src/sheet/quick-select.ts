import { lengthOf } from "../document/edit-lengthen.ts";
import { ALWAYS_SET, DEVICE_PROP_LABEL, DEVICE_PROPS, deviceFacts, factMatches, factValues, type DeviceFacts, type DeviceFilterOp, type DeviceProp } from "../document/device-filter.ts";
import { isLayerHidden } from "../document/layers.ts";
import type { PickItem } from "../document/model.ts";
import type { Shape } from "../document/shapes.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { parseTypedLength } from "./canvas-feedback.ts";
import { currentItems, editDesk, say, scaleOf, send } from "./edit-command.ts";

/**
 * AutoCAD's QSELECT (Autodesk Help, "Quick Select Dialog Box"): Apply To ("the entire drawing or
 * ... the current selection set"), Object Type, Properties, Operator ("Equals, Not Equal To,
 * Greater Than, Less Than", and Select All, which "ignores all property filters"), Value, How to
 * Apply ("Include in New Selection Set" or "Exclude from New Selection Set") and "Append to
 * Current Selection Set". Plot's objects are this Sheet's Shapes and Devices; its properties are
 * Layer, Color, Line weight and Length for Shapes; for Devices, Layer, Block and the facts a contractor
 * sorts by (device-filter.ts): Status, Category, Typical, Closet, Floor, Location and Mount height.
 */

type Thing = { item: PickItem; kind: string; layer: string; color?: string; weightIn?: number; length?: number | null; block?: string; facts?: DeviceFacts };
type Prop = "layer" | "color" | "weight" | "length" | "block" | DeviceProp;
type Op = "eq" | "ne" | "gt" | "lt" | "empty" | "filled" | "all";

const PROP_LABEL: Readonly<Record<Prop, string>> = { layer: "Layer", color: "Color", weight: "Line weight", length: "Length", block: "Block", ...DEVICE_PROP_LABEL };
const OP_LABEL: Readonly<Record<Op, string>> = { eq: "= Equals", ne: "<> Not equal to", gt: "> Greater than", lt: "< Less than", empty: "Is empty", filled: "Is not empty", all: "Select all" };
const isFact = (prop: Prop): prop is DeviceProp => (DEVICE_PROPS as readonly string[]).includes(prop);
const NO_VALUE: ReadonlySet<Op> = new Set(["all", "empty", "filled"]);
const NUMERIC: ReadonlySet<Prop> = new Set(["weight", "length"]);

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function kindName(kind: string): string {
  return kind === "device" ? "Block" : kind === "zone" ? "Location" : kind[0]!.toUpperCase() + kind.slice(1);
}

function things(): Thing[] {
  const d = editDesk();
  if (!d) return [];
  const blocks = new Map(d.document.stencil.blocks.map((b) => [b.id, b.name]));
  const shown = (layerId: string): boolean => !isLayerHidden(d.sheet.layerStates, layerId);
  const shapes = d.sheet.shapes.filter((s: Shape) => shown(s.layerId)).map((s): Thing => ({
    item: { kind: "shape", id: s.id }, kind: s.geom.kind, layer: s.layerId, color: s.stroke.color, weightIn: s.stroke.weightIn, length: lengthOf(s.geom),
  }));
  const devices = d.document.devices
    .filter((x) => x.placement.kind === "placed" && x.placement.sheetId === d.sheet.id && shown(x.layerId))
    .map((x): Thing => ({ item: { kind: "device", id: x.id }, kind: "device", layer: x.layerId, block: blocks.get(x.blockId) ?? x.blockId, facts: deviceFacts(d.document, x) }));
  return [...shapes, ...devices];
}

function propsFor(kind: string): Prop[] {
  if (kind === "device") return ["layer", "block", ...DEVICE_PROPS];
  if (kind === "*") return ["layer"];
  return ["layer", "color", "weight", ...(["line", "arrow", "polyline", "arc"].includes(kind) ? (["length"] as const) : [])];
}

const key = (item: PickItem): string => `${item.kind}:${item.id}`;

let open: HTMLElement | null = null;

function close(): void {
  open?.remove();
  open = null;
}

export function openQuickSelect(): void {
  const d = editDesk();
  if (!d) return;
  close();
  const all = things();
  const picked = new Set(currentItems().map(key));
  const kinds = [...new Set(all.map((t) => t.kind))].sort();
  const layerName = new Map(d.document.layers.map((l) => [l.id, l.name]));
  const dialog = document.createElement("div");
  dialog.className = "dialog-backdrop";
  dialog.dataset.qselect = "";
  dialog.innerHTML = `
    <div class="dialog qselect" role="dialog" aria-modal="true" aria-labelledby="qselect-title">
      <h2 id="qselect-title">Quick Select</h2>
      <div class="qselect-grid">
        <label>Apply to<select data-qs="scope"><option value="sheet">Whole Page</option>${picked.size ? `<option value="pick">Current pick (${picked.size})</option>` : ""}</select></label>
        <label>Object type<select data-qs="kind"><option value="*">Multiple</option>${kinds.map((k) => `<option value="${esc(k)}">${esc(kindName(k))}</option>`).join("")}</select></label>
        <label>Property<select data-qs="prop"></select></label>
        <label>Operator<select data-qs="op"></select></label>
        <label>Value<span data-qs-value></span></label>
      </div>
      <fieldset class="qselect-how"><legend>How to apply</legend>
        <label><input type="radio" name="qs-how" value="include" checked /> Include in new pick</label>
        <label><input type="radio" name="qs-how" value="exclude" /> Exclude from new pick</label>
      </fieldset>
      <label class="qselect-append"><input type="checkbox" data-qs="append" /> Append to the current pick</label>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-qs-cancel>Cancel</button>
        <button type="button" data-qs-ok>OK</button>
      </div>
    </div>`;
  document.body.append(dialog);
  open = dialog;
  const field = <T extends HTMLElement>(name: string): T => dialog.querySelector<T>(`[data-qs="${name}"]`)!;
  const kindSel = field<HTMLSelectElement>("kind");
  const propSel = field<HTMLSelectElement>("prop");
  const opSel = field<HTMLSelectElement>("op");
  const valueSlot = dialog.querySelector<HTMLElement>("[data-qs-value]")!;
  const scope = (): Thing[] => (field<HTMLSelectElement>("scope").value === "pick" ? all.filter((t) => picked.has(key(t.item))) : all);
  const ofKind = (): Thing[] => scope().filter((t) => kindSel.value === "*" || t.kind === kindSel.value);
  const fillValue = (): void => {
    const prop = propSel.value as Prop;
    if (NO_VALUE.has(opSel.value as Op)) {
      valueSlot.innerHTML = `<input disabled value="" aria-label="Value" />`;
      return;
    }
    if (NUMERIC.has(prop)) {
      valueSlot.innerHTML = `<input data-qs="value" data-kind="length" inputmode="decimal" placeholder="${prop === "length" ? "like 10'" : "like 0.02"}" aria-label="Value" />`;
      return;
    }
    if (isFact(prop)) {
      const values = factValues(ofKind().flatMap((t) => (t.facts ? [t.facts] : [])), prop);
      valueSlot.innerHTML = `<select data-qs="value" aria-label="Value">${values.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join("")}</select>`;
      return;
    }
    const values = [...new Set(ofKind().map((t) => (prop === "layer" ? t.layer : prop === "color" ? t.color : t.block)).filter((v): v is string => !!v))].sort();
    const label = (v: string): string => (prop === "layer" ? layerName.get(v) ?? v : v);
    valueSlot.innerHTML = `<select data-qs="value" aria-label="Value">${values.map((v) => `<option value="${esc(v)}">${esc(label(v))}</option>`).join("")}</select>`;
  };
  const fillOps = (): void => {
    const prop = propSel.value as Prop;
    const ops: Op[] = NUMERIC.has(prop) ? ["eq", "ne", "gt", "lt", "all"] : isFact(prop) && !ALWAYS_SET.has(prop) ? ["eq", "ne", "empty", "filled", "all"] : ["eq", "ne", "all"];
    opSel.innerHTML = ops.map((op) => `<option value="${op}">${esc(OP_LABEL[op])}</option>`).join("");
    fillValue();
  };
  const fillProps = (): void => {
    propSel.innerHTML = propsFor(kindSel.value).map((p) => `<option value="${p}">${PROP_LABEL[p]}</option>`).join("");
    fillOps();
  };
  fillProps();
  kindSel.addEventListener("change", fillProps);
  field<HTMLSelectElement>("scope").addEventListener("change", fillValue);
  propSel.addEventListener("change", fillOps);
  opSel.addEventListener("change", fillValue);
  dialog.querySelector("[data-qs-cancel]")?.addEventListener("click", close);
  dialog.addEventListener("click", (event) => { if (event.target === dialog) close(); });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) { event.preventDefault(); event.stopPropagation(); apply(); }
  });
  const apply = (): void => {
    const prop = propSel.value as Prop;
    const op = opSel.value as Op;
    const raw = dialog.querySelector<HTMLInputElement | HTMLSelectElement>('[data-qs="value"]')?.value ?? "";
    let want: string | number = raw;
    if (!NO_VALUE.has(op) && NUMERIC.has(prop)) {
      const n = prop === "length" ? parseTypedLength(raw, scaleOf(d.sheet)) : Number(raw.replace(/"|in$/i, ""));
      if (n === null || !Number.isFinite(n)) {
        say(prop === "length" ? "Type a length, like 10' or 6\"" : "Type a line weight in inches, like 0.02", "error");
        return;
      }
      want = n;
    }
    const tol = 1e-6;
    const hit = (t: Thing): boolean => {
      if (op === "all") return true;
      if (isFact(prop)) return t.facts ? factMatches(t.facts[prop], op as DeviceFilterOp, String(want)) : false;
      const have = prop === "layer" ? t.layer : prop === "color" ? t.color : prop === "block" ? t.block : prop === "weight" ? t.weightIn : t.length;
      if (have === undefined || have === null) return false;
      if (typeof want === "number" && typeof have === "number") {
        return op === "eq" ? Math.abs(have - want) < tol : op === "ne" ? Math.abs(have - want) >= tol : op === "gt" ? have > want + tol : have < want - tol;
      }
      return op === "eq" ? have === want : have !== want;
    };
    const pool = ofKind();
    const include = dialog.querySelector<HTMLInputElement>('input[name="qs-how"]:checked')?.value !== "exclude";
    // Exclude picks what does not match, of the objects in scope (any type, as AutoCAD's inverse set).
    const chosen = include ? pool.filter(hit) : scope().filter((t) => !pool.includes(t) || !hit(t));
    const append = field<HTMLInputElement>("append").checked;
    const items = append ? [...currentItems(), ...chosen.map((t) => t.item).filter((i) => !picked.has(key(i)))] : chosen.map((t) => t.item);
    close();
    send({ type: "selectItems", sheetId: d.sheet.id, items }, `Picked ${items.length}`, false);
    if (items.length === 0) say("Nothing matched");
  };
  dialog.querySelector("[data-qs-ok]")?.addEventListener("click", apply);
  kindSel.focus();
}

let installed = false;

export function installQuickSelect(): void {
  if (installed) return;
  installed = true;
  registerCommand({ id: "quick-select", label: "Quick select", icon: "search", alias: "QSELECT", words: "qselect filter find select by layer color type block length status category typical closet home run floor location mount height", run: openQuickSelect });
}
