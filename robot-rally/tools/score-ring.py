"""Render the original Bolt Cup theme. One pre-mixed track plays on the tablet."""
from pathlib import Path
import subprocess
import numpy as np

rate = 32000
beat = 60 / 125
intro = 8                        # two-bar brass call for the championship
loop = 64                        # sixteen bars
length = round((intro + loop) * beat * rate)
mix = np.zeros((length, 2))
rng = np.random.default_rng(1997)

def voice(start, duration, note, kind, gain, pan=0):
    n = max(1, round(duration * beat * rate))
    t = np.arange(n) / rate
    f = 440 * 2 ** ((note - 69) / 12)
    ph = 2 * np.pi * f * t
    env = np.minimum(t / .008, 1) * np.minimum((n / rate - t) / .045, 1)
    if kind == 'kick':
        wave = np.sin(2*np.pi*(44*t + 9*(1-np.exp(-26*t)))) * np.exp(-9*t)
    elif kind == 'steel':
        wave = sum(np.sin(ph*r)*np.exp(-t*(7+i*5))/(i+1) for i,r in enumerate([1,2.73,4.17,6.82]))
    elif kind in ('snare','hat'):
        noise = np.diff(rng.normal(size=n+1))*.35
        wave = noise*np.exp(-t*(22 if kind=='snare' else 48))
        if kind=='snare': wave += .68*np.sin(ph)*np.exp(-19*t)
    elif kind=='bass':
        wave = np.tanh(1.6*np.sin(ph)+.44*np.sin(2*ph)+.24*np.sin(3*ph))*np.exp(-1.8*t)
    else:
        env *= np.minimum(t / (.065 if kind=='horn' else .12),1)
        wave = sum((np.sin(ph*h)+.6*np.sin(ph*h*1.003)) / h**1.38 for h in range(1,7))
        wave *= .66 + .16*np.sin(4.7*t)
    start = round(start*beat*rate)
    signal=wave*env*gain
    for ch, volume in enumerate([np.sqrt((1-pan)/2),np.sqrt((1+pan)/2)]):
        # Fold ringing tails across the loop seam.
        end=min(n,length-start)
        mix[start:start+end,ch] += signal[:end]*volume
        if end<n:
            i=round(intro*beat*rate)
            mix[i:i+n-end,ch] += signal[end:]*volume

for when,note,dur in [(0,38,1.8),(2,45,.7),(2.75,48,.9),(4,50,2),(6,45,.65),(7,50,.8)]:
    for semitone,pan in [(0,-.25),(7,.32),(12,.1)]:
        voice(when,dur,note+semitone,'horn',.19,pan)
    voice(when,.95,40,'kick',.85)
for j in range(8): voice(j+.5,.32,64+j%3,'steel',.18,(-1)**j*.58)

roots=[38,38,34,36,38,41,34,33,38,38,34,36,43,41,36,33]
for bar,root in enumerate(roots):
    b=intro+bar*4
    for off in [0,1.5,2.75]: voice(b+off,.78,40,'kick',.82)
    for off in [1,3]: voice(b+off,.56,48,'snare',.46)
    for j in range(8):
        voice(b+j*.5,.3,80,'hat',.13 if j%2 else .08, .38*(-1)**j)
    for off,transpose in [(0,0),(.75,0),(1.5,7),(2,0),(2.75,12),(3.5,7)]:
        voice(b+off,.46,root-12+transpose,'bass',.47)
    for off in [.5,2.5]+([3.25,3.75] if bar%4==3 else []):
        voice(b+off,.68,root+24,'steel',.14,-.5 if off<2 else .5)
    for off,interval,duration in ([(0,12,.82),(1.5,15,.72),(2.5,19,1.32)] if bar%2==0
                                 else [(0,17,1.45),(2,12,1.6)]):
        voice(b+off,duration,root+interval,'horn',.15,-.28)
        if bar>=8: voice(b+off,duration,root+interval+7,'horn',.105,.36)
    voice(b,3.95,root+7,'strings',.082,.62)

mix=np.tanh(mix*1.08)
pcm=(mix*28000).astype('<i2')
out=Path(__file__).resolve().parents[1]/'art'/'ring-score.m4a'
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','s16le','-ar',str(rate),'-ac','2',
                '-i','pipe:0','-c:a','aac','-b:a','112k','-brand','mp42','-movflags','+faststart',str(out)],input=pcm.tobytes(),check=True)
