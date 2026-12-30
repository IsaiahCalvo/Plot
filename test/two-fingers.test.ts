import { beforeEach, describe, expect, it, vi } from "vitest";

class FakeElement {
  isConnected = true;
  heard: string[] = [];
  readonly desk: FakeElement | null;
  constructor(desk: FakeElement | null = null) {
    this.desk = desk;
  }
  closest(selector: string): FakeElement | null {
    return selector === "[data-desk]" ? (this.desk ?? this) : null;
  }
  dispatchEvent(event: { type: string }): void {
    this.heard.push(event.type);
  }
}
class FakePointerEvent {
  readonly type: string;
  constructor(type: string) {
    this.type = type;
  }
}
vi.stubGlobal("Element", FakeElement);
vi.stubGlobal("PointerEvent", FakePointerEvent);
const { fingerDown, fingerMoves, fingerUp, onTwoFingers, unlessTwoFingers } = await import("../src/sheet/two-fingers.ts");

const desk = new FakeElement();
const plan = new FakeElement(desk);
const how = { start: vi.fn(), move: vi.fn(), end: vi.fn() };
onTwoFingers(desk as unknown as Element, how);

function finger(id: number, x: number, y: number, pointerType = "touch"): PointerEvent & { stopImmediatePropagation: ReturnType<typeof vi.fn> } {
  return { pointerId: id, isPrimary: id === 1, pointerType, clientX: x, clientY: y, target: plan, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() } as never;
}

describe("two fingers on the plan (KAL-1016)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    plan.heard = [];
  });

  it("leaves one finger to the tools", () => {
    const press = finger(1, 0, 0);
    fingerDown(press);
    expect(press.stopImmediatePropagation).not.toHaveBeenCalled();
    fingerUp(finger(1, 0, 0));
    expect(how.start).not.toHaveBeenCalled();
  });

  it("calls off what the first finger began, and keeps both until they are up", () => {
    fingerDown(finger(1, 0, 0));
    const second = finger(2, 100, 0);
    fingerDown(second);
    expect(plan.heard).toEqual(["pointercancel"]);
    expect(second.stopImmediatePropagation).toHaveBeenCalled();
    expect(how.start).toHaveBeenCalledTimes(1);
    const move = finger(2, 150, 0);
    fingerMoves(move);
    expect(how.move.mock.calls[0]![1]).toMatchObject({ x: 150, y: 0 });
    fingerUp(finger(2, 150, 0));
    expect(how.end).toHaveBeenCalledTimes(1);
    const last = finger(1, 0, 0);
    fingerUp(last);
    expect(last.stopImmediatePropagation).toHaveBeenCalled();
  });

  it("starts afresh after a finger whose lift was never told", () => {
    fingerDown(finger(1, 0, 0));
    fingerDown(finger(1, 10, 10));
    fingerDown(finger(2, 100, 0));
    expect(how.start.mock.calls[0]![0]).toMatchObject({ x: 10, y: 10 });
    fingerUp(finger(2, 100, 0));
    fingerUp(finger(1, 10, 10));
  });

  it("does what one finger waits to do when it lifts or moves off, and never for two", () => {
    const run = vi.fn();
    const press = finger(1, 0, 0);
    fingerDown(press);
    unlessTwoFingers(press, run);
    expect(run).not.toHaveBeenCalled();
    fingerUp(finger(1, 0, 0));
    expect(run).toHaveBeenCalledTimes(1);

    const drag = finger(1, 0, 0);
    fingerDown(drag);
    unlessTwoFingers(drag, run);
    fingerMoves(finger(1, 20, 0));
    expect(run).toHaveBeenCalledTimes(2);
    fingerUp(finger(1, 20, 0));

    const zoom = finger(1, 0, 0);
    fingerDown(zoom);
    unlessTwoFingers(zoom, run);
    fingerDown(finger(2, 100, 0));
    fingerUp(finger(2, 100, 0));
    fingerUp(finger(1, 0, 0));
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("does a mouse press at once", () => {
    const run = vi.fn();
    unlessTwoFingers(finger(1, 0, 0, "mouse"), run);
    expect(run).toHaveBeenCalledTimes(1);
  });
});
