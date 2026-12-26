import type { TypicalSpec } from "../types.ts";

/**
 * A13: a Verkada AD34 reader with no lock and no door contact on a controller's reader port: elevator cab, pedestal or time clock (Somerset and Cape May, gap S27).
 */
export const READER_ONLY: TypicalSpec = {
  "code": "A13",
  "title": "Door Type A3 Layout and Wiring",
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
    }
  ],
  "deviceOrder": [
    "CR"
  ],
  "labelLegend": [
    "Cable Label:",
    "xx-Floor Number",
    "yy-Device Number"
  ],
  "notes": {
    "heading": "Reader Operation",
    "paragraphs": [
      "Ingress: Tap a card: the reader logs the tap in Verkada Command. It opens no door and drives no lock.",
      "Egress: None: there is no door.",
      "Fire Alarm Condition: None: there is no lock.",
      "Use it for an elevator cab, a vehicle or parking pedestal, or a time clock. Set up its port on the Verkada controller (AC12, AC42 or AC62) as a reader-only door, with no lock and no door contact, so Command keeps the taps without door-forced or door-held alarms.",
      "Elevator Cab: The elevator contractor runs L1 in the traveling cable and mounts the reader in the cab's car station. Floor enable through the elevator controller is by others.",
      "Pedestal: Mount the reader on a gooseneck pedestal (by others), with its conduit run underground to the building.",
      "Verkada Controller Terminations: L1 White A, Green B, Red +, Black −.",
      "Reader Cable Shield: Use shielded cable for L1 on a long run or one beside power. Join the reader's drain lead to the shield, and land the shield on the controller's drain screw only."
    ]
  }
};
