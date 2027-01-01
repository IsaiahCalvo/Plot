import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function fakeWindow(webdriver = false): Window {
  return Object.assign(new EventTarget(), { navigator: { webdriver } }) as unknown as Window;
}

function emit(win: Window, type: string, fields = {}): void {
  win.dispatchEvent(Object.assign(new Event(type), fields));
}

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

describe("Plot crash reporting", () => {
  it("sends scrubbed errors and rejections and ignores repeats and resource errors", async () => {
    const { installClientErrorReporter } = await import("../src/suite/client-errors.ts");
    const win = fakeWindow();
    const rpc = vi.fn(async () => true);
    const stop = installClientErrorReporter(rpc, win);
    const error = new Error('Opening "Private Plan" for jo@example.com failed');
    error.stack = "at C:\\Private Client\\First Floor.plt\nat https://example.com/app.js?token=secret#private";
    emit(win, "error", { error });
    emit(win, "error", { error });
    emit(win, "error");
    emit(win, "unhandledrejection", { reason: error });
    stop();
    emit(win, "error", { message: "after stop" });
    await Promise.resolve();

    const report = {
      p_message: 'Opening "[text]" for [email] failed',
      p_stack: "at [file]\nat https://example.com/app.js",
      p_platform: "plot-web",
    };
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenNthCalledWith(1, "report_client_error", { ...report, p_kind: "error" });
    expect(rpc).toHaveBeenNthCalledWith(2, "report_client_error", { ...report, p_kind: "rejection" });
  });

  it("caps reports across installs and drops failed RPC calls", async () => {
    const { installClientErrorReporter } = await import("../src/suite/client-errors.ts");
    const win = fakeWindow();
    const rpc = vi.fn().mockRejectedValue(new Error("offline"));
    const stop = installClientErrorReporter(rpc, win);
    for (let index = 0; index < 3; index++) emit(win, "error", { message: "first " + index });
    stop();
    const stopAgain = installClientErrorReporter(rpc, win);
    for (let index = 0; index < 3; index++) emit(win, "error", { message: "next " + index });
    stopAgain();
    await Promise.resolve();
    expect(rpc).toHaveBeenCalledTimes(5);
  });

  it("does not install listeners with the suite off or under WebDriver", async () => {
    const { installClientErrorReporter } = await import("../src/suite/client-errors.ts");
    const rpc = vi.fn();
    const win = fakeWindow();
    const automated = fakeWindow(true);
    const listen = vi.spyOn(win, "addEventListener");
    const automatedListen = vi.spyOn(automated, "addEventListener");
    vi.stubGlobal("plotSuiteOff", true);
    installClientErrorReporter(rpc, win);
    vi.stubGlobal("plotSuiteOff", false);
    installClientErrorReporter(rpc, automated);
    expect(listen).not.toHaveBeenCalled();
    expect(automatedListen).not.toHaveBeenCalled();
  });
});
