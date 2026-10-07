// Control sweep 3's surfaces: sweep 2's gaps closed (a view drawn over
// Devices, every editable cell with a value its column takes, each question
// answered both ways), and what landed since (the Cable Schedule's Lengths
// pick, Drawing List attachments, a draft's Print this draft, a hand layout
// tied to a closet, Detach and Compare on front pages, a turned view).
import { addView, turnView } from "./turned-view-kit.mjs";
import { addSheet, COMMON_SKIP, openSchedule, openSheet } from "./control-sweep-sheets.mjs";
import { SET_CHECKS } from "./control-sweep-checks.mjs";
import { insideTurned, TURNED_GESTURES } from "./control-sweep-turned.mjs";

const RIGHT = ".region-right-rail";
const panel = (name, setup, extra = {}) => ({ name, where: "right panel", root: RIGHT, round: 3, pdf: true, skip: COMMON_SKIP, setup, ...extra });
const lock = async (page) => {
  await page.locator("[data-pc-lock]:visible").first().click();
  await page.waitForTimeout(700);
};

/** B01 with a view drawn around SW-1-01 and its neighbours, so layer boxes have Devices to hide. */
async function viewOverDevices(page) {
  await openSheet(page, "B1");
  await addView(page);
  // Pick the new view so its card shows.
  const frame = await page.locator("[data-enlarged-plan]").first().boundingBox();
  await page.mouse.click(frame.x + 4, frame.y + 4);
  await page.waitForTimeout(600);
}

// Every editable cell on the grid's first row (round 2 typed into the first eight).
const ROW = ".schedule-card .jss_worksheet tbody tr:first-child td[data-x]";
const card = (kind) => ({ name: `Schedule card: ${kind}, real values`, where: "schedule card", root: ".schedule-card", round: 3, pdf: true, extra: ROW, skip: ["jss_textarea", "sc-grid-sink"], setup: (page) => openSchedule(page, kind) });

const handWithGear = async (page) => {
  await addSheet(page, "handWall");
  for (const id of ["PLY", "RACK12"]) {
    await page.locator(`[data-gear-stencil] .gear-tile[data-gear-part='${JSON.stringify({ id })}']`).first().click();
    await page.waitForTimeout(500);
  }
  await page.keyboard.press("Escape");
  await page.mouse.click(5, 450);
  await page.waitForTimeout(400);
};

export const ROUND3_SURFACES = [
  // Gap 2: the view card on a view with Devices in it.
  // The view holds ACP-1-01, SW-1-01 and IC-1-01: their Layers are the boxes tried (a family's first three).
  { name: "View card over Devices", where: "desk", root: "[data-enlarged-card]", round: 3, pdf: true, skip: [...COMMON_SKIP, ...["cameras", "doors", "motions", "buttons"].map((l) => `data-viewport-layer=layer-${l}|`)], setup: viewOverDevices },
  { name: "View card, view turned 30°", where: "desk", root: "[data-enlarged-card]", round: 3, pdf: true, skip: COMMON_SKIP, setup: async (page) => {
    await openSheet(page, "B1");
    await addView(page);
    await turnView(page, 30);
    const frame = await page.locator("[data-enlarged-plan]").first().boundingBox();
    await page.mouse.click(frame.x + frame.width / 2, frame.y + 4);
    await page.waitForTimeout(600);
  } },
  { name: "Working inside a view turned 30°", where: "desk", round: 3, setup: insideTurned, checks: TURNED_GESTURES },
  // Gap 3: every editable cell, typed with a value its column takes.
  ...["camera", "door", "patching", "access", "cable", "av", "termination", "cableTypes"].map(card),
  // New since sweep 2, on their right panels.
  ...["A1", "A2", "A3", "G1", "G2", "G3", "G4", "G5", "G6", "B1"].map((id) => panel(`Right panel on ${id}`, (page) => openSheet(page, id))),
  panel("Right panel on a draft Sheet", async (page) => {
    await openSheet(page, "D2");
    await page.locator("[data-pc-in-set]:visible").first().click();
    await page.waitForTimeout(700);
  }),
  panel("Right panel on a wall layout with gear", handWithGear),
  panel("Right panel on a locked A3 that is out of date", async (page) => {
    await openSheet(page, "A3");
    await lock(page);
    await addSheet(page, "table");
    await openSheet(page, "A3");
  }),
  ...["A1", "A2"].map((id) => panel(`Right panel on a locked ${id}`, async (page) => {
    await openSheet(page, id);
    await lock(page);
  })),
  { name: "What landed since sweep 2", where: "whole job", round: 3, checks: SET_CHECKS },
];

/** Earlier surfaces that hold a question, so they run again to answer it both ways. */
export const RERUN3 = ["Page tab context menu", "Issue dialog, whole set", "Right panel on a locked C01 that is out of date", "Right panel on a locked G02", "Device context menu"];
