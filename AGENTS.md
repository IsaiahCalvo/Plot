# Plot

## Kal Voe suite rules — read first

This repo is one of three suite apps (Walkthru, Plot, Survey). Read
`docs/suite/SUITE-RULES.md` before building any ticket: check the ticket isn't
taken, claim it, start from the newest default branch.

**PR checks:** Follow [the free check fallback](docs/suite/CI-FALLBACK.md) when GitHub cannot run.

Contractor shop drawing app for Eastern DataComm.

## Current flow

The spec includes the first map, the authoring-tools cluster, the daily-job cluster, and a unified Patching Schedule (Excel plus installer PDF). Shift-snap is 15°. Job files use `.plt`. Repo copy: `docs/spec/plot-v1.md`. Linear: [Plot version 1 spec](https://linear.app/kal-voe/issue/KAL-458/plot-version-1-spec). Visual contract: `prototype/sheet-sketch.html`.

v1 tickets are published under [KAL-458](https://linear.app/kal-voe/issue/KAL-458/plot-version-1-spec). Drafts remain in `.scratch/plot-v1/issues/`.

Version 1 is shipped and every v1 ticket is Done. Current work is the version 2 map, [KAL-494](https://linear.app/kal-voe/issue/KAL-494/plot-version-2-map). Two children are open: Isaiah's real-job test of v1 ([KAL-495](https://linear.app/kal-voe/issue/KAL-495)), and the Visio stencil import grilling ([KAL-496](https://linear.app/kal-voe/issue/KAL-496)). A new session picks up KAL-496: claim it, read the research it names, open Isaiah's real stencil files, then run grilling rounds. Bugs from KAL-495 become fix tickets under KAL-494, one Cloud session each.

The live branch is `claude/gallant-brahmagupta-12ilw6`; PRs target it. `main` has been stale since 2026-09-30. On 2026-09-15 every Cloud branch was consolidated into `main`. The ~50 stale `origin/cursor/*` branches (plus `empty-desk-create-open`, `docs/spec-and-prototype`, `integrate/main-2026-09-15`) are due for deletion on or after 2026-10-07; the GitHub issue "Delete the stale cursor/* remote branches" has the list and commands. If you are working here after that date and they still exist, delete them after re-checking `git merge-base --is-ancestor`. Bugs Isaiah reports get fixed directly, not deferred to a ticket.

Build path is a Cloud chain, not `/implement`. One ticket per Cloud session. That session builds the slice, then uses the app the way Isaiah would, tries to break it, and looks at it on a desktop window 1440 px wide. When that ticket is proven, this chat starts the next unblocked ticket the same way. Isaiah tests the whole set at the end. Do not pause between tickets for him to click through localhost.

One ticket per session once tickets exist. Claim the ticket in Linear before any work. Grilling tickets need `grilling` plus `domain-modeling`. Keep that Matt Pocock order: numbered questions, a recommended answer, then wait.

Write to Isaiah like a person in the room. Full sentences. No option codes (1A, 2B). No TSV, no ticket IDs in the question. Grilling rounds use the Matt Pocock markers: numbered questions with ❓ and a recommended answer with ➡️. Keep the wording plain English. The Survey analog for Excel is [Kal-Voe/Survey](https://github.com/Kal-Voe/Survey): steal the disagreement rules, not the live OneDrive machine.

## Cloud skills

Cloud VMs do not see this PC. They clone [IsaiahCalvo/agent-skills](https://github.com/IsaiahCalvo/agent-skills) into `~/.cursor/skills` during the environment install (see `.cursor/environment.json`). That GitHub repo is the same tree as `C:\Users\icalvo\.cursor\skills`.

After you change a skill locally, commit and push `agent-skills`. Then start a new Cloud environment Build so the snapshot picks it up. For other Kal-Voe repos, use the same `install` script and `repositoryDependencies` entry, or set that install as the default Cloud environment.

The `install` in `.cursor/environment.json` only runs `.cursor/install-cloud-skills.sh`, which clones the private `IsaiahCalvo/agent-skills` repo. That clone needs the `repositoryDependencies` GitHub token scope from a real environment build, so it 404s ("Repository not found") in a just-in-time run with no linked environment. That failure blocks agent skills, not the app or the prototype.

Cloud Linear is not the desktop Linear plugin. Add Linear MCP at [cursor.com/agents](https://cursor.com/agents) (`https://mcp.linear.app/mcp`). Keep `LINEAR_API_KEY` as a Cloud Runtime Secret for GraphQL fallback. A Cloud session must comment on the ticket itself. See `docs/agents/issue-tracker.md`.

Cloud builds the ticket and also proves it. `npm test` is not enough. The Cloud VM must open the app the way Isaiah would, try to break it, and look at it on a desktop window 1440 px wide. Empty fields, bad names, refresh, two PLTs in one job folder, rename then reopen. A screenshot of the happy path is not the pass. If browser-use is down, use the VM desktop browser. Do not hand visual QA back to the planning chat.

## Prototype sketch

`prototype/sheet-sketch.html` is the throwaway visual contract, not app code. It is a single self-contained static HTML file with zero dependencies and no build step. It loads relative assets (`assets/woodland-library.png`, `assets/edc-logo.svg`), so serve it over HTTP rather than trusting `file://`: run `python3 -m http.server` from inside `prototype/` and open `http://localhost:<port>/sheet-sketch.html`. Core interactions to sanity-check: double-click the left floor plan to enter Viewport mode (HUD pill turns blue), drag a numbered device, Esc back to Sheet, double-click the title block for Title block mode (HUD pill turns orange).

The `prototype/_*.py` helpers are one-off Windows-only scripts (hardcoded `C:\Users\icalvo\...` PDF paths, need PyMuPDF plus Pillow). They cannot and are not meant to run on a Cloud VM; ignore them for environment setup. `prototype/ref/` is a gitignored 28 MB render corpus that only exists on Isaiah's PC.

## Agent skills

### Issue tracker

Tickets live in Linear project Plot on the Kal Voe workspace. See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical roles map to existing Linear labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context repo. Glossary is `CONTEXT.md`. ADRs will live in `docs/adr/` when we have one. See `docs/agents/domain.md`.

## Checks and repo weight

- Every pull request runs `.github/workflows/checks.yml`: typecheck, build, and the test files it adds or edits. The whole suite runs when the pull request is not a draft, or carries the label `full tests`, or when someone starts the workflow by hand. The repo is public, so GitHub bills no minutes, but a whole-suite run holds five of the account's 20 job slots (shared with Survey and Walkthru) for about 15 minutes, so do not widen this without doing the sums in that file.
- Commit a screenshot only when a doc shows it, and delete a one-off look script once no doc, test or note names it. See `docs/ui/PICTURES.md`.

## Learned User Preferences

- When a step does not need Isaiah, keep going. Put a short status in the same message as the next action. Stop only when you cannot continue without him, or before anything destructive: deleting data, force-pushing, or changing anything outside this repository.
- Plot is a desktop app, not a phone app (Isaiah, 2026-10-02). The check for every slice is a desktop window 1440 px wide. A phone-width check is not required; phone width only must not break (no sideways page scroll). Build no phone features.
- Words on printed sheets: notes copied from a Schneider typical keep Schneider's wording (the fidelity rule). Every word the app itself shows (labels, hints, checker messages) follows `docs/ui/writing-rules.md` (ruling 2026-10-02).
- Write to Isaiah in plain everyday English: short words, active voice, no jargon, and no metaphors. Cut extra words. Status replies are one or two sentences and lead with whether the work is done and whether anything is still running. He stops reading long reports.
- Every word the app shows (labels, hints, warnings, checker messages) follows `docs/ui/writing-rules.md`: active voice, "you", present tense, short common words, answer first, bullets to scan, natural English above all.
- Never show Isaiah a deliberately broken typical without saying so in the picture itself. Test mistakes must be ones an installer could really make.
- When he must decide something, give one sentence per decision with the recommendation built in, then proceed unless he objects.
- Heavy work runs in parallel background subagents or Cloud sessions, not in the planning chat itself. He wants to close his laptop. He gets angry when work runs one thing at a time or keeps asking him to approve permissions.
- CAD cameras, Visio-style draw, and Excel grids come from an existing engine or a first-party app we already own. Name the job, find the open-source tool, embed it or steal its model, then restyle. Do not invent viewport zoom, draw kernels, or spreadsheet grids. Map: `docs/research/oss-building-blocks.md`.
- Rayon is the visual contract for chrome (bottom dock, command bar, 12px type, page tabs). Lucide stays the icon set. Product features stay Plot. Audit: `docs/ui/rayon-parity-audit.md`.
- Match Rayon’s feature set, including walls, doors, windows, and furniture. Fill those from free libraries we can ship, not from hand-drawn art or Rayon’s paid kits. Map: `docs/research/free-symbol-libraries.md`.
- Do not call a slice done until you have used it and compared that feature to Rayon and to the open-source tool standing in for it. Keep iterating until the UI is as fluid as Rayon.
- Isaiah does not know how LENS, paging, intercom, Bogen or clock systems work inside. Never ask him technical questions about them; research makers' manuals, best practice and ClickUp, choose a well-sourced default, and show him the result.

## Learned Workspace Facts

- The Shell tool on this PC needs `required_permissions: ["all"]` on every call; put that in every subagent prompt.
- The v2 desk rebuild ran as four parallel Opus builders in worktrees `Plot-w1-chrome`, `Plot-w2-desk`, `Plot-w3-drawing`, `Plot-w4-title-block` (branches `v2/*`) with disjoint file ownership from `docs/ui/build-plan-v2.md`. It merged into `main` at `d0ba1f5` and was pushed 2026-09-18. Design contract: `docs/ui/design-spec-v2.md`. Audit: `docs/ui/audit-2026-09-16/AUDIT.md`. Survey drawing and scrollbar research: `docs/research/survey-draw-and-scroll.md`.
- Background subagents can stall at launch with no failure report. Within five minutes, confirm each one has made a commit or file edit; relaunch any that have not.
- Opus subagents die with `resource_exhausted` on one large Write or StrReplace. Tell them to keep every write under about 150 lines (roughly 8 KB) and build big files in chunks.
- Playwright walks (`npm run test:walk`, `npm run test:audit`) use a throwaway temp jobs root from `scripts/lib/walk-env.mjs` unless `PLOT_JOBS_ROOT` is set. Never point them at the OneDrive `Documents\Projects` folder; that is the real jobs root the app scans for `.plt` files. On this PC launch Playwright with `channel: "chrome"` and fall back to bundled Chromium; the bundled browser is often missing.
- `git push origin main` from an agent is blocked as a protected destination. It needs Isaiah's approval card, or he pushes from the diff tab.
- Viewport mode freezes the sheet camera. Wheel, zoom, and scroll move only the plan inside the frame (two cameras).
- Place Floor Plan and Floor plan file pickers must be real clickable hits. Do not clip them to a 1px `.sr-file` that never opens the chooser.
- Rayon is installed on this PC. Click through the open app when copying its UI.
