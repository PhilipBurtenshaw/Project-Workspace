const V=(x,y,z)=>new T.Vector3(x,y,z),cc={},col=h=>cc[h]||(cc[h]=new T.Color(h).convertSRGBToLinear()),tint=(h,m)=>{const c=col(h);return{r:c.r*m,g:c.g*m,b:c.b*m}};
/* a frame stands at x,z facing the way r points. Inside it, x runs along the wall, y up and z out */
const Fr=(x,z,r=0,y=0)=>new T.Matrix4().makeRotationY(r).setPosition(x,y,z),I=new T.Matrix4();
const WHITE='#f4ecda',TRIM='#fffaee',BASE='#e2d6bd',LEAD='#7b7f7d',DOME='#525b5e',GLASS='#33424f',SAND='#b7ab95',GRASS='#5f7440',WOOD='#8a6a48',DARK='#3a3431',ROOF='#a05a48',CLAY={'#a05a48':1,'#8a4d3b':1,'#c23b22':1,'#8b6b45':1,'#a5533b':1,'#7b6250':1,'#6d5347':1};
class Batch{
 constructor(){this.P=[];this.N=[];this.C=[];this.K=[]}
 v(F,p,n,c,k){const e=F.elements;this.P.push(e[0]*p[0]+e[4]*p[1]+e[8]*p[2]+e[12],e[1]*p[0]+e[5]*p[1]+e[9]*p[2]+e[13],e[2]*p[0]+e[6]*p[1]+e[10]*p[2]+e[14]);this.N.push(e[0]*n[0]+e[4]*n[1]+e[8]*n[2],e[1]*n[0]+e[5]*n[1]+e[9]*n[2],e[2]*n[0]+e[6]*n[1]+e[10]*n[2]);this.C.push(Math.sqrt(c.r)*255,Math.sqrt(c.g)*255,Math.sqrt(c.b)*255,k*12);if(this.W)this.W.push(...(this.uv||[0,0]))}
 tri(F,a,b,d,c,k=0,n){if(k===3&&typeof c==='string')k=CLAY[c]?12:c===DOME?15:3;c=typeof c==='string'?col(c):c;if(!n){const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];const l=Math.hypot(...n)||1;n=n.map(q=>q/l)}this.v(F,a,n,c,k);this.v(F,b,n,c,k);this.v(F,d,n,c,k)}
 quad(F,a,b,d,e,c,k,n){this.tri(F,a,b,d,c,k,n);this.tri(F,a,d,e,c,k,n)}
 box(F,x,y,z,w,h,d,c,k=0){const a=x-w/2,b=x+w/2,e=y+h,f=z-d/2,g=z+d/2;
  this.quad(F,[a,y,g],[b,y,g],[b,e,g],[a,e,g],c,k,[0,0,1]);this.quad(F,[b,y,f],[a,y,f],[a,e,f],[b,e,f],c,k,[0,0,-1]);this.quad(F,[b,y,g],[b,y,f],[b,e,f],[b,e,g],c,k,[1,0,0]);this.quad(F,[a,y,f],[a,y,g],[a,e,g],[a,e,f],c,k,[-1,0,0]);this.quad(F,[a,e,g],[b,e,g],[b,e,f],[a,e,f],c,k,[0,1,0]);if(y>.3)this.quad(F,[a,y,f],[b,y,f],[b,y,g],[a,y,g],c,k,[0,-1,0])}
 /* a turned shape: rows of [radius, height] */
 turn(F,x,z,pr,c,k=0,n=12,flat){if(k===3)k=CLAY[c]?12:c===DOME?15:3;c=typeof c==='string'?col(c):c;for(let j=0;j<pr.length-1;j++){const[r0,y0]=pr[j],[r1,y1]=pr[j+1],s=Math.hypot(y1-y0,r0-r1)||1,ny=(r0-r1)/s,nr=(y1-y0)/s;for(let i=0;i<n;i++){const o=flat?.5:0,a=(i+o)/n*PI*2,b=(i+1+o)/n*PI*2,m=(a+b)/2,pt=(r,y,t)=>[x+Math.sin(t)*r,y,z+Math.cos(t)*r],nn=t=>flat?[Math.sin(m)*nr,ny,Math.cos(m)*nr]:[Math.sin(t)*nr,ny,Math.cos(t)*nr];
  const A=pt(r0,y0,a),B=pt(r0,y0,b),C=pt(r1,y1,b),D=pt(r1,y1,a);if(r0>1e-3){this.v(F,A,nn(a),c,k);this.v(F,B,nn(b),c,k);this.v(F,C,nn(b),c,k)}if(r1>1e-3){this.v(F,A,nn(a),c,k);this.v(F,C,nn(b),c,k);this.v(F,D,nn(a),c,k)}}}}
 col(F,x,y,z,r,h,c=TRIM){this.box(F,x,y,z,r*2.9,r*.7,r*2.9,c);this.turn(F,x,z,[[r*1.05,y+r*.7],[r*.88,y+h-r*.9],[r*1.35,y+h-r*.5]],c,0,9);this.box(F,x,y+h-r*.5,z,r*2.8,r*.5,r*2.8,c)}
 /* round-topped opening, flat */
 pane(F,x,y,z,w,h,c,k){const r=w/2,s=y+h-r,a=[[x-r,y,z],[x+r,y,z]];for(let i=0;i<=8;i++){const t=i/8*PI;a.push([x+Math.cos(t)*r,s+Math.sin(t)*r,z])}for(let i=1;i<a.length-1;i++)this.tri(F,a[0],a[i],a[i+1],c,k,[0,0,1])}
 /* raised moulding round it */
 ring(F,x,y,z,w,h,t,d,c=TRIM,k=0){const r=w/2,s=y+h-r,a=[[x+r,y,x+r+t,y]];for(let i=0;i<=8;i++){const u=i/8*PI,p=Math.cos(u),q=Math.sin(u);a.push([x+p*r,s+q*r,x+p*(r+t),s+q*(r+t)])}a.push([x-r,y,x-r-t,y]);for(let i=0;i<a.length-1;i++){const p=a[i],q=a[i+1];this.quad(F,[p[0],p[1],z+d],[p[2],p[3],z+d],[q[2],q[3],z+d],[q[0],q[1],z+d],c,k,[0,0,1]);this.quad(F,[p[2],p[3],z+d],[p[2],p[3],z],[q[2],q[3],z],[q[2],q[3],z+d],c,k);this.quad(F,[p[0],p[1],z],[p[0],p[1],z+d],[q[0],q[1],z+d],[q[0],q[1],z],c,k)}}
 gable(F,x,y,z,w,h,d,c,k=0,rc,rk){const a=x-w/2,b=x+w/2,f=z-d/2,g=z+d/2;this.tri(F,[a,y,g],[b,y,g],[x,y+h,g],c,k,[0,0,1]);this.tri(F,[b,y,f],[a,y,f],[x,y+h,f],c,k,[0,0,-1]);this.quad(F,[b,y,g],[b,y,f],[x,y+h,f],[x,y+h,g],rc||c,rk??k);this.quad(F,[a,y,f],[a,y,g],[x,y+h,g],[x,y+h,f],rc||c,rk??k)}
 beam(F,a,b,r,c,k=0){const A=V(...a),D=V(...b).sub(A),l=D.length();D.normalize();const U=(Math.abs(D.y)>.9?V(1,0,0):V(0,1,0)).cross(D).normalize(),W=D.clone().cross(U),p=(s,t,e)=>[A.x+D.x*e+(U.x*s+W.x*t)*r,A.y+D.y*e+(U.y*s+W.y*t)*r,A.z+D.z*e+(U.z*s+W.z*t)*r],q=[[-1,-1],[1,-1],[1,1],[-1,1]];for(let i=0;i<4;i++){const m=q[i],n=q[(i+1)%4];this.quad(F,p(...m,0),p(...n,0),p(...n,l),p(...m,l),c,k)}}
 /* carved work: a flat panel carrying a piece of the ornament sheet. u0..v1 say which piece */
 orn(F,p,uv,n,c=TRIM){const q=typeof c==='string'?col(c):c;this.W=this.W||[];for(const j of[0,1,2,0,2,3]){this.uv=uv[j];this.v(F,p[j],n,q,0)}}
 geo(){const g=new T.BufferGeometry(),n=this.N,i8=new Int8Array(n.length/3*4);for(let i=0,j=0;i<n.length;i+=3,j+=4){i8[j]=n[i]*127;i8[j+1]=n[i+1]*127;i8[j+2]=n[i+2]*127}
  g.setAttribute('position',new T.Float32BufferAttribute(this.P,3));g.setAttribute('normal',new T.InterleavedBufferAttribute(new T.InterleavedBuffer(i8,4),3,0,true));g.setAttribute('acol',new T.BufferAttribute(new Uint8Array(this.C),4,true));if(this.W)g.setAttribute('uv',new T.Float32BufferAttribute(this.W,2));this.P=this.N=this.C=null;return g}
}
