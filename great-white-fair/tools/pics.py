import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));WORK=os.path.join(ROOT,'tools','work');os.makedirs(WORK,exist_ok=True)
CC0=os.environ.get('CC0_ASSETS',os.path.join(WORK,'cc0'))  # downloaded Poly Haven and ambientCG scans
import cv2,numpy as np,glob,sys,subprocess,os
C=CC0+'/';S=[('f','belfast_open_field'),('f','belfast_farmhouse'),('c','poolbeg'),('c','blouberg_sunrise_2'),('c','golden_bay'),('c','secluded_beach'),('c','white_cliff_top'),('c','lakeside'),('c','river_rocks'),('c','shudu_lake'),('c','simons_town_rocks'),('f','hay_bales'),('f','lythwood_field'),('f','misty_farm_road'),('f','sunset_meadow_path'),('f','wildflower_field'),('c','small_harbour_sunset'),('f','horn-koppe_spring'),('c','sundowner_overlook'),('f','rosendal_plains_2')]
R={'f':C+'polyhaven-hdris-fields-and-countryside','c':C+'polyhaven-hdris-coast-and-water'}
for k in R:subprocess.run(['git','checkout','-q','HEAD','--']+['%s/%s_2k.hdr'%(n,n) for q,n in S if q==k],cwd=R[k])
def persp(a,yaw,pitch=0.,fov=62,w=480,h=320):
    f=w/2/np.tan(np.radians(fov/2));x,y=np.meshgrid(np.arange(w)-w/2+.5,np.arange(h)-h/2+.5);d=np.stack([x,-y,np.full_like(x,f)],-1);d/=np.linalg.norm(d,axis=-1,keepdims=True);p=np.radians(pitch);d=np.stack([d[...,0],d[...,1]*np.cos(p)+d[...,2]*np.sin(p),-d[...,1]*np.sin(p)+d[...,2]*np.cos(p)],-1)
    H,W=a.shape[:2];u=(np.degrees(np.arctan2(d[...,0],d[...,2]))+yaw)%360/360*W;v=(90-np.degrees(np.arcsin(d[...,1])))/180*H;return cv2.remap(a,u.astype(np.float32),v.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP).clip(0,None)
def tone(a):
    m=np.exp(np.log(a.mean(2)+1e-4).mean());a=a*(.28/m);a=a*(1+a/9)/(1+a);return np.clip(a,0,1)**(1/2.2)
def paint(im,s,rng):
    im=(np.clip(im,0,1)*255).astype(np.uint8);im=cv2.xphoto.oilPainting(im,s,1);im=cv2.edgePreservingFilter(im,flags=1,sigma_s=18,sigma_r=.25).astype(np.float32)/255
    n=rng.normal(size=im.shape[:2]).astype(np.float32);k=np.zeros((13,13),np.float32);cv2.line(k,(1,9),(11,3),1,1);n=cv2.filter2D(n,-1,k/k.sum());n/=n.std();im*=1+n[...,None]*.045;g=im.mean(2,keepdims=True);im=g+(im-g)*1.12;im=im*np.array([.80,.95,1.04]);h,w=im.shape[:2];y,x=np.mgrid[-1:1:h*1j,-1:1:w*1j];return np.clip(im*(1-.22*(x*x+y*y)[...,None]),0,1)
if sys.argv[1]=='sheet':
    rows=[]
    for q,n in S:
        a=cv2.imread('%s/%s/%s_2k.hdr'%(R[q],n,n),-1);r=[tone(persp(a,y,3,62,240,160)) for y in range(0,360,60)];r=(np.hstack(r)*255).astype(np.uint8);cv2.putText(r,n,(4,14),0,.45,(0,0,255),1);rows.append(r)
    h=len(rows)//2;cv2.imwrite(WORK+'/p_p1.jpg',np.vstack(rows[:h]));cv2.imwrite(WORK+'/p_p2.jpg',np.vstack(rows[h:]))
if sys.argv[1]=='make':
    P=[('poolbeg',168,2),('lythwood_field',245,4),('secluded_beach',212,2),('belfast_farmhouse',8,6),('small_harbour_sunset',246,3),('white_cliff_top',186,2),('hay_bales',74,3),('shudu_lake',236,3),('wildflower_field',22,3),('simons_town_rocks',246,3),('sunset_meadow_path',232,4),('F','preview',0),('misty_farm_road',128,2),('sundowner_overlook',146,3),('horn-koppe_spring',88,3),('lakeside',255,2),('river_rocks',14,4),('belfast_open_field',62,4),('blouberg_sunrise_2',226,3),('rosendal_plains_2',204,5),('lythwood_field',190,3),('hay_bales',302,3),('wildflower_field',296,4),('secluded_beach',250,2)]
    rng=np.random.default_rng(4);d={n:q for q,n in S};out=np.zeros((912,2048,3),np.uint8)
    # one large picture each, for looking closer (a/i_g0.jpg and so on), and all 24 on one sheet for the walls
    for i,(n,y,p) in enumerate(P):
        if n=='F':
            a=cv2.imread(ROOT+'/preview.jpg').astype(np.float32)/255;im=cv2.resize(a[:630,128:1072],(960,640),interpolation=cv2.INTER_AREA)
        else:im=tone(persp(cv2.imread('%s/%s/%s_2k.hdr'%(R[d[n]],n,n),-1),y,p,54 if i%3 else 66,960,640))
        o=(np.clip(paint(im,6 if i%2 else 7,rng),0,1)*255+.5).astype(np.uint8);cv2.imwrite(ROOT+'/a/i_g%d.jpg'%i,o,[1,82])
        x0,x1=round((i%6)*2048/6),round((i%6+1)*2048/6);y0=(i//6)*228;out[y0:y0+228,x0:x1]=cv2.resize(o,(x1-x0,228),interpolation=cv2.INTER_AREA)
    cv2.imwrite(ROOT+'/a/pics.jpg',out,[1,88]);cv2.imwrite(WORK+'/p_pics.jpg',cv2.resize(out,(1500,668)))
