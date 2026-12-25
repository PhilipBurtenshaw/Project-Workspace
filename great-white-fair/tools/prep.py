import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));WORK=os.path.join(ROOT,'tools','work');os.makedirs(WORK,exist_ok=True)
CC0=os.environ.get('CC0_ASSETS',os.path.join(WORK,'cc0'))  # downloaded Poly Haven and ambientCG scans
import cv2,numpy as np,glob,os,json
C=CC0+'/';O=ROOT+'/a/';rng=np.random.default_rng(7)
s2l=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4);l2s=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,1e-9,None)**(1/2.4)-.055)
J444=[cv2.IMWRITE_JPEG_QUALITY,90,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444]
# ---- skies: upper half, enlarged with finer cloud edges than the 2K scan holds
def fbm(w,h,f,o,seed,wrapx=True):
    r=np.random.default_rng(seed);s=np.zeros((h,w),np.float32);a=1.;t=0
    for k in range(o):
        gw=int(f*2**k*4);gh=max(4,int(f*2**k*4*h/w));g=r.normal(size=(gh+4,gw)).astype(np.float32);g=np.hstack([g[:,-4:],g,g[:,:4]]);b=cv2.resize(g,((gw+8)*max(1,w//gw+1),(gh+4)*max(1,h//gh+1)),interpolation=cv2.INTER_CUBIC);sx=b.shape[1]/(gw+8);sy=b.shape[0]/(gh+4)
        mx,my=np.meshgrid((np.arange(w,dtype=np.float32)/w*gw+4)*sx,(np.arange(h,dtype=np.float32)/h*gh+2)*sy);s+=a*cv2.remap(b,mx,my,cv2.INTER_LINEAR);t+=a;a*=.62
    return s/t
def sky(name,out,sat=1.,M=6.,det=1.,dusk=0):
    a=cv2.imread(glob.glob(C+'polyhaven-hdris-pure-skies/%s_puresky/*_2k.hdr'%name)[0],-1)[:512].astype(np.float32)
    med=np.median(a.mean(2));a=a/med*.5;g=a.mean(2,keepdims=True);a=g+(a-g)*sat
    if dusk: # turn a bright sunset into the blue hour: deep blue above, a band of rose and orange low down
        a=np.maximum(a,1e-4);l=(a@np.array([.114,.587,.299],np.float32))[...,None];el=(1-(np.arange(512)+.5)/512)[:,None,None];t=np.clip((l-1.1)/4.5,0,1);t=t*t*(3-2*t)*np.clip(1.15-el*3.4,0,1);lc=.5*l/(1+.75*l);hue=np.clip(a/l,.3,1.9)
        tint=(1-t)*np.array([.80,.45,.36])+t*np.array([.42,.52,1.0]);a=hue**.6*lc*tint*(1-.45*np.clip(el*1.6,0,1));a=a.astype(np.float32)
    a=np.clip(a/M,0,1)**(1/2.2)
    W,H=4096,1024;n1,n2,n3=[fbm(W,H,40,6,s) for s in(1,2,3)];mx,my=np.meshgrid(np.arange(W,dtype=np.float32)/2,np.arange(H,dtype=np.float32)/2)
    pad=16;b=np.hstack([a[:,-pad:],a,a[:,:pad]]);up=cv2.remap(b,mx+pad+n1*3.2*det,np.clip(my+n2*2.6*det,0,510.5),cv2.INTER_CUBIC);L=up.mean(2);lo=cv2.GaussianBlur(L,(0,0),9);ed=np.abs(cv2.GaussianBlur(L,(0,0),3)-lo);r=up[...,2]/np.maximum(up[...,0],1e-3);m=np.clip((r-.72)*3.2,0,1)*np.clip(ed*26,0.12,1)
    up=up+(up-cv2.GaussianBlur(up,(0,0),2.2))*.9;up*=(1+n3*.085*det*m)[...,None]
    cv2.imwrite(O+out,np.clip(up*255+.5,0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,91,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
sky('kloppenheim_06','sky_day.jpg',1.12,6.,.55);sky('belfast_sunset','sky_dusk.jpg',1.,1.2,.35,1)
if len(__import__('sys').argv)>1:raise SystemExit
# ---- surfaces: colour divided by its own average, so the page sets the hue
def pick(n):
    f=glob.glob(C+'*/'+n+'/1K-JPG/*_Color.jpg')or glob.glob(C+'*/'+n+'/1k/*_diff_1k.jpg')
    r=lambda q:cv2.imread(q,1);b=f[0];return r(b),r(b.replace('_Color','_NormalGL').replace('_diff_','_nor_gl_')),r(b.replace('_Color','_Displacement').replace('_diff_','_disp_'))
L=['white_plaster_02','Gravel003','Grass004','RoofingTiles003','RoofingTiles014A','old_planks_02','red_brick_03','Bricks011'];A=[];N=[]
for i,n in enumerate(L):
    c,nm,d=pick(n);z=lambda q:cv2.resize(q,(512,512),interpolation=cv2.INTER_AREA)
    c=s2l(z(c).astype(np.float32)/255);m=c.mean((0,1));sat=[.5,.75,1,.4,1,.8,1,.35][i];c=c/m;g=c.mean(2,keepdims=True);c=g+(c-g)*sat
    # flatten big blotches so tiles don't show
    lo=cv2.GaussianBlur(np.tile(c,(3,3,1)),(0,0),60)[512:1024,512:1024];c=c/(lo**(.55 if i in(0,) else .8))
    A.append((l2s(np.clip(c*.4,0,1))*255+.5).astype(np.uint8));nm=z(nm);h=z(d)[...,0].astype(np.float32);h=(h-np.percentile(h,1))/max(1,np.ptp(np.percentile(h,[1,99])));nm=nm.copy();nm[...,0]=np.clip(h*255,0,255);N.append(nm);print(n,l2s(m)[::-1].round(2))
cv2.imwrite(O+'tex_c.jpg',np.vstack(A),[cv2.IMWRITE_JPEG_QUALITY,86]);cv2.imwrite(O+'tex_n.jpg',np.vstack(N),J444)
# ---- leaf sprays: 2x2 tiles, colour on the left and the cut-out on the right
q=C+'ambientcg-atlases/LeafSet024/1K-JPG/LeafSet024_1K-JPG_';lc=cv2.imread(q+'Color.jpg');lo=cv2.imread(q+'Opacity.jpg',0)
n,lab,st,_=cv2.connectedComponentsWithStats((lo>128).astype(np.uint8));LV=[]
for i in range(1,n):
    x,y,w,h,a=st[i]
    if a<9000:continue
    m=np.where(lab[y:y+h,x:x+w]==i,lo[y:y+h,x:x+w],0);LV.append((lc[y:y+h,x:x+w].astype(np.float32)/255,m.astype(np.float32)/255,a))
LV.sort(key=lambda t:-t[2]);LV=LV[:9];print('leaves',len(LV),[l[1].shape for l in LV][:3])
SZ=1024
def spray(nl,ls,shape,dark=.45,twig=True):
    col=np.zeros((SZ,SZ,3),np.float32);al=np.zeros((SZ,SZ),np.float32);T=[]
    if twig:
        for k in range(9):
            a=rng.uniform(-1.25,1.25);p=np.array([SZ/2,SZ*.97]);d=np.array([np.sin(a),-np.cos(a)]);pts=[p.copy()]
            for s in range(22):
                d+=rng.normal(0,.12,2)+[0,-.01];d/=np.linalg.norm(d);p=p+d*SZ*.036;pts.append(p.copy())
            T.append(np.array(pts));cv2.polylines(al,[np.array(pts).astype(np.int32)],False,1.,5,cv2.LINE_AA);m=np.zeros_like(al);cv2.polylines(m,[np.array(pts).astype(np.int32)],False,1.,5,cv2.LINE_AA);col=col*(1-m[...,None])+m[...,None]*np.array([.12,.17,.2])
    for k in range(nl):
        t=k/nl;c,m,_=LV[rng.integers(len(LV))]
        if twig and rng.random()<.8:P=T[rng.integers(len(T))];p=P[rng.integers(5,len(P))]+rng.normal(0,SZ*.03,2)
        else:
            while 1:
                p=rng.uniform(SZ*.1,SZ*.9,2)
                if shape((p-SZ/2)/(SZ/2)):break
        if not shape((p-SZ/2)/(SZ/2)):continue
        s=ls*rng.uniform(.75,1.2)*SZ/m.shape[0];a=np.arctan2(p[0]-SZ/2,SZ*.9-p[1])+rng.normal(0,.7);f=rng.uniform(.45,1.);h,w=m.shape
        M=np.array([[np.cos(a)*s*f,-np.sin(a)*s],[np.sin(a)*s*f,np.cos(a)*s]]);t0=p-M@np.array([w/2,h*.9]);M=np.hstack([M,t0[:,None]]).astype(np.float32)
        cc=cv2.warpAffine(c,M,(SZ,SZ),flags=cv2.INTER_AREA);mm=cv2.warpAffine(m,M,(SZ,SZ),flags=cv2.INTER_AREA)
        sh=cv2.GaussianBlur(mm,(0,0),7);col*=(1-.4*np.roll(sh,(7,4),(0,1))*(1-mm))[...,None]
        b=(dark+(1-dark)*t**.8)*rng.uniform(.8,1.18);hue=np.array([rng.uniform(.7,1.05),1.,rng.uniform(.75,1.15)])
        col=col*(1-mm[...,None])+cc*mm[...,None]*b*hue;al=np.maximum(al,mm)
    return col,al
disc=lambda q:np.hypot(*q)<.86
t0=spray(560,.082,disc);t1=spray(330,.088,lambda q:np.hypot(q[0],q[1]*.9)<.8);t2=spray(760,.062,disc,.35)
# grass tuft, with a few seed heads
col=np.zeros((SZ,SZ,3),np.float32);al=np.zeros((SZ,SZ),np.float32)
for k in range(120):
    x=SZ/2+rng.normal(0,SZ*.17);l=SZ*rng.uniform(.35,.93);b=rng.normal(0,.28)+(x-SZ/2)/SZ*1.1;w=rng.uniform(7,13);y=np.linspace(0,1,14);cx=x+b*l*y**2;cy=SZ-l*y*(1-.12*abs(b)*y);ww=w*(1-y**2.2)
    poly=np.vstack([np.c_[cx-ww,cy],np.c_[cx+ww,cy][::-1]]).astype(np.int32);c=np.array([.16,.42,.3])*rng.uniform(.6,1.3)*np.array([rng.uniform(.6,1),1,rng.uniform(.8,1.5)]);m=np.zeros((SZ,SZ),np.float32);cv2.fillPoly(m,[poly],1.,cv2.LINE_AA);g=np.linspace(1.15,.35,SZ)[:,None,None];col=col*(1-m[...,None])+m[...,None]*c*g;al=np.maximum(al,m)
t3=(col,al)
def pad(c,a):
    c=c.copy();w=a.copy();o=c*a[...,None]
    acc=o.copy();ww=a.copy()
    for s in(2,4,8,16,40,90):
        b=cv2.GaussianBlur(o,(0,0),s);bw=cv2.GaussianBlur(a,(0,0),s);k=(ww<.02);acc[k]=(b/np.maximum(bw,1e-4)[...,None])[k]*np.minimum(1,bw[k]*500)[:,None];ww=np.where(k,np.minimum(1,bw*500)*.99,ww)
    return acc/np.maximum(ww,1e-3)[...,None]
ti=[t0,t1,t2,t3];ti=[(cv2.resize(pad(c,a),(512,512),interpolation=cv2.INTER_AREA),cv2.resize(a,(512,512),interpolation=cv2.INTER_AREA)) for c,a in ti]
col=np.vstack([np.hstack([ti[0][0],ti[1][0]]),np.hstack([ti[2][0],ti[3][0]])]);al=np.vstack([np.hstack([ti[0][1],ti[1][1]]),np.hstack([ti[2][1],ti[3][1]])])
cv2.imwrite(O+'leaf.jpg',np.hstack([np.clip(col*255,0,255),np.repeat(al[...,None]*255,3,2)]).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,88]);print('cover',al.mean())
# ---- carved plaster: draw heights, then turn them into slopes and hollows
W=2048
def grid(w,h):y,x=np.mgrid[0:h,0:w].astype(np.float32);return x+.5,y+.5
dome=lambda d,r:np.sqrt(np.clip(1-(np.clip(d,0,None)/r)**2,0,1))
def stroke(H,pts,r0,r1,ht,wrap=None):
    pts=np.asarray(pts,np.float32);h,w=H.shape;x,y=grid(w,h);n=len(pts)
    for k in range(n-1):
        a,b=pts[k],pts[k+1];r=r0+(r1-r0)*k/max(1,n-2)
        for off in((0,)if not wrap else(-wrap,0,wrap)):
            x0,x1=min(a[0],b[0])+off-r-2,max(a[0],b[0])+off+r+2;y0,y1=min(a[1],b[1])-r-2,max(a[1],b[1])+r+2
            i0,i1,j0,j1=int(max(0,x0)),int(min(w,x1)),int(max(0,y0)),int(min(h,y1))
            if i1<=i0 or j1<=j0:continue
            X,Y=x[j0:j1,i0:i1]-off,y[j0:j1,i0:i1];d=b-a;t=np.clip(((X-a[0])*d[0]+(Y-a[1])*d[1])/max(1e-6,d@d),0,1);D=np.hypot(X-a[0]-t*d[0],Y-a[1]-t*d[1]);S=H[j0:j1,i0:i1];np.maximum(S,ht*dome(D,r),out=S)
def leaf(H,p,a,l,w,ht,wrap=None):
    p=np.array(p,np.float32);t=np.linspace(0,1,9);prof=np.sin(np.pi*np.clip(t,.04,1)**.75);d=np.array([np.cos(a),np.sin(a)]);nn=np.array([-d[1],d[0]])
    for s in(-1,1):stroke(H,[p+d*l*u+nn*s*w*.42*v for u,v in zip(t,prof)],w*.34,w*.12,ht,wrap)
    stroke(H,[p,p+d*l],w*.16,w*.08,ht*.8,wrap)
def rosette(H,c,r,ht,n=8,wrap=None):
    for i in range(n):leaf(H,c,i*2*np.pi/n,r,r*.62,ht,wrap)
    x,y=grid(H.shape[1],H.shape[0]);np.maximum(H,ht*1.15*dome(np.hypot(x-c[0],y-c[1]),r*.26),out=H)
def scroll(w,h):
    H=np.zeros((h,w),np.float32);n=4;p=w/n
    stroke(H,[(x,h/2+np.sin(x/p*np.pi)*h*.2) for x in np.linspace(-p*.2,w+p*.2,140)],h*.035,h*.035,.7)
    for i in range(n):
        s=1 if i%2 else -1;c=np.array([p*(i+.5),h/2+s*h*.02]);t=np.linspace(0,1,46);R=h*.4*(1-t)**.8+h*.05;an=s*(t*9.5)+(np.pi if s>0 else 0)
        P=np.c_[c[0]+np.cos(an)*R*1.05,c[1]+np.sin(an)*R];stroke(H,P,h*.05,h*.028,.85,w)
        for k in range(2,30,4):
            a=an[k]+(.9 if s>0 else -.9);leaf(H,P[k],a,h*.2*(1-k/50),h*.13,.8,w)
        rosette(H,c,h*.13,1.,7,w);leaf(H,(p*i,h/2),-np.pi/2*s,h*.36,h*.17,.75,w)
    return H
def braid(w,h):
    x,y=grid(w,h);H=np.zeros((h,w),np.float32);per=w/8;B=[]
    for k in range(3):
        ph=x/per*2*np.pi/1.+k*2*np.pi/3*1.;yy=h/2+np.sin(ph)*h*.3;sl=np.cos(ph)*h*.3*2*np.pi/per;d=np.abs(y-yy)/np.sqrt(1+sl**2);r=h*.085;b=dome(d,r)*(1-.35*dome(d,r*.3));o=.62+.38*np.cos(ph*3+k*2.1)*.6;B.append((b*o,d<r*1.25,o))
    H=np.zeros_like(x);top=np.zeros_like(x)-1
    for b,m,o in B:H=np.where(m&(o>top),b,H);top=np.where(m&(o>top),o,top)
    for q in(.05,.95):H=np.maximum(H,.6*dome(np.abs(y-h*q),h*.035))
    return H
def egg(w,h):
    x,y=grid(w,h);n=16;p=w/n;u=(x%p)-p/2;H=np.maximum(0,dome(np.hypot(u/(p*.3),(y-h*.46)/(h*.38)),1.));R=np.hypot(u/(p*.41),(y-h*.46)/(h*.5));H=np.maximum(H,.55*dome(np.abs(R-1),.1)*(y<h*.9));v=np.minimum(x%p,p-x%p);H=np.maximum(H,.7*dome(v/(p*.07*np.clip(1.25-y/h,0.05,1.3)),1.));H=np.maximum(H,.8*dome(np.abs(y-h*.04),h*.05));bd=((x%(p/4))-p/8);return np.maximum(H,.6*dome(np.hypot(bd,y-h*.95),h*.045))
def swag(w,h):
    H=np.zeros((h,w),np.float32);n=4;p=w/n
    for i in range(n):
        for k in range(26):
            t=(k+.5)/26;x=p*(i+t);y=h*.2+h*.42*4*t*(1-t);sz=h*(.06+.09*np.sin(np.pi*t))
            for q in range(4):leaf(H,(x+rng.normal(0,sz*.35),y+rng.normal(0,sz*.4)),rng.uniform(0,6.28),sz*1.1,sz*.85,rng.uniform(.6,1.),w)
        for s in(-1,1):stroke(H,[(p*i+s*(4+k*3.4),h*(.3+.05*k)+np.sin(k*.9)*s*3) for k in range(12)],h*.03,h*.015,.6,w)
        rosette(H,(p*i,h*.2),h*.15,1.,8,w)
    return H
def medal(sz,kind):
    H=np.zeros((sz,sz),np.float32);x,y=grid(sz,sz);c=sz/2;R=np.hypot(x-c,y-c);H=np.maximum(H,.8*dome(np.abs(R-sz*.43),sz*.03));H=np.maximum(H,.5*dome(np.abs(R-sz*.36),sz*.012))
    for i in range(36):a=i/36*2*np.pi;H=np.maximum(H,.75*dome(np.hypot(x-c-np.cos(a)*sz*.393,y-c-np.sin(a)*sz*.393),sz*.016))
    if kind=='harp':
        g=lambda a:np.array(a,np.float32)*sz;t=np.linspace(0,1,24)
        stroke(H,g([(.36+.0*u,.3+.42*u) for u in t]),sz*.03,sz*.026,1.);stroke(H,g([(.36+.3*u,.3-.10*np.sin(u*np.pi)*(1-u*.2)+.07*u*u) for u in t]),sz*.026,sz*.022,1.);stroke(H,g([(.66-.3*u+.045*np.sin(u*np.pi),.37+.35*u) for u in t]),sz*.03,sz*.035,.95)
        for k in range(9):u=(k+1)/10;stroke(H,g([(.36+.3*u,.31+.04*u*u-.08*np.sin(u*np.pi)),(.36+.3*u,.72-.35*u+.02)]),sz*.005,sz*.005,.6)
        rosette(H,(sz*.36,sz*.27),sz*.05,1.)
    else:
        for a in(-np.pi/2,np.pi/6+.12,np.pi*5/6-.12):
            p=np.array([c,c-sz*.01]);d=np.array([np.cos(a),np.sin(a)]);nn=np.array([-d[1],d[0]])
            for s in(-1,1):H=np.maximum(H,.95*dome(np.hypot(x-(p+d*sz*.165+nn*s*sz*.07)[0],y-(p+d*sz*.165+nn*s*sz*.07)[1]),sz*.092))
            stroke(H,[p,p+d*sz*.17],sz*.03,sz*.1,.93)
        stroke(H,[(c+sz*.03*u*u,c+sz*.27*u) for u in np.linspace(0,1,10)],sz*.02,sz*.014,.8)
    return H
def palm(w,h):
    H=np.zeros((h,w),np.float32);c=(w/2,h*.86)
    for i in range(-4,5):
        a=-np.pi/2+i*.34;leaf(H,c,a,h*.78*(1-abs(i)*.085),h*.15,.95-abs(i)*.05)
    for s in(-1,1):
        t=np.linspace(0,1,40);R=h*.13*(1-t*.8);an=t*8;stroke(H,np.c_[w/2+s*(w*.33+np.cos(an)*R),h*.8+np.sin(an)*R],h*.035,h*.02,.9)
    stroke(H,[(w*.08,h*.95),(w*.92,h*.95)],h*.035,h*.035,.8);return H
def tymp(w,h):
    H=np.zeros((h,w),np.float32);m=medal(int(h*.9),'shamrock');k=m.shape[0];x0=(w-k)//2;H[int(h*.05):int(h*.05)+k,x0:x0+k]=m
    for s in(-1,1):
        t=np.linspace(0,1,60);P=np.c_[w/2+s*(h*.5+t*w*.26),h*.62+np.sin(t*7)*h*.1*(1-t*.4)];stroke(H,P,h*.04,h*.02,.8)
        for i in range(4,56,7):
            for q in(-1,1):leaf(H,P[i],(0 if s>0 else np.pi)+q*.95,h*.27*(1-i/85),h*.13,.8)
    return H
atl=np.zeros((W,W),np.float32);q=W//8
atl[0:q]=scroll(W,q);atl[q:2*q]=braid(W,q);atl[2*q:3*q]=egg(W,q);atl[3*q:4*q]=swag(W,q);atl[4*q:6*q,:2*q]=medal(2*q,'harp');atl[4*q:6*q,2*q:4*q]=medal(2*q,'shamrock');atl[4*q:6*q,4*q:6*q]=palm(2*q,2*q);atl[6*q:8*q,:4*q]=tymp(4*q,2*q)
h=cv2.GaussianBlur(atl,(0,0),1.6)*30;gx=np.gradient(h,axis=1);gy=-np.gradient(h,axis=0);l=np.sqrt(gx*gx+gy*gy+1);nx,ny=-gx/l,-gy/l
cav=np.clip(1-np.clip(cv2.GaussianBlur(h,(0,0),14)-h,0,None)/13-np.clip(cv2.GaussianBlur(h,(0,0),4)-h,0,None)/9,0,1)
im=np.dstack([cav*255,ny*127.5+127.5,nx*127.5+127.5]);im=cv2.resize(im,(1024,1024),interpolation=cv2.INTER_AREA);cv2.imwrite(O+'orn.jpg',np.clip(im+.5,0,255).astype(np.uint8),J444)
L0=np.array([-.5,.6,.62]);sh=np.clip(nx*L0[0]+ny*L0[1]+L0[2]/l,0,1)*cav;cv2.imwrite(WORK+'/p_orn.jpg',cv2.resize((sh*255).astype(np.uint8),(1400,1400),interpolation=cv2.INTER_AREA))
