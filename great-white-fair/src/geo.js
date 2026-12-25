let bulbs=[];const bulb=(F,x,y,z,s=.55,c=0)=>{const e=F.elements;bulbs.push(e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14],s,c)};
const string=(F,a,b,st=1.25,s,c)=>{const l=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),n=Math.max(1,Math.round(l/st));for(let i=0;i<=n;i++){const t=i/n;bulb(F,lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t),s,c)}};
const arc=(F,x,y,z,r,n,s,c)=>{for(let i=0;i<=n;i++){const t=i/n*PI;bulb(F,x+Math.cos(t)*r,y+Math.sin(t)*r,z,s,c)}};

let B=new Batch(),O=new Batch();const G=new Batch(),K=new Batch(); /* the fair, the ground, and what stays */

/* ---------- parts of buildings ---------- */
const frieze=(F,x,y,z,w,h,row)=>{const n=Math.max(1,Math.round(w/(h*8)*4))/4,v1=1-row*.125-.004,v0=v1-.117,a=x-w/2,b=x+w/2;O.orn(F,[[a,y,z],[b,y,z],[b,y+h,z],[a,y+h,z]],[[0,v0],[n,v0],[n,v1],[0,v1]],[0,0,1])};
/* round panels and sprays: harp, shamrock, palmette, and the gable carving */
const PANEL={harp:[0,.25,.25,.5],sham:[.25,.25,.5,.5],palm:[.5,.25,.75,.5],tymp:[0,0,.5,.25]},panel=(F,x,y,z,w,h,k)=>{const[a,b,c,d]=PANEL[k];O.orn(F,[[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z]],[[a,b],[c,b],[c,d],[a,d]],[0,0,1])};
/* egg and dart following an arch */
const friezeArc=(F,x,y,z,r0,r1)=>{const n=20,rep=Math.max(1,Math.round(PI*r1/((r1-r0)*8)*4))/4;for(let i=0;i<n;i++){const a=i/n*PI,b=(i+1)/n*PI,p=(r,t)=>[x+Math.cos(t)*r,y+Math.sin(t)*r,z],u=q=>rep*(1-q/n);O.orn(F,[p(r0,a),p(r1,a),p(r1,b),p(r0,b)],[[u(i),.629],[u(i),.745],[u(i+1),.745],[u(i+1),.629]],[0,0,1])}};
/* wedge stones fanned round an arch, and long-and-short blocks down its sides */
const fanned=(F,x,y,z,w,h,t,d,n=11)=>{const r=w/2,s=y+h-r;for(let i=0;i<n;i++){const m=i===n>>1,g=.012,a=i/n*PI+g,b=(i+1)/n*PI-g,q=r+t*(m?1.4:i%2?1:.86),e=d*(m?1.5:1),p=(R,A,Z)=>[x+Math.cos(A)*R,s+Math.sin(A)*R,Z],nn=A=>[Math.cos(A),Math.sin(A),0];B.quad(F,p(r,a,z+e),p(q,a,z+e),p(q,b,z+e),p(r,b,z+e),WHITE,0,[0,0,1]);B.quad(F,p(q,a,z+e),p(q,a,z),p(q,b,z),p(q,b,z+e),WHITE,0,nn((a+b)/2));B.quad(F,p(r,a,z),p(r,a,z+e),p(r,b,z+e),p(r,b,z),WHITE,0,nn((a+b)/2).map(v=>-v));B.quad(F,p(r,b,z+e),p(q,b,z+e),p(q,b,z),p(r,b,z),WHITE,0,nn((a+b)/2+PI/2));B.quad(F,p(r,a,z),p(q,a,z),p(q,a,z+e),p(r,a,z+e),WHITE,0,nn((a+b)/2-PI/2))}
 const k=Math.max(1,Math.round((s-y)/.62)),bh=(s-y)/k;for(let i=0;i<k;i++)for(const q of[-1,1]){const l=t*(i%2?1:.72);B.box(F,x+q*(r+l/2),y+i*bh+.02,z+d/2,l,bh-.04,d,WHITE)}};
const cornice=(F,w,y,z=0,big=1)=>{const nb=Math.round(w/(.95*big)),z2=z+.16;for(let i=0;i<=nb;i++)B.box(F,-w/2+i*w/nb,y-.62*big,z2+.2*big,.2*big,.27*big,.42*big,TRIM);if(w>4.4){const fh=.62*big;frieze(F,0,y-.8*big-fh-.12,z+.03,w-.3,fh,big>1?1:0);B.box(F,0,y-.8*big-fh-.26,z+.08,w+.1,.13,.2,TRIM)}B.box(F,0,y-.75*big,z+.12,w+.3,.4*big,.3,TRIM);B.box(F,0,y-.35*big,z+.3*big,w+.7*big,.35*big,.7*big,TRIM);B.box(F,0,y,z-.1,w,.7*big,.45,WHITE)};
const urn=(F,x,y,z,s=1)=>B.turn(F,x,z,[[.32*s,y],[.22*s,y+.3*s],[.5*s,y+.85*s],[.36*s,y+1.15*s],[.12*s,y+1.3*s],[.05*s,y+1.9*s]],TRIM,0,8);
/* a run of bays: pilasters with a round-headed window in each */
const bays=(F,w,h,n,o={})=>{const b=w/n;for(let i=0;i<=n;i++)B.box(F,-w/2+i*b,0,.14,.75,h-.9,.36,TRIM,1);for(let i=0;i<n;i++){const x=-w/2+(i+.5)*b;if(o.skip&&o.skip(x))continue;const ww=Math.min(b*.46,2.9),y=h*(o.sill||.34),wh=h*(o.hh||.4);B.pane(F,x,y,.06,ww,wh,o.blind?TRIM:GLASS,o.blind?1:2);B.ring(F,x,y,.04,ww,wh,.3,.22);B.box(F,x,y-.35,.2,ww+.9,.3,.4,TRIM)}B.box(F,0,0,.12,w,h*.24,.3,BASE,1);if(o.lit!==0)string(F,[-w/2,h-.05,.75],[w/2,h-.05,.75],o.lit||1.5)};
const door=(F,x,w,h,z=.08,fan=1)=>{if(fan){const r=w/2,s=.1+h-r;for(let i=1;i<6;i++){const a=i/6*PI;B.beam(F,[x+Math.cos(a)*r*.3,s+Math.sin(a)*r*.3,z+.05],[x+Math.cos(a)*r*.98,s+Math.sin(a)*r*.98,z+.05],.045,TRIM)}for(const q of[.3,.66]){let o=null;for(let i=0;i<=10;i++){const a=i/10*PI,e=[x+Math.cos(a)*r*q,s+Math.sin(a)*r*q,z+.05];if(o)B.beam(F,o,e,.04,TRIM);o=e}}fanned(F,x,.1,z-.05,w,h,Math.min(.95,w*.2),.34);
 for(const q of[-1,1])for(const u of[.14,.62]){B.box(F,x+q*w*.24,.1+h*.55*u,z+.08,w*.3,h*.55*.3,.05,'#3d261b',4)}for(const q of[-1,1])B.box(F,x+q*.12,h*.27,z+.1,.05,.4,.06,'#b08d4a')}B.pane(F,x,.15,z,w,h,GLASS,2);B.box(F,x-w*.24,.1,z+.04,w*.42,h*.55,.08,'#4a2f22',4);B.box(F,x+w*.24,.1,z+.04,w*.42,h*.55,.08,'#4a2f22',4);B.box(F,x,h*.56,z+.12,w,.32,.34,TRIM);if(!fan)B.ring(F,x,.1,z-.05,w,h,.5,.4)};
const porch=(F,x,w,h,d=2.2)=>{const E=F.clone().multiply(Fr(x,d/2));B.box(E,0,0,0,w,h,d,WHITE,1);const O=F.clone().multiply(Fr(x,d));door(O,0,w*.36,h*.62);for(const s of[-1,1])for(const q of[.33,.44])B.col(O,s*w*q,.8,.55,.36,h-1.6);B.box(O,0,0,.5,w+.4,.8,1.5,BASE,1);B.box(O,0,h-.8,.4,w+.6,.8,1.5,TRIM);B.gable(O,0,h,-.3,w+1,w*.2,d+1.2,TRIM);panel(O,0,h+.05,.72,w*.42,w*.145,'tymp');for(const s of[-1,1])B.beam(O,[s*(w/2+.65),h+.05,.62],[0,h+w*.2+.12,.62],.16,TRIM);for(let i=0;i<3;i++)B.box(O,0,-.02,1.4+i*.5,w*.6-i*.2+1,.5-i*.16,.6,TRIM);string(O,[-w/2,h,1.4],[0,h+w*.2,1.4],1.1);string(O,[0,h+w*.2,1.4],[w/2,h,1.4],1.1)};
/* an ordinary hall, given the corners from the plan. doors: which sides get a porch */
const hall=(x0,y0,x1,y1,h,o={})=>{const[a,b]=P(x0,y0),[c,d]=P(x1,y1),X=(a+c)/2,Z=(b+d)/2,w=c-a,l=d-b;B.box(Fr(X,Z),0,0,0,w,h,l,WHITE,1);
 [[X,d,0,w],[c,Z,PI/2,l],[X,b,PI,w],[a,Z,-PI/2,l]].forEach(([x,z,r,s],i)=>{const F=Fr(x,z,r),n=Math.max(2,Math.round(s/(o.bay||6))),D=(o.doors&&o.doors[i])||[];bays(F,s,h,n,{...o,skip:q=>D.some(p=>Math.abs(p*s/2-q)<5.4)});cornice(F,s,h);for(const p of D)porch(F,p*s/2,o.pw||10,h+(o.ph??1.2));if(o.urns!==0)for(const q of[-1,1])urn(F,q*(s/2-.3),h+.7,-.3,1.1)});
 const n=o.gables||1,ax=o.across,R0=Fr(X,Z,ax?PI/2:0),rw=(ax?l:w)-1.4,rl=(ax?w:l)-1.4;for(let i=0;i<n;i++){const q=rw/n;B.gable(R0,-rw/2+(i+.5)*q,h+.25,0,q,q*(o.pitch||.22),rl,WHITE,1,LEAD,3);if(o.vent!==0)B.box(R0,-rw/2+(i+.5)*q,h+.25+q*(o.pitch||.22)-.5,0,Math.min(3,q*.2),1.3,rl*.8,GLASS,2)}return{X,Z,w,l}};
const globe=(F,x,y,z,r)=>B.turn(F,x,z,[[.02,y-r],[r*.55,y-r*.84],[r*.92,y-r*.4],[r,y],[r*.92,y+r*.4],[r*.55,y+r*.84],[.02,y+r]],'#fff6df',10,12);
const flag=(F,x,y,z,h,c)=>{B.turn(F,x,z,[[.09,y],[.05,y+h]],TRIM,0,5);flags.push([F.clone().multiply(new T.Matrix4().makeTranslation(x,y+h-1.3,z)),c])},flags=[];
const FC=['#b3261e','#2c6e49','#e2a72e','#27528c','#fffaee'];

/* ---------- Grand Central Palace ---------- */
{const ap=33,L=2*ap*Math.tan(PI/8),H=17.5;
 for(let i=0;i<8;i++){const a=i*PI/4,F=Fr(Math.sin(a)*ap,Math.cos(a)*ap,a);
  B.quad(F,[-L/2,0,0],[L/2,0,0],[L/2,H,0],[-L/2,H,0],WHITE,1,[0,0,1]);B.box(F,0,12.2,.2,L+.2,.45,.5,TRIM);
  for(let j=-2;j<=2;j++){const x=j*L/5.15;B.pane(F,x,13.1,.05,3.7,2.35,GLASS,2);B.ring(F,x,13.1,.03,3.7,2.35,.42,.3);arc(F,x,13.55,.45,2.2,8,.5)}
  for(let j=0;j<=5;j++)B.box(F,-L/2+j*L/5,12.6,.12,.6,4,.35,TRIM);
  cornice(F,L,H,0,1.25);for(let j=-2;j<2;j++)panel(F,(j+.5)*L/5.15,14.1,.31,1.15,1.15,j%2?'harp':'sham');urn(Fr(Math.sin(a+PI/8)*ap/Math.cos(PI/8),Math.cos(a+PI/8)*ap/Math.cos(PI/8)),0,H+.8,0,1.9);string(F,[-L/2,H+.1,1],[L/2,H+.1,1],1);
  /* roof up to the drum, then the drum itself */
  const dr=14.4,l2=dr*Math.tan(PI/8),D=Fr(Math.sin(a)*dr,Math.cos(a)*dr,a);B.quad(I,...[[-L/2,ap],[L/2,ap],[l2,dr],[-l2,dr]].map(([s,d],q)=>[Math.sin(a)*d+Math.cos(a)*s,q<2?H-.1:H+1.6,Math.cos(a)*d-Math.sin(a)*s]),LEAD,3);
  B.quad(D,[-l2,H,0],[l2,H,0],[l2,28,0],[-l2,28,0],WHITE,1,[0,0,1]);B.box(D,0,H+2.6,.15,l2*2,.5,.6,TRIM);for(const x of[-3.7,0,3.7]){B.pane(D,x,H+3.6,.05,2.3,4.9,GLASS,2);B.ring(D,x,H+3.6,.03,2.3,4.9,.4,.32);arc(D,x,H+7.4,.5,1.7,6,.5)}
  frieze(D,0,25.95,.05,l2*2-1.6,.72,0);B.box(D,0,26.8,.3,l2*2+.4,.5,.9,TRIM);B.box(D,0,27.3,.45,l2*2+.7,.4,1.3,TRIM);string(D,[-l2,27.7,1],[l2,27.7,1],.9);
  const cr=dr/Math.cos(PI/8),q=a+PI/8,E=Fr(Math.sin(q)*cr,Math.cos(q)*cr,q);B.box(E,0,H+.4,.1,2.3,11.3,2.3,WHITE,1);B.box(E,0,H+11.2,.1,2.9,.5,2.9,TRIM);B.turn(E,0,.1,[[1.15,H+11.7],[1.1,H+12.6],[.75,H+13.5],[.12,H+14],[.05,H+15.2]],TRIM,0,10);string(E,[0,H+3,1.4],[0,H+11,1.4],1,.5);{let o=null;for(let j=0;j<=16;j++){const t=j/16,a=t*8.2-1.2,r=1.5*(1-t)+.18,e=[0,H+2.6+Math.sin(a)*r,2.5-Math.cos(a)*r*.9];if(o)B.beam(E,o,e,.34*(1-t*.5),TRIM);o=e}}}
 /* the dome: dark lead with eight ribs, a lantern and a finial. 150 feet to the top */
 const pf=[];for(let i=0;i<=14;i++){const t=i/14*PI/2*.93;pf.push([14*Math.pow(Math.cos(t),.86),27.7+13*Math.sin(t)])}B.turn(I,0,0,pf,DOME,3,40);
 for(let i=0;i<8;i++){const q=(i+.5)*PI/4;for(let j=0;j<14;j++){const a=pf[j],b=pf[j+1];B.beam(I,[Math.sin(q)*(a[0]+.1),a[1],Math.cos(q)*(a[0]+.1)],[Math.sin(q)*(b[0]+.1),b[1],Math.cos(q)*(b[0]+.1)],.24,'#8c98a1');for(const t of[0,.5]){const r=lerp(a[0],b[0],t)+.5;bulb(I,Math.sin(q)*r,lerp(a[1],b[1],t)+.1,Math.cos(q)*r,.6)}}}
 for(let i=0;i<48;i++){const q=i/48*PI*2;bulb(I,Math.sin(q)*11.5,36.2,Math.cos(q)*11.5,.5)}
 B.turn(I,0,0,[[2.9,40.1],[2.9,40.7],[2.3,40.8]],TRIM,0,16);for(let i=0;i<8;i++){const q=i*PI/4;B.turn(I,Math.sin(q)*1.8,Math.cos(q)*1.8,[[.22,40.7],[.2,43]],TRIM,0,6);bulb(I,Math.sin(q)*2.3,41.2,Math.cos(q)*2.3,.6);bulb(I,Math.sin(q)*2.3,43.2,Math.cos(q)*2.3,.6)}
 B.turn(I,0,0,[[2.35,43],[2.35,43.4],[2,43.9],[1.2,44.7],[.35,45],[.3,45.5],[.45,45.8],[.1,46.1],[.05,47.6]],TRIM,0,16);bulb(I,0,47.6,0,1.5);
 /* four wings */
 for(let i=0;i<4;i++){const a=PI/4+i*PI/2,w=24.4,h=11.6,d0=ap,d1=79.3,M=Fr(Math.sin(a)*(d0+d1)/2,Math.cos(a)*(d0+d1)/2,a),l=d1-d0;B.box(M,0,0,0,w,h,l,WHITE,1);
  for(const s of[-1,1]){const F=M.clone().multiply(Fr(s*w/2,0,s*PI/2));bays(F,l,h,8,{blind:1});cornice(F,l,h)}
  B.gable(M,0,h+.2,0,w-1.2,2.3,l-.8,WHITE,1,LEAD,3);B.box(M,0,h+1.6,-1,4.4,1.7,l*.82,GLASS,2);B.gable(M,0,h+3.3,-1,5,.9,l*.82,LEAD,3);
  const F=M.clone().multiply(Fr(0,l/2));for(const s of[-1,1]){door(F,s*6.6,4.6,7.4);string(F,[s*3.2,.6,.9],[s*3.2,9,.9],1.4,.45);arc(F,s*6.6,5.3,.7,3,9,.5);for(const x of[10.3,11.5,3.1])B.col(F,s*x,2.6,.55,.42,7.6);B.box(F,s*10.9,0,.45,2.9,2.6,1.5,BASE,1);B.box(F,s*3.1,0,.45,1.6,2.6,1.5,BASE,1);
   B.box(F,s*10.9,h-1.3,.4,3.2,1.5,1.7,TRIM);panel(F,s*10.9,h-1.18,1.28,1.25,1.25,s>0?'harp':'sham');B.turn(F,s*10.9,-.6,[[1.45,h],[1.45,h+1.9],[1.75,h+2],[1.7,h+2.3],[1.5,h+3.1],[.9,h+3.9],[.2,h+4.3],[.06,h+5.8]],TRIM,0,12)}
  B.pane(F,0,4,.06,2.2,4,GLASS,2);B.ring(F,0,4,.04,2.2,4,.35,.3);B.box(F,0,0,.14,w,2.6,.4,BASE,1);cornice(F,w,h);B.gable(F,0,h+.2,.1,8.4,1.9,1.4,TRIM);panel(F,0,h+.26,.82,3.1,1.35,'tymp');for(const s of[-1,1]){B.beam(F,[s*4.35,h+.3,.8],[0,h+2.25,.8],.15,TRIM);frieze(F,s*6.7,9.05,.06,4.6,.95,3)}B.box(F,0,h-.6,.5,7.4,.8,1.3,TRIM);string(F,[-w/2,h+.2,.9],[w/2,h+.2,.9],1.1)}
 /* fronts between the wings. The great arch faces the main gate */
 for(const[a,d,w]of[[0,38.2,23],[PI/2,37.2,23],[PI,38.2,23],[-PI/2,43.7,26]]){const D=d-ap,h=12.2,F=Fr(Math.sin(a)*d,Math.cos(a)*d,a);B.box(F,0,0,-D/2,w,h,D,WHITE,1);cornice(F,w,h);B.box(F,0,h-.05,-D/2,w-.4,.1,D,LEAD,3);string(F,[-w/2,h+.1,.8],[w/2,h+.1,.8],1.1);
  if(a>=0){B.pane(F,0,.1,.1,7.4,9.6,TRIM,1);B.ring(F,0,.1,.05,7.4,9.6,.8,.5);door(F,0,3.4,6,.2);arc(F,0,6,.8,4.3,12,.55);friezeArc(F,0,6,.22,2.75,3.55);for(const s of[-1,1]){B.pane(F,s*8.3,3.4,.06,2.6,5.4,GLASS,2);B.ring(F,s*8.3,3.4,.04,2.6,5.4,.35,.3);B.box(F,s*4.9,0,.2,1,11,.5,TRIM,1)}B.box(F,0,0,.15,w,2.4,.4,BASE,1)}
  else{const E=F.clone().multiply(Fr(0,7.8));B.box(E,0,0,-3.9,16.7,11.4,7.8,WHITE,1);
   /* curved gable: rings stepping in to the doors */
   for(let j=0;j<5;j++){const ww=14.2-j*2.3,hh=14.6-j*1.75;B.ring(E,0,.1,.1-j*.05,ww,hh,1.1,.75-j*.13,j%2?WHITE:TRIM,j%2?1:0)}B.pane(E,0,.1,.09,14.2,14.6,WHITE,1);B.quad(E,[-8.3,11.2,-7],[8.3,11.2,-7],[8.3,11.2,0],[-8.3,11.2,0],LEAD,3);door(E,0,3.9,6.4,.16);fanned(E,0,.1,.12,8.6,9.8,1.35,.3,21);friezeArc(E,0,7.5,.92,7.12,8.15);friezeArc(E,0,7,.71,6,6.98);arc(E,0,7.6,1,8.25,22,.6);arc(E,0,7.2,.8,5.6,16,.5);
   for(const s of[-1,1]){B.box(E,s*8.6,0,-.2,2.1,11.8,2.2,WHITE,1);B.col(E,s*8.6,1.8,1.3,.5,9);B.box(E,s*8.6,11.6,.3,2.8,.6,3.2,TRIM);B.turn(E,s*8.6,0,[[1.1,12.2],[1.1,13.4],[1.3,13.5],[1.05,14.4],[.2,15],[.05,16.4]],TRIM,0,10);B.box(E,s*8.6,0,1,2.8,1.8,2,BASE,1);string(E,[s*8.6,2,1.9],[s*8.6,11,1.9],1.2,.5)}
   for(let i=0;i<4;i++)B.box(E,0,-.02,1.2+i*.6,12-i*.4+1,.8-i*.2,.7,TRIM);for(const s of[-1,1])for(const x of[10.6])bays(F.clone().multiply(Fr(s*x,0)),4.6,h,1,{lit:0})}}}

/* ---------- the other halls ---------- */
hall(482,682,611,754,10.8,{gables:4,doors:{2:[-.62,0,.62]},pw:12,ph:1.8,bay:6.2});
hall(789,448,1167,492,9.6,{gables:1,across:1,pitch:.26,doors:{0:[-.78,-.26,.26,.78]},pw:9,bay:6.4});
/* Fine Arts, with its middle and ends brought forward to the lake */
hall(750,300,780,482,8.6,{doors:{},bay:6.5,vent:1,pitch:.24});for(const[a,b,h]of[[288,310,9.8],[368,407,10.4],[467,489,9.8]]){hall(746,a,784,b,h,{doors:{3:[0]},pw:8.6,ph:.6,bay:7,urns:1})}
hall(305,473,335,535.5,10,{doors:{1:[0]},bay:6,across:0,pitch:.26});hall(305,556,335,632,11,{doors:{1:[0]},bay:6,pitch:.28});
hall(223,523,304,566.5,9.4,{across:1,gables:2,bay:6.5});
/* open screen between restaurant and concert hall, and the way in from Ballsbridge */
{const[x,z]=P(335,545.8),F=Fr(x-1,z,PI/2);for(let i=-3;i<=3;i++)B.col(F,i*2.05,0,0,.42,7.4);B.box(F,0,7.4,0,15,1.4,1.8,TRIM);cornice(F,14.6,8.8);string(F,[-7,8.9,1],[7,8.9,1],1);flag(F,-7,9.6,0,6,FC[0]);flag(F,7,9.6,0,6,FC[1]);
 const a=P(223,545),b=P(140,566),d=Math.hypot(a[0]-b[0],a[1]-b[1]),r=Math.atan2(b[0]-a[0],b[1]-a[1]),M=Fr((a[0]+b[0])/2,(a[1]+b[1])/2,r);B.box(M,0,0,0,12,6.6,d+3,WHITE,1);for(const s of[-1,1]){const E=M.clone().multiply(Fr(s*6,0,s*PI/2));bays(E,d,6.6,9);cornice(E,d,6.6)}B.gable(M,0,6.7,0,11.4,2.2,d,WHITE,1,LEAD,3);
 const E=Fr(...P(126,569),-PI/2-.12);B.box(E,0,0,0,46,10,16,WHITE,1);const F2=E.clone().multiply(Fr(0,8));bays(F2,46,10,7,{skip:q=>Math.abs(q)<9});cornice(F2,46,10);for(let j=0;j<4;j++)B.ring(F2,0,.1,.1-j*.03,11-j*2,12-j*1.4,1,.7-j*.14,TRIM);B.pane(F2,0,.1,.12,11,12,WHITE,1);door(F2,0,4,6.6,.2);fanned(F2,0,.1,.13,6.6,8.6,1.1,.26,17);arc(F2,0,6.6,.9,6.4,18,.6);for(const s of[-1,1])for(const q of[9.5,21.4]){B.box(F2,s*q,0,-1,4,13.6,4,WHITE,1);B.box(F2,s*q,13.6,-1,4.8,.6,4.8,TRIM);B.turn(F2,s*q,-1,[[1.7,14.2],[1.7,15.6],[1.9,15.7],[1.4,17],[.3,17.7],[.05,18]],TRIM,0,12);flag(F2,s*q,17.8,-1,5,pick(FC));string(F2,[s*q-1.8,14.2,1.4],[s*q+1.8,14.2,1.4],.9)}}
hall(912,605,1040,647,8.8,{gables:3,doors:{2:[-.7,0,.7]},pw:9,bay:6.4});hall(1078,605,1130,670,8.4,{gables:2,doors:{2:[0]},pw:9});hall(838,605,873,621,5,{doors:{},bay:4});
hall(666,712.7,736,722.7,4.6,{doors:{},bay:4,urns:0});
/* gate on the Donnybrook side */
{const F=Fr(...P(1152,547),-PI/2);B.box(F,0,0,0,30,9,7,WHITE,1);const E=F.clone().multiply(Fr(0,3.5));bays(E,30,9,5,{skip:q=>Math.abs(q)<4});cornice(E,30,9);door(E,0,5,7);for(const s of[-1,1]){B.box(E,s*13,0,-1,4,12,4.4,WHITE,1);B.turn(E,s*13,-1,[[2.3,12],[2.3,12.5],[1.8,13.6],[.3,14.8],[.05,16]],TRIM,0,12);flag(E,s*13,15,-1,5,pick(FC))}}

/* ---------- timber-framed buildings: the village, and the Palace Restaurant ---------- */
const timber=(F,w,d,h,rh,rc=ROOF)=>{B.box(F,0,0,0,w,h,d,'#f7f1e2',6);B.box(F,0,0,0,w+.2,.7,d+.2,'#6b5142',5);B.gable(F,0,h-.15,0,d+1.4,rh,w+1.2,'#f7f1e2',6);return F};
const longHouse=(F,w,d,h,rh,rc=ROOF)=>{B.box(F,0,0,0,w,h,d,'#f7f1e2',6);const E=F.clone().multiply(Fr(0,0,PI/2));B.gable(E,0,h-.1,0,d+1.6,rh,w+1.2,'#f7f1e2',6,rc,3);string(F,[-w/2,h,d/2+.8],[w/2,h,d/2+.8],1.6,.5)};
{const F=Fr(...P(583,228));longHouse(F,52,13,4.4,5.4);B.box(F,0,7.6,0,42,2,4.6,'#e9e2cd',2);B.gable(F.clone().multiply(Fr(0,0,PI/2)),0,9.6,0,5.6,1.2,43,LEAD,3);for(const s of[-1,1]){const E=F.clone().multiply(Fr(s*12,7.4));B.box(E,0,0,0,6,4.6,2.4,'#f7f1e2',6);B.gable(E,0,4.6,0,7,3.4,3.4,'#f7f1e2',6,ROOF,3);B.box(E,0,.1,1.22,2.6,3.2,.1,DARK,4)}
 const H=Fr(...P(533,237),.72);longHouse(H,22,9,4.6,4.6);B.box(H,0,.1,4.55,2.4,3.2,.1,DARK,4);longHouse(Fr(...P(531,259),PI/2),9,7,3.4,3);longHouse(Fr(...P(534,288)),12,8,3.6,3.4);
 for(const[y,s]of[[228,8],[243,7],[256,6],[270,7]]){longHouse(Fr(...P(645,y),PI/2),s,6,3.2,2.8,pick([ROOF,'#8b6b45','#a5533b']))}longHouse(Fr(...P(627,248),PI/2),34,5,3.4,3);
 /* round tea kiosk with a red roof by the water */
 const Z=Fr(...P(486,322));B.turn(Z,0,0,[[2.6,0],[2.6,2.6]],TRIM,0,8,1);B.turn(Z,0,0,[[3.6,2.5],[2,3.6],[.2,5.4],[.05,7]],'#c23b22',3,8,1)}
{const F=Fr(...P(747,653),-PI/2);longHouse(F,72,17,9.4,6.6,'#6d5347');for(const s of[-26,0,26]){const E=F.clone().multiply(Fr(s,9.5));B.box(E,0,0,0,12,10.4,4,'#f7f1e2',6);B.gable(E,0,10.4,-3,13.4,6,12,'#f7f1e2',6,'#6d5347',3)}for(const y of[.2,5]){B.box(F,0,y+3.9,12.4,70,.3,4.4,TRIM);for(let i=-11;i<=11;i++)B.box(F,i*3.15,y,14.3,.24,4,.24,TRIM);B.box(F,0,y+1.1,14.3,70,.1,.1,TRIM);string(F,[-35,y+3.8,14.6],[35,y+3.8,14.6],1.5,.5)}}
{const F=Fr(...P(393,684),-.35);longHouse(F,28,12,4.4,4.4,'#8b6b45')}

/* ---------- the lake ---------- */
const shore=[];{const p=(x,y)=>shore.push(P(x,y)),a0=Math.asin(17.5/26.7);for(let i=0;i<=16;i++){const a=-PI+a0+(PI-2*a0)*i/16;p(547.3+37.5*Math.cos(a),387+26.7*Math.sin(a))}for(let i=0;i<=14;i++){const a=-PI/2+PI*i/14;p(674+17.5*Math.cos(a),387+17.5*Math.sin(a))}for(let i=0;i<=16;i++){const a=a0+(PI-2*a0)*i/16;p(547.3+37.5*Math.cos(a),387+26.7*Math.sin(a))}for(let i=0;i<=14;i++){const a=PI/2+PI*i/14;p(418.2+17.5*Math.cos(a),387+17.5*Math.sin(a))}}
const outline=pts=>{const s=new T.Shape();pts.forEach(([x,z],i)=>i?s.lineTo(x,-z):s.moveTo(x,-z));s.closePath();return s};
const flat=(BT,sh,y,c,k)=>{const g=new T.ShapeGeometry(sh),p=g.attributes.position.array,i=g.index.array;for(let j=0;j<i.length;j+=3)BT.tri(I,...[0,1,2].map(q=>[p[i[j+q]*3],y,-p[i[j+q]*3+1]]),c,k,[0,1,0])};
{const n=shore.length,off=(i,d)=>{const a=shore[(i+n-1)%n],b=shore[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return[shore[i][0]+(b[1]-a[1])/l*d,shore[i][1]-(b[0]-a[0])/l*d]};
 for(let i=0;i<n;i++){const j=(i+1)%n,a=shore[i],b=shore[j],c=off(j,.8),d=off(i,.8);if(Math.hypot(a[0]-b[0],a[1]-b[1])<.01)continue;K.quad(I,[a[0],.22,a[1]],[b[0],.22,b[1]],[c[0],.22,c[1]],[d[0],.22,d[1]],'#cfc6b2',0,[0,1,0]);K.quad(I,[a[0],-1.2,a[1]],[b[0],-1.2,b[1]],[b[0],.22,b[1]],[a[0],.22,a[1]],'#a59b86',5);K.quad(I,[d[0],0,d[1]],[c[0],0,c[1]],[c[0],.22,c[1]],[d[0],.22,d[1]],'#b9ae98',0)}
 /* ground: gravel inside the grounds with a hole for the lake, lawns laid on top */
 const S0=new T.Shape();[[-330,-300],[460,-300],[460,170],[-330,170]].forEach(([x,z],i)=>i?S0.lineTo(x,-z):S0.moveTo(x,-z));S0.closePath();S0.holes.push(new T.Path(shore.map(([x,z])=>new T.Vector2(x,-z))));flat(G,S0,0,SAND,8);
 const S1=new T.Shape();S1.absarc(0,0,3400,0,PI*2);S1.holes.push(new T.Path([[-330,-300],[460,-300],[460,170],[-330,170]].map(([x,z])=>new T.Vector2(x,-z))));flat(G,S1,-.02,'#5b7036',9);
 for(const l of LAWNS){flat(G,outline(l),.09,GRASS,7);for(let i=0;i<l.length;i++){const a=l[i],b=l[(i+1)%l.length];G.quad(I,[a[0],0,a[1]],[b[0],0,b[1]],[b[0],.09,b[1]],[a[0],.09,a[1]],'#b8a67e',0);}}
 /* land outside the fence that the plan leaves blank */
 for(const q of[[[-330,-300],[-20,-300],[-20,-160],[-150,-153],[-151,-52],[-229,-52],[-229,-20],[-330,-20]],[[298,-300],[460,-300],[460,-72],[185,-142],[190,-160],[298,-190]],[[-330,40],[-222,38],[-205,75],[70,170],[-330,170]],[[70,170],[86,130],[156,130],[156,44],[460,95],[460,170]]])flat(G,outline(q),.05,'#5a7035',9)}
/* flower beds */
const BEDS=[];{const beds=[[718,560,9],[610,590,8],[930,490,8],[1090,490,8],[500,700,16],[500,880,16],[700,660,7],[700,930,7],[1268,130,10],[1466,1120,14],[950,560,9],[1070,560,9],[1200,440,16],[820,430,15]],q=new T.IcosahedronGeometry(1,0).attributes.position.array;for(const[x,y,r]of beds){const[X,Z]=Q(x,y),c=pick([['#c4302b','#e2574c'],['#d84a6b','#f3a9b8'],['#e2a72e','#f4d267'],['#8a4fa0','#c89ad4']]);BEDS.push([X,Z,r*.34]);for(let i=0;i<r*26;i++){const a=rr(0,6.3),d=Math.sqrt(R())*r*.34,s=rr(.07,.15),t=tint(pick(c),rr(.8,1.15));for(let j=0;j<q.length;j+=9)B.tri(I,...[0,3,6].map(k=>[X+Math.cos(a)*d+q[j+k]*s,.42+.12*Math.sin(i)+q[j+k+1]*s*.8,Z+Math.sin(a)*d*.7+q[j+k+2]*s]),t,0)}}}

/* white bridges */
const BR=[P(509,387)[0],P(586,387)[0]],deck=z=>{const t=z/17.5;return Math.abs(t)<1?.15+2.6*(1-t*t):0};
for(const X of BR){const F=Fr(X,LAKE_Z),n=22,yi=z=>Math.abs(z)<12.4?-.6+2.3*Math.sqrt(1-(z/12.4)**2):-.6;for(let i=0;i<n;i++){const z0=-17.5+35*i/n,z1=-17.5+35*(i+1)/n,a=deck(z0)+.02,b=deck(z1)+.02;B.quad(F,[-3.4,a,z0],[-3.4,b,z1],[3.4,b,z1],[3.4,a,z0],SAND,8);B.quad(F,[-3.4,yi(z0),z0],[3.4,yi(z0),z0],[3.4,yi(z1),z1],[-3.4,yi(z1),z1],BASE,1);
  for(const s of[-1,1]){const x=s*3.7;B.quad(F,[x+s*.3,yi(z0),z0],[x+s*.3,yi(z1),z1],[x+s*.3,b+1,z1],[x+s*.3,a+1,z0],WHITE,1);B.quad(F,[x-s*.3,a,z0],[x-s*.3,b,z1],[x-s*.3,b+1,z1],[x-s*.3,a+1,z0],WHITE,1);B.beam(F,[x,a+1.05,z0],[x,b+1.05,z1],.38,TRIM);bulb(F,x+s*.45,a+.9,z0,.5,1);bulb(F,x+s*.45,(a+b)/2+.9,(z0+z1)/2,.5,1);if(Math.abs(z0)<12.4)bulb(F,x+s*.45,yi(z0)+.1,z0,.45,1)}}
 for(const s of[-1,1])for(const z of[-17.5,17.5]){const x=s*3.7;B.box(F,x,-.6,z,1.15,2.5,1.15,WHITE,1);B.box(F,x,1.9,z,1.45,.22,1.45,TRIM);B.turn(F,x,z,[[.3,2.1],[.2,2.3],[.42,2.65],[.42,2.95],[.2,3.25],[.03,3.35]],TRIM,0,14)}
 for(const s of[-1,1])for(const z of[-12.8,12.8]){const x=s*4;B.box(F,x,-1,z,2.2,deck(z)+3.4,2.2,WHITE,1);B.box(F,x,deck(z)+2.3,z,2.7,.35,2.7,TRIM);B.turn(F,x,z,[[.4,deck(z)+2.6],[.14,deck(z)+3.2],[.1,deck(z)+6]],TRIM,0,8);for(const q of[-.9,.9])B.beam(F,[x-q,deck(z)+5.3,z],[x,deck(z)+5.3,z],.07,TRIM);for(const[q,y]of[[-.9,5.6],[.9,5.6],[0,6.3]]){globe(F,x+q,deck(z)+y,z,.27);bulb(F,x+q,deck(z)+y,z,1.6)}}}
/* temple on its island, planted island, and the boats */
{const F=Fr(...P(547.3,387));B.turn(F,0,0,[[7.4,-1],[7.2,.35],[0,.36]],'#cfc6b2',0,28);B.turn(F,0,0,[[3.4,.3],[3.4,.8],[0,.8]],TRIM,0,20);for(let i=0;i<10;i++){const a=i*PI/5;B.col(F,Math.sin(a)*2.7,.8,Math.cos(a)*2.7,.22,3.7)}B.turn(F,0,0,[[1.6,.8],[1.6,4.5]],GLASS,2,12);B.turn(F,0,0,[[3.3,4.4],[3.4,5],[3.1,5.1],[2.9,5.6],[2.1,6.8],[1,7.5],[.4,7.7],[.35,8.4],[.1,8.8],[.04,9.8]],TRIM,0,22);for(let i=0;i<24;i++){const a=i/24*PI*2;bulb(F,Math.sin(a)*3.5,5,Math.cos(a)*3.5,.55)}
 const E=P(669,387),e=[];for(let i=0;i<24;i++){const a=i/24*PI*2;e.push([E[0]+Math.cos(a)*9.3,E[1]+Math.sin(a)*6.2])}flat(K,outline(e),.25,GRASS,7);e.forEach((a,i)=>{const b=e[(i+1)%24];K.quad(I,[a[0],-1,a[1]],[b[0],-1,b[1]],[b[0],.25,b[1]],[a[0],.25,a[1]],'#8d8469',5)})}

/* ---------- the water chute ---------- */
const CZ=LAKE_Z,track=x=>x<CH0?CHT:x>CH1?.05:lerp(CHT,.05,ease(clamp((x-CH0)/(CH1-CH0),0,1))*.25+.75*(x-CH0)/(CH1-CH0));
{const F=Fr(0,CZ),n=26;for(let i=0;i<n;i++){const a=CH0+(CH1-CH0)*i/n,b=CH0+(CH1-CH0)*(i+1)/n,y0=track(a)-.35,y1=track(b)-.35;B.quad(F,[a,y0,4],[b,y1,4],[b,y1,-4],[a,y0,-4],'#9a7c57',4);for(const z of[-2.9,-1.1,1.1,2.9])B.beam(F,[a,y0+.2,z],[b,y1+.2,z],.11,DARK);for(const s of[-1,1]){B.beam(F,[a,y0+.5,s*4.1],[b,y1+.5,s*4.1],.3,'#8a6a48',4);B.beam(F,[a,y0+1.35,s*4.1],[b,y1+1.35,s*4.1],.09,TRIM);B.box(F,a,y0,s*4.1,.14,1.4,.14,TRIM);bulb(F,a,y0+1.6,s*4.1,.5,i%3)}}
 /* trestle */
 for(let x=CH0-9;x<CH1-6;x+=4.4){const y=track(x)-.6;for(const z of[-3.6,0,3.6])B.beam(F,[x,-.5,z*1.12],[x,y,z],.17,WOOD,4);for(let q=0;q<y-2;q+=4.6){B.beam(F,[x,q,-4],[x,Math.min(y,q+4.4),4],.1,WOOD,4);B.beam(F,[x,q,4],[x,Math.min(y,q+4.4),-4],.1,WOOD,4);B.beam(F,[x,q,-4],[x,q,4],.12,WOOD,4)}if(x+4.4<CH1-6)for(const z of[-3.9,3.9]){const y2=track(x+4.4)-.6;for(let q=0;q<y2-2;q+=4.6)B.beam(F,[x,q,z],[x+4.4,Math.min(y2,q+4.4),z],.09,WOOD,4)}}
 B.box(F,-145.5,CHT-.7,0,12,.4,10,'#9a7c57',4);for(const s of[-1,1]){B.beam(F,[-151,CHT+.9,s*5],[-139.6,CHT+.9,s*5],.08,TRIM);for(let x=-151;x<-139;x+=1.9)B.box(F,x,CHT-.3,s*5,.12,1.2,.12,TRIM)}
 B.box(F,-148,CHT-.3,0,4.6,5.2,5,'#5c4a38',4);B.turn(F,-148,0,[[4.6,CHT+4.8],[.1,CHT+7.6]],'#4e4038',3,4,1);flag(F,-148,CHT+7.4,0,5,FC[0]);B.box(F,-145.6,CHT-.2,0,.1,3,3,DARK,4);
 for(let i=0;i<5;i++){const x=lerp(CH0,CH1+2,i/4),y=track(x);for(const s of[-1,1]){B.turn(F,x,s*4.9,[[.11,Math.max(0,y-3)],[.08,y+4.4]],DARK,0,6);globe(F,x,y+4.8,s*4.9,.42);bulb(F,x,y+4.8,s*4.9,1.9);if(i<4){const x2=lerp(CH0,CH1+2,(i+1)/4),y2=track(x2);string(F,[x,y+4.3,s*4.9],[x2,y2+4.3,s*4.9],1.2,.5,2);pennants(F,[x,y+4.2,s*4.9],[x2,y2+4.2,s*4.9])}}}
 /* splash guides and landing stage */
 for(const s of[-1,1]){B.beam(F,[-97,.15,s*5],[-84,.15,s*8.6],.45,'#9a7c57',4);B.beam(F,[-84,.15,s*8.6],[-71,.15,s*10.6],.45,'#9a7c57',4)}
 const Z=Fr(-128,CZ-11);B.turn(Z,0,0,[[3.4,0],[3.4,3]],TRIM,0,8,1);B.turn(Z,0,0,[[4.6,2.9],[1.2,5.6],[1.2,6.4],[.05,7.6]],'#7b6250',3,8,1);
 /* wind engine beside it */
 const W=Fr(-106,CZ-24),h=14;for(const[a,b]of[[-1,-1],[1,-1],[1,1],[-1,1]])B.beam(W,[a*1.7,0,b*1.7],[a*.3,h,b*.3],.08,'#6f7a80');for(let q=1;q<6;q++){const y=q*2.3,r=lerp(1.7,.3,y/h);for(const[a,b,c,d]of[[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]]){B.beam(W,[a*r,y,b*r],[c*r,y,d*r],.05,'#6f7a80');const r2=lerp(1.7,.3,(y-2.3)/h);B.beam(W,[a*r2,y-2.3,b*r2],[c*r,y,d*r],.04,'#6f7a80')}}}
function pennants(F,a,b,n){const l=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);n=n||Math.round(l/1.1);const pt=t=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)-l*.05*4*t*(1-t),lerp(a[2],b[2],t)];for(let i=0;i<n;i++){const p=pt(i/n),q=pt((i+.62)/n),m=pt((i+.31)/n);B.tri(F,p,q,[m[0],m[1]-.75,m[2]],pick(FC),0);B.beam(F,p,pt((i+1)/n),.018,'#e9e2cd')}}

/* ---------- bandstand: a bell roof and four clocks ---------- */
{const[X,Z]=P(676,546.7),F=Fr(X,Z);K.turn(F,0,0,[[6.6,0],[6.5,1.3],[0,1.3]],'#d9cfba',1,8,1);for(let i=0;i<8;i++){const a=(i+.5)*PI/4,x=Math.sin(a)*6,z=Math.cos(a)*6,b=a+PI/4;K.turn(F,x,z,[[.2,1.3],[.16,5.6]],TRIM,0,8);K.beam(F,[x,2.3,z],[Math.sin(b)*6,2.3,Math.cos(b)*6],.07,TRIM);for(let j=1;j<8;j++)K.beam(F,[lerp(x,Math.sin(b)*6,j/8),1.4,lerp(z,Math.cos(b)*6,j/8)],[lerp(x,Math.sin(b)*6,j/8),2.3,lerp(z,Math.cos(b)*6,j/8)],.03,TRIM);K.beam(F,[x,4.6,z],[lerp(x,Math.sin(b)*6,.2),5.5,lerp(z,Math.cos(b)*6,.2)],.07,TRIM);string(F,[Math.sin(a)*8,5.6,Math.cos(a)*8],[Math.sin(b)*8,5.6,Math.cos(b)*8],.9,.55);string(F,[Math.sin(a)*7.8,5.8,Math.cos(a)*7.8],[Math.sin(a)*2.1,9.6,Math.cos(a)*2.1],.9,.5)}
 K.turn(F,0,0,[[8.1,5.3],[8.1,5.8],[6.6,6.3],[4.6,7.2],[3.1,8.4],[2.2,9.7],[2.1,10]],'#8b9190',3,8,1);K.turn(F,0,0,[[7.6,5.4],[0,5.7]],'#efe6d2',0,8,1);K.box(F,0,10,0,2.9,2.7,2.9,TRIM);K.turn(F,0,0,[[2.2,12.7],[2.1,13],[1.3,13.9],[.25,14.6],[.05,16.6]],LEAD,3,12);
 for(let i=0;i<4;i++){const E=F.clone().multiply(Fr(Math.sin(i*PI/2)*1.47,Math.cos(i*PI/2)*1.47,i*PI/2)),c=[];for(let j=0;j<20;j++){const a=j/20*PI*2,b=(j+1)/20*PI*2;K.tri(E,[0,11.35,.02],[Math.cos(a)*1.05,11.35+Math.sin(a)*1.05,.02],[Math.cos(b)*1.05,11.35+Math.sin(b)*1.05,.02],'#fffdf4',10,[0,0,1])}for(let j=0;j<12;j++){const a=j*PI/6;K.beam(E,[Math.cos(a)*.78,11.35+Math.sin(a)*.78,.05],[Math.cos(a)*.98,11.35+Math.sin(a)*.98,.05],.035,DARK)}K.beam(E,[0,11.35,.07],[.18,11.9,.07],.05,DARK);K.beam(E,[0,11.35,.07],[-.1,10.55,.07],.035,DARK)}
 /* ring of lawn quarters round it, flags and strings of bulbs */
 for(let i=0;i<4;i++){const a0=i*PI/2+.17,a1=(i+1)*PI/2-.17,p=[];for(let j=0;j<=10;j++){const a=lerp(a0,a1,j/10);p.push([X+Math.cos(a)*21,Z+Math.sin(a)*21])}for(let j=10;j>=0;j--){const a=lerp(a0,a1,j/10);p.push([X+Math.cos(a)*19.4,Z+Math.sin(a)*19.4])}flat(G,outline(p),.1,GRASS,7)}
 for(let i=0;i<12;i++){const a=(i+.5)*PI/6,x=Math.sin(a)*32,z=Math.cos(a)*32,b=a+PI/6;B.turn(F,x,z,[[.13,0],[.08,8.4]],TRIM,0,6);flag(F,x,6.6,z,3,FC[i%5]);pennants(F,[x,8,z],[Math.sin(b)*32,8,Math.cos(b)*32]);if(i%2)pennants(F,[x,8.1,z],[Math.sin(a)*2.4,12.5,Math.cos(a)*2.4]);string(F,[x,8,z],[Math.sin(b)*32,8,Math.cos(b)*32],1.3,.5,2)}}

/* ---------- side shows ---------- */
{const F=Fr(134,-214);B.turn(F,0,0,[[3.7,0],[3.4,3],[2.35,11.4]],'#b98a52',5,20);B.turn(F,0,0,[[3.3,10.9],[3.3,12.3],[3.05,12.3]],'#b98a52',5,20);B.turn(F,0,0,[[2.3,11.4],[2.2,14.8],[2.5,14.9],[2.5,15.2]],TRIM,0,20);for(let i=0;i<8;i++){const a=i*PI/4;B.box(F.clone().multiply(Fr(0,0,a)),0,12.2,2.26,.8,1.9,.06,GLASS,2)}B.turn(F,0,0,[[2.55,15.1],[2.35,16],[1.7,17],[1,17.6],[1,18.4],[.9,18.8],[.05,19]],DOME,3,20);flag(F,0,18.8,0,4.4,'#27528c');
 /* slide: twice round the tower */
 for(let i=0;i<54;i++){const t=i/54,u=(i+1)/54,a=t*PI*3.9,b=u*PI*3.9,y=q=>lerp(11.6,.9,q),r=q=>lerp(2.5,3.6,q),p=(q,an,o,dy)=>[Math.sin(an)*(r(q)+o),y(q)+dy,Math.cos(an)*(r(q)+o)];B.quad(F,p(t,a,0,0),p(t,a,1.25,0),p(u,b,1.25,0),p(u,b,0,0),'#8fa0ad',0);B.quad(F,p(t,a,1.25,-.25),p(t,a,1.25,.55),p(u,b,1.25,.55),p(u,b,1.25,-.25),'#7387a0',0);bulb(F,...p(t,a,1.35,.7),.55,i%3)}
 B.box(F,0,6,3.05,3,2.2,.16,'#efe3c4');B.box(F,0,6.2,3.13,2.6,.3,.06,DARK);B.box(F,0,6.9,3.13,2.2,.3,.06,DARK);B.box(F,0,7.5,3.13,2.5,.3,.06,DARK);for(let i=0;i<40;i++){const a=i/40*PI*2;B.box(F.clone().multiply(Fr(Math.sin(a)*7,Math.cos(a)*7,a)),0,0,0,.5,1.1,.06,TRIM)}
 /* the switchback */
 const a=P(705,214),b=P(944,163),l=Math.hypot(b[0]-a[0],b[1]-a[1]),M=Fr(a[0],a[1],Math.atan2(b[0]-a[0],b[1]-a[1])),yy=z=>4+7.6*Math.pow(1-z/l,.8)*(.5+.5*Math.cos(z/l*PI*9))+1.4*(1-z/l);for(let z=0;z<l;z+=2.4){const z2=Math.min(l,z+2.4);for(const x of[-3.4,3.4]){for(const q of[-.7,.7])B.beam(M,[x+q,yy(z),z],[x+q,yy(z2),z2],.09,TRIM);B.box(M,x,yy(z)-.3,z,2.4,.14,1.6,'#9a7c57',4);for(const q of[-1,1])B.beam(M,[x+q*1.4,0,z],[x+q*.9,yy(z)-.3,z],.09,TRIM);B.beam(M,[x-1.3,0,z],[x+1,yy(z)-.4,z],.06,TRIM);bulb(M,x+1.1,yy(z)+.3,z,.55,2)}}
 booth.M=M;booth.y=yy;booth.l=l;
 /* booths */
 const row=(p,q,n,r,sk)=>{for(let i=0;i<n;i++){const t=(i+.5)/n,x=lerp(p[0],q[0],t),z=lerp(p[1],q[1],t);if(sk&&sk(x))continue;const E=Fr(x,z,r),w=Math.hypot(q[0]-p[0],q[1]-p[1])/n-.8,c=pick(['#c23b22','#2c6e49','#27528c','#d9992b']);B.box(E,0,0,0,w,3.4,5.4,'#efe3c4',1);B.box(E,0,3.4,2.8,w,1.5,.2,c);B.gable(E.clone().multiply(Fr(0,0,PI/2)),0,3.4,0,5.8,2,w,'#efe3c4',0,c,0);for(let j=0;j<6;j++){const u=w/6;B.quad(E,[-w/2+j*u,3.3,2.8],[-w/2+(j+1)*u,3.3,2.8],[-w/2+(j+1)*u,2.5,4.4],[-w/2+j*u,2.5,4.4],j%2?c:TRIM,0)}B.box(E,0,.9,2.75,w*.8,1.5,.1,DARK);string(E,[-w/2,4.9,3],[w/2,4.9,3],.8,.6,i%3)}};
 row(P(772,226),P(942,190),13,-.2,x=>x>166&&x<186);row(P(806,293),P(944,266),11,PI-.2);
 const E=Fr(176,-206,-.2);B.box(E,0,0,0,15,5,8,WHITE,1);bays(E.clone().multiply(Fr(0,4)),15,5,3,{sill:.24,hh:.5});cornice(E.clone().multiply(Fr(0,4)),15,5);B.gable(E,0,5.4,0,15.6,2.6,8.4,TRIM,1,ROOF,3)}
function booth(){}
