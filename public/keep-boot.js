// A browser set to save nothing for this site (Chrome: "Don't allow sites to save data on your device") throws on every
// read of localStorage and sessionStorage, and Plot could not start. This page keeps them in memory instead, for as long
// as it is open; src/shell/keeps-nothing.ts says so on the page.
(function () {
  function blocked(name) {
    try { window[name].getItem("plot"); return false; } catch (error) { return true; }
  }
  if (!blocked("localStorage") && !blocked("sessionStorage")) return;
  function memory() {
    var kept = new Map();
    return Object.create({
      get length() { return kept.size; },
      key: function (at) { return Array.from(kept.keys())[at] ?? null; },
      getItem: function (key) { return kept.has(String(key)) ? kept.get(String(key)) : null; },
      setItem: function (key, value) { kept.set(String(key), String(value)); },
      removeItem: function (key) { kept.delete(String(key)); },
      clear: function () { kept.clear(); }
    });
  }
  ["localStorage", "sessionStorage"].forEach(function (name) {
    try { Object.defineProperty(window, name, { configurable: true, value: memory() }); } catch (error) { /* the page's guard says it stopped */ }
  });
  // The browser refuses its locks too, so every job looked open in another tab.
  try { Object.defineProperty(window.navigator, "locks", { configurable: true, value: undefined }); } catch (error) { /* stays */ }
  document.documentElement.dataset.keepsNothing = "";
})();
