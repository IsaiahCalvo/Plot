// The last check against the old Cable Schedule: Plot rounds each run up to
// the next whole foot, and a plan read off a PDF is true to about a
// thousandth of an inch. A run the old set prints as a whole foot (137 ft)
// can then come back a foot long (138 ft) from a hair of drawing error. The
// old schedule's number wins: the job rounds the old set's way (`schedule
// rounding`, UI audit 13), so no Device moves. Runs only long take up-tenth
// (a run a tenth of a foot or less over a whole foot stays that foot); runs
// off both ways take nearest. A run still off is a route or Device to fix.

const feet = (text) => Number(String(text ?? "").match(/^(\d+) ft$/)?.[1] ?? NaN);

/** Each Cable Tag the rebuilt job prints at another length than the old set: its tag and the feet it is off. */
function offs(plot, job, facts) {
  const rebuilt = plot("schedule", "show", job, "cable").groups.flatMap((g) => g.rows.map((r) => r.cells));
  return facts.cables.flatMap((old) => {
    const mine = rebuilt.find((r) => r["Cable Tag"] === old["Cable Tag"]);
    const off = feet(mine?.Length) - feet(old.Length);
    return mine && Number.isFinite(off) && off !== 0 ? [{ tag: old["Cable Tag"], off, mine: mine.Length, old: old.Length }] : [];
  });
}

export function checkLengths({ plot, job, facts }) {
  const before = offs(plot, job, facts);
  if (before.length === 0) return "Every cable length matches the old Cable Schedule.";
  const pick = before.every((o) => o.off === 1) ? "up-tenth" : "nearest";
  plot("schedule", "rounding", job, pick);
  const after = offs(plot, job, facts);
  if (after.length >= before.length) {
    // The old set does not round this way: put Plot's back and name the runs to fix.
    plot("schedule", "rounding", job, "up");
    return `Cable lengths off the old Cable Schedule, a route or Device to fix: ${before.map((o) => `${o.tag} ${o.mine} (old ${o.old})`).join(", ")}.`;
  }
  const fixed = before.filter((o) => !after.some((a) => a.tag === o.tag)).map((o) => `${o.tag} ${o.mine} to ${o.old}`);
  const left = after.length ? ` Still off, a route or Device to fix: ${after.map((o) => `${o.tag} ${o.mine} (old ${o.old})`).join(", ")}.` : "";
  return `Rounded cable lengths ${pick} to match the old Cable Schedule: ${fixed.join(", ")}.${left}`;
}
