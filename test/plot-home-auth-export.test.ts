import { strFromU8, unzipSync } from "fflate";
import { SaxesParser } from "saxes";
import { afterEach, expect, it, vi } from "vitest";
import { newProjectDocument, withProjectSite } from "../src/document/new-project.ts";
import { jobFromTemplate } from "../src/document/job-template.ts";
import { powerPointArchive } from "../src/document/pptx-export.ts";
import { renderCreateProjectDialogHtml, renderLandingDeskHtml } from "../src/sheet/chrome-ui.ts";
import { homeBlocksHtml, homeProjects, homeTypicalsHtml, libraryEntryMatches, LOCAL_DRAWINGS } from "../src/shell/home.ts";
import { saveOAuthIntent, takeOAuthIntent } from "../src/suite/oauth-intent.ts";
import { suiteDialogHtml } from "../src/suite/suite-landing.ts";
import { signInWithProvider } from "../src/suite/suite-account.ts";

const auth = vi.hoisted(() => ({ getSession: vi.fn(), signInWithOAuth: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: { ...auth } }) }));
afterEach(() => vi.unstubAllGlobals());

it("offers both OAuth buttons and asks Google and Azure to return to Plot's root", async () => {
  vi.stubGlobal("window", { location: { origin: "https://plot.example" } });
  const html = suiteDialogHtml({ kind: "sign-in", email: "", error: "", busy: false });
  expect(html).toMatch(/data-suite-oauth="google"[\s\S]*Continue with Google/);
  expect(html).toMatch(/data-suite-oauth="azure"[\s\S]*Continue with Microsoft/);
  // Survey's order (KAL-988): the email and password first, Google and Microsoft under them.
  expect(html.indexOf("Continue with Google")).toBeGreaterThan(html.indexOf("suite-sign-in-form"));
  expect(suiteDialogHtml({ kind: "sign-in", email: "", error: "", busy: true, provider: "azure" })).toContain("Opening Microsoft");
  auth.signInWithOAuth.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: { message: "network" } });
  await expect(signInWithProvider("google")).resolves.toBeNull();
  await expect(signInWithProvider("azure")).resolves.toBe("Could not sign in right now. Check your connection and try again.");
  expect(auth.signInWithOAuth).toHaveBeenNthCalledWith(1, { provider: "google", options: { redirectTo: "https://plot.example/" } });
  expect(auth.signInWithOAuth).toHaveBeenNthCalledWith(2, { provider: "azure", options: { redirectTo: "https://plot.example/", scopes: "email" } });
});

it("restores only pending navigation once after a same-tab redirect", () => {
  const entries = new Map<string, string>();
  const storage: Storage = {
    get length() { return entries.size; },
    clear: () => entries.clear(),
    getItem: (key) => entries.get(key) ?? null,
    key: (index) => [...entries.keys()][index] ?? null,
    removeItem: (key) => { entries.delete(key); },
    setItem: (key, value) => { entries.set(key, value); },
  };
  saveOAuthIntent(storage, "?project=one&walk=two&plot=folder%2Ffile.plt&extra=discard");
  const callback = new URL("https://plot.example/");
  expect(takeOAuthIntent(storage, callback)).toBe(true);
  expect(Object.fromEntries(callback.searchParams)).toEqual({ project: "one", walk: "two", plot: "folder/file.plt" });
  expect(takeOAuthIntent(storage, callback)).toBe(false);
  saveOAuthIntent(storage, "?project=one", "folder/current.plt");
  const fromEditor = new URL("https://plot.example/");
  expect(takeOAuthIntent(storage, fromEditor)).toBe(true);
  expect(fromEditor.searchParams.get("plot")).toBe("folder/current.plt");
});

it("uses a simple hosted form and gives blank and template projects distinct IDs and a Site", () => {
  const html = renderCreateProjectDialogHtml({ hosted: true, jobFolder: "", projectName: "", jobFolders: [], jobError: "", nameError: "", busy: false });
  // Survey's New blank document names its field Name (KAL-1001 A75).
  expect(html).toContain('<span class="home-dialog-label">Name</span>');
  expect(html).toContain("Site (optional)");
  expect(html).not.toMatch(/datalist|Job folder|\.plt|Job number/);
  const blank = newProjectDocument({ name: "School", site: "Main campus" });
  const fromTemplate = withProjectSite(jobFromTemplate(blank, { name: "School" }), "Annex");
  expect(blank.project.id).toMatch(/^[0-9a-f-]{36}$/);
  expect(blank.project.id).not.toBe(fromTemplate.project.id);
  for (const [doc, site] of [[blank, "Main campus"], [fromTemplate, "Annex"]] as const) {
    expect(doc.sections.flatMap((section) => section.sheets).map((sheet) => sheet.titleBlock.site)).toEqual(Array(4).fill(site));
  }
});

it("lists projects by stable group and shows drawings with a Project column", () => {
  const first = crypto.randomUUID();
  const second = crypto.randomUUID();
  const result = homeProjects([
    { name: `${first}.plt`, path: `${first}/1.plt`, jobFolder: first, projectName: "School" },
    { name: `${second}.plt`, path: `${second}/2.plt`, jobFolder: second, projectName: "School" },
    { name: "Older drawing.plt", path: "Old/Older drawing.plt", jobFolder: "Old" },
  ], []);
  expect(result.projects.map((project) => [project.id, project.count])).toEqual([[`local:${first}`, 1], [`local:${second}`, 1], [LOCAL_DRAWINGS, 1]]);
  const projects = renderLandingDeskHtml({ destination: "projects", projects: result.projects });
  expect(projects).toContain("1 file");
  expect(projects).not.toContain("data-open-path");
  const documents = renderLandingDeskHtml({ destination: "documents", plots: result.documents });
  expect(documents).toContain('<span class="home-c-project"><button type="button" class="home-col-sort" data-landing-sort-key="project" aria-pressed="false">Project</button></span>');
  expect(documents).toContain("On this device");
  expect(documents).toContain("data-open-path");
});

it("lists Blocks and Typicals in groups, filters them, and previews the picked one beside the list (KAL-907)", () => {
  for (const html of [homeBlocksHtml(), homeTypicalsHtml()]) {
    expect(html).toContain("data-library-search");
    expect(html).toContain("data-library-category");
    expect(html).toContain("data-library-entry");
    expect(html).toContain("data-library-pick");
    expect(html).toContain("data-home-preview");
  }
  expect(libraryEntryMatches({ category: "camera", search: "axis p3267-lve outdoor dome" }, "camera", ["p3267", "dome"])).toBe(true);
  expect(libraryEntryMatches({ category: "camera", search: "axis p3267-lve outdoor dome" }, "door", ["axis"])).toBe(false);
  expect(libraryEntryMatches({ category: "camera", search: "axis p3267-lve outdoor dome" }, "", ["indoor"])).toBe(false);
  const html = homeTypicalsHtml();
  // The picked Typical's drawing sits in the pane: no dialog to open, no chevron that turns.
  expect(html).toContain("data-typical-drawing");
  expect(html).not.toContain("<dialog");
  expect(html).not.toContain("home-typical-chevron");
  const camera = homeTypicalsHtml({ category: "camera" });
  expect(camera).toMatch(/data-library-category="camera" aria-pressed="true"/);
  expect(camera).toMatch(/data-library-entry="door"[^>]*hidden/);
});

it("packs each drawing with an escaped caption, layout, relationships, and PNG media", () => {
  const png = new Uint8Array(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/axzKX0AAAAASUVORK5CYII=", "base64"));
  const files = unzipSync(powerPointArchive([
    { number: "A01", title: "Cover & notes", width: 1200, height: 900, png },
    { number: "B01", title: "Floor <1>", width: 900, height: 1200, png },
  ]));
  const xml = (path: string) => strFromU8(files[path]!);
  for (const path of Object.keys(files)) {
    if (path.endsWith(".xml") || path.endsWith(".rels")) {
      expect(() => new SaxesParser({ xmlns: true }).write(xml(path)).close(), path).not.toThrow();
    }
  }
  const groupTransform = '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
  for (const path of [
    "ppt/slides/slide1.xml",
    "ppt/slides/slide2.xml",
    "ppt/slideMasters/slideMaster1.xml",
    "ppt/slideLayouts/slideLayout1.xml",
  ]) {
    expect(xml(path), path).toContain(groupTransform);
  }
  expect(xml("[Content_Types].xml")).toContain('PartName="/ppt/slides/slide2.xml"');
  expect(xml("ppt/presentation.xml").match(/<p:sldId /g)).toHaveLength(2);
  expect(xml("ppt/slides/slide1.xml")).toContain("A01 · Cover &amp; notes");
  expect(xml("ppt/slides/slide2.xml")).toContain("B01 · Floor &lt;1&gt;");
  expect(xml("ppt/slides/_rels/slide2.xml.rels")).toContain("../media/sheet2.png");
  expect(files["ppt/media/sheet1.png"]).toEqual(png);
  expect(files["ppt/media/sheet2.png"]).toEqual(png);
});
