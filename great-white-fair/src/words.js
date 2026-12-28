
/* ---------- links that leave the page, the written version, and a closer look at a picture ----------
   This part needs no 3D, so the written version still opens on a device that cannot draw the fair. */
const el_=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
const LIB_='https://digital.library.villanova.edu/',AWAY='great-white-fair-away';
/* phones often drop a heavy page while another one is open, so remember the spot before leaving */
const goingAway=()=>{try{localStorage.setItem(AWAY,JSON.stringify({t:Date.now(),s:window.fair&&fair.state()}))}catch(e){}};
const cameBack=()=>{try{const a=JSON.parse(localStorage.getItem(AWAY));localStorage.removeItem(AWAY);return a&&Date.now()-a.t<108e5?a.s:null}catch(e){return null}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&window.fair)cameBack()});
/* A picture we hold a copy of opens inside the page. Anything else is a link out, with the page it comes from beside it.
   COPIES is the switch. While it is false the 21 pictures from 1907 are links to their owners' sites, and the page needs no a/i_card_ files. */
const COPIES=false,isPic=x=>COPIES&&x[1].startsWith('pic:');
const ARCH={artview:'ireland-dublin2/0647',caninside:'ireland-dublin/1719',french:'ireland-dublin2/0662',somgate:'ireland-dublin2/0645',terrace:'ireland-dublin/1718'};
const archPage=k=>'https://www.archiseek.com/'+(k==='french'?'1907-french-pavilion-irish-international-exhibition-dublin/':'1907-irish-international-exhibition-dublin/');
const away=(t,h,l,c)=>{const a=el_('a',t,c);a.href=h;a.target='_blank';a.rel='noopener';a.setAttribute('aria-label',l+' (opens outside this page)');const i=el_('i',' \u2197');i.setAttribute('aria-hidden','true');a.append(i);a.addEventListener('click',goingAway);return a};
const linkOut=([t,u,s0])=>{if(u.startsWith('pic:')){const k=u.slice(4);if(!COPIES)return linkOut(+k?[t,LIB_+'Item/vudl:'+k]:[t,'https://www.archiseek.com/wp-content/gallery/'+ARCH[k]+'.jpg',archPage(k)]);const b=el_('button',t,'see');b.onclick=()=>showPic('old',k);return b}
 const n=u.startsWith(LIB_+'Item/vudl:')?+u.split(':').pop():0,s=el_('span',null,'out');
 const add=(t,h,l,c)=>s.append(away(t,h,l,c));
 add(t,n?LIB_+'files/vudl:'+(n===672216?'672258/MASTER':n+2+'/LARGE'):u,t);if(n||s0)add('Source',n?u:s0,t+': the source, '+(n?'Villanova University Digital Library':/archiseek/.test(s0)?'Archiseek':'the Bram Stoker Estate'),'src');return s};
const linksOf=p=>[p.w,p.l,...(p.ls||[])].filter(Boolean).sort((a,b)=>isPic(b)-isPic(a));
const AWAYNOTE='Links marked \u2197 open outside this page. Come back here and you\u2019ll be in the same spot.';
const openD=d=>{for(const k in window.fairKeys||{})fairKeys[k]=0;d.showModal();d.scrollTop=0};
/* the whole fair in writing: places, people and what they say */
const words=()=>{const d=$('words'),b=$('wBody');if(!b.children.length||window.fair&&!b.dataset.full){b.replaceChildren();if(window.fair)b.dataset.full=1;
 const sec=(h,x)=>{const s=el_('section');s.append(el_('h2',h));if(x)s.append(el_('p',x));b.append(s);return s};
 const row=(s,p)=>{const l=linksOf(p);if(!l.length)return;const u=el_('ul');for(const x of l){const i=el_('li');i.append(linkOut(x));u.append(i)}s.append(u)};
 b.append(el_('p','Ballsbridge, May to November 1907. Everything the 3D fair tells you is written here, place by place. '+(COPIES?'The old pictures open here. ':'')+AWAYNOTE));
 const s=sec('The places');for(const p of PLACES){const a=el_('article');a.append(el_('h3',p.n),el_('p',p.p));if(p.h)a.append(el_('p',p.h,'how'));if(window.fair){const q=el_('button','See it in 3D');q.setAttribute('aria-label','See '+p.n+' in 3D');q.onclick=()=>{d.close();fair.show(p)};a.append(q)}row(a,p);s.append(a)}
 if(window.fair){const s=sec('The people','They are invented. What they tell you comes from the sources linked under each one.');for(const c of fair.CAST){const a=el_('article');a.append(el_('h3',c.n+', '+c.r[0].toLowerCase()+c.r.slice(1)),el_('p','\u201c'+c.hi+'\u201d'));const l=el_('dl');for(const[q,r]of c.say)if(r)l.append(el_('dt',q),el_('dd',r));a.append(l);if(c.h)a.append(el_('p',c.h,'how'));row(a,c);s.append(a)}}
 const e=sec('What is left today','The lake is the duck pond in Herbert Park, and a bandstand survives in the park too. Another went to Bray, and some small pavilions were used again elsewhere. The rest was sold off.');row(e,{ls:[['What became of it','https://www.archiseek.com/1907-irish-international-exhibition-dublin/']]})}
 openD(d)};
$('wX').onclick=()=>$('words').close();$('goWords').onclick=words;
/* ---------- the 1907 pictures: copies kept with the page, each with its credit and a link to whoever holds it ----------
   [file, title, what it is, what it shows, anything worth adding]. Numbers are Villanova item numbers, the rest are Archiseek's. */
const OLD=[
['658769','The official plan','Block plan, 1907','A black and white plan of the grounds. The main entrance is on the left, the cross-shaped Grand Central Palace and the round bandstand are in the middle, the lake is above them, and a long avenue runs right to the Morehampton Road entrance.'],
['658505','Main entrance','Postcard, 1907','Two domed towers either side of a great arch, with steps down to the road. An open-topped tram, a horse and carriage and a few people are in front.'],
['658691','Concert hall and restaurant','Postcard, 1907','A long white building with a large arched window and flags along the roof. Visitors stroll up a wide path between flower beds.'],
['658697','Inside the concert hall','Postcard, 1907','Rows of wooden chairs under a curved timber roof, facing an orchestra and a tall organ. People in hats fill some of the seats.'],
['658781','The opening ceremony','Magazine photograph by Lafayette, Dublin, May 1907','A packed concert hall. Men in uniform and robes stand on the stage in front of a choir and the organ.'],
['658757','The Palace from the water chute','Postcard, 1907','The Grand Central Palace seen from above: a dark dome, white wings reaching out to each side, and gardens in front.'],
['658613','The water chute','Postcard, 1907','A steep wooden slope runs down into the lake. A boat has just hit the water, and empty boats are tied up beside it.'],
['658625','The view down the chute','Postcard, 1907','Looking down the rails to the lake. A boat waits on the slope, there is a white bridge beyond it, and the Palace of Fine Arts is in the distance.'],
['658673','The lake and the Irish village','Postcard, 1907','A small white temple on an island, a launch, a white bridge full of people, and long black and white timber halls with red roofs behind.'],
['artview','The view from the Art Gallery','Postcard, 1907','Wide paths and lawns lead to the domed Palace, with the lake on the right and the bandstand and French Pavilion in the distance.'],
['658745','The Helter Skelter','Postcard, 1907','A painted lighthouse with a slide winding round it and a Union flag on top. A crowd waits at a white fence.'],
['somgate','The Somali Village entrance','Postcard, 1907','A crowd queues at a gateway with two green-topped towers and the sign Somali Village.','People from British Somaliland lived behind this gate, and visitors paid to look at them.'],
['658685','The power house','Postcard, 1907','Inside the Machinery Hall: a great steam engine, thick white pipes overhead and a tiled floor behind a railing.'],
['658547','The promenade','Postcard, 1907','The bandstand with its clock tower and curved rows of seats. The Machinery Hall is on the left, the Canadian Pavilion and Palace Restaurant on the right, and the avenue runs away between them.'],
['658793','The bandstand','Magazine photograph by Chancellor, 1907','Women in long pale dresses walk past a seated crowd. Behind them are the bandstand and the Palace, hung with bunting.'],
['658541','The Palace Restaurant','Postcard, 1907','A long cream building with arches below and a balcony above, seen across the bandstand.'],
['terrace','The restaurant terrace','Postcard, 1907','A curling lamp post and a wide path beside the arches of the Palace Restaurant, with the bandstand on the left.'],
['658709','The Canadian Pavilion','Postcard, 1907','A black and white timber hall with a steep red roof, turrets at the corners, and Canada over the door.'],
['658703','Soldiers on the avenue','Postcard, 1907','Two lines of soldiers in red coats stand along the avenue as horses and carriages pass the Canadian Pavilion.'],
['caninside','Inside the Canadian Pavilion','Photograph, 1907','Glass cases on both sides, landscape pictures on the walls, and a large portrait over an arch.'],
['french','The French Pavilion','Photograph, 1907','A low white hall with a tall arched doorway, a small tower and tricolour flags.']];
const SCENES=['Dunes under a wide sky','Big trees in a green field','Rocks at low tide','The old tree in the farm field','Evening over the harbour','Cloud coming down on the headland','A field after harvest','A still lake','Two trees on a green slope','Low sun on wet rocks','Sunset behind the meadow','The Grand Central Palace from the gardens','A farm track in the mist','Looking down on the bay','Green hills and tall cloud','Open water','A footbridge in the woods','The edge of the wood','Dusk at sea','Fair weather clouds over the plain','A green hill','A wide field in summer','Trees on open ground','A cove in the evening'];
/* one viewer for both sets: the 1907 pictures, and the stand-ins on the gallery walls */
const PS={old:{n:OLD.length,back:'Back to the fair',at:i=>{const[k,t,w,a,x]=OLD[i],v=+k;return{t,a,src:'a/i_card_'+k+'.jpg',p:w+(v?', from the Johann Albert Norstedt collection, Falvey Library, Villanova University.':'. This copy is from Archiseek.')+(x?' '+x:''),
  s:v?['See it at the library',LIB_+'Item/vudl:'+k]:['See it on Archiseek',archPage(k)]}}},
 gal:{n:SCENES.length,back:'Back to the gallery',at:i=>({t:SCENES[i],a:'A painted-looking picture: '+SCENES[i][0].toLowerCase()+SCENES[i].slice(1)+'.',src:'a/i_g'+i+'.jpg',p:'A stand-in made for this page, not a painting from 1907. The real walls held work by Lavery, Orpen and Osborne, among others.'})}};
let ps_='old',pi_=0,big_=false;
const zoom=(v,x=.5,y=.5)=>{big_=v;const b=$('pV');b.classList.toggle('big',v);$('pZ').textContent=v?'Zoom out':'Zoom in';if(v){b.tabIndex=0;b.scrollTo((b.scrollWidth-b.clientWidth)*x,(b.scrollHeight-b.clientHeight)*y)}else b.removeAttribute('tabindex')};
const showPic=(s,k)=>{const S=PS[s],d=$('pic'),i=$('pImg'),m=typeof k==='string'?OLD.findIndex(o=>o[0]===k):(k+S.n)%S.n,o=S.at(m);ps_=s;pi_=m;d.className=s;zoom(false);
 i.classList.add('wait');i.onload=i.onerror=()=>i.classList.remove('wait');i.alt=o.a;i.src=o.src;$('pN').textContent=o.t;$('pT').textContent=o.p;$('pC').textContent=(m+1)+' of '+S.n;
 $('pS').replaceChildren(...(o.s?[away(...o.s,o.s[0])]:[]));if(!d.open){$('pX').textContent=$('words').open?'Back to reading':S.back;openD(d);$('pX').focus()}new Image().src=S.at((m+1)%S.n).src};
const closer=k=>showPic('gal',k);
$('pX').onclick=()=>$('pic').close();$('pP').onclick=()=>showPic(ps_,pi_-1);$('pF').onclick=()=>showPic(ps_,pi_+1);$('pZ').onclick=()=>{zoom(!big_);if(big_)$('pV').focus({preventScroll:true})};
$('pImg').onclick=e=>{const r=e.target.getBoundingClientRect();zoom(!big_,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)};
$('pic').addEventListener('keydown',e=>{if(big_)return;if(e.key==='ArrowLeft')showPic(ps_,pi_-1);else if(e.key==='ArrowRight')showPic(ps_,pi_+1)});
