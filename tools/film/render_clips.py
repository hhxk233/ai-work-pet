"""Record every action as transparent WebP frames: t/<pet>/<act>/0000.webp. Serve the repository on 127.0.0.1:8123 first.
usage: render_clips.py deepseek gpt claude gemini"""
import asyncio,time,base64,sys,os
from playwright.async_api import async_playwright
ACTS=dict(deepseek=['rice','phone','typing','tea','whale','wave','happy','idle','walk'],gpt=['cookie','pout','laptop','phone','pillow','wave','happy','idle','walk'],
 claude=['fix','smug','tea','phone','book','laptop','wave','happy','idle','walk'],gemini=['paws','screen','phone','milk','star','twinkle','wave','happy','idle','walk'])
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
        for k in sys.argv[1:]:
            g=await b.new_page(viewport=dict(width=900,height=990)); await g.goto('http://127.0.0.1:8123/pet_track.html?pet='+k); await g.wait_for_function('window.ready',timeout=90000)
            for act in ACTS[k]:
                d=f't/{k}/{act}'; os.makedirs(d,exist_ok=True); 
                await g.evaluate("a=>{const D=app.director; D.halt&&D.halt(); D.stop(); for(let i=0;i<75;i++) step(1/30); if(a=='walk') D.walk(1); else if(a!='idle') D.play(a);}",act)
                dur=6 if act=='idle' else 3.2 if act=='walk' else await g.evaluate("a=>durs[a]",act)
                t=time.time(); n=int(dur*30)
                for i in range(n):
                    s=await g.evaluate("step(1/30,true);document.getElementById('c').toDataURL('image/webp',.94)"); open(f'{d}/{i:04d}.webp','wb').write(base64.b64decode(s.split(',')[1]))
                print(k,act,n,round(n/(time.time()-t),1),'fps',flush=True)
            await g.close()
        await b.close(); print('DONE',flush=True)
asyncio.run(main())
