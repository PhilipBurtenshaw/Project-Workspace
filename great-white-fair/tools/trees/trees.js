const {chromium}=require('playwright');const fs=require('fs');
const L=[
 ['ashA','ash_medium',{branch:{sections:{0:8,1:5,2:3,3:2},segments:{0:8,1:5,2:3,3:3}},leaves:{count:9,size:4.1}},36330],
 ['oakA','oak_medium',{branch:{sections:{0:8,1:5,2:3,3:1},children:{0:8,1:5,2:3},segments:{0:8,1:5,2:3,3:3}},leaves:{count:9,size:3.9}},11],
 ['oakB','oak_large',{branch:{sections:{0:10,1:6,2:4,3:2},segments:{0:8,1:5,2:3,3:3}},leaves:{count:6,size:6.2}},29919],
 ['birch','aspen_medium',{branch:{sections:{0:10,1:5,2:3,3:2},segments:{0:8,1:4,2:3,3:3}},leaves:{count:22,size:3.4}},4242],
 ['pineA','pine_large',{branch:{sections:{0:10,1:4,2:3,3:2},segments:{0:7,1:3,2:3,3:3}},leaves:{count:13,size:3.5}},5],
 ['pineB','pine_medium',{branch:{sections:{0:10,1:4,2:3,3:2},segments:{0:7,1:3,2:3,3:3}},leaves:{count:15,size:2.3}},77],
 ['bush','bush_1',{branch:{sections:{0:3,1:3,2:3,3:2},segments:{0:3,1:3,2:3,3:3}},leaves:{count:9,size:3.2}},9]];
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium-1243/chrome-linux64/chrome'});const p=await b.newPage();p.on('pageerror',e=>console.log(e.message));
await p.goto('about:blank');await p.addScriptTag({path:'/tmp/trees.bundle.js'});const out={};
for(const [n,pr,o,s] of L){const t=await p.evaluate(([a,b,c])=>window.grow(a,b,c),[pr,o,s]);out[n]=t;let h=0,w=0;for(let i=0;i<t.l.p.length;i+=3){h=Math.max(h,t.l.p[i+1]);w=Math.max(w,Math.abs(t.l.p[i]))}console.log(n,'branch tris',t.b.i.length/3,'leaf tris',t.l.i.length/3,'h',h.toFixed(1),'w',w.toFixed(1))}
fs.writeFileSync('/tmp/trees.json',JSON.stringify(out));await b.close()})();
