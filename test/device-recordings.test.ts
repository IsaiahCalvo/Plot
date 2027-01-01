import { describe, expect, it } from "vitest";
import { createProject } from "../src/document/index.ts";
import type { Device } from "../src/document/device.ts";
import { devicePhotoHtml } from "../src/shell/device-photo-panel.ts";
import { landed, walkOf } from "./walk-kit.ts";

/** A voice note and a video came in with a walk's device, stayed in the file, and showed nowhere (KAL-1005). */
describe("a device's recordings on its panel", () => {
  it("offers each voice note and video to play, with its caption, and nothing for a device without", async () => {
    const walk = await walkOf({
      nodes: [{ id: "n1", tag: "C-1-01", x: 0.3, y: 0.4, mediaIds: ["v1", "a1"] }, { id: "n2", tag: "C-1-02", x: 0.6, y: 0.4 }],
      media: [
        { id: "v1", kind: "video", ext: "mov", bytes: new Uint8Array([1, 2, 3]) },
        { id: "a1", kind: "audio", ext: "m4a", bytes: new Uint8Array([4, 5, 6]), caption: "Lift <needed>" },
      ],
    });
    const { document } = await landed(createProject({ name: "Oak" }), walk);
    const panel = (name: string): string => devicePhotoHtml(document, document.devices.find((device) => device.name === name) as Device);
    expect(panel("C-1-01")).toMatch(/<figcaption>Video<\/figcaption><video controls /);
    expect(panel("C-1-01")).toMatch(/<figcaption>Voice note: Lift &lt;needed&gt;<\/figcaption><audio controls [^>]*src="(blob|data):/);
    expect(panel("C-1-02")).not.toContain("dp-media");
  });

  // KAL-1055: a device with three photos showed the one that prints, and said nothing of the others.
  it("shows the other photos under the one that prints", async () => {
    const png = (last: number): Uint8Array => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 40, 0, 0, 0, 30, 8, 2, 0, 0, 0, last]);
    const walk = await walkOf({
      nodes: [{ id: "n1", tag: "C-1-01", x: 0.3, y: 0.4, mediaIds: ["p1", "p2", "p3"] }],
      media: [
        { id: "p1", kind: "photo", ext: "png", bytes: png(1), caption: "The spot" },
        { id: "p2", kind: "photo", ext: "png", bytes: png(2), caption: "Above the <ceiling>" },
        { id: "p3", kind: "photo", ext: "heic", bytes: new Uint8Array([7, 8, 9]) },
      ],
    });
    const { document } = await landed(createProject({ name: "Oak" }), walk);
    const html = devicePhotoHtml(document, document.devices.find((device) => device.name === "C-1-01") as Device);
    expect(html.match(/class="dp-thumb"/g)).toHaveLength(1);
    expect(html.match(/alt="Another photo of C-1-01"/g)).toHaveLength(1);
    expect(html).toContain("<figcaption>Above the &lt;ceiling&gt;</figcaption>");
  });
});
