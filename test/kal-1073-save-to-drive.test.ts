import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cloudTypes, oneDrivePlaces } from "../src/shell/save-to-drive.ts";
import { MicrosoftDrive } from "../src/suite/microsoft-drive.ts";

type Call = { method: string; path: string; body?: unknown; signal?: AbortSignal | null };
function fake(answer: (call: Call) => unknown) {
  const calls: Call[] = [];
  const drive = new MicrosoftDrive(async () => "token", async (input, init) => {
    const url = new URL(String(input));
    const call = { method: init?.method ?? "GET", path: decodeURIComponent(url.pathname.replace("/v1.0", "")) + decodeURIComponent(url.search), body: init?.body, signal: init?.signal };
    calls.push(call);
    const said = answer(call);
    return typeof said === "number" ? new Response("{}", { status: said }) : Response.json(said);
  });
  return { drive, calls };
}
const titles = (places: readonly { title: string }[]) => places.map((place) => place.title);

/** KAL-1073: the one small save window all three apps share, with Plot's own files and drives. */
describe("Save to OneDrive and Save to Google Drive", () => {
  it("offers the same files for both drives, CAD only on a drawing", () => {
    expect(cloudTypes("Pier 9", false).map((type) => type.label)).toEqual(["PDF", "PowerPoint", "Excel", "Visio"]);
    expect(cloudTypes("Pier 9", true).at(-1)).toEqual({ id: "dxf", label: "CAD", name: "Pier 9", ending: ".dxf" });
    expect(cloudTypes("Pier 9", false)[2]!.name).toBe("Pier 9 Schedules");
    expect(cloudTypes('  A/B: "C".. ', false)[0]!.name).toBe("A B C");
    expect(cloudTypes("??", false)[0]!.name).toBe("Plot");
  });

  it("starts in OneDrive › Plot, which the first save makes", async () => {
    const { drive, calls } = fake(({ method }) => (method === "PUT" ? { id: "f", name: "Pier.pdf" } : 404));
    const { start, browse } = oneDrivePlaces(drive);
    expect(titles(start)).toEqual(["OneDrive", "Plot"]);
    const plot = start[1]!;
    await expect(browse(plot, { search: "" })).rejects.toMatchObject({ kind: "gone" });
    expect(calls[0]!.path).toBe("/me/drive/root:/Plot:/children");
    const to = plot.id as { drive: null; folder: { path: string } };
    const stop = new AbortController();
    await drive.uploadDriveFile(to.drive, to.folder, "Pier #1.pdf", new Blob(["x"]), "application/pdf", "fail", undefined, stop.signal);
    expect(calls[1]).toMatchObject({ method: "PUT", path: "/me/drive/root:/Plot/Pier #1.pdf:/content?@microsoft.graph.conflictBehavior=fail", signal: stop.signal });
  });

  it("lists folders only, and a shared one goes to its owner's drive", async () => {
    const { drive } = fake(() => ({ value: [
      { id: "b", name: "Jobs 10", folder: {} }, { id: "a", name: "Jobs 9", folder: {} }, { id: "f", name: "Plan.pdf", file: {} },
      { id: "s", name: "Crew", remoteItem: { id: "r", folder: {}, parentReference: { driveId: "theirs" } } },
    ] }));
    const { start, browse } = oneDrivePlaces(drive);
    const places = await browse(start[0]!, { search: "" });
    expect(titles(places)).toEqual(["Crew", "Jobs 9", "Jobs 10"]);
    expect(places[0]).toMatchObject({ id: { drive: "theirs", folder: "r" }, save: true });
    expect(places[1]).toMatchObject({ id: { drive: null, folder: "a" }, save: true });
  });

  it("walks SharePoint from its sites to a library, and only a library takes a file", async () => {
    const { drive, calls } = fake(({ path }) => ({ value: path.includes("/drives") ? [{ id: "lib", name: "Documents" }] : [{ id: "site", name: "s", displayName: "Field" }] }));
    const { sources, browse } = oneDrivePlaces(drive);
    const sites = sources.find((each) => each.id === "sites")!.place!;
    expect(sites).toMatchObject({ save: false, search: true });
    const [site] = await browse(sites, { search: "fie" });
    expect(calls[0]!.path).toBe("/sites?search=fie");
    expect(site).toMatchObject({ title: "Field", save: false });
    expect(await browse(site!, { search: "" })).toEqual([{ title: "Documents", id: { drive: "lib" }, save: true }]);
  });

  it("leaves SharePoint out for a personal account", async () => {
    for (const [driveType, hidden] of [["personal", true], ["business", false]] as const) {
      const places = oneDrivePlaces(fake(() => ({ id: "me", name: "OneDrive", driveType })).drive);
      const sites = places.sources.find((each) => each.id === "sites")!;
      expect(sites.hidden!()).toBe(false);
      await places.learnAccount();
      expect(sites.hidden!()).toBe(hidden);
    }
  });

  it("takes a shared folder's link, and says so when it is a file's", async () => {
    const open = (item: unknown) => oneDrivePlaces(fake(() => item).drive).openLink("https://team.sharepoint.com/x");
    expect(await open({ id: "i", name: "Crew", folder: {}, parentReference: { driveId: "d" } })).toEqual({ title: "Crew", id: { drive: "d", folder: "i" }, save: true });
    await expect(open({ id: "i", name: "Plan.pdf", file: {}, parentReference: { driveId: "d" } })).rejects.toThrow("That link is to a file. Paste a link to a folder.");
  });

  it("is one window for both, and the old two are gone", () => {
    const window_ = readFileSync("src/shell/save-to-drive.ts", "utf8");
    expect(window_.match(/openHomeDialog\(/g)).toHaveLength(1);
    expect(window_).toContain("width: 420,");
    expect(readFileSync("src/shell/onedrive-modal.ts", "utf8")).not.toContain("data-save");
    expect(readFileSync("src/shell/google-drive-picker.ts", "utf8")).not.toContain("openGoogleSave");
    expect(readFileSync("src/suite/send-dialog.ts", "utf8")).toContain("width: 420,");
  });
});
