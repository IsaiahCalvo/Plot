"""Write spots.json for Dover 6th Grade Annex clocks from EDC's System Surveyor layout.
usage: spots.py <blobs.json from 163-great-meadows/work/ssblob.py> <out spots.json> <box x> <box y> <pointIn>
The layout bakes its icons into the plan picture, so ssblob.py finds them by the legend icons' colour (page points).
The GEN tags under the icons are pixels too: read by eye off an 8x render and listed here in ssblob's order
(top to bottom). Rooms come from the architect's room names under the icons; "Room" where none is legible.
Sheet inches = plan box + page point x pointIn, both from `sheet plan`'s reply (build.sh passes them)."""
import json, sys

ROWS = [  # EDC tag, room
    ("GEN-010", "Food Service"), ("GEN-009", "Multipurpose Room, North End"), ("GEN-012", "Classroom"),
    ("GEN-013", "Classroom"), ("GEN-011", "Classroom"), ("GEN-014", "Classroom"), ("GEN-008", "Multipurpose Room, South End"),
    ("GEN-015", "Office"), ("GEN-016", "Office"), ("GEN-017", "Office"), ("GEN-018", "Special Education"),
    ("GEN-007", "Art"), ("GEN-006", "Science"), ("GEN-020", "Guidance"), ("GEN-019", "Nurse"),
    ("GEN-005", "Room by Mechanical"), ("GEN-004", "Music"), ("GEN-002", "Classroom"), ("GEN-003", "Classroom"),
    ("GEN-001", "Classroom"), ("GEN-021", "Conference Room"), ("GEN-022", "Office"), ("GEN-025", "Main Office"),
    ("GEN-031", "Classroom"), ("GEN-027", "Room"), ("GEN-030", "Classroom"), ("GEN-029", "Classroom"),
    ("GEN-038", "Room"), ("GEN-032", "Classroom"), ("GEN-023", "Office"), ("GEN-026", "Secure Vestibule"),
    ("GEN-024", "Office"),
]

BX, BY, K = (float(v) for v in sys.argv[3:6])
blobs = json.load(open(sys.argv[1]))
clocks = next(v["hits"] for k, v in blobs.items() if k.startswith("GEN"))
ctrl = next(v["hits"] for k, v in blobs.items() if k.startswith("ENCL"))
assert len(clocks) == len(ROWS) == 32 and len(ctrl) == 1, (len(clocks), len(ctrl))
at = lambda x, y: f"{BX + x * K:.3f},{BY + y * K:.3f}"
# Plot numbers tags in row order: sort by EDC's GEN number so CW-1-01 is GEN-001.
rows = sorted(zip(clocks, ROWS), key=lambda r: r[1][0])
out = [{"block": "CW", "sheet": "B01", "at": at(h[0], h[1]), "location": room, "oldTag": tag} for h, (tag, room) in rows]
json.dump(out, open(sys.argv[2], "w"), indent=1)
print(at(*ctrl[0][:2]))
