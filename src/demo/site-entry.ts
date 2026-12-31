// Hosted Plot entry (npm run site:build): the whole app in the browser,
// jobs kept in this browser, two made-up sample schools seeded on the first
// visit. The samples sit beside the page as seed/*.json, so the app's own
// scripts stay the same size and the samples load only when they are needed.
import "../shell/keyboards.ts";
import "../styles/app.css";
import "./demo.css";
import { installDemoApi, storedSeedEdition, writeStore, settleDemoWrites } from "./demo-api.ts";
import { loadArt } from "../document/typical-gen/art.ts";
import { noteUntilArt } from "./art-gate.ts";
import { keepLaterFiles } from "./later-files.ts";
import { downloadJobs, readJobsFile } from "./jobs-download.ts";
import { importJobsFile } from "./jobs-import.ts";
import { placeWords } from "../shell/desktop-words.ts";
import { setDeviceJobsImporter, setDeviceJobsReader } from "../suite/device-jobs.ts";

const PREFIX = "plot.site";
const SAMPLES = [
  ["Sample School/Sample School.plt", "seed/sample-school.json"],
  ["Sample Two-Story School/Sample Two-Story School.plt", "seed/sample-two-story.json"],
] as const;

/** True when this browser has no saved jobs yet (or `?reset` asks to start over). */
function firstVisit(): boolean {
  if (new URLSearchParams(window.location.search).has("reset")) return true;
  try {
    // The jobs moved to IndexedDB (demo-idb.ts); the revisions stay here and say a save happened.
    return localStorage.getItem(`${PREFIX}.plots.v1`) === null && localStorage.getItem(`${PREFIX}.revisions.v1`) === null;
  } catch {
    return true;
  }
}

/**
 * Which build of the samples this site carries. Bump the id when the samples
 * change in a way he must see: a browser holding the old ones takes the new
 * ones and keeps each old copy beside it (demo-api.ts). 11x17: the samples
 * print on 11x17 at Schneider's sizes (2026-10-04). plain-plans: the plan
 * drawings carry no title or scale of their own (2026-12-27).
 */
const SEED_EDITION = { id: "plain-plans-2026-12-27", keepOldAs: "title on the plan" } as const;

async function loadSamples(): Promise<Record<string, unknown>> {
  if (!firstVisit() && storedSeedEdition(PREFIX) === SEED_EDITION.id) return {};
  const seeds: Record<string, unknown> = {};
  await Promise.all(
    SAMPLES.map(async ([path, file]) => {
      try {
        const response = await fetch(new URL(file, document.baseURI));
        if (response.ok) seeds[path] = await response.json();
      } catch {
        // A sample that will not load is left out; New Project still works.
      }
    }),
  );
  return seeds;
}

await startApp();

async function startApp(): Promise<void> {
  await installDemoApi({
    seeds: await loadSamples(),
    open: { jobFolder: "Sample School", openPath: SAMPLES[0][0], selectedSheetId: "B1" },
    keyPrefix: PREFIX,
    seedEdition: SEED_EDITION,
    jobsRoot: placeWords("This browser"),
    startAtHome: true,
  });
  if (import.meta.env.VITE_PLOT_SUITE_OFF === "1") {
    (globalThis as { plotSuiteOff?: boolean }).plotSuiteOff = true;
  }
  document.documentElement.dataset.plotHosted = "";
  // Download my data (signed in) adds this browser's jobs, saved first, as the file below would.
  setDeviceJobsReader(async () => {
    writeStore();
    await settleDemoWrites();
    return readJobsFile();
  });
  setDeviceJobsImporter(async (file) => {
    writeStore();
    await settleDemoWrites();
    return importJobsFile(file, PREFIX);
  });
  document.addEventListener("click", async (event) => {
    if (!(event.target instanceof Element) || !event.target.closest("[data-download-browser-jobs]")) return;
    const status = document.querySelector<HTMLElement>("[data-download-browser-jobs-status]");
    if (!status) return;
    writeStore();
    await settleDemoWrites();
    await downloadJobs(status);
  });
  await import("../main.ts");

  // The drawing art comes after the app's own scripts, so the job shows first (typical-gen/art.ts).
  const art = loadArt();
  noteUntilArt(art);
  // A failed load reaches the page's guard (site.html), which shows its Reload banner.
  art.catch((error: unknown) => {
    throw error;
  });
  void art.then(keepLaterFiles, keepLaterFiles);
}
