(function () {
  var theme = "light";
  try {
    var choice = localStorage.getItem("plot.appearance");
    if (choice === "dark" || (choice === "system" && matchMedia("(prefers-color-scheme: dark)").matches)) theme = "dark";
  } catch (error) {}
  document.documentElement.setAttribute("data-theme", theme);
})();
