/* ---------- shared shader code: sky, baked light, sun and shadow, haze ---------- */
const LIBV=`
precision highp float;precision highp sampler3D;precision highp sampler2DArray;precision highp sampler2DShadow;
uniform float uT,uN,uW,uFar,uIn,uVo,uSh,uHz,VDP,VLG;uniform vec2 VLO,VSZ;uniform vec3 VMA,VMB,OPA,OPB;uniform vec3 uSun,uSunC,uEye;uniform mat4 shP,dyP;uniform float dyR;uniform sampler2DShadow shM,dyM;uniform sampler3D lA,lB,lC,lD;uniform sampler2D skA,skB;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
`,LIB=LIBV+`
vec3 px(sampler2D s,vec2 u,float l){return pow(textureLod(s,u,l).rgb,vec3(2.2))*6.;}
vec2 su(vec3 d,float r){return vec2(atan(d.z,d.x)/6.2831853+r,clamp(asin(clamp(d.y,0.,1.))/1.5707963,.003,.997));}
vec3 skD(vec3 d,float l){return px(skA,su(d,RA),l);}
vec3 skN(vec3 d,float l){return px(skB,su(d,RB),l)*.2*DUSK;}
vec3 sky(vec3 d,float l){vec3 c=vec3(0.);if(uN<.999)c+=skD(d,l)*(1.-uN);if(uN>.001)c+=skN(d,l)*uN;return c;}
vec3 amb(vec3 p,vec3 n){
 vec3 q=p+n*uVo,t=vec3((q.x-VLO.x)/VSZ.x,(q.z-VLO.y)/VSZ.y,(log(1.+max(q.y,0.)/3.)/VLG*(VDP-1.)+.5)/VDP),o=vec3(0.);
 if(uN<.999){vec3 a=texture(lA,t).rgb,b=texture(lB,t).rgb*2.-1.;a*=a*VMA;o+=a*max(.12,1.+1.333*dot(b,n))*(1.-uN);}
 if(uN>.001){vec3 a=texture(lC,t).rgb,b=texture(lD,t).rgb*2.-1.;a*=a*VMB;o+=a*max(.12,1.+1.333*dot(b,n))*uN;}
 return mix(o,mix(OPA,OPB,uN)*(.72+.28*n.y),(1.-uIn)*max(uW,smoothstep(.485,.5,max(abs(t.x-.5),abs(t.y-.5)))));}
float shade(vec3 p,vec3 n){
 float d=distance(p,uEye);vec4 s=shP*vec4(p+n*.16,1.);vec3 c=s.xyz*.5+.5;float o=1.;
 float a=h21(gl_FragCoord.xy)*6.283,ca=cos(a),sa=sin(a);mat2 r=mat2(ca,sa,-sa,ca);
 if(all(greaterThan(c,vec3(.002)))&&all(lessThan(c,vec3(.998)))){float R=.00034+min(d,400.)*.0000016;o=0.;
  o+=texture(shM,vec3(c.xy+r*vec2(.12,.2)*R,c.z));o+=texture(shM,vec3(c.xy+r*vec2(-.52,.3)*R,c.z));o+=texture(shM,vec3(c.xy+r*vec2(.45,-.62)*R,c.z));o+=texture(shM,vec3(c.xy+r*vec2(-.3,-.8)*R,c.z));o+=texture(shM,vec3(c.xy+r*vec2(.9,.32)*R,c.z));o+=texture(shM,vec3(c.xy+r*vec2(-.2,.95)*R,c.z));o/=6.;}
 if(o>.01){vec4 e=dyP*vec4(p+n*.05,1.);vec3 k=e.xyz*.5+.5;if(all(greaterThan(k,vec3(.01)))&&all(lessThan(k,vec3(.99)))){float w=0.;w+=texture(dyM,vec3(k.xy+r*vec2(.3,.2)*dyR,k.z));w+=texture(dyM,vec3(k.xy+r*vec2(-.7,.3)*dyR,k.z));w+=texture(dyM,vec3(k.xy+r*vec2(.2,-.8)*dyR,k.z));o*=w/3.;}}
 return o;}
vec3 lit(vec3 al,vec3 p,vec3 N,vec3 G,float sp,float gl){
 float nl=dot(N,uSun);vec3 c=al*amb(p,N);if(nl>0.&&dot(G,uSun)>-.05){float s=shade(p,G);if(s>0.){vec3 V=normalize(uEye-p),H=normalize(V+uSun);c+=uSunC*s*nl*(al+sp*pow(max(dot(N,H),0.),gl)*(gl+8.)*.04);}}return c;}
vec3 hz(vec3 d){vec3 k=sky(vec3(d.x,.03,d.z),5.)*mix(vec3(.8,.86,.95),vec3(.75,.75,.85),uN);return mix(k,vec3(.05,.062,.105)*(.8+k),uN*.72);}
vec3 haze(vec3 c,vec3 p){vec3 d=p-uEye;float l=length(d);d/=l;
 if(uIn>.5){if(uSh<.5||uN>.98)return c;float L=min(l,70.),o=0.,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));for(int i=0;i<16;i++){vec3 q=(shP*vec4(uEye+d*L*((float(i)+j)/16.),1.)).xyz*.5+.5;o+=texture(shM,vec3(q.xy,q.z-.0004));}return c+uSunC*(o/16.)*L*.001*uHz*(.6+pow(max(dot(d,uSun),0.),4.)*2.5);}float f=1.-exp(-l*.00062*exp(-max(p.y,0.)*.004)-pow(l*.00045,2.));return mix(c,hz(d)+uSunC*.05*pow(max(dot(d,uSun),0.),6.),f);}
`;
const V3='varying vec3 vP,vN;varying float vZ;';
