const KEY = "plot.oauth-intent";
const PARAMS = ["project", "walk", "transfer", "job", "plot"] as const;

export function saveOAuthIntent(storage: Storage, search: string, openPath?: string | null): void {
  const current = new URLSearchParams(search);
  if (openPath && !current.has("plot")) current.set("plot", openPath);
  const intent = new URLSearchParams();
  for (const key of PARAMS) {
    const value = current.get(key);
    if (value) intent.set(key, value);
  }
  storage.setItem(KEY, intent.toString());
}

/** A trip to sign in is under way, or came back with nobody signed in. */
export function hasOAuthIntent(storage: Storage): boolean {
  return storage.getItem(KEY) !== null;
}

export function clearOAuthIntent(storage: Storage): void {
  storage.removeItem(KEY);
}

export function takeOAuthIntent(storage: Storage, url: URL): boolean {
  const saved = storage.getItem(KEY);
  if (saved === null) return false;
  clearOAuthIntent(storage);
  const intent = new URLSearchParams(saved);
  for (const key of PARAMS) {
    const value = intent.get(key);
    if (value && !url.searchParams.has(key)) url.searchParams.set(key, value);
  }
  return true;
}
