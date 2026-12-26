import sys; v=sys.argv[1]; sys.argv=['acts.py',v,'x']; import acts as A,numpy as np,wave
SR=44100; N=int(SR*A.END); w=wave.open('bgm.wav'); b=np.frombuffer(w.readframes(w.getnframes()),np.int16).reshape(-1,2).astype(float)/32768; o=int(10.43*SR); m=b[o:o+N].copy(); m=np.pad(m,((0,N-len(m)),(0,0))); m*=(np.minimum(1,np.arange(N)/(.1*SR))*np.minimum(1,(N-np.arange(N))/(1.4*SR)))[:,None]
def pop(p,a=.13): t=np.arange(int(.12*SR))/SR; return a*np.sin(2*np.pi*(p*t+1500*t*t))*np.exp(-t*34)
for T in A.T0+[A.TE]:
    for q in range(4): x=pop(380+60*q); i=int((T+.035*q)*SR); n=min(len(x),N-i); m[i:i+n]+=x[:n,None]*np.array([1.4-.27*q,.6+.27*q])
m*=.9/max(.9,np.abs(m).max()); o=wave.open(f'out/acts_{v}.wav','w'); o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((m*32767).astype('<i2').tobytes())
