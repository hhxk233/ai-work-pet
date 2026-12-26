import sys; sys.argv=['film.py','bili']
import cv2,numpy as np,film as f
def canvas(W,H,cols):
    f.W,f.H=W,H; g=np.linspace(0,1,H)[:,None,None]; a,b=[np.array(c[::-1],float) for c in cols]; return np.repeat((a*(1-g)+b*g),W,1).astype(np.uint8)
def rays(F,cx,cy,c):
    H,W=F.shape[:2]; 
    for i in range(0,24,2):
        a,b=np.radians([i*15,i*15+15]); P=np.int32([[cx,cy],[cx+3000*np.cos(a),cy+3000*np.sin(a)],[cx+3000*np.cos(b),cy+3000*np.sin(b)]]); cv2.fillPoly(F,[P],c[::-1],cv2.LINE_AA)
def pet(F,k,a,n,cx,cy,s):   # cx,cy = face centre
    S=f.pm(cv2.imread(f't/{k}/{a}/{n:04d}.webp',-1)); f.put(F,S,cx,cy,s,None,.485,.46)
def T(F,l,cx,cy,z,fill,font=f.HY,out=f.INK): f.EN=False; f.put(F,f.text(tuple(l),z,fill,out,int(z*.13),font,None,'c'),cx,cy,1)
def save(F,n): cv2.imencode('.jpg',F,[1,93])[1].tofile('cov/'+n)
Y='#ffe03a'
# B站: two big faces up front, two behind, short joke
F=canvas(1920,1080,((255,196,120),(255,226,170))); rays(F,960,700,(255,208,138))
pet(F,'gpt','pout',50,270,690,1.10); pet(F,'gemini','paws',48,1690,700,1.10); pet(F,'claude','smug',70,1235,800,1.24); pet(F,'deepseek','rice',230,690,800,1.24)
T(F,['请了四个AI  没一个干活'],960,150,166,Y); save(F,'桌宠_B站_16x9.jpg')
# YouTube: the thing itself on a desktop, English
f.W,f.H=1920,1080; F=f.BGS[1].copy(); f.EN=True
for k,a,n,x,s in(('deepseek','typing',150,330,.80),('gpt','laptop',200,780,.80),('claude','laptop',200,1230,.80),('gemini','screen',60,1640,.80)): f.pet(F,k,a,n,x,1050,s)
T(F,['4 AIs','0 work done'],960,235,168,Y,f.PB); save(F,'桌宠_YouTube_16x9.jpg')
# 小红书: four choices in a grid, a question that asks for a comment
F=np.zeros((1920,1440,3),np.uint8); f.W,f.H=1440,1920; C=[(190,215,255),(228,214,250),(255,214,178),(216,200,255)]
for i,(k,a,n) in enumerate((('deepseek','rice',230),('gpt','cookie',134),('claude','smug',110),('gemini','wave',50))):
    x,y=i%2*720,390+i//2*765; f.W,f.H=720,765; R=np.full((765,720,3),C[i][::-1],np.uint8); pet(R,k,a,n,360,400,.86); f.put(R,f.text((f.NM[k],),62,'#ffffff',f.COL[k],12,f.NS,None,'c'),360,700,1); F[y:y+765,x:x+720]=R
f.W,f.H=1440,1920; F[:390]=(110,80,60)[::1]; F[:390]=np.array([0x48,0x23,0x2a],np.uint8); T(F,['四只AI桌宠'],720,130,170,Y,f.HY,'#120c28'); T(F,['你想养哪一只？'],720,300,118,'#fff',f.HY,'#120c28'); save(F,'桌宠_小红书_3x4.jpg')
R=[cv2.imdecode(np.fromfile('cov/'+n,np.uint8),1) for n in('桌宠_B站_16x9.jpg','桌宠_YouTube_16x9.jpg','桌宠_小红书_3x4.jpg')]; cv2.imwrite('c.jpg',np.hstack([cv2.resize(r,(int(r.shape[1]*600/r.shape[0]),600),interpolation=3) for r in R]))
a=[cv2.resize(cv2.imread(f'/tmp/w_{k}.png'),(600,373)) for k in('claude','gemini')]+[cv2.resize(cv2.imread(f'/tmp/s_web_stage.html_{k}.png'),(442,373)) for k in('claude','gemini')]; cv2.imwrite('d.jpg',np.hstack(a))
