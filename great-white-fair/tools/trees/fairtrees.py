import json,base64,numpy as np
from PIL import Image
import os; H=os.path.dirname(os.path.abspath(__file__)); D=H+'/packed/'; F=H+'/../../a/'   # packed/ holds what pack.py wrote
t=json.load(open(D+'trees.json'));b=base64.b64decode(t['data']);out=b'';meta=[]
def put(a):
    global out;o=len(out);out+=a.tobytes();out+=b'\0'*((4-len(out)%4)%4);return o
for n,H,sq in (('oakB',7.6,.92),('ashA',8.8,.80),('oakA',6.0,.92)):
    m=t['meta'][n];g=lambda k,c,d,s:np.frombuffer(b,d,c*s,m[k]).reshape(c,s)
    lp=g('lp',m['lv'],'<i2',3)/16000*H;ln=g('ln',m['lv'],'i1',3);lu=g('lu',m['lv'],'<u2',2)/65535;la=g('la',m['lv'],'u1',2);lx=g('lx',m['li'],'<u2',1).ravel()
    bp=g('bp',m['bv'],'<i2',3)/16000*H;bn=g('bn',m['bv'],'i1',3);bx=g('bx',m['bi'],'<u2',1).ravel()
    p=np.vstack([lp,bp])*[sq,1,sq];nr=np.vstack([ln,bn]);u=np.vstack([lu,np.full((len(bp),2),-1.)]);k=max(np.abs(p[:len(lp),[0,2]]).max(),1);h=bp[:,1]/H
    c=np.vstack([np.stack([40+la[:,1]*.76,la[:,1]*0,la[:,1]*0,56+la[:,0]*.78],1),np.stack([bp[:,0]*0+128,h*0,h*0,np.clip(.80-.75*h,.25,.8)*255],1)]).astype('u1');ix=np.concatenate([lx,bx.astype(int)+len(lp)]).astype('<u2')
    r=np.hypot(*p[:len(lp),[0,2]].T);y=p[:len(lp),1];R=max(np.percentile(r,99.8),(y.max()+.1)/2)+.15
    meta.append(dict(nv=len(p),ni=len(ix),p=put(np.round(p*2000).astype('<i2')),n=put(nr.astype('i1')),u=put(np.round(np.clip(u,-1,1)*32767).astype('<i2')),c=put(c),i=put(ix),R=round(float(R),3),cy=round(float(y.max()/2),3)));print(n,'crown radius',np.percentile(r,98).round(2),'R',R.round(2),'tris',len(ix)//3,'lowest leaf',y.min().round(2))
json.dump(dict(trees=meta,data=base64.b64encode(out).decode()),open(F+'trees.json','w'),separators=(',',':'));print(len(out))
im=np.array(Image.open(D+'leaves.webp').convert('RGBA'));w=np.zeros((1024,2048,3),'u1');w[:,:1024]=im[...,:3];w[:,1024:]=im[...,3:];Image.fromarray(w).save(F+'tree.jpg',quality=86,optimize=True)
import os;print(os.path.getsize(F+'tree.jpg'),os.path.getsize(F+'trees.json'))
