import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { onMenuAsked, onPressAway, watchLightMenu } from "../src/shell/menu-away.ts";

type Spot = "page" | "mark" | "button over the page" | "button beside the page" | "menu" | "Home";

/** Stands for what lies under the press; it answers only the questions menu-away asks. */
class FakeElement {
  readonly dataset: Record<string, string>;
  readonly spot: Spot;
  constructor(spot: Spot, tool = "line") {
    this.spot = spot;
    this.dataset = { tool };
  }
  contains(): boolean {
    return true;
  }
  closest(selector: string): FakeElement | null {
    if (selector === "#menu") return this.spot === "menu" ? this : null;
    if (selector.startsWith("[data-desk]")) return ["page", "mark", "button over the page"].includes(this.spot) ? this : null;
    if (selector.startsWith("[data-shape-id]")) return this.spot === "mark" ? this : null;
    return this.spot.startsWith("button") || this.spot === "menu" ? this : null;
  }
}

let off = (): void => {};
function press(spot: Spot, tool: string, anyPress = false): { shut: boolean; works: boolean } {
  vi.stubGlobal("Element", FakeElement);
  vi.stubGlobal("window", { addEventListener: vi.fn(), removeEventListener: vi.fn(), setTimeout: vi.fn() });
  let shut = false;
  let works = true;
  off = watchLightMenu({ isOpen: () => !shut, holds: (target) => target.closest("#menu") !== null, close: () => void (shut = true), anyPress });
  onPressAway({ isPrimary: true, button: 0, target: new FakeElement(spot, tool), preventDefault: vi.fn(), stopImmediatePropagation: () => void (works = false) } as unknown as PointerEvent);
  return { shut, works };
}

describe("a press with a menu open (KAL-1065)", () => {
  afterEach(() => {
    off();
    vi.unstubAllGlobals();
  });

  it("on the bare page only closes the menu, so an armed tool draws nothing", () => {
    expect(press("page", "line")).toEqual({ shut: true, works: false });
    expect(press("page", "select")).toEqual({ shut: true, works: false });
  });

  it("on a button closes the menu and still does the button's own job", () => {
    expect(press("button beside the page", "line", true)).toEqual({ shut: true, works: true });
    expect(press("button over the page", "line", true)).toEqual({ shut: true, works: true });
    expect(press("Home", "line", true)).toEqual({ shut: true, works: true });
  });

  it("goes through on a mark with Select, and anywhere with Pan", () => {
    expect(press("mark", "select")).toEqual({ shut: true, works: true });
    expect(press("mark", "line")).toEqual({ shut: true, works: false });
    expect(press("page", "pan")).toEqual({ shut: true, works: true });
  });

  it("inside the menu leaves it open", () => {
    expect(press("menu", "line", true)).toEqual({ shut: false, works: true });
  });

  // Seventeen menus, each opened after every other: about forty orders left two of them open (KAL-1016).
  it("shuts for another menu's button, and for a right-click or a hold", () => {
    const plain = (opens: boolean, inside = false) => Object.assign(new FakeElement("button beside the page"), {
      matches: () => false,
      closest: (selector: string) => (selector.startsWith("[aria-haspopup]") ? opens : selector === "#menu" ? inside : false) || null,
    });
    const after = (act: (target: unknown) => void, target: unknown): boolean => {
      vi.stubGlobal("Element", FakeElement);
      let shut = false;
      off = watchLightMenu({ isOpen: () => !shut, holds: (one) => one.closest("#menu") !== null, close: () => void (shut = true) });
      act(target);
      off();
      return shut;
    };
    const pressed = (target: unknown): void => onPressAway({ isPrimary: true, button: 0, target } as unknown as PointerEvent);
    const asked = (target: unknown): void => onMenuAsked({ target } as unknown as Event);
    expect(after(pressed, plain(true))).toBe(true);
    expect(after(pressed, plain(false))).toBe(false);
    expect(after(asked, plain(false))).toBe(true);
    expect(after(asked, plain(false, true))).toBe(false);
  });

  it("has no invisible cover over the window behind the account menu", () => {
    for (const file of ["src/main.ts", "src/shell/home.ts", "src/shell/rail-foot.ts", "src/styles/home.css"]) expect(readFileSync(file, "utf8"), file).not.toContain("home-profile-scrim");
  });
});
