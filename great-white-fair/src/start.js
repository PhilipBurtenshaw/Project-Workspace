/* ---------- renderer and the values every shader shares ---------- */
const ren=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',stencil:false});ren.outputEncoding=T.LinearEncoding;ren.toneMapping=T.NoToneMapping;ren.info.autoReset=false;
document.body.prepend(ren.domElement);const cvs=ren.domElement,gl=ren.getContext(),scene=new T.Scene(),cam=new T.PerspectiveCamera(46,1,.25,4600);
const VM=AS.vol,SUN=V(-.5,.58,-.866).normalize(),g3=a=>`vec3(${a.map(v=>v.toFixed(5)).join(',')})`,f1=v=>v.toFixed(5);
/* the light volume: where it sits, how bright it is, and the open-sky value outside it. RA and RB turn each sky so its sun lines up */
const D={DUSK:g3(VM.dusk),RA:f1(VM.ra),RB:f1(VM.rb),LKZ:f1(LAKE_Z)};
const tx2=(b,o={})=>{const t=new T.Texture(b);Object.assign(t,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,...o});t.needsUpdate=true;return t};
const strip=(b,n)=>{const c=document.createElement('canvas');c.width=b.width;c.height=b.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0);const d=x.getImageData(0,0,b.width,b.height).data;c.width=c.height=1;return[new Uint8Array(d.buffer),b.width,b.height/n,n]};
const arr=b=>{const t=new T.DataArrayTexture(...strip(b,8));Object.assign(t,{format:T.RGBAFormat,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,anisotropy:Math.min(8,ren.capabilities.getMaxAnisotropy())});t.needsUpdate=true;return t};
const vol=(b,n=VM.n[2])=>{const t=new T.Data3DTexture(...strip(b,n));Object.assign(t,{format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter});t.needsUpdate=true;return t};
const shRT=(n)=>{const d=new T.DepthTexture(n,n,T.UnsignedIntType);d.minFilter=d.magFilter=T.LinearFilter;return new T.WebGLRenderTarget(n,n,{format:T.RedFormat,depthTexture:d,generateMipmaps:false})};
const SH=shRT(Math.min(4096,ren.capabilities.maxTextureSize)),DY=shRT(2048);
const U={uT:{value:0},uN:{value:0},uW:{value:0},uFar:{value:0},uIn:{value:0},uVo:{value:.75},uSh:{value:1},VLO:{value:new T.Vector2(...VM.lo)},VSZ:{value:new T.Vector2(...VM.sz)},VDP:{value:VM.n[2]},VLG:{value:Math.log(1+VM.top/3)},VMA:{value:V(...VM.mA)},VMB:{value:V(...VM.mB)},OPA:{value:V(...VM.oA)},OPB:{value:V(...VM.oB)},uSun:{value:SUN},uSunC:{value:V(0,0,0)},uEye:{value:V(0,0,0)},shP:{value:new T.Matrix4()},dyP:{value:new T.Matrix4()},dyR:{value:.001},shM:{value:SH.depthTexture},dyM:{value:DY.depthTexture},
 lA:{value:vol(AS.v0)},lB:{value:vol(AS.v1)},lC:{value:vol(AS.v2)},lD:{value:vol(AS.v3)},skA:{value:tx2(AS.skyD,{wrapS:T.RepeatWrapping})},skB:{value:tx2(AS.skyN,{wrapS:T.RepeatWrapping})},tC:{value:arr(AS.tc)},tN:{value:arr(AS.tn)},tO:{value:tx2(AS.orn,{wrapS:T.RepeatWrapping,anisotropy:8})},tL:{value:tx2(AS.leaf,{anisotropy:4})},iA:{value:null},iB:{value:null}};
const BASEV=[U.lA.value,U.lB.value,U.lC.value,U.lD.value];
const SUNC=V(1,.885,.71).multiplyScalar(VM.sun);
/* light that adds, and mist that covers, both leaving the stored distance alone */
const ADD={transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor},MIX={...ADD,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor};
