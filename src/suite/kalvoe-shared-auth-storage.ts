export const AUTH_STORAGE_KEY = "kv_sb_auth";
const LEGACY_KEY = "plot.suite.auth";
const COOKIE_FLAGS = "Domain=.kalvoe.com; Path=/; SameSite=Lax; Secure";
const CHUNK_SIZE = 3000;
const MAX_CHUNKS = 16;

function usesSharedCookies(): boolean {
  const host = window.location.hostname;
  return host === "kalvoe.com" || host.endsWith(".kalvoe.com");
}

function cookie(name: string, value: string, age: number): void {
  document.cookie = `${name}=${value}; Max-Age=${age}; ${COOKIE_FLAGS}`;
}

function readCookies(): Map<string, string> {
  return new Map(document.cookie.split(/;\s*/).map((entry) => {
    const separator = entry.indexOf("=");
    return [entry.slice(0, separator), entry.slice(separator + 1)];
  }));
}

function readSharedSession(): string | null {
  const entries = readCookies();
  const chunks: string[] = [];
  for (let index = 0; index < MAX_CHUNKS; index++) {
    const chunk = entries.get(`${AUTH_STORAGE_KEY}.${index}`);
    if (chunk === undefined) break;
    chunks.push(chunk);
  }
  const encoded = chunks.length ? chunks.join("") : entries.get(AUTH_STORAGE_KEY);
  try { return encoded === undefined ? null : decodeURIComponent(encoded); } catch { return null; }
}

export const kalvoeSharedAuthStorage = {
  getItem(key: string): string | null {
    if (typeof window === "undefined") return null;
    if (key !== AUTH_STORAGE_KEY) return window.localStorage.getItem(key);
    const shared = usesSharedCookies();
    const current = shared ? readSharedSession() : window.localStorage.getItem(key);
    if (current !== null) return current;
    const legacy = window.localStorage.getItem(LEGACY_KEY);
    if (legacy !== null) {
      kalvoeSharedAuthStorage.setItem(key, legacy);
      if (!shared || readSharedSession() === legacy) window.localStorage.removeItem(LEGACY_KEY);
    }
    return legacy;
  },

  setItem(key: string, value: string): void {
    if (typeof window === "undefined") return;
    if (key !== AUTH_STORAGE_KEY || !usesSharedCookies()) {
      window.localStorage.setItem(key, value);
    } else {
      const encoded = encodeURIComponent(value);
      if (encoded.length > CHUNK_SIZE * MAX_CHUNKS) throw new Error("The shared session is too large to store.");
      const old = readCookies();
      for (let index = 0; index < MAX_CHUNKS; index++) {
        const name = `${key}.${index}`;
        const chunk = encoded.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE);
        if (chunk) cookie(name, chunk, 34560000);
        else if (old.has(name)) cookie(name, "", 0);
      }
      if (old.has(key)) cookie(key, "", 0);
    }
  },

  removeItem(key: string): void {
    if (typeof window === "undefined") return;
    if (key === AUTH_STORAGE_KEY && usesSharedCookies()) {
      cookie(key, "", 0);
      for (let index = 0; index < MAX_CHUNKS; index++) cookie(`${key}.${index}`, "", 0);
    }
    window.localStorage.removeItem(key);
    if (key === AUTH_STORAGE_KEY) window.localStorage.removeItem(LEGACY_KEY);
  },
};


/** Supabase stores the user alongside its tokens. Read only the id for account changes. */
export function storedSuiteUserId(value: string | null): string | null {
  if (!value) return null;
  try {
    const session = JSON.parse(value);
    return typeof session?.user?.id === "string" ? session.user.id : null;
  } catch {
    return null;
  }
}
