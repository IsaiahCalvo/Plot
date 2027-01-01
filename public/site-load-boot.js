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
  var root = document.documentElement;
  var STAY = root && root.dataset && root.dataset.keepsNothing !== undefined ? "" : window.kalvoeDesktop ? " Your jobs stay saved on this computer." : " Your jobs stay saved in this browser.";
  var AGAIN = "plot.load-again";
  var FIRST = "plot.load-first-miss";
  var LOAD = /dynamically imported module|Importing a module script failed|Failed to load module script|Unable to preload|Setting up fake worker failed|Loading chunk|ChunkLoadError/i;
  // The page's own stylesheet is missing: the app would draw with no looks at all.
  var bare = false;
  // Somebody pressed something: from here on a reload could cost them a step.
  var touched = false;
  ["pointerdown", "keydown", "drop"].forEach(function (type) { window.addEventListener(type, function () { touched = true; }, true); });
  function started() { return !bare && Boolean(document.querySelector("#app .app")); }
  function quiet() { return !started() || !touched; }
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
  // all its files (seen Dec 22, 2026). Ask for the missing file every two
  // seconds and load the page again as soon as it is there; every ten seconds
  // load it anyway, as another file may be what is wrong. Stop after two minutes.
  function keepTrying(file) {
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
    var left = 5;
    function again() {
      if (window.navigator.onLine !== false && (bare || quiet())) location.reload();
    }
    function ask() {
      left -= 1;
      if (left <= 0) return again();
      if (!file || !window.fetch) return void setTimeout(ask, 2000);
      window.fetch(file, { method: "HEAD", cache: "no-store" }).then(function (answer) {
        // A page in place of the file is the site's own "not found".
        if (answer.ok && !/html/i.test(answer.headers.get("content-type") || "")) again();
        else setTimeout(ask, 2000);
      }, function () { setTimeout(ask, 2000); });
    }
    setTimeout(ask, 2000);
    return true;
  }
  function show(kind, detail, file) {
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
      // Nobody has pressed anything yet, so nothing can be lost: load it again once the part is there.
      if (kind === "load" && !touched) keepTrying(file);
      return;
    }
    var note = line("div", "boot-note", "");
    note.setAttribute("role", "alert");
    note.setAttribute("data-load-failure", kind);
    if (kind === "error") {
      note.append(line("h1", "", "Plot stopped while it was starting"), line("p", "", "Reload the page to try again." + STAY));
    } else {
      note.append(line("h1", "", "Plot didn't load"), line("p", "", "A file it needs is missing, or the connection dropped. Reload the page to try again. If you see this again, the site is missing a file."));
      if (kind === "load" && keepTrying(file)) note.append(line("p", "", "Plot also tries again by itself every few seconds."));
    }
    if (detail) note.append(line("p", "boot-file", detail));
    note.append(reloadButton());
    app.replaceChildren(note);
  }
  /** The address in a browser's own words for a part that failed. */
  function named(message) {
    var found = /https?:\/\/[^\s"')]+/.exec(message);
    return found ? found[0] : "";
  }
  function fileOf(url) {
    var at = String(url || "").split("?")[0].split("/");
    return at.slice(-2).join("/");
  }
  window.addEventListener("error", function (event) {
    var target = event.target;
    if (target && target !== window && (target.tagName === "SCRIPT" || (target.tagName === "LINK" && /stylesheet|modulepreload/.test(target.rel)))) {
      var file = target.src || target.href;
      if (target.rel === "stylesheet" && document.readyState !== "complete") bare = true;
      // Once the app runs, a step that catches the failure says so itself.
      if (!started()) show("load", "Missing: " + fileOf(file), file);
    } else if ((event.error || event.message) && !/ResizeObserver/.test(String(event.message))) {
      var message = String((event.error && event.error.message) || event.message || "");
      if (LOAD.test(message)) show("load", message, named(message));
      else if (!started()) show("error", message);
    }
  }, true);
  window.addEventListener("unhandledrejection", function (event) {
    var message = String((event.reason && event.reason.message) || event.reason || "");
    if (LOAD.test(message)) show("load", message, named(message));
    else if (!started()) show("error", message);
  });
  window.addEventListener("vite:preloadError", function (event) {
    var message = String((event.payload && event.payload.message) || "");
    if (!started()) show("load", message, named(message));
  });
  window.__plotLoadFailure = show;
})();
