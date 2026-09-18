// Pass 2 — design system, discoverability, states, contrast at 1440x900.
import { open, newJob, addSheet, log, SHOTS, clickFirst } from "./p-lib.mjs";

const { browser, page, errors } = await open(1440, 900);
page.on("response", (r) => {
  if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
});
await newJob(page);
await addSheet(page, "B");

const visibleOnly = `
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const c = getComputedStyle(el);
    if (c.visibility === "hidden" || c.opacity === "0") return false;
    return !el.closest("[hidden]");
  };`;

log(
  "mutedVisibleValues",
  await page.evaluate(`(() => {${visibleOnly}
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      if (el.closest(".paper") || el.children.length) continue;
      const t = el.textContent?.trim();
      if (!t || !shown(el)) continue;
      const c = getComputedStyle(el);
      if (c.color.replace(/\\s/g, "") === "rgb(92,99,110)")
        out.push({ t: t.slice(0, 44), cls: [...el.classList].join("."), size: c.fontSize });
    }
    return out;
  })()`),
);

log(
  "oddSizes",
  await page.evaluate(`(() => {${visibleOnly}
    const ok = new Set(["11px", "12px", "13px", "15px"]);
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      if (el.closest(".paper") || el.children.length) continue;
      if (!el.textContent?.trim()) continue;
      const c = getComputedStyle(el);
      if (!ok.has(c.fontSize))
        out.push({ t: el.textContent.trim().slice(0, 30), cls: [...el.classList].join("."), size: c.fontSize, shown: shown(el) });
    }
    return out;
  })()`),
);

// Tool bar inventory: can you tell what each control does without hovering?
log(
  "toolbar",
  await page.evaluate(`(() => {${visibleOnly}
    const bar = document.querySelector("[data-region='tool-bar']");
    return [...bar.querySelectorAll("button")].filter(shown).map((b) => {
      const r = b.getBoundingClientRect();
      return {
        label: (b.getAttribute("aria-label") || "").trim(),
        title: (b.getAttribute("title") || "").trim(),
        text: (b.textContent || "").trim().slice(0, 20),
        w: +r.width.toFixed(1), h: +r.height.toFixed(1),
        dis: b.disabled,
        svg: b.querySelector("svg") ? 1 : 0,
      };
    });
  })()`),
);

log(
  "statusStrip",
  await page.evaluate(() => {
    const s = document.querySelector("[data-region='status-strip']");
    return { text: s?.innerText.replace(/\n/g, " | "), buttons: [...s.querySelectorAll("button")].map((b) => b.innerText.trim()) };
  }),
);

log(
  "rightRail",
  await page.evaluate(() => {
    const r = document.querySelector("[data-region='right-rail']");
    return r?.innerText.split("\n").filter(Boolean).slice(0, 30);
  }),
);

log(
  "leftRailFoot",
  await page.evaluate(() => {
    const f = document.querySelector(".rail-foot");
    if (!f) return "no .rail-foot";
    const r = f.getBoundingClientRect();
    return { text: f.innerText.replace(/\n/g, " | ").slice(0, 120), h: +r.height.toFixed(1), hidden: f.hasAttribute("hidden") };
  }),
);

// Focus ring on chrome and over the desk
const focusRing = async (sel) => {
  await page.locator(sel).first().focus().catch(() => {});
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  return page.evaluate(() => {
    const el = document.activeElement;
    const c = getComputedStyle(el);
    return {
      el: `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`,
      outline: `${c.outlineWidth} ${c.outlineStyle} ${c.outlineColor}`,
      offset: c.outlineOffset,
      shadow: c.boxShadow,
    };
  });
};
log("focusIssue", await focusRing("[data-region='title-bar'] button"));
log("focusTool", await focusRing("[data-region='tool-bar'] button"));

// Disabled controls: is there a tooltip that says why?
log(
  "disabled",
  await page.evaluate(`(() => {${visibleOnly}
    return [...document.querySelectorAll("button")]
      .filter((b) => shown(b) && (b.disabled || b.getAttribute("aria-disabled") === "true"))
      .map((b) => {
        const c = getComputedStyle(b);
        return {
          label: (b.getAttribute("aria-label") || b.textContent || "").trim().slice(0, 30),
          title: (b.getAttribute("title") || "").slice(0, 90),
          op: c.opacity, cursor: c.cursor, bg: c.backgroundColor, color: c.color,
        };
      });
  })()`),
);

// Read-only fields
log(
  "readonly",
  await page.evaluate(`(() => {${visibleOnly}
    return [...document.querySelectorAll("input,textarea")]
      .filter((i) => shown(i) && (i.readOnly || i.disabled))
      .map((i) => ({ name: i.name || i.id || i.getAttribute("data-field") || "?", title: (i.getAttribute("title") || "").slice(0, 80), cursor: getComputedStyle(i).cursor, bg: getComputedStyle(i).backgroundColor }));
  })()`),
);

// Hover / active distinguishable on a tool button
const tb = page.locator("[data-desk-tool='rectangle']").first();
const before = await tb.evaluate((e) => getComputedStyle(e).backgroundColor);
await tb.hover();
await page.waitForTimeout(200);
const hover = await tb.evaluate((e) => getComputedStyle(e).backgroundColor);
await clickFirst(page, "[data-desk-tool='rectangle']");
const armed = await tb.evaluate((e) => {
  const c = getComputedStyle(e);
  return { bg: c.backgroundColor, border: c.borderBottom, color: c.color };
});
log("toolStates", { rest: before, hover, armed });
log(
  "armedCount",
  await page.evaluate(() => ({
    armed: [...document.querySelectorAll("[data-region='tool-bar'] button")].filter(
      (b) => b.getAttribute("aria-pressed") === "true" || b.classList.contains("is-armed") || b.dataset.armed === "true",
    ).length,
    statusTool: document.querySelector("[data-region='status-strip']")?.innerText.replace(/\n/g, " | "),
  })),
);

// Contrast of every visible text pair
log(
  "contrast",
  await page.evaluate(`(() => {${visibleOnly}
    const lum = (rgb) => {
      const [r, g, b] = rgb.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const parse = (s) => (s.match(/[\\d.]+/g) || []).slice(0, 3).map(Number);
    const bgOf = (el) => {
      let n = el;
      while (n) {
        const c = getComputedStyle(n).backgroundColor;
        if (c && c !== "rgba(0, 0, 0, 0)" && c !== "transparent") return parse(c);
        n = n.parentElement;
      }
      return [255, 255, 255];
    };
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      if (el.closest(".paper") || el.children.length) continue;
      const t = el.textContent?.trim();
      if (!t || !shown(el)) continue;
      const c = getComputedStyle(el);
      const fg = parse(c.color);
      const bg = bgOf(el);
      const l1 = lum(fg), l2 = lum(bg);
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      if (ratio < 4.5) out.push({ t: t.slice(0, 34), cls: [...el.classList].join("."), size: c.fontSize, fg: c.color, bg: \`rgb(\${bg})\`, ratio: +ratio.toFixed(2) });
    }
    return out;
  })()`),
);

log("errors", errors);
await browser.close();
