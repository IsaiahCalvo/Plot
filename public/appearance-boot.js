(function () {
  var theme = "dark";
  try {
    var choice = localStorage.getItem("plot.appearance");
    if (choice === "light" || (choice === "system" && !matchMedia("(prefers-color-scheme: dark)").matches)) theme = "light";
  } catch (error) {}
  document.documentElement.setAttribute("data-theme", theme);
})();
