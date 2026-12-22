# "Kuğu Valsi" — özgün beste. 3/4, 90 BPM: bir ölçü = 2 sn, kesmeler ölçü başında.
import mido, os, subprocess, sys, random, numpy as np
from scipy.io import wavfile
SF='/usr/share/sounds/sf3/MuseScore_General_Full.sf3'; B=60/90
N={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def p(s):
    if isinstance(s,int): return s
    a=N[s[0]]; i=1
    while s[i] in '#b': a+=1 if s[i]=='#' else -1; i+=1
    return a+12*(int(s[i:])+1)
T={} # kanal -> [(başlangıç_sn, süre_sn, nota, hız)]
CC={}
R=random.Random(7)
def n(inst,bar,beat,dur,pitch,vel,hum=.012):
    for q in (pitch if isinstance(pitch,(list,tuple)) else [pitch]):
        T.setdefault(inst,[]).append((max(0,(bar-1)*3*B+beat*B+R.uniform(-hum,hum)),dur*B*.98,p(q),int(max(1,min(127,vel+R.uniform(-5,5))))))
def mel(inst,bar,notes,vel,tr=0):
    b=0
    for d,q in notes:
        if q: n(inst,bar+int(b//3),b%3,d,p(q)+tr,vel+(4 if b%3==0 else 0))
        b+=d
def swell(inst,pts): CC.setdefault(inst,[]).extend(pts)
CH={'D':['D3','A3','D4','F#4'],'Bm':['B2','F#3','B3','D4'],'G':['G2','D3','G3','B3'],'D/F#':['F#2','A3','D4','F#4'],'Em':['E3','G3','B3','E4'],'A7':['A2','E3','G3','C#4'],'A':['A2','E3','A3','C#4'],
    'C':['C3','G3','C4','E4'],'D7':['D3','A3','C4','F#4'],'Am':['A2','E3','A3','C4'],'F#':['F#2','C#3','F#3','A#3'],'Gmaj':['G2','D3','F#3','B3'],'Asus':['A2','E3','A3','D4'],'G/B':['B2','D3','G3','B3'],'Bm/D':['D3','F#3','B3','D4']}
def harp(bar,ch,vel,up=0,six=True):
    c=[p(x)+up for x in CH[ch]]; seq=[c[0],c[1],c[2],c[3],c[2],c[1]] if six else [c[0],c[2],c[3]]
    for i,q in enumerate(seq): n('arp',bar,i*3/len(seq),1.6,q,vel-(i%2)*8+(6 if i==0 else 0))
def pad(inst,bar,ch,vel,bars=1,up=0): n(inst,bar,0,3*bars*1.02,[p(x)+up for x in CH[ch]],vel,0)
def waltz(bar,ch,vel): # pizz bas + iki akor
    c=[p(x) for x in CH[ch]]; n('pizz',bar,0,.9,c[0],vel+12); [n('pizz',bar,b,.6,c[1:],vel-10) for b in (1,2)]
M1=[(2,'F#5'),(1,'E5'),(2,'D5'),(1,'A4'),(1,'B4'),(1,'D5'),(1,'G5'),(3,'F#5')]
M2=[(2,'G5'),(1,'F#5'),(1.5,'E5'),(.5,'D5'),(1,'B4'),(1,'A4'),(1,'D5'),(1,'E5'),(3,'D5')]
# 1-4  Açılış: sis
pad('yay',1,'Bm/D',34,2); pad('yay',3,'G',36,1); pad('yay',4,'Asus',40,1)
mel('piyano',1,[(1,None),(1,'F#5'),(1,'A5'),(3,'D6'),(1,None),(1,'B4'),(1,'D5'),(1,'G5'),(1,'E5'),(1,'A5')],50)
mel('piyano',1,[(3,'D3'),(3,'B2'),(3,'G2'),(3,'A2')],42)
# 5-8  İlkbahar: tema flütte
for i,c in enumerate(['D','Bm','G','D/F#']): harp(5+i,c,58); pad('yay',5+i,c,40,1,12 if i%2 else 0)
mel('flut',5,M1,80); mel('cel',7,[(1,None),(1,'D6'),(1,'G6'),(1,'F#6'),(1,'A6'),(1,'D7')],38)
# 9-12  Yuva: ninni (müzik kutusu)
for i,c in enumerate(['Em','G','A7','D']): harp(9+i,c,42,0,False); pad('yay',9+i,c,38)
mel('kutu',9,M2,62,12); mel('cello',9,[(3,'B3'),(3,'D4'),(3,'C#4'),(3,'A3')],46)
# 13-15 Yumurta: merak, sessizlik, mucize
for b in range(3): n('pizz',13,b,.4,['A3'] if b else ['A2'],44)
n('pizz',14,0,.4,'Bb2',46); n('pizz',14,.5,.4,'A3',36)
for i,q in enumerate(['A4','D5','E5','F#5','A5','D6','E6','F#6','A6','D7']): n('cel',14,1.95+i*.115,1.8,q,40+i*3)
pad('yay',15,'D',50); harp(15,'D',50,12); mel('flut',15,[(1,'F#5'),(1,'A5'),(1,'D6')],66)
# 16-17 İlk yüzüş: oyunbaz (atlamalar 30.7 31.5 32.2 33.1)
for b,c in ((16,'G'),(17,'A7')): waltz(b,c,50)
for t,q in ((30.7,'G5'),(31.5,'B5'),(32.2,'D6'),(33.1,'G6')): T.setdefault('glock',[]).append((t,.9,p(q),62)); T.setdefault('klar',[]).append((t-.32,.14,p(q)-13,52)); T['klar'].append((t-.16,.14,p(q)-12,60))
# 18-25 Yaz: sol majörde tam vals
S=['G','Em','C','G/B','Am','C','D7','G']
for i,c in enumerate(S): waltz(18+i,c,58); pad('yay',18+i,c,46 if i<5 else 40); harp(18+i,c,40,12)
mel('klar',18,M1,78,5); mel('keman',18,M1,56,17-12); mel('klar',22,M2[:5],72,5)
mel('flut',20,[(1,None),(.5,'E6'),(.5,'D6'),(1,'C6'),(2,'D6'),(1,None)],56)
mel('fagot',23,[(1,'C3'),(.5,None),(.5,'E3'),(1,'G3'),(1,'F#3'),(.5,'D3'),(.5,'F#3'),(1,'A3'),(2,'G3'),(1,'G2')],84)
mel('glock',23,[(1,None),(.5,'E6'),(.5,'G6'),(1,'E6'),(1,None),(.5,'F#6'),(.5,'A6'),(1,'C7'),(3,'B6')],36)
# 26-27 Akşam: santur + çello
pad('yay',26,'Em',46); pad('yay',27,'F#',46); mel('cello',26,[(2,'G4'),(1,'E4'),(2,'F#4'),(1,'E4')],78)
for i,q in enumerate(['E5','G5','B5','G5','E5','B4','C#5','F#5','A#5','F#5','C#5','A#4']): n('santur',26,i*.5,1.2,q,40+(i%6==0)*10)
# 28-34 Sonbahar: si minör, çello
A=['Bm','G','Em','F#','Em','A','Bm']
for i,c in enumerate(A): pad('yay',28+i,c,48+max(0,i-2)*6); harp(28+i,c,46+i*3)
mel('cello',28,[(2,'D4'),(1,'C#4'),(2,'B3'),(.5,'A3'),(.5,'B3'),(1,'G3'),(1,'B3'),(1,'E4'),(1.5,'D4'),(.5,'C#4'),(1,'A#3')],88)
mel('cello',32,[(1,'E4'),(1,'F#4'),(1,'G4'),(1,'A4'),(1,'B4'),(1,'C#5'),(3,'D5')],92); mel('keman',32,[(1,'E5'),(1,'F#5'),(1,'G5'),(1,'A5'),(1,'B5'),(1,'C#6'),(2,'D6'),(1,'B5')],80)
mel('santur',28,[(1,None),(.25,'F#5'),(.25,'G5'),(.5,'F#5'),(1,None),(1,None),(.25,'D5'),(.25,'E5'),(.5,'D5'),(1,None),(1,None),(.25,'B4'),(.25,'C#5'),(.5,'B4'),(1,None)],52)
for i in range(8): n('timp',33,i*.375,.5,'A2' if i<8 else 'D2',36+i*7)
n('timp',34,0,2,'B2',88); n('korno',33,0,3,['A3','E4'],70); n('korno',34,0,2.6,['B3','F#4'],72)
# 35-37 Kış: çelesta, donmuş yaylılar
pad('yay',35,'Bm',34,1,12); pad('yay',36,'Gmaj',34,1,12); pad('yay',37,'Em',34,1,12)
mel('cel',35,[(1,None),(1,'F#6'),(1,'E6'),(2,'D6'),(1,'A5'),(1,'B5'),(1,'D6'),(1,'G6')],50); mel('kutu',35,[(1.5,None),(1.5,'B6'),(1.5,None),(1.5,'F#6'),(1.5,None),(1.5,'E6')],32)
# 38-42 Uyku: piyano ninnisi, sonunda beyaza açılır
mel('piyano',38,M1[:8]+[(1,'A4'),(1,'B4'),(1,'D5')],56)
for i,c in enumerate(['Bm','G','D','A']):
    k=[p(x) for x in CH[c]]; n('piyano',38+i,0,2.8,k[0],44); n('piyano',38+i,1,1.8,k[1],34); n('piyano',38+i,2,1,k[2:],30); pad('yay',38+i,c,30+i*4)
T['piyano']=[x for x in T['piyano'] if not (x[0]>79.9 and x[0]<81.9 and x[2]==p('F#5'))]
n('piyano',42,0,3,['D3','A3','F#5','D5'],60); pad('koro',42,'D',62,1,12); pad('yay',42,'D',56); harp(42,'D',48,12)
# 43-45 Çözülme: yükseliş
for i,c in enumerate(['G','Em','Asus']): pad('yay',43+i,c,50+i*9); pad('koro',43+i,c,42+i*6,1,12); harp(43+i,c,50+i*7)
mel('korno',43,[(2,'B3'),(1,'D4'),(2,'G4'),(1,'F#4'),(3,'E4')],66); mel('keman',43,[(1,'B4'),(1,'D5'),(1,'G5'),(2,'B5'),(1,'G5'),(1,'A5'),(1,'B5'),(1,'C#6')],62)
for i in range(16): n('arp',45,1.2+i*.11,1.4,[p('A3'),p('B3'),p('D4'),p('E4'),p('F#4')][i%5]+12*(i//5),44+i*2)
# 46-48 Yeniden bahar: tema, tam kadans
for i,c in enumerate(['D','G','D']): pad('yay',46+i,c,58); pad('koro',46+i,c,46,1,12)
harp(46,'D',64); harp(47,'A7',58); waltz(46,'D',58); waltz(47,'A7',54)
F=[(2,'F#5'),(1,'E5'),(1,'A4'),(1,'D5'),(1,'E5'),(3,'D5')]
mel('flut',46,F,86); mel('keman',46,F,74); mel('klar',46,F,54,-12); mel('cel',47,[(1,None),(1,'E6'),(1,'A6'),(1,'D6'),(1,'F#6'),(1,'A6')],44); n('arp',48,0,3,['D2','A2','D3','F#3','A3','D4'],58); n('piyano',48,0,3,['D2','D3','A3'],52); n('timp',46,0,1.5,'D3',58)

PR={'yay':49,'piyano':0,'arp':46,'flut':73,'cel':8,'kutu':10,'cello':42,'pizz':45,'glock':9,'klar':71,'keman':40,'fagot':70,'santur':15,'timp':47,'korno':60,'koro':52}
if __name__=='__main__':
    out=sys.argv[1]; os.makedirs(out,exist_ok=True); procs=[]
    for k,ev in T.items():
        m=mido.MidiFile(ticks_per_beat=960); tr=mido.MidiTrack(); m.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo',tempo=1000000))
        E=[(0,0,mido.Message('program_change',program=PR[k])),(0,0,mido.Message('control_change',control=7,value=110)),(0,0,mido.Message('control_change',control=91,value=0))]
        sus=k in('yay','cello','keman','flut','klar','korno','koro')
        if sus: # nefes: her ölçüde hafif kabarma
            for i in range(0,960): t=i/10; E.append((t,1,mido.Message('control_change',control=11,value=int(96+18*np.sin(np.pi*((t%2)/2))))))
        for a,d,q,v in ev: E+=[(a,2,mido.Message('note_on',note=q,velocity=v)),(a+d*(1.03 if sus else 1),1,mido.Message('note_off',note=q,velocity=0))]
        E.sort(key=lambda e:(e[0],e[1])); last=0
        for t,_,msg in E: tk=int(round(t*960)); tr.append(msg.copy(time=max(0,tk-last))); last=max(last,tk)
        tr.append(mido.MetaMessage('end_of_track',time=960*4)); f=f'{out}/{k}.mid'; m.save(f)
        procs.append(subprocess.Popen(['fluidsynth','-ni','-R','0','-C','0','-g','0.6','-r','48000','-O','float','-T','wav','-F',f'{out}/{k}.wav',SF,f],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL))
        if len(procs)%4==0: [q.wait() for q in procs]
    [q.wait() for q in procs]
    for k in T: r,a=wavfile.read(f'{out}/{k}.wav'); print(k,len(T[k]),'nota',round(len(a)/r,1),'sn tepe',round(float(abs(a).max()),3))
