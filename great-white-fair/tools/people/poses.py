# Poses and gait written by hand as joint directions; exported as bone rotations.
import numpy as np, json, base64, pickle
from people import B,BI,PAR
P=pickle.load(open('/tmp/people.pkl','rb'))
nz=lambda v:np.array(v,float)/np.linalg.norm(v)
def ax(a,t):
    a=nz(a);K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]);return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def align(a,b):
    a,b=nz(a),nz(b);c=a@b;v=np.cross(a,b);s=np.linalg.norm(v)
    return np.eye(3) if s<1e-7 else ax(v,np.arctan2(s,c))
rx,ry,rz=(lambda d:ax([1,0,0],np.radians(d))),(lambda d:ax([0,1,0],np.radians(d))),(lambda d:ax([0,0,1],np.radians(d)))
CHILD={'UA':'FA','FA':'HA','HA':'F1','TH':'SH','SH':'FO'}
Jm={b:np.mean([J[b] for _,J,_,_ in P[:6]],axis=0) for b in B}
def rest(b): s=b[-1];return Jm[CHILD[b[:-1]]+s]-Jm[b]
def solve(d):
    """d: PEL,SP,CH,NK,HD as rotation matrices (local); UA/FA/HA/TH/SH as world directions; roll of forearm, curl of fingers, foot pitch"""
    R={}
    for b in B:
        p=PAR[b];Rp=R[p] if p else np.eye(3);k=b[:-1];s=b[-1];sg=1 if s=='L' else -1
        if b in('PEL','SP','CH','NK','HD'): R[b]=Rp@d.get(b,np.eye(3)) if b!='HD' or 'HDw' not in d else d['HDw'];continue
        if k=='CL': R[b]=Rp@rz(sg*d.get('shrug'+s,0));continue
        if k in('UA','FA','HA','TH','SH') and k+s in d:
            v=np.array(d[k+s],float)*[sg,1,1]; 
            if k in('UA','FA') and d.get('local',0): v=R['CH']@v
            r=align(Rp@rest(b),v)@Rp
            if k=='FA': r=ax(v,np.radians(sg*d.get('roll'+s,0))*.55)@r
            if k=='HA': r=ax(v,np.radians(sg*d.get('roll'+s,0))*.45)@r
            R[b]=r
        elif k=='HA': R[b]=ax(Rp@rest('FA'+s),np.radians(sg*d.get('roll'+s,0))*.45)@Rp
        elif k in('F1','F2'):                      # curl towards the palm
            h=nz(rest('HA'+s));palm=nz(np.cross(h,[0,0,1])*sg) if 0 else None
            axis=nz(np.cross(h,np.array([-sg*.62,-.62,.10])));c=d.get('curl'+s,28)*(.8 if k=='F1' else 1.0);R[b]=Rp@ax(axis,np.radians(c))
        elif k=='FO': R[b]=Rp@rx(d.get('foot'+s,0)) if 'footw'+s not in d else ry(sg*8)@rx(d['footw'+s])@(align(rest('FO'+s) if 0 else [0,0,1],[0,0,1]))
        else: R[b]=Rp
    return R
sn,cs=np.sin,np.cos
def legdir(a,out=.0): t=np.radians(a);return [out,-cs(t),sn(t)]    # angle forward from straight down
def stand(w=0,wide=.07): return dict(THL=[wide+w*.05,-1,.02],SHL=[wide*.5+w*.04,-1,-.05],THR=[wide-w*.05,-1,.06],SHR=[wide*.5-w*.04,-1,-.10],footwL=0,footwR=0)
hang=dict(UAL=[.17,-1,-.04],FAL=[.10,-1,.20],UAR=[.17,-1,-.02],FAR=[.08,-1,.24],rollL=-28,rollR=-28,curlL=30,curlR=30)
A={}
def anim(n,k,f): A[n]=[solve(f(2*np.pi*i/k,i/k)) for i in range(k)]
hip=np.interp;G=np.arange(0,1.01,.1)
HIP=[28,26,17,7,-3,-11,-7,9,23,30,28];KNE=[5,14,13,8,5,9,34,60,52,20,5];ANK=[0,-5,3,7,10,6,-16,-9,1,2,0]
from scipy.interpolate import CubicSpline
hf,kf,af=(CubicSpline(G,np.array(q[:-1]+[q[0]],float),bc_type='periodic') for q in(HIP,KNE,ANK))
def walk(t,u):
    d=dict(PEL=ry(5*cs(t))@rz(2.2*sn(t))@rx(3),SP=ry(-4*cs(t)),CH=ry(-5*cs(t))@rx(1),NK=ry(3*cs(t)),HDw=ry(1*cs(t))@rx(2+1.0*cs(2*t)))
    for s,o in(('L',0),('R',.5)):
        q=(u+o)%1;h,k,a=hf(q),kf(q),af(q);d['TH'+s]=legdir(h,.03);d['SH'+s]=legdir(h-k,.01);d['footw'+s]=-(h-k)*1.0-a+0
        w=(u+o+.5)%1;sw=cs(2*np.pi*(w-.02));d['UA'+s]=[.15,-1,-.08+.36*sw];d['FA'+s]=[.03,-1,.22+.50*sw+.08];d['roll'+s]=-30;d['curl'+s]=36
        d['footw'+s]=float(np.clip(-(h-k)-a,-30,75)) if q>.5 else float(np.clip(-(h-k)-a,-22,4))
    return d
def look(p=0,y=0): return ry(y)@rx(p)
anim('walk',16,walk)
anim('stand',8,lambda t,u:{**stand(.6+.4*sn(t)),**hang,'PEL':rz(2.4)@ry(4),'SP':rz(-2.0),'CH':rz(-1.5)@rx(1.0*sn(t)),'HDw':look(-6+2*sn(t),14+8*sn(t))})
anim('pocket',8,lambda t,u:{**stand(-.8),**hang,'PEL':rz(-3),'SP':rz(2.5),'CH':ry(-5)@rx(1.2*sn(t)),'UAR':[.30,-1,-.28],'FAR':[-.02,-1,.42],'HAR':[-.12,-1,.30],'rollR':-20,'curlR':20,'HDw':look(-10,-18+6*sn(t))})
anim('talk',12,lambda t,u:{**stand(.3+.5*sn(t)),**hang,'CH':ry(6+3*sn(t)),'UAR':[.24,-1,.16+.05*sn(2*t)],'FAR':[-.06+.22*sn(t),.22+.22*sn(2*t),1],'rollR':62,'curlR':16,'UAL':[.20,-1,.05],'FAL':[-.18,-.45+.15*sn(t+1),1],'rollL':35,'curlL':22,'HDw':look(3+4*sn(2*t),8+6*sn(t))})
anim('folded',8,lambda t,u:{**stand(.7),'PEL':rz(2),'SP':rz(-2),'CH':rx(-2+1.2*sn(t)),'UAL':[.22,-1,.30],'FAL':[-1,.10,.34],'HAL':[-1,.05,-.10],'UAR':[.24,-1,.40],'FAR':[-1,.16,.42],'HAR':[-1,.2,-.12],'rollL':10,'rollR':10,'curlL':25,'curlR':25,'HDw':look(-4,-10+9*sn(t))})
anim('hips',8,lambda t,u:{**stand(.2,.12),'CH':rx(-3+1.2*sn(t)),'UAL':[.92,-1,-.34],'FAL':[-1,-.62,.62],'HAL':[-.55,-.75,.45],'UAR':[.92,-1,-.34],'FAR':[-1,-.62,.62],'HAR':[-.55,-.75,.45],'rollL':-35,'rollR':-35,'curlL':40,'curlR':40,'HDw':look(-14+3*sn(t),12*sn(t))})
anim('point',10,lambda t,u:{**stand(-.5),**hang,'PEL':ry(-6),'SP':rx(-4),'CH':ry(-10)@rx(-6),'UAR':[.42,.36+.05*sn(t),1],'FAR':[.26,.66+.07*sn(t),1],'HAR':[.2,.66,1],'rollR':25,'curlR':34,'HDw':look(-24+2*sn(t),-14+4*sn(t))})
anim('wave',8,lambda t,u:{**stand(.3),**hang,'CH':rz(3)@rx(-3),'UAR':[.86,.42,.22],'FAR':[.10+.34*sn(t),1,.16],'HAR':[.10+.50*sn(t),1,.12],'rollR':10,'curlR':6,'HDw':look(-12,-8)})
sit=dict(THL=[.13,-.05,1],SHL=[.02,-1,.10],THR=[.13,-.05,1],SHR=[.02,-1,.06],footwL=4,footwR=4)
anim('bench',8,lambda t,u:{**sit,'PEL':rx(-8),'SP':rx(6),'CH':rx(5+1.2*sn(t)),'UAL':[.20,-1,.24],'FAL':[-.12,-.55,1],'UAR':[.20,-1,.22],'FAR':[-.14,-.55,1],'rollL':75,'rollR':75,'curlL':20,'curlR':20,'HDw':look(2,16*sn(t))})
ride=dict(sit,PEL=rx(-6),SP=rx(2),CH=rx(2))
gr=dict(UAL=[.34,-1,.46],FAL=[-.36,.62,.80],HAL=[-.42,.78,.42],UAR=[.34,-1,.46],FAR=[-.36,.62,.80],HAR=[-.42,.78,.42],rollL=20,rollR=20,curlL=68,curlR=68)
anim('grip',8,lambda t,u:{**ride,**gr,'HDw':look(-3+3*sn(t),7*sn(t+1))})
def up(s,t,ph,o=0): return {'UA'+s:[.52+.06*sn(t+ph),1,.30+.07*sn(2*t+ph)],'FA'+s:[.12+.16*sn(t+ph+1),1,.16+.12*sn(2*t+ph)],'HA'+s:[.10+.26*sn(t+ph+.6),1,.10],'roll'+s:15,'curl'+s:14,'shrug'+s:9}
anim('up',10,lambda t,u:{**ride,**up('L',t,0),**up('R',t,2.1),'CH':rx(-3),'HDw':look(-9+3*sn(t),5*sn(t))})
anim('oneup',10,lambda t,u:{**ride,**gr,**up('R',t,.7),'CH':rz(-2),'HDw':look(-6+3*sn(2*t),-9+5*sn(t))})
def quat(M):
    t=np.trace(M)
    if t>0:s=np.sqrt(t+1)*2;q=[(M[2,1]-M[1,2])/s,(M[0,2]-M[2,0])/s,(M[1,0]-M[0,1])/s,s/4]
    else:
        i=int(np.argmax(np.diag(M)));j,k=(i+1)%3,(i+2)%3;s=np.sqrt(1+M[i,i]-M[j,j]-M[k,k])*2;q=[0]*4;q[i]=s/4;q[3]=(M[k,j]-M[j,k])/s;q[j]=(M[j,i]+M[i,j])/s;q[k]=(M[k,i]+M[i,k])/s
    return np.array(q)
def fk(J,R):
    p={}
    for b in B: p[b]=J[b] if PAR[b] is None else p[PAR[b]]+R[PAR[b]]@(J[b]-J[PAR[b]])
    return p
def skin(J,R,v,w,n=None):
    p=fk(J,R);o=np.zeros_like(v)
    for i,b in enumerate(B): o+=w[:,i:i+1]*((v-J[b])@R[b].T+p[b])
    return o
if __name__=='__main__':
    names=list(A);start={};fr=[]
    for n in names:start[n]=[len(fr),len(A[n])];fr+=A[n]
    Q=np.array([[quat(R[b]) for b in B] for R in fr]);blob=b'';meta=[]
    def put(a):
        global blob;o=len(blob);blob+=a.tobytes();blob+=b'\0'*((4-len(blob)%4)%4);return o
    qo=put(np.round(Q*32767).astype('<i2'))
    for c,J,y0,l in P:
        v,n,w,r,f=l[1];foot=[]
        fq=(r==4)|(r==6)&(v[:,1]<y0+3)
        for i,R in enumerate(fr):
            s=skin(J,R,v[fq],w[fq]);foot.append((y0-s[:,1].min())/10)
        L=[]
        for v,n,w,r,f in l:
            t=np.argsort(-w,1)[:,:3];tw=np.take_along_axis(w,t,1);tw/=tw.sum(1,keepdims=True)
            pv=(v-[0,y0,0])/10;L.append(dict(nv=len(v),ni=int(f.size),p=put(np.round(pv*12000).astype('<i2')),n=put(np.round(n*127).astype('i1')),b=put(np.hstack([t,r[:,None]]).astype('u1')),w=put(np.round(tw*255).astype('u1')),i=put(f.astype('<u2'))))
        jj=np.array([J[b] for b in B]);jj=(jj-[0,y0,0])/10
        zs=[fk(J,R)['FOL'][2] for R in fr[:16]];stride=2*(zs[0]-zs[8])/10
        meta.append(dict(n=c['n'],stride=round(float(stride),3),j=jj.round(4).tolist(),y=np.round(foot,3).tolist(),lod=L))
    json.dump(dict(bones=B,parent=[-1 if PAR[b] is None else BI[PAR[b]] for b in B],anims=start,q=qo,frames=len(fr),people=meta,data=base64.b64encode(blob).decode()),open('/tmp/people.json','w'),separators=(',',':'))
    print([m['stride'] for m in meta],len(blob),len(fr),start)
    COL=np.array([[.80,.58,.46],[.25,.45,.62],[.16,.20,.30],[.22,.13,.08],[.13,.13,.15],[.03,.02,.02],[.9,.9,.88],[.68,.38,.34],[.2,.12,.08],[.6,.12,.12]]);ms=[]
    for k,n in enumerate(names):
        q=(k*3)%8 if n not in('up','grip','oneup','bench') else (0,1,3,4)[k%4]
        for h,ang in enumerate((25,115)):
            c,J,y0,l=P[q];v,_,w,r,f=l[0];R=A[n][2 if n!='walk' else 5];s=skin(J,R,v,w);s=(s-[0,s[:,1].min(),0])@ry(ang).T;ms.append(dict(v=(s+[(k%6)*22+h*10-61,-(k//6)*21,0]).round(2).tolist(),f=f.tolist(),vc=COL[r].tolist()))
    json.dump(dict(m=ms,h=44,cam=[0,1.2,10],at=[0,-1.6,0]),open('/tmp/m.json','w'))
