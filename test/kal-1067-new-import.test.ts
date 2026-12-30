import { beforeEach, expect, it, vi } from "vitest";
import { askApps, homeImportBodyHtml, knownApps } from "../src/shell/home-import.ts";

/**
 * New / Import, small (KAL-1067): New document, then one row for each place a
 * file can come from. Survey and Walkthru are rows only when this account has
 * a file of theirs in a Project.
 */
const db = vi.hoisted(() => ({ rows: {} as Record<string, { data: unknown[] | null; error: unknown }>, asked: [] as string[] }));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (table: string) => {
      db.asked.push(table);
      const query: Record<string, unknown> = {};
      for (const step of ["select", "not", "is", "eq"]) query[step] = () => query;
      query["limit"] = () => Promise.resolve(db.rows[table]);
      return query;
    },
  }),
}));

function memory(): Storage {
  const kept = new Map<string, string>();
  return { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) } as unknown as Storage;
}

const has = { data: [{}], error: null };
const none = { data: [], error: null };
const rows = (html: string) => [...html.matchAll(/<button type="button" class="new-import__row" aria-label="([^"]+)"/g)].map((match) => match[1]);

beforeEach(() => {
  db.rows = { documents: none, project_walkthroughs: none };
  db.asked = [];
});

it("shows New document and the three places a file comes from, and no app with nothing in it", () => {
  const html = homeImportBodyHtml({ storageOnly: false, google: true, googleConnected: true, microsoftConnected: true });
  expect(rows(html)).toEqual(["New document", "Choose a file", "OneDrive / SharePoint", "Google Drive"]);
  expect(html).not.toMatch(/New project|transfer link|Survey|Walkthru|yet/);
});

it("adds a row for an app the account has files in", () => {
  expect(rows(homeImportBodyHtml({ storageOnly: false, google: true, googleConnected: true, microsoftConnected: true, apps: ["survey", "walkthru"] })).slice(-2)).toEqual(["Survey", "Walkthru"]);
});

it("says the same word for the same state as Survey and Walkthru", () => {
  const drives = (google: boolean, googleConnected: boolean | null, microsoftConnected: boolean) =>
    [...homeImportBodyHtml({ storageOnly: true, google, googleConnected, microsoftConnected }).matchAll(/new-import__side">([^<]*)</g)].map((match) => match[1]);
  expect(drives(true, false, false)).toEqual(["Connect", "Connect"]);
  expect(drives(true, null, true)).toEqual(["", ""]); // the server has not answered for Google yet
  expect(drives(true, true, true)).toEqual(["", ""]);
  expect(drives(false, null, false)).toEqual(["Sign in", "Sign in"]);
  expect(drives(false, null, true)).toEqual(["", "Sign in"]); // Plot's OneDrive needs no Kal Voe account
  expect(rows(homeImportBodyHtml({ storageOnly: true, google: true, googleConnected: false, microsoftConnected: false }))).toEqual(["Connect OneDrive / SharePoint", "Connect Google Drive"]);
});

it("shows only the drives as Connected Storage", () => {
  expect(rows(homeImportBodyHtml({ storageOnly: true, google: true, googleConnected: true, microsoftConnected: true }))).toEqual(["OneDrive / SharePoint", "Google Drive"]);
});

it("learns which apps have files, keeps the answer on the device, and doesn't ask again at once", async () => {
  const storage = memory();
  expect(knownApps("me", storage)).toEqual([]);
  db.rows["documents"] = has;
  expect(await askApps("me", storage)).toEqual(["survey"]);
  expect(db.asked).toEqual(["documents", "project_walkthroughs"]);
  expect(knownApps("me", storage)).toEqual(["survey"]);
  expect(knownApps("someone else", storage)).toEqual([]);
  expect(await askApps("me", storage)).toBeNull();
  expect(db.asked).toHaveLength(2);
});

it("asks nothing with no account, and keeps no answer when the server gives none", async () => {
  const storage = memory();
  expect(await askApps(null, storage)).toBeNull();
  expect(db.asked).toEqual([]);
  db.rows["project_walkthroughs"] = { data: null, error: new Error("offline") };
  expect(await askApps("me", storage)).toBeNull();
  expect(knownApps("me", storage)).toEqual([]);
});
