/* Which screen this start leads to, for the rails on the first frame
   (rail-paint.js): the job this tab had open, or Home. And the last press before
   the app is up, for the real thing in that spot (src/shell/early-press.ts). */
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
(function () {
  var root = document.documentElement;
  function keep(event) {
    if (root.hasAttribute("data-booted")) { document.removeEventListener("click", keep, true); return; }
    if (!event.isTrusted) return;
    var real = event.target instanceof Element && event.target.closest("button, a, input, select, textarea, [role=button]");
    window.plotEarlyPress = real || event.button !== 0 ? null
      : { x: event.clientX, y: event.clientY, wide: window.innerWidth, high: window.innerHeight, at: Date.now() };
  }
  document.addEventListener("click", keep, true);
})();
