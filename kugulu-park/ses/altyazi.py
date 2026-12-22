import json,os,sys; sys.path.insert(0,os.path.dirname(__file__)); from zaman import VO
d=os.path.dirname(os.path.abspath(__file__)); N=[v[2] for v in VO[1:]]+[1e9]
C=[[round(t,2),round(min(t+b-a+.25,n-.4),2),l] for (a,b,t,l),n in zip(VO,N)] # bir satır tamamen silinmeden sonraki girmez
json.dump(C,open(f'{d}/altyazi.json','w'),ensure_ascii=False)
f=lambda x:f"{int(x//3600):02}:{int(x//60%60):02}:{int(x%60):02},{int(round(x%1*1000)):03}"
open(f'{d}/../../video/kugulu-park.srt','w').write('\n'.join(f"{i+1}\n{f(a)} --> {f(b)}\n"+'\n'.join(l)+'\n' for i,(a,b,l) in enumerate(C)))
