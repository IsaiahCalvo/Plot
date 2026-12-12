import type { TypicalSpec } from "../types.ts";

/**
 * A17: a Verkada TD53 intercom as the door's own controller, holding a Locknetics (Allegion) MG600DT maglock through a
 * lock power supply, with a DS161 REX motion sensor and a pneumatic push button that each break the magnet's
 * power. L3 lands on the maglock's built-in door status sensor, so no separate contact is bought
 * (St John's Tenafly, hub job 38, gap 9: the job's Type A1, promoted).
 */
export const DOOR_VERKADA_TD53_MAGLOCK: TypicalSpec = {
  "code": "A17",
  "title": "Door Type A17 Layout and Wiring",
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
      "id": "IC",
      "kind": "intercom",
      "label": "Video Intercom",
      "keyText": "Verkada, Video Intercom with Built-in Card Reader, semi-flush in a double-gang back box, TD53",
      "productId": "Verkada TD53",
      "size": {
        "w": 4.7,
        "h": 9,
        "d": 0.91
      },
      "poe": {
        "class": 4,
        "watts": 25.5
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
          "name": "Relay 1 NC",
          "text": "NC",
          "role": "relayNC",
          "contact": "Relay 1"
        },
        {
          "name": "Relay 1 COM",
          "text": "COM",
          "role": "relayC",
          "contact": "Relay 1"
        },
        {
          "name": "Relay 1 NO",
          "text": "NO",
          "role": "relayNO",
          "contact": "Relay 1"
        },
        {
          "name": "Relay 2 NC",
          "text": "NC",
          "role": "relayNC",
          "contact": "Relay 2"
        },
        {
          "name": "Relay 2 COM",
          "text": "COM",
          "role": "relayC",
          "contact": "Relay 2"
        },
        {
          "name": "Relay 2 NO",
          "text": "NO",
          "role": "relayNO",
          "contact": "Relay 2"
        },
        {
          "name": "IN3",
          "role": "signal"
        },
        {
          "name": "IN2",
          "role": "signal"
        },
        {
          "name": "IN1",
          "role": "signal"
        },
        {
          "name": "GND",
          "role": "ground"
        },
        {
          "name": "RS-485 B+",
          "role": "signal"
        },
        {
          "name": "RS-485 A-",
          "role": "signal"
        }
      ],
      "wallMount": "semiFlush",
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
      "id": "REX",
      "kind": "rex",
      "label": "Request-to-Exit Motion Detector",
      "keyText": "Bosch, Request-to-exit Motion Sensor, DS161",
      "productId": "Bosch DS161",
      "size": {
        "w": 6.7,
        "h": 1.8,
        "d": 1.7
      },
      "mount": {
        "heightIn": 4,
        "ref": "frameTop"
      },
      "slot": "overDoor",
      "face": "exit",
      "showAllTerminals": true,
      "terminalBlocks": true,
      "terminals": [
        {
          "name": "Power -",
          "text": "12-30VAC/VDC (-)",
          "role": "power-"
        },
        {
          "name": "Power +",
          "text": "12-30VAC/VDC (+)",
          "role": "power+"
        },
        {
          "name": "R",
          "text": "R Terminal",
          "role": "signal"
        },
        {
          "name": "D",
          "text": "D Terminal",
          "role": "signal"
        },
        {
          "name": "Tamper 1",
          "text": "Tamper Contact (T)",
          "role": "signal"
        },
        {
          "name": "Tamper 2",
          "text": "Tamper Contact (T)",
          "role": "signal"
        },
        {
          "blockStart": true,
          "name": "Relay 1 NO",
          "text": "Normal Open (NO)",
          "role": "relayNO",
          "contact": "Relay 1"
        },
        {
          "name": "Relay 1 C",
          "text": "COMMON (C)",
          "role": "relayC",
          "contact": "Relay 1"
        },
        {
          "name": "Relay 1 NC",
          "text": "Normal Closed (NC)",
          "role": "relayNC",
          "contact": "Relay 1"
        },
        {
          "name": "Relay 2 NO",
          "text": "Normal Open (NO)",
          "role": "relayNO",
          "contact": "Relay 2"
        },
        {
          "name": "Relay 2 C",
          "text": "COMMON (C)",
          "role": "relayC",
          "contact": "Relay 2"
        },
        {
          "name": "Relay 2 NC",
          "text": "Normal Closed (NC)",
          "role": "relayNC",
          "contact": "Relay 2"
        }
      ],
      "drawMa": 65,
      "dipSwitch": [
        1,
        2,
        3,
        5,
        6,
        7
      ],
      "dipNote": "DIP 1, 2, 3, 5, 6, 7 ON: LED on, timer restarts, fail safe, 4 sec, high sensitivity",
      "elevation": {
        "fromCenterIn": -4
      },
      "byOthers": false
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
      "id": "A1",
      "code": "A1",
      "label": "IC-xx-yy",
      "home": "To PoE Switch (By Others)",
      "plugTo": "IC",
      "conductors": []
    },
    {
      "id": "E3",
      "code": "E1",
      "label": "IC-D-xx-yy",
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
              "terminal": "Relay 1 NO"
            }
          ]
        },
        {
          "color": "Black",
          "to": [
            {
              "part": "IC",
              "terminal": "Relay 1 COM"
            }
          ]
        }
      ]
    },
    {
      "id": "L2",
      "code": "L2",
      "label": "REX-D-xx-yy",
      "home": "To Video Intercom",
      "homeTerminals": {
        "White": "IN2",
        "Green": "GND"
      },
      "columnOver": [
        {
          "part": "REX",
          "terminal": "Relay 1 C"
        },
        {
          "part": "REX",
          "terminal": "Relay 1 NO"
        }
      ],
      "topTickSide": "right",
      "boxConductors": [
        "Black",
        "Red",
        "Green",
        "White"
      ],
      "boxCenter": [
        "Green",
        "White"
      ],
      "conductors": [
        {
          "color": "Green",
          "to": [
            {
              "part": "REX",
              "terminal": "Relay 1 C"
            }
          ]
        },
        {
          "color": "White",
          "to": [
            {
              "part": "REX",
              "terminal": "Relay 1 NO"
            }
          ]
        },
        {
          "color": "Red",
          "to": [],
          "spare": true
        },
        {
          "color": "Black",
          "to": [],
          "spare": true
        }
      ],
      "homePart": "IC"
    },
    {
      "id": "E2",
      "code": "E2",
      "label": "REX-P-xx-yy",
      "home": "To Lock Power Supply",
      "homeRoles": {
        "Red": "source+",
        "Black": "source-"
      },
      "homeTerminals": {
        "Red": "AUX +",
        "Black": "AUX -"
      },
      "conductors": [
        {
          "color": "Red",
          "to": [
            {
              "part": "REX",
              "terminal": "Power +"
            }
          ]
        },
        {
          "color": "Black",
          "to": [
            {
              "part": "REX",
              "terminal": "Power -"
            }
          ]
        }
      ]
    },
    {
      "id": "E1",
      "code": "E1",
      "inBox": true,
      "conductors": [
        {
          "color": "Red",
          "to": [
            {
              "part": "REX",
              "terminal": "Relay 2 NC"
            }
          ]
        },
        {
          "color": "Black",
          "to": [
            {
              "part": "REX",
              "terminal": "Relay 2 C"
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
        "White",
        "Green",
        "Black",
        "Red"
      ],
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
        },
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
      "home": "To Lock Power Supply",
      "homeRoles": {
        "Red": "source+",
        "Black": "source-"
      },
      "homeTerminals": {
        "Red": "NC",
        "Black": "COM"
      },
      "fireRelease": "Wire the fire alarm control panel's relay (by others) to the lock power supply's fire alarm input, which drops the magnetic lock.",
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
      "home": "To Video Intercom",
      "homeTerminals": {
        "Red": "IN1",
        "Black": "GND"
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
      ],
      "homePart": "IC"
    }
  ],
  "clearanceIn": 0.5,
  "boxSplices": [
    {
      "y": 121.22,
      "ends": [
        {
          "cable": "E1",
          "color": "Red"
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
          "cable": "E1",
          "color": "Black"
        },
        {
          "cable": "D1",
          "color": "Black"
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
    },
    {
      "y": 131.13,
      "ends": [
        {
          "cable": "L2",
          "color": "Green"
        },
        {
          "cable": "D1",
          "color": "Green",
          "dot": false
        }
      ]
    },
    {
      "y": 135.2,
      "ends": [
        {
          "cable": "L2",
          "color": "White"
        },
        {
          "cable": "D1",
          "color": "White",
          "dot": false
        }
      ]
    }
  ],
  "deviceOrder": [
    "IC",
    "REX",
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
      "Ingress: Tap a card on the intercom's built-in reader, or answer the call in Command or the Verkada app. The intercom's relay 1 then triggers the lock power supply, which drops the magnetic lock.",
      "Egress: The request-to-exit motion sensor and the push button each break the magnetic lock's power directly and tell the intercom's IN 2 that someone is leaving.",
      "Fire Alarm Condition: The fire alarm relay (by others) on the lock power supply's fire alarm input drops the magnetic lock, so the door is free both ways.",
      "Verkada TD53 Terminations: A1 to the PoE switch. L3 Red IN1, Black GND. L2 White IN2, Green GND (L2 Red and Black spare). E1 (IC-D) Red Relay 1 NO, Black Relay 1 COM.",
      "Lock Power Supply: E1 (IC-D) Red IN, Black GND on the trigger input of the output that feeds L4 (Red NC, Black COM, fail-safe). E2 to the supply's AUX output powers the motion sensor.",
      "The motion sensor's relay 2 and the push button's NC contact each break the maglock's power directly, so the door opens from inside with no help from the intercom."
    ]
  },
  "circuitExceptions": [
    {
      "key": "exposed:IC",
      "why": "Ruled 2026-10-02: the TD53 is the door's own controller, so its relay 1 triggers the lock power supply, as Verkada's TD53 install guide p.20 wires it. The supply sits on the secure side, and the TD53 reports tamper by its accelerometer (p.3)."
    }
  ]
};
