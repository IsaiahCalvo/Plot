/**
 * The browser's Back from an open job (#930). Opening a job adds one history entry, so Back closes the job and shows
 * Home instead of leaving Plot, and Forward opens it again. One entry serves every job: changing tabs adds none.
 * With a window or a menu open, Back shuts that first and the job stays, as on a phone: it used to lie over Home.
 */
type JobState = { readonly plotJob?: string; readonly projectDocument?: string | null } | null;

type Hooks = {
  /** The job on screen, by its path, or null on Home. */
  readonly openPath: () => string | null;
  /** Closes the job for Home. The job stays open when its last edit isn't saved. */
  readonly goHome: () => Promise<void>;
  readonly open: (path: string) => Promise<void>;
  /** The address of the Home on screen (its Project). */
  readonly homeUrl: () => string;
  /** Shuts the window or menu on top. "none" when nothing was open, "stays" when it is still up (it is busy). */
  readonly shutTop: () => Promise<"none" | "shut" | "stays">;
};

const jobState = (): JobState => window.history.state as JobState;

export function jobBack(hooks: Hooks): { sync: (projectDocument: string | null | undefined) => void } {
  // Our own step off a closed job's entry is on its way.
  let steppingBack = false;
  // Our own step back onto the job's entry is on its way. A step, not a new entry: Chrome skips over an entry that adds
  // another with no press on the page, so the next Back would leave Plot.
  let steppingForward = false;
  let projectDocument: string | null | undefined;

  const mark = (add: boolean) => {
    const path = hooks.openPath();
    if (!path) return;
    const next = { plotJob: path, ...(projectDocument === undefined ? {} : { projectDocument }) };
    if (add) window.history.pushState(next, "");
    else window.history.replaceState(next, "");
  };

  const sync = (forProject: string | null | undefined) => {
    projectDocument = forProject;
    if (steppingBack || steppingForward) return;
    const path = hooks.openPath();
    const state = jobState();
    if (path) {
      if (!state?.plotJob) mark(true);
      else if (state.plotJob !== path || state.projectDocument !== projectDocument) mark(false);
    } else if (state?.plotJob) {
      steppingBack = true;
      window.history.back();
    }
  };

  // The entry under the job may hold the address of an older Home.
  const keepHomeUrl = () => {
    const url = hooks.homeUrl();
    if (!jobState()?.plotJob && url !== window.location.href) window.history.replaceState(jobState(), "", url);
  };

  window.addEventListener("popstate", () => {
    if (steppingBack) {
      steppingBack = false;
      keepHomeUrl();
      // A job opened while the step was on its way gets its entry now.
      sync(projectDocument);
      return;
    }
    if (steppingForward) {
      steppingForward = false;
      sync(projectDocument);
      return;
    }
    const wanted = jobState()?.plotJob;
    const path = hooks.openPath();
    if (path && !wanted) {
      void (async () => {
        const top = await hooks.shutTop();
        if (top === "none") await hooks.goHome();
      })().finally(() => {
        // A window was open, or its last edit isn't saved, so the job is still open: back onto its entry.
        if (hooks.openPath() && !jobState()?.plotJob) {
          steppingForward = true;
          window.history.forward();
        } else keepHomeUrl();
      });
    } else if (!path && wanted) {
      void hooks.shutTop().then(() => hooks.open(wanted)).finally(() => {
        // The job is gone: this entry is a plain Home one now.
        if (!hooks.openPath()) window.history.replaceState(null, "");
      });
    }
  });

  return { sync };
}
