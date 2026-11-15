# ---------- 7. inside the building, a second way: the green channel ----------
# In green the corridor tint is as bright as paper and each pink disc is a known see-through layer
# (25.5 % of 67), so paper under any number of discs is told from its own local level and the ink
# under it (walls, room names) is brought back to full strength. Boxes lie under the discs.
np.save(HERE + 'old-out.npy', out)
old = out.copy()
Gs = np.ascontiguousarray(src[..., 1]); Rs = src_R; Bs = np.ascontiguousarray(src[..., 2])
# red and orange icons are found on the untouched picture; after that the grid lines come off green and blue too
red = ((Rs > 200) & (Gs < 125) & (Bs < 95) & ((Gs < 105) | (Bs < 60))).astype(np.uint8)
def ungrid(Cg, Cb, al):
    # Cg, Cb: float blocks, band runs along axis 0, width 2*HW+7 along axis 1 (3 px margin each side).
    # Discs lie over the grid line: take them off (level from both sides of the band), then the line, then put them back.
    k = np.ones((41, 1), np.uint8)
    L0 = cv2.dilate(Cg[:, :3].max(1, keepdims=True).astype(np.uint8), k).astype(np.float32)
    L1 = cv2.dilate(Cg[:, -3:].max(1, keepdims=True).astype(np.uint8), k).astype(np.float32)
    w = np.linspace(0, 1, Cg.shape[1], dtype=np.float32)[None, :]
    L = L0 * (1 - w) + L1 * w
    t = np.clip((L - 67.0) / 188.0, 0.25, 1.0)
    alp = np.zeros((1, Cg.shape[1]), np.float32); alp[0, 3:-3] = al
    out_ = []
    for C, pk in ((Cg, 67.0), (Cb, 8.0)):
        v = (C - (1 - t) * pk) / t
        v = (v - alp * GC) / (1 - alp)
        out_.append(np.clip(t * np.clip(v, 0, 255) + (1 - t) * pk, 0, 255))
    return out_
M_ = HW + 3
for x, p_ in zip(vx, pv):
    al = REF if p_ is None else p_
    g, b_ = ungrid(Gs[:, x - M_:x + M_ + 1].astype(np.float32), Bs[:, x - M_:x + M_ + 1].astype(np.float32), al)
    Gs[:, x - M_:x + M_ + 1] = g; Bs[:, x - M_:x + M_ + 1] = b_
for y, p_ in zip(hy, ph):
    al = REF if p_ is None else p_
    kg = Gs[y - M_:y + M_ + 1].copy(); kb = Bs[y - M_:y + M_ + 1].copy()
    g, b_ = ungrid(np.ascontiguousarray(Gs[y - M_:y + M_ + 1].T).astype(np.float32), np.ascontiguousarray(Bs[y - M_:y + M_ + 1].T).astype(np.float32), al)
    Gs[y - M_:y + M_ + 1] = g.T; Bs[y - M_:y + M_ + 1] = b_.T
    Gs[y - M_:y + M_ + 1][:, inband] = kg[:, inband]; Bs[y - M_:y + M_ + 1][:, inband] = kb[:, inband]
# opaque red and orange icons
red = cv2.morphologyEx(red, cv2.MORPH_OPEN, E(5))
cnts, _ = cv2.findContours(red, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
Hm = np.zeros((Ht, Wd), np.uint8)
# fill only the holes an icon's own white drawing leaves (small), never a room ringed by icons
inv = 1 - cv2.morphologyEx(red, cv2.MORPH_CLOSE, E(7))
nh, lh, sh, ch = cv2.connectedComponentsWithStats(inv, connectivity=4)
small = np.isin(lh, np.nonzero(sh[:, 4] < 9000)[0])
Hm = ((1 - inv) | small.astype(np.uint8))
Hm = cv2.dilate(cv2.morphologyEx(Hm, cv2.MORPH_OPEN, E(21)), E(11))      # an icon is a disc at least this wide
del inv, lh, small
Hm = cv2.dilate(Hm, E(11)) | cv2.dilate(iconmask, E(5))
print('opaque icon px', int(Hm.sum()))
Gm = Gs.copy(); Gm[Hm > 0] = 255
# blue room names (also under discs): full ink, and kept out of the paper-level estimate (big letters are wider than its window)
txt = ((Bs.astype(np.int16) - Gs > 60) & (Gs < 110) & (Hm == 0) & (boxmask == 0)).astype(np.uint8)
txt = cv2.morphologyEx(txt, cv2.MORPH_OPEN, E(5))
Gm[cv2.dilate(txt, E(7)) > 0] = 255
bg = cv2.morphologyEx(Gm, cv2.MORPH_CLOSE, np.ones((61, 61), np.uint8)).astype(np.float32)
tn = np.clip((bg - 67.0) / 188.0, 0.25, 1.0)
pg = (Gs.astype(np.float32) - (1 - tn) * 67.0) / tn
del bg, tn
# boxes: level of the box body tells the discs on top of it
Lm = np.zeros((Ht, Wd), np.uint8)
n_, l_, st_, cen_ = cv2.connectedComponentsWithStats(boxmask)
for i in range(1, n_):
    x, y, w, h, _ = st_[i]
    m = l_[y:y + h, x:x + w] == i
    g8 = Gm[y:y + h, x:x + w].copy()
    g8[~m] = int(np.median(g8[m]))
    g8[Hm[y:y + h, x:x + w] > 0] = int(np.median(g8[m]))
    lev = cv2.morphologyEx(cv2.morphologyEx(g8, cv2.MORPH_OPEN, E(41)), cv2.MORPH_CLOSE, E(25))
    lev = cv2.blur(lev, (9, 9)).astype(np.float32)
    tb = np.clip((lev - 67.0) / (161.0 - 67.0), 0.3, 1.0)
    v = (Gs[y:y + h, x:x + w].astype(np.float32) - (1 - tb) * 67.0) / tb
    letters = (v > 185) & m
    v = (v - BOX_T) / BOX_K
    v[Gs[y:y + h, x:x + w] > 0.86 * lev] = 255      # as bright as the box body: nothing under it
    pg[y:y + h, x:x + w][m] = v[m]
    Lm[y:y + h, x:x + w][letters] = 1
del l_
rim = cv2.dilate(boxmask, E(9)) - cv2.erode(boxmask, E(7))
Lm = cv2.dilate(Lm, E(5)) | rim
newv = np.clip((pg - 30.0) * 255.0 / 150.0, 0, 255).astype(np.uint8)
del pg
# white tag letters and box rims cut the ink under them: carry short gaps across
ink = ((newv < 128) & (Lm == 0)).astype(np.uint8)
closed = cv2.morphologyEx(ink, cv2.MORPH_CLOSE, E(23))
newv[(Lm > 0) & (closed > 0)] = 0
newv[(Lm > 0) & (closed == 0)] = 255
del ink, closed
# a box on a box leaves 6 % of the plan: nothing to recover there
newv[cv2.dilate((boxcnt > 1).astype(np.uint8), E(9)) > 0] = 255
# flat grey patches are box body (also of boxes the tag list missed), never ink
gb = ((newv > 50) & (newv < 235) & (cv2.dilate(txt, E(15)) == 0)).astype(np.uint8)
gb = cv2.dilate(cv2.morphologyEx(gb, cv2.MORPH_OPEN, E(13)), E(21)) & (newv > 50).astype(np.uint8)
newv[gb > 0] = 255
del gb
newv[Hm > 0] = 255
newv[txt > 0] = 0
# room names under a box: the first pass (red channel, letters filled from around) reads them better
nm = (boxmask > 0) & (blue > 0) & (old < 110) & (Hm == 0)
newv[nm] = np.minimum(newv[nm], old[nm])
del nm
# specks left inside the grid-line bands: ink there must reach ink outside the band, or it is not a wall
bandm = np.zeros((Ht, Wd), np.uint8)
for x in vx: bandm[:, x - M_:x + M_ + 1] = 1
for y in hy: bandm[y - M_:y + M_ + 1] = 1
inkb = ((newv < 140) & (bandm > 0) & (txt == 0)).astype(np.uint8)
seed = cv2.dilate(((newv < 140) & (bandm == 0)).astype(np.uint8), E(7)) & inkb
nq, lq = cv2.connectedComponents(inkb, connectivity=8)
keepl = np.zeros(nq, bool); keepl[np.unique(lq[seed > 0])] = True; keepl[0] = True
newv[~keepl[lq]] = 255
del bandm, inkb, seed, lq

# where this applies: paper (or a box, or an icon) inside the building, off the grid labels and entrance ovals
flat = flatfloor_u8(src)
flat[(boxmask > 0) | (Hm > 0)] = 255
frac = cv2.blur(flat, (41, 41))
fine = ((frac > 40) | (cv2.erode(floor.astype(np.uint8), E(41)) > 0)) & cv2.dilate(floor.astype(np.uint8), E(25)).astype(bool) & (labmask == 0) & (mk == 0)
fine = cv2.morphologyEx(fine.astype(np.uint8), cv2.MORPH_OPEN, E(9))
del flat, frac
nf, lf, sf, cf_ = cv2.connectedComponentsWithStats(fine)
fine = (lf == 1 + int(np.argmax(sf[1:, 4]))).astype(np.uint8)      # the building only
del lf
# Survey's two "Confirm Lock Type" notes: keep the first pass there (they stay faint)
fine[8690:9060, 6380:7060] = 0
fine[8700:9010, 8230:8980] = 0
Image.fromarray(fine[::8, ::8] * 255).save(HERE + 'fine.png')

# ---------- 8. walls hidden by an opaque icon: a straight line between the two visible ends ----------
def bridge_walls(img, hid, ok):
    nb = 0
    n, l, st, cen = cv2.connectedComponentsWithStats(hid)
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a < 400 or w > 900 or h > 900:
            continue
        P = 34
        x0, y0, x1, y1 = max(x - P, 0), max(y - P, 0), min(x + w + P, Wd), min(y + h + P, Ht)
        hm = (l[y0:y1, x0:x1] == i).astype(np.uint8)
        anyh = hid[y0:y1, x0:x1]
        band = (cv2.dilate(hm, E(2 * 22 + 1)) > 0) & (anyh == 0) & ok[y0:y1, x0:x1]
        near = cv2.dilate(hm, E(9)) > 0
        im = img[y0:y1, x0:x1]
        inkb = ((im < 110) & band).astype(np.uint8)
        ringm = (near & (cv2.dilate(hm, E(5)) == 0)).astype(np.uint8)
        nn, ll, ss, cc = cv2.connectedComponentsWithStats(inkb & ringm, connectivity=8)
        ends = []
        yy, xx = np.mgrid[0:im.shape[0], 0:im.shape[1]]
        for q in range(1, nn):
            if ss[q, 4] < 4:
                continue
            e = cc[q]
            R = 20
            wx0, wy0 = int(max(e[0] - R, 0)), int(max(e[1] - R, 0))
            win = inkb[wy0:int(e[1] + R + 1), wx0:int(e[0] + R + 1)].copy()
            wy, wx = np.mgrid[0:win.shape[0], 0:win.shape[1]]
            win[(wx + wx0 - e[0]) ** 2 + (wy + wy0 - e[1]) ** 2 > R * R] = 0
            n2, l2 = cv2.connectedComponents(win, connectivity=8)
            sy, sx = int(round(e[1])) - wy0, int(round(e[0])) - wx0
            lab = 0
            for dy in range(-3, 4):
                for dx in range(-3, 4):
                    if 0 <= sy + dy < win.shape[0] and 0 <= sx + dx < win.shape[1] and l2[sy + dy, sx + dx]:
                        lab = l2[sy + dy, sx + dx]
            if not lab:
                continue
            ys, xs = np.nonzero(l2 == lab)
            if len(ys) < 30:
                continue
            pts = np.stack([xs + wx0, ys + wy0], 1).astype(np.float32)
            mu = pts.mean(0)
            ev, evec = np.linalg.eigh(np.cov((pts - mu).T))
            if ev[1] < 12 or ev[0] / ev[1] > 0.12:
                continue                      # not a straight thin stroke
            d = evec[:, 1]
            length = 3.46 * np.sqrt(ev[1])
            width = len(ys) / max(length, 1)
            if width > 9:
                continue
            if np.dot(e - mu, d) < 0:
                d = -d                        # points into the icon
            ends.append((np.array(e, np.float32), d, width, float(np.median(im[ys + wy0, xs + wx0]))))
        cand = []
        for a_ in range(len(ends)):
            for b_ in range(a_ + 1, len(ends)):
                ea, da, wa, va = ends[a_]; eb, db, wb, vb = ends[b_]
                dv = eb - ea; dist = float(np.hypot(*dv))
                if dist < 12 or dist > 330:
                    continue
                u = dv / dist
                ca = abs(da[0] * u[1] - da[1] * u[0]); cb = abs(db[0] * u[1] - db[1] * u[0])
                if np.dot(da, u) < 0.9 or np.dot(db, -u) < 0.9 or max(ca, cb) > 0.13:
                    continue
                if abs(wa - wb) > 3.5:
                    continue
                t = np.linspace(0.1, 0.9, 25)[:, None]
                sp = (ea + t * dv).astype(int)
                if anyh[sp[:, 1].clip(0, anyh.shape[0] - 1), sp[:, 0].clip(0, anyh.shape[1] - 1)].mean() < 0.7:
                    continue
                cand.append((ca + cb, a_, b_))
        used = set()
        for _, a_, b_ in sorted(cand):
            if a_ in used or b_ in used:
                continue
            used.add(a_); used.add(b_)
            ea, da, wa, va = ends[a_]; eb, db, wb, vb = ends[b_]
            cv2.line(im, (int(round(ea[0])), int(round(ea[1]))), (int(round(eb[0])), int(round(eb[1]))),
                     int(min(va, vb)), max(2, int(round((wa + wb) / 2))), cv2.LINE_AA)
            nb += 1
    return nb
out = np.where(fine > 0, newv, old)
del newv
print('walls bridged', bridge_walls(out, Hm, fine > 0))
np.save(HERE + 'Hm.npy', Hm)
# the one hand patch again (WHUB-1501 box left of "Kitchen"): plain box body there goes white
z = out[10600:10690, 4250:4640]
z[(src_R[10600:10690, 4250:4640] > 150)] = 255
