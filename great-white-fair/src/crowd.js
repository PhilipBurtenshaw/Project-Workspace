/* ---------- the crowd: eight sculpted figures who walk, stroll, stand and sit ---------- */
const POSE=`vec3 rx(vec3 p,vec3 c,float a){p-=c;float s=sin(a),k=cos(a);return vec3(p.x,p.y*k-p.z*s,p.y*s+p.z*k)+c;}
vec3 pose(vec3 p,float b,float ph,float m,float k){float s=sin(ph),c=cos(ph),y0=p.y;
 if(m>1.5){ /* sitting */
  if(b>.5&&b<2.5){float w=1.-smoothstep(.44*k,.56*k,p.y);p=mix(p,rx(p,vec3(p.x,.5*k,0.),1.35),w);p=mix(p,rx(p,vec3(p.x,.92*k,0.),-1.42),1.-smoothstep(.8*k,.98*k,y0));}
  else if(b>4.5){float d=max(0.,1.03*k-p.y),t=min(d,.5*k);p.z+=t*.86;p.y=1.03*k-t*.3-max(0.,d-.5*k)*.85;}
  p.y-=.45*k;return p;}
 if(b>.5&&b<2.5){float g=b<1.5?1.:-1.;p=mix(p,rx(p,vec3(p.x,.5*k,0.),max(0.,c*g)*.8*m),1.-smoothstep(.43*k,.57*k,p.y));p=mix(p,rx(p,vec3(p.x,.92*k,0.),-s*g*.46*m),1.-smoothstep(.74*k,.95*k,y0));}
 else if(b>2.5&&b<4.5){float g=b<3.5?-1.:1.;p=mix(p,rx(p,vec3(p.x,1.34*k,0.),-s*g*.36*m),1.-smoothstep(1.2*k,1.36*k,p.y));}
 else if(b>4.5){float f=max(0.,1.-p.y/(1.03*k));p.z+=f*(.11*s*sin(p.x*7.)+.05*abs(s))*m;p.x+=f*.035*s*m;}
 p.y+=abs(c)*.024*m;p.x+=s*.012*m;return p;}`;
const pplM=depth=>new T.ShaderMaterial({side:T.DoubleSide,uniforms:U,defines:{...D},vertexShader:LIBV+V3+POSE+`attribute vec4 iP,iQ,iA,iB,acol;attribute vec2 ax;varying vec3 vC;varying float vA2;void main(){vec3 q=pose(position,ax.x*255.,iQ.y,iQ.z,iQ.w);float s=sin(iP.w),c=cos(iP.w);q*=iQ.x*(1.-uW);vP=iP.xyz+vec3(q.x*c+q.z*s,q.y,-q.x*s+q.z*c);vN=vec3(normal.x*c+normal.z*s,normal.y,-normal.x*s+normal.z*c);float k=acol.a*255.;vC=k<.5?acol.rgb*acol.rgb:k<1.5?iA.rgb:iB.rgb;vA2=ax.y;vec4 m=viewMatrix*vec4(vP,1.);vZ=-m.z;gl_Position=projectionMatrix*m;}`,
 fragmentShader:LIB+V3+`varying vec3 vC;varying float vA2;void main(){${depth?'gl_FragColor=vec4(1.);':`vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<-.2)N=-N;float fz=ns(vP.xy*38.+vP.z*21.)*.5+ns(vP.zy*90.)*.5;vec3 c=lit(vC*mix(.25,1.,vA2)*(.86+.28*fz),vP,N,N,.025,12.);c+=vC*amb(vP,N)*pow(1.-max(dot(N,V),0.),3.)*.35;float cl=1.-smoothstep(2.,6.5,distance(uEye,vP));c+=vC*cl*(.3+.7*max(dot(N,V),0.))*(uIn>.5?.055:.09)*mix(vec3(1.,.95,.88),vec3(1.,.8,.55),uN);gl_FragColor=vec4(haze(c,vP),vZ);`}}`});
const TY=['lady0','lady1','lady2','man0','man1','man2','girl','boy'],CLOTH=[
 [['#2d3550','#4a3a35','#39443a','#5b2f35','#6d6a62','#1f2126','#8a7a63'],['#f6f0e2','#f1e7d2','#e7d9df','#dfe6ea']],
 [['#f3ead6','#e8d9d2','#d8e0e6','#e9e2c0','#d5c4d6'],['#f5eee0','#efe3cf','#e9dfe0','#dfe7e2']],
 [['#2b2f45','#40302d','#2f3d35','#54283a','#45484f','#6b5a48'],['#f3ead6']],
 [['#22242b','#2b2b30','#33302d','#2a3038'],['#22242b']],
 [['#39404f','#5a5348','#7b6f5c','#c9bfa6','#33383f'],['#e6dcc4','#cfc5ae','#8d8371','#55585e']],
 [['#4b4238','#3d4038','#564c42','#373b45'],['#3a3530','#46413a','#2e3036']],
 [['#b45f6a','#6d8fae','#e8d9c0','#8fa27a'],['#f7f1e4','#f3e3dc','#e4ebf0']],
 [['#2c3550','#4b4540','#3d4a40'],['#2c3550']]];
const crowdSys=(data,NM)=>{const dec=(s,C)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<u.length;i++)u[i]=b.charCodeAt(i);return new C(u.buffer)};
 const M=pplM(),Mz=pplM(1),sets=TY.map(k=>data[k].map(d=>{const g=new T.InstancedBufferGeometry(),p=dec(d.p,Int16Array),f=new Float32Array(p.length);for(let i=0;i<p.length;i++)f[i]=p[i]/8000;const c=dec(d.c,Uint8Array);
  g.setAttribute('position',new T.BufferAttribute(f,3));g.setAttribute('normal',new T.BufferAttribute(dec(d.r,Int8Array),3,true));g.setAttribute('acol',new T.BufferAttribute(c,4,true));g.setAttribute('ax',new T.BufferAttribute(dec(d.x,Uint8Array),2,true));g.setIndex(new T.BufferAttribute(dec(d.i,Uint16Array),1));
  for(const n of['iP','iQ','iA','iB'])g.setAttribute(n,new T.InstancedBufferAttribute(new Float32Array(NM*4),4).setUsage(T.DynamicDrawUsage));g.instanceCount=0;const m=new T.Mesh(g,M);m.frustumCulled=false;m.userData={depth:Mz,dyn:1};m.layers.enable(2);scene.add(m);return m}));
 const cnt=sets.map(()=>[0,0]);
 return{sets,M,Mz,begin(){for(const c of cnt)c[0]=c[1]=0},
  add(t,x,y,z,a,s,ph,m,A,B,far){const l=far?1:0,g=sets[t][l].geometry,i=cnt[t][l]++;if(i>=NM)return;const o=i*4,at=g.attributes;const P=at.iP.array,Q=at.iQ.array,c=at.iA.array,d=at.iB.array;P[o]=x;P[o+1]=y;P[o+2]=z;P[o+3]=a;Q[o]=s;Q[o+1]=ph;Q[o+2]=m;Q[o+3]=t>5?.62:1;c[o]=A.r;c[o+1]=A.g;c[o+2]=A.b;d[o]=B.r;d[o+1]=B.g;d[o+2]=B.b},
  end(){sets.forEach((s,t)=>s.forEach((m,l)=>{const n=Math.min(NM,cnt[t][l]);m.geometry.instanceCount=n;m.visible=n>0;for(const k of['iP','iQ','iA','iB'])m.geometry.attributes[k].needsUpdate=n>0}))}}};
