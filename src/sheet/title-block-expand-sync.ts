import { armFields } from "./title-block-fields.ts";
import { copyOf, floatStrip, innerOf } from "./title-block-expand-view.ts";
import { JOB_NUMBER, ensureJobLine, markJobLine } from "./title-block-job-line.ts";

/**
 * After a paint, the big copy shows what the Sheet's title block says. The
 * Sheet's strip is painted from the job, so this is how an undo, a change
 * from the right panel or another Sheet's words reach the copy. The field he
 * is typing in is left alone: his words are already the newest.
 *
 * When the two no longer hold the same fields (another Sheet with more
 * revision rows), the copy is taken again from the Sheet.
 */
export function mirrorFromSheet(strip: HTMLElement, host: HTMLElement): void {
  const float = floatStrip(host);
  const sheetInner = innerOf(strip);
  const floatInner = innerOf(float);
  if (!float || !sheetInner || !floatInner) return;
  // A paint draws the Sheet's strip with no job number line when the job has none; both keep the place to type one.
  ensureJobLine(sheetInner);
  ensureJobLine(floatInner);
  const from = [...sheetInner.querySelectorAll<HTMLElement>("[data-field]")];
  const to = [...floatInner.querySelectorAll<HTMLElement>("[data-field]")];
  const same = from.length === to.length && from.every((el, i) => el.dataset.field === to[i]?.dataset.field);
  if (!same) {
    const fresh = innerOf(copyOf(sheetInner, false));
    if (!fresh) return;
    floatInner.replaceWith(fresh);
    armFields(float);
    return;
  }
  const active = document.activeElement;
  from.forEach((source, i) => {
    const target = to[i]!;
    if (target === active) return;
    if (target.textContent !== source.textContent) target.textContent = source.textContent;
    const style = source.getAttribute("style");
    if (target.getAttribute("style") !== style) {
      if (style === null) target.removeAttribute("style");
      else target.setAttribute("style", style);
    }
    target.classList.toggle("is-cut", source.classList.contains("is-cut"));
    if (target.dataset.field === JOB_NUMBER) markJobLine(target);
  });
}
