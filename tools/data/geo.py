import json,math
tab=[l.rstrip('\n').split('|') for l in open('tab.txt') if l[0]!='#']
names={}
def load(f): 
    d=json.load(open(f)); N={};W={};R={}
    for e in d['elements']: {'node':N,'way':W,'relation':R}[e['type']][e['id']]=e
    return N,W,R
k=111320; lat0,lon0=25.03,121.52
xy=lambda n:((n['lon']-lon0)*k*math.cos(math.radians(lat0)),(n['lat']-lat0)*110850)
def kind(t):
    if t.get('tunnel') and t['tunnel']!='no' : return 'T'
    if t.get('bridge') and t['bridge']!='no': return 'B'
    return 'T' if str(t.get('layer','0')).startswith('-') else 'G'
def chain(N,ways):
    segs=[(list(w['nodes']),kind(w.get('tags',{}))) for w in ways]
    cur=segs.pop(0); path=[(n,cur[1]) for n in cur[0]]
    while segs:
        best=None
        for i,(nd,kd) in enumerate(segs):
            for end in (0,1):
                for rev in (0,1):
                    a=path[-1][0] if end else path[0][0]; b=nd[-1] if rev else nd[0]
                    pa,pb=xy(N[a]),xy(N[b]); d=math.hypot(pa[0]-pb[0],pa[1]-pb[1])
                    if best is None or d<best[0]: best=(d,i,end,rev)
        d,i,end,rev=best
        if d>60: print('  left',len(segs),'gap',round(d)); break
        nd,kd=segs.pop(i); nd=nd[::-1] if rev else nd
        if end: path+= [(n,kd) for n in nd]
        else: path=[(n,kd) for n in nd][::-1]+path
    return [(xy(N[n]),q) for n,q in path]
def dist(p): 
    s=[0]
    for a,b in zip(p,p[1:]): s.append(s[-1]+math.hypot(a[0][0]-b[0][0],a[0][1]-b[0][1]))
    return s
def proj(p,s,q):
    b=(1e9,0)
    for i in range(len(p)-1):
        (ax,ay),(bx,by)=p[i][0],p[i+1][0]; L=(bx-ax)**2+(by-ay)**2 or 1e-9; t=max(0,min(1,((q[0]-ax)*(bx-ax)+(q[1]-ay)*(by-ay))/L)); d=math.hypot(ax+t*(bx-ax)-q[0],ay+t*(by-ay)-q[1])
        if d<b[0]: b=(d,s[i]+t*(s[i+1]-s[i]))
    return b
clean=lambda s:''.join(c for c in s if not c.isascii()).replace('捷運','').replace('站','') if s else ''
def line(key,f,rid,codes,pick=None):
    N,W,R=load(f)
    ways=[W[m['ref']] for m in R[rid]['members'] if m['type']=='way' and m['ref'] in W and W[m['ref']].get('tags',{}).get('railway') in('subway','light_rail','rail','monorail','narrow_gauge')] if rid else pick(N,W)
    p=chain(N,ways); st={}
    for n in N.values():
        t=n.get('tags',{}); nm=t.get('name')
        if nm and (t.get('railway') in('stop','station') or t.get('public_transport') in('stop_position','station')): st.setdefault(clean(nm),[]).append(xy(n))
    s=dist(p); out=[]
    for c in codes:
        zh=next(r[1] for r in tab if r[0]==c); z=clean(zh)
        cand=[q for kk,v in st.items() if kk==z or (len(z)>2 and z[:3] in kk) for q in v]
        if zh=='台北101/世貿': cand=[q for kk,v in st.items() if '世貿' in kk for q in v]
        if not cand: print('NO',c,zh,sorted(st)[:60]); out.append(None); continue
        out.append(min(proj(p,s,q) for q in cand))
    if out[0] and out[-1] and out[0][1]>out[-1][1]:
        p=p[::-1]; T=s[-1]; out=[o and (o[0],T-o[1]) for o in out]; s=dist(p)
    print(key,'len',round(s[-1]),'st',[round(o[1]) if o else None for o in out],'maxoff',max(round(o[0]) for o in out if o), 'mono',all(a[1]<b[1] for a,b in zip(out,out[1:]) if a and b))
    return p,s,out
def rng(a,n0,n1): return [f'{a}{i:02d}' for i in range(n0,n1+1)]
def xb(name):
    return lambda N,W:[w for w in W.values() if w.get('tags',{}).get('railway') in('subway','light_rail') and name in (w['tags'].get('name','')) and w['tags'].get('service') is None]
if __name__=='__main__':
    for f in('xbt.json','xbtan.json'):
        N,W,R=load(f); print(f,[(i,w['tags'].get('name'),w['tags'].get('service'),len(w['nodes']),kind(w['tags'])) for i,w in W.items() if w.get('tags',{}).get('railway') in('subway','light_rail')])
    L={}
    L['R']=line('R','full_R.json',5378981,rng('R',1,28)); L['G']=line('G','full_G.json',4250356,rng('G',1,19)); L['O']=line('O','full_OH.json',4250353,rng('O',1,21)); L['O2']=line('O2','full_OL.json',4250352,rng('O',1,12)+rng('O',50,54))
    L['BR']=line('BR','full_BR.json',4264892,rng('BR',1,24)); L['Y']=line('Y','full_Y.json',3322093,rng('Y',7,20))
