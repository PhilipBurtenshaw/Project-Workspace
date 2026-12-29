import json,numpy as np,base64,cv2
from PIL import Image
from scipy.ndimage import distance_transform_edt
E='node_modules/@dgreenheck/ez-tree/src/'
cell={'ash':(0,0),'oak':(1,0),'aspen':(0,1),'pine':(1,1)}
S=512; atlas=np.zeros((1024,1024,4),np.uint8)
for k,(cx,cy) in cell.items():
    im=np.array(Image.open(E+f'lib/assets/leaves/{k}_color.png').convert('RGBA').resize((S,S),Image.LANCZOS)).astype(float)
    a=im[...,3]; rgb=im[...,:3]
    if k=='aspen': # summer green birch
        g=rgb@[.35,.5,.15]; rgb=np.stack([g*.62,g*.86,g*.30],-1)
    if k=='ash': rgb=rgb*[.92,.95,.9]
    if k=='pine': rgb=rgb*[.74,.86,.80]
    idx=distance_transform_edt(a<200,return_distances=False,return_indices=True); rgb=rgb[idx[0],idx[1]]
    m=4; a[:m]=a[-m:]=0;a[:,:m]=a[:,-m:]=0
    atlas[cy*S:cy*S+S,cx*S:cx*S+S]=np.dstack([np.clip(rgb,0,255),a])
Image.fromarray(atlas,'RGBA').save('dist/leaves.webp',quality=86,exact=True,method=6)
for n,sz in (('oak',512),('birch',512)): Image.open(E+f'lib/assets/bark/{n}_color_1k.jpg').convert('RGB').resize((sz,sz),Image.LANCZOS).save(f'dist/bark_{n}.jpg',quality=84)
T=json.load(open('/tmp/trees.json')); rng=np.random.default_rng(3); blob=b''; meta={}
spec=dict(ashA=('ash',1500,1500),oakA=('oak',1500,1500),oakB=('oak',1700,1700),birch=('aspen',1500,1300),pineA=('pine',1700,900),pineB=('pine',1700,900),bush=('ash',520,250))
def put(a):
    global blob; o=len(blob); blob+=a.tobytes(); blob+=b'\0'*((4-len(blob)%4)%4); return o
for n,(leaf,nq,nb) in spec.items():
    t=T[n]; P=np.array(t['l']['p'],float).reshape(-1,4,3);U=np.array(t['l']['u'],float).reshape(-1,4,2)
    bp=np.array(t['b']['p'],float).reshape(-1,3);bn=np.array(t['b']['n'],float).reshape(-1,3);bu=np.array(t['b']['u'],float).reshape(-1,2);bi=np.array(t['b']['i']).reshape(-1,3)
    # keep biggest branches
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    e=np.vstack([bi[:,:2],bi[:,1:]]); c=cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(bp),)*2),False)[1]
    lab=c[bi[:,0]]; ids,cnt=np.unique(lab,return_counts=True); size=np.array([np.ptp(bp[c==i],axis=0).max() for i in ids]); o=np.argsort(-size); keep=[];tot=0
    for j in o:
        if tot+cnt[j]>nb: break
        keep.append(ids[j]); tot+=cnt[j]
    f=bi[np.isin(lab,keep)]; used,inv=np.unique(f,return_inverse=True); f=inv.reshape(-1,3); bp,bn,bu=bp[used],bn[used],bu[used]
    from scipy.spatial import cKDTree
    dd=cKDTree(bp).query(P.mean(1))[0]; H0=np.percentile(P[...,1],99.5); ok=dd<H0*(.085 if leaf!='pine' else .07) if n!='bush' else dd<1e9; print(n,'kept',ok.mean().round(2)); P=P[ok];U=U[ok]; o=len(P)
    H=P[...,1].max(); k=min(1,nq/len(P)); s=rng.permutation(len(P))[:nq]; P=P[s];U=U[s]
    c0=P.mean(1,keepdims=True); P=c0+(P-c0)*min(2.0,(k**-.5)*.86)
    cen=P.reshape(-1,3).mean(0); ext=P.reshape(-1,3).std(0)*2+1e-6
    nrm=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]); nrm/=np.linalg.norm(nrm,axis=1)[:,None]+1e-9
    d=(P-cen)/ext; r=np.linalg.norm(d,axis=2)
    if leaf=='pine': axis=P*[1,0,1]; sph=axis/ (np.linalg.norm(axis,axis=2)[...,None]+1e-6)+[0,.55,0]; R=np.maximum(2,(H-P[...,1])/H*np.abs(P[...,0]).max()*1.0); r=np.linalg.norm(axis,axis=2)/R
    else: sph=d/(r[...,None]+1e-6)+[0,.35,0]
    sph/=np.linalg.norm(sph,axis=2)[...,None]; sg=np.sign((nrm[:,None]*sph).sum(2,keepdims=True)); N=sph*.78+nrm[:,None]*sg*.42; N/=np.linalg.norm(N,axis=2)[...,None]
    ao=np.clip(.30+.75*np.clip(r,0,1.15)**1.5,0,1)*np.clip(.72+.35*(P[...,1]-P[...,1].min())/(np.ptp(P[...,1])),0,1); tint=np.repeat(rng.random((len(P),1)),4,1)
    cx,cy=cell[leaf]; uv=np.stack([(U[...,0]+cx)/2,1-((1-U[...,1])+cy)/2],-1)
    A=lambda p:np.clip(np.round(p/H*16000),-32767,32767).astype('<i2')
    q=len(P)*4; li=(np.arange(len(P))[:,None]*4+np.array([0,1,2,0,2,3]))
    # verify winding uses quad order from source
    src=np.array(t['l']['i'][:6]); li=(np.arange(len(P))[:,None]*4+src)
    meta[n]=dict(H=float(H),bv=len(bp),bi=int(f.size),lv=q,li=int(li.size),bark='birch' if n=='birch' else 'oak',
      bp=put(A(bp)),bn=put(np.round(bn*127).astype('i1')),bu=put(bu.astype('<f4')),bx=put(f.astype('<u2')),
      lp=put(A(P.reshape(-1,3))),ln=put(np.round(N.reshape(-1,3)*127).astype('i1')),lu=put(np.round(uv.reshape(-1,2)*65535).astype('<u2')),la=put(np.round(np.stack([ao,tint],-1).reshape(-1,2)*255).astype('u1')),lx=put(li.astype('<u2')))
    print(n,tot,len(P)*2,'width',np.abs(P[...,0]).max()/H, src)
json.dump(dict(meta=meta,data=base64.b64encode(blob).decode()),open('dist/trees.json','w')); print(len(blob))
# sky
a=np.fromfile('/tmp/sky.f32','<f4').reshape(1024,4096,3)
cv2.imwrite('dist/sky.jpg',(np.sqrt(np.clip(a/6,0,1))[...,::-1]*255+.5).astype('u1'),[cv2.IMWRITE_JPEG_QUALITY,90])
h=a[-60:-24].mean(0); h=np.stack([np.convolve(np.r_[h[-60:,k],h[:,k],h[:60,k]],np.ones(121)/121,'valid') for k in range(3)],1); h=cv2.resize(h[None].astype('f4'),(256,1),interpolation=cv2.INTER_AREA)
cv2.imwrite('dist/horizon.png',(np.sqrt(np.clip(h/6,0,1))[...,::-1]*255+.5).astype('u1'))
# ground textures
g=cv2.imread(E+'app/public/grass.jpg');cv2.imwrite('dist/grass.jpg',g,[cv2.IMWRITE_JPEG_QUALITY,88]);print('grass mean',g.mean((0,1)))
d=cv2.imread(E+'app/public/dirt_color.jpg');cv2.imwrite('dist/dirt.jpg',cv2.resize(d,(512,512),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_JPEG_QUALITY,85]);print('dirt mean',d.mean((0,1)))
