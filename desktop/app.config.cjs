// What differs between the suite's desktop shells. Everything else in this
// folder is the same text in Walkthru and Plot.
module.exports = {
  name: "Plot",
  origin: "https://plot.kalvoe.com",
  releases: "https://plot.kalvoe.com/desktop-app.html",
  // Where a computer without the app gets it.
  notKept: [/^desktop-app\./],
};
