"""《海风起跳》 • 24 bars + title chord for the 46.7 s Island Holiday cut.
Original instrumental. Python + NumPy, no external sample library.
"""
from pathlib import Path
import wave
import numpy as np

sr = 48000
beat = 44.2 / 96
length = round(sr * 46.7)
rng = np.random.default_rng(1260715)
mix = np.zeros((length, 2))
space = np.zeros_like(mix)
tau = 2*np.pi
sin, exp = np.sin, np.exp

def seconds(d):
    return np.arange(round(sr*d)) / sr

def edge(t, attack=.003, release=.035):
    return np.minimum(1, t/attack)*np.clip((t[-1]-t)/release, 0, 1)

def put(b, w, level, pan=0, send=.2):
    i = max(0, round(sr*b*beat))
    n = min(length-i, len(w))
    a = (1+pan)*np.pi/4
    stereo = w[:n,None]*level*np.array([np.cos(a),sin(a)])
    mix[i:i+n] += stereo
    space[i:i+n] += stereo*send

def note(b, key, dur, gain, kind, pan=0):
    f = 440*2**((key-69)/12)
    t = seconds(dur*beat+.09)
    x = tau*f*t
    if kind == 'nylon':
        # Short, unevenly strummed double courses with a sharp pick transient.
        x += .17*(1-exp(-t*50))
        w = sum(sin(x*k*(1+.00002*k*k)+k*.17) * sin(k*1.18)
                * exp(-t*(3.8+1.46*k)) / k**.82 for k in range(1,11))
        w += .34*sin(.997*x)*exp(-t*6)+.08*rng.normal(size=t.size)*exp(-180*t)
        put(b, w*edge(t,.0018,.062), gain, pan, .32)
    elif kind == 'pan':
        # Paired modes of a struck steel pan, with a woody octave underneath.
        x += .15*(1-exp(-85*t))+.023*sin(tau*5*t)
        w = ((sin(x)+.33*sin(x*1.004))*exp(-3.3*t)
             +.45*sin(2.003*x)*exp(-7*t)+.16*sin(3.011*x)*exp(-10*t)
             +.23*sin(4.09*x)*exp(-33*t)+.28*sin(.5*x)*exp(-4*t))
        w *= edge(t,.003,.085)
        put(b,w,gain,pan,.5)
        put(b+.75,w,gain*.102,-.58,.25)
        put(b+1.5,w,gain*.057,.58,.25)
    elif kind == 'wood':
        w = sin(x)*exp(-5.8*t)+.32*sin(x*4.02)*exp(-23*t)+.17*sin(x*9.2)*exp(-46*t)
        put(b,w*edge(t),gain,pan,.36)
    elif kind == 'keys':
        w = (sin(x+.5*sin(x*2)*exp(-t*5))+.35*sin(x*1.005)+.17*sin(2*x))*exp(-1.85*t)
        put(b,w*edge(t,.012,.12),gain,pan,.46)
    elif kind == 'bass':
        x += .07*(1-exp(-60*t))
        w = np.tanh((sin(x)+.37*sin(2*x)+.17*sin(3*x)+.075*sin(4*x))*1.38)
        put(b,w*exp(-t*1.9)*edge(t,.005,.089),gain,0,.035)

def drum(b, kind, gain, pan=0):
    t = seconds(.46 if kind not in ('wash','rise') else .82)
    noise = rng.normal(size=t.size)
    air = np.diff(noise,prepend=0)
    if kind == 'kick':
        w = sin(tau*(54*t+1.95*(1-exp(-44*t))))*exp(-t*11)+noise*.075*exp(-195*t)
    elif kind == 'clap':
        w = np.convolve(noise,[.32,.49,.18,-.14,-.39,-.26,-.20],'same')
        w *= (.47*exp(-23*t)+sum(exp(-((t-d)/.0028)**2) for d in [.005,.016,.027]))
        w += .38*sin(tau*204*t)*exp(-29*t)
    elif kind == 'rim':
        w = (sin(tau*480*t)+.48*sin(tau*818*t)+.21*air)*exp(-49*t)
    elif kind == 'wash' or kind == 'rise':
        w = (.62*air+.35*noise)*exp(-t*5)
        if kind == 'rise':
            w = w[::-1]*np.minimum(1,(t[-1]-t)/.08)
    elif kind == 'seed':
        w = air*exp(-((t-.021)/.020)**2)+air*.29*exp(-((t-.043)/.03)**2)
    else:
        f = 164 if kind == 'low' else 233
        w = (sin(tau*f*t+.56*(1-exp(-58*t)))+.27*sin(tau*f*1.58*t)+noise*.085)*exp(-20*t)
    put(b,w*edge(t,.001,.04),gain,pan,.08 if kind=='kick' else .28)

# D6/9, A/C#, Bm7, Gmaj9, Em7, A7sus4, F#m7, A7, D/F#.
chords = [
    (38,[57,62,66,71]), (37,[57,61,64,69]), (35,[57,62,66,71]),
    (31,[55,59,62,69]), (40,[55,59,62,64]), (33,[55,57,62,64]),
    (42,[57,61,64,66]), (33,[55,57,61,64]), (42,[57,62,66,69])]
sequence = [0,1,2,3,0,3,4,7, 2,6,3,5,4,8,3,7, 0,1,2,3,8,4,5,7]
# (eighth-note offset, MIDI pitch, duration in eighths)
melody = [
 [(0,74,2),(3,78,1),(4,81,2),(7,83,1)],
 [(0,81,3),(4,76,1),(5,73,1),(7,69,1)],
 [(0,71,2),(2,74,1),(3,78,2),(6,76,1),(7,74,1)],
 [(1,71,2),(4,69,1),(6,67,2)],
 [(0,69,1),(2,74,1),(3,78,2),(5,81,1),(6,86,2)],
 [(0,83,2),(3,81,1),(4,79,1),(6,78,2)],
 [(0,76,2),(3,71,1),(4,74,2),(6,76,2)],
 [(0,73,3),(5,69,1),(6,73,1),(7,76,1)],
 [(0,78,3),(3,74,1),(6,71,2)],
 [(0,69,3),(4,73,1),(5,76,2)],
 [(0,79,3),(3,78,1),(4,74,1),(6,71,2)],
 [(0,69,3),(4,74,1),(6,76,1)],
 [(1,67,1),(2,71,2),(5,74,2)],
 [(0,78,3),(4,76,1),(6,74,2)],
 [(0,71,2),(2,74,1),(3,79,2),(6,83,2)],
 [(0,81,2),(3,76,1),(4,73,1),(5,69,1),(7,73,1)],
 [(0,74,2),(3,78,1),(4,81,2),(7,83,1)],
 [(0,81,2),(3,76,1),(4,73,1),(6,69,1),(7,73,1)],
 [(0,71,2),(2,74,1),(3,78,2),(6,81,1),(7,83,1)],
 [(0,86,3),(4,83,1),(5,81,1),(6,79,2)],
 [(0,78,1),(2,81,1),(3,86,2),(5,81,1),(7,78,1)],
 [(0,76,3),(3,74,1),(4,71,1),(6,67,1),(7,71,1)],
 [(0,69,2),(2,74,1),(3,76,2),(6,81,2)],
 [(0,85,2),(2,81,1),(3,76,2),(6,73,1),(7,76,1)]
]
for bar, idx in enumerate(sequence):
    b = 4*bar
    root, chord = chords[idx]
    middle = 8<=bar<=11
    lift = bar>=16
    for off, key, dur in melody[bar]:
        at = b+.5*off+(.027 if off%2 else 0)
        note(at,key,dur*.48,.162 if not middle else .181,'wood' if middle else 'pan',-.07)
        if lift or middle:
            note(at+.016,key-12,dur*.48,.09,'keys' if middle else 'wood',.28)
    for off,level in ([(0,1), (2.5,.62)] if middle else [(0,.84),(.54,.97),(1.55,.7),(2.52,1),(3.55,.6)]):
        if bar==23 and off>2: continue
        for j,k in enumerate(chord if off!=1.55 else chord[::-1]):
            note(b+off+j*.018+rng.uniform(0,.01),k,.43,.058*level,'nylon',-.41)
    for j,k in enumerate(chord):
        note(b+.01*j,k-12,3.72,.036 if not middle else .06,'keys',.32)
    # Bass anticipates the next harmony just before the downbeat.
    fifth = root+7 if root<=37 else root-5
    bass = [(0,root,1.36),(1.52,root+12,.44),(2,fifth,.76),(3.48,chords[sequence[(bar+1)%24]][0],.4)]
    if middle: bass = [(0,root,1.84),(2.55,fifth,.75)]
    if bar==23: bass = [(0,root,1.3),(1.5,45,.4),(2,33,.63)]
    for off,k,dur in bass:
        note(b+off,k,dur,.244 if off==0 else .18,'bass')
    for j in range(8):
        if bar==23 and j>=5: break
        if j%2 or not middle:
            drum(b+.5*j+.025*(j%2),'seed',.029 if j%2 else .017,.37 if j%2 else -.21)
    for off in ([0] if middle else [0,2] if bar%4!=2 else [0,1.54,2.53]):
        drum(b+off,'kick',.39)
    for off in [1,3]:
        if bar==23 and off==3: continue
        drum(b+off+.014,'rim',.087,-.27)
        if not middle: drum(b+off+.024,'clap',.105,.14)
    if bar%2 and bar!=23:
        drum(b+2.76,'high',.067,.4)
        drum(b+3.54,'low',.102,.32)
    if bar%4==3:
        for j in range(3):
            drum(b+3.25+j*.25,'high' if j==0 else 'low',.074+.023*j,.42-j*.28)
    if lift:
        for off,j in [(.52,1),(1.51,3),(2.52,2),(3.52,0)]:
            if bar!=23: note(b+off,chord[j]+12,.4,.048,'wood',.47)

for cut in [6.1,11.7,16.4,21.8,27.8,35.3,44.2]:
    drum((cut-.82)/beat,'rise',.036,-.35)
    drum(cut/beat,'wash',.049,.38)
drum(96,'kick',.41)
note(96,38,3.2,.28,'bass')
for j,k in enumerate([50,57,62,66,69,74]):
    note(96+j*.022,k,4,.085,'keys',-.45+.16*j)
    note(96+j*.035,k,2,.069,'nylon',.24)
for j,k in enumerate([74,78,81,86]):
    note(96+j*.24,k,2.55,.17,'pan',-.36+.21*j)

# Early reflections and a short diffuse stereo tail.
for channel in (0,1):
    t = seconds(1.18)
    ir = rng.normal(size=t.size)*exp(-7*t)*np.clip((t-.017)/.03,0,1)
    ir = np.convolve(ir,[.1,.2,.4,.2,.1],'same')
    ir *= .53/np.linalg.norm(ir)
    for delay in [.021,.043,.073,.097]:
        ir[round(sr*(delay+channel*.005))]+=.19
    size = length + t.size
    mix[:,channel] += np.fft.irfft(np.fft.rfft(space[:,channel],size)*np.fft.rfft(ir,size),size)[:length]

mix = np.tanh(mix*1.37)
mix *= .84/np.abs(mix).max()
mix[-sr:] *= np.linspace(1,0,sr)[:,None]**1.5
path = Path(__file__).resolve().parent / '成品' / '海风起跳.wav'
path.parent.mkdir(exist_ok=True)
with wave.open(str(path),'wb') as out:
    out.setparams((2,2,sr,0,'NONE','NONE'))
    out.writeframes(np.rint(mix*32767).astype('<i2').tobytes())

