import { companyLogoFrom } from "../document/company-logo.ts";
import type { CompanyChrome } from "../document/template.ts";

/**
 * The company's own lines (Settings > Company > Logo and address, KAL-1088): its name, address, phone, website,
 * license and logo, kept with the company for all three apps. The last answer stays on this device, so a job started
 * with no internet has them too; it goes when its person signs out.
 */
export type CompanyDetails = {
  readonly organizationId: string;
  readonly name: string;
  readonly address: string;
  readonly phone: string;
  readonly website: string;
  readonly license: string;
  /** A data address of a PNG or JPEG, or empty. */
  readonly logo: string;
};
/** What can be changed here; the name is the company's own, changed above. */
export type CompanyDetailsDraft = Pick<CompanyDetails, "address" | "phone" | "website" | "license" | "logo">;

/** The server's own limits, in letters. */
export const DETAILS_MAX = { address: 300, phone: 40, website: 120, license: 200, logo: 400_000 } as const;
export const COMPANY_DETAILS_KEY = "kalvoe.company-details";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const device = (): Store | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

/** What the server answers, read with care: null for no company. */
export function companyDetailsIn(value: unknown): CompanyDetails | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  const words = (key: string): string => (typeof raw[key] === "string" ? (raw[key] as string) : "");
  const organizationId = words("organization_id");
  if (!organizationId) return null;
  return { organizationId, name: words("name"), address: words("address"), phone: words("phone"), website: words("website"), license: words("license"), logo: words("logo") };
}

/** Kept as the other two apps keep it: { at, user, details }, the details as the server wrote them. */
export function keepCompanyDetails(user: string, details: CompanyDetails | null, store: Store | null = device()): void {
  try {
    if (!details) return store?.removeItem(COMPANY_DETAILS_KEY);
    const { organizationId, ...rest } = details;
    store?.setItem(COMPANY_DETAILS_KEY, JSON.stringify({ at: new Date().toISOString(), user, details: { organization_id: organizationId, ...rest } }));
  } catch {
    // A full browser keeps the older copy, or none.
  }
}

export function keptCompanyDetails(user: string | null | undefined, store: Store | null = device()): CompanyDetails | null {
  if (!user) return null;
  try {
    const kept = JSON.parse(store?.getItem(COMPANY_DETAILS_KEY) ?? "null") as { user?: unknown; details?: unknown } | null;
    return kept?.user === user ? companyDetailsIn(kept.details) : null;
  } catch {
    return null;
  }
}

/** Signed out, or somebody else signed in: the copy is not theirs. */
export function keepOnlyCompanyDetailsOf(user: string | null, store: Store | null = device()): void {
  try {
    if (store?.getItem(COMPANY_DETAILS_KEY) && (!user || !keptCompanyDetails(user, store))) store.removeItem(COMPANY_DETAILS_KEY);
  } catch {
    // Nothing to read, nothing to forget.
  }
}

const oneLine = (words: string): string => words.split(/\s*\n\s*/).map((part) => part.trim()).filter(Boolean).join(", ").replace(/,(?:\s*,)+/g, ",");

/** The firm's lines on a new job's title blocks and cover; undefined when the company has no name to print. */
export function companyChrome(details: CompanyDetails | null): CompanyChrome | undefined {
  const name = details?.name.trim();
  if (!details || !name) return undefined;
  const logo = details.logo ? companyLogoFrom(name, details.logo) : undefined;
  return { name, titleName: name, address: oneLine(details.address), phone: details.phone.trim(), site: details.website.trim(), legalLine: oneLine(details.license), ...(logo ? { logo } : {}) };
}
