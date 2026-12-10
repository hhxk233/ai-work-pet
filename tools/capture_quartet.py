"""Films demo_quartet.html (the four-pet showcase). The page owns the whole timeline; this only steps it and takes pictures.
usage: capture_quartet.py <outdir> [--range=f0,f1] [--stills=t1,t2,...] [--fps=30] [--dsf=1.5]
Serve the repo root first:  python3 -m http.server 8123 --bind 127.0.0.1
Frames are JPEG (quality 92) named f00000.jpg ...; --stills writes PNGs at the given times instead."""
import sys, asyncio, os, time
from playwright.async_api import async_playwright
out = sys.argv[1]; fps = 30; dsf = 1.5; rng = None; stills = None
for a in sys.argv[2:]:
    if a.startswith('--range='): rng = [int(q) for q in a[8:].split(',')]
    if a.startswith('--stills='): stills = [float(v) for v in a[9:].split(',')]
    if a.startswith('--fps='): fps = int(a[6:])
    if a.startswith('--dsf='): dsf = float(a[6:])
os.makedirs(out, exist_ok=True)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'])
        pg = await b.new_page(viewport=dict(width=1280, height=720), device_scale_factor=dsf)
        pg.on('console', lambda m: print('console:', m.text) if m.type == 'error' else None)
        await pg.goto('http://127.0.0.1:8123/demo_quartet.html')
        try: await pg.wait_for_function('window.ready===true', timeout=40000)
        except Exception: print('not ready', await pg.evaluate('window.err||document.title')); raise
        end = await pg.evaluate('TIMELINE.END'); n = int(round(end * fps)); si = 0; t0 = time.time()
        last = rng[1] if rng else n - 1
        if stills: last = min(n - 1, int(max(stills) * fps) + 1)
        for f in range(last + 1):
            t = f / fps
            if stills is not None:
                want = si < len(stills) and t >= stills[si] - 1e-6
                if f > 0: await pg.evaluate('([dt,d])=>cap.step(dt,d)', [1 / fps, want])
                if want: await pg.screenshot(path=f'{out}/s{si:02d}_{stills[si]:05.1f}.png'); si += 1
                continue
            shoot = rng is None or rng[0] <= f <= rng[1]
            if f > 0: await pg.evaluate('([dt,d])=>cap.step(dt,d)', [1 / fps, shoot])   # frame 0 is the page as loaded (the cover)
            if shoot: await pg.screenshot(path=f'{out}/f{f:05d}.jpg', type='jpeg', quality=92)
        print('done', out, rng, round(time.time() - t0, 1), 's'); await b.close()
asyncio.run(main())
