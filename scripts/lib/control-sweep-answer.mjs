// Control sweep 3: a control that asks a question (Replace's "Keep 3/64?",
// Delete's confirm, an import's review) gets each answer in turn, and a grid
// cell gets a value its column takes (a Tag that is free, a port number, an
// IP address, another pick from the list) instead of filler words.

/** The questions open now: each `.dialog-backdrop` and its answer buttons. Issue is a surface of its own. */
export async function openQuestions(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll(".dialog-backdrop, [role=alertdialog]")]
      .filter((el) => !el.querySelector("[data-print-dialog]") && el.getBoundingClientRect().width > 0)
      .map((el) => ({
        title: (el.querySelector("h2, .dialog-head, legend")?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 80),
        answers: [...el.querySelectorAll(".dialog-actions button, .dialog-actions [type=submit]")]
          .filter((b) => b.getBoundingClientRect().width > 0 && !b.disabled)
          .map((b) => b.textContent.replace(/\s+/g, " ").trim())
          .filter(Boolean),
      })),
  );
}

/** A question the press opened: one that was not open before it. */
export function newQuestion(before, after) {
  const was = new Set(before.map((q) => q.title));
  return after.find((q) => !was.has(q.title) && q.answers.length > 0) ?? null;
}

/** Press one answer in the newest question. */
export async function answer(page, words) {
  const hit = page.locator(".dialog-backdrop .dialog-actions button:visible, [role=alertdialog] .dialog-actions button:visible").filter({ hasText: words });
  await hit.last().click({ timeout: 3000 });
}

/** The error the status line shows now, if any: a refused edit says why there. */
export const errorSaid = (page) =>
  page.evaluate(() => {
    const note = document.querySelector("[data-status-note][data-kind=error]");
    return note ? note.textContent.replace(/\s+/g, " ").trim().slice(0, 140) : "";
  });

/** The cell's column title and the other rows' values in that column. */
export async function cellContext(locator) {
  return locator.evaluate((td) => {
    const x = td.dataset.x;
    const table = td.closest("table");
    const head = table?.querySelector(`thead td[data-x="${x}"]`)?.textContent.trim() ?? "";
    const others = [...(table?.querySelectorAll(`tbody tr td[data-x="${x}"]`) ?? [])].map((c) => c.textContent.trim()).filter(Boolean);
    return { head, now: td.textContent.trim(), others, pick: td.classList.contains("jss_dropdown") };
  });
}

const bump = (now) => (/\d+$/.test(now) ? now.replace(/\d+$/, (n) => String(90 + (Number(n) % 9)).padStart(n.length, "0")) : `${now}-91`);

/** A value this column takes: free words only where the column is free words. */
export function cellValue({ head, now, others }) {
  const h = head.toLowerCase();
  const other = others.find((v) => v !== now && !v.includes("\n"));
  if (/^(tag|device name|point name|cable tag|enclosure name|board name)$/.test(h)) return bump(now || "X-1-01");
  if (/^position$/.test(h)) return /^[A-Y]$/.test(now) ? String.fromCharCode(now.charCodeAt(0) + 1) : "B";
  if (/switch port|patch-panel port|^termination port$/.test(h)) return String((Number.parseInt(now, 10) || 0) + 7);
  if (/^port$/.test(h)) return other ?? (now.replace(/\d+$/, (n) => String(Number(n) + 1)) || "Reader 2");
  if (/vlan/.test(h)) return "20";
  if (/^ip( address)?$|gateway/.test(h)) return "10.1.20.45";
  if (/subnet/.test(h)) return "255.255.255.0";
  if (/^mac$/.test(h)) return "00:1A:2B:3C:4D:5E";
  if (/mount height/.test(h)) return `10'-0"`;
  if (/unlock on fa|on legend/.test(h)) return now === "Yes" ? "No" : "Yes";
  if (/^surface$/.test(h)) return now === "Wall" ? "Ceiling" : "Wall";
  if (/^date$/.test(h)) return "10/07/26";
  if (/qty|count|^#$/.test(h)) return String((Number.parseInt(now, 10) || 0) + 2);
  // A Cable cell takes a Cable Type the job has: another row's, else A4 (the Sample School has it).
  if (/^cables?$/.test(h)) return other ?? (now === "A4" ? "A1" : "A4");
  // A column of names from the job (Cable, Typical Wiring Detail, Termination Enclosure, Type): another row's.
  if (/cable|typical|enclosure|^type$|switch$|^closet$/.test(h) && other) return other;
  return now ? `${now} 2` : "Sweep 3";
}
