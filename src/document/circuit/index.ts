/**
 * Circuit tracing: a Typical's wiring as connected paths Plot can follow end
 * to end, and the checks that run over them (docs/spec/v2/circuit-tracing.md).
 */
export { buildNetlist, conductorId, terminalId, type EdgeKind, type NetEdge, type Netlist, type NetNode, type NodeKind, type NodeRole, type Switch } from "./netlist.ts";
export { checkCircuit, type CircuitProblem, type CircuitReport, type ProblemKind } from "./check.ts";
export { netsOfPath, nodeForSegment, traceFrom, type Trace } from "./trace.ts";
export { switchStates } from "./walk.ts";
export { builtinWirings, type BuiltinWiring } from "./builtins.ts";
