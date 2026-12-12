// The camera's pin, in scripts/handles-v2-look.mjs: it starts on the lens, snaps to
// "Center of group" and back to "Center of circle", is saved in the job, and the
// camera turns about it.
import { readJob, toScreen, waitForJob } from "./match-lines-kit.mjs";

const near = (a, b, d) => Math.abs(a - b) <= d;
const mid = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

async function glide(page, from, to, opts = {}) {
  for (const key of opts.keys ?? []) await page.keyboard.down(key);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i += 1) {
    const t = i / 12;
    if (opts.about) {
      const a0 = Math.atan2(from.y - opts.about.y, from.x - opts.about.x);
      const r = Math.hypot(from.x - opts.about.x, from.y - opts.about.y);
      const a = a0 + ((opts.turn * Math.PI) / 180) * t;
      await page.mouse.move(opts.about.x + r * Math.cos(a), opts.about.y + r * Math.sin(a));
    } else await page.mouse.move(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
  }
  if (opts.beforeUp) await opts.beforeUp();
  await page.mouse.up();
  for (const key of opts.keys ?? []) await page.keyboard.up(key);
  await page.waitForTimeout(500);
}

/** The camera's symbol on screen: its square, the lens (17.5 of 24 down) and the middle. */
async function camera(page) {
  const b = await page.locator("[data-desk] .device-mark .figure-svg").first().boundingBox();
  const size = Math.min(b.width, b.height);
  const x0 = b.x + (b.width - size) / 2;
  const y0 = b.y + (b.height - size) / 2;
  return { box: b, lens: { x: x0 + size / 2, y: y0 + (size * 17.5) / 24 }, middle: { x: x0 + size / 2, y: y0 + size / 2 }, size };
}
const pinAt = async (page) => mid(await page.locator("[data-desk] .handle-pin").first().boundingBox());
/** Visio: rest on the rotate handle and the pin shows (pin-show.ts). */
async function showPin(page) {
  const rot = mid(await page.locator("[data-desk] .handle-rotate").first().boundingBox());
  await page.mouse.move(rot.x, rot.y);
  await page.waitForTimeout(250);
}
const label = (page) => page.evaluate(() => document.querySelector("[data-pin-snap]")?.getAttribute("data-pin-snap") ?? "");

export async function run({ page, shot, check, wait, file, open }) {
  await page.keyboard.press("Escape");
  await page.evaluate(() => document.querySelector('[data-zoom-choice="fit-sheet"]')?.click());
  await wait(500);
  const enter = async () => {
    // Zoom the Sheet in on the camera first: Viewport mode freezes the Sheet's camera.
    for (let i = 0; i < 30; i += 1) {
      const c = await camera(page);
      if (c.size >= 60) break;
      await page.mouse.move(c.middle.x, c.middle.y);
      await page.keyboard.down("Control");
      await page.mouse.wheel(0, -100);
      await page.keyboard.up("Control");
      await wait(150);
    }
    await wait(400);
    const near0 = (await camera(page)).middle;
    await page.mouse.dblclick(near0.x + 200, near0.y + 120);
    await wait(700);
    // Then the plan, so its symbol is about 90 px across.
    for (let i = 0; i < 30; i += 1) {
      const c = await camera(page);
      if (c.size >= 90) break;
      await page.mouse.move(c.middle.x, c.middle.y);
      await page.keyboard.down("Control");
      await page.mouse.wheel(0, -100);
      await page.keyboard.up("Control");
      await wait(150);
    }
    await wait(400);
    const c = await camera(page);
    await page.mouse.click(c.middle.x, c.middle.y - c.size * 0.25);
    await wait(500);
    return c;
  };
  let c = await enter();
  const around = () => ({ x: Math.round(c.middle.x - 170), y: Math.round(c.middle.y - 210), width: 340, height: 360 });
  let pin = await pinAt(page);
  check(near(pin.x, c.lens.x, 3) && near(pin.y, c.lens.y, 3), `a picked camera shows its pin on the lens, the center of its circle (pin ${pin.x.toFixed(0)},${pin.y.toFixed(0)}; lens ${c.lens.x.toFixed(0)},${c.lens.y.toFixed(0)})`);
  await shot("camera-pin-on-lens", around());
  // Visio's Pin Pos for the camera: it sits on its Block's own pin (the lens) until moved.
  const pos = await page.evaluate(() => document.querySelector("[data-pp-pin]")?.value ?? "(none)");
  check(pos === "Block's pin", `the panel's Pin Pos reads "Block's pin" for the lens (${pos})`);
  // Pin Pos sits with Rotation under More, "Position on the plan".
  await page.click('[data-rail-more="device"]');
  await wait(300);
  await page.selectOption("[data-pp-pin]", "Center-Center");
  let viaPanel = await waitForJob(file, (j) => Boolean(j.devices[0].pin));
  check(near(viaPanel.devices[0].pin?.fx ?? 0, 0.5, 0.001) && near(viaPanel.devices[0].pin?.fy ?? 0, 0.5, 0.001), `Pin Pos Center-Center saves the camera's pin in the middle (${JSON.stringify(viaPanel.devices[0].pin)})`);
  if (!(await page.locator("[data-pp-pin]").isVisible())) {
    await page.click('[data-rail-more="device"]');
    await wait(300);
  }
  await page.selectOption("[data-pp-pin]", "Block's pin");
  viaPanel = await waitForJob(file, (j) => !j.devices[0].pin);
  check(!viaPanel.devices[0].pin, "Pin Pos Block's pin puts it back on the lens");
  await page.keyboard.press("Escape");
  await wait(300);
  c = await camera(page);
  await page.mouse.click(c.middle.x, c.middle.y - c.size * 0.25);
  await wait(400);
  pin = await pinAt(page);

  // Drag the pin up near the middle: it snaps to the whole symbol's center and says so.
  let said = "";
  await showPin(page);
  await glide(page, pin, { x: c.middle.x + 4, y: c.middle.y - 3 }, { beforeUp: async () => { said = await label(page); await shot("pin-snaps-center-of-group", around()); } });
  check(said === "Center of group", `near the middle the pin snaps and says "${said}"`);
  let job = await waitForJob(file, (j) => Boolean(j.devices[0].pin));
  check(near(job.devices[0].pin?.fx ?? 0, 0.5, 0.001) && near(job.devices[0].pin?.fy ?? 0, 0.5, 0.001), `the pin is saved on the camera (${JSON.stringify(job.devices[0].pin)})`);
  await page.keyboard.press("Control+z");
  job = await waitForJob(file, (j) => !j.devices[0].pin);
  check(!job.devices[0].pin, "Undo puts the pin back on the lens");
  await page.keyboard.press("Control+Shift+z");
  job = await waitForJob(file, (j) => Boolean(j.devices[0].pin));
  check(Boolean(job.devices[0].pin), "Redo moves it to the middle again");

  // Reload: the pin is still in the middle.
  await open();
  c = await enter();
  pin = await pinAt(page);
  check(near(pin.x, c.middle.x, 3) && near(pin.y, c.middle.y, 3), "after a reload the pin is still where he left it");

  // Drag it back near the lens: "Center of circle", Visio's snap to the center of a shape.
  await showPin(page);
  await glide(page, pin, { x: c.lens.x - 5, y: c.lens.y + 4 }, { beforeUp: async () => { said = await label(page); await shot("pin-snaps-center-of-circle", around()); } });
  check(said === "Center of circle", `near the lens the pin snaps and says "${said}"`);
  job = await waitForJob(file, (j) => !j.devices[0].pin);
  check(!job.devices[0].pin, "back on the lens, the camera follows its Block's pin again");

  // Shift-turn a quarter: the camera swings about its lens, and the lens stays put.
  await page.mouse.click(c.middle.x, c.middle.y - c.size * 0.25);
  await wait(400);
  const rot = mid(await page.locator(".handle-rotate").first().boundingBox());
  const lensBefore = (await camera(page)).lens;
  await glide(page, rot, null, { about: lensBefore, turn: 90, keys: ["Shift"] });
  job = await waitForJob(file, (j) => Boolean(j.devices[0].rotationDeg));
  const deg = job.devices[0].rotationDeg ?? 0;
  pin = await pinAt(page);
  check(near(deg, 90, 0.5), `Shift turns it a quarter (${deg}°)`);
  check(near(pin.x, lensBefore.x, 3) && near(pin.y, lensBefore.y, 3), `the lens stays where it was while the cone swings round it (pin ${pin.x.toFixed(0)},${pin.y.toFixed(0)}; lens was ${lensBefore.x.toFixed(0)},${lensBefore.y.toFixed(0)})`);
  await shot("camera-turned-about-lens", around());
  await page.keyboard.press("Control+z");
  await waitForJob(file, (j) => !j.devices[0].rotationDeg);
  void readJob;
}
