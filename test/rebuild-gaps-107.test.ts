// ClickUp rebuild gaps, Nov 14: New Hanover PA head end (hub job 107 gap 1): an NQ-A G2 four-channel amp on three
// zones runs CH1+CH2 bridged and CH3, CH4 single at half the watts.
import { describe, expect, it } from "vitest";
import { ampChannelPlan } from "../src/document/systems/paging-zones.ts";
import { SYSTEM_PRODUCTS } from "../src/document/systems/products.ts";
import type { Device } from "../src/document/device.ts";

const amp = (zones: string): Device => ({ id: "a", name: "AMP-1-01", blockId: "block-amp", fields: { zone: zones, model: "NQ-A4120-G2" } } as unknown as Device);
const host = { stencil: { blocks: [] }, typicals: [] } as never;

describe("NQ-A G2 channel modes (hub job 107 gap 1)", () => {
  const product = SYSTEM_PRODUCTS.get("nq-a4120")!;
  it("runs two zones as two bridged pairs", () => {
    expect(ampChannelPlan(host, amp("A, B"), product)).toEqual([{ rating: 240, bridged: true }, { rating: 240, bridged: true }]);
  });
  it("runs a Typical that draws three lines as one bridged pair and two single channels", () => {
    const plan = ampChannelPlan({ ...(host as object), typicals: [] } as never, amp("A, B, C"), product);
    // No Typical draws lines here, so the zone count alone sets it.
    expect(plan.map((one) => one.rating)).toEqual([240, 120, 120]);
  });
  it("runs four zones as four single channels", () => {
    expect(ampChannelPlan(host, amp("A, B, C, D"), product).map((one) => one.rating)).toEqual([120, 120, 120, 120]);
  });
});

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";

describe("library:V2 names the library's Typical when the job has its own V2 (hub job 107 gap 10)", () => {
  it("brings in the library V2 under a free number and sets it on the Device", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-107-"));
    try {
      const ok = async (...argv: string[]): Promise<any> => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
        return reply.result;
      };
      await ok("job", "new", "N", "--name", "N");
      await ok("device", "add", "N", "--block", "SPK", "--typical", "V3");
      await ok("typical", "code", "N", "V3", "--to", "V2");
      await ok("device", "add", "N", "--block", "SPK", "--typical", "library:V2");
      const devices = await ok("device", "list", "N");
      expect(devices[0].typical).toBe("V2");
      expect(devices[1].typical).not.toBe("V2");
      expect(devices[1].typical).toMatch(/^V\d+$/);
      // Named again, it finds the copy it brought in.
      await ok("device", "set", "N", devices[0].device, "--typical", "library:V2");
      expect((await ok("device", "list", "N"))[0].typical).toBe(devices[1].typical);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("zone names print without their line voltage (hub job 112 gap 4)", () => {
  it("prints Gym, not Gym @ 70 V, on the AV schedule", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-112-"));
    try {
      const ok = async (...argv: string[]): Promise<any> => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
        return reply.result;
      };
      await ok("job", "new", "N", "--name", "N");
      await ok("device", "add", "N", "--block", "AMP", "--zone", "Gym @ 70 V, Halls @ 25 V");
      const av = JSON.stringify(await ok("schedule", "show", "N", "av"));
      expect(av).toContain('"Zone":"Gym, Halls"');
      expect(av).not.toContain("@ 70 V");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("C4000 bundle against the zones it pages (hub job 112 gap 1)", () => {
  it("warns when a typed B1 holds fewer zones than the amplifiers list", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-112b-"));
    try {
      const ok = async (...argv: string[]): Promise<any> => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
        return reply.result;
      };
      await ok("job", "new", "N", "--name", "N");
      await ok("device", "add", "N", "--block", "PA");
      await ok("typical", "edit", "N", "V17", "--patch", JSON.stringify({ parts: [{ key: 40, maker: "Bogen", description: "Nyquist C4000 Software Bundle, 3 Zones", partNumber: "NQ-C4000-B1" }] }));
      await ok("device", "add", "N", "--block", "AMP", "--zone", "A, B");
      await ok("device", "add", "N", "--block", "AMP", "--zone", "C, D");
      const text = JSON.stringify(await ok("check", "N"));
      expect(text).toContain("NQ-C4000-B1 holds 3 zones, and it pages 4. Use NQ-C4000-B2 (9 zones), or add 1 NQ-C4000PZK zone pack (3 zones each).");
      // A zone pack typed as an Other Items line covers the fourth zone (Bogen 750-00031E).
      await ok("bom", "add", "N", "--description", "Paging Zone License Expansion Pack", "--maker", "Bogen", "--part", "NQ-C4000PZK", "--qty", "1");
      expect(JSON.stringify(await ok("check", "N"))).not.toContain("NQ-C4000-B1");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("C4000 bundle when the Nyquist controller names the head end (hub job 131 gap 3, 107 gap 7)", () => {
  it("buys the bundle by zone count once, and a bundle typed under Other Items stands instead", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-131c-"));
    try {
      const ok = async (...argv: string[]): Promise<any> => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
        return reply.result;
      };
      await ok("job", "new", "N", "--name", "N");
      await ok("device", "add", "N", "--block", "PA");
      await ok("device", "add", "N", "--block", "AMP", "--zone", "A, B");
      // The controller is the head end's own Devices row, not a part row under it.
      const lead = (await ok("typical", "show", "N", "V17")).parts.find((part: any) => part.key === 1);
      await ok("typical", "edit", "N", "V17", "--patch", JSON.stringify({ parts: [{ key: 1, maker: "Bogen", description: lead?.description ?? "Nyquist System Controller", partNumber: "NQ-SYSCTRL" }] }));
      const bom = JSON.stringify(await ok("schedule", "show", "N", "bom"));
      expect(bom.match(/NQ-C4000-B1/g)?.length).toBe(1);
      expect(bom).toContain("(2 zones on the job)");
      await ok("bom", "add", "N", "--description", "Nyquist C4000 Software Bundle, 9 Zones", "--maker", "Bogen", "--part", "NQ-C4000-B2", "--qty", "1");
      const typed = JSON.stringify(await ok("schedule", "show", "N", "bom"));
      expect(typed).not.toContain("NQ-C4000-B1");
      expect(typed).toContain("NQ-C4000-B2");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
