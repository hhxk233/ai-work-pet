"""Sound effects for the four-pet showcase, synthesised here (no samples), then mixed under the music-box loop.
usage: python3 make_sfx_quartet.py <bgm.wav> <out.wav>   (bgm from make_bgm.py 86)
Times follow demo_quartet.html: scene starts, action starts (a pose lands about 0.28 s after its clip starts), jumps."""
import numpy as np, wave, sys
SR = 44100; DUR = 86.0; N = int(SR * DUR); L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(7)
def add(sig, t0, pan=0.5, g=1.0):
    i = int(t0 * SR); n = min(len(sig), N - i)
    if i >= 0 and n > 0: L[i:i + n] += sig[:n] * (1 - pan) * 2 * g; R[i:i + n] += sig[:n] * pan * 2 * g
def pop(f=620):                                   # soft "pop": a short blip whose pitch drops
    t = np.arange(int(SR * 0.11)) / SR; fr = f * (1 + 1.2 * np.exp(-t * 60)); ph = 2 * np.pi * np.cumsum(fr) / SR
    return np.sin(ph) * np.exp(-t * 38) * (1 - np.exp(-t * 900))
def bell(f, d=1.1):
    t = np.arange(int(SR * d)) / SR
    return (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * 2.01 * f * t) * np.exp(-t * 6) + 0.15 * np.sin(2 * np.pi * 3.02 * f * t) * np.exp(-t * 10)) * np.exp(-t * 4.2) * (1 - np.exp(-t * 500))
def chime(notes, gap=0.11):                       # a few rising bell notes
    out = np.zeros(int(SR * (gap * len(notes) + 1.2)))
    for k, n in enumerate(notes): b = bell(440 * 2 ** ((n - 69) / 12)); i = int(k * gap * SR); out[i:i + len(b)] += b
    return out
def whoosh(d=0.42):                               # filtered noise swell for scene changes
    n = int(SR * d); x = rng.standard_normal(n); t = np.arange(n) / SR; y = np.zeros(n); a = 0.0
    for i in range(n): k = 0.04 + 0.22 * (i / n); a += k * (x[i] - a); y[i] = a
    return y * np.sin(np.pi * t / d) ** 2
def boing():                                      # jump: a quick rising glide
    t = np.arange(int(SR * 0.26)) / SR; fr = 330 + 520 * (t / 0.26) ** 0.7; ph = 2 * np.pi * np.cumsum(fr) / SR
    return (np.sin(ph) + 0.3 * np.sin(2 * ph)) * np.sin(np.pi * t / 0.26) ** 0.8 * 0.8
def land(): t = np.arange(int(SR * 0.09)) / SR; return np.sin(2 * np.pi * 150 * t) * np.exp(-t * 55)

X = {'g': 0.2, 'd': 0.4, 'c': 0.6, 'm': 0.8}      # where each pet stands in the group scenes
add(chime([72, 76, 79, 84]), 0.12, 0.5, 0.12)                                    # title
for i, k in enumerate('gdcm'): add(pop(560 + 60 * i), 0.5 + 0.15 * i + 0.28, X[k], 0.10)
for t in (5.0, 18.4, 31.8, 41.0, 50.2, 74.6): add(whoosh(), t - 0.24, 0.5, 0.16)  # scene changes
for t, notes in ((5.22, [76, 81, 85]), (18.62, [79, 83, 88]), (32.02, [72, 76, 81]), (41.22, [74, 79, 83])): add(chime(notes), t, 0.42, 0.12)   # a name appears
for t in (5.1, 9.6, 13.9, 18.5, 23.0, 27.3, 31.9, 36.6, 41.1, 46.2): add(pop(), t + 0.28, 0.66, 0.15)   # solo actions
for t, k in ((50.4, 'd'), (50.55, 'g'), (50.7, 'c'), (50.85, 'm'), (59.1, 'd'), (59.4, 'c'), (60.0, 'm'), (60.6, 'g'), (66.2, 'g'), (66.35, 'd'), (66.5, 'c'), (66.2, 'm'),
             (74.8, 'g'), (74.95, 'd'), (75.1, 'c'), (75.25, 'm')): add(pop(540 + 220 * X[k]), t + 0.3, X[k], 0.11)
for t, k in ((71.6, 'g'), (71.85, 'd'), (72.1, 'c'), (72.35, 'm')): add(boing(), t + 0.42, X[k], 0.13); add(land(), t + 1.12, X[k], 0.16)
add(chime([79, 76, 72], 0.3), 75.0, 0.5, 0.12)                                   # good night
add(chime([72, 79, 84, 88]), 79.75, 0.5, 0.10)                                   # end card
w = wave.open(sys.argv[1]); assert w.getframerate() == SR and w.getnchannels() == 2
b = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(float).reshape(-1, 2) / 32767; w.close()
m = np.zeros((N, 2)); n = min(N, len(b)); m[:n] = b[:n] * 0.80; m[:, 0] += L; m[:, 1] += R
fo = int(1.2 * SR); m[-fo:] *= np.linspace(1, 0, fo)[:, None]
pk = np.abs(m).max(); m = m / pk * 0.89 if pk > 0.89 else m
o = wave.open(sys.argv[2], 'wb'); o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((m * 32767).astype('<i2').tobytes()); o.close()
print('audio ok', N / SR, 's  peak before limit', round(pk, 3), ' sfx peak', round(max(np.abs(L).max(), np.abs(R).max()), 3))
