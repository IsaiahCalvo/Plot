// Catch flashes and jumps the way a person would see them: record every
// painted frame (Chrome's screencast) while a gesture runs, plus the DOM
// churn (MutationObserver) and layout shifts behind it. A flash is a frame
// that differs from the frames on both sides of it while those two match
// each other; `scripts/flash-frames.py` finds them in the saved frames.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

export async function flashProbe(page, outDir) {
  mkdirSync(outDir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  let frames = [];
  let live = false;
  cdp.on("Page.screencastFrame", async ({ data, sessionId, metadata }) => {
    if (live) frames.push({ t: metadata.timestamp, data });
    await cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  const arm = () => page.evaluate(() => {
    const w = window;
    w.__flash = { removed: 0, added: 0, big: [], shifts: [], scroll: [], paints0: { ...(w.__plotPaints ?? {}) }, why0: (w.__plotPaintWhy ?? []).length };
    w.__flashObs?.disconnect();
    const size = (n) => (n.nodeType === 1 ? n.getElementsByTagName("*").length + 1 : 0);
    const name = (n) => (n.nodeType === 1 ? `${n.tagName.toLowerCase()}${n.id ? "#" + n.id : ""}${n.classList?.length ? "." + [...n.classList].slice(0, 3).join(".") : ""}` : "#text");
    w.__flashObs = new MutationObserver((list) => {
      for (const m of list) {
        for (const n of m.removedNodes) { const s = size(n); w.__flash.removed += s; if (s >= 40) w.__flash.big.push({ t: performance.now(), op: "remove", node: name(n), parent: name(m.target), size: s }); }
        for (const n of m.addedNodes) { const s = size(n); w.__flash.added += s; if (s >= 40) w.__flash.big.push({ t: performance.now(), op: "add", node: name(n), parent: name(m.target), size: s }); }
      }
    });
    w.__flashObs.observe(document.body, { childList: true, subtree: true });
    w.__flashShift?.disconnect();
    try {
      w.__flashShift = new PerformanceObserver((l) => { for (const e of l.getEntries()) w.__flash.shifts.push({ v: +e.value.toFixed(4), input: e.hadRecentInput, src: (e.sources ?? []).map((s) => s.node?.nodeName + (s.node?.className?.baseVal ?? s.node?.className ?? "")).slice(0, 3) }); });
      w.__flashShift.observe({ type: "layout-shift", buffered: false });
    } catch {}
    const sc = (e) => { const el = e.target === document ? document.scrollingElement : e.target; w.__flash.scroll.push({ t: performance.now(), el: name(el), top: el.scrollTop, left: el.scrollLeft }); };
    w.__flashScroll && document.removeEventListener("scroll", w.__flashScroll, true);
    w.__flashScroll = sc;
    document.addEventListener("scroll", sc, true);
  });
  return {
    async start() {
      frames = [];
      await arm();
      live = true;
      await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
      await page.waitForTimeout(120);
    },
    async stop(label) {
      await page.waitForTimeout(500);
      live = false;
      await cdp.send("Page.stopScreencast").catch(() => {});
      const dom = await page.evaluate(() => {
        const f = window.__flash;
        const now = window.__plotPaints ?? {};
        f.full = (now.full ?? 0) - (f.paints0.full ?? 0);
        f.patch = (now.patch ?? 0) - (f.paints0.patch ?? 0);
        const why = window.__plotPaintWhy ?? [];
        f.why = why.slice(Math.max(0, why.length - f.full));
        return f;
      });
      const dir = path.join(outDir, label);
      mkdirSync(dir, { recursive: true });
      frames.sort((a, b) => a.t - b.t);
      frames.forEach((f, i) => writeFileSync(path.join(dir, `f${String(i).padStart(4, "0")}.png`), Buffer.from(f.data, "base64")));
      writeFileSync(path.join(dir, "dom.json"), JSON.stringify({ frames: frames.map((f) => f.t), ...dom }, null, 1));
      return { label, frames: frames.length, full: dom.full, patch: dom.patch, why: dom.why.map((w) => w.slice(0, 160)), removed: dom.removed, added: dom.added, big: dom.big.length, shifts: dom.shifts.filter((s) => !s.input).length, scroll: dom.scroll.length };
    },
  };
}
