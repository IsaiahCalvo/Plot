"""Draw a maker's DXF to a vector PDF, black lines on white, at a true scale, for extract-products.py.

    python3 scripts/typical-gen/dxf-to-pdf.py <in.dxf> <out.pdf> [drawing units per inch]

Verkada ships the CP63-E as a DXF only (its PDF in the A&E zip is empty). ezdxf's
drawing add-on writes the model space through PyMuPDF; colours are mapped to black
so the stencil lifter keeps every line. The page is 1:1 in the drawing's units:
with the default 25.4 (millimetres), 72 PDF points are one real inch, so the
stencil entry's "scale" is 1/72 times the drawing's own scale (a 1:2 sheet: 2/72).
"""
import sys

import ezdxf
from ezdxf.addons.drawing import Frontend, RenderContext, config, layout, pymupdf as pm


def main():
    src, out = sys.argv[1], sys.argv[2]
    per_inch = float(sys.argv[3]) if len(sys.argv) > 3 else 25.4
    doc = ezdxf.readfile(src)
    msp = doc.modelspace()
    ctx = RenderContext(doc)
    backend = pm.PyMuPdfBackend()
    cfg = config.Configuration(color_policy=config.ColorPolicy.BLACK, background_policy=config.BackgroundPolicy.WHITE,
                               lineweight_policy=config.LineweightPolicy.ABSOLUTE, min_lineweight=0.1)
    Frontend(ctx, backend, config=cfg).draw_layout(msp)
    # 1:1 page in millimetres: scale 25.4 / per_inch keeps one drawing inch one paper inch.
    page = layout.Page(0, 0, layout.Units.mm, margins=layout.Margins.all(5))
    settings = layout.Settings(scale=25.4 / per_inch, fit_page=False)
    open(out, "wb").write(backend.get_pdf_bytes(page, settings=settings))
    print(f"wrote {out}")


if __name__ == "__main__":
    main()
