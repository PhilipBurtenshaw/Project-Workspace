# Poses for the 1907 crowd, shading, and the packed file the page loads.
import numpy as np, json, base64, pickle, sys, trimesh
import poses as Q
from poses import solve,stand,hang,sn,cs,rx,ry,rz,look,legdir,hf,kf,af,quat,fk,skin,sit
from people import Me,B,BI,PAR
from p07 import *
A={}
def anim(n,k,f): A[n]=[solve(f(2*np.pi*i/k,i/k)) for i in range(k)]
def walk(t,u,k=1.,arms=1.,extra=None):
    d=dict(PEL=ry(5*k*cs(t))@rz(2.2*k*sn(t))@rx(2),SP=ry(-4*k*cs(t)),CH=ry(-4*k*cs(t))@rx(1),NK=ry(3*k*cs(t)),HDw=ry(1*cs(t))@rx(1+1.0*cs(2*t)))
    for s,o in(('L',0),('R',.5)):
        q=(u+o)%1;h,kn,a=hf(q)*k,kf(q)*k,af(q)*k;d['TH'+s]=legdir(h,.03);d['SH'+s]=legdir(h-kn,.01);d['footw'+s]=float(np.clip(-(h-kn)-a,-30,75*k)) if q>.5 else float(np.clip(-(h-kn)-a,-22*k,4))
        sw=cs(2*np.pi*((u+o+.5)%1-.02));d['UA'+s]=[.17,-1,-.07+.34*sw*arms];d['FA'+s]=[.05,-1,.24+.44*sw*arms];d['roll'+s]=-30;d['curl'+s]=36
    if extra:d.update(extra(t))
    return d
PS=lambda t:dict(UAR=[.30,-1,.30+.03*sn(t)],FAR=[-.16,.80,.62],HAR=[-.10,1,.22],rollR=30,curlR=74)
CN=lambda t:dict(UAR=[.24,-1,.10+.10*sn(t)],FAR=[.16,-1,.62+.12*sn(t)],HAR=[.10,-.72,1],rollR=62,curlR=74)
TR=lambda t:dict(UAL=[.20,-1,.22],FAL=[-.02,.02,1],HAL=[-.1,.05,1],UAR=[.20,-1,.22],FAR=[-.02,.02,1],HAR=[-.1,.05,1],rollL=-95,rollR=-95,curlL=30,curlR=30)
anim('walk',16,walk);anim('walkL',16,lambda t,u:walk(t,u,.56,.5));anim('walkP',16,lambda t,u:walk(t,u,.56,.4,PS));anim('walkC',16,lambda t,u:walk(t,u,.8,.8,CN))
br=lambda t,a=0:rx(a+1.1*sn(t))
anim('stand',8,lambda t,u:{**stand(.6+.4*sn(t)),**hang,'PEL':rz(2.2)@ry(4),'SP':rz(-1.9),'CH':rz(-1.2)@br(t),'HDw':look(-3+2*sn(t),12+8*sn(t))})
anim('behind',8,lambda t,u:{**stand(.15),'CH':br(t,-3),'UAL':[.30,-1,-.42],'FAL':[-.52,-1,-.38],'HAL':[-1,-.5,-.12],'UAR':[.30,-1,-.42],'FAR':[-.56,-1,-.34],'HAR':[-1,-.6,-.05],'rollL':70,'rollR':70,'curlL':40,'curlR':40,'HDw':look(-3+2*sn(t),-12+10*sn(t))})
anim('pocket',8,lambda t,u:{**stand(-.8),**hang,'PEL':rz(-2.8),'SP':rz(2.4),'CH':ry(-5)@br(t),'UAR':[.40,-1,-.20],'FAR':[-.42,-.70,.62],'HAR':[-.62,-.70,.20],'rollR':0,'curlR':40,'HDw':look(-3,-14+8*sn(t))})
anim('lapel',8,lambda t,u:{**stand(.4),**hang,'CH':br(t,-4),'UAL':[.42,-1,.10],'FAL':[-.62,.85,.55],'HAL':[-.8,.55,.10],'UAR':[.42,-1,.10],'FAR':[-.62,.85,.55],'HAR':[-.8,.55,.10],'rollL':10,'rollR':10,'curlL':62,'curlR':62,'HDw':look(-6+2*sn(t),10*sn(t))})
anim('folded',8,lambda t,u:{**stand(.7),'PEL':rz(2),'SP':rz(-2),'CH':br(t,-2),'UAL':[.22,-1,.30],'FAL':[-1,.10,.34],'HAL':[-1,.05,-.10],'UAR':[.24,-1,.40],'FAR':[-1,.16,.42],'HAR':[-1,.2,-.12],'rollL':10,'rollR':10,'curlL':25,'curlR':25,'HDw':look(-3,-10+9*sn(t))})
anim('clasp',8,lambda t,u:{**stand(.4),'PEL':rz(1.4)@ry(3),'SP':rz(-1.2),'CH':br(t),'UAL':[.30,-1,.16],'FAL':[-.72,-.52,.80],'HAL':[-1,-.45,.35],'UAR':[.30,-1,.16],'FAR':[-.70,-.46,.84],'HAR':[-1,-.35,.40],'rollL':20,'rollR':20,'curlL':44,'curlR':40,'HDw':look(-1+2*sn(t),-10+9*sn(t))})
anim('talk',12,lambda t,u:{**stand(.3+.5*sn(t)),**hang,'CH':ry(5+3*sn(t)),'UAR':[.24,-1,.16+.05*sn(2*t)],'FAR':[-.06+.22*sn(t),.10+.20*sn(2*t),1],'rollR':62,'curlR':18,'HDw':look(1+3*sn(2*t),6*sn(t))})
anim('look',10,lambda t,u:{**stand(-.5),**hang,'PEL':ry(-5),'SP':rx(-3),'CH':ry(-8)@rx(-5),'UAR':[.42,.30+.05*sn(t),1],'FAR':[.26,.60+.07*sn(t),1],'HAR':[.2,.6,1],'rollR':25,'curlR':40,'HDw':look(-20+2*sn(t),-12+4*sn(t))})
anim('lean',8,lambda t,u:{**stand(.6,.10),'PEL':rx(9),'SP':rx(8),'CH':rx(6+1.0*sn(t)),'NK':rx(-6),'UAL':[.34,-1,.62],'FAL':[-.45,-.10,1],'HAL':[-1,-.1,.5],'UAR':[.34,-1,.62],'FAR':[-.45,-.06,1],'HAR':[-1,-.05,.5],'rollL':-10,'rollR':-10,'curlL':34,'curlR':34,'HDw':look(9+2*sn(t),12*sn(t))})
anim('psol',8,lambda t,u:{**stand(.5),**hang,'PEL':rz(2)@ry(4),'SP':rz(-1.6),'CH':br(t),'UAL':[.24,-1,.14],'FAL':[-.34,-.75,.70],'rollL':10,**PS(t),'HDw':look(-2,10+9*sn(t))})
anim('cane',8,lambda t,u:{**stand(-.4),**hang,'CH':br(t,-3),'UAL':[.40,-1,-.20],'FAL':[-.42,-.70,.55],'HAL':[-.62,-.70,.2],'curlL':40,**CN(0),'HDw':look(-3,-10+10*sn(t))})
anim('tray',8,lambda t,u:{**stand(.3+.3*sn(t)),'CH':br(t,-3),**TR(t),'HDw':look(-1+2*sn(t),14*sn(t))})
SH=dict(sit,THL=[.10,-.06,1],THR=[.10,-.06,1],SHL=[.02,-1,.12],SHR=[.02,-1,.04])
anim('sitM',8,lambda t,u:{**SH,'THL':[.17,-.06,1],'THR':[.17,-.06,1],'PEL':rx(-7),'SP':rx(5),'CH':br(t,4),'UAL':[.22,-1,.26],'FAL':[-.10,-.55,1],'UAR':[.22,-1,.24],'FAR':[-.12,-.55,1],'rollL':75,'rollR':75,'curlL':22,'curlR':22,'HDw':look(-2,14*sn(t))})
anim('sitL',8,lambda t,u:{**SH,'PEL':rx(-3),'SP':rx(1),'CH':br(t,2),'UAL':[.22,-1,.26],'FAL':[-.50,-.42,1],'HAL':[-1,-.2,.6],'UAR':[.22,-1,.26],'FAR':[-.50,-.36,1],'HAR':[-1,-.1,.6],'rollL':50,'rollR':50,'curlL':34,'curlR':34,'HDw':look(-2,13*sn(t+1))})
SITS=('sitM','sitL');names=list(A);start={};FR=[]   # the band is added at the end, for one figure only
for n in names:start[n]=[len(FR),len(A[n])];FR+=A[n]
def hold(J,R,bone,v,f):               # from posed space back to rest space of one bone
    p=fk(J,R);return one((v-p[bone])@R[bone]+J[bone],f,bone)
F0=len(FR)
STAND=dict(parasol='psol',cane='cane');POSE=['stand','psol']+['stand']*7+['cane']+['stand']*3+['cornet','stand','tray','stand','stand','stand']
def assemble(r,pose):
    c,J,y0=r['c'],r['J'],r['y0'];P=[p for p in r['P'] if p[1] is not None]
    if c.get('prop') in STAND:
        R=A[STAND[c['prop']]][0];p=fk(J,R);h=p['F1R']*.6+p['HAR']*.4
        if c['prop']=='cane':
            m=rod(h+[0,.10,0],[h[0]-.25,y0+.02,h[2]+.5],.085,.055,'HAR',7);P.append((hold(J,R,'HAR',m.v,m.f),FIX,col('#2c1d14'),(40,20,8)));m=ball(h+np.array([0,.20,0]),.13,'HAR',1,7);P.append((hold(J,R,'HAR',m.v,m.f),FIX,(.80,.78,.72),(50,14,0)))
        else:
            d=np.array([-.10,1,-.34]);d/=np.linalg.norm(d);u=np.cross(d,[1,0,0]);u/=np.linalg.norm(u);w=np.cross(d,u);tp=h+d*9.2;m=rod(h-d*1.6,tp+d*.55,.055,.045,'HAR',6);P.append((hold(J,R,'HAR',m.v,m.f),FIX,col('#5a4128'),(30,14,6)))
            N=32;an=np.arange(N)/N*2*np.pi;Rg=[]
            for q in np.linspace(.02,1,7):
                sc=1-.055*q**3*(1-np.abs(np.cos(an*4)))*1.4;Rg.append(tp+d*(.35-2.0*(1-np.cos(q*1.15))+0)+np.outer(np.cos(an)*4.7*np.sin(q*1.25)/np.sin(1.25)*sc,u)+np.outer(np.sin(an)*4.7*np.sin(q*1.25)/np.sin(1.25)*sc,w))
            v,f=rings(Rg);m=orient(one(v,f,'HAR'),tp-d*3);P.append((hold(J,R,'HAR',m.v,m.f),GA,(1,1,1),(330,120,56)))
            v,f=rings([(Rg[-1]-tp)*1.004+tp,(Rg[-1]-tp)*1.03+tp-d*.38]);m=orient(one(v,f,'HAR'),tp);P.append((hold(J,R,'HAR',m.v,m.f),GB,(1,1,1),(64,32,0)))
    lods=[];R=A[pose][0]
    for lod in(0,1,2):
        vs=[];o=0
        for M_,code,rgb,n in P:
            if n[lod]==0:continue
            Nn=M_.nrm();q=M_.dec(n[lod]);i=cKDTree(M_.v).query(q.v)[1];cd=np.full(len(q.v),SKIN if code=='head' else code);sh=np.ones((len(q.v),3))*rgb
            if code=='head':src=cKDTree(r['body'].v).query(q.v)[1];lip=(LIP[r['ub']][src]>.55)&(np.abs(q.v[:,0])<.27)&(q.v[:,2]>r['e'][2]-.12);sh[lip]=(.84,.60,.58)
            vs.append((q.v,Nn[i],q.w,cd,sh,q.f+o));o+=len(q.v)
        v,n,w,cd,sh=(np.concatenate([a[k] for a in vs]) for k in range(5));f=np.vstack([a[5] for a in vs])
        # soft shading, measured in the pose they spend most time in
        s=skin(J,R,v,w);Rm=np.zeros((len(v),3))
        for k,b in enumerate(B):Rm+=w[:,k:k+1]*(n@R[b].T)
        Rm/=np.linalg.norm(Rm,axis=1)[:,None]+1e-9;ms=trimesh.Trimesh(s,f,process=False)
        if lod==0:
            rng=np.random.default_rng(1);K=72;d=rng.normal(size=(K,3));d/=np.linalg.norm(d,axis=1)[:,None];ao=np.zeros(len(v));tot=np.zeros(len(v))
            for dd in d:
                cc=Rm@dd;ok=cc>.05;hit=np.zeros(len(v),bool);hit[ok]=ms.ray.intersects_any((s+Rm*.10)[ok],np.repeat(dd[None],ok.sum(),0));g=s[:,1]+dd[1]*8<y0;tot+=np.maximum(cc,0);ao+=np.maximum(cc,0)*(~hit)*np.where(dd[1]<-.1,.75,1)
            ao=np.clip(ao/tot,0,1)**.8;AO=(s,ao)
        else:dd,i=cKDTree(AO[0]).query(s,k=4);ao=(AO[1][i]/(dd+.05)).sum(1)/(1/(dd+.05)).sum(1)
        lods.append(dict(v=v,n=n,w=w,c=cd,s=sh,a=ao,f=f))
    return lods
if __name__=='__main__':
    rs=pickle.load(open('/tmp/p07.pkl','rb'));import band;who=[r['c']['n'] for r in rs].index('bandsman');BD=band.make(rs[who]);A.update(BD['anim']);L=[assemble(r,p) for r,p in zip(rs,POSE)];pickle.dump((L,[r['J'] for r in rs],[r['y0'] for r in rs]),open('/tmp/p07l.pkl','wb'))
    blob=b'';meta=[]
    def put(a):
        global blob;o=len(blob);blob+=a.tobytes();blob+=b'\0'*((4-len(blob)%4)%4);return o
    bs={}
    for n,q in BD['anim'].items():bs[n]=[len(FR),len(q)];FR+=q
    blob=b'';qo=put(np.round(np.array([[quat(R[b]) for b in B] for R in FR])*32767).astype('<i2'));SEATED=[i for n in SITS for i in range(start[n][0],start[n][0]+start[n][1])]
    PL=[]
    def pal(S):
        o=np.zeros(len(S),int);u,inv=np.unique(np.round(np.clip(S/1.2,0,1)*51).astype(int),axis=0,return_inverse=True)
        for i,q in enumerate(u):
            q=[int(x) for x in q]
            if q not in PL:PL.append(q)
            o[inv.ravel()==i]=PL.index(q)
        return o
    for r,l in zip(rs,L):
        c,J,y0=r['c'],r['J'],r['y0'];K=.1*(.985 if c['sex']=='f' else .985);a=l[1];ft=(a['w'][:,BI['FOL']]+a['w'][:,BI['FOR']])>.5;foot=[]
        for R in (FR if c['n']=='bandsman' else FR[:F0]):foot.append(round(float((y0-skin(J,R,a['v'][ft],a['w'][ft])[:,1].min())*K),3))
        O=[]
        for a in l:
            t=np.argsort(-a['w'],1)[:,:3];tw=np.take_along_axis(a['w'],t,1);tw/=tw.sum(1,keepdims=True);o=np.argsort(a['f'][:,0],kind='stable')
            O.append(dict(nv=len(a['v']),ni=int(a['f'].size),p=put(np.round((a['v']-[0,y0,0])*K*12000).astype('<i2')),r=put(np.round(a['n']*127).astype('i1')),b=put(np.hstack([t,a['c'][:,None]]).astype('u1')),w=put(np.hstack([np.round(np.hstack([tw[:,:2],a['a'][:,None]])*255),pal(a['s'])[:,None]]).astype('u1')),i=put(a['f'][o].astype('<u2'))))
        zs=[fk(J,R)['FOL'][2] for R in FR[start['walk' if c['sex']=='m' or c.get('kid') else 'walkL'][0]:][:16]]
        meta.append(dict(n=c['n'],j=((np.array([J[b] for b in B])-[0,y0,0])*K).round(4).tolist(),y=foot,stride=round(float(2*(zs[0]-zs[8])*K),3),lod=O))
    gear={}
    for g in BD['gear']:
        n=g['n'];ft=np.array(meta[who]['y'][bs[n][0]:][:bs[n][1]]);T=g['T'].copy()
        if g['held']:T[:,:,1,3]+=ft[:,None]
        O=[]
        for a in g['lod']:O.append(dict(nv=len(a['v']),ni=int(a['f'].size),p=put(np.round(a['v']*12000).astype('<i2')),r=put(np.round(a['n']*127).astype('i1')),b=put(np.hstack([a['b'][:,None],a['b'][:,None]*0,a['b'][:,None]*0,np.zeros((len(a['b']),1))]).astype('u1')),w=put(np.hstack([np.tile([255,0],(len(a['v']),1)),np.full((len(a['v']),1),235),pal(a['s'])[:,None]]).astype('u1')),i=put(a['f'].astype('<u2'))))
        gear[n]=dict(t=put(T.reshape(-1).astype('<f4')),parts=T.shape[1],lod=O)
    d=dict(par=[-1 if PAR[b] is None else BI[PAR[b]] for b in B],anim=start,seated=[start[n] for n in SITS],q=qo,F=F0,band=bs,gear=gear,bandsman=who,pal=PL,who=meta,data=base64.b64encode(blob).decode());json.dump(d,open(__file__.replace('\\','/').rsplit('/',3)[0]+'/a/crowd.json','w'),separators=(',',':'));import os;print(len(blob),len(blob)*4//3,len(FR),[m['stride'] for m in meta]);print(start,len(PL))
