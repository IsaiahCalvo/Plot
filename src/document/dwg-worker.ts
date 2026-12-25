/** Reads one DWG off the page's thread (dwg-read.ts); the page ends the worker after it answers. */
import init, { dwg_to_dxf, last_skipped } from "../../vendor/dwg/plot_dwg.js";

type Scope = { onmessage: ((event: MessageEvent<Uint8Array>) => void) | null; postMessage(message: unknown, transfer?: Transferable[]): void };
const scope = self as unknown as Scope;

scope.onmessage = (event) => {
  void (async () => {
    try {
      await init();
      const dxf = dwg_to_dxf(event.data);
      scope.postMessage({ dxf, skipped: last_skipped() }, [dxf.buffer]);
    } catch (error) {
      scope.postMessage({ error: error instanceof Error ? error.message : String(error) });
    }
  })();
};
