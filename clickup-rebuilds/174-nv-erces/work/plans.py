"""Lift Wilson's two plan pictures off the Demarest RoMBoM (p. 8 floor 1, xref 575; p. 9 floor 2, xref 926), clean of
Wilson's antenna, splitter and route marks (those are vector, drawn over the picture).
usage: python3 -I plans.py <wilson.pdf> <out dir>   writes f1.png and f2.png"""
import sys
import pymupdf

d = pymupdf.open(sys.argv[1])
for xref, name in ((575, 'f1'), (926, 'f2')):
    pm = pymupdf.Pixmap(d, xref)
    if pm.alpha or pm.n > 3:
        pm = pymupdf.Pixmap(pymupdf.csRGB, pm)
    pm.save(f'{sys.argv[2]}/{name}.png')
