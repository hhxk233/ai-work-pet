"""film.py <version> <out.mp4> [t,t,..  -> stills only]"""
# fonts beside it: MaokenZhuyuanTi.ttf (Maoken Zhuyuan Ti, SIL OFL) and Poppins-Bold.ttf; clips from render_clips.py in ./t
import sys,cv2,math,subprocess,numpy as np,cairocffi as cairo,functools,os
from PIL import Image,ImageDraw,ImageFont
V=sys.argv[1]; FPS=30; HY='MaokenZhuyuanTi.ttf'; PB='/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf'; NS='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
if V in('yt','short'): HY=PB
COL=dict(deepseek='#3f6fe0',gpt='#9a78d8',claude='#e0692a',gemini='#8a4fd6'); NM=dict(deepseek='DeepSeek',gpt='GPT',claude='Claude',gemini='Gemini'); INK='#2a2348'
W,H=dict(bili=(1920,1080),yt=(1920,1080),x=(1080,1350),xhs=(1080,1440),short=(1080,1920))[V]; WIDE=W>H; EN=V in('yt','short'); BAR=74 if WIDE else 96
# ---------- desktop (drawn once)
def desk(blurwin=False):
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H); c=cairo.Context(s)
    g=cairo.LinearGradient(0,0,0,H)
    for p,q in((0,(.70,.84,.97)),(.55,(.88,.90,.99)),(1,(.99,.90,.90))): g.add_color_stop_rgb(p,*q)
    c.set_source(g); c.paint()
    for k,(y,a,col) in enumerate(((.62,60,(.80,.86,.98)),(.72,46,(.74,.84,.93)),(.83,40,(.68,.84,.85)))):
        c.move_to(0,H)
        for x in range(0,W+20,20): c.line_to(x,H*y+a*math.sin(x/W*5+k*1.9)+a*.4*math.sin(x/W*11+k))
        c.line_to(W,H); c.close_path(); c.set_source_rgb(*col); c.fill()
    return s,c
def rr(c,x,y,w,h,r): c.new_sub_path(); c.arc(x+w-r,y+r,r,-math.pi/2,0); c.arc(x+w-r,y+h-r,r,0,math.pi/2); c.arc(x+r,y+h-r,r,math.pi/2,math.pi); c.arc(x+r,y+r,r,math.pi,1.5*math.pi); c.close_path()
CODE=[l.rstrip('\n') for l in open('/home/claude/ai-work-pet/engine/director.js',encoding='utf8')][52:150]
def window(c,x,y,w,h,name,first=0,z=22):
    for i in range(14): rr(c,x-i,y-i+10,w+2*i,h+2*i,18+i); c.set_source_rgba(.2,.2,.45,.012); c.fill()
    rr(c,x,y,w,h,18); c.set_source_rgb(.985,.985,1); c.fill_preserve(); c.set_source_rgb(.72,.74,.88); c.set_line_width(2); c.stroke()
    rr(c,x,y,w,46,18); c.set_source_rgb(.90,.91,.98); c.fill(); c.rectangle(x,y+28,w,20); c.fill()
    for i,q in enumerate(((.96,.52,.50),(.98,.78,.42),(.52,.82,.56))): c.arc(x+28+i*28,y+24,8,0,7); c.set_source_rgb(*q); c.fill()
    return (x,y,w,h,name,first,z)
UP={'x':.58,'xhs':.59,'short':.60}.get(V,.6)
def mk(mode):
    s,c=desk(); wins=[]
    if WIDE: wins=([window(c,150,275 if mode==0 else 150,900,560 if mode==0 else 680,'director.js',0)] if mode<2 else [])+([window(c,1110,300,660,500,'todo.txt',-1)] if mode==0 else [])
    else:
        top=int(H*UP); wins=[window(c,70,top,W-140,int(H*.34),'director.js',0)]
    rr(c,0,H-BAR,W,BAR+40,1); c.set_source_rgba(.97,.97,1,.94); c.fill()
    cx0=W/2-190
    for i,q in enumerate(((.44,.60,.95),(.97,.66,.42),(.52,.80,.66),(.78,.60,.92),(.96,.62,.72),(.55,.58,.70))): rr(c,cx0+i*66,H-BAR+(BAR-44)/2,44,44,11); c.set_source_rgb(*q); c.fill()
    s.flush(); BG=np.frombuffer(s.get_data(),np.uint8).reshape(H,W,4)[...,:3].copy()
    im=Image.fromarray(BG[...,::-1]); d=ImageDraw.Draw(im); f=ImageFont.truetype(NS,20)
    for (x,y,w,h,n,first,z) in wins:
        d.text((x+w/2,y+24),n,font=f,fill='#6a6c92',anchor='mm')
        if first<0: L=(['To do','','[ ] fix the login bug','[ ] answer emails','[ ] weekly report','[ ] clean the data','','done today: 0'] if EN else ['今天的活','','[ ] 修登录的 bug','[ ] 回邮件','[ ] 写周报','[ ] 整理数据','','已完成：0']); zz=34
        else: L=CODE[first:]; zz=18
        ff=ImageFont.truetype(NS if first<0 else '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf',zz); yy=y+66
        for l in L:
            if yy+zz*1.5>y+h: break
            while ff.getlength(l)>w-50: l=l[:-4]
            d.text((x+26,yy),l,font=ff,fill='#8d90b8' if first>=0 else '#4b4d78'); yy+=int(zz*1.62)
    d.text((W-60 if not WIDE else W-90,H-BAR/2),'15:55',font=ImageFont.truetype(NS,28),fill='#50527c',anchor='rm'); BG=np.array(im)[...,::-1].copy()
    return BG
BGS=[mk(m) for m in ((0,1,2) if WIDE else (0,))]
# ---------- text sprites (premultiplied BGRA uint8)
@functools.lru_cache(None)
def text(lines,z,fill,out,sw,font,tag,align='l'):
    fs=ImageFont.truetype(font,z); ws=[fs.getlength(l) for l in lines]; tz=int(z*.52); tf=ImageFont.truetype(NS,int(tz*.72)); th=int(tz*1.5) if tag else 0; tw=tf.getlength(NM[tag])+tz*1.3 if tag else 0
    w=int(max(ws+[tw])+2*sw+24); h=int(th+(10 if tag else 0)+len(lines)*z*1.14+2*sw+20); I=Image.new('RGBA',(w,h),(0,0,0,0)); d=ImageDraw.Draw(I)
    if tag: x0=sw+4; d.rounded_rectangle((x0,2,x0+tw,2+tz*1.25),tz*.6,fill=COL[tag]); d.text((x0+tw/2,2+tz*.62),NM[tag],font=tf,fill='#fff',anchor='mm')
    for ps in(0,1):
        for i,l in enumerate(lines):
            x=sw+8 if align=='l' else w/2-ws[i]/2; y=th+(10 if tag else 0)+sw+z*1.14*(i+.5)
            if ps==0: d.text((x+3,y+7),l,font=fs,fill=out,stroke_width=sw,stroke_fill=out,anchor='lm'); d.text((x,y),l,font=fs,fill=out,stroke_width=sw,stroke_fill=out,anchor='lm')
            else: d.text((x,y),l,font=fs,fill=fill,anchor='lm')
    return pm(cv2.cvtColor(np.array(I),cv2.COLOR_RGBA2BGRA))
def pm(a): b=a.copy(); al=a[...,3:].astype(np.uint16); b[...,:3]=(a[...,:3].astype(np.uint16)*al+127)//255; return b
def put(F,S,cx,cy,sx,sy=None,ax=.5,ay=.5,rot=0):
    sy=sy or sx; h,w=S.shape[:2]; co,si=math.cos(rot),math.sin(rot); M=np.float32([[sx*co,-sy*si,0],[sx*si,sy*co,0]]); M[0,2]=cx-(M[0,0]*w*ax+M[0,1]*h*ay); M[1,2]=cy-(M[1,0]*w*ax+M[1,1]*h*ay)
    P=(M@np.float32([[0,w,0,w],[0,0,h,h],[1,1,1,1]])); x0,y0=np.floor(P.min(1)).astype(int); x1,y1=np.ceil(P.max(1)).astype(int); x0,y0,x1,y1=max(0,x0),max(0,y0),min(W,x1),min(H,y1)
    if x1<=x0 or y1<=y0: return
    M[0,2]-=x0; M[1,2]-=y0; q=cv2.warpAffine(S,M,(x1-x0,y1-y0),flags=cv2.INTER_AREA if sx<.8 else cv2.INTER_LINEAR)
    R=F[y0:y1,x0:x1]; ia=cv2.merge([255-q[...,3]]*3); cv2.add(cv2.multiply(R,ia,scale=1/255.),q[...,:3],dst=R)
def pet(F,k,act,fr,cx,foot,s,sq=0,follow=True):
    fr=int(fr); n=N[k,act]; fr=min(max(fr,0),n-1); S=pm(cv2.imread(f't/{k}/{act}/{fr:04d}.webp',-1))
    w=int(300*s); 
    sh=F[max(0,int(foot-26*s)):int(foot+26*s),max(0,int(cx-w)):int(cx+w)]
    if sh.size: g=np.zeros(sh.shape[:2],np.uint8); cv2.ellipse(g,(sh.shape[1]//2,sh.shape[0]//2),(int(w*.82),int(13*s)),0,0,360,70,-1); g=cv2.GaussianBlur(g,(0,0),7*s); sh[:]=cv2.multiply(sh,cv2.merge([255-g//2,255-g,255-g]),scale=1/255.)
    put(F,S,cx,foot,s*(1+sq*.5),s*(1-sq),.5,944/990)
N={(k,a):len(os.listdir(f't/{k}/{a}')) for k in os.listdir('t') for a in os.listdir(f't/{k}')}
def back(t): return 1 if t>=1 else 0 if t<=0 else 1+2.2*(t-1)**3+1.2*(t-1)**2
def pop(F,S,cx,cy,t,t0,t1,s=1,ax=.5,rot=0,ay=.5):
    if not t0<=t<t1: return
    k=back((t-t0)/.26)*(1-min(1,max(0,(t-t1+.12)/.12))**2); 
    if k>.02: put(F,S,cx,cy,s*k,None,ax,ay,rot)
def cur():
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,90,120); c=cairo.Context(s); P=[(8,6),(8,86),(27,68),(41,100),(56,93),(42,62),(68,62)]
    c.move_to(*P[0]); [c.line_to(*p) for p in P[1:]]; c.close_path(); c.set_source_rgb(1,1,1); c.fill_preserve(); c.set_source_rgb(.16,.14,.28); c.set_line_width(6); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke(); s.flush(); return np.frombuffer(s.get_data(),np.uint8).reshape(120,90,4).copy()
CUR=cur(); K=('deepseek','gpt','claude','gemini')
SNACK=dict(deepseek=('rice',50),gpt=('cookie',50),claude=('tea',50),gemini=('milk',50)); PHONE=dict(deepseek=('phone',40),gpt=('phone',46),claude=('phone',36),gemini=('phone',42))
WORK=dict(deepseek=('typing',62),gpt=('laptop',90),claude=('laptop',96),gemini=('screen',30)); JOY=dict(deepseek=('happy',0),gpt=('happy',0),claude=('happy',0),gemini=('happy',0)); WAVE={k:('wave',8) for k in K}
if WIDE: SPOT={'deepseek':(300,H-40,.62),'gpt':(742,H-40,.62),'claude':(1185,H-40,.62),'gemini':(1620,H-40,.62)}
else:
    b=H-46; u=int(H*UP)+8; sc=.62 if V!='short' else .68; dx=258; SPOT={'deepseek':(W/2-dx,u,sc),'gpt':(W/2+dx,u,sc),'claude':(W/2-dx,b,sc),'gemini':(W/2+dx,b,sc)}
def group(F,M,t,t0,pops=True,d=.05):
    for i,k in enumerate(K):
        a,o=M[k]; x,y,s=SPOT[k]; q=(t-t0-i*d); sq=0
        if pops and 0<=q<.34: sq=.13*math.sin(q/.34*math.pi*2)*(1-q/.34)
        pet(F,k,a,o+(t-t0)*FPS,x,y,s,sq)
def solo(F,k,act,off,t,t0):
    q=t-t0; sq=.10*math.sin(q/.34*math.pi*2)*(1-q/.34) if q<.34 else 0; e=1-(1-min(1,q/.28))**3; pet(F,k,act,off+q*FPS,620-260*(1-e),H-34,1.0+.012*q,sq)
S16=[ # text zh, en
 dict(a=0,b=4.4,m='g',M=SNACK),
 dict(a=4.4,b=9.0,k='deepseek',act='rice',off=120,zh=('先吃饭','吃完再说'),en=('Lunch','first.')),
 dict(a=9.0,b=13.4,k='gpt',act='pout',off=12,zh=('你刚才','夸谁了？'),en=('Who did you','just praise?')),
 dict(a=13.4,b=17.4,k='gemini',act='paws',off=4,zh=('跟鼠标','玩了一下午'),en=('Busy with','the mouse')),
 dict(a=17.4,b=23.0,k='claude',act='fix',off=100,zh=('在修一台','没坏的机器'),en=("Fixing what","isn't broken")),
 dict(a=23.0,b=26.4,k='claude',act='smug',off=22,zh=('修好了','（本来就没坏）'),en=('Fixed it.','(it was fine)'))]
G0=26.4 if WIDE else 0; TL=dict(phone=(G0,G0+(4.0 if WIDE else 3.6)))
B=TL['phone'][1]; TL['boss']=(B,B+1.15); TL['work']=(B+1.15,B+5.2); TL['snack']=(B+5.2,B+8.4); TL['end']=(B+8.4,B+(16.0 if WIDE else 12.6)); END=TL['end'][1]
Y='#ffe03a'; WH='#ffffff'; RED='#ff4b4b'
def T(lines,z,fill=WH,out=INK,tag=None,align='c',font=HY,room=.90):
    L=tuple(l.replace(' ','  ') if EN else l for l in lines)
    while z>30 and max(ImageFont.truetype(font,z).getlength(l) for l in L)>(W*room if align=='c' else W*.42): z-=2      # never wider than the frame
    return text(L,z,fill,out,int(z*(.13 if EN else .115)),font,tag,align)
def frame(t):
    md=0 if not WIDE else 2 if t>=TL['end'][0] else 1 if 4.4<=t<G0 else 0; F=BGS[md].copy()
    if WIDE and t<G0:
        for s in S16:
            if s['a']<=t<s['b']:
                if s.get('m'):
                    group(F,s['M'],t,s['a']); L=('请了四个AI来帮我干活',) if not EN else ('I hired 4 AIs to do my work',); pop(F,T(L,132 if not EN else 104,Y),W/2,150,t,.1,s['b'])
                else:
                    solo(F,s['k'],s['act'],s['off'],t,s['a']); tx=s['en' if EN else 'zh']; z=156 if not EN else 104
                    pop(F,T(tx,z,WH,INK,s['k'],'l'),1010,400,t,s['a']+.18,s['b'],1,0)
                    if s['act']=='paws': q=t-s['a']; put(F,CUR,905+70*math.sin(q*5.1)+16*math.sin(q*13),420+90*math.cos(q*3.7),1.35)
        return F
    a,b=TL['phone']; cy=150 if WIDE else {'x':128,'xhs':140,'short':330}[V]; z=(104 if EN else 132) if WIDE else (118 if EN else 128)
    if a<=t<b:
        group(F,PHONE if WIDE else SNACK,t,a)
        L=('收盘前五分钟 没一个在干活',) if WIDE and not EN else ('5 minutes left. Nobody is working.',) if WIDE else ('用户不在的时候',) if not EN else ('User is away',)
        pop(F,T(L,z if WIDE and EN is False else 88 if WIDE else z,Y),W/2,cy,t,a+.1,b)
    a,b=TL['boss']
    if a<=t<b:
        group(F,PHONE if WIDE else SNACK,TL['phone'][1]-.01,TL['phone'][0],False)
        F=cv2.addWeighted(F,.56,np.full_like(F,(80,70,250)),.44*(1 if int((t-a)*8)%2==0 else .75),0)
        L=('用户来了!!',) if not EN else ('USER IS COMING!',) if WIDE else ('USER IS','COMING!'); pop(F,T(L,(250 if not EN else 180) if WIDE else (170 if not EN else 175),RED,'#ffffff'),W/2,H*.42,t,a,b,1,.5,.05*math.sin((t-a)*38))
        q=t-a; k=max(0,1-q/.6)*14; F=cv2.warpAffine(F,np.float32([[1,0,k*math.sin(q*70)],[0,1,k*math.cos(q*57)]]),(W,H),borderMode=cv2.BORDER_REPLICATE)
    a,b=TL['work']
    if a<=t<b: group(F,WORK,t,a,True,.03); pop(F,T(('大家都很努力',) if not EN else ('Such hard workers',) if WIDE else ('So hardworking',),z,WH),W/2,cy,t,a+.35,b)
    a,b=TL['snack']
    if a<=t<b: group(F,{k:(v[0],v[1]+70) for k,v in SNACK.items()} if WIDE else PHONE,t,a,True,.03); pop(F,T(('用户走了',) if not EN else ('User left',),z,Y),W/2,cy,t,a+.1,b)
    a,b=TL['end']
    if t>=a:
        q=t-a; M,o=(JOY,a) if q<1.6 else (WAVE,a+1.6) if q<5.2 else ({k:('idle',0) for k in K},a+5.2); group(F,M,t,o,q<1.7)
        if WIDE:
            pop(F,T(('四只都能住进你的电脑',) if not EN else ('They can live on your PC',),128 if not EN else 112,Y),W/2,150,t,a+.1,99)
            pop(F,T(('免费开源  GitHub 搜 ai-work-pet',) if not EN else ('Free and open source  ·  GitHub: ai-work-pet',),76 if not EN else 66),W/2,275,t,a+1.2,99)
            pop(F,T(('复制一段 prompt 让你的AI帮你装',) if not EN else ('Paste one prompt, your own AI sets it up',),66 if not EN else 60),W/2,370,t,a+2.6,99)
        else: pop(F,T({'x':('四只桌宠 免费开源',),'xhs':('你想养哪一只？',),'short':('4 free','desktop pets')}[V],104 if V=='x' else 128 if V=='xhs' else 130,Y),W/2,cy,t,a+.1,99)
    return F
if __name__=='__main__':
    if len(sys.argv)>3:
        R=[cv2.resize(frame(float(x)),None,fx=.36,fy=.36,interpolation=3) for x in sys.argv[3].split(',')]; n=int(sys.argv[4]) if len(sys.argv)>4 else 3
        while len(R)%n: R.append(R[0]*0)
        cv2.imwrite(sys.argv[2],np.vstack([np.hstack(R[i:i+n]) for i in range(0,len(R),n)])); print(END,TL); sys.exit()
    n=int(END*FPS); p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','30','-i','-','-c:v','libx264','-crf','18','-preset','fast','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',sys.argv[2]],stdin=subprocess.PIPE)
    for i in range(n): p.stdin.write(cv2.cvtColor(frame(i/FPS),4).tobytes())
    p.stdin.close(); p.wait(); print(V,n)
