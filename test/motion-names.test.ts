import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The suite's shared motion times (docs/suite/SUITE-RULES.md, Motion, KAL-819).
 * Plot's older --dur-* steps stay as names but sit on the shared times, so a
 * menu, a dialog or a growing strip moves as it does in Survey and Walkthru.
 */
const tokens = readFileSync(path.join(__dirname, "../src/styles/tokens.css"), "utf8");

const MOTION: Record<string, string> = {
  "--motion-state": "150ms",
  "--motion-menu": "100ms",
  "--motion-menu-exit": "80ms",
  "--motion-dialog": "150ms",
  "--motion-dialog-exit": "120ms",
  "--motion-toast": "150ms",
  "--motion-toast-exit": "120ms",
  "--motion-panel": "200ms",
  "--motion-collapse": "300ms",
  "--motion-drag": "200ms",
};

describe("shared motion names", () => {
  it("defines every name in the suite Motion table, with its time", () => {
    for (const [name, time] of Object.entries(MOTION)) expect(tokens, name).toContain(`${name}: ${time};`);
    expect(tokens).toContain("--ease-out: cubic-bezier(0.33, 1, 0.68, 1);");
    expect(tokens).toContain("--ease-in: cubic-bezier(0.32, 0, 0.67, 0);");
  });

  it("puts Plot's older steps on the shared times", () => {
    expect(tokens).toContain("--dur-fade: var(--motion-menu);");
    expect(tokens).toContain("--dur-window: var(--motion-dialog);");
    expect(tokens).toContain("--dur-grow: var(--motion-panel);");
    expect(tokens).toContain("--dur-fast: var(--motion-state);");
    expect(tokens).toContain("--ease: var(--ease-out);");
    expect(tokens).toContain("--ease-grow: var(--ease-out);");
    expect(tokens).toContain("--slide: 8px;");
  });

  it("opens a dialog and its scrim on the dialog time, and closes them a little faster", () => {
    const panels = readFileSync(path.join(__dirname, "../src/styles/panels.css"), "utf8");
    expect(panels).toContain("animation: plot-overlay-in var(--motion-dialog) var(--ease-out);");
    expect(panels).toContain("animation: plot-dialog-in var(--motion-dialog) var(--ease-out);");
    expect(panels).toContain("animation: plot-overlay-out var(--motion-dialog-exit) var(--ease-in) forwards !important;");
    const grow = panels.slice(panels.indexOf("@keyframes plot-dialog-in"), panels.indexOf("@keyframes plot-dialog-in") + 120);
    expect(grow).toContain("transform: scale(0.98);");
  });

  it("sets every motion time to 0 under Reduce motion", () => {
    const reduced = tokens.slice(tokens.indexOf("prefers-reduced-motion"));
    for (const name of Object.keys(MOTION)) expect(reduced, name).toContain(`${name}: 0ms;`);
    for (const name of ["--dur-fade", "--dur-window", "--dur-grow", "--dur-fast"]) expect(reduced, name).toContain(`${name}: 0ms;`);
  });
});
