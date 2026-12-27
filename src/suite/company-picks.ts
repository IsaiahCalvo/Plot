import { getMyCompany } from "./company.ts";
import { suiteSession, suiteState, suiteTable } from "./suite-account.ts";

/**
 * The Block and Typical each Category of a walk comes in as, kept for the whole company (KAL-1011): one person picks
 * "Card reader is an A6" once, and everyone in the company starts there on the next walk. The database lets only the
 * company's people read or change them (Survey's migration plot_category_picks). Picks also stay on this computer, so
 * a person with no company, no account or no internet keeps their own.
 */

export type CategoryPicks = { readonly blocks: Readonly<Record<string, string>>; readonly typicals: Readonly<Record<string, string>> };

type Row = { readonly category?: unknown; readonly block_id?: unknown; readonly typical_id?: unknown };

const TABLE = "plot_category_picks";
/** The longest a review waits for the company's picks before it opens on this computer's own. */
const WAIT_MS = 2500;

export function picksOfRows(rows: readonly Row[]): CategoryPicks {
  const of = (key: "block_id" | "typical_id") => Object.fromEntries(rows.flatMap((row) => (typeof row.category === "string" && typeof row[key] === "string" && row[key] ? [[row.category, row[key] as string]] : [])));
  return { blocks: of("block_id"), typicals: of("typical_id") };
}

/** The company's pick for a Category stands before this computer's own; each fills in where the other has none. */
export function withCompanyPicks(own: CategoryPicks, company: CategoryPicks | null): CategoryPicks {
  if (!company) return own;
  // A Category the company picked a Block for follows its Block's Typical, unless the company picked one too.
  const typicals = Object.fromEntries(Object.entries(own.typicals).filter(([category]) => !company.blocks[category]));
  return { blocks: { ...own.blocks, ...company.blocks }, typicals: { ...typicals, ...company.typicals } };
}

/** A row for each Category that came in with a pick made in this review. One left out says nothing about the next job. */
export function rowsToKeep(touched: ReadonlySet<string>, landed: CategoryPicks): { category: string; block_id: string; typical_id: string }[] {
  return [...touched].filter((category) => landed.blocks[category]).map((category) => ({ category, block_id: landed.blocks[category]!, typical_id: landed.typicals[category] ?? "" }));
}

async function companyId(): Promise<string | null> {
  if (!suiteState().online || !(await suiteSession())) return null;
  return (await getMyCompany())?.id ?? null;
}

/** The company's picks, or null with no company, no answer in time, or no internet. */
export async function readCompanyPicks(): Promise<CategoryPicks | null> {
  const read = async (): Promise<CategoryPicks | null> => {
    const id = await companyId();
    if (!id) return null;
    const { data, error } = await suiteTable(TABLE).select("category, block_id, typical_id").eq("organization_id", id);
    return error ? null : picksOfRows((data ?? []) as Row[]);
  };
  return Promise.race([read().catch(() => null), new Promise<null>((done) => setTimeout(() => done(null), WAIT_MS))]);
}

/** Keep what this review picked for the company. Quiet when it can't: this computer has the picks too. */
export async function saveCompanyPicks(rows: ReturnType<typeof rowsToKeep>): Promise<void> {
  if (rows.length === 0) return;
  try {
    const id = await companyId();
    if (id) await suiteTable(TABLE).upsert(rows.map((row) => ({ ...row, organization_id: id })), { onConflict: "organization_id,category" });
  } catch {
    // Offline, or the company's store is not there: the next import on this computer still starts on these.
  }
}
