# Agent accessibility audit evidence (2026-12-07)

Captured on a Cloud VM from branch `claude/gallant-brahmagupta-12ilw6` after `npm ci`. Jobs root: throwaway folder under `/tmp` (not a real job).

| File | What it shows |
|------|----------------|
| `01-plot-help-first40.png` | First 40 lines of `node bin/plot.mjs help` |
| `02-plot-job-new.json.png` | JSON from `plot job new "Evidence School" --name "Evidence School"` (key fields; full `cableTypes` list truncated in the image) |
| `03-mcp-tools-list-25.png` | MCP `tools/list` on `plot mcp --file …` — 25 tool names |
| `04-mcp-cloud-no-token-error.png` | MCP `tools/call` `plot_cloud_list_jobs` with no `KALVOE_AGENT_TOKEN` |

No secrets are included.
Pass 2 (2026-12-07, headed WebMCP + kvjob round trip):

- 05-cli-one-second-floor.png — every `plot` process ~1 s even when warm; tab tools 2–12 ms
- 06-headed-webmcp-22-tools.png — local Vite registered 22 tools; plot_run_command argv 6 ms
- 07-kvjob-roundtrip.png — Walkthru → Plot → Survey → Plot field return timings
- 08-headed-landing.png — Chrome 157 screenshot of local Plot Vite
- 09-chrome-no-native-webmcp.png — Chrome 157 no native modelContext
- more-timings.json / roundtrip-report.json / field-return-report.json / webmcp-probe.json / webmcp-execute.json
