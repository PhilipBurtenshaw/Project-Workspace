/* ---------- the crowd of 1907: nineteen people on a real skeleton, in clothes of the time ---------- */
const CLOTH=[
 [['#2d3550','#4a3a35','#39443a','#5b2f35','#6d6a62','#26282e','#8a7a63'],['#f6f0e2','#f1e7d2','#e7d9df','#dfe6ea']],
 [['#f3ead6','#e8d9d2','#d8e0e6','#e9e2c0','#d5c4d6'],['#f5eee0','#efe3cf','#e9dfe0','#dfe7e2']],
 [['#2b2f45','#40302d','#2f3d35','#54283a','#45484f','#6b5a48'],['#f3ead6']],
 [['#22242b','#2b2b30','#33302d','#2a3038'],['#22242b']],
 [['#39404f','#5a5348','#7b6f5c','#c9bfa6','#33383f'],['#e6dcc4','#cfc5ae','#8d8371','#55585e']],
 [['#4b4238','#3d4038','#564c42','#373b45'],['#3a3530','#46413a','#2e3036']],
 [['#b45f6a','#6d8fae','#e8d9c0','#8fa27a'],['#f7f1e4','#f3e3dc','#e4ebf0']],
 [['#2c3550','#4b4540','#3d4a40'],['#2c3550']]];
/* the eight kinds of visitor each come in more than one outfit. h is a number from 0 to 1 that stays with the person */
const OUTFIT=[h=>h<.45?0:h<.82?8:11,h=>h<.62?1:11,h=>h<.7?2:0,h=>h<.2?9:3,h=>h<.3?10:4,()=>5,()=>6,()=>7];
const HE=['behind','pocket','stand','folded','lapel','behind','pocket'],SHE=['clasp','stand','clasp'],KID=['stand','clasp','stand','look'],STANCE=[SHE,['psol'],['clasp'],HE,HE,HE,KID,KID,SHE,['cane'],HE,SHE,['behind','stand'],['cornet'],['clasp'],['tray'],['lapel','stand'],['folded','pocket'],SHE];
const LADY=new Set([0,1,2,8,11,14,15,18]),HELD=new Set([1,9,15]),uBeat={value:0};
const FOLK=(nw,smooth)=>`attribute vec4 iP,iQ,iA,iB,iR,bn,bw;uniform highp sampler2D tB,tC;uniform float uB;varying vec3 vC,vO;varying float vA2;
vec4 k0,k1,k2;void bone(float b,float r,float w){int R=int(r+.5);ivec2 u=ivec2(int(b+.5)*3+(R>>11)*69,R&2047);k0+=texelFetch(tB,u,0)*w;k1+=texelFetch(tB,u+ivec2(1,0),0)*w;k2+=texelFetch(tB,u+ivec2(2,0),0)*w;}
void row(float r,float w){${nw===1?'bone(bn.x,r,w);':nw===2?'float s=bw.x+bw.y;bone(bn.x,r,w*bw.x/s);bone(bn.y,r,w*bw.y/s);':'bone(bn.x,r,w*bw.x);bone(bn.y,r,w*bw.y);bone(bn.z,r,w*max(0.,1.-bw.x-bw.y));'}}
void act(float s,float n,float f,float w){float a=floor(f),k=f-a;${smooth?'row(iB.w+s+mod(a,n),w*(1.-k));row(iB.w+s+mod(a+1.,n),w*k);':'row(iB.w+s+mod(floor(f+.5),n),w);'}}
vec3 pick4(vec3 a,vec3 b,vec3 c,vec3 d,float h){return h<.25?a:h<.5?b:h<.75?c:d;}
vec3 folk(){k0=k1=k2=vec4(0.);float m=iQ.z;if(m<.98)act(iR.x,iR.y,mod(iR.z+(iR.y>20.?uB:uT*(iR.y>11.?4.5:2.1)),iR.y),1.-m);if(m>.02)act(iR.w,16.,mod(iQ.y,16.),m);
 vec4 q=vec4(position,1.);vec3 p=vec3(dot(k0,q),dot(k1,q),dot(k2,q));if(iQ.w>.5)p.y=mix(max(p.y,.462),p.y,smoothstep(.26,.36,p.z));return p*iQ.x*(1.-uW);}`;
/* what each part is dyed: a fixed colour, the person's own two colours, or hair, skin, ties and flowers that vary from one to the next */
const FOLKC=`{float k=bn.w,h=iA.w,g=fract(h*17.31);vec3 t=texelFetch(tC,ivec2(int(bw.w*255.+.5),0),0).rgb*1.2;
 vC=k<.5?pow(t,vec3(2.2)):t*(k<1.5?iA.rgb:k<2.5?iB.rgb:k<3.5?(g<.34?vec3(.040,.022,.013):g<.62?vec3(.075,.038,.018):g<.76?vec3(.016,.012,.010):g<.88?vec3(.17,.095,.038):vec3(.15,.052,.020)):k<4.5?mix(vec3(.72,.44,.31),vec3(.55,.31,.21),g*g)*vec3(1.,.97+.06*fract(h*7.7),1.):k<5.5?pick4(vec3(.12,.014,.022),vec3(.02,.03,.075),vec3(.018,.05,.032),vec3(.05,.035,.022),fract(h*5.3)):k<6.5?pick4(vec3(.46,.12,.15),vec3(.62,.40,.36),vec3(.16,.20,.38),vec3(.50,.36,.12),fract(h*3.9)):vec3(.42,.39,.35));vA2=bw.z;vO=position;}`;
/* brass and silver pick up the sky. Wood, skin and cloth do not */
const GEARF=`varying vec3 vC,vO;varying float vA2;void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);if(!gl_FrontFacing)N=-N;float hi=max(vC.r,max(vC.g,vC.b)),lo=min(vC.r,min(vC.g,vC.b)),br=step(.16,vC.r-vC.b)*step(.10,vC.g)*step(vC.b,.12),si=step(hi-lo,.03)*step(.45,hi)*step(hi,.66),m=max(br,si);
 vec3 c=lit(vC*mix(1.,.3,m),vP,N,N,mix(.05,1.6,m),mix(18.,70.,m));if(m>.5){vec3 R=reflect(-V,N),e=amb(vP,R);if(uIn<.5)e=mix(e,sky(normalize(vec3(R.x,abs(R.y)*.9+.06,R.z)),4.)*.8,smoothstep(-.1,.35,R.y)*.35);e*=mix(.3,2.5,smoothstep(-.25,.75,R.y+.16*sin(R.x*7.+R.z*5.)));c+=e*(vC+.05)*(.8+.9*pow(1.-max(dot(N,V),0.),3.));}gl_FragColor=vec4(haze(c,vP),vZ);}`;
const folkM=(l,depth,X,gear)=>new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...U,...X},defines:{...D},vertexShader:LIBV+V3+FOLK(l===0&&!depth?3:l<2?2:1,l<2)+`void main(){vec3 q=folk();float s=sin(iP.w),c=cos(iP.w);vP=iP.xyz+vec3(q.x*c+q.z*s,q.y,-q.x*s+q.z*c);vec3 n=vec3(dot(k0.xyz,normal),dot(k1.xyz,normal),dot(k2.xyz,normal));vN=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);${depth?'':FOLKC}vec4 m=viewMatrix*vec4(vP,1.);vZ=-m.z;gl_Position=projectionMatrix*m;}`,
 fragmentShader:depth?'void main(){gl_FragColor=vec4(1.);}':LIB+V3+(gear?GEARF:`varying vec3 vC,vO;varying float vA2;void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);if(!gl_FrontFacing&&dot(N,V)<0.)N=-N;float fz=ns(vO.xy*46.+vO.z*23.)*.5+ns(vO.zy*110.)*.5;float a=mix(.22,1.,vA2);vec3 c=lit(vC*a*(.88+.24*fz),vP,N,N,.022,12.);c+=vC*a*amb(vP,N)*pow(1.-max(dot(N,V),0.),3.)*.35;float cl=1.-smoothstep(2.,6.5,distance(uEye,vP));c+=vC*a*cl*(.3+.7*max(dot(N,V),0.))*(uIn>.5?.055:.09)*mix(vec3(1.,.95,.88),vec3(1.,.8,.55),uN);gl_FragColor=vec4(haze(c,vP),vZ);}`)});
const crowdSys=(d,NM)=>{const u=Uint8Array.from(atob(d.data),c=>c.charCodeAt(0)).buffer,NB=d.par.length,F=d.F,W=d.who.length,qs=new Int16Array(u,d.q,(F+Object.values(d.band).reduce((a,q)=>a+q[1],0))*NB*4),BM=d.bandsman,BN=Object.values(d.band).reduce((a,q)=>a+q[1],0),GK=Object.keys(d.gear),ROW=F*W+BN*2,CO=Math.ceil(ROW/2048),tx=new Float32Array(NB*12*CO*2048),at=(r,b)=>((r&2047)*NB*CO+(r>>11)*NB+b)*12,sat=new Set();for(const[s,n]of d.seated)for(let i=0;i<n;i++)sat.add(s+i);
 /* where every bone is, for each person in each frame, kept in one picture the graphics chip can read */
 {const Q=new T.Quaternion(),M=new T.Matrix4(),R=[],O=[];for(let w=0;w<W;w++){const{j,y}=d.who[w];for(let f=0;f<(w===BM?F+BN:F);f++)for(let b=0;b<NB;b++){const k=(f*NB+b)*4;Q.set(qs[k],qs[k+1],qs[k+2],qs[k+3]).normalize();const e=M.makeRotationFromQuaternion(Q).elements,r=R[b]=[e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]],p=d.par[b],J=j[b];
  if(p<0)O[b]=sat.has(f)?[0,.565,-.03]:[J[0],J[1]+y[f],0];else{const q=R[p],v=[J[0]-j[p][0],J[1]-j[p][1],J[2]-j[p][2]];O[b]=[0,1,2].map(i=>O[p][i]+q[i*3]*v[0]+q[i*3+1]*v[1]+q[i*3+2]*v[2])}
  for(let i=0;i<3;i++){const o=at(f<F?w*F+f:F*W+f-F,b)+i*4;tx[o]=r[i*3];tx[o+1]=r[i*3+1];tx[o+2]=r[i*3+2];tx[o+3]=O[b][i]-r[i*3]*J[0]-r[i*3+1]*J[1]-r[i*3+2]*J[2]}}}}
 /* the instruments follow the same frames, each with up to three moving parts */
 GK.forEach(n=>{const g=d.gear[n],[s,c]=d.band[n],m=new Float32Array(u,g.t,c*g.parts*12);for(let f=0;f<c;f++)for(let b=0;b<g.parts;b++)tx.set(m.subarray((f*g.parts+b)*12,(f*g.parts+b+1)*12),at(F*W+BN+s-F+f,b))});
 const pt=new T.DataTexture(tx,NB*3*CO,2048,T.RGBAFormat,T.FloatType);pt.needsUpdate=true;const pa=new Uint8Array(1024);d.pal.forEach((c,i)=>pa.set([c[0]*5,c[1]*5,c[2]*5,255],i*4));const ct=new T.DataTexture(pa,256,1,T.RGBAFormat);ct.needsUpdate=true;const X={tB:{value:pt},tC:{value:ct},uB:uBeat};
 const Ms=[0,1,2].map(l=>folkM(l,0,X)),Zs=[0,1,2].map(l=>folkM(l,1,X)),Mg=folkM(2,0,X,1),Zg=folkM(2,1,X),KS=['iP','iQ','iA','iB','iR'];
 const raw=(w,l)=>{const L=(w<W?d.who[w]:d.gear[GK[w-W]]).lod[l],p=new Int16Array(u,L.p,L.nv*3),f=new Float32Array(p.length);for(let i=0;i<p.length;i++)f[i]=p[i]/12000;return{f,r:new Int8Array(u,L.r,L.nv*3),b:new Uint8Array(u,L.b,L.nv*4),w:new Uint8Array(u,L.w,L.nv*4),i:new Uint16Array(u,L.i,L.ni)}};
 const NMg=12,sets=[...d.who,...GK].map((_,w)=>[0,1,2].map(l=>{const cap=w<W?NM:NMg;const g=new T.InstancedBufferGeometry(),q=raw(w,l);g.setAttribute('position',new T.BufferAttribute(q.f,3));g.setAttribute('normal',new T.BufferAttribute(q.r,3,true));g.setAttribute('bn',new T.BufferAttribute(q.b,4));g.setAttribute('bw',new T.BufferAttribute(q.w,4,true));g.setIndex(new T.BufferAttribute(q.i,1));
  for(const n of KS)g.setAttribute(n,new T.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage));g.instanceCount=0;const m=new T.Mesh(g,w<W?Ms[l]:Mg);m.frustumCulled=false;m.userData={depth:w<W?Zs[l]:Zg,dyn:1};m.layers.enable(2);scene.add(m);return m}));
 const cnt=sets.map(()=>[0,0,0]),fr=x=>x-Math.floor(x);/* the closest people get the full figure: last frame's count of who stood how near sets how far that reaches */
 const near=new Uint16Array(27);let reach=13;
 return{sets,begin(){const cap=QL>1?30:14;let n=0,i=0;for(;i<27&&(n+=near[i])<=cap;i++);reach=i/2;near.fill(0);for(const c of cnt)c[0]=c[1]=c[2]=0},
  /* t kind, place, facing, size, walking phase, 0 standing to 1 walking or 2 sitting, two colours, distance. o can fix the outfit (q) and the pose (po) */
  add(t,x,y,z,a,s,ph,m,A,B,D2,o){const h=fr(s*977.73+A.r*71.3+B.g*37.7),sit=m>1.5;let q=o?.q??OUTFIT[t](h);if(sit&&HELD.has(q))q=LADY.has(q)?11:3;const she=LADY.has(q),g=fr(h*53.7),L=STANCE[q];
   const p=o?.play||(sit?(she||t===6?'sitL':'sitM'):o?.po&&!HELD.has(q)?o.po:!HELD.has(q)&&g<.15?'talk':!HELD.has(q)&&g<.19&&!room?'look':L[Math.floor(fr(h*91.1)*L.length)]);
   const lim=QL>1?13:8,l=D2<lim&&(near[D2*2|0]++,D2<reach||D2<1.5)?0:D2<(QL>1?42:26)?1:2,i=cnt[q][l]++;if(i>=NM)return;const j=i*4,at=sets[q][l].geometry.attributes,P=at.iP.array,Q=at.iQ.array,c=at.iA.array,e=at.iB.array,r=at.iR.array,bd=o?.play?d.band[o.play]:0,S=bd||d.anim[p],w=d.anim[q===1?'walkP':q===9?'walkC':she?'walkL':'walk'][0];
   P[j]=x;P[j+1]=y;P[j+2]=z;P[j+3]=a;Q[j]=s;Q[j+1]=fr(ph/6.2831853*(she?1.45:1.07))*16;Q[j+2]=sit?0:m;Q[j+3]=sit?1:0;c[j]=A.r;c[j+1]=A.g;c[j+2]=A.b;c[j+3]=h;e[j]=B.r;e[j+1]=B.g;e[j+2]=B.b;e[j+3]=bd?F*W-F:q*F;r[j]=S[0];r[j+1]=S[1];r[j+2]=bd?o.off||0:h*S[1]*7;r[j+3]=w;
   if(bd){const G=W+GK.indexOf(o.play),k=cnt[G][l]++;if(k<NMg){const H=sets[G][l].geometry.attributes;for(const n of KS)H[n].array.set(at[n].array.subarray(j,j+4),k*4);H.iB.array[k*4+3]=F*W+BN-F}}},
  end(){sets.forEach((s,t)=>s.forEach((m,l)=>{const n=Math.min(t<W?NM:NMg,cnt[t][l]);m.geometry.instanceCount=n;m.visible=n>0;if(n)for(const k of KS)m.geometry.attributes[k].needsUpdate=true}))},
  /* one figure held still, for the statues */
  still(t){const w=[18,8,6][t]??18,G=raw(w,1),f=d.anim[t===1?'look':'clasp'][0],n=G.f.length/3,p=new Float32Array(n*3),r=new Float32Array(n*3);for(let i=0;i<n;i++){const W3=[G.w[i*4]/255,G.w[i*4+1]/255];W3.push(Math.max(0,1-W3[0]-W3[1]));for(let k=0;k<3;k++){const o=at(w*F+f,G.b[i*4+k]);for(let a=0;a<3;a++){const c=o+a*4;p[i*3+a]+=W3[k]*(tx[c]*G.f[i*3]+tx[c+1]*G.f[i*3+1]+tx[c+2]*G.f[i*3+2]+tx[c+3]);r[i*3+a]+=W3[k]*(tx[c]*G.r[i*3]+tx[c+1]*G.r[i*3+1]+tx[c+2]*G.r[i*3+2])}}}return{p,n:r,ix:G.i}}}};
