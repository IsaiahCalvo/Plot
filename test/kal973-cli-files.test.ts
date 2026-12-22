import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** KAL-973: the files and drawn things the command line takes in: tables, colors, symbol art, DXF names. */

const cli = useJob();
const file = (name: string) => path.join(cli.root(), name);
const refused = async (...argv: string[]) => {
  const reply = await runCommand(cli.root(), argv);
  expect(reply.ok, argv.join(" ")).toBe(false);
  return reply.ok ? "" : reply.error;
};
const rowsOf = async (table: string) => ((await cli.ok("table", "rows", JOB, table)) as { rows: { cells: Record<string, string> }[] }).rows.map((row) => row.cells);

describe("a table's file", () => {
  it.each([
    ["UTF-8", Buffer.from("Tag,Room\nOE-1,Café\n", "utf8")],
    ["Excel on Windows (CSV)", Buffer.from("Tag,Room\nOE-1,Café\n", "latin1")],
    ["Excel Unicode Text", Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("Tag\tRoom\r\nOE-1\tCafé\r\n", "utf16le")])],
  ])("keeps its accents: %s", async (_name, bytes) => {
    writeFileSync(file("owner.csv.txt"), bytes);
    await cli.ok("table", "add", JOB, "--title", "Owner", "--file", file("owner.csv.txt"));
    expect(await rowsOf("Owner")).toEqual([{ Tag: "OE-1", Room: "Café" }]);
  });

  it("that is a picture or a PDF is refused", async () => {
    writeFileSync(file("plan.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 10, 44]));
    writeFileSync(file("plan.pdf"), "%PDF-1.7\n1,2");
    for (const name of ["plan.png", "plan.pdf"]) {
      expect(await refused("table", "add", JOB, "--title", "Owner", "--file", file(name))).toContain("not a table Plot can read");
      expect(await refused("schedule", "import", JOB, "cable", "--file", file(name))).toContain("not a table Plot can read");
    }
  });
});

it("a file that is not what its name says is refused in plain words", async () => {
  writeFileSync(file("bad.vsdx"), "PK\u0003\u0004 not a drawing");
  writeFileSync(file("bad.kvjob"), "not a job");
  writeFileSync(file("bad.png"), "not a picture");
  expect(await refused("visio", "inspect", file("bad.vsdx"))).toContain("Plot can't read that file");
  expect(await refused("block", "import-kvjob", JOB, file("bad.kvjob"))).toContain("Plot can't read that file");
  expect(await refused("block", "from-image", JOB, file("bad.png"), "--name", "X", "--category", "Cameras")).toBe("Plot can't read bad.png as a picture. Give a PNG, JPEG or SVG file.");
});

it("a table needs a name, and a row number is one it has or the next", async () => {
  expect(await refused("table", "add", JOB, "--title", " ")).toBe("Type a name for the table.");
  await cli.ok("table", "add", JOB, "--title", "Owner", "--columns", "Tag,Room");
  await cli.ok("table", "rows", JOB, "Owner", "--row", "1", "--col", "Tag", "--value", "OE-1");
  expect(await refused("table", "rows", JOB, "Owner", "--row", "9", "--col", "Tag", "--value", "OE-9")).toContain("from 1 to 2");
  expect(await refused("table", "rows", JOB, "Owner", "--insert", "9")).toContain("from 1 to 2");
  expect(await rowsOf("Owner")).toEqual([{ Tag: "OE-1", Room: "" }]);
});

it("a color that is not a hex code is refused", async () => {
  expect(await refused("shape", "text", JOB, "B01", "--at", "4,4", "--text", "ROOM", "--color", "red")).toBe('--color takes a hex code like 000000, not "red".');
  const { shapes } = (await cli.ok("shape", "text", JOB, "B01", "--at", "4,4", "--text", "ROOM", "--color", "D32F2F")) as { shapes: { id: string }[] };
  expect(await refused("shape", "style", JOB, shapes[0]!.id, "--line-color", "blue")).toContain("--line-color takes a hex code");
});

it("symbol art Plot can't draw names the primitive and what it takes", async () => {
  const make = (art: unknown) => ["block", "create-shape", JOB, "--name", "Sq", "--category", "Cameras", "--primitives", JSON.stringify(art)];
  expect(await refused(...make([{ kind: "rect", x: 1, y: 1, width: 9, height: 9 }, { kind: "rect", x: 1, y: 1, w: 9, h: 9 }]))).toBe("Primitive 2 is a rect Plot can't draw. It takes x, y, width, height, rx, ry, and colors like #222222.");
  expect(await refused(...make([{ kind: "blob" }]))).toContain("Primitive 1 has no kind Plot knows");
  expect(await refused(...make([]))).toContain("1 to 5000 primitives");
});

it("a job that is not there lists job folders only", async () => {
  mkdirSync(file("Other School"));
  writeFileSync(file("plot-notes-library.json"), "[]");
  const words = await refused("job", "show", "Nope");
  expect(words).toContain("Other School");
  expect(words).not.toContain("plot-notes-library.json");
});

it("page dxf says the name it wrote", async () => {
  await cli.ok("shape", "text", JOB, "B01", "--at", "4,4", "--text", "ROOM");
  const reply = (await cli.ok("page", "dxf", JOB, "B01", "--out", "floor.dxf")) as { dxf: string; fileName: string };
  expect(reply.fileName).toBe("floor.dxf");
  expect(readFileSync(file(reply.dxf), "utf8")).toContain("ROOM");
});

it("a field move is said in inches of the printed Page, and one change is accepted once", async () => {
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5");
  await cli.ok("job", "export-kvjob", JOB, "--out", file("sent.kvjob"));
  const pkg = JSON.parse(strFromU8(unzipSync(new Uint8Array(readFileSync(file("sent.kvjob"))))["package.json"]!));
  // A tenth of the 17 in wide 11x17 Page.
  pkg.items[0].position.x += 0.1;
  writeFileSync(file("back.kvjob"), zipSync({ "package.json": strToU8(JSON.stringify({ ...pkg, sourceApp: "survey" })) }));
  const listed = (await cli.ok("job", "field-changes", JOB, file("back.kvjob"))) as { suggestions: { words: string }[] };
  expect(listed.suggestions.map((one) => one.words)).toEqual(["Move C-1-01 1.70 in on the printed B01, where the field put it"]);
  const taken = (await cli.ok("job", "field-changes", JOB, file("back.kvjob"), "--accept", "1, 1")) as { label: string; accepted: unknown[] };
  expect(taken.label).toBe("Accept 1 field change");
  expect(taken.accepted).toHaveLength(1);
});
