"""acts.py <bili|xhs|short> out.mp4 [t,t,..] : the same action, four pets"""
import sys; V=sys.argv[1]; OUTF=sys.argv[2]; ST=sys.argv[3] if len(sys.argv)>3 else None; sys.argv=['film.py',V]
import film as f,cv2,numpy as np,os,subprocess,math,functools; W,H=f.W,f.H; WIDE=W>H; EN=V=='short'; K=f.K
R=[('开饭','Lunch',('rice','cookie','tea','milk')),('看盘','Checking the market',('phone',)*4),('干活','Work',('typing','laptop','laptop','screen')),('动脑','Thinking',('think','think','book','notes')),('伸懒腰','Stretch',('stretch',)*4),('打哈欠','Yawn',('yawn',)*4),('害羞','Shy',('shy','shy','shy','cheeks')),
 ('比耶','Peace',('peace',)*4),('敬礼','Salute',('salute',)*4),('吃饱了','Full',('pat',)*4),('绝活','Special moves',('whale','pillow','fix','paws')),('绝活','Special moves',('tea','pout','smug','twinkle')),('睡觉','Sleep',('rest','sleep','sleep','nap')),('跳','Jump',('jump',)*4)]
if EN: R=[r for r in R if r[0] not in('打哈欠','吃饱了','动脑')]
D=[1.8 if r[0]=='跳' else 2.5 for r in R]; HOOK=.0; T0=[sum(D[:i]) for i in range(len(R))]; TE=sum(D); END=TE+4.4
N=lambda k,a:len(os.listdir(f't/{k}/{a}')); BGC=dict(deepseek=(190,212,250),gpt=(224,210,248),claude=(255,212,176),gemini=(214,200,252))
def panels():
    F=np.zeros((H,W,3),np.uint8)
    for i,k in enumerate(K):
        x,y,w,h=(i*W//4,0,W//4,H) if WIDE else (i%2*W//2,TOP+i//2*PH,W//2,PH); g=np.linspace(1.03,.90,h)[:,None,None]; F[y:y+h,x:x+w]=(np.array(BGC[k][::-1])*g).clip(0,255)
        c=(x+w//2,y+h-(int(h*.36) if WIDE else int(h*.42))); cv2.circle(F,c,int(w*.44),tuple(int(min(255,v*1.05)) for v in BGC[k][::-1]),-1,cv2.LINE_AA)
    if not WIDE: F[:TOP]=(72,35,42)
    else:
        for i in(1,2,3): cv2.line(F,(i*W//4,0),(i*W//4,H),(255,255,255),6)
    if not WIDE: cv2.line(F,(W//2,TOP),(W//2,TOP+2*PH),(255,255,255),6); cv2.line(F,(0,TOP+PH),(W,TOP+PH),(255,255,255),6); F[TOP+2*PH:]=(72,35,42)
    return F
TOP={'xhs':230,'short':330}.get(V,0); PH=(H-TOP-(210 if V=='short' else 0))//2; BG=panels(); SC=.70 if WIDE else .62 if V=='xhs' else .70
def tag(k): return f.text((f.NM[k],),46 if WIDE else 40,'#ffffff',f.COL[k],10,f.NS,None,'c')
def frame(t):
    F=BG.copy(); i=max(j for j in range(len(R)) if T0[j]<=t+1e-6) if t<TE else None
    for q,k in enumerate(K):
        x,y=((q+.5)*W/4,H-96) if WIDE else ((q%2+.5)*W/2,TOP+(q//2+1)*PH-62)
        if i is not None: a=R[i][2][q]; n=N(k,a); s0=5 if n<130 else int(max(0,(n-D[i]*30)/2)); u=t-T0[i]-.035*q; fr=s0+(t-T0[i])*30
        else: a='wave'; u=t-TE-.035*q; fr=6+(t-TE)*30; (a:='idle') if fr>=N(k,'wave') else 0; fr=fr if a=='wave' else fr-N(k,'wave')
        sq=.12*math.sin(u/.32*math.pi*2)*(1-u/.32) if 0<=u<.32 else 0; f.pet(F,k,a,fr,x,y,SC,sq)
        f.put(F,tag(k),x,y+(50 if WIDE else 30),1)
    f.EN=EN; cy=130 if WIDE else TOP/2 if V=='xhs' else TOP*.62
    if i is not None:
        s=R[i][1 if EN else 0]; new=i==0 or R[i-1][0]!=R[i][0]; t1=T0[i]+.04 if new else -9; f.pop(F,f.T((s,),(150 if WIDE else 140) if not EN else 100,f.Y),W/2,cy,t,t1,T0[i]+D[i] if (i+1==len(R) or R[i+1][0]!=R[i][0]) else 1e9)
        if not EN: S=f.text((f'{i+1}/{len(R)}',),34,'#ffffff','#2a2348',6,f.NS,None,'c'); f.put(F,S,W-110,60,1)
    else:
        f.pop(F,f.T(('同一个动作 你喜欢谁的？',) if not EN else ('Who did it best?',),(118 if WIDE else 88) if not EN else 100,f.Y),W/2,cy-(26 if WIDE else 24),t,TE+.05,99)
        f.pop(F,f.T(('四只桌宠 71个动作 免费开源',) if not EN else ('71 actions, free',),(56 if WIDE else 50) if not EN else 60),W/2,cy+(76 if WIDE else 52),t,TE+.9,99)
    return F
if __name__=='__main__':
    if ST:
        A=[cv2.resize(frame(float(x)),None,fx=.36,fy=.36,interpolation=3) for x in ST.split(',')]; n=4 if WIDE else 6
        while len(A)%n: A.append(A[0]*0)
        cv2.imwrite(OUTF,np.vstack([np.hstack(A[i:i+n]) for i in range(0,len(A),n)])); print(END); sys.exit()
    n=int(END*30); p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','30','-i','-','-c:v','libx264','-crf','18','-preset','fast','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',OUTF],stdin=subprocess.PIPE)
    for i in range(n): p.stdin.write(cv2.cvtColor(frame(i/30),4).tobytes())
    p.stdin.close(); p.wait(); print(V,n)
