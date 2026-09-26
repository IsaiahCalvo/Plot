import { describe, expect, it } from "vitest";
import { plotPathForBoot } from "../src/document/boot-plot.ts";

const plots = ["Herno/Herno.plt", "Plot Test\\Test.plt"];

describe("which drawing opens on boot", () => {
  it("opens the sample in dev when this tab has no file", () => {
    expect(plotPathForBoot({ dev: true, requested: null, plots })).toBe("Plot Test\\Test.plt");
  });

  it("keeps the last file when one is already open", () => {
    expect(plotPathForBoot({ dev: true, requested: null, savedPath: "Herno/Herno.plt", plots })).toBe("Herno/Herno.plt");
  });

  it("follows the link the dev server opens", () => {
    expect(plotPathForBoot({ dev: true, requested: "Plot Test/Test.plt", savedPath: "Herno/Herno.plt", plots })).toBe(
      "Plot Test\\Test.plt",
    );
  });

  it("stays on the landing page outside dev", () => {
    expect(plotPathForBoot({ dev: false, requested: null, plots })).toBeNull();
  });
});
