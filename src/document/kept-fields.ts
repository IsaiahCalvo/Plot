/**
 * Fields a newer Plot wrote that this one does not know (issue 771).
 *
 * The reader builds each part of a job from the fields it knows, so an older
 * Plot used to drop the rest and save the file without them. Now it sets them
 * aside on the job (`keptFields`), and the writer puts each back where it came
 * from: the file's own top level, the Project, a Sheet or a Block.
 *
 * "Does not know" means the reader never looked at the field. That can't go out
 * of date the way a typed list of names would, and an old field the reader does
 * look at, to move it somewhere new, is never written back.
 */
export type Fields = Readonly<Record<string, unknown>>;

export type KeptFields = {
  readonly file?: Fields;
  readonly project?: Fields;
  /** By Sheet id. */
  readonly sheets?: Readonly<Record<string, Fields>>;
  /** By Block (Device) id. */
  readonly devices?: Readonly<Record<string, Fields>>;
};

type Raw = Record<string, unknown>;
type Part = keyof KeptFields;

const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);

/** Watches the reader and reports the fields it passed over. */
export function watchFields(raw: Raw): { readonly raw: Raw; kept(): KeptFields | undefined } {
  const seen: { part: Part; id: string; source: Raw; read: Set<string> }[] = [];
  const watch = (part: Part, value: unknown, overrides: Raw = {}): unknown => {
    if (!isRecord(value)) return value;
    const read = new Set<string>();
    seen.push({ part, id: typeof value.id === "string" ? value.id : "", source: value, read });
    return new Proxy(value, {
      get(target, key) {
        if (typeof key !== "string") return Reflect.get(target, key);
        read.add(key);
        return Object.hasOwn(overrides, key) ? overrides[key] : target[key];
      },
      has(target, key) {
        if (typeof key === "string") read.add(key);
        return Reflect.has(target, key);
      },
    });
  };

  const overrides: Raw = {};
  if (isRecord(raw.project)) overrides.project = watch("project", raw.project);
  if (Array.isArray(raw.devices)) overrides.devices = raw.devices.map((device) => watch("devices", device));
  if (Array.isArray(raw.sections)) {
    overrides.sections = raw.sections.map((section: unknown) =>
      isRecord(section) && Array.isArray(section.sheets)
        ? { ...section, sheets: section.sheets.map((sheet) => watch("sheets", sheet)) }
        : section,
    );
  }
  const watched = watch("file", raw, overrides) as Raw;
  // The caller has read these already: what the file is, and the plan files it shares.
  for (const key of ["kind", "version", "files", "keptFields"]) seen.at(-1)!.read.add(key);

  return {
    raw: watched,
    kept() {
      // A job sent between the desk and the server still has them set aside.
      const before = isRecord(raw.keptFields) ? raw.keptFields : {};
      const out: { file?: Raw; project?: Raw; sheets?: Record<string, Fields>; devices?: Record<string, Fields> } = {};
      for (const part of ["file", "project"] as const) {
        if (isRecord(before[part])) out[part] = { ...before[part] };
      }
      for (const part of ["sheets", "devices"] as const) {
        const parts = before[part];
        if (isRecord(parts)) out[part] = Object.fromEntries(Object.entries(parts).filter(([, fields]) => isRecord(fields))) as Record<string, Fields>;
      }
      for (const { part, id, source, read } of seen) {
        const left = Object.keys(source).filter((key) => !read.has(key) && source[key] !== undefined);
        if (left.length === 0) continue;
        const fields = Object.fromEntries(left.map((key) => [key, source[key]]));
        if (part === "file" || part === "project") out[part] = { ...out[part], ...fields };
        else if (id) out[part] = { ...out[part], [id]: { ...out[part]?.[id], ...fields } };
      }
      return Object.keys(out).length > 0 ? out : undefined;
    },
  };
}

type Kept = { readonly keptFields?: KeptFields };
type Written = Kept & {
  readonly project: object;
  readonly sections: readonly { readonly sheets: readonly { readonly id: string }[] }[];
  readonly devices: readonly { readonly id: string }[];
  readonly lockedSources?: Readonly<Record<string, Kept>>;
};

/** The job as it goes to the file: each kept field back in its place. A field this Plot writes itself wins. */
export function withKeptFields<T extends object>(document: T): T {
  const job = document as T & Written;
  const locked = job.lockedSources;
  const lockedKept = locked && Object.values(locked).some((copy) => copy.keptFields);
  if (!job.keptFields && !lockedKept) return document;
  const { keptFields: kept = {}, ...rest } = job as Written;
  const { sheets, devices } = kept;
  const back = <P extends { readonly id: string }>(part: P, fields: Readonly<Record<string, Fields>>): P =>
    Object.hasOwn(fields, part.id) ? { ...fields[part.id], ...part } : part;
  return {
    ...rest,
    ...(kept.project ? { project: { ...kept.project, ...job.project } } : {}),
    ...(sheets ? { sections: job.sections.map((section) => ({ ...section, sheets: section.sheets.map((sheet) => back(sheet, sheets)) })) } : {}),
    ...(devices ? { devices: job.devices.map((device) => back(device, devices)) } : {}),
    ...(lockedKept ? { lockedSources: Object.fromEntries(Object.entries(locked).map(([id, copy]) => [id, withKeptFields(copy)])) } : {}),
    ...Object.fromEntries(Object.entries(kept.file ?? {}).filter(([key]) => !(key in rest))),
  } as unknown as T;
}
