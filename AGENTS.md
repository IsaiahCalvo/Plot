# Plot

Contractor shop drawing app for Eastern DataComm.

## Current flow

We are on `/wayfinder`, working the map [Plot wayfinder map](https://linear.app/kal-voe/issue/KAL-448/plot-wayfinder-map). Produce decisions, not app code.

Do not run `/to-spec`, `/to-tickets`, or `/implement` until that map has no open tickets. Then `/to-spec` collapses the map. Then `/to-tickets`. Then `/implement`.

One ticket per session (research tickets were the exception). Claim the ticket in Linear before any work. If none is named, take the first unblocked unclaimed child of the map. Right now that is [What is the version 1 title block and paper?](https://linear.app/kal-voe/issue/KAL-452/what-is-the-version-1-title-block-and-paper). Grilling tickets need `grilling` plus `domain-modeling`.

## Agent skills

### Issue tracker

Tickets live in Linear project Plot on the Kal Voe workspace. See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical roles map to existing Linear labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context repo. Glossary is `CONTEXT.md`. ADRs will live in `docs/adr/` when we have one. See `docs/agents/domain.md`.
