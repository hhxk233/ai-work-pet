"""Browser build of one pet: copy the scripts and convert textures to WebP at one pixel per model unit.
usage: python3 tools/build_web.py <name>          (run from the repository root; writes web/characters/<name>/)
Layers at quality 92, pose sprites at 90, the same settings as the DeepSeek and GPT web builds."""
import os, sys, json, shutil
from PIL import Image
name = sys.argv[1]; src, out = f'characters/{name}', f'web/characters/{name}'
shutil.rmtree(out, ignore_errors=True); os.makedirs(out + '/tex/poses')
for f in sorted(os.listdir(src)):                      # every script of the character (DeepSeek NB3 also has motions_base.js and face.js)
    if f.endswith('.js'): shutil.copy(f'{src}/{f}', f'{out}/{f}')
man = json.load(open(f'{src}/tex/manifest.json')); json.dump(man, open(f'{out}/tex/manifest.json', 'w'), indent=1)
layers = 0
for n, m in man.items():
    if n.startswith('_'): continue
    im = Image.open(f'{src}/tex/{n}.png').convert('RGBA').resize((max(1, round(m['w'])), max(1, round(m['h']))), Image.LANCZOS)
    im.save(f'{out}/tex/{n}.webp', quality=92, method=6); layers += 1
poses = json.load(open(f'{src}/tex/poses/poses.json')); json.dump(poses, open(f'{out}/tex/poses/poses.json', 'w'), indent=1)
for n, p in poses.items():
    im = Image.open(f'{src}/tex/poses/{n}.png').convert('RGBA').resize((round(p['w']), round(p['h'])), Image.LANCZOS)
    im.save(f'{out}/tex/poses/{n}.webp', quality=90, method=6)
tot = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(out) for f in fs)
print(f'{out}: {layers} layers, {len(poses)} poses, {tot / 1e6:.1f} MB')
