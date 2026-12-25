// Appearance (src/shell/appearance.ts): the mode is on <html> before the first paint.
// The suite's key, kalvoe.appearance, shared with Survey and Walkthru; Plot's old
// plot.appearance is read when the shared key is not set yet. Dark until a choice is saved.
(function () {
  var theme = "dark";
  try {
    var choice = localStorage.getItem("kalvoe.appearance");
    if (choice === null) choice = localStorage.getItem("plot.appearance");
    if (choice === "light" || (choice === "system" && !matchMedia("(prefers-color-scheme: dark)").matches)) theme = "light";
  } catch (error) {}
  document.documentElement.setAttribute("data-theme", theme);
})();
