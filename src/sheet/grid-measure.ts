/**
 * Control sweep 6: the schedule grid fit each column to its words by setting
 * one hidden span and reading its width, once per header and cell. Each read
 * forced a layout, and opening the Cable Schedule froze the page 3 to 20 s.
 * This keeps every width it has read, and reads all new words in one go:
 * `readAll` sets them all, then reads them all, so the browser lays out once.
 */
export type Word = { readonly text: string; readonly medium: boolean };

export function wordMeasurer(readAll: (words: readonly Word[]) => readonly number[], keep = 20000) {
  const known = new Map<string, number>();
  const key = (word: Word): string => `${word.medium ? 1 : 0}|${word.text}`;
  const measure = (words: readonly Word[]): void => {
    const todo = new Map<string, Word>();
    for (const word of words) if (!known.has(key(word))) todo.set(key(word), word);
    if (todo.size === 0) return;
    if (known.size + todo.size > keep) known.clear();
    const list = [...todo.values()];
    const widths = readAll(list);
    list.forEach((word, i) => known.set(key(word), widths[i] ?? 0));
  };
  const width = (text: string, medium = false): number => {
    const word = { text, medium };
    if (!known.has(key(word))) measure([word]);
    return known.get(key(word)) ?? 0;
  };
  return { measure, width };
}
