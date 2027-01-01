import { writeFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { readPlot } from "../src/document/plot-store.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

const cli = useJob();

it("previews a CSV device list, then saves it as one undo step", async () => {
  const file = path.join(cli.root(), "devices.csv");
  writeFileSync(file, "Tag;Type;Room\r\nC-1-09;block-c;401\r\n;block-c;402\r\n");
  const before = cli.revision();
  const args = ["schedule", "import-data", JOB, "--file", file, "--into", "devices"];
  const dry = await cli.ok(...args, "--dry-run");
  expect(dry).toMatchObject({ changed: false, imported: 1, mapping: { Tag: 0, Type: 1, Location: 2 }, warnings: [{ row: 3, skipped: true }] });
  expect(cli.revision()).toBe(before);
  expect(await cli.ok(...args)).toMatchObject({ imported: 1, changed: true });
  const readDevices = () => readPlot(path.join(cli.root(), FILE)).document.devices;
  expect(readDevices()).toEqual([expect.objectContaining({ name: "C-1-09", placement: { kind: "unplaced" } })]);
  await cli.ok("undo", JOB);
  expect(readDevices()).toHaveLength(0);
});
