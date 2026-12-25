/* ---------- a short lesson the first time someone walks: three things to try, one at a time ---------- */
const touch=matchMedia('(pointer:coarse)').matches,CK='great-white-fair-walk';let co=null;
const LESSON=[
 {n:'Walk',p:()=>touch?'Rest your left thumb on the left of the screen, then slide it up.':'Hold W or the up arrow to go forwards.',k:touch?'up':['W','\u2191']},
 {n:'Look around',p:()=>touch?'Now drag with your right thumb.':'Drag with the mouse, or hold the left or right arrow.',k:touch?'side':['\u2190','\u2192']},
 {n:'Say hello',p:()=>{let b=null,bd=1e9;for(const c of CAST){if((c.room||null)!==room)continue;const d=Math.hypot(c.x-me.x,c.z-me.z);if(d<bd){bd=d;b=c}}const go=touch?'tap Talk.':'press E.';if(!b||bd>45)return'Gold markers show who will talk. Walk up to one and '+go;let e=Math.atan2(b.x-me.x,b.z-me.z)-me.yaw;while(e>PI)e-=PI*2;while(e<-PI)e+=PI*2;const s=Math.abs(e)<.45?'straight ahead':Math.abs(e)>2.3?'behind you':e>0?'on your left':'on your right';return`${b.n} is ${s}, under the gold marker. Walk up and ${go}`},k:'mark'},
 {n:'Off you go',p:()=>'Walk up to a door to go inside.'+(touch?'':' Hold Shift to hurry.')+' You\u2019ll find this lesson again in About.'}];
const coachText=()=>{const s=LESSON[co.i];$('cN').textContent=(co.ok>0?'\u2713 ':'')+s.n;const t=s.p();if($('cP').textContent!==t)$('cP').textContent=t};
const coachStep=i=>{co={i,v:0,ok:0,y:me.yaw,t:0};const s=LESSON[i],k=$('cK');k.className=typeof s.k==='string'?'g '+s.k:'';k.replaceChildren(...(Array.isArray(s.k)?s.k.map(x=>{const e=document.createElement('kbd');e.textContent=x;return e}):[document.createElement('i')]));k.hidden=!s.k;$('cS').textContent=i<3?`${i+1} of 3`:'';$('cX').textContent=i<3?'Skip':'Close';coachText();$('coach').hidden=i===3&&!!talking;if(i===3)try{localStorage.setItem(CK,'1')}catch(e){}};
const coachEnd=done=>{if(done)try{localStorage.setItem(CK,'1')}catch(e){}co=null;$('coach').hidden=true};
const coachSeen=()=>{try{return!!localStorage.getItem(CK)}catch(e){return false}};
/* true once the visitor has really done the thing, not just read about it */
const coachTick=dt=>{if(!co)return;const i=co.i;if(co.ok>0){co.ok-=dt;if(co.ok<=0)coachStep(i+1);return}if(busy)return;
 if(i===0)co.v+=Math.hypot(me.vx,me.vz)*dt/3.2;else if(i===1){co.v+=Math.abs(me.yaw-co.y)/.8;co.y=me.yaw}else if(i===2){if(talking)co.v=1;co.t+=dt;if(co.t>.35){co.t=0;coachText()}}else{$('coach').hidden=!!talking;if(!talking)co.v+=dt/8;if(co.v>=1)coachEnd(1);return}
 if(i<2&&Array.isArray(LESSON[i].k)){const on=i?[keys.ArrowLeft,keys.ArrowRight]:[keys.KeyW,keys.ArrowUp];[...$('cK').children].forEach((e,j)=>e.classList.toggle('on',!!on[j]))}
 if(co.v>=1){co.ok=.8;coachText()}};
$('cX').onclick=()=>coachEnd(1);
