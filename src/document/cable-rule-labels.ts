import type { TypicalSpec } from "./typical-gen/types.ts";

/**
 * A Typical's cable label rule and its wiring's cable labels say one thing. The tag on the schedule takes its head
 * (MS of MS-xx-yy) from the wiring cable's label and only its tail from the rule, so a rule retyped to GB-xx-yy left
 * every glass break's cable MS-01-nn, clashing with the motion sensors' (blind test set 9: job 02 bug 2, job 03 bug 3,
 * job 01 bug 4). A new rule with a new head renames the labels that carried the old rule's head.
 *
 * Only the head moves: each label keeps its own middle and tail (CR-D-xx-yy stays a door's -D- label), and a label
 * with another head (DC-D-xx-yy beside CR-D-xx-yy) is another cable's, so it stays. A wiring with no label under the
 * old head takes the new head on its first labelled home run, the cable the rule was read from (commands-typical.ts).
 */
export function wiringUnderRule(wiring: TypicalSpec, was: string, now: string): TypicalSpec {
  const head = (text: string): string => /^([A-Za-z][A-Za-z0-9]*)-/.exec(text.trim())?.[1] ?? "";
  const from = head(was);
  const to = head(now);
  if (!to || from.toUpperCase() === to.toUpperCase()) return wiring;
  const renamed = (label: string): string => `${to}${label.trim().slice(head(label).length)}`;
  const under = (label: string | undefined): boolean => !!from && !!label && head(label).toUpperCase() === from.toUpperCase();
  if (wiring.cables.some((cable) => under(cable.label))) {
    return { ...wiring, cables: wiring.cables.map((cable) => (under(cable.label) ? { ...cable, label: renamed(cable.label!) } : cable)) };
  }
  // No label under the old head (a blank rule, or one typed apart from the wiring): the first home run's label.
  const first = wiring.cables.find((cable) => cable.home && cable.label && head(cable.label));
  if (!first || from) return wiring;
  return { ...wiring, cables: wiring.cables.map((cable) => (cable === first ? { ...cable, label: renamed(cable.label!) } : cable)) };
}
