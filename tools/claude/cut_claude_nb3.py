"""Cuts Claude (花花娘)'s Nano Banana 3 sheets (raw_flow/*.jpg, flat green, 2048x2048, in place on input/upright_master_2k.png) into rig
textures, on the route of gemini_nb3_20261221_v02/tools/cut_gemini_nb3.py. usage: python3 tools/cut_claude_nb3.py (run in this folder)"""
import numpy as np, cv2, json, os, gc, re
from PIL import Image
W = 2048
A = 0.461; BX = 26.0; BY = 1.5        # master px -> model units, as in v01: the body did not move, only the head was turned upright
mx = lambda v: round(v * A + BX, 2); my = lambda v: round(v * A + BY, 2)
T = 'characters/claude_nb3/tex/'
os.makedirs('qa', exist_ok=True)
def path(n): return f'raw_flow/{n}.jpg'
M = np.asarray(Image.open('input/upright_master_2k.png').convert('RGB')).astype(np.float32)
rng = np.random.default_rng(3)
def spill(a): return a[..., 1] - np.maximum(a[..., 0], a[..., 2])
def shift(a, dx, dy): return cv2.warpAffine(a, np.float32([[1, 0, dx], [0, 1, dy]]), (W, W), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 255, 0))
def measure(a):
    m = spill(a) < 10; ys, xs = np.where(m); p = rng.choice(len(ys), min(len(ys), 50000), replace=False); ys, xs = ys[p], xs[p]; best = None
    for dy in np.arange(-3, 3.01, 0.5):
        for dx in np.arange(-3, 3.01, 0.5):
            yy = np.clip(np.round(ys + dy).astype(int), 0, W - 1); xx = np.clip(np.round(xs + dx).astype(int), 0, W - 1)
            v = np.percentile(np.abs(a[ys, xs] - M[yy, xx]).mean(axis=1), 35)
            if best is None or v < best[0]: best = (float(v), float(dx), float(dy))
    return best
def key(a):
    s = spill(a); al = 1 - np.clip((s - 10) / 42, 0, 1); al = cv2.GaussianBlur(al, (0, 0), 0.7); al = np.clip((al - 0.12) / 0.76, 0, 1)
    aa = np.maximum(al, 0.3)[..., None]; rgb = np.clip((a - (1 - aa) * np.array([0, 255, 0], np.float32)) / aa, 0, 255)
    edge = al < 0.999; rgb[..., 1] = np.where(edge, np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]) + 4), rgb[..., 1])
    return np.dstack([rgb, al * 255])
log = {}
def raw(n): return np.asarray(Image.open(path(n)).convert('RGB')).astype(np.float32)
HEADFAM = None                                               # face sheets are edits of head_clean: they share its placement
def sheet(n, at=None):
    a = raw(n); r = at or (HEADFAM if HEADFAM and n != 'head_clean' and not n.startswith(('arms_', 'torso')) else None) or measure(a); log[n] = r; return key(shift(a, r[1], r[2]))
man = {}
def only(rgba, mask): o = rgba.copy(); o[..., 3] = o[..., 3] * mask; return o
def comps(mask, min_area):
    n, lab, st, cen = cv2.connectedComponentsWithStats(mask.astype(np.uint8), 8); out = [(st[i, 4], i, cen[i]) for i in range(1, n) if st[i, 4] >= min_area]; out.sort(key=lambda t: -t[0]); return lab, st, out
def put(name, rgba, pad=4):
    al = rgba[..., 3]; ys, xs = np.where(al > 6); x0, x1, y0, y1 = max(0, xs.min() - pad), min(W, xs.max() + pad + 1), max(0, ys.min() - pad), min(W, ys.max() + pad + 1)
    Image.fromarray(np.clip(rgba[y0:y1, x0:x1], 0, 255).astype(np.uint8), 'RGBA').save(T + name + '.png')
    man[name] = {'x': mx(x0), 'y': my(y0), 'w': round((x1 - x0) * A, 2), 'h': round((y1 - y0) * A, 2)}
    return (x0, y0, x1, y1)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
grow = lambda m, k=9, b=1.2: np.clip(cv2.GaussianBlur(cv2.dilate(m.astype(np.float32), np.ones((k, k), np.uint8)), (0, 0), b), 0, 1)
inv = lambda X, Y: ((X - BX) / A, (Y - BY) / A)

# ---------------------------------------------------------------- hair and ornaments
FH = sheet('front_hair'); HC = sheet('head_clean'); HEADFAM = log['head_clean']; B = sheet('blank_skin'); headA = B[..., 3] / 255
ys_, xs_ = np.where(headA > 0.5); MID = (xs_.min() + xs_.max()) / 2; left = np.zeros((W, W), np.float32); left[:, :int(MID)] = 1; CHIN = ys_.max()
bh = sheet('back_hair'); put('hair_back', bh); put('front_hair', FH)
FL = sheet('flower'); put('flower', FL); ER = sheet('earrings'); put('earring_r', only(ER, 1 - left)); put('ear', sheet('ear')); del bh, FL, ER
# ---------------------------------------------------------------- head: base, eyes, brows, mouths (as 大肥鱼)
HEADS = ['blank_skin', 'eyes_closed', 'sclera', 'mouth_closed', 'mouth_pout', 'mouth_surprised']
sheets = {'head_clean': HC, 'blank_skin': B}
for n in HEADS[1:]: sheets[n] = sheet(n)

WING = (headA <= 0.6) & (HC[..., 3] > 60) & (cv2.dilate((headA > 0.6).astype(np.uint8), np.ones((5, 5), np.uint8)) == 0)      # the outer lash tips reach past the bare head
WING = cv2.dilate(WING.astype(np.uint8), np.ones((11, 11), np.uint8)) > 0; WING[:600] = False; WING[900:] = False
def matte(S, ref=B, lo=14, hi=34):
    d = np.abs(cv2.GaussianBlur(S[..., :3], (0, 0), 0.8) - cv2.GaussianBlur(ref[..., :3], (0, 0), 0.8)).max(axis=2)
    a = ss(lo, hi, d) * (S[..., 3] / 255) * ((headA > 0.6) | WING); o = S.copy(); o[..., 3] = cv2.GaussianBlur(a, (0, 0), 0.6) * 255; return o
sc = sheets['sclera']; white = (sc[..., :3].min(axis=2) > 228) & (headA > 0.9) & (np.abs(sc[..., :3] - B[..., :3]).max(axis=2) > 10)
# The sclera sheet kept each iris's outline as a ring on the white (user 2026-12-12 15:13: "眼睛轮廓有重影"), which split the
# white into a disk and a crescent. The eye opening = all white of that eye with the ring closed over and holes filled;
# the ring is painted white in the sclera layer and kept out of the lash layer, so only the moving iris draws an outline.
IRISA = (raw('iris')[..., 1] - np.maximum(raw('iris')[..., 0], raw('iris')[..., 2]) < 10).astype(np.uint8)
IRIS_VIS = (IRISA > 0) & (np.abs(cv2.GaussianBlur(HC[..., :3], (0, 0), 1.5) - cv2.GaussianBlur(raw('iris'), (0, 0), 1.5)).max(axis=2) < 40)
IRIS_VIS = cv2.morphologyEx(IRIS_VIS.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
lw, sw, cw = comps(white, 150); lab = np.zeros((W, W), np.int32); st = np.zeros((3, 5), np.int64); cs = []
for k, sd in enumerate('lr', 1):
    mk = np.zeros((W, W), np.uint8)
    for area, i, cen in cw:
        if (cen[0] < MID) == (sd == 'l') and abs(cen[1] - np.median([c[2][1] for c in cw[:4]])) < 120: mk[lw == i] = 1
    ys_, xs_ = np.where(mk > 0); bb = np.zeros((W, W), np.uint8); bb[ys_.min() - 10:ys_.max() + 10, xs_.min() - 10:xs_.max() + 10] = 1
    c3 = sc[..., :3]; ring = (IRISA > 0) & (np.abs(HC[..., :3] - B[..., :3]).max(axis=2) > 30) & (bb > 0)   # the iris as far as head_clean shows it, down to the lower lid        # where head_clean shows the iris itself (not lash over it): part of the opening
    mk = cv2.morphologyEx(mk | ring.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    ff = mk.copy(); h2 = np.zeros((W + 2, W + 2), np.uint8); cv2.floodFill(ff, h2, (0, 0), 1); mk = mk | (ff == 0)
    mk = (mk & (headA > 0.9)).astype(np.uint8); l3, s3, c3c = comps(mk, 50); mk = (l3 == c3c[0][1]).astype(np.uint8)   # one piece: no stray highlight islands
    mk = mk | np.roll(mk, -4, axis=0) | np.roll(mk, -2, axis=0)      # a few px up under the lash, so no white sliver shows above the iris
    lab[mk > 0] = k; ys_, xs_ = np.where(mk > 0)
    st[k] = [xs_.min(), ys_.min(), xs_.max() - xs_.min() + 1, ys_.max() - ys_.min() + 1, mk.sum()]; cs.append((int(mk.sum()), k, (xs_.mean(), ys_.mean())))
white_open = white
def ink(S, f):
    """Keep only the dark strokes of an eye drawing. Flow repaints skin and blush a little differently on every sheet; a
    patch of that around a changed eye looked pasted on (user 2026-12-14 "眼睛就像是另外按上去的一样")."""
    lum = S[..., 0] * 0.3 + S[..., 1] * 0.59 + S[..., 2] * 0.11; dk = (lum < 175).astype(np.uint8)
    cs_, _ = cv2.findContours(cv2.morphologyEx(dk, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    fill = np.zeros((W, W), np.uint8); cv2.drawContours(fill, cs_, -1, 1, -1)
    o = f.copy(); o[..., 3] *= np.clip(cv2.GaussianBlur(cv2.dilate(fill.astype(np.float32), np.ones((3, 3), np.uint8)), (0, 0), 0.8) * 1.2, 0, 1); return o
MASTER0 = key(M); TIP = {}; xg_ = np.arange(W)[None, :]; EB = {}; eyes = {}; lash = ink(sc, matte(sc)); closed = ink(sheets['eyes_closed'], matte(sheets['eyes_closed'])); iris = sheet('iris'); box_all = np.zeros((W, W), np.float32)
m0 = matte(HC); l0, s0, c0 = comps(m0[..., 3] > 110, 60); mz = np.zeros((W, W), np.float32); ebot = max(st[c[1], 1] + st[c[1], 3] for c in cs)
for area, i, cen in c0:
    if cs[0][2][0] < cen[0] < cs[1][2][0] and cen[1] > ebot - 20: x, y, w, h = s0[i, :4]; mz[max(0, y - 16):y + h + 16, max(0, x - 16):x + w + 16] = 1
for side, (area, i, cen) in zip('lr', cs):
    m = (lab == i).astype(np.float32); x, y, w, h = st[i, 0], st[i, 1], st[i, 2], st[i, 3]
    soft = cv2.GaussianBlur(cv2.dilate(m, np.ones((5, 5), np.uint8)), (0, 0), 1.0)
    scl = sc.copy(); scl[..., :3] = np.where(white[..., None] & (m[..., None] > 0.5), sc[..., :3], 250)
    # her real eye white (lavender at the outer corner) from head_clean; behind the iris a plain tone; the lid's shadow on top
    vis = (m > 0.5) & (cv2.dilate(IRISA, np.ones((9, 9), np.uint8)) == 0) & (HC[..., :3].min(axis=2) > 170); tone = np.median(HC[..., :3][vis], axis=0) if vis.sum() > 200 else np.array([240, 232, 245.])
    # behind the iris the visible white simply goes on (wide blur of what is visible), so no lighter patch shows when she looks aside
    gq = lambda q: cv2.resize(cv2.GaussianBlur(cv2.resize(q, (W // 4, W // 4), interpolation=cv2.INTER_AREA), (0, 0), 5), (W, W), interpolation=cv2.INTER_LINEAR)
    vk = cv2.erode(vis.astype(np.float32), np.ones((5, 5), np.uint8)); wk = gq(vk)[..., None]; cont = (gq(HC[..., :3] * vk[..., None]) + tone * 0.02) / (wk + 0.02)
    scl[..., :3] = cont; v_ = cv2.GaussianBlur(cv2.erode(vis.astype(np.float32), np.ones((9, 9), np.uint8)), (0, 0), 4)[..., None]; scl[..., :3] = scl[..., :3] * (1 - v_) + HC[..., :3] * v_
    top = np.argmax(m > 0.5, axis=0).astype(np.float32); cols_ = np.where(m.max(axis=0) > 0.5)[0]; top[:cols_[0]] = top[cols_[0]]; top[cols_[-1] + 1:] = top[cols_[-1]]; top = cv2.GaussianBlur(top[None, :], (0, 0), 7)[0]; yy_ = np.arange(W, dtype=np.float32)[:, None]; dep = yy_ - top[None, :]; sd_ = np.clip(1 - (dep - 5) / 11, 0, 1)[..., None] * 0.85
    scl[..., :3] = scl[..., :3] * (1 - sd_) + np.array([98, 50, 40], np.float32) * sd_
    scl[..., 3] = soft * 255; put('sclera_' + side, scl)
    bx = np.zeros((W, W), np.float32); bx[max(0, int(y - 0.42 * h)):int(y + 1.30 * h), max(0, int(x - 0.40 * w)):int(x + 1.40 * w)] = 1; bx *= 1 - mz; box_all = np.maximum(box_all, bx); EB[side] = (bx.copy(), m.copy())
    # her irises fill the eye whites, so the gaze cannot move sideways anyway: keep the whole lash outline (removing the
    # ring next to the iris, as on GPT, left a white jagged edge at the eye corners here)
    la_ = only(lash, bx * (1 - cv2.erode(m, np.ones((3, 3), np.uint8)))); nl_, ll_, sl_, _ = cv2.connectedComponentsWithStats((la_[..., 3] > 90).astype(np.uint8)); big_ = np.zeros((W, W), np.uint8)
    for q in range(1, nl_):
        if sl_[q, 4] > 120: big_[ll_ == q] = 1
    nl_, ll_, sl_, _ = cv2.connectedComponentsWithStats(((la_[..., :3].mean(axis=2) < 165) & (la_[..., 3] > 60)).astype(np.uint8)); dot_ = np.zeros((W, W), np.uint8)
    for q in range(1, nl_):
        if sl_[q, 4] < 60 and sl_[q, 1] > y + 0.7 * h: dot_[ll_ == q] = 1
    big_ = cv2.dilate(big_, np.ones((5, 5), np.uint8)) * (1 - cv2.dilate(dot_, np.ones((5, 5), np.uint8)))
    la_[..., 3] *= big_; put('lash_' + side, la_)   # no loose dark dots under the eye
    put('eye_' + side + '_closed', only(closed, bx))
    # the outer lash tip lies over the side lock in the drawing: its own layer above the hair
    sidem = left if side == 'l' else 1 - left
    tipz = cv2.dilate(((FH[..., 3] > 100) & (MASTER0[..., :3].sum(axis=2) < 260) & (cv2.dilate((lash[..., 3] > 120).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0) & (bx > 0) & (sidem > 0) & ((xg_ < x + 8) if side == 'l' else (xg_ > x + w - 8))).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(np.float32)
    TIP[side] = tipz; put('tip_' + side, only(lash, cv2.GaussianBlur(tipz, (0, 0), 0.8)))
    put('iris_' + side, only(iris, left if side == 'l' else 1 - left))
    eyes[side] = {'cx': mx(cen[0]), 'cy': my(cen[1]), 'x': mx(x), 'y': my(y), 'w': round(w * A, 2), 'h': round(h * A, 2)}
for sd in 'lr':
    k_ = 1 if sd == 'l' else 2; op = lab == k_; ia = (iris[..., 3] > 128) & (op if False else True) & ((left if sd == 'l' else 1 - left) > 0) & (cv2.dilate(op.astype(np.uint8), np.ones((41, 41), np.uint8)) > 0)
    ys_, xs_ = np.where(ia); rows = range(int(np.percentile(ys_, 35)), int(np.percentile(ys_, 65)))
    rin = min(np.where(op[r])[0].max() - xs_[ys_ == r].max() for r in rows if (ys_ == r).any() and op[r].any())
    lin = min(xs_[ys_ == r].min() - np.where(op[r])[0].min() for r in rows if (ys_ == r).any() and op[r].any())
    eyes[sd]['roomL'] = round(max(0, lin) * A, 1); eyes[sd]['roomR'] = round(max(0, rin) * A, 1); eyes[sd]['fixed'] = True
man['_eyes'] = eyes; eye_y = np.mean([c[2][1] for c in cs])
# the head leans in the drawing: above / below an eye is judged against the eye on that side
EYC = {('l' if c[2][0] < MID else 'r'): c[2][1] for c in cs}; above = lambda cen: cen[1] < EYC['l' if cen[0] < MID else 'r']
OPEN = ((EB['l'][1] + EB['r'][1]) > 0).astype(np.uint8)
BX2 = cv2.dilate(OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (81, 51))).astype(np.float32)   # the eye and its lashes, tighter than the eye box
BX3 = cv2.dilate(OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (91, 115))).astype(np.float32)
def brows_of(S):
    """The brows: per side the largest mark above that eye, outside the eye and its lashes."""
    # the pink lid-crease strokes just above the lashes are not brows (they were picked as Claude's left brow): look higher up
    f = matte(S, lo=8, hi=22); f[..., 3] *= 1 - BX3; lab, st2, cc = comps(f[..., 3] > 90, 60); up = np.zeros((W, W), np.float32)
    for sd in 'lr':
        c = [(a, i) for a, i, cen in cc if above(cen) and (cen[0] < MID) == (sd == 'l')]
        if c: up[lab == max(c)[1]] = 1
    return only(f, grow(up))
def features(S):
    f = matte(S); f[..., 3] *= 1 - box_all; lab, st2, cc = comps(f[..., 3] > 110, 60); dn = np.zeros((W, W), np.float32)
    for area, i, cen in cc:
        if not above(cen): dn[lab == i] = 1
    return brows_of(S), only(f, grow(dn))
br, mo = features(HC)
# the bare face gets the nose and the blush strokes of head_clean back
fz = np.zeros((W, W), np.float32)
for c in cs:
    k_ = c[1]; fz[int(st[k_, 1] + st[k_, 3] + 14):, int(st[k_, 0] - 10):int(st[k_, 0] + st[k_, 2] + 10)] = 1
fz *= (1 - cv2.dilate((mo[..., 3] > 20).astype(np.float32), np.ones((25, 25), np.uint8))) * cv2.erode((headA > 0.9).astype(np.uint8), np.ones((41, 41), np.uint8)); fz = cv2.GaussianBlur(fz.astype(np.float32), (0, 0), 6)[..., None]
B2 = B.copy(); B2[..., :3] = B[..., :3] * (1 - fz) + HC[..., :3] * fz; put('head_base', B2)
# The mouth zone: around the drawn mouth, inside the face (the chin outline stays out: Flow redraws it slightly on every
# sheet, and a copy of it in a mouth layer moved with the mouth; user 2026-12-14 "嘴巴线条怪怪的"). The zone is not cut at
# the eyes' lowest row any more: the head leans, so that row ran through the top of every open mouth.
ys0, xs0 = np.where(mo[..., 3] > 110); mcx, mcy = xs0.mean(), ys0.mean(); fw = np.where(headA > 0.5)[1]; fw = fw.max() - fw.min()
MZ = np.zeros((W, W), np.float32); MZ[int(mcy - 0.20 * fw):int(mcy + 0.26 * fw), int(mcx - 0.24 * fw):int(mcx + 0.24 * fw)] = 1
MZ *= cv2.erode((headA > 0.5).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))
MZ *= 1 - BX2
def mouth_of(S, lo=12, hi=30):
    f = matte(S, lo=lo, hi=hi); lab2, st2, cc = comps((f[..., 3] > 90) & (MZ > 0), 30); keep = np.zeros((W, W), np.uint8)
    for area, i, cen in cc: keep[lab2 == i] = 1
    cs_, _ = cv2.findContours(cv2.morphologyEx(keep, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    fill = np.zeros((W, W), np.uint8); cv2.drawContours(fill, cs_, -1, 1, -1)
    mm = cv2.GaussianBlur(cv2.dilate(fill.astype(np.float32), np.ones((5, 5), np.uint8)), (0, 0), 1.0)
    o = S.copy(); o[..., 3] = np.maximum(f[..., 3], mm * 255) * mm; return o
put('brow_l', only(br, left)); put('brow_r', only(br, 1 - left)); mb = put('mouth_open', mouth_of(HC))
for n in ['mouth_closed', 'mouth_pout', 'mouth_surprised']: put(n, mouth_of(sheets[n]))
man['_mouth'] = {'cx': mx((mb[0] + mb[2]) / 2), 'cy': my((mb[1] + mb[3]) / 2)}
ys, xs = np.where(headA > 0.5); man['_head'] = {'cx': mx((xs.min() + xs.max()) / 2), 'cy': my((ys.min() + ys.max()) / 2), 'rx': round((xs.max() - xs.min()) / 2 * A, 1), 'ry': round((ys.max() - ys.min()) / 2 * A, 1), 'chin': my(ys.max())}
def side_mask(sd): return left if sd == 'l' else 1 - left
qa_faces = {}
for n in ['eyes_smile', 'eyes_flat', 'eyes_dizzy']:
    S = sheet(n); f = ink(S, matte(S)); qa_faces[n] = S
    for sd in 'lr':
        bx, m = EB[sd]; put(n.replace('eyes_', 'eye_') + '_' + sd, only(f, cv2.dilate(bx, np.ones((15, 15), np.uint8)) * side_mask(sd)))
S = sheet('eyes_teary'); qa_faces['eyes_teary'] = S; d = np.abs(S[..., :3] - HC[..., :3]).max(axis=2)
def shrink_beads(path, kx, ky):
    im = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32); a = im[..., 3]
    n, lab2, st2, _ = cv2.connectedComponentsWithStats((a > 30).astype(np.uint8), 8); out = np.zeros_like(im)
    for i in range(1, n):
        x, y, w, h, area = st2[i]
        if area < 6: continue
        m = cv2.dilate((lab2 == i).astype(np.uint8), np.ones((5, 5), np.uint8))[y:y + h, x:x + w, None]
        crop = im[y:y + h, x:x + w] * m; nw, nh = max(1, round(w * kx)), max(1, round(h * ky))
        small = cv2.resize(crop, (nw, nh), interpolation=cv2.INTER_AREA); X = round(x + (w - nw) / 2); Y = y + h - nh
        out[Y:Y + nh, X:X + nw] = np.maximum(out[Y:Y + nh, X:X + nw], small)
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(path)
for sd in 'lr':
    bx, m = EB[sd]; ys, xs = np.where(m > 0); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max(); hgt = y1 - y0
    zone = np.zeros((W, W), np.float32); zone[int(y0 + 0.45 * hgt):int(y1 + 0.55 * hgt), int(x0 - 0.15 * (x1 - x0)):int(x1 + 0.15 * (x1 - x0))] = 1
    light = (S[..., :3].min(axis=2) > 150) & (d > 26) & (zone > 0)
    if light.sum() < 40:                                     # Flow drew no visible tears: an empty layer (the slot stays, shows nothing)
        Image.new('RGBA', (4, 4), (0, 0, 0, 0)).save(T + 'tears_' + sd + '.png'); man['tears_' + sd] = {'x': mx(x0), 'y': my(y1), 'w': 2, 'h': 2}; log['tears ' + sd + ' empty'] = (0, 0, 0); continue
    put('tears_' + sd, only(S, grow(light, 5, 0.8)))
    shrink_beads(T + 'tears_' + sd + '.png', 0.85, 0.7)
S = sheet('eyes_sparkle'); qa_faces['eyes_sparkle'] = S
for sd in 'lr':
    # the whole sparkling iris (star, ring of glints) replaces the plain one
    mi = (iris[..., 3] / 255) * side_mask(sd); put('star_' + sd, only(S, cv2.GaussianBlur(cv2.erode(mi.astype(np.float32), np.ones((3, 3), np.uint8)), (0, 0), 0.7)))
for n in ['brows_angry', 'brows_worried']:
    S = sheet(n); qa_faces[n] = S; br2 = brows_of(S); nm = n.replace('brows_', 'brow_')
    put(nm + '_l', only(br2, left)); put(nm + '_r', only(br2, 1 - left))
ebot_all = max(np.where(EB[s_][1] > 0)[0].max() for s_ in 'lr')
mzone = np.zeros((W, W), np.float32); mzone[int(ebot_all):int(ebot_all + 0.16 * 1800), int(MID - 0.13 * 1500):int(MID + 0.13 * 1500)] = 1
for n in ['mouth_grin', 'mouth_cat', 'mouth_blep', 'mouth_wail', 'mouth_chew', 'mouth_a', 'mouth_i', 'mouth_u', 'mouth_e', 'mouth_o']:
    S = sheet(n); qa_faces[n] = S; put(n, mouth_of(S))
S = sheet('blush_strong'); qa_faces['blush_strong'] = S
d = np.abs(cv2.GaussianBlur(S[..., :3], (0, 0), 1.2) - cv2.GaussianBlur(HC[..., :3], (0, 0), 1.2)).max(axis=2)
# The blush zone used to start at one straight row through the eyes; on a leaning head that row cut the blush off under
# one eye (user 2026-12-14 "眼睛到腮红那里明显就有截断"). Now: anywhere on the face except the eyes themselves, soft-edged.
cheek = 1 - cv2.GaussianBlur(cv2.dilate(OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 31))).astype(np.float32), (0, 0), 6)
for sd_ in 'lr':
    colm = (left if sd_ == 'l' else 1 - left); rowm = np.zeros((W, W), np.float32); rowm[int(EYC[sd_] - 40):, :] = 1; cheek = cheek * (1 - colm) + cheek * colm * cv2.GaussianBlur(rowm, (0, 0), 10)
# 2026-12-21 (user: "眼睛和腮红边界太明显了"): the blush no longer is a cut-out of the sheet that stops short of the eyes. It is a
# soft glow measured from the sheet, carried on under the eye and faded there, plus the pen strokes; it lies on the bare face UNDER
# the eyes (rig z 10.3), so there is no edge between blush and eye, open or closed.
C_ = np.array([247, 126, 108], np.float32); eyeb = np.zeros((W, W), bool)
for sd_ in 'lr': eyeb |= EB[sd_][0] > 0.5
hidden = cv2.dilate((OPEN > 0).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))) > 0
hidden |= (lash[..., 3] > 30) | (cv2.dilate((mo[..., 3] > 20).astype(np.uint8), np.ones((15, 15), np.uint8)) > 0)
sS, sH = cv2.medianBlur(np.clip(S[..., :3], 0, 255).astype(np.uint8), 31).astype(np.float32), cv2.medianBlur(np.clip(HC[..., :3], 0, 255).astype(np.uint8), 31).astype(np.float32)
glow = np.clip((sH[..., 1] - sS[..., 1]) / np.maximum(sH[..., 1] - C_[1], 40), 0, 1); inface = cv2.erode((headA > 0.9).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
ok_ = (inface & ~hidden).astype(np.float32); ok_[:int(min(EYC.values()))] = 0
blur_ = lambda q: cv2.resize(cv2.GaussianBlur(cv2.resize(q, (W // 4, W // 4), interpolation=cv2.INTER_AREA), (0, 0), 5), (W, W), interpolation=cv2.INTER_LINEAR)
g_ = blur_(glow * ok_) / np.maximum(blur_(ok_), 0.02)
fade = np.zeros((W, W), np.float32); yy = np.arange(W, dtype=np.float32)
for sd_, k_ in (('l', 1), ('r', 2)):
    eb_ = st[k_, 1] + st[k_, 3]; col_ = ss(eb_ - 62, eb_ + 26, yy)[:, None]; fade = np.maximum(fade, col_ * side_mask(sd_))
soft_ = blur_(np.clip(g_ - 0.03, 0, 1)) * fade * (1 - blur_((mo[..., 3] > 60).astype(np.float32)))
face_ = cv2.GaussianBlur(cv2.erode((headA > 0.9).astype(np.uint8), np.ones((13, 13), np.uint8)).astype(np.float32), (0, 0), 3); soft_ = np.clip(soft_ * 1.05, 0, 0.62) * face_
lum_ = lambda q: q[..., 0] * 0.2 + q[..., 1] * 0.8
stroke = ss(14, 40, lum_(cv2.GaussianBlur(S[..., :3], (0, 0), 14)) - lum_(cv2.GaussianBlur(S[..., :3], (0, 0), 0.8))) * inface * (cv2.dilate(hidden.astype(np.uint8), np.ones((5, 5), np.uint8)) == 0) * (soft_ > 0.12)
labs, sts, ccs = comps(stroke > 0.35, 60); ks = np.zeros((W, W), np.float32)
for area, i, cen in ccs:
    if sts[i, 3] > 14 and area < 2500: ks[labs == i] = 1
stroke = stroke * cv2.GaussianBlur(cv2.dilate(ks, np.ones((5, 5), np.uint8)), (0, 0), 1.0) * 0.75
al_ = 1 - (1 - soft_) * (1 - stroke); o = np.zeros((W, W, 4), np.float32); CS = np.array([206, 92, 74], np.float32)
o[..., :3] = (CS * stroke[..., None] + C_ * (soft_ * (1 - stroke))[..., None]) / np.maximum(al_, 1e-3)[..., None]; o[..., 3] = al_ * 255; put('blush_strong', o)
S = sheet('fx_sweat'); qa_faces['fx_sweat'] = S
d = np.abs(S[..., :3] - HC[..., :3]).max(axis=2); sz = np.zeros((W, W), bool); sz[300:690, 690:890] = True; dm = (d > 16) & sz
lab2, st2, cc = comps(cv2.morphologyEx(dm.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) > 0, 60); keep = np.zeros((W, W), np.float32)
if cc: keep[lab2 == cc[0][1]] = 1
put('fx_sweat', only(S, grow(keep, 3, 0.7)))

# ---------------------------------------------------------------- body and boots
TS = sheet('torso_noarms'); MASTER = key(M); print('chin', CHIN)
def poly(pts): m = np.zeros((W, W), np.uint8); cv2.fillPoly(m, [np.array(pts, np.int32)], 1); return m
BOOT = {'l': poly([(882, 1700), (1012, 1700), (1013, 1850), (1019, 1900), (1019, 1940), (1000, 1962), (905, 1962), (889, 1938), (885, 1850)]),
        'r': poly([(1093, 1700), (1216, 1700), (1217, 1850), (1211, 1900), (1206, 1945), (1180, 1966), (1098, 1962), (1080, 1940), (1080, 1895), (1090, 1840)])}
UNDER = poly([(862, 1789), (885, 1781), (935, 1785), (985, 1785), (992, 1777), (1050, 1779), (1056, 1772), (1076, 1772), (1085, 1778), (1145, 1776), (1150, 1784), (1185, 1784), (1232, 1785), (1235, 1795), (1235, 1990), (862, 1990)])      # below the front hem
bt = BOOT['l'] | BOOT['r']; soft = lambda m, b=0.7: cv2.GaussianBlur(m.astype(np.float32), (0, 0), b)
put('body', only(TS, 1 - soft(UNDER)))
hb = TS.copy(); hole = cv2.dilate(bt, np.ones((9, 9), np.uint8)) > 0; rows = np.arange(W)[:, None]      # the inside of the skirt behind the boots, so they can step
hb[hole] = np.array([172, 142, 134, 255], np.float32); hb[hole & (rows >= 1836)] = np.array([52, 28, 26, 255], np.float32); hz = ((UNDER > 0) | (hole & (rows > 1750))) & (rows < 1842) & (~hole | (rows < 1842)); hb[1750:1790, 862:1236, :3] = hb[1790:1791, 862:1236, :3]
hz = hz | ((rows > 1750) & (rows < 1800) & (np.arange(W)[None] > 862) & (np.arange(W)[None] < 1236)); hz2 = hz | ((UNDER > 0) & ~hole); hb[..., 3] = np.maximum(hb[..., 3], 255 * ((rows > 1750) & (rows < 1800))); hb[..., 3][(rows[:, 0] >= 1842)[:, None] & hole] = 0; put('hem_back', only(hb, soft(hz2)))
for sd in 'lr':
    L = TS.copy(); L[1700:1788, :, :3] = L[1788:1789, :, :3]; L[1700:1800, :, 3] = 255; put('leg_' + sd, only(L, soft(BOOT[sd])))

# ---------------------------------------------------------------- arm layers
if 1: json.dump(man, open('/tmp/man_head.json', 'w'))
ARMS = ['idle', 'wave_a', 'wave_b', 'think', 'stretch_mid', 'cheer', 'phone', 'cheeks', 'peace', 'yawn', 'pat', 'salute', 'heart', 'tea_hold', 'tea_sip', 'book', 'smug', 'sigh', 'whale']
ONE = {'wave_a', 'wave_b', 'think', 'peace', 'yawn', 'salute', 'sigh'}      # one-arm actions: the other sleeve hangs in the sheet; that side keeps the idle fist, so the costume does not seem to change
MOVE = {'tea_sip': (0, -52), 'yawn': (42, -34)}
BAND = {'wave_b': (900, 1500), 'sigh': (600, 850)}      # black ribbons Flow added where the idle or wave_a sleeve plainly has none; the other ribbons sit on the upper arm, which the idle pose hides
_keep = {'M', 'MASTER', 'TS', 'headA'}
for _n in [k for k, v in list(globals().items()) if isinstance(v, np.ndarray) and v.nbytes > 1.5e7] + ['sheets', 'qa_faces']:
    if _n not in _keep: del globals()[_n]
gc.collect()
idz = cv2.dilate((sheet('arms_idle')[..., 3] > 60).astype(np.uint8), np.ones((23, 23), np.uint8)) > 0
tso = TS[..., 3] > 200; REF = MASTER[..., :3].copy(); REF[idz & tso] = TS[..., :3][idz & tso]; UNK = idz & ~tso      # her drawing without arms; UNK: hair behind the idle arms
b15 = lambda q: cv2.GaussianBlur(np.clip(q, 0, 255).astype(np.uint8), (0, 0), 1.5).astype(np.float32)
REFb = b15(REF); lum = lambda q: q[..., 0] * 0.3 + q[..., 1] * 0.59 + q[..., 2] * 0.11
EL = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
ADD = {'sigh': [[(670, 742), (690, 728), (720, 752), (780, 764), (796, 748), (800, 764), (784, 802), (740, 808), (690, 788), (668, 764)]], 'salute': [[(690, 715), (715, 670), (755, 630), (795, 610), (804, 625), (803, 645), (790, 680), (801, 697), (775, 715), (745, 738), (715, 748), (695, 735)]]}; DEL = {'tea_sip': [[(1131, 948), (1170, 948), (1170, 1005), (1124, 1005)]]}      # by hand, master px: areas without a closed outline
def arm_mask(Aa, n):
    """Hands, sleeves and props are areas closed off by a dark outline. Take every such area that is mostly new against REF, whole, so a finger
    over the face or a cuff over the blouse has no holes where the colours happen to agree; then the outline around what was taken."""
    c = b15(Aa[..., :3]); d = np.abs(c - REFb).max(axis=2); d[UNK] = 99; op = Aa[..., 3] > 128
    R, G_, B_ = c[..., 0], c[..., 1], c[..., 2]; hair = ((R - B_ > 88) & (R - G_ > 36)) | ((R - B_ > 70) & (R - G_ > 56)); L = lum(Aa)
    line = (L < 128) | ((lum(cv2.GaussianBlur(Aa[..., :3], (0, 0), 7)) - L) > 26); free = cv2.erode((~line & op & ~hair).astype(np.uint8), np.ones((3, 3), np.uint8))
    nl, lb, st_, _c = cv2.connectedComponentsWithStats(free, connectivity=4); new = np.bincount(lb.ravel(), weights=(d > 24).ravel(), minlength=nl) / np.maximum(np.bincount(lb.ravel(), minlength=nl), 1)
    ok = (new > 0.5) & (st_[:, 4] > 25); ok[0] = False; core = ok[lb].astype(np.uint8)
    # ribbons and the phone are dark all through: thick dark areas that are new and touch what was taken
    fat = cv2.dilate(cv2.morphologyEx(((L < 128) & (d > 22) & op & ~hair).astype(np.uint8), cv2.MORPH_OPEN, EL(9)), EL(5)); nf, lf, sf, _c = cv2.connectedComponentsWithStats(fat); tz = cv2.dilate(core, EL(9)) > 0
    hit = np.unique(lf[tz & (fat > 0)]); fk = np.zeros(nf, bool); fk[hit] = True; fk[0] = False; fk[sf[:, 4] < 150] = False; core = core | fk[lf].astype(np.uint8)
    if n in ADD: core = core | cv2.fillPoly(np.zeros((W, W), np.uint8), [np.array(p, np.int32) for p in ADD[n]], 1)
    solid = cv2.morphologyEx(cv2.dilate(core, np.ones((3, 3), np.uint8)), cv2.MORPH_CLOSE, EL(13)); near = cv2.dilate(core, EL(11)) > 0
    m = ((solid > 0) & op & ~(hair & ~line)) | (line & near & op & (L < 150))
    if n in ADD: m = m | (cv2.fillPoly(np.zeros((W, W), np.uint8), [np.array(p, np.int32) for p in ADD[n]], 1) > 0)
    return m.astype(np.uint8)
def pieces(m, n):
    if n in DEL: cv2.fillPoly(m, [np.array(p, np.int32) for p in DEL[n]], 0)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, EL(7)); lb, st_, cc = comps(m, 400); keep = np.zeros((W, W), np.uint8)
    for a_, i_, cen in cc:
        if a_ > (3000 if n in ('tea_sip', 'tea_hold') else 9000): keep[lb == i_] = 1
    return keep
def debands(Aa, m, y0, y1):
    """A black ribbon inside a sleeve: repaint it in the sleeve's own colours."""
    dk = ((lum(Aa) < 105) & (m > 0)).astype(np.uint8); fat = cv2.morphologyEx(dk, cv2.MORPH_OPEN, EL(9)); lb, st_, cc = comps(fat, 160); z = np.zeros((W, W), np.uint8)
    for a_, i_, cen in cc:
        x, y, w, h = st_[i_, :4]
        if a_ < 12000 and y0 < y < y1: z[lb == i_] = 1
    if not z.any(): return Aa, 0
    z = cv2.dilate(z, EL(15)) & m; L = lum(Aa); okc = ((m > 0) & (z == 0) & (L > 175)).astype(np.float32)
    f_ = lambda q: cv2.GaussianBlur(q, (0, 0), 12); w_ = f_(okc)[..., None]; cream = f_(Aa[..., :3] * okc[..., None]) / np.maximum(w_, 1e-3); cream = np.where(w_ > 0.02, cream, np.array([246, 226, 214], np.float32)).astype(np.float32)
    ring = ((m > 0) & (cv2.erode(m, EL(7)) == 0)).astype(np.float32); ring = cv2.GaussianBlur(ring, (0, 0), 0.8)[..., None]; cream = cream * (1 - ring) + np.array([58, 32, 28], np.float32) * ring      # the sleeve's outline goes on across the gap
    k_ = cv2.GaussianBlur(z.astype(np.float32), (0, 0), 1.2)[..., None]; o = Aa.copy(); o[..., :3] = o[..., :3] * (1 - k_) + cream * k_; return o, int(z.sum())
for n in ARMS:
    Aa = MASTER if n == 'idle' else sheet('arms_' + n); m = arm_mask(Aa, n)
    if n in ONE: m[:, 1057:] = 0
    m = pieces(m, n)
    cs_, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE); fill = np.zeros((W, W), np.uint8); cv2.drawContours(fill, cs_, -1, 1, -1)
    if n in BAND: Aa, nb = debands(Aa, fill, *BAND[n]); log['band ' + n] = (float(nb),)
    if n in MOVE:                                            # the cup has to reach the live mouth, the yawning hand has to cover it
        dx_, dy_ = MOVE[n]; lb, st_, cc = comps(fill, 1); pick = np.isin(lb, [i_ for a_, i_, cen in cc if cen[1] < 1190 and cen[0] < 1200]).astype(np.uint8); tidy = cv2.dilate(cv2.morphologyEx(pick, cv2.MORPH_OPEN, EL(21)), EL(5)); fill[:, 1080:] = np.where(pick[:, 1080:] > 0, pick[:, 1080:] & tidy[:, 1080:], fill[:, 1080:]); pick[:, 1080:] &= tidy[:, 1080:]; rest = fill & (1 - pick)
        mv = lambda q: cv2.warpAffine(q, np.float32([[1, 0, dx_], [0, 1, dy_]]), (W, W), flags=cv2.INTER_NEAREST); pk = mv(pick); Aa = np.where(pk[..., None] > 0, mv(Aa), Aa); Aa = np.where((cv2.dilate(pk, np.ones((5, 5), np.uint8)) > 0)[..., None] & (rest == 0)[..., None], np.where(pk[..., None] > 0, Aa, mv(sheet('arms_' + n))), Aa); fill = pk | rest
    mm = cv2.GaussianBlur(cv2.dilate(fill, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 0.8); put('arms_' + n, only(Aa, mm)); man['arms_' + n]['idle'] = 'r' if n in ONE else None
    if n == 'idle':
        lm = np.zeros((W, W), np.float32); lm[:, :1057] = 1; put('arms_idle_l', only(Aa, mm * lm)); put('arms_idle_r', only(Aa, mm * (1 - lm)))
# brows are drawn over the fringe, as in the master, in the hair's own line colour
for n in ['brow_l', 'brow_r', 'brow_angry_l', 'brow_angry_r', 'brow_worried_l', 'brow_worried_r']:
    im = np.asarray(Image.open(T + n + '.png').convert('RGBA')).astype(np.float32); im[..., :3] = np.array([138, 66, 44], np.float32); im[..., 3] = np.clip((im[..., 3] - 120) / 135, 0, 1) * 235; Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(T + n + '.png')
json.dump(man, open(T + 'manifest.json', 'w'), indent=0)
print({k: v for k, v in log.items()}); print(man['_head'], man['_eyes'], man['_mouth'])
