import type { TypicalSpec } from "../types.ts";

/**
 * A18: a Verkada AD34 reader door with a Locknetics (Allegion) MG600DT maglock and a pneumatic push button, no REX motion
 * sensor. The push button's NC contact breaks the magnet's power and its NO tells the AC43's REX1; L3 lands on
 * the maglock's built-in door status sensor (St John's Tenafly, hub job 38, gap 9: the job's Type B1, promoted).
 */
export const DOOR_VERKADA_MAGLOCK_PB: TypicalSpec = {
  "code": "A18",
  "title": "Door Type A18 Layout and Wiring",
  "context": {
    "kind": "door",
    "widthIn": 36,
    "heightIn": 84,
    "frameIn": 3,
    "hingeSide": "right",
    "ceilingIn": 108,
    "conduit": "3/4” Conduit"
  },
  "parts": [
    {
      "id": "CR",
      "kind": "cardReader",
      "label": "Card Reader",
      "keyText": "Card Reader, Verkada AD34",
      "productId": "Verkada AD34",
      "size": {
        "w": 1.6,
        "h": 5.2,
        "d": 0.7
      },
      "mount": {
        "heightIn": 42,
        "ref": "floor"
      },
      "slot": "wallLatch",
      "face": "entry",
      "operable": true,
      "priority": 10,
      "dimension": true,
      "drawMa": 250,
      "pinRow": true,
      "terminals": [
        {
          "name": "RS485-A",
          "lead": "White",
          "role": "signal"
        },
        {
          "name": "RS485-B",
          "lead": "Green",
          "role": "signal"
        },
        {
          "name": "+12V",
          "lead": "Red",
          "role": "power+"
        },
        {
          "name": "GND",
          "lead": "Black",
          "role": "power-"
        }
      ],
      "byOthers": false
    },
    {
      "id": "ML",
      "kind": "maglock",
      "label": "Magnetic Lock",
      "keyText": "Locknetics, Magnetic Lock, 600 lb, fail-safe, built-in door status sensor, MG600DT",
      "productId": "Locknetics MG600DT",
      "size": {
        "w": 9.88,
        "h": 1.88,
        "d": 1.04
      },
      "mount": {
        "heightIn": -1.5,
        "ref": "frameTop"
      },
      "slot": "frameHead",
      "face": "exit",
      "terminals": [
        {
          "name": "Lock +",
          "lead": "Red",
          "role": "power+"
        },
        {
          "name": "Lock -",
          "lead": "Black",
          "role": "power-"
        },
        {
          "name": "DSM C",
          "lead": "Red",
          "role": "relayC"
        },
        {
          "name": "DSM NC",
          "lead": "Black",
          "role": "relayNC"
        }
      ],
      "internals": [
        {
          "kind": "coil",
          "terminals": [
            "Lock +",
            "Lock -"
          ],
          "caption": "Lock"
        },
        {
          "kind": "contactNC",
          "terminals": [
            "DSM C",
            "DSM NC"
          ]
        }
      ],
      "elevation": {
        "fromCenterIn": 9
      },
      "drawMa": 500
    },
    {
      "id": "PB",
      "kind": "pushButton",
      "label": "Pneumatic Push Button",
      "keyText": "Request-to-exit Push Button, pneumatic time delay, form Z",
      "productId": "Pneumatic time-delay push button, form Z",
      "size": {
        "w": 2.75,
        "h": 4.5,
        "d": 1.5
      },
      "mount": {
        "heightIn": 42,
        "ref": "floor"
      },
      "slot": "wallLatch",
      "face": "exit",
      "operable": true,
      "nameLines": [
        "Pneumatic Push Button",
        "(Form Z Contact)"
      ],
      "terminals": [
        {
          "name": "NO 1",
          "lead": "White",
          "role": "relayNO"
        },
        {
          "name": "NO 2",
          "lead": "White",
          "role": "relayNO"
        },
        {
          "name": "NC 1",
          "lead": "Red",
          "role": "relayNC"
        },
        {
          "name": "NC 2",
          "lead": "Red",
          "role": "relayNC"
        }
      ],
      "internals": [
        {
          "kind": "contactNO",
          "terminals": [
            "NO 1",
            "NO 2"
          ]
        },
        {
          "kind": "contactNC",
          "terminals": [
            "NC 1",
            "NC 2"
          ]
        }
      ],
      "dimension": true,
      "byOthers": false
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
      "id": "L1",
      "code": "L1",
      "label": "CR-D-xx-yy",
      "home": "To Access Control Panel",
      "homeRoles": {
        "Red": "source+",
        "Black": "source-"
      },
      "homeTerminals": {
        "White": "A",
        "Green": "B",
        "Red": "+",
        "Black": "-"
      },
      "homeRatings": {
        "Red": {
          "port": "reader port",
          "mA": 250,
          "volts": "12"
        }
      },
      "conductors": [
        {
          "color": "White",
          "to": [
            {
              "part": "CR",
              "terminal": "RS485-A"
            }
          ]
        },
        {
          "color": "Green",
          "to": [
            {
              "part": "CR",
              "terminal": "RS485-B"
            }
          ]
        },
        {
          "color": "Red",
          "to": [
            {
              "part": "CR",
              "terminal": "+12V"
            }
          ]
        },
        {
          "color": "Black",
          "to": [
            {
              "part": "CR",
              "terminal": "GND"
            }
          ]
        }
      ]
    },
    {
      "id": "L2",
      "code": "L2",
      "label": "REX-D-xx-yy",
      "home": "To Access Control Panel",
      "homeTerminals": {
        "White": "REX1",
        "Green": "GND (REX1)"
      },
      "topTickSide": "right",
      "conductors": [
        {
          "color": "White",
          "to": [
            {
              "part": "PB",
              "terminal": "NO 1"
            }
          ]
        },
        {
          "color": "Green",
          "to": [
            {
              "part": "PB",
              "terminal": "NO 2"
            }
          ]
        }
      ]
    },
    {
      "id": "D1",
      "code": "D1",
      "inBox": true,
      "boxConductors": [
        "Black",
        "Red"
      ],
      "conductors": [
        {
          "color": "Red",
          "to": [
            {
              "part": "PB",
              "terminal": "NC 1"
            }
          ]
        },
        {
          "color": "Black",
          "to": [
            {
              "part": "PB",
              "terminal": "NC 2"
            }
          ]
        }
      ]
    },
    {
      "id": "L4",
      "code": "L4",
      "label": "LU-D-xx-yy",
      "home": "To Access Control Panel",
      "homeRoles": {
        "Red": "source+",
        "Black": "source-"
      },
      "homeTerminals": {
        "Red": "NC",
        "Black": "COM"
      },
      "fireRelease": "AC42 or AC62: wire the fire alarm control panel's relay (by others) to the controller's FAI, which cuts power to every wet lock (AC42 guide p.19, AC62 guide p.21). AC12, which has no fire alarm input: wire the fire alarm relay's NC contact (by others) in series with L4 Red at the controller.",
      "conductors": [
        {
          "color": "Red",
          "to": [
            {
              "part": "ML",
              "terminal": "Lock +"
            }
          ]
        },
        {
          "color": "Black",
          "to": [
            {
              "part": "ML",
              "terminal": "Lock -"
            }
          ]
        }
      ]
    },
    {
      "id": "L3",
      "code": "L3",
      "label": "DC-D-xx-yy",
      "home": "To Access Control Panel",
      "homeTerminals": {
        "Red": "DPI",
        "Black": "GND (DPI)"
      },
      "conductors": [
        {
          "color": "Red",
          "to": [
            {
              "part": "ML",
              "terminal": "DSM C"
            }
          ]
        },
        {
          "color": "Black",
          "to": [
            {
              "part": "ML",
              "terminal": "DSM NC"
            }
          ]
        }
      ]
    }
  ],
  "clearanceIn": 0.5,
  "boxSplices": [
    {
      "y": 121.22,
      "ends": [
        {
          "cable": "D1",
          "color": "Black"
        },
        {
          "cable": "L4",
          "color": "Red",
          "part": "stop"
        }
      ]
    },
    {
      "y": 125.9,
      "ends": [
        {
          "cable": "D1",
          "color": "Red"
        },
        {
          "cable": "L4",
          "color": "Red",
          "part": "resume"
        }
      ]
    }
  ],
  "deviceOrder": [
    "CR",
    "PB",
    "ML"
  ],
  "layout": {
    "columnGap": 10,
    "keysAt": [
      214,
      71.37
    ],
    "keysWidth": 140
  },
  "labelLegend": [
    "Cable Label:",
    "xx-Floor Number",
    "yy-Device Number"
  ],
  "notes": {
    "heading": "Door Operation",
    "paragraphs": [
      "Ingress: Valid card read on the Verkada AD34 reader opens the controller's door relay and drops the magnetic lock.",
      "Egress: Press the push button. Its NC contact breaks the magnetic lock's power directly and its NO contact tells the controller's REX1 that someone is leaving. No REX motion sensor at this door.",
      "Fire Alarm Condition: The fire alarm control panel's relay (by others) on the AC43's FAI cuts power to the magnetic lock, so the door is free both ways.",
      "Verkada AC43 Terminations: L1 White A, Green B, Red +, Black −. L2 White REX1, Green GND (REX1). L4 Red NC, Black COM. L3 Red DPI, Black GND (DPI).",
      "No REX motion sensor at this door (SOW). The push button's NC contact breaks the maglock's power directly; its NO contact tells the controller's REX1 that someone is leaving.",
      "Reader Cable Shield: Use shielded cable for L1. Join the reader's Silver drain lead to the shield, and land the shield on the controller's drain screw only."
    ]
  },
  "circuitExceptions": []
};

/**
 * The MG600DT on its own, for the parts library and `typical swap-part` (Lacey Twp, hub job 76 gap 3: B1 drew an M62).
 * Locknetics MG Series data sheet 113789: 600 lb, 12/24 VDC field set, 0.5 A at 12 V and 0.26 A at 24 V,
 * 9 7/8 x 1 7/8 x 1 1/16 in, DT: door status sensor (SPDT) and a 0-90 s timer.
 */
export const LOCKNETICS_MG600DT = DOOR_VERKADA_MAGLOCK_PB.parts.find((part) => part.id === "ML")!;
