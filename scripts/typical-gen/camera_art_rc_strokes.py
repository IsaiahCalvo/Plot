"""Strokes traced from Schneider's Rock Center mount pictures, in his pixels (x = column,
y = row, pixel edges: a stroke on pixel rows 4 and 5 lies at y = 5.0). Read off each
picture's dark runs; widths follow his: a 3 px black stroke 1.0 pt, 2 px 0.65 pt, 1 px
black 0.4 pt, 1 px gray 0.3 pt, faint 0.22 pt. Used by camera_art_rc.py.
"""

W3, W2, D, G, L = 1.0, 0.65, 0.4, 0.3, 0.22
BLACK = "#000000"


def _c(x0, y0, x1, y1, x2, y2):
    return ("C", x0, y0, x1, y1, x2, y2)


# RC P3, AXIS TQ5001-E (p97 xref 2130, 118 x 196 px). Rows 2 to 47 are the back plate
# (wall side), rows 47 to 194 the arm. Column 68 is the line down the middle of the arm.
TQ5001E = [
    # Plate flange against the wall: top edge, left end, the heavy right end and its posts.
    (W2, [("M", 7, 11), ("L", 7, 5), ("L", 107, 5)]),
    (D, [("M", 87, 3.5), ("L", 108, 3.5)]),
    (D, [("M", 34.5, 2), ("L", 34.5, 4)]),
    (D, [("M", 83, 2), ("L", 83, 4)]),
    (0, [("M", 107, 4), ("L", 111, 4), ("L", 111, 11), ("L", 107, 11), ("Z",)], BLACK),
    (0, [("M", 67, 6), ("L", 71, 6), ("L", 71, 11), ("L", 67, 11), ("Z",)], BLACK),
    (0, [("M", 90, 6), ("L", 93, 6), ("L", 93, 11), ("L", 90, 11), ("Z",)], BLACK),
    (D, [("M", 6, 10), ("L", 10, 10)]),
    (D, [("M", 14, 10.5), ("L", 42, 10.5)]),
    (D, [("M", 52, 10.5), ("L", 70, 10.5)]),
    (D, [("M", 90, 10.5), ("L", 111, 10.5)]),
    # Back plate: heavy rounded box. Top edge, left side, bottom (it sags to the middle), right side.
    (W2, [("M", 1, 12), ("L", 114, 12), _c(115.5, 12, 115, 13, 115, 14)]),
    (W3, [("M", 2.5, 12), ("L", 2.5, 39), _c(2.5, 42, 4, 43.5, 8, 44)]),
    (0.8, [("M", 8, 44), ("L", 24, 45.5), ("L", 45, 46.2), ("L", 68, 46.5), ("L", 100, 46), _c(108, 45.5, 113.5, 45, 114, 41)]),
    (W3, [("M", 114.3, 13), ("L", 113.8, 41)]),
    (D, [("M", 3, 41.5), ("L", 19, 42.5), ("L", 31, 43.5), ("L", 45, 44.5)]),
    # Its inner rectangle: two sides and the bottom, which also sags to the middle.
    (D, [("M", 9, 12), ("L", 9, 29.5), ("L", 10, 30), ("L", 10, 38.5)]),
    (G, [("M", 108, 12), ("L", 107, 25), ("L", 107, 40)]),
    (W2, [("M", 2.5, 39), ("L", 16, 39.5), ("L", 30, 40.5), ("L", 45, 41.5), ("L", 60, 42.5), ("L", 68, 43.5), ("L", 78, 42.5), ("L", 96, 41.5), ("L", 114, 40.5)]),
    # The arm's root on the plate.
    (W2, [("M", 36, 50), ("L", 92, 50)]),
    # Arm, left edge (his underside), its rounded end, the bottom line and the heavy right edge.
    (0.5, [("M", 37, 48), ("L", 38, 60), ("L", 39.5, 80), ("L", 40.5, 100), ("L", 42, 125), ("L", 44, 150), ("L", 44.5, 163),
           _c(45.5, 172, 49, 182, 52, 186), _c(54, 189, 56, 191.5, 57.5, 193.5)]),
    (W2, [("M", 57.5, 193.5), ("L", 91, 193.5)]),
    (W2, [("M", 88, 128), ("L", 88, 155)]),
    (W3, [("M", 88.5, 155), ("L", 88.5, 193)]),
    # Arm, the two inner lines along the left edge.
    (D, [("M", 45, 48), ("L", 46, 65), ("L", 50, 115), ("L", 54, 160), ("L", 55, 175), ("L", 56, 186), ("L", 57, 192)]),
    (D, [("M", 48, 48), ("L", 49, 65), ("L", 53, 115), ("L", 56.5, 160), ("L", 57.5, 175), ("L", 58.5, 186), ("L", 59, 192)]),
    # Line down the middle.
    (W2, [("M", 68, 12), ("L", 68, 193.5)]),
    # Arm, right edge (his top side) and the two lines inside it.
    (0.5, [("M", 91, 48), ("L", 90, 72), ("L", 89, 95), ("L", 88, 128)]),
    (D, [("M", 82.5, 48), ("L", 82.5, 162)]),
    (G, [("M", 85, 48), ("L", 85, 130)]),
    # The step at the elbow: the inner lines run dark down to it and close on the line across the arm,
    # the small block stands out beside the heavy edge.
    (D, [("M", 85, 130), ("L", 85, 155), ("L", 83.5, 161.5)]),
    (D, [("M", 86.5, 133), ("L", 86.5, 155)]),
    (D, [("M", 88.5, 139.5), ("L", 90.5, 139.5), ("L", 90.5, 154.5), ("L", 88.5, 154.5)]),
    (0.5, [("M", 44, 163), ("L", 83, 163)]),
]

# RC Q1, AXIS TP3201 (p98 xref 2163, 132 x 90 px), below row 51 (above it Axis's clips and can
# fit his picture): can sides, collar, the trim ring and its faint lower edge, the band under it.
TP3201_LOWER = [
    (L, [("M", 18.5, 50), ("L", 18.5, 64)]),
    (L, [("M", 112.5, 51), ("L", 112.5, 64)]),
    (D, [("M", 16, 64.5), ("L", 115, 64.5)]),
    (L, [("M", 15, 65.5), ("L", 115, 65.5)]),
    (L, [("M", 15.5, 65.5), ("L", 15.5, 71.5)]),
    (L, [("M", 115.5, 65.5), ("L", 115.5, 71.5)]),
    (G, [("M", 15, 71.5), ("L", 116, 71.5)]),
    (G, [("M", 6, 72.5), ("L", 125, 72.5)]),
    (L, [("M", 6.5, 72.5), ("L", 7.5, 77.5)]),
    (L, [("M", 124.5, 72.5), ("L", 123.5, 77.5)]),
    (G, [("M", 11, 76.5), ("L", 120, 76.5)]),
    (W2, [("M", 7, 78), ("L", 124, 78)]),
    (L, [("M", 8, 78.5), ("L", 11.5, 79.5), ("L", 16.5, 80.5), ("L", 20, 81.5), ("L", 25, 82.5), ("L", 29.5, 83.5), ("L", 101.5, 83.5),
         ("L", 106, 82.5), ("L", 110.5, 81.5), ("L", 115, 80.5), ("L", 119, 79.5), ("L", 123, 78.5)]),
    (L, [("M", 33.5, 84), ("L", 35.5, 88.5)]),
    (L, [("M", 97.5, 84), ("L", 95, 88.5)]),
    (D, [("M", 34, 85.5), ("L", 97, 85.5)]),
    (L, [("M", 35, 86.5), ("L", 95, 86.5)]),
    (0.45, [("M", 35.5, 88), ("L", 95, 88)]),
]

# RC N2, N3, P1, P2, P3, P5, AXIS P3265-LV dome (one picture, 75 x 53 px: p95 xref 2080, p96 xref 2106,
# p97 xref 2131, p99 xref 2213), base on top. A straight drum: the 2 px base band (rows 0 and 1) and its
# cable tab, the 1 px band at row 10, the heavy band at rows 22 to 24 that runs 3 px deep at both ends
# (his two feet) and 1 px between them, a short taper to the dome ring at row 27, then the pale dome
# (a half circle, radius 23 px, about column 36.5). His drum sides, taper and dome are pale gray
# pixels, so they keep his gray (4th field: stroke colour) at one pixel's width (0.57 pt as he set it).
PX = 0.57
P3265LV = [
    (0, [("M", 0, 1), ("L", 4, 0), ("L", 69, 0), ("L", 73, 1), ("L", 73, 2), ("L", 0, 2), ("Z",)], BLACK),
    (0, [("M", 17, 2), ("L", 21, 2), ("L", 21, 3), ("L", 17, 3), ("Z",)], BLACK),
    # Upper drum, base band to the band at row 10: the lip on the left, the sides.
    (PX, [("M", 0.5, 2), ("L", 0.5, 6)], None, "#c4c4c4"),
    (PX, [("M", 1.5, 4), ("L", 1.5, 6)]),
    (PX, [("M", 1.5, 6), ("L", 1.5, 10)], None, "#d9d9d9"),
    (PX, [("M", 2.5, 2), ("L", 2.5, 10)], None, "#b4b4b4"),
    (PX, [("M", 72.5, 2), ("L", 72.5, 10)], None, "#d4d4d4"),
    (PX, [("M", 1, 10.5), ("L", 72, 10.5)]),
    # Lower drum: straight sides down to the heavy band.
    (PX, [("M", 1.5, 11), ("L", 1.5, 20)], None, "#d6d6d6"),
    (PX, [("M", 3.5, 11), ("L", 3.5, 16)], None, "#b9b9b9"),
    (PX, [("M", 2.5, 15), ("L", 2.5, 22)], None, "#a6a6a6"),
    (PX, [("M", 71.5, 11), ("L", 71.5, 22)], None, "#d6d6d6"),
    # Heavy band with its feet.
    (0, [("M", 2, 22), ("L", 25, 22), ("L", 25, 23), ("L", 47, 23), ("L", 47, 22), ("L", 72, 22), ("L", 72, 23), ("L", 71, 23),
         ("L", 71, 24), ("L", 69, 24), ("L", 69, 25), ("L", 47, 25), ("L", 47, 24), ("L", 24, 24), ("L", 24, 25), ("L", 3, 25),
         ("L", 3, 24), ("L", 2, 24), ("Z",)], BLACK),
    # Taper to the dome ring, the ring, the dome.
    (PX, [("M", 5, 25.5), ("L", 8, 25.5), ("L", 11, 26.5)], None, "#c8c8c8"),
    (PX, [("M", 68, 25.5), ("L", 65, 25.5), ("L", 62, 26.5)], None, "#c8c8c8"),
    (PX, [("M", 11, 27.5), ("L", 63, 27.5)]),
    (PX, [("M", 13.5, 27.5), _c(13.5, 40.2, 23.8, 50.5, 36.5, 50.5), _c(49.2, 50.5, 59.5, 40.2, 59.5, 27.5)], None, "#cfcfcf"),
]


def _flip_rows(strokes, s):
    """His picture drawn upside down (the image matrix has a negative y scale): row y becomes s - y."""
    out = []
    for w, segs, *more in strokes:
        segs2 = [seg if seg[0] == "Z" else (seg[0], *[v if i % 2 == 0 else s - v for i, v in enumerate(seg[1:])]) for seg in segs]
        out.append((w, segs2, *more))
    return out


# RC P3, AXIS TQ3101-E pendant kit (p97 xref 2132, 200 x 74 px, 0.36 pt a pixel), traced in his picture's
# rows (brim at row 3, socket at row 73) and turned over (_flip_rows) so the socket is on top, as he
# places it. Brim (two black lines and its two sloped sides), the two drum bands, the drum, then the
# sloped shoulder that rises from the drum to the arm's socket block, the set screw on it, and the
# socket's pins. His 1 px lines are 0.36 pt; the gray ones keep his gray.
B1 = 0.36
_TQ3101E_ROWS = [
    (B1, [("M", 2, 3.5), ("L", 197, 3.5)]),
    (B1, [("M", 2, 5.5), ("L", 196, 5.5)]),
    (B1, [("M", 2.5, 3), ("L", 2.5, 6)], None, "#858585"),
    (B1, [("M", 195, 4.5), ("L", 197, 4.5)], None, "#cfcfcf"),
    (B1, [("M", 8, 6), ("L", 32.5, 24)], None, "#999999"),
    (B1, [("M", 189.5, 6), ("L", 165.5, 24)], None, "#939393"),
    (B1, [("M", 32, 24.5), ("L", 166, 24.5)]),
    (B1, [("M", 33.5, 25), ("L", 34.5, 28)], None, "#a0a0a0"),
    (B1, [("M", 164.5, 25), ("L", 163.5, 28)], None, "#a0a0a0"),
    (B1, [("M", 34, 28.5), ("L", 164, 28.5)]),
    (B1, [("M", 35.5, 29), ("L", 35.5, 46.5), ("L", 36.5, 47), ("L", 36.5, 58)], None, "#adadad"),
    (B1, [("M", 162.5, 29), ("L", 162.5, 56.5), ("L", 161.5, 57), ("L", 161.5, 58)], None, "#adadad"),
    (B1, [("M", 36, 58.5), ("L", 162, 58.5)]),
    (B1, [("M", 36.5, 59), ("L", 37.5, 60)], None, "#c4c4c4"),
    (B1, [("M", 161.5, 59), ("L", 161.5, 60)], None, "#a1a1a1"),
    (B1, [("M", 37, 60.5), ("L", 161, 60.5)]),
    # Shoulder up to the socket block.
    (B1, [("M", 38, 61), ("L", 62, 68)], None, "#a1a1a1"),
    (B1, [("M", 160, 61), ("L", 135.5, 68)], None, "#a1a1a1"),
    (0, [("M", 62, 68), ("L", 136, 68), ("L", 136, 69), ("L", 129, 69), ("L", 129, 71), ("L", 128, 71), ("L", 128, 72),
         ("L", 70, 72), ("L", 70, 69), ("L", 62, 69), ("Z",)], BLACK),
    (0, [("M", 97, 65), ("L", 102, 65), ("L", 103, 66), ("L", 102, 68), ("L", 96, 68), ("L", 96, 66), ("Z",)], BLACK),
    # The socket's pins.
    (0, [("M", 78, 72), ("L", 79, 72), ("L", 79, 74), ("L", 78, 74), ("Z",)], BLACK),
    (0, [("M", 82, 72), ("L", 83, 72), ("L", 83, 74), ("L", 82, 74), ("Z",)], BLACK),
    (0, [("M", 84, 72), ("L", 114, 72), ("L", 114, 73), ("L", 84, 73), ("Z",)], BLACK),
    (0, [("M", 115, 72), ("L", 116, 72), ("L", 116, 74), ("L", 115, 74), ("Z",)], BLACK),
    (0, [("M", 119, 72), ("L", 120, 72), ("L", 120, 74), ("L", 119, 74), ("Z",)], BLACK),
]
TQ3101E = _flip_rows(_TQ3101E_ROWS, 77)
