# Bütün ses efektleri sentez: hiçbir örnek (sample) kullanılmaz.
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR=48000; DUR=96.0; L=int(SR*DUR); RNG=np.random.default_rng(11)
def bp(x,a,b,o=2): return sosfilt(butter(o,[a,b],'band',fs=SR,output='sos'),x,axis=0)
def lp(x,f,o=2): return sosfilt(butter(o,f,'low',fs=SR,output='sos'),x,axis=0)
def hp(x,f,o=2): return sosfilt(butter(o,f,'high',fs=SR,output='sos'),x,axis=0)
def noise(n): return RNG.standard_normal(n)
def pink(n):
    f=np.fft.rfft(noise(n)); k=np.arange(len(f)); k[0]=1; y=np.fft.irfft(f/np.sqrt(k),n); return y/np.std(y)
def ramp(t,a,b): return np.clip((t-a)/(b-a),0,1)**2*(3-2*np.clip((t-a)/(b-a),0,1))
TT=np.arange(L)/SR
def win(a,b,fi=.6,fo=.6): return ramp(TT,a-fi/2,a+fi/2)*(1-ramp(TT,b-fo/2,b+fo/2))
class Bus:
    def __init__(s): s.x=np.zeros((L,2))
    def add(s,t,y,g=1.,pan=0.):
        i=int(t*SR)
        if i<0: y=y[-i:]; i=0
        n=min(len(y),L-i)
        if n<=0: return
        a=(pan+1)*np.pi/4; s.x[i:i+n,0]+=y[:n]*g*np.cos(a)*1.2; s.x[i:i+n,1]+=y[:n]*g*np.sin(a)*1.2
def slow(rate,seed): # yavaş rastgele zarf 0..1
    r=np.random.default_rng(seed); k=int(DUR*rate)+4; p=r.random(k); x=TT*rate; i=x.astype(int); f=x-i; f=f*f*(3-2*f); return p[i]*(1-f)+p[i+1]*f
# --- su ---
def blip(f0,dur,rise=1.6): # kabarcık: yükselen, sönen sinüs
    t=np.arange(int(SR*dur*5))/SR; f=f0*(1+(rise-1)*(1-np.exp(-t/dur))); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/dur)*np.minimum(1,t/.0015)
def plop(big=1.):
    y=np.zeros(int(SR*.9)); a=blip(360/big**.5,.055*big,2.1); y[:len(a)]+=a[:len(y)]
    for k in range(5): d=blip(RNG.uniform(700,1700)/big**.4,RNG.uniform(.012,.03),1.5); i=int(SR*(.05+RNG.random()*.28)); y[i:i+len(d)]+=d*RNG.uniform(.12,.35)
    n=bp(noise(int(SR*.25)),500,4200)*np.exp(-np.arange(int(SR*.25))/SR/.05); y[:len(n)]+=n*.10*big; return y
def halka(root=62): # mevsim halkası: damla + alt vuruş + cam ışıltısı
    n=int(SR*3.6); t=np.arange(n)/SR; y=np.zeros((n,2)); d=plop(1.7); y[:len(d)]+=d[:,None]*.9
    y+= (np.sin(2*np.pi*np.cumsum(72*np.exp(-t*1.2)+40)/SR)*np.exp(-t/.55))[:,None]*.55
    for i,s in enumerate([0,7,12,14,19,24,26,31]):
        f=440*2**((root+12+s-69)/12); i0=int(SR*(.10+i*.085)); tt=t[:n-i0]; g=(np.sin(2*np.pi*f*tt)+.35*np.sin(2*np.pi*f*2.76*tt)*np.exp(-tt/.18))*np.exp(-tt/(1.1-.07*i))*.085; a=(i%2*1.2-.6+1)*np.pi/4; y[i0:,0]+=g*np.cos(a); y[i0:,1]+=g*np.sin(a)
    w=np.stack([bp(noise(n),900,5200),bp(noise(n),900,5200)],1)*(np.exp(-((t-.75)/.42)**2)*.055)[:,None]; return y+w
# --- kuşlar ---
def cik(fs,durs,vib=0,vf=30,h=.18): # frekans noktaları arasında ıslık
    out=[]
    for (a,b),d in zip(fs,durs):
        n=int(SR*d); t=np.arange(n)/n; f=a+(b-a)*t+vib*np.sin(2*np.pi*vf*t*d); ph=2*np.pi*np.cumsum(f)/SR; out.append((np.sin(ph)+h*np.sin(2*ph))*np.sin(np.pi*np.clip(t,0,1))**.7)
    return np.concatenate(out)
def bastankara(): # iki heceli
    s=[]; f=RNG.uniform(.94,1.06)
    for _ in range(RNG.integers(2,5)): s+=[cik([(5200*f,5000*f)],[.08]),np.zeros(int(SR*.04)),cik([(3700*f,3600*f)],[.12]),np.zeros(int(SR*.07))]
    return np.concatenate(s)
def serce(): return np.concatenate([np.concatenate([cik([(3300,4500),(4500,2900)],[.025,.045],180,60),np.zeros(int(SR*RNG.uniform(.09,.22)))]) for _ in range(RNG.integers(2,6))])
def karatavuk():
    f=[1900,2300,1700,2500,2100,1500]; s=[]
    for _ in range(RNG.integers(4,7)): a=f[RNG.integers(6)]*RNG.uniform(.95,1.05); s+=[cik([(a,a*RNG.uniform(.85,1.25))],[RNG.uniform(.1,.24)],35,9,.08),np.zeros(int(SR*RNG.uniform(.02,.08)))]
    return np.concatenate(s+[cik([(4200,6200),(5800,3900)],[.05,.07],300,45)])
def kumru(): # guu-GUUUk-guk: Ankara parklarının sesi
    s=[]
    for f,d,g in ((470,.26,.6),(560,.52,1.),(475,.24,.7)): n=int(SR*d); t=np.arange(n)/SR; e=np.sin(np.pi*np.arange(n)/n)**.6; s+=[(np.sin(2*np.pi*np.cumsum(f*(1+.02*np.sin(2*np.pi*3*t)))/SR)+.12*np.sin(4*np.pi*f*t)+.03*lp(noise(n),900))*e*g,np.zeros(int(SR*.09))]
    return np.concatenate(s)
def civ(a=1.): # yavru kuğu
    f=RNG.uniform(2700,3300)*a; return cik([(f,f*1.32),(f*1.32,f*.86)],[.035,.075],60,40,.3)
def tik(f,d=.012): n=int(SR*.12); t=np.arange(n)/SR; return (np.sin(2*np.pi*f*t)*.7+bp(noise(n),f*.7,min(20000,f*2.4))*.8)*np.exp(-t/d)
def catlak(k,f=(1800,6500),d=.004,span=.12):
    y=np.zeros(int(SR*(span+.15)))
    for _ in range(k): c=tik(RNG.uniform(*f),RNG.uniform(d*.6,d*2)); i=int(SR*span*RNG.random()**1.4); y[i:i+len(c)][:len(y)-i]+=c[:max(0,len(y)-i)]*RNG.uniform(.3,1)
    return y
def hisirti(d,a,b,atk=.35): n=int(SR*d); t=np.arange(n)/n; return bp(pink(n),a,b)*np.where(t<atk,(t/atk)**1.6,((1-t)/(1-atk))**1.8)
def buildSFX():
    amb=np.zeros((L,2)); fx=Bus(); far=Bus()   # far: uzak, çok yankılı
    st=lambda f:np.stack([f(noise(L)),f(noise(L))],1)
    # su yatağı
    w=st(lambda x:bp(x,260,1500))*(.35+.65*slow(1.3,3))[:,None]*.020; amb+=w*(win(0,16)+win(30,44)+.8*win(50,68)+.25*win(68,84)+win(84,97)+.35*win(16,30))[:,None]
    act=lambda t:t<16 or 30<t<44 or 50<t<69 or t>84.5
    for _ in range(420):
        t=RNG.uniform(0,95.5)
        if act(t): fx.add(t,blip(RNG.uniform(380,1500),RNG.uniform(.010,.034),RNG.uniform(1.2,1.8)),RNG.uniform(.006,.026),RNG.uniform(-.8,.8))
    # şehir uğultusu + hava
    amb+=np.stack([lp(pink(L),190),lp(pink(L),190)],1)*.012*(1-.6*win(68,84))[:,None]
    # kuşlar
    def birds(a,b,rate,kinds,g):
        t=a
        while t<b: t+=RNG.exponential(1/rate); (t<b) and far.add(t,kinds[RNG.integers(len(kinds))](),g*RNG.uniform(.35,1),RNG.uniform(-.9,.9))
    birds(.3,8,.8,[karatavuk],.05); birds(8,20.9,1.7,[bastankara,serce,karatavuk],.055); birds(22.5,24,1.5,[serce,karatavuk],.05); birds(30,44,1.6,[bastankara,serce],.05); birds(85.5,95,1.7,[karatavuk,bastankara,serce],.055)
    for t in (13.6,37.4,42.6,57.2,93.7): far.add(t,kumru(),.075,-.45)
    # gece: cırcır böceği (21.3-22.4 ve 50-54)
    def cir(a,b,g):
        t=a
        while t<b:
            for k in range(3): n=int(SR*.022); e=np.sin(np.pi*np.arange(n)/n); far.add(t+k*.036,np.sin(2*np.pi*4350*np.arange(n)/SR)*e,g,.5 if int(t*7)%2 else -.5)
            t+=.30+RNG.random()*.05
    cir(21.2,22.5,.045); cir(23.0,23.5,.035); cir(50.2,54.6,.035)
    # yaz: ağustosböceği perdesi
    amb+=(st(lambda x:bp(x,4800,7600))*((.6+.4*np.sin(2*np.pi*27*TT))*(.3+.7*slow(.7,8)))[:,None])*.0065*(win(34.6,46.6,1.2,1.)+.5*win(50,54))[:,None]
    # rüzgâr
    g1=win(55,68,2,2)*(.25+.5*slow(.8,5))+win(62.2,67,1.2,1.6)*.9; amb+=np.stack([bp(pink(L),180,900),bp(pink(L),180,900)],1)*.040*g1[:,None]
    lf=np.stack([hp(noise(L),3200)*(RNG.random(L)>.9985),]*1,1)[:,0]; lf=bp(lf,2500,9000); amb+=np.stack([lf,np.roll(lf,900)],1)*.75*(g1+.05*win(54,62))[:,None]*.5
    g2=win(68.3,84.6,2,2)*(.2+.8*slow(.35,6)); amb+=np.stack([bp(pink(L),320,760),bp(pink(L),300,700)],1)*.026*g2[:,None]
    amb+=st(lambda x:bp(x,5000,11000))*.0011*win(69,82,2,3)[:,None]
    # halkalar
    H=np.zeros((L,2))
    for t,r,g in ((8.0,62,.62),(34.0,67,.55),(54.0,59,.60),(68.0,59,.60),(90.0,62,.70)): y=halka(r); i=int(t*SR); n=min(len(y),L-i); H[i:i+n]+=y[:n]*g
    # yumurta
    for t,g in ((25.0,.10),(25.06,.07),(25.7,.13),(25.77,.09),(26.35,.16),(26.42,.10)): fx.add(t,tik(900+RNG.random()*250,.018),g,-.05)
    fx.add(26.74,catlak(5,(2200,5200),.005,.05),.62); far.add(26.74,catlak(5,(2200,5200),.005,.05),.30); fx.add(26.95,catlak(7,(1800,6000),.004,.14),.30,.1); fx.add(27.19,catlak(20,(1200,6500),.006,.12),.42); fx.add(27.22,hisirti(.3,300,1800,.1),.05); fx.add(27.95,tik(700,.03),.12,.3)
    for t,g in ((28.47,.15),(28.62,.10),(28.97,.17),(29.37,.14),(29.5,.10)): fx.add(t,civ(),g,-.05); far.add(t,civ(),g*.4)
    # ilk yüzüş
    for i,t in enumerate((30.7,31.5,32.2,33.1)): fx.add(t,plop(1.05),.42,-.25+.1*i); fx.add(t-.33,civ(1.05),.12,-.3); fx.add(t+.03,hisirti(.35,1500,7000,.08),.028,-.2)
    def peeps(a,b,rate,g):
        t=a
        while t<b: t+=RNG.exponential(1/rate); (t<b) and fx.add(t,civ(RNG.uniform(.95,1.1)),g*RNG.uniform(.5,1),RNG.uniform(-.6,.6))
    peeps(30,34,1.8,.065); peeps(34.8,44.2,1.5,.055); peeps(50.3,53.6,.9,.04)
    for t in (39.4,39.75,40.1): fx.add(t,civ(),.13,-.35); fx.add(t+.1,hisirti(.22,900,5000,.3),.03,-.35)
    fx.add(38.75,plop(.8),.16,-.4)
    # yuva hışırtısı
    for t in (16.6,17.6,18.3,19.3): fx.add(t,catlak(26,(1500,5200),.003,.5),.045,RNG.uniform(-.3,.3)); fx.add(t,hisirti(.7,500,3000),.02)
    # gün/gece hızlanma esintisi
    for t in (21.15,22.35,22.95,23.45): fx.add(t-.25,hisirti(.75,300,2400,.55),.045)
    # su altı
    u=win(46.35,50.05,.9,.35); amb+=np.stack([lp(pink(L),230),lp(pink(L),230)],1)*.050*u[:,None]
    fx.add(46.3,hisirti(1.1,200,1500,.45),.10)
    for _ in range(95): t=RNG.uniform(46.8,49.9); fx.add(t,blip(RNG.uniform(260,900),RNG.uniform(.02,.05),1.5),RNG.uniform(.02,.07),RNG.uniform(-.7,.7))
    t=46.9
    while t<49.9: fx.add(t,lp(hisirti(.11,150,900,.3),700),.10,.35 if int(t/.139)%2 else -.4); t+=.139
    fx.add(48.62,plop(.9),.20,.35)
    for k in range(9): fx.add(48.85+k*.09,blip(520+k*50,.03,1.6),.10,.4)
    # kanat: her vuruşta iki süpürme
    for k in range(5):
        T=63.7+k/1.55
        for o,g in ((.06,1.),(.38,.75)):
            t=T+o
            if t<66.75: fx.add(t-.08,hisirti(.42,110,620,.45),.30*g); fx.add(t-.04,hisirti(.36,700,2600,.45),.060*g,.15); fx.add(t+.10,hisirti(.30,2500,9000,.15),.028*g,-.15)
    for t in (64.0,64.65,65.3,65.95): fx.add(t,plop(1.4),.16,RNG.uniform(-.4,.4))
    fx.add(66.75,hisirti(.5,300,2600,.25),.10); fx.add(67.1,hisirti(.4,900,4000,.3),.05)
    # donma ve çözülme
    for _ in range(46): t=68.4+3.2*RNG.random()**1.3; far.add(t,catlak(3,(2600,8200),.006,.05),RNG.uniform(.015,.06),RNG.uniform(-.9,.9))
    for t,g in ((84.45,.34),(85.2,.24),(85.75,.16)): far.add(t,catlak(9,(420,2100),.02,.18),g,RNG.uniform(-.4,.4)); fx.add(t,lp(catlak(4,(200,700),.03,.05),900),g*.8)
    for _ in range(34): t=RNG.uniform(85.4,90); fx.add(t,blip(RNG.uniform(900,2200),.012,1.5),RNG.uniform(.03,.09),RNG.uniform(-.8,.8))
    # ağaran tüyler
    for i in range(14):
        f=440*2**((74+[0,4,7,9,12,16,19][i%7]-69)/12); n=int(SR*1.4); tt=np.arange(n)/SR; far.add(80.6+i*.17,np.sin(2*np.pi*f*tt)*np.exp(-tt/.4)*np.minimum(1,tt/.01),.020+.0012*i,(-1)**i*.5)
    fx.add(80.4,hisirti(2.6,1800,6500,.6),.020)
    fx.add(83.1,hisirti(.5,400,2400,.3),.05)
    return amb,fx.x,far.x,H
