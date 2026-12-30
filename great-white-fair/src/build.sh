#!/bin/bash
# Joins the parts in this folder into ../index.html
set -e
cd "$(dirname "$0")"
{ sed '/^\/\*FONTS:/r fonts.css' head2.html; echo '<script>
{
const $=i=>document.getElementById(i),PI=Math.PI,calm=matchMedia("(prefers-reduced-motion:reduce)").matches;
const fail=m=>{$("go").textContent=m};
let T;
const THREE_SRC="https://cdn.jsdelivr.net/npm/three@0.147.0/build/three.min.js";
const lib=()=>new Promise((ok,no)=>{if(window.THREE)return ok();const s=document.createElement("script");s.src=THREE_SRC;s.onload=ok;s.onerror=()=>{s.remove();no(new Error("library"))};document.head.append(s)});
'; cat data.js words.js glsl.js; echo '
function build(AS){'; cat batch.js start.js; cat geo.js lamps.js; echo 'const p3=V(0,0,0);'; cat surf.js leaf.js world2.js crowd.js world3.js; 
cat crowd2.js people.js cast.js rooms.js tail2.js post.js tour.js coach.js main.js; cat <<'J'
}
/* ---------- fetch the scans, skies and light, then build ---------- */
const FILES={skyD:'sky_day.jpg',skyN:'sky_dusk.jpg',tc:'tex_c.jpg',tn:'tex_n.jpg',leaf:'leaf.jpg',tree:'tree.jpg',trees:'trees.json',orn:'orn.jpg',v0:'v0.jpg',v1:'v1.jpg',v2:'v2.jpg',v3:'v3.jpg',vol:'vol.json'},SIZE=/*SIZE*/4e6;let got=0;
const grab=async f=>{const r=await fetch('a/'+f);if(!r.ok)throw Error(f);const q=[],d=r.body?.getReader?.();if(!d)return r.blob();for(;;){const{done,value}=await d.read();if(done)break;q.push(value);got+=value.length;fail('Raising the dome… '+Math.min(99,Math.round(got/SIZE*100))+'%')}return new Blob(q)};
const pic=async b=>{const i=new Image();i.src=URL.createObjectURL(b);await i.decode();return i};
const start=async()=>{const A={};await Promise.all(Object.entries(FILES).map(async([k,f])=>{const b=await grab(f);A[k]=/json$/.test(f)?JSON.parse(await b.text()):await pic(b)}));fail('Opening the gates…');
 /* the crowd and the paintings follow once the fair itself is in, so nobody waits at the door for them */
 const after=async(f,h)=>{const r=await fetch('a/'+f);if(!r.ok)throw Error(f);return h(r)};A.people=after('crowd.json',r=>r.json());A.people.catch(()=>{});A.pics=after('pics.jpg',async r=>pic(await r.blob())).catch(()=>null);
 await new Promise(r=>setTimeout(r,40));window.fair=build(A)};
/* the 3D is heavy, so it is only fetched and built once someone asks for it */
const IDS=['go','goLook','goWalk','goRide'];let going=false;
const open3d=id=>{if(going)return;going=true;for(const i of IDS)$(i).disabled=true;fail('Raising the dome…');
 /* back to daylight while it loads, because the 3D opens by day */
 $('intro').classList.add('going');$('intro').classList.remove('night');
 /* phones only allow sound to begin from a tap, so claim it now */
 const C=window.AudioContext||window.webkitAudioContext;if(C&&id){window.fairAC=new C();window.fairAC.resume?.()}
 lib().then(()=>{T=window.THREE;return start()}).then(()=>{/* two frames first, so the camera is in place before a tour or walk sets off from it */
  if(id)requestAnimationFrame(()=>requestAnimationFrame(()=>$(id).click()))}).catch(e=>{console.error(e);fail(e.message==='library'?'The 3D library did not load. Check your connection and reload.':'This device could not open the 3D view')})};
{for(const i of IDS){$(i).disabled=false;$(i).onclick=()=>open3d(i)}
 /* someone coming back from an outside link gets their spot back, and the test scripts need the fair at once */
 let back=false;try{back=!!localStorage.getItem(AWAY)}catch(e){}
 if(back||window.WF_TEST)open3d()}
}
</script>
</body>
</html>
J
} > ../index.html
# the opening page shows download progress, so it needs the size of what it fetches (room files load later)
S=$(ls ../a/* | grep -vE '/(i_|crowd|pics)' | xargs cat | wc -c | tr -d ' ')
sed "s#/\*SIZE\*/4e6#$S#" ../index.html > ../index.tmp
mv ../index.tmp ../index.html
ls -la ../index.html
