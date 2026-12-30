/* The sky over Saggart, drawn live on the graphics card. The hills are Saggart's real skyline (../space/data/skyline.js, from terrain
   maps) and the Sun is where it stands at that hour. Cloud and rain follow the readings. Looks south, towards the hills. */
const Sky = (() => {
  const D = Math.PI / 180, LAT = 53.28, LON = -6.443;
  function sun(ms) {                                                        // height and compass bearing, good to a fraction of a degree
    const n = ms / 864e5 - 10957.5, L = (280.46 + .9856474 * n) % 360, g = (357.528 + .9856003 * n) * D, l = (L + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * D, e = 23.439 * D;
    const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), dec = Math.asin(Math.sin(e) * Math.sin(l)), H = ((280.46062 + 360.98564737 * n + LON) % 360) * D - ra, a = LAT * D;
    const alt = Math.asin(Math.sin(a) * Math.sin(dec) + Math.cos(a) * Math.cos(dec) * Math.cos(H)), az = Math.atan2(-Math.sin(H) * Math.cos(dec), Math.sin(dec) * Math.cos(a) - Math.cos(dec) * Math.sin(a) * Math.cos(H));
    return { alt: alt / D, az: (az / D + 360) % 360 };
  }
  const FRAG = `precision highp float;
uniform vec2 R; uniform float T,K,face,base,sA,sZ,cover,rain,mist; uniform sampler2D line;
float h1(float n){return fract(sin(n)*43758.5453);} float h2(vec2 p){vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 dir(float a,float z){return vec3(sin(z)*cos(a),sin(a),cos(z)*cos(a));}
void main(){
  vec2 q=gl_FragCoord.xy; float az=face+(q.x-.5*R.x)/K, al=(q.y-base)/K, r=.0174533;
  vec4 L=texture2D(line,vec2(fract(az/360.),.5)); float up=L.r*63.75-10.+(ns(vec2(az*7.,1.))-.5)*.16+(ns(vec2(az*34.,4.))-.5)*.09, far=L.g*127.5;
  vec3 d=dir(max(al,.05)*r,az*r), s=dir(sA*r,sZ*r); float mu=max(dot(d,s),0.);
  float day=smoothstep(-8.,6.,sA), high=smoothstep(1.,12.,sA), gold=exp(-pow((sA-.5)/5.5,2.)), open=1.-cover;
  vec3 zen=mix(vec3(.010,.018,.050),mix(vec3(.10,.15,.34),vec3(.13,.32,.62),high),day), hor=mix(vec3(.030,.045,.095),mix(vec3(.50,.40,.46),vec3(.60,.75,.88),high),day);
  vec3 c=mix(hor,zen,pow(clamp(al/50.,0.,1.),.6));
  c+=gold*(vec3(1.,.42,.12)*pow(mu,5.)*exp(-al/11.)+vec3(.75,.22,.20)*exp(-al/7.)*.35)*(.35+.65*open);
  vec3 disc=vec3(1.,.86,.62)*(smoothstep(.99988,.99996,mu)*2.5+pow(mu,420.)*.55+pow(mu,40.)*.16)*step(-1.5,sA)*(1.-cover*.8);
  float nt=1.-smoothstep(-13.,-3.,sA);
  if(nt>.01){vec2 g=vec2((az-183.)*cos(al*r)+400.,al)*1.5,i=floor(g);float k=h2(i+7.);if(k>.86){vec2 o=vec2(h2(i+1.3),h2(i+9.1))*.7+.15;float m=length((g-i-o)*K/1.5);c+=vec3(.85,.92,1.)*nt*exp(-m*m*1.1)*(.25+.75*h2(i+3.3))*(.8+.2*sin(T*2.+k*90.));}}
  // cloud: a flat layer overhead, lit from the Sun's side
  vec2 p=d.xz/(d.y+.10)*.95+vec2(T*.013,T*.006); p+=.55*vec2(ns(p*.8+3.),ns(p*.8+9.));
  float n=fb(p*1.15), th=mix(.74,.20,cover), w=smoothstep(th,th+.26,n); w=max(w,smoothstep(.72,1.,cover)*.93); w*=mix(smoothstep(-1.,7.,al),1.,cover);
  float lit=clamp(.5+(n-fb(p*1.15+s.xz*.30))*2.4,0.,1.), tex=fb(p*2.6+20.);
  vec3 cd=mix(mix(vec3(.40,.44,.51),vec3(.30,.34,.40),cover),mix(vec3(1.,.985,.96),vec3(.62,.66,.71),cover),mix(lit,tex*.9,cover*.6));
  vec3 cg=mix(vec3(.25,.22,.33),vec3(1.,.56,.34),clamp(lit*.55+pow(mu,3.)*.75,0.,1.)*(1.-cover*.55));
  vec3 cn=mix(vec3(.030,.036,.055),vec3(.095,.090,.100),tex*.8+.12);
  vec3 cc=mix(cn,mix(cg,cd,smoothstep(1.,9.,sA)),day); c=mix(c,cc,w*.97)+disc*pow(1.-w,2.);
  c=mix(c,mix(cn*1.6,vec3(.52,.56,.61),day),clamp(rain*.30+mist*.75,0.,.9)*exp(-max(al,0.)/26.));
  // hills, hazier the further off they are, then the ground in front
  if(al<up){
    float hz=1.-exp(-far*.5/(13.-7.*rain)), f=fb(vec2(az*.55,al*2.1)+3.)*.8+ns(vec2(az*5.,al*11.))*.2; vec3 g=mix(vec3(.010,.014,.022),mix(vec3(.105,.130,.075),vec3(.260,.290,.150),smoothstep(.34,.66,f)),day)*(1.-.35*cover*day);
    g+=gold*vec3(.16,.06,.02)*open*(.4+.6*pow(mu,2.)); g=mix(g,mix(hor,cc,cover*.6)*.62,hz*.75);
    float b=clamp(-al/9.,0.,1.); g=mix(g,mix(vec3(.006,.009,.016),vec3(.045,.060,.050),day),smoothstep(-.1,.55,b));
    float eve=1.-smoothstep(-5.,1.5,sA);
    if(al<.5&&eve>.02){float fr=min(1.7,K/11.);vec2 u=vec2(az*fr+200.,al*fr+90.),i=floor(u);float k=h2(i+31.),town=smoothstep(.42,.75,ns(i*vec2(.16,.45)+5.))*smoothstep(-7.5,-3.,al);if(k>1.-.40*town){vec2 o=vec2(h2(i+2.),h2(i+5.))*.6+.2;float m=length((u-i-o)*K/fr);g+=vec3(1.,.66,.30)*(exp(-m*m*.55)+.10*exp(-m*.35))*eve*(.45+.55*h2(i+8.));}}
    c=mix(g,c,smoothstep(up-1.2/K,up,al));
  }
  if(rain>.01){for(int i=0;i<2;i++){float z=1.+float(i)*.8;vec2 u=(q+vec2(q.y*.16,T*(620.+z*260.)))/vec2(5.*z,120.*z);float k=h1(floor(u.x)*12.7+float(i)*3.1);float v=fract(u.y+k*7.);c+=vec3(.55,.62,.72)*step(1.-rain*.34,k)*smoothstep(.0,.25,v)*smoothstep(.55,.25,v)*(.05+.10*day)*step(.3,fract(u.x))*step(fract(u.x),.62);}}
  c=pow(max(c,0.),vec3(.92)); gl_FragColor=vec4(c+(h2(q+fract(T))-.5)/160.,1.);
}`;
  /* symbol from the station (02d fair, 04n cloudy, 40d recent showers...) to cloud and rain */
  function weather(e) {
    const k = parseInt(e.sky, 10), T = { 1: [.12, 0], 2: [.42, 0], 3: [.62, 0], 4: [.93, 0], 5: [.72, .8], 15: [.8, 0, .9], 40: [.70, .28], 46: [.97, .45], 9: [.97, .75], 10: [1, 1] }[k];
    if (T) return { cover: T[0], rain: T[1], mist: T[2] || 0 }; const c = e.cloud == null ? .6 : e.cloud / 100; return { cover: Math.min(.97, c), rain: k ? .4 : 0, mist: 0 };
  }
  function start(cv) {
    const gl = cv.getContext('webgl', { antialias: false, powerPreference: 'low-power' }); if (!gl || typeof SKYLINE === 'undefined') return null;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
    const N = 512, px = new Uint8Array(N * 4), S = SKYLINE.home, at = (l, i) => { const f = i / N * l.length, a = Math.floor(f), k = f - a; return l[a] * (1 - k) + l[(a + 1) % l.length] * k; };
    for (let i = 0; i < N; i++) { px[i * 4] = Math.round((at(S.up, i) / 20 + 10) * 4); px[i * 4 + 1] = Math.round(at(S.far, i)); }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const U = {}; for (const n of ['R', 'T', 'K', 'face', 'base', 'sA', 'sZ', 'cover', 'rain', 'mist']) U[n] = gl.getUniformLocation(pr, n);
    return {
      draw(ms, w, T, floor) {                                               // floor: how far up the picture the flat horizon sits, 0 to 1
        const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
        const dpr = Math.min(devicePixelRatio || 1, 1.6, Math.sqrt(1.1e6 / (W * H))), cw = Math.round(W * dpr), ch = Math.round(H * dpr); if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
        gl.viewport(0, 0, cw, ch); const s = sun(ms), up = Math.min(1, Math.max(0, (s.alt + 9) / 8)), follow = 183 + (Math.min(236, Math.max(132, s.az)) - 183) * .82 * up, deg = Math.min(92, Math.max(42, W / 13));
        gl.uniform2f(U.R, cw, ch); gl.uniform1f(U.T, T); gl.uniform1f(U.K, cw / deg); gl.uniform1f(U.face, follow); gl.uniform1f(U.base, ch * floor); gl.uniform1f(U.sA, s.alt); gl.uniform1f(U.sZ, s.az);
        gl.uniform1f(U.cover, w.cover); gl.uniform1f(U.rain, w.rain); gl.uniform1f(U.mist, w.mist); gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
  }
  return { sun, weather, start };
})();
