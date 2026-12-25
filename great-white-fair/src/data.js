/* ---------- the plan. Everything is placed by its position on the official block plan ----------
   P(x,y) turns plan units into metres, with the dome at 0,0. One unit is 2.35 feet, set by the
   900 foot Palace of Mechanical Arts. Q reads the enlarged centre of the same plan. */
const S=.716,P=(x,y)=>[(x-545.3)*S,(y-545.3)*S],Q=(x,y)=>P(210+x/3,280+y/3);
const LAKE_Z=(387-545.3)*S,WATER=-.55,CH0=-140,CH1=-97,CHT=17.6;
/* north on the plan points down and a little left */
const SOUTH=Math.atan2(-.87,.5);

const LAWNS=[
 [430,370,545,372,572,400,602,408,462,549,430,530],[622,426,718,520,610,628,487,563],[655,408,884,408,884,458,788,458,740,498],
 [908,410,945,428,1000,436,1000,460,908,460],[1022,437,1080,425,1115,410,1115,460,1022,460],[1140,412,1365,412,1277,503,1236,462,1140,460],
 [1390,434,1390,580,1365,588,1297,522],[1413,420,1470,390,1525,362,1525,600,1490,592,1413,582],[1533,338,1560,340,1578,365,1578,610,1560,632,1533,625],
 [1418,68,1440,62,1525,30,1525,300,1480,270,1418,238],[1533,25,1578,25,1578,280,1560,300,1533,300],
 [862,522,998,522,998,608,938,608],[1022,525,1155,525,1078,608,1022,608],
 [465,588,597,655,597,762,465,762,425,718,425,625],[465,828,597,828,597,935,428,1023,425,870],
 [605,962,705,1065,625,1143,425,1090,425,1052],[720,1080,780,1138,796,1138,796,1198,760,1198,648,1153],
 [714,615,770,680,745,705,670,660],[662,692,745,712,722,762,662,762],[662,830,720,830,745,885,662,898],[670,930,745,893,770,912,715,970],
 [933,988,992,988,992,1073,852,1073],[1018,988,1075,988,1155,1073,1018,1073],
 [869,1136,995,1136,995,1178,869,1178],[1022,1136,1155,1136,1155,1178,1022,1178],
 [1272,1094,1348,1172,1230,1178,1230,1138],[1362,1005,1382,1015,1382,1160,1292,1074],[1232,1202,1382,1202,1382,1264,1232,1264],
 [1408,1012,1450,1005,1522,970,1522,1040,1408,1040],[1412,1066,1520,1066,1520,1178,1412,1178],[1412,1200,1520,1200,1520,1264,1412,1264],
 [460,180,705,182,705,228,600,226,560,245,530,280,465,280,420,268,420,225],[725,184,888,184,888,230,725,230],
 [905,190,945,180,970,140,970,72,1116,72,1116,234,1060,212,1012,204,960,212,905,230],
 [1140,80,1160,74,1225,130,1218,150,1140,150],[1205,76,1258,76,1258,108,1240,115],[1278,76,1334,76,1298,116,1278,108],[1370,80,1392,90,1392,150,1318,152,1313,130],
 [1140,170,1215,173,1225,195,1256,212,1256,234,1140,232],[1316,173,1392,173,1392,234,1278,234,1278,212,1305,200]].map(a=>{const o=[];for(let i=0;i<a.length;i+=2)o.push(Q(a[i],a[i+1]));return o});
for(const y of[500,568])for(const[a,b]of[[745,780],[787,875],[883,973],[981,1068],[1075,1148]])LAWNS.push([[a,y],[b,y],[b,y+25],[a,y+25]].map(q=>P(...q)));
LAWNS.push([[557,255],[610,255],[610,295],[557,295]].map(q=>P(...q)));
/* paths people walk: named points, and which join up */
const N={A:[343,546],B:[418,546],C:[455,546],D:[421,417],E:[368,467],F:[455,453],G:[347,482],H:[423,493],F2:[455,638],H2:[423,598],G2:[347,628],
 q0:[421,411],q1:[506,411],q2:[547,420],q3:[588,411],q4:[668,412],r2:[507,441],r3:[547,441],r4:[588,441],r5:[634,449],t1:[547,488],
 y0:[424,362],y1:[509,362],y2:[547,352],y3:[586,362],y4:[676,362],z0:[345,362],
 u1:[640,470],v0:[621,546],v1:[637,507],v2:[676,491],v3:[715,507],v4:[731,546],v5:[715,585],v6:[676,602],v7:[637,585],a1:[830,546],a2:[980,546],a3:[1130,546],
 s1:[547,604],s2:[547,648],w1:[470,648],w3:[620,648],x1:[486,677],x2:[547,677],x3:[606,677],i1:[584,300],i2:[584,246],i3:[640,250],i4:[690,262],i5:[760,262],i6:[930,232],j1:[665,362],j2:[690,300]};
const LINKS='A-B B-C A-G A-G2 G-E E-D D-F H-F B-H B-H2 H2-F2 D-q0 q0-q1 q1-q2 q2-q3 q3-q4 F-r2 r2-r3 r3-r4 r4-r5 q1-r2 q3-r4 q2-r3 r3-t1 q1-y1 q3-y3 y0-y1 y1-y2 y2-y3 y3-y4 y0-z0 z0-G r5-u1 u1-v1 v0-v1 v1-v2 v2-v3 v3-v4 v4-v5 v5-v6 v6-v7 v7-v0 v4-a1 a1-a2 a2-a3 s1-s2 s2-w1 s2-w3 w1-F2 w3-v7 w1-x1 x1-x2 x2-x3 x3-w3 s2-x2 y3-i1 i1-i2 i1-i3 i3-i4 i4-i5 i5-i6 y4-j1 j1-j2 j2-i4 q4-v2'.split(' ').map(s=>s.split('-'));

const PLACES=[
 {k:'palace',n:'Grand Central Palace',t:[0,14,0],az:-1.72,el:.3,d:175,p:'The heart of the fair: an eight-sided hall about 200 feet across, under a dome 150 feet high, with four long wings. It looks like stone. It was galvanised iron and wood, faced with plaster.',h:'Sizes and position are on record, and three postcards show it up close.',l:['See the view from the chute','vudl:658757']},
 {k:'chute',n:'Water chute',t:[-112,6,-113],az:.62,el:.25,d:86,p:'Boats were hauled up, then let go. They shot down the rails and skimmed out across the lake. Bram Stoker, who wrote about the fair, called it the largest chute yet built in the country.',h:'Drawn from a photograph. The height of about 58 feet is my estimate.',l:['See the 1907 photograph','vudl:658613'],ride:1},
 {k:'lake',n:'Lake',t:[4,4,-98],az:2.5,el:.24,d:118,p:'Dug for the fair, with white bridges and a little temple on an island. This is the part you can still visit: it became the duck pond in Herbert Park.',h:'The shape comes from the plan. The bridges and temple come from postcards.',l:['See the lake in colour','vudl:658673']},
 {k:'band',n:'Bandstand',t:[93.6,4,1],az:.95,el:.13,d:46,p:'The place to be seen, in your best hat. Rows of chairs faced a bandstand with a bell-shaped roof and a clock tower on top.',h:'Drawn from a magazine photograph of the crowd.',l:['See the photograph','vudl:658793']},
 {k:'ind',n:'Palace of Industries',t:[0,5,122],az:-2.9,el:.3,d:92,p:'A hall of 300 by 170 feet for the makers and manufacturers, straight behind the dome.',h:'Size and position are on record. I had no clear picture of the front, so its details are a guess.'},
 {k:'art',n:'Palace of Fine Arts',t:[157,6,-113],az:-1.62,el:.2,d:105,p:'A long, plain Florentine front looking down the lake. Inside were five halls of paintings and about 35,000 square feet of floor.',h:'The front follows a postcard taken from the top of the water chute.',l:['See that view','vudl:658625']},
 {k:'mech',n:'Machinery Hall',t:[300,6,-54],az:-.5,el:.22,d:190,p:'The Palace of Mechanical Arts ran for 900 feet. It was full of engines and dynamos, and it held full-size copies of the furnaces from the battleship Dreadnought.',h:'Length and position are on record. The front is a guess.'},
 {k:'vil',n:'Irish village',t:[29,4,-222],az:.35,el:.24,d:88,p:'The Home Industries section had black and white timber halls with red roofs, a village green, a caf\u00e9 and even a village hospital.',h:'The layout is on the plan. The timber halls follow a coloured postcard.',l:['See the postcard','vudl:658673']},
 {k:'helt',n:'Helter Skelter',t:[134,8,-216],az:-.6,el:.14,d:46,p:'A lighthouse with a slide wrapped round it. The side shows also had a switchback railway, a crystal maze and a shooting jungle.',h:'The lighthouse follows its own postcard. The plan only marks \u201cside shows\u201d, so its exact spot is a guess.',l:['See the postcard','vudl:658745']},
 {k:'baby',n:'Baby incubators',t:[176,3,-206],az:-1.2,el:.2,d:38,p:'The strangest side show was a real nursery. Premature babies were nursed in heated glass boxes while the public paid sixpence to look. Dublin triplets born on 2 September 1907 were cared for here.',h:'From newspaper reports of the time. The building shown is a stand-in.',w:['Read the research','https://neonatology.net/gallery/exhibitions/irish-international-exhibition-of-1907/']},
 {k:'som',n:'Somali village',t:[214,1,-214],az:.4,el:.42,d:62,p:'The most popular side show put people on display. Families from British Somaliland lived here in view of the crowds, who paid to watch them go about their day.',h:'I have left it as an empty plot on purpose. The plan doesn\u2019t mark where it stood.',l:['Read more at Villanova University',null,'https://blog.library.villanova.edu/2021/12/01/new-digital-collection-irish-international-exhibition-1907/']},
 {k:'gate',n:'Concert Hall and gate',t:[-165,5,4],az:1.3,el:.3,d:112,p:'You came in from Ballsbridge along a covered way that crossed the road. The concert hall held over 2,000. On opening day it opened at ten and shut its doors by half past eleven, full.',h:'Positions are on the plan. The fronts are partly a guess.'}];

/* ---------- small helpers ---------- */
let seed=1907;const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647},rr=(a,b)=>a+(b-a)*R(),pick=a=>a[Math.floor(R()*a.length)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t);
const inside=(p,x,z)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>z)!==(p[j][1]>z)&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c};
