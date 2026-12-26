import type { TypicalSpec } from "../types.ts";

/**
 * A12: ButterflyMX 8 in. surface video intercom whose dry relay signals the access control panel's REX or door-release input, built from ButterflyMX's install guide for River Edge (gap S6).
 */
export const DOOR_BUTTERFLYMX: TypicalSpec = {
  "code": "A12",
  "title": "Door Type A1 Layout and Wiring",
  "context": {
    "kind": "door",
    "widthIn": 36,
    "heightIn": 84,
    "frameIn": 3,
    "hingeSide": "right",
    "ceilingIn": 108,
    "conduit": "3/4\" Conduit",
    "opening": "pair",
    "glass": true,
    "trim": {
      "entry": "pull",
      "exit": "bar"
    }
  },
  "parts": [
    {
      "id": "IC",
      "kind": "intercom",
      "label": "Video Intercom",
      "keyText": "Video Intercom, ButterflyMX 8 in. Surface, 5.67 x 11.54 x 2.43 in",
      "productId": "ButterflyMX 8-inch Surface Video Intercom",
      "size": {
        "w": 5.67,
        "h": 11.54,
        "d": 2.43
      },
      "wallMount": "surface",
      "mount": {
        "heightIn": 42,
        "ref": "floor"
      },
      "slot": "wallLatch",
      "face": "entry",
      "operable": true,
      "priority": 10,
      "dimension": true,
      "terminalBlocks": true,
      "drawMa": 1420,
      "terminals": [
        {
          "jack": "rj45",
          "name": "RJ45",
          "role": "data"
        },
        {
          "name": "VI",
          "text": "VI (24 VDC +)",
          "role": "power+"
        },
        {
          "name": "GND",
          "role": "power-"
        },
        {
          "blockStart": true,
          "name": "DO1 NO",
          "text": "NO",
          "role": "relayNO",
          "contact": "DO1"
        },
        {
          "name": "DO1 COM",
          "text": "COM",
          "role": "relayC",
          "contact": "DO1"
        },
        {
          "name": "DO1 NC",
          "text": "NC",
          "role": "relayNC",
          "contact": "DO1"
        }
      ]
    },
    {
      "id": "JB",
      "kind": "junctionBox",
      "label": "Junction Box",
      "productId": "4-11/16 in. box (by others)",
      "byOthers": true,
      "role": "enclosure",
      "size": {
        "w": 5,
        "h": 5,
        "d": 2.5
      },
      "mount": {
        "heightIn": -18,
        "ref": "ceiling"
      },
      "slot": "aboveCeiling",
      "face": "exit",
      "terminals": []
    }
  ],
  "cables": [
    {
      "id": "A1",
      "code": "A1",
      "label": "IC-xx-yy",
      "home": "To Network Switch",
      "plugTo": "IC",
      "conductors": []
    },
    {
      "id": "F1",
      "code": "F1",
      "label": "IC-P-xx-yy",
      "home": "To 24 VDC Adapter (UPS)",
      "homeRoles": {
        "Red": "source+",
        "Black": "source-"
      },
      "homeTerminals": {
        "Red": "+24 VDC",
        "Black": "GND"
      },
      "homeRatings": {
        "Red": {
          "port": "ButterflyMX 24 VDC, 2.08 A adapter",
          "mA": 2080,
          "volts": "24"
        }
      },
      "conductors": [
        {
          "color": "Red",
          "to": [
            {
              "part": "IC",
              "terminal": "VI"
            }
          ]
        },
        {
          "color": "Black",
          "to": [
            {
              "part": "IC",
              "terminal": "GND"
            }
          ]
        }
      ],
      "homeDx": -5
    },
    {
      "id": "F1R",
      "code": "F1",
      "label": "IC-R-xx-yy",
      "home": "To Access Control Panel",
      "homeTerminals": {
        "Red": "REX IN",
        "Black": "REX COM"
      },
      "conductors": [
        {
          "color": "Red",
          "to": [
            {
              "part": "IC",
              "terminal": "DO1 NO"
            }
          ]
        },
        {
          "color": "Black",
          "to": [
            {
              "part": "IC",
              "terminal": "DO1 COM"
            }
          ]
        }
      ]
    }
  ],
  "deviceOrder": [
    "IC"
  ],
  "labelLegend": [
    "Cable Label:",
    "xx-Floor Number",
    "yy-Device Number"
  ],
  "notes": {
    "heading": "Door Operation",
    "paragraphs": [
      "Ingress: Pick a tenant on the intercom; the tenant opens the door from the ButterflyMX app, or a visitor enters a PIN or mobile key. The intercom's relay signals the access control panel's REX or door-release input, which releases the lock.",
      "Egress: No change: the panel's REX and emergency release stay as they are.",
      "Fire Alarm Condition: No change: the panel and lock keep their fire alarm release.",
      "Intercom Terminations (ButterflyMX install guide p.5): F1 (IC-P) Red VI, Black GND. F1 (IC-R) Red DO1 NO, Black DO1 COM. The relay is dry, rated 2 A at 30 VDC (guide p.6).",
      "Panel Terminations: F1 (IC-R) Red and Black on the panel's REX or door-release input, in parallel with any contact already there (guide p.15). Trace and test that input before you land the pair.",
      "Power: Plug the ButterflyMX 24 VDC adapter (2.08 A) into a UPS in the network closet, then run 16/2 (F1, IC-P) to the intercom. 16 AWG carries it up to 100 ft (guide p.8); past 100 ft, use 14 AWG. ButterflyMX voids the warranty without a UPS of at least 600 VA (guide p.7).",
      "Video Intercom: ButterflyMX 8 in. surface, 5.67 x 11.54 x 2.43 in (cut sheet), on the XBUT-HG003S 45-degree angle wall mount. Keep the touch screen no higher than 48 in. above the floor (cut sheet, ADA)."
    ]
  },
  "circuitExceptions": [
    {
      "key": "exposed:IC",
      "why": "Wired as ButterflyMX's install guide p.15 directs: the intercom's dry relay goes to the access control panel's REX or door-release input, in conduit on the secure side. The intercom has no tamper output (guide p.5), so shorting the pair behind the unit would release the door; run the pair in conduit and keep the panel inside."
    }
  ]
};
