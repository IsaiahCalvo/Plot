// Greenwich PD gap 4 (Nov 14): System Surveyor's layout PDF keeps each marker as vectors; Plot reads them itself.
import { describe, expect, it } from "vitest";
import { markersOf } from "../src/agent/system-surveyor.ts";

const disc = (x: number, y: number, color = "#59c4de") => ({ x0: x - 15, y0: y - 15, x1: x + 15, y1: y + 15, color, alpha: 1 });
const cone = (x0: number, y0: number, x1: number, y1: number, color = "#59c4de") => ({ x0, y0, x1, y1, color, alpha: 0.5 });

describe("System Surveyor markers", () => {
  it("reads each tag at its disc, the model under it, and the way one cone opens", () => {
    const points = markersOf(
      [
        { x0: 0, y0: 0, x1: 1400, y1: 1100, color: "#ffffff", alpha: 1 },
        disc(340, 364),
        cone(333, 364, 459, 486),
        disc(600, 300, "#f2640f"),
        cone(480, 180, 610, 310, "#f2640f"),
        cone(590, 290, 720, 420, "#f2640f"),
      ],
      [
        { text: "FCAM-002", x: 330, y: 340 },
        { text: "CM42", x: 322, y: 352 },
        { text: "MCAM-001", x: 590, y: 276 },
        { text: "CH63-E", x: 584, y: 286 },
        { text: "CM42", x: 1480, y: 230 },
      ],
    );
    expect(points).toEqual([
      { x: 340, y: 364, tag: "FCAM-002", category: "CM42", headingDeg: 137 },
      { x: 600, y: 300, tag: "MCAM-001", category: "CH63-E" },
    ]);
  });

  it("names a marker with no model by its tag's letters, and skips a tag with no disc", () => {
    const points = markersOf([disc(100, 100, "#1a6bd6")], [{ text: "WAP-001", x: 95, y: 80 }, { text: "FCAM-009", x: 900, y: 900 }]);
    expect(points).toEqual([{ x: 100, y: 100, tag: "WAP-001", category: "WAP" }]);
  });
});
