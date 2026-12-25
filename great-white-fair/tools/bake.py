import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));WORK=os.path.join(ROOT,'tools','work');os.makedirs(WORK,exist_ok=True)
CC0=os.environ.get('CC0_ASSETS',os.path.join(WORK,'cc0'))  # downloaded Poly Haven and ambientCG scans
import numpy as np,json,cv2,time,sys,os
from multiprocessing import Pool
from embreex import rtcore_scene as rts
from embreex.mesh_construction import TriangleMesh
O=ROOT+'/a/';T0=time.time();log=lambda *a:print(round(time.time()-T0),*a,flush=True)
d=json.load(open(WORK+'/dump.json'));rng=np.random.default_rng(3)
LO=np.array([-236.,-240.]);SZ=np.array([572.,392.]);N=(382,262,18);TOP=52.;VLG=np.log(1+TOP/3)
RA,RB=.9461,.5455;SUN=np.array([-.5,.58,-.866]);SUN/=np.linalg.norm(SUN);SC=np.array([1,.885,.71])*2.6;DUSK=np.array([1.2,1.2,1.2]);BP=float(os.environ.get('BP',1.))
V=[];A=[];K=[];NR=[]
for k in('fair','stay','ground','homes'):
    p=np.array(d[k]['p'],np.float32).reshape(-1,3,3);c=np.array(d[k]['c'],np.float32).reshape(-1,3,4)[:,0];V.append(p);A.append((c[:,:3]/255)**2);K.append(np.round(c[:,3]/12).astype(int))
w=np.array(d['water']['p'],np.float32).reshape(-1,3);log({k:len(v) for k,v in zip('fair stay ground homes'.split(),V)})
# the lake as a flat dark sheet
s=np.array(d['shore']);c=s.mean(0);tri=np.array([[[c[0],-.55,c[1]],[s[i][0],-.55,s[i][1]],[s[(i+1)%len(s)][0],-.55,s[(i+1)%len(s)][1]]] for i in range(len(s))],np.float32);V.append(tri);A.append(np.tile([.05,.08,.08],(len(tri),1)));K.append(np.zeros(len(tri),int)+20)
# tree crowns: leaky shells
import trimesh
ico=trimesh.creation.icosphere(2);iv,it=ico.vertices.astype(np.float32),ico.faces
CY,RX,RY=[4.7,5.3,4.2],[3.15,2.35,1.85],[2.75,3.25,1.95]
for t in d['trees']:
    if t[7]:continue
    k,s_=int(t[6]),t[3]
    for q,h in((1.,.5),(.6,.6)):
        m=rng.random(len(it))<h;v=iv*np.array([RX[k],RY[k],RX[k]])*q*s_+np.array([t[0],t[1]+CY[k]*s_,t[2]]);V.append(v[it[m]].astype(np.float32));A.append(np.tile([.06,.095,.028],(m.sum(),1)));K.append(np.zeros(m.sum(),int)+21)
for t in d['shrubs']:
    pass
V=np.concatenate(V);A=np.concatenate(A).astype(np.float32);K=np.concatenate(K);log('tris',len(V))
FN=np.cross(V[:,1]-V[:,0],V[:,2]-V[:,0]);l=np.linalg.norm(FN,axis=1);ok=l>1e-9;V,A,K,FN,l=V[ok],A[ok],K[ok],FN[ok],l[ok];FN/=l[:,None];FN=FN.astype(np.float32)
A[K==7]*=1.;A[K==2]=.05
sc=rts.EmbreeScene();TriangleMesh(sc,V.reshape(-1,3),np.arange(len(V)*3).reshape(-1,3).astype(np.int32))
def skyimg(f):return (cv2.imread(O+f)[...,::-1].astype(np.float32)/255)**2.2*6
S0,S1=[cv2.resize(skyimg(f)*k,(256,64),interpolation=cv2.INTER_AREA) for f,k in(('sky_day.jpg',1.),('sky_dusk.jpg',.2))]
def sky(D,im,r):
    u=((np.arctan2(D[:,2],D[:,0])/(2*np.pi)+r)%1*256).astype(int)%256;v=np.clip(((1-np.arcsin(np.clip(D[:,1],0,1))/(np.pi/2))*64).astype(int),0,63);return im[v,u]
# sun map
ax=np.array(SUN);ux=np.cross([0,1,0],ax);ux/=np.linalg.norm(ux);uy=np.cross(ax,ux);cor=np.array([[x,y,z] for x in(-236,336) for y in(-1,45) for z in(-240,152)]);a0,a1=(cor@ux).min(),(cor@ux).max();b0,b1=(cor@uy).min(),(cor@uy).max();SM=2600
def sunmap():
    gy,gx=np.mgrid[0:SM,0:SM];o=(a0+(gx.ravel()+.5)/SM*(a1-a0))[:,None]*ux+(b0+(gy.ravel()+.5)/SM*(b1-b0))[:,None]*uy+ax*600;out=np.empty(SM*SM,np.float32)
    for i in range(0,len(o),1000000):
        q=o[i:i+1000000].astype(np.float32);out[i:i+len(q)]=sc.run(q,np.tile(-ax,(len(q),1)).astype(np.float32),query='DISTANCE')
    return out.reshape(SM,SM)
sm=sunmap();log('sun map')
def lit(P):
    x=((P@ux-a0)/(a1-a0)*SM).astype(int);y=((P@uy-b0)/(b1-b0)*SM).astype(int);z=600-P@ax;ins=(x>=0)&(y>=0)&(x<SM)&(y<SM);r=np.ones(len(P),np.float32);r[ins]=(z[ins]<sm[y[ins],x[ins]]+.35);return r
yl=3*(np.exp(np.arange(N[2])/(N[2]-1)*VLG)-1);yl[0]=.12
def ppos(i):
    x=i%N[0];r=i//N[0];z=r%N[1];y=r//N[1];return np.c_[LO[0]+(x+.5)/N[0]*SZ[0],yl[y],LO[1]+(z+.5)/N[1]*SZ[1]].astype(np.float32)
def pidx(P):
    x=np.clip(((P[:,0]-LO[0])/SZ[0]*N[0]).astype(int),0,N[0]-1);z=np.clip(((P[:,2]-LO[1])/SZ[1]*N[1]).astype(int),0,N[1]-1);y=np.clip(np.round(np.log(1+np.maximum(P[:,1],0)/3)/VLG*(N[2]-1)).astype(int),0,N[2]-1);return (y*N[1]+z)*N[0]+x
NP=N[0]*N[1]*N[2]
GA=(np.arange(4096)+.5)/4096;Yv=1-2*GA;ph=np.arange(4096)*2.399963;SPH=np.c_[np.cos(ph)*np.sqrt(1-Yv**2),Yv,np.sin(ph)*np.sqrt(1-Yv**2)].astype(np.float32)
cur=[None,None]
def gather(a):
    lo,hi,nr,use=a;r=np.random.default_rng(lo+nr);out=np.zeros((hi-lo,14),np.float32);ch=60000//max(1,nr//32)
    for i in range(lo,hi,ch):
        ids=np.arange(i,min(hi,i+ch));P=ppos(ids);n=len(ids);st=r.integers(0,4096//nr,n)[:,None]+np.arange(nr)*(4096//nr);D=SPH[st];an=r.random(n)*2*np.pi;c_,s_=np.cos(an)[:,None],np.sin(an)[:,None];D=np.stack([D[...,0]*c_+D[...,2]*s_,D[...,1],-D[...,0]*s_+D[...,2]*c_],-1).reshape(-1,3).astype(np.float32)
        o=np.repeat(P,nr,0);h=sc.run(o,D,query='INTERSECT',output=1);pr=h['primID'];hit=pr>=0;Ld=np.empty((len(D),3),np.float32);Ln=np.empty((len(D),3),np.float32);m=~hit;Ld[m]=sky(D[m],S0,RA);Ln[m]=sky(D[m],S1,RB)*DUSK
        q=pr[hit];X=o[hit]+D[hit]*h['tfar'][hit][:,None];nn=FN[q];cs=(nn*D[hit]).sum(1);back=np.zeros(len(D),np.float32);tree=K[q]==21;back[hit]=((cs>0)&~tree&(K[q]!=9)&(K[q]!=7)&(K[q]!=8))
        nn=np.where(cs[:,None]>0,-nn,nn);al=A[q];ndl=np.maximum(nn@SUN,0);sn=np.where(ndl>0,lit(X+nn*.12),0)*ndl
        if use:
            j=pidx(X+nn*.9);f=lambda C:C[j,:3]*np.clip(1+.667*(C[j,3:6]*nn).sum(1)/np.maximum(C[j,:3].mean(1),1e-4),.05,3)[:,None];ad,an_=f(cur[0]),f(cur[1])
        else:ad,an_=np.float32(.45),np.float32(.03)
        Ld[hit]=al*(SC*sn[:,None]+ad);Ln[hit]=al*an_+np.where(K[q]==2,1.,0)[:,None]*np.array([1.,.55,.2])*.95*BP**.5
        Ld=np.minimum(Ld,8);Ln=np.minimum(Ln,8);R=lambda L:(L.reshape(n,nr,3).mean(1),(L.mean(1).reshape(n,nr,1)*D.reshape(n,nr,3)).mean(1)*3)
        a_,b_=R(Ld);c2,d2=R(Ln);out[ids-lo]=np.c_[a_,b_,c2,d2,back.reshape(n,nr).mean(1),np.zeros(n)]
    return out
def fix(F,bad):
    F=F.reshape(N[2],N[1],N[0],-1).copy();g=(~bad).reshape(N[2],N[1],N[0]).astype(np.float32)
    for y in range(N[2]):
        f,w=F[y]*g[y][...,None],g[y].copy()
        for it in range(14):
            z=w<=0
            if not z.any():break
            bf=cv2.blur(f,(3,3))*9;bw=cv2.blur(w,(3,3))*9;k=z&(bw>0);f[k]=bf[k]/bw[k][:,None];w[k]=1
        F[y]=f
    return F
def smooth(F,bad):
    # soften noise a little, only between probes that see the same space
    F=F.copy();g=(~bad).reshape(N[2],N[1],N[0]).astype(np.float32)
    k=np.array([[.35,.7,.35],[.7,2.2,.7],[.35,.7,.35]],np.float32)
    for y in range(N[2]):
        n=cv2.filter2D(F[y]*g[y][...,None],-1,k);w=cv2.filter2D(g[y],-1,k);m=(g[y]>0);F[y][m]=(n/np.maximum(w,1e-4)[...,None])[m]
    return F
def bulbs_():
    b=np.array(d['bulbs']).reshape(-1,5);C=np.array([[1,.68,.32],[1,.24,.14],[.5,1,.52]]);lamp=b[:,3]>3;E=C[b[:,4].astype(int)]*np.where(lamp,60,b[:,3]/.55*3.2)[:,None]*BP
    key=np.floor(b[:,:3]/2.6).astype(int);u,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.ravel();n=len(u);e=np.zeros((n,3));p=np.zeros((n,3));wt=np.zeros(n)
    np.add.at(e,inv,E);np.add.at(p,inv,b[:,:3]*E.sum(1)[:,None]);np.add.at(wt,inv,E.sum(1));return p/wt[:,None],e
def direct(a):
    i0,i1=a;P,E=LB;out=np.zeros((NP,6),np.float32)
    for i in range(i0,i1):
        p,e=P[i],E[i];r=26 if e.sum()>40 else 17;x0,x1=[int(np.clip((p[0]+s*r-LO[0])/SZ[0]*N[0],0,N[0]-1)) for s in(-1,1)];z0,z1=[int(np.clip((p[2]+s*r-LO[1])/SZ[1]*N[1],0,N[1]-1)) for s in(-1,1)]
        g=np.stack(np.meshgrid(np.arange(N[2]),np.arange(z0,z1+1),np.arange(x0,x1+1),indexing='ij'),-1).reshape(-1,3);ids=(g[:,0]*N[1]+g[:,1])*N[0]+g[:,2];X=ppos(ids);v=p-X;D2=(v**2).sum(1);m=D2<r*r;ids,X,v,D2=ids[m],X[m],v[m],D2[m];ds=np.sqrt(D2)+1e-3;dr=(v/ds[:,None]).astype(np.float32)
        t=sc.run(X.astype(np.float32),dr,query='DISTANCE');vis=(t>ds-1.1);I=vis/(D2+1.6)*(1-np.clip(ds/r,0,1)**2)**2;Er=I[:,None]*e/np.pi;L0=Er/4;out[ids,:3]+=L0;out[ids,3:]+=(3*L0.mean(1))[:,None]*dr
    return out
if __name__=='__main__':
    test=ppos(np.arange(10));log('go',NP)
    LB=bulbs_();log('lights',len(LB[0]))
    with Pool(2) as p:
        n=len(LB[0]);q=[(i,min(n,i+n//8+1)) for i in range(0,n,n//8+1)];DB=sum(p.imap_unordered(direct,q))
    log('bulbs')
    def run(nr,use):
        st=NP//24+1
        with Pool(2) as p:return np.concatenate(p.map(gather,[(i,min(NP,i+st),nr,use) for i in range(0,NP,st)],chunksize=1))
    F=run(16,0);bad=F[:,12]>.22;log('pass 1, inside',bad.mean())
    for it in range(1):
        a=smooth(fix(F[:,:6],bad),bad*0).reshape(-1,6);b=smooth(fix(F[:,6:12]+DB,bad),bad*0).reshape(-1,6);cur=[a,b];F=run(64,1);bad=F[:,12]>.22;log('pass 2')
    a=smooth(fix(F[:,:6],bad),bad*0);b=smooth(fix(F[:,6:12]+DB,bad),bad*0)
    np.savez(WORK+'/vol.npz',a=a.astype(np.float16),b=b.astype(np.float16))
    meta=dict(lo=LO.tolist(),sz=SZ.tolist(),n=list(N),top=TOP,dusk=DUSK.tolist(),ra=RA,rb=RB,sun=2.6,exA=.52,exB=1.4)
    for k,(f,m,o) in enumerate(((a,'mA','oA'),(b,'mB','oB'))):
        f=f.copy();f[...,3:]=np.stack([cv2.GaussianBlur(q,(0,0),.8) for q in f[...,3:]]);L0=f[...,:3];mx=np.percentile(L0,99.9,axis=(0,1,2))*1.15;meta[m]=mx.tolist();op=np.median(f[2,:6].reshape(-1,6)[:,:3],0);meta[o]=op.tolist();log(m,mx.round(3),'open',op.round(3),'mean',L0[1].mean((0,1)).round(3))
        im=np.sqrt(np.clip(L0/mx,0,1));l1=f[...,3:]/np.maximum(L0.mean(-1,keepdims=True),1e-4)/2;e=np.clip(l1*.5+.5,0,1);J=lambda x:np.clip(x.reshape(-1,N[0],3)[...,::-1]*255+.5,0,255).astype(np.uint8);opt=lambda q:[cv2.IMWRITE_JPEG_QUALITY,q,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444]
        cv2.imwrite(O+'v%d.jpg'%(k*2),J(im),opt(88));cv2.imwrite(O+'v%d.jpg'%(k*2+1),J(e),opt(74))
    json.dump(meta,open(O+'vol.json','w'));P_=lambda f,y,s:np.clip(f[y,...,:3]*s,0,1)**(1/2.2)*255
    cv2.imwrite(WORK+'/p_vol.jpg',np.vstack([np.hstack([P_(a,1,.9),P_(a,6,.9)]),np.hstack([P_(b,1,1.4),P_(b,6,1.4)])])[...,::-1].astype(np.uint8))
