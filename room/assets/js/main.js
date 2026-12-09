/* Room: a loft high over Night City on a wet night, with the city and the rain behind tall windows.
   The room is a small model made of boxes and voxels. bake.js works out what the camera sees of it once for every light,
   each into a layer of its own, and the browser adds the layers together. So a tube can flicker, a lamp can gutter and
   lightning can fill the room without anything being worked out again. The city and the rain are drawn behind the glass.
   Every choice comes from the shared seeded generator in ../assets/js/nightcity.js, so no two nights are the same. */
(()=>{
'use strict';
const cv=document.getElementById('scene'),ctx=cv.getContext('2d');
const N=NightCity;
const{R,rr,ri,chance,expo,wpick,pick,noise,fbm}=N;
const QS=new URLSearchParams(location.search);
const BAKE=document.currentScript.src.replace(/main\.js(\?.*)?$/,'bake.js');
// Inside one of the landing page's small previews the room is worked out more coarsely, and by fewer workers.
const FRAMED=window.self!==window.top;

/* ---------- helpers ---------- */
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,k)=>a+(b-a)*k;
const smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v);};
const RAD=Math.PI/180;
// Static detail comes from a seeded hash of its position, and everything painted from private streams,
// so a resize builds the same room and the same city without drawing from the shared generator.
const SALT=Math.floor(R()*4294967296);
function hash(a,b,c){let h=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul((c|0)+SALT,2246822519);h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return(h>>>0)/4294967296;}
function vn(x,y,k){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy);return lerp(lerp(hash(ix,iy,k),hash(ix+1,iy,k),ux),lerp(hash(ix,iy+1,k),hash(ix+1,iy+1,k),ux),uy);}
const stream=n=>{const g=N.sfc32(SALT,Math.imul(n+1,2654435761)>>>0,(n^0x9e3779b9)>>>0,(n*7919+1)>>>0);for(let i=0;i<12;i++)g();return g;};
// A colour as it should look in full light. The layers hold the square root of the light, so this squares it.
const hexl=s=>{const n=parseInt(s,16);return[((n>>16)/255)**2,((n>>8&255)/255)**2,((n&255)/255)**2];};
const mix3=(a,b,k)=>[lerp(a[0],b[0],k),lerp(a[1],b[1],k),lerp(a[2],b[2],k)];
const norm=v=>{const l=Math.hypot(v[0],v[1],v[2]);return[v[0]/l,v[1]/l,v[2]/l];};

/* ---------- the world, picked once ---------- */
const SIGNS={pink:[1.9,.25,1.1],cyan:[.2,1.3,1.7],red:[2,.3,.25],lime:[.7,1.7,.3],violet:[1.1,.4,2]};
const WORLD={
  tube:rr(0,1),rug:ri(0,4),wood:rr(0,1),
  // The colour of the night, from cold blue to warm rose, and how thick the glow of the streets is.
  mood:rr(-1,1),haze:rr(.75,1.15),
  rain:rr(.35,.85),slant:rr(-.05,.05),
  bed:{duvet:wpick([['2d55d6',6],['3048cc',3],['1f6f9a',1.5],['5a3fc4',1.5],['a8483a',.7]]),knit:wpick([['white',5],['mustard',1.5],['rose',1]]),
    zs:[rr(3.05,3.35),rr(3.62,3.9),rr(4.2,4.4)],skew:rr(.08,.45),rumple:rr(.6,1.6),pillows:ri(2,4),otto:chance(.75)},
  fg:wpick([['both',4],['bag',2],['chair',2],['plant',2],['none',.6]]),
  clock:chance(.8),phone:chance(.75),lanes:[],
  sign:{hue:pick(Object.keys(SIGNS)),az:rr(36,46),el:rr(.1,.2),w:rr(.03,.045),h:rr(.16,.26),seed:ri(1,1e6)},
  tv:chance(.9),stereo:chance(.9),key:rr(.12,.3),
  off:Array.from({length:24},()=>rr(0,3000)),
  city:[],seed:ri(1,1e9),
};
const MOOD=WORLD.mood;
// The city is three rows of towers, far to near, set out by the direction they stand in, so any window shows the same one.
for(let l=0;l<3;l++)for(let az=-70;az<130;){
  const w=[rr(.8,2.6),rr(1.6,4.2),rr(2.5,7)][l];
  if(l<2||chance(.7))WORLD.city.push({l,az,w,h:l===0?rr(.03,.11):l===1?rr(.06,.24):chance(.2)?rr(.4,.8):rr(.1,.4),seed:ri(1,1e9),lit:chance(.1)?rr(.02,.06):rr(.1,.4),top:ri(0,3),cool:chance(.12)});
  az+=w*(l===2?rr(1,1.5):rr(.85,1.05));
}
WORLD.city.push({l:2,az:WORLD.sign.az,w:rr(5,7),h:WORLD.sign.el+WORLD.sign.h+rr(.05,.2),seed:ri(1,1e9),lit:rr(.08,.22),top:0,cool:false});
WORLD.city.sort((a,b)=>a.l-b.l);
// Some towers carry a lit advert, and traffic flies along a few lanes between them.
for(const b of WORLD.city)if(b.l===2&&chance(.16))b.ad={y:rr(.1,.55),h:rr(.06,.2),per:rr(5,18),seed:ri(1,9999),ph:rr(0,99)};
for(let i=ri(2,4);i>0;i--)WORLD.lanes.push({el:rr(-.1,.16),dir:chance(.5)?1:-1,v:rr(3,8),gap:rr(1.2,4.5),warm:chance(.5),next:rr(0,3),ph:rr(0,99)});

/* ---------- the room ---------- */
// Metres. x runs to the right, y up and z away from the camera, which stands at the origin 1.15 m up. The wall of
// windows on the right is at x = XR and the far wall at z = D.
const XL=-3.7,XR=3.9,ZB=-2.4,D=9,HC=3.2,TH=.3;
const MATS=[null],BOX=[],FGB=[],VOX=[],FGV=[],LIGHTS=[],GROUPS=['base','tubeA','tubeB','tv','flare','bolt','sign','phone','door'];
const mat=o=>MATS.push(o)-1;
const box=(x0,y0,z0,x1,y1,z1,m,fg)=>(fg?FGB:BOX).push(Math.min(x0,x1),Math.min(y0,y1),Math.min(z0,z1),Math.max(x0,x1),Math.max(y0,y1),Math.max(z0,z1),m);
function volume(x0,y0,z0,x1,y1,z1,s,fg){
  const nx=Math.ceil((x1-x0)/s),ny=Math.ceil((y1-y0)/s),nz=Math.ceil((z1-z0)/s),d=new Uint8Array(nx*ny*nz);
  (fg?FGV:VOX).push({x:x0,y:y0,z:z0,s,nx,ny,nz,d});
  return{
    set(x,y,z,m){const i=Math.floor((x-x0)/s),j=Math.floor((y-y0)/s),k=Math.floor((z-z0)/s);if(i>=0&&j>=0&&k>=0&&i<nx&&j<ny&&k<nz)d[i+nx*(j+ny*k)]=m;},
    fill(f){for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const m=f(x0+(i+.5)*s,y0+(j+.5)*s,z0+(k+.5)*s);if(m)d[i+nx*(j+ny*k)]=m;}},
  };
}
const TUBE=[1.5,lerp(.42,.66,WORLD.tube),.03];
const mWall=mat({t:'wall',c:hexl('242636'),c2:hexl('1e202e'),K:.5,a:.22}),
  mCeil=mat({t:'wall',c:hexl('1c1d27'),c2:hexl('181922'),K:.6,a:.2}),
  mFloor=mat({t:'wood',c:mix3(hexl('4c372a'),hexl('35292a'),WORLD.wood),c2:mix3(hexl('6b4c38'),hexl('55433f'),WORLD.wood),k:.03,gl:.5,ro:.014}),
  mBar=mat({c:hexl('1b1d29'),a:.1}),mLedge=mat({t:'wall',c:hexl('3a3c52'),c2:hexl('2f3144'),K:.3,a:.2}),
  mBeam=mat({c:hexl('23242f'),a:.2}),mDuct=mat({t:'stripe',c:hexl('3a3d4a'),c2:hexl('2c2e3a'),p:[2,.6],a:.1}),
  mTubeA=mat({c:[.4,.3,.05],em:TUBE,g:1}),mTubeB=mat({c:[.4,.3,.05],em:TUBE,g:2}),
  mBedBase=mat({c:hexl('2b2531'),a:.15}),mMatt=mat({c:hexl('8d8496'),a:.1,k:.03}),
  mDuvet=mat({c:hexl(WORLD.bed.duvet),a:.14,k:.03}),
  mKnit=mat({t:'knit',c:hexl({white:'8f9bb4',mustard:'9a7420',rose:'a05a70'}[WORLD.bed.knit]),c2:hexl({white:'eef2fa',mustard:'e6be40',rose:'f0b0c0'}[WORLD.bed.knit]),k:.03}),mDark=mat({c:hexl('3b3048'),a:.2,k:.03}),
  mSheet=mat({c:hexl('9a8fa6'),a:.08,k:.03}),mPillow=mat({c:hexl('cfa6b8'),a:.08,k:.03}),mPillow2=mat({c:hexl('b9a0c4'),a:.08,k:.03}),
  mOtto=mat({t:'stripe',c:hexl(WORLD.bed.duvet).map(v=>v*.7),c2:hexl(WORLD.bed.duvet).map(v=>v*.45),p:[0,.3],a:.12,k:.03}),
  mSoil=mat({c:hexl('2a1c16')}),mStem=mat({c:hexl('3b6a2a'),k:.025}),
  mCab=mat({c:hexl('1a1a20'),a:.2}),mRecv=mat({c:hexl('30303a'),a:.12}),mTvBody=mat({c:hexl('44444e'),a:.12}),
  mRed=mat({t:'stripe',c:hexl('c8262c'),c2:hexl('e8e0d8'),p:[1,.11],a:.08}),mShelf=mat({c:hexl('3a2c26'),a:.2}),
  mFgDark=mat({c:hexl('2a2531'),a:.25}),mFgYel=mat({c:hexl('d8a41c'),a:.2}),mString=mat({c:hexl('14141a')});
const RUGS=[['7c2026','d0a860','1c2552','b54a3a'],['233a6e','d8c890','7a2030','3f7a8a'],['5a2248','e0b070','1e2a4a','a8506a'],['1f4a44','e0c890','7a3020','2c6a70'],['8a5a20','ead8b0','3a2a5a','b03a30']];
const RUG=[rr(1.5,1.95),rr(1.55,1.9),rr(1.05,1.5),rr(.8,1.05)];
const mRug=mat({t:'rug',k:.03,p:RUG,pal:RUGS[WORLD.rug].map(hexl)});
const LEAF=[['3aa832','8cf048'],['2a8a48','58d874'],['a4e030','f0ff70'],['34945a','a0e884']].map(p=>mat({t:'leaf',c:hexl(p[0]),c2:hexl(p[1]),k:.025}));
const POT=['a85a3c','cfd0d8','2c5a66','8a4a34'].map(h=>mat({c:hexl(h),a:.12,k:.025}));
const BOOKS=['b83a34','d8c9a0','2f6f7a','d09a2c','4a3a7a','e8e4dc'].map(hexl);

// A wall with windows in it: the piers between them, the wall under and over each, and the bars across the glass.
// Each window is also a sheet of light from the night outside.
function wall(ax,pos,from,to,ops,top,low,sg=1){
  const S=(a0,a1,y0,y1,d0,d1,m)=>ax===2?box(a0,y0,pos+d0,a1,y1,pos+d1,m):box(pos+sg*d0,y0,a0,pos+sg*d1,y1,a1,m);
  let a=from;
  for(const o of ops){
    S(a,o.a0,0,HC,0,TH,mWall);S(o.a0,o.a1,0,o.y0,0,TH,mWall);S(o.a0,o.a1,o.y1,HC,0,TH,mWall);
    const f=.05,d0=.1,d1=.16;
    S(o.a0,o.a0+f,o.y0,o.y1,d0,d1,mBar);S(o.a1-f,o.a1,o.y0,o.y1,d0,d1,mBar);S(o.a0,o.a1,o.y0,o.y0+f,d0,d1,mBar);S(o.a0,o.a1,o.y1-f,o.y1,d0,d1,mBar);
    for(let v=o.a0+o.dv;v<o.a1-o.dv*.5;v+=o.dv)S(v-.02,v+.02,o.y0,o.y1,d0,d1,mBar);
    for(const h of o.hs)S(o.a0,o.a1,h-.02,h+.02,d0,d1,mBar);
    LIGHTS.push({t:'rect',g:0,ax,pos:pos+sg*(TH+.6),a0:o.a0-.45,a1:o.a1+.45,y0:o.y0-.2,y1:o.y1+.35,c:top,c0:low,n:o.n});
    a=o.a1;
  }
  S(a,to,0,HC,0,TH,mWall);
}
const WINS=[{a0:-.9,a1:1.75},{a0:2.35,a1:5.5},{a0:6.15,a1:7.7}].map(o=>({...o,y0:.42,y1:2.63,dv:(o.a1-o.a0)/Math.round((o.a1-o.a0)/.39),hs:[.97,1.52,2.07],n:4}));
box(XL-TH,-TH,ZB-TH-4.3,XR+TH,0,D+TH,mFloor);box(XL-TH,HC,ZB-TH,XR+TH,HC+TH,D+TH,mCeil);
// The wall behind the camera has the door in it, and a lit hallway runs straight back from the door. Neither is ever
// seen directly: the hallway's light falls into the room through the doorway, and the far window mirrors it.
const DOORX=.75,DOORW=.9,DOORH=2.05,HALL=ZB-TH,LAMPZ=HALL-3.2,DOORZ=ZB-.15;
box(XL-TH,0,HALL,DOORX,HC,ZB,mWall);box(DOORX+DOORW,0,HALL,XR+TH,HC,ZB,mWall);box(DOORX,DOORH,HALL,DOORX+DOORW,HC,ZB,mWall);
{
  const m=mat({c:[.3,.2,.1],em:[4.2,2.7,1.15],g:8}),x0=DOORX-.4,x1=DOORX+DOORW+.4;
  box(x0-.1,0,HALL-4,x0,2.6,HALL,m);box(x1,0,HALL-4,x1+.1,2.6,HALL,m);box(x0-.1,0,HALL-4.1,x1+.1,2.6,HALL-4,m);box(x0-.1,2.5,HALL-4,x1+.1,2.6,HALL,m);
  LIGHTS.push({t:'pt',g:8,p:[DOORX+.25,2.15,LAMPZ],c:[200,122,46],R:24,r:.05,n:1,amb:0,door:{z:DOORZ,x0:DOORX,w:DOORW,h:DOORH}});
}
wall(2,D,XL,XR+TH,[{a0:-3.2,a1:3.36,y0:.3,y1:2.84,dv:6.56/12,hs:[1.05],n:7}],[.14+.05*MOOD,.3-.07*MOOD,1.25],[.5,.2-.04*MOOD,.14+.05*MOOD]);
wall(0,XR,ZB,D,WINS,[.42+.17*MOOD,.2,.95-.16*MOOD],[.75,.26-.05*MOOD,.1+.06*MOOD]);
// The wall on the left has windows too. They are only seen on a very wide screen, but their light fills the room.
wall(0,XL,ZB,D+TH,[{a0:-1.4,a1:1.6},{a0:2.2,a1:4.9}].map(o=>({...o,y0:.42,y1:2.63,dv:(o.a1-o.a0)/Math.round((o.a1-o.a0)/.39),hs:[.97,1.52,2.07],n:3})),[.1,.24,1.05],[.4,.18,.14],-1);
// Beams across the ceiling, with a tube of light under two of them, and a duct along it.
for(const z of[2.6,5.3,8])box(XL,HC-.2,z-.09,XR,HC,z+.09,mBeam);
box(-1.75,HC-.42,ZB,-1.3,HC-.06,D,mDuct);
const TUBES=[[rr(1.25,1.85),rr(3.3,3.62),5.3],[rr(.4,1.4),rr(3.5,3.82),8]];
TUBES.forEach(([x0,x1,z],i)=>{
  box(x0,HC-.275,z-.035,x1,HC-.2,z+.035,i?mTubeB:mTubeA);
  LIGHTS.push({t:'line',g:1+i,a:[x0+.05,HC-.31,z],b:[x1-.05,HC-.31,z],c:[TUBE[0]*.3,TUBE[1]*.3,TUBE[2]*1],n:4,amb:.03,len:x1-x0});
});
// The light from the night: a hard blue one that throws the bars of the far window across the bed, a warm one for
// whatever passes outside, and lightning through the windows on the right.
LIGHTS.push({t:'dir',g:0,d:norm([WORLD.key,-.42,-1]),c:[.5,.9,2.8],n:3,sp:.004});
LIGHTS.push({t:'dir',g:4,d:norm([.62,-.3,-1]),c:[2.9,1.2,.28],n:2,sp:.03,amb:.05});
LIGHTS.push({t:'dir',g:5,d:norm([-1,-.5,-.3]),c:[1.7,2,2.7],n:2,sp:.014,amb:.07});
{const w=WINS[1],c=SIGNS[WORLD.sign.hue].map(v=>v*.8);LIGHTS.push({t:'rect',g:6,ax:0,pos:XR+TH-.02,a0:w.a0,a1:w.a1,y0:1.1,y1:w.y1,c,c0:c,n:3});}
// Small amber lights stand on the floor along the wall of windows. Each one is a light of its own.
const LAMPS=[];
for(let z=rr(.95,1.2);z<7.55;z+=rr(.44,.56)){
  if(z>5.48&&z<6.2&&chance(.6))continue;
  const g=GROUPS.push('lamp'+LAMPS.length)-1,m=mat({c:[.3,.15,.03],em:[1.1,.3,.012],g});
  box(XR-.13,0,z-.065,XR-.03,.12,z+.065,m);
  LIGHTS.push({t:'pt',g,p:[XR-.22,.11,z],c:[.26,.085,.006],R:1.6,r:.05,n:1,amb:.25});
  LAMPS.push({g,z,rate:rr(.6,1.6),ph:rr(0,100),out:0,sick:0,dead:chance(.07),lev:rr(.8,1)});
}
// The bed, its head to the far wall: a platform and a mattress, then the bedclothes as one voxel model.
{
  const B={x0:.25,x1:1.75,z0:2.8,z1:4.9,top:.34},Bd=WORLD.bed;
  box(B.x0+.05,0,B.z0+.05,B.x1-.05,.12,B.z1,mBedBase);box(B.x0,.12,B.z0,B.x1,B.top-.03,B.z1,mMatt);
  const v=volume(B.x0-.1,.04,B.z0-.1,B.x1+.1,B.top+.3,B.z1+.02,.03);
  // Two to four pillows at the head, each set down a little differently.
  const pill=[[.62,4.58],[1.36,4.56],[1,4.34],[.5,4.3]].slice(0,Bd.pillows).map(([x,z],i)=>[x+rr(-.07,.07),z+rr(-.05,.05),rr(.24,.31),rr(.16,.21),rr(.08,.105),i&1?mPillow2:mPillow]);
  const PH=WORLD.phone?{x:rr(.55,1.45),z:rr(Bd.zs[0]+.14,Bd.zs[1]-.14)}:null;
  v.fill((x,y,z)=>{
    for(const p of pill){const a=Math.abs(x-p[0])/p[2],b=Math.abs(z-p[1])/p[3],c=(y-B.top-p[4]*.9)/p[4];if(Math.pow(a,2.6)+Math.pow(b,2.6)+c*c<1)return p[5];}
    const ex=Math.max(B.x0-x,x-B.x1,0),ez=Math.max(B.z0-z,0),e=Math.hypot(ex,ez),w=vn(x*6,z*6,41)*Bd.rumple;
    // Across the bed from the foot: the duvet, a knitted throw, a dark blanket folded back, then the sheet.
    const zb=z+Bd.skew*(x-B.x0)-Bd.skew*.5+.05*Math.sin(x*9),m=zb>Bd.zs[2]?mSheet:zb>Bd.zs[1]?mDark:zb>Bd.zs[0]?mKnit:mDuvet;
    let th=(m===mDark?.1:m===mKnit?.075:m===mSheet?.02:.06)+.04*w+(m===mDark?.035*Math.sin(zb*24):0);
    // The bedclothes lie flat where the phone was left on them.
    if(PH&&Math.abs(x-PH.x)<.08&&Math.abs(z-PH.z)<.12)th=.075;
    if(e===0)return y<B.top+th&&y>B.top-.04?m:0;
    if(m===mSheet)return 0;
    return e<.055+.03*w&&y<B.top+th-e*.6&&y>.08+.08*vn(x*4+z*4,3,42)+(m===mKnit?.07:0)?m:0;
  });
  if(PH){
    const y=B.top+.075;
    box(PH.x-.04,y,PH.z-.08,PH.x+.04,y+.012,PH.z+.08,mat({c:[.01,.01,.015],scr:{id:3,o:[PH.x-.04,y+.012,PH.z+.08],u:[.08,0,0],v:[0,0,-.16],uu:.0064,vv:.0256}}));
    LIGHTS.push({t:'pt',g:7,p:[PH.x,y+.2,PH.z],c:[.022,.028,.04],R:1.3,r:.04,n:1,amb:.3});
  }
  if(Bd.otto){const x=rr(1.88,1.98),w=rr(.5,.65),z=rr(2.7,2.85),d=rr(.6,.78);box(x,0,z,x+w,.32,z+d,mOtto);box(x+.03,.32,z+.03,x+w-.03,.35,z+d-.03,mOtto);}
  box(RUG[0]-RUG[2],0,RUG[1]-RUG[3],RUG[0]+RUG[2],.012,RUG[1]+RUG[3],mRug);
}
// Plants are voxel models too, grown by rule: a pot, then fronds, leaves on stalks, hanging strands or blades.
function plant(kind,px,py,pz,o){
  const g=stream(o.seed),r=(a,b)=>a+(b-a)*g(),n2=(a,b)=>Math.floor(r(a,b+1)),sc=o.s||1,s=.025;
  const leaf=LEAF[o.leaf%LEAF.length],leaf2=LEAF[(o.leaf+1)%LEAF.length],pot=POT[o.pot%POT.length];
  const pr=(kind==='monstera'?.13:.1)*sc,ph=(kind==='monstera'?.2:.15)*sc,reach=(kind==='fern'?.62:kind==='monstera'?.6:kind==='pothos'?.4:.32)*sc;
  const up=(kind==='fern'?.7:kind==='monstera'?.9:kind==='pothos'?.36:.86)*sc+ph,dn=kind==='pothos'?1.15*sc:o.hang?.6*sc:0;
  const v=volume(px-reach,py-dn,pz-reach,px+reach,py+up,pz+reach,s,o.fg);
  for(let y=py+s/2;y<py+ph;y+=s){const rad=pr*(.78+.22*(y-py)/ph);for(let a=-rad;a<=rad;a+=s)for(let b=-rad;b<=rad;b+=s)if(a*a+b*b<rad*rad)v.set(px+a,y,pz+b,y>py+ph-s*1.2&&a*a+b*b<(rad-s)*(rad-s)?mSoil:pot);}
  const top=py+ph;
  if(kind==='fern')for(let i=n2(10,16);i>0;i--){
    const az=r(0,6.283),len=r(.3,.58)*sc,rise=(o.hang?r(.04,.2):r(.2,.5))*sc,droop=(o.hang?r(.4,.8):r(.15,.5))*sc,ca=Math.cos(az),sa=Math.sin(az),wm=r(2,3.4),m=g()<.6?leaf:leaf2;
    for(let t=0,st=0;t<=1;t+=s*.6/len,st++){
      const d=len*t,x=px+ca*d,z=pz+sa*d,y=top+rise*2*t-(rise+droop)*t*t;v.set(x,y,z,m);
      if(st%2===0){const w=Math.round(wm*Math.pow(Math.sin(Math.PI*Math.min(1,t*1.05)),.7));for(let k=1;k<=w;k++){v.set(x-sa*k*s,y-(k>1?s:0),z+ca*k*s,m);v.set(x+sa*k*s,y-(k>1?s:0),z-ca*k*s,m);}}
    }
  }
  else if(kind==='monstera')for(let i=n2(5,9);i>0;i--){
    const az=r(0,6.283),len=r(.3,.62)*sc,lean=r(.25,.9),ca=Math.cos(az),sa=Math.sin(az),lr=r(.09,.16)*sc,m=g()<.7?leaf:leaf2,hx=Math.sin(lean),hy=Math.cos(lean),tilt=r(.5,1.1);
    let x=px,y=top,z=pz;
    for(let d=0;d<len;d+=s*.7){x=px+ca*hx*d;z=pz+sa*hx*d;y=top+hy*d-.15*d*d/len;v.set(x,y,z,mStem);}
    // The leaf is a disc that tips outward, with notches cut into its edge.
    for(let a=-lr;a<=lr;a+=s*.7)for(let b=-lr*1.2;b<=lr*1.2;b+=s*.7){
      const rad=Math.hypot(a/lr,b/(lr*1.2));if(rad>1||rad>.45&&Math.sin(Math.atan2(a,b)*6+i)>.7)continue;
      v.set(x-sa*a+ca*Math.cos(tilt)*b,y-Math.sin(tilt)*b*.8+lr*.3,z+ca*a+sa*Math.cos(tilt)*b,m);
    }
  }
  else if(kind==='pothos'){
    for(let i=0;i<46;i++){const a=r(0,6.283),d=r(0,pr*1.3);v.set(px+Math.cos(a)*d,top+r(0,.1)*sc,pz+Math.sin(a)*d,g()<.5?leaf:leaf2);}
    for(let i=n2(4,8);i>0;i--){
      const az=o.side!=null?o.side+r(-1.2,1.2):r(0,6.283),len=r(.3,1.05)*sc,ox=Math.cos(az)*r(.02,.07),oz=Math.sin(az)*r(.02,.07);
      let x=px+Math.cos(az)*pr,z=pz+Math.sin(az)*pr,y=top;
      for(let d=0,st=0;d<len;d+=s,st++){
        y-=s;const k=Math.min(1,d/.12);x+=ox*(1-k)*.5+r(-.4,.4)*s;z+=oz*(1-k)*.5+r(-.4,.4)*s;v.set(x,y,z,mStem);
        if(st%3===0){const lx=g()<.5?s:-s,m=g()<.5?leaf:leaf2;v.set(x+lx,y,z,m);v.set(x+lx,y-s,z,m);v.set(x+lx,y,z+s,m);v.set(x+lx*2,y-s,z,m);}
      }
    }
  }
  else for(let i=n2(5,9);i>0;i--){
    const bx=px+r(-pr,pr)*.6,bz=pz+r(-pr,pr)*.6,hgt=r(.3,.7)*sc,lx=r(-.12,.12),lz=r(-.12,.12),az=r(0,3.14),ca=Math.cos(az),sa=Math.sin(az);
    for(let d=0;d<hgt;d+=s){const k=d/hgt,w=k<.8?1:0,x=bx+lx*k*k*hgt*2,z=bz+lz*k*k*hgt*2,m=Math.floor(d/(s*3))%2?leaf:leaf2;for(let j=-w;j<=w;j++)v.set(x+ca*j*s,top+d,z+sa*j*s,m);}
  }
  if(o.hang)for(const[a,b]of[[-1,0],[1,0],[0,1]])box(px+a*pr*.8-.006,top,pz+b*pr*.8-.006,px+a*pr*.8+.006,HC-.2,pz+b*pr*.8+.006,mString);
}
const KINDS=['fern','monstera','snake','fern','monstera'];
const sprout=(kind,x,y,z,o={})=>plant(kind,x,y,z,{seed:ri(1,1e9),leaf:ri(0,3),pot:ri(0,3),...o});
// By the pier between the windows: a fern hung from the beam, a shelf with a trailing plant, and pots on the floor.
sprout('fern',3.42,2.02,5.88,{hang:true,s:rr(.85,1.05),pot:2});
box(XR-.3,1.22,5.62,XR,1.26,6.12,mShelf);sprout('pothos',3.74,1.26,5.86,{side:Math.PI,s:rr(.8,1)});
sprout(pick(['fern','snake']),3.5,0,5.95,{s:rr(.9,1.15)});
sprout('monstera',3.42,0,5.3,{s:rr(.85,1.1),pot:0});
if(chance(.7))sprout('snake',3.62,0,4.9,{s:rr(.5,.7),pot:1});
if(chance(.7))sprout(pick(KINDS),3.55,0,rr(2,2.3),{s:rr(.8,1.2)});
if(chance(.6))sprout(pick(KINDS),3.5,0,rr(-.2,.4),{s:rr(.9,1.3)});
// Some nights a second plant hangs from the near beam, or one over the far end of the ledge.
if(chance(.45))sprout(pick(['fern','pothos']),rr(3.2,3.5),rr(1.95,2.15),2.6,{hang:true,s:rr(.7,.95)});
if(chance(.35))sprout('fern',rr(-1,.4),rr(2,2.2),8,{hang:true,s:rr(.7,1)});
// In the corner: a small shelf with a plant, and pictures on the wall.
box(XR-.26,1.3,8.05,XR,1.34,8.5,mShelf);sprout(pick(['pothos','fern']),3.76,1.34,8.27,{side:Math.PI,s:rr(.55,.75)});
const picture=(ax,ca,cy,hw,hh)=>{
  const m=mat({t:'frame',c:hexl(pick(['c9a0b0','b8a6c8','d0b090'])),p:[ax,ca,cy,hw,hh,.03,ri(2,4),ri(1,999)],pal:pick([['2a2f5a','7a3a6a','d08a5a','1c1c2c'],['1c2c3c','3a7a8a','d8c890','2a2a3a'],['3a1c2c','c85a4a','e8c8a0','1c1c2c']]).map(hexl)});
  if(ax===0)box(XR-.025,cy-hh,ca-hw,XR,cy+hh,ca+hw,m);else box(ca-hw,cy-hh,D-.025,ca+hw,cy+hh,D,m);
};
for(const y of[2.2,1.8,.95])if(chance(.8))picture(0,rr(8.25,8.5),y+rr(-.05,.05),rr(.08,.11),rr(.09,.13));
if(chance(.85))picture(0,5.86,rr(1.72,1.82),rr(.17,.22),rr(.2,.25));
if(chance(.7))picture(2,3.63,rr(1.6,1.9),rr(.1,.14),rr(.13,.18));
if(chance(.7))picture(0,2.05,rr(1.6,1.8),rr(.12,.16),rr(.15,.2));
// Along the ledge under the far window: a pair of speakers, the stereo, a small television, books and more plants.
const LEDGE=.3,ZL=8.45;
box(-3.2,0,ZL,3.6,LEDGE,D,mLedge);
const speaker=x=>{box(x-.16,LEDGE,8.56,x+.16,LEDGE+.56,8.86,mat({t:'cone',c:hexl('1a1a20'),c2:hexl('a8a8b0'),c3:hexl('8c8c94'),c4:hexl('34343c'),p:[2,x,LEDGE+.19,.12,LEDGE+.43,.045],a:.2}));};
speaker(2.46);sprout('pothos',2.46,LEDGE+.56,8.7,{side:-Math.PI/2,s:.5});
let TV=null,VU=null;
if(WORLD.stereo){
  const x=2.9;box(x-.2,LEDGE,8.56,x+.2,LEDGE+.12,8.9,mRecv);
  box(x-.15,LEDGE+.035,8.55,x+.07,LEDGE+.095,8.56,mat({c:[.02,.01,0],scr:{id:1,o:[x-.15,LEDGE+.095,8.55],u:[.22,0,0],v:[0,-.06,0],uu:.0484,vv:.0036}}));
  VU={on:chance(.7)};
  sprout('snake',x+.06,LEDGE+.12,8.76,{s:.35,pot:1});
}
if(WORLD.tv){
  const x=3.34;box(x-.19,LEDGE,8.58,x+.19,LEDGE+.33,8.92,mTvBody);
  box(x-.155,LEDGE+.04,8.57,x+.155,LEDGE+.29,8.58,mat({c:[.01,.01,.015],scr:{id:0,o:[x-.155,LEDGE+.29,8.57],u:[.31,0,0],v:[0,-.25,0],uu:.0961,vv:.0625}}));
  LIGHTS.push({t:'pt',g:3,p:[x,LEDGE+.17,8.36],c:[.2,.3,.5],R:1.7,r:.07,n:2,amb:.3});
  TV={mode:'static',lev:.6,cut:0};
}
// A clock with lit figures, which shows the real time.
if(WORLD.clock){
  const x=2.11;box(x-.16,LEDGE,8.6,x+.16,LEDGE+.13,8.74,mRecv);
  box(x-.145,LEDGE+.02,8.59,x+.145,LEDGE+.115,8.6,mat({c:[.02,0,0],scr:{id:2,o:[x-.145,LEDGE+.115,8.59],u:[.29,0,0],v:[0,-.095,0],uu:.0841,vv:.009025}}));
}
if(chance(.85))box(3.62,0,8.12,3.86,.3,8.42,mRed);else sprout('snake',3.72,0,8.25,{s:rr(.6,.8)});
// The rest of the ledge shows on a wide window.
{
  speaker(-.6);
  let x=1.9;
  while(x>-2.9){
    const w=rr(.2,.5),k=wpick([['books',3],['plant',3],['stack',2],['crate',1],['gap',2]]);
    if(x-w>-.9&&x<-.3){x=-.9;continue;}
    if(k==='books')box(x-w,LEDGE,8.62,x,LEDGE+rr(.18,.26),8.84,mat({t:'books',p:[0,rr(.025,.04),ri(1,99)],pal:BOOKS}));
    else if(k==='stack')box(x-w*.6,LEDGE,8.6,x,LEDGE+rr(.06,.2),8.9,mat({t:'books',p:[1,rr(.025,.04),ri(1,99)],pal:BOOKS}));
    else if(k==='crate')box(x-.36,LEDGE,8.58,x,LEDGE+.3,8.92,mat({t:'books',p:[0,.012,ri(1,99)],pal:BOOKS.concat([hexl('1c1c22'),hexl('1c1c22')])}));
    else if(k==='plant')sprout(pick(['fern','snake','monstera','pothos']),x-w/2,LEDGE,8.72,{s:rr(.4,.75),side:-Math.PI/2});
    x-=w+rr(.04,.3);
  }
  if(chance(.8))sprout(pick(['monstera','fern']),rr(-1.6,-.9),0,rr(7.6,8.1),{s:rr(1.1,1.4)});
  // A bookcase on the left wall.
  box(XL,0,5.2,XL+.3,2.1,7,mShelf);
  for(let y=.1;y<1.9;y+=.4)box(XL+.3,y,5.26,XL+.32,y+rr(.2,.3),6.94,mat({t:'books',p:[2,rr(.03,.05),ri(1,99)],pal:BOOKS}));
}
// Close to the camera, out of focus: a floor cushion, a low chair with a yellow throw over its arm, or a plant.
{
  const f=WORLD.fg,bx=rr(1.6,1.9),bz=rr(1.65,1.9);
  if(f==='both'||f==='bag'||f==='plant'){
    const v=volume(bx-.6,0,bz-.6,bx+.6,.6,bz+.6,.04,true);
    v.fill((x,y,z)=>((x-bx)/.52)**2+((y-.2)/.34)**2+((z-bz)/.5)**2<1-.25*smooth(.25,.5,y)*Math.exp(-(((x-bx)/.3)**2+((z-bz)/.3)**2))?mFgDark:0);
  }
  if(f==='both'||f==='chair'){box(.02,0,1.15,.62,.36,1.8,mFgDark,true);box(.5,.3,1.1,.68,.5,1.78,mFgYel,true);}
  if(f==='plant')sprout('monstera',rr(.2,.5),0,rr(1.5,1.8),{s:rr(.9,1.2),fg:true});
}
const REST=GROUPS.map((n,i)=>i===0?1:n==='flare'||n==='bolt'||n==='phone'||n==='door'?0:n==='sign'?.6:.9);
const bounds=b=>{const o=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(let i=0;i<b.length;i+=7)for(let k=0;k<3;k++){o[k]=Math.min(o[k],b[i+k]);o[k+3]=Math.max(o[k+3],b[i+k+3]);}return o;};
const fgB=bounds(FGB);for(const v of FGV){fgB[0]=Math.min(fgB[0],v.x);fgB[1]=Math.min(fgB[1],v.y);fgB[2]=Math.min(fgB[2],v.z);fgB[3]=Math.max(fgB[3],v.x+v.nx*v.s);fgB[4]=Math.max(fgB[4],v.y+v.ny*v.s);fgB[5]=Math.max(fgB[5],v.z+v.nz*v.s);}
const SCENE={boxes:new Float32Array(BOX),vox:VOX,fgBoxes:new Float32Array(FGB),fgVox:FGV,mats:MATS,lights:LIGHTS,groups:GROUPS.length,salt:SALT|0,
  exp:1,amb:[.005,.008,.02],rest:REST,bounds:[XL-TH,-TH,ZB-TH-4.3,XR+TH,HC+TH,D+TH],fgBounds:fgB,
  sky:[[.3,.09,.04],[.05+.02*MOOD,.12-.03*MOOD,.55],[.22+.08*MOOD,.09,.42-.07*MOOD]],panes:[[0,XR+.13,1],[2,D+.13,1],[0,XL-.13,-1]]};

/* ---------- layout ---------- */
const cityCv=document.createElement('canvas');cityCv.className='city';cityCv.setAttribute('aria-hidden','true');cv.before(cityCv);
const roomEl=document.createElement('div');roomEl.className='room';roomEl.setAttribute('aria-hidden','true');
const fgCv=document.createElement('canvas');fgCv.className='fg';fgCv.setAttribute('aria-hidden','true');
cv.after(roomEl,fgCv);
const mothCv=document.createElement('canvas');mothCv.className='fx';mothCv.width=mothCv.height=7;roomEl.append(mothCv);const mg=mothCv.getContext('2d');
let S=2,W=0,H=0,MX=0,MY=0,WB=0,HB=0,FL=1,yaw=27,hzY=0,CAM=null;
const PITCH=-1.4*RAD;
function layout(){
  // A scene pixel is a whole number of device pixels. The picture has at most about half a million of them.
  const dpr=window.devicePixelRatio||1,area=Math.max(256,innerWidth*innerHeight),aim=Math.min((FRAMED?.07:.5)*(N.LOWQ?.45:1)*1e6,area/1.6);
  S=Math.max(1,Math.ceil(Math.sqrt(area/aim)*dpr-.15))/dpr;
  if(N.DEBUG&&QS.has('px'))S=Math.max(.25,parseFloat(QS.get('px'))||1);
  W=Math.max(16,Math.ceil(innerWidth/S));H=Math.max(16,Math.ceil(innerHeight/S));
  cv.width=W;cv.height=H;cv.style.width=W*S+'px';cv.style.height=H*S+'px';
  // The camera keeps its height of view, and turns a little toward the far wall as the window widens.
  const a=W/H;
  yaw=lerp(27,21,smooth(.7,1.9,a));FL=Math.max(1.4216*H,.6*W);
  const ya=yaw*RAD,sy=Math.sin(ya),cy=Math.cos(ya),sp=Math.sin(PITCH),cp=Math.cos(PITCH);
  CAM={o:[0,1.15,0],f:[sy*cp,sp,cy*cp],r:[cy,0,-sy],u:[-sy*sp,cp,-cy*sp]};
  hzY=H/2+FL*Math.tan(PITCH);
  // The room is worked out a little larger than the window, so it can drift.
  MX=Math.round(W*.02)+2;MY=Math.round(H*.012)+2;WB=W+2*MX;HB=H+2*MY;
  paintCity();place();request();
}

/* ---------- working out the room ---------- */
// Workers take the picture a few rows at a time: first a coarse one to show at once, then the full one.
const BK={ws:[],jobs:[],jid:0,local:null,ms:{}};
const band=j=>{const y0=j.next,y1=Math.min(j.H,y0+j.rows);j.next=y1;return{...j.msg,y0,y1};};
function pump(){
  if(BK.local){if(!BK.timer)BK.timer=setTimeout(pumpLocal,0);return;}
  // Every worker gets the whole list and takes its own share of the bands, so none of them waits for the page.
  const jobs=BK.jobs.map(j=>j.msg);
  BK.ws.forEach((w,k)=>w.postMessage({jobs,k,n:BK.ws.length}));
}
function pumpLocal(){
  BK.timer=0;const t0=performance.now();
  while(performance.now()-t0<9){const j=BK.jobs.find(j=>j.next<j.H);if(!j)return;got(BK.local.band(band(j)));}
  BK.timer=setTimeout(pumpLocal,4);
}
// Where workers are not allowed, the same code runs on the page, a few milliseconds at a time.
function fallback(){
  if(BK.local!==null)return;BK.local=0;
  for(const w of BK.ws)w.terminate();BK.ws=[];
  for(const j of BK.jobs){j.next=0;j.got=0;}
  const s=document.createElement('script');s.src=BAKE;s.onload=()=>{BK.local=window.RoomBake.make(SCENE);pump();};document.body.append(s);
}
function boot(){
  const n=N.DEBUG&&QS.has('workers')?parseInt(QS.get('workers'))||0:Math.max(1,Math.min(FRAMED?2:8,(navigator.hardwareConcurrency||4)-1));
  try{
    if(!n)throw 0;
    for(let i=0;i<n;i++){const w=new Worker(BAKE);w.onmessage=e=>got(e.data);w.onerror=fallback;w.postMessage({scene:SCENE});BK.ws.push(w);}
  }catch(e){fallback();}
}
function request(){
  BK.jobs.length=0;
  for(const[sc,q]of[[3,0],[1,1]]){const m={id:++BK.jid,W:Math.ceil(WB/sc),H:Math.ceil(HB/sc),q,fl:FL/sc,cx:WB/2/sc,cy:HB/2/sc,cam:CAM,rows:q?3:6};BK.jobs.push({...m,msg:m,sc,next:0,got:0,L:null,t0:performance.now()});}
  pump();
}
function got(r){
  const j=BK.jobs.find(j=>j.id===r.id);if(!j)return;
  if(!j.L){j.L=GROUPS.map(()=>new Uint8ClampedArray(j.W*j.H*4));j.fg=new Uint8ClampedArray(j.W*j.H*4);j.em=new Uint8Array(j.W*j.H);j.du=new Uint8Array(j.W*j.H*2);j.scr=[];}
  const o=r.y0*j.W*4;r.out.forEach((b,g)=>j.L[g].set(b,o));j.fg.set(r.fg,o);j.em.set(r.em,r.y0*j.W);j.du.set(r.du,r.y0*j.W*2);if(r.scr.length)j.scr.push(r.scr);
  j.got+=r.y1-r.y0;
  if(j.got>=j.H){BK.jobs.splice(BK.jobs.indexOf(j),1);BK.ms[j.q?'full':'coarse']=Math.round(performance.now()-j.t0);finish(j);BK.ms[j.q?'fullAt':'coarseAt']=Math.round(performance.now());}
}
function blur(a,w,h,ch,rad,passes){
  const b=new Float32Array(a.length);
  for(let p=0;p<passes*2;p++){
    const src=p&1?b:a,dst=p&1?a:b,hor=!(p&1),n=hor?w:h,m=hor?h:w,st=hor?ch:w*ch,sl=hor?w*ch:ch;
    for(let j=0;j<m;j++)for(let c=0;c<ch;c++){
      let s=0;const o=j*sl+c;
      for(let i=-rad;i<=rad;i++)s+=src[o+clamp(i,0,n-1)*st];
      for(let i=0;i<n;i++){dst[o+i*st]=s/(rad*2+1);s+=src[o+clamp(i+rad+1,0,n-1)*st]-src[o+clamp(i-rad,0,n-1)*st];}
    }
  }
}
// Whatever glows spreads a soft halo into its own layer.
function bloom(j){
  const{W:w,H:h}=j,q=4,bw=Math.ceil(w/q),bh=Math.ceil(h/q),sums=new Map();
  for(let i=0;i<w*h;i++){
    const g=j.em[i]-1;if(g<0)continue;
    let s=sums.get(g);if(!s){s=new Float32Array(bw*bh*3);sums.set(g,s);}
    const b=(((i/w|0)/q|0)*bw+((i%w)/q|0))*3,d=j.L[g],p=i*4;s[b]+=d[p];s[b+1]+=d[p+1];s[b+2]+=d[p+2];
  }
  const rad=Math.max(1,Math.round(bh*.022));
  for(const[g,s]of sums){
    blur(s,bw,bh,3,rad,3);
    const d=j.L[g],k=1.1/(q*q);
    for(let by=0;by<bh;by++)for(let bx=0;bx<bw;bx++){
      const b=(by*bw+bx)*3;if(s[b]+s[b+1]+s[b+2]<3)continue;
      for(let y=by*q;y<Math.min(h,by*q+q);y++)for(let x=bx*q;x<Math.min(w,bx*q+q);x++){
        // The halo is smoothed between the cells of the small picture it was blurred in.
        const fx=clamp((x+.5)/q-.5,0,bw-1),fy=clamp((y+.5)/q-.5,0,bh-1),x0=Math.floor(fx),y0=Math.floor(fy),x1=Math.min(bw-1,x0+1),y1=Math.min(bh-1,y0+1),ax=fx-x0,ay=fy-y0,p=(y*w+x)*4,al=d[p+3]/255;
        for(let c=0;c<3;c++){
          const v=k*lerp(lerp(s[(y0*bw+x0)*3+c],s[(y0*bw+x1)*3+c],ax),lerp(s[(y1*bw+x0)*3+c],s[(y1*bw+x1)*3+c],ax),ay);
          d[p+c]=al===1?d[p+c]+v:d[p+c]*al+v;
        }
        if(al<1){const m=Math.max(d[p],d[p+1],d[p+2],1);d[p]=d[p]*255/m;d[p+1]=d[p+1]*255/m;d[p+2]=d[p+2]*255/m;d[p+3]=m;}
      }
    }
  }
}
// The layers, as the page shows them. LAY[g] is the canvas for light g and LEV[g] how bright it is, from 0 to 1.
const LAY=[],LEV=REST.slice(),SCREENS=[];
let glassX=new Uint8Array(1),job=null,TUB=null,DOORL=null;
function crop(d,w,h,all){
  let x0=w,y0=h,x1=-1,y1=-1;
  if(all){x0=0;y0=0;x1=w-1;y1=h-1;}
  else for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4)if(d[i+3]>5&&(d[i]>5||d[i+1]>5||d[i+2]>5)){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
  if(x1<0)return null;
  const c=document.createElement('canvas');c.width=x1-x0+1;c.height=y1-y0+1;
  c.getContext('2d').putImageData(new ImageData(d,w,h),-x0,-y0,x0,y0,c.width,c.height);
  c.box=[x0,y0];
  return c;
}
function finish(j){
  const{W:w,H:h}=j;
  bloom(j);
  for(const c of roomEl.querySelectorAll('.l'))c.remove();
  LAY.length=0;SCREENS.length=0;
  GROUPS.forEach((name,g)=>{
    const c=crop(j.L[g],w,h,g===0);
    if(c){c.className=g?'l add':'l';roomEl.append(c);}
    LAY.push(c?{c,o:-1}:null);
  });
  // The hallway's light is kept with the place where each pixel's share of it crossed the doorway, so the door and
  // whoever stands in it can cut it down, frame by frame, by changing how much of each pixel shows.
  DOORL=null;
  if(LAY[8]){
    const c=LAY[8].c,[bx,by]=c.box,g=c.getContext('2d'),img=g.getImageData(0,0,c.width,c.height),d=img.data,at=[],u=[],v=[],a0=[];
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
      const p=(y*c.width+x)*4,k=((y+by)*w+x+bx)*2;
      if(d[p+3]&&(d[p]>2||d[p+1]>2||d[p+2]>2)&&j.du[k]!==255){at.push(p+3);u.push(j.du[k]*DOORW/254);v.push(j.du[k+1]*DOORH/254);a0.push(d[p+3]);}
      d[p+3]=0;
    }
    g.putImageData(img,0,0);
    DOORL={g,img,n:at.length,at:new Int32Array(at),u:new Float32Array(u),v:new Float32Array(v),a0:new Uint8Array(a0)};
  }
  // The two tubes share one layer while both burn steadily, which is one layer less for the browser to add.
  {
    const a=j.L[1],b=j.L[2],d=new Uint8ClampedArray(a.length);
    for(let i=0;i<a.length;i+=4){
      const ka=a[i+3]/255,kb=b[i+3]/255,r=Math.hypot(a[i]*ka,b[i]*kb),g=Math.hypot(a[i+1]*ka,b[i+1]*kb),bl=Math.hypot(a[i+2]*ka,b[i+2]*kb);
      if(ka===1||kb===1){d[i]=r;d[i+1]=g;d[i+2]=bl;d[i+3]=255;}
      else{const m=Math.max(r,g,bl);if(m>1){d[i]=r*255/m;d[i+1]=g*255/m;d[i+2]=bl*255/m;d[i+3]=m;}}
    }
    const c=crop(d,w,h,false);TUB=c?{c,o:-1}:null;
    if(c){c.className='l add';roomEl.append(c);}
  }
  // What is close to the camera is out of focus.
  {
    const f=new Float32Array(w*h*4);
    for(let i=0;i<w*h*4;i+=4){const a=j.fg[i+3]/255;f[i]=j.fg[i]*a;f[i+1]=j.fg[i+1]*a;f[i+2]=j.fg[i+2]*a;f[i+3]=j.fg[i+3];}
    blur(f,w,h,4,Math.max(1,Math.round(h*.008)),2);
    for(let i=0;i<w*h*4;i+=4){const a=f[i+3]/255;j.fg[i]=a>0?f[i]/a:0;j.fg[i+1]=a>0?f[i+1]/a:0;j.fg[i+2]=a>0?f[i+2]/a:0;j.fg[i+3]=f[i+3];}
    const c=crop(j.fg,w,h,false);
    fgCv.width=c?c.width:1;fgCv.height=c?c.height:1;fgCv.box=c?c.box:[0,0];
    if(c)fgCv.getContext('2d').drawImage(c,0,0);
  }
  // The television and the stereo's meter are redrawn as they change, pixel by pixel, where the camera sees them.
  const by={};
  for(const a of j.scr)for(let i=0;i<a.length;i+=4)(by[a[i+3]]=by[a[i+3]]||[]).push(a[i],a[i+1],a[i+2]);
  for(const id in by){
    const a=by[id],n=a.length/3;let x0=w,y0=h,x1=0,y1=0;
    for(let i=0;i<a.length;i+=3){const x=a[i]%w,y=a[i]/w|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
    const c=document.createElement('canvas');c.width=x1-x0+1;c.height=y1-y0+1;c.box=[x0,y0];c.className='l scr';roomEl.append(c);
    const s={id:+id,c,g:c.getContext('2d'),img:new ImageData(c.width,c.height),n,at:new Int32Array(n),u:new Float32Array(n),v:new Float32Array(n),tick:-1};
    for(let i=0;i<n;i++){s.at[i]=((a[i*3]/w|0)-y0)*c.width+(a[i*3]%w-x0);s.u[i]=a[i*3+1];s.v[i]=a[i*3+2];}
    SCREENS.push(s);
  }
  // Which columns of the window have glass in them, so the rain is only drawn there.
  glassX=new Uint8Array(W);
  const b=j.L[0];
  for(let x=0;x<w;x++){let n=0;for(let y=0;y<h;y+=2)if(!b[(y*w+x)*4+3])n++;if(n)for(let k=Math.floor(x*j.sc)-2*MX-j.sc;k<=(x+1)*j.sc+j.sc;k++)if(k>=0&&k<W)glassX[k]=1;}
  job=j;place();apply();screens(true);
  // With reduced motion there is no frame loop, so the still frame is drawn again now that the room is in it.
  if(N.RM||N.paused)draw();
  if(j.q){j.L=j.fg=j.em=j.du=null;}
}
function place(){
  if(!job)return;
  const k=S*job.sc;
  const put=c=>{if(c&&c.box){c.style.left=(c.box[0]*k-MX*S)+'px';c.style.top=(c.box[1]*k-MY*S)+'px';c.style.width=c.width*k+'px';c.style.height=c.height*k+'px';}};
  for(const c of roomEl.children)put(c);put(fgCv);
}
function show(l,v){
  if(!l)return;v=clamp(v,0,1);
  if(Math.abs(v-l.o)>.004||(v<.004)!==(l.o<.004)){l.o=v;l.c.style.opacity=v.toFixed(3);l.c.style.display=v<.004?'none':'';}
}
function apply(){
  const split=!TUB||buzz[0]||buzz[1]||Math.abs(LEV[1]-LEV[2])>.01;
  show(LAY[1],split?LEV[1]:0);show(LAY[2],split?LEV[2]:0);show(TUB,split?0:(LEV[1]+LEV[2])/2);
  for(let g=3;g<LAY.length;g++)show(LAY[g],LEV[g]);
}
// Where a point in the room falls on the screen, in scene pixels.
function proj(x,y,z){const dx=x-CAM.o[0],dy=y-CAM.o[1],dz=z-CAM.o[2],d=dx*CAM.f[0]+dy*CAM.f[1]+dz*CAM.f[2];return[W/2+FL*(dx*CAM.r[0]+dz*CAM.r[2])/d,H/2-FL*(dx*CAM.u[0]+dy*CAM.u[1]+dz*CAM.u[2])/d];}

/* ---------- the city ---------- */
// The city is painted once, at half the room's resolution, on a canvas of its own behind everything.
let CW=0,CH=0,cg=null,WIN=[],SIGN=null,BEACONS=[],BILLS=[];
const azX=az=>W/2+FL*Math.tan(clamp((az-yaw)*RAD,-1.45,1.45));
const SKY=MOOD<0?{bh:mix3([40,80,255],[28,112,255],-MOOD),vh:mix3([190,70,200],[118,74,236],-MOOD),vz:mix3([58,26,150],[34,26,150],-MOOD),hz:mix3([240,110,50],[244,134,56],-MOOD)}
  :{bh:mix3([40,80,255],[70,66,248],MOOD),vh:mix3([190,70,200],[228,72,160],MOOD),vz:mix3([58,26,150],[82,24,128],MOOD),hz:mix3([240,110,50],[240,88,74],MOOD)};
function skyAt(az,el,o){
  // Blue to the left and violet to the right, paler toward the horizon, and the glow of the streets below it.
  const s=smooth(10,40,az),k=Math.pow(clamp(el/.5,0,1),.75);
  let r=lerp(lerp(SKY.bh[0],SKY.vh[0],s),lerp(18,SKY.vz[0],s),k),g=lerp(lerp(SKY.bh[1],SKY.vh[1],s),lerp(22,SKY.vz[1],s),k),b=lerp(lerp(SKY.bh[2],SKY.vh[2],s),lerp(120,SKY.vz[2],s),k);
  if(el<0){const d=smooth(0,-.1,el)*Math.min(1,WORLD.haze),e=smooth(-.1,-.5,el);r=lerp(lerp(r,SKY.hz[0],d),170,e);g=lerp(lerp(g,SKY.hz[1],d),44,e);b=lerp(lerp(b,SKY.hz[2],d),34,e);}
  o[0]=r;o[1]=g;o[2]=b;
}
function paintCity(){
  CW=Math.ceil(W/2);CH=Math.ceil(H/2);cityCv.width=CW;cityCv.height=CH;cityCv.style.width=CW*2*S+'px';cityCv.style.height=CH*2*S+'px';
  cg=cityCv.getContext('2d');
  const img=cg.createImageData(CW,CH),d=img.data,f=FL/2,hy=hzY/2,o=[0,0,0];
  const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  const P=(x,y,r,g,b)=>{const i=(y*CW+x)*4;d[i]=r;d[i+1]=g;d[i+2]=b;d[i+3]=255;};
  const azOf=x=>yaw+Math.atan((x+.5-CW/2)/f)/RAD,elOf=y=>(hy-y-.5)/f;
  for(let y=0;y<CH;y++)for(let x=0;x<CW;x++){
    skyAt(azOf(x),elOf(y)+(vn(x/40,y/9,61)-.5)*.05,o);
    // Flat bands with a checkered edge between them.
    const t=(BAY[(y&3)*4+(x&3)]+.5)/16-.5;
    P(x,y,Math.round(o[0]/14+t)*14,Math.round(o[1]/14+t)*14,Math.round(o[2]/14+t)*14);
  }
  WIN=[];BEACONS=[];BILLS=[];
  const LIT=[[255,150,60],[255,196,92],[255,112,70],[255,170,60],[130,220,255]];
  for(const b of WORLD.city){
    const a0=b.az-b.w/2,a1=b.az+b.w/2;if(a1<yaw-80||a0>yaw+80)continue;
    const x0=Math.round(azX(a0)/2),x1=Math.round(azX(a1)/2),top=Math.round(hy-b.h*f);
    if(x1<0||x0>=CW||x1-x0<1)continue;
    const g=stream(b.seed),s=smooth(8,44,b.az),far=b.l===0?.55:b.l===1?.25:0;
    skyAt(b.az,.02,o);
    const br=lerp(lerp(22,56,s),o[0],far),bg=lerp(lerp(28,26,s),o[1],far),bb=lerp(lerp(92,104,s),o[2],far);
    const cs=b.l===2?3:2,wn=b.l===2?2:1,inset=b.l===2?1:0,skip=g()<.3?2:1;
    // The roof: flat, stepped, or with a mast and a red light.
    const step=b.top===1?Math.round((x1-x0)*.25):0,mast=b.top===2&&b.l>0;
    for(let x=Math.max(0,x0);x<Math.min(CW,x1);x++){
      const t0=top+(step&&(x-x0<step||x1-x<=step)?Math.round(b.h*f*.12):0);
      for(let y=Math.max(0,t0);y<CH;y++){
        const el=elOf(y),hz=Math.min(.95,Math.max(smooth(.04,-.1,el)*.62,smooth(-.05,-.4,el)*.85)*(.85+far*.15)*WORLD.haze),edge=x===x0&&b.l===2?1.35:1;
        P(x,y,lerp(br*edge,SKY.hz[0]*.94,hz),lerp(bg*edge,SKY.hz[1]*.76,hz),lerp(bb*edge,SKY.hz[2]*.8,hz));
      }
    }
    if(mast){const mx=Math.round((x0+x1)/2),mh=Math.round(b.h*f*.2)+3;for(let y=top-mh;y<top;y++)if(mx>=0&&mx<CW&&y>=0&&y<CH)P(mx,y,br,bg,bb);if(b.l===2){const ph=g()*6;if(mx>=0&&mx<CW&&top-mh>=0)BEACONS.push({x:mx,y:top-mh,ph});}}
    if(b.ad&&x1-x0>=7&&x0>=0&&x1<CW){const w=Math.min(x1-x0-4,Math.max(4,Math.round(f*.022)));BILLS.push({x:Math.round((x0+x1-w)/2),y:top+3+Math.round(b.ad.y*b.h*f),w,h:Math.max(3,Math.min(Math.round(w*1.6),Math.round(b.ad.h*f*.7))),ad:b.ad});}
    for(let y=top+2;y<CH-wn;y+=cs){
      if(g()<.12){for(let x=x0;x<x1;x+=cs)g();continue;}
      for(let x=x0+inset+1;x<x1-wn;x+=cs*skip){
        const on=g()<b.lit*(.75+.5*smooth(.3,-.2,elOf(y))),c=LIT[b.cool?4:Math.floor(g()*4)],dim=b.l===0?.55:b.l===1?.8:1;
        if(x<0||x>=CW-wn||y<0)continue;
        const i=(y*CW+x)*4,w={x,y,w:wn,h:wn,c:[lerp(d[i],c[0],dim),lerp(d[i+1],c[1],dim),lerp(d[i+2],c[2],dim)],k:[d[i],d[i+1],d[i+2]],on};
        if(b.l>0)WIN.push(w);
        if(on)for(let yy=0;yy<wn;yy++)for(let xx=0;xx<wn;xx++)P(x+xx,y+yy,w.c[0],w.c[1],w.c[2]);
      }
    }
  }
  cg.putImageData(img,0,0);
  // The sign on the tower outside the middle window: a column of made-up characters.
  const sg=WORLD.sign,g=stream(sg.seed),gw=Math.max(5,Math.round(sg.w*FL/2)*2+1),rows=Math.max(3,Math.round(sg.h/sg.w)),cell=gw+2;
  SIGN={x:Math.round(azX(sg.az)-gw/2),y:Math.round(hzY-(sg.el+sg.h)*FL),w:gw,cell,rows,bits:[]};
  for(let r=0;r<rows;r++){const b=[];for(let y=0;y<5;y++)for(let x=0;x<3;x++)b.push(g()<.55);SIGN.bits.push(b);}
}

/* ---------- what happens ---------- */
const stats={flashes:0,passes:0,events:0};
let t=0,warming=false;
function log(text){if(warming)return;stats.events++;N.log(text);}
const SCHED={window:{m:.5,f:.5},door:{m:230,f:95},phone:{m:210,f:90},train:{m:190,f:75},moth:{m:270,f:120},switch:{m:560,f:280},plane:{m:50,f:14},buzz:{m:75,f:30},gutter:{m:95,f:40},gust:{m:70,f:25},rain:{m:160,f:70},bolt:{m:170,f:70},flare:{m:150,f:38},tv:{m:130,f:60},track:{m:170,f:80},sign:{m:110,f:50},beam:{m:260,f:120},drone:{m:140,f:65},blimp:{m:520,f:210},dip:{m:430,f:200}};
const nextEv={};for(const k in SCHED)nextEv[k]=expo(SCHED[k].f);
let rain=WORLD.rain,rainTo=WORLD.rain,slant=WORLD.slant,gust=0,dip=null,flare=null,bolt=null,blimp=null,beam=null,signOn=true,signGlitch=0,phone=null,train=null,moth=null,door=null;
const SD=DOORZ-LAMPZ;
const buzz=[null,null],planes=[],cars=[],tubeOff=[0,0],tubeOn=[1,1];
// Things outside are placed by the direction they are seen in, in degrees, and how high they stand over the horizon.
const viewAz=()=>yaw+Math.atan((rr(0,W)-W/2)/FL)/RAD,edgeAz=d=>yaw-d*(Math.atan(W/2/FL)/RAD+6);
function fire(k){
  switch(k){
    case'window':{
      // Over hours the city fills with lit windows or empties of them, as the share that should be lit drifts.
      const want=.1+.34*fbm(t*.0025+WORLD.off[12]);
      for(let i=0;i<4&&WIN.length;i++){const w=WIN[Math.floor(R()*WIN.length)];if(w.on?R()<want:R()>want)continue;w.on=!w.on;const c=w.on?w.c:w.k;cg.fillStyle=`rgb(${c[0]|0},${c[1]|0},${c[2]|0})`;cg.fillRect(w.x,w.y,w.w,w.h);}
      break;
    }
    case'door':{
      // The door to the hallway opens for a while. Who is out there is different every time: someone who comes to the
      // doorway and looks in, people walking past, both, or nobody at all.
      if(door)break;
      const who=wpick([['look',4],['two',2.5],['pass',2],['none',1.5]]),crack=who==='none'&&chance(.4),mid=DOORW/2;
      const tOpen=rr(.5,1.5),hold=crack?rr(1,3):rr(3.5,12),slam=chance(.2),tClose=slam?rr(.15,.3):rr(.5,1.3),life=tOpen+hold+tClose,figs=[];
      if(who==='look'||who==='two'){
        const ta=tOpen*rr(.3,1)+rr(0,1.2),tb=Math.max(ta+.5,life-tClose-rr(.2,1.5)),s1=SD+rr(-.5,.25);
        figs.push({pts:[[0,mid+rr(-.15,.15),rr(.9,1.6)],[ta,mid+rr(-.12,.12),s1],[tb,mid+rr(-.15,.15),s1+rr(-.15,.25)],[life+.4,mid+rr(-.2,.2),rr(.7,1.4)]],h:rr(.92,1.06),w:rr(0,9),x:0,s:1});
      }
      if(who==='pass'||who==='two'){
        const d=chance(.5)?1:-1,t0=rr(.3,life*.6),dur=rr(1,2.6),sp=rr(1,2.2);
        figs.push({pts:[[t0,mid-d*1.6,sp],[t0+dur,mid+d*1.6,sp+rr(-.3,.3)]],h:rr(.9,1.08),w:rr(0,9),x:0,s:1});
        if(chance(.35)){const t1=t0+dur+rr(.5,3);figs.push({pts:[[t1,mid+d*1.6,sp],[t1+dur,mid-d*1.6,sp]],h:rr(.9,1.05),w:rr(0,9),x:0,s:1});}
      }
      door={age:0,life,tOpen,tClose,slam,wide:crack?rr(.1,.3):rr(.55,1),figs,open:0,closing:false};
      log({look:'The door to the hallway opens. Someone stands in the light and looks in, and their shadow reaches across the room',two:'The door to the hallway opens, and the shadows of people coming and going cross the room',pass:'The door to the hallway swings open, and somebody walks past it',none:crack?'The door to the hallway opens a crack and lets in a blade of light':'The door swings open on an empty hallway'}[who]);
      break;
    }
    case'phone':{if(!WORLD.phone||phone)break;phone={age:0,life:rr(3.5,9),again:chance(.35)?rr(1.5,4):0};log('A phone lights up on the bed, and nobody picks it up');break;}
    case'train':{if(train)break;const d=chance(.5)?1:-1,n=ri(5,12);train={az:edgeAz(d)-d*n*1.9,d,v:d*rr(13,24),el:rr(-.13,-.03),n};stats.passes++;log('A train slides between the towers, far below');break;}
    case'moth':{if(moth)break;const i=tubeOff[0]>0?1:tubeOff[1]>0?0:chance(.5)?0:1;moth={i,age:0,life:rr(18,75),ph:rr(0,99),r:rr(.2,.5)};log(`A moth has found the ${i?'far':'near'} tube and circles it`);break;}
    case'switch':{const i=chance(.5)?0:1;if(tubeOff[0]>0||tubeOff[1]>0)break;tubeOff[i]=rr(50,280);log(`The ${i?'far':'near'} tube on the ceiling clicks off`);break;}
    case'plane':{const d=chance(.5)?1:-1;planes.push({az:edgeAz(d),el:rr(.12,.6),v:d*rr(3,8),vy:rr(-.01,.01),ph:rr(0,9),kind:'plane'});stats.passes++;if(chance(.3))log('The lights of an aircraft cross the sky beyond the glass');break;}
    case'drone':{const d=chance(.5)?1:-1;planes.push({az:edgeAz(d),el:rr(-.1,.25),v:d*rr(9,18),vy:0,ph:rr(0,9),kind:'drone',bob:rr(.5,1.4)});stats.passes++;log('A drone goes by close to the windows, its light blinking');break;}
    case'buzz':{const i=chance(.5)?0:1;buzz[i]={age:0,life:rr(.8,4.5),rate:rr(9,22),thr:rr(.3,.6),ph:rr(0,99)};log(`The ${i?'far':'near'} tube on the ceiling buzzes and flickers`);break;}
    case'gutter':{const l=pick(LAMPS);if(chance(.3)){l.out=rr(6,40);log('One of the lights along the floor goes out for a while');}else{l.sick=rr(1.5,6);log('A light along the floor flickers');}break;}
    case'gust':gust=(chance(.5)?1:-1)*rr(.05,.13);log('A gust leans the rain across the windows');break;
    case'rain':{rainTo=clamp(rainTo+(chance(.5)?1:-1)*rr(.2,.5),.2,1.25);log(rainTo>rain?'The rain comes down harder':'The rain eases');break;}
    case'bolt':{
      const beats=[];let tt=0;for(let i=ri(1,4);i>0;i--){beats.push([tt,rr(.07,.3),rr(.5,1)]);tt+=rr(.08,.7);}
      const az=viewAz(),path=[];let x=0,y=0;while(y<1){path.push([x,y]);x+=rr(-.035,.035);y+=rr(.03,.1);}
      bolt={az,top:rr(.5,.9),drop:rr(.3,.8),beats,age:0,life:tt+.6,path,far:chance(.4)};stats.flashes++;
      log(bolt.far?'Lightning flickers somewhere behind the towers':'Lightning forks down over the city and fills the room');break;
    }
    case'flare':{if(flare)break;const d=chance(.6)?1:-1,span=rr(22,34);flare={az0:yaw-14-d*span/2,az1:yaw-14+d*span/2,el:rr(.06,.2),age:0,life:rr(5,12),size:rr(.7,1.3),ph:rr(0,99)};stats.passes++;log('A freighter passes low outside with its floodlights on, and warm light swings through the room');break;}
    case'tv':{if(!TV)break;const m=wpick([['static',3],['film',4],['bars',1],['off',2]].filter(a=>a[0]!==TV.mode));TV.mode=m;TV.cut=0;log({static:'The television loses its picture to static',film:'The television finds a channel and plays to nobody',bars:'The television shows a test card',off:'The television switches itself off'}[m]);break;}
    case'track':{if(!VU)break;VU.on=!VU.on;log(VU.on?'The stereo starts another record and its meter jumps':'The record ends and the meter on the stereo falls still');break;}
    case'sign':{if(chance(.35)){signOn=!signOn;log(signOn?'The sign on the tower outside comes back on':'The sign on the tower outside goes dark');}else{signGlitch=rr(1,5);log('The sign on the tower outside stutters');}break;}
    case'beam':{if(beam)break;beam={az:viewAz(),age:0,life:rr(14,30),n:ri(1,3),rate:rr(.25,.6),ph:rr(0,9),spread:rr(.25,.6)};log('Searchlights sweep the underside of the clouds');break;}
    case'blimp':{if(blimp)break;const d=chance(.5)?1:-1;blimp={az:edgeAz(d)-d*4,el:rr(.18,.42),v:d*rr(1.1,2),size:rr(.9,1.4),ph:rr(0,99)};stats.passes++;log('An airship drifts across the city with an advert lit along its side');break;}
    case'dip':dip={age:0,life:rr(1.4,4),depth:rr(.5,.85)};log('The power dips and every light in the room sags');break;
  }
}
function update(dt){
  t+=dt;
  // Lightning comes more often the harder it rains, so storms build and pass.
  const storm=clamp((rain-.45)/.7,0,1);
  for(const k in SCHED){nextEv[k]-=dt*(k==='bolt'?.35+2.4*storm:1);if(nextEv[k]<=0){nextEv[k]=expo(SCHED[k].m);fire(k);}}
  rain+=clamp(rainTo-rain,-dt/40,dt/25);
  gust*=Math.exp(-dt/9);slant=WORLD.slant+gust+(fbm(t*.05+WORLD.off[0])-.5)*.08;
  // The lights in the room: each has its own slow shimmer, and now and then its own trouble.
  let sag=1;
  if(dip){dip.age+=dt;const k=smooth(0,.12,dip.age)*(1-smooth(dip.life-.7,dip.life,dip.age));sag=1-dip.depth*k*(.8+.2*noise(t*17));if(dip.age>dip.life)dip=null;}
  for(let i=0;i<2;i++){
    let v=.9+.1*(fbm(t*.22+WORLD.off[1])-.5)*2;const b=buzz[i];
    if(b){b.age+=dt;if(noise(t*b.rate+b.ph)<b.thr)v*=.1+.25*noise(t*31);if(b.age>b.life)buzz[i]=null;}
    // A tube that was switched off stays off for a few minutes, then stutters back on.
    if(tubeOff[i]>0){tubeOff[i]-=dt;if(tubeOff[i]<=0){buzz[i]={age:0,life:rr(.5,1.6),rate:rr(10,20),thr:.5,ph:rr(0,99)};log(`The ${i?'far':'near'} tube comes back on`);}}
    tubeOn[i]+=clamp((tubeOff[i]>0?0:1)-tubeOn[i],-dt/.2,dt/.5);
    LEV[1+i]=v*sag*tubeOn[i];
  }
  const glow=.82+.18*fbm(t*.02+WORLD.off[13]);
  for(const l of LAMPS){
    let v=l.dead?0:(.86+.14*(noise(t*l.rate+l.ph)-.5)*2)*l.lev*glow;
    if(l.out>0){l.out-=dt;v*=l.out<.6?noise(t*20+l.ph)*.5:0;}
    if(l.sick>0){l.sick-=dt;v*=.25+.75*noise(t*14+l.ph);}
    LEV[l.g]=v*sag;
  }
  if(TV){
    const m=TV.mode;TV.cut-=dt;if(TV.cut<=0){TV.cut=rr(1.5,7);TV.seed=ri(1,9999);TV.tone=rr(.25,.9);}
    TV.lev=m==='off'?0:m==='static'?.5+.3*hash(Math.floor(t*14),1,2):m==='bars'?.7:TV.tone*(.75+.25*noise(t*1.3));
    LEV[3]=TV.lev*sag;
  }
  if(phone){
    phone.age+=dt;LEV[7]=smooth(0,.15,phone.age)*(1-smooth(phone.life-.4,phone.life,phone.age))*sag;
    if(phone.age>phone.life+phone.again){if(phone.again)phone={age:0,life:rr(2.5,5),again:0};else{phone=null;LEV[7]=0;}}
  }
  if(door){
    const o=door;o.age+=dt;
    o.open=o.wide*smooth(0,o.tOpen,o.age)*(1-smooth(o.life-o.tClose,o.life,o.age));
    if(!o.closing&&o.age>o.life-o.tClose){o.closing=true;log(o.slam?'The door shuts hard':'The door closes again');}
    // Each figure walks from one place to the next, and its legs keep step with how far it has gone.
    for(const f of o.figs){
      const p=f.pts;let i=0;while(i<p.length-2&&o.age>p[i+1][0])i++;
      const k=smooth(p[i][0],p[i+1][0],o.age),x=lerp(p[i][1],p[i+1][1],k)+.02*Math.sin(t*1.3+f.h*40),sp=lerp(p[i][2],p[i+1][2],k);
      f.w+=Math.hypot(x-f.x,sp-f.s)*7;f.x=x;f.s=sp;
    }
    LEV[8]=1;if(o.age>o.life){door=null;LEV[8]=0;}
  }
  signGlitch=Math.max(0,signGlitch-dt);
  SIGNLEV=signOn?(signGlitch>0&&noise(t*19)<.5?.15:.78+.2*(fbm(t*.4+WORLD.off[5])-.5)*2):0;
  LEV[6]=SIGNLEV*.75;
  // Outside.
  for(let i=planes.length-1;i>=0;i--){const p=planes[i];p.az+=p.v*dt;p.el+=p.vy*dt;if(Math.abs(p.az-yaw)>85)planes.splice(i,1);}
  if(flare){flare.age+=dt;const k=flare.age/flare.life;flare.k=Math.pow(Math.sin(Math.PI*clamp(k,0,1)),.7)*(.8+.2*noise(t*5+flare.ph));if(k>=1){flare=null;LEV[4]=0;}else LEV[4]=flare.k;}
  if(bolt){
    bolt.age+=dt;let a=0;for(const[t0,d,p]of bolt.beats){const k=(bolt.age-t0)/d;if(k>=0&&k<1)a=Math.max(a,p*(1-k*k));}
    bolt.a=a;LEV[5]=a*(bolt.far?.3:1);if(bolt.age>bolt.life){bolt=null;LEV[5]=0;}
  }
  // Traffic flies along its lanes, thicker at some hours than others.
  const traffic=.3+1.4*fbm(t*.006+WORLD.off[11]);
  for(const l of WORLD.lanes){l.next-=dt*traffic;if(l.next<=0){l.next=expo(l.gap);cars.push({az:edgeAz(l.dir),el:l.el+rr(-.012,.012),v:l.dir*l.v*rr(.85,1.2),warm:l.warm});}}
  for(let i=cars.length-1;i>=0;i--){const c=cars[i];c.az+=c.v*dt;if(Math.abs(c.az-yaw)>88)cars.splice(i,1);}
  if(train){train.az+=train.v*dt;if((train.az-train.d*train.n*1.9-yaw)*train.d>88)train=null;}
  if(moth){moth.age+=dt;if(moth.age>moth.life)moth=null;}
  if(blimp){blimp.az+=blimp.v*dt;if(Math.abs(blimp.az-yaw)>90)blimp=null;}
  if(beam){beam.age+=dt;if(beam.age>beam.life)beam=null;}
  dropsStep(dt);rivStep(dt);
}
let SIGNLEV=.8;

/* ---------- drawing ---------- */
// Rain falls past the glass as short strokes, the near ones long and bright. It has a stream of its own.
const RG=stream(9001),DROPS=[];
function dropsStep(dt){
  const want=Math.round(W*(.45+2.1*rain)*Math.min(1.6,H/420));
  while(DROPS.length<want)DROPS.push({x:RG()*W,y:RG()*H,z:RG()});
  if(DROPS.length>want)DROPS.length=want;
  for(const d of DROPS){
    const v=(.3+.5*d.z)*H;d.y+=v*dt;d.x+=slant*v*dt;
    if(d.y>H+30){d.y=-RG()*40-10;d.x=RG()*(W+60)-30;d.z=RG();}
  }
}
const RAINC=['#3a74e4','#62a4f6','#a9d2ff'];
function drawRain(){
  for(let b=0;b<3;b++){
    ctx.fillStyle=RAINC[b];
    for(const d of DROPS){
      if((d.z*3|0)!==b)continue;
      const x=d.x|0;if(x<0||x>=W||!glassX[x])continue;
      ctx.fillRect(x,d.y|0,1,Math.round((3+15*d.z*d.z)*H/420));
    }
  }
}
// Drops also gather on the glass and run down it in fits and starts, each leaving a wet trail that fades.
const RIV=[];
const newRiv=any=>{const y=RG()*H*(any?1:.6);return{x:Math.floor(RG()*W),y,top:y,v:0,vt:(.015+.18*RG()*RG())*H,wait:any?0:RG()*5};};
function rivStep(dt){
  const want=Math.round(W*.045*(.3+rain));
  while(RIV.length<want)RIV.push(newRiv(true));
  if(RIV.length>want)RIV.length=want;
  for(const r of RIV){
    if(r.wait>0){r.wait-=dt;continue;}
    r.v+=(r.vt-r.v)*Math.min(1,dt*3);r.y+=r.v*dt;r.top+=(r.y-r.top)*Math.min(1,dt*(.35+r.v/H*5));
    if(RG()<dt*1.4){r.vt=RG()<.45?0:(.015+.2*RG()*RG())*H;if(RG()<.25)r.x+=RG()<.5?1:-1;}
    if(r.y>H+4)Object.assign(r,newRiv(false));
  }
}
function drawRiv(){
  ctx.fillStyle='rgba(140,190,255,.3)';
  for(const r of RIV)if(r.wait<=0&&glassX[r.x])ctx.fillRect(r.x,r.top|0,1,Math.max(1,(r.y-r.top)|0));
  ctx.fillStyle='rgba(225,240,255,.92)';
  for(const r of RIV)if(r.wait<=0&&glassX[r.x])ctx.fillRect(r.x,r.y|0,1,2);
}
const ADC=['#ff4fc8','#4fe3ff','#ffd34a','#7dff8a','#ff5a4a','#b47cff','#f4f4ff'];
function drawOutside(){
  const el2y=el=>hzY-el*FL;
  if(bolt&&bolt.a>.01){
    ctx.fillStyle=`rgba(170,195,255,${(bolt.a*(bolt.far?.3:.5)).toFixed(3)})`;ctx.fillRect(0,0,W,H);
    if(!bolt.far){ctx.fillStyle='#fff';const x0=azX(bolt.az),y0=el2y(bolt.top),hh=bolt.drop*FL;for(let i=1;i<bolt.path.length;i++){const[xa,ya]=bolt.path[i-1],[xb,yb]=bolt.path[i],n=Math.ceil((yb-ya)*hh);for(let k=0;k<n;k++){const f=k/n;ctx.fillRect(Math.round(x0+(xa+(xb-xa)*f)*hh),Math.round(y0+(ya+(yb-ya)*f)*hh),2,1);}}}
  }
  if(beam){
    const k=smooth(0,2,beam.age)*(1-smooth(beam.life-2,beam.life,beam.age));
    ctx.fillStyle=`rgba(150,185,255,${(.1*k).toFixed(3)})`;
    for(let i=0;i<beam.n;i++){const x=azX(beam.az+i*7),a=Math.sin(t*beam.rate+beam.ph+i*2.1)*beam.spread,l=H*1.2,w=l*.035;ctx.beginPath();ctx.moveTo(x,hzY+H*.1);ctx.lineTo(x+Math.sin(a)*l-w,hzY+H*.1-Math.cos(a)*l);ctx.lineTo(x+Math.sin(a)*l+w,hzY+H*.1-Math.cos(a)*l);ctx.fill();}
  }
  // Adverts on the towers change every few seconds: a flat colour, bars that climb, a wipe or a chequer.
  for(const b of BILLS){
    const a=b.ad,n=Math.floor(t/a.per+a.ph),k=hash(n,a.seed,1),x=b.x*2,y=b.y*2,w=b.w*2,h=b.h*2;
    if(hash(Math.floor(t*12),a.seed,4)<.03)continue;
    ctx.globalAlpha=.8;ctx.fillStyle=ADC[Math.floor(hash(n,a.seed,2)*ADC.length)];ctx.fillRect(x,y,w,h);
    ctx.fillStyle=ADC[Math.floor(hash(n,a.seed,3)*ADC.length)];
    if(k<.3){for(let yy=Math.floor(t*6+a.ph)%4;yy<h-1;yy+=4)ctx.fillRect(x,y+yy,w,2);}
    else if(k<.6)ctx.fillRect(x,y,Math.round(w*(.3+.4*(.5+.5*Math.sin(t*.8+a.ph)))),h);
    else if(k<.85){for(let yy=0;yy<h-1;yy+=2)for(let xx=((yy>>1)+Math.floor(t*3))%2*2;xx<w-1;xx+=4)ctx.fillRect(x+xx,y+yy,2,2);}
  }
  ctx.globalAlpha=1;ctx.fillStyle='#ff4638';
  for(const b of BEACONS)if(Math.sin(t*2.2+b.ph)>.3)ctx.fillRect(b.x*2,b.y*2,2,2);
  // Traffic: white lights coming one way and red ones going the other.
  for(const c of cars){const x=Math.round(azX(c.az));if(x<0||x>=W)continue;const y=Math.round(el2y(c.el));ctx.fillStyle=c.warm?'#ffe9b0':'#ff5a48';ctx.fillRect(x,y,2,1);ctx.fillStyle=c.warm?'rgba(255,233,176,.35)':'rgba(255,90,72,.35)';ctx.fillRect(x-Math.sign(c.v)*3,y,3,1);}
  if(train){
    const u=Math.max(2,Math.round(FL*.004)),y=Math.round(el2y(train.el));
    for(let i=0;i<train.n;i++){
      const xa=azX(train.az-train.d*i*1.9),xb=azX(train.az-train.d*(i*1.9+1.6)),x0=Math.round(Math.min(xa,xb)),w=Math.round(Math.abs(xb-xa));
      if(x0>W||x0+w<0||w<2)continue;
      ctx.fillStyle='#0a0c1c';ctx.fillRect(x0,y,w,u+2);ctx.fillStyle='#ffd890';for(let x=x0+1;x<x0+w-1;x+=3)ctx.fillRect(x,y+1,2,u);
    }
  }
  // The sign: lit cells of a few characters, with a haze of its colour round it.
  if(SIGN&&SIGNLEV>.02){
    const c=SIGNS[WORLD.sign.hue],col=`${Math.min(255,c[0]*150+40)|0},${Math.min(255,c[1]*150+40)|0},${Math.min(255,c[2]*150+40)|0}`,u=Math.max(1,Math.floor(SIGN.w/3));
    ctx.fillStyle=`rgba(${col},${(.16*SIGNLEV).toFixed(3)})`;ctx.fillRect(SIGN.x-u*2,SIGN.y-u*2,u*3+u*4,SIGN.rows*u*6+u*3);
    ctx.fillStyle=`rgba(${col},${SIGNLEV.toFixed(3)})`;
    SIGN.bits.forEach((b,r)=>{for(let y=0;y<5;y++)for(let x=0;x<3;x++)if(b[y*3+x])ctx.fillRect(SIGN.x+x*u,SIGN.y+r*u*6+y*u,u,u);});
  }
  for(const p of planes){
    const x=Math.round(azX(p.az)),y=Math.round(el2y(p.el+(p.kind==='drone'?Math.sin(t*p.bob+p.ph)*.012:0))),u=p.kind==='drone'?2:1;
    if(x<-4||x>W+4)continue;
    if(p.kind==='drone'){ctx.fillStyle='#0a0c1c';ctx.fillRect(x-3,y,7,2);ctx.fillRect(x-4,y-1,3,1);ctx.fillRect(x+2,y-1,3,1);}
    ctx.fillStyle='#fff';ctx.fillRect(x,y,u,u);
    if(Math.sin(t*5+p.ph)>.55){ctx.fillStyle=p.kind==='drone'?'#5cff9a':'#ff4638';ctx.fillRect(x-(p.v>0?2:-2)*u,y,u,u);}
  }
  if(blimp){
    const x=azX(blimp.az),y=el2y(blimp.el),u=Math.max(1,Math.round(blimp.size*H/270)),L=22*u,hh=7*u;
    if(x>-L&&x<W+L){
      ctx.fillStyle='#0b0e26';for(let i=-11;i<11;i++){const k=1-(i+.5)*(i+.5)/121,h2=Math.max(1,Math.round(hh*Math.sqrt(k)));ctx.fillRect(Math.round(x+i*u*2),Math.round(y-h2/2),u*2,h2);}
      ctx.fillRect(Math.round(x-3*u),Math.round(y+hh/2),6*u,2*u);
      const cols=['#ff5ad0','#5ae6ff','#ffd24a','#7dff8a'];
      for(let i=-6;i<6;i++){const on=hash(i+Math.floor(t*2.2+blimp.ph),3,7)>.4;if(on){ctx.fillStyle=cols[Math.floor(hash(Math.floor(t*.35+blimp.ph),i>>1,9)*4)];ctx.fillRect(Math.round(x+i*u*2),Math.round(y-u),u*2-1,u*2);}}
      if(Math.sin(t*4)>.3){ctx.fillStyle='#ff4638';ctx.fillRect(Math.round(x-Math.sign(blimp.v)*L),Math.round(y),u,u);}
    }
  }
  // The freighter and its floodlights, which is what throws the warm light into the room.
  if(flare){
    const k=flare.k,f=clamp(flare.age/flare.life,0,1),x=azX(lerp(flare.az0,flare.az1,f)),y=el2y(flare.el),r=H*.9*flare.size;
    const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(255,190,90,${(.85*k).toFixed(3)})`);g.addColorStop(.25,`rgba(255,140,50,${(.5*k).toFixed(3)})`);g.addColorStop(1,'rgba(255,110,40,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    const u=Math.max(1,Math.round(flare.size*H/240));
    ctx.fillStyle='#120a14';ctx.fillRect(Math.round(x-14*u),Math.round(y-2*u),28*u,4*u);ctx.fillRect(Math.round(x-9*u),Math.round(y-4*u),14*u,2*u);ctx.fillRect(Math.round(x-11*u),Math.round(y+2*u),22*u,u);
    ctx.fillStyle='#fff3c8';for(let i=-3;i<=3;i++)if(i)ctx.fillRect(Math.round(x+i*4*u),Math.round(y+3*u),u,u);
  }
  // Heavy rain hides the far towers behind a veil.
  const fog=.34*smooth(.7,1.25,rain);
  if(fog>.01){ctx.fillStyle=`rgba(64,74,150,${fog.toFixed(3)})`;ctx.fillRect(0,0,W,H);}
}
// The television's picture and the stereo's meter.
function screens(force){
  const tick=Math.floor(t*14);
  for(const s of SCREENS){
    if(s.tick===tick&&!force)continue;s.tick=tick;
    const d=s.img.data;
    if(s.id===0&&TV){
      const m=TV.mode,roll=(t*.35)%1.3-.15;
      for(let i=0;i<s.n;i++){
        const gu=Math.floor(clamp(s.u[i],0,.999)*36),gv=Math.floor(clamp(s.v[i],0,.999)*28),p=s.at[i]*4;let r=10,g=12,b=18;
        if(m==='static'){const h=hash(gu,gv,tick),v=h>.5?215:h>.25?120:34,band=Math.abs(s.v[i]-roll)<.07?1.25:1;r=v*.85*band;g=v*.95*band;b=v*band+20;}
        else if(m==='bars'){const c=[[230,230,230],[230,220,60],[60,220,230],[60,210,80],[220,70,210],[220,60,60],[60,70,220]][Math.min(6,gu/36*7|0)];r=c[0];g=c[1];b=c[2];if(gv>21){const v=((gu/5|0)&1)*200+30;r=g=b=v;}}
        else if(m==='film'){
          // A picture in a few flat shapes that slide, cut to another every few seconds.
          const q=TV.seed,sx=gu+Math.floor(t*(hash(q,1,3)-.5)*9),h=vn(sx/9,gv/7,q),sky=gv<10+6*hash(q,2,3);
          const hue=hash(q,3,3);r=(sky?60+150*hue:30+h*90)*TV.tone*1.2;g=(sky?80+60*h:50+h*120*hue)*TV.tone*1.2;b=(sky?170-90*hue+h*40:60+h*60)*TV.tone*1.2;
          if(hash(Math.floor(sx/7),q,5)>.6&&gv>12&&gv<12+hash(Math.floor(sx/7),q,6)*12){r*=.25;g*=.25;b*=.3;}
        }
        d[p]=r;d[p+1]=g;d[p+2]=b;d[p+3]=255;
      }
    }else if(s.id===2){
      // The clock shows the real time in lit figures, three squares wide and five high.
      const now=new Date(),hh=now.getHours(),mm=now.getMinutes(),dg=[hh/10|0,hh%10,mm/10|0,mm%10],colon=now.getMilliseconds()<550;
      for(let i=0;i<s.n;i++){
        const col=Math.floor(clamp(s.u[i],0,.999)*19),row=Math.floor(clamp(s.v[i],0,.999)*7),p=s.at[i]*4;let on=col===9&&(row===2||row===4)&&colon;
        if(row>=1&&row<6)for(let k=0;k<4;k++){const c=col-[1,5,11,15][k];if(c>=0&&c<3)on=DIG[dg[k]][(row-1)*3+c]==='1';}
        d[p]=on?255:44;d[p+1]=on?72:6;d[p+2]=on?50:8;d[p+3]=255;
      }
    }else if(s.id===3){
      const k=LEV[7];
      for(let i=0;i<s.n;i++){const p=s.at[i]*4,card=s.u[i]>.12&&s.u[i]<.88&&s.v[i]>.3&&s.v[i]<.55;d[p]=6+(card?235:60)*k;d[p+1]=7+(card?240:105)*k;d[p+2]=10+(card?250:200)*k;d[p+3]=255;}
    }else if(s.id===1&&VU){
      for(let i=0;i<s.n;i++){
        const bar=Math.floor(clamp(s.u[i],0,.999)*11),p=s.at[i]*4,lvl=VU.on?.2+.8*noise(t*(3+bar*.37)+bar*13.7)*noise(t*.9+bar):.08,on=1-s.v[i]<lvl&&(clamp(s.u[i],0,.999)*11)%1>.2;
        d[p]=on?255:52;d[p+1]=on?(1-s.v[i]>.75?90:176):26;d[p+2]=on?50:12;d[p+3]=255;
      }
    }
    s.g.putImageData(s.img,0,0);
  }
}
const DIG=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001001001001','111101111101111','111101111001111'];
// The moth is two or three pixels on a small canvas of its own, in front of the room.
let mothOn=false;
function drawMoth(){
  if(!moth){if(mothOn){mothOn=false;mothCv.style.display='none';}return;}
  const T=TUBES[moth.i],far=1+4*(1-smooth(0,4,moth.age))+4*smooth(moth.life-4,moth.life,moth.age);
  const a=t*2.6+noise(t*.9+moth.ph)*9,r=moth.r*(.35+noise(t*.7+moth.ph+7))*far;
  const p=proj((T[0]+T[1])/2+(noise(t*.23+moth.ph)-.5)*(T[1]-T[0])*.9+Math.cos(a)*r*.6,HC-.4-Math.abs(Math.sin(a*1.3))*r*.6-(far-1)*.2,T[2]+Math.sin(a)*r);
  mothOn=true;mothCv.style.display='';mothCv.style.width=mothCv.style.height=7*S+'px';
  mothCv.style.left=Math.round(p[0]-3)*S+'px';mothCv.style.top=Math.round(p[1]-3)*S+'px';
  mg.clearRect(0,0,7,7);mg.fillStyle='#f4e6b8';mg.fillRect(3,3,1,1);
  mg.fillStyle='#c8b888';const f=Math.sin(t*38+moth.ph)>0;mg.fillRect(2,f?2:3,1,1);mg.fillRect(4,f?2:3,1,1);
}
// The hallway's light, cut down to what gets past the door and the people in the hallway. A figure is a head,
// shoulders narrowing to hips, and two legs, and its shadow is as much larger as it stands nearer the lamp than the door.
function drawDoor(){
  if(!door||!DOORL)return;
  const D=DOORL,d=D.img.data,gap=door.open*DOORW,figs=door.figs,nf=figs.length,xs=.25,ys=2.15;
  for(const f of figs){f.k=SD/Math.max(.3,f.s);f.e=.02*f.k+.006;f.lo=.05+.07*Math.abs(Math.sin(f.w));}
  for(let i=0;i<D.n;i++){
    const U=D.u[i],V=D.v[i];
    let a=(gap-U)/.03+.5;a=a<0?0:a>1?1:a;
    if(a>0)for(let j=0;j<nf;j++){
      const f=figs[j],x=Math.abs(xs+(U-xs)/f.k-f.x),y=(ys+(V-ys)/f.k)/f.h;
      if(x>.32||y>1.75)continue;
      const w=y>1.47?.108-Math.hypot(x,y-1.6):y>.84?(y>1.38?.2-(y-1.38)*1.4:.21-(1.38-y)*.07)-x:.078-Math.abs(x-f.lo),c=w/f.e+.5;
      if(c>0)a*=c>1?0:1-c;
      if(a<=0)break;
    }
    d[D.at[i]]=a*D.a0[i];
  }
  D.g.putImageData(D.img,0,0);
}
let ox=1e9,oy=1e9;
function draw(){
  ctx.clearRect(0,0,W,H);
  drawOutside();drawRain();drawRiv();drawMoth();drawDoor();
  apply();screens(false);
  // The camera drifts a little, and the room slides over the city behind it.
  const dpr=window.devicePixelRatio||1,dx=(fbm(t*.016+WORLD.off[8])-.5)*2,dy=(fbm(t*.013+WORLD.off[9])-.5)*2;
  const x=Math.round(dx*MX*S*.42*dpr)/dpr,y=Math.round(dy*MY*S*.42*dpr)/dpr;
  if(x!==ox||y!==oy){ox=x;oy=y;roomEl.style.transform=`translate(${x}px,${y}px)`;fgCv.style.transform=`translate(${(x*2.1).toFixed(2)}px,${(y*2.1).toFixed(2)}px)`;}
}

/* ---------- start ---------- */
boot();layout();
warming=true;for(let i=0;i<900;i++)update(1/30);warming=false;stats.flashes=stats.passes=0;
flare=null;bolt=null;dip=null;phone=null;moth=null;door=null;LEV[4]=LEV[5]=LEV[7]=LEV[8]=0;
if(N.DEBUG)window.RM={WORLD,SCENE,stats,nextEv,LEV,LAMPS,fire,draw,BK,get door(){return door;},
  pause(){N.paused=true;},resume(){N.paused=false;},
  step(sec=1/30){update(sec);draw();N.refresh();},
  run(sec){for(let i=0;i<sec*30;i++)update(1/30);draw();N.refresh();},
  rebuild(){layout();draw();},
  state:()=>({t:+t.toFixed(1),size:[W,H],pixel:S,yaw:+yaw.toFixed(1),baked:job?job.q?'full':'coarse':'none',ms:BK.ms,workers:BK.ws.length,layers:LAY.filter(Boolean).length,lamps:LAMPS.length,
    rain:+rain.toFixed(2),slant:+slant.toFixed(3),drops:DROPS.length,tubes:[+LEV[1].toFixed(2),+LEV[2].toFixed(2)],tv:TV?TV.mode:null,stereo:VU?VU.on:null,sign:+SIGNLEV.toFixed(2),
    flare:!!flare,bolt:!!bolt,blimp:!!blimp,beam:!!beam,train:!!train,moth:!!moth,phone:!!phone,door:door?{open:+door.open.toFixed(2),people:door.figs.length,left:+(door.life-door.age).toFixed(1)}:null,doorPixels:DOORL?DOORL.n:0,off:tubeOff.map(v=>Math.round(Math.max(0,v))),planes:planes.length,cars:cars.length,drops2:RIV.length,adverts:BILLS.length,windows:WIN.length,lit:WIN.reduce((a,w)=>a+w.on,0),
    night:{mood:+MOOD.toFixed(2),haze:+WORLD.haze.toFixed(2),bed:WORLD.bed.duvet,knit:WORLD.bed.knit,pillows:WORLD.bed.pillows,fg:WORLD.fg,sign:WORLD.sign.hue,rug:WORLD.rug,clock:WORLD.clock,phoneOnBed:WORLD.phone}})};
N.log(`Rain falls past the windows of a loft high over Night City. The tubes on the ceiling are lit and nobody is home`);
N.stats(stats);
// The loading screen stays up until the full picture of the room is worked out, not just the coarse one.
N.run({step:0,update,draw,ui:()=>N.stats(stats),ready:()=>!!(job&&job.q)});
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{layout();draw();},200);});
})();
