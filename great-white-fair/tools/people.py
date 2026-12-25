import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));WORK=os.path.join(ROOT,'tools','work');os.makedirs(WORK,exist_ok=True)
CC0=os.environ.get('CC0_ASSETS',os.path.join(WORK,'cc0'))  # downloaded Poly Haven and ambientCG scans
import numpy as np,json,base64,trimesh,fast_simplification as fs
from skimage.measure import marching_cubes
from trimesh.ray.ray_pyembree import RayMeshIntersector as RI
O=ROOT+'/a/'
NC=[False]
v3=lambda *a:np.array(a,np.float32)
smin=lambda a,b,k:np.minimum(a,b)-np.maximum(k-np.abs(a-b),0)**2/(4*k)
def ell(p,c,r):
    q=(p-v3(*c));r=v3(*r);k0=np.linalg.norm(q/r,axis=-1);k1=np.linalg.norm(q/(r*r),axis=-1);return k0*(k0-1)/np.maximum(k1,1e-6)
def cap(p,a,b,ra,rb=None):
    rb=ra if rb is None else rb;a,b=v3(*a),v3(*b);d=b-a;t=np.clip(((p-a)@d)/(d@d),0,1);return np.linalg.norm(p-a-t[...,None]*d,axis=-1)-(ra+(rb-ra)*t)
def rev(p,ys,rx,rz,cz=0,fold=None):
    y=p[...,1];X=np.interp(y,ys,rx);Z=np.interp(y,ys,rz);C=np.interp(y,ys,cz) if np.ndim(cz) else cz
    z=p[...,2]-C;th=np.arctan2(p[...,0]/X,z/Z);k=1.
    if fold:k=1+fold(th,y)
    q=np.sqrt((p[...,0]/X)**2+(z/Z)**2);d=(q-k)*np.minimum(X,Z)*.9;return d if NC[0] else np.maximum(d,np.maximum(ys[0]-y,y-ys[-1]))
def disc(p,c,r,t,tilt=0,curl=0):
    q=p-v3(*c);cs,sn=np.cos(tilt),np.sin(tilt);y=q[...,1]*cs+q[...,2]*sn;z=-q[...,1]*sn+q[...,2]*cs;R=np.hypot(q[...,0],z);y=y-curl*(R/r)**3*np.abs(q[...,0])/r;return np.maximum(R-r,np.abs(y)-t)
def mesh(f,lo,hi,h):
    lo,hi=np.array(lo)-2*h,np.array(hi)+2*h;ax=[np.arange(lo[i],hi[i],h,np.float32) for i in range(3)];g=np.stack(np.meshgrid(*ax,indexing='ij'),-1);d=f(g).astype(np.float32)
    v,t,_,_=marching_cubes(d,0,spacing=(h,)*3);v=(v+lo).astype(np.float32);return v,t[:,::-1].astype(np.int32)
def grad(f,v,e=.004):
    n=np.stack([f(v+np.eye(3,dtype=np.float32)[i]*e)-f(v-np.eye(3,dtype=np.float32)[i]*e) for i in range(3)],-1);return n/np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-9)
SK=(214,160,132);HA=(66,42,28);HB=(120,82,48);BK=(26,25,28);WH=(238,232,220);A,B=(255,255,255,1),(255,255,255,2)
def head(y,s=1,lady=1,mous=0,hair=HA):
    P=[];c=(0,y,.012)
    def f(p):
        d=ell(p,c,(.071*s,.1*s,.086*s));d=smin(d,ell(p,(0,y-.055*s,.035*s),(.05*s,.05*s,.052*s)),.03);d=smin(d,ell(p,(0,y-.012*s,.098*s),(.012*s,.024*s,.018*s)),.014);d=smin(d,cap(p,(0,y-.05*s,-.01),(0,y-.17*s,-.02),.044*s,.052*s),.03)
        for q in(-1,1):d=-smin(-d,ell(p,(q*.031*s,y+.014*s,.098*s),(.017*s,.011*s,.018*s)),.012);d=smin(d,ell(p,(q*.073*s,y-.005*s,0),(.01*s,.026*s,.017*s)),.008)
        return d
    P.append((f,[-.1*s,y-.17*s,-.11*s],[.1*s,y+.11*s,.13*s],.0085*s,SK,0,300,60))
    if lady:h=lambda p:np.maximum(smin(ell(p,(0,y+.045*s,-.02*s),(.105*s,.082*s,.112*s)),ell(p,(0,y-.02*s,-.1*s),(.05*s,.045*s,.04*s)),.03),-ell(p,(0,y-.03*s,.13*s),(.068*s,.085*s,.09*s)))
    else:h=lambda p:np.maximum(ell(p,(0,y+.02*s,-.014*s),(.08*s,.093*s,.092*s)),np.maximum(-(p[...,1]-(y-.06*s)),-ell(p,(0,y-.045*s,.12*s),(.075*s,.1*s,.1*s))))
    P.append((h,[-.12*s,y-.08*s,-.15*s],[.12*s,y+.14*s,.11*s],.009*s,hair,0,170,34))
    for q in(-1,1):P.append((lambda p,q=q:ell(p,(q*.03*s,y+.013*s,.083*s),(.0125*s,.0065*s,.0085*s)),[q*.03*s-.015,y,.07*s],[q*.03*s+.015,y+.03*s,.1*s],.0035,(40,28,24),0,18,0))
    if mous:P.append((lambda p:np.minimum(ell(p,(-.016,y-.036,.1),(.024,.0085,.011)),ell(p,(.016,y-.036,.1),(.024,.0085,.011))),[-.05,y-.05,.08],[.05,y-.02,.115],.0045,hair,0,40,8))
    else:P.append((lambda p:ell(p,(0,y-.043*s,.094*s),(.018*s,.0055*s,.008*s)),[-.025,y-.055*s,.08*s],[.025,y-.03*s,.106*s],.0035,(168,84,78),0,16,0))
    return P
def arm(s,q,sh,el,wr,r,c,bone,glove=SK,n=150):
    f=lambda p:smin(cap(p,sh,el,r[0],r[1]),cap(p,el,wr,r[1],r[2]),.03);lo=np.minimum(np.minimum(sh,el),wr)-max(r)-.01;hi=np.maximum(np.maximum(sh,el),wr)+max(r)+.01
    d=np.array(wr)-np.array(el);d=d/np.linalg.norm(d);h1=np.array(wr)+d*.02;h2=np.array(wr)+d*.095
    g=lambda p:smin(cap(p,h1,h2,.026,.021),cap(p,h1,h1+(h2-h1)*.55+np.array([-q*.028,0,.018]),.012,.009),.012)
    return[(f,lo,hi,.013,c,bone,n,30),(g,np.minimum(h1,h2)-.05,np.maximum(h1,h2)+.05,.0085,glove,bone,60,12)]
def lady(kind):
    P=[];ys=[.02,.1,.3,.6,.88,1.03];fo=lambda t,y:(.075*np.sin(9*t+.6)+.035*np.sin(17*t+2.))*np.clip(1.05-y,0,1)**1.3
    P.append((LF(ys,[.36,.33,.265,.205,.17,.118],[.40,.36,.27,.195,.155,.102],[-.075,-.06,-.03,-.012,-.005,.006],fo,(9,36),(4,10)),[-.45,.02,-.56],[.45,1.03,.42],.0145,A if kind!=1 else B,5,560,96))
    P.append((LF([1.0,1.045],[.124,.121],[.108,.106],.006,None,(1,20),(1,7)),[-.14,1.,-.12],[.14,1.05,.13],.01,(70,44,40),0,48,10))
    def tor(p):
        d=rev(p,[1.0,1.06,1.16,1.27,1.36,1.42,1.455],[.112,.118,.142,.156,.158,.105,.05],[.096,.105,.132,.13,.098,.07,.046],[.008,.016,.034,.026,.0,-.012,-.014],lambda t,y:.016*np.sin(26*t)*(y<1.3));return d
    P.append((tor,[-.2,1.,-.16],[.2,1.46,.2],.0125,B if kind!=2 else A,0,330,56))
    P.append((lambda p:rev(p,[1.425,1.485],[.05,.047],[.049,.047],-.006),[-.06,1.42,-.07],[.06,1.49,.06],.008,WH,0,40,0))
    P+=head(1.585,1,1,0,[HA,HB,(150,98,52)][kind])
    b=(0,1.665,-.012);tl=[.12,.2,.08][kind]
    P.append((lambda p:np.minimum(disc(p,b,[.235,.2,.265][kind],.0085,tl,.04),ell(p,(0,1.7,-.02),(.115,.072,.118))),[-.28,1.58,-.3],[.28,1.79,.27],.0125,[WH,(222,196,148),(52,44,50)][kind],0,300,64))
    rs=np.random.default_rng(kind);fl=[((.115+rs.uniform(-.02,.03))*np.cos(a),1.7+rs.uniform(-.005,.035),(.115+rs.uniform(-.02,.03))*np.sin(a)-.02) for a in np.linspace(-.4,3.6,11)]
    P.append((lambda p:np.min([ell(p,c,(.034,.03,.034)) for c in fl],0),[-.19,1.66,-.19],[.19,1.78,.17],.0125,[(196,96,104),(92,120,160),(150,40,52)][kind],0,230,30))
    if kind==1:
        P+=arm(1,1,(.158,1.352,-.005),(.245,1.15,.05),(.17,1.2,.23),(.062,.05,.036),B,0,WH);P+=arm(1,-1,(-.158,1.352,-.005),(-.235,1.12,-.02),(-.2,.92,.07),(.062,.05,.034),B,3,WH)
        P.append((lambda p:cap(p,(.15,1.12,.26),(.1,2.2,.0),.0085),[.05,1.08,-.05],[.2,2.23,.3],.007,(92,66,44),0,60,14))
        c=np.array([.12,1.52,.03]);R=.66
        def par(p):
            q=p-c;r=np.linalg.norm(q,axis=-1);th=np.arctan2(q[...,0],q[...,2]);rh=np.hypot(q[...,0],q[...,2]);k=np.abs(np.cos(4*th));sc=1-.035*(1-k)*(rh/.5);return np.maximum(np.abs(r-R*sc)-.008,rh-.5*(1-.05*(1-k)))
        P.append((par,[-.45,1.9,-.55],[.7,2.2,.6],.0135,WH,0,420,90));P.append((lambda p:np.maximum(np.abs(par(p))-.0065,-(np.hypot(p[...,0]-.12,p[...,2]-.03)-.455)),[-.45,1.88,-.55],[.7,2.1,.6],.0135,B,0,260,0))
    else:
        for q in(-1,1):P+=arm(1,q,(q*.158,1.352,-.005),(q*.228,1.12,-.02),(q*.195,.93,.09),(.06,.05,.034),B if kind==0 else A,3 if q<0 else 4,WH if kind==0 else BK)
        if kind==2:P.append((LF([.78,.9,1.0],[.2,.168,.124],[.19,.155,.112],0,lambda t,y:.04*np.sin(9*t)*(1-y)*3,(3,28),(1,8)),[-.22,.78,-.22],[.22,1.,.22],.0125,A,5,150,24))
    return P
def man(kind):
    P=[];cl=A
    for q in(-1,1):
        P.append((lambda p,q=q:smin(cap(p,(q*.082,.9,0),(q*.09,.5,.012),.088,.066),cap(p,(q*.09,.5,.012),(q*.092,.1,-.012),.066,.058),.03),[q*.09-.1,.04,-.11],[q*.09+.1,1.,.11],.0135,B if kind!=0 else A,1 if q<0 else 2,190,34))
        P.append((lambda p,q=q:np.maximum(smin(ell(p,(q*.095,.045,.075),(.043,.038,.1)),ell(p,(q*.092,.05,-.01),(.038,.05,.05)),.03),-p[...,1]),[q*.09-.06,0,-.08],[q*.09+.06,.11,.19],.011,BK if kind!=2 else (74,48,32),1 if q<0 else 2,64,14))
    ys=[.72,.86,1.0,1.14,1.28,1.38,1.44,1.49]
    def jac(p):
        d=rev(p,ys,[.196,.184,.168,.182,.196,.186,.12,.055],[.142,.134,.122,.134,.138,.115,.08,.05],[0,0,.004,.01,.008,-.004,-.014,-.016]);w=np.clip((p[...,1]-1.13)/.33,0,1)*.085;return np.maximum(d,-np.maximum(np.maximum(np.abs(p[...,0])-w,1.13-p[...,1]),.07-p[...,2]))
    P.append((jac,[-.23,.72,-.17],[.23,1.5,.17],.0125,cl,0,520,80))
    P.append((lambda p:rev(p,ys[2:],[.150,.165,.176,.16,.1,.05],[.108,.119,.122,.1,.068,.046],[.004,.01,.008,-.002,-.01,-.012]),[-.09,1.08,.05],[.09,1.47,.15],.0115,WH if kind!=2 else (150,140,122),0,70,12))
    P.append((lambda p:np.maximum(cap(p,(0,1.45,.055),(0,1.14,.128),.017,.026),0*p[...,0]-1),[-.04,1.1,.02],[.04,1.48,.17],.0095,[(120,30,34),(38,62,104),(80,66,50)][kind],0,44,8))
    for q in(-1,1):
        P.append((lambda p,q=q:cap(p,(q*.03,1.46,.045),(q*.052,1.17,.133),.012,.02),[q*.05-.05,1.12,0],[q*.05+.05,1.49,.17],.0095,cl,0,40,0))
        P+=arm(1,q,(q*.174,1.352,-.008),(q*.228,1.09,-.03),(q*.216,.85,.06),(.056,.05,.04),cl,3 if q<0 else 4,SK,170)
    P.append((lambda p:rev(p,[1.455,1.51],[.054,.05],[.052,.05],-.012),[-.07,1.45,-.08],[.07,1.52,.06],.008,WH,0,36,0))
    P+=head(1.625,1.02,0,kind!=1,[HA,HB,(44,34,30)][kind])
    if kind==0:P.append((lambda p:np.minimum(np.maximum(ell(p,(0,1.695,-.012),(.098,.112,.112)),1.69-p[...,1]),disc(p,(0,1.695,-.01),.142,.0075,.04,.03)),[-.16,1.66,-.17],[.16,1.82,.15],.011,(30,27,27),0,260,56))
    elif kind==1:
        P.append((lambda p:np.minimum(np.maximum(np.hypot(p[...,0],(p[...,2]+.012)*.9)-.097,np.abs(p[...,1]-1.735)-.036),disc(p,(0,1.7,-.01),.158,.007,.03)),[-.17,1.68,-.18],[.17,1.79,.16],.0105,(226,204,150),0,240,52));P.append((lambda p:np.maximum(np.hypot(p[...,0],(p[...,2]+.012)*.9)-.1005,np.abs(p[...,1]-1.722)-.016),[-.12,1.7,-.14],[.12,1.745,.11],.0095,(40,48,92),0,90,20))
    else:P.append((lambda p:np.minimum(np.maximum(ell(p,(0,1.7,-.01),(.118,.055,.125)),1.683-p[...,1]),np.maximum(ell(p,(0,1.69,.085),(.082,.012,.075)),.05-p[...,2])),[-.13,1.66,-.15],[.13,1.77,.17],.0105,(92,82,70),0,210,44))
    return P
def child(girl):
    P=[];s=.88
    for q in(-1,1):
        P.append((lambda p,q=q:cap(p,(q*.055,.52,0),(q*.058,.07,-.005),.05,.034),[q*.055-.07,.03,-.07],[q*.055+.07,.58,.07],.0115,(48,42,44),1 if q<0 else 2,90,20))
        P.append((lambda p,q=q:np.maximum(ell(p,(q*.06,.034,.04),(.032,.03,.075)),-p[...,1]),[q*.06-.04,0,-.05],[q*.06+.04,.07,.13],.0095,BK,1 if q<0 else 2,40,10))
    if girl:
        P.append((LF([.33,.45,.62,.74,.86,.95,1.0],[.215,.19,.145,.118,.128,.12,.045],[.215,.185,.135,.1,.105,.085,.04],0,lambda t,y:.05*np.sin(11*t)*np.clip(.75-y,0,1)*2.4,(9,30),(5,9)),[-.27,.33,-.27],[.27,1.,.27],.0125,B,5,300,56));P.append((LF([.7,.75],[.126,.124],[.108,.106],0,None,(1,18),(1,7)),[-.15,.7,-.13],[.15,.76,.13],.0095,A,0,40,10))
    else:
        P.append((lambda p:smin(cap(p,(-.055,.58,0),(-.065,.4,.005),.072,.06),cap(p,(.055,.58,0),(.065,.4,.005),.072,.06),.03),[-.15,.32,-.1],[.15,.68,.1],.0125,A,0,130,28));P.append((LF([.55,.7,.84,.94,1.],[.132,.122,.134,.125,.045],[.102,.094,.1,.082,.04],0,None,(8,22),(4,8)),[-.16,.55,-.13],[.16,1.,.13],.0125,A,0,200,40))
    for q in(-1,1):P+=arm(1,q,(q*.122,.905,0),(q*.165,.76,-.01),(q*.155,.62,.05),(.045,.038,.028),B if girl else A,3 if q<0 else 4,SK,80)
    P+=head(1.09,s,girl,0,HB if girl else HA)
    if girl:P.append((lambda p:np.minimum(disc(p,(0,1.155,-.02),.175,.0075,.16,.02),ell(p,(0,1.18,-.025),(.1,.062,.102))),[-.2,1.1,-.22],[.2,1.26,.18],.0115,(232,214,168),0,200,48))
    else:P.append((lambda p:np.minimum(np.maximum(ell(p,(0,1.155,-.01),(.103,.05,.11)),1.14-p[...,1]),np.maximum(ell(p,(0,1.147,.075),(.07,.0105,.062)),.045-p[...,2])),[-.12,1.12,-.13],[.12,1.22,.15],.0105,(52,50,58),0,170,40))
    return P
def LF(ys,rx,rz,cz=0,fold=None,a=(8,28),b=(4,9)):
    def mk(nr,nt):
        ys_=np.array(ys,np.float32);T=np.linspace(0,1,nr+1);Y=np.interp(T,np.linspace(0,1,len(ys)),ys_);th=np.arange(nt)/nt*2*np.pi
        def pos(y,t):
            k=1+(fold(t,y) if fold else 0);C=np.interp(y,ys_,cz) if np.ndim(cz) else cz;return np.stack([np.sin(t)*np.interp(y,ys_,rx)*k,y,np.cos(t)*np.interp(y,ys_,rz)*k+C],-1)
        Yg,Tg=np.meshgrid(Y,th,indexing='ij');Yg,Tg=Yg.ravel(),Tg.ravel();V=pos(Yg,Tg);e=.012;du=pos(Yg,Tg+.03)-pos(Yg,Tg-.03);dv=pos(np.minimum(Yg+e,ys_[-1]),Tg)-pos(np.maximum(Yg-e,ys_[0]),Tg);n=np.cross(dv,du);n=-n if (n*np.c_[np.sin(Tg),0*Tg,np.cos(Tg)]).sum()<0 else n;n/=np.linalg.norm(n,axis=1,keepdims=True)
        F=[]
        for i in range(nr):
            for j in range(nt):p,q=i*nt+j,i*nt+(j+1)%nt;F+=[(p,q,q+nt),(p,q+nt,p+nt)]
        return V.astype(np.float32),np.array(F,np.int32),n.astype(np.float32)
    return('loft',mk(*a),mk(*b))
rng=np.random.default_rng(1);U=rng.normal(size=(96,3));U/=np.linalg.norm(U,axis=1,keepdims=True)
out={}
def bake(name,P):
    R=[]
    parts=[]
    for f,lo,hi,h,c,b,n0,n1 in P:
        v,t=mesh(f,lo,hi,h) if callable(f) else f[1][:2];parts.append((v,t,f,c,b,n0,n1))
    al=trimesh.util.concatenate([trimesh.Trimesh(v[:],t,process=False) for v,t,*_ in parts]);ri=RI(al)
    for lod in(0,1):
        V=[];N=[];C=[];X=[];F=[];o=0
        for v,t,f,c,b,n0,n1 in parts:
            n=(n0,n1)[lod]
            if not n:continue
            if not callable(f):v2,t2,ln=f[1+lod]
            else:v2,t2=v,t
            for ag in(5,8,10):
                if callable(f) and len(t2)>n*1.15:
                    try:v2,t2=fs.simplify(v2,t2,target_count=n,agg=ag)
                    except Exception:break
            if callable(f) and len(t2)>n*1.3:
                m=trimesh.Trimesh(v,t).convex_hull if lod and len(t2)>n*2.5 else None
                if m is not None and n<100:v2,t2=fs.simplify(m.vertices.astype(np.float32),m.faces.astype(np.int32),target_count=n,agg=5)
                print('  part',c,len(t),n,'->',len(t2))
            v2=v2.astype(np.float32);NC[0]=True;nn=grad(f,v2) if callable(f) else ln;NC[0]=False;nn=np.where(np.isfinite(nn),nn,0)+[0,1e-6,0];fn=np.cross(v2[t2[:,1]]-v2[t2[:,0]],v2[t2[:,2]]-v2[t2[:,0]])
            fl=(fn*nn[t2].sum(1)).sum(1)<0;t2=t2.copy();t2[fl]=t2[fl][:,::-1]
            s=v2+nn*.006;D=U[None]*np.sign((U[None]*nn[:,None]).sum(-1,keepdims=True));oo=np.repeat(s,len(U),0);dd=D.reshape(-1,3);hit=ri.intersects_location(oo,dd,multiple_hits=False)
            dist=np.full(len(oo),9.);dist[hit[1]]=np.linalg.norm(hit[0]-oo[hit[1]],axis=1);w=np.abs((D*nn[:,None]).sum(-1));occ=np.where((dist<.5)&(dist>.0),1-dist/.5,0).reshape(len(v2),-1);ao=1-(occ*w).sum(1)/w.sum(1);ao=np.clip(ao,.12,1)
            c4=c if len(c)==4 else (*c,0);V.append(v2);N.append(nn);C.append(np.tile(np.array(c4,np.uint8),(len(v2),1)));X.append(np.c_[np.full(len(v2),b),(ao*255)].astype(np.uint8));F.append(t2+o);o+=len(v2)
        V,N,C,X,F=map(np.vstack,(V,N,C,X,F));q=np.round(V*8000).astype(np.int16);e=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
        R.append(dict(n=len(V),t=len(F),p=e(q),r=e(np.round(N*127).astype(np.int8)),c=e(C),x=e(X),i=e(F.astype(np.uint16))));print(name,lod,len(V),len(F))
        if lod==0:out.setdefault('_',[]).append((V,N,C,X,F))
    out[name]=R
for k in range(3):bake('lady%d'%k,lady(k))
for k in range(3):bake('man%d'%k,man(k))
bake('girl',child(1));bake('boy',child(0));D=out.pop('_');json.dump(out,open(O+'people.json','w'),separators=(',',':'))
# quick look
import cv2
def ren(M,az,W=330,H=560):
    V,N,C,X,F=M;ca,sa=np.cos(az),np.sin(az);r=lambda a:np.c_[a[:,0]*ca+a[:,2]*sa,a[:,1],-a[:,0]*sa+a[:,2]*ca];v,n=r(V),r(N);s=240;P=np.c_[W/2+v[:,0]*s,H-25-v[:,1]*s];im=np.full((H,W,3),(205,190,170),np.uint8)
    col=C[:,:3].astype(float)*np.where(C[:,3:4]==1,np.array([[.3,.33,.42]]),np.where(C[:,3:4]==2,np.array([[.93,.86,.74]]),1.));L=np.array([.5,.6,.62]);sh=(np.clip(n@L,0,1)*.75+.35*(n[:,1:2].ravel()*.5+.5))*(.35+.65*X[:,1]/255.)
    cc=np.clip(255*((col/255)**2.2*sh[:,None])**(1/2.2),0,255)
    zb=np.full((H,W),-9.);
    for t in F:
        a,b,c=P[t];x0,y0=np.floor(np.min(P[t],0)).astype(int);x1,y1=np.ceil(np.max(P[t],0)).astype(int);d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if d>=0:continue
        gx,gy=np.meshgrid(np.arange(max(x0,0),min(x1+1,W)),np.arange(max(y0,0),min(y1+1,H)));w1=((gx-a[0])*(c[1]-a[1])-(gy-a[1])*(c[0]-a[0]))/d;w2=((b[0]-a[0])*(gy-a[1])-(b[1]-a[1])*(gx-a[0]))/d;w0=1-w1-w2;m=(w0>=-.001)&(w1>=-.001)&(w2>=-.001);z=w0*v[t[0],2]+w1*v[t[1],2]+w2*v[t[2],2]
        yy,xx=gy[m],gx[m];k=z[m]>zb[yy,xx];yy,xx=yy[k],xx[k];zb[yy,xx]=z[m][k];im[yy,xx]=(w0[m][k][:,None]*cc[t[0]]+w1[m][k][:,None]*cc[t[1]]+w2[m][k][:,None]*cc[t[2]])[:,::-1]
    return im
cv2.imwrite(WORK+'/p_ppl.jpg',np.vstack([np.hstack([ren(M,.5) for M in D[:4]]),np.hstack([ren(M,-.6) for M in D[4:]])]))
