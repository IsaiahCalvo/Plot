// TEMPORARY (KAL-1088): pictures and measures of Settings, read back from the job's log.
import { bench, sleep } from "./kit.mjs";
import { ANN, session, standIn } from "./server.mjs";

const b = await bench("dist-site");
const shot = async (page, name) => {
  const data = (await page.screenshot({ type: "jpeg", quality: 62 })).toString("base64");
  const parts = Math.ceil(data.length / 30_000);
  for (let i = 0; i < parts; i += 1) console.log(`SHOT|${name}|${i}|${parts}|${data.slice(i * 30_000, (i + 1) * 30_000)}`);
};
const SIZES = { web: [1280, 800], phone: [390, 844, true], small: [320, 568, true], side: [667, 375, true], tablet: [820, 1180, "touch"] };
const ACCOUNT = { identities: [{ provider: "email", identity_id: "e", identity_data: {} }, { provider: "azure", identity_id: "a", identity_data: { email: ANN.email } }], factors: [] };
const measure = (page) => page.evaluate(() => {
  const rail = document.querySelector(".settings-rail"), box = rail.getBoundingClientRect(), pane = document.querySelector(".settings-panes");
  return {
    rail: [box.left, box.top, box.width, box.height].map(Math.round), railScrolls: rail.scrollHeight > rail.clientHeight || rail.scrollWidth > rail.clientWidth,
    out: [...rail.children].filter((one) => { const r = one.getBoundingClientRect(); return r.bottom > box.bottom || r.top < box.top || r.bottom > innerHeight; }).map((one) => one.innerText),
    cut: [...rail.querySelectorAll("span")].filter((one) => one.scrollWidth > one.clientWidth + 1 || one.scrollHeight > one.clientHeight + 1).map((one) => one.innerText),
    heights: [...rail.children].map((one) => Math.round(one.getBoundingClientRect().height)),
    paneWide: pane.scrollWidth - pane.clientWidth,
    spill: [...pane.querySelectorAll("*")].filter((one) => one.getClientRects().length && one.getBoundingClientRect().right > innerWidth + 1).slice(0, 5).map((one) => one.className),
  };
});
const openSettings = async (page) => {
  await page.locator('[aria-label="Open account menu"]:visible').first().click();
  await sleep(300);
  await page.locator("[role=menu]:visible").getByText(/^Settings/).first().click();
  await page.locator("[data-settings-window]").waitFor({ state: "visible" });
  await sleep(500);
};
const run = async (name, light, signedIn = true) => {
  const [width, height, finger] = SIZES[name];
  const w = await b.window({ width, height, light, ...(finger === true ? { tablet: true, screen: { width, height } } : finger ? { touch: true } : {}) });
  const { page } = w, mode = light ? "light" : "dark", tag = `${name}-${mode}${signedIn ? "" : "-out"}`;
  try {
    const server = await standIn(w.context);
    await w.context.route(/supabase\.co\/auth\/v1\/(user|settings|passkeys)/, (route) => {
      if (route.request().method() === "OPTIONS") return route.fallback();
      const path = new URL(route.request().url()).pathname;
      const body = path.endsWith("/user") ? { ...session().user, ...ACCOUNT } : path.endsWith("/settings") ? { passkeys_enabled: true, external: {} } : [{ id: "1", friendly_name: "iPhone" }, { id: "2", friendly_name: "Windows Hello" }];
      return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify(body) });
    });
    await w.home();
    if (signedIn) await server.signIn(page);
    await page.evaluate(() => {
      const job = Object.values(globalThis.__plotSiteJobs()).map((kept) => (kept.document ?? kept).project)[0];
      localStorage.setItem(`plot.excel-link:${job.id}`, JSON.stringify({ driveId: "d", itemId: "i", eTag: "1", name: "Sample School Schedules.xlsx", webUrl: "https://example.sharepoint.com/a.xlsx" }));
    });
    await page.reload();
    await page.waitForSelector("html[data-booted]", { state: "attached" });
    await sleep(1500);
    if (name === "web" && signedIn && !light) {
      // A job shared from here, its tab shut again: the copy that can go.
      try {
        await page.locator('.landing-row-title:has-text("Sample School")').first().dblclick();
        await page.waitForSelector(".app.has-project");
        await sleep(1500);
        await page.locator('[data-head-menu="share"]').click();
        await page.locator("#head-menu-share .menu-item", { hasText: "Invite people" }).first().click();
        await page.locator("[role=dialog]:visible").getByText("Not shared").last().click();
        await page.locator("[role=option]:visible", { hasText: "Hill School" }).first().click();
        await page.locator("[role=dialog]:visible button", { hasText: /^Save$/ }).click();
        await sleep(3000);
        await w.calm();
        await openSettings(page);
        await page.getByRole("tab", { name: "Sync" }).click();
        await sleep(700);
        await shot(page, `${tag}-over-a-job-sync`);
        await w.calm();
        await page.locator('[aria-label^="Close Sample School"]').first().click({ timeout: 3000 });
        await sleep(1500);
      } catch (error) { console.log(`NOTE|${tag}|share ${error.message.split("\n")[0]}`); await page.reload(); await sleep(2000); }
    }
    await openSettings(page);
    const every = ["web", "phone"].includes(name) && !light;
    for (const tab of await page.locator("[data-settings-window]").getByRole("tab").all()) {
      const label = (await tab.innerText()).trim().replace(/\s+/g, " ");
      if (!every && !/General|security|Connected|Sync/.test(label)) continue;
      await tab.click();
      await sleep(900);
      console.log(`MEASURE|${tag}|${label}|${JSON.stringify(await measure(page))}`);
      await shot(page, `${tag}-${label.toLowerCase().replace(/\W+/g, "-")}`);
      if (/security/.test(label) && signedIn) {
        await page.locator('[data-settings-act="change-password"]').click({ timeout: 3000 }).catch((error) => console.log(`NOTE|${tag}|${error.message.split("\n")[0]}`));
        await page.keyboard.type("old one");
        await sleep(300);
        if (every) await shot(page, `${tag}-password-form`);
        console.log(`MEASURE|${tag}|password|${JSON.stringify(await measure(page))}`);
        await page.locator('[data-settings-act="cancel-password"]').click({ timeout: 3000 }).catch(() => {});
      }
    }
    if (name === "web" && signedIn) {
      const now = () => page.evaluate(() => document.querySelector("[data-settings-tab][aria-selected=true]").innerText + "|" + (document.activeElement?.dataset.settingsTab ?? "none"));
      await page.getByRole("tab", { name: "General" }).click();
      const seen = [];
      for (const key of ["ArrowDown", "End", "ArrowDown", "ArrowUp", "Home"]) { await page.keyboard.press(key); seen.push(`${key}:${await now()}`); }
      await page.getByRole("tab", { name: "Sync" }).click();
      const removable = await page.locator("[data-sync-remove]").count();
      if (removable) { await page.locator("[data-sync-remove]").first().click(); await sleep(1500); }
      seen.push(`removable ${removable} then ${await page.locator("[data-sync-remove]").count()}`);
      await page.locator("[data-sync-unlink]").first().click();
      await sleep(300);
      seen.push(`workbooks left ${await page.locator("[data-sync-unlink]").count()}`);
      await page.getByRole("tab", { name: "security" }).click();
      await sleep(600);
      await page.locator('[data-settings-act="sign-out-others"]').click();
      await sleep(500);
      await shot(page, `${tag}-sign-out-others`);
      await page.locator("[role=dialog]:visible, [role=alertdialog]:visible").getByRole("button", { name: "Sign out others" }).last().click();
      await sleep(900);
      seen.push(`said ${await page.locator('[data-settings-pane="security"] .settings-note').innerText().catch(() => "nothing")}`, `calls ${server.calls.filter((call) => /logout/.test(call))}`);
      await page.locator('[data-settings-act="security-companies"]').click();
      seen.push(await now());
      console.log(`DID|${tag}|${seen.join(" ; ")}`);
    }
    console.log(`ERRORS|${tag}|${w.errors.slice(0, 5).join(" ; ")}`);
  } catch (error) {
    console.log(`BROKE|${tag}|${error.message.split("\n").slice(0, 3).join(" ")}`);
    await shot(page, `${tag}-broke`).catch(() => {});
  }
  await w.shut();
};
const all = [["web"], ["web", true], ["phone"], ["phone", true], ["phone", false, false], ["web", true, false], ["small"], ["side"], ["tablet", true]];
await Promise.all([0, 1, 2].map(async (lane) => { for (const one of all.filter((_, at) => at % 3 === lane)) await run(...one); }));
await b.shut();
