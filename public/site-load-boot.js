/* A wrong or old address: say so instead of opening Home under it (Survey #2595, the same page in all three apps).
   Here and not in _redirects, because a 404.html at the top would also catch /teams (docs/deploy/cloudflare-pages.md). */
(function () {
  if (/^\/(?:index\.html|site(?:\.html)?|not-found(?:\.html)?|teams\/?)?$/.test(location.pathname)) return;
  if (/[?#&](?:code|access_token|token_hash|error)=/.test(location.search + location.hash)) return;
  window.stop();
  location.replace("/not-found.html");
})();
(function () {
  var shown = false;
  var STAY = window.kalvoeDesktop ? " Your jobs stay saved on this computer." : " Your jobs stay saved in this browser.";
  var AGAIN = "plot.load-again";
  var FIRST = "plot.load-first-miss";
  var LOAD = /dynamically imported module|Importing a module script failed|Failed to load module script|Unable to preload|Setting up fake worker failed|Loading chunk|ChunkLoadError/i;
  function started() { return Boolean(document.querySelector("#app .app")); }
  function reloadButton() {
    var button = document.createElement("button");
    button.type = "button";
    button.textContent = "Reload";
    button.onclick = function () { location.reload(); };
    return button;
  }
  function line(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text;
    return node;
  }
  // A release can swap the files while the page is still loading. Load it once
  // more before saying anything: the page itself is never cached. Once the app
  // runs it never reloads by itself, so nobody loses the step they are on.
  function triedAgain() {
    try {
      if (window.navigator.onLine === false) return false;
      var last = Number(window.sessionStorage.getItem(AGAIN)) || 0;
      if (Date.now() - last < 20000) return false;
      window.sessionStorage.setItem(AGAIN, String(Date.now()));
    } catch (error) {
      return false;
    }
    location.reload();
    return true;
  }
  // Right after a release the site can serve the new page about a minute before
  // all its files (seen Dec 22, 2026). Keep trying for two minutes, then stop.
  function keepTrying() {
    try {
      if (window.navigator.onLine === false) return false;
      var now = Date.now();
      var first = Number(window.sessionStorage.getItem(FIRST)) || 0;
      if (now - first > 600000) {
        first = now;
        window.sessionStorage.setItem(FIRST, String(now));
      }
      if (now - first > 120000) return false;
    } catch (error) {
      return false;
    }
    setTimeout(function () {
      if (window.navigator.onLine !== false && !started()) location.reload();
    }, 10000);
    return true;
  }
  function show(kind, detail) {
    if (shown) return;
    if (kind === "load" && !started() && triedAgain()) {
      shown = true;
      return;
    }
    var app = document.getElementById("app");
    if (!app) return;
    shown = true;
    if (started()) {
      var banner = line("div", "load-banner", "");
      banner.setAttribute("role", "alert");
      banner.setAttribute("data-load-failure", "banner");
      if (window.navigator && window.navigator.onLine === false) {
        // No Reload with no internet: it would lose the page. The step works again once the internet is back.
        var gone = function () { banner.remove(); shown = false; };
        var close = line("button", "", "Close");
        close.type = "button";
        close.onclick = gone;
        banner.append(line("span", "", "You're offline, and that step needs a part of Plot that isn't here yet. Try it again when you're back online."), close);
        window.addEventListener("online", gone);
      } else {
        banner.append(line("span", "", "Part of Plot didn't load, so that step stopped. Reload the page to try again." + STAY), reloadButton());
      }
      document.body.append(banner);
      return;
    }
    var note = line("div", "boot-note", "");
    note.setAttribute("role", "alert");
    note.setAttribute("data-load-failure", kind);
    if (kind === "error") {
      note.append(line("h1", "", "Plot stopped while it was starting"), line("p", "", "Reload the page to try again." + STAY));
    } else {
      note.append(line("h1", "", "Plot didn't load"), line("p", "", "A file it needs is missing, or the connection dropped. Reload the page to try again. If you see this again, the site is missing a file."));
      if (kind === "load" && keepTrying()) note.append(line("p", "", "Plot also tries again by itself every few seconds."));
    }
    if (detail) note.append(line("p", "boot-file", detail));
    note.append(reloadButton());
    app.replaceChildren(note);
  }
  function fileOf(url) {
    var at = String(url || "").split("?")[0].split("/");
    return at.slice(-2).join("/");
  }
  window.addEventListener("error", function (event) {
    var target = event.target;
    if (target && target !== window && (target.tagName === "SCRIPT" || (target.tagName === "LINK" && /stylesheet|modulepreload/.test(target.rel)))) {
      // Once the app runs, a step that catches the failure says so itself.
      if (!started()) show("load", "Missing: " + fileOf(target.src || target.href));
    } else if ((event.error || event.message) && !/ResizeObserver/.test(String(event.message))) {
      var message = String((event.error && event.error.message) || event.message || "");
      if (LOAD.test(message)) show("load", message);
      else if (!started()) show("error", message);
    }
  }, true);
  window.addEventListener("unhandledrejection", function (event) {
    var message = String((event.reason && event.reason.message) || event.reason || "");
    if (LOAD.test(message)) show("load", message);
    else if (!started()) show("error", message);
  });
  window.addEventListener("vite:preloadError", function (event) {
    if (!started()) show("load", String((event.payload && event.payload.message) || ""));
  });
  window.__plotLoadFailure = show;
})();
