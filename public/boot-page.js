/* Which screen this start leads to, for the rails on the first frame
   (rail-paint.js): the job this tab had open, or Home. */
(function () {
  try {
    if (!/^\/(?:index\.html|site(?:\.html)?)?$/.test(window.location.pathname)) return;
    var search = new URLSearchParams(window.location.search);
    // A hand-off or a sign-in return leads somewhere else first.
    if (/[?#&](?:code|access_token|token_hash|error|walk|transfer)=/.test(window.location.search + window.location.hash)) return;
    var saved = JSON.parse(window.sessionStorage.getItem("plot.session.v1") || "null");
    var job = search.has("plot") || Boolean(saved && typeof saved.openPath === "string" && saved.openPath && !search.has("project"));
    document.documentElement.setAttribute("data-boot-page", job ? "doc" : "home");
  } catch (error) {
    // Unsure: the app draws its own.
  }
})();
