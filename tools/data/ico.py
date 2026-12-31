import cv2,numpy as np,json,glob,os
from ex import run
from multiprocessing import Pool
def f(p):
    o=run(p); im=cv2.resize(cv2.imread(p),(1616,850),interpolation=cv2.INTER_AREA); c=[]
    for x,y,w,h in o.pop('_ic'): c.append((round((x+w/2)/1616,3),y+h//2,cv2.resize(cv2.cvtColor(im[y:y+h,x:x+w],cv2.COLOR_BGR2GRAY),(32,32)).astype(np.float32)))
    return os.path.basename(p)[:3],o,c
R=Pool().map(f,sorted(glob.glob('pf/*.jpg')))
T=[]  # cluster
for n,o,c in R:
    for x,y,t in c:
        for k in T:
            if np.corrcoef(k[0].ravel(),t.ravel())[0,1]>.75: k[1]+=1; break
        else: T.append([t,1,n])
print([(k[1],k[2]) for k in T]); cv2.imwrite('tpl.png',np.hstack([cv2.resize(k[0],(96,96)) for k in T[:16]]))
import pickle; pickle.dump((R,T),open('R.pkl','wb'))
