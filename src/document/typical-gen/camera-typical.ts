import { CAMERAS, MOUNTS, type Product } from "./camera-catalog.ts";
import type { CableSpec, CeilingView, Mount, PartSpec, Slot, Terminal, TypicalSpec } from "./types.ts";

/**
 * Builds a camera TypicalSpec from a short description: the camera, its
 * mounts (key list order), the mounting views, and the chain from the home
 * run to the camera. Every camera preset (presets/camera-*.ts) is one call.
 */

export type StepKind = "outlet" | "switch" | "surge" | "converter" | "unit" | "camera";

export interface Step {
  kind: StepKind;
  /** Wiring-box words, e.g. "Telecom Outlet", "Surge Suppressor (See note 1)", "Main unit". */
  label?: string;
  /** Enclosure id (from `enclosures`) the part sits in. */
  within?: string;
  /** Tag words on the cable that arrives from the part above, e.g. "CAT6 Patch Cord". */
  feed?: string;
  connector?: CableSpec["connector"];
  /** Keyed product for this step (surge protector, media converter, main unit): key words. */
  key?: string;
  /** Port words top then bottom (Ditek: "OUT", "IN" as Schneider labels them). */
  ports?: string[];
  /** A ground wire off this part: tag words and destination. */
  ground?: { wire: string; to: string };
  art?: string;
  /** Place in the key list (default after the mounts, in chain order). */
  rank?: number;
}

export interface Side {
  kind: "psu" | "sensor";
  label: string;
  /** Tag words on the cable to the main unit. */
  cable?: string;
  key?: string;
  /** Off-sheet power into a supply, e.g. "120V (by others)". */
  home?: string;
  art?: string;
  rank?: number;
  /**
   * A power supply that feeds a chain step (index into `chain`, e.g. the media
   * converter on a fiber pole) over a two-conductor power cable, `code` (F1),
   * instead of a cord into the main unit. Red lands +V to DC+, Black -V to DC-.
   */
  feeds?: number;
  code?: string;
  /** Enclosure id the supply sits in (the pole's weatherproof box). */
  within?: string;
}

export interface CameraInput {
  code: string;
  title: string;
  /** CAMERAS key, or a product. */
  camera: string | Product;
  /** Key line for the camera when it differs from "Maker, What, Model". */
  cameraKey?: string;
  /** Wiring-box name of the camera (Schneider: "IP Camera"). */
  cameraLabel?: string;
  /** MOUNTS keys in key-list order; `{ id, key }` to write the key line differently. */
  mounts?: (string | { id: string; key?: string; byOthers?: boolean })[];
  views: CeilingView[];
  /** Steps from the home run down to the camera. Default: telecom outlet in a junction box, patch cord, camera. */
  chain?: Step[];
  sides?: Side[];
  enclosures?: { id: string; label: string; key?: string }[];
  home?: string;
  label?: string;
  cableCode?: string;
  homeCallout?: string[];
  notes?: string[];
  noteHeading?: string;
  labelLegend?: string[] | false;
  /** Camera center above finished floor for wall, arm, corner and pole views. Default 8'-0" (under a 9'-0" ceiling). */
  mountHeightIn?: number;
  ceilingIn?: number;
  /** Pendant drop below the ceiling to the camera top. */
  dropIn?: number;
  /**
   * Split cameras whose sensor hangs off the main unit (SE-011 O1, Galaxy O1):
   * the keyed camera is drawn as the sensor beside the main unit, its cable
   * words `sensorCable`.
   */
  sensorOnUnit?: { cable: string; label?: string };
  /** Lifted Schneider scene the column is drawn from (TypicalSpec.scene). */
  scene?: string;
  /** Parts swapped for another product on that scene (TypicalSpec.sceneSwap). */
  sceneSwap?: string[];
}

const WALL: CeilingView["mount"][] = ["recessedWall", "surfaceWall", "wallArm", "corner", "pole", "soffit", "pinhole"];

const keyOf = (p: Product, override?: string) => override ?? `${p.maker}, ${p.what}, ${p.model}`;

function product(id: string | Product, table: Record<string, Product>): Product {
  if (typeof id !== "string") return id;
  const p = table[id];
  if (!p) throw new Error(`No camera product "${id}"`);
  return p;
}

const part = (id: string, kind: PartSpec["kind"], label: string, extra: Partial<PartSpec> = {}): PartSpec => ({
  id, kind, label, productId: label, size: { w: 4, h: 4, d: 2 }, mount: { heightIn: -8, ref: "ceiling" }, slot: "aboveCeiling", face: "both", terminals: [], keyed: false, ...extra,
});

export function cameraTypical(i: CameraInput): TypicalSpec {
  const camP = product(i.camera, CAMERAS);
  const views = i.views;
  const onWall = views.every((v) => WALL.includes(v.mount));
  const pendant = views.some((v) => v.mount === "pendant");
  const mount: Mount = onWall ? { heightIn: i.mountHeightIn ?? 96, ref: "floor" } : { heightIn: (i.dropIn ?? (pendant ? 18 : 0)) + camP.size.h / 2, ref: "ceiling" };
  const slot: Slot = onWall ? "wallHinge" : "ceiling";
  const parts: PartSpec[] = [];
  const camId = "CAM";
  parts.push({
    id: camId, kind: "camera", label: i.cameraLabel ?? "IP Camera", keyText: keyOf(camP, i.cameraKey), productId: `${camP.maker} ${camP.model}`, art: camP.art,
    size: { w: camP.size.w, h: onWall ? camP.size.w : camP.size.h, d: onWall ? camP.size.h : camP.size.w }, mount, slot, face: "both",
    terminals: [{ name: "PoE", text: "RJ45 (PoE)", role: "data" }], internals: [{ kind: "jack", terminals: [] }],
  });
  (i.mounts ?? []).forEach((m, k) => {
    const id = typeof m === "string" ? m : m.id;
    const p = product(id, MOUNTS);
    parts.push({
      id: `MK${k + 1}`, kind: "mountKit", label: p.what, keyText: keyOf(p, typeof m === "string" ? undefined : m.key), productId: `${p.maker} ${p.model}`, art: p.art, mountRole: p.role,
      byOthers: typeof m === "string" ? undefined : m.byOthers, size: p.size, mount, slot, face: "both", priority: -1, terminals: [],
    });
  });
  const encl = i.enclosures ?? [{ id: "JB", label: "Junction Box" }];
  for (const e of encl) parts.push(part(e.id, "junctionBox", e.label, { role: "enclosure", keyed: !!e.key, keyText: e.key }));
  const chain: Step[] = i.chain ?? [{ kind: "outlet", within: encl[0]?.id }, { kind: "camera", feed: "CAT6 Patch Cord" }];
  const cables: CableSpec[] = [];
  let prev = "";
  chain.forEach((st, k) => {
    let id = camId;
    if (st.kind !== "camera") {
      id = `S${k + 1}`;
      const kinds: Record<Exclude<StepKind, "camera">, PartSpec["kind"]> = { outlet: "telecomOutlet", switch: "networkSwitch", surge: "surgeProtector", converter: "mediaConverter", unit: "mainUnit" };
      const words: Record<Exclude<StepKind, "camera">, string> = { outlet: "Telecom Outlet", switch: "Ethernet Switch (By Others)", surge: "Surge Suppressor", converter: "Media Converter", unit: "Main Unit" };
      const terms: Terminal[] = (st.ports ?? (st.kind === "surge" ? ["IN", "OUT"] : ["In", "Out"])).map((t) => ({ name: t, role: "data" as const }));
      if (st.kind === "surge") terms.push({ name: "GND", role: "ground" });
      parts.push(part(id, kinds[st.kind], st.label ?? words[st.kind], { role: "inEnclosure", within: st.within, keyed: !!st.key, keyText: st.key, terminals: terms, art: st.art }));
    } else if (st.within) parts[0]!.within = st.within;
    if (k === 0) cables.push({ id: "A1", code: i.cableCode ?? "A1", label: i.label ?? "C-yy-zz", home: i.home ?? "To PoE Switch (By Others)", plugTo: id, conductors: [], connector: st.connector });
    else cables.push({ id: `C${k}`, code: "PC", tickText: st.feed ?? "CAT6 Patch Cord", from: prev, plugTo: id, conductors: [], connector: st.connector });
    if (st.ground) cables.push({ id: `G${k}`, code: "GND", tickText: st.ground.wire, from: id, home: st.ground.to, conductors: [{ color: "Green", to: [{ part: id, terminal: "GND" }] }] });
    prev = id;
  });
  const unit = parts.find((p) => p.kind === "mainUnit")?.id ?? camId;
  if (i.sensorOnUnit) {
    const cam = parts[0]!;
    cam.kind = "sensorUnit";
    cam.label = i.sensorOnUnit.label ?? "Sensor Unit";
    cables.push({ id: "SN", code: "SNS", tickText: i.sensorOnUnit.cable, from: unit, plugTo: camId, conductors: [] });
  }
  (i.sides ?? []).forEach((sd, k) => {
    const id = sd.kind === "psu" ? `PS${k + 1}` : `SN${k + 1}`;
    parts.push(part(id, sd.kind === "psu" ? "powerSupply" : "sensorUnit", sd.label, { role: "inEnclosure", keyed: !!sd.key, keyText: sd.key, art: sd.art, size: { w: 1.2, h: 2.4, d: 1.2 }, ...(sd.within ? { within: sd.within } : {}) }));
    if (sd.kind === "psu" && sd.feeds !== undefined) {
      const fed = parts.find((p) => p.id === `S${sd.feeds! + 1}`);
      if (!fed) throw new Error(`${i.code}: power supply feeds no chain step ${sd.feeds}`);
      fed.terminals.push({ name: "DC+", role: "power+" }, { name: "DC-", role: "power-" });
      parts[parts.length - 1]!.terminals.push({ name: "AC", text: "120VAC", role: "mains", jack: "cord" }, { name: "+V", role: "source+" }, { name: "-V", role: "source-" });
      const land = (t: string, d: string) => [{ part: id, terminal: t }, { part: fed.id, terminal: d }];
      cables.push({ id: `P${k + 1}`, code: sd.code ?? "F1", tickText: sd.cable ?? sd.code ?? "F1", from: id, conductors: [{ color: "Red", to: land("+V", "DC+") }, { color: "Black", to: land("-V", "DC-") }] });
      if (sd.home) cables.push({ id: `H${k + 1}`, code: "PWR", home: sd.home, plugTo: id, conductors: [] });
      return;
    }
    cables.push(sd.kind === "psu" ? { id: `P${k + 1}`, code: "PWR", tickText: sd.cable, from: id, plugTo: unit, conductors: [] } : { id: `L${k + 1}`, code: "SNS", tickText: sd.cable, from: unit, plugTo: id, conductors: [] });
    if (sd.home) cables.push({ id: `H${k + 1}`, code: "PWR", home: sd.home, plugTo: id, conductors: [] });
  });
  const rank = new Map<string, number>();
  parts.forEach((p, k) => rank.set(p.id, p.id === camId ? 0 : p.kind === "mountKit" ? 10 + k : 60 + k));
  chain.forEach((st, k) => st.rank !== undefined && rank.set(`S${k + 1}`, st.rank));
  (i.sides ?? []).forEach((sd, k) => sd.rank !== undefined && rank.set(sd.kind === "psu" ? `PS${k + 1}` : `SN${k + 1}`, sd.rank));
  parts.sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
  return {
    code: i.code,
    title: i.title,
    font: "arial",
    wiringLayout: "chain",
    ...(i.scene ? { scene: i.scene } : {}),
    ...(i.sceneSwap?.length ? { sceneSwap: i.sceneSwap } : {}),
    context: { kind: "ceiling", ceilingIn: i.ceilingIn ?? (views.some((v) => v.mount === "pole") ? 240 : 108), plenumIn: 20, tileIn: 0.75, spanIn: 72, caption: views[0]!.caption, views, homeCallout: i.homeCallout ?? ["CAT6 Cable", `thru J-hooks or 3/4" conduit`] },
    parts,
    cables,
    labelLegend: i.labelLegend === false ? undefined : (i.labelLegend ?? ["Cable Label:", "yy-Floor Number", "zz-Device Number"]),
    notes: i.notes?.length ? { heading: i.noteHeading ?? "Note:", paragraphs: i.notes } : undefined,
  };
}
