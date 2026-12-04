/**
 * The old address's half of a move (move-ui.ts explains the steps): in the
 * window the new address opened, read this browser's saved jobs and send
 * them to the new address only. Also saves them as a file.
 *
 * Like move-read.ts, this stands apart from the app so the old address's
 * older build can carry it.
 */

import { cleanOrigin, isNewHome } from "./move-config.ts";
import { readSnapshot } from "./move-read.ts";
import { button, dateStamp, el, messageType, page, say, type MoveMessage } from "./move-ui.ts";

/** Save this browser's jobs as a file. */
export async function downloadJobs(status: HTMLElement, moving = true): Promise<void> {
  try {
    const snapshot = await readSnapshot();
    const blob = new Blob([JSON.stringify(snapshot)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = el("a", "");
    link.href = url;
    link.download = `plot-jobs-${dateStamp(new Date())}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    say(status, moving ? "Saved your jobs as a file. At Plot's new address, choose that file to bring them in." : "Downloaded your jobs as a file.", "good");
  } catch (error) {
    say(status, `Couldn't save the file: ${error instanceof Error ? error.message : String(error)}`, "bad");
  }
}

/** The old address, in the window the new address opened: send the jobs there. */
export function showSendPage(app: HTMLElement): void {
  const { status, actions, extra } = page(
    app,
    "Sending your jobs to Plot's new address",
    "Keep this window open until it says your jobs arrived. Your jobs stay here too.",
  );
  extra.append(button("Download my jobs as a file", () => void downloadJobs(status), true));

  const to = cleanOrigin(new URLSearchParams(window.location.search).get("to"));
  const opener = window.opener as Window | null;
  if (!to || !isNewHome(to)) {
    say(status, "This link didn't come from Plot's new address, so nothing was sent. You can still save your jobs as a file.", "bad");
    return;
  }
  if (!opener) {
    say(status, "Open this from Plot's new address (it opens this window for you). You can still save your jobs as a file.", "bad");
    return;
  }

  let asked = false;
  const hello = (): void => {
    try {
      opener.postMessage({ type: "plot-move/hello" } satisfies MoveMessage, to);
    } catch {
      // The new address went away; the status below stays as it is.
    }
  };
  // Say hello a few times in case the new address is still getting ready.
  hello();
  let tries = 0;
  const retry = window.setInterval(() => {
    tries += 1;
    if (asked || tries > 20) window.clearInterval(retry);
    else hello();
  }, 500);
  say(status, "Waiting for the new address…");

  window.addEventListener("message", (event: MessageEvent) => {
    if (event.origin !== to || event.source !== opener) return;
    const type = messageType(event.data);
    if (type === "plot-move/request" && !asked) {
      asked = true;
      window.clearInterval(retry);
      say(status, "Reading your jobs…");
      readSnapshot().then(
        (snapshot) => {
          say(status, "Sending your jobs…");
          opener.postMessage({ type: "plot-move/jobs", snapshot } satisfies MoveMessage, to);
        },
        (error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          opener.postMessage({ type: "plot-move/failed", message } satisfies MoveMessage, to);
          say(status, `Couldn't read your jobs: ${message}. Try saving them as a file.`, "bad");
          asked = false;
        },
      );
    } else if (type === "plot-move/done") {
      say(status, "Your jobs arrived at the new address. You can close this window.", "good");
      actions.replaceChildren(button("Close this window", () => window.close()));
      window.setTimeout(() => window.close(), 1500);
    } else if (type === "plot-move/failed") {
      say(status, "The new address couldn't save your jobs. Nothing changed here. Try again from the new address, or save them as a file.", "bad");
    }
  });
}
