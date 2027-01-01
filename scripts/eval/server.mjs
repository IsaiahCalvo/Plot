// A stand-in for the suite's server: made-up people, one Project, its jobs and files. Nothing here leaves the computer.
export const ANN = { id: "11111111-1111-4111-8111-111111111111", email: "ann@example.test", name: "Ann Test" };
export const SCHOOL = "aaaaaaaa-0000-4000-8000-000000000001";
const FILES = "https://files.kalvoe.com/";
const OPEN = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" };

const part = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
let made = 0;
export function session(who = ANN, seconds = 3600) {
  const ends = Math.floor(Date.now() / 1000) + seconds;
  return {
    access_token: `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: who.id, email: who.email, exp: ends, aud: "authenticated", role: "authenticated", session_id: `s-${who.id}`, jti: String(made += 1) })}.c2ln`,
    token_type: "bearer", expires_in: seconds, expires_at: ends, refresh_token: `r-${who.id}`,
    user: { id: who.id, aud: "authenticated", role: "authenticated", email: who.email, user_metadata: { full_name: who.name, first_name: who.name.split(" ")[0], last_name: "Test" }, app_metadata: { provider: "email" }, identities: [], created_at: "2026-01-01T00:00:00Z" },
  };
}

/** `down`: no answer at all. `holding`: a file on its way up never lands, and `held` counts them. `broken`: every answer is a 500. `filtered`: a company's web filter answers with a page of its own, under this status. `slow`: each answer waits that many ms. `role`: what Ann may do. `finished`: keys the server no longer takes. `taken`: job ids that a Project Ann can't see holds. `same`: another window's server, for two people on one job. */
export async function standIn(context, same = null) {
  const server = same ?? { down: false, holding: false, held: 0, broken: false, filtered: 0, slow: 0, role: "owner", signedOut: false, finished: new Set(), taken: new Set(), jobs: [], files: {}, transfers: [], documents: [], walks: [], calls: [], opened: [] };
  // The other two apps, as a page that only notes what address it was opened with.
  await context.route(/^https:\/\/(survey|walkthru)\.kalvoe\.com/, (route) => {
    server.opened.push(route.request().url());
    return route.fulfill({ status: 200, contentType: "text/html", body: "<title>The other app</title>" });
  });
  await context.route(/supabase\.co|files\.kalvoe\.com/, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const say = (status, body) => route.fulfill({ status, headers: { ...OPEN, "content-type": "application/json" }, body: JSON.stringify(body) });
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: OPEN });
    if (server.slow) await new Promise((done) => setTimeout(done, server.slow));
    if (server.down) return route.abort("connectionrefused").catch(() => {});
    if (server.broken) return say(500, { code: "XX000", message: "internal error: relation pg_toast_2619 does not exist" });
    if (server.filtered) return route.fulfill({ status: server.filtered, headers: { ...OPEN, "content-type": "text/html; charset=utf-8" }, body: "<!DOCTYPE html><html><head><title>Blocked</title></head><body><h1>Access denied by your organization's web filter</h1></body></html>" });
    let body = {};
    try { body = request.postDataJSON() ?? {}; } catch { /* a file */ }
    server.calls.push(`${request.method()} ${url.pathname}${body.op ? ` ${body.op}` : ""}`);
    if (url.href.startsWith(FILES)) {
      const key = decodeURIComponent(url.pathname.slice(1));
      if (request.method() === "PUT" && server.holding) { server.held += 1; return; }
      if (request.method() === "PUT") { server.files[key] = request.postDataBuffer(); return route.fulfill({ status: 200, headers: OPEN, body: "" }); }
      return server.files[key] ? route.fulfill({ status: 200, headers: OPEN, body: server.files[key] }) : route.fulfill({ status: 404, headers: OPEN });
    }
    if (url.pathname.startsWith("/auth/v1/token")) return server.signedOut ? say(400, { code: 400, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token: Refresh Token Not Found" }) : say(200, session());
    if (url.pathname.startsWith("/auth/v1/logout")) return route.fulfill({ status: 204, headers: OPEN });
    if (server.signedOut) return say(401, { code: "PGRST301", message: "JWT expired" });
    if (server.finished.has((request.headers().authorization ?? "").replace("Bearer ", ""))) return say(401, { code: "PGRST303", message: "JWT expired" });
    if (url.pathname.startsWith("/auth/v1/user")) return say(200, session().user);
    const mine = server.role ? [{ project_id: SCHOOL, name: "Hill School", role: server.role }] : [];
    const write = server.role === "owner" || server.role === "editor";
    switch (url.pathname.split("/").pop()) {
      case "plot_my_projects": return say(200, mine);
      case "plot_list_jobs": case "plot_list_jobs_with_state": return say(200, server.role ? server.jobs.map((job) => ({ ...job, can_manage: write })) : []);
      case "plot_save_job": {
        if (!write) return say(403, { code: "42501", message: "new row violates row-level security policy" });
        if (server.taken.has(body.p_id)) return say(403, { code: "42501", message: 'new row violates row-level security policy (USING expression) for table "jobs"' });
        const had = server.jobs.find((job) => job.id === body.p_id);
        server.jobs = [...server.jobs.filter((job) => job !== had), { id: body.p_id, project_id: body.p_project_id, name: body.p_name, file_name: body.p_file_name, sheets: body.p_sheets, devices: body.p_devices, revision: body.p_revision, saved_at: body.p_saved_at, updated_at: new Date().toISOString(), created_at: "2026-12-01T00:00:00Z", file_key: had?.file_key ?? null, file_bytes: 1000, created_by: ANN.id }];
        return say(200, null);
      }
      case "plot_remove_job": server.jobs = server.jobs.filter((job) => job.id !== body.p_id); return say(200, null);
      case "my_effective_tier": return say(200, "pro");
      case "has_walkthru_paid_plan": return say(200, false);
      case "suite_list_project_assets": return say(200, { documents: server.documents, walkthroughs: server.walks });
      case "projects": return say(200, mine.map((row) => ({ id: row.project_id, name: row.name, user_id: ANN.id, owner_id: ANN.id, created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z" })));
      case "plot-job-file": {
        const job = server.role ? server.jobs.find((one) => one.id === body.jobId) : null;
        if (!job) return say(403, { error: "not_allowed" });
        if (body.op === "upload") { const key = `jobs/${body.jobId}/${body.revision}.plt`; return say(200, { stored: true, url: FILES + encodeURIComponent(key), key }); }
        if (body.op === "commit") { job.file_key = body.key; return say(200, { stored: true }); }
        return job.file_key ? say(200, { stored: true, url: FILES + encodeURIComponent(job.file_key), key: job.file_key }) : say(404, { error: "no_file" });
      }
      case "suite-transfer": {
        if (body.op === "list") return say(200, { transfers: server.transfers.filter((row) => row.done) });
        if (body.op === "upload") {
          const id = `bbbbbbbb-0000-4000-8000-${String(server.transfers.length + 1).padStart(12, "0")}`;
          server.transfers.push({ id, project_id: body.projectId ?? null, source_app: body.sourceApp, target_app: body.targetApp, title: body.title, bytes: body.bytes, metadata: body.metadata, created_at: new Date().toISOString() });
          return say(200, { transferId: id, uploadUrl: `${FILES}transfer-${id}` });
        }
        const row = server.transfers.find((one) => one.id === body.transferId);
        if (!row) return say(404, { error: "not_found" });
        if (body.op === "commit") { row.done = true; return say(200, { ok: true, transferId: row.id }); }
        return say(200, { transferId: row.id, projectId: row.project_id, targetApp: row.target_app, sourceApp: row.source_app, kind: "kvjob", bytes: row.bytes, metadata: row.metadata, downloadUrl: `${FILES}transfer-${row.id}` });
      }
      default: return say(200, url.pathname.includes("/rpc/") ? null : []);
    }
  });
  server.signIn = (page) => page.evaluate((kept) => localStorage.setItem("kv_sb_auth", kept), JSON.stringify(session()));
  return server;
}
