"""Preview for pdf_stencil.py: the maker's page (left) and the lifted line work (right), side by
side at the same full-size scale, with the view's size printed under each. SVG always; PNG via
PyMuPDF (MuPDF renders SVG), so no browser is needed."""
import base64

try:
    import pymupdf
except ImportError:  # older PyMuPDF
    import fitz as pymupdf  # type: ignore

PX_IN = 40  # preview pixels per inch of product
PAD = 0.4  # inches around each panel
LABEL = 0.5  # inches for the caption under each panel


def _d(segs):
    out = []
    for s in segs:
        out.append(s[0] + " " + " ".join(f"{v:.4g}" for v in s[1:]) if len(s) > 1 else s[0])
    return " ".join(out)


def preview_svg(page, clip, origin_pt, k, view, title, src_dpi=200):
    """SVG text. origin_pt is the PDF point at the view's (0, 0); k is inches per point."""
    w, h = view["size"]
    pix = page.get_pixmap(dpi=src_dpi, clip=clip)
    png = base64.b64encode(pix.tobytes("png")).decode()
    # source panel: the whole clip, placed so its drawing lines up with the view box
    sx, sy = (clip.x0 - origin_pt[0]) * k, (clip.y0 - origin_pt[1]) * k
    sw, sh = clip.width * k, clip.height * k
    left_w = max(sw, w)
    ox = PAD + left_w + PAD  # line work panel starts here
    tw, th = ox + w + PAD, PAD + max(sh, h) + LABEL + PAD
    stroke = lambda pw: max(pw / 72 * 4, 0.022)  # noqa: E731  points on paper, drawn 4x so thin lines show
    paths = "\n".join(f'<path d="{_d(p["segs"])}" fill="none" stroke="#000" stroke-width="{stroke(p["w"]):.4f}" '
                      f'stroke-linejoin="round" stroke-linecap="round"/>' for p in view["prims"])
    cap = 0.16
    return f"""<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
 width="{tw * PX_IN:.0f}" height="{th * PX_IN:.0f}" viewBox="0 0 {tw:.4f} {th:.4f}">
<rect x="0" y="0" width="{tw:.4f}" height="{th:.4f}" fill="#fff"/>
<g transform="translate({PAD} {PAD})">
 <image x="{sx:.4f}" y="{sy:.4f}" width="{sw:.4f}" height="{sh:.4f}" xlink:href="data:image/png;base64,{png}"/>
 <rect x="0" y="0" width="{w:.4f}" height="{h:.4f}" fill="none" stroke="#e33" stroke-width="0.01"/>
 <text x="0" y="{max(sh + sy, h) + cap * 1.6:.4f}" font-family="sans-serif" font-size="{cap}" fill="#555">maker's page</text>
</g>
<g transform="translate({ox:.4f} {PAD})">
 <rect x="0" y="0" width="{w:.4f}" height="{h:.4f}" fill="none" stroke="#39f" stroke-width="0.01"/>
 {paths}
 <text x="0" y="{h + cap * 1.6:.4f}" font-family="sans-serif" font-size="{cap}" fill="#000">{title}</text>
 <text x="0" y="{h + cap * 3:.4f}" font-family="sans-serif" font-size="{cap}" fill="#000">{w:.2f} x {h:.2f} in</text>
</g>
</svg>
"""


def write_preview(svg_text, svg_path, png_path=None):
    """Write the SVG, then a PNG beside it (or at png_path). Returns the PNG path or None."""
    svg_path.write_text(svg_text)
    png_path = png_path or svg_path.with_suffix(".png")
    try:
        doc = pymupdf.open(stream=svg_text.encode(), filetype="svg")
        doc[0].get_pixmap(dpi=108).save(str(png_path))
        return png_path
    except Exception as e:  # noqa: BLE001  the SVG is still there to open in a browser
        print(f"warning: could not render the preview PNG ({e}); open {svg_path} instead")
        return None
