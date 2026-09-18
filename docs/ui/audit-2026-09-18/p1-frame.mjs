// Pass 1 — acceptance checklist items 1-9 and 43 at 1440x900.
import { open, newJob, addSheet, box, camera, log, SHOTS } from "./p-lib.mjs";

const { browser, page, errors } = await open(1440, 900);
await newJob(page);
await addSheet(page, "B");

log("camera", await camera(page));
log(
  "docScroll",
  await page.evaluate(() => {
    const h = document.documentElement;
    const b = document.body;
    return {
      htmlOverflow: getComputedStyle(h).overflow,
      bodyOverflow: getComputedStyle(b).overflow,
      htmlSW: h.scrollWidth,
      htmlCW: h.clientWidth,
      htmlSH: h.scrollHeight,
      htmlCH: h.clientHeight,
      bodySW: b.scrollWidth,
      bodyCW: b.clientWidth,
    };
  }),
);

// item 2 — measured frame
const regions = {};
for (const [k, sel] of Object.entries({
  titlebar: "[data-region='title-bar']",
  toolbar: "[data-region='tool-bar']",
  leftRail: "[data-region='left-rail']",
  rightRail: "[data-region='right-rail']",
  status: "[data-region='status-strip']",
  desk: ".desk",
  paper: ".paper",
})) {
  regions[k] = await box(page, sel);
}
log("regions", regions);

// item 1 — every scrollable element
log(
  "scrollers",
  await page.evaluate(() =>
    [...document.querySelectorAll("*")]
      .filter((el) => {
        const c = getComputedStyle(el);
        return /auto|scroll/.test(c.overflow + c.overflowX + c.overflowY);
      })
      .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`)
      .slice(0, 40),
  ),
);

// item 3 — fixed/absolute elements intersecting the paper
log(
  "overPaper",
  await page.evaluate(() => {
    const paper = document.querySelector(".paper");
    if (!paper) return "no paper";
    const p = paper.getBoundingClientRect();
    const hit = [];
    for (const el of document.querySelectorAll("*")) {
      const c = getComputedStyle(el);
      if (c.position !== "fixed" && c.position !== "absolute") continue;
      if (paper.contains(el) || el.contains(paper)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (c.visibility === "hidden" || c.display === "none" || c.opacity === "0") continue;
      const ix = Math.min(p.right, r.right) - Math.max(p.left, r.left);
      const iy = Math.min(p.bottom, r.bottom) - Math.max(p.top, r.top);
      if (ix > 0.5 && iy > 0.5)
        hit.push({
          el: `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`,
          pos: c.position,
          z: c.zIndex,
          area: Math.round(ix * iy),
          pe: c.pointerEvents,
        });
    }
    return hit;
  }),
);

// item 4 — "More"
log(
  "moreNames",
  await page.evaluate(() =>
    [...document.querySelectorAll("button,[role=button],a")]
      .map((el) => (el.getAttribute("aria-label") || el.textContent || "").trim())
      .filter((t) => /^more/i.test(t)),
  ),
);

// item 5 — region words
log(
  "regionWords",
  await page.evaluate(() => {
    const t = document.body.innerText;
    return Object.fromEntries(
      ["Stencil", "Layers", "Notes", "Schedules", "Sheet", "Viewport", "Title block", "Unplaced", "Selection"].map(
        (w) => [w, t.includes(w)],
      ),
    );
  }),
);

// item 6 — filled accent buttons
log(
  "accentFilled",
  await page.evaluate(() => {
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
    const norm = (s) => s.replace(/\s/g, "").toLowerCase();
    const want = new Set(["rgb(31,108,168)", norm(accent)]);
    return [...document.querySelectorAll("button,[role=button]")]
      .filter((el) => want.has(norm(getComputedStyle(el).backgroundColor)))
      .map((el) => (el.textContent || el.getAttribute("aria-label") || "?").trim());
  }),
);

// items 7, 8 — gradients, backdrop-filter, radius
log(
  "bans",
  await page.evaluate(() => {
    const grad = [];
    const bd = [];
    const rad = [];
    for (const el of document.querySelectorAll("*")) {
      const c = getComputedStyle(el);
      if (/gradient/.test(c.backgroundImage)) grad.push(el.className || el.tagName);
      if (c.backdropFilter && c.backdropFilter !== "none") bd.push(el.className || el.tagName);
      const r = Math.max(
        ...["borderTopLeftRadius", "borderTopRightRadius", "borderBottomLeftRadius", "borderBottomRightRadius"].map(
          (k) => Number.parseFloat(c[k]) || 0,
        ),
      );
      if (r > 6 && !el.closest(".paper") && r < 900)
        rad.push({ el: `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`, r });
    }
    return { grad, bd, rad: rad.slice(0, 25) };
  }),
);

// item 9 — bordered box inside a bordered box with the same background
log(
  "cardsInCards",
  await page.evaluate(() => {
    const out = [];
    const bordered = (c) => Number.parseFloat(c.borderTopWidth) > 0 || Number.parseFloat(c.borderLeftWidth) > 0;
    for (const rail of document.querySelectorAll(".rail")) {
      for (const el of rail.querySelectorAll("*")) {
        const c = getComputedStyle(el);
        if (!bordered(c)) continue;
        const p = el.parentElement;
        if (!p) continue;
        const pc = getComputedStyle(p);
        if (bordered(pc) && pc.backgroundColor === c.backgroundColor)
          out.push(`${el.tagName.toLowerCase()}.${[...el.classList].join(".")} in .${[...p.classList].join(".")}`);
      }
    }
    return out.slice(0, 20);
  }),
);

// type sizes and families in the chrome
log(
  "typeScale",
  await page.evaluate(() => {
    const sizes = {};
    const fams = new Set();
    for (const el of document.querySelectorAll("body *")) {
      if (el.closest(".paper")) continue;
      if (!el.textContent?.trim() || el.children.length) continue;
      const c = getComputedStyle(el);
      sizes[c.fontSize] = (sizes[c.fontSize] || 0) + 1;
      fams.add(c.fontFamily.split(",")[0].replace(/"/g, ""));
    }
    return { sizes, fams: [...fams] };
  }),
);

// muted ink used as a value?
log(
  "mutedText",
  await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      if (el.closest(".paper") || el.children.length) continue;
      const t = el.textContent?.trim();
      if (!t) continue;
      const c = getComputedStyle(el);
      if (c.color.replace(/\s/g, "") === "rgb(92,99,110)")
        out.push({ t: t.slice(0, 40), cls: [...el.classList].join("."), size: c.fontSize });
    }
    return out.slice(0, 40);
  }),
);

log("pageErrors", errors);
await page.screenshot({ path: `${SHOTS}/01-desk-1440.png` });
await browser.close();
