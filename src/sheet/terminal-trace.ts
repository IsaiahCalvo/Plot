import { appWords } from "../document/app-words.ts";
import { checkCircuit, type CircuitProblem, type CircuitReport } from "../document/circuit/check.ts";
import { conductorId } from "../document/circuit/netlist.ts";
import { netsOfPath, nodeForSegment, traceFrom } from "../document/circuit/trace.ts";
import { switchStates } from "../document/circuit/walk.ts";
import type { TypicalSpec } from "../document/typical-gen/types.ts";
import type { WiringOut } from "../document/typical-gen/wiring.ts";
import { icon } from "../shell/icons.ts";

/**
 * Circuit tracing in the terminal editor. On the whole wiring diagram a click
 * on any wire lights its circuit through splices, the hinge and closed
 * contacts, and one line under the picture reads it end to end. The
 * checker's findings sit in the left pane, one plain headline each; Show
 * lights that finding's path on the diagram and lists it one hop per line.
 */

/** What is lit: a wire's circuit (a netlist node) or one finding's path. */
export type TraceTarget = { readonly node: string } | { readonly problem: string } | null;

const esc = (s: string): string => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const r4 = (n: number) => Math.round(n * 1e4) / 1e4;

let cache: { spec: TypicalSpec; report: CircuitReport } | null = null;

/** The checker's report for this spec, computed once per edit. */
export function reportFor(spec: TypicalSpec): CircuitReport {
  if (cache?.spec !== spec) cache = { spec, report: checkCircuit(spec) };
  return cache.report;
}

export function conductorNode(cable: string, index: number): string {
  return conductorId(cable, index);
}

type Lit = { nets: Set<string>; problem: boolean; words: string; steps?: readonly string[] };

/** "Short: the maglock's + and − connect …" with its label in bold. */
export function headlineHtml(said: string): string {
  const text = appWords(said);
  const at = text.indexOf(": ");
  return at > 0 && at < 40 ? `<strong>${esc(text.slice(0, at + 1))}</strong> ${esc(text.slice(at + 2))}` : esc(text);
}

function lit(spec: TypicalSpec, target: TraceTarget): Lit | null {
  if (!target) return null;
  const report = reportFor(spec);
  if ("problem" in target) {
    const p = report.problems.find((x) => x.key === target.problem);
    return p ? { nets: netsOfPath(report.net, p.start, p.edges), problem: true, words: p.text, steps: p.steps } : null;
  }
  if (!report.net.nodes.has(target.node)) return null;
  const t = traceFrom(report.net, target.node);
  return { nets: new Set(t.nets), problem: false, words: t.words };
}

/** Highlight under the ink and click targets over it, in the drawing's own paper inches. */
export function traceLayers(spec: TypicalSpec, out: WiringOut, target: TraceTarget): { under: string; over: string } {
  const report = reportFor(spec);
  const on = lit(spec, target);
  const line = (s: WiringOut["segments"][number], extra: string) => `<line x1="${r4(s.x1)}" y1="${r4(s.y1)}" x2="${r4(s.x2)}" y2="${r4(s.y2)}" ${extra}/>`;
  const under = on ? out.segments.filter((s) => on.nets.has(s.net)).map((s) => line(s, "")).join("") : "";
  const hits = out.segments
    .map((s) => ({ s, node: nodeForSegment(report.net, s.net) }))
    .filter((h) => h.node)
    .map(({ s, node }) => line(s, `data-te-net="${esc(node!)}"`))
    .join("");
  return {
    under: under ? `<g class="te-trace-lit${on?.problem ? " is-problem" : ""}" stroke-linecap="round">${under}</g>` : "",
    over: `<g class="te-net-hits"><title>Click a wire to trace its circuit</title>${hits}</g>`,
  };
}

/** The line under the picture: the lit circuit in words, or how to light one. */
export function traceBarHtml(spec: TypicalSpec, target: TraceTarget): string {
  const on = lit(spec, target);
  if (!on) return `<p class="ty-hint te-trace-bar">${icon("route", 14)}<span>Click a wire to trace its circuit, through splices and the hinge to each device.</span></p>`;
  // A finding: its headline, then its path one hop per line.
  const steps = on.steps?.length ? `<ol class="te-trace-steps">${on.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` : "";
  const words = on.problem ? `${headlineHtml(on.words)}${steps}` : esc(on.words);
  return `<div class="te-trace-bar is-on${on.problem ? " is-problem" : ""}" role="status">${icon(on.problem ? "warn" : "route", 14)}<span>${words}</span>
    <button type="button" class="p-btn is-icon is-ghost" data-te-trace-clear data-te-key="trace-clear" aria-label="Clear the trace" data-tip="Clear">${icon("x", 16)}</button></div>`;
}

function problemHtml(p: CircuitProblem, shown: boolean): string {
  const kept = p.excepted ? `<span class="te-kept">Kept on purpose: ${esc(p.excepted)}</span>` : "";
  return `<li class="te-warning${p.excepted ? " is-kept" : ""}">${icon(p.excepted ? "info" : "warn", 14)}<span>${headlineHtml(p.text)}${kept}</span>
    <button type="button" class="p-btn is-ghost" data-te-show-problem="${esc(p.key)}" data-te-key="${esc(`problem:${p.key}`)}" aria-pressed="${shown}">${icon("route", 14)}Show</button></li>`;
}

/** The left pane's Circuit section: the checker's findings for the whole typical. */
export function circuitSectionHtml(spec: TypicalSpec, target: TraceTarget, head: (title: string, count: number) => string): string {
  const { problems, net } = reportFor(spec);
  const shown = target && "problem" in target ? target.problem : null;
  const states = switchStates(net).length;
  const ok = `<li class="te-ok">${icon("check", 14)}<span>No shorts, unpowered devices, open wires or wrong polarity in ${states === 1 ? "the one switch position" : `any of the ${states} switch positions`}.</span></li>`;
  return `<section class="te-section" aria-label="Circuit">
      ${head("Circuit", problems.filter((p) => !p.excepted).length)}
      <ul class="te-warnings te-circuit" aria-live="polite">${problems.length ? problems.map((p) => problemHtml(p, p.key === shown)).join("") : ok}</ul>
    </section>`;
}
