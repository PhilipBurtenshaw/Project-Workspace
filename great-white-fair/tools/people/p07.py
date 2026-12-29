# The crowd of 1907: MakeHuman base mesh (CC0), with clothes and hats cut and built here.
import numpy as np, pickle, json, sys
import people as P0
from people import Me,V0,GR,SK,B,BI,PAR,HEAD,W0,LIP,ss,morph,D
from scipy.spatial import cKDTree
A_='-averagemuscle-averageweight';HX='-averagemuscle-minweight';HV='-averagemuscle-maxweight'
FIX,GA,GB,HAIR,SKIN,TIE,FLOW,GREY=range(8)
def col(h): return tuple(int(h[i:i+2],16)/255 for i in(1,3,5))
BLK,WHT,STRAW,BRS,LEA=col('#17171a'),col('#f1ecdf'),col('#dcc48c'),col('#c39a45'),col('#3a2417')
def one(v,f,b,wt=None):
    w=np.zeros((len(v),len(B)))
    if wt is None:w[:,BI[b]]=1
    else:w[:]=wt
    return Me(np.array(v,float),np.array(f),w)
def orient(m,c):                       # make faces look away from c
    n=m.nrm();
    if (n*(m.v-c)).sum()<0:m.f=m.f[:,::-1].copy()
    return m
def rings(R,close=True):               # skin a list of point rings
    n=len(R[0]);v=np.vstack(R);f=[]
    for i in range(len(R)-1):
        for j in range(n if close else n-1):a=i*n+j;b=i*n+(j+1)%n;f+=[[a,b,a+n],[b,b+n,a+n]]
    return v,np.array(f)
def ball(c,r,b,k=1,seg=7):
    v=[];f=[];h=5
    for i in range(h+1):
        t=np.pi*i/h
        for j in range(seg):p=2*np.pi*j/seg;v.append([c[0]+r*np.sin(t)*np.cos(p),c[1]+r*k*np.cos(t),c[2]+r*np.sin(t)*np.sin(p)])
    for i in range(h):
        for j in range(seg):a=i*seg+j;b_=i*seg+(j+1)%seg;f+=[[a,b_,a+seg],[b_,b_+seg,a+seg]]
    return orient(one(v,f,b),np.array(c))
def rod(a,b_,r0,r1,b,seg=8,n=1):
    a,b_=np.array(a,float),np.array(b_,float);d=(b_-a)/np.linalg.norm(b_-a);u=np.cross(d,[.3,.2,1]);u/=np.linalg.norm(u);w=np.cross(d,u);t=np.arange(seg)/seg*2*np.pi
    R=[a+(b_-a)*q+np.outer(np.cos(t),u)*(r0+(r1-r0)*q)+np.outer(np.sin(t),w)*(r0+(r1-r0)*q) for q in np.linspace(0,1,n+1)];v,f=rings(R);return orient(one(v,f,b),(a+b_)/2)

def cl_f(v,ny,S,cx):                     # outline of a round Eton collar seen from above
    r=np.hypot(v[:,0],(v[:,2]-cx[1])/.92);return np.where(v[:,1]>ny-2.0*S,1.22*S-r,-1.)
def make(c):
    X=morph(V0,c['t']);J={b:X[SK['joints'][SK['bones'][HEAD[b]]['head']]].mean(0) for b in B}
    body,ub=Me.pick(X,GR['body']);ti,_=Me.pick(X,GR['helper-tights']);y0=body.v[:,1].min();sex=c['sex'];kid=c.get('kid')
    def arm(M):
        r=np.full(len(M.v),-1.)
        for s in 'LR':
            q=M.w[:,[BI[a+s] for a in('UA','FA','HA','F1','F2')]].sum(1)>.5;a,e,w=J['UA'+s],J['FA'+s],J['HA'+s];p=((M.v-a)@(e-a))/((e-a)@(e-a));p2=1+((M.v-e)@(w-e))/((w-e)@(w-e));r[q]=np.where(p2>1,p2,np.minimum(p,1))[q]
        return r
    P=[]                               # mesh, code, colour, tris near / mid / far
    add=lambda m,code,rgb=(1,1,1),n=(200,70,24):P.append((m,code,rgb,(int(n[0]*.74),int(n[1]*.86),n[2]))) if len(m.f) else None
    waist=J['SP'][1]+.05;hip=J['THL'][1];crotch=hip-.75;knee=J['SHL'][1];ank=J['FOL'][1];ny=J['NK'][1];cx=J['CH'][[0,2]].copy();cx[0]=0;S=1 if not kid else .72
    ey=[X[np.unique(GR[f'helper-{s}-eye'])].mean(0) for s in 'lr'];e=(ey[0]+ey[1])/2;topy=body.v[:,1].max()
    if sex=='f':
        tq=ti.v[arm(ti)<0];ys=np.arange(hip+.55,J['CH'][1]-.3,.05);wd_=[np.ptp(tq[np.abs(tq[:,1]-y)<.12,0])+.6*np.ptp(tq[np.abs(tq[:,1]-y)<.12,2]) for y in ys];waist=float(ys[int(np.argmin(wd_))]);print('waist',c['n'],round(waist-hip,2),end=' ')
    def cloth(src,hem,sl,neck,loose,drape,sm=14):
        T=src.clip(np.minimum(np.minimum(src.v[:,1]-hem,sl-arm(src)),(neck-(src.v[:,2]-J['NK'][2])*.42)-src.v[:,1]));ref=Me(T.v.copy(),T.f,T.w);tor=arm(T)<.05;T.smooth(sm,.5,T.border())
        th=np.arctan2(T.v[:,0]-cx[0],T.v[:,2]-cx[1]);r=np.hypot(T.v[:,0]-cx[0],T.v[:,2]-cx[1]);bn=((th+np.pi)/(2*np.pi)*20).astype(int)%20;mx=np.zeros(20);ch=J['CH'][1]+.9*S
        if drape:
            for i in np.argsort(-T.v[:,1]):
                if not tor[i] or T.v[i,1]>ch:continue
                b=bn[i];mx[b]=max(mx[b],r[i]);tg=mx[b]*drape
                if r[i]<tg:T.v[i,[0,2]]=cx+(T.v[i,[0,2]]-cx)*(tg/r[i])
        T.edge_smooth(6).smooth(8,.5,T.border()).off(loose);T.outside(ref,max(.06,loose-.05)).edge_smooth(5);return T
    # ---------- upper body
    k=c['top'];sl=c.get('sleeve',1.93);hem=None
    yv=lambda t:waist+(ny-waist)*t
    def vee(M,yb,wd):                  # >0 inside an opening that narrows down to yb
        y=M.v[:,1];return np.where(M.v[:,2]>cx[1]-.1,np.minimum(wd*np.clip((y-yb)/(ny+.3-yb),-1,1.2)-np.abs(M.v[:,0]),(y-yb)),-1.)
    if k in('suit','frock','uniform','norfolk'):
        hem=crotch+.10 if k!='frock' else hip+.1
        if k=='norfolk':hem=hip-.35*S
        T=cloth(ti,hem,sl,ny+.40*S,.17*S,.95);yb=yv({'suit':.26,'frock':.40,'uniform':1.4,'norfolk':.95}[k]);wd={'suit':.66,'frock':.50}.get(k,.4)
        if k in('suit','frock'):
            f=vee(T,yb,wd);IN=T.clip(f);O=T.clip(-f);lp=O.clip(np.where((vee(O,yb,wd+.24)>0)&(O.v[:,1]>yb+.35),1.,-1.));IN.off(-.05);wy=yv(.66);g=vee(IN,wy,.36);sh=IN.clip(g);wc=IN.clip(-g);add(O,GA,n=(620,190,60));add(lp.off(.045),GA,(.86,.86,.86),(90,30,0));add(wc,*c.get('waistcoat',(GA,(.8,.8,.8))),(110,40,14));add(sh,FIX,WHT,(70,24,10));tie=sh.clip(np.minimum(.085-np.abs(sh.v[:,0])*1.0,1.)).off(.05);add(tie,TIE,n=(30,12,0))
        else:
            add(T,GA,n=(680,210,66))
            if k=='uniform':
                for q in(-1,1):
                    for t in np.linspace(.12,.92,6):
                        y=yv(t)-.1;i=cKDTree(T.v[:,:2]).query([q*(.26 if c.get('double') else .0),y],k=30)[1];z=T.v[i,2].max()
                        if q>0 or c.get('double'):add(ball([q*(.26 if c.get('double') else 0),y,z+.02],.045,'CH',1,5),FIX,BRS,(20,0,0))
                for s in 'LR':
                    cf=T.clip(np.where(np.sign(T.v[:,0])==(1 if s=='L' else -1),np.minimum(arm(T)-1.72,1.88-arm(T))*3,-1));add(cf.off(.03),*c.get('cuff',(FIX,BRS)),(40,14,0))
            if k=='norfolk':
                bl=T.clip(np.minimum(T.v[:,1]-(waist-.10),(waist+.10)-T.v[:,1])*4*(arm(T)<0)+np.where(arm(T)<0,0,-1));add(bl.off(.035),GA,(.72,.72,.72),(60,20,0))
                cl=T.clip(cl_f(T.v,ny,S,cx));cl.edge_smooth(12);cl.smooth(4,.5,cl.border());add(cl.off(.13),FIX,WHT,(150,44,14))
        if k=='frock':                 # skirts of the coat, open at the front
            R=[];an=np.radians(np.linspace(26,334,30));wq=T.v[(np.abs(T.v[:,1]-hem)<.25)&(arm(T)<0)];rx=np.abs(wq[:,0]).max();rz=np.ptp(wq[:,2])/2;zc=(wq[:,2].max()+wq[:,2].min())/2
            for t in np.linspace(0,1,9):y=hem+.45+(knee+.1-hem-.45)*t;g=.93+.09*min(1,t*5)+.20*t;R.append(np.stack([np.sin(an)*rx*g,np.full(30,y),zc+np.cos(an)*rz*g],1))
            v,f=rings(R,False);m=one(v,f,'PEL',legw(v,J,hip,knee,.55));add(orient(m,np.array([0,hip,cx[1]])),GA,n=(170,60,20))
        cy=body.clip(np.minimum(np.minimum(body.v[:,1]-(ny+.18*S),(ny+(.62 if k!='uniform' else .52)*S+(J['NK'][2]-body.v[:,2])*.30)-body.v[:,1]),(.72*S-np.abs(body.v[:,0]))*4));cy.smooth(5,.5,cy.border());cl_=(ny+(.40 if k!='uniform' else .36)*S-(cy.v[:,2]-J['NK'][2])*.42);cy.off(S*(.0+.10*ss(-.06,.10,cy.v[:,1]-cl_)));
        if k!='norfolk':add(cy,*(c.get('collar') or (FIX,WHT)),(90,30,10))
    elif k in('waistcoat',):           # shirt sleeves, waistcoat, no coat
        sh=cloth(ti,waist-.2,sl,ny+.42,.12,.95);wc=cloth(ti,hip+.05,.05,ny+.30,.17,.95).edge_smooth(10);f=vee(wc,yv(.62),.44);wc=wc.clip(-f);sh=sh.clip(np.maximum(np.maximum((arm(sh)+.10)*4 if 0 else (arm(sh)>-.5)*(arm(sh)+.0)*4+np.where(arm(sh)<0,-1,.05),vee(sh,yv(.55),.62)),sh.v[:,1]-(ny+.12)));add(sh,FIX,c.get('shirt',col('#ddd6c4')),(420,130,44));add(wc,GA,n=(420,130,40))
        kn=body.clip(np.minimum(np.minimum(body.v[:,1]-(ny+.10),(ny+.52+(J['NK'][2]-body.v[:,2])*.30)-body.v[:,1]),(.72-np.abs(body.v[:,0]))*4));kn.smooth(5,.5,kn.border()).off(.10);add(kn,TIE,n=(80,26,10))
    elif k in('blouse','dress','jacket'):
        b=cloth(ti,waist-.12,sl,ny+.62*S,.10*S,.90 if not kid else .97,16)
        if k=='jacket':b=b.clip(np.maximum(vee(b,yv(.16),.80),b.v[:,1]-(ny+.10)))
        elif c.get('shawl'):b=b.clip(np.maximum(np.maximum((arm(b)-.80)*4,vee(b,yv(.02),.62)),np.maximum(b.v[:,1]-(ny+.16),(J['CH'][1]-.45)-b.v[:,1])))
        yo=k=='dress' and not kid and not c.get('shawl') and not c.get('bib');yf=lambda M:np.where(arm(M)<.20,M.v[:,1]-(ny-.62-np.abs(M.v[:,0])*.10),-1.);yk=b.clip(yf(b)) if yo else None;b0=b
        if yo:b=b.clip(.10-yf(b))
        add(b,GB if k!='dress' else GA,n=(520,160,54));b=b0
        if k=='jacket':
            jt=cloth(ti,hip-.10,1.86,ny+.34,.20,.92,16);f=vee(jt,yv(.30),.52);O=jt.clip(-f);lp=O.clip(np.where((vee(O,yv(.30),.78)>0)&(O.v[:,1]>yv(.38)),1.,-1.));add(O,GA,n=(520,170,56));add(lp.off(.05),GA,(.80,.80,.80),(80,26,0))
        else:
            cu=b.clip(np.minimum(b.v[:,1]-(ny+.22*S),9)*np.where(np.abs(b.v[:,0])<.8,1,1)-np.where(np.abs(b.v[:,0])<.8,0,9));add(cu.off(.03),FIX,c.get('lace',WHT),(50,18,0))
        if yo:add(yk.off(.03),GB,n=(170,50,16))     # lace yoke over the chest
    # ---------- shawl
    if c.get('shawl'):
        T=cloth(ti,J['CH'][1]-.85,.98,ny+.46,.34,.98,26);f=vee(T,yv(.18),.34);T=T.clip(-f);add(T,*c['shawl'],(330,110,36))
    # ---------- skirts and trousers
    lo=y0-.10
    if sex=='f':
        ref=ti.v[(arm(ti)<0)];wq=ref[np.abs(ref[:,1]-waist)<.18];rx,rz=np.abs(wq[:,0]).max()+.12,(np.ptp(wq[:,2]))/2+.12;cz=(wq[:,2].max()+wq[:,2].min())/2;hq=ref[np.abs(ref[:,1]-hip-.1)<.3];hx=np.abs(hq[:,0]).max()+.16
        bot=c.get('skirt',lo+.22);H=c.get('flare',3.0)*S;N=36;an=np.arange(N)/N*2*np.pi;R=[];ts=np.linspace(0,1,15 if not kid else 9)
        for t in ts:
            y=waist+.10+(bot-waist-.10)*t;hb=np.exp(-((y-hip+.1)/(1.35*S))**2);ex=rx+(H-rx)*t**1.35;ex=(ex**7+(rx+(hx-rx)*hb)**7)**(1/7)-rx*.104*(1-t)**2;zf=rz+(H*.80-rz)*t**1.5+.10*hb;zb=rz+(H*1.12-rz)*t**1.25+.42*S*hb
            fl=1+(.030+.030*(np.cos(an)<0))*t**1.6*np.sin(an*9+.7)+.012*t*np.sin(an*17);z=np.where(np.cos(an)>0,zf,zb)
            R.append(np.stack([np.sin(an)*ex*fl,np.full(N,y)+0*an,cz+np.cos(an)*z*fl],1))
        v,f=rings(R);m=one(v,f,'PEL',legw(v,J,hip,knee,.86));orient(m,np.array([0,hip-2,cz]));add(m,GA,n=(560,190,60))
        if c.get('trim'):
            r=[(v[-N*3:-N*2]*.35+v[-N*2:-N]*.65),(v[-N*2:-N]*.55+v[-N:]*.45)];q,f2=rings([(x-[0,0,cz])*[1.03,1,1.03]+[0,0,cz] for x in r]);t2=one(q,f2,'PEL',legw(q,J,hip,knee,.86));add(orient(t2,np.array([0,hip-2,cz])),*c['trim'],(72,30,0))
        bt=[(R[0]-[0,0,cz])*[1.05,1,1.05]+[0,dy,cz] for dy in(.10*S,-.16*S)];q,f2=rings(bt);add(orient(one(q,f2,'SP'),np.array([0,waist,cz])),*c.get('sash',(GA,(.6,.6,.6))),(72,30,14))
        if kid:
            K=ti.clip(np.minimum(knee+.9-ti.v[:,1],ti.v[:,1]-(ank+.1)));K.smooth(4,.5,K.border()).off(.02);add(K,FIX,col('#1c1b1f'),(150,50,20))
    else:
        cut=ank+.26 if c.get('leg')!='breeches' else knee-.30;L=ti.clip(np.minimum(np.minimum(min(waist+.35,(hem or waist-.2)+.40)-ti.v[:,1],ti.v[:,1]-cut),(-.02-arm(ti))*9+1));ref=Me(L.v.copy(),L.f,L.w);L.smooth(8,.5,L.border())
        for s,sg in(('L',1),('R',-1)):
            q=(L.v[:,0]*sg>0)&(L.v[:,1]<crotch);A,K,F=J['TH'+s],J['SH'+s],J['FO'+s];y=L.v[q,1];ax=np.where((y>K[1])[:,None],K+(A-K)*((y-K[1])/(A[1]-K[1]))[:,None],F+(K-F)*((y-F[1])/(K[1]-F[1]))[:,None]);d=L.v[q]-ax;rr=np.hypot(d[:,0],d[:,2]);t=np.clip((crotch-y)/(crotch-ank),0,1);tg=(.66*S if c.get('leg')!='breeches' else .74*S)*(1-.24*t);g=np.maximum(1,tg/np.maximum(rr,.01));L.v[q,0]=ax[:,0]+d[:,0]*g;L.v[q,2]=ax[:,2]+d[:,2]*g
        L.smooth(3,.5,L.border()).off(.085*S);L.outside(ref,.05).edge_smooth(4)
        if hem:t=np.clip((L.v[:,1]-hem+.12)/.16,0,1);L.v-=L.nrm()*(t*.20)[:,None]
        add(L,GB,n=(440,150,56))
        if c.get('leg')=='breeches':K=ti.clip(np.minimum(cut+.35-ti.v[:,1],ti.v[:,1]-(ank+.1)));K.smooth(4,.5,K.border()).off(.045);add(K,FIX,col('#34343b'),(150,50,20))
    if c.get('apron') and sex=='f':    # follows the front of the skirt
        ii=[k_ for k_ in range(N) if np.cos(an[k_])>.16];ii=sorted(ii,key=lambda k_:(an[k_]+np.pi)%(2*np.pi));rows=[R[0]+[0,.12,0]]+[r_ for r_ in R if r_[0,1]>knee-.35];A=[(r_[ii]-[0,0,cz])*[1.035,1,1.035]+[0,0,cz]+np.stack([np.sin(an[ii])*.05,0*an[ii],np.cos(an[ii])*.05],1) for r_ in rows]
        v,f=rings(A,False);add(orient(one(v,f,'PEL',legw(v,J,hip,knee,.86)),np.array([0,hip-2,cz])),*c['apron'],(260,90,24))
    elif c.get('apron'):
        an=np.radians(np.linspace(-78,78,16));wq=ti.v[(arm(ti)<0)&(np.abs(ti.v[:,1]-hip)<.4)];rx,rz=np.abs(wq[:,0]).max()+.42,np.abs(wq[:,2]-cx[1]).max()+.42;R=[np.stack([np.sin(an)*rx*(1+.1*t),np.full(16,waist+.25+(knee-.2-waist)*t),cx[1]+.05+np.cos(an)*rz*(1+.12*t)],1) for t in np.linspace(0,1,8)];v,f=rings(R,False);add(orient(one(v,f,'PEL',legw(v,J,hip,knee,.7)),np.array([0,hip,cx[1]-1])),*c['apron'],(120,40,16))
    if c.get('apron'):
        if c.get('bib'):bb=cloth(ti,waist-.1,.02,ny-.25,.26 if k!='waistcoat' else .23,.95);bb=bb.clip(np.where(bb.v[:,2]>cx[1]+.1,.80-np.abs(bb.v[:,0]),-1.));add(bb,*c['apron'],(80,28,10))
    # ---------- boots
    H=ti.clip(ank+.46-ti.v[:,1]);H.smooth(10,.5,H.border()).off(.09*S);H.w[:]=0;H.w[H.v[:,0]>0,BI['FOL']]=1;H.w[H.v[:,0]<=0,BI['FOR']]=1;H.v[:,1]=np.maximum(H.v[:,1],lo);H.v[H.v[:,1]<lo+.16,1]=lo;add(H,FIX,c.get('boots',col('#201812')),(200,70,26))
    # ---------- head and hands
    HDm=body.clip(np.minimum(body.v[:,1]-(ny-.40*S),(.98-np.abs(body.v[:,0]))*4));ins=(np.abs(HDm.v[:,0])<.34)&(HDm.v[:,1]<e[1]-.40)&(HDm.v[:,1]>e[1]-.80)&(HDm.v[:,2]<e[2]-.06)&(HDm.v[:,2]>e[2]-.85);HDm=HDm.clip(np.where(ins,-1.,1.));P.append((HDm,'head',(1,1,1),(820,270,70)))
    ar=arm(body);HN=body.clip(np.where(ar<0,-1,ar-(sl-.10)));add(HN,*c.get('gloves',(SKIN,(1,1,1))),(520,120,34))
    for s,E in zip('lr',ey):
        em,_=Me.pick(X,GR[f'helper-{s}-eye']);em=em.clip(em.v[:,2]-(E[2]+.02));em.w[:]=0;em.w[:,BI['HD']]=1;d=np.hypot(em.v[:,0]-E[0],em.v[:,1]-E[1]);ir=em.clip(.062-d);em=em.clip(d-.05);ir.v[:,2]+=.006;add(em,FIX,(.86,.84,.80),(40,0,0));add(ir,FIX,(.12,.10,.09),(24,8,0))
    FV=HDm.v[HDm.v[:,2]>e[2]-.3];tr=cKDTree(FV[:,:2])
    def strip(pts,h,out,code):         # a thin raised strip that follows the face
        v=[]
        for i,(x,y) in enumerate(pts):
            for q in(-1,1):
                dd,j=tr.query([x,y+q*h[i]],k=5);w=1/(dd+.01);v.append([x,y+q*h[i],(FV[j,2]*w).sum()/w.sum()+out[i]])
        f=[]
        for i in range(len(pts)-1):a=i*2;f+=[[a,a+2,a+1],[a+1,a+2,a+3]]
        m=one(v,f,'HD');n=m.nrm()
        if n[:,2].mean()<0:m.f=m.f[:,::-1].copy()
        add(m,code,(.8,.8,.8),(99,99 if out[0]>.05 else 0,0))
    hc=GREY if c.get('grey') else HAIR
    for E in ey:
        sg=1 if E[0]>0 else -1;t=np.linspace(0,1,6);strip([(E[0]+sg*(-.17+.40*q),E[1]+.205+.055*np.sin(q*2.4)-.03*q) for q in t],(.030 if sex=='f' else .048)*(1-.55*t),[.035]*6,hc)
    lv=HDm.v[(LIP[ub][cKDTree(body.v).query(HDm.v)[1]]>.55)&(np.abs(HDm.v[:,0])<.12)&(HDm.v[:,2]>e[2]-.12)];my=lv[:,1].max() if len(lv) else e[1]-.72
    if c.get('tache'):
        w=c['tache'];t=np.linspace(-1,1,11);strip([(q*.33*w,my+.045-.075*np.abs(q)**1.6*w+(.05*(np.abs(q)>.95) if c.get('curl') else 0)) for q in t],.062*w*(1-.80*np.abs(t)**1.5),[.075*(1-.55*abs(q)) for q in t],hc)
    hv=HDm.v;hq=hv[:,1]>e[1]-.7;xm=np.abs(hv[hq,0]).max();tip=hq&(np.abs(hv[:,0])>.94*xm);ear=hv[tip,2].mean();eay=hv[tip,1].mean();isear=hq&(np.abs(hv[:,0])>.80*xm)&(np.abs(hv[:,2]-ear)<.40)&(np.abs(hv[:,1]-eay+.08)<.46)
    if c.get('beard'):
        fr=np.clip((hv[:,2]-ear)/(e[2]-ear),-.5,1.2);up=my+.02+.46*(1-ss(.25,.8,fr))-.16*ss(.75,1.05,fr);fld=np.minimum(np.minimum(up-hv[:,1],hv[:,1]-(ny+.45)),(fr-.02)*2);lip=(np.abs(hv[:,0])<.24)&(hv[:,1]>my-.26)&(hv[:,2]>e[2]-.2);fld=np.where(lip|isear,-.05,fld);b=HDm.clip(fld);ed=b.border();g=np.where(ed,0.,1.);La=b.lap()
        for _ in range(8):g=np.where(ed,0,La@g)
        g/=max(g.max(),1e-6);b.smooth(5,.5,ed).off(.02+c['beard']*np.clip(g*1.6,0,1));add(b,hc,n=(160,50,16))
    # ---------- hair
    st=c['hair'];f=(hv[:,2]-ear)/(e[2]+.25-ear);line=e[1]+np.interp(f,[-1.5,-.45,-.22,.10,.34,.62,1.05],[-.45 if st=='short' else -.30,-.40,.02,-.05,.42,.66,.74]);h=HDm.clip(np.where(isear,-.05,hv[:,1]-line));edge=h.border();La=h.lap();g=np.where(edge,0.,1.)
    for _ in range(14):g=np.where(edge,0.,La@g)
    g=np.clip(g/max(g.max(),1e-6)*(1.7 if st=='short' else 2.6),0,1);h.smooth(6,.5,edge);hy=(h.v[:,1]-e[1])/(topy-e[1]);vol={'short':.13,'up':.34,'long':.15}[st]*c.get('vol',1);nz=.5+.5*np.sin(h.v[:,0]*8+h.v[:,2]*5)*np.sin(h.v[:,2]*8-h.v[:,1]*6);h.off(.045+g*vol*(.70+.45*np.clip(hy,0,1))*(.86+.2*nz));add(h,hc,n=(380,110,30))
    if st=='up':bk=h.v[np.argmin(h.v[:,2])];b=ball([0,e[1]+.62,bk[2]+.10],.42,'HD',.86,12);add(b,hc,(.92,.92,.92),(90,34,10))
    if st=='up' and not c.get('hat'):add(ball([0,topy+.20,ear+.02],.34,'HD',.78,14),hc,(.96,.96,.96),(110,40,14))
    if st=='long':
        q,_=Me.pick(X,GR['helper-hair']);q=q.clip(np.minimum(q.v[:,1]-(ny-1.0*S),(ear-.02)-q.v[:,2]));q.smooth(3,.5,q.border());wv=ss(ny-1.2,ny+.6,q.v[:,1]);q.w[:]=0;q.w[:,BI['HD']]=.35+.65*wv;q.w[:,BI['CH']]=1-q.w[:,BI['HD']];q.off(.05);add(q,hc,(.92,.92,.92),(260,90,24))
    # ---------- hats
    ring=hv[(np.abs(hv[:,1]-(e[1]+.55))<.12)&~isear];Rx,cz_=np.abs(ring[:,0]).max(),(ring[:,2].max()+ring[:,2].min())/2;Rz=np.ptp(ring[:,2])/2
    def hat(prof,y,tilt=-6,N=30,wave=lambda a,d:0,cz=0):
        an=np.arange(N)/N*2*np.pi;R=[]
        for s,d,hh in prof:R.append(np.stack([np.sin(an)*(Rx*s+d),hh+wave(an,d)*np.ones(N),np.cos(an)*(Rz*s+d*1.02)],1))
        v,f=rings(R);t=np.radians(tilt);v=v@np.array([[1,0,0],[0,np.cos(t),np.sin(t)],[0,-np.sin(t),np.cos(t)]]);return orient(one(v+[0,y,cz_+cz],f,'HD'),np.array([0,y+.2,cz_+cz]))
    ht=c.get('hat');yb=e[1]+.60
    if ht=='bowler':
        add(hat([(0,.001,1.10),(.45,0,1.05),(.80,0,.86),(.98,.05,.50),(1,.09,.0),(1,.13,-.03),(1,.36,-.03),(1,.45,.06),(1,.43,.09),(1,.30,.02),(1,.12,.02)],yb,wave=lambda a,d:.17*np.abs(np.sin(a))**3*(d>.25)-.05*(np.abs(np.cos(a))**3)*(d>.25)),*c.get('hatc',(FIX,BLK)),(560,150,44));add(hat([(1,.15,.24),(1,.165,.02)],yb),FIX,col('#0c0c0e'),(90,72,0))
    if ht=='top':
        add(hat([(0,.001,1.42),(.98,.10,1.42),(1,.10,1.36),(.96,.05,.8),(1,.08,.0),(1,.34,-.02),(1,.44,.05),(1,.42,.08),(1,.1,.02)],yb,wave=lambda a,d:.14*np.abs(np.sin(a))**3*(d>.25)),FIX,BLK,(520,140,40));add(hat([(1,.14,.22),(1,.15,.02)],yb),FIX,col('#2a2a2e'),(90,72,0))
    if ht=='boater':
        y=yb+(.16 if sex=='f' else 0);add(hat([(0,.001,.74),(.95,.08,.74),(1,.09,.71),(1,.09,.0),(1,.60,-.01),(1,.61,-.05),(1,.08,-.05)],y,-5 if sex=='m' else 3),FIX,STRAW,(420,120,36));add(hat([(1,.14,.27),(1,.14,.02)],y,-5 if sex=='m' else 3),TIE,n=(90,72,0))
    if ht in('wide','small','straw'):
        big={'wide':1.45,'small':.60,'straw':.80}[ht];y=yb+(.22 if not kid else .05);w=lambda a,d:(.10*np.sin(2*a+.6)-.10*np.cos(a))*(d>.3)*min(1,d)*(1 if ht=='wide' else .5);tl=4 if not kid else -14
        add(hat([(0,.001,.80),(.62,.03,.78),(.94,.12,.56),(1,.20,.0),(1,big*.6,-.02),(1,big,.03),(1,big,-.01),(1,.2,-.06)],y,tl,32,w),*c.get('hatc',(FIX,STRAW)),(560,160,48));add(hat([(.97,.24,.26),(1,.275,.01)],y,tl),*c.get('ribbon',(FLOW,(1,1,1))),(90,72,0));rg=np.random.default_rng(len(c['n']))
        if ht=='wide':
            for i in range(8):a=rg.uniform(-.2,1.9)+(np.pi if c.get('side') else 0);r=rg.uniform(.05,.30);add(ball([np.sin(a)*(Rx+.32+r*.3),y+.13+rg.uniform(0,.20),cz_+np.cos(a)*(Rz+.30+r*.3)],rg.uniform(.13,.21),'HD',.75,6),FLOW,tuple([rg.uniform(.75,1.1)]*3),(84,20 if i%2==0 else 0,0))
            if c.get('plume'):
                t=np.linspace(0,1,9);R=[]
                for q in t:a=2.4+q*2.1;rr=.20*np.sin(np.pi*min(1,q*1.05+.08))+.02;cc=np.array([np.sin(a)*(Rx+.35+.5*q),y+.30+.34*np.sin(q*2.6),cz_+np.cos(a)*(Rz+.35+.6*q)]);an=np.arange(7)/7*2*np.pi;R.append(cc+np.stack([np.cos(an)*rr*.6,np.sin(an)*rr,np.cos(an)*rr*.8],1))
                v,f=rings(R);add(one(v,f,'HD'),*c['plume'],(90,40,12))
        if ht=='small':add(ball([Rx+.12,y+.26,cz_+.35],.20,'HD',1.0,8),FLOW,n=(100,24,0))
    if ht in('flat','peak'):
        dm=HDm.clip(np.where(isear,-.05,hv[:,1]-(e[1]+.52)));dm.smooth(12,.5,dm.border()).off(.20);cc=dm.v.mean(0)
        if ht=='flat':q=ss(e[1]+.5,e[1]+1.0,dm.v[:,1]);dm.v[:,[0,2]]=cc[[0,2]]+(dm.v[:,[0,2]]-cc[[0,2]])*(1+.20*q)[:,None];dm.v[:,1]-=.16*q;dm.v[:,2]+=.06*q;dm.outside(HDm,.13).edge_smooth(5);add(dm,*c.get('hatc',(GA,(.75,.75,.75))),(170,60,26))
        else:
            add(hat([(0,.001,.66),(.95,.30,.64),(1,.32,.56),(1,.10,.30),(1,.09,-.02)],yb-.04,-10),*c.get('hatc',(GA,(.8,.8,.8))),(220,80,34));add(hat([(1,.115,.28),(1,.115,.0)],yb-.04,-10),*c.get('band',(FIX,BLK)),(60,24,0));add(ball([0,yb+.30,cz_+Rz+.16],.085,'HD',1.2,6),FIX,BRS,(30,0,0))
        fz=(hv[(np.abs(hv[:,1]-(e[1]+.55))<.1),2]).max()+.12;a_=np.linspace(-1.05,1.05,11);pt=[]
        for R in(0,1):
            for t in a_:pt.append([np.sin(t)*(Rx+.10+.03*R),e[1]+.60-.17*R*np.cos(t),cz_+np.cos(t)*(fz-cz_)+R*.52*np.cos(t*.9)])
        f=[]
        for i in range(10):f+=[[i,i+11,i+1],[i+1,i+11,i+12]]
        m=one(pt,f,'HD');m2=Me(m.v+[0,-.03,0],m.f[:,::-1].copy(),m.w);
        for q in(m,m2):add(q,*(c.get('hatc',(GA,(.7,.7,.7))) if ht=='flat' else (FIX,BLK)),(40,24,10))
    if ht=='nurse':dm=HDm.clip(np.where(isear,-.05,hv[:,1]-(e[1]+.78+.25*np.clip((hv[:,2]-ear),0,1))));dm.smooth(10,.5,dm.border()).off(.46);add(dm,FIX,WHT,(150,50,20))
    # ---------- things carried: drawn in the pose they are held in, tied to one bone
    pr=c.get('prop')
    if pr=='horn':
        m0=np.array([0,my-.10,e[2]+.18]);add(rod(m0,m0+[0,-.05,2.3],.05,.09,'HD',8),FIX,BRS,(60,16,0));add(rod(m0+[0,-.05,2.2],m0+[0,-.05,3.3],.10,.62,'HD',12,4),FIX,BRS,(120,40,12));add(rod(m0+[0,-.55,.7],m0+[0,-.55,2.2],.09,.09,'HD',7),FIX,BRS,(50,14,0))
        for q in(.9,1.2,1.5):add(rod(m0+[0,.2,q],m0+[0,-.65,q],.07,.07,'HD',6),FIX,(.62,.50,.26),(24,0,0))
    if pr=='tray':
        y=J['SP'][1]+1.0;z=cx[1]+2.35;v=lambda x,yy,zz:[x,yy,zz]
        def bx(x,yy,zz,a,b_,d,code,rgb,n=(12,12,12)):
            q=np.array([[i,j_,k_] for i in(-1,1) for j_ in(-1,1) for k_ in(-1,1)],float)*[a,b_,d]+[x,yy,zz];F=[[0,1,3],[0,3,2],[4,6,7],[4,7,5],[0,4,5],[0,5,1],[2,3,7],[2,7,6],[0,2,6],[0,6,4],[1,5,7],[1,7,3]];vv=[];ff=[]
            for t in F:ff.append([len(vv),len(vv)+1,len(vv)+2]);vv+=[q[i] for i in t]
            add(orient(one(vv,ff,'CH'),np.array([x,yy,zz])),code,rgb,n)
        bx(0,y,z,1.9,.10,1.0,FIX,col('#6b4a30'));rg=np.random.default_rng(3)
        for i in range(-3,4):
            for j in(-1,0,1):bx(i*.50,y+.13+.03*((i+j)%2),z+j*.60,.21,.03,.26,FIX,[col('#efe3c8'),col('#a9c0cc'),col('#d9b48f'),col('#c4cfa8')][(i*3+j)%4],(12,0,0))
        for q in(-1,1):add(rod([q*1.75,y,z-.8],[q*.55,ny+.25,J['NK'][2]+.35],.035,.035,'CH',5),FIX,LEA,(12,0,0))
    if pr in('parasol','cane'):P.append((pr,None,None,None))
    return dict(c=c,J=J,y0=lo,P=P,HDm=HDm,body=body,ub=ub,e=e,xm=xm)
def legw(v,J,hip,knee,k):              # cloth that hangs over both legs
    w=np.zeros((len(v),len(B)));sx=ss(-1.7,1.7,v[:,0]);d=np.clip((hip+.35-v[:,1])/1.6,0,1)*k;s=ss(knee+.55,knee-.55,-v[:,1]*-1) if 0 else 1-ss(knee-.6,knee+.6,v[:,1])
    w[:,BI['PEL']]=1-d
    for a,q in(('L',sx),('R',1-sx)):w[:,BI['TH'+a]]=d*q*(1-s);w[:,BI['SH'+a]]=d*q*s
    return w
M='universal-male-young';F='universal-female-young';cm,cf='caucasian-male-young','caucasian-female-young'
MODELS=[
 dict(n='suit lady',sex='f',t=[(F+A_,1),(cf,1)],top='jacket',hair='up',hat='wide',hatc=(GA,(.62,.62,.62)),plume=(FIX,col('#e9dfcb')),flare=3.5,trim=(GA,(.62,.62,.62)),gloves=(FIX,col('#d9cdb6'))),
 dict(n='parasol',sex='f',t=[(F+HX,.4),(cf,1)],top='dress',hair='up',hat='wide',hatc=(FIX,col('#efe3c4')),side=1,flare=3.8,sash=(FLOW,(.9,.9,.9)),trim=(GB,(1,1,1)),prop='parasol',gloves=(FIX,WHT)),
 dict(n='old lady',sex='f',t=[('universal-female-old'+HV,.45),('caucasian-female-old',1)],top='dress',hair='up',vol=.8,grey=1,hat='small',hatc=(FIX,col('#26242a')),ribbon=(FIX,col('#4a3f55')),flare=3.5,shawl=(GA,(.55,.55,.55)),gloves=(FIX,col('#2a262c'))),
 dict(n='bowler',sex='m',t=[(M+A_,1),(cm,1)],top='suit',hair='short',hat='bowler',tache=1.0),
 dict(n='boater',sex='m',t=[(M+HX,.4),(cm,1)],top='suit',hair='short',hat='boater',waistcoat=(GB,(1,1,1))),
 dict(n='workman',sex='m',t=[('universal-male-old'+A_,1),('caucasian-male-old',.55),(cm,.45)],top='suit',hair='short',hat='flat',tache=1.25,waistcoat=(FIX,col('#3a332c')),collar=(TIE,(.9,.9,.9)),boots=LEA),
 dict(n='girl',sex='f',kid=1,t=[('universal-female-child'+A_,1),('caucasian-female-child',1)],top='dress',hair='long',hat='straw',skirt=None,flare=2.7,sash=(FLOW,(1,1,1)),ribbon=(FLOW,(1,1,1))),
 dict(n='boy',sex='m',kid=1,t=[('universal-male-child'+A_,1),('caucasian-male-child',1)],top='norfolk',leg='breeches',hair='short',hat='flat'),
 dict(n='blouse',sex='f',t=[(F+A_,1),(cf,.8),('asian-female-young',.2)],top='blouse',hair='up',hat='boater',flare=3.4),
 dict(n='top hat',sex='m',t=[('universal-male-old'+A_,.6),(M+A_,.4),('caucasian-male-old',.6),(cm,.4)],top='frock',hair='short',grey=1,hat='top',tache=1.2,curl=1,waistcoat=(FIX,col('#b9b2a2')),prop='cane',gloves=(FIX,col('#c9c2b2'))),
 dict(n='old man',sex='m',t=[('universal-male-old'+HV,.55),('caucasian-male-old',1)],top='suit',hair='short',grey=1,hat='bowler',hatc=(FIX,col('#3a3029')),tache=1.2,beard=.30),
 dict(n='summer dress',sex='f',t=[(F+A_,1),(cf,.9),('african-female-young',.1)],top='dress',hair='up',hat='wide',hatc=(FIX,STRAW),flare=3.6,sash=(FLOW,(.8,.8,.8)),trim=(GB,(.95,.95,.95))),
 dict(n='uniform',sex='m',t=[(M+A_,1),(cm,1)],top='uniform',hair='short',hat='peak',tache=1.25,double=1,collar=(GA,(.8,.8,.8)),cuff=(GA,(.65,.65,.65))),
 dict(n='bandsman',sex='m',t=[(M+A_,1),(cm,.8),('asian-male-young',.2)],top='uniform',hair='short',hat='peak',band=(FIX,BRS),collar=(FIX,BRS),prop='horn'),
 dict(n='nurse',sex='f',t=[(F+A_,1),(cf,1)],top='dress',hair='up',vol=.8,hat='nurse',flare=3.2,apron=(FIX,WHT),bib=1,sash=(FIX,WHT)),
 dict(n='seller',sex='f',t=[('universal-female-old'+HV,.5),('caucasian-female-old',.8),(cf,.2)],top='blouse',hair='up',vol=.7,hat='small',hatc=(FIX,col('#2b2522')),ribbon=(FIX,col('#5a4a3a')),flare=3.5,shawl=(GA,(1,1,1)),apron=(FIX,col('#cfc6b2')),prop='tray'),
 dict(n='stallholder',sex='m',t=[('universal-male-young'+HV,.5),(cm,1)],top='waistcoat',hair='short',hat='bowler',tache=1.2,apron=(FIX,col('#d9d0bc')),bib=1),
 dict(n='engine man',sex='m',t=[('universal-male-young-maxmuscle-averageweight',.6),(M+A_,.4),(cm,1)],top='waistcoat',sleeve=1.05,hair='short',hat='flat',tache=.9,shirt=col('#b9b6aa')),
 dict(n='guide',sex='f',t=[(F+HX,.25),(cf,.75),('asian-female-young',.25)],top='blouse',hair='up',vol=1.35,flare=3.4)]
if __name__=='__main__':
    import os
    out=[]
    for c in MODELS:
        if c.get('skirt',1) is None:
            X=morph(V0,c['t']);c['skirt']=X[SK['joints'][SK['bones'][HEAD['SHL']]['head']]].mean(0)[1]-.75
        r=make(c);out.append(r);print(c['n'],round((r['HDm'].v[:,1].max()-r['y0'])/10,2),sum(p[3][0] for p in r['P'] if p[1] is not None),sum(p[3][1] for p in r['P'] if p[1] is not None),sum(p[3][2] for p in r['P'] if p[1] is not None))
    pickle.dump(out,open('/tmp/p07.pkl','wb'))
