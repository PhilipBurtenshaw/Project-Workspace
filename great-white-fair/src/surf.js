/* ---------- the material on everything built. The last number of a colour says what it is made of ---------- */
const surf=(sink,orn)=>new T.ShaderMaterial({side:T.DoubleSide,uniforms:U,defines:{...D,...(orn?{ORN:1}:{})},vertexShader:LIBV+V3+`attribute vec4 acol;varying vec4 vC;
#ifdef ORN
varying vec2 vU;
#endif
void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;${sink?'p.y=p.y*(1.-uW)-uW*.9;':''}vP=p;vN=normalize(mat3(modelMatrix)*normal);vC=vec4(acol.rgb*acol.rgb,acol.a*255./12.);
#ifdef ORN
vU=uv;
#endif
vec4 m=viewMatrix*vec4(p,1.);vZ=-m.z;gl_Position=projectionMatrix*m;}`,fragmentShader:LIB+V3+`varying vec4 vC;uniform sampler2DArray tC,tN;
#ifdef ORN
varying vec2 vU;uniform sampler2D tO;
#endif
vec3 cl(float l,vec2 u){return pow(texture(tC,vec3(u,l)).rgb,vec3(2.2))*2.5;}
void main(){
 vec3 N=normalize(vN),G,V=normalize(vP-uEye);if(dot(N,V)>0.)N=-N;G=N;float K=floor(vC.a+.5),far=distance(vP,uEye);vec3 al=vC.rgb,em=vec3(0.);float sp=.02,gl=12.;
 float flat_=step(.75,abs(N.y)),nx=max(1e-3,length(N.xz));vec3 A=flat_>.5?vec3(1.,0.,0.):vec3(-N.z,0.,N.x)/nx,B=flat_>.5?vec3(0.,0.,-1.):normalize(vec3(0.,1.,0.)-N*N.y);
 float al_=dot(vP,A),up=flat_>.5?-vP.z:vP.y/nx;vec2 w=vec2(al_,-up);float n1=1.-smoothstep(45.,170.,far),n2=1.-smoothstep(14.,60.,far);
 float L=0.,S=.4,nk=.8;
 if(K==1.||K==0.){L=0.;S=.42;}else if(K==3.){L=3.;S=.36;sp=.05;gl=30.;nk=1.2;}else if(K==4.){L=5.;S=.5;}else if(K==5.){L=7.;S=.5;nk=1.3;}else if(K==7.||K==9.){L=2.;S=.55;}else if(K==8.||K==14.){L=1.;S=.5;nk=1.1;}else if(K==12.){L=4.;S=.42;nk=1.2;}else if(K==13.){L=6.;S=.5;}else if(K==16.){L=0.;S=1.3;nk=.5;sp=0.;}
#ifdef ORN
 {vec3 o=texture2D(tO,vU).rgb;vec3 dx=dFdx(vP),dy=dFdy(vP);vec2 ux=dFdx(vU),uy=dFdy(vU);vec3 t=normalize(dx*uy.y-dy*ux.y),b=normalize(dy*ux.x-dx*uy.x);float q=sign(ux.x*uy.y-uy.x*ux.y);vec2 m=(o.xy*2.-1.)*1.05;N=normalize(t*q*m.x+b*q*m.y+N*.8);al*=mix(1.,o.z,.9)*(.92+.08*cl(0.,w*.42).r);al*=.8+.2*smoothstep(0.,1.,o.z);}
 gl_FragColor=vec4(haze(lit(al,vP,N,G,.02,12.),vP),vZ);return;
#endif
 if(K==2.){ /* glass: a dark room behind, the sky in front */
  vec2 g=vec2(al_*1.25,vP.y*1.1),b=abs(fract(g)-.5);float bar=max(smoothstep(.415,.45,b.x),smoothstep(.43,.465,b.y))*(1.-smoothstep(120.,320.,far))*(1.-.4*flat_);vec2 id=floor(g);
  vec3 M=normalize(N+A*(h21(id)-.5)*.035+B*(h21(id+9.)-.5)*.035),R=reflect(V,M);float F=.05+.95*pow(1.-max(dot(-V,M),0.),5.);vec3 am=amb(vP,N);
  vec3 en=sky(vec3(R.x,max(R.y,.01),R.z),2.5);en=mix(am*vec3(.16,.2,.13),en,smoothstep(-.02,.13,R.y+(ns(R.xz*14.)-.5)*.1));
  float rm=h21(floor(vec2(al_*.3,vP.y*.2)));vec3 inn=am*mix(vec3(.05,.052,.055),vec3(.16,.14,.11),step(.72,h21(id*.5+3.))*.6);
  vec3 c=inn*(1.-F)+en*F*1.5;vec3 fr=lit(vec3(.62,.6,.54),vP,N,G,.02,12.);c=mix(c,fr,bar*.85);c+=vec3(1.,.55,.2)*(.55+.75*rm)*(.75+.4*fract(vP.y*.3))*(1.-bar*.8)*uN*1.25;gl_FragColor=vec4(haze(c,vP),vZ);return;}
 if(K==10.){vec3 c=lit(al,vP,N,G,.1,40.);c+=vec3(1.,.72,.4)*uN*7.;gl_FragColor=vec4(haze(c,vP),vZ);return;}
 if(K==17.){gl_FragColor=vec4(al*(4.+.8*sin(uT*7.+vP.x*3.)),vZ);return;}
 if(K==18.||K==19.){vec3 R=reflect(V,N);float F=K==18.?1.:.045+.7*pow(1.-max(dot(-V,N),0.),5.);vec3 e;if(uIn>.5){e=amb(vP+R*1.2,R)*(.35+1.5*smoothstep(-.1,.9,R.y)*(.6+.8*smoothstep(.35,.6,ns(R.xz*5.+vP.xz*.4))));}else e=sky(vec3(R.x,max(R.y,.02),R.z),3.5);vec3 c=K==18.?al*e*1.35+lit(al*.25,vP,N,G,.5,60.):lit(al,vP,N,G,.12,50.)+e*F;gl_FragColor=vec4(haze(c,vP),vZ);return;}
 vec3 tx=K==0.&&far>90.?vec3(1.):cl(L,w*S);vec3 t=vec3(0.,0.,1.);
 if(n1>.01&&K!=15.){vec3 q=texture(tN,vec3(w*S,L)).rgb;t=vec3((q.xy*2.-1.)*nk*n1,1.);}
 if(K==7.||K==9.||K==8.||K==14.){tx=mix(tx,cl(L,w.yx*S*.23+.37),mix(.18,.45,smoothstep(8.,40.,far)));}
 al*=mix(vec3(1.),tx,K==0.?.55:1.);
 float weather=(ns(vec2(al_*.9,vP.y*.11))*.6+ns(vec2(al_*3.1,vP.y*.3))*.4);
 if(K==0.){al*=.94+.1*weather;}
 else if(K==16.){vec2 q=w*vec2(1.,1.);float d=ns(q*2.2)*.5+ns(q*9.)*.3;al*=.86+.26*d;}
 else if(K==1.){ /* plaster cut to look like stone, deeper joints low down */
  float low=1.-smoothstep(3.4,3.55,vP.y),co=mix(.55,.74,low),r=vP.y/co,u=al_/(co*2.3)+.5*mod(floor(r),2.);if(flat_<.5){vec2 f=fract(vec2(u,r))-.5,e=abs(f);float wd=mix(.03,.05,low),jy=smoothstep(.5-wd*1.05,.5-wd*.6,e.y),jx=smoothstep(.5-wd*.5,.5-wd*.28,e.x);float k=n1*mix(.35,1.,low);t.y+=sign(f.y)*smoothstep(.5-wd*2.4,.5-wd,e.y)*(1.-jy)*1.1*k;t.x+=sign(f.x)*smoothstep(.5-wd*1.1,.5-wd*.45,e.x)*(1.-jx)*1.1*k;al*=1.-max(jy,jx)*k*.62;al*=1.+(h21(floor(vec2(u,r)))-.5)*.07*k;}
  al*=mix(1.,.86+.2*weather,.5*smoothstep(-1.,12.,vP.y)*(1.-uIn));al*=mix(vec3(1.),vec3(.78,.75,.68),(1.-smoothstep(.0,1.3,vP.y+weather*.7))*(1.-flat_));}
 else if(K==11.){ /* small black and white floor tiles */
  float q=mod(floor(w.x*8.5)+floor(w.y*8.5),2.);al*=mix(.62,mix(.26,.98,q),1.-smoothstep(5.,17.,far));al*=.82+.3*fb(vP.xz*.5);sp=.12;gl=46.;}
 else if(K==4.){al*=.75+.5*h21(vec2(floor(w.x*3.),floor(w.y*.4)));}
 else if(K==6.){ /* black and white timber framing */
  vec2 q=vec2(al_/1.15,vP.y/1.9+.02),f=fract(q)-.5;float s=max(smoothstep(.355,.375,abs(f.x)),smoothstep(.405,.42,abs(f.y)));float dg=abs(f.x*.8+(mod(floor(q.x),2.)<.5?1.:-1.)*f.y*.8);s=max(s,(1.-smoothstep(.05,.066,dg))*step(floor(q.y),.5)*step(.7,h21(floor(q*vec2(1.,1.)+3.))));if(abs(N.y)<.3){vec3 wd=vec3(.034,.028,.024)*(.6+.8*cl(5.,w*vec2(.5)).r);al=mix(al*(.9+.12*weather)*cl(0.,w*.42),wd,mix(.36,s,1.-smoothstep(120.,330.,far)));}}
 else if(K==7.){float g=fb(vP.xz*.06),k=ns(vP.xz*.55);al*=mix(vec3(.84,.8,.78),vec3(1.42,1.12,.95),smoothstep(.25,.7,g))*(.84+.3*k);al*=mix(1.,.9+.2*step(.5,fract(dot(vP.xz,vec2(.86,.5))*.42)),.35*(1.-smoothstep(90.,260.,far)));sp=.0;}
 else if(K==8.){vec2 q=vP.xz-vec2(clamp(vP.x,-91.,92.),LKZ);float keep=1.-smoothstep(20.,24.,length(q));keep=max(keep,1.-smoothstep(3.,4.5,abs(vP.z+vP.x*.04-4.)));al*=.8+.36*fb(vP.xz*.11)+.12*(ns(vP.xz*1.7)-.5);al=mix(al,vec3(.118,.168,.052)*cl(2.,w*.55)*(.7+.6*fb(vP.xz*.06)),uW*(1.-keep));}
 else if(K==9.){vec2 q=vP.xz*.0105;vec2 c=floor(q+ns(q)*1.2);al*=.6+.7*h21(c);al*=mix(vec3(1.),vec3(1.35,1.12,.7),step(.7,h21(c+4.)));al*=.72+.4*fb(vP.xz*.03)+.25*ns(vP.xz*.35);al=mix(vec3(dot(al,vec3(.3,.6,.1))),al,.8);}
 else if(K==15.){float r=atan(vP.x,vP.z)*16./3.14159*2.;float e=abs(fract(r)-.5);t.x+=(smoothstep(.40,.46,e)-smoothstep(.46,.5,e))*sign(fract(r)-.5)*.9*n1;float hz=abs(fract(vP.y*.52)-.5);al*=1.-.25*smoothstep(.47,.5,hz)*n1;al*=.75+.5*fb(vec2(r*1.2,vP.y*.35));sp=.16;gl=24.;}
 N=normalize(A*t.x+B*t.y+N*t.z);
 vec3 c=lit(al,vP,N,G,sp,gl);if(K==15.||K==3.){vec3 R=reflect(V,N);float F=.04+.5*pow(1.-max(dot(-V,N),0.),4.);c+=sky(vec3(R.x,max(R.y,.02),R.z),4.5)*F*(K==15.?.55:.25);}
 gl_FragColor=vec4(haze(c,vP),vZ);}`});

/* pictures and signs, and the glass of the show cases */
const picM=t=>new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...U,tP:{value:t}},defines:D,vertexShader:LIBV+V3+'varying vec2 vU;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=mat3(modelMatrix)*normal;vU=uv;vec4 m=viewMatrix*vec4(vP,1.);vZ=-m.z;gl_Position=projectionMatrix*m;}',fragmentShader:LIB+V3+'varying vec2 vU;uniform sampler2D tP;void main(){vec3 N=normalize(vN),V=normalize(vP-uEye);if(dot(N,V)>0.)N=-N;vec3 c=lit(pow(texture2D(tP,vU).rgb,vec3(2.2)),vP,N,N,.03,20.);vec3 R=reflect(V,N);c+=amb(vP+R,R)*(.02+.3*pow(1.-max(dot(-V,N),0.),5.));gl_FragColor=vec4(haze(c,vP),vZ);}'});
const caseM=new T.ShaderMaterial({side:T.DoubleSide,...ADD,uniforms:U,defines:D,vertexShader:LIBV+V3+'void main(){vP=position;vN=normal;vec4 m=viewMatrix*vec4(vP,1.);gl_Position=projectionMatrix*m;}',fragmentShader:LIB+V3+'void main(){vec3 N=normalize(vN),V=normalize(vP-uEye);if(dot(N,V)>0.)N=-N;vec3 R=reflect(V,N);float F=.05+.95*pow(1.-max(dot(-V,N),0.),5.);gl_FragColor=vec4(amb(vP+R*1.5,R)*(.4+1.6*smoothstep(0.,.9,R.y))*F*1.3,1.);}'}),MI=surf(0,1);
