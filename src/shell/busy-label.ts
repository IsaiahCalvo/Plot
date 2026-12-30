/**
 * What a button shows while it works, as Survey's BusyLabel: a ring over its own words, which stay
 * in place unseen, so the button keeps its width and pushes nothing beside it. A screen reader hears `doing`.
 */
export function busyLabelHtml(words: string, doing: string, busy: boolean): string {
  if (!busy) return words;
  return `<span class="busy-label"><span class="busy-label-off" aria-hidden="true">${words}</span><span class="busy-label-on"><span class="busy-ring" aria-hidden="true"></span><span class="sr-only">${doing}</span></span></span>`;
}

/** A button that changes its words in view: it is as wide as the longer of the two from the start. */
export function heldLabelHtml(words: string, other: string, swapped: boolean): string {
  const side = (html: string, on: boolean) => `<span class="${on ? "busy-label-on" : "busy-label-off"}"${on ? "" : ' aria-hidden="true"'}>${html}</span>`;
  return `<span class="busy-label">${side(words, !swapped)}${side(other, swapped)}</span>`;
}
