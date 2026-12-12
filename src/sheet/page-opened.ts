/** Double-clicks a page's own handler already answered by opening its item (a wall box's card): the desk then only goes into the Viewport. */
const opened = new WeakSet<Event>();
export function markOpened(event: Event): void {
  opened.add(event);
}
export function wasOpened(event: Event): boolean {
  return opened.has(event);
}
