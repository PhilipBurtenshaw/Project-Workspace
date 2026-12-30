/* the people you can talk to each have their own look */
const LOOKS={gate:12,tram:12,palace:18,chute:17,lake:15,band:12,ind:16,art:8,mech:17,conc:10,vil:18,helt:7,baby:14};
let crowdS=null;const crowdIn=AS.people.then(d=>{crowdS=crowdSys(d,420)}).catch(e=>console.warn('The crowd did not arrive',e));
const NP=720,CC=CLOTH.map(a=>a.map(l=>l.map(h=>col(h)))),cloth=(t,i)=>pick(CC[t][i]);
const still=[],NM={};for(const k in N)NM[k]=P(...N[k]);
/* the far pavement of the street reuses the names j1 and j2, so people get their own copy of the paths with the two kept apart.
   The lamps still stand where the first version put them, because the saved light depends on it */
const WAYS=LINKS.map(([a,b],i)=>i<LINKS.length-3?[a,b]:[a+'x',b+'x']);for(let i=0;i<4;i++)NM['j'+i+'x']=P(...N['j'+i]);NM.j1=P(665,362);NM.j2=P(690,300);
/* the paths meet each bridge a few steps before it, square on, so people go round its stone posts and up the middle */
for(const[k,b,s]of[['q1',0,1],['q3',1,1],['y1',0,-1],['y3',1,-1]])NM[k]=[BR[b],LAKE_Z+22.5*s];
/* some paths ran straight through a lamp post, a flower bed or a wall. These corners take people round them, and a few meeting points move clear */
Object.assign(NM,{x2:[1.2,92.2],i3:[66.2,-211.5],j0:[-327.8,-42.8],j3:[-341.0,64.8],j0x:[-327.8,-42.8],j1x:[-333.2,-5.0],j2x:[-336.8,29.2],j3x:[-341.0,64.8]});
const VIA={"A-G2":[[-142.0,4.2]],"D-F":[[-88.5,-87.5]],"H-F":[[-68.0,-66.5]],"B-H2":[[-88.2,3.8]],"q0-q1":[[-34.5,-94.2],[-27.5,-90.0]],"q3-q4":[[54.2,-91.8],[60.2,-95.5]],"r2-r3":[[-16.2,-77.2]],"r3-r4":[[25.2,-77.2]],"q2-r3":[[3.2,-85.5]],"z0-G":[[-151.8,-116.2],[-150.5,-106.5],[-143.0,-86.5]],"s2-w1":[[-2.2,76.2]],"w3-v7":[[68.2,47.5]],"x1-x2":[[-28.0,91.8]],"x2-x3":[[40.2,92.8]],"x3-w3":[[52.2,74.2]],"i1-i3":[[31.2,-179.0],[63.5,-195.0]],"i3-i4":[[76.8,-211.5]],"i5-i6":[[182.8,-223.0]],"j2-i4":[[105.0,-201.2]],"q4-v2":[[91.0,-91.5]],"k0-k1":[[-304.8,-37.8],[-307.2,-8.8],[-309.2,-2.5]],"k1-k2":[[-309.2,-2.0],[-312.2,7.2],[-315.8,25.0],[-313.2,33.0],[-313.5,33.2]],"j0x-j1x":[[-328.5,-41.2],[-331.5,-19.5],[-335.0,-6.5]]};
/* the same indoors, round the machines, the statues and the seats */
const BENDS={"mech":{"move":{"s2":[278.6,-43.4],"s3":[300.1,-44.4],"s8":[388.8,-41.2],"s9":[406.6,-43.9]},"way":{"n8-n9":[[305.1,-60.9],[315.3,-61.4]],"n9-n10":[[322.1,-60.9],[331.6,-61.4]],"s0-s1":[[248.8,-43.2],[262.6,-43.7]],"s1-s2":[[265.1,-42.7]],"s2-s3":[[298.8,-43.4]],"s3-s4":[[307.3,-42.7],[315.3,-43.2]],"s4-s5":[[326.6,-42.7],[332.6,-43.4]],"s5-s6":[[341.3,-42.7],[350.8,-43.4]],"s6-s7":[[355.3,-43.2],[366.8,-43.7]],"s7-s8":[[370.3,-43.4],[388.3,-40.9]],"s8-s9":[[404.1,-41.2]],"s9-s10":[[414.8,-42.7],[421.3,-43.2]],"s10-s11":[[423.8,-41.2],[436.1,-41.2]],"v0-n9":[[314.8,-64.7]],"v1-s4":[[313.8,-42.7],[315.8,-43.7]],"y1-s7":[[371.6,-43.4],[369.6,-43.4]]}},"art":{"move":{"a2":[154.8,-119.7],"c2":[154.8,-101.2]},"way":{"a0-b0":[[155.8,-165.7],[160.0,-163.4]],"b0-c0":[[159.5,-160.4],[155.0,-157.9]],"a1-b1":[[155.8,-139.7],[160.0,-137.4]],"b1-c1":[[159.5,-134.9],[155.0,-132.4]],"a2-b2":[[157.0,-117.4]],"b2-c2":[[156.0,-101.9]],"a2-f2":[[152.0,-117.4]],"a3-b3":[[155.8,-88.2],[160.0,-85.9]],"b3-c3":[[159.5,-82.9],[155.0,-80.4]],"a4-b4":[[155.8,-62.2],[160.0,-59.9]],"b4-c4":[[159.2,-56.9],[155.0,-54.7]]}},"conc":{"move":{"b1":[-169.6,10.4],"b2":[-152.9,10.6],"c3":[-161.4,46.4],"s1":[-169.9,34.6],"f1":[-169.9,47.1],"f2":[-152.6,47.1]},"way":{"b1-s1":[[-170.1,12.4],[-170.1,34.1]],"b2-s2":[[-152.4,12.4]],"s1-f1":[[-170.1,35.9],[-170.1,46.6]],"s2-f2":[[-152.4,46.6]],"c3-f1":[[-162.6,46.6],[-169.4,46.9]],"c3-f2":[[-159.6,46.6],[-153.6,46.9]]}}};
/* turn paths with corners into short straight legs, and list who joins whom */
const legs=(ways,via,at)=>{const L=[],nb={};for(const[a,b]of ways){let k=a;(via[a+'-'+b]||[]).forEach((p,i)=>{const n=a+'-'+b+'.'+i;at[n]=p;L.push([k,n]);k=n});L.push([k,b])}for(const[a,b]of L){(nb[a]=nb[a]||[]).push(b);(nb[b]=nb[b]||[]).push(a)}return nb};
const nbr=legs(WAYS,VIA,NM);
const TW=[[-7,12.9],[-5.6,12.6],[-4.4,13],[-2.2,12.8],[3.2,12.7],[9,11.2],[10.4,11.5],[15.6,12.4],[16.6,12.9],[-16,12],[-15,11.6],[24,12.6],[-9,33],[-7.8,33.3],[8,33.1]];
const kind=()=>{const r=R();return r<.17?0:r<.29?1:r<.41?2:r<.6?3:r<.76?4:r<.9?5:r<.95?6:7},who=(t,o)=>({t,A:cloth(t,0),B:cloth(t,1),h:rr(.93,1.06),ph:rr(0,6),...o});
/* most walk in pairs or families, side by side */
const crowdOn=(NP,LK,NM,sp)=>{const ppl=[];for(let i=0;i<NP;){const[a,b]=pick(LK),v=rr(.75,1.2)*(sp||1),u=R(),o=rr(-1,1),n=Math.min(NP-i,pick([1,2,2,2,3,4])),st=R()<.24?rr(2,30):0,fc=rr(0,6.3);for(let k=0;k<n;k++,i++){let t=kind();if(n>1&&k<2)t=k?pick([0,1,2]):pick([3,4,5]);if(k>1)t=pick([6,7]);ppl.push(who(t,{a:NM[a],b:NM[b],nb:b,na:a,u,v,o,side:(k-(n-1)/2)*.72,back:k>1?.5:0,g:ppl.length-k,k,stay:st,face:fc+(k-(n-1)/2)*1.4}))}}return ppl},ppl=crowdOn(NP,WAYS,NM);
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
/* people waiting for a tram */
{const s0=seed;seed=77;for(const[a,b]of TW){const[x,z]=EW(a,b);still.push(who(kind(),{x,y:.17,z,a:ER+(b>20?PI:0)+rr(-.7,.7),m:0}))}seed=s0}
