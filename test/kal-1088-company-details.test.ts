import { zlibSync } from "fflate";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { companyLogoFrom, companyLogoOf, COMPANY_LOGO_MAX_CHARS, logoForFirm } from "../src/document/company-logo.ts";
import { coverItems } from "../src/document/front-layout-cover.ts";
import { coverFacts } from "../src/document/front-data.ts";
import { frontOf } from "../src/document/front-matter.ts";
import { applyAction, createProject, parsePlot, serializePlot } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { allSheets } from "../src/document/sheet.ts";
import { titleBlockPrintLayout } from "../src/document/print-title-block-layout.ts";
import { NO_COMPANY } from "../src/document/template.ts";
import { logoSize, smallestLogo } from "../src/shell/company-logo-file.ts";
import { companyHtml, loadCompany, setCompanyView } from "../src/shell/settings-company.ts";
import { titleStripHtml } from "../src/sheet/title-block.ts";
import { companyChrome, companyDetailsIn, COMPANY_DETAILS_KEY, keepCompanyDetails, keepOnlyCompanyDetailsOf, keptCompanyDetails, type CompanyDetails } from "../src/suite/company-details.ts";

const api = vi.hoisted(() => ({ details: vi.fn(), save: vi.fn(async () => {}) }));
vi.mock("../src/suite/company.ts", async (original) => ({
  ...(await original<object>()),
  getMyCompany: async () => ({ id: "o1", name: "Acme Fire", my_role: "owner", seat_limit: 5, seats_used: 1, member_count: 1, storage_used_bytes: 0, storage_limit_bytes: 5e10, billing_status: "active" }),
  listCompanyMembers: async () => [],
  listCompanyInvites: async () => [],
  getCompanyDetails: api.details,
  saveCompanyDetails: api.save,
}));

/** KAL-1088: a company's own logo and lines, in Settings and on every job started after. */

/** A plain PNG of one color, `w` by `h`. */
function png(w: number, h: number): string {
  const crcOf = (bytes: Uint8Array): number => {
    let crc = ~0;
    for (const byte of bytes) {
      crc ^= byte;
      for (let k = 0; k < 8; k += 1) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
    return ~crc >>> 0;
  };
  const chunk = (type: string, data: Uint8Array): Buffer => {
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crcOf(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const rows = Buffer.alloc((w * 3 + 1) * h, 120);
  for (let y = 0; y < h; y += 1) rows[y * (w * 3 + 1)] = 0;
  return `data:image/png;base64,${Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlibSync(rows)), chunk("IEND", new Uint8Array())]).toString("base64")}`;
}
const LOGO = png(80, 40);
const acme: CompanyDetails = { organizationId: "o1", name: "Acme Fire", address: "24 Main Street\nTrenton, NJ 08601", phone: "609-555-0142", website: "acmefire.example", license: "NJ License 34FA0001", logo: LOGO };
const store = () => {
  const kept = new Map<string, string>();
  return { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) };
};

describe("a new job", () => {
  const made = () => newProjectDocument({ name: "Elm Street School", company: companyChrome(acme) ?? NO_COMPANY });

  it("starts with the company's lines on every title block, and its logo once in the file", () => {
    const doc = made();
    for (const sheet of allSheets(doc)) expect(sheet.titleBlock).toMatchObject({ companyName: "Acme Fire", companyAddress: "24 Main Street, Trenton, NJ 08601", companyPhone: "609-555-0142", companySite: "acmefire.example", legalLine: "NJ License 34FA0001" });
    const text = serializePlot(doc);
    expect(text.split(LOGO.split(",")[1]!)).toHaveLength(2);
    expect(frontOf(parsePlot(text)).companyLogo).toMatchObject({ name: "Acme Fire", image: { widthPx: 80, heightPx: 40 } });
  });

  it("shows the logo over the name on the title block and the cover, until the name is another firm's", () => {
    const doc = made();
    const sheet = allSheets(doc)[1]!;
    expect(titleStripHtml({ sheet, document: doc })).toMatch(/<img class="is-firm" src="data:image\/png;base64,[^]*data-field="companyName"[^>]*>Acme Fire</);
    const items = coverItems(coverFacts(doc), 30, 21);
    const logo = items.find((one) => one.kind === "picture");
    expect(logo).toMatchObject({ mark: true });
    expect(logo!.kind === "picture" && logo!.w / logo!.h).toBeCloseTo(2, 6);
    const renamed = applyAction({ document: doc, action: { type: "editTitleBlockField", sheetId: sheet.id, edit: { field: "companyName", value: "Bolt Security" } } });
    expect(titleStripHtml({ sheet: allSheets(renamed)[1]!, document: renamed })).not.toContain("is-firm");
    expect(coverItems(coverFacts(renamed), 30, 21).some((one) => one.kind === "picture")).toBe(false);
  });

  it("prints the logo inside its place, and stores it once for the whole set", async () => {
    const values = { systemsDescription: "", sheetInSet: "", drawingSize: "", drawingNumber: "", drawingScale: "", projectName: "", site: "", address: "", drawingTitle: "", forRecord: false, revisions: [], companyName: "Acme Fire", companyAddress: "", companyPhone: "", companySite: "", legalLine: "" };
    expect(titleBlockPrintLayout(values).logo.w).toBe(0);
    const { logo, texts } = titleBlockPrintLayout({ ...values, companyLogo: companyLogoFrom("Acme Fire", LOGO)!.image });
    expect(logo.w / logo.h).toBeCloseTo(2, 6);
    expect(logo.h).toBeCloseTo(0.68, 6);
    expect(texts.filter((one) => one.text === "Acme Fire")).toHaveLength(1);
    const pdf = Buffer.from(await renderIssuePdf(made())).toString("latin1");
    expect(pdf.match(/\/Subtype \/Image/g)).toHaveLength(1);
    expect(pdf.match(/\/Im1 \d+ 0 R/g)!.length).toBeGreaterThan(2);
  });

  it("leaves a job with no company, and one from before, as they were", () => {
    expect(companyChrome(null)).toBeUndefined();
    expect(companyChrome({ ...acme, name: " " })).toBeUndefined();
    const doc = newProjectDocument({ name: "Elm", company: NO_COMPANY });
    expect(frontOf(doc).companyLogo).toBeUndefined();
    expect(serializePlot(createProject({ name: "Elm" }))).not.toContain("companyLogo");
  });

  it("keeps no damaged, foreign or oversized picture", () => {
    const good = companyLogoFrom("Acme Fire", LOGO)!;
    expect(companyLogoOf(JSON.parse(JSON.stringify(good)))).toEqual(good);
    expect(companyLogoOf({ ...good, image: { ...good.image, bytesBase64: '"><script>' } })).toBeUndefined();
    expect(companyLogoOf({ ...good, image: { ...good.image, bytesBase64: "A".repeat(COMPANY_LOGO_MAX_CHARS + 1) } })).toBeUndefined();
    expect(companyLogoOf({ ...good, name: "" })).toBeUndefined();
    expect(companyLogoFrom("Acme", "data:image/svg+xml;base64,AAAA")).toBeUndefined();
    expect(companyLogoFrom("Acme", "data:image/png;base64,AAAA")).toBeUndefined();
    expect(logoForFirm(good, "  acme  FIRE ")).toBe(good.image);
    expect(logoForFirm(good, "")).toBeUndefined();
  });
});

describe("the copy on this device", () => {
  it("is for its own person, and goes when they sign out", () => {
    const here = store();
    keepCompanyDetails("ann", acme, here);
    expect(JSON.parse(here.getItem(COMPANY_DETAILS_KEY)!)).toMatchObject({ user: "ann", details: { organization_id: "o1", website: "acmefire.example" } });
    expect(keptCompanyDetails("ann", here)).toEqual(acme);
    expect(keptCompanyDetails("bo", here)).toBeNull();
    expect(keptCompanyDetails(null, here)).toBeNull();
    keepOnlyCompanyDetailsOf("ann", here);
    expect(keptCompanyDetails("ann", here)).toEqual(acme);
    keepOnlyCompanyDetailsOf(null, here);
    expect(here.getItem(COMPANY_DETAILS_KEY)).toBeNull();
    expect(companyDetailsIn({ name: "no id" })).toBeNull();
  });
});

describe("a picked logo", () => {
  it("fits 800 by 300, a small picture never grown, and a PNG gives way to a JPEG only over the limit", () => {
    expect(logoSize(4000, 1000)).toEqual({ w: 800, h: 200 });
    expect(logoSize(1000, 1000)).toEqual({ w: 300, h: 300 });
    expect(logoSize(120, 40)).toEqual({ w: 120, h: 40 });
    expect(logoSize(120, 40, true)).toEqual({ w: 800, h: 267 });
    expect(smallestLogo((type) => `data:${type}`)).toBe("data:image/png");
    expect(smallestLogo((type, quality) => (type === "image/png" || quality! > 0.8 ? "x".repeat(400_001) : `data:${type}`))).toBe("data:image/jpeg");
    expect(smallestLogo(() => "x".repeat(400_001))).toBeNull();
  });
});

describe("Settings > Company > Logo and address", () => {
  const rowOf = (html: string) => html.slice(html.indexOf('data-setting="company-details"')).split("</section>")[0]!;
  beforeEach(() => {
    vi.stubGlobal("localStorage", store());
    setCompanyView({});
  });
  afterEach(() => {
    setCompanyView({});
    vi.unstubAllGlobals();
  });

  it("breaks by itself when the server can't answer, and the rest of the page stands", async () => {
    api.details.mockRejectedValue(new Error("Could not find the function public.company_details"));
    await loadCompany("cat");
    await vi.waitFor(() => expect(rowOf(companyHtml())).toMatch(/role="alert">Couldn’t load this\.[^]*data-company-act="details-again"/));
    expect(companyHtml()).toContain("Shared storage");
    expect(companyHtml()).not.toMatch(/could not find|function/i);
  });

  it("shows the logo and the address, asks an owner to add them, and only shows them to a member", async () => {
    api.details.mockResolvedValue(acme);
    await loadCompany("ann");
    await vi.waitFor(() => expect(rowOf(companyHtml())).toMatch(/24 Main Street<[^]*class="company-logo"><img src="data:image\/png[^]*>Change</));
    expect(keptCompanyDetails("ann")).toEqual(acme);
    const company = { id: "o1", name: "Acme Fire", my_role: "member", seat_limit: 5, seats_used: 1, member_count: 1, storage_used_bytes: 0, storage_limit_bytes: 5e10, billing_status: "active" } as const;
    const none = { ...acme, address: "", phone: "", website: "", license: "", logo: "" };
    setCompanyView({ company: { ...company }, details: acme, detailsState: "read" });
    expect(rowOf(companyHtml())).not.toContain("<button");
    setCompanyView({ company: { ...company }, details: none, detailsState: "read" });
    expect(rowOf(companyHtml())).toContain("An owner or admin can add them.");
    setCompanyView({ company: { ...company, my_role: "admin" }, details: none, detailsState: "read" });
    expect(rowOf(companyHtml())).toMatch(/Goes on the title blocks and cover of new jobs\.[^]*>Add</);
    // Paying is the owner's; signing in through the company is an admin's too.
    expect(companyHtml()).not.toContain("Seats and card");
    expect(companyHtml()).toMatch(/Set up in Survey, for all three apps\.[^]*Open in Survey/);
  });

  it("opens a form that can be saved only once something changed", async () => {
    setCompanyView({ company: { id: "o1", name: "Acme Fire", my_role: "owner", seat_limit: 5, seats_used: 1, member_count: 1, storage_used_bytes: 0, storage_limit_bytes: 5e10, billing_status: "active" }, details: acme, detailsState: "read", draft: { ...acme } });
    expect(rowOf(companyHtml())).toMatch(/Choose another[^]*Remove[^]*<textarea[^>]*>\n24 Main Street\nTrenton, NJ 08601<\/textarea>[^]*type="submit"[^>]*disabled/);
    setCompanyView({ company: { id: "o1", name: "Acme Fire", my_role: "owner", seat_limit: 5, seats_used: 1, member_count: 1, storage_used_bytes: 0, storage_limit_bytes: 5e10, billing_status: "active" }, details: acme, detailsState: "read", draft: { ...acme, logo: "" } });
    expect(rowOf(companyHtml())).toMatch(/Choose a picture/);
    expect(rowOf(companyHtml())).not.toMatch(/type="submit"[^>]*disabled/);
  });
});
