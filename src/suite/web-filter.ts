/**
 * A company's web filter answers in our server's place with a web page of its own: a 403 or 404, or a plain 200
 * (KAL-1016). The sign-in library takes a 4xx to a renewal as "this key is dead" and signs him out, in all three
 * apps, since they share one sign-in. Our server never sends a web page to these calls, so one counts as no connection.
 */
export function isFilterPage(reply: Response): boolean {
  return reply.status < 500 && /^\s*text\/html\b/i.test(reply.headers.get("content-type") ?? "");
}

/** The answer, or a lost connection in the browser's own words when a web filter gave it. */
export function fromOurServer(reply: Response): Response {
  if (isFilterPage(reply)) throw new TypeError("Failed to fetch");
  return reply;
}

export const fetchPastFilter: typeof fetch = async (input, init) => fromOurServer(await fetch(input, init));
