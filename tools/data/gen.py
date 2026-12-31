import json,re,sys,math
from geo import *
P=json.load(open('prof.json')); REC={r[0]:r for r in tab}
en={}
for m in re.finditer(r'alt="([A-Z]+\d+A?) ([^" ]+?) ([A-Za-z][^"(]*?)\s*(?:\(|")',open('../hippo/newmain.html').read()): en.setdefault(m[1],m[3].strip())
for m in re.finditer(r'alt="([A-Z]+\d+A?) ([^" ]+?) ([A-Za-z][^"(]*?)\s*(?:\(|")',open('../hippo/transfer.html').read()): en.setdefault(m[1],m[3].strip())
FIX={'R01':'Guangci/Fengtian Temple','R03':'Taipei 101/World Trade Center','R08':'Chiang Kai-Shek Memorial Hall','G10':'Chiang Kai-Shek Memorial Hall','R22':'Beitou','R22A':'Xinbeitou','G03A':'Xiaobitan','R09':'NTU Hospital','O52':'St. Ignatius High School','Y20':'New Taipei Industrial Park','Y07':'Dapinglin'}
LHP={**{c:-1 for c in 'BR02 BR03 BR04 BR05 BR06 BR07 BR08 BR09 BR10 BR11 BR12 Y08 Y09 Y10 Y15 Y16 Y17 Y18 Y19 Y20 R23 R24 R25 R26 R27 G02 G03 G13'.split()},'Y11':-1,'G03A':-1}
# 手寫：圖面方向與本線月台不同向的轉乘站
HS={'BR01':[-1],'BR04':[-1],'BR06':[-1],'BR07':[-1],'BR08':[-1,1],'BR09':[1],'BR10':[-1],'BR11':[1],'BR12':[-1],'BR15':[1,-1],'BR17':[1,-1],'BR18':[1,-1],'BR19':[1,-1],'BR20':[1,-1],'BR21':[1,-1],'BR23':[-1],'Y09':[1],'Y10':[-1],'Y11':[-1],'Y15':[-1],'Y16':[1],'Y18':[1],'Y19':[1],'R23':[-1,1],'R24':[-1,1],'R25':[-1,1],'R26':[-1,1],'R27':[-1,1],'G03A':[-1]}
HAND={
 'R10':dict(st=['E.150.215','B.330.265','E.440.505','B.600.535','B.800.735'],lift=.665,pay=[.11,.87],ex={'M1':.93,'M2':.98,'M3':.03,'M4':.0,'M5':.065},el=['M3'],info=[.14,.84],wc=.72,lock=.3,aed=.9,water=.88),
 'R11':dict(st=['B.300.235','B.700.765'],lift=.5,pay=[.17,.83],ex={'1':.05,'4':.11,'2':.90,'3':.96},el=['1'],info=[.2,.8],wc=.92,lock=.88,aed=.84,water=.86),
 'R13':dict(st=['B.330.265','B.660.725'],lift=.5,pay=[.2,.8],ex={'1':.04,'2':.10,'3':.88,'4':.95},el=['4'],info=[.22,.78],wc=.84,lock=.8,aed=.87,water=.93),
 'O07':dict(st=['B.390.325','B.610.675'],lift=.5,pay=[.24,.76],ex={'1':.03,'2':.09,'5':.17,'7':.81,'6':.86,'4':.91,'3':.97},el=['2','3'],info=[.2,.8],wc=.06,lock=.88,aed=.345,water=.12)}
def levels(p): return p['ys']
def station(c):
    _,zh,im,fl,ty,ex,a,b,tr=REC[c]; p=P[im]; fl=int(fl); ys=p['ys']; ex=ex.split(); ln=re.match('[A-Z]+',c)[0]
    if ex==['0']: ex=[]
    o=dict(c=c,zh=zh,en=FIX.get(c) or en.get(c,'?'),tr=tr.split(),ty=ty)
    if o['en']=='?': print('NOEN',c)
    lab=[b,a] if fl else [a,b]; o['lb']=lab
    col={'R':'R','G':'G','O':'O','BR':'B','Y':'Y','BL':'B'}[ln]
    if c=='G03A': col='L'
    if c=='R22A': col='P'
    if c in HAND: o['r']=HAND[c]; o['ty']='U'; return o
    grey=[l for l in p['lv'] if l[0]=='K']; mine=[l for l in p['lv'] if l[0][0]==col or (col=='B' and l[0] in('BR','BL','B')) or (col=='R' and l[0]=='r')]
    ny=lambda y:min(range(len(ys)),key=lambda i:abs(ys[i]-y)); 
    # 合併雙色線造成的假樓層
    al=list(range(len(ys)))
    for i in range(1,len(ys)):
        if ys[i]-ys[i-1]<26: al[i]=al[i-1]
    A=lambda i:al[int(i)]
    lk=[]  # t,ftop,fbot,ltop,lbot
    for t,bo,i,j,s in p['esc']: lk.append(['B' if s else 'E',t,bo,A(i),A(j)])
    for t,bo,i,j in p['st']:
        if A(i)==A(j): continue
        if any(q[0]=='B' and q[3]==A(i) and q[4]==A(j) and abs((q[1]+q[2])/2-(t+bo)/2)<.05 and (q[1]-q[2])*(t-bo)>0 for q in lk): continue
        lk.append(['S',t,bo,A(i),A(j)])
    for x,i,j,h in p['lad']: lk.append(['C',x,x,A(i),A(j)])
    lf=[[x,A(i),A(j)] for x,i,j in p['lift']]
    pl=sorted({A(ny(l[1])) for l in mine})
    if not pl and ty=='U': pl=[A(len(ys)-1)]; mine=[l for l in p['lv'] if A(ny(l[1]))==pl[0]]
    if not pl: print('NOPL',c,p['lv']); return o
    lo,hi=min(l[2] for l in p['lv']),max(l[3] for l in p['lv'])
    if ty in('U','I') and ln in('O','G','R','BL'): 
        g=[l for l in mine if A(ny(l[1]))==pl[-1]]; lo,hi=min(l[2] for l in g),max(l[3] for l in g)
    n=lambda f:round(max(0,min(1,(1-(f-lo)/(hi-lo)) if fl else (f-lo)/(hi-lo))),3)
    eq={k:[n(x) for x,i in p[k]] for k in('info','wc','lock','aed','water')}
    exs=[[e,n(x)] for e,(x,i) in zip(ex,p['ex'])]
    elx=[n(x) for x,i,j in lf if i==0]
    if ty=='U':
        t=pl[-1]; S=[q for q in lk if q[4]==t]; Lf=[q for q in lf if q[2]==t] or [q for q in lf]
        st=[]
        for q in S:
            f0,f1=n(q[2]),n(q[1])
            if q[0]=='C': f1=f0+(.065 if f0<.5 else -.065)
            st.append([q[0],f0,f1])
        r=dict(lift=n(Lf[0][0]))
        ext=[v for q in st for v in q[1:]]+[r['lift']]
        le=[e for e in exs if e[1]<=(min(ext)+max(ext))/2]; he=[e for e in exs if e not in le]
        if not exs: le,he=[['',.05]],[]
        mn,mx=min(ext),max(ext); a0=.16 if le else .06; b0=.84 if he else .94
        if mn<a0 or mx>b0:
            A0,B0=max(mn,a0),min(mx,b0); sc=(B0-A0)/max(mx-mn,.01); g=lambda f:A0+(f-mn)*sc
            st=[[t_,g(x),g(x)+(y-x)] for t_,x,y in st]; r['lift']=g(r['lift'])
        ext=[v for q in st for v in q[1:]]+[r['lift']]; mn,mx=min(ext),max(ext)
        r['pay']=[round(mn-.055,3) if le else None,round(mx+.055,3) if he else None]
        E={}
        def spread(L,x0,x1):
            if not L: return
            w=x1-x0; L=sorted(L,key=lambda e:e[1])
            for k,e in enumerate(L): E[e[0]]=round(x0+w*(k+.5)/len(L),3) if len(L)*.036>w or max(z[1] for z in L)>x1 or min(z[1] for z in L)<x0 or any(abs(u[1]-v[1])<.034 for u,v in zip(L,L[1:])) else e[1]
        if le: spread(le,0.0,r['pay'][0]-.03)
        if he: spread(he,r['pay'][1]+.03,1.0)
        r['ex']=E; r['el']=[min(E,key=lambda k:abs(dict((e[0],e[1]) for e in (le+he))[k]-x)) for x in elx] if elx else list(E)[:1]
        r['el']=sorted(set(r['el'])); r['st']=[f"{t_}.{max(10,min(990,round(x*1000))):03d}.{max(5,min(995,round(y*1000))):03d}" for t_,x,y in st]; r['lift']=round(r['lift'],3)
        r['info']=eq['info'][:2] or [round((r['pay'][0] or r['pay'][1]),3)]; r['wc']=(eq['wc'] or [.6])[0]; r['lock']=(eq['lock'] or [.2])[0]; r['aed']=(eq['aed'] or [.5])[0]; r['water']=(eq['water'] or [.8])[0]
        o['r']=r; return o
    if ty=='E': o['hb']=[sorted([n(l[2]),n(l[3])]) for l in grey if A(ny(l[1]))==1 and l[3]-l[2]>.12]
    if c in('R08','G10'): lk=[q for q in lk if q[3:]!=[1,4]]+[['B',.146,.241,1,2]]
    o['pl']=pl; o['lv']=len(ys); o['nf']=sorted(set(al)); o['lk']=[[q[0],n(q[1]),n(q[2]),q[3],q[4]] for q in lk]; o['lf']=[[n(x),i,j] for x,i,j in lf]; o['ex']=exs; o['eq']=eq; o['el']=elx
    if ty in('SO','SD','SU'):
        y=pl[0]; seg=sorted([l[2:4] for l in mine]); 
        # 兩半
        gap=max(((b0[0]-a0[1],i) for i,(a0,b0) in enumerate(zip(seg,seg[1:]))),default=(0,0))[1]
        if len(seg)>1: H=[[seg[0][0],seg[gap][1]],[seg[gap+1][0],seg[-1][1]]]
        else: H=[[seg[0][0],seg[0][1]]]
        o['lh']=LHP.get(c,1); m=(H[0][1]+H[1][0])/2 if len(H)>1 else 1
        side=lambda x: o['lh'] if x<m else -o['lh']
        nn=lambda x:(lambda h:round(max(.05,min(.95,(x-h[0])/(h[1]-h[0]))),3))(H[0 if x<m else -1])
        o['hs']=HS[c] if c in HS else sorted({side((l[2]+l[3])/2) for l in grey if A(ny(l[1]))==y and l[3]-l[2]>.04})
        o['sd']=[[q[0],side(q[1]),nn(q[1]),nn(q[2]),q[3],q[4]] for q in lk if y in(q[3],q[4])]; o['sl']=[[side(x),nn(x),i,j] for x,i,j in lf if i<=y<=j]
        for k in('lk',): o.pop(k)
    return o
if __name__=='__main__':
    LD={'BL':('full_BL.json',199038,rng('BL',1,23)),'R':('full_R.json',5378981,rng('R',1,28)),'G':('full_G.json',4250356,rng('G',1,19)),'O':('full_OH.json',4250353,rng('O',1,21)),'O2':('full_OL.json',4250352,rng('O',1,12)+rng('O',50,54)),'BR':('full_BR.json',4264892,rng('BR',1,24)),'Y':('full_Y.json',3322093,rng('Y',7,20)),
     'R2':('xbt.json',0,['R22','R22A']),'G2':('xbtan.json',0,['G03','G03A'])}
    for c in rng('BL',1,23): 
        if c not in REC: REC[c]=[c,{'BL12':'台北車站'}.get(c),'','0','U','','','','']; 
    BLN={'BL01':'頂埔','BL02':'永寧','BL03':'土城','BL04':'海山','BL05':'亞東醫院','BL07':'板橋','BL08':'新埔','BL09':'江子翠','BL10':'龍山寺','BL12':'台北車站','BL13':'善導寺','BL14':'忠孝新生','BL15':'忠孝復興','BL16':'忠孝敦化','BL17':'國父紀念館','BL18':'市政府','BL19':'永春','BL20':'後山埤','BL21':'昆陽','BL22':'南港','BL23':'南港展覽館'}
    for c,z in BLN.items(): REC[c][1]=z; tab.append(REC[c])
    picks={'R2':lambda N,W:[W[i] for i in(131588134,50893522,24836068,198456583)],'G2':lambda N,W:[W[i] for i in(197826399,197877605,1243635764,1480712710,106273076) if i in W]}
    for k,(f,rid,codes) in LD.items():
        r=line(k,f,rid,codes,picks.get(k)); 
        if not r: continue
        p,s,out=r
        if k=='G2':
            N,W,_=load(f); q=lambda i,rev=0:[(xy(N[n]),kind(W[i]['tags'])) for n in (W[i]['nodes'][::-1] if rev else W[i]['nodes'])]
            p=q(197826392)+q(197826399)+[((x,y),'T') for x,y in((1930,-6838),(1850,-6862),(1770,-6842),(1690,-6795),(1600,-6735),(1500,-6665))]+q(1243635764)+q(197877605)+q(1480712710)
            s=dist(p); out=[proj(p,s,(2314,-6094)),proj(p,s,(1069,-6456))]; print('G2',out)
        pts=[];last=None
        for (q,kd),d in zip(p,s):
            if last is None or d-last>6 or kd!=pts[-1][2]: pts.append([round(q[0],1),round(q[1],1),kd]); last=d
        S=[] if k=='BL' else [station(c) for c in codes]
        geo=dict(p=[v for q in pts for v in q[:2]],k=''.join(q[2] for q in pts),s=[round(x[1],1) for x in out])
        if k=='BL': S=[station(c) if c in('BL06','BL11') else dict(c=c) for c in codes]
        open(f'out_{k}.json','w').write(json.dumps(dict(geo=geo,st=S),ensure_ascii=False))
    # 寫出各線資料檔
    import os
    LK=json.load(open('looks.json')) if os.path.exists('looks.json') else {}
    BLD=json.load(open('bl.json')); T=dict(BL='BL',R='R',G='G',O='O',O2='O',BR='BR',Y='Y',R2='R',G2='G')
    for k in LD:
        d=json.load(open(f'out_{k}.json')); S=[]
        for s in d['st']:
            if k=='BL':
                b=BLD[s['c']]
                if 'ty' in s: s={**{x:b[x] for x in('c','zh','en','tr','nm','look') if x in b},**{x:v for x,v in s.items() if x not in('c','zh','en','tr')}}
                else: s=b
            elif s['c'] in LK: s['look']=LK[s['c']]
            S.append(s)
        d['st']=S
        dst='/home/user/bannan-line-sim/js/lines/'
        body='// 由 tools/data 產生：軌道走向取自 OpenStreetMap（ODbL），樓層與出入口量自官方車站剖面圖\nexport default {\ngeo: '+json.dumps(d['geo'],separators=(',',':'))+',\nst: [\n'+',\n'.join(json.dumps(s,ensure_ascii=False,separators=(',',':')) for s in S)+'\n]};\n'
        open(dst+k+'.js','w').write(body)
