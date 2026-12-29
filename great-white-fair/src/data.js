/* ---------- the plan. Everything is placed by its position on the official block plan ----------
   P(x,y) turns plan units into metres, with the dome at 0,0. One unit is 2.35 feet, set by the
   900 foot Palace of Mechanical Arts. Q reads the enlarged centre of the same plan. */
const S=.716,P=(x,y)=>[(x-545.3)*S,(y-545.3)*S],Q=(x,y)=>P(210+x/3,280+y/3);
const LAKE_Z=(387-545.3)*S,WATER=-.55,CH0=-140,CH1=-97,CHT=17.6;
/* north on the plan points down and a little left */
const SOUTH=Math.atan2(-.87,.5);

/* the main entrance and the road outside it. a runs along the front, b comes out into the road */
const EX=P(126,569),ER=-Math.PI/2-.12,EC=Math.cos(ER),ES=Math.sin(ER),EW=(a,b)=>[EX[0]+a*EC+b*ES,EX[1]-a*ES+b*EC],EL=(x,z)=>[(x-EX[0])*EC-(z-EX[1])*ES,(x-EX[0])*ES+(z-EX[1])*EC];
const STREET=[[-58,8.4],[58,8.4],[58,35.2],[-58,35.2]].map(q=>EW(...q)),TRK=[20.5,24.5];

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
/* the Somali Village: kept as an empty lawn, where the Irish Times plan of 6 May 1907 marks it */
const PLOT=[[184,-190],[288,-217],[286,-198.5],[190,-172]],PSIGN={x:196.6,z:-196.6,r:-2.62};
/* paths people walk: named points, and which join up */
const N={A:[343,546],B:[418,546],C:[455,546],D:[421,417],E:[368,467],F:[455,453],G:[347,482],H:[423,493],F2:[455,638],H2:[423,598],G2:[347,628],
 q0:[421,411],q1:[506,411],q2:[547,420],q3:[588,411],q4:[668,412],r2:[507,441],r3:[547,441],r4:[588,441],r5:[634,449],t1:[547,488],
 y0:[424,362],y1:[509,362],y2:[547,352],y3:[586,362],y4:[676,362],z0:[345,362],
 u1:[640,470],v0:[621,546],v1:[637,507],v2:[676,491],v3:[715,507],v4:[731,546],v5:[715,585],v6:[676,602],v7:[637,585],a1:[830,546],a2:[980,546],a3:[1130,546],
 s1:[547,604],s2:[547,648],w1:[470,648],w3:[620,648],x1:[486,677],x2:[547,677],x3:[606,677],i1:[584,300],i2:[584,246],i3:[640,250],i4:[690,262],i5:[760,262],i6:[930,232],j1:[665,362],j2:[690,300]};
const LINKS='A-B B-C A-G A-G2 G-E E-D D-F H-F B-H B-H2 H2-F2 D-q0 q0-q1 q1-q2 q2-q3 q3-q4 F-r2 r2-r3 r3-r4 r4-r5 q1-r2 q3-r4 q2-r3 r3-t1 q1-y1 q3-y3 y0-y1 y1-y2 y2-y3 y3-y4 y0-z0 z0-G r5-u1 u1-v1 v0-v1 v1-v2 v2-v3 v3-v4 v4-v5 v5-v6 v6-v7 v7-v0 v4-a1 a1-a2 a2-a3 s1-s2 s2-w1 s2-w3 w1-F2 w3-v7 w1-x1 x1-x2 x2-x3 x3-w3 s2-x2 y3-i1 i1-i2 i1-i3 i3-i4 i4-i5 i5-i6 y4-j1 j1-j2 j2-i4 q4-v2'.split(' ').map(s=>s.split('-'));
for(const[k,b]of[['k',11.4],['j',33.6]])for(let i=0;i<4;i++){const p=EW(-54+i*36,b);N[k+i]=[p[0]/S+545.3,p[1]/S+545.3];if(i)LINKS.push([k+(i-1),k+i])}

const BS=(t,i)=>[t,'https://www.bramstokerestate.com/api/collection-picture/collection-picture-'+i,'https://www.bramstokerestate.com/work/articles/the-great-white-fair'];
const PLACES=[
 {k:'palace',n:'Grand Central Palace',t:[0,14,0],az:-1.72,el:.3,d:175,p:'The heart of the fair: an eight-sided hall about 200 feet across, under a dome 150 feet high, with four long wings. It looks like stone. It was galvanised iron and wood, faced with plaster.',h:'Sizes and position are on record, and three postcards show it up close.',l:['See the view from the chute','pic:658757']},
 {k:'chute',n:'Water chute',t:[-112,6,-113],az:.62,el:.25,d:86,p:'Boats were hauled up, then let go. They shot down the rails and skimmed out across the lake. Bram Stoker, who wrote about the fair, called it the largest chute yet built in the country.',h:'Drawn from a photograph. The height of about 58 feet is my estimate.',l:['See the 1907 photograph','pic:658613'],ride:1},
 {k:'lake',n:'Lake',t:[4,4,-98],az:2.5,el:.24,d:118,p:'Dug for the fair, with white bridges and a little temple on an island. This is the part you can still visit: it became the duck pond in Herbert Park.',h:'The shape comes from the plan. The bridges and temple come from postcards.',l:['See the lake in colour','pic:658673']},
 {k:'band',n:'Bandstand',t:[93.6,4,1],az:.95,el:.13,d:46,p:'The place to be seen, in your best hat. Rows of chairs faced a bandstand with a bell-shaped roof and a clock tower on top.',h:'Drawn from postcards and a magazine photograph of the crowd. I have found no close picture of the players, so their places, uniforms and instruments are what was usual for a military band.',l:['See the photograph','pic:658793'],ls:[['See the promenade','pic:658547']]},
 {k:'ind',n:'Palace of Industries',t:[0,5,122],az:-2.9,el:.3,d:92,p:'A hall of 300 by 170 feet for the makers and manufacturers, straight behind the dome.',h:'Size and position are on record. The plain walls and tall pinnacles come from a postcard view. I have found no clear picture of the front, so the doors are a guess.',ls:[['See that view','pic:artview']]},
 {k:'art',n:'Palace of Fine Arts',t:[157,6,-113],az:-1.62,el:.2,d:105,p:'A long, plain Florentine front looking down the lake. Inside were five halls of paintings and about 35,000 square feet of floor.',h:'The front follows a photograph in Bram Stoker\u2019s 1907 article, and a postcard taken from the top of the water chute.',l:BS('See the photograph','a3df2b56-3953-403a-98c6-7486d17db6e8'),ls:[['See it from the chute','pic:658625']]},
 {k:'mech',n:'Machinery Hall',t:[300,6,-54],az:-.5,el:.22,d:190,p:'The Palace of Mechanical Arts ran for 900 feet. The power house at one end lit the whole fair. Beyond it came engines, machines at work, full-size copies of the furnaces from the battleship Dreadnought, and railway engines and tramcars.',h:'Length and position are on record. The plain walls and the chimney follow postcards, and so does the power house inside. Where the doors were is a guess.',l:['See the power house','pic:658685'],ls:[['See the outside','pic:658547']]},
 {k:'vil',n:'Irish village',t:[29,4,-222],az:.35,el:.24,d:88,p:'The Home Industries section had black and white timber halls with red roofs, a village green, a caf\u00e9 and even a village hospital.',h:'The layout is on the plan. The timber halls follow a coloured postcard.',l:['See the postcard','pic:658673']},
 {k:'helt',n:'Helter Skelter',t:[134,8,-216],az:-.6,el:.14,d:46,p:'A lighthouse with a slide wrapped round it. The side shows also had a switchback railway, a crystal maze and a shooting jungle.',h:'The lighthouse follows its own postcard. The plan only marks \u201cside shows\u201d, so its exact spot is a guess.',l:['See the postcard','pic:658745']},
 {k:'baby',n:'Baby incubators',t:[176,3,-206],az:-1.2,el:.2,d:38,p:'The strangest side show was a real nursery. Premature babies were nursed in heated glass boxes while the public paid sixpence to look. Dublin triplets born on 2 September 1907 were cared for here.',h:'From newspaper reports of the time. The building shown is a stand-in.',w:['Read the research','https://neonatology.net/gallery/exhibitions/irish-international-exhibition-of-1907/']},
 {k:'som',n:'Somali Village',t:[214,1,-190],az:-2.35,el:.34,d:70,p:'The most popular side show put people on display. A group from British Somaliland lived here in view of the crowds. Adults paid sixpence to look, and a schoolroom was built for the children. Ten days after opening, the Irish Times printed an official denial that they were ill. It admitted to colds, and to a man with a wounded arm.',h:'The ground is empty on purpose. They were put on show once already. A plan in the Irish Times, 6 May 1907, marks the village about here.',ls:[['Postcard of the entrance','pic:somgate'],['Postcard of four of the women','https://digital.library.villanova.edu/Item/vudl:658589'],['The 1907 plan','https://humphrysfamilytree.com/Flanagan/IT/1907.show.jpg'],['The health notice','https://comeheretome.com/2013/02/17/the-somali-village-1907/'],['History Ireland','https://www.historyireland.com/colleens-cottages-and-kraalsthe-politics-of-native-village-exhibitions/']]},
 {k:'conc',n:'Concert Hall',t:[-161,6,30],az:1.1,el:.3,d:96,on:{t:[-150.6,5,34.9],az:1.45,d:62},p:'It was built to seat two thousand people, with an organ made specially for it. The fair was opened from this stage on 4 May 1907. Go in and take a seat.',h:'The inside follows a colour postcard and a photograph taken at the opening. The outside follows a tinted postcard and a photograph.',l:['See the postcard','pic:658697'],ls:[['See the outside','pic:658691'],BS('See the arch','606c9653-22c1-4c70-badf-0a4eeffa58ff'),['See the opening ceremony','pic:658781']]},
 {k:'rest',n:'Palace Restaurant',t:[140,5,74],az:-1.95,el:.2,d:82,p:'The smart place to eat, on a rise above the bandstand. The London caterers J. Lyons ran the dining rooms, and you could have your meal out on the balcony.',h:'Drawn from a postcard and a photograph in the 1907 programme. The back is a guess, and I have left out the slope it stood on.',l:['See the postcard','pic:658541'],ls:[['See the terrace','pic:terrace']]},
 {k:'can',n:'Canadian Pavilion',t:[300,8,50],az:-2.5,el:.16,d:92,p:'Canada\u2019s government put up its own hall in black timber and white panels, with a red roof. Inside were the country\u2019s goods and natural produce.',h:'Drawn from two postcards. Its size and place come from the plan.',l:['See the postcard','pic:658709'],ls:[['See inside','pic:caninside'],BS('See the tea room beside it','3b077887-3da4-454c-8b0c-067ad5a4501a'),['See it with soldiers lining the avenue','pic:658703']]},
 {k:'fren',n:'French Pavilion',t:[112,8,113],az:Math.PI+.32,el:.12,d:74,p:'France sent its own hall, a hundred feet long and cream among all the white. Charles de Montarnal of Paris designed it. He worked on thirteen international exhibitions. A revolving light turned in the tower.',h:'Drawn from its photograph. The colour of the signs is a guess. I judged the spot from a postcard view, because the plan leaves the pavilion out.',l:['See the photograph','pic:french']},
 {k:'gate',n:'Main entrance',t:[EW(0,8)[0],7,EW(0,8)[1]],az:ER+.42,el:.13,d:78,on:{t:[EW(0,8)[0],7,EW(0,8)[1]],az:ER,d:66},p:'Trams stopped right outside. You climbed the steps under the great arch, then followed a covered way that carried you over a road. The restaurant was on your left and the concert hall on your right, with the dome straight ahead.',h:'Drawn from tinted postcards. The printer added the colour, so the trams may have looked different. The houses across the road are my guess.',l:['See the postcard','pic:658505']}];

/* ---------- small helpers ---------- */
let seed=1907;const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647},rr=(a,b)=>a+(b-a)*R(),pick=a=>a[Math.floor(R()*a.length)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t);
const inside=(p,x,z)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>z)!==(p[j][1]>z)&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c};
