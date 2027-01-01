// Control sweep 6: a watchdog for one try. Under load a page now and then
// froze (its renderer busy for 15 minutes or more) and the whole part waited
// on it. A try that runs past its time gets its JavaScript stack logged, if
// the page still answers, and its page closed, so the try reads "broken" and
// the part goes on with a new page.

const TRY_MS = Number(process.env.SWEEP_TRY_MS ?? 360000);

/** Watch one try on `page`. Call the returned function when the try ends. */
export async function watchTry(page, label, log = console.log) {
  let cdp = null;
  try {
    cdp = await page.context().newCDPSession(page);
    cdp.on("Debugger.paused", (event) => {
      const frames = event.callFrames.slice(0, 20).map((f) => `      ${f.functionName || "(anon)"} ${f.url.split("/").pop()}:${f.location.lineNumber + 1}`);
      log(`  (stuck in:\n${frames.join("\n")})`);
      cdp.send("Debugger.resume").catch(() => {});
    });
    await cdp.send("Debugger.enable");
  } catch {
    cdp = null;
  }
  const dog = setTimeout(async () => {
    log(`  (${label} ran past ${Math.round(TRY_MS / 1000)} s: the page is closed and the try counts as broken)`);
    if (cdp) await Promise.race([cdp.send("Debugger.pause").catch(() => {}), new Promise((r) => setTimeout(r, 10000))]);
    await new Promise((r) => setTimeout(r, 1000));
    await page.close().catch(() => {});
  }, TRY_MS);
  return async () => {
    clearTimeout(dog);
    await cdp?.detach().catch(() => {});
  };
}
