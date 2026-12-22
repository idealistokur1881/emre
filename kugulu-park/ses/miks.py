import sys,os,numpy as np,subprocess
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from scipy.io import wavfile
from scipy.signal import fftconvolve
from efekt import *
from zaman import VO
import warnings; warnings.filterwarnings('ignore')
stem,out=sys.argv[1],sys.argv[2]; here=os.path.dirname(os.path.abspath(__file__))
def ir(rt,pre,lo,hi,seed): # yankı: üstel sönen gürültü, tiz daha hızlı söner
    r=np.random.default_rng(seed); n=int(SR*rt*1.25); t=np.arange(n)/SR; o=[]
    for _ in range(2): x=r.standard_normal(n); y=lp(x,1800)*10**(-3*t/rt)+hp(x,1800)*10**(-3*t/(rt*.55))*.55; y=hp(lp(y,hi),lo); y/=np.sqrt((y**2).sum()); o.append(np.concatenate([np.zeros(int(SR*pre)),y]))
    return np.stack(o,1)
def rev(x,I): return np.stack([fftconvolve(x[:,c],I[:,c])[:L] for c in(0,1)],1)
hall=ir(2.6,.022,180,7500,1); open_=ir(1.7,.03,300,6000,2); room=ir(.55,.008,220,6500,3)
db=lambda x:10**(x/20)
# müzik
G={'yay':(1.5,0,.34),'piyano':(4.6,-.1,.30),'arp':(1.75,.30,.30),'flut':(3.7,-.18,.34),'cel':(3.1,.35,.46),'kutu':(5.8,-.3,.46),'cello':(2.5,.22,.30),'pizz':(3.5,-.22,.24),'glock':(3.8,.4,.42),'klar':(5.0,.18,.28),'keman':(2.7,-.3,.38),'fagot':(1.5,.12,.22),'santur':(5.4,-.35,.38),'timp':(1.5,0,.36),'korno':(1.8,.15,.42),'koro':(.95,0,.50)}
dry=np.zeros((L,2)); wet=np.zeros((L,2))
for k,(g,pan,w) in G.items():
    r,a=wavfile.read(f'{stem}/{k}.wav'); a=a.astype(float); a=np.pad(a,((0,max(0,L-len(a))),(0,0)))[:L]; a=np.stack([a[:,0]*np.sqrt(1-pan)+0*a[:,1],a[:,1]*np.sqrt(1+pan)],1); a=hp(a,60 if k in('timp','piyano','cello','fagot') else 110); dry+=a*g; wet+=a*g*w
mus=dry+rev(wet,hall)*1.0
amb,fx,far,H=buildSFX()
mus*=np.interp(TT,[0,7,8.5,24,26,29,67,68.5,78,83,90,96],db(np.array([6.5,6.5,0,1.5,3,1,0,6.5,4.5,1.5,0,-1.5])))[:,None]
under=win(46.35,50.05,.8,.35)[:,None] # su altı: her şey boğuklaşır
mus=mus*(1-under)+lp(mus,520,3)*under*1.5; keep=fx*1.; amb=amb*(1-.6*under)
hush=1-.80*win(26.35,27.2,.35,.35); mus*=hush[:,None]; amb*=(1-.5*win(26.35,27.2,.35,.35))[:,None]
# anlatım
raw=subprocess.run(['ffmpeg','-v','error','-i',f'{here}/anlatim.mp3','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout; v=np.frombuffer(raw,'<f4').astype(float)
v=hp(v,75); v=v+bp(v,2600,5200,1)*.22-bp(v,220,420,1)*.12
env=np.sqrt(lp(v**2,18,1).clip(1e-12)); tgt=.14; gain=np.where(env>.02,(np.maximum(env,.02)/tgt)**-.6,(.02/tgt)**-.6*(env/.02).clip(.3,1)); v=v*lp(gain,14,1)
voc=np.zeros(L); duck=np.zeros(L)
for a,b,t,_ in VO:
    i,j=int(a*SR),min(len(v),int(b*SR)); y=v[i:j].copy(); y*=.115/np.sqrt((y[np.abs(y)>.01]**2).mean()); f=int(.02*SR); y[:f]*=np.linspace(0,1,f); y[-f*2:]*=np.linspace(1,0,f*2); k=int(t*SR); voc[k:k+len(y)]+=y; duck=np.maximum(duck,ramp(TT,t-.35,t-.02)*(1-ramp(TT,t+b-a+.12,t+b-a+.95)))
vs=np.stack([voc,voc],1); vs=vs+rev(vs,room)*.10+rev(vs,hall)*.035
rms=lambda x:np.sqrt((x[np.abs(x).max(1)>1e-3]**2).mean())
vs*=db(-18)/rms(vs); mus*=db(-21.5)/rms(mus)
mus=mus*(1-.42*win(91.0,93.0,.5,.9))[:,None]; mdk=mus-bp(mus,900,5200,1)*(.5*duck)[:,None] # konuşurken müzikte ünsüzlere yer aç
mix=vs+mdk*(1-.66*duck)[:,None]+(amb*2.2+fx*1.15+(far*.45+rev(far,open_)*1.05)+(H*.8+rev(H,hall)*.35))*(1-.38*duck)[:,None]
mix*=(ramp(TT,0,.25)*(1-ramp(TT,94.9,95.98)))[:,None]
peak=np.abs(mix).max(); mix=np.tanh(mix/peak*1.15)/np.tanh(1.15)*.9 if peak>.9 else mix
wavfile.write(out,SR,mix.astype('f4'))
if len(sys.argv)>3:
    for n,x in(('ses',vs),('muzik',mus),('efekt',amb+fx+far+H)): wavfile.write(f'{sys.argv[3]}/{n}.wav',SR,x.astype('f4'))
S=lambda x,a,b:20*np.log10(np.sqrt((x[int(a*SR):int(b*SR)]**2).mean())+1e-9)
rest=mdk*(1-.66*duck)[:,None]+(amb*2.2+fx*1.15+far+H)*(1-.38*duck)[:,None]
print('ses/arka plan dB:',[(l[0][:12],round(S(vs,t,t+b-a)-S(rest,t,t+b-a),1)) for a,b,t,l in VO])
print('tepe',round(peak,2)); print(' sn     ses  müzik ortam efekt')
for a in range(0,96,4): print(f'{a:3d} {S(vs,a,a+4):7.1f}{S(mus,a,a+4):7.1f}{S(amb,a,a+4):7.1f}{S(fx+far+H,a,a+4):7.1f}')
