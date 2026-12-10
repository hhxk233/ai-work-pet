"""Cut Gemini's (猫娘) layers for PetEngine from the approved front drawing and the layer plates.
usage: python3 cut_layers.py <art_in dir> <out tex dir> [debug dir]

Where each layer comes from
  head (blank face), eyes, open mouth   the approved drawing; only the skin under the eyes and mouth is from plate_blankface
  body                                  plate_body attempt02, whole (the head covers its neck stub; the two star pendants stay on it).
                                        Not attempt03: it added ruffle tiers, so the skirt came out wider and longer and hid the thighs and the garter.
  leg_l, leg_r                          plate_legs, one connected piece each, cut off under the skirt (their tops are feathered into green)
  tail                                  plate_tail (its root stops short; it is hidden behind the right leg and the skirt)
  skirt_back                            the drawing: the two violet sash ends that show under the skirt beside and between the legs
  hair_back                             plate_backhair, without the centre tips that would hang out under the skirt
  closed eyes, closed mouth             plate_face_parts, scaled to the drawing's face
The head is everything of the drawing above the rounded top of the back-hair plate (with a soft hand-over below it),
plus the face down to the chin, which hangs lower than that line. Ears, ahoge, buns and stars are all above it.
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
PL = {'body': 'plate_body_attempt02', 'hair': 'plate_backhair_attempt02', 'legs': 'plate_legs_attempt03', 'tail': 'plate_tail_attempt02', 'blank': 'plate_blankface_attempt01', 'parts': 'plate_face_parts_attempt03'}
CX, SOLE, S = 790.0, 952.0, 828.0 / 906.0             # drawing x of the body axis (neck and legs, not the bounding box: the tail is on one side), y of the soles, drawing px -> model units
FACE_BOX = (655, 930, 325, 522)                        # x0, x1, y0, y1 around eyes, mouth and chin
LEG_TOP = 662                                          # legs are cut here; the skirt covers it
UNDER = (640, 905, 792)                                # x0, x1, y: no back hair below y between x0 and x1 (it would hang out under the skirt)
can = key(os.path.join(src, 'gemini_canonical.png'))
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
hair = P['hair'].copy()
u = np.clip((yy - UNDER[2]) / 14.0, 0, 1) * np.clip((xx - UNDER[0]) / 14.0, 0, 1) * np.clip((UNDER[1] - xx) / 14.0, 0, 1)
hair[..., 3] *= 1 - u; emit('hair_back', hair)
# Both usable body plates redrew the ruffles with an extra tier, so the hem hangs 35-45 px lower than in the drawing
# and hides the thighs and the garter. Nothing covers the skirt's front in the drawing, so between the side panels
# (columns HEM[0]..HEM[1]) the skirt from y = HEM[2] down to its hem is taken from the drawing itself, and whatever
# the plate has below the drawing's hem is cut. The hem is found by the shadow it casts on the thighs, and elsewhere by the lowest ruffle pixel of the column.
HEM = (632, 938, 700, 806)
body = P['body'].copy(); cr = can[..., :3]; cols = (xx > HEM[0]) & (xx < HEM[1]); inb = cols & (yy > HEM[2]) & (yy < HEM[3])
cskin = (cr[..., 0] > 232) & (cr[..., 0] - cr[..., 2] > 12) & (cr[..., 0] - cr[..., 1] > 6)
light = (cr.min(2) > 120) & (cr.max(2) - cr.min(2) < 75) & (cr[..., 2] >= cr[..., 0] - 6) & ~cskin & (can[..., 3] > 128)   # ruffle, lit or in shade; the sash, garter and tail are darker or more saturated
light = cv2.morphologyEx((light & inb).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
n, lab, st, cen = cv2.connectedComponentsWithStats(dil(light, 7).astype(np.uint8), connectivity=8)
ruf = np.zeros((H, W), bool)
for q in range(1, n):                                           # ruffle tiers (bridged across their outlines) hang from the skirt; boot stars and highlights do not
    if st[q, cv2.CC_STAT_TOP] <= HEM[2] + 40 and st[q, cv2.CC_STAT_AREA] > 300: ruf |= (lab == q) & light
hem = np.full(W, np.nan, np.float32)
for x in range(HEM[0], HEM[1] + 1):
    col = np.where(ruf[:, x])[0]
    if len(col): hem[x] = col.max()
ok = np.where(~np.isnan(hem))[0]; hem = np.interp(np.arange(W), ok, hem[ok]).astype(np.float32) + 3      # + its outline
# Over the thighs the ruffle's white and the skin are nearly the same colour, so the hem is found by the deep pink
# shadow the skirt casts on the thigh right under it: the hem ends one pixel above the first shadow pixel.
shadow = (cr[..., 0] > 235) & (cr[..., 1] < 200) & (cr[..., 2] < 200) & (cr[..., 0] - cr[..., 1] > 45) & cols & (yy > HEM[2] + 30) & (yy < 800) & (xx > 686) & (xx < 892)
shadow = cv2.morphologyEx(shadow.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
for x in range(HEM[0], HEM[1] + 1):
    col = np.where(shadow[:, x])[0]
    if len(col) >= 3: hem[x] = col.min() - 1
hem = cv2.medianBlur(hem[None, :], 5)[0]
fromcan = cols & (yy <= hem[None, :]) & (can[..., 3] > 128)
wgt = (np.clip((yy - HEM[2]) / 12.0, 0, 1) * fromcan)[..., None]
body[..., :3] = body[..., :3] * (1 - wgt) + cr * wgt
body[..., 3] = np.where(cols & (yy > HEM[2] + 12), np.where(fromcan, can[..., 3], 0), body[..., 3])
keepb = fromcan & (yy > HEM[2])
if dbg: Image.fromarray((keepb * 255).astype(np.uint8)).save(os.path.join(dbg, '_hem.png'))
emit('body', body); emit('tail', P['tail'])
lg = P['legs']; n, leglab, st, cen = cv2.connectedComponentsWithStats((lg[..., 3] > 128).astype(np.uint8), connectivity=8)
two = sorted(sorted(range(1, n), key=lambda q: -st[q, cv2.CC_STAT_AREA])[:2], key=lambda q: cen[q][0])
# the sash ends under the skirt: violet pixels of the drawing below the hem that are neither leg, body nor tail
cr = can[..., :3]; viol = (cr[..., 2] > cr[..., 0] + 20) & (cr[..., 2] > cr[..., 1] + 20) & (can[..., 3] > 128)
other = dil((lg[..., 3] > 60) | (body[..., 3] > 60) | (P['tail'][..., 3] > 60), 5)
sb_m = viol & ~other & (yy > 772) & (yy < 870) & (((xx > 612) & (xx < 716)) | ((xx > 764) & (xx < 818)))
sb_m = cv2.morphologyEx(sb_m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
n, lab, st, cen = cv2.connectedComponentsWithStats(sb_m, connectivity=8)
keep = np.zeros((H, W), bool)
for q in range(1, n):
    if st[q, cv2.CC_STAT_AREA] > 250: keep |= lab == q
# take each piece whole: outline included, and up under the hem so the skirt always covers where it starts
cand = (can[..., 3] > 128) & ~dil(lg[..., 3] > 128, 3) & ~dil(P['tail'][..., 3] > 128, 3) & (yy > 764) & (yy < 870) & (((xx > 606) & (xx < 716)) | ((xx > 764) & (xx < 818)))
cand &= dil(viol, 9)
n, lab, st, cen = cv2.connectedComponentsWithStats(cand.astype(np.uint8), connectivity=8)
grow = np.zeros((H, W), bool)
for q in range(1, n):
    if (keep & (lab == q)).any(): grow |= lab == q
sb = can.copy(); sb[..., 3] *= blur(grow, 0.8); emit('skirt_back', sb)
# The plate drew the thighs longer than the drawing, with the garter half-way up where the skirt hides it. Below the
# hem, put the drawing's own legs (skin, garter and its bow) back over the plate's; the boots were already in register.
vis = (can[..., 3] > 128) & ~dil(body[..., 3] > 100, 3) & ~keepb & ~grow & ~dil(P['tail'][..., 3] > 128, 5) & (yy > 736) & (yy < 852) & (xx > 686) & (xx < 892)
vis = cv2.morphologyEx(vis.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
va = blur(vis, 1.0)[..., None]
lg = lg.copy(); lg[..., :3] = lg[..., :3] * (1 - va) + can[..., :3] * va
zone = (np.clip((yy - 700) / 4.0, 0, 1) * np.clip((838 - yy) / 8.0, 0, 1))          # in the stretch that shows, only the drawing's legs: the plate's are a different width and would leave a second outline
lg[..., 3] = lg[..., 3] * (1 - zone) + va[..., 0] * 255 * zone      # (filled in again below, once the thighs are carried up)
# Under the hem the drawing has no leg, so carry each column of the thigh straight up into the skirt (in the colour of
# the shadow at its top): when she bobs, the hem lifts a few pixels and must not open a gap above the thigh.
skinv = vis & (cr[..., 0] > 225) & (cr[..., 0] - cr[..., 2] > 10)
for x in range(686, 892):
    col = np.where(skinv[736:800, x])[0]
    if len(col) < 6: continue
    y0 = 736 + int(col.min())
    lg[706:y0 + 1, x, :3] = can[min(y0 + 2, H - 1), x, :3]; lg[706:y0 + 1, x, 3] = 255; vis[706:y0 + 1, x] = True
lab2 = np.where(xx < 795, 1, 2)                                   # which leg a restored pixel belongs to
for name, q, side_id in (('leg_l', two[0], 1), ('leg_r', two[1], 2)):
    m = np.maximum(blur(dil(leglab == q, 5), 0.8) * 1.4, (vis & (lab2 == side_id)).astype(np.float32)); r = lg.copy(); r[..., 3] *= np.clip(m, 0, 1) * np.clip((yy - LEG_TOP) / 6.0, 0, 1); emit(name, r)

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
# the face: the largest skin patch in the face box, closed over lashes and strands, grown a little so the chin outline comes along
sk = (crgb[..., 0] > 232) & (crgb[..., 0] - crgb[..., 2] > 14) & (crgb[..., 0] - crgb[..., 1] > 8) & cfg
sk &= (yy < FACE_BOX[3] - 4) & (yy > FACE_BOX[2]) & (xx > FACE_BOX[0] - 20) & (xx < FACE_BOX[1] + 20)
sk = cv2.morphologyEx(sk.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
n, lab, st, cen = cv2.connectedComponentsWithStats(sk, connectivity=8)
skin = np.zeros((H, W), np.uint8)
for q in range(1, n):
    if st[q, cv2.CC_STAT_AREA] > 500: skin |= (lab == q).astype(np.uint8)
face = np.zeros((H, W), np.uint8); cv2.fillConvexPoly(face, cv2.convexHull(cv2.findNonZero(skin)), 1)      # her eyes are wide: take the hull, not a closing
faceD = dil(face > 0, 9)
faceD = (face > 0) | (faceD & (crgb.max(2) < 150))      # the ring around the skin keeps only the dark chin outline (PLAYBOOK rule 7)
# Her back-hair plate starts high, so beside the cheeks the head would end at the face's own edge and slice the
# cheek locks. Let the head keep a soft margin of hair at the sides of the face, but stay tight under the chin.
chin = float(np.where(face > 0)[0].max())
wide = blur(dil(face > 0, 45), 12) * np.clip((chin - 34 - yy) / 30.0, 0, 1)
hmask = np.maximum(np.maximum(side, blur(faceD, 1.0)), wide)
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
