import type { TypicalSpec } from "../types.ts";
import { NET_W1, NET_W2, NET_W3, NET_W4 } from "./net-ap.ts";
import { NET_J1, NET_J2, NET_J3, NET_J4, NET_J5, NET_W5 } from "./net-outlet.ts";
import { NET_U1, NET_U2 } from "./net-rack.ts";

/**
 * EDC's network typicals (ClickUp gap 7; docs/ui/build-v3/typical-gen/network-typicals.md):
 * data outlets J1 to J4, Wi-Fi access points W1 to W5 (W3 to W5 on CAT 6A; W5 the owner's AP on a surface box), IDF racks U1 and U2.
 */
export const NET_TYPICALS: TypicalSpec[] = [NET_J1, NET_J2, NET_J3, NET_J4, NET_J5, NET_W1, NET_W2, NET_W3, NET_W4, NET_W5, NET_U1, NET_U2];

export { NET_J1, NET_J2, NET_J3, NET_J4, NET_J5, NET_W1, NET_W2, NET_W3, NET_W4, NET_W5, NET_U1, NET_U2 };
