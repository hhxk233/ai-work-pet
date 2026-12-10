"""Cut Claude's (花花娘) layers for PetEngine from the approved front drawing and the layer plates.
usage: python3 cut_layers.py <art_in dir> <out tex dir> [debug dir]

Where each layer comes from
  head (blank face), eyes, open mouth   the approved drawing; only the skin under the eyes and mouth is from plate_blankface
  body                                  plate_body, whole (the head covers its neck stub)
  leg_l, leg_r                          plate_legs, one connected piece each
  hair_back                             plate_backhair, whole
  closed eyes, closed mouth             plate_face_parts, scaled to the drawing's face
The head is everything of the drawing above the rounded top of the back-hair plate (with a soft hand-over below it),
plus the face down to the chin and the earring, which hang lower than that line.
Textures keep the drawing's resolution; tex/manifest.json places them in the 1024-unit model space
(model = (drawing - (CX, SOLE)) * S + (500, 905))."""
import sys, os, json
import numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from keylib import key, save, on

src, out = sys.argv[1], sys.argv[2]; dbg = sys.argv[3] if len(sys.argv) > 3 else None
os.makedirs(out, exist_ok=True)
if dbg: os.makedirs(dbg, exist_ok=True)
PL = {'body': 'plate_body_attempt02', 'hair': 'plate_backhair_attempt02', 'legs': 'plate_legs_attempt03', 'blank': 'plate_blankface_attempt01', 'parts': 'plate_face_parts_attempt03'}
CX, SOLE, S = 764.0, 951.0, 828.0 / 891.0             # drawing x of the body axis, y of the soles, drawing px -> model units
FACE_SEED = (770, 400)                                 # a skin pixel (x, y) on the chin side of the face
FACE_BOX = (640, 905, 235, 478)                        # x0, x1, y0, y1 around eyes, mouth and chin
EARRING = (896, 938, 362, 460)                         # hangs below the hand-over line
can = key(os.path.join(src, 'claude_canonical.png'))
pdir = os.path.join(src, 'drafts', 'layers')
P = {k: key(os.path.join(pdir, v + '.png')) for k, v in PL.items()}
H, W = can.shape[:2]; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
man = {}
def blur(m, s): return cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)
def dil(m, k): return cv2.dilate(m.astype(np.uint8), np.ones((k, k), np.uint8)) > 0
def close(m, k): return cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((k, k), np.uint8)) > 0
def fill(m):
    f = m.astype(np.uint8).copy(); h2 = np.zeros((m.shape[0] + 2, m.shape[1] + 2), np.uint8); cv2.floodFill(f, h2, (0, 0), 1); return m | (f == 0)
def bleed(rgba):
    """Push colour into transparent texels next to opaque ones, so warped edges never pick up a dark fringe."""
    rgb = rgba[..., :3].astype(np.uint8).copy(); al = rgba[..., 3]; hole = (al < 8).astype(np.uint8)
    if hole.any() and hole.mean() < 0.97:
        f = cv2.inpaint(rgb, hole, 3, cv2.INPAINT_NS); near = dil(al >= 8, 9); rgb[(hole > 0) & near] = f[(hole > 0) & near]
    return np.dstack([rgb, np.clip(al, 0, 255).astype(np.uint8)])
def emit(name, rgba, pad=3):
    a = rgba[..., 3]; ys, xs = np.where(a > 4)
    x0, x1, y0, y1 = max(xs.min() - pad, 0), min(xs.max() + pad + 1, W), max(ys.min() - pad, 0), min(ys.max() + pad + 1, H)
    Image.fromarray(bleed(rgba[y0:y1, x0:x1]), 'RGBA').save(os.path.join(out, name + '.png'), optimize=True)
    man[name] = dict(x=round((x0 - CX) * S + 500, 2), y=round((y0 - SOLE) * S + 905, 2), w=round((x1 - x0) * S, 2), h=round((y1 - y0) * S, 2))
    if dbg: on(rgba, (120, 150, 190)).save(os.path.join(dbg, name + '.jpg'), quality=88)
    return rgba

# ---------------------------------------------------------------- hair behind, body, legs
hair = P['hair']; emit('hair_back', hair)
emit('body', P['body'])
lg = P['legs']; n, lab, st, cen = cv2.connectedComponentsWithStats((lg[..., 3] > 128).astype(np.uint8), connectivity=8)
two = sorted(sorted(range(1, n), key=lambda q: -st[q, cv2.CC_STAT_AREA])[:2], key=lambda q: cen[q][0])
for name, q in (('leg_l', two[0]), ('leg_r', two[1])):
    m = blur(dil(lab == q, 5), 0.8); r = lg.copy(); r[..., 3] *= np.clip(m * 1.4, 0, 1); emit(name, r)

# ---------------------------------------------------------------- head
crgb = can[..., :3]; cfg = can[..., 3] > 128
# the hand-over line: the top edge of the back-hair plate, column by column, smoothed
hm = hair[..., 3] > 128; top = np.full(W, 1e4, np.float32)
for x in range(W):
    col = np.where(hm[:, x])[0]
    if len(col): top[x] = col[0]
xs = np.where(top < 1e4)[0]; x0h, x1h = xs.min(), xs.max()
top[:x0h] = top[x0h]; top[x1h + 1:] = top[x1h]
top = cv2.GaussianBlur(top[None, :], (0, 0), 6)[0]
t = np.clip((top[None, :] + 52 - yy) / 40.0, 0, 1); side = t * t * (3 - 2 * t)              # 1 above the line, 0 from 52 px below it
# the face: the skin patch around the seed, closed over lashes and strands, grown a little so the chin outline comes along
sk = (crgb[..., 0] > 232) & (crgb[..., 0] - crgb[..., 2] > 14) & (crgb[..., 0] - crgb[..., 1] > 8) & cfg
sk &= (yy < FACE_BOX[3] + 4) & (xx > FACE_BOX[0] - 20) & (xx < FACE_BOX[1] + 20)
sk = cv2.morphologyEx(sk.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
n, lab, st, cen = cv2.connectedComponentsWithStats(sk, connectivity=8)
face = fill(close(lab == lab[FACE_SEED[1], FACE_SEED[0]], 31)); faceD = dil(face, 9)
faceD = face | (faceD & (crgb.max(2) < 150))      # the ring around the skin keeps only the dark chin outline: light collar frill under the chin stays on the body (PLAYBOOK rule 7)
ear = blur((xx > EARRING[0]) & (xx < EARRING[1]) & (yy > EARRING[2]) & (yy < EARRING[3]), 2)
hmask = np.maximum(np.maximum(side, blur(faceD, 1.0)), ear)
# The head layer fades out over 40 px below the hand-over line and counts on the back hair underneath. The plate's hair
# has gaps between strands there that the drawing does not have, and the background showed through them (a pale wedge
# beside the ribbon on Claude). So in a band below the line the head layer stays opaque wherever the back hair is not.
hole = 1 - np.clip(blur(hair[..., 3] / 255.0, 1.2), 0, 1)
hmask = np.maximum(hmask, np.clip(hole * 1.5, 0, 1) * np.clip((top[None, :] + 120 - yy) / 30.0, 0, 1))
if dbg: Image.fromarray((np.clip(hmask, 0, 1) * 255).astype(np.uint8)).save(os.path.join(dbg, '_headmask.png'))
# blank face: skin from the plate where the eyes and mouth are
bl = P['blank']; d = np.abs(bl[..., :3] - crgb).max(2)
feat = (d > 22) & (xx > FACE_BOX[0]) & (xx < FACE_BOX[1]) & (yy > FACE_BOX[2]) & (yy < FACE_BOX[3])
feat = cv2.morphologyEx(feat.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
n, lab, st, cen = cv2.connectedComponentsWithStats(feat, connectivity=8)
keep = np.zeros((H, W), bool)
for q in range(1, n):
    if st[q, cv2.CC_STAT_AREA] > 500: keep |= lab == q
hull = np.zeros((H, W), np.uint8)
n, lab, st, cen = cv2.connectedComponentsWithStats(close(keep, 27).astype(np.uint8), connectivity=8)
for q in range(1, n):                                           # an eye is taken whole: the convex outline of what changed
    pts = cv2.findNonZero((lab == q).astype(np.uint8)); cv2.fillConvexPoly(hull, cv2.convexHull(pts), 1)
region = dil(hull > 0, 11)
if dbg: Image.fromarray((region * 255).astype(np.uint8)).save(os.path.join(dbg, '_feat.png'))
n, lab, st, cen = cv2.connectedComponentsWithStats(region.astype(np.uint8), connectivity=8)
parts = sorted(range(1, n), key=lambda q: -st[q, cv2.CC_STAT_AREA])[:3]
mouth_i = max(parts, key=lambda q: cen[q][1]); eyes = sorted([q for q in parts if q != mouth_i], key=lambda q: cen[q][0])
fm = blur(region, 2.0)[..., None]
head = can.copy(); head[..., :3] = crgb * (1 - fm) + bl[..., :3] * fm; head[..., 3] *= np.clip(hmask, 0, 1)
emit('head', head)
info = {}
for name, q in (('eye_l', eyes[0]), ('eye_r', eyes[1]), ('mouth_open', mouth_i)):
    m = lab == q; dd = np.abs(head[..., :3] - crgb).max(2)
    a = np.clip((blur(dil((dd > 14) & m, 3), 1.0) * 1.6), 0, 1) * blur(m, 1.0)
    e = can.copy(); e[..., 3] = a * 255; emit(name, e)
    ys, xs = np.where((dd > 30) & m)
    info[name] = dict(cx=float(xs.mean()), cy=float(ys.mean()), x0=int(xs.min()), x1=int(xs.max()), y0=int(ys.min()), y1=int(ys.max()))
# closed eyes and closed mouth from the parts plate, scaled so a closed eye is as wide as the open one
pp = P['parts']; pa = pp[..., 3] > 128
n, lab, st, cen = cv2.connectedComponentsWithStats(dil(pa, 5).astype(np.uint8), connectivity=8)
trio = sorted(range(1, n), key=lambda q: -st[q, cv2.CC_STAT_AREA])[:3]
pm = max(trio, key=lambda q: cen[q][1]); pe = sorted([q for q in trio if q != pm], key=lambda q: cen[q][0])
# The face in the drawing leans (the line through the two eyes is not level), and the parts plate draws its closed eyes
# and mouth level. Turn each part by the face's own lean, or a closed mouth sits crooked on the face (the user saw it on Gemini).
TILT = float(np.degrees(np.arctan2(info['eye_r']['cy'] - info['eye_l']['cy'], info['eye_r']['cx'] - info['eye_l']['cx'])))   # negative: viewer-right eye higher
def place(q, cx, cy, width, name):
    x, y, w, h = st[q, 0], st[q, 1], st[q, 2], st[q, 3]; crop = pp[y - 6:y + h + 6, x - 6:x + w + 6].copy()
    crop[..., 3] *= dil(lab[y - 6:y + h + 6, x - 6:x + w + 6] == q, 5)
    k = width / w; nw, nh = max(2, round(crop.shape[1] * k)), max(2, round(crop.shape[0] * k))
    pmul = crop.copy(); pmul[..., :3] *= crop[..., 3:4] / 255                     # premultiply before resampling
    r = cv2.resize(pmul, (nw, nh), interpolation=cv2.INTER_AREA)
    pad = int(np.ceil(max(nw, nh) * 0.25)) + 2; r = cv2.copyMakeBorder(r, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0)); nh, nw = r.shape[:2]
    r = cv2.warpAffine(r, cv2.getRotationMatrix2D((nw / 2, nh / 2), -TILT, 1.0), (nw, nh), flags=cv2.INTER_CUBIC, borderValue=(0, 0, 0, 0))
    r = np.clip(r, 0, 255); al = r[..., 3:4]; r[..., :3] = r[..., :3] / np.maximum(al / 255, 1e-3)
    full = np.zeros_like(can); X, Y = int(round(cx - nw / 2)), int(round(cy - nh / 2)); full[Y:Y + nh, X:X + nw] = r
    emit(name, full, pad=2)
for name, q, e in (('eye_l_closed', pe[0], 'eye_l'), ('eye_r_closed', pe[1], 'eye_r')):
    i = info[e]; place(q, (i['x0'] + i['x1']) / 2, i['y0'] + (i['y1'] - i['y0']) * 0.60, (i['x1'] - i['x0']) * 0.98, name)
i = info['mouth_open']; place(pm, i['cx'], i['y0'] + (i['y1'] - i['y0']) * 0.42, (i['x1'] - i['x0']) * 0.62, 'mouth_smile')
man['_tilt'] = round(TILT, 2)
man['_face'] = {k: {q: round((v[q] - (CX if q in ('cx', 'x0', 'x1') else SOLE)) * S + (500 if q in ('cx', 'x0', 'x1') else 905), 1) for q in v} for k, v in info.items()}
man['_line'] = [[round((x - CX) * S + 500, 1), round((float(top[x]) - SOLE) * S + 905, 1)] for x in range(int(x0h), int(x1h) + 1, 40)]   # the hand-over line, for the rig
json.dump(man, open(os.path.join(out, 'manifest.json'), 'w'), indent=1)
print(json.dumps({k: v for k, v in man.items() if k.startswith('_')}))
