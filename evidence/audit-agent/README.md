# Agent accessibility audit evidence (2026-12-07)

Captured on a Cloud VM from branch `claude/gallant-brahmagupta-12ilw6` after `npm ci`. Jobs root: throwaway folder under `/tmp` (not a real job).

| File | What it shows |
|------|----------------|
| `01-plot-help-first40.png` | First 40 lines of `node bin/plot.mjs help` |
| `02-plot-job-new.json.png` | JSON from `plot job new "Evidence School" --name "Evidence School"` (key fields; full `cableTypes` list truncated in the image) |
| `03-mcp-tools-list-25.png` | MCP `tools/list` on `plot mcp --file …` — 25 tool names |
| `04-mcp-cloud-no-token-error.png` | MCP `tools/call` `plot_cloud_list_jobs` with no `KALVOE_AGENT_TOKEN` |

No secrets are included.