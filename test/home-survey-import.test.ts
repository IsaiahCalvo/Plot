import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { crossAppImportUrl, readProjectAssets, sentWords } from "../src/shell/home-import.ts";
import { homeCrossAppAssetsHtml } from "../src/shell/home.ts";
import { renderLandingDeskHtml } from "../src/sheet/chrome-ui.ts";
import { downloadSurveyAsset, usesSurveyPdf, type CrossAppAsset } from "../src/suite/suite-transfer.ts";

const db = vi.hoisted(() => ({
  from: vi.fn(),
  storage: { from: vi.fn() },
  select: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(),
  download: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({ createClient: () => db }));

const project = "10000000-0000-4000-8000-000000000001";
const survey: CrossAppAsset = { id: "20000000-0000-4000-8000-000000000001", app: "survey", name: "Main & Annex" };
const transferId = "30000000-0000-4000-8000-000000000001";
const path = "owner/project/original.pdf";

beforeEach(() => {
  vi.clearAllMocks();
  db.from.mockReturnValue(db);
  db.select.mockReturnValue(db);
  db.eq.mockReturnValue(db);
  db.maybeSingle.mockResolvedValue({ data: { file_path: path, archived: false }, error: null });
  db.storage.from.mockReturnValue(db);
  db.download.mockResolvedValue({ data: new Blob(["%PDF-1.7"]), error: null });
});

afterEach(() => vi.unstubAllEnvs());

it("reads the selected document's private PDF with project and document filters", async () => {
  const file = await downloadSurveyAsset(project, survey);
  expect(db.from).toHaveBeenCalledExactlyOnceWith("documents");
  expect(db.eq.mock.calls).toEqual([["id", survey.id], ["project_id", project]]);
  expect(db.storage.from).toHaveBeenCalledExactlyOnceWith("documents");
  expect(db.download).toHaveBeenCalledExactlyOnceWith(path);
  expect(file.name).toBe("Main & Annex.pdf");
  expect(file.type).toBe("application/pdf");
  expect(await file.text()).toBe("%PDF-1.7");
});

it("leaves an existing transfer on its package path", async () => {
  const asset = { ...survey, transferId };
  expect(usesSurveyPdf(asset)).toBe(false);
  expect(crossAppImportUrl(project, asset)).toBe(`?project=${project}&transfer=${transferId}`);
  await expect(downloadSurveyAsset(project, asset)).rejects.toThrow();
  expect(db.from).not.toHaveBeenCalled();
});

it("says when the copy it imports was sent, and nothing for a file it reads as it is now (KAL-1005)", () => {
  const now = new Date(2026, 11, 24, 15, 0);
  const walk: CrossAppAsset = { id: survey.id, app: "walkthru", name: "East Wing Walk", transferId, sentAt: new Date(2026, 11, 22, 9, 5).toISOString() };
  const spaces = (words: string) => words.replace(/\s/g, " ");
  expect(spaces(sentWords(walk, now))).toBe("Imports the copy sent Dec 22 at 9:05 AM");
  expect(spaces(sentWords({ ...walk, sentAt: new Date(2026, 11, 24, 9, 5).toISOString() }, now))).toBe("Imports the copy sent today at 9:05 AM");
  expect(sentWords({ ...walk, transferId: undefined }, now)).toBe("");
  expect(sentWords({ ...walk, sentAt: undefined }, now)).toBe("");
  expect(homeCrossAppAssetsHtml(project, [walk], false)).toContain('data-tip="Imports the copy sent Dec 22');
});

it("does not request Storage for a missing, denied or archived document", async () => {
  db.maybeSingle.mockResolvedValueOnce({ data: null, error: { message: "denied" } });
  await expect(downloadSurveyAsset(project, survey)).rejects.toThrow("Check your access");
  db.maybeSingle.mockResolvedValueOnce({ data: { file_path: path, archived: true }, error: null });
  await expect(downloadSurveyAsset(project, survey)).rejects.toThrow("Check your access");
  expect(db.download).not.toHaveBeenCalled();
});

it("reports a retryable error when the private PDF cannot be downloaded", async () => {
  db.download.mockResolvedValueOnce({ data: null, error: { message: "denied" } });
  await expect(downloadSurveyAsset(project, survey)).rejects.toThrow("couldn't download");
});

it("offers direct import from project detail even when it is a view-only project", () => {
  const html = homeCrossAppAssetsHtml(project, [survey], true);
  expect(html).toContain(`data-home-survey-import="${survey.id}">Import into Plot`);
  expect(html).toContain("Main &amp; Annex");
});

it("groups and searches Survey and Walkthru files outside the Plot document list", () => {
  const walk: CrossAppAsset = { id: transferId, app: "walkthru", name: "East Wing Walk" };
  const input = { selectedProject: { id: project, name: "School" }, crossAppAssets: [survey, walk] };
  const html = renderLandingDeskHtml(input);
  // KAL-907: Projects' head searches projects, as Survey's; the picked project's card head keeps its document search.
  expect(html).toContain("data-home-project-search");
  expect(html).toContain("data-landing-search");
  expect(html).toMatch(/<h2 id="home-linked-heading">From your Kal Voe account<\/h2>\s*<section[^]*?<h3[^>]*>Survey<\/h3>[^]*?<h3[^>]*>Walkthru<\/h3>/);
  expect(html).toContain(`data-home-survey-import="${survey.id}"`);
  expect(html).toContain(`?project=${project}&amp;walk=${walk.id}`);
  expect(html).toContain(">Open in Survey</a>");
  expect(html).toContain(">Open in Walkthru</a>");
  const withDrawing = renderLandingDeskHtml({ ...input, plots: [{ path: "school/first.plt", name: "first.plt" }] });
  expect(withDrawing).toMatch(/<ul class="home-rows" aria-label="Documents">[^]*?first\.plt[^]*?<\/ul><\/div>\s*<section class="home-linked-assets"/);
  const matching = renderLandingDeskHtml({ ...input, query: "east walk" });
  expect(matching).toContain("East Wing Walk");
  expect(matching).not.toContain("Main &amp; Annex");
  expect(matching).not.toContain('id="home-linked-survey"');
});

it("offers Google Drive once you are signed in to Kal Voe, whatever the Picker key (KAL-916)", async () => {
  const signedInAs = async (userId: string | null, key: string) => {
    vi.stubEnv("VITE_PLOT_GOOGLE_API_KEY", key);
    vi.resetModules();
    vi.doMock("../src/suite/suite-account.ts", async (real) => ({
      ...(await real<typeof import("../src/suite/suite-account.ts")>()),
      suiteState: () => ({ ready: true, userId, email: null, projects: [], jobs: [], online: true, problem: "" }),
    }));
    const available = (await import("../src/shell/google-drive-picker.ts")).googleDriveAvailable();
    vi.doUnmock("../src/suite/suite-account.ts");
    return available;
  };
  expect(await signedInAs(null, "test")).toBe(false);
  expect(await signedInAs("u1", "")).toBe(true);
});

it("reads a few projects at a time, and stops when the window closes (#900)", async () => {
  const ids = Array.from({ length: 81 }, (_, i) => `p${i}`);
  let now = 0;
  let most = 0;
  const read = vi.fn(async (_id: string) => { most = Math.max(most, ++now); await new Promise((done) => setTimeout(done, 1)); now -= 1; return [survey]; });
  const got: string[] = [];
  await readProjectAssets(ids, read, (id) => { got.push(id); return true; });
  expect(most).toBe(6);
  expect(got.sort()).toEqual([...ids].sort());
  read.mockClear();
  await readProjectAssets(ids, read, () => false);
  expect(read.mock.calls.length).toBeLessThanOrEqual(6);
});
