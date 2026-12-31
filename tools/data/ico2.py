import pickle,numpy as np,json

R,T=pickle.load(open('R.pkl','rb'))
OUT={}
for n,o,c in R:
    ic=[]
    for x,y,t in c:
        k=int(np.argmax([np.corrcoef(q[0].ravel(),t.ravel())[0,1] for q in T])); ic.append((x,y,k))
    wh=[(x,y) for x,y,k in ic if k==3 or k==5 or k>=8]
    ys=o['ys']; fl=lambda y: next((i for i,Y in enumerate(ys) if Y>y),len(ys)-1)
    o['info']=[[x,fl(y)] for x,y,k in ic if k==3]; o['lock']=[[x,fl(y)] for x,y,k in ic if k==2 and x<.95]
    for q in('aed','water','wc'): o[q]=[[x,fl(y)] for x,y in o[q]]
    o['ex']=sorted([x,fl(y)] for x,y in o['ex']); OUT[n]=o
json.dump(OUT,open('prof.json','w'),default=float)
for n in ['036','047','013','176','134','213']: print(n,json.dumps(OUT[n],default=float))
