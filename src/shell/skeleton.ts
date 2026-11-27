/**
 * Loading skeletons, copied from Survey (src/components/Skeleton.jsx, owner
 * 2026-11-27: "Survey needs to be treated as the standard"). Placeholders are
 * shaped like the real rows, so nothing moves when the data lands. The group
 * waits SKELETON_SHOW_AFTER_MS (a fast load shows nothing), then fades in.
 * The blocks stay still: Survey has no shimmer anywhere. Styles:
 * src/styles/skeleton.css.
 */

/** Survey's wait before a skeleton shows (Skeleton.jsx). */
export const SKELETON_SHOW_AFTER_MS = 300;

// Survey's fixed "random" widths, so rows look like text but never move between paints.
const WIDTHS = [62, 48, 71, 55, 66, 43, 58, 69, 51, 60];

/** A text-like width for row `i`, the same list Survey uses. */
export function skeletonWidth(i: number, scale = 1): string {
  return `${Math.round(WIDTHS[i % WIDTHS.length]! * scale)}%`;
}

type Size = number | string;
const px = (value: Size): string => (typeof value === "number" ? `${value}px` : value);

/** One grey block (Survey's SkeletonBlock). `paper` is a page or file thumbnail. */
export function skeletonBlockHtml(input: { w?: Size; h?: Size; round?: boolean; paper?: boolean; className?: string; radius?: number } = {}): string {
  const cls = ["sk-block", input.round ? "is-round" : "", input.paper ? "is-paper" : "", input.className ?? ""].filter(Boolean).join(" ");
  const radius = input.radius === undefined ? "" : `border-radius:${input.radius}px;`;
  return `<span aria-hidden="true" class="${cls}" style="width:${px(input.w ?? "100%")};height:${px(input.h ?? 10)};${radius}"></span>`;
}

/**
 * The announced wrapper (Survey's Skeleton): one status for screen readers,
 * fading in after the wait. `inner` is the shaped rows.
 */
export function skeletonHtml(input: { label?: string; className?: string; tag?: "div" | "ul"; inner: string; immediate?: boolean }): string {
  const tag = input.tag ?? "div";
  const label = input.label ?? "Loading…";
  const immediate = input.immediate ? ` data-sk-immediate="true"` : "";
  const hidden = tag === "ul" ? `<li class="sk-visually-hidden">${label}</li>` : `<span class="sk-visually-hidden">${label}</span>`;
  const cls = `sk ${input.className ?? ""}`.trim();
  return `<${tag} class="${cls}" role="status" aria-live="polite" aria-busy="true" data-skeleton="true"${immediate}>${hidden}${input.inner}</${tag}>`;
}

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/**
 * The Projects page before the job list has come back: the table's head and
 * rows at their real heights (28px head, 36px rows), so the real list drops in
 * without a jump, and "No Projects yet" never flashes on a job list that is
 * only slow.
 */
export function landingSkeletonHtml(rows = 6): string {
  const inner = `
          <div class="sk-landing-cols" aria-hidden="true">
            <span></span>${skeletonBlockHtml({ w: 34, h: 8 })}${skeletonBlockHtml({ w: 52, h: 8 })}${skeletonBlockHtml({ w: 36, h: 8, className: "sk-end" })}<span></span>
          </div>
          <div class="sk-landing-list" aria-hidden="true">${range(rows)
            .map(
              (i) => `
            <div class="sk-landing-row">${skeletonBlockHtml({ w: 12, h: 15, paper: true })}${skeletonBlockHtml({ w: skeletonWidth(i), h: 11 })}${skeletonBlockHtml({ w: i % 3 === 1 ? 0 : skeletonWidth(i + 2, 0.9), h: 9 })}${skeletonBlockHtml({ w: 56, h: 9, className: "sk-end" })}<span></span></div>`,
            )
            .join("")}
          </div>`;
  return skeletonHtml({ label: "Loading Projects…", className: "sk-landing", inner });
}

/** A short list of one-line rows in a dialog (Survey's ListRowsSkeleton, bare). */
export function listRowsSkeletonHtml(input: { rows?: number; label?: string; className?: string } = {}): string {
  const rows = input.rows ?? 2;
  const inner = range(rows)
    .map((i) => `<li class="sk-list-row" aria-hidden="true">${skeletonBlockHtml({ w: 14, h: 14, radius: 3 })}${skeletonBlockHtml({ w: skeletonWidth(i, 0.8), h: 11 })}</li>`)
    .join("");
  return skeletonHtml({ label: input.label ?? "Loading…", className: `sk-list ${input.className ?? ""}`.trim(), tag: "ul", inner });
}
