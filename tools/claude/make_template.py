"""Render the layered model at rest and build the references the pose sheets are drawn on.
usage: python3 make_template.py <character name> <character folder>        (serve the repository root on 127.0.0.1:8123 first)

The pose template is made from the model as the pet shows it (head straightened, eyes open, closed smile), not from
the drawing: then the image tool edits the template in place and every standing pose lands on the model.
Writes into <folder>/art_in/ref/:
  <name>_rest_rgba.png   the model at rest, transparent, 2 px per model unit
  <name>_rest.png        the same once on 1536x1024 flat green, 900 px tall: for face, costume and line detail
  template_2up.png       the figure twice at 760 px, body axis at x=384 and x=1152, soles at y=915
  template.json          the numbers the checker and the cutter need (scale, axis, sole, head band ratio)"""
import sys, os, io, json, base64, asyncio
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright
name, folder = sys.argv[1], sys.argv[2].rstrip('/'); ref = os.path.join(folder, 'art_in', 'ref'); os.makedirs(ref, exist_ok=True)
PX = 2.0; VIEW = (50, -40, 900, 990)                      # the rig's view rectangle in model units
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
        pg = await b.new_page(viewport=dict(width=1280, height=720))
        await pg.goto(f'http://127.0.0.1:8123/{os.path.basename(folder)}/harness.html?x=360'); await pg.wait_for_function('window.ready===true', timeout=20000)
        url = await pg.evaluate('''([w, h]) => { const c = cap.pet.canvas; c.width = w; c.height = h; cap.pet.resetSprings(); for (let i = 0; i < 3; i++) cap.raw({}); return c.toDataURL('image/png'); }''', [int(VIEW[2] * PX), int(VIEW[3] * PX)])
        await b.close(); return url
url = asyncio.run(main())
rest = Image.open(io.BytesIO(base64.b64decode(url.split(',', 1)[1]))).convert('RGBA'); rest.save(os.path.join(ref, name + '_rest_rgba.png'))
a = np.array(rest)[..., 3] > 128; ys, xs = np.where(a)
axis, sole = (500 - VIEW[0]) * PX, (905 - VIEW[1]) * PX   # where the body axis and the ground are in the render
top, bottom = ys.min(), ys.max(); height = sole - top
print(f'render: figure rows {top}..{bottom}, ground at {sole:.0f} (lowest pixel {bottom - sole:+.0f}), columns {xs.min()}..{xs.max()}, axis {axis:.0f}')
GREEN = (0, 177, 64)
def put(canvas, tall, cx, sole_y):
    k = tall / height; im = rest.resize((round(rest.width * k), round(rest.height * k)), Image.LANCZOS)
    canvas.alpha_composite(im, (round(cx - axis * k), round(sole_y - sole * k))); return k
one = Image.new('RGBA', (1536, 1024), GREEN + (255,)); put(one, 900, 768, 960); one.convert('RGB').save(os.path.join(ref, name + '_rest.png'))
two = Image.new('RGBA', (1536, 1024), GREEN + (255,)); k = put(two, 760, 384, 915); put(two, 760, 1152, 915); two.convert('RGB').save(os.path.join(ref, 'template_2up.png'))
# the checker's head-band ratio, measured on the template the way check_pose_sheet.py measures a figure
t = np.array(two.convert('RGB')).astype(np.float32); fg = (t[..., 1] - np.maximum(t[..., 0], t[..., 2])) >= 12; fg = ~fg; fg[:, 768:] = False
ys, xs = np.where(fg); y0, h = ys.min(), ys.max() - ys.min() + 1; band = fg[y0 + int(h * 0.2):y0 + int(h * 0.5)]; bx = np.where(band.any(0))[0]
info = dict(px_per_unit=round(k * PX, 5), axis=[384, 1152], sole=915, figure_height=int(h), figure_top=int(y0), lowest=int(ys.max()), columns=[int(xs.min()), int(xs.max())], head_band=round(float((bx.max() - bx.min()) / h), 3))
json.dump(info, open(os.path.join(ref, 'template.json'), 'w'), indent=1); print(info)
