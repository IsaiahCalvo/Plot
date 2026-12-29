import { describe, expect, it } from "vitest";
import { PHOTO_ACCEPT, photoFile } from "../src/shell/photo-file.ts";

/** KAL-1016: Image, a Device's site photo, a closet's wall photo and the cover took PNG and JPEG alone. An iPhone saves HEIC. */
describe("the photo pickers", () => {
  it("offer an iPhone's HEIC and a WebP, and no SVG", () => {
    for (const ext of [".png", ".jpg", ".jpeg", ".heic", ".heif", ".webp"]) expect(PHOTO_ACCEPT.split(",")).toContain(ext);
    expect(PHOTO_ACCEPT.split(",")).not.toContain(".svg");
  });

  it("read a file by what is in it, and call a text file no photo", async () => {
    expect(await photoFile(new File(["hello"], "photo.png"))).toBeNull();
    expect(await photoFile(new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], "a.svg"))).toBeNull();
  });
});
