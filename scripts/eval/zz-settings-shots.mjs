// TEMPORARY (KAL-1088): pictures of Settings, read back from the job's log.
import { bench, sleep } from "./kit.mjs";
import { ANN, session, standIn } from "./server.mjs";

const b = await bench("dist-site");
const shot = async (page, name) => {
  const data = (await page.screenshot({ type: "jpeg", quality: 62 })).toString("base64");
  const parts = Math.ceil(data.length / 30_000);
  for (let i = 0; i < parts; i += 1) console.log(`SHOT|${name}|${i}|${parts}|${data.slice(i * 30_000, (i + 1) * 30_000)}`);
};
const SIZES = { web: [1280, 800], phone: [390, 844, true], small: [320, 568, true], side: [667, 375, true], tablet: [820, 1180, "touch"] };
const ALL = ["account", "security", "notifications", "plan", "general", "annotations", "media", "connected-services", "sync", "company", "privacy", "help"];
const ago = (days) => new Date(Date.now() - days * 864e5).toISOString();
const BEN = "22222222-2222-4222-8222-222222222222", CAM = "33333333-3333-4333-8333-333333333333";
const COMPANY = { id: "o1", name: "Hill Electric", my_role: "owner", seat_limit: 10, seats_used: 4, member_count: 3, storage_used_bytes: 7.4e9, storage_limit_bytes: 5e10, billing_status: "active" };
const ANSWERS = {
  get_my_organization: COMPANY,
  list_organization_members: [
    { user_id: ANN.id, email: ANN.email, full_name: ANN.name, role: "owner", last_sign_in_at: ago(0), storage_bytes: 4.1e9 },
    { user_id: BEN, email: "ben.okafor@example.test", full_name: "Ben Okafor", role: "admin", last_sign_in_at: ago(1), storage_bytes: 2.9e9 },
    { user_id: CAM, email: "camila.rodriguez-fernandez@example.test", full_name: "Camila Rodriguez-Fernandez", role: "member", last_sign_in_at: ago(6), storage_bytes: 4e8 },
  ],
  my_organization_invites: [],
  list_connected_agent_links: [
    { id: "a1", agent_name: "Claude", scopes: ["read", "write"], allowed_apps: ["survey", "walkthru", "plot"], last_used_at: ago(1) },
    { id: "a2", agent_name: "ChatGPT", scopes: ["read"], allowed_apps: ["survey"], last_used_at: null },
  ],
  holds_suite_plan: true,
};
const INVITES = [{ id: "i1", email: "dana@example.test", role: "member", created_at: ago(2), expires_at: ago(-12) }];
const LOG = [["document.edited", "Level 2.pdf"], ["member.invited", "dana@example.test", { role: "member" }], ["project.created", "Hill School"], ["member.joined", "camila.rodriguez-fernandez@example.test"]]
  .map(([action, target_label, details = {}], at) => ({ id: 90 - at, actor_email: at % 2 ? ANN.email : "ben.okafor@example.test", action, target_label, details, created_at: ago(at) }));
const ACCOUNT = { identities: [{ provider: "email", identity_id: "e", identity_data: {} }, { provider: "google", identity_id: "g", identity_data: { email: "ann.test@gmail.example" } }], factors: [] };

/** What lies outside its box, or the screen. */
const measure = (page) => page.evaluate(() => {
  const win = document.querySelector("[data-settings-window]"), page1 = win.querySelector(".kvset-page"), list = win.querySelector(".kvset-list");
  const seen = (one) => one.getClientRects().length > 0;
  return {
    listScrolls: seen(list) && list.scrollHeight > list.clientHeight + 1,
    wide: page1.scrollWidth - page1.clientWidth,
    spill: [...win.querySelectorAll("*")].filter((one) => seen(one) && !one.closest("[inert]") && one.getBoundingClientRect().right > innerWidth + 1).slice(0, 5).map((one) => String(one.className?.baseVal ?? one.className)),
    small: [...page1.querySelectorAll("button, a, select, input")].filter((one) => seen(one) && matchMedia("(pointer: coarse)").matches && one.getBoundingClientRect().height < 28).map((one) => `${one.className} ${Math.round(one.getBoundingClientRect().height)}`).slice(0, 5),
    unnamed: [...page1.querySelectorAll("button, a")].filter((one) => !(one.getAttribute("aria-label") || one.getAttribute("aria-labelledby") || one.textContent.trim())).length,
  };
});
const openSettings = async (page) => {
  await page.locator("[data-home-profile-chip]:visible").first().click();
  await sleep(300);
  await page.locator("[role=menu]:visible").getByText(/^Settings/).first().click();
  await page.locator("[data-settings-window]").waitFor({ state: "visible" });
  await sleep(700);
};
const run = async (name, light, signedIn = true) => {
  const [width, height, finger] = SIZES[name];
  const w = await b.window({ width, height, light, ...(finger === true ? { tablet: true, screen: { width, height } } : finger ? { touch: true } : {}) });
  const { page } = w, tag = `${name}-${light ? "light" : "dark"}${signedIn ? "" : "-out"}`;
  let company = true, fails = false;
  try {
    const server = await standIn(w.context);
    await w.context.route(/supabase\.co\/(auth\/v1\/(user|settings|passkeys)|rest\/v1\/(rpc\/|organization_)|functions\/v1\/sheet-sync)/, (route) => {
      if (route.request().method() === "OPTIONS") return route.fallback();
      const say = (body, status = 200) => route.fulfill({ status, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "content-type": "application/json" }, body: JSON.stringify(body) });
      const path = new URL(route.request().url()).pathname, last = path.split("/").pop();
      if (path.includes("/auth/")) return say(last === "user" ? { ...session().user, ...ACCOUNT } : last === "settings" ? { passkeys_enabled: true, external: {} } : [{ id: "1", friendly_name: "iPhone" }, { id: "2", friendly_name: "Windows Hello" }]);
      if (last === "sheet-sync") return say({ microsoft: { connected: false, email: null }, google: { connected: true, email: "ann.test@gmail.example" } });
      if (fails && /organization/.test(last)) return say({ message: "Failed" }, 500);
      if (last === "get_my_organization" && !company) return say(null);
      if (last in ANSWERS) return say(ANSWERS[last]);
      if (last === "organization_invites") return say(INVITES);
      if (last === "organization_activity") return say(LOG);
      return route.fallback();
    });
    await w.home();
    if (signedIn) await server.signIn(page);
    await page.goto(b.start);
    await page.waitForSelector("html[data-booted]", { state: "attached" });
    await page.evaluate(() => {
      const job = Object.values(globalThis.__plotSiteJobs()).map((kept) => (kept.document ?? kept).project)[0];
      localStorage.setItem(`plot.excel-link:${job.id}`, JSON.stringify({ driveId: "d", itemId: "i", eTag: "1", name: "Sample School Schedules.xlsx", webUrl: "https://example.sharepoint.com/a.xlsx" }));
    });
    await sleep(1500);
    await openSettings(page);
    await shot(page, `${tag}-00-open`);
    const phone = ["phone", "small", "side"].includes(name), full = ["web", "phone"].includes(name);
    const settings = page.locator("[data-settings-window]");
    const open = async (id) => {
      const back = settings.getByRole("button", { name: "Back to all settings" });
      if (phone && await back.isVisible()) { await back.click(); await sleep(450); }
      await settings.locator(`.kvset-item[data-section="${id}"]`).click();
      await sleep(1100);
    };
    const there = await settings.locator(".kvset-item").evaluateAll((all) => all.map((one) => one.dataset.section));
    console.log(`SECTIONS|${tag}|${there.join(",")}`);
    const wanted = there.filter((id) => (full && !light) || ["security", "annotations", "connected-services", "company"].includes(id));
    for (const id of wanted) {
      await open(id);
      const at = String(ALL.indexOf(id) + 1).padStart(2, "0");
      console.log(`MEASURE|${tag}|${id}|${JSON.stringify(await measure(page))}`);
      await shot(page, `${tag}-${at}-${id}`);
      const scroll = settings.locator(".kvset-scroll");
      if (full && !light && await scroll.evaluate((el) => el.scrollHeight - el.clientHeight) > 40) {
        await scroll.evaluate((el) => { el.scrollTop = el.scrollHeight; });
        await sleep(200);
        await shot(page, `${tag}-${at}-${id}-end`);
      }
    }
    if (signedIn && full && !light) {
      await open("account");
      await settings.locator('[data-settings-act="change-name"]').click();
      await sleep(300);
      await shot(page, `${tag}-01-account-name`);
      await settings.locator('[data-settings-act="cancel-name"]').click();
      await open("security");
      const change = settings.locator('[data-settings-act="change-password"]');
      if (await change.count()) {
        await change.click();
        await page.keyboard.type("old one");
        await sleep(300);
        await shot(page, `${tag}-02-security-password`);
        await settings.locator('[data-settings-act="cancel-password"]').click();
      }
      await settings.locator('[data-login="sign-in-google"]').click();
      await sleep(500);
      await shot(page, `${tag}-02-security-remove-google`);
      await page.keyboard.press("Escape");
      await sleep(400);
    }
    const find = settings.getByRole("combobox", { name: "Search settings" });
    if (phone && await settings.getByRole("button", { name: "Back to all settings" }).isVisible()) { await settings.getByRole("button", { name: "Back to all settings" }).click(); await sleep(450); }
    for (const words of ["link", "password", "emails are too much", "zebra"]) {
      await find.fill(words);
      await sleep(250);
      await shot(page, `${tag}-20-search-${words.replace(/\W+/g, "-")}`);
    }
    if (signedIn) {
      await find.fill("passkey");
      await find.press("Enter");
      await sleep(500);
      await shot(page, `${tag}-21-landed-passkey`);
    }
    if (signedIn && full && !light) {
      // Every setting the search knows is there to land on.
      const lost = [];
      for (const [words, id] of [["dark mode", "appearance"], ["hold to shape", "hold-to-shape"], ["minimap", "minimap"], ["claude", "agents"], ["excel", "sheets"], ["who did what", "company-activity"], ["delete account", "delete-account"], ["crash", "crash-reports"], ["saved tools", "saved-tools"], ["my plan", "plan-current"]]) {
        if (phone && await settings.getByRole("button", { name: "Back to all settings" }).isVisible()) { await settings.getByRole("button", { name: "Back to all settings" }).click(); await sleep(450); }
        await find.fill(words);
        await sleep(150);
        await settings.locator(`.kvset-found[data-found="${id}"]`).first().click({ timeout: 2000 }).catch(() => lost.push(`${words}: not found`));
        await sleep(600);
        if (!(await settings.locator(`.kvset-page [data-setting="${id}"].is-found`).count())) lost.push(`${id}: not lit`);
      }
      if (phone) { const back = settings.getByRole("button", { name: "Back to all settings" }); if (await back.isVisible()) { await back.click(); await sleep(450); } await settings.getByRole("button", { name: "Clear search" }).first().click().catch(() => {}); }
      // Switches and choices answer, and stay.
      await open("general");
      await settings.locator('[data-settings-choice="start"][data-value="last"]').click();
      await settings.locator('[data-settings-switch="minimap"]').click();
      const did = await page.evaluate(() => [localStorage.getItem("plot.start-at"), document.querySelector('[data-settings-switch="minimap"]').getAttribute("aria-checked"), document.activeElement.dataset.settingsSwitch]);
      console.log(`DID|${tag}|lost ${lost.join("; ") || "none"}|${did.join(",")}`);
      company = false;
      await open("help");
      await open("company");
      await shot(page, `${tag}-10-company-none`);
      await page.keyboard.press("Escape");
      await sleep(500);
      const shut = phone ? "on a page" : await page.locator("[data-settings-window]").count();
      console.log(`DID|${tag}|after Escape ${shut}`);
      fails = true;
      await page.goto(`${b.start}?settings=company`);
      await page.waitForSelector("html[data-booted]", { state: "attached" });
      await sleep(3500);
      await shot(page, `${tag}-10-company-failed`);
    }
    console.log(`ERRORS|${tag}|${w.errors.slice(0, 5).join(" ; ")}`);
  } catch (error) {
    console.log(`BROKE|${tag}|${error.message.split("\n").slice(0, 3).join(" ")}`);
    await shot(page, `${tag}-broke`).catch(() => {});
  }
  await w.shut();
};
const all = [["web", false], ["phone", false], ["web", true], ["phone", true], ["small", false], ["side", false], ["tablet", false], ["web", false, false], ["phone", false, false]];
await Promise.all([0, 1, 2].map(async (lane) => { for (const one of all.filter((_, at) => at % 3 === lane)) await run(...one); }));
await b.shut();
