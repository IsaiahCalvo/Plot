/**
 * The new address's half of a move (move-ui.ts explains the steps): ask the
 * old address for this browser's saved jobs, or take a jobs file, and add
 * them here without overwriting anything (move-jobs.ts).
 */

import { isOldHome, OLD_HOME } from "./move-config.ts";
import { describeMove, isSnapshot, receiveSnapshot, type Snapshot } from "./move-jobs.ts";
import { button, DONE_KEY, el, messageType, MOVE_PARAM, page, remember, say, type MoveMessage } from "./move-ui.ts";

const CHANNEL = "plot-move";

/** Tell other open Plot tabs at this address to reload, so none saves over the jobs that just came in. */
function announceArrival(): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage("arrived");
  channel.close();
}

/** In the app: reload when another tab brought jobs in. */
export function listenForArrivals(): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.addEventListener("message", (event) => {
    if (event.data === "arrived") window.location.reload();
  });
}

function openAppLink(): HTMLAnchorElement {
  const link = el("a", "move-button", "Open Plot");
  link.href = `${window.location.pathname}`;
  return link;
}

/** The new address: bring the jobs in from the old one. */
export function showReceivePage(app: HTMLElement, prefix: string): void {
  const { status, actions, extra } = page(
    app,
    "Bring your jobs to Plot's new address",
    'Plot moved. Your saved jobs are still in this browser at the old address. Bring them here and they\'ll open like before. Nothing here gets overwritten: a job with the same name comes in with "(from old address)" added.',
  );
  if (isOldHome(window.location.origin)) {
    say(status, "This is the old address. Open Plot's new address to bring your jobs there.", "bad");
    return;
  }

  let popup: Window | null = null;
  let watch: number | undefined;
  let finished = false;

  const finish = (text: string, tone: "good" | "bad"): void => {
    if (watch !== undefined) window.clearInterval(watch);
    watch = undefined;
    say(status, text, tone);
  };

  const succeed = (text: string): void => {
    finished = true;
    remember(DONE_KEY, new Date().toISOString());
    announceArrival();
    finish(text, "good");
    actions.replaceChildren(openAppLink());
  };

  const take = async (incoming: Snapshot): Promise<string> => describeMove(await receiveSnapshot(incoming, prefix));

  window.addEventListener("message", (event: MessageEvent) => {
    if (event.origin !== OLD_HOME || !popup || event.source !== popup) return;
    const type = messageType(event.data);
    if (type === "plot-move/hello") {
      say(status, "Connected to the old address. Copying your jobs…");
      popup.postMessage({ type: "plot-move/request" } satisfies MoveMessage, OLD_HOME);
    } else if (type === "plot-move/jobs") {
      const snapshot = (event.data as { snapshot?: unknown }).snapshot;
      if (!isSnapshot(snapshot)) {
        finish("The old address sent something that isn't a jobs list, so nothing changed here.", "bad");
        return;
      }
      const source = popup;
      take(snapshot).then(
        (text) => {
          source.postMessage({ type: "plot-move/done" } satisfies MoveMessage, OLD_HOME);
          succeed(text);
        },
        (error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          source.postMessage({ type: "plot-move/failed", message } satisfies MoveMessage, OLD_HOME);
          finish(`Couldn't save the jobs here: ${message}. Nothing at the old address changed.`, "bad");
        },
      );
    } else if (type === "plot-move/failed") {
      const message = String((event.data as { message?: unknown }).message ?? "");
      finish(`The old address couldn't read your jobs${message ? `: ${message}` : ""}. Try the file instead.`, "bad");
    }
  });

  const bring = (): void => {
    if (popup && !popup.closed) {
      popup.focus();
      return;
    }
    finished = false;
    const url = `${OLD_HOME}/?${MOVE_PARAM}=send&to=${encodeURIComponent(window.location.origin)}`;
    popup = window.open(url, "plot-move", "popup,width=520,height=640");
    if (!popup) {
      say(status, "Your browser blocked the small window Plot needs. Allow pop-ups for this site and try again, or use the file below.", "bad");
      return;
    }
    say(status, "Opening the old address in a small window…");
    if (watch !== undefined) window.clearInterval(watch);
    watch = window.setInterval(() => {
      if (popup?.closed && !finished) finish("The window closed before your jobs came over. Try again, or use the file below.", "bad");
    }, 500);
  };

  actions.append(button("Bring my jobs", bring));

  const fileInput = el("input", "move-file");
  fileInput.type = "file";
  fileInput.accept = ".json,application/json";
  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    say(status, `Reading ${file.name}…`);
    file
      .text()
      .then((text) => {
        let parsed: unknown;
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = null;
        }
        if (!isSnapshot(parsed)) throw new Error("That file isn't a Plot jobs file");
        return take(parsed);
      })
      .then(succeed, (error: unknown) => finish(`${error instanceof Error ? error.message : String(error)}. Nothing changed here.`, "bad"));
  });
  const fileLabel = el("label", "move-file-label");
  fileLabel.append(
    el("span", "", "Have a jobs file from the old address? "),
    button("Choose the file", () => fileInput.click(), true),
    fileInput,
  );
  extra.append(fileLabel);
}
