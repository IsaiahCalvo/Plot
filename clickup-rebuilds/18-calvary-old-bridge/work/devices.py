"""Devices read off the Visio page (design.pdf, page points from its top left) into Plot rows.
B02 = addon wing background (X 648.., Y 151..), B01 = whole aerial turned 90 deg clockwise."""
import json, sys
B02 = (1.011, 3.733, 0.045014)          # sheet plan box x, y, pointIn
B01 = (0.455, 1.905, 0.022479)
H = 1395.27
def b02(X, Y): return [round(B02[0] + (X - 648) * B02[2], 3), round(B02[1] + (Y - 151) * B02[2], 3)]
def b01(X, Y): return [round(B01[0] + (H - (Y - 150.98)) * B01[2], 3), round(B01[1] + (X - 648) * B01[2], 3)]
rows = []
def add(sheet, X, Y, block, old, **kw):
    r = {"block": block, "sheet": sheet, "at": b02(X, Y) if sheet == "B02" else b01(X, Y), "oldTag": old}
    r.update(kw); rows.append(r)
W = "Addon Wing"
# New interior domes, i-PRO WV-S22500-F3L (calc: 5 indoor domes)
for X, Y, old, loc in [(885, 394.5, "INT-7", W + " South Corridor"), (950.5, 246.5, "INT-8", W + " North Corridor"),
                       (971.5, 353, "INT-8", W + " Center Corridor"), (1250.5, 197, "INT-8", W + " East Room")]:
    add("B02", X, Y, "C", old, model="WV-S22500-F3L", location=loc)
add("B02", 1145, 307.5, "C", "INT-FE-8", model="WV-S4556L", location=W + " Center Room", description="12MP 360 fisheye")
add("B02", 863, 234.5, "C", "EXT-7", model="WV-S25500-V3LN", location=W + " West Exterior")
add("B02", 663, 264, "C", "MS-EXT-3", model="WV-S8543", location=W + " West Corner Exterior")
add("B02", 1254, 168, "C", "MS-EXT-4", model="WV-S8543", location=W + " NE Corner Exterior")
add("B01", 1029, 1447, "C", "EXT-8", model="WV-S25500-V3LN", location="South Parking")
add("B01", 1461, 1392, "C", "MS-EXT-5", model="WV-S8543", location="SE Parking Corner")
add("B01", 858, 1491, "C", "MS-EXT-6", model="WV-S8543", location="SW Parking Corner")
# New doors: card reader, strike TBD (Mercury LP1502 + MR52)
for X, Y, old, door in [(860, 258, "AC ADDON 1", "Addon Wing West Entry"), (983, 391.5, "AC ADDON 2", "Addon Wing South Entry"), (1160.5, 366, "AC ADDON 3", "Addon Wing East Entry")]:
    add("B02", X, Y, "CR", old, door=door, location=door)
# Lockdown buttons and strobes
add("B02", 1105, 281, "LDB", "B1", location=W + " Center Room")
add("B02", 1112, 317, "LDB", "B2", location=W + " Center Room")
for X, Y, old in [(932, 219, "S1"), (926, 348, "S2"), (1188, 265, "S3")]:
    add("B02", X, Y, "ST-I", old, typical="V5", location=W + " Corridor")
# Existing system on the site plan (earlier phases), marked Existing after placing
EXIST = []
for X, Y, old, loc in [(1325, 694, "INT-1", "Main Corridor East"), (1199.5, 758.5, "INT-2", "Main Corridor"), (1005.5, 784.5, "INT-3", "Main Corridor"),
                       (838, 769, "INT-4", "Main Corridor West"), (763, 784, "INT-5", "West Entry"), (796, 915.5, "INT-6", "West Hall")]:
    add("B01", X, Y, "C", old, location=loc); EXIST.append(old)
add("B01", 1325, 917, "C", "INT-7-FE", location="Student Center", description="Fisheye"); EXIST.append("INT-7-FE")
add("B01", 1371.5, 851, "C", "MS-EXT-1", location="Main Entrance Exterior"); EXIST.append("MS-EXT-1")
add("B01", 751.5, 837, "C", "MS-EXT-2", location="West Entry Exterior"); EXIST.append("MS-EXT-2")
for X, Y, old, door in [(1359, 814, "AC-1", "Main Entrance Outer"), (1323, 823.5, "AC-2", "Main Entrance Inner"), (769.5, 912, "AC-3", "West Exit"), (832.5, 807, "AC-4", "West Entry")]:
    add("B01", X, Y, "CR", old, door=door, location=door); EXIST.append(old)
for X, Y, old, loc in [(1399, 1048.5, "Door Ajar-1", "Student Center Exit"), (1315, 544.5, "Door Ajar-2", "Kidz Party Place Exit")]:
    add("B01", X, Y, "DC", old, location=loc, door=loc); EXIST.append(old)
json.dump(rows, open(sys.argv[1], "w"), indent=1)
json.dump(EXIST, open(sys.argv[2], "w"))
print(len(rows), "rows,", len(EXIST), "existing")
