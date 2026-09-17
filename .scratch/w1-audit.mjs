import { chromium } from "playwright";

const fails = [];
const notes = [];
const check = (item, name, ok, detail = "") => {
  const line = `${ok ? "PASS" : "FAIL"} ${item}. ${name}${detail ? ` — ${detail}` : ""}`;
  console.log(line);
  if (!ok) fails.push(`${item}. ${name}${detail ? ` — ${detail}` : ""}`);
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (error) => fails.push(`console: ${error.message}`));
await page.goto("http://127.0.0.1:5401/", { waitUntil: "domcontentloaded" });
await page.click("[data-empty-open]");
await page.waitForSelector("[data-open-path]");
await page.locator("[data-open-path]").first().click();
await page.waitForSelector("[data-app-frame]");
await page.waitForTimeout(700);

const m = await page.evaluate(() => {
  const box = (sel) => {
    const node = document.querySelector(sel);
    if (!node) return null;
    const r = node.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) };
  };
  const accentOf = (node) => getComputedStyle(node).backgroundColor;
  const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
  const toRgb = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
  };
  const accentRgb = toRgb(accent);
  const inSurface = (selector) =>
    [...document.querySelectorAll(`${selector} button`)].filter(
      (node) => node.getClientRects().length > 0 && accentOf(node) === accentRgb,
    ).length;
  const all = [...document.querySelectorAll("*")].filter((node) => node.getClientRects().length > 0);
  const gradients = all.filter((node) => getComputedStyle(node).backgroundImage.includes("gradient")).length;
  const filters = all.filter((node) => getComputedStyle(node).backdropFilter !== "none").length;
  // The paper is out of scope (§13), so items 8 and 9 look at the chrome only.
  const chromeOnly = (node) =>
    node.closest(".title-bar, .tool-bar, .rail, .status-strip, .phone-bottom, .phone-drawer, .popover, .dialog") !== null;
  const bigRadius = all
    .filter(chromeOnly)
    .filter((node) => node.closest(".scroll-rail, .scroll-thumb, .save-dot, .save-spin, .phone-grab") === null)
    .map((node) => ({ node, r: Math.max(...getComputedStyle(node).borderRadius.split(" ").map((v) => parseFloat(v) || 0)) }))
    .filter(({ r }) => r > 6)
    .map(({ node, r }) => `${node.tagName}.${node.className} ${r}px`);
  // A card is a box with all four edges painted. A single hairline is a divider,
  // and a transparent border is not an edge at all.
  const bordered = (node) => {
    const s = getComputedStyle(node);
    const sides = ["Top", "Right", "Bottom", "Left"];
    return sides.every((side) => {
      const colour = s[`border${side}Color`];
      return parseFloat(s[`border${side}Width`]) > 0 && colour !== "rgba(0, 0, 0, 0)" && colour !== "transparent";
    });
  };
  const cardsInCards = [...document.querySelectorAll(".rail *")]
    .filter((node) => node.getClientRects().length > 0 && bordered(node))
    .filter((node) => {
      const parent = node.parentElement;
      if (!parent || !bordered(parent)) return false;
      return getComputedStyle(parent).backgroundColor === getComputedStyle(node).backgroundColor;
    })
    .map((node) => `${node.tagName}.${node.className} in ${node.parentElement?.className}`);
  const named = (word) =>
    [...document.querySelectorAll("*")].some(
      (node) => (node.getAttribute("aria-label") ?? "").trim() === word || node.textContent?.trim() === word,
    );
  const vocabulary = ["Stencil", "Layers", "Notes", "Schedules", "Unplaced"].filter(
    (word) => !document.body.textContent?.includes(word),
  );
  const desk = box('[data-region="desk"]');
  return {
    html: getComputedStyle(document.documentElement).overflow,
    body: getComputedStyle(document.body).overflow,
    scrolls: [...document.querySelectorAll("*")]
      .filter((node) => {
        const s = getComputedStyle(node);
        return (s.overflowY === "auto" || s.overflowX === "auto") && node.getClientRects().length > 0;
      })
      .map((node) => `${node.tagName}.${node.className || "-"}`),
    title: box(".title-bar"),
    tools: box(".tool-bar"),
    status: box(".status-strip"),
    left: box('[data-region="left-rail"]'),
    right: box('[data-region="right-rail"]'),
    desk,
    accentChrome: inSurface("[data-app-frame]"),
    gradients,
    filters,
    bigRadius,
    cardsInCards,
    more: named("More"),
    vocabulary,
    tabsInMenu: document.querySelectorAll(".sheet-tab-strip [data-sheet-tab]").length,
    armed: [...document.querySelectorAll('.tool-bar [data-desk-tool][aria-pressed="true"]')].map((n) => n.dataset.deskTool),
    undo: document.querySelector("[data-history='undo']")?.disabled,
    redo: document.querySelector("[data-history='redo']")?.disabled,
    noReason: [...document.querySelectorAll("[disabled]")]
      // The proxies are a clipped 1px box with no pointer events: not controls.
      .filter((node) => node.closest(".chrome-proxies") === null)
      .filter((node) => node.getClientRects().length > 0 && (node.getAttribute("title") ?? "").length === 0)
      .map((node) => `${node.tagName}.${node.className || "-"} data=${JSON.stringify(node.dataset)} in ${node.parentElement?.className || "-"} text="${(node.textContent ?? "").trim().slice(0, 16)}"`),
    mutedValues: [...document.querySelectorAll("[data-status-set], .f-val, .val")]
      .filter((node) => getComputedStyle(node).color === "rgb(92, 99, 110)")
      .map((node) => node.className),
  };
});

check(1, "html and body do not scroll", m.html === "hidden" && m.body === "hidden", `${m.html} / ${m.body}`);
notes.push(`scrolling boxes: ${m.scrolls.join(", ")}`);
check(
  2,
  "the frame measures 44 / 48 / 28 and 248 / 288",
  m.title.h === 44 && m.tools.h === 48 && m.status.h === 28 && m.left.w === 248 && m.right.w === 288,
  `title ${m.title.h}, tools ${m.tools.h}, status ${m.status.h}, rails ${m.left.w}/${m.right.w}, desk ${m.desk.w}×${m.desk.h}`,
);
check(4, "nothing is called More", m.more === false);
check(5, "every region says its own name", m.vocabulary.length === 0, m.vocabulary.join(", "));
check(6, "the chrome has exactly one filled accent button", m.accentChrome === 1, `${m.accentChrome} found`);
check(7, "no gradient and no backdrop-filter", m.gradients === 0 && m.filters === 0, `${m.gradients} / ${m.filters}`);
check(8, "no radius over 6px outside a thumb", m.bigRadius.length === 0, m.bigRadius.join(", "));
check(9, "no card inside a card in a rail", m.cardsInCards.length === 0, m.cardsInCards.slice(0, 3).join(", "));
check(15, "Sheet tabs are tabs, not a menu", m.tabsInMenu > 0, `${m.tabsInMenu} tabs`);
check(23, "exactly one tool carries the active treatment", m.armed.length === 1, m.armed.join(", "));
check(30, "Undo and Redo are disabled on an empty stack", m.undo === true && m.redo === true);
check(41, "every disabled control says why", m.noReason.length === 0, m.noReason.slice(0, 3).join(", "));
check(43, "no value text is ink-muted", m.mutedValues.length === 0, m.mutedValues.slice(0, 3).join(", "));

// Item 24: every draw tool in at most two clicks, each named in its flyout.
const reach = await page.evaluate(() => {
  const tools = ["line", "arrow", "polyline", "arc", "rectangle", "circle", "polygon", "cloud", "pen", "freehand", "text", "callout"];
  return tools.filter((tool) => document.querySelector(`.tool-bar [data-desk-tool="${tool}"]`) === null);
});
check(24, "all twelve draw tools are in the tool bar", reach.length === 0, reach.join(", "));

// Item 40: the focus ring.
await page.keyboard.press("Tab");
const ring = await page.evaluate(() => {
  const node = document.activeElement;
  const s = getComputedStyle(node);
  return `${node?.tagName}.${node?.className} outline=${s.outlineWidth} ${s.outlineColor} offset=${s.outlineOffset}`;
});
check(40, "focus draws a ring", /outline=2px/.test(ring), ring);

// Item 10 and 11: the breakpoints.
for (const [item, width, left, right] of [
  [10, 1024, 248, 44],
  [11, 768, 44, 44],
]) {
  await page.setViewportSize({ width, height: 800 });
  await page.waitForTimeout(400);
  const rails = await page.evaluate(() => ({
    left: Math.round(document.querySelector('[data-region="left-rail"]').getBoundingClientRect().width),
    right: Math.round(document.querySelector('[data-region="right-rail"]').getBoundingClientRect().width),
    desk: Math.round(document.querySelector('[data-region="desk"]').getBoundingClientRect().width),
    paper: document.querySelector("[data-status-paper]")?.getClientRects().length ?? 0,
  }));
  check(item, `at ${width} the rails measure ${left} and ${right}`, rails.left === left && rails.right === right, `${rails.left}/${rails.right}, desk ${rails.desk}, paper text shown ${rails.paper}`);
}

// Item 11's drawer: 288px, a shadow, and Esc closes it.
await page.locator('[data-toggle-rail="right"] >> visible=true').first().click();
await page.waitForTimeout(300);
const drawer = await page.evaluate(() => {
  const node = document.querySelector(".rail-right");
  const s = getComputedStyle(node);
  return { w: Math.round(node.getBoundingClientRect().width), shadow: s.boxShadow !== "none", fixed: s.position };
});
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
const closed = await page.evaluate(() => document.querySelector("[data-app-frame]").classList.contains("is-right-closed"));
check(11, "the drawer is 288 wide, has a shadow and Esc closes it", drawer.w === 288 && drawer.shadow && closed, `${drawer.w}px shadow=${drawer.shadow} position=${drawer.fixed} closedByEsc=${closed}`);

// Item 12: the phone.
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(400);
const phone = await page.evaluate(() => {
  const bar = document.querySelector(".phone-bottom");
  const rails = ["left", "right"].map((side) => document.querySelector(`[data-region="${side}-rail"]`).getClientRects().length);
  const topBand = [...document.querySelectorAll(".title-bar, .tool-bar, .rail, .phone-bottom, .phone-drawer, .status-strip")]
    .filter((node) => node.getClientRects().length > 0)
    .map((node) => node.getBoundingClientRect())
    .filter((r) => r.top < 844 * 0.4 && r.bottom > 844 * 0.4);
  return { bar: Math.round(bar.getBoundingClientRect().height), rails, straddling: topBand.length };
});
check(12, "the phone has no rails and a 56px bottom bar", phone.bar === 56 && phone.rails[0] === 0 && phone.rails[1] === 0, `bar ${phone.bar}, rails ${phone.rails.join("/")}`);
check(12, "no chrome crosses into the top 40%", phone.straddling === 0, `${phone.straddling} elements`);

await browser.close();
console.log(`\n${notes.join("\n")}`);
console.log(fails.length === 0 ? "\nEvery measured item passes." : `\n${fails.length} failures:\n - ${fails.join("\n - ")}`);
process.exit(fails.length === 0 ? 0 : 1);
