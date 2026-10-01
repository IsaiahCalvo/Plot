import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { editorBodyHtml, type EditorView } from "../src/sheet/terminal-editor-view.ts";
import { devicePreviewSvg } from "../src/sheet/terminal-preview.ts";
import { BUILTIN_A2, BUILTIN_A5 } from "../src/document/typicals-builtin-wiring.ts";
import { builtinLibraryParts } from "../src/document/typicals-builtin-wiring.ts";
import { keyText } from "../src/shell/keymap.ts";

/** The terminal editor's markup and its design-system rules, without a browser. */

function view(spec = BUILTIN_A2.wiring!, partId = "CR", edit = true): EditorView {
  const part = spec.parts.find((p) => p.id === partId)!;
  return { code: "A2", spec, part, edit, confirmDelete: null, savingAs: false, libraryParts: builtinLibraryParts(), note: null, wholeOpen: false };
}

describe("terminal editor markup", () => {
  const html = editorBodyHtml(view());

  it("has one row per terminal, each control keyed so the caret comes back after a repaint", () => {
    expect(html.match(/<tr class="te-row"/g)).toHaveLength(10);
    const controls = html.match(/<(input|select|button)\b[^>]*>/g) ?? [];
    expect(controls.length).toBeGreaterThan(40);
    expect(controls.filter((tag) => !/data-te-key=/.test(tag))).toEqual([]);
  });

  it("offers every terminal of every device in the landing dropdown, plus spare and not landed", () => {
    const land = html.match(/<select data-te-key="land:L1#0"[\s\S]*?<\/select>/)![0];
    expect(land).toContain(">Spare, cut in the box<");
    expect(land).toContain(">Not landed<");
    expect(land).toContain('label="Card Reader"');
    expect(land).toContain('label="Door Contact"');
    expect(land).not.toContain('label="Junction Box"');
  });

  it("spells its keys from the keymap", () => {
    expect(html).toContain(`data-tip-key="${keyText("row-add")}"`);
    expect(html).toContain(keyText("sheet-earlier"));
  });

  it("is read-only when the job is", () => {
    const ro = editorBodyHtml(view(undefined, undefined, false));
    expect(ro.match(/<button [^>]*data-te-add [^>]*>/)![0]).toContain("disabled");
    expect(ro).not.toContain("data-te-use-part");
    expect(ro.match(/<input [^>]*data-te-key="name:[^"]*"[^>]*>/g)!.every((tag) => tag.includes("readonly"))).toBe(true);
  });

  it("draws loose conductors as wire ends to drag, and landed ones over their terminals", () => {
    const svg = devicePreviewSvg(BUILTIN_A5.wiring!, BUILTIN_A5.wiring!.parts.find((p) => p.id === "REX")!);
    expect(svg.match(/class="te-end is-loose"/g)).toHaveLength(2);
    expect(svg.match(/class="te-end"/g)).toHaveLength(2);
    expect(svg.match(/data-te-term=/g)).toHaveLength(2);
  });
});

describe("terminal editor styles", () => {
  const css = readFileSync(path.resolve(import.meta.dirname, "..", "src", "styles", "terminal-editor.css"), "utf8");
  it("uses tokens only: no raw colour, no font family, no scrollbar rule", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsl\(/i);
    expect(css).not.toMatch(/font-family|scrollbar/);
  });
});
