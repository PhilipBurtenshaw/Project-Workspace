# The band: an instrument for each player, and poses worked out from where the hands have to be.
# Every pose is 24 frames long: two bars of a waltz, four frames to the beat, so the page can keep them in time.
# Lengths are in tenths of a metre. x is the player's left, y up, z forward.
import numpy as np
from scipy.interpolate import CubicSpline
from people import B,PAR
from poses import solve,stand,ax,align,nz,rx,ry,rz,look,fk
N=24;K=.1*.985
BRASS,DARKB,SILV,EBON,SKN,RED,NAVY,WOOD,WHITE,STEEL=(.76,.58,.27),(.50,.36,.16),(.78,.78,.76),(.07,.06,.065),(.90,.86,.74),(.52,.08,.09),(.10,.13,.26),(.42,.26,.14),(.93,.91,.85),(.25,.26,.28)
V=lambda *a:np.array(a,float)
# ---------- shapes. q sets how finely they are cut
class Shape:
    def __init__(s,q):s.q=q;s.v=[];s.n=[];s.f=[];s.b=[];s.s=[];s.o=0
    def put(s,v,n,f,part,rgb):
        s.v.append(v);s.n.append(n);s.f.append(np.array(f)+s.o);s.b.append(np.full(len(v),part));s.s.append(np.ones((len(v),3))*rgb);s.o+=len(v)
    def tube(s,P,r,rgb,part=0,seg=None,cap=0):
        P=np.array(P,float);r=np.ones(len(P))*r;seg=seg or s.q;t=np.gradient(P,axis=0);t/=np.linalg.norm(t,axis=1)[:,None]+1e-9
        u=np.cross(t[0],[.31,.2,.93] if abs(t[0][2])<.9 else [1,.1,0]);u/=np.linalg.norm(u);v=[];n=[];dr=np.gradient(r)/(np.linalg.norm(np.gradient(P,axis=0),axis=1)+1e-9);an=np.arange(seg)/seg*2*np.pi
        for i in range(len(P)):
            u=u-t[i]*(u@t[i]);u/=np.linalg.norm(u);w=np.cross(t[i],u);d=np.outer(np.cos(an),u)+np.outer(np.sin(an),w);v.append(P[i]+d*r[i]);m=d-t[i]*dr[i];n.append(m/np.linalg.norm(m,axis=1)[:,None])
        f=[]
        for i in range(len(P)-1):
            for j in range(seg):a=i*seg+j;b=i*seg+(j+1)%seg;f+=[[a,b,b+seg],[a,b+seg,a+seg]]
        s.put(np.vstack(v),np.vstack(n),f,part,rgb)
        for e in ([0,-1] if cap==1 else []):s.disc(P[e],t[e]*(1 if e else -1),r[e],rgb,part,seg)
    def disc(s,c,d,r,rgb,part=0,seg=None):
        seg=seg or s.q;d=nz(d);u=nz(np.cross(d,[.3,.9,.2] if abs(d[1])<.8 else [1,0,.1]));w=np.cross(d,u);an=np.arange(seg)/seg*2*np.pi;v=np.vstack([[c],c+(np.outer(np.cos(an),u)+np.outer(np.sin(an),w))*r]);s.put(v,np.ones_like(v)*d,[[0,1+j,1+(j+1)%seg] for j in range(seg)],part,rgb)
    def rod(s,a,b,r,rgb,part=0,r1=None,seg=None,cap=1):s.tube([a,b],[r,r if r1 is None else r1],rgb,part,seg,cap)
    def done(s):v,n,b,c=(np.concatenate(x) for x in(s.v,s.n,s.b,s.s));return dict(v=v,n=n,b=b,s=c,f=np.vstack(s.f))
def curve(P,n):P=np.array(P,float);t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];return CubicSpline(t,P)(np.linspace(0,t[-1],n))
flare=lambda n,a,b,k=3.2:a+(b-a)*np.linspace(0,1,n)**k
def bell(s,a,d,L,r0,r1,rgb=BRASS,part=0):       # a flared bell, bright outside and dark down the throat
    n=9 if s.q>9 else 5;t=np.linspace(0,1,n)**.7;P=a+np.outer(t*L,nz(d));r=r0+(r1-r0)*t**4;s.tube(P,r,rgb,part,int(s.q*1.6))
    if s.q>9:s.tube(P[::-1],r[::-1]*.96,DARKB,part,int(s.q*1.6))   # further away one surface is enough
def cornet(s,o):
    fine=s.q>6;s.rod(o,o+V(0,0,.4),.13,BRASS,r1=.05);n=22 if fine else 9;s.tube(o+curve([(0,0,.35),(0,0,2),(0,0,3.3),(0,-.18,3.62),(0,-.55,3.75),(0,-.9,3.6),(0,-1.05,3.3),(0,-1.05,1.6)],n),.075,BRASS)
    s.tube(o+curve([(.05,-.75,1.5),(.12,-.78,.95),(.2,-.6,.62),(.25,-.32,.6),(.27,-.12,.95),(.27,-.1,2)],n),np.linspace(.08,.1,n),BRASS);bell(s,o+V(.27,-.1,1.95),(0,0,1),2.7,.1,.66)
    for z in(1.45,1.8,2.15):s.rod(o+V(0,-1.25,z),o+V(0,.12,z),.155,BRASS);s.rod(o+V(0,.12,z),o+V(0,.36,z),.045,SILV);s.rod(o+V(0,.36,z),o+V(0,.42,z),.13,SILV)
def trombone(s,o):
    n=16 if s.q>6 else 7;s.rod(o,o+V(0,0,.45),.15,BRASS,r1=.06)
    for x in(0,-.95):s.rod(o+V(x,0,.4),o+V(x,0,5.6),.06,SILV)                                     # inner slide
    for z in(.9,1.35):s.rod(o+V(0,0,z),o+V(-.95,0,z),.07,BRASS)
    for x in(0,-.95):s.rod(o+V(x,0,2),o+V(x,0,7),.095,BRASS,1,cap=0)                               # the part that slides
    s.tube(o+curve([(0,0,7),(-.1,0,7.35),(-.475,0,7.55),(-.85,0,7.35),(-.95,0,7)],n),.095,BRASS,1);s.rod(o+V(0,0,2.1),o+V(-.95,0,2.1),.08,BRASS,1)
    s.tube(o+curve([(-.95,0,.6),(-.6,.2,-.4),(.5,.3,-1.4),(1.2,.4,-2.2),(1.5,.55,-2.5),(1.75,.75,-2.2),(1.75,.8,-1.4),(1.6,.75,.6)],n+4),np.linspace(.09,.14,n+4),BRASS);bell(s,o+V(1.6,.75,.5),(-.03,0,1),3.6,.14,1.02)
    s.rod(o+V(0,0,1.1),o+V(1.6,.75,1.1),.05,BRASS)
def reed(s,o):
    d=nz([0,-.84,.54]);p=lambda q:o+d*q;s.rod(p(-.1),p(.8),.075,EBON,r1=.14);s.rod(p(.8),p(5.3),.145,EBON,cap=0);s.tube([p(5.2),p(5.7),p(6.1),p(6.35)],[.15,.19,.3,.4],EBON,cap=1)
    for q in(.8,1.4,3.2,5.2):s.rod(p(q),p(q+.12),.18,SILV)
    if s.q>6:
        for q in(1.9,2.3,2.7,3.7,4.1,4.5):s.rod(p(q)+V(0,.08,.12),p(q)+V(0,.14,.2),.1,SILV)
        s.rod(p(1.6)+V(.16,0,.08),p(4.9)+V(.16,0,.08),.03,SILV)
FD=nz([-1,-.16,.10])
def flute(s,o):
    o=o+V(0,-.10,.10);p=lambda q:o+FD*q;s.rod(p(-.9),p(5.6),.125,(.16,.09,.06))
    for q in(-.9,.75,3.1,5.4):s.rod(p(q),p(q+.14),.16,SILV)
    if s.q>6:
        for q in(1.7,2.1,2.5,3.7,4.1,4.5):s.rod(p(q)+V(0,.1,.02),p(q)+V(0,.17,.03),.1,SILV)
def big(s,o,k,lo,hi,rb,r1):                     # euphonium and tuba: a wide tube folded up on itself, bell to the sky
    fine=s.q>6;n=26 if fine else 11;x=.95*k;z=1.75*k+.35;s.rod(o,o+V(0,-.03,.45),.17,BRASS,r1=.07);s.tube(o+curve([(0,-.03,.4),(-.15,-.15,1.0),(-.55*k,-.9,z),(-.62*k,-2.2,z)],8),.09,BRASS)
    P=curve([(-.55*k,-1.6,z),(-.6*k,lo+1.2,z),(-.35*k,lo+.25,z),(.2*k,lo,z),(.78*k,lo+.3,z),(x,lo+1.3,z),(x,lo*.6-.4,z),(x,-2.6,z),(x,-1.8,z)],n);s.tube(o+P,np.linspace(rb*.34,rb,n),BRASS);bell(s,o+V(x,-1.9,z),(0,1,0),hi+1.9,rb,r1)
    s.tube(o+curve([(-.55*k,-1.7,z),(-.3*k,-1.05,z),(.1*k,-1.2,z),(.18*k,-2,z),(.12*k,lo+1.6,z),(-.1*k,lo+1.2,z),(-.28*k,lo+1.6,z),(-.3*k,-2.6,z)],n),rb*.3,BRASS)
    for i in range(3):
        c=V(-.95*k-.05,0,z-.2+.36*i);s.rod(o+c+V(0,-4.2,0),o+c+V(0,-2.6,0),.17,BRASS);s.rod(o+c+V(0,-2.6,0),o+c+V(0,-2.35,0),.05,SILV);s.rod(o+c+V(0,-2.35,0),o+c+V(0,-2.28,0),.14,SILV)
    s.rod(o+V(-.6*k,-3.4,z),o+V(-.95*k,-3.4,z),.1,BRASS)
def side(s,o):
    c=V(0,8.6,3.9);m=int(s.q*1.8);s.tube([c+V(0,-1.5,0),c],[1.75,1.75],RED,0,m);s.disc(c,(0,1,0),1.72,SKN,0,m);s.disc(c+V(0,-1.5,0),(0,-1,0),1.72,SKN,0,m)
    for y in(-1.55,-.12):s.tube([c+V(0,y,0),c+V(0,y+.2,0)],[1.86,1.86],WHITE,0,m)
    if s.q>6:
        for i in range(10):a=i*np.pi/5;b=a+np.pi/10;p=lambda t,y:c+V(np.sin(t)*1.88,y,np.cos(t)*1.88);s.rod(p(a,-.1),p(b,-1.4),.035,WHITE,seg=4,cap=0);s.rod(p(b,-1.4),p(a+np.pi/5,-.1),.035,WHITE,seg=4,cap=0)
    s.rod(c+V(0,-1.5,0),c+V(0,-4,0),.09,STEEL)
    for i in range(3):a=i*2.094;s.rod(c+V(0,-4,0),V(np.sin(a)*2,0,3.9+np.cos(a)*2),.07,STEEL)
    for q in(1,2):s.rod(V(0,0,-.7),V(0,0,3.6),.065,WOOD,q,r1=.045,seg=5);s.rod(V(0,0,3.55),V(0,0,3.8),.09,WOOD,q,seg=5)
def bass(s,o):
    c=V(0,8.7,5.4);m=int(s.q*2);w=1.7;r=3.5;s.tube([c+V(-w,0,0),c+V(w,0,0)],[r,r],NAVY,0,m)
    for q in(-1,1):s.disc(c+V(q*w,0,0),(q,0,0),r*.99,SKN,0,m);s.tube([c+V(q*(w-.3),0,0),c+V(q*(w+.08),0,0)],[r+.12,r+.12],RED,0,m)
    if s.q>6:
        for i in range(12):a=i*np.pi/6;b=a+np.pi/12;p=lambda t,x:c+V(x,np.sin(t)*(r+.1),np.cos(t)*(r+.1));s.rod(p(a,-w+.1),p(b,w-.1),.045,WHITE,seg=4,cap=0);s.rod(p(b,w-.1),p(a+np.pi/6,-w+.1),.045,WHITE,seg=4,cap=0)
    for x in(-1.3,1.3):s.rod(V(x,0,3.6),V(x,6.3,7.4),.11,WOOD,seg=5);s.rod(V(x,0,7.2),V(x,6.3,3.4),.11,WOOD,seg=5)
    s.rod(V(0,0,-.5),V(0,0,2.3),.09,WOOD,1,seg=6);t=np.linspace(-1,1,6);s.tube([V(0,0,2.5+.42*a) for a in t],.42*np.sqrt(np.maximum(.02,1-t*t)),WHITE,1)
def plates(s,o):
    m=int(s.q*2.2)
    for q,g in((1,1),(2,-1)):                   # each plate faces along x, with a cupped middle and a strap
        P=[V(g*x,0,0) for x in(.42,.40,.30,.10,0)];r=[.02,.28,.48,.6,1.75];s.tube(P,r,BRASS,q,m);s.tube([p-V(g*.03,0,0) for p in P[::-1]],r[::-1],BRASS,q,m);s.rod(V(g*.4,0,0),V(g*.75,0,0),.1,(.3,.18,.1),q,seg=5)
def baton(s,o):s.rod(V(0,0,-.5),V(0,0,.3),.09,WOOD,0,r1=.06,seg=6);s.rod(V(0,0,.3),V(0,0,3.6),.065,WHITE,0,r1=.035,seg=6)
# ---------- playing
def make(r):
    J,o,y0=r['J'],r['m0'],r['y0'];F0=V(0,y0,0);rest=lambda b:J[{'UA':'FA','FA':'HA','HA':'F1'}[b[:-1]]+b[-1]]-J[b]
    def frame(a,p):a=nz(a);p=np.array(p,float);p=nz(p-a*(a@p));return np.stack([a,p,np.cross(a,p)],1)
    def arm(R,s,G,hd,palm,pole,curl=50,curl2=None):
        """put the palm of one hand at G, pointing along hd, with the elbow out towards pole"""
        sg=1 if s=='L' else -1;S=fk(J,R)['UA'+s];h=rest('HA'+s);p0=np.array([-sg*.62,-.62,.10]);hd=nz(hd);palm=np.array(palm,float);palm=nz(palm-hd*(hd@palm))
        W=np.array(G,float)-hd*.72-palm*.30;a,b=np.linalg.norm(rest('UA'+s)),np.linalg.norm(rest('FA'+s));D=W-S;d=np.linalg.norm(D);miss=max(0,d-(a+b)*.995);d=min(d,(a+b)*.995);D=nz(D);k=(a*a-b*b+d*d)/(2*d);q=np.array(pole,float);q=nz(q-D*(D@q))
        E=S+D*k+q*np.sqrt(max(0,a*a-k*k));W=S+D*d
        U=align(R['CL'+s]@rest('UA'+s),E-S)@R['CL'+s];A=align(U@rest('FA'+s),W-E)@U;H=frame(hd,palm)@frame(h,p0).T
        f=nz(W-E);A0=align(A@h,hd)@A;x=A0@p0;x=x-hd*(hd@x);tw=np.degrees(np.arctan2(np.cross(x,palm)@hd,x@palm));A=ax(f,np.radians(np.clip(tw,-150,150)*.6))@A
        R['UA'+s],R['FA'+s],R['HA'+s]=U,A,H;axis=nz(np.cross(h,p0));R['F1'+s]=H@ax(axis,np.radians(curl*.8));R['F2'+s]=R['F1'+s]@ax(axis,np.radians(curl if curl2 is None else curl2));return miss
    P={};G=[];worst={}
    def play(n,shape,body,hands,parts=None,held=1):
        fr=[];T=[];mm=0
        for i in range(N):
            t=2*np.pi*i/N;R=solve({**stand(.1,.10),**body(t,i)});p=fk(J,R);at=(lambda v:p['HD']+R['HD']@(o+np.array(v,float)-J['HD'])) if held else (lambda v:np.array(v,float)+F0)
            tr=(lambda v:R['HD']@np.array(v,float)) if held else (lambda v:np.array(v,float))
            for s,h in hands(t,i).items():mm=max(mm,arm(R,s,at(h[0]),tr(h[1]),tr(h[2]),h[3],*h[4:]))
            fr.append(R);M=[]
            for A,c in ([(R['HD'],p['HD']-R['HD']@J['HD'])] if held else [(np.eye(3),V(0,0,0))])+(parts(t,i,R,at) if parts else []):
                # what moves a point given in metres above the floor
                M.append(np.hstack([A,((A@F0+c-F0 if held else c)*K)[:,None]]))
            T.append(M)
        L=[]
        for q in(12,8,5):s=Shape(q);shape(s,o if held else V(0,0,0));a=s.done();a['v']=(a['v']-(F0 if held else 0))*K;L.append(a)
        P[n]=fr;G.append(dict(n=n,T=np.array(T),lod=L,held=held));worst[n]=round(float(mm),2)
    s_=np.sin;pulse=lambda i,hits,w=2.:max(max(0,1-min(abs(i-h),N-abs(i-h))/w) for h in hits)    # 1 on a hit, falling to 0
    breathe=lambda a=2.2,p=0,hx=2,hy=0:(lambda t,i:dict(PEL=rz(a*s_(t+p)),SP=rz(-a*.5*s_(t+p))@ry(1.5*s_(t+p)),CH=rx(-3+1.1*s_(2*t+p)),HDw=look(hx+1.6*s_(2*t+p),hy+2.5*s_(t+p))))
    lo=V(.5,-1,-.1);mir=V(-.5,-1,-.1);wig=lambda i,k:9*s_(i*np.pi/2+k)
    play('cornet',cornet,breathe(2,.3,0),lambda t,i:dict(L=((.10,-.55,1.75),(-.10,.30,1),(-1,0,0),(.8,-1,0),62),R=((-.05,.42,1.62),(.45,.02,1),(.35,-1,0),(-.8,-1,0),22+wig(i,0),34+wig(i,2))))
    zs=CubicSpline(np.r_[0,2.6,4,6.6,8,10.6,12,14.6,16,18.6,20,22.6,24],[2.2,2.2,3.5,3.5,2.8,2.8,4.1,4.1,3.0,3.0,2.5,2.5,2.2],bc_type='periodic')
    zz=[float(np.clip(zs(i),2.2,4.1)) for i in range(N)]
    play('trombone',trombone,breathe(2,.9,-1),lambda t,i:dict(L=((.0,-.15,1.15),(-.25,.55,.8),(-1,0,0),(.9,-1,0),64),R=((-.48,-.05,zz[i]+.02),(.35,.25,.9),(.8,.1,-.3),(-.9,-1,0),58)),lambda t,i,R,at:[(R['HD'],at(-o+V(0,0,zz[i]-2.1)))])
    c=nz([0,-.84,.54])
    play('clarinet',reed,breathe(2.4,1.5,5),lambda t,i:{s:(c*q+V(g*.10,.14,.22),(-g*.86,.28 if g>0 else .20,.28),(-g*.30,-.25,-.9),(g*.7,-1,-.1),30+wig(i,g),38+wig(i,g+2)) for s,g,q in(('L',1,2.3),('R',-1,4.1))})
    f=lambda q:V(0,-.10,.10)+FD*q
    play('flute',flute,breathe(2.4,2.2,3,8),lambda t,i:dict(L=(f(2.1)+V(.1,.05,.18),(-.55,.70,.05),(-.15,.1,-1),(.5,-1,.5),40+wig(i,0),44+wig(i,2)),R=(f(4.1)+V(0,.12,-.12),(.30,.35,.85),(.1,-.9,.45),(-.7,-1,-.2),30+wig(i,1),44+wig(i,3))))
    def horn(n,k,lo_,hi,rb,r1):
        z=1.75*k+.35;play(n,lambda s,q:big(s,q,k,lo_,hi,rb,r1),breathe(1.6,.6,2),lambda t,i:dict(L=((.95*k+rb*.55,lo_*.62,z+rb*.95),(-.75,.25,.35),(-.45,0,-1),(.9,-.8,-.2),34),R=((-.95*k-.05,-2.12,z+.05),(.35,-.05,.95),(.15,-1,0),(-.9,-.8,-.2),20+wig(i,0),34+wig(i,2))))
    horn('euphonium',1.,-6.2,1.7,.42,1.35);horn('tuba',1.28,-7.4,3.6,.62,1.95)
    # drums stand on the floor, so these hands are placed from the ground up
    aim=lambda a,b:frame(np.array(b)-a,V(0,1,0))@np.array([[0,0,1],[0,1,0],[-1,0,0]],float)        # turns +z towards b
    SD=V(0,8.6,3.9);hit=dict(R=[0,4,8,12,16,20],L=[6,10,18,22])
    def sticks(i):
        q={}
        for s,g in(('L',1),('R',-1)):u=1-pulse(i,hit[s],2.);a=V(g*1.75,9.75+.75*u,1.75);q[s]=(a,V(g*.40,8.68+1.9*u,3.7)-a)
        return q
    def stk(t,i,R,at):
        q=sticks(i);w=[]
        for s in 'LR':a,d=q[s];M=aim(a,a+d);w.append((M,a))
        return w
    play('side',side,lambda t,i:dict(PEL=rz(1.4*s_(t)),CH=rx(4),HDw=look(9+2*pulse(i,hit['R']),4*s_(t))),lambda t,i:{s:(sticks(i)[s][0],nz(sticks(i)[s][1])+V(0,.05,0),(-g*.35,-1,0),(g*1.,-.7,-.4),64) for s,g in(('L',1),('R',-1))},stk,0)
    def bt(i):u=1-pulse(i,[0,12],4.);u=u*u*(3-2*u);a=V(-3.9-1.3*u,10.0+.7*u,3.2-.3*u);return a,V(-2.12-3.0*u,8.9+1.6*u,5.0-.3*u)-a
    play('bass',bass,lambda t,i:dict(PEL=ry(-3)@rz(1.5*s_(t)),CH=ry(-4)@rx(3),HDw=look(1+3*pulse(i,[0,12]),-7+3*s_(t))),lambda t,i:dict(R=(bt(i)[0],nz(bt(i)[1]),(.8,-.55,0),(-1,-.6,-.4),66),L=(V(.9,12.42,4.6),(-.25,-.02,1),(0,-1,0),(1,-.6,-.2),16)),lambda t,i,R,at:[(aim(bt(i)[0],bt(i)[0]+bt(i)[1]),bt(i)[0])],0)
    def cy(i):q=min(i%12,12-i%12);u=min(1,q/4.5);u=u*(2-u);return .06+1.75*u,(-.5+1.0*(i%12)/12)*u
    play('cymbals',plates,lambda t,i:dict(PEL=rz(1.2*s_(t)),CH=rx(-2-2*cy(i)[0]),HDw=look(0,6*s_(t))),lambda t,i:{s:(V(g*(cy(i)[0]+.72),12.0+g*cy(i)[1]*.7,3.7),(0,.42,.9),(-g,0,0),(g*1,-.8,-.2),66) for s,g in(('L',1),('R',-1))},lambda t,i,R,at:[(rz(-g*6)@ry(g*5),V(g*cy(i)[0],12.0+g*cy(i)[1]*.7,3.7)) for g in(1,-1)],0)
    kn=[0,2,4,6,8,10];PT=np.array([(-1.5,10.9,4.3),(-1.3,12.4,4.3),(-3.3,11.3,3.9),(-3.0,12.6,3.9),(-2.2,12.4,4.1),(-1.6,15.0,3.9)]);sp=CubicSpline(np.r_[kn,12],np.vstack([PT,PT[:1]]),bc_type='periodic')
    def wand(i):a=sp(i%12);b=sp((i-.8)%12);return a,nz(V(.28,.42,1)+(b-a)*V(.5,.45,0))
    play('conductor',baton,lambda t,i:dict(PEL=rz(1.6*s_(t)),CH=rx(-2)@ry(3*s_(2*t)),HDw=look(1+2.5*np.cos(2*t),16*s_(t))),lambda t,i:dict(R=(wand(i)[0],wand(i)[1]*V(1,.4,1),(.35,-1,0),(-1,-.7,-.3),52),L=(V(1.9,11.6,3.9)+(sp((i+0)%12)-PT.mean(0))*V(-.6,.45,.5),(-.15,.35,1),(-.5,-.8,0),(1,-.7,-.3),16)),None,0)
    for i in range(N):a,d=wand(i);M=aim(a,a+d);G[-1]['T'][i,0]=np.hstack([M,((a)*K)[:,None]])
    print('hands short of their mark by',worst,'faces',{g['n']:[len(l['f']) for l in g['lod']] for g in G});return dict(anim=P,gear=G)
