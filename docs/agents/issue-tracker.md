# Issue tracker: Linear

Tickets for Plot live in Linear, not in GitHub Issues.

- Workspace: [Kal Voe](https://linear.app/kal-voe)
- Team: Kal Voe (`KAL`)
- Project: [Plot](https://linear.app/kal-voe/project/plot-821d94a551d2)

Source lives on GitHub at [IsaiahCalvo/Plot](https://github.com/IsaiahCalvo/Plot) (private). GitHub Issues are off. Linear holds the work: bugs, specs, Wayfinder tickets. Cursor Cloud Agents clone that GitHub remote; they do not upload this folder from disk.

Use the Linear MCP tools. Do not use `gh issue` for Plot work.

## Cloud Agents

Desktop Linear MCP does not travel to a Cloud VM. Cursor documents this: Cloud Agents only get MCP servers added at [cursor.com/agents](https://cursor.com/agents) (HTTP `https://mcp.linear.app/mcp`) or under Dashboard → Integrations & MCP.

A Cloud session that cannot talk to Linear must not dump a "paste this comment on the ticket" note and stop. In order:

1. Use Linear MCP if the tools are there. On Cloud that is the Linear server from cursor.com/agents, not the desktop plugin name. Call `save_comment` / `save_issue` on whatever Linear namespace is listed. Do not look for `plugin-linear-linear` and quit.
2. If they are missing, use `LINEAR_API_KEY` (Cloud Runtime Secret) against `https://api.linear.app/graphql`. Comment, attach the PR, set In Review. Never print the key.
3. If the secret is also missing, call Cursor Cloud MCP `request-environment-setup-actions` and ask for Linear MCP at cursor.com/agents plus a `LINEAR_API_KEY` Runtime Secret. Then retry. Do not finish without a Linear comment.

## Conventions

- **Create an issue**: `save_issue` with `title`, `team` = `Kal Voe`, `project` = `Plot`. Put the body in `description`.
- **Read an issue**: `get_issue` with the identifier (for example `KAL-123`).
- **List issues**: `list_issues` with `project` = `Plot`.
- **Comment**: `save_comment` on the issue id.
- **Labels**: `labels` on `save_issue` (full replace). Create a missing label with `save_issue_label` on team Kal Voe first.
- **Close**: `save_issue` with `state` = `Done` (or the team's equivalent completed state).
- **Assign**: `assignee` = `me` or a user name.

## Pull requests as a request surface

PRs as a request surface: no.

GitHub PRs are code review. They are not Plot tickets. Do not triage PRs as Linear issues.

## When a skill says "publish to the issue tracker"

Create a Linear issue on team Kal Voe in project Plot.

## When a skill says "fetch the relevant ticket"

`get_issue` with that identifier.

## Wayfinding operations

Used by `/wayfinder`. The **map** is one Linear issue in project Plot, labelled `wayfinder:map`. Child tickets are Linear issues in the same project with `parentId` set to the map.

- **Map**: `save_issue` titled `Plot wayfinder map`, `project` = `Plot`, `labels` includes `wayfinder:map`. Body holds Destination, Notes, Decisions so far, Not yet specified, Out of scope.
- **Child ticket**: `save_issue` with `parentId` = the map's id, `project` = `Plot`, and one type label: `wayfinder:research`, `wayfinder:prototype`, `wayfinder:grilling`, or `wayfinder:task`.
- **Blocking**: `blockedBy` on the child (ids of tickets that must close first). A ticket is unblocked when every blocker is in a completed state.
- **Frontier query**: `list_issues` on project Plot, open, no assignee, no open `blockedBy`. Prefer children of the map. First in parent order wins.
- **Claim**: `save_issue` with `assignee` = `me` before any work.
- **Resolve**: `save_comment` with the answer, set `state` to Done, then add a one-line gist plus link on the map under Decisions so far.
