import type { TypicalSpec } from "../types.ts";

/**
 * A11: Verkada TD33 slim mullion intercom as the door's own controller, built from the TD33 install guide (pigtail p.11, wiring p.13) and datasheet (802.3af, 11.5 W, one dry relay at 30 VDC 1 A) for St Leos (gap S30-4).
 */
export const DOOR_VERKADA_TD33: TypicalSpec = {
  "code": "A11",
  "title": "Door Type A6 Layout and Wiring",
  "context": {
    "kind": "door",
    "widthIn": 36,
    "heightIn": 84,
    "frameIn": 3,
    "hingeSide": "right",
    "ceilingIn": 108,
    "conduit": "3/4\" Conduit"
  },
  "parts": [
    {
      "id": "DC",
      "kind": "doorContact",
      "label": "Door Contact",
      "productId": "GRI 4460A",
      "size": {
        "w": 1,
        "h": 1,
        "d": 1
      },
      "mount": {
        "heightIn": 1,
        "ref": "frameTop"
      },
      "slot": "frameHead",
      "face": "exit",
      "boxNote": "When the door is closed",
      "terminals": [
        {
          "name": "C",
          "lead": "Red",
          "role": "relayC"
        },
        {
          "name": "NC",
          "lead": "Brown",
          "role": "relayNC"
        }
      ],
      "internals": [
        {
          "kind": "contactNC",
          "terminals": [
            "C",
            "NC"
          ]
        }
      ],
      "keyText": "Door Position Contact, recessed"
    },
    {
      "id": "IC",
      "kind": "intercom",
      "label": "Video Intercom",
      "keyText": "Slim Mullion Video Intercom with Built-in Card Reader, Verkada TD33, on its surface mount plate on the mullion",
      "productId": "Verkada TD33",
      "size": {
        "w": 1.7,
        "h": 9,
        "d": 1.1
      },
      "poe": {
        "class": 3,
        "watts": 11.5
      },
      "mount": {
        "heightIn": 43.5,
        "ref": "floor"
      },
      "slot": "wallLatch",
      "face": "entry",
      "operable": true,
      "priority": 10,
      "dimension": true,
      "terminalBlocks": true,
      "terminals": [
        {
          "jack": "rj45",
          "name": "PoE",
          "text": "RJ45",
          "role": "data"
        },
        {
          "name": "NO",
          "lead": "Brown",
          "role": "relayNO",
          "contact": "Relay"
        },
        {
          "name": "COM",
          "lead": "Yellow",
          "role": "relayC",
          "contact": "Relay"
        },
        {
          "name": "NC",
          "lead": "Blue",
          "role": "relayNC",
          "contact": "Relay"
        },
        {
          "name": "RS-485 A",
          "lead": "White",
          "role": "signal"
        },
        {
          "name": "RS-485 B",
          "lead": "Green",
          "role": "signal"
        },
        {
          "name": "IN 1",
          "lead": "Teal",
          "role": "signal"
        },
        {
          "name": "GND 1",
          "lead": "Black",
          "role": "ground"
        },
        {
          "name": "IN 2",
          "lead": "Orange",
          "role": "signal"
        },
        {
          "name": "GND 2",
          "lead": "Black",
          "role": "ground"
        },
        {
          "name": "Shield GND",
          "lead": "Green/Yellow",
          "role": "ground"
        }
      ]
    },
    {
      "id": "ES",
      "kind": "strike",
      "label": "Electric Strike",
      "productId": "Electric Strike, fail-secure",
      "byOthers": false,
      "size": {
        "w": 1.4,
        "h": 9,
        "d": 1.5
      },
      "mount": {
        "heightIn": 40,
        "ref": "floor"
      },
      "slot": "latchJamb",
      "face": "exit",
      "terminals": [
        {
          "name": "+",
          "lead": "Red",
          "role": "power+"
        },
        {
          "name": "-",
          "lead": "Black",
          "role": "power-"
        }
      ],
      "internals": [
        {
          "kind": "coil",
          "terminals": [
            "+",
            "-"
          ],
          "caption": "Strike"
        }
      ],
      "keyText": "Electric Strike, fail-secure, 12/24 VDC (by others)"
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
      "id": "E1",
      "code": "E1",
      "label": "ICR-D-xx-yy",
      "home": "To Lock Power Supply",
      "homeTerminals": {
        "Red": "IN",
        "Black": "GND"
      },
      "conductors": [
        {
          "color": "Red",
          "to": [
            {
              "part": "IC",
              "terminal": "NO"
            }
          ]
        },
        {
          "color": "Black",
          "to": [
            {
              "part": "IC",
              "terminal": "COM"
            }
          ]
        }
      ]
    },
    {
      "id": "A1",
      "code": "A1",
      "label": "IC-xx-yy",
      "home": "To PoE Switch (By Others)",
      "plugTo": "IC",
      "conductors": []
    },
    {
      "id": "L4",
      "code": "L4",
      "label": "LU-D-xx-yy",
      "home": "To Lock Power Supply",
      "homeRoles": {
        "Red": "source+",
        "Black": "source-"
      },
      "homeTerminals": {
        "Red": "NO",
        "Black": "COM"
      },
      "conductors": [
        {
          "color": "Red",
          "to": [
            {
              "part": "ES",
              "terminal": "+"
            }
          ]
        },
        {
          "color": "Black",
          "to": [
            {
              "part": "ES",
              "terminal": "-"
            }
          ]
        }
      ]
    },
    {
      "id": "L3",
      "code": "L3",
      "label": "DC-D-xx-yy",
      "home": "To Video Intercom",
      "homePart": "IC",
      "homeTerminals": {
        "Red": "IN 1",
        "Black": "GND 1"
      },
      "conductors": [
        {
          "color": "Red",
          "to": [
            {
              "part": "DC",
              "terminal": "C"
            }
          ]
        },
        {
          "color": "Black",
          "to": [
            {
              "part": "DC",
              "terminal": "NC"
            }
          ]
        }
      ]
    }
  ],
  "deviceOrder": [
    "IC",
    "ES",
    "DC"
  ],
  "labelLegend": [
    "Cable Label:",
    "xx-Floor Number",
    "yy-Device Number"
  ],
  "notes": {
    "heading": "Door Operation",
    "paragraphs": [
      "Ingress: Tap a card on the intercom's built-in reader, or answer the call in Command, the Verkada app or a desk station. The intercom's relay then switches the lock power supply, which releases the lock.",
      "Egress: Free egress at all times by mechanical hardware. There is no REX: set the door's forced-open alarm to ignore exits by the lever, or add a REX on IN 2.",
      "Fire Alarm Condition: The fail-secure lock stays locked from the entry side. You can still exit freely.",
      "Set up the intercom as the door's own access controller (TD33 install guide p.13). It takes no port on an access control panel, and nothing runs to one.",
      "Intercom Terminations (TD33 install guide p.11, pigtail colors):",
      "L3: Red to Teal IN 1 (the door contact must be on IN 1), Black to Black GND.",
      "E1: Red to Brown NO, Black to Yellow COM, to the lock power supply's trigger input IN and GND.",
      "L4: Red NO, Black COM on the lock power supply's output (fail secure).",
      "White and Green (RS-485) and Orange IN 2 stay spare: tape them back in the junction box.",
      "Lock Power Supply: Mount it on the secure side. The intercom's relay is dry (30 VDC at 1 A), so it cannot power the lock itself.",
      "Video Intercom: Verkada TD33 on PoE 802.3af (A1), 11.5 W, 1.7 x 9.0 x 1.1 in (TD33 datasheet p.2). Keep the top of the reader no higher than 48\" above the floor, so the call button stays within ADA reach."
    ]
  },
  "circuitExceptions": [
    {
      "key": "exposed:IC",
      "why": "The TD33 is the door's own controller, so its relay triggers the lock power supply, as Verkada's TD33 install guide p.13 wires it. The supply sits on the secure side."
    }
  ]
};
