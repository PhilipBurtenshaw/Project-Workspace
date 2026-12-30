/* ---------- how people get about ----------
   Each group has a leader who steers along the paths. The others keep company beside them, each on their own feet.
   Everyone turns at a human rate, speeds up and slows down gently, sees who is coming and eases aside in time.
   Steps are paid for in metres: a leg only moves on as far as the body has really travelled. */
const turnBy=a=>{a%=PI*2;return a>PI?a-PI*2:a<-PI?a+PI*2:a},ease_=(v,t,d)=>v<t?Math.min(t,v+d):Math.max(t,v-d);

/* the first time a crowd is seen: who takes whose arm, how each one walks, and where they stand */
const setOff=(LS,rm)=>{LS.on=1;for(let i=0;i<LS.length;){const g=LS[i],G=[g];while(LS[i+G.length]?.k)G.push(LS[i+G.length]);i+=G.length;const n=G.length,m=n>1?G[1]:0;
  /* a path with corners in it: start on the right stretch */
  const at=rm?rm.N:NM,via=(rm?rm.via:VIA)[g.na+'-'+g.nb];g.a=at[g.na];g.b=at[g.nb];if(via){const K=[g.na,...via.map((_,i)=>g.na+'-'+g.nb+'.'+i),g.nb],D=K.slice(1).map((k,i)=>Math.hypot(at[k][0]-at[K[i]][0],at[k][1]-at[K[i]][1]));let t=g.u*D.reduce((a,b)=>a+b),j=0;while(j<D.length-1&&t>D[j])t-=D[j++];g.na=K[j];g.nb=K[j+1];g.a=at[g.na];g.b=at[g.nb];g.u=Math.min(1,t/(D[j]||1))}
  for(const p of G)p.q=crowdS.dress(p.t,p.h,p.A,p.B);
  const link=m&&!LADY.has(g.q)&&LADY.has(m.q)&&!HELD.has(g.q)&&m.q!==15&&g.t<6&&m.t<6&&R()<.55;
  g.v=(link?rr(.68,.86):n>2?rr(.66,.86):n>1?rr(.74,.98):LADY.has(g.q)?rr(.78,1):rr(.86,1.24))*(rm?.82:1);
  for(const p of G){const she=LADY.has(p.q);p.w=p.t>5?'walkK':link&&p===g?'walkA':link&&p===m?p.q===1?'walkQ':'walkE':p.q===1?'walkP':p.q===9?'walkC':she?'walkL':g.v>1.05?'walkB':g.v<1&&R()<.25?'walkH':'walk';
   Object.assign(p,{G,g_:g,len:crowdS.stepOf(p.q,p.w)*p.h,mr:1,ph:R(),mv:1,sp:g.v,tr:0,hx:0,ht:0,gt:rr(0,3),vx:0,vz:0,rad:.28,tx:null,lag:0,f:rm?1:2.1})}
  if(link){g.mate=m;m.link=1;g.side=(g.side+m.side)/2-.27;m.side=g.side+.54;g.mr=Math.min(1,m.len/g.len);g.len=m.len}
  g.sd=g.o*.78-.22;/* most keep a little to the left, so two streams pass each other */
  const dx=g.b[0]-g.a[0],dz=g.b[1]-g.a[1],l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l;if(g.stay>0)g.sd=Math.sign(g.o)*1.15;
  for(const p of G){const o=lat(g,g.u*l,l)+p.side;p.x=lerp(g.a[0],g.b[0],g.u)-uz*o-ux*p.back;p.z=lerp(g.a[1],g.b[1],g.u)+ux*o-uz*p.back;p.yaw=Math.atan2(ux,uz)}
  route(g,rm,l);if(g.stay>0){gather(g,ux,uz,0);for(const p of G){p.yaw=p.face;p.mv=p.sp=0;if(p.link){p.x=g.x-Math.cos(g.yaw)*.54;p.z=g.z+Math.sin(g.yaw)*.54}else{p.x=p.tx;p.z=p.tz}}}}};
/* how far to one side of the path's middle, drawing in a little where paths meet */
const lat=(g,d,l)=>g.f*g.sd*Math.min(1,Math.max(0,Math.min(d,l-d))/4+.7);
/* where next: usually onward, seldom straight back, and now and then a spot along the way to stop */
const route=(g,rm,l,was=0)=>{const nb=(rm?rm.nbr:nbr)[g.nb].filter(q=>q!==g.na),P_=rm?rm.N:NM,A=g.a,B=g.b,on=nb.filter(q=>{const C=P_[q];return(B[0]-A[0])*(C[0]-B[0])+(B[1]-A[1])*(C[1]-B[1])>-.35*Math.hypot(B[0]-A[0],B[1]-A[1])*Math.hypot(C[0]-B[0],C[1]-B[1])});
 g.end=!nb.length;g.nc=on.length?pick(on):nb.length?pick(nb):g.na;g.c=P_[g.nc];g.at=l-was>14&&!(!rm&&BR.some(X=>Math.abs((A[0]+B[0])/2-X)<6&&Math.abs((A[1]+B[1])/2-LAKE_Z)<24))&&R()<.45?rr(was+7,l-5):1e9};
/* (nobody stops on a bridge) */
/* stopping: two or more close into a ring to talk, a couple arm in arm turn to the view with the children in front */
const RING={2:[0,PI],3:[0,2.09,-2.09],4:[0,PI/2,-PI/2,PI]};
const gather=(g,ux,uz,on=.6)=>{const G=g.G,n=G.length,o=Math.sign(g.sd)||1,vx=-uz*o,vz=ux*o,view=Math.atan2(vx,vz);let cx=0,cz=0;for(const p of G){cx+=p.x/n;cz+=p.z/n}cx+=ux*on;cz+=uz*on;
 if(n===1||g.mate){const a=view+rr(-.35,.35);g.face=a;const fx=Math.sin(a),fz=Math.cos(a);g.tx=n===1?cx:cx+fz*.27;g.tz=n===1?cz:cz-fx*.27;
  G.forEach((p,k)=>{if(p.link){p.face=a}else if(k){const s=(k-(n+1)/2)*.7;p.tx=cx+fx*rr(.85,1.15)-fz*s;p.tz=cz+fz*rr(.85,1.15)+fx*s;p.face=a+(R()<.5?PI:0)+rr(-.5,.5)}})
 }else{const r=.46+.1*(n-2),a0=Math.atan2(g.x+ux*on-cx,g.z+uz*on-cz);G.forEach((p,k)=>{const a=a0+(RING[n]||RING[4])[k%4];p.tx=cx+Math.sin(a)*r;p.tz=cz+Math.cos(a)*r;p.face=a+PI+rr(-.15,.15)})}
 /* no one is asked to stand inside a bench */
 for(let i=0;i<4&&G.some(p=>p.tx!=null&&solidAt(p.tx,p.tz));i++)for(const p of G)if(p.tx!=null){p.tx-=vx*.6;p.tz-=vz*.6}
 g.turn=0;g.nt=rr(1,3)};

/* ---------- who is near whom, in squares of two metres round the camera ---------- */
const GC=48,GH=new Int16Array(GC*GC),GN=new Int16Array(2400),GL=[];let gX=0,gZ=0;
const gridStart=(x,z)=>{GH.fill(-1);GL.length=0;gX=x-GC;gZ=z-GC},gridAdd=p=>{const i=(p.x-gX)>>1,j=(p.z-gZ)>>1;if(i<0||j<0||i>=GC||j>=GC||GL.length>2399)return;const k=GL.length;GL.push(p);GN[k]=GH[j*GC+i];GH[j*GC+i]=k};
/* look a few seconds ahead. If two paths would touch, bear off to the freer side; if someone slower is right in front, slow down */
let bear=0,cap=9;
/* what a person cannot walk through: walls, posts and benches, the lake, and the sides of a bridge. Only the deck of a bridge is open */
let shX0=1e9,shX1=-1e9,shZ0=1e9,shZ1=-1e9;for(const[x,z]of shore){shX0=Math.min(shX0,x);shX1=Math.max(shX1,x);shZ0=Math.min(shZ0,z);shZ1=Math.max(shZ1,z)}
const POSTS=lamps.filter(([x,z])=>Math.abs(z-LAKE_Z)<19&&BR.some(X=>Math.abs(x-X)<4));/* lamp posts that stand on a bridge */
/* once the ground has been mapped, the lake is drawn into a copy of that map, so each question is one quick look */
let dry=null;const dryMap=()=>{if(dry||!hitMap)return dry;const{ox,oz,W,H}=hitMap,d=hitMap.d.slice();for(let j=Math.max(0,(shZ0-oz)/HS|0);j<=Math.min(H-1,(shZ1-oz)/HS|0);j++)for(let i=Math.max(0,(shX0-ox)/HS|0);i<=Math.min(W-1,(shX1-ox)/HS|0);i++)if(inside(shore,ox+(i+.5)*HS,oz+(j+.5)*HS))d[j*W+i]=1;return dry={ox,oz,W,H,d}};
const solidAt=(x,z)=>{if(room){const m=ROOMS[room].map;return!!m&&hits(m,x,z)}
 if(Math.abs(z-LAKE_Z)<18.6)for(const X of BR){const d=Math.abs(x-X);if(d<5.3)return d>2.6||POSTS.some(l=>Math.hypot(l[0]-x,l[1]-z)<.42)}
 const m=dryMap();return m?!!hits(m,x,z):x>shX0&&x<shX1&&z>shZ0&&z<shZ1&&inside(shore,x,z)};
/* never end a step inside something solid. Slide along it instead */
const keepOut=(p,ox,oz)=>{const bad=(x,z)=>solidAt(x,z)||p.mate&&solidAt(x-Math.cos(p.yaw)*.54,z+Math.sin(p.yaw)*.54);if(!bad(p.x,p.z)||bad(ox,oz))return;if(!bad(p.x,oz))p.z=oz;else if(!bad(ox,p.z))p.x=ox;else{p.x=ox;p.z=oz}};
const lookOut=(p,fx,fz)=>{
 const i0=(p.x-gX)>>1,j0=(p.z-gZ)>>1;if(i0<2||j0<2||i0>GC-3||j0>GC-3)return;
 for(let j=j0-2;j<=j0+2;j++)for(let i=i0-2;i<=i0+2;i++)for(let k=GH[j*GC+i];k>=0;k=GN[k]){const q=GL[k];if(q===p)continue;const rx=q.x-p.x,rz=q.z-p.z,d=Math.hypot(rx,rz);if(d>4.6||d<1e-4)continue;
  const kin=q.G===p.G,room_=kin?(q.link||p.link?0:.44):q.sep||.5;if(d<room_&&!p.link){const s=Math.min(1.2,(room_-d)*3);p.nx-=rx/d*s;p.nz-=rz/d*s}
  if(kin)continue;const ah=rx*fx+rz*fz,sr=rz*fx-rx*fz;if(ah<-.15)continue;
  const vx=(q.vx||0)-p.vx,vz=(q.vz||0)-p.vz,vv=vx*vx+vz*vz,t=vv>.004?clamp(-(rx*vx+rz*vz)/vv,0,3.6):0,mx=rx+vx*t,mz=rz+vz*t,need=p.rad+(q.rad||.28)+.22,miss=Math.hypot(mx,mz);
  if(miss<need&&t<3.5){const ms=mz*fx-mx*fz;bear+=(Math.abs(ms)>.07?-Math.sign(ms):-1)*(1-miss/need*.8)*(1-t/3.8)}
  /* only wait behind people going the same way. Someone coming towards you will step past */
  if(ah>0&&ah<1.7&&Math.abs(sr)<.46){const vq=(q.vx||0)*fx+(q.vz||0)*fz;if(vq>-.1||ah<.7)cap=Math.min(cap,Math.max(.15,Math.max(0,vq)+(ah-.65)*.9))}}};

/* feel ahead for posts, benches and walls. If the way is blocked, take the smallest turn that is clear, and stay with that side until past */
const feel=(p,aim)=>{const c=Math.cos(p.yaw)*.54,s=Math.sin(p.yaw)*.54,shut=a=>{const x=Math.sin(a),z=Math.cos(a);for(const r of[.55,1.1,1.7]){const X=p.x+x*r,Z=p.z+z*r;if(solidAt(X+z*.22,Z-x*.22)||solidAt(X-z*.22,Z+x*.22)||p.mate&&solidAt(X-c,Z+s))return true}return false};
 if(!shut(aim)){p.way=0;return aim}const w=p.way||(p.h*999&1?1:-1);for(const k of[.35,.7,1.1,1.6,2.1])for(const q of p.way?[w]:[w,-w])if(!shut(aim+q*k)){p.way=q;return aim+q*k}p.way=0;return aim};
/* ---------- moving one person ---------- */
/* legs: slower walking means shorter steps as well as fewer, and turning on the spot takes little ones */
const tread=(p,s,dt)=>{const full=p.len*.86,tw=s<.35?Math.min(.5,Math.abs(p.tr)*.42):0,want=s<.03&&tw<.07?0:Math.min(1,Math.sqrt(Math.max(s/full,tw*.45)));p.mv=ease_(p.mv,want,dt*2.8);p.ph=(p.ph+dt*Math.max(s/(p.len*Math.max(.34,p.mv)),tw*1.7))%1};
/* go where the body points */
const stride=(p,aim,want,dt,mx)=>{/* a fresh look every few frames is plenty */if((p.fr=(p.fr||0)+1)%4===1||p.way)p.turnTo=feel(p,aim)-aim;aim+=p.turnTo||0;const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);p.nx=p.nz=0;bear=0;cap=9;if(p.close){lookOut(p,fx,fz);if(p.mate){p.mate.nx=p.mate.nz=0;lookOut(p.mate,fx,fz);p.nx+=p.mate.nx;p.nz+=p.mate.nz}}
 /* in a crush, people give each other less room until it clears */
 const own=want,k=1-clamp(((p.jam||0)-.7)/1.4,0,1)*.8;bear*=.4+.6*k;p.nx*=k;p.nz*=k;cap=Math.max(cap,own*(1-k));
 const err=turnBy(aim-clamp(bear,-1.2,1.2)*.75-p.yaw),A=Math.abs(err);p.tr=ease_(p.tr,clamp(err*2.3,-mx,mx),dt*5.5);want=Math.min(want*(A>1.5?0:clamp(1.2-A*.8,.1,1)),cap);
 p.sp=ease_(p.sp,want,dt*(want<p.sp?1.5:.75));p.jam=clamp((p.jam||0)+dt*(own>.2&&p.sp<own*.6?1:-1),0,3.5);
 const px=p.x,pz=p.z,y1=p.yaw+p.tr*dt;if(p.mate){/* arm in arm, they wheel about the point between them */p.x+=(Math.cos(y1)-Math.cos(p.yaw))*.27;p.z-=(Math.sin(y1)-Math.sin(p.yaw))*.27}
 p.yaw=turnBy(y1);p.x+=(Math.sin(p.yaw)*p.sp+p.nx)*dt;p.z+=(Math.cos(p.yaw)*p.sp+p.nz)*dt;keepOut(p,px,pz);p.vx=(p.x-px)/dt;p.vz=(p.z-pz)/dt;tread(p,Math.hypot(p.vx,p.vz),dt)};
/* settle on a spot, then turn to face the others */
const standAt=(p,dt)=>{const dx=p.tx-p.x,dz=p.tz-p.z,d=Math.hypot(dx,dz),v=d<.04?0:Math.min(.8,d*1.5),far=d>.9,k=dt*1.5;p.nx=p.nz=0;if(p.close)lookOut(p,Math.sin(p.yaw),Math.cos(p.yaw));
 const wx=(d?dx/d*v:0)+p.nx,wz=(d?dz/d*v:0)+p.nz,ax=wx-p.vx,az=wz-p.vz,a=Math.hypot(ax,az),s=a>k?k/a:1;p.vx+=ax*s;p.vz+=az*s;const px=p.x,pz=p.z;p.x+=p.vx*dt;p.z+=p.vz*dt;keepOut(p,px,pz);
 const err=turnBy((far?Math.atan2(dx,dz):p.face)-p.yaw);p.tr=ease_(p.tr,Math.abs(err)<.05?0:clamp(err*2,-1.5,1.5),dt*5);p.yaw=turnBy(p.yaw+p.tr*dt);p.sp=Math.max(0,p.vx*Math.sin(p.yaw)+p.vz*Math.cos(p.yaw));tread(p,Math.hypot(p.vx,p.vz),dt)};

const lead=(g,dt,rm)=>{const G=g.G;let dx=g.b[0]-g.a[0],dz=g.b[1]-g.a[1],l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l;const along=()=>(g.x-g.a[0])*ux+(g.z-g.a[1])*uz;let d=along();
 const onward=()=>{const px=ux,pz=uz;g.a=g.b;g.na=g.nb;g.b=g.c;g.nb=g.nc;dx=g.b[0]-g.a[0];dz=g.b[1]-g.a[1];l=Math.hypot(dx,dz)||1;ux=dx/l;uz=dz/l;d=along();route(g,rm,l);if(!g.mate&&px*ux+pz*uz<-.5)for(const p of G)p.side*=-1/* turning back, left becomes right */};
 if(g.stay>0){g.stay-=dt;if(g.stay>0){standAt(g,dt);if(G.length>1&&(g.nt-=dt)<0){g.nt=rr(3.5,8);g.turn=(g.turn+1+(R()*(G.length-1)|0))%G.length}return}
  if(g.end)onward();else route(g,rm,l,Math.max(0,d));g.o=rr(-1,1);G.forEach((p,i)=>{p.tx=null;p.lag=i&&!p.link?rr(.1,.8):0})}
 if(d>l-(g.end?1.6:.8)){if(g.end){g.stay=rr(2,8);gather(g,ux,uz);standAt(g,dt);return}onward()}
 /* on the inside of a corner the next path is reached before this one ends */
 else if(!g.end&&d>l-3.2&&(g.x-g.b[0])*(g.c[0]-g.b[0])+(g.z-g.b[1])*(g.c[1]-g.b[1])>0)onward();
 else if(d>g.at){g.stay=rr(6,24);gather(g,ux,uz);standAt(g,dt);return}
 g.sd=ease_(g.sd,d>g.at-7?(Math.sign(g.sd)||1)*1.15:g.o*.78-.22,dt*.22);
 /* aim a couple of metres on, round the corner if it is near, at a spot where the whole group has room */
 let t=d+1.5+g.sp*.9,mx,mz,vx=ux,vz=uz,o;if(t<l||g.end){t=Math.min(t,l+1);o=lat(g,t,l);mx=g.a[0]+ux*t;mz=g.a[1]+uz*t}else{const ex=g.c[0]-g.b[0],ez=g.c[1]-g.b[1],m=Math.hypot(ex,ez)||1;t-=l;vx=ex/m;vz=ez/m;o=lat(g,t,m);mx=g.b[0]+vx*t;mz=g.b[1]+vz*t}
 if((g.fk=(g.fk||0)+1)%4===1){g.fit=1;const L_=Math.min(...G.map(p=>p.side))-.35,R_=Math.max(...G.map(p=>p.side))+.35,bad=o=>[L_,0,R_].some(s=>solidAt(mx-vz*(o+s),mz+vx*(o+s)));for(const k of[1,.6,.2,-.3,-.8])if(!bad(o*k)){g.fit=k;break}}
 o*=g.fit;
 const tx=mx-vz*(o+g.side),tz=mz+vx*(o+g.side);
 g.ax=tx;g.az=tz;stride(g,Math.atan2(tx-g.x,tz-g.z),g.v,dt,g.mate?.95:1.7)};

const follow=(p,g,dt)=>{if(p.link){/* on his arm: the same step at the same moment */const c=Math.cos(g.yaw),s=Math.sin(g.yaw);p.x=g.x-c*.54;p.z=g.z+s*.54;p.yaw=g.yaw;p.vx=g.vx;p.vz=g.vz;p.sp=g.sp;p.tr=g.tr;p.ph=g.ph;p.mv=g.mv;return}
 if(p.tx!=null)return standAt(p,dt);if(p.lag>0){p.lag-=dt;p.tx=p.x;p.tz=p.z;standAt(p,dt);p.tx=null;return}
 const fx=Math.sin(g.yaw),fz=Math.cos(g.yaw),kid=p.t>5,s=p.side-g.side+(kid?Math.sin(clock*.55+p.h*90)*.3:0),b=p.back-g.back+(kid?Math.sin(clock*.37+p.h*50)*.45:Math.sin(clock*.23+p.h*70)*.08),at=(s,b)=>[g.x-fz*s-fx*b,g.z+fx*s-fz*b];let[sx,sz]=at(s,b);/* no room beside them, so fall in behind */if(solidAt(sx,sz))[sx,sz]=at(s*.3,b+.5+p.k*.45);const ex=sx-p.x,ez=sz-p.z,ah=ex*fx+ez*fz,sd=ez*fx-ex*fz,far=Math.hypot(ex,ez)>2.2;
 stride(p,far?Math.atan2(ex,ez):g.yaw-Math.atan(sd*1.1),clamp(g.sp+ah*.95,0,g.v*1.6+.12),dt,kid?2.6:2)};

/* ---------- where people look: the way they are going, at each other, at the view, and now and then at you ---------- */
const lookAt=(p,dt,ex,ez,D)=>{let tx=null,tz=0;const G=p.G,g=p.g_;if((p.gt-=dt)<0){p.gt=rr(1.1,4.2);const r=R();p.gk=D<5.5&&r<.3?3:G&&G.length>1&&r<.68?1:r<.84?0:2;p.gp=G&&G.length>1?G[(G.indexOf(p)+1+(R()*(G.length-1)|0))%G.length]:0;p.ga=p.yaw+rr(-1.1,1.1)}
 let k=p.gk;if(g&&g.stay>0&&G.length>1&&k!==3){const s=G[g.turn];k=1;if(s!==p&&s)p.gp=s}
 let want=0;if(k===3&&D<7){tx=ex;tz=ez}else if(k===1&&p.gp){tx=p.gp.x;tz=p.gp.z}else if(k===2)want=turnBy(p.ga-p.yaw);else if(g&&g.stay<=0&&!p.link){tx=g.ax+Math.sin(g.yaw)*1.5;tz=g.az+Math.cos(g.yaw)*1.5}
 if(tx!=null)want=turnBy(Math.atan2(tx-p.x,tz-p.z)-p.yaw);want=Math.abs(want)>2?0:clamp(want,-1.05,1.05)*(k===1&&p.mv>.6?.82:1);p.ht=ease_(p.ht||0,want,dt*2.4);p.hx=(p.hx||0)+(p.ht-(p.hx||0))*Math.min(1,dt*7)};

/* ---------- every frame ---------- */
const YOU={x:0,z:0,vx:0,vz:0,rad:.9,sep:1.05},CHAT={x:0,z:0,rad:1.5,sep:1.9};
function walk(dt){if(!crowdS)return;const W=room?0:U.uW.value,ex=cam.position.x,ey=cam.position.y,ez=cam.position.z,rm=room&&ROOMS[room],LS=rm?rm.ppl:ppl,ST=rm?rm.still:still,foot=onFoot(),low=ey<14;crowdS.begin(dt);dt=Math.max(dt,1e-3);
 if(W<.97){if(!LS.on)setOff(LS,rm);
  gridStart(ex,ez);if(low){for(const p of LS)gridAdd(p);for(const p of ST)if(p.m<2&&!p.play)gridAdd(p);for(const c of CAST)if((c.room||null)===room)gridAdd(c)}
  if(foot){YOU.vx=clamp((ex-YOU.x)/dt,-3,3);YOU.vz=clamp((ez-YOU.z)/dt,-3,3);YOU.x=ex;YOU.z=ez;gridAdd(YOU);if(talking){CHAT.x=(ex+talking.x)/2;CHAT.z=(ez+talking.z)/2;gridAdd(CHAT)}}
  let gi=0,go=0;for(const p of LS){const g=p.g_,D0=Math.hypot(p.x-ex,p.z-ez);p.close=low&&D0<42;
   /* far away, a third of the groups move in each frame and take a step three times as long. Nobody can tell, and phones stay cool */
   if(!p.k){g.dd=(g.dd||0)+dt;go=D0<60||(frames+gi++)%3===0?Math.min(g.dd,.15):0;if(go)g.dd=0}if(go){if(p.k)follow(p,g,go);else lead(p,go,rm)}
   if(low&&D0<44){lookAt(p,dt,ex,ez,D0);const s=g.stay>0&&p.G.length>1&&p.mv<.4;p.say=s&&p.G[g.turn]===p;p.po=s&&!p.say&&p.h*977%1<.6?'listen':0}
   crowdS.add(p.t,p.x,groundY(p.x,p.z)*(1-W),p.z,p.yaw,p.h,p.ph,p.mv*p.mr,p.A,p.B,Math.hypot(p.x-ex,p.z-ez,ey),p)}
  /* people standing about step out of your way and then drift back */
  for(const p of ST){const up=p.m<1&&!p.play&&p.po!=='lean';if(p.hm===undefined){p.hm=[p.x,p.z];p.yaw=p.a;p.vx=p.vz=p.tr=p.mv=p.sp=0;p.q??=crowdS.dress(p.t,p.h,p.A,p.B);if(up){p.w=p.t>5?'walkK':p.q===1?'walkP':p.q===9?'walkC':LADY.has(p.q)?'walkL':'walk';p.len=crowdS.stepOf(p.q,p.w)*p.h}}
   const D0=Math.hypot(p.x-ex,p.z-ez);if(foot&&D0<.75&&p.m<2&&!p.play)continue;
   if(up&&foot&&(D0<6||p.mv>0)){const hd=Math.hypot(p.hm[0]-ex,p.hm[1]-ez);p.close=1;p.face=p.a;if(hd>1.9){p.tx=p.hm[0];p.tz=p.hm[1]}else{p.tx=p.x;p.tz=p.z}standAt(p,dt)}
   if(!p.play&&low&&D0<30)lookAt(p,dt,ex,ez,foot?D0:99);
   crowdS.add(p.t,p.x,p.y*(1-W),p.z,p.yaw,p.h,p.ph%1,p.m>1?2:p.mv,p.A,p.B,Math.hypot(p.x-ex,p.z-ez,p.y-ey),p)}
  /* those with something to tell you turn their head first, then their feet */
  for(const c of CAST){if((c.room||null)!==room)continue;const D=Math.hypot(c.x-ex,c.z-ez,c.y-ey);if(!c.o){c.o={q:LOOKS[c.k]};const w=c.o.q===1?'walkP':c.o.q===9?'walkC':LADY.has(c.o.q)?'walkL':'walk';Object.assign(c,{yaw:c.a,tr:0,mv:0,ph:0,hx:0,ht:0,rad:.4,len:crowdS.stepOf(c.o.q,w)});c.o.w=w}
   const see=mode==='walk'&&D<7,to=see?turnBy(Math.atan2(ex-c.x,ez-c.z)-c.yaw):0,err=see?Math.abs(to)>.5||c.mv>.05||talking===c?to:0:turnBy(c.a-c.yaw);c.tr=ease_(c.tr,Math.abs(err)<.06?0:clamp(err*2,-1.5,1.5),dt*5);c.yaw=turnBy(c.yaw+c.tr*dt);tread(c,0,dt);c.ht=ease_(c.ht,clamp(to,-1,1),dt*2.6);c.hx+=(c.ht-c.hx)*Math.min(1,dt*7);c.o.hx=c.hx;c.o.po=talking===c?'tell':0;
   crowdS.add(c.t,c.x,c.y*(1-W),c.z,c.yaw,1.02,c.ph,c.mv,c.A,c.B,D,c.o)}
  if(!room)for(const b of[...boats,launch,...trams]){if(!b.visible)continue;b.updateMatrixWorld();const yw=PI/2+b.rotation.y;b.userData.crew.forEach((c,j)=>{if(rideT()>=0&&b===boats[0]&&j<5)return;p3.set(c.x,c.y,c.z).applyMatrix4(b.matrixWorld);crowdS.add(c.t,p3.x,p3.y,p3.z,yw,c.m?.94:1,0,c.m,c.A,c.B,p3.distanceTo(cam.position),c)})}
  if(!room)for(const c of cart)if(c.visible){c.updateMatrixWorld();for(const z of[-.4,.7]){p3.set(0,.1,z).applyMatrix4(c.matrixWorld);crowdS.add(z>0?4:0,p3.x,p3.y,p3.z,c.rotation.y,.94,0,2,CC[4][0][0],CC[4][1][0],99)}}}
 crowdS.end()}
