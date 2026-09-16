# Plot

Contractor shop drawing app for Eastern DataComm.

## Current flow

The spec includes the first map, the authoring-tools cluster, the daily-job cluster, and a unified Patching Schedule (Excel plus installer PDF). Shift-snap is 15°. Job files use `.plt`. Repo copy: `docs/spec/plot-v1.md`. Linear: [Plot version 1 spec](https://linear.app/kal-voe/issue/KAL-458/plot-version-1-spec). Visual contract: `prototype/sheet-sketch.html`.

v1 tickets are published under [KAL-458](https://linear.app/kal-voe/issue/KAL-458/plot-version-1-spec). Drafts remain in `.scratch/plot-v1/issues/`.

Version 1 is shipped and every v1 ticket is Done. Current work is the version 2 map, [KAL-494](https://linear.app/kal-voe/issue/KAL-494/plot-version-2-map). Two children are open: Isaiah's real-job test of v1 ([KAL-495](https://linear.app/kal-voe/issue/KAL-495)), and the Visio stencil import grilling ([KAL-496](https://linear.app/kal-voe/issue/KAL-496)). A new session picks up KAL-496: claim it, read the research it names, open Isaiah's real stencil files, then run grilling rounds. Bugs from KAL-495 become fix tickets under KAL-494, one Cloud session each.

`main` is the only branch that matters. On 2026-09-15 every Cloud branch was consolidated into it. The ~50 stale `origin/cursor/*` branches (plus `empty-desk-create-open`, `docs/spec-and-prototype`, `integrate/main-2026-09-15`) are due for deletion on or after 2026-10-07; the GitHub issue "Delete the stale cursor/* remote branches" has the list and commands. If you are working here after that date and they still exist, delete them after re-checking `git merge-base --is-ancestor`. Bugs Isaiah reports get fixed directly, not deferred to a ticket.

Build path is a Cloud chain, not `/implement`. One ticket per Cloud session. That session builds the slice, then uses the app the way Isaiah would, tries to break it, and looks at it on desktop and a phone-width viewport. When that ticket is proven, this chat starts the next unblocked ticket the same way. Isaiah tests the whole set at the end. Do not pause between tickets for him to click through localhost.

One ticket per session once tickets exist. Claim the ticket in Linear before any work. Grilling tickets need `grilling` plus `domain-modeling`. Keep that Matt Pocock order: numbered questions, a recommended answer, then wait.

Write to Isaiah like a person in the room. Full sentences. No option codes (1A, 2B). No TSV, no ticket IDs in the question. Grilling rounds use the Matt Pocock markers: numbered questions with ❓ and a recommended answer with ➡️. Keep the wording plain English. The Survey analog for Excel is [Kal-Voe/Survey](https://github.com/Kal-Voe/Survey): steal the disagreement rules, not the live OneDrive machine.

## Cloud skills

Cloud VMs do not see this PC. They clone [Kal-Voe/agent-skills](https://github.com/Kal-Voe/agent-skills) into `~/.cursor/skills` during the environment install (see `.cursor/environment.json`). That GitHub repo is the same tree as `C:\Users\icalvo\.cursor\skills`.

After you change a skill locally, commit and push `agent-skills`. Then start a new Cloud environment Build so the snapshot picks it up. For other Kal-Voe repos, use the same `install` script and `repositoryDependencies` entry, or set that install as the default Cloud environment.

The `install` in `.cursor/environment.json` only runs `.cursor/install-cloud-skills.sh`, which clones the private `Kal-Voe/agent-skills` repo. That clone needs the `repositoryDependencies` GitHub token scope from a real environment build, so it 404s ("Repository not found") in a just-in-time run with no linked environment. That failure blocks agent skills, not the app or the prototype.

Cloud Linear is not the desktop Linear plugin. Add Linear MCP at [cursor.com/agents](https://cursor.com/agents) (`https://mcp.linear.app/mcp`). Keep `LINEAR_API_KEY` as a Cloud Runtime Secret for GraphQL fallback. A Cloud session must comment on the ticket itself. See `docs/agents/issue-tracker.md`.

Cloud builds the ticket and also proves it. `npm test` is not enough. The Cloud VM must open the app the way Isaiah would, try to break it, and look at it. Desktop and a phone-width viewport. Empty fields, bad names, refresh, two PLTs in one job folder, rename then reopen. A screenshot of the happy path is not the pass. If browser-use is down, use the VM desktop browser. Do not hand visual QA back to the planning chat.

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
