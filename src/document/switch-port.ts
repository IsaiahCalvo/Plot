/**
 * A switch port as switches and Plot name them (bughunt 16): a number from 1
 * ("12"), a stack, slot and port ("1/1/12", "Gi1/0/12"), or a named port with
 * its number ("SFP 1", "SFP+ 2", "PoE 3" on a pole NetWay, "Uplink 1").
 */
const PORT_NUMBER = /^0*[1-9]\d{0,2}$/;
const PORT_STACK = /^(gi|te|fa|ge|xg|eth|ethernet|port)?\s*\d{1,3}(\/\d{1,3}){1,2}$/i;
const PORT_NAMED = /^(sfp\+?|sfp28|qsfp\+?|poe|uplink|port|lan|ge|gi|te|xg|eth|ethernet|x)\s*-?\s*0*[1-9]\d{0,2}$/i;

export function isSwitchPort(value: string): boolean {
  const text = value.trim();
  return PORT_NUMBER.test(text) || PORT_STACK.test(text) || PORT_NAMED.test(text);
}
