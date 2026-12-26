"""Cuts Gemini (猫娘)'s Nano Banana 3 sheets (raw_flow/*.jpg, flat green, 2048x2048, in place on input/master_green_2k.png)
into rig textures, the way deepseek_nb3_20261210_v01/tools/cut_nb3.py + cut_nb3_b2.py did for 大肥鱼.
The sheets sit on the master within a pixel (measured below), so no resampling is needed: working space = master pixels.
Model space = the published GPT rig's (1024 units): model = master * A + (BX, BY).
Kept from the published rig: legs and the inside of the skirt (they step), sitting/lying pose sprites.
usage: python3 tools/cut_gemini_nb3.py     (run in gemini_nb3_20261212_v01/; writes characters/gpt_nb3/tex/ and qa/)"""
import numpy as np, cv2, json, os
from PIL import Image
W = 2048
# master <- canonical sheet: figure bbox (360,44)-(1165,962) scaled by 1800/918, pasted at (235,160)
# published rig: model = (canonical - (762, 961)) * 828/916 + (500, 905)
A = 0.4615; BX = 7.0; BY = 0.0        # measured: master alpha vs the published rest render below the neck (IoU 0.965; the head leans in the drawing)
mx = lambda v: round(v * A + BX, 2); my = lambda v: round(v * A + BY, 2)
T = 'characters/gemini_nb3/tex/'; OLD = '../ai-work-pet/characters/gemini/tex/'
os.makedirs('qa', exist_ok=True); os.makedirs(T, exist_ok=True)
UP = '../gemini_nb3_20261212_v01/upright_A_parts/'       # the sheets drawn from the approved upright master (2026-12-20/21)
ALIAS = {'back_hair': 'dispatch_20261221/back_hair_v3'}
def path(n):
    for q in [ALIAS.get(n), 'dispatch_20261221/' + n, n]:
        if q and os.path.exists(UP + q + '.jpg'): return UP + q + '.jpg'
    raise FileNotFoundError(n)
M = np.asarray(Image.open('../gemini_nb3_20261212_v01/input/upright_attempt01.jpg').convert('RGB')).astype(np.float32)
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
inv = lambda X, Y: ((X - BX) / A, (Y - BY) / A)            # model -> master px

# ---------------------------------------------------------------- hair, wings, tail, head ornaments
sh = {n: sheet(n) for n in ['back_hair', 'front_hair', 'cat_ears', 'ahoge', 'buns', 'star', 'tail']}
FH = sh['front_hair']; HC = sheet('head_clean'); HEADFAM = log['head_clean']; B = sheet('blank_skin'); headA = B[..., 3] / 255
ys_, xs_ = np.where(headA > 0.5); MID = (xs_.min() + xs_.max()) / 2; left = np.zeros((W, W), np.float32); left[:, :int(MID)] = 1
bh = sh['back_hair'].copy()                                 # drop anything of back_hair that lies on the face
face_in = cv2.erode((headA > 0.5).astype(np.uint8), np.ones((31, 31), np.uint8)).astype(np.float32)
bh[..., 3] *= 1 - cv2.GaussianBlur(face_in, (0, 0), 3)
# back_hair_v3 has a flat dark crown and leaves the head's and the body's places empty. The crown takes the hair's shadow
# colour; the hair behind the shoulders comes from the armless torso sheet, where it is drawn; whatever is still empty
# behind the head and the chest gets the shadow colour, so no background shows when the head or the body moves.
TS = sheet('torso_noarms')
def poly(pts): m = np.zeros((W, W), np.uint8); cv2.fillPoly(m, [np.array(pts, np.int32)], 1, cv2.LINE_8); return m
TORSO = poly([(1052, 1050), (1050, 1088), (1040, 1086), (1012, 1086), (1000, 1100), (1000, 1118), (982, 1121), (965, 1131), (954, 1146), (949, 1165), (962, 1172), (982, 1180), (976, 1200), (970, 1228), (973, 1252), (979, 1275), (977, 1290), (978, 1305), (974, 1314), (952, 1325),
    (940, 1315), (920, 1307), (900, 1303), (880, 1302), (830, 1298), (760, 1303), (700, 1316), (672, 1328), (672, 1500), (1465, 1500), (1465, 1360), (1390, 1311), (1310, 1301), (1260, 1307), (1230, 1314), (1214, 1325),
    (1200, 1313), (1196, 1290), (1200, 1272), (1206, 1250), (1209, 1228), (1204, 1205), (1196, 1180), (1218, 1172), (1221, 1160), (1219, 1142), (1208, 1130), (1194, 1119), (1187, 1117), (1187, 1098), (1172, 1072), (1130, 1060), (1130, 1050)])
STUB = poly([(925, 1140), (957, 1140), (949, 1165), (962, 1172), (982, 1180), (970, 1228), (979, 1275), (977, 1290), (978, 1305), (974, 1314), (952, 1326), (925, 1326)]) | poly([(1245, 1140), (1218, 1140), (1221, 1160), (1218, 1172), (1196, 1180), (1209, 1228), (1200, 1272), (1196, 1290), (1200, 1313), (1214, 1326), (1245, 1326)])   # bare upper arms of the armless sheet: not part of the body
hy, hx = np.where(headA > 0.5); CHIN = hy.max()
v3 = sh['back_hair']; crown = (v3[..., :3].sum(axis=2) < 230) & (v3[..., 3] > 128); crown[900:] = False
crown = cv2.dilate(cv2.morphologyEx(crown.astype(np.uint8), cv2.MORPH_OPEN, np.ones((15, 15), np.uint8)), np.ones((9, 9), np.uint8)) > 0
zone = np.zeros((W, W), bool); zone[CHIN - 60:1330, 800:1360] = True
tsh = zone & (cv2.dilate(TORSO | STUB, np.ones((9, 9), np.uint8)) == 0) & (TS[..., 3] > 240) & (cv2.dilate((headA > 0.3).astype(np.uint8), np.ones((13, 13), np.uint8)) == 0) & (cv2.dilate((FH[..., 3] > 30).astype(np.uint8), np.ones((9, 9), np.uint8)) == 0)
colb = np.median(TS[..., :3][tsh & (TS[..., 2] > 150)], axis=0)
bh = v3.copy(); em = v3[..., 3] < 200
solid = (v3[..., 3] > 128).astype(np.uint8); L_ = np.maximum.accumulate(solid, axis=1); R_ = np.maximum.accumulate(solid[:, ::-1], axis=1)[:, ::-1]
inside = (L_ > 0) & (R_ > 0) & (cv2.erode((TS[..., 3] > 200).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0); inside[1420:] = False; inside[:, :700] = False; inside[:, 1430:] = False                                  # between the left and the right hair, down to the skirt
fill = inside & (v3[..., 3] < 254); f_ = cv2.GaussianBlur(cv2.dilate((fill | crown).astype(np.float32), np.ones((3, 3), np.uint8)), (0, 0), 1.2)[..., None]
FC = np.tile(colb.astype(np.float32), (W, W, 1)); rr = np.arange(1100, 1335)
lc = cv2.GaussianBlur(np.median(TS[1100:1335, 896:922, :3], axis=1).astype(np.float32)[:, None, :], (1, 41), 0, sigmaY=9).reshape(-1, 3); rc_ = cv2.GaussianBlur(np.median(TS[1100:1335, 1236:1256, :3], axis=1).astype(np.float32)[:, None, :], (1, 41), 0, sigmaY=9).reshape(-1, 3)
wx = np.clip((np.arange(W) - 985) / 165, 0, 1)[None, :, None]; band_ = lc[:, None, :] * (1 - wx) + rc_[:, None, :] * wx; wy = np.clip(np.minimum((rr - 1100) / 30, 1), 0, 1)[:, None, None]
FC[1100:1335] = FC[1100:1335] * (1 - wy) + band_ * wy; FC[1335:1420] = band_[-1]
bh[..., :3] = bh[..., :3] * (1 - f_) + FC * f_; bh[..., 3] = np.maximum(bh[..., 3], np.where(inside, 255, 0))
t_ = cv2.GaussianBlur((tsh & cv2.dilate(em.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)).astype(np.float32), (0, 0), 1.5)[..., None]; bh[..., :3] = bh[..., :3] * (1 - t_) + TS[..., :3] * t_
put('hair_back', bh); put('front_hair', FH); put('ahoge', sh['ahoge']); put('buns', sh['buns']); put('star', sh['star']); put('tail', sh['tail'])
# the cat_ears sheet kept the star hairpin on the right ear: mask it out (the star has its own layer on top)
ce = sh['cat_ears'].copy(); stm = cv2.GaussianBlur(cv2.dilate((sh['star'][..., 3] > 60).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 1.2)
ce[..., 3] *= 1 - stm
put('ear_l', only(ce, left)); put('ear_r', only(ce, 1 - left))

# ---------------------------------------------------------------- head: base, eyes, brows, mouths (as 大肥鱼)
HEADS = ['blank_skin', 'eyes_closed', 'sclera', 'mouth_closed', 'mouth_pout', 'mouth_surprised']
sheets = {'head_clean': HC, 'blank_skin': B}
for n in HEADS[1:]: sheets[n] = sheet(n)

WING = (headA <= 0.6) & (HC[..., 3] > 60) & (cv2.dilate((headA > 0.6).astype(np.uint8), np.ones((5, 5), np.uint8)) == 0)      # the outer lash tips reach past the bare head
WING = cv2.dilate(WING.astype(np.uint8), np.ones((11, 11), np.uint8)) > 0; WING[:700] = False; WING[1000:] = False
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
    scl[..., :3] = scl[..., :3] * (1 - sd_) + np.array([72, 34, 62], np.float32) * sd_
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
fz[880:925, 1040:1090] = 1; fz *= (1 - cv2.dilate((mo[..., 3] > 20).astype(np.float32), np.ones((25, 25), np.uint8))) * cv2.erode((headA > 0.9).astype(np.uint8), np.ones((41, 41), np.uint8)); fz = cv2.GaussianBlur(fz.astype(np.float32), (0, 0), 6)[..., None]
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
C_ = np.array([246, 118, 124], np.float32); eyeb = np.zeros((W, W), bool)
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
al_ = 1 - (1 - soft_) * (1 - stroke); o = np.zeros((W, W, 4), np.float32); CS = np.array([214, 78, 96], np.float32)
o[..., :3] = (CS * stroke[..., None] + C_ * (soft_ * (1 - stroke))[..., None]) / np.maximum(al_, 1e-3)[..., None]; o[..., 3] = al_ * 255; put('blush_strong', o)
S = sheet('fx_sweat'); qa_faces['fx_sweat'] = S
d = np.abs(S[..., :3] - HC[..., :3]).max(axis=2); sz = np.zeros((W, W), bool); sz[720:830, 770:850] = True; dm = (d > 16) & sz
lab2, st2, cc = comps(cv2.morphologyEx(dm.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) > 0, 60); keep = np.zeros((W, W), np.float32)
if cc: keep[lab2 == cc[0][1]] = 1
put('fx_sweat', only(S, grow(keep, 3, 0.7))); q_ = man['fx_sweat']; q_['x'] = round(q_['x'] - q_['w'] * 0.45, 2); q_['y'] = round(q_['y'] - q_['h'] * 0.45, 2); q_['w'] = round(q_['w'] * 1.7, 2); q_['h'] = round(q_['h'] * 1.7, 2)   # drawn very small: 1.7 times

# ---------------------------------------------------------------- torso (armless) in the published body's region + neck
old = json.load(open(OLD + 'manifest.json'))
def model_alpha(n):
    d = old[n]; im = Image.open(OLD + n + '.png').convert('RGBA'); x0, y0 = inv(d['x'], d['y']); w, h = round(d['w'] / A), round(d['h'] / A)
    a = np.asarray(im.resize((w, h), Image.LANCZOS))[..., 3].astype(np.float32) / 255
    out = np.zeros((W, W), np.float32); X0, Y0 = round(x0), round(y0); out[Y0:Y0 + h, X0:X0 + w] = a[:max(0, min(h, W - Y0)), :max(0, min(w, W - X0))]; return out
BS = sheet('body'); ba = (BS[..., 3] > 128).astype(np.uint8)           # the figure without hair and tail (with the idle arms)
dz = np.abs(cv2.GaussianBlur(BS[..., :3], (0, 0), 1.5) - cv2.GaussianBlur(TS[..., :3], (0, 0), 1.5)).max(axis=2) > 24
sl = cv2.dilate(cv2.morphologyEx((dz & (ba > 0)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)), np.ones((21, 21), np.uint8)); sl[1470:] = 0; sl[:1130] = 0; sl[:, :800] = 0; sl[:, 1440:] = 0
sl[1130:1330, 860:1330] = 1
oldb = cv2.dilate((model_alpha('body') > 0.4).astype(np.uint8), np.ones((13, 13), np.uint8)); low = np.zeros((W, W), bool); low[1540:] = True
region = np.where(sl > 0, TORSO, ba); off = lambda pts: [(x + 520, y + 1000) for x, y in pts]
LEG = {'l': poly(off([(371, 560), (541, 560), (538, 640), (532, 690), (524, 735), (521, 860), (519, 965), (380, 968), (340, 905), (314, 862), (328, 800), (360, 728), (392, 719), (395, 662), (368, 654)])),
       'r': poly(off([(552, 560), (700, 560), (697, 640), (691, 690), (687, 721), (718, 719), (724, 780), (738, 845), (727, 905), (708, 966), (570, 966), (572, 850), (566, 735), (563, 690), (556, 640)]))}
legz = cv2.dilate(LEG['l'] | LEG['r'], np.ones((5, 5), np.uint8)); region = np.where(low & (legz > 0), region & oldb, region); region[1700:, 840:1262] = 0; region[:1130] = np.maximum(ba[:1130], TORSO[:1130])
region[:1084, :1050] = 0; region[:1084, 1131:] = 0; region[1030:1090, 1057:1124] = 1; region[1084:1118, 1036:1144] = ba[1084:1118, 1036:1144]
region = cv2.GaussianBlur(region.astype(np.float32), (0, 0), 1.0) * (TS[..., 3] / 255)
nk = TS.copy(); nk[1082:1122, 1036:1144] = BS[1082:1122, 1036:1144]; nk[1000:1087, 1050:1130, :3] = BS[1088:1089, 1050:1130, :3]      # neck and collar from the body sheet, the neck going on up under the chin
put('body', only(nk, region))
# legs from the new body sheet (the published ones are a coarser drawing with light edges); above the hem they go on as plain skin
skm = cv2.erode((model_alpha('body') > 0.5).astype(np.uint8), np.ones((3, 3), np.uint8)); skm = cv2.dilate(skm, np.ones((9, 9), np.uint8)); skm[1720:] = 0
for sd, pm in LEG.items():
    L = BS.copy(); al = (pm > 0) & (BS[..., 3] > 128); xs_ = np.where(pm[1640] > 0)[0]
    for x_ in range(xs_.min(), xs_.max() + 1):
        col = np.where(skm[1500:1720, x_] > 0)[0]
        if not len(col): continue
        y_ = 1500 + col.max() + 5; L[1500:y_, x_, :3] = L[min(y_ + 2, W - 1), x_, :3]; al[1500:y_, x_] = True
    skin = np.array([250, 214, 208], np.float32); up_ = np.zeros((W, W), np.float32); up_[1500:1560] = 1
    a_ = cv2.GaussianBlur(al.astype(np.float32), (0, 0), 0.8) * np.where(np.arange(W)[:, None] < 1720, 1, BS[..., 3] / 255); L[..., 3] = a_ * 255; put('leg_' + sd, L)
# ---------------------------------------------------------------- arm layers: what differs from the armless torso
ARMS = ['idle', 'wave_a', 'wave_b', 'think', 'stretch_mid', 'cheer', 'phone', 'cheeks', 'peace', 'yawn', 'pat', 'salute', 'heart',
        'milk', 'notes', 'paws', 'shy', 'star']
face_zone = cv2.erode((headA > 0.5).astype(np.uint8), np.ones((25, 25), np.uint8)) > 0
MASTER = key(M)
def hair_like(a):
    c_ = cv2.GaussianBlur(a[..., :3], (0, 0), 1.2); r_, g_, b_ = c_[..., 0], c_[..., 1], c_[..., 2]
    return ((b_ > 160) & (b_ - r_ > 45) & (b_ - g_ > 40)) | ((b_ > 185) & (b_ - g_ > 68) & (r_ < 238))
TSHAIR = (hair_like(TS) & (region < 0.5)).astype(np.uint8); TSHAIR = cv2.morphologyEx(TSHAIR, cv2.MORPH_CLOSE, np.ones((13, 13), np.uint8)) * (region < 0.5)
STUB = STUB * (cv2.dilate((FH[..., 3] > 60).astype(np.uint8), np.ones((7, 7), np.uint8)) == 0)      # the side lock over the shoulder is hair, not arm
STUB[1130:1205, 1223:] = 0
qa_arms = {}; ONE = {'wave_a', 'wave_b', 'think', 'peace', 'yawn', 'salute'}
MIDB = inv(500, 0)[0]; IDLE = {}
import gc                                                    # 2048x2048 float layers: free the big ones the arms do not need (8 GB machine)
_keep = {'M', 'MASTER', 'TS', 'FH', 'headA', 'TORSO', 'STUB', 'FC', 'B', 'HC'}; _tail = open(__file__).read().split('for n in ARMS' + ':', 1)[1]
import re
for _n in [k for k, v in list(globals().items()) if (isinstance(v, np.ndarray) and v.nbytes > 1.5e7) or k == 'sheets']:
    if _n not in _keep and not re.search(r'\b' + re.escape(_n) + r'\b', _tail): del globals()[_n]
gc.collect()
for n in ARMS:
    Aa = MASTER if n == 'idle' else sheet('arms_' + n); qa_arms[n] = np.clip(Aa, 0, 255).astype(np.uint8)
    d = np.abs(cv2.GaussianBlur(Aa[..., :3], (0, 0), 1.5) - cv2.GaussianBlur(TS[..., :3], (0, 0), 1.5)).max(axis=2)
    da = np.abs(Aa[..., 3] - TS[..., 3]) / 255
    m = ((d > 30) & (Aa[..., 3] > 128)) | ((da > 0.5) & (Aa[..., 3] > 128))
    # the bare upper arms are not in the body layer: there, everything in the sheet that is not hair belongs to the arm
    hairish = hair_like(Aa)
    if n in ('star', 'phone', 'notes', 'milk'): hairish[1080:1340, 950:1230] = False      # the prop is purple too
    lo_ = (d > 11) & ~hairish & (Aa[..., 3] > 128); nl_, ll_ = cv2.connectedComponents((lo_ | m).astype(np.uint8), connectivity=4); keep_ = np.zeros(nl_, bool); keep_[np.unique(ll_[cv2.erode((m & ~hairish).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0])] = True; keep_[0] = False
    m = (m & ~hairish) | (keep_[ll_] & lo_)          # navy sleeve on the navy bow differs only a little: grow from the sure parts
    m = (m & (STUB == 0)) | ((STUB > 0) & ~hairish & (Aa[..., 3] > 128))
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    if n in ('wave_a', 'wave_b', 'salute', 'peace', 'cheer', 'stretch_mid', 'paws', 'pat'):      # small redraws of the bodice are not arms
        if n == 'pat': m[1090:1290, 988:1192] = 0
        else: m[1150:1500, 988:1192] = 0; m[1085:1150, 1036:1144] = 0
    if True:                                                    # thin leftovers of redrawn hair lines
        core = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11))); m = m & (cv2.dilate(core, np.ones((9, 9), np.uint8)) | (1 - TSHAIR))
    lab2, st2, cc = comps(m, 900); regs = []
    for area, i, cen in cc:
        reg = lab2 == i
        if reg[~face_zone].sum() < 0.25 * area and area < 9000: continue
        x, y, w, h = st2[i, :4]; regs.append(dict(reg=reg, side='l' if x + w < MIDB + 40 else 'r' if x > MIDB - 40 else 'both', top=y, bot=y + h))
    side = {sd: [r for r in regs if r['side'] == sd] for sd in 'lr'}; keepidle = None
    ext = {sd: (min(r['top'] for r in side[sd]), max(r['bot'] for r in side[sd])) if side[sd] else None for sd in 'lr'}
    if n == 'idle': IDLE = ext
    elif not any(r['side'] == 'both' for r in regs) and ext['l'] and ext['r'] and IDLE.get('l') and IDLE.get('r'):
        # One-arm actions: Flow let the other arm hang down in a long sleeve the master never shows, so the whole costume seemed
        # to change (user 2026-12-14 "挥手的时候，衣服明显变了"). The hanging arm is dropped; that side keeps the idle fist.
        hang = {sd: ext[sd][1] > IDLE[sd][1] + 70 and ext[sd][0] > IDLE[sd][0] - 40 for sd in 'lr'}
        up = {sd: ext[sd][0] < IDLE[sd][0] - 40 for sd in 'lr'}
        for sd, ot in (('l', 'r'), ('r', 'l')):
            if n not in ONE and hang[sd] and not hang[ot]: keepidle = sd; regs = [r for r in regs if r['side'] != sd]
    if n in ONE: keepidle = 'r'                     # one-arm actions: the other sleeve hangs in the sheet; that side keeps the idle fist
    keep = np.zeros((W, W), np.float32)
    for r in regs: keep[r['reg']] = 1
    if n in ONE: keep[:, 1085:] = 0
    keep = cv2.morphologyEx(keep, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    cs_, _ = cv2.findContours((keep > 0).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE); fill = np.zeros((W, W), np.uint8); cv2.drawContours(fill, cs_, -1, 1, -1)
    # Hands and props have closed dark outlines. Whatever lies outside them (bits of the sheet's own mouth, chin, skin and hair)
    # is flooded away from the outside; before, a second mouth showed above the phone (user 2026-12-21: "看盘的时候多了一个嘴巴").
    if n != 'star':
        big = cv2.dilate(fill, np.ones((5, 5), np.uint8)); lu = Aa[..., 0] * 0.3 + Aa[..., 1] * 0.59 + Aa[..., 2] * 0.11
        zn = np.zeros((W, W), bool); zn[:1112] = True; zn[:, :925] = True; zn[:, 1255:] = True
        free = ((lu > 138) | (Aa[..., 3] < 128) | (big == 0)); free = free & (zn | (big == 0))
        nf, lf = cv2.connectedComponents(free.astype(np.uint8), connectivity=4); out_ = lf == lf[5, 5]
        kept = (big > 0) & ~out_; core = cv2.morphologyEx(kept.astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))
        kept = kept & ((cv2.dilate(core, np.ones((7, 7), np.uint8)) > 0) | ~zn); fill = kept.astype(np.uint8)
        nk_, lk_, sk_, _ = cv2.connectedComponentsWithStats(fill, connectivity=8)
        for q in range(1, nk_):
            if sk_[q, 4] < 700: fill[lk_ == q] = 0
    if n not in ('cheeks', 'cheer', 'stretch_mid', 'notes'):    # the side lock hangs in front of her left shoulder: no torn bits of shoulder or hair over its edge
        bx_ = np.zeros((W, W), bool); bx_[1060:1200, 1165:1265] = True; fill[bx_ & (cv2.dilate((FH[..., 3] > 60).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0)] = 0
    mm = cv2.GaussianBlur(cv2.dilate(fill.astype(np.float32), np.ones((3, 3), np.uint8) if n != 'star' else np.ones((5, 5), np.uint8)), (0, 0), 0.8 if n != 'star' else 1.2)
    put('arms_' + n, only(Aa, mm)); man['arms_' + n]['idle'] = keepidle; log['arm ' + n + ' keeps idle ' + str(keepidle)] = (0, 0, 0)
    if n == 'idle':
        lm = np.zeros((W, W), np.float32); lm[:, :1091] = 1
        put('arms_idle_l', only(Aa, mm * lm)); put('arms_idle_r', only(Aa, mm * (1 - lm)))
for k in ['skirt_back']: man[k] = old[k]
json.dump(man, open(T + 'manifest.json', 'w'), indent=0)
print(json.dumps({k: [round(x, 1) for x in v] for k, v in log.items()}))
print('mapping A', round(A, 4), 'B', round(BX, 2), round(BY, 2), 'head', man['_head'], 'eyes', eyes, 'mouth', man['_mouth'])
# QA: rest composite vs the master
order = ['hair_back', 'tail', 'skirt_back', 'leg_l', 'leg_r', 'body', 'arms_idle', 'buns', 'ear_l', 'ear_r', 'head_base', 'sclera_l', 'sclera_r', 'iris_l', 'iris_r', 'lash_l', 'lash_r', 'brow_l', 'brow_r', 'mouth_open', 'front_hair', 'tip_l', 'tip_r', 'ahoge', 'star']
cv = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
for n in order:
    dd = man[n]; im = Image.open(T + n + '.png').convert('RGBA').resize((max(1, round(dd['w'])), max(1, round(dd['h']))), Image.LANCZOS)
    tmp = Image.new('RGBA', cv.size, (0, 0, 0, 0)); tmp.paste(im, (round(dd['x']), round(dd['y']))); cv = Image.alpha_composite(cv, tmp)
ref = Image.fromarray(np.clip(MASTER, 0, 255).astype(np.uint8), 'RGBA'); x0, y0 = BX, BY
ref2 = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0)); r2 = ref.resize((round(W * A), round(W * A)), Image.LANCZOS); ref2.paste(r2, (round(BX), round(BY)))
bg = Image.new('RGBA', (2048, 1024), (236, 240, 248, 255)); bg.alpha_composite(ref2, (0, 0)); bg.alpha_composite(cv, (1024, 0)); bg.convert('RGB').save('qa/rest_compare.jpg', quality=90)
os.makedirs('qa/faces', exist_ok=True)
for n, S2 in list(qa_faces.items()) + [('arms_' + k, v) for k, v in qa_arms.items()]:
    Image.fromarray(np.clip(S2[..., :3], 0, 255).astype(np.uint8)).resize((512, 512)).save(f'qa/faces/{n}.jpg', quality=80)
# Expression brows (angry, worried) are drawn over the fringe in the rig, or they could not be read; in the hair's own
# shadow colour so they look like part of the drawing. The resting brows stay as drawn, under the fringe, as in the master.
for n in ['brow_angry_l', 'brow_angry_r', 'brow_worried_l', 'brow_worried_r']:
    im = np.asarray(Image.open(T + n + '.png').convert('RGBA')).astype(np.float32)
    im[..., :3] = np.array([104, 88, 178], np.float32); Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(T + n + '.png')
