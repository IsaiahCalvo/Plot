"""Trace a device raster into vector line work, for a product whose maker
publishes no vector drawing (the lift's `trace` art). The picture is upsampled,
then its outline (the silhouette against the white page) and its dark edges
(ink darker than `dark`) become smoothed, simplified polylines in displayed
page points. The result keeps Schneider's outline, size and position exactly
and is line work, not a picture.
"""
import numpy as np
import pymupdf


def raster(doc, xref):
    pix = pymupdf.Pixmap(doc, xref)
    if pix.alpha:
        pix = pymupdf.Pixmap(pix, 0)
    if pix.n not in (1, 3):
        pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
    a = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n).astype(float)
    return a.mean(axis=2) if pix.n == 3 else a[:, :, 0]


def trace(doc, xref, m, up=4, dark=110, tol=0.6, min_len=6):
    """Polylines (lists of displayed points) for image xref placed by matrix m (image unit square to page)."""
    from scipy.ndimage import gaussian_filter, zoom
    from skimage.measure import approximate_polygon, find_contours
    g = raster(doc, xref)
    H, W = g.shape
    big = gaussian_filter(zoom(g, up, order=1), sigma=up * 0.45)
    pad = np.pad(big, 2, constant_values=255)
    out = []
    for level in (235, dark):
        for c in find_contours(pad, level):
            if len(c) < min_len * up:
                continue
            c = approximate_polygon(c, tolerance=tol * up)
            pts = [pymupdf.Point((x - 2) / (W * up), (y - 2) / (H * up)) * m for y, x in c]
            out.append(pts)
    return out
