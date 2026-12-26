"""snd.py <version> <out.wav>: bgm + effects, all synthesised"""
import sys,numpy as np,wave,importlib
sys.argv=[sys.argv[0],sys.argv[1],sys.argv[2]]; import film as f
SR=44100; END=f.END; N=int(SR*END); w=wave.open('bgm.wav'); b=np.frombuffer(w.readframes(w.getnframes()),np.int16).reshape(-1,2).astype(float)/32768
o=int(10.43*SR); m=b[o:o+N].copy(); m=np.pad(m,((0,N-len(m)),(0,0))); g=np.ones(N); T=f.TL
def ramp(a,b,v): i,j=int(a*SR),int(b*SR); g[i:j]=v
ramp(T['boss'][0]-.02,T['boss'][1],0); ramp(T['work'][0],T['work'][1],.45); k=int(.03*SR); g=np.convolve(g,np.ones(k)/k,'same'); g*=np.minimum(1,np.arange(N)/(.15*SR))*np.minimum(1,(N-np.arange(N))/(1.4*SR)); m*=g[:,None]*1.0
rng=np.random.default_rng(4)
def add(x,t,p=.5):
    i=int(t*SR); n=min(len(x),N-i); 
    if n>0: m[i:i+n,0]+=x[:n]*(1-p)*2; m[i:i+n,1]+=x[:n]*p*2
tt=lambda d: np.arange(int(SR*d))/SR
def pop(a=.16): t=tt(.12); return a*np.sin(2*np.pi*(420*t+1500*t*t))*np.exp(-t*34)
def key(a=.07): t=tt(.045); return a*(rng.normal(size=len(t))*np.exp(-t*160)+.5*np.sin(2*np.pi*rng.uniform(1500,2300)*t)*np.exp(-t*120))
def stab(fr,d,a): t=tt(d); return a*np.exp(-t*4.5)*np.minimum(1,t*200)*sum(np.sign(np.sin(2*np.pi*fr*r*t))*.3+np.sin(2*np.pi*fr*r*t)*.6 for r in(1,1.189,1.498))/3
def bell(fr,a=.1): t=tt(.9); return a*np.exp(-t*5)*(np.sin(2*np.pi*fr*t)+.4*np.sin(2*np.pi*fr*2.76*t)*np.exp(-t*6))
def scratch(): t=tt(.3); return .13*rng.normal(size=len(t))*np.abs(np.sin(2*np.pi*(9*t+14*t*t)))*np.exp(-t*5)
if f.WIDE:
    for s in f.S16: add(pop(),s['a']+.18)
    for q in np.arange(17.7,22.8,.62): add(bell(rng.choice([1760,1975,2217]),.035),q,.35)
    for i,n in enumerate((1318,1568,2093)): add(bell(n,.09),23.1+i*.09)
    for q in(15.0,15.5,16.2,16.8): add(pop(.09),q,.6)
add(pop(),T['phone'][0]+.1); a=T['boss'][0]; add(scratch(),a-.12); add(stab(233,.5,.34),a+.06); add(stab(233,.8,.38),a+.46)
q=T['work'][0]+.25
while q<T['work'][1]-.1: add(key(),q,rng.uniform(.2,.8)); q+=rng.exponential(.045)+.028
add(pop(),T['snack'][0]+.1)
for i,n in enumerate((784,988,1175,1568)): add(bell(n,.09),T['end'][0]+i*.08)
if f.WIDE: add(pop(.1),T['end'][0]+1.2); add(pop(.1),T['end'][0]+2.6)
m*=.9/max(.9,np.abs(m).max()); o=wave.open(sys.argv[2],'w'); o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((m*32767).astype('<i2').tobytes())
