/* O'Connell Street at night, in metres, with an asteroid parked on it.
   The camera looks south: the Spire is at 0,0, the GPO is on the right (west), the Liffey is far behind.
   Every light is worked out in the shaders below. The wet road is the whole street drawn a second time, upside down. */
'use strict';
window.Street = function (canvas, tags, calm) {
  const T = THREE, gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.autoClear = false; gl.outputEncoding = T.LinearEncoding;
  const scene = new T.Scene(), world = new T.Group(), cam = new T.PerspectiveCamera(50, 1, .5, 6000); scene.add(world);
  const flip = { value: 1 }, time = { value: 0 };
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  const HEAD = `varying vec3 W,N,L,S;varying float sd;uniform float flip,time;
    float h1(float n){return fract(sin(n)*43758.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
    float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1)),f.x),f.y),f.z);}`;
  const VERT = HEAD + `void main(){mat4 m=mat4(1.);
    #ifdef USE_INSTANCING
    m=instanceMatrix;
    #endif
    vec4 w=modelMatrix*m*vec4(position,1.);W=w.xyz;W.y*=flip;N=mat3(modelMatrix)*mat3(m)*(normal/vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz)));N.y*=flip;N=normalize(N);L=position;
    S=vec3(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz));sd=floor(fract(sin(dot(m[3].xz,vec2(12.98,78.23)))*4375.85)*250.);gl_Position=projectionMatrix*viewMatrix*w;}`;
  const HAZE = `vec3 haze(vec3 c,vec3 p){float d=length(p-vec3(cameraPosition.x,cameraPosition.y,cameraPosition.z));return mix(c,vec3(.085,.075,.15),1.-exp(-d*.0005));}
    vec3 tone(vec3 c){c=c*.46;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(.4545));}`;
  const mat = (frag, u = {}, o = {}) => new T.ShaderMaterial({ uniforms: { flip, time, ...u }, vertexShader: VERT, fragmentShader: HEAD + HAZE + frag, extensions: { derivatives: true }, ...o });
  const glow = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };

  /* sky: navy above, the glow of the city along the bottom */
  const sky = new T.Mesh(new T.SphereGeometry(4500, 40, 24), mat(`void main(){vec3 d=normalize(W);float y=abs(d.y);vec3 c=mix(vec3(.16,.10,.15),vec3(.035,.05,.13),smoothstep(0.,.16,y));c=mix(c,vec3(.006,.010,.035),smoothstep(.1,.75,y));
    float n=vn(d*vec3(5.,16.,5.)+3.)*.6+vn(d*vec3(12.,40.,12.))*.4;c+=vec3(.10,.07,.11)*smoothstep(.52,.95,n)*smoothstep(.5,.04,y);
    vec3 q=d*210.,i=floor(q);float r=h3(i);vec3 o=fract(q)-.5;c+=vec3(.75,.85,1.)*step(.9925,r)*smoothstep(.22,.0,length(o))*(.25+h3(i+7.))*smoothstep(.08,.3,y);gl_FragColor=vec4(tone(c),1.);}`, {}, { side: T.BackSide, depthWrite: false }));
  sky.renderOrder = -10; scene.add(sky);

  /* buildings: every window is lit or dark by chance */
  const FACE = `uniform float far,gpo;void main(){float seed=floor(sd+.5)/250.;vec3 n=N;float H=S.y,y=W.y;bool sideX=abs(n.x)>.5;float w=sideX?S.z:S.x,u=((sideX?L.z:L.x)+.5)*w;
    vec3 stone=mix(mix(vec3(.42,.20,.14),vec3(.50,.42,.34),step(.42,seed)),vec3(.36,.30,.30),step(.8,seed));stone=mix(stone,vec3(.62,.57,.50),gpo);
    stone*=.8+.35*vn(vec3(u*.7,y*.9,seed*40.));vec3 c;
    if(n.y>.5){c=vec3(.010,.013,.028)+vec3(.02,.014,.012)*vn(W*.2);}
    else{float pool=.55+.45*cos(W.z*6.2832/28.);float up=exp(-max(y-2.,0.)/mix(8.5,15.,gpo));vec3 light=vec3(1.,.60,.28)*up*mix(.42+.4*pool,1.25,gpo)*(1.-far*.75)+vec3(.045,.065,.15);
      float g=mix(4.6,5.2,gpo),fh=(H-g-1.1)/max(1.,floor((H-g-1.1)/mix(3.7,4.8,gpo))),bays=max(1.,floor(w/mix(2.9,4.3,gpo))),cw=w/bays;vec2 cell=vec2(floor(u/cw),floor((y-g)/fh)),p=vec2(fract(u/cw)-.5,fract((y-g)/fh)-.47)*vec2(cw,fh);
      float aa=clamp(max(fwidth(u),fwidth(y)),.01,1.5);vec2 hw=vec2(mix(.62,.72,gpo),fh*.31);vec2 q=abs(p)-hw;float win=1.-smoothstep(-aa,aa,max(q.x,q.y));float frame=1.-smoothstep(-aa,aa,max(q.x,q.y)-.2);
      float up2=step(g,y)*step(y,H-1.1);win*=up2;frame*=up2;
      float r=h2(cell+seed*91.),on=step(mix(.56,.36,gpo),r);vec3 tint=mix(vec3(1.,.62,.27),vec3(.75,.86,1.),step(.86,h1(r*77.)));float bars=smoothstep(aa,.0,abs(p.x)-.03)+smoothstep(aa,.0,abs(p.y-.1)-.03);
      vec3 pane=1.9*tint*on*(.35+.9*h1(r*31.))*(.65+.5*smoothstep(-hw.y,hw.y,p.y))*(1.-.5*min(1.,bars)*(1.-smoothstep(.05,.3,aa)))+vec3(.012,.018,.04);
      c=stone*light;c=mix(c,stone*light*1.55,frame*.5*(1.-far));c=mix(c,pane,win);
      float band=smoothstep(.35+aa,.35,abs(y-g))+smoothstep(.45+aa,.45,abs(y-H+.6));c+=stone*light*band*.55*(1.-far);
      float shop=(1.-smoothstep(3.5,3.5+aa,y))*smoothstep(.45,.6,y)*(1.-gpo);vec3 sc=mix(vec3(1.,.72,.40),mix(vec3(.62,.82,1.),vec3(1.,.42,.38),step(.8,h1(seed*57.))),step(.62,h1(seed*19.)));float sx=abs(fract(u/3.4)-.5)*3.4;
      c=mix(c,2.3*sc*(.35+.65*vn(vec3(u*1.1,y*.8,seed*9.)))*(.45+.55*h2(vec2(floor(u*2.6)+seed*50.,floor(y*1.7))))*(.6+.4*smoothstep(.4,2.6,y))*(1.-far*.6),shop*smoothstep(1.62,1.5,sx));
      float sign=smoothstep(.3,.24,abs(y-4.05))*(1.-gpo)*(1.-far)*step(.3,h1(seed*7.3));c=mix(c,sc*.22+sc*1.3*step(.45,h2(vec2(floor(u*2.4),seed*50.)))*smoothstep(.17,.12,abs(y-4.05))*step(abs(u-w*.5),w*.26),sign);
      c*=.55+.45*smoothstep(0.,.5,abs(n.x)+gpo);}
    gl_FragColor=vec4(tone(haze(c,W)),1.);}`;
  const box = new T.BoxGeometry(1, 1, 1), o3 = new T.Object3D();
  const many = (list, material, geo = box) => { const m = new T.InstancedMesh(geo, material, list.length); list.forEach((b, i) => { o3.position.set(b[0], b[1], b[2]); o3.scale.set(b[3], b[4], b[5]); o3.rotation.y = b[6] || 0; o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); }); m.frustumCulled = false; world.add(m); return m; };
  const row = [], tops = [];
  for (const side of [-1, 1]) for (let z = -318; z < 620;) {
    const w = 8 + rnd() * 9, h = 16 + rnd() * 8, mid = z + w / 2;
    if (mid > -9 - w / 2 && mid < 3 + w / 2) { z = Math.max(z + 2, 3.5); if (mid < -9) z = 3.5; continue; }
    if (side > 0 && mid > -81 - w / 2 && mid < -11 + w / 2) { z = 3.5; continue; }
    if (mid > 250 && mid < 262) { z += 14; continue; }
    row.push([side * (23.5 + 9), h / 2, mid, 18, h, w]);
    if (rnd() > .4) tops.push([side * (23.5 + 9.5), h + 1.3, mid, 15, 2.8, w * .92]);
    if (rnd() > .5) tops.push([side * 31, h + 2.6, mid - w * .3, 1.4, 5, .9]);
    z += w;
  }
  many(row, mat(FACE, { far: { value: 0 }, gpo: { value: 0 } }));
  const dark = mat(`void main(){vec3 c=vec3(.020,.024,.045)*(.7+.6*max(N.y,0.));gl_FragColor=vec4(tone(haze(c,W)),1.);}`); many(tops, dark);
  const city = [];
  for (let x = -30; x <= 30; x++) for (let z = -24; z <= 26; z++) { const cx = x * 36, cz = z * 36; if (Math.abs(cx) < 60 || (cz < -325 && cz > -400)) continue; const k = rnd(); city.push([cx + rnd() * 3, 0, cz, 26, 11 + rnd() * 11 + (k > .985 ? 34 : 0), 13, 0]); city.at(-1)[1] = city.at(-1)[4] / 2; const h = 11 + rnd() * 10; city.push([cx, h / 2, cz + 13.5, 25, h, 13]); }
  many(city, mat(FACE, { far: { value: .55 }, gpo: { value: 0 } }));

  /* the General Post Office: 67 m of granite and Portland stone, floodlit */
  const G = new T.Group(); G.position.set(23, 0, -46); world.add(G);
  many([[23 + 9, 7.6, -46, 18, 15.2, 67.1]], mat(FACE, { far: { value: 0 }, gpo: { value: 1 } }));
  const pale = mat(`void main(){vec3 n=normalize(N);float y=W.y;vec3 st=vec3(.66,.60,.52)*(.86+.22*vn(W*vec3(2.,3.,2.)));float a=atan(L.z,L.x);
    float flute=1.;if(S.y<1.01&&abs(n.y)<.3)flute=.72+.28*abs(sin(a*12.));vec3 low=normalize(vec3(-.62,-.7,.1)),out1=vec3(-1.,0.,0.);float k=max(dot(n,normalize(vec3(-.8,-.25,.45))),0.)*.9+max(dot(n,low),0.)*.5+.16;
    vec3 c=st*(vec3(1.35,.86,.46)*k*exp(-y/26.)*flute*1.35+vec3(.05,.07,.16));gl_FragColor=vec4(tone(haze(c,W)),1.);}`);
  const add = (geo, x, y, z, m = pale) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); G.add(o); return o; };
  const B = (w, h, d) => new T.BoxGeometry(w, h, d);
  for (let i = 0; i < 3; i++) add(B(6.4 - i * .5, .3, 25.4 - i * .5), -2.6 + i * .2, .15 + i * .3, 0);
  for (let i = 0; i < 6; i++) { const z = -10.7 + i * 4.28; add(new T.CylinderGeometry(.57, .685, 9.6, 36, 1), -4.6, 5.9, z); add(new T.CylinderGeometry(.82, .92, .4, 24), -4.6, 1.1, z); add(B(1.5, .28, 1.7), -4.6, 11.1, z);
    for (const k of [-1, 1]) { const v = add(new T.CylinderGeometry(.33, .33, 1.35, 16), -4.6, 10.75, z + k * .66); v.rotation.z = Math.PI / 2; } }
  add(B(5.8, 1.1, 24.6), -2.7, 11.8, 0); add(B(5.6, 1.5, 24.2), -2.6, 13.05, 0); add(B(6.6, .5, 25.8), -3.1, 14.1, 0);
  const tri = new T.Shape(); tri.moveTo(-12.9, 0); tri.lineTo(12.9, 0); tri.lineTo(0, 4.6); const ped = add(new T.ExtrudeGeometry(tri, { depth: 5.8, bevelEnabled: false }), -5.9, 14.35, 0); ped.rotation.y = Math.PI / 2;
  const inner = new T.Shape(); inner.moveTo(-10.4, .55); inner.lineTo(10.4, .55); inner.lineTo(0, 4); const tym = add(new T.ExtrudeGeometry(inner, { depth: .1, bevelEnabled: false }), -6.02, 14.35, 0, dark); tym.rotation.y = Math.PI / 2;
  for (const [y, z] of [[19, 0], [14.6, -12.3], [14.6, 12.3]]) { add(B(1.1, .9, 1.1), -5.2, y + .3, z); add(new T.CylinderGeometry(.24, .5, 2.2, 12), -5.2, y + 1.8, z); add(new T.SphereGeometry(.27, 12, 10), -5.2, y + 3.15, z); }
  add(B(1, .45, 67.6), .1, 14.9, 0); for (const k of [-1, 1]) { add(B(.5, .25, 21), .1, 17, k * 23); for (let i = 0; i < 30; i++) add(B(.28, 1.1, .28), .1, 16, k * (13.2 + i * .69)); }
  add(new T.CylinderGeometry(.07, .1, 10, 8), 1, 23, 0);
  const flag = new T.Mesh(new T.PlaneGeometry(4.6, 2.3, 24, 6), new T.ShaderMaterial({ uniforms: { time, flip }, side: T.DoubleSide, vertexShader: 'varying vec2 u;varying float f;uniform float time;void main(){u=uv;vec3 p=position;f=sin(uv.x*7.-time*3.2);p.z+=f*.28*uv.x;p.y-=uv.x*uv.x*.35;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'varying vec2 u;varying float f;void main(){vec3 c=u.x<.333?vec3(.05,.52,.30):u.x<.667?vec3(.95):vec3(.98,.50,.15);gl_FragColor=vec4(c*(.72+.2*f),1.);}' }));
  flag.position.set(1, 26.7, 2.3); flag.rotation.y = -Math.PI / 2; G.add(flag);

  /* the Spire: 120 m of steel, 3 m wide at the base and 15 cm at the tip */
  const spire = new T.Mesh(new T.CylinderGeometry(.075, 1.5, 120, 48, 60), mat(`void main(){vec3 n=normalize(N),v=normalize(vec3(cameraPosition.x,cameraPosition.y*1.,cameraPosition.z)-W);float y=W.y,e=pow(1.-max(dot(n,v),0.),2.);
    vec3 r=reflect(-v,n);float band=.5+.5*sin(r.x*5.+1.2);vec3 c=mix(vec3(.10,.14,.27),vec3(.42,.54,.80),band*.75)+vec3(.35,.5,.85)*e*.6;c+=vec3(1.2,.62,.26)*exp(-y/9.)*(.35+.65*band);c*=.8+.2*smoothstep(.02,.05,abs(fract(y/15.)-.5));
    c+=vec3(1.5,1.7,2.1)*smoothstep(107.5,110.,y);c+=vec3(.25,.33,.5)*smoothstep(20.,110.,y)*.6;gl_FragColor=vec4(tone(c),1.);}`)); spire.position.y = 60; world.add(spire);

  /* people, for scale */
  const man = new T.LatheGeometry([[0, 0], [.12, 0], [.13, .5], [.17, .92], [.15, 1.08], [.25, 1.36], [.19, 1.47], [.065, 1.5], [.065, 1.55], [.115, 1.64], [.1, 1.75], [0, 1.79]].map(p => new T.Vector2(...p)), 10), folk = [];
  for (let i = 0; i < 150; i++) { const z = 12 - rnd() * 200, x = (rnd() > .35 ? (rnd() > .5 ? 1 : -1) * (16.6 + rnd() * 5) : (rnd() - .5) * 11); if (Math.hypot(x, z) < 2.6) continue; const k = .92 + rnd() * .12; folk.push([x, .02, z, k, k, k * .62, rnd() * 6]); }
  many(folk, mat(`void main(){vec3 n=normalize(N),v=normalize(cameraPosition-W);float e=pow(1.-abs(dot(n,v)),2.);vec3 c=vec3(.028,.030,.05)+vec3(1.,.6,.3)*e*.55*max(0.,.4+n.x*sign(W.x))+vec3(.2,.3,.6)*e*.2;gl_FragColor=vec4(tone(haze(c,W)),1.);}`), man);

  /* glows: street lamps, Christmas lights in the trees, the tip of the Spire */
  const P = [], C = [], Z = []; const dot = (x, y, z, c, size) => { P.push(x, y, z); C.push(...c); Z.push(size); }, posts = [];
  for (let z = -300; z < 500; z += 28) for (const x of [-15.6, 15.6]) { dot(x, 8.4, z, [1, .66, .34], 5.5); dot(x, 8.4, z, [1, .9, .7], 1.3); posts.push([x, 4.1, z, .13, 8.2, .13]); }
  for (let z = -300; z < 420; z += 13) for (const x of [-7.6, 7.6]) { if (z > -58 && z < 48) continue; posts.push([x, 1.6, z, .22, 3.2, .22]); for (let i = 0; i < 110; i++) { const a = rnd() * 6.283, b = Math.acos(2 * rnd() - 1), r = 2.3 * Math.cbrt(rnd()); dot(x + r * Math.sin(b) * Math.cos(a), 5.2 + r * 1.15 * Math.cos(b), z + r * Math.sin(b) * Math.sin(a), rnd() > .2 ? [1, .74, .40] : [.7, .85, 1], .2 + rnd() * .16); } }
  dot(0, 114, 0, [.55, .72, 1], 26); dot(0, 118, 0, [1, 1, 1], 5);
  many(posts, dark);
  const pts = new T.BufferGeometry(); pts.setAttribute('position', new T.Float32BufferAttribute(P, 3)); pts.setAttribute('color', new T.Float32BufferAttribute(C, 3)); pts.setAttribute('size', new T.Float32BufferAttribute(Z, 1));
  const px = { value: 1 }; const lights = new T.Points(pts, new T.ShaderMaterial({ ...glow, uniforms: { px }, vertexShader: 'attribute vec3 color;attribute float size;varying vec3 c;varying float k;uniform float px;void main(){vec4 m=modelViewMatrix*vec4(position,1.);float s=size*px/-m.z;k=min(1.,s*s*.3);c=color;gl_PointSize=clamp(s,1.5,px*.5);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 c;varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*(exp(-d*d*5.)-.0067)*k*.85,1.);}' })); lights.frustumCulled = false; world.add(lights);

  /* traffic, as a long exposure: tail lights leave on the left, headlights arrive on the right */
  const trail = (x, y, col, r, seedy) => { const pts = []; for (let i = 0; i <= 40; i++) pts.push(new T.Vector3(x + Math.sin(i * .55 + seedy) * .45 + Math.sin(i * .21 + seedy * 2) * .5, y, -320 + i * 22)); const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 260, r, 5), new T.ShaderMaterial({ ...glow, uniforms: { time, col: { value: new T.Color(...col) }, k: { value: seedy } }, vertexShader: 'varying vec2 u;varying float d;void main(){u=uv;vec4 m=modelViewMatrix*vec4(position,1.);d=-m.z;m=modelViewMatrix*vec4(position+normal*d*.0007,1.);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec2 u;varying float d;uniform float time,k;uniform vec3 col;void main(){float a=sin(u.x*31.+k*9.+time*.55*sign(col.b-.3))*.5+.5,b=sin(u.x*83.+k*5.+time*.9*sign(col.b-.3))*.5+.5;gl_FragColor=vec4(col*(.25+.95*a*b+.25*a)*smoothstep(2.,16.,d)*exp(-d*.0016),1.);}' })); m.frustumCulled = false; world.add(m); };
  for (const [x, d] of [[-13, -1], [-10.4, -1], [10.4, 1], [13, 1]]) for (let j = 0; j < 4; j++) trail(x + (j % 2 ? .62 : -.62), .62 + (j > 1 ? .22 : 0), d < 0 ? [1, .07 + j * .03, .05] : [1, .86, .62], .05, x + j * 1.7);
  trail(10.9, 4.2, [1, .8, .42], .045, 8.1); trail(12.4, 3.1, [.35, 1, .62], .04, 5.2);

  /* the ground: a wet street that lets its own reflection through, then city blocks with glowing roads */
  const ground = new T.Mesh(new T.PlaneGeometry(9000, 9000), mat(`uniform float R,cy;void main(){vec2 p=W.xz;float ax=abs(p.x);float d=length(cameraPosition-W);float wet=vn(vec3(p*.35,1.))*.6+vn(vec3(p*1.7,4.))*.4;
    vec3 c=vec3(.016,.018,.034);float a=.60+.30*smoothstep(.35,.75,wet);float aa=fwidth(p.x)+.02;
    float kerb=smoothstep(.16+aa,.0,min(abs(ax-15.),abs(ax-8.8)));c+=vec3(.20,.14,.09)*kerb*.45;
    float pav=step(15.,ax)+step(ax,8.8);vec2 t=abs(fract(p/1.2)-.5);c+=vec3(.035,.028,.026)*pav*(1.-smoothstep(.47,.5,max(t.x,t.y)))*exp(-d*.012);
    float pool=pow(.5+.5*cos(p.y*6.2832/28.-0.9),2.)*exp(-pow((ax-15.)/6.,2.));c+=vec3(.36,.19,.08)*pool*.55;c+=vec3(.30,.17,.08)*smoothstep(8.,0.,abs(ax-23.))*.35;
    c+=vec3(.5,.6,.9)*.35*exp(-dot(p,p)/22.);c*=1.-.75*exp(-dot(p-vec2(cy,-R-7.),p-vec2(cy,-R-7.))/(R*R*.9+1.))*smoothstep(24.,8.,R);
    if(ax>23.5){vec2 g=abs(fract(p/36.+.5)-.5)*36.;float road=smoothstep(4.,0.,18.-g.x)+smoothstep(3.,0.,g.y-0.)*.0+smoothstep(4.,0.,18.-abs(g.y-6.));c=vec3(.012,.013,.026)+vec3(.62,.30,.11)*road*(.35+.65*vn(vec3(p*.02,2.)));a=1.;if(p.y<-335.&&p.y>-385.){c=vec3(.01,.014,.035);a=.75;}}
    gl_FragColor=vec4(tone(haze(c,W)),a);}`, { R: { value: 5 }, cy: { value: 5 } }, { transparent: true })); ground.rotation.x = -Math.PI / 2; ground.renderOrder = -5; scene.add(ground);

  /* the rock: a dented ball with craters, rough up close, lit from below by the city and from behind by the Moon */
  const vh = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
  const vno = (x, y, z) => { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), e = t => t * t * (3 - 2 * t), f = e(x - a), g = e(y - b), h = e(z - c), l = (p, q, t) => p + (q - p) * t; return l(l(l(vh(a, b, c), vh(a + 1, b, c), f), l(vh(a, b + 1, c), vh(a + 1, b + 1, c), f), g), l(l(vh(a, b, c + 1), vh(a + 1, b, c + 1), f), l(vh(a, b + 1, c + 1), vh(a + 1, b + 1, c + 1), f), g), h); };
  const rg = new T.SphereGeometry(1, 220, 150), pit = Array.from({ length: 34 }, () => { const a = rnd() * 6.283, y = rnd() * 2 - 1, q = Math.sqrt(1 - y * y); return [q * Math.cos(a), y, q * Math.sin(a), .09 + rnd() ** 3 * .42]; }), pa = rg.attributes.position; let sum = 0;
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); let r = 1 + (vno(x * 1.25 + 9, y * 1.25 + 4, z * 1.25 + 2) - .5) * .62 + (vno(x * 2.9 + 3, y * 2.9, z * 2.9) - .5) * .22 + (vno(x * 7 + 1, y * 7, z * 7) - .5) * .075 + (vno(x * 17, y * 17 + 5, z * 17) - .5) * .03;
    for (const [a, b, c, k] of pit) { const d = Math.acos(Math.min(1, x * a + y * b + z * c)) / k; if (d < 1.5) r += k * (d < 1 ? -.26 * (1 - d * d) + .07 * d ** 6 : .07 * Math.exp(-(d - 1) * 7)); } pa.setXYZ(i, x * r * 1.08, y * r * .9, z * r); sum += r; }
  rg.scale(...[1, 1, 1].map(() => pa.count / sum)); rg.computeVertexNormals();
  { const n = rg.attributes.normal, w = 221; for (let j = 0; j <= 150; j++) { const a = j * w, b = a + 220, v = new T.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }
  const RU = { alb: { value: .12 }, R: { value: 5 } };
  const rock = new T.Mesh(rg, mat(`uniform float alb,R;float f(vec3 p){return vn(p*9.)*.5+vn(p*21.)*.28+vn(p*47.)*.16+vn(p*105.)*.08;}
    void main(){vec3 n=normalize(N),v=normalize(cameraPosition-W);float e=.006;vec3 q=L;float b=f(q);vec3 g=vec3(f(q+vec3(e,0,0))-b,f(q+vec3(0,e,0))-b,f(q+vec3(0,0,e))-b)/e;g.y*=flip;n=normalize(n-(g-dot(g,n)*n)*.05);
    float shine=pow(alb/.12,.62);vec3 base=mix(vec3(.30,.275,.27),vec3(.40,.365,.34),b)*shine*(.5+.5*b)*(.7+.6*vn(L*2.3))*1.15;
    vec3 moon=normalize(vec3(-.80,.55,.18)),rim=normalize(vec3(.75,.35,-.62));float k=max(dot(n,moon),0.)*smoothstep(-.15,.35,dot(normalize(N),moon)),bk=max(dot(n,rim),0.);
    float belly=max(-n.y*.75-.02,0.)*(.7+.5*exp(-max(W.y-6.,0.)/(R*1.1+8.)));vec3 c=base*(vec3(1.05,1.12,1.35)*k*2.6+vec3(.45,.60,1.15)*bk*1.7+vec3(1.4,.80,.44)*belly*1.5+vec3(.05,.06,.11));
    c+=vec3(.30,.42,.80)*pow(1.-max(dot(n,v),0.),4.)*.22;gl_FragColor=vec4(tone(mix(c,haze(c,W),.5)),1.);}`, RU)); world.add(rock);
  /* dust hanging round it */
  const dp = [], dc = [], dz = []; for (let i = 0; i < 420; i++) { const a = rnd() * 6.283, y = rnd() * 2 - 1, r = 1.12 + rnd() ** 2 * .8, q = Math.sqrt(1 - y * y); dp.push(r * q * Math.cos(a) * 1.1, r * y * .8, r * q * Math.sin(a)); const w = rnd(); dc.push(.7 + w * .3, .62, .85 - w * .45); dz.push(.008 + rnd() * .012); }
  const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.Float32BufferAttribute(dp, 3)); dg.setAttribute('color', new T.Float32BufferAttribute(dc, 3)); dg.setAttribute('size', new T.Float32BufferAttribute(dz, 1)); const dpx = { value: 1 }, dm = lights.material.clone(); dm.uniforms = { px: dpx }; const dust = new T.Points(dg, dm); world.add(dust);

  /* labels */
  tags.innerHTML = '<span class="pick"></span><span>The Spire, 120 m</span><span>GPO</span>'; const [tRock, tSpire, tGpo] = tags.children, v3 = new T.Vector3();
  const pin = (el, x, y, z, side = 0) => { v3.set(x, y, z).project(cam); const X = (v3.x + 1) / 2 * W, Y = (1 - v3.y) / 2 * H, on = v3.z < 1 && X > 8 && X < W - 8 && Y > top && Y < H - foot; el.style.opacity = on ? 1 : 0; if (on) { const w = el.offsetWidth; el.style.transform = `translate(${Math.max(12, Math.min(W - w - 12, side ? X + side : X - w / 2))}px,${Y}px)`; } return on; };

  let W = 1, H = 1, top = 0, foot = 0, D = 10, want = 10, yaw = 0, goalYaw = 0, spin = 0, tilt = 0; const lerp = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  let down = null; canvas.onpointerdown = e => { down = [e.clientX, goalYaw]; canvas.setPointerCapture(e.pointerId); }; canvas.onpointermove = e => { if (down) goalYaw = Math.max(-1, Math.min(1, down[1] - (e.clientX - down[0]) / W * 2.4)); }; canvas.onpointerup = canvas.onpointercancel = () => { down = null; };
  canvas.onkeydown = e => { const k = { ArrowLeft: -.2, ArrowRight: .2 }[e.key]; if (k) { goalYaw = Math.max(-1, Math.min(1, goalYaw + k)); e.preventDefault(); } };
  return {
    set(d, albedo, label, jump) { want = d; RU.alb.value = albedo; tRock.textContent = label; if (jump || calm) D = d; },
    insets(a, b) { top = a; foot = b; },
    draw(dt) {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const r = Math.min(devicePixelRatio || 1, 2);
      if (w !== W || h !== H || gl.getPixelRatio() !== r) { W = w; H = h; gl.setPixelRatio(r); gl.setSize(w, h, false); }
      time.value += calm ? 0 : dt; D *= (want / D) ** (1 - Math.exp(-dt * 3.4)); yaw += (goalYaw - yaw) * (1 - Math.exp(-dt * 7)); if (!calm) spin += dt * .07;
      const R = D / 2, low = lerp(2.6, 44, step(17, 48, R)), cy = low + R * .95 + (calm ? 0 : Math.sin(time.value * .7) * Math.min(.5, R * .03)), cz = -(R + 7), rx = -lerp(Math.max(0, Math.min(R + 3.5, 21.5 - R)), R * .2, step(20, 48, R)), port = W < H, free = (H - top - foot) / H;
      const fov = port ? 54 : 46; cam.fov = fov; cam.aspect = W / H; const hv = Math.tan(fov * Math.PI / 360), room = Math.min(hv * free * .82, hv * W / H * (port ? .74 : .42));
      const L = Math.max(port ? 42 : 36, R * 1.12 / room), y = 2.3 + step(16, 90, D) * (L * .11 + 14), wide = y > 32 ? L * .55 : 15; 
      const ax = rx * (port ? .62 : .7); cam.position.set(Math.max(-wide, Math.min(wide, ax * lerp(1.15, .1, step(20, 60, R)) + yaw * L * .5)), y, cz + L); cam.near = Math.max(.5, L * .01); cam.lookAt(ax, cy, cz);
      const sx = port ? 0 : -W * .15, sy = Math.round((foot - top) / 2); cam.setViewOffset(W, H, sx, sy, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      rock.position.set(rx, cy, cz); rock.scale.setScalar(R); rock.rotation.set(.25, spin + 2.1, .12); dust.position.copy(rock.position); dust.scale.setScalar(R); dust.rotation.y = spin * 1.6; RU.R.value = ground.material.uniforms.R.value = R; ground.material.uniforms.cy.value = rx;
      px.value = H * r / (2 * hv); dpx.value = px.value * R; sky.position.set(cam.position.x, 0, cam.position.z);
      gl.clear(); world.scale.y = -1; flip.value = -1; sky.visible = true; ground.visible = false; gl.render(scene, cam);
      gl.clearDepth(); world.scale.y = 1; flip.value = 1; sky.visible = false; ground.visible = true; gl.render(scene, cam);
      pin(tRock, rx, cy + R * 1.12, cz);
      const vis = Math.min(112, y + (L - R - 7) * hv * .55); pin(tSpire, 0, D > 60 ? 100 : Math.max(16, vis), 0, 12); if (D < 90) pin(tGpo, 17, port ? 21 : 23, -46, port ? 34 : W * .085); else tGpo.style.opacity = 0;
    }
  };
};
