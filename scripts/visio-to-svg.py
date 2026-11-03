"""Visio master XML -> SVG. Read-only on copies. Handles groups, pins, angle, flips,
MoveTo/LineTo/Rel*, ArcTo, EllipticalArcTo, Ellipse, NURBS/spline as polylines, text."""
import math, re, sys, os, json
import xml.etree.ElementTree as ET

NS = {'v': 'http://schemas.microsoft.com/office/visio/2012/main'}
Q = '{http://schemas.microsoft.com/office/visio/2012/main}'


def cells(sh):
    return {c.get('N'): c for c in sh.findall(Q + 'Cell')}


def num(c, k, d=0.0):
    e = c.get(k)
    try:
        return float(e.get('V')) if e is not None else d
    except (TypeError, ValueError):
        return d


def mat_mul(a, b):  # 2x3 affine [a,b,c,d,e,f] : x' = a x + c y + e
    return [a[0]*b[0]+a[2]*b[1], a[1]*b[0]+a[3]*b[1], a[0]*b[2]+a[2]*b[3], a[1]*b[2]+a[3]*b[3],
            a[0]*b[4]+a[2]*b[5]+a[4], a[1]*b[4]+a[3]*b[5]+a[5]]


def local_to_parent(c):
    pinx, piny = num(c, 'PinX'), num(c, 'PinY')
    lx, ly = num(c, 'LocPinX'), num(c, 'LocPinY')
    ang = num(c, 'Angle')
    fx, fy = num(c, 'FlipX'), num(c, 'FlipY')
    w, h = num(c, 'Width'), num(c, 'Height')
    m = [1, 0, 0, 1, -lx, -ly]
    if fx: m = mat_mul([-1, 0, 0, 1, 0, 0], m)
    if fy: m = mat_mul([1, 0, 0, -1, 0, 0], m)
    ca, sa = math.cos(ang), math.sin(ang)
    m = mat_mul([ca, sa, -sa, ca, 0, 0], m)
    return mat_mul([1, 0, 0, 1, pinx, piny], m)


def ap(m, x, y):
    return m[0]*x + m[2]*y + m[4], m[1]*x + m[3]*y + m[5]


def geom_paths(sec, w, h, m):
    pts_paths, cur, last = [], None, (0, 0)
    for row in sec.findall(Q + 'Row'):
        if row.get('Del') == '1':
            continue
        t = row.get('T')
        rc = {c.get('N'): c for c in row.findall(Q + 'Cell')}
        g = lambda k, d=0.0: num(rc, k, d)
        x, y = g('X'), g('Y')
        if t and t.startswith('Rel'):
            x, y = x*w, y*h
        if t in ('MoveTo', 'RelMoveTo'):
            cur = [ap(m, x, y)]; pts_paths.append(cur); last = (x, y)
        elif t in ('LineTo', 'RelLineTo'):
            if cur is None: cur = [ap(m, *last)]; pts_paths.append(cur)
            cur.append(ap(m, x, y)); last = (x, y)
        elif t in ('ArcTo', 'RelArcTo'):  # A = bow
            a = g('A')
            x0, y0 = last
            n = 16
            dx, dy = x-x0, y-y0; L = math.hypot(dx, dy) or 1e-9
            mx, my = (x0+x)/2, (y0+y)/2
            px, py = -dy/L, dx/L
            for i in range(1, n+1):
                tt = i/n
                # quadratic approx through bow point
                bx, by = mx + px*a*2, my + py*a*2
                qx = (1-tt)**2*x0 + 2*(1-tt)*tt*bx + tt*tt*x
                qy = (1-tt)**2*y0 + 2*(1-tt)*tt*by + tt*tt*y
                cur.append(ap(m, qx, qy))
            last = (x, y)
        elif t in ('EllipticalArcTo', 'RelEllipticalArcTo'):
            a, b = g('A'), g('B')
            if t.startswith('Rel'): a, b = a*w, b*h
            # three-point circle through last,(a,b),(x,y) (ignores eccentricity C/D; fine for symbols)
            x0, y0 = last
            D = 2*(x0*(b-y) + a*(y-y0) + x*(y0-b))
            if abs(D) < 1e-12:
                cur.append(ap(m, x, y))
            else:
                ux = ((x0*x0+y0*y0)*(b-y) + (a*a+b*b)*(y-y0) + (x*x+y*y)*(y0-b))/D
                uy = ((x0*x0+y0*y0)*(x-a) + (a*a+b*b)*(x0-x) + (x*x+y*y)*(a-x0))/D
                r = math.hypot(x0-ux, y0-uy)
                t0, tm, t1 = (math.atan2(p[1]-uy, p[0]-ux) for p in ((x0, y0), (a, b), (x, y)))
                def norm(v): return v % (2*math.pi)
                ccw = norm(tm-t0) < norm(t1-t0)
                sweep = norm(t1-t0) if ccw else -norm(t0-t1)
                for i in range(1, 25):
                    th = t0 + sweep*i/24
                    cur.append(ap(m, ux + r*math.cos(th), uy + r*math.sin(th)))
            last = (x, y)
        elif t in ('Ellipse', 'RelEllipse'):
            cx, cy = x, y
            ax, ay, bx, by = g('A'), g('B'), g('C'), g('D')
            if t.startswith('Rel'): ax, ay, bx, by = ax*w, ay*h, bx*w, by*h
            ring = []
            for i in range(49):
                th = 2*math.pi*i/48
                px = cx + (ax-cx)*math.cos(th) + (bx-cx)*math.sin(th)
                py = cy + (ay-cy)*math.cos(th) + (by-cy)*math.sin(th)
                ring.append(ap(m, px, py))
            pts_paths.append(ring); cur = None
        elif t in ('NURBSTo', 'SplineStart', 'SplineKnot', 'PolylineTo', 'InfiniteLine'):
            if cur is None: cur = [ap(m, *last)]; pts_paths.append(cur)
            cur.append(ap(m, x, y)); last = (x, y)
    return pts_paths


def walk(shapes_el, parent_m, out):
    for sh in shapes_el.findall(Q + 'Shape'):
        c = cells(sh)
        m = mat_mul(parent_m, local_to_parent(c))
        w, h = num(c, 'Width'), num(c, 'Height')
        fill = c.get('FillForegnd').get('V') if c.get('FillForegnd') is not None else None
        fpat = num(c, 'FillPattern', 1)
        line = c.get('LineColor').get('V') if c.get('LineColor') is not None else '#000000'
        lpat = num(c, 'LinePattern', 1)
        lw = num(c, 'LineWeight', 0.01)
        for sec in sh.findall(Q + 'Section'):
            if sec.get('N') != 'Geometry': continue
            sc = cells(sec)
            if num(sc, 'NoShow'): continue
            for p in geom_paths(sec, w, h, m):
                out['paths'].append({
                    'pts': p,
                    'fill': None if num(sc, 'NoFill') or fpat == 0 else (fill or '#ffffff'),
                    'stroke': None if num(sc, 'NoLine') or lpat == 0 else line,
                    'w': lw,
                })
        t = sh.find(Q + 'Text')
        if t is not None:
            s = ''.join(t.itertext()).strip()
            if s:
                ch = sh.find(Q + "Section[@N='Character']")
                size = 0.12; col = '#000000'
                if ch is not None:
                    r = ch.find(Q + 'Row')
                    rc = {k.get('N'): k for k in r.findall(Q + 'Cell')}
                    size = num(rc, 'Size', 0.12)
                    if rc.get('Color') is not None: col = rc['Color'].get('V')
                tx = num(c, 'TxtPinX', w/2) if c.get('TxtPinX') is not None else w/2
                ty = num(c, 'TxtPinY', h/2) if c.get('TxtPinY') is not None else h/2
                out['text'].append({'s': s, 'at': ap(m, tx, ty), 'size': size, 'color': col})
        sub = sh.find(Q + 'Shapes')
        if sub is not None:
            walk(sub, m, out)


def master_svg(path):
    root = ET.parse(path).getroot()
    out = {'paths': [], 'text': []}
    walk(root.find(Q + 'Shapes'), [1, 0, 0, 1, 0, 0], out)
    xs = [x for p in out['paths'] for x, _ in p['pts']] + [t['at'][0] for t in out['text']]
    ys = [y for p in out['paths'] for _, y in p['pts']] + [t['at'][1] for t in out['text']]
    if not xs: return None, None
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    pad = 0.04
    W, H = x1-x0+2*pad, y1-y0+2*pad
    S = 100  # px per inch
    tr = lambda x, y: ((x-x0+pad)*S, (y1-y+pad)*S)
    body = []
    for p in out['paths']:
        d = 'M' + ' L'.join('%.2f %.2f' % tr(*q) for q in p['pts'])
        closed = p['pts'][0] == p['pts'][-1] or (abs(p['pts'][0][0]-p['pts'][-1][0]) < 1e-6 and abs(p['pts'][0][1]-p['pts'][-1][1]) < 1e-6)
        if closed: d += ' Z'
        body.append('<path d="%s" fill="%s" stroke="%s" stroke-width="%.2f"/>' % (
            d, p['fill'] or 'none', p['stroke'] or 'none', max(p['w']*S, 0.5)))
    for t in out['text']:
        x, y = tr(*t['at'])
        body.append('<text x="%.1f" y="%.1f" font-family="Arial" font-size="%.1f" fill="%s" text-anchor="middle" dominant-baseline="central">%s</text>' % (
            x, y, t['size']*S, t['color'], t['s'].replace('&', '&amp;').replace('<', '&lt;')))
    svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %.1f %.1f" width="%.0f" height="%.0f">%s</svg>' % (W*S, H*S, W*S, H*S, ''.join(body))
    return svg, out


if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]
    os.makedirs(dst, exist_ok=True)
    mx = open(os.path.join(src, 'masters.xml'), encoding='utf8').read()
    rels = open(os.path.join(src, '_rels', 'masters.xml.rels'), encoding='utf8').read()
    rid2file = dict(re.findall(r'Id="([^"]+)"[^>]*Target="([^"]+)"', rels))
    index = []
    for blk in re.findall(r"<Master .*?</Master>", mx, re.S):
        name = (re.search(r"NameU=['\"]([^'\"]*)", blk) or re.search(r"Name=['\"]([^'\"]*)", blk)).group(1)
        rid = re.search(r"r:id=['\"]([^'\"]+)", blk).group(1)
        svg, _ = master_svg(os.path.join(src, rid2file[rid]))
        if not svg: continue
        fn = re.sub(r'[^A-Za-z0-9._-]', '_', name) + '.svg'
        open(os.path.join(dst, fn), 'w', encoding='utf8').write(svg)
        index.append({'name': name, 'file': fn, 'master': rid2file[rid]})
    json.dump(index, open(os.path.join(dst, 'index.json'), 'w'), indent=1)
    print('\n'.join(i['name'] for i in index))
