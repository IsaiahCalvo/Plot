import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { shortReason } from "../src/shell/field-guard.ts";
import { FLOOR_HINT, FLOOR_SHORT } from "../src/document/floor-label.ts";
import { cellKindOf, type GridView } from "../src/sheet/schedule-grid-map.ts";
import { atRest, clean, fits, formatMoney, formatPhone, formatDate, offer, rawMoney, FIELD_KINDS } from "../src/shell/field-kinds.ts";

describe("field kinds: what a field may hold", () => {
  it("takes a half-typed value for every kind", () => {
    for (const kind of FIELD_KINDS) expect(fits(kind, ""), kind).toBe(true);
    expect(fits("signed", "-")).toBe(true);
    expect(fits("number", ".")).toBe(true);
    expect(fits("number", "12.")).toBe(true);
    expect(fits("date", "11/")).toBe(true);
  });

  it("number kinds refuse letters, a second point and a late minus", () => {
    expect(offer("whole", "12", "a", "")).toEqual({ insert: null, refused: true });
    expect(offer("whole", "12", ".", "")).toEqual({ insert: null, refused: true });
    expect(offer("number", "1.5", ".", "")).toEqual({ insert: null, refused: true });
    expect(offer("number", "1", "e", "")).toEqual({ insert: null, refused: true });
    expect(offer("signed", "12", "-", "")).toEqual({ insert: null, refused: true });
    expect(offer("signed", "", "-", "12")).toEqual({ insert: "-", refused: false });
    expect(offer("number", "", "-", "12")).toEqual({ insert: null, refused: true });
  });

  it("a paste keeps the number and drops the rest", () => {
    expect(offer("number", "", "abc 12.5 xyz", "")).toEqual({ insert: "12.5", refused: true });
    // Thousands marks, a dollar sign and the spaces round a number are tidied, not refused.
    expect(offer("number", "", " $1,234.50 ", "")).toEqual({ insert: "1234.50", refused: false });
    expect(offer("whole", "", "12\n", "")).toEqual({ insert: "12", refused: false });
    expect(offer("whole", "", "twelve", "")).toEqual({ insert: null, refused: true });
  });

  it("an old odd value never freezes the field", () => {
    expect(offer("number", "about 12 ft", "x", "")).toEqual({ insert: "x", refused: false });
    expect(offer("date", "OCT 20", "2", "")).toEqual({ insert: "2", refused: false });
  });

  it("lengths read the way a tape does, with their unit words", () => {
    for (const ok of ["12'-6\"", "10' 6 1/2\"", "20 ft", "6 in", "0.25", "12 feet", "3 inches", "-4"]) expect(fits("length", ok), ok).toBe(true);
    expect(fits("length", "12 x")).toBe(false);
    expect(fits("length", "12 fto")).toBe(false);
    expect(offer("length", "12 ", "f", "")).toEqual({ insert: "f", refused: false });
    expect(offer("length", "12 f", "x", "")).toEqual({ insert: null, refused: true });
    // Word's curly quotes are the tape's marks.
    expect(clean("length", "12’-6”")).toBe("12'-6\"");
    expect(fits("point", "@4,2")).toBe(true);
    expect(fits("point", "10<45")).toBe(true);
  });

  it("degrees, feet and percent are bare numbers; a pasted unit comes off in silence", () => {
    expect(fits("degrees", "-90")).toBe(true);
    expect(offer("degrees", "90", "°", "")).toEqual({ insert: null, refused: true });
    expect(offer("degrees", "", "-45°", "")).toEqual({ insert: "-45", refused: false });
    expect(offer("feet", "", "60 ft", "")).toEqual({ insert: "60", refused: false });
    expect(offer("feet", "", "60'", "")).toEqual({ insert: "60", refused: false });
    expect(offer("feet", "", "60 in", "")).toEqual({ insert: "60", refused: true });
    expect(offer("percent", "", "50%", "")).toEqual({ insert: "50", refused: false });
    expect(offer("degrees-list", "", "0°, 90°, 180°", "")).toEqual({ insert: "0, 90, 180", refused: false });
  });

  it("codes, prefixes, floors, hex and names", () => {
    expect(fits("prefix", "PA2")).toBe(true);
    expect(fits("prefix", "2PA")).toBe(false);
    expect(offer("prefix", "PA", "-", "")).toEqual({ insert: null, refused: true });
    expect(fits("code", "A1")).toBe(true);
    expect(offer("code", "A", " ", "")).toEqual({ insert: null, refused: true });
    for (const floor of ["2", "P1", "M1", "R", "LL", "Level P1", "-1", "Floor 2 Mezzanine"]) expect(fits("floor", floor), floor).toBe(true);
    expect(fits("floor", "2!")).toBe(false);
    expect(fits("hex", "#1e6fd9")).toBe(true);
    expect(fits("hex", "1e6fg")).toBe(false);
    expect(offer("file-name", "Smith", "/", "")).toEqual({ insert: null, refused: true });
    expect(offer("file-name", "", "Lot 4: North/South", "")).toEqual({ insert: "Lot 4 NorthSouth", refused: true });
  });

  it("text takes anything; one line turns line breaks into spaces", () => {
    expect(offer("name", "", "Door #4 & \"lobby\" (east)", "")).toEqual({ insert: "Door #4 & \"lobby\" (east)", refused: false });
    expect(offer("text", "", "one\r\ntwo", "", true)).toEqual({ insert: "one\ntwo", refused: false });
    expect(offer("text", "", "one\r\ntwo", "", false)).toEqual({ insert: "one two", refused: false });
    expect(offer("name", "", "A\tB\nC", "")).toEqual({ insert: "A B C", refused: false });
    expect(clean("name", "a​b c")).toBe("ab c");
  });

  it("money shows as dollars at rest and as a bare number while edited", () => {
    expect(formatMoney("1234.5")).toBe("$1,234.50");
    expect(formatMoney("1234567")).toBe("$1,234,567.00");
    expect(formatMoney("$1,234.50")).toBe("$1,234.50");
    expect(formatMoney("-12.345")).toBe("-$12.35");
    expect(formatMoney("0")).toBe("$0.00");
    expect(formatMoney(".5")).toBe("$0.50");
    expect(formatMoney("")).toBeNull();
    expect(formatMoney("abc")).toBeNull();
    expect(rawMoney("$1,234.50")).toBe("1234.50");
    expect(fits("money", "1234.567")).toBe(false);
    expect(atRest("money", "99")).toBe("$99.00");
  });

  it("phones and dates are tidied only when the meaning is plain", () => {
    expect(formatPhone("2015550100")).toBe("201-555-0100");
    expect(formatPhone("12015550100")).toBe("201-555-0100");
    expect(formatPhone("201.555.0100")).toBe("201.555.0100");
    expect(formatPhone("(201) 555-0100 x12")).toBe("(201) 555-0100 x12");
    expect(fits("phone", "(201) 555-0100 x12")).toBe(true);
    expect(fits("phone", "call me")).toBe(false);
    expect(formatDate("1/2/26")).toBe("01/02/26");
    expect(formatDate("11-09-2026")).toBe("11/09/26");
    expect(formatDate("13/40/26")).toBe("13/40/26");
    expect(fits("date", "11/09/26")).toBe(true);
    expect(fits("date", "Nov 9")).toBe(false);
  });
});

/**
 * The rule that keeps the next field on the system: every `<input>` and
 * `<textarea>` Plot writes names its kind, or is a control with no typed
 * value (a check, a file pick, a slider, a search box, a password, the
 * command line, a hidden commit proxy).
 */
describe("every field names its kind", () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(dir, entry.name)) : entry.name.endsWith(".ts") ? [join(dir, entry.name)] : []));
  const FREE = /type="(checkbox|radio|file|range|search|password|\$\{type\})"|data-command-input|class="tb-commit"|<input disabled/;

  it("in markup", () => {
    const missing: string[] = [];
    for (const file of files("src")) {
      readFileSync(file, "utf8").split("\n").forEach((line, index) => {
        if (/^\s*(\*|\/\/)/.test(line)) return;
        for (const tag of line.match(/<(input|textarea)\b[^>]*/g) ?? []) {
          if (!/data-kind=/.test(tag) && !FREE.test(tag)) missing.push(`${file}:${index + 1}`);
        }
      });
    }
    expect(missing).toEqual([]);
  });

  it("in fields made by code", () => {
    // A scratch box is never typed in: sheet-paint.ts decodes HTML with one, and
    // schedule-grid.ts keeps one off screen as the grid's clipboard sink.
    const SCRATCH = /const (scratch|sink) = /;
    const missing: string[] = [];
    for (const file of files("src")) {
      const lines = readFileSync(file, "utf8").split("\n");
      lines.forEach((line, index) => {
        const made = /createElement\("(input|textarea)"\)/.test(line) || /setAttribute\("contenteditable"/.test(line);
        if (!made || SCRATCH.test(line)) return;
        const near = lines.slice(index, index + 8).join("\n");
        if (/\.type = "file"/.test(near) || /dataset\.kind = /.test(near)) return;
        missing.push(`${file}:${index + 1}`);
      });
    }
    expect(missing).toEqual([]);
  });

  it("no browser number box: it drops letters in silence", () => {
    const found = files("src").filter((file) => /<input[^>]*type="number"/.test(readFileSync(file, "utf8")));
    expect(found).toEqual([]);
  });
});

describe("a speaker's Tap says why it refuses words", () => {
  it("takes watts the ways they are typed and shown", async () => {
    const { tapProblem, wattsText } = await import("../src/document/systems/tap-text.ts");
    for (const ok of ["", "5", "1/2", "2.5 W", "5 W @ 70 V", "1/2 W @ 25 V"]) expect(tapProblem(ok), ok).toBeNull();
    expect(wattsText("5 W @ 70 V")).toBe(5);
    expect(wattsText("1/2W")).toBe(0.5);
    expect(tapProblem("Sweep 3")).toMatch(/Type the tap in watts/);
  });
});

describe("schedule cells: a number-only column refuses letters as typed", () => {
  const view = (columns: readonly { key: string; readOnly?: boolean }[], more: Partial<GridView> = {}): GridView =>
    ({ kind: "camera", columns: columns.map((column) => ({ title: column.key, width: 80, readOnly: false, ...column })), ids: [], cells: [], ...more }) as unknown as GridView;

  it("Qty is whole, a Mount Height is a height, storage numbers are numbers", () => {
    const set = view([{ key: "qty" }, { key: "mount" }, { key: "tap" }, { key: "port" }, { key: "ip" }], {
      setEdits: [{ kind: "bomItem", field: "qty" }, { kind: "field", field: "mountHeight" }, { kind: "field", field: "tap" }, { kind: "panelPort", field: "port" }, { kind: "patch", field: "ip" }],
    });
    expect([0, 1, 2, 3, 4].map((x) => cellKindOf(set, x))).toEqual(["whole", "height", "tap", null, null]);
    const old = view([{ key: "mountHeight" }, { key: "recordKbps" }, { key: "fps" }, { key: "motion" }, { key: "recordDays" }, { key: "description" }, { key: "fps", readOnly: true }]);
    expect([0, 1, 2, 3, 4, 5, 6].map((x) => cellKindOf(old, x))).toEqual(["height", "number", "number", "percent", "number", null, null]);
  });

  it("a custom table's column named like one of them stays free", () => {
    expect(cellKindOf(view([{ key: "fps" }], { customKeys: ["c1"] }), 0)).toBeNull();
  });

  it("a height takes feet, inches, AFF and place words, and no other word", () => {
    for (const good of ["10 ft", "10'-0\"", "96", "96 in", "8'-6\" AFF", "10 f", "9' a"]) expect(fits("height", good), good).toBe(true);
    for (const bad of ["ten", "10 m", "10 high"]) expect(fits("height", bad), bad).toBe(false);
    expect(offer("whole", "1", "x", "")).toEqual({ insert: null, refused: true });
  });
});

describe("the tap kind: letters that spell no watts are refused as typed", () => {
  it("takes every tap the commit check takes, whole or half-typed", () => {
    for (const good of ["1", "1/2", "2.5 W", "5 watts", "2.5w", "5 W @ 70 V", "1 W @ 25 v", "5 wa", "1 /"]) expect(fits("tap", good), good).toBe(true);
  });
  it("refuses a word that is not watts or volts, and keeps the number of a paste", () => {
    expect(offer("tap", "", "l", "")).toEqual({ insert: null, refused: true });
    expect(offer("tap", "8 ", "o", "")).toEqual({ insert: null, refused: true });
    expect(offer("tap", "", "5 loud", "")).toEqual({ insert: "5", refused: true });
  });
});

describe("a refused value's reason fits the tip under the field", () => {
  it("keeps the first sentence and says the floor rules in one line", () => {
    expect(shortReason("Type the tap in watts, like 1 or 1/2. Clear the cell to follow the speaker's Typical.")).toBe("Type the tap in watts, like 1 or 1/2");
    expect(shortReason(FLOOR_HINT)).toBe(FLOOR_SHORT);
    expect(shortReason("Type a floor from 1 to 200, P1 for the first level below grade, M1 for a mezzanine or R for the roof")).toBe("Type a floor from 1 to 200, or P1, M1 or R");
    expect(shortReason("Type a symbol size from 0.08 to 2 in")).toBe("Type a symbol size from 0.08 to 2 in");
    expect(FLOOR_SHORT.length).toBeLessThan(45);
  });
});

describe("a comma for the decimals (KAL-1016)", () => {
  afterEach(() => vi.unstubAllGlobals());
  const german = () => vi.stubGlobal("navigator", { language: "de-DE" });

  it("reads 8,5 as 8.5 where people write it so, typed or pasted", () => {
    german();
    for (const kind of ["number", "signed", "degrees", "feet", "percent", "length", "money"] as const) {
      expect(offer(kind, "8", ",", "")).toEqual({ insert: ".", refused: false });
      expect(offer(kind, "", "8,5", "").insert).toBe("8.5");
    }
    expect(offer("feet", "", "1.200,5 ft", "").insert).toBe("1200.5");
    expect(offer("number", "8.5", ",", "").insert).toBeNull();
  });

  it("leaves a comma that parts two numbers, and a US hand's thousands", () => {
    german();
    expect(offer("point", "4", ",", "").insert).toBe(",");
    expect(offer("degrees-list", "0", ",", "").insert).toBe(",");
    vi.stubGlobal("navigator", { language: "en-US" });
    expect(offer("feet", "", "1,200", "").insert).toBe("1200");
    expect(offer("feet", "1", ",", "")).toEqual({ insert: null, refused: true });
    expect(offer("money", "1", ",", "").insert).not.toBe(".");
  });
});
