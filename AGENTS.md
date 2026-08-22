# Plot

Contractor shop drawing app for Eastern DataComm.

## Current flow

We are on `/wayfinder`, working the map [Plot wayfinder map](https://linear.app/kal-voe/issue/KAL-448/plot-wayfinder-map). Produce decisions, not app code.

Do not run `/to-spec`, `/to-tickets`, or `/implement` until that map has no open tickets. Then `/to-spec` collapses the map. Then `/to-tickets`. Then `/implement`.

One ticket per session (research tickets were the exception). Claim the ticket in Linear before any work. If none is named, take the first unblocked unclaimed child of the map. Right now that is [Does one Sheet with underlay and a numbered Block feel like Plot?](https://linear.app/kal-voe/issue/KAL-456/does-one-sheet-with-underlay-and-a-numbered-block-feel-like-plot). Grilling tickets need `grilling` plus `domain-modeling`. Keep that Matt Pocock order: numbered questions, a recommended answer, then wait. Do not skip to `/to-spec` or app code.

Write to Isaiah like a person in the room. Full sentences. No option codes (1A, 2B). No TSV, no ticket IDs in the question. Grilling rounds use the Matt Pocock markers: numbered questions with ❓ and a recommended answer with ➡️. Keep the wording plain English. The Survey analog for Excel is [Kal-Voe/Survey](https://github.com/Kal-Voe/Survey): steal the disagreement rules, not the live OneDrive machine.

## Cloud skills

Cloud VMs do not see this PC. They clone [Kal-Voe/agent-skills](https://github.com/Kal-Voe/agent-skills) into `~/.cursor/skills` during the environment install (see `.cursor/environment.json`). That GitHub repo is the same tree as `C:\Users\icalvo\.cursor\skills`.

After you change a skill locally, commit and push `agent-skills`. Then start a new Cloud environment Build so the snapshot picks it up. For other Kal-Voe repos, use the same `install` script and `repositoryDependencies` entry, or set that install as the default Cloud environment.

## Agent skills

### Issue tracker

Tickets live in Linear project Plot on the Kal Voe workspace. See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical roles map to existing Linear labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context repo. Glossary is `CONTEXT.md`. ADRs will live in `docs/adr/` when we have one. See `docs/agents/domain.md`.
