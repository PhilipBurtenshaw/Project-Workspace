import numpy as np, json, base64, sys
from base import *
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree
import fast_simplification as fs
V0,GR=load(); SK=json.load(open(D+'rigs/default.mhskel')); WT=json.load(open(D+'rigs/default_weights.mhw'))['weights']
B=['PEL','SP','CH','NK','HD']+[a+s for s in 'LR' for a in ('CL','UA','FA','HA','F1','F2','TH','SH','FO')]; BI={b:i for i,b in enumerate(B)}
PAR={'PEL':None,'SP':'PEL','CH':'SP','NK':'CH','HD':'NK'}
for s in 'LR': PAR.update({'CL'+s:'CH','UA'+s:'CL'+s,'FA'+s:'UA'+s,'HA'+s:'FA'+s,'F1'+s:'HA'+s,'F2'+s:'F1'+s,'TH'+s:'PEL','SH'+s:'TH'+s,'FO'+s:'SH'+s})
HEAD={'PEL':'root','SP':'spine04','CH':'spine02','NK':'neck01','HD':'head'}
for s in 'LR': HEAD.update({'CL'+s:'clavicle.'+s,'UA'+s:'upperarm01.'+s,'FA'+s:'lowerarm01.'+s,'HA'+s:'wrist.'+s,'F1'+s:'finger3-1.'+s,'F2'+s:'finger3-2.'+s,'TH'+s:'upperleg01.'+s,'SH'+s:'lowerleg01.'+s,'FO'+s:'foot.'+s})
def m(b):
    s=b[-1] if b[-2:] in('.L','.R') else ''
    if b.startswith(('upperarm',)):return 'UA'+s
    if b.startswith('lowerarm'):return 'FA'+s
    if b.startswith('finger') and b[6]!='1':return ('F1' if b[8]=='1' else 'F2')+s
    if b.startswith(('wrist','metacarpal','finger1')):return 'HA'+s
    if b.startswith(('clavicle','shoulder')):return 'CL'+s
    if b.startswith('upperleg'):return 'TH'+s
    if b.startswith('lowerleg'):return 'SH'+s
    if b.startswith(('foot','toe')):return 'FO'+s
    if b.startswith(('root','pelvis','spine05')):return 'PEL'
    if b in('spine04','spine03'):return 'SP'
    if b.startswith(('spine','breast')):return 'CH'
    if b.startswith('neck'):return 'NK'
    return 'HD'
W0=np.zeros((len(V0),len(B)));LIP=np.zeros(len(V0))
for b,l in WT.items():
    a=np.array(l); 
    if len(a)==0: continue
    np.add.at(W0[:,BI[m(b)]],a[:,0].astype(int),a[:,1])
    if 'oris' in b: np.add.at(LIP,a[:,0].astype(int),a[:,1])
s=W0.sum(1);nw=s<1e-6
if nw.any():
    t=cKDTree(V0[~nw]);W0[nw]=W0[~nw][t.query(V0[nw])[1]]
W0/=W0.sum(1,keepdims=True)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))

class Me:                              # mesh carrying weights through every edit
    def __init__(s,v,f,w): s.v,s.f,s.w=v,f,w
    @staticmethod
    def pick(X,faces): u,i=np.unique(faces,return_inverse=True);return Me(X[u].copy(),i.reshape(-1,3),W0[u].copy()),u
    def clip(s,fd):                    # keep where fd>0, cutting triangles cleanly
        A=np.hstack([s.v,s.w]);N=len(A);out=[];ex=[];cache={}
        def cut(a,b):
            k=(min(a,b),max(a,b))
            if k not in cache: t=fd[a]/(fd[a]-fd[b]);ex.append(A[a]+(A[b]-A[a])*t);cache[k]=N+len(ex)-1
            return cache[k]
        for t in s.f:
            q=fd[t]>0;c=q.sum()
            if c==3:out.append(t)
            elif c==1: i=int(np.argmax(q));a,b,d=t[i],t[(i+1)%3],t[(i+2)%3];out.append([a,cut(a,b),cut(a,d)])
            elif c==2: i=int(np.argmin(q));a,b,d=t[i],t[(i+1)%3],t[(i+2)%3];x,y=cut(a,b),cut(a,d);out+= [[x,b,d],[x,d,y]]
        if ex:A=np.vstack([A,ex])
        f=np.array(out);u,i=np.unique(f,return_inverse=True);A=A[u];return Me(A[:,:3],i.reshape(-1,3),A[:,3:])
    def lap(s):
        e=np.vstack([s.f[:,[0,1]],s.f[:,[1,2]],s.f[:,[2,0]]]);e=np.vstack([e,e[:,::-1]]);M=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(s.v),)*2).tocsr();M.data[:]=1;return diags(1/np.maximum(np.asarray(M.sum(1)).ravel(),1))@M
    def border(s):
        e=np.sort(np.vstack([s.f[:,[0,1]],s.f[:,[1,2]],s.f[:,[2,0]]]),1);u,c=np.unique(e,axis=0,return_counts=True);r=np.zeros(len(s.v),bool);r[u[c==1].ravel()]=True;return r
    def smooth(s,n,k=.5,fix=None):
        L=s.lap()
        for _ in range(n):
            d=(L@s.v-s.v)*k
            if fix is not None:d[fix]=0
            s.v=s.v+d
        return s
    def edge_smooth(s,n=8):            # even out cut edges
        e=np.sort(np.vstack([s.f[:,[0,1]],s.f[:,[1,2]],s.f[:,[2,0]]]),1);u,c=np.unique(e,axis=0,return_counts=True);e=u[c==1]
        for _ in range(n):
            a=np.zeros_like(s.v);k=np.zeros(len(s.v));np.add.at(a,e[:,0],s.v[e[:,1]]);np.add.at(a,e[:,1],s.v[e[:,0]]);np.add.at(k,e[:,0],1);np.add.at(k,e[:,1],1);q=k>0;s.v[q]=s.v[q]*.5+.5*a[q]/k[q][:,None]
        return s
    def nrm(s):
        a,b,c=(s.v[s.f[:,i]] for i in range(3));k=np.cross(b-a,c-a);n=np.zeros_like(s.v)
        for i in range(3):np.add.at(n,s.f[:,i],k)
        return n/(np.linalg.norm(n,axis=1)[:,None]+1e-9)
    def off(s,d): s.v=s.v+s.nrm()*(d if np.isscalar(d) else d[:,None]);return s
    def outside(s,ref,mn):             # never let cloth sink into the body
        n=ref.nrm();d,i=cKDTree(ref.v).query(s.v);h=((s.v-ref.v[i])*n[i]).sum(1);p=np.maximum(0,mn-h);s.v=s.v+n[i]*p[:,None];return s
    def dec(s,n):
        if len(s.f)<=n: return s
        v,f=s.v.astype('f4'),s.f.astype('i4')
        for _ in range(5):
            if len(f)<=n*1.08:break
            v,f=fs.simplify(v,f,target_count=n,agg=9)
        i=cKDTree(s.v).query(v)[1];r=Me(np.array(v,float),np.array(f),s.w[i]);r.src=i;return r

def build(c):
    X=morph(V0,c['t']);J={}
    for b in B: J[b]=X[SK['joints'][SK['bones'][HEAD[b]]['head']]].mean(0)
    k=c['h']/(X[GR['body']].reshape(-1,3)[:,1].max()-X[GR['body']].reshape(-1,3)[:,1].min()) if 0 else .1
    body,ub=Me.pick(X,GR['body']);ti,ut=Me.pick(X,GR['helper-tights']);y0=body.v[:,1].min()
    def arm(M):                        # 0 shoulder, 1 elbow, 2 wrist
        r=np.full(len(M.v),-1.)
        for s in 'LR':
            q=M.w[:,[BI[a+s] for a in('UA','FA','HA','F1','F2')]].sum(1)>.5;a,e,w=J['UA'+s],J['FA'+s],J['HA'+s];p=((M.v-a)@(e-a))/((e-a)@(e-a));p2=1+((M.v-e)@(w-e))/((w-e)@(w-e));r[q]=np.where(p2>1,p2,np.minimum(p,1))[q]
        return r
    P=[]                               # pieces: mesh, region, near count, far count
    waist=J['SP'][1]+.05;crotch=J['THL'][1]-.75;knee=J['SHL'][1];ank=J['FOL'][1];wr=c['sleeve'];ny=J['NK'][1]
    # --- top
    hem=c.get('hem',J['THL'][1]-.15); T=ti.clip(np.minimum(np.minimum(ti.v[:,1]-hem, wr-arm(ti)), (ny+.42-(ti.v[:,2]-J['NK'][2])*.42)-ti.v[:,1]));ref=Me(T.v.copy(),T.f,T.w);loose=c.get('loose',.13)
    a=arm(T);tor=a<.05;T.smooth(14,.5,T.border());cx=J['CH'][[0,2]];th=np.arctan2(T.v[:,0]-cx[0],T.v[:,2]-cx[1]);r=np.hypot(T.v[:,0]-cx[0],T.v[:,2]-cx[1]);bn=((th+np.pi)/(2*np.pi)*20).astype(int)%20;mx=np.zeros(20);chest=J['CH'][1]+.9
    ly=chest
    for i in np.argsort(-T.v[:,1]):
        if not tor[i] or T.v[i,1]>chest: continue
        b=bn[i];mx[b]=max(mx[b]*(1-.0),r[i]);tgt=mx[b]*c.get('drape',.93)
        if r[i]<tgt: T.v[i,[0,2]]=cx+(T.v[i,[0,2]]-cx)*(tgt/r[i])
    T.edge_smooth(6).smooth(8,.5,T.border()).off(loose);T.outside(ref,.07).edge_smooth(5);bd=T.border();lo=bd&(T.v[:,1]<hem+.3)&tor;T.v[lo]+= (T.v[lo]-[cx[0],0,cx[1]])*[.02,0,.03]; P.append((T,1,620,190))
    # --- bottom
    if c['bottom']!='dress' :
        cut=ank+.28 if c['bottom']=='long' else knee+.45
        L=ti.clip(np.minimum(np.minimum(min(waist+.35,hem+.40)-ti.v[:,1],ti.v[:,1]-cut),(-.02-arm(ti))*9+1));ref=Me(L.v.copy(),L.f,L.w);L.smooth(8,.5,L.border())
        for s,sg in(('L',1),('R',-1)):
            q=(L.v[:,0]*sg>0)&(L.v[:,1]<crotch);A,K,F=J['TH'+s],J['SH'+s],J['FO'+s];y=L.v[q,1];ax=np.where((y>K[1])[:,None],K+(A-K)*((y-K[1])/(A[1]-K[1]))[:,None],F+(K-F)*((y-F[1])/(K[1]-F[1]))[:,None]);d=L.v[q]-ax;rr=np.hypot(d[:,0],d[:,2]);t=np.clip((crotch-y)/(crotch-ank),0,1);tg=c.get('leg',.70)*(1-.22*t);f=np.maximum(1,tg/np.maximum(rr,.01));L.v[q,0]=ax[:,0]+d[:,0]*f;L.v[q,2]=ax[:,2]+d[:,2]*f
        L.smooth(3,.5,L.border()).off(.09);L.outside(ref,.05).edge_smooth(4);t=np.clip((L.v[:,1]-hem+.12)/.16,0,1);L.v-=L.nrm()*(t*.20)[:,None];P.append((L,2,520,170))
    else:
        S,_=Me.pick(X,GR['helper-skirt']);S=S.clip(S.v[:,1]-(knee-.35));S.off(.12);t=ss(J['THL'][1]+.3,knee,S.v[:,1])
        S.w[:]=0;sx=ss(-.9,.9,S.v[:,0]);lw=ss(J['THL'][1]+.5,knee,S.v[:,1]);lw=np.clip((J['THL'][1]+.5-S.v[:,1])/(J['THL'][1]+.5-knee),0,1)*.75;S.w[:,BI['PEL']]=1-lw;S.w[:,BI['THL']]=lw*sx;S.w[:,BI['THR']]=lw*(1-sx);P.append((S,c.get('skirtcol',1),320,130))
    # --- shoes
    H=ti.clip(ank+(.42 if c['bottom']=='long' else .30)-ti.v[:,1]);H.smooth(10,.5,H.border()).off(.10);H.w[:]=0;H.w[H.v[:,0]>0,BI['FOL']]=1;H.w[H.v[:,0]<=0,BI['FOR']]=1
    lo=y0-.10;H.v[:,1]=np.maximum(H.v[:,1],lo);H.v[H.v[:,1]<lo+.16,1]=lo;sole=H.clip(lo+.24-H.v[:,1]);up=H.clip(H.v[:,1]-(lo+.24));sole.off(.03);P+= [(up,4,170,70),(sole,6,110,40)]
    # --- skin: head, forearms and hands, bare legs
    ey=[X[np.unique(GR[f'helper-{s}-eye'])].mean(0) for s in 'lr'];e=(ey[0]+ey[1])/2;top=body.v[:,1].max();hw=body.w[:,BI['HD']]+body.w[:,BI['NK']]
    HDm=body.clip(np.minimum(body.v[:,1]-(ny-.55),(.98-np.abs(body.v[:,0]))*4));cen=np.array([0,e[1]+.1,J['HD'][2]+.35]);
    # drop the inside of the mouth
    n=HDm.nrm();ins=(np.abs(HDm.v[:,0])<.34)&(HDm.v[:,1]<e[1]-.40)&(HDm.v[:,1]>e[1]-.80)&(HDm.v[:,2]<e[2]-.06)&(HDm.v[:,2]>e[2]-.85);HDm=HDm.clip(np.where(ins,-1.,1.))
    P.append((HDm,0,1000,300))
    ar=arm(body);A=body.clip(np.where(ar<0,-1,ar-(wr-.12)));P.append((A,0,560,130))
    if c['bottom']!='long': K=body.clip(np.minimum(np.minimum(body.v[:,1]-(ank+.2),(knee+.75 if c['bottom']=='short' else knee-.1)-body.v[:,1]),(-ar-.5)*2));P.append((K,0,260,90))
    # --- eyes and brows
    for s,E in zip('lr',ey):
        em,_=Me.pick(X,GR[f'helper-{s}-eye']);em=em.clip(em.v[:,2]-(E[2]+.02));em.w[:]=0;em.w[:,BI['HD']]=1;d=np.hypot(em.v[:,0]-E[0],em.v[:,1]-E[1]);iris=em.clip(.062-d);em=em.clip(d-.05);iris.v[:,2]+=.006;P+= [(em,6,40,0),(iris,5,24,8)]
        sg=1 if E[0]>0 else -1;tr=cKDTree(HDm.v[:,:2]);pts=[];hh=.030 if c['sex']=='f' else .045
        front=HDm.v[:,2]>e[2]-.3;FV=HDm.v[front];tr=cKDTree(FV[:,:2])
        for t in np.linspace(0,1,6):
            x=E[0]+sg*(-.17+.40*t);y=E[1]+.205+.055*np.sin(t*2.4)-.03*t;h=hh*(1-.55*t)
            for q in(-1,1):
                dd,i=tr.query([x,y+q*h],k=5);w=1/(dd+.01);z=(FV[i,2]*w).sum()/w.sum();pts.append([x,y+q*h,z+.035])
        f=[]
        for i in range(5):a=i*2;f+= [[a,a+2,a+1],[a+1,a+2,a+3]] if sg>0 else [[a,a+1,a+2],[a+1,a+3,a+2]]
        w=np.zeros((12,len(B)));w[:,BI['HD']]=1;P.append((Me(np.array(pts),np.array(f),w),8,99,0))
    # --- hair
    st=c['hair'];hv=HDm.v;hq=hv[:,1]>e[1]-.7;xm=np.abs(hv[hq,0]).max();tip=hq&(np.abs(hv[:,0])>.94*xm);ear=hv[tip,2].mean();eay=hv[tip,1].mean();f=(hv[:,2]-ear)/(e[2]+.25-ear);line=e[1]+np.interp(f,[-1.5,-.45,-.22,.10,.34,.62,1.05],[-.62 if st!='crop' else -.45,-.55,.02,-.05,.42,.66+c.get('fore',0),.74+c.get('fore',0)])
    isear=hq&(np.abs(hv[:,0])>.80*xm)&(np.abs(hv[:,2]-ear)<.40)&(np.abs(hv[:,1]-eay+.08)<.46)
    if st!='bald':
        h=HDm.clip(np.where(isear,-.05,hv[:,1]-line));edge=h.border();L=h.lap();g=np.where(edge,0.,1.)
        for _ in range(14):g=np.where(edge,0.,L@g)
        g=g/max(g.max(),1e-6);g=np.clip(g*1.7,0,1);h.smooth(6,.5,edge);hy=(h.v[:,1]-e[1])/(top-e[1]);th=c.get('vol',.20)*(.55+.6*np.clip(hy,0,1) if st!='afro' else 1.0);rng=np.random.default_rng(len(c['n']));nz=.5+.5*np.sin(h.v[:,0]*9+h.v[:,2]*5)*np.sin(h.v[:,2]*8-h.v[:,1]*6);h.off(.045+g*th*(.82+c.get('rough',.25)*nz));P.append((h,3,420,120))
        if st=='long':
            q,_=Me.pick(X,GR['helper-hair']);q=q.clip(q.v[:,1]-(ny+c.get('len',-.9)));q.smooth(3,.5,q.border());q.v[:,0]*=1.02
            bk=q.v[:,2]<e[2]-.12;q=q.clip(np.where(bk,1.,(e[1]-.0)-q.v[:,1]-20));wv=ss(ny-1.2,ny+.6,q.v[:,1]);q.w[:]=0;q.w[:,BI['HD']]=.35+.65*wv;q.w[:,BI['CH']]=1-q.w[:,BI['HD']];r2=Me(q.v.copy(),q.f[:,::-1].copy(),q.w.copy());q.off(.05);P+= [(q,3,300,110),(r2,3,160,0)]
        if st in('bun','tail'):
            u,v=np.meshgrid(np.linspace(0,np.pi,9),np.linspace(0,2*np.pi,13));bk=h.v[np.argmin(h.v[:,2])]
            if st=='bun': C,R=np.array([0,e[1]+.75,bk[2]+.02]),np.array([.36,.34,.32])
            else: C,R=np.array([0,e[1]-.25,bk[2]-.18]),np.array([.21,.92,.20])
            p=np.stack([np.sin(u)*np.cos(v),np.cos(u),np.sin(u)*np.sin(v)],-1).reshape(-1,3)
            if st=='tail':p[:,[0,2]]*=(1.0+.35*p[:,1:2]);
            p=p*R+C
            if st=='tail':p[:,2]-=.10*(1-((p[:,1]-C[1])/R[1])**2)
            fc=[]
            for i in range(12):
                for j in range(8):a=i*9+j;fc+= [[a,a+9,a+1],[a+1,a+9,a+10]]
            w=np.zeros((len(p),len(B)));w[:,BI['HD']]=1;b_=Me(p,np.array(fc)[:,::-1],w)
            if ((b_.nrm()*(b_.v-C)).sum(1)).mean()<0:b_.f=b_.f[:,::-1]
            P.append((b_,3,150,60))
    if c.get('cap'):
        P=[(q.clip(e[1]+.60-q.v[:,1]) if r==3 else q,r,a_,b_) for q,r,a_,b_ in P]
        h=HDm.clip(np.where(isear,-.05,hv[:,1]-(e[1]+.50)));h.smooth(10,.5,h.border()).off(.20).outside(HDm,.17).edge_smooth(5);P.append((h,9,170,70));a_=np.linspace(-1.05,1.05,9);pt=[]
        fz=h.v[:,2].max()
        for R in(0,1):
            for t in a_:pt.append([np.sin(t)*(.80+.06*R),e[1]+.56-.12*R*np.cos(t),h.v[:,2].mean()+np.cos(t)*(fz-h.v[:,2].mean())+R*.62*np.cos(t*.9)])
        f=[]
        for i in range(8):f+= [[i,i+9,i+1],[i+1,i+9,i+10],[i,i+1,i+9],[i+1,i+10,i+9]]
        w=np.zeros((18,len(B)));w[:,BI['HD']]=1;P.append((Me(np.array(pt),np.array(f),w),9,99,99))
    lods=[]
    for lod in(0,1):
        vs,ns,ws,rs,fs_=[],[],[],[],[];o=0
        for M,reg,n0,n1 in P:
            n=(n0,n1)[lod]
            if n==0:continue
            N=M.nrm();q=M.dec(n);i=cKDTree(M.v).query(q.v)[1];r=np.full(len(q.v),reg)
            if reg==0 and M is HDm:
                src=cKDTree(body.v).query(q.v)[1];lip=LIP[ub][src]>.55;lip&=(np.abs(q.v[:,0])<.27)&(q.v[:,2]>e[2]-.12);r[lip]=7
            vs.append(q.v);ns.append(N[i]);ws.append(q.w);rs.append(r);fs_.append(q.f+o);o+=len(q.v)
        lods.append((np.vstack(vs),np.vstack(ns),np.vstack(ws),np.concatenate(rs),np.vstack(fs_)))
    return J,y0-.10,lods
A='-averagemuscle-averageweight';HX='-averagemuscle-minweight';HV='-averagemuscle-maxweight'
CH=[dict(n='tom',sex='m',t=[('universal-male-young'+A,1),('caucasian-male-young',1)],sleeve=.72,bottom='long',hair='short',vol=.26,rough=.5),
 dict(n='ade',sex='m',t=[('universal-male-young'+A,1),('african-male-young',1)],sleeve=1.93,loose=.20,bottom='long',hair='crop',vol=.10,rough=.1,leg=.78),
 dict(n='frank',sex='m',t=[('universal-male-old'+HV,.55),('caucasian-male-old',1)],sleeve=1.93,loose=.17,bottom='long',hair='short',vol=.10,cap=1,leg=.80),
 dict(n='kate',sex='f',t=[('universal-female-young'+A,1),('caucasian-female-young',1)],sleeve=.55,bottom='long',hair='long',vol=.17,len=-1.1,leg=.60,drape=.90),
 dict(n='mei',sex='f',t=[('universal-female-young'+HX,.35),('asian-female-young',1)],sleeve=1.90,loose=.17,bottom='long',hair='bun',vol=.13,rough=.1,leg=.62),
 dict(n='zoe',sex='f',t=[('universal-female-young'+HV,.30),('african-female-young',.8),('caucasian-female-young',.2)],sleeve=.40,bottom='dress',hair='afro',vol=.66,rough=.25,drape=.88),
 dict(n='ben',sex='m',t=[('universal-male-child'+A,1),('caucasian-male-child',1)],sleeve=.75,loose=.16,bottom='short',hair='short',vol=.22,leg=.62,rough=.6),
 dict(n='ivy',sex='f',t=[('universal-female-child'+A,1),('asian-female-child',.4),('caucasian-female-child',.6)],sleeve=1.88,loose=.16,bottom='long',hair='tail',vol=.13,leg=.52,rough=.1)]
if __name__=='__main__':
    import pickle;out=[]
    for c in CH:
        J,y0,l=build(c);print(c['n'],'height',round((l[0][0][:,1].max()-y0)/10,2),'tris',[len(q[4]) for q in l],'verts',[len(q[0]) for q in l]);out.append((c,J,y0,l))
    pickle.dump(out,open('/tmp/people.pkl','wb'))
    COL=np.array([[.80,.58,.46],[.25,.45,.62],[.16,.20,.30],[.22,.13,.08],[.13,.13,.15],[.03,.02,.02],[.9,.9,.88],[.68,.38,.34],[.2,.12,.08],[.6,.12,.12]])
    ms=[]
    for lod in(0,1):
        for i,(c,J,y0,l) in enumerate(out):
            v,n,w,r,f=l[lod];ms.append(dict(v=(v+[i*13-45,-y0-10-lod*22+10,0]).round(3).tolist(),f=f.tolist(),vc=COL[r].tolist()))
    json.dump(dict(m=ms,h=44,cam=[2.5,1,10],at=[0,-1.5,0]),open('/tmp/m.json','w'))
    ms=[]
    for i,(c,J,y0,l) in enumerate(out):
        v,n,w,r,f=l[0];o=np.array([i*4.2-14.7,0,0])-[0,J['HD'][1]+.6,0];ms.append(dict(v=(v+o).round(3).tolist(),f=f.tolist(),vc=COL[r].tolist()))
    json.dump(dict(m=ms,h=5.2,cam=[2,1,10],at=[0,0,0]),open('/tmp/m2.json','w'))
