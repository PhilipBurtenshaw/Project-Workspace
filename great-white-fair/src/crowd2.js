/* the people you can talk to each have their own look */
const LOOKS={gate:12,tram:12,palace:18,chute:17,lake:15,band:12,ind:16,art:8,mech:17,conc:10,vil:18,helt:7,baby:14};
let crowdS=null;const crowdIn=AS.people.then(d=>{crowdS=crowdSys(d,420)}).catch(e=>console.warn('The crowd did not arrive',e));
const NP=720,CC=CLOTH.map(a=>a.map(l=>l.map(h=>col(h)))),cloth=(t,i)=>pick(CC[t][i]);
const still=[],NM={};for(const k in N)NM[k]=P(...N[k]);const nbr={};LINKS.forEach(([a,b])=>{(nbr[a]=nbr[a]||[]).push(b);(nbr[b]=nbr[b]||[]).push(a)});
const TW=[[-7,12.9],[-5.6,12.6],[-4.4,13],[-2.2,12.8],[3.2,12.7],[9,11.2],[10.4,11.5],[15.6,12.4],[16.6,12.9],[-16,12],[-15,11.6],[24,12.6],[-9,33],[-7.8,33.3],[8,33.1]];
const kind=()=>{const r=R();return r<.17?0:r<.29?1:r<.41?2:r<.6?3:r<.76?4:r<.9?5:r<.95?6:7},who=(t,o)=>({t,A:cloth(t,0),B:cloth(t,1),h:rr(.93,1.06),ph:rr(0,6),...o});
/* most walk in pairs or families, side by side */
const crowdOn=(NP,LK,NM,sp)=>{const ppl=[];for(let i=0;i<NP;){const[a,b]=pick(LK),v=rr(.75,1.2)*(sp||1),u=R(),o=rr(-1,1),n=Math.min(NP-i,pick([1,2,2,2,3,4])),st=R()<.24?rr(2,30):0,fc=rr(0,6.3);for(let k=0;k<n;k++,i++){let t=kind();if(n>1&&k<2)t=k?pick([0,1,2]):pick([3,4,5]);if(k>1)t=pick([6,7]);ppl.push(who(t,{a:NM[a],b:NM[b],nb:b,na:a,u,v,o,side:(k-(n-1)/2)*.72,back:k>1?.5:0,g:ppl.length-k,k,stay:st,face:fc+(k-(n-1)/2)*1.4}))}}return ppl},ppl=crowdOn(NP,LINKS,NM);
/* people leaning on the rail, seated round the band, and gathered at the doors */
for(const[A,C,nx,nz]of rail){const l=Math.hypot(C[0]-A[0],C[1]-A[1]);for(let d=.3;d<l;d+=rr(.6,2.4)){if(R()<.35)continue;still.push(who(kind(),{x:lerp(A[0],C[0],d/l)+nx*rr(.35,.6),z:lerp(A[1],C[1],d/l)+nz*rr(.35,.6),y:0,a:Math.atan2(-nx,-nz)+rr(-.4,.4),m:0,po:'lean'}))}}
for(const[x,z,a]of SEAT)if(R()<.8){const t=pick([0,1,2,3,4,5]);still.push(who(t,{x,z,y:0,a,m:2}))}
/* the band stands in arcs round its conductor, who has his back to the best seats */
{const f=.95,C=[93.6+Math.sin(f)*3.7,1+Math.cos(f)*3.7],put=(play,r,deg,o)=>{const a=f+PI+deg*PI/180,x=C[0]+Math.sin(a)*r,z=C[1]+Math.cos(a)*r;still.push({...who(3,{x,z,y:1.3,a:a+PI,m:0}),A:col('#7a1f1f'),B:col('#22242b'),q:13,play,h:rr(.97,1.04),...o})};
 put('conductor',0,0,{a:f+PI,A:col('#22253a')});
 [['flute',-66],['flute',-40],['clarinet',-13],['clarinet',13],['clarinet',40],['clarinet',66]].forEach(([p,d],i)=>put(p,2.75,d,{off:i%2*12}));
 [['euphonium',-58],['euphonium',-37],['cornet',-13],['cornet',4],['cornet',21],['cornet',40],['cornet',59]].forEach(([p,d],i)=>put(p,4.6,d,{off:i%2*12}));
 [['tuba',-39],['tuba',-25],['trombone',19],['trombone',32]].forEach(([p,d])=>put(p,6.5,d));put('bass',7.0,-7);put('side',8.2,9);put('cymbals',8.0,-20)}
for(const[a,d]of[[PI/4,82],[3*PI/4,82],[5*PI/4,82],[7*PI/4,82],[-PI/2,56],[PI/2,40]])for(let i=0;i<13;i++){const o=rr(-9,9),e=d+rr(1.4,6);still.push(who(kind(),{x:Math.sin(a)*e+Math.cos(a)*o,z:Math.cos(a)*e-Math.sin(a)*o,y:0,a:a+PI+rr(-1,1),m:0}))}
const groundY=(x,z)=>{if(x<-236){const b=EL(x,z)[1];return b>7&&b<14||b>32&&b<38?.17:b>13?.1:0}for(const X of BR)if(Math.abs(x-X)<4)return deck(z-LAKE_Z);return 0};
function walk(dt){if(!crowdS)return;const W=room?0:U.uW.value,ex=cam.position.x,ey=cam.position.y,ez=cam.position.z,rm=room&&ROOMS[room],LS=rm?rm.ppl:ppl,ST=rm?rm.still:still,nb=rm?rm.nbr:nbr,pos=rm?rm.N:NM;crowdS.begin();
 if(W<.97){for(const p of LS){if(p.k){const q=LS[p.g];p.a=q.a;p.b=q.b;p.u=q.u;p.stay=q.stay}else if(p.stay>0)p.stay-=dt;else{const l=Math.hypot(p.b[0]-p.a[0],p.b[1]-p.a[1])||1;p.u+=p.v*dt/l;if(p.u>=1){const o=nb[p.nb].filter(q=>q!==p.na),n=o.length?pick(o):p.na;p.a=p.b;p.na=p.nb;p.nb=n;p.b=pos[n];p.u=0;if(R()<(rm?.3:.1))p.stay=rr(2,14)}}
  const g=p.k?LS[p.g]:p,dx=p.b[0]-p.a[0],dz=p.b[1]-p.a[1],l=Math.hypot(dx,dz)||1,o=g.o*(rm?1:2.1)*Math.min(1,Math.min(p.u,1-p.u)*l/4+.35)+p.side,ux=dx/l,uz=dz/l;let x=lerp(p.a[0],p.b[0],p.u)-uz*o-ux*p.back,z=lerp(p.a[1],p.b[1],p.u)+ux*o-uz*p.back;
  const want=p.stay>0?p.face:Math.atan2(dx,dz);if(p.yaw===undefined)p.yaw=want;let e=want-p.yaw;while(e>PI)e-=PI*2;while(e<-PI)e+=PI*2;p.yaw+=e*Math.min(1,dt*4);p.mv=lerp(p.mv??(p.stay>0?0:1),p.stay>0?0:1,Math.min(1,dt*5));p.ph+=dt*g.v*(p.t>5?7.4:5.1)*p.mv;
  if(onFoot()){const qx=x-ex,qz=z-ez,qd=Math.hypot(qx,qz);if(qd<2.3){const k=(2.3-qd)*.8/(qd+.01);x+=qx*k;z+=qz*k}if(talking){const mx=x-(ex+talking.x)/2,mz=z-(ez+talking.z)/2,md=Math.hypot(mx,mz);if(md<2.4){const k=(2.4-md)/(md+.01);x+=mx*k;z+=mz*k}}}
  const D2=Math.hypot(x-ex,z-ez,ey);crowdS.add(p.t,x,groundY(x,z)*(1-W),z,p.yaw,p.h,p.ph,p.mv,p.A,p.B,D2,p)}
  for(const p of ST){const D2=Math.hypot(p.x-ex,p.z-ez,p.y-ey);if(onFoot()&&p.m<2&&!p.play&&(D2<2.1||talking&&Math.hypot(p.x-(ex+talking.x)/2,p.z-(ez+talking.z)/2)<2.2))continue;crowdS.add(p.t,p.x,p.y*(1-W),p.z,p.a+(p.play?0:Math.sin(clock*.4+p.ph)*.12),p.h,0,p.m,p.A,p.B,D2,p)}
  for(const c of CAST){if((c.room||null)!==room)continue;const D2=Math.hypot(c.x-ex,c.z-ez,c.y-ey);let w=c.a+Math.sin(clock*.4+c.x)*.08;if(mode==='walk'&&D2<7)w=Math.atan2(ex-c.x,ez-c.z);c.yaw=c.yaw??c.a;let e=w-c.yaw;while(e>PI)e-=PI*2;while(e<-PI)e+=PI*2;c.yaw+=e*Math.min(1,dt*3);crowdS.add(c.t,c.x,c.y*(1-W),c.z,c.yaw,1.02,0,0,c.A,c.B,D2,{q:LOOKS[c.k],po:talking===c?'talk':0})}
  if(!room)for(const b of[...boats,launch,...trams]){if(!b.visible)continue;b.updateMatrixWorld();const yw=PI/2+b.rotation.y;b.userData.crew.forEach((c,j)=>{if(rideT()>=0&&b===boats[0]&&j<5)return;p3.set(c.x,c.y,c.z).applyMatrix4(b.matrixWorld);crowdS.add(c.t,p3.x,p3.y,p3.z,yw,c.m?.94:1,0,c.m,c.A,c.B,p3.distanceTo(cam.position),c)})}
  if(!room)for(const c of cart)if(c.visible){c.updateMatrixWorld();for(const z of[-.4,.7]){p3.set(0,.1,z).applyMatrix4(c.matrixWorld);crowdS.add(z>0?4:0,p3.x,p3.y,p3.z,c.rotation.y,.94,0,2,CC[4][0][0],CC[4][1][0],99)}}}
 crowdS.end()}

/* people waiting for a tram */
{const s0=seed;seed=77;for(const[a,b]of TW){const[x,z]=EW(a,b);still.push(who(kind(),{x,y:.17,z,a:ER+(b>20?PI:0)+rr(-.7,.7),m:0}))}seed=s0}
