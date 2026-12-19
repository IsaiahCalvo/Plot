import type { TypicalSpec } from "../types.ts";

/**
 * A16: a Verkada TD33 slim mullion intercom as the door's own controller, holding a maglock through an
 * Altronix AL175ULX lock power supply, with a REX motion sensor and a push button that each break the
 * magnet's power (Clifton Blue Academy, hub job 35, gap 7). The A11 pigtail and wiring from the TD33
 * install guide (pigtail p.11, wiring p.13), the A2 maglock egress chain, parts named as EDC's estimate
 * buys them (Schlage M420P, SCAN 2B, 623-RD-EX-SF626, GRI 4460A).
 */
export const DOOR_VERKADA_TD33_MAGLOCK: TypicalSpec = {
  "code": "A16",
  "title": "Door Type A16 Layout and Wiring",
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
      "keyText": "Verkada, Slim Mullion Video Intercom with Built-in Card Reader, TD33-HW",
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
      "elevation": {
        "fromCenterIn": -16
      },
      "keyText": "GRI, Door Position Contact, HD Metal, Wired, 4460A"
    },
    {
      "id": "ML",
      "kind": "maglock",
      "label": "Magnetic Lock",
      "keyText": "Schlage, Magnetic Lock, 500 lb Holding Force, Magnetic Bond Sensor, Relock Time Delay, Door Position Switch, M420P",
      "productId": "Schlage M420P",
      "size": {
        "w": 10.5,
        "h": 2.9,
        "d": 1.6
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
        }
      ],
      "elevation": {
        "fromCenterIn": 9
      }
    },
    {
      "id": "REX",
      "kind": "rex",
      "label": "Request-to-Exit Motion Detector",
      "keyText": "Schlage, Request-to-exit Motion Sensor, SCAN 2B",
      "productId": "Schlage SCAN 2B",
      "size": {
        "w": 7.125,
        "h": 1.75,
        "d": 1.87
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
          "name": "-",
          "text": "12-24 VDC (-)",
          "role": "power-"
        },
        {
          "name": "+",
          "text": "12-24 VDC (+)",
          "role": "power+"
        },
        {
          "blockStart": true,
          "name": "IN+",
          "text": "Lock control relay, common (lock power in)",
          "role": "relayC",
          "contact": "Lock Control"
        },
        {
          "name": "DEVICE",
          "text": "Lock control relay, NC (to lock +)",
          "role": "relayNC",
          "contact": "Lock Control"
        },
        {
          "blockStart": true,
          "name": "NO",
          "text": "REX Normal Open (NO)",
          "role": "relayNO",
          "contact": "REX"
        },
        {
          "name": "COM",
          "text": "REX COMMON (COM)",
          "role": "relayC",
          "contact": "REX"
        },
        {
          "name": "NC",
          "text": "REX Normal Closed (NC)",
          "role": "relayNC",
          "contact": "REX"
        }
      ],
      "elevation": {
        "fromCenterIn": -4
      }
    },
    {
      "id": "PB",
      "kind": "pushButton",
      "label": "Push Button",
      "keyText": "Schlage, Request-to-exit Push Button, Single Gang, Red, \"PUSH TO EXIT\", 623-RD-EX-SF626",
      "productId": "Schlage 623-RD-EX-SF626",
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
        "Push to Exit",
        "Button"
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
      "dimension": true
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
      "id": "L2",
      "code": "L2",
      "label": "REX-D-xx-yy",
      "home": "To Video Intercom",
      "homePart": "IC",
      "homeTerminals": {
        "White": "IN 2",
        "Green": "GND 2"
      },
      "conductors": [
        {
          "color": "White",
          "to": [
            {
              "part": "REX",
              "terminal": "NO"
            }
          ]
        },
        {
          "color": "Green",
          "to": [
            {
              "part": "REX",
              "terminal": "COM"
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
      "columnOver": [
        {
          "part": "REX",
          "terminal": "COM"
        },
        {
          "part": "REX",
          "terminal": "NO"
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
      ]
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
              "terminal": "+"
            }
          ]
        },
        {
          "color": "Black",
          "to": [
            {
              "part": "REX",
              "terminal": "-"
            }
          ]
        }
      ]
    },
    {
      "id": "E1J",
      "code": "E1",
      "inBox": true,
      "conductors": [
        {
          "color": "Red",
          "to": [
            {
              "part": "REX",
              "terminal": "DEVICE"
            }
          ]
        },
        {
          "color": "Black",
          "to": [
            {
              "part": "REX",
              "terminal": "IN+"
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
      "fireRelease": "Maglocks must release on fire alarm. Wire the fire alarm control panel's relay (by others) to the lock power supply's fire alarm disconnect input, which drops the lock output.",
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
  "clearanceIn": 0.5,
  "boxSplices": [
    {
      "y": 121,
      "ends": [
        {
          "cable": "E1J",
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
      "y": 124.5,
      "ends": [
        {
          "cable": "E1J",
          "color": "Black"
        },
        {
          "cable": "D1",
          "color": "Black"
        }
      ]
    },
    {
      "y": 128,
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
      "y": 131.5,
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
      "y": 135,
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
    "ML",
    "DC"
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
      "Ingress: Tap a card on the intercom's built-in reader, or answer the call in Command, the Verkada app or the desk station. The intercom's relay switches the lock power supply, which drops power to the maglock.",
      "Egress: The REX motion sensor and the push button each break the maglock's power directly and tell the intercom's IN 2 that someone is leaving.",
      "Fire Alarm Condition: Wire the fire alarm panel's relay (by others) to the lock power supply's fire alarm disconnect input. On alarm the supply drops the lock output, so the door is free both ways.",
      "Pair of doors: the estimate buys one M420P (a single-door magnet) for each pair. Confirm at the door which leaf it holds and how the other leaf is fixed.",
      "Set up the intercom as the door's own access controller (TD33 install guide p.13). It takes no port on an access control panel.",
      "Intercom Terminations (TD33 install guide p.11, pigtail colors): L3 Red to Teal IN 1 (the door contact must be on IN 1), Black to Black GND. L2 White to Orange IN 2, Green to Black GND; Red and Black are spare, cut and taped in the junction box. E1 Red to Brown NO, Black to Yellow COM, to the supply's trigger input.",
      "E2: Red and Black bring power from the lock power supply's second output to the motion sensor's + and -.",
      "L4: Red and Black on the lock power supply's lock output (fail safe), broken in the junction box by the motion sensor's lock control relay and the push button's NC contact.",
      "REX motion sensor terminals are drawn by what they do. Land them by the names in Schlage's SCAN II instructions.",
      "Lock Power Supply: Altronix AL175ULX (two outputs, 12/24 VDC) on the secure side. The intercom's relay is dry (30 VDC at 1 A), so it cannot power the lock itself.",
      "Video Intercom: Verkada TD33 on PoE 802.3af (A1), 11.5 W. Keep the top of the reader no higher than 48\" above the floor."
    ]
  },
  "circuitExceptions": [
    {
      "key": "exposed:IC",
      "why": "The TD33 is the door's own controller, so its relay triggers the lock power supply, as Verkada's TD33 install guide p.13 wires it. The supply sits on the secure side."
    }
  ]
};
