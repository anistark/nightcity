/* Sunset Drive: a car on an empty desert road, seen from behind, driving into a sunset that never ends.
   The road is two functions of the distance travelled, its direction and its height, so it bends and rolls without being stored.
   Whatever stands beside it is a hash of the place, so nothing is kept and no stretch comes again.
   The sky is a field of clouds on a plane high above the ground, carried toward us, so they rise from the horizon and grow as they pass overhead.
   Every choice in the world comes from the shared seeded generator in ../assets/js/nightcity.js. The land and the painting use a seeded hash
   and private streams, so the size of the window never changes what happens on the road. */
(()=>{
'use strict';
const N=NightCity;
const{R,rr,ri,pick,chance,expo,wpick,noise,gauss}=N;
const cv=document.getElementById('scene'),ctx=cv.getContext('2d',{alpha:false});
const QS=new URLSearchParams(location.search);

/* ---------- helpers ---------- */
const TAU=Math.PI*2,PI=Math.PI;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,k)=>a+(b-a)*k;
const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x);};
const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
const rgb=c=>`rgb(${c[0]|0},${c[1]|0},${c[2]|0})`;
const rgba=(c,a)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
const u32=()=>Math.floor(R()*4294967296);
const SALT=u32();
// The land: an integer hash of a place, the same whenever it is asked.
function hi(a,b,c){let h=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul((c|0)+SALT,2246822519);h=Math.imul(h^(h>>>13),1274126177);return(h^(h>>>16))>>>0;}
const hash=(a,b,c)=>hi(a,b,c)/4294967296;
function n1(x,k){const i=Math.floor(x),t=x-i,u=t*t*(3-2*t),a=hash(i,0,k);return a+(hash(i+1,0,k)-a)*u;}
function n2(x,y,k){const ix=Math.floor(x),iy=Math.floor(y),ax=x-ix,ay=y-iy,ux=ax*ax*(3-2*ax),uy=ay*ay*(3-2*ay);return lerp(lerp(hash(ix,iy,k),hash(ix+1,iy,k),ux),lerp(hash(ix,iy+1,k),hash(ix+1,iy+1,k),ux),uy);}
const stream=n=>{const g=N.sfc32(SALT,Math.imul(n+1,2654435761)>>>0,(n^0x9e3779b9)>>>0,(Math.imul(n,7919)+1)>>>0);for(let i=0;i<12;i++)g();return g;};
// A small generator for the shape of one thing, set from the hash of where it stands.
let RS=0;const seedr=v=>{RS=v|0;};
function rf(){RS=(RS+0x6D2B79F5)|0;let t=Math.imul(RS^(RS>>>15),1|RS);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;}

/* ---------- the drive, picked once ---------- */
const BODIES=[[30,26,58],[20,17,28],[46,18,32],[18,40,50],[40,30,64],[56,20,22],[24,34,30]];
const WORLD={
  start:rr(2e4,6e5),
  wind:(chance(.5)?1:-1)*rr(.004,.014),drift:(chance(.5)?1:-1)*rr(.0007,.0018),
  cityB:(chance(.5)?1:-1)*rr(.26,.5),
  ph:[rr(0,999),rr(0,999),rr(0,999),rr(0,999)],
  car:{body:pick(BODIES),tail:pick(['slats','slats','bar','rounds','blocks']),spoiler:chance(.45),stripes:chance(.3),rack:chance(.2),aerial:chance(.55),louvres:chance(.28),seed:u32()},
};
// Night City, far off to one side of the sun. It slides with the sky when the road turns and never comes nearer.
const CITY=[],LIGHTS=[];
{
  let x=-.12;
  while(x<.12){const w=rr(.004,.011),p=Math.exp(-((x/.06)**2));CITY.push({x,w,h:(.005+.05*p*rr(.3,1))*(chance(.12)?1.3:1),spire:chance(.3)?rr(.006,.022):0,step:chance(.4)?rr(.3,.7):0});x+=w+(chance(.4)?rr(0,.004):0);}
  for(let i=0;i<34;i++){const b=pick(CITY);LIGHTS.push({x:b.x+b.w*rr(.2,.8),y:b.h*rr(.15,.9),on:chance(.5),c:pick([[255,226,150],[255,196,120],[255,140,110],[160,232,236]])});}
}
// The colour of the evening, from -1, rose, through 0, the crimson of the clip this scene was made after, to 1, gold.
let warm=clamp(gauss()*.4,-1,1),sunH=rr(.07,.17),cloudy=rr(.75,1.3);
let LAND=null;
if(N.DEBUG){
  // ?debug&warm=0 sets the colour of the evening, ?debug&sun=0.1 how high the sun stands, and ?debug&land=saguaro makes all the road one kind of country.
  if(QS.has('warm'))warm=clamp(parseFloat(QS.get('warm'))||0,-1,1);
  if(QS.has('sun'))sunH=clamp(parseFloat(QS.get('sun'))||0,0,.24);
}
let warmT=warm,sunHT=sunH,cloudyT=cloudy;
// The three evenings. Every colour in the scene is one of these, mixed by how warm the evening is.
const KEYS={
  crimson:{top:[28,16,30],mid:[96,19,22],glow:[254,22,8],hor:[255,52,12],sun0:[254,202,38],sun1:[248,118,12],cD:[40,16,28],cM:[116,17,20],cL:[252,44,14],haze:[214,30,16],
    sLit:[186,24,8],sMid:[128,16,12],sFar:[62,12,15],sHor:[44,10,14],sNear:[34,10,16],road:[15,10,20],roadM:[78,15,18],roadF:[250,34,6],obj:[16,7,13],objF:[80,13,15],rim:[255,84,24],edge:[255,128,96],line:[255,160,36]},
  gold:{top:[40,22,30],mid:[128,40,20],glow:[255,98,10],hor:[255,150,28],sun0:[255,238,124],sun1:[255,172,30],cD:[52,24,30],cM:[150,52,22],cL:[255,140,36],haze:[236,96,24],
    sLit:[206,78,14],sMid:[150,50,16],sFar:[78,26,18],sHor:[56,20,16],sNear:[40,16,16],road:[20,13,18],roadM:[96,36,18],roadF:[255,120,16],obj:[20,10,12],objF:[100,36,18],rim:[255,170,50],edge:[255,190,130],line:[255,204,64]},
  rose:{top:[20,14,40],mid:[84,18,58],glow:[236,24,84],hor:[255,70,96],sun0:[255,208,124],sun1:[255,112,72],cD:[30,16,44],cM:[104,20,62],cL:[255,60,110],haze:[206,40,90],
    sLit:[168,24,62],sMid:[112,18,52],sFar:[56,14,40],sHor:[40,12,34],sNear:[28,10,30],road:[12,10,24],roadM:[66,16,42],roadF:[240,40,90],obj:[13,7,20],objF:[70,16,44],rim:[255,90,120],edge:[255,140,150],line:[255,172,92]},
};
const PK=Object.keys(KEYS.crimson),P={};
let low=0;
function palette(){
  const a=KEYS.crimson,b=warm<0?KEYS.rose:KEYS.gold,k=Math.abs(warm);
  for(const n of PK)P[n]=mix(a[n],b[n],k);
  // A low sun is redder and leaves the land darker.
  low=1-smooth(.03,.13,sunH);
  P.top=mix(P.top,[12,9,24],low*.4);P.sLit=mix(P.sLit,P.sMid,low*.55);P.sMid=mix(P.sMid,P.sFar,low*.4);
  P.sun0=mix(P.sun0,P.sun1,low*.55);P.sun1=mix(P.sun1,P.hor,low*.6);
}

/* ---------- the road ---------- */
// CAMH is the height of the eye, ZC how far ahead of it the back of the car is, RW half the road between its edge lines.
const CAMH=2,ZC=8.6,RW=3,SHO=.8,D0=3,DMAX=4200,NS=78,RATIO=Math.pow(DMAX/D0,1/(NS-1)),ILR=1/Math.log(RATIO),ZL=900,POLE=62;
const bendy=s=>smooth(.38,.7,n1(s/2700,3));
// Which way the road points, measured from the sun, and how high it lies. Long stretches are straight and flat.
const theta=s=>bendy(s)*((n1(s/860,1)-.5)*.44+(n1(s/250,2)-.5)*.09);
const hilly=s=>smooth(.35,.72,n1(s/3300,6));
const elev=s=>hilly(s)*((n1(s/620,4)-.5)*13+(n1(s/170,5)-.5)*2.2);
const GD=[];for(let d=D0;d<47000;d*=RATIO)GD.push(d);
const NT=GD.length;
const GX=new Float64Array(NT),GYR=new Float64Array(NT),SX=new Float64Array(NT),SY=new Float64Array(NT),RY=new Float64Array(NT),SC=new Float64Array(NT),VIS=new Float64Array(NT+1);

// The country: what grows in each stretch, and how thickly.
const BIO=[
  {name:'scrub',w:3,occ:.62,k:[['shrub',6],['bush',3],['grass',3],['rock',1],['saguaro',.5],['patch',2.2]]},
  {name:'saguaro',w:3,occ:.55,k:[['saguaro',3.2],['shrub',4],['barrel',1.5],['bush',2],['rock',.7],['patch',2]]},
  {name:'joshua',w:2,occ:.5,k:[['joshua',3],['yucca',2.2],['shrub',3],['grass',2],['rock',1],['patch',2]]},
  {name:'rocky',w:2,occ:.55,k:[['rock',5],['shrub',2.4],['dead',.7],['saguaro',.6],['bush',1.2],['patch',1.6]]},
  {name:'flats',w:1.4,occ:.16,k:[['grass',2],['shrub',1.2],['rock',1],['dead',.4],['patch',2.5]]},
  {name:'dunes',w:1.4,occ:.3,k:[['grass',3],['shrub',1.4],['yucca',.6],['patch',5]]},
];
let BIOW=0;for(const b of BIO){BIOW+=b.w;b.tot=0;for(const k of b.k)b.tot+=k[1];}
if(N.DEBUG&&QS.has('land'))LAND=BIO.find(b=>b.name===QS.get('land'))||null;
function zoneBio(k){if(LAND)return LAND;let r=hash(k,0,20)*BIOW,i=0;while(i<BIO.length-1&&(r-=BIO[i].w)>0)i++;return BIO[i];}
// Near the end of a stretch a place may already belong to the next one, so the country changes gradually.
function bioAt(s,c,ch){const z=s/ZL,zi=Math.floor(z),fz=z-zi;let k=zi;if(fz>.86){if(hash(c,ch,13)<(fz-.86)/.28)k=zi+1;}else if(fz<.14){if(hash(c,ch,13)<(.14-fz)/.28)k=zi-1;}return zoneBio(k);}
// Rows of places beside the road: how far out, how long a place is, how far off it is still drawn, and how much larger things are out there.
const BANDS=[{x0:.8,x1:9,len:5,far:380,g:1,occ:1,n:2},{x0:9,x1:30,len:8,far:650,g:1.15,occ:1,n:4},{x0:30,x1:95,len:17,far:1250,g:1.6,occ:1,n:5},{x0:95,x1:320,len:46,far:2500,g:2.4,occ:1.1,n:6},{x0:320,x1:1100,len:150,far:DMAX,g:3.6,occ:1.2,n:5}];
const SIZE={shrub:[.35,1.1],bush:[.5,1.3],grass:[.25,.6],rock:[.3,1.3],barrel:[.3,.6],yucca:[1,2.2],saguaro:[2.6,7.5],joshua:[2.5,6],dead:[2,4.5],patch:[2,7]};
const TREE={saguaro:1,joshua:1,dead:1,yucca:1};
// Mesas, buttes, spires and hills, far out on either side.
const FB=[{x0:380,x1:1400,len:900,near:420,far:9000,p:.3,g:1},{x0:1400,x1:5200,len:2300,near:1400,far:22000,p:.42,g:2.2},{x0:5200,x1:16000,len:5200,near:5000,far:45000,p:.5,g:4.5}];
const FK=['mesa','mesa','butte','butte','spires','hills','hills'];

/* ---------- state ---------- */
let W=0,H=0,K=1,CX=0,HZ=0,HOR=0,F=1,SR=1,sunX=0,sunY=0;
let T=0,S=WORLD.start,odo=0,V=24,Vt=24,carX=0,carXt=0,camX=0,camTh=theta(S+7),pitch=0,bob=0,roll=0,yaw=0,brake=0,blink=0,blinkS=0;
const stats={km:0,met:0,events:0};
const movers=[],motes=[],flocks=[],clouds=[],wisps=[];
let meteor=null,plane=null,hawk=null,balloons=[];
let quiet=true;
const say=t=>{if(!quiet){N.log(t);stats.events++;}};

function layout(){
  W=innerWidth;H=innerHeight;
  let k=Math.min(devicePixelRatio||1,2);const cap=N.LOWQ?8e5:2.6e6;if(W*H*k*k>cap)k=Math.sqrt(cap/(W*H));
  cv.width=Math.max(1,Math.round(W*k));cv.height=Math.max(1,Math.round(H*k));cv.style.width=W+'px';cv.style.height=H+'px';K=cv.width/W;
  CX=W/2;HZ=H*lerp(.555,.5,smooth(.6,1.4,W/H));
  // The focal length follows the size of the window, and is held back where the car would not fit under the horizon.
  F=Math.min(.98*Math.sqrt(W*H),(H-HZ)*ZC/(CAMH*1.2),W*1.9);SR=.088*F;
  for(const c of clouds)c.spr=null;
}

// Where the road lies in front of the eye this frame, sampled at distances that grow by a constant ratio.
function geometry(){
  HOR=HZ+F*pitch;sunX=CX-F*camTh;sunY=HOR-F*sunH;
  const s0=S-ZC,e0=elev(s0);let X=-camX,pd=0;
  for(let i=0;i<NT;i++){
    const d=GD[i],n=Math.max(1,Math.ceil((d-pd)/(i<NS?14:110))),h=(d-pd)/n;
    for(let j=0;j<n;j++)X+=Math.sin(theta(s0+pd+(j+.5)*h)-camTh)*h;
    pd=d;GX[i]=X;GYR[i]=i<NS?CAMH-(elev(s0+d)-e0):CAMH;
    const sc=F/d;SC[i]=sc;SX[i]=CX+X*sc;SY[i]=HOR+GYR[i]*sc;RY[i]=Math.round(SY[i]*K)/K;
  }
  // The highest ground nearer than each sample, which is what hides things behind a crest.
  VIS[0]=1e9;for(let i=1;i<=NT;i++)VIS[i]=Math.min(VIS[i-1],SY[i-1]);
}
// A point on the ground at a distance ahead and a distance to the side of the centre line.
let PX=0,PY=0,PS=0,PU=0;
function proj(d,lat){let u=Math.log(d/D0)*ILR;if(u<0)u=0;else if(u>NT-1.001)u=NT-1.001;const i=u|0,t=u-i;PU=i;PS=F/d;PX=CX+(GX[i]+(GX[i+1]-GX[i])*t+lat)*PS;PY=HOR+(GYR[i]+(GYR[i+1]-GYR[i])*t)*PS;}

/* ---------- colour by distance ---------- */
const SAND=[],ROAD=[],EDGE=[],LINE=[],OBJ=[],RIMC=[],NB=24,BKM=NB/Math.log(DMAX/4),BK0=Math.log(4)*BKM;
const bk=d=>{const b=(Math.log(d)*BKM-BK0)|0;return b<0?0:b>NB-1?NB-1:b;};
const lg=(a,b,d)=>clamp(Math.log(d/a)/Math.log(b/a),0,1);
function sandAt(d){return d<6?P.sNear:d<22?mix(P.sNear,P.sLit,smooth(6,22,d)):d<140?mix(P.sLit,P.sMid,lg(22,140,d)):d<900?mix(P.sMid,P.sFar,lg(140,900,d)):mix(P.sFar,P.sHor,lg(900,DMAX,d));}
let SHC='';
function colours(){
  const s0=S-ZC;
  for(let i=0;i<NS;i++){
    const d=GD[i],tint=.8+.4*n1((s0+d)/640,9);
    const c=sandAt(d);SAND[i]=`rgb(${c[0]*tint|0},${c[1]*tint|0},${c[2]*tint|0})`;
    // The road is dark near us and, far off under the sun, a streak of its light.
    const g=Math.exp(-(((SX[i]-sunX)/(F*.3))**2))*(1-low*.5);
    ROAD[i]=rgb(d<14?P.road:d<70?mix(P.road,P.roadM,lg(14,70,d)):mix(P.roadM,mix(P.roadM,P.roadF,.25+.75*g),lg(70,420,d)));
    EDGE[i]=rgb(mix(mix(P.edge,P.road,.38),P.edge,lg(8,90,d)));
    LINE[i]=rgb(mix(mix(P.line,P.road,.5),P.line,lg(10,120,d)));
  }
  for(let b=0;b<NB;b++){const d=Math.exp((b+.5+BK0)/BKM),k=lg(30,DMAX,d),o=mix(P.obj,P.objF,k);OBJ[b]=rgb(o);RIMC[b]=rgb(mix(P.rim,o,k*.6));}
  SHC=rgba(mix(P.road,[4,3,8],.6),.5);SHB=rgba(mix(P.sFar,P.obj,.55),.62);
}

/* ---------- the sky ---------- */
const ZFAR=85;
// A cloud is a heap of round puffs on a flat base, with long thin tails. Its shape comes from its own stream.
function buildCloud(c){
  const g=stream(c.seed),q=(a,b)=>a+(b-a)*g(),pf=[],rim=()=>g()<.28?q(.2,.36):q(.03,.14);
  const bank=c.type==='bank',nt=bank?5+(g()*5|0):c.type==='tower'?1+(g()*2|0):2+(g()*3|0),ar=bank?q(.08,.14):c.type==='tower'?q(.42,.62):q(.2,.34);
  for(let t=0;t<nt;t++){
    const tx=bank?-.42+.84*(t+q(.2,.8))/nt:q(-.3,.3),th=ar*q(.55,1)*(1-Math.abs(tx)*1.1),r0=th*q(.42,.6);
    let x=tx,y=r0*.7,r=r0;
    while(y<th&&r>.008){pf.push([x,y,r,rim()]);const nr=r*q(.62,.84);y+=r*.5+nr*.4;x+=q(-.45,.45)*r;r=nr;}
    for(let j=1+(g()*3|0);j>0;j--)pf.push([tx+q(-1.5,1.5)*r0,r0*q(.3,.75),r0*q(.4,.75),rim()]);
  }
  for(let x=-.45;x<.45;x+=q(.04,.075))pf.push([x,q(.012,.05),q(.04,.07)*(1.2-Math.abs(x)*1.25),rim()*.7]);
  pf.sort((a,b)=>b[1]-a[1]);
  let xl=1,xr=-1,top=0;for(const p of pf){xl=Math.min(xl,p[0]-p[2]);xr=Math.max(xr,p[0]+p[2]);top=Math.max(top,p[1]+p[2]);}
  c.pf=pf;c.xl=xl;c.xr=xr;c.tl=q(.04,.3);c.tr=q(.04,.3);c.st=[];
  for(let j=2+(g()*4|0);j>0;j--)c.st.push([q(xl-.15,xr+.15),q(-.045,.02),q(.08,.36),q(.004,.011),g()<.4]);
  c.x0=xl-c.tl-.02;c.x1=xr+c.tr+.02;for(const s of c.st){c.x0=Math.min(c.x0,s[0]-s[2]/2-.01);c.x1=Math.max(c.x1,s[0]+s[2]/2+.01);}
  c.top=top+.02;c.bot=.08;
}
function newCloud(Z){
  const type=wpick([['heap',5],['bank',2.6],['tower',1.2]]);
  const w=type==='bank'?rr(12,26):type==='tower'?rr(2.5,5):rr(3,8.5);
  // Clouds keep to the sides at first, which leaves the sky open over the road. The wind may carry them across it later.
  const c={type,Z,X:(chance(.5)?1:-1)*rr(w/2+6,82),H:type==='bank'?rr(1.5,2.6):rr(2.4,4.6),w,vz:rr(.055,.085),seed:u32(),spr:null,rs:1,u:1,warm:9,lx:9,cap:false};
  buildCloud(c);return c;
}
// Thin sheets: high streaks that run toward us, and low slivers that lie across the sun.
function newWisp(Z){const lo=chance(.35);return{lo,Z,X:rr(-85,85),H:lo?rr(1,2.2):rr(5.5,9),len:lo?rr(5,22):rr(7,30),wid:lo?rr(1.5,5):rr(.1,.42),ang:lo?PI/2+rr(-.12,.12):rr(-.45,.45),bend:lo?rr(-.05,.05):rr(-.02,.02),a:lo?rr(.3,.75):rr(.16,.42),lit:lo?chance(.45):true,vz:rr(.07,.11)};}
for(let i=0;i<112;i++)clouds.push(newCloud(rr(5,ZFAR)));
for(let i=0;i<70;i++)wisps.push(newWisp(rr(22,ZFAR)));

// A cloud is painted once into its own picture, and again when it has grown, or the light or the colour of the evening has moved on.
function paintCloud(c,scl,lx){
  const wU=c.x1-c.x0,hU=c.top+c.bot;let u=c.w*scl*K;c.cap=u*wU>1500;if(c.cap)u=1500/wU;u=Math.max(u,3/hU);
  const s=c.spr||(c.spr=document.createElement('canvas'));s.width=Math.ceil(wU*u)+4;s.height=Math.ceil(hU*u)+4;
  const g=s.getContext('2d');g.setTransform(u,0,0,-u,2-c.x0*u,2+c.top*u);
  const hz=smooth(12,80,c.Z)*.7,cD=rgb(mix(P.cD,P.haze,hz*.8)),cM=rgb(mix(mix(P.cD,P.cM,.6),P.haze,hz*.6)),cL=rgb(mix(P.cL,P.hor,.2+hz*.35));
  const ln=Math.hypot(lx,1),ax=lx/ln,ay=1/ln;
  for(const p of c.pf){
    const x=p[0],y=p[1],r=p[2],t=p[3]*r;
    g.fillStyle=cL;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
    g.fillStyle=cM;g.beginPath();g.arc(x-ax*t,y-ay*t,r,0,TAU);g.fill();
    g.fillStyle=cD;g.beginPath();g.arc(x-ax*t*2.4,y-ay*t*2.4,r*1.01,0,TAU);g.fill();
  }
  // The underside is cut flat, with a thin tail trailing off each end.
  g.globalCompositeOperation='destination-out';g.fillRect(c.x0-1,-1,c.x1-c.x0+2,.994);g.globalCompositeOperation='source-over';
  const xm=(c.xl+c.xr)/2;g.fillStyle=cD;g.beginPath();g.moveTo(c.xl-c.tl,0);g.quadraticCurveTo(xm,.05,c.xr+c.tr,0);g.quadraticCurveTo(xm,-.04,c.xl-c.tl,0);g.fill();
  for(const q of c.st){g.fillStyle=q[4]?cL:cD;g.beginPath();g.moveTo(q[0]-q[2]/2,q[1]);g.quadraticCurveTo(q[0],q[1]+q[3],q[0]+q[2]/2,q[1]);g.quadraticCurveTo(q[0],q[1]-q[3],q[0]-q[2]/2,q[1]);g.fill();}
  c.rs=scl;c.u=u;c.warm=warm;c.lx=lx;
}
function drawSky(){
  let g=ctx.createLinearGradient(0,0,0,HOR);
  g.addColorStop(0,rgb(P.top));g.addColorStop(.4,rgb(mix(P.top,P.mid,.3)));g.addColorStop(.85,rgb(P.mid));g.addColorStop(1,rgb(mix(P.mid,P.glow,.5)));
  ctx.fillStyle=g;ctx.fillRect(0,0,W,Math.max(HOR,0)+2);
  // The glow round the sun, wider than it is tall.
  const ry=Math.min(.62*F,HOR*.74)*(1-low*.22),rx=.62*F*1.75;
  ctx.save();ctx.translate(sunX,sunY);ctx.scale(rx/ry,1);
  g=ctx.createRadialGradient(0,0,0,0,0,ry);
  g.addColorStop(0,rgba(P.hor,1));g.addColorStop(.26,rgba(P.glow,1));g.addColorStop(.46,rgba(P.glow,.9));g.addColorStop(.66,rgba(mix(P.glow,P.mid,.55),.62));g.addColorStop(.85,rgba(P.mid,.28));g.addColorStop(1,rgba(P.mid,0));
  ctx.fillStyle=g;ctx.fillRect(-(sunX+10)*ry/rx,-sunY-10,(W+20)*ry/rx,HOR+20);ctx.restore();
}
// Stars are a hash of where they are in a sky that drifts slowly sideways, so new ones keep arriving.
function drawStars(){
  const CS=.05,b0=camTh-CX/F+T*WORLD.drift,c0=Math.floor(b0/CS),c1=Math.floor((b0+W/F)/CS),r0=Math.floor(.14/CS),r1=Math.floor(HOR/F/CS);
  ctx.fillStyle='rgb(255,236,226)';
  for(let c=c0;c<=c1;c++)for(let r=r0;r<=r1;r++){
    const h=hi(c,r,70);if((h&255)>120)continue;
    const x=((c+((h>>>8)&255)/255)*CS-b0)*F,y=HOR-(r+((h>>>16)&255)/255)*CS*F,m=(h>>>24)/255;
    const dk=smooth(.4,.85,Math.hypot((x-sunX)*.62,y-sunY)/F);if(dk<.04)continue;
    const a=dk*(.35+.65*m)*(.62+.38*Math.sin(T*(.8+m*2.6)+(h&1023)));
    const z=m>.86?1.7:1.15;ctx.globalAlpha=a;ctx.fillRect(x-z/2,y-z/2,z,z);
  }
  ctx.globalAlpha=1;
}
const WP=new Float64Array(28);
function drawWisps(){
  for(const w of wisps){
    const dx=Math.sin(w.ang),dz=Math.cos(w.ang),qx=dz,qz=-dx;let ok=true;
    for(let i=0;i<7&&ok;i++){
      const t=-1+i/3,k=1-t*t,tp=Math.pow(k,.6)*w.wid/2,cx=w.X+dx*w.len/2*t+qx*w.bend*w.len*k,cz=w.Z+dz*w.len/2*t+qz*w.bend*w.len*k;
      const lx=cx+qx*tp,lz=cz+qz*tp,rx=cx-qx*tp,rz=cz-qz*tp;if(lz<4||rz<4){ok=false;break;}
      WP[i*4]=CX+F*(lx/lz-camTh);WP[i*4+1]=HOR-F*w.H/lz;WP[i*4+2]=CX+F*(rx/rz-camTh);WP[i*4+3]=HOR-F*w.H/rz;
    }
    if(!ok)continue;
    const mx=WP[12],my=WP[13];if(my<-40||Math.min(WP[0],WP[24],mx)>W+40||Math.max(WP[0],WP[24],mx)<-40)continue;
    const near=1-smooth(.12,.5,Math.hypot(mx-sunX,my-sunY)/F),fade=smooth(ZFAR,ZFAR*.8,w.Z)*smooth(w.lo?20:15,w.lo?34:30,w.Z);
    ctx.fillStyle=rgba(w.lit?mix(mix(P.cM,P.cL,.6),P.sun1,near*.85):mix(P.cD,P.cM,.35),w.a*fade*(w.lit?1:1.25));
    ctx.beginPath();ctx.moveTo(WP[0],WP[1]);for(let i=1;i<7;i++)ctx.lineTo(WP[i*4],WP[i*4+1]);for(let i=6;i>=0;i--)ctx.lineTo(WP[i*4+2],WP[i*4+3]);ctx.fill();
  }
}
function drawSun(){
  let g=ctx.createRadialGradient(sunX,sunY,SR*.9,sunX,sunY,SR*1.7);g.addColorStop(0,rgba(P.sun1,.5));g.addColorStop(1,rgba(P.sun1,0));
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(sunX,sunY,SR*1.7,0,TAU);ctx.fill();
  g=ctx.createLinearGradient(0,sunY-SR,0,sunY+SR);g.addColorStop(0,rgb(P.sun0));g.addColorStop(.55,rgb(mix(P.sun0,P.sun1,.45)));g.addColorStop(1,rgb(P.sun1));
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(sunX,sunY,SR,0,TAU);ctx.fill();
}
function drawClouds(){
  clouds.sort((a,b)=>b.Z-a.Z);
  let need=null,nk=1.28,ns=0,nl=0;
  for(const c of clouds){
    const scl=F/c.Z,x=CX+F*(c.X/c.Z-camTh),yb=HOR-F*c.H/c.Z,wp=c.w*scl;
    if(x+c.x1*wp<-20||x+c.x0*wp>W+20||yb+c.bot*wp<-10)continue;
    const lx=clamp((sunX-x)/F*1.3,-.6,.6);
    if(!c.spr)paintCloud(c,scl,lx);
    else{const k=Math.max(c.cap?0:scl/c.rs,c.rs/scl>2?2:0,Math.abs(warm-c.warm)/.05,Math.abs(lx-c.lx)/.16);if(k>nk){nk=k;need=c;ns=scl;nl=lx;}}
    ctx.globalAlpha=smooth(ZFAR,ZFAR*.82,c.Z);
    ctx.drawImage(c.spr,x+(c.x0-2/c.u)*wp,yb-(c.top+2/c.u)*wp,c.spr.width/c.u*wp,c.spr.height/c.u*wp);
  }
  ctx.globalAlpha=1;
  if(need)paintCloud(need,ns,nl);
}
// Whatever is in the air: birds, a hawk, an aircraft, a shooting star, balloons.
function drawAir(){
  if(meteor){const m=meteor,k=1-m.age/m.life,x=CX+F*(m.b-camTh),y=HOR-F*m.e,l=.1*F;ctx.strokeStyle=rgba([255,240,226],.85*k);ctx.lineWidth=Math.max(1,.0016*F);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-m.vb*l,y+m.ve*l);ctx.stroke();}
  if(plane){const p=plane,x=CX+F*(p.b-camTh),y=HOR-F*p.e,l=.14*F*(p.vb>0?-1:1);
    const g=ctx.createLinearGradient(x,y,x+l,y);g.addColorStop(0,rgba(mix(P.sun1,P.sun0,.5),.85));g.addColorStop(1,rgba(P.cL,0));
    ctx.strokeStyle=g;ctx.lineWidth=Math.max(1,.0022*F);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+l,y+l*p.ve/p.vb*-1);ctx.stroke();ctx.fillStyle=rgb(P.obj);ctx.fillRect(x-1.2,y-1,2.4,2);}
  for(const b of balloons){const x=CX+F*(b.b-camTh),y=HOR-F*b.e,r=b.r*F;if(x<-r*2||x>W+r*2)continue;
    ctx.fillStyle=rgb(mix(P.objF,P.haze,.35));ctx.beginPath();ctx.moveTo(x,y+r*1.5);ctx.bezierCurveTo(x-r*.5,y+r*1.1,x-r*1.15,y+r*.5,x-r,y-r*.1);ctx.arc(x,y-r*.1,r,PI,TAU);ctx.bezierCurveTo(x+r*1.15,y+r*.5,x+r*.5,y+r*1.1,x,y+r*1.5);ctx.fill();
    ctx.fillRect(x-r*.16,y+r*1.62,r*.32,r*.26);
    if(Math.sin(T*b.f+b.ph)>.72){ctx.fillStyle=rgba(P.sun0,.9);ctx.fillRect(x-r*.1,y+r*1.44,r*.2,r*.16);}}
  if(flocks.length||hawk){
    ctx.strokeStyle=rgb(mix(P.obj,P.mid,.2));ctx.lineJoin='round';ctx.lineCap='round';
    for(const f of flocks){const x0=CX+F*(f.b-camTh),y0=HOR-F*f.e,s=f.sz*F;ctx.lineWidth=Math.max(1,s*.22);ctx.beginPath();
      for(const o of f.o){const x=x0+o.dx*F,y=y0+o.dy*F+Math.sin(T*.7+o.ph)*s*.5,a=Math.sin(T*o.f+o.ph)*.8;ctx.moveTo(x-s,y-s*a);ctx.quadraticCurveTo(x-s*.4,y-s*a*.2,x,y);ctx.quadraticCurveTo(x+s*.4,y-s*a*.2,x+s,y-s*a);}
      ctx.stroke();}
    if(hawk){const h=hawk,a=h.ph+T*h.w,dep=Math.sin(a),x=CX+F*(h.b-camTh+Math.cos(a)*h.r),y=HOR-F*(h.e+dep*h.r*.3),s=F*.011*(1+dep*.25),bank=Math.cos(a)*.35;
      ctx.lineWidth=Math.max(1.2,s*.2);ctx.beginPath();ctx.moveTo(x-s*1.6,y-s*(.25+bank));ctx.quadraticCurveTo(x-s*.6,y-s*.3,x,y);ctx.quadraticCurveTo(x+s*.6,y-s*.3,x+s*1.6,y-s*(.25-bank));ctx.stroke();}
  }
}
// The line of the horizon: a band of haze, two far ranges, and Night City.
function ridge(layer){
  const fr=layer?5:9,amp=(layer?.02:.03)*F,t=S/(layer?9000:16000);
  ctx.beginPath();ctx.moveTo(0,HOR+3);
  for(let x=0;x<=W+6;x+=6){const b=(camTh+(x-CX)/F)*fr+layer*40,h=Math.max(0,n2(b,t,80+layer)+n2(b*2.7,t*1.6,82+layer)*.45-.62);ctx.lineTo(x,HOR-h*amp*2.2);}
  ctx.lineTo(W,HOR+3);ctx.fill();
}
function drawHorizon(){
  let g=ctx.createLinearGradient(0,HOR-.075*F,0,HOR);g.addColorStop(0,rgba(P.hor,0));g.addColorStop(1,rgba(P.hor,.82));
  ctx.fillStyle=g;ctx.fillRect(0,HOR-.075*F,W,.075*F+1);
  ctx.fillStyle=rgb(mix(P.haze,P.hor,.3));ridge(0);
  const cx=CX+F*(WORLD.cityB-camTh);
  if(cx>-.15*F&&cx<W+.15*F){
    ctx.fillStyle=rgb(mix(P.objF,P.haze,.6));ctx.beginPath();
    for(const b of CITY){const x=cx+b.x*F,w=b.w*F,h=b.h*F;ctx.rect(x,HOR-h,w,h+2);if(b.step)ctx.rect(x+w*.25,HOR-h*(1+b.step*.25),w*.5,h*.3);if(b.spire)ctx.rect(x+w*.46,HOR-h-b.spire*F,Math.max(1,w*.1),b.spire*F);}
    ctx.fill();
    for(const l of LIGHTS){if(!l.on)continue;ctx.fillStyle=rgb(l.c);ctx.globalAlpha=.55+.4*Math.sin(T*1.7+l.x*900);ctx.fillRect(cx+l.x*F-.7,HOR-l.y*F-.7,1.4,1.4);}
    ctx.globalAlpha=1;
  }
  ctx.fillStyle=rgb(mix(P.objF,P.haze,.28));ridge(1);
}

/* ---------- the ground and the road ---------- */
function quad(x1,w1,y1,x0,w0,y0){ctx.moveTo(x1-w1,y1);ctx.lineTo(x1+w1,y1);ctx.lineTo(x0+w0,y0);ctx.lineTo(x0-w0,y0);ctx.closePath();}
// What is painted down the middle changes from stretch to stretch: two solid lines, a broken one, or one of each.
const mark=s=>{const h=hash(Math.floor(s/640),7,33);return h<.42?0:h<.75?1:2;};
function drawGround(){
  const s0=S-ZC;
  ctx.fillStyle=SAND[NS-1];ctx.fillRect(0,Math.min(HOR,RY[NS-1])-1,W,H);
  const gr=(big,y1,y0,a,b)=>{if(!big)return b;const g=ctx.createLinearGradient(0,y1,0,y0);g.addColorStop(0,a);g.addColorStop(1,b);return g;};
  for(let i=NS-2;i>=0;i--){
    // Each strip ends on a whole pixel, so it meets the next one without a seam.
    const y1=RY[i+1],y0=RY[i];if(y0<=y1||y1>H||y0<0)continue;
    const h=y0-y1,big=h>3;
    ctx.fillStyle=gr(big,y1,y0,SAND[i+1],SAND[i]);ctx.fillRect(0,y1,W,h);
    const s1=SC[i+1],sc=SC[i],x1=SX[i+1],x0=SX[i];
    ctx.fillStyle=gr(big,y1,y0,ROAD[i+1],ROAD[i]);ctx.beginPath();quad(x1,s1*(RW+SHO),y1,x0,sc*(RW+SHO),y0);ctx.fill();
    if(sc*RW<1.6)continue;
    // The edge lines, and whatever is solid down the middle.
    const a=clamp(sc*.07/.5,.22,1),l1=Math.max(s1*.07,.5),l0=Math.max(sc*.07,.5);
    ctx.globalAlpha=a;ctx.fillStyle=gr(big,y1,y0,EDGE[i+1],EDGE[i]);ctx.beginPath();quad(x1-RW*s1,l1,y1,x0-RW*sc,l0,y0);quad(x1+RW*s1,l1,y1,x0+RW*sc,l0,y0);ctx.fill();
    const m=mark(s0+GD[i]),c1=Math.max(s1*.055,.42),c0=Math.max(sc*.055,.42),o=.14;
    ctx.fillStyle=gr(big,y1,y0,LINE[i+1],LINE[i]);ctx.beginPath();
    if(m===0){quad(x1-o*s1,c1,y1,x0-o*sc,c0,y0);quad(x1+o*s1,c1,y1,x0+o*sc,c0,y0);}
    else if(m===2)quad(x1-o*s1,c1,y1,x0-o*sc,c0,y0);
    ctx.fill();
    if(m&&GD[i]>95){ctx.globalAlpha=a*.42;ctx.beginPath();const q=m===2?o:0;quad(x1+q*s1,c1,y1,x0+q*sc,c0,y0);ctx.fill();}
    ctx.globalAlpha=1;
  }
  // The broken line, dash by dash, as far as a dash can be told from a gap.
  for(let k=Math.ceil((s0+D0)/12),k1=Math.floor((s0+95)/12);k<=k1;k++){
    const sa=k*12,m=mark(sa);if(!m)continue;
    const da=Math.max(D0,sa-s0),db=sa+4.6-s0,lat=m===2?.14:0;
    proj(db,lat);const x1=PX,y1=PY,w1=Math.max(PS*.055,.42);proj(da,lat);if(PY<=y1)continue;
    ctx.fillStyle=LINE[Math.min(NS-1,PU)];ctx.beginPath();quad(x1,w1,y1,PX,Math.max(PS*.055,.42),PY);ctx.fill();
  }
  // Cracks in the asphalt, where we are near enough to see them.
  ctx.strokeStyle=rgba(mix(P.road,[2,1,5],.7),.55);ctx.lineJoin='round';ctx.lineCap='round';
  for(let c=Math.floor((s0+D0)/7),c1=Math.floor((s0+78)/7);c<=c1;c++){
    const h=hi(c,1,40);if((h&255)>150)continue;
    seedr(h);let lat=(rf()-.5)*6.6,s=c*7+rf()*7,first=true;const n=3+(rf()*5|0);
    ctx.beginPath();
    for(let j=0;j<n;j++){const d=s-s0;if(d>D0){proj(d,lat);if(first){ctx.lineWidth=clamp(PS*.03,.6,3.2);ctx.moveTo(PX,PY);first=false;}else ctx.lineTo(PX,PY);}s+=.4+rf()*1.5;lat=clamp(lat+(rf()-.5)*1.5,-3.6,3.6);}
    if(!first)ctx.stroke();
  }
}

/* ---------- what stands beside the road ---------- */
const pool=[],list=[],flat=[];let nPool=0;
function put(k,d,lat,sz,seed,cull){
  proj(d,lat);const px=sz*PS,mar=(cull||sz)*PS*1.6+40;if(PX<-mar||PX>W+mar||px<.55)return null;
  const it=pool[nPool]||(pool[nPool]={});nPool++;
  it.k=k;it.d=d;it.lat=lat;it.x=PX;it.y=PY;it.sc=PS;it.u=PU;it.sz=sz;it.px=px;it.seed=seed;it.al=1;it.a=0;it.b=0;it.m=null;list.push(it);return it;
}
function gather(){
  nPool=0;list.length=0;flat.length=0;const s0=S-ZC;
  for(let bi=0;bi<BANDS.length;bi++){
    const B=BANDS[bi];
    for(let sd=-1;sd<=1;sd+=2)for(let ln=0;ln<B.n;ln++){
      const ch=bi*32+ln*2+(sd>0?1:0);
      for(let c=Math.floor((s0+1.6)/B.len),c1=Math.floor((s0+B.far)/B.len);c<=c1;c++){
        const h=hi(c,ch,11),s=(c+(h&1023)/1024)*B.len,d=s-s0;if(d<1.6||d>B.far)continue;
        const bio=bioAt(s,c,ch);if(((h>>>10)&1023)/1024>bio.occ*B.occ)continue;
        const h2=hi(c,ch,12);let r=(h2&0xffff)/65536*bio.tot,j=0;while(j<bio.k.length-1&&(r-=bio.k[j][1])>0)j++;
        const kind=bio.k[j][0],z=SIZE[kind],sz=lerp(z[0],z[1],((h2>>>16)&0xffff)/65536)*(TREE[kind]?Math.min(B.g,1.2):B.g),out=lerp(B.x0,B.x1,(ln+((h>>>20)&1023)/1024)/B.n);
        if(kind==='patch'){
          // A streak of paler or darker sand, lying flat.
          proj(d,sd*(RW+SHO+out));const rx=Math.min(sz*3.4,out)*PS;if(rx<1.5||PX<-rx||PX>W+rx||PY>VIS[Math.min(NT,PU+1)]+1)continue;
          flat.push(PX,PY,rx,Math.max(.6,sz*PS*CAMH/d*.4),h2&1);continue;
        }
        const it=put(kind,d,sd*(RW+SHO+out),sz,h2^h);
        if(it)it.al=smooth(B.far,B.far*.82,d);
      }
    }
  }
  // Poles and their wires along some stretches, and a wire fence along others.
  // The pole we have just passed is kept, at b, its true distance, because its wires still run on ahead of us.
  for(let c=Math.floor((s0+2)/POLE),c1=Math.floor((s0+1500)/POLE);c<=c1;c++){
    const s=c*POLE,f=hi(Math.floor(s/ZL),1,50);if((f&255)>112)continue;
    const d=s-s0,nx=Math.floor((s+POLE)/ZL)===Math.floor(s/ZL)?1:0;if(d<2&&!nx)continue;
    const it=put('pole',Math.max(d,2),(f&256?1:-1)*(RW+SHO+4.6),8.6,0,d<2?1e5:0);if(it){it.a=nx;it.b=d;}
  }
  for(let zi=Math.floor((s0+2)/ZL);zi<=Math.floor((s0+230)/ZL);zi++){
    const f=hi(zi,2,50);if((f&255)>72)continue;
    const a=Math.max(s0+2,zi*ZL),b=Math.min(s0+230,(zi+1)*ZL);if(b-a<6)continue;
    const it=put('fence',b-s0,(f&256?1:-1)*(RW+SHO+2.4),1.2,0,400);if(it){it.a=a;it.b=b;}
  }
  const feat=(kind,len,salt,p,far,x0,x1,sz,side)=>{
    for(let c=Math.floor((s0+3)/len),c1=Math.floor((s0+far)/len);c<=c1;c++){
      const h=hi(c,salt,50);if((h&255)>p)continue;
      const d=(c+.5)*len-s0;if(d<3||d>far)continue;
      const it=put(kind,d,(side||(h&256?1:-1))*(RW+SHO+lerp(x0,x1,((h>>>9)&1023)/1023)),typeof sz==='number'?sz:lerp(sz[0],sz[1],((h>>>19)&1023)/1023),h);
      if(it)it.al=smooth(far,far*.85,d);
    }
  };
  feat('sign',420,3,70,900,1.4,1.4,2.5,-1);
  feat('board',1900,4,62,2600,12,26,9);
  feat('pump',700,5,26,2800,40,210,7);
  feat('mast',3100,6,84,DMAX,140,840,[70,130]);
  feat('mill',2300,7,58,2500,26,86,10);
  for(let bi=0;bi<FB.length;bi++){
    const B=FB[bi];
    for(let sd=-1;sd<=1;sd+=2)for(let c=Math.floor((s0+B.near)/B.len),c1=Math.floor((s0+B.far)/B.len);c<=c1;c++){
      const h=hi(c,60+bi*2+(sd>0?1:0),14);if((h&255)>B.p*255)continue;
      const d=(c+((h>>>8)&255)/255*.8)*B.len-s0;if(d<B.near||d>B.far)continue;
      const it=put('far',d,sd*lerp(B.x0,B.x1,((h>>>16)&255)/255),260*B.g,h,1600*B.g);
      if(it){it.a=bi;it.b=(h>>>24)%FK.length;it.al=smooth(B.far,B.far*.8,d);}
    }
  }
  for(const m of movers){
    const d=m.s-s0;if(d<1.5||d>DMAX)continue;
    const it=put(m.k,d,m.lat,m.sz||1,m.seed||0,m.k==='train'?5000:0);if(it)it.m=m;
  }
  list.sort((a,b)=>b.d-a.d);
}

// A shape is drawn twice where it is large enough: once in the colour of the light, then in its own dark colour a little
// lower and a little away from the sun. What is left showing of the first is the light along its top and its sunward edge.
function rimmed(it,fn,min){
  const b=bk(it.d);
  if(it.px>(min||9)){const w=clamp(it.px*.035,1,2.6);ctx.fillStyle=ctx.strokeStyle=RIMC[b];fn(it,0,0);ctx.fillStyle=ctx.strokeStyle=OBJ[b];fn(it,(it.x>sunX?1:-1)*w*.5,w);}
  else{ctx.fillStyle=ctx.strokeStyle=OBJ[b];fn(it,0,0);}
}
// Shadows fall toward us, away from the sun.
let SHX=0,SHZ=1,SHL=2.4,SHB='';
function shTip(it,L){const Z=Math.max(D0,it.d-L*SHZ);proj(Z,0);PX=CX+((it.x-CX)/it.sc+L*SHX)*PS;}
function shadow(it,r,L){
  if(it.px<4.2)return;shTip(it,L);const dx=PX-it.x,dy=PY-it.y;if(dy<.8)return;
  ctx.fillStyle=SHB;ctx.beginPath();ctx.ellipse(it.x+dx*.55,it.y+dy*.5,Math.max(.7,r),dy*.62,0,0,TAU);ctx.fill();
}
function shadowLine(it,w,L){
  if(it.px<5)return;shTip(it,L);ctx.strokeStyle=SHC;ctx.lineWidth=Math.max(1,w);ctx.lineCap='round';ctx.beginPath();ctx.moveTo(it.x,it.y);ctx.lineTo(PX,PY);ctx.stroke();
}
function star(x,y,r,n,k){for(let i=0;i<n*2;i++){const a=i*PI/n-PI/2,q=i&1?r*k:r;i?ctx.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q):ctx.moveTo(x+Math.cos(a)*q,y+Math.sin(a)*q);}ctx.closePath();}
const SHAPE={
  shrub(it,ox,oy){const x=it.x+ox,y=it.y+oy,r=it.px;seedr(it.seed);ctx.beginPath();for(let n=2+(rf()*3|0);n>0;n--){const cx=x+(rf()-.5)*r*1.5,a=r*(.5+rf()*.5);ctx.moveTo(cx-a,y);ctx.ellipse(cx,y,a,a*(.55+rf()*.4),0,PI,TAU);}ctx.fill();},
  bush(it,ox,oy){const x=it.x+ox,y=it.y+oy,r=it.px,gr=it.k==='grass';seedr(it.seed);ctx.beginPath();const n=(gr?3:5)+(rf()*4|0);
    for(let i=0;i<n;i++){const a=-PI/2+((i+rf()*.6)/(n-1)-.5)*(gr?1.5:2.4),l=r*(.7+rf()*.6),b=r*(gr?.07:.1);ctx.moveTo(x-b,y);ctx.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);ctx.lineTo(x+b,y);}ctx.fill();},
  rock(it,ox,oy){const x=it.x+ox,y=it.y+oy,r=it.px;seedr(it.seed);const n=5+(rf()*3|0);ctx.beginPath();ctx.moveTo(x-r,y);
    for(let i=1;i<n;i++){const a=PI+PI*i/n+(rf()-.5)*.3,q=r*(.6+rf()*.5);ctx.lineTo(x+Math.cos(a)*q*1.1,y+Math.sin(a)*q*.8);}ctx.lineTo(x+r,y);ctx.fill();},
  barrel(it,ox,oy){const x=it.x+ox,y=it.y+oy,r=it.px;ctx.beginPath();ctx.ellipse(x,y-r*.75,r*.7,r*.85,0,0,TAU);ctx.rect(x-r*.6,y-r*.7,r*1.2,r*.7);ctx.fill();},
  yucca(it,ox,oy){const x=it.x+ox,y=it.y+oy,h=it.px,w=Math.max(1,h*.09);ctx.beginPath();ctx.rect(x-w/2,y-h*.55,w,h*.55);star(x,y-h*.68,h*.36,9,.3);ctx.fill();},
  saguaro(it,ox,oy){const x=it.x+ox,y=it.y+oy,h=it.px;seedr(it.seed);const tw=Math.max(1,it.sc*(.34+rf()*.16)*Math.min(1.25,it.sz/5+.4)),na=rf()<.18?0:1+(rf()*3.2|0);
    ctx.lineWidth=tw;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-h+tw*.5);
    for(let i=0;i<na;i++){const sd=(i+(rf()<.5?1:0))&1?1:-1,ah=h*(.28+rf()*.38),ol=tw*(1.3+rf()*1.1),tp=Math.min(h*.94,ah+h*(.14+rf()*.34));ctx.moveTo(x,y-ah);ctx.lineTo(x+sd*ol,y-ah);ctx.lineTo(x+sd*ol,y-tp);}
    ctx.stroke();},
  joshua(it,ox,oy){const x=it.x+ox,y=it.y+oy,h=it.px;seedr(it.seed);const th=h*(.4+rf()*.15),tx=x+(rf()-.5)*h*.16,ty=y-th,n=2+(rf()*3|0);
    ctx.lineWidth=Math.max(1,h*.055);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);const e=[];
    for(let i=0;i<n;i++){const a=-PI/2+((i+.5)/n-.5)*2.2+(rf()-.5)*.3,l=h*(.26+rf()*.26),ex=tx+Math.cos(a)*l,ey=ty+Math.sin(a)*l;ctx.moveTo(tx,ty);ctx.lineTo(ex,ey);e.push(ex,ey);}
    ctx.stroke();ctx.beginPath();for(let i=0;i<e.length;i+=2){if(h>26)star(e[i],e[i+1],h*.15,8,.35);else{ctx.moveTo(e[i]+h*.11,e[i+1]);ctx.arc(e[i],e[i+1],h*.11,0,TAU);}}ctx.fill();},
  dead(it,ox,oy){const x=it.x+ox,y=it.y+oy,h=it.px;seedr(it.seed);ctx.lineWidth=Math.max(1,h*.04);ctx.beginPath();const ty=y-h*.5;ctx.moveTo(x,y);ctx.lineTo(x+h*.03,ty);
    for(let i=0,n=3+(rf()*3|0);i<n;i++){const a=-PI/2+(rf()-.5)*2,l=h*(.25+rf()*.3),by=y-h*(.3+rf()*.25),ex=x+Math.cos(a)*l,ey=by+Math.sin(a)*l;ctx.moveTo(x,by);ctx.lineTo(ex,ey);ctx.lineTo(ex+Math.cos(a-.7)*l*.4,ey+Math.sin(a-.7)*l*.4);}
    ctx.stroke();},
};
const STROKED={saguaro:1,joshua:1,dead:1};
// Far land: its outline is worked out once from the hash of where it stands, and kept while it is in view.
const farCache=new Map();
function farShape(h,bi,kind){
  let o=farCache.get(h);if(o)return o;
  const g=stream(h),q=(a,b)=>a+(b-a)*g(),p=[],G=FB[bi].g,hk=Math.sqrt(G);
  if(kind==='mesa'){const w=q(260,900)*G,ht=q(70,170)*hk,t=q(.25,.42)*ht;p.push(-w*.64,0,-w*.5,t*.55,-w*.44,t);let x=-w*.42;p.push(x,ht*q(.9,1));
    while(x<w*.42){x=Math.min(w*.42,x+q(.08,.25)*w);const y=ht*q(.93,1.02);p.push(x,y);if(g()<.3&&x<w*.4)p.push(x,y-ht*q(.04,.12));}
    p.push(w*.44,t,w*.5,t*.55,w*.64,0);}
  else if(kind==='butte'){const w=q(90,240)*G,ht=q(120,260)*hk;p.push(-w*1.2,0,-w*.62,ht*.3,-w*.44,ht*.44,-w*.4,ht*q(.9,1));let x=-w*.4;
    while(x<w*.4){x=Math.min(w*.4,x+q(.15,.4)*w);p.push(x,ht*q(.88,1.04));if(g()<.4&&x<w*.38)p.push(x,ht*q(.7,.85));}
    p.push(w*.44,ht*.44,w*.62,ht*.3,w*1.2,0);}
  else if(kind==='spires'){const w=q(200,500)*G,ht=q(110,240)*hk,n=2+(g()*4|0);p.push(-w*.7,0,-w*.45,ht*.2);
    for(let i=0;i<n;i++){const x=-w*.4+w*.8*(i+q(.2,.8))/n,sw=w*q(.025,.06),sh=ht*q(.5,1);p.push(x-sw*1.6,ht*.24,x-sw,sh*.9,x-sw*.3,sh,x+sw*.4,sh*.96,x+sw,sh*.8,x+sw*1.7,ht*.22);}
    p.push(w*.45,ht*.2,w*.7,0);}
  else{const w=q(400,1200)*G,ht=q(40,110)*hk,a=q(.3,.7),b=q(-.4,.4),c=q(.15,.3);for(let i=0;i<=24;i++){const t=i/24*2-1;p.push(t*w*.6,ht*Math.max(0,(Math.exp(-(((t-b)/.38)**2))+a*Math.exp(-(((t+.45)/c)**2)))*(1-t*t)));}}
  o={p,kind};if(farCache.size>300)farCache.clear();farCache.set(h,o);return o;
}
function farPath(o,x,y,sc){const p=o.p;ctx.beginPath();ctx.moveTo(x+p[0]*sc,y+2);for(let i=0;i<p.length;i+=2)ctx.lineTo(x+p[i]*sc,y-p[i+1]*sc);ctx.lineTo(x+p[p.length-2]*sc,y+2);ctx.fill();}
function drawFar(it){
  const o=farShape(it.seed,it.a,FK[it.b]),hz=lg(700,40000,it.d),c=mix(mix(P.obj,P.objF,lg(400,4000,it.d)),P.haze,hz*.72),tall=o.p.reduce((m,v,i)=>i&1?Math.max(m,v):m,0)*it.sc;
  if(tall<.7)return;
  if(tall>10){const w=clamp(tall*.035,1,7);ctx.fillStyle=rgb(mix(c,P.rim,.55-hz*.3));farPath(o,it.x,it.y,it.sc);ctx.fillStyle=rgb(c);farPath(o,it.x+(it.x>sunX?1:-1)*w,it.y+w*.5,it.sc);}
  else{ctx.fillStyle=rgb(c);farPath(o,it.x,it.y,it.sc);}
  // Clefts down the face of a cliff.
  if(tall>36&&o.kind!=='hills'){ctx.strokeStyle=rgba(P.obj,.3);ctx.lineWidth=Math.max(1,tall*.012);ctx.beginPath();const p=o.p;
    for(let i=6;i<p.length-6;i+=2){if(p[i+1]<p[1]+1)continue;const x=it.x+p[i]*it.sc+tall*.02;ctx.moveTo(x,it.y-p[i+1]*it.sc+tall*.05);ctx.lineTo(x+(i%3-1)*tall*.02,it.y-p[i+1]*it.sc*.5);}ctx.stroke();}
}
function drawPole(it){
  const b=bk(it.d);
  if(it.b>=2){
    const x=it.x,y=it.y,sc=it.sc,h=8.6*sc,ca=1.1*sc,lw=Math.max(1,.2*sc);
    if(it.d<140)shadowLine(it,lw,14);
    ctx.strokeStyle=OBJ[b];ctx.lineCap='butt';ctx.lineWidth=lw;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-h);ctx.stroke();
    ctx.lineWidth=Math.max(1,lw*.6);ctx.beginPath();ctx.moveTo(x-ca,y-h*.93);ctx.lineTo(x+ca,y-h*.93);ctx.moveTo(x-ca*.6,y-h*.84);ctx.lineTo(x+ca*.6,y-h*.84);ctx.stroke();
    if(lw>2.6){ctx.strokeStyle=RIMC[b];ctx.lineWidth=Math.max(1,lw*.2);const e=(x>sunX?-1:1)*lw*.4;ctx.beginPath();ctx.moveTo(x+e,y);ctx.lineTo(x+e,y-h);ctx.moveTo(x-ca,y-h*.93-lw*.3);ctx.lineTo(x+ca,y-h*.93-lw*.3);ctx.stroke();}
  }
  if(it.a&&it.b<760)wires(it.b,it.lat,b);
}
// Wires hang in the world and not on the screen. A span is a row of points between its two poles, in metres, each lower
// by the sag at that point, so a wire keeps one shape from far off until its nearer pole is behind us. Points are evenly
// spaced in 1/distance, which is evenly along the screen, and the span starts where it is already out of the picture.
const WSAG=.75,WN=24,WX=new Float64Array(WN+1),WY=new Float64Array(WN+1),WS=new Float64Array(WN+1),WQ=new Float64Array(WN+1),WIRE=[1.1,7.998,-1.1,7.998,.66,7.224,-.66,7.224];
function wires(da,lat,b){
  const db=da+POLE,a=Math.max(da,2,(Math.abs(lat)-2.6)*F/(W*.5+100));if(a>=db)return;
  proj(db,lat);const xb=PX,yb=PY-8*PS;proj(a,lat);
  const n=clamp(Math.ceil(Math.hypot(PX-xb,PY-8*PS-yb)/12),1,WN),ia=1/a,ib=1/db;
  for(let i=0;i<=n;i++){const d=1/(ia+(ib-ia)*i/n),q=(d-da)/POLE;proj(d,lat);WX[i]=PX;WY[i]=PY;WS[i]=PS;WQ[i]=WSAG*4*q*(1-q);}
  ctx.strokeStyle=OBJ[b];ctx.lineCap='butt';ctx.lineJoin='round';ctx.globalAlpha=.8*smooth(760,560,da);
  // A near span is stroked a few points at a time, so the wire thins with distance along its length.
  const st=WS[0]*.03>.5?2:n;
  for(let i0=0;i0<n;i0+=st){
    const i1=Math.min(n,i0+st);ctx.lineWidth=clamp(.015*(WS[i0]+WS[i1]),.5,2.2);ctx.beginPath();
    for(let w=0;w<8;w+=2)for(let i=i0;i<=i1;i++){const x=WX[i]+WIRE[w]*WS[i],y=WY[i]-(WIRE[w+1]-WQ[i])*WS[i];if(i===i0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
    ctx.stroke();
  }
  ctx.globalAlpha=1;
}
function drawFence(it){
  const s0=S-ZC,b=bk(40);ctx.strokeStyle=OBJ[b];ctx.lineCap='butt';ctx.globalAlpha=.9;
  ctx.beginPath();const tops=[];
  for(let s=Math.ceil(it.a/5)*5;s<=it.b;s+=5){const d=s-s0;if(d<D0)continue;proj(d,it.lat);const h=1.25*PS;if(PY-h<VIS[Math.min(NT,PU+1)]){const w=Math.max(1.3,.1*PS);ctx.rect(PX-w/2,PY-h,w,h);}tops.push(PX,PY-h,PS);}
  ctx.fillStyle=OBJ[b];ctx.fill();
  ctx.beginPath();for(let w=0;w<2;w++){for(let i=0;i<tops.length;i+=3){const y=tops[i+1]+tops[i+2]*(.12+w*.42);i?ctx.lineTo(tops[i],y):ctx.moveTo(tops[i],y);}}
  ctx.lineWidth=1;ctx.globalAlpha=.6;ctx.stroke();ctx.globalAlpha=1;
}
function drawSign(it){
  const b=bk(it.d),x=it.x,y=it.y,sc=it.sc,h=2.5*sc,t=it.seed>>>28&3,r=.42*sc;
  shadowLine(it,sc*.08,5);
  ctx.strokeStyle=OBJ[b];ctx.lineCap='butt';ctx.lineWidth=Math.max(1,.07*sc);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-h);ctx.stroke();
  const face=(ox,oy)=>{ctx.beginPath();const cy=y-h+oy,cx=x+ox;if(t===0){ctx.moveTo(cx,cy-r*1.2);ctx.lineTo(cx+r*1.2,cy);ctx.lineTo(cx,cy+r*1.2);ctx.lineTo(cx-r*1.2,cy);}else if(t===1)ctx.rect(cx-r*.8,cy-r*1.1,r*1.6,r*2.1);else if(t===2)ctx.arc(cx,cy,r,0,TAU);else ctx.rect(cx-r*1.1,cy-r*.6,r*2.2,r*1.2);ctx.fill();};
  if(r>3){ctx.fillStyle=RIMC[b];face(0,0);ctx.fillStyle=rgb(mix(P.obj,P.roadM,.5));face((x>sunX?1:-1)*.8,1.2);}else{ctx.fillStyle=OBJ[b];face(0,0);}
}
function drawBoard(it){
  const b=bk(it.d),x=it.x,y=it.y,sc=it.sc,w=4.6*sc,y0=y-4.4*sc,y1=y-8.6*sc;
  shadow(it,w*.8,9);
  ctx.strokeStyle=OBJ[b];ctx.lineCap='butt';ctx.lineWidth=Math.max(1,.22*sc);ctx.beginPath();ctx.moveTo(x-w*.6,y);ctx.lineTo(x-w*.6,y0);ctx.moveTo(x+w*.6,y);ctx.lineTo(x+w*.6,y0);ctx.stroke();
  if(w>8){ctx.fillStyle=RIMC[b];ctx.fillRect(x-w,y1,w*2,y0-y1);ctx.fillStyle=OBJ[b];ctx.fillRect(x-w,y1+Math.max(1,.12*sc),w*2,y0-y1);
    // An old hoarding: a paler face, and whatever is still pasted to it.
    seedr(it.seed);ctx.fillStyle=rgba(P.roadM,.5);ctx.fillRect(x-w*.94,y1+.3*sc,w*1.88,y0-y1-.5*sc);
    ctx.fillStyle=rgba(P.obj,.55);for(let i=2+(rf()*3|0);i>0;i--)ctx.fillRect(x-w*.85+rf()*w*1.3,y1+(.6+rf()*2)*sc,w*(.2+rf()*.5),sc*(.3+rf()*.9));
  }else{ctx.fillStyle=OBJ[b];ctx.fillRect(x-w,y1,w*2,y0-y1);}
}
function drawPump(it){
  const b=bk(it.d),x=it.x,y=it.y,sc=it.sc,u=sc*(it.seed&512?1:-1),a=.3*Math.sin(T*.85+(it.seed>>>12&63)),ca=Math.cos(a),sa=Math.sin(a),py=y-5.2*sc;
  shadow(it,3*sc,8);
  ctx.strokeStyle=ctx.fillStyle=OBJ[b];ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=Math.max(1,.32*sc);
  ctx.beginPath();ctx.moveTo(x-1.5*u,y);ctx.lineTo(x,py);ctx.lineTo(x+1.5*u,y);ctx.moveTo(x-3.4*u*ca,py-3.4*sc*sa*-1);ctx.lineTo(x+3.6*u*ca,py+3.6*sc*sa*-1);
  const hx=x+3.6*u*ca,hy=py-3.6*sc*sa;ctx.moveTo(hx,hy);ctx.lineTo(hx,y-.4*sc);
  const tx=x-3.4*u*ca,ty=py+3.4*sc*sa;ctx.moveTo(tx,ty);ctx.lineTo(x-3.2*u,y-1.4*sc);ctx.stroke();
  ctx.beginPath();ctx.arc(hx,hy+.5*sc,.75*sc,0,TAU);ctx.arc(x-3.2*u,y-1.4*sc,1.05*sc,0,TAU);ctx.rect(x-4.4*u,y-.5*sc,2.6*u,.5*sc);ctx.fill();
}
function drawMast(it){
  const b=bk(it.d),x=it.x,y=it.y,h=it.px;
  ctx.strokeStyle=OBJ[b];ctx.lineCap='butt';ctx.lineWidth=Math.max(1,it.sc*.5);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-h);ctx.stroke();
  ctx.lineWidth=.6;ctx.globalAlpha=.5*it.al;ctx.beginPath();for(let e=-1;e<=1;e+=2){ctx.moveTo(x,y-h*.95);ctx.lineTo(x+e*h*.4,y);ctx.moveTo(x,y-h*.55);ctx.lineTo(x+e*h*.26,y);}ctx.stroke();
  const on=(T*.9+(it.seed&255)/255)%1.6<.5;ctx.globalAlpha=it.al;
  ctx.fillStyle=on?'rgb(255,70,50)':'rgb(150,30,26)';const r=Math.max(1.2,it.sc*.9);ctx.fillRect(x-r,y-h-r,r*2,r*2);ctx.fillStyle='rgb(200,40,30)';ctx.fillRect(x-r*.7,y-h*.5-r*.7,r*1.4,r*1.4);
  if(on){ctx.globalAlpha=.25*it.al;ctx.beginPath();ctx.arc(x,y-h,r*4,0,TAU);ctx.fill();}
  ctx.globalAlpha=1;
}
function drawMill(it){
  const b=bk(it.d),x=it.x,y=it.y,sc=it.sc,h=9.5*sc,r=1.7*sc,d=it.seed&512?1:-1;
  shadow(it,2*sc,10);
  ctx.strokeStyle=ctx.fillStyle=OBJ[b];ctx.lineCap='butt';ctx.lineWidth=Math.max(1,.14*sc);
  ctx.beginPath();ctx.moveTo(x-1.1*sc,y);ctx.lineTo(x,y-h);ctx.lineTo(x+1.1*sc,y);ctx.moveTo(x-.75*sc,y-h*.33);ctx.lineTo(x+.75*sc,y-h*.33);ctx.moveTo(x-.4*sc,y-h*.66);ctx.lineTo(x+.4*sc,y-h*.66);
  ctx.moveTo(x,y-h);ctx.lineTo(x-d*2.6*sc,y-h);ctx.stroke();
  ctx.beginPath();ctx.moveTo(x-d*2.6*sc,y-h-.7*sc);ctx.lineTo(x-d*3.6*sc,y-h-.9*sc);ctx.lineTo(x-d*3.6*sc,y-h+.9*sc);ctx.lineTo(x-d*2.6*sc,y-h+.7*sc);ctx.fill();
  const a0=T*(1.2+(it.seed>>>12&15)*.1);ctx.lineWidth=Math.max(1,.2*sc);ctx.beginPath();for(let i=0;i<10;i++){const a=a0+i*TAU/10;ctx.moveTo(x+Math.cos(a)*r*.25,y-h+Math.sin(a)*r*.25);ctx.lineTo(x+Math.cos(a)*r,y-h+Math.sin(a)*r);}ctx.stroke();
  // The tank it fills.
  const tx=x+d*4.2*sc;ctx.fillRect(tx-1.5*sc,y-4.4*sc,3*sc,2.2*sc);ctx.lineWidth=Math.max(1,.12*sc);ctx.beginPath();ctx.moveTo(tx-1.3*sc,y);ctx.lineTo(tx-1.3*sc,y-2.3*sc);ctx.moveTo(tx+1.3*sc,y);ctx.lineTo(tx+1.3*sc,y-2.3*sc);ctx.stroke();
  if(sc>4){ctx.fillStyle=RIMC[b];ctx.fillRect(tx-1.5*sc,y-4.4*sc,3*sc,Math.max(1,.1*sc));}
}

/* ---------- what moves on the ground ---------- */
const VEH={car:[1.8,1.38],pickup:[1.95,1.8],van:[2,2.15],truck:[2.5,3.7],bike:[.7,1.5]};
function drawVeh(it){
  const m=it.m,x=it.x,y=it.y,sc=it.sc,z=VEH[m.type],w=z[0]*sc,h=z[1]*sc,b=bk(it.d),bike=m.type==='bike';
  const lamp=rgb(mix(P.sun0,[255,250,236],.6));
  if(w>5){
    ctx.fillStyle=rgba(mix(P.road,[2,2,6],.6),.6);ctx.beginPath();ctx.ellipse(x,y,w*.62,Math.max(1,w*.07),0,0,TAU);ctx.fill();
    ctx.fillStyle=RIMC[b];
    const body=o=>{ctx.beginPath();if(bike){ctx.ellipse(x,y-h*.3+o,w*.22,h*.3,0,0,TAU);ctx.rect(x-w*.42,y-h*.86+o,w*.84,h*.42);ctx.ellipse(x,y-h*.92+o,w*.3,h*.11,0,0,TAU);}
      else if(m.type==='truck'){ctx.rect(x-w/2,y-h+o,w,h*.86);ctx.rect(x-w*.46,y-h*.2+o,w*.92,h*.14);}
      else{ctx.rect(x-w/2,y-h*.62+o,w,h*.5);ctx.moveTo(x-w*.44,y-h*.6+o);ctx.lineTo(x-w*.36,y-h+o);ctx.lineTo(x+w*.36,y-h+o);ctx.lineTo(x+w*.44,y-h*.6+o);}
      ctx.fill();};
    body(0);ctx.fillStyle=OBJ[b];body(Math.max(1,w*.03));
    if(!bike){ctx.fillStyle='#050308';ctx.fillRect(x-w*.48,y-h*.13,w*.2,h*.13);ctx.fillRect(x+w*.28,y-h*.13,w*.2,h*.13);
      ctx.fillStyle=rgb(mix(P.obj,P.mid,.35));if(m.type==='truck')ctx.fillRect(x-w*.42,y-h*.66,w*.84,h*.2);else{ctx.beginPath();ctx.moveTo(x-w*.4,y-h*.63);ctx.lineTo(x-w*.33,y-h*.95);ctx.lineTo(x+w*.33,y-h*.95);ctx.lineTo(x+w*.4,y-h*.63);ctx.fill();}}
  }
  // Its lamps: a soft glow, and a point of light that never gets smaller than a pixel.
  const ly=y-(m.type==='truck'?h*.22:bike?h*.66:h*.42),gr=Math.max(3.5,sc*1.3),cr=Math.max(.9,sc*.11),off=bike?[0]:[-w*.36,w*.36];
  for(const o of off){const g=ctx.createRadialGradient(x+o,ly,0,x+o,ly,gr);g.addColorStop(0,rgba(P.sun0,.55));g.addColorStop(1,rgba(P.sun0,0));ctx.fillStyle=g;ctx.beginPath();ctx.arc(x+o,ly,gr,0,TAU);ctx.fill();
    ctx.fillStyle=lamp;ctx.beginPath();ctx.arc(x+o,ly,cr,0,TAU);ctx.fill();}
  if(m.type==='truck'&&w>10){ctx.fillStyle=rgb(P.line);for(let i=-2;i<=2;i++)ctx.fillRect(x+i*w*.2-1,y-h-2,2,2);}
}
function drawBeast(it){
  const m=it.m,x=it.x,sc=it.sc*(m.k==='hare'?.42:1),dir=m.vl>0?1:-1,hop=m.k==='hare'?Math.abs(Math.sin(m.age*7))*.25*it.sc:0,y=it.y-hop,b=bk(it.d),ph=m.age*(m.k==='hare'?14:9);
  ctx.fillStyle=ctx.strokeStyle=OBJ[b];
  ctx.beginPath();ctx.ellipse(x,y-.52*sc,.5*sc,.2*sc,0,0,TAU);
  ctx.moveTo(x+dir*.38*sc,y-.6*sc);ctx.lineTo(x+dir*.82*sc,y-.78*sc);ctx.lineTo(x+dir*.9*sc,y-.66*sc);ctx.lineTo(x+dir*.56*sc,y-.5*sc);ctx.closePath();
  if(m.k==='hare'){ctx.moveTo(x+dir*.6*sc,y-.76*sc);ctx.lineTo(x+dir*.5*sc,y-1.2*sc);ctx.lineTo(x+dir*.7*sc,y-.8*sc);}
  else{ctx.moveTo(x+dir*.6*sc,y-.76*sc);ctx.lineTo(x+dir*.62*sc,y-.94*sc);ctx.lineTo(x+dir*.72*sc,y-.78*sc);ctx.moveTo(x-dir*.46*sc,y-.56*sc);ctx.lineTo(x-dir*.95*sc,y-.4*sc);ctx.lineTo(x-dir*.48*sc,y-.46*sc);}
  ctx.fill();
  ctx.lineWidth=Math.max(1,.07*sc);ctx.lineCap='round';ctx.beginPath();
  for(let i=0;i<4;i++){const lx=x+(i<2?-.3:.3)*sc*dir,s=Math.sin(ph+(i&1?PI:0)+(i<2?0:1.2))*.2*sc;ctx.moveTo(lx,y-.42*sc);ctx.lineTo(lx+s,it.y);}
  ctx.stroke();
}
function drawTumble(it){
  const m=it.m,r=m.r*it.sc,x=it.x,y=it.y-r-Math.abs(Math.sin(m.age*3.1))*m.r*it.sc*1.4;
  ctx.strokeStyle=OBJ[bk(it.d)];ctx.lineWidth=Math.max(.8,r*.09);ctx.beginPath();ctx.arc(x,y,r,0,TAU);seedr(m.seed);
  for(let i=0;i<7;i++){const a=m.rot+rf()*TAU,c=m.rot+rf()*TAU;ctx.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r);ctx.quadraticCurveTo(x+(rf()-.5)*r,y+(rf()-.5)*r,x+Math.cos(c)*r,y+Math.sin(c)*r);}
  ctx.stroke();
}
function drawDevil(it){
  const m=it.m,sc=it.sc,h=m.h*sc,x=it.x,y=it.y,k=Math.min(1,m.age/6,(m.life-m.age)/8);if(k<=0)return;
  ctx.fillStyle=rgba(mix(P.haze,P.sLit,.4),.26*k);ctx.beginPath();ctx.moveTo(x-h*.03,y);
  for(let i=1;i<=10;i++){const t=i/10;ctx.lineTo(x+Math.sin(T*1.3+t*5+m.ph)*h*.05*t-h*(.03+.11*t*t),y-h*t);}
  for(let i=10;i>=0;i--){const t=i/10;ctx.lineTo(x+Math.sin(T*1.3+t*5+m.ph)*h*.05*t+h*(.03+.11*t*t),y-h*t);}
  ctx.fill();
}
function drawTrain(it){
  const m=it.m,s0=S-ZC;ctx.fillStyle=rgb(mix(P.obj,P.objF,.7));
  for(let j=0;j<m.n;j++){
    const d=m.s-m.dir*j*17-s0;if(d<120||d>DMAX)continue;
    proj(d,m.lat);const x1=PX,y=PY,h=Math.max(1.2,(j?3.6:4.4)*PS);proj(d+15,m.lat);
    ctx.fillRect(Math.min(x1,PX),y-h,Math.max(1.5,Math.abs(PX-x1)),h);
    if(!j){ctx.fillStyle=rgb(P.sun0);ctx.fillRect((m.dir>0?PX:x1)-1,y-h*.7,2,2);ctx.fillStyle=rgb(mix(P.obj,P.objF,.7));}
  }
}
const DRAW={far:drawFar,pole:drawPole,fence:drawFence,sign:drawSign,board:drawBoard,pump:drawPump,mast:drawMast,mill:drawMill,veh:drawVeh,coyote:drawBeast,hare:drawBeast,tumble:drawTumble,devil:drawDevil,train:drawTrain};
const dbg={};
// Small far things of one colour are gathered into one path and filled together.
let batch=-1;
const flush=()=>{if(batch>=0){ctx.fill();batch=-1;}};
function drawFlat(){
  for(let lit=0;lit<2;lit++){
    ctx.fillStyle=lit?rgba(mix(P.sLit,P.hor,.4),.34):rgba(mix(P.sFar,P.obj,.3),.4);ctx.beginPath();
    for(let i=0;i<flat.length;i+=5){if(flat[i+4]!==lit)continue;ctx.moveTo(flat[i]+flat[i+2],flat[i+1]);ctx.ellipse(flat[i],flat[i+1],flat[i+2],flat[i+3],0,0,TAU);}
    ctx.fill();
  }
}
function drawItem(it){
  const vis=VIS[Math.min(NT,it.u+1)];
  if(it.px<4.2&&SIZE[it.k]){
    if(it.y>vis+1)return;
    const b=bk(it.d);if(b!==batch){flush();batch=b;ctx.fillStyle=OBJ[b];ctx.beginPath();}
    if(TREE[it.k]){const w=Math.max(1,it.px*.16);ctx.rect(it.x-w/2,it.y-it.px,w,it.px);}
    else{const r=Math.max(.8,it.px);ctx.moveTo(it.x-r,it.y);ctx.ellipse(it.x,it.y,r,r*.75,0,PI,TAU);}
    return;
  }
  flush();
  let cl=false;
  if(it.k!=='fence'&&it.k!=='train'&&it.y>vis+1.5){if(it.y-(it.k==='far'?it.px*1.4:it.px*1.3)>vis)return;cl=true;ctx.save();ctx.beginPath();ctx.rect(0,0,W,vis);ctx.clip();}
  if(it.al<1)ctx.globalAlpha=it.al;
  const f=DRAW[it.k];
  if(f)f(it);
  else if(STROKED[it.k]){ctx.lineCap='round';ctx.lineJoin='round';shadowLine(it,it.px*.08,it.sz*SHL);ctx.lineCap='round';rimmed(it,SHAPE[it.k],20);}
  else{if(it.k!=='grass')shadow(it,it.px*(it.k==='yucca'?.35:1.05),it.sz*(it.k==='yucca'?SHL:1.5));rimmed(it,SHAPE[it.k==='grass'?'bush':it.k]);}
  if(it.al<1)ctx.globalAlpha=1;
  if(cl)ctx.restore();
}

/* ---------- the car ---------- */
// A point on the car, given by how far to the side, how high and how far forward of its back it is, lands here on the plane of its back.
let CPX=0,CPY=0;
function cp(x,h,dz){const k=ZC/(ZC+dz);CPX=(x+dz*yaw)*k;CPY=-(CAMH-(CAMH-h)*k);}
const RACK=[];{const g=stream(WORLD.car.seed);let x=-.5;while(x<.42){const w=.2+g()*.3;RACK.push([x,Math.min(w,.5-x),.16+g()*.2]);x+=w+.03;}}
function drawShadow(){
  // The car stands between us and the sun, so its shadow runs back along the road to where we are.
  const a=(.62-low*.25),sl=Math.tan(clamp(theta(S),-.5,.5));
  ctx.fillStyle=rgba(mix(P.road,[3,3,9],.75),a);ctx.beginPath();
  const n=9;for(let i=0;i<=n;i++){const d=lerp(ZC+4.2,D0,i/n),w=lerp(1.05,1.42,i/n);proj(d,carX+(ZC+2-d)*sl-w);i?ctx.lineTo(PX,PY):ctx.moveTo(PX,PY);}
  ctx.lineTo(PX,H+4);
  for(let i=n;i>=0;i--){const d=lerp(ZC+4.2,D0,i/n),w=lerp(1.05,1.42,i/n);proj(d,carX+(ZC+2-d)*sl+w);if(i===n)ctx.lineTo(PX,H+4);ctx.lineTo(PX,PY);}
  ctx.fill();
}
function drawCar(){
  proj(ZC,carX);const x=PX,y=PY,sc=PS,C=WORLD.car,B=C.body,g=ctx;
  const dark=rgb(mix(B,[4,3,8],.5)),mid=rgb(B),lit=rgb(mix(B,P.glow,.3)),hot=rgb(mix(B,P.hor,.6)),rim=rgb(mix(P.sun1,P.sun0,.45)),lum=.62+.38*brake;
  const pl=p=>{g.beginPath();for(let i=0;i<p.length;i+=3){cp(p[i],p[i+1],p[i+2]);i?g.lineTo(CPX,CPY):g.moveTo(CPX,CPY);}g.closePath();};
  g.save();g.translate(x,y-bob*sc);g.rotate(roll);g.scale(sc,sc);g.lineCap='round';g.lineJoin='round';
  // Red from the lamps on the road behind, tyres, and the dark under the car.
  g.save();g.scale(1,.2);let gr=g.createRadialGradient(0,.6,.1,0,.6,2.6);gr.addColorStop(0,`rgba(255,40,24,${.1+.3*brake})`);gr.addColorStop(1,'rgba(255,40,24,0)');g.fillStyle=gr;g.beginPath();g.arc(0,.6,2.6,0,TAU);g.fill();g.restore();
  g.fillStyle='#06040a';g.fillRect(-.97,-.62,.29,.62);g.fillRect(.68,-.62,.29,.62);g.fillRect(-.72,-.44,1.44,.32);
  g.fillStyle=rgb(mix([104,92,116],P.glow,.25));g.beginPath();g.ellipse(-.5,-.2,.052,.042,0,0,TAU);g.ellipse(.5,-.2,.052,.042,0,0,TAU);g.fill();
  g.fillStyle='#030206';g.beginPath();g.ellipse(-.5,-.2,.032,.026,0,0,TAU);g.ellipse(.5,-.2,.032,.026,0,0,TAU);g.fill();
  // The wings and the bonnet, seen past the cabin.
  pl([-.97,.88,.4,-.92,.86,4.5,.92,.86,4.5,.97,.88,.4]);g.fillStyle=lit;g.fill();
  // The back of the body.
  g.beginPath();g.moveTo(-.92,-.24);g.lineTo(-.975,-.5);g.lineTo(-.985,-.8);g.quadraticCurveTo(-.97,-.935,-.88,-.955);g.lineTo(.88,-.955);g.quadraticCurveTo(.97,-.935,.985,-.8);g.lineTo(.975,-.5);g.lineTo(.92,-.24);g.closePath();
  gr=g.createLinearGradient(0,-.96,0,-.24);gr.addColorStop(0,mid);gr.addColorStop(.3,dark);gr.addColorStop(1,'#06040a');g.fillStyle=gr;g.fill();
  // The boot lid, which mirrors the sky.
  pl([-.88,.955,0,-.82,.99,1.15,.82,.99,1.15,.88,.955,0]);gr=g.createLinearGradient(0,-.955,0,-1.11);gr.addColorStop(0,mid);gr.addColorStop(1,hot);g.fillStyle=gr;g.fill();
  if(C.stripes){g.fillStyle='rgba(238,226,214,.2)';for(const e of[-1,1]){pl([e*.07,.955,0,e*.07,.99,1.15,e*.2,.99,1.15,e*.2,.955,0]);g.fill();g.fillRect(e>0?.07:-.2,-.955,.13,.19);}}
  if(C.spoiler){g.fillStyle=mid;g.fillRect(-.93,-1.035,1.86,.085);g.fillStyle=rim;g.fillRect(-.93,-1.035,1.86,.014);}
  // The panel across the back, the lamps, the bumper and the plate.
  g.fillStyle='#07050c';g.fillRect(-.9,-.77,1.8,.25);
  const red=rgb(mix([118,14,14],[255,84,50],lum)),lamp=(x0,w,y0,h)=>{g.fillRect(x0,y0,w,h);g.fillRect(-x0-w,y0,w,h);};
  g.fillStyle=red;
  if(C.tail==='slats'){lamp(.36,.5,-.7,.13);g.fillStyle='#07050c';lamp(.36,.5,-.662,.012);lamp(.36,.5,-.622,.012);}
  else if(C.tail==='bar'){g.fillRect(-.86,-.675,1.72,.075);}
  else if(C.tail==='rounds'){g.beginPath();for(const e of[-1,1])for(const q of[.5,.72]){g.moveTo(e*q+.08,-.64);g.arc(e*q,-.64,.08,0,TAU);}g.fill();}
  else{lamp(.36,.14,-.7,.12);lamp(.53,.14,-.7,.12);lamp(.7,.14,-.7,.12);}
  g.globalCompositeOperation='lighter';
  for(const e of[-1,1]){gr=g.createRadialGradient(e*.61,-.64,.02,e*.61,-.64,.62);gr.addColorStop(0,`rgba(255,48,26,${.3*lum})`);gr.addColorStop(1,'rgba(255,48,26,0)');g.fillStyle=gr;g.beginPath();g.arc(e*.61,-.64,.62,0,TAU);g.fill();}
  g.globalCompositeOperation='source-over';
  if(blink>0&&(blink*2.6)%1>.5){g.fillStyle='rgb(255,176,48)';g.fillRect(blinkS>0?.76:-.9,-.72,.14,.16);}
  gr=g.createLinearGradient(0,-.51,0,-.4);gr.addColorStop(0,rgb(mix([150,132,160],P.glow,.4)));gr.addColorStop(.35,rgb(mix(B,[70,60,90],.6)));gr.addColorStop(1,'#120d1a');
  g.fillStyle=gr;g.fillRect(-.99,-.51,1.98,.11);
  g.fillStyle=rgb(mix([110,100,118],P.mid,.3));g.fillRect(-.16,-.385,.32,.13);g.fillStyle='#0a0810';g.fillRect(-.12,-.34,.24,.02);
  // The cabin: pillars, the back window, and what shows through it against the windscreen.
  pl([-.84,.985,1.15,-.63,1.3,1.95,-.6,1.32,3.3,.6,1.32,3.3,.63,1.3,1.95,.84,.985,1.15]);g.fillStyle=dark;g.fill();
  pl([-.7,1,1.2,-.535,1.275,1.92,.535,1.275,1.92,.7,1,1.2]);g.save();g.clip();
  g.fillStyle=rgb(mix(B,[8,6,14],.72));g.fillRect(-1,-1.5,2,.5);
  gr=g.createLinearGradient(0,-1.42,0,-1.29);gr.addColorStop(0,rgb(mix(P.hor,P.sun1,.25)));gr.addColorStop(1,rgb(P.glow));g.fillStyle=gr;
  const yw=yaw*2.4;g.fillRect(-1,-1.5,2,.205);
  g.fillStyle='#07050b';
  for(const e of[-1,1]){const sx=e*.275+yw;g.fillRect(sx-.17,-1.25,.34,.2);g.beginPath();g.roundRect(sx-.085,-1.385,.17,.15,.03);g.fill();}
  // The driver sits on the right.
  g.beginPath();g.arc(.262+yw,-1.33,.078,0,TAU);g.fill();g.fillRect(-.06+yw*1.3,-1.41,.12,.03);
  g.strokeStyle='#07050b';g.lineWidth=.022;g.beginPath();g.ellipse(.275+yaw*3.3,-1.29,.11,.06,0,PI,TAU);g.stroke();
  if(C.louvres){g.fillStyle='rgba(7,5,11,.85)';for(let i=0;i<5;i++)g.fillRect(-1,-1.385+i*.052,2,.022);}
  g.restore();
  pl([-.63,1.3,1.95,-.6,1.32,3.3,.6,1.32,3.3,.63,1.3,1.95]);gr=g.createLinearGradient(0,-1.51,0,-1.43);gr.addColorStop(0,rgb(mix(P.sun0,P.hor,.15)));gr.addColorStop(1,rgb(mix(P.hor,B,.3)));g.fillStyle=gr;g.fill();
  if(C.stripes){g.fillStyle='rgba(238,226,214,.25)';for(const e of[-1,1]){pl([e*.07,1.31,1.95,e*.07,1.325,3.3,e*.2,1.325,3.3,e*.2,1.31,1.95]);g.fill();}}
  if(C.rack){for(const r of RACK){cp(r[0],1.36,2.6);const x0=CPX,y0=CPY;cp(r[0]+r[1],1.36+r[2],2.6);g.fillStyle=rim;g.fillRect(x0,CPY,CPX-x0,y0-CPY);g.fillStyle=dark;g.fillRect(x0,CPY+.014,CPX-x0,y0-CPY-.014);}}
  // Light along the roof, the pillars, the wings and the edge of the boot.
  g.strokeStyle=rim;g.lineWidth=.014;g.beginPath();cp(-.84,.985,1.15);g.moveTo(CPX,CPY);cp(-.63,1.3,1.95);g.lineTo(CPX,CPY);cp(-.6,1.32,3.3);g.lineTo(CPX,CPY);cp(.6,1.32,3.3);g.lineTo(CPX,CPY);cp(.63,1.3,1.95);g.lineTo(CPX,CPY);cp(.84,.985,1.15);g.lineTo(CPX,CPY);g.stroke();
  g.globalAlpha=.6;g.lineWidth=.012;g.beginPath();g.moveTo(-.985,-.8);g.quadraticCurveTo(-.97,-.935,-.88,-.955);g.lineTo(.88,-.955);g.quadraticCurveTo(.97,-.935,.985,-.8);g.stroke();g.globalAlpha=1;
  for(const e of[-1,1]){cp(e*1.03,1.03,3);g.fillStyle=dark;g.beginPath();g.ellipse(CPX,CPY,.07,.045,0,0,TAU);g.fill();g.fillStyle=rim;g.fillRect(CPX-.06,CPY-.045,.12,.012);}
  if(C.aerial){g.strokeStyle=dark;g.lineWidth=.012;cp(-.8,.97,.5);g.beginPath();g.moveTo(CPX,CPY);cp(-.8+Math.sin(T*2.3)*.02-roll*2,1.9,.5);g.lineTo(CPX,CPY);g.stroke();}
  g.restore();
}

/* ---------- events ---------- */
// The average gap between events of each kind, in seconds, and the average wait for the first.
const SCHED={cloud:{m:10,f:5},wisp:{m:11,f:5},window:{m:9,f:4},oncoming:{m:80,f:28},flock:{m:95,f:20},meteor:{m:120,f:60},tumble:{m:150,f:70},pace:{m:170,f:110},gust:{m:210,f:100},turn:{m:230,f:130},
  sun:{m:260,f:160},hawk:{m:280,f:80},plane:{m:300,f:120},hare:{m:330,f:150},devil:{m:380,f:170},coyote:{m:430,f:210},weather:{m:520,f:260},train:{m:800,f:320},balloon:{m:1000,f:420}};
const nextEv={};for(const k in SCHED)nextEv[k]=expo(SCHED[k].f);
const kmh=v=>Math.round(v*3.6/5)*5;
function fire(k){
  if(k==='cloud')clouds.push(newCloud(ZFAR));
  else if(k==='wisp')wisps.push(newWisp(ZFAR));
  else if(k==='window'){const l=pick(LIGHTS);l.on=!l.on;}
  else if(k==='oncoming'){
    const type=wpick([['car',5],['pickup',2.2],['truck',2],['van',1.5],['bike',1.2]]);
    movers.push({k:'veh',type,s:S+rr(1500,2300),lat:1.5+rr(-.15,.2),v:-rr(18,27),sz:2,age:0});
    say({car:'A car comes the other way',pickup:'A pickup comes the other way',truck:'A lorry comes the other way, lit along its roof',van:'A van comes the other way',bike:'A motorbike comes the other way'}[type]);
  }
  else if(k==='flock'){
    const n=ri(3,13),d=chance(.5)?1:-1,f={b:camTh-d*rr(.5,.8),e:rr(.05,.4),vb:d*rr(.012,.03),ve:rr(-.003,.003),sz:rr(.004,.008),age:0,o:[]};
    for(let i=0;i<n;i++){const r=Math.ceil(i/2),sd=i&1?1:-1;f.o.push({dx:-d*r*f.sz*2.6+rr(-1,1)*f.sz,dy:sd*r*f.sz*1.5+rr(-1,1)*f.sz,ph:rr(0,TAU),f:rr(5,8)});}
    flocks.push(f);say(n>8?'A long skein of birds crosses the sky':n>4?'Birds cross the sky':'A few birds cross the sky');
  }
  else if(k==='meteor'){const a=rr(.2,1.2)*(chance(.5)?1:-1);meteor={b:camTh+rr(-.55,.55),e:HZ/F*rr(.62,.95),vb:Math.sin(a),ve:Math.cos(a)*.6+.3,age:0,life:rr(.5,1.1)};say('A shooting star, high in the dark part of the sky');}
  else if(k==='tumble'){const d=chance(.5)?1:-1;movers.push({k:'tumble',s:S+rr(70,190),lat:-d*rr(14,30),vl:d*rr(3.5,7),v:rr(-1.5,1.5),r:rr(.3,.6),rot:0,seed:u32(),sz:.6,age:0});say('A tumbleweed rolls across the road');}
  else if(k==='pace'){const v=rr(19,28.5);say(v>Vt?`The car picks up to about ${kmh(v)} km/h`:`The car eases off to about ${kmh(v)} km/h`);Vt=v;}
  else if(k==='gust'){
    const d=chance(.5)?1:-1,n=ri(50,90);for(let i=0;i<n;i++)motes.push({s:S+rr(10,260),lat:-d*rr(8,60),h:rr(.05,1.6),vl:d*rr(6,13),vh:rr(-.1,.3),age:-rr(0,5),life:rr(3,7)});
    if(chance(.5))movers.push({k:'tumble',s:S+rr(60,150),lat:-d*rr(16,30),vl:d*rr(5,8),v:rr(-1,1),r:rr(.3,.55),rot:0,seed:u32(),sz:.6,age:0});
    say('A gust carries sand across the road');
  }
  else if(k==='turn'){const w=clamp(warmT+(chance(.5)?1:-1)*rr(.3,.9),-1,1),t=chance(.3)?rr(-.25,.25):w;say(Math.abs(t)<.25?'The evening settles into crimson':t>warmT?'The sky turns toward gold':'The sky turns toward rose');warmT=t;}
  else if(k==='sun'){const h=rr(.035,.19);say(h<sunHT?'The sun sinks a little toward the road':'The car gains on the sun, and it stands a little higher');sunHT=h;}
  else if(k==='hawk'){hawk={b:camTh+rr(-.4,.4),e:rr(.12,.34),r:rr(.02,.05),w:rr(.25,.5)*(chance(.5)?1:-1),ph:rr(0,TAU),age:0,life:rr(40,90)};say('A hawk circles on the warm air');}
  else if(k==='plane'){const d=chance(.5)?1:-1;plane={b:camTh-d*.9,e:rr(.3,.55),vb:d*rr(.012,.02),ve:rr(-.002,.004)};say('An aircraft draws a lit line across the sky');}
  else if(k==='hare'){const d=chance(.5)?1:-1;movers.push({k:'hare',s:S+rr(60,130),lat:-d*rr(8,14),vl:d*rr(7,10),v:0,sz:.5,age:0});say('A hare darts across the road');}
  else if(k==='devil'){const d=chance(.5)?1:-1;movers.push({k:'devil',s:S+rr(700,1800),lat:d*rr(120,500),vl:rr(-2,2),v:rr(8,16),h:rr(30,90),ph:rr(0,9),sz:40,age:0,life:rr(50,110)});say('A dust devil stands up out on the plain');}
  else if(k==='coyote'){const d=chance(.5)?1:-1;movers.push({k:'coyote',s:S+rr(170,300),lat:-d*rr(14,24),vl:d*rr(3,4.6),v:0,sz:1,age:0});say('A coyote trots across the road, far ahead');}
  else if(k==='weather'){const c=rr(.35,1.8);say(c>cloudyT?'More cloud is coming up over the horizon':'The sky ahead is clearing');cloudyT=c;}
  else if(k==='train'){const dir=chance(.5)?1:-1;movers.push({k:'train',dir,s:dir>0?S+rr(2600,3800):S+DMAX,lat:(chance(.5)?1:-1)*rr(700,2000),v:dir>0?rr(9,16):-rr(14,22),n:ri(24,60),sz:4,age:0});say('A long goods train runs beside the road, far out on the plain');}
  else if(k==='balloon'){const n=ri(1,3),b0=camTh+rr(-.5,.5);for(let i=0;i<n;i++)balloons.push({b:b0+rr(-.12,.12),e:rr(.035,.11),r:rr(.006,.012),vb:WORLD.wind*rr(.2,.5),ve:rr(-.0002,.0004),f:rr(.4,1.1),ph:rr(0,9),age:0,life:rr(240,420)});say(n>1?'Balloons hang over the far hills':'A balloon hangs over the far hills');}
}

/* ---------- time ---------- */
function update(dt){
  T+=dt;
  for(const k in SCHED){nextEv[k]-=dt*(k==='cloud'||k==='wisp'?cloudy:1);if(nextEv[k]<=0){nextEv[k]=expo(SCHED[k].m);fire(k);}}
  const e=tau=>1-Math.exp(-dt/tau);
  warm+=(warmT-warm)*e(45);sunH+=(sunHT-sunH)*e(60);cloudy+=(cloudyT-cloudy)*e(120);
  // The car slows for an animal on the road, and keeps left for whatever comes the other way.
  let slow=false,over=false;
  for(const m of movers){const d=m.s-S;if((m.k==='coyote'||m.k==='hare')&&d>3&&d<90&&Math.abs(m.lat-carX)<3.2)slow=true;if(m.k==='veh'&&d>-7&&d<620)over=true;}
  const pv=V;V+=((slow?Math.min(Vt,8):Vt)-V)*e(slow?1.1:5);S+=V*dt;odo+=V*dt;stats.km=+(odo/1000).toFixed(1);
  brake+=(((V-pv)/dt<-.7?1:0)-brake)*e(.22);
  const lt=over?-1.5:0;if(lt!==carXt){carXt=lt;blink=2.6;blinkS=over?-1:1;}
  if(blink>0)blink-=dt;
  const px=carX;carX+=(carXt+(noise(T*.09+WORLD.ph[0])-.5)*.5-carX)*e(1.5);const vx=(carX-px)/dt;
  camTh+=(theta(S+7)-camTh)*e(.8);
  yaw+=(theta(S+3)-camTh+vx/Math.max(5,V)-yaw)*e(.3);
  roll+=(clamp(-vx*.02-(theta(S+8)-theta(S-8))/16*V*V*.0035,-.03,.03)-roll)*e(.4);
  camX+=(carX-camX)*e(2.4);
  pitch+=((elev(S+8)-elev(S-ZC-2))/(ZC+10)*.8-pitch)*e(1);
  bob=(noise(S*.31+WORLD.ph[1])-.5)*.02+(noise(S*1.7+WORLD.ph[2])-.5)*.008;
  // The sky comes toward us and slides with the wind.
  for(let i=clouds.length-1;i>=0;i--){const c=clouds[i];c.Z-=c.vz*dt;c.X+=WORLD.wind*dt;if(c.Z<1.2||Math.abs(c.X)>c.Z*1.5+c.w+30&&c.Z<40)clouds.splice(i,1);}
  for(let i=wisps.length-1;i>=0;i--){const w=wisps[i];w.Z-=w.vz*dt;w.X+=WORLD.wind*1.4*dt;if(w.Z<(w.lo?20:15))wisps.splice(i,1);}
  for(let i=movers.length-1;i>=0;i--){
    const m=movers[i];m.age+=dt;m.s+=(m.v||0)*dt;if(m.vl)m.lat+=m.vl*dt;
    let gone=false;
    if(m.k==='veh'){if(m.s<S-ZC-2){gone=true;stats.met++;}}
    else if(m.k==='train')gone=m.dir>0?m.s<S-80:m.s+m.n*17<S;
    else if(m.k==='devil')gone=m.age>m.life||m.s<S+40;
    else{if(m.k==='tumble')m.rot+=m.vl*dt/m.r;gone=Math.abs(m.lat)>70||m.s<S-ZC;if(gone&&m.k!=='tumble')stats.met++;}
    if(gone)movers.splice(i,1);
  }
  for(let i=motes.length-1;i>=0;i--){const m=motes[i];m.age+=dt;if(m.age<0)continue;m.lat+=m.vl*dt;m.h=Math.max(.03,m.h+m.vh*dt);if(m.age>m.life||m.s<S-ZC+2)motes.splice(i,1);}
  for(let i=flocks.length-1;i>=0;i--){const f=flocks[i];f.age+=dt;f.b+=f.vb*dt;f.e+=f.ve*dt;if(f.age>120||Math.abs(f.b-camTh)>1.6)flocks.splice(i,1);}
  for(let i=balloons.length-1;i>=0;i--){const b=balloons[i];b.age+=dt;b.b+=b.vb*dt;b.e+=b.ve*dt;if(b.age>b.life||Math.abs(b.b-camTh)>1.4)balloons.splice(i,1);}
  if(meteor){meteor.age+=dt;meteor.b+=meteor.vb*.5*dt;meteor.e-=meteor.ve*.5*dt;if(meteor.age>meteor.life)meteor=null;}
  if(plane){plane.b+=plane.vb*dt;plane.e+=plane.ve*dt;if(Math.abs(plane.b-camTh)>1.3)plane=null;}
  if(hawk){hawk.age+=dt;hawk.b+=WORLD.wind*.2*dt;if(hawk.age>hawk.life)hawk=null;}
}

/* ---------- drawing ---------- */
function drawMotes(){
  if(!motes.length)return;const s0=S-ZC;ctx.fillStyle=rgb(mix(P.sLit,P.hor,.35));
  for(const m of motes){if(m.age<0)continue;const d=m.s-s0;if(d<D0)continue;proj(d,m.lat);const a=Math.min(1,m.age,(m.life-m.age))*.45;if(a<=0)continue;ctx.globalAlpha=a;const l=Math.max(2,PS*.5);ctx.fillRect(PX,PY-m.h*PS,m.vl>0?l:-l,Math.max(1,PS*.03));}
  ctx.globalAlpha=1;
}
function draw(){
  palette();geometry();colours();
  SHX=Math.sin(camTh);SHZ=Math.cos(camTh);SHL=clamp(.26/(sunH+.04),1.3,3.2);
  ctx.setTransform(K,0,0,K,0,0);ctx.globalAlpha=1;
  drawSky();drawStars();
  if(!dbg.nosky){drawWisps();drawSun();drawClouds();drawAir();}else drawSun();
  drawHorizon();drawGround();
  gather();drawFlat();
  let i=0;
  if(!dbg.noitems)for(;i<list.length&&list[i].d>=ZC+2.4;i++)drawItem(list[i]);
  flush();drawShadow();drawCar();
  if(!dbg.noitems)for(;i<list.length;i++)drawItem(list[i]);
  flush();
  drawMotes();
}

function rebuild(){layout();}
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(rebuild,150);});

/* ---------- start ---------- */
function state(){
  return{time:+T.toFixed(1),km:stats.km,speed:+(V*3.6).toFixed(0),land:zoneBio(Math.floor(S/ZL)).name,bend:+bendy(S).toFixed(2),hills:+hilly(S).toFixed(2),heading:+camTh.toFixed(3),
    evening:{warm:+warm.toFixed(2),sun:+sunH.toFixed(3),cloud:+cloudy.toFixed(2)},sky:{clouds:clouds.length,wisps:wisps.length,flocks:flocks.length,hawk:!!hawk,plane:!!plane,balloons:balloons.length},
    road:{things:list.length,movers:movers.map(m=>m.k+(m.type?':'+m.type:'')),motes:motes.length},car:{...WORLD.car,x:+carX.toFixed(2),brake:+brake.toFixed(2)},canvas:{W,H,scale:+K.toFixed(2),F:+F.toFixed(0)},stats:{...stats}};
}
// How long one frame takes to draw, in milliseconds, stage by stage.
function profile(n=40){
  const t=f=>{const t0=performance.now();for(let i=0;i<n;i++)f();return+((performance.now()-t0)/n).toFixed(2);};
  draw();return{frame:t(draw),geometry:t(geometry),sky:t(()=>{drawSky();drawStars();drawWisps();drawSun();}),clouds:t(drawClouds),ground:t(()=>{drawHorizon();drawGround();}),gather:t(gather),things:t(()=>{drawFlat();for(const it of list)drawItem(it);flush();}),car:t(()=>{drawShadow();drawCar();})};
}
layout();
// A minute and a half out of sight, so the drive opens with the road and the sky already going.
for(let t=0;t<90;t+=1/20)update(1/20);
quiet=false;odo=0;stats.km=stats.met=stats.events=0;
{const ev=warm>.33?'a gold':warm<-.33?'a rose':'a crimson';N.log(`A desert road under ${ev} sunset, ${zoneBio(Math.floor(S/ZL)).name==='flats'?'out on the flats':'cactus and scrub on both sides'}, and the car heading straight into the sun`);}
N.stats(stats);
if(N.DEBUG)window.SD={WORLD,KEYS,BIO,SCHED,nextEv,clouds,wisps,movers,dbg,theta,elev,pause(){N.paused=true;},resume(){N.paused=false;},run(s){for(let t=0;t<s;t+=1/30)update(1/30);},
  step(s){N.paused=true;for(let t=0;t<s;t+=1/60)update(Math.min(1/60,s-t));draw();},draw,fire,state,rebuild,profile,
  // jump(metres) moves down the road, goto(land) to the next stretch of one kind of country, set({warm,sun}) fixes the evening.
  jump(m){S+=m;camTh=theta(S+7);},goto(name){for(let i=1;i<400;i++){const z=Math.floor(S/ZL)+i;if(zoneBio(z).name===name){S=z*ZL+60;camTh=theta(S+7);return true;}}return false;},
  set(o){if('warm'in o)warm=warmT=o.warm;if('sun'in o)sunH=sunHT=o.sun;}};
N.run({update(dt){update(dt);N.stats(stats);},draw,step:1/30});
})();
