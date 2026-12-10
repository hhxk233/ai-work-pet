"""Cut two-figure pose sheets (flat green, drawn on art_in/ref/template_2up.png) into pose sprites for the Claude pet.
usage: python3 cut_poses.py <sheets dir> <out poses dir>          (rewrites <out>/poses.json)

The template is the model at rest, so a standing figure that was edited in place keeps the template's place and
nothing is measured per sprite (the pilot sheets sat within 1 px of it). The scale, axes and ground come from
art_in/ref/template.json (written by make_template.py).
Figures that could not be drawn in place are marked 'free': their lowest point is put on the ground; a sitting
figure's head is put over the body axis (the middle of the top 30% of the figure, as on the template), a lying
figure is centred on the axis.
A sheet is looked up as <name>.png; register it below with the two pose names and their kind (stand, sit, lie)."""
import sys, os, json
import numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from keylib import key
src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
TJ = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art_in', 'ref', 'template.json')))
K = 1.0 / TJ['px_per_unit']                    # sheet px -> model units
AXIS, SOLE, GROUND, TALL = TJ['axis'], float(TJ['sole']), TJ['lowest'], TJ['figure_height']
SHEETS = {
    'wave': [('wave0', 'stand'), ('wave1', 'stand')], 'tea': [('tea0', 'stand'), ('tea1', 'stand')],
    'book_a': [('book0', 'stand'), ('book1', 'stand')],
    'sleep': [('sleep0', 'sit', 'free'), ('sleep1', 'lie', 'free')],
    'book_b': [('book2', 'stand'), ('book3', 'stand')], 'think': [('think0', 'stand'), ('think1', 'stand')],
    'stretch': [('stretch0', 'stand'), ('stretch1', 'stand')], 'smug': [('smug0', 'stand'), ('smug1', 'stand')],
    'sigh': [('sigh0', 'stand'), ('sigh1', 'stand')], 'whale': [('whale0', 'stand'), ('whale1', 'stand')],
    'fix': [('fix0', 'sit', 'free'), ('fix1', 'sit', 'free')],
    'laptop_a': [('laptop0', 'stand'), ('laptop1', 'sit', 'free')], 'laptop_b': [('laptop2', 'sit', 'free'), ('laptop3', 'sit', 'free')],
    'laptop_open': [('laptop_o0', 'sit', 'free'), ('laptop_o1', 'sit', 'free')],
    'jump': [('jump0', 'stand', 'free'), ('jump1', 'stand', 'free')],
}
def head_mid(mask, x0, y0, w):
    """Middle of the silhouette's columns over the top 30% of a standing figure's height: the head with its hair."""
    rows = mask[y0:y0 + int(TALL * 0.30)]; cols = np.where(rows.any(0))[0]; return (cols.min() + cols.max()) / 2
tpl = key(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art_in', 'ref', 'template_2up.png'))[..., 3] > 128
tm = tpl.copy(); tm[:, 768:] = False; ys, xs = np.where(tm); HEAD_OFF = head_mid(tm, xs.min(), ys.min(), 0) - AXIS[0]
poses = {}
for sheet, figs in SHEETS.items():
    p = os.path.join(src, sheet + '.png')
    if not os.path.exists(p): print('missing', p); continue
    im = key(p); a = im[..., 3]; H, W = a.shape
    n, lab, st, cen = cv2.connectedComponentsWithStats((a > 128).astype(np.uint8), connectivity=8)
    for i, fig in enumerate(figs):
        name, kind, free = fig[0], fig[1], len(fig) > 2
        if name == '-': continue
        cand = [q for q in range(1, n) if (cen[q][0] < W / 2) == (i == 0)]
        q = max(cand, key=lambda q: st[q, cv2.CC_STAT_AREA]); fm = lab == q
        m = cv2.dilate(fm.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        x0, y0, w, h = st[q, 0], st[q, 1], st[q, 2], st[q, 3]
        dx = dy = 0.0
        if free:
            dy = GROUND - (y0 + h - 1)
            dx = (AXIS[i] - (x0 + w / 2)) if kind == 'lie' else (AXIS[i] + HEAD_OFF - head_mid(fm, x0, y0, w))
        x0, y0, x1, y1 = max(x0 - 3, 0), max(y0 - 3, 0), min(x0 + w + 3, W), min(y0 + h + 3, H)
        crop = im[y0:y1, x0:x1].copy(); crop[..., 3] *= m[y0:y1, x0:x1]
        rgb = crop[..., :3].astype(np.uint8); al = crop[..., 3]; hole = (al < 8).astype(np.uint8)       # bleed colour under the edge
        f = cv2.inpaint(rgb, hole, 3, cv2.INPAINT_NS); near = cv2.dilate((al >= 8).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
        rgb[(hole > 0) & near] = f[(hole > 0) & near]
        Image.fromarray(np.dstack([rgb, np.clip(al, 0, 255).astype(np.uint8)]), 'RGBA').save(os.path.join(out, name + '.png'), optimize=True)
        poses[name] = dict(x=round(float((x0 + dx - AXIS[i]) * K + 500), 2), y=round(float((y0 + dy - SOLE) * K + 905), 2), w=round(float((x1 - x0) * K), 2), h=round(float((y1 - y0) * K), 2), kind=kind)
        hw = np.where(fm[st[q, 1]:st[q, 1] + int(TALL * 0.30)].any(0))[0]
        print(name, poses[name], 'top-30%% width %d' % (hw.max() - hw.min()), ('moved %+.1f, %+.1f px' % (dx, dy)) if free else '')
json.dump(poses, open(os.path.join(out, 'poses.json'), 'w'), indent=1)
