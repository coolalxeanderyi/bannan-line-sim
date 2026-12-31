import cv2,numpy as np,json,glob,os,sys
S=1000/3231
def comps(mask,mina):
    n,l,st,c=cv2.connectedComponentsWithStats(mask.astype(np.uint8),connectivity=8)
    return [(tuple(st[i][:4]),st[i][4],l==i) for i in range(1,n) if st[i][4]>=mina]
def solid(v):
    m=c=0
    for q in v:
        c=c+1 if q else 0; m=max(m,c)
    return m
def run(f):
    im=cv2.imread(f); im=cv2.resize(im,(1616,850),interpolation=cv2.INTER_AREA); r=im[:,:,2].astype(int);g=im[:,:,1].astype(int);b=im[:,:,0].astype(int); W=1616.
    im0=im; o={}; r0,g0,b0=r,g,b
    beige=(abs(r-240)<9)&(abs(g-238)<9)&(abs(b-224)<11)&(np.arange(850)[:,None]>105)
    # levels: horizontal runs of uniform colour, 10-20 px thick
    lv=[]
    gray=(abs(r-117)<14)&(abs(g-115)<14)&(abs(b-116)<14)
    def bars(m,name):
        k=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,np.ones((7,45),np.uint8))
        for (x,y,w,h),a,_ in comps(k,300):
            if y>105 and w>45 and h<30: lv.append([name,int(y+h/2),x,x+w])
    bars(gray,'K')
    sat=(np.max(im,2).astype(int)-np.min(im,2)>60)&(np.arange(850)[:,None]>105)
    for n,(R,G,B) in dict(R=(227,0,44),r2=(224,27,18),P=(238,140,155),G=(0,135,90),L=(214,223,35),O=(251,178,28),BR=(158,101,46),BR2=(196,140,49),Y=(243,211,16),BL=(0,112,189)).items():
        m=(abs(r-R)<16)&(abs(g-G)<16)&(abs(b-B)<20); bars(m,n[0] if n!='BR' and n!='BR2' and n!='BL' else n[:2])
    # merge same y
    lv.sort(key=lambda t:(t[1],t[2])); M=[]
    for t in lv:
        for u in M:
            if abs(u[1]-t[1])<5 and u[0]==t[0] and t[2]-u[3]<75: u[3]=max(u[3],t[3]); u[2]=min(u[2],t[2]); break
        else: M.append(list(t))
    o['lv']=[[a,y,round(p/W,3),round(q/W,3)] for a,y,p,q in M]
    ys=sorted({y for _,y,_,_ in M}); L=[]
    for y in ys:
        if not L or y-L[-1]>14: L.append(y)
    o['ys']=L
    near=lambda y:min(range(len(L)),key=lambda i:abs(L[i]-y)) if L else 0
    # lifts/escalators
    k=cv2.morphologyEx(beige.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); lifts=[];esc=[];lad=[]
    ladders=cv2.morphologyEx(beige.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((9,3),np.uint8))
    n,l,st,c=cv2.connectedComponentsWithStats(ladders,connectivity=8)
    for i in range(1,n):
        x,y,w,h,a=st[i]
        if h<60 or a<900: continue
        if w<60 and a>.55*w*h and h>90:
            (lifts if solid(beige[y:y+h,x+w//2-6:x+w//2+7].mean(1)>.9)>26 else lad).append([x+w/2,y,y+h])
        elif w>60:
            comp=l==i; yy,xx=np.nonzero(comp); t=xx[yy<y+22].mean(); bo=xx[yy>y+h-22].mean()
            esc.append([t,bo,y+22,y+h-12,w])
        else: lad.append([x+w/2,y,y+h])
    # stairs: gray diagonals
    gm=gray&(np.arange(850)[:,None]>150); 
    for a,y,p,q in M: gm[y-11:y+12,max(0,p-3):q+4]=False
    sh=[]
    for e in esc:
        t,bo,a,b,w=e; m1=[]
        for yy in range(int(a+(b-a)*.3),int(a+(b-a)*.7),3):
            xc=int(t+(bo-t)*(yy-a)/(b-a)); row=gm[yy]; L1=row[max(0,xc-34):xc].sum(); R1=row[xc:xc+34].sum(); m1.append((L1,R1))
        m1=np.array(m1).mean(0); sh.append(bool(m1.max()>6.5))
    g2=gm.copy()
    bd=cv2.dilate(k,np.ones((9,9),np.uint8))>0; g2&=~bd
    g2=cv2.morphologyEx(g2.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((7,7),np.uint8)); st2=[]
    n,l,st,c=cv2.connectedComponentsWithStats(g2,connectivity=8)
    for i in range(1,n):
        x,y,w,h,a=st[i]
        if h>95 and w>45 and a<.42*w*h:
            yy,xx=np.nonzero(l==i); st2.append([xx[yy<y+8].mean(),xx[yy>y+h-8].mean(),y,y+h])
    o['st']=[[round(float(t)/W,3),round(float(bo)/W,3),near(a-8),near(b+8)] for t,bo,a,b in st2]
    ic=[]
    q=cv2.morphologyEx(((gray)&(np.arange(850)[:,None]>105)).astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    n,l,st,c=cv2.connectedComponentsWithStats(q,connectivity=8)
    for i in range(1,n):
        x,y,w,h,a=st[i]
        if 27<=w<=40 and 27<=h<=40: ic.append((x,y,w,h))
    o['_ic']=ic
    r,g,b=r0,g0,b0
    red=(r>195)&(g<60)&(b<60)&(np.arange(850)[:,None]>105); blue=(r<60)&(g>75)&(g<140)&(b>150)&(b<215)&(np.arange(850)[:,None]>105); fig=(abs(r-40)<25)&(abs(g-170)<18)&(b>205)&(np.arange(850)[:,None]>105)
    def sq(m,lo,hi):
        return [[round(float(x+w/2)/W,3),int(y+h/2)] for (x,y,w,h),a,_ in comps(cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)),40) if lo<=h<=hi and w<=hi+4 and w>=6]
    o['aed']=sq(red,26,56); o['water']=sq(blue,26,56); o['wc']=sq(fig,14,34)
    o['lift']=[[round(x/W,3),near(a+37),near(b)] for x,a,b in lifts]; 
    def hood(x,a,b):
        m=gray|beige; f=lambda y0:np.median([sum(1 for q in range(-26,27) if m[yy,min(1615,max(0,int(x+q)))]) for yy in y0])
        return int(f(range(int(a+3),int(a+14),2))-f(range(int((a+b)/2-14),int((a+b)/2+14),3))>=3)
    o['lad']=[[round(x/W,3),near(a+12),near(b),hood(x,a,b)] for x,a,b in lad]
    o['esc']=[[round(t/W,3),round(bo/W,3),near(a+20),near(b+10),int(s)] for (t,bo,a,b,w),s in zip(esc,sh)]
    r,g,b=r0,g0,b0
    yel=(r>225)&(g>195)&(b<90)&(np.arange(850)[:,None]>105); o['ex']=[]
    for (x,y,w,h),a,_ in comps(yel,150):
        if 18<w<66 and 18<h<66: o['ex'].append([round((x+12)/W,3),y+int(h/2)])
    return o
if __name__=='__main__':
    for n in sys.argv[1:]: print(n,json.dumps(run(f'pf/{n}.jpg'),default=float))
