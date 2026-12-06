/* Slow Smoke: a window seat over Night City on a clear night, and the smoke of a cigarette in an ashtray just out of sight.
   The smoke is the scene. The air in front of the window is a small grid: warm air above the ember rises, the air beside it turns,
   and that turning rolls the column into waves and curls. The smoke itself is a few threads set close together and carried by that air,
   so it stays thin and sharp where the air is smooth and opens into sheets where it is not. It is laid into a small picture of its own
   as so much smoke to a pixel, and each pixel is then lit by the moon behind it and the lamp beside it.
   Every choice in the world comes from the shared seeded generator in ../assets/js/nightcity.js. Painting draws from private streams,
   so the size of the window never changes what happens in the room. */
(()=>{
'use strict';
const N=NightCity;
const{R,rr,ri,pick,chance,expo,wpick,shuffle,noise}=N;
const cv=document.getElementById('scene'),ctx=cv.getContext('2d');
const QS=new URLSearchParams(location.search);
// The canvases above the sky, back to front: what moves outside, the room, one layer for each light in it, the string lights,
// the haze and the smoke. The last two are small pictures that the browser scales up, which is what makes them soft.
const mk=c=>{const e=document.createElement('canvas');e.className=c;e.setAttribute('aria-hidden','true');return e;};
const cvF=mk('far'),cvR=mk('room'),cvL=mk('lamp'),cvT=mk('tv'),cvB=mk('bulbs'),cvH=mk('haze'),cvS=mk('smoke');cv.after(cvF,cvR,cvL,cvT,cvB,cvH,cvS);
const fx=cvF.getContext('2d'),bl=cvB.getContext('2d'),hzx=cvH.getContext('2d'),sm=cvS.getContext('2d');

/* ---------- helpers ---------- */
const TAU=Math.PI*2,PI=Math.PI;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,k)=>a+(b-a)*k;
const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x);};
const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
const rgb=(c,l=1)=>`rgb(${clamp(c[0]*l,0,255)|0},${clamp(c[1]*l,0,255)|0},${clamp(c[2]*l,0,255)|0})`;
const rgba=(c,a)=>`rgba(${clamp(c[0],0,255)|0},${clamp(c[1],0,255)|0},${clamp(c[2],0,255)|0},${a})`;
const u32=()=>Math.floor(R()*4294967296);
function stream(s){s>>>=0;const r=N.sfc32(s,(s^0x9e3779b9)>>>0,Math.imul(s,2654435761)>>>0,(s+0x6d2b79f5)>>>0);for(let i=0;i<12;i++)r();return r;}
const SALT=u32();
function hash(a,b){let h=(Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+SALT)|0;h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return(h>>>0)/4294967296;}
function vn(x,y){const ix=Math.floor(x),iy=Math.floor(y),ax=x-ix,ay=y-iy,ux=ax*ax*(3-2*ax),uy=ay*ay*(3-2*ay);return lerp(lerp(hash(ix,iy),hash(ix+1,iy),ux),lerp(hash(ix,iy+1),hash(ix+1,iy+1),ux),uy);}
const layer=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c;};

/* ---------- the world, picked once ---------- */
const SEEDS={sky:u32(),room:u32()};
const WINS=[[[255,214,120],[255,186,90],[255,236,180]],[[130,232,224],[96,204,220],[210,255,246]],[[255,140,190],[255,104,166],[255,210,230]],[[232,240,255],[190,212,250],[255,250,226]]];
const NEONS=[[95,232,224],[255,95,168],[255,207,122],[170,120,255],[120,255,160]];
const WORLD={
  // Which side the ashtray is on, and how far in from that side its smoke comes up.
  side:chance(.5)?1:-1,srcU:rr(.14,.3),
  // The lamp is out of view too, to one side. Its colour runs from candle orange to a paler gold.
  lampSide:0,lampV:rr(.3,.7),lampHue:R(),
  // The moon: where it stands in the sky, how much of it is lit, which limb, and its lean.
  moon:{u:rr(.08,.92),v:rr(.08,.8),f:rr(.06,1),wax:chance(.5),tilt:rr(-.7,.7),r:rr(.03,.046)},
  // The colour of the night, from teal to violet, and where downtown stands.
  hue:R(),core:rr(.25,.75),band:rr(-.5,.5),
  // The window's glazing bars, and what else the room has.
  barH:pick([[.36],[.36],[.3,.64],[.5]]),barV:chance(.45),tv:chance(.4),fairy:chance(.5)?{sag:rr(.02,.045),c:pick([0,0,1,2]),f:rr(.25,.7)}:null,curtain:chance(.6),
  // Some nights the window is open: how far the sash by the ashtray has been slid aside.
  open:chance(.4)?{amt:rr(.3,.8)}:null,
  wall:pick([[168,156,140],[150,160,146],[146,154,170],[172,150,150]]),wood:pick([[124,86,60],[104,78,62],[136,100,70],[96,84,80]]),cloth:pick([[196,170,150],[150,170,176],[190,150,150],[176,176,150]]),
  items:[],ph:[rr(0,999),rr(0,999),rr(0,999),rr(0,999),rr(0,999),rr(0,999),rr(0,999),rr(0,999)],
};
WORLD.lampSide=chance(.35)?WORLD.side:-WORLD.side;
{
  // A few things on the sill, each in a slot of its own.
  const slots=shuffle([.08,.24,.4,.58,.76,.92]),kinds=shuffle(['laptop','mug','books','diary','radio','pens']);
  for(let i=ri(2,4)-1;i>=0;i--)WORLD.items.push({kind:kinds[i],u:slots[i]+rr(-.04,.04),s:rr(.85,1.2),flip:chance(.5),seed:u32(),open:chance(.7)});
  if(chance(.3))WORLD.items.push({kind:'cat',u:slots[5]+rr(-.03,.03),s:rr(.9,1.1),flip:chance(.5),seed:u32(),c:pick([[70,70,80],[190,130,80],[200,196,190],[40,40,48]])});
}
if(N.DEBUG){
  // ?debug&moon=0.5 sets how much of the moon is lit, ?debug&side=left or right where the ashtray is, and ?debug&tv, ?debug&fairy and ?debug&cat put those in,
  // and ?debug&open and ?debug&shut open and shut the window.
  if(QS.has('moon'))WORLD.moon.f=clamp(parseFloat(QS.get('moon'))||0,.04,1);
  if(QS.has('side'))WORLD.side=QS.get('side')==='left'?-1:1;
  if(QS.has('tv'))WORLD.tv=true;
  if(QS.has('open')&&!WORLD.open)WORLD.open={amt:.6};
  if(QS.has('shut'))WORLD.open=null;
  if(QS.has('fairy')&&!WORLD.fairy)WORLD.fairy={sag:.03,c:0,f:.5};
  if(QS.has('cat')&&!WORLD.items.some(i=>i.kind==='cat'))WORLD.items.push({kind:'cat',u:.6,s:1,flip:false,seed:7,c:[190,130,80]});
}
// Stars, as fractions of the sky, so any window shows the same ones. A field, and a fainter band that slants across it.
const STARS=[];
{
  const p=stream(SEEDS.sky);
  for(let i=0;i<760;i++)STARS.push({u:p(),v:Math.pow(p(),1.15),s:Math.pow(p(),3.2),b:.35+.65*p(),t:p(),ph:p()*TAU,f:.6+2.4*p()});
  for(let i=0;i<420;i++){const u=p(),o=(p()+p()+p()-1.5)*.16;STARS.push({u,v:clamp(.4+WORLD.band*(u-.5)+o,0,1),s:Math.pow(p(),5)*.6,b:.2+.4*p(),t:p(),ph:0,f:1});}
}
// Night City, laid out once along a strip measured from the middle of downtown, so a wider window shows more of the same city.
// Three rows of towers stand on the horizon. Two rows of roofs lie below it, close under the window.
const CITY=[];
{
  const x2=(chance(.5)?1:-1)*rr(.5,.95),k2=rr(.3,.7);
  const prof=x=>Math.exp(-((x/.42)**2))+k2*Math.exp(-(((x-x2)/.26)**2));
  [{h0:.03,rise:.2,w0:.016,w1:.036,gap:.012},{h0:.026,rise:.1,w0:.02,w1:.046,gap:.006},{h0:.014,rise:.04,w0:.026,w1:.062,gap:.004},
    {h0:.035,rise:.04,w0:.04,w1:.09,gap:.012},{h0:.05,rise:.07,w0:.065,w1:.14,gap:.03}].forEach((rw,row)=>{
    let x=-3.6+rr(0,.05);
    while(x<3.6){
      const w=rr(rw.w0,rw.w1),p=prof(x+w/2);
      const b={row,x,w,h:row<3?rw.h0*rr(.5,1.3)+rw.rise*p*(row?R():.3+.7*R()):rw.h0+rw.rise*R(),win:wpick([[0,6],[1,2.2],[2,1.1],[3,1.3]]),lp:rr(.25,.8),
        set:null,spire:0,neon:null,roof:row<3?'':wpick([['flat',3],['gable',3],['tank',1.4],['shed',1.2]]),bp:rr(1.2,2.6),seed:u32()};
      if(row===0&&p>.22){
        if(chance(.5))b.set={f:rr(.4,.72),h:rr(.012,.05),a:pick([0,.5,1])};
        if(chance(.5))b.spire=rr(.012,.05);
        if(chance(.4))b.neon={type:'crown',c:pick(NEONS)};
      }else if(row>0&&chance(row<3?.2:.3))b.neon={type:'sign',c:pick(NEONS),u:rr(.15,.6),v:rr(.1,.5),len:rr(.3,.6)};
      CITY.push(b);x+=w+(chance(.5)?rr(0,rw.gap):0);
    }
  });
}

/* ---------- light ---------- */
// How bright the moon makes the night, from its phase.
const MB=Math.pow(WORLD.moon.f,.7);
const SKY={top:mix([7,15,42],[14,11,44],WORLD.hue),mid:mix([16,44,94],[34,34,100],WORLD.hue),low:mix([40,92,138],[80,76,148],WORLD.hue),hor:mix([112,152,176],[156,128,176],WORLD.hue),glow:mix([255,196,140],[255,160,176],WORLD.hue)};
for(const k of['top','mid','low'])SKY[k]=SKY[k].map(v=>v*(.86+.26*MB));
const HAZE=mix(SKY.low,SKY.hor,.45),MOONC=[178,200,246];
// Everything in the room is a flat colour times the light that reaches it. AMB is the night coming in at the window,
// LAMPC the lamp and TVC the television. Each of the last two is painted on a layer of its own.
const AMB=[.31,.37,.6].map(v=>v*(.78+.42*MB)),LAMPC=mix([1,.62,.32],[1,.78,.5],WORLD.lampHue),TVC=[.42,.56,.86];
const WALL=WORLD.wall,WOOD=WORLD.wood,SASH=mix(WORLD.wood,[150,120,96],.3),SILL=mix(WORLD.wood,[170,134,100],.4);
const SMK=mix([196,206,230],[214,216,226],MB);
const PHASE=WORLD.moon.f<.18?'thin crescent':WORLD.moon.f<.42?'crescent':WORLD.moon.f<.6?'half':WORLD.moon.f<.92?'gibbous':'full';

/* ---------- state ---------- */
let W=1,H=1,U=1,K=1,T=0;
let OP={x0:0,y0:0,x1:1,y1:1},yH=0,FW=1,SW=1,GB=1,panes=[],bars=[],sashes=[],MOON={x:0,y:0,r:1},LP={x:0,y:0},SRC=0,trackY=0,GAP=null,BRZ=0;
let pool=[],beacons=[],signs=[],twinkles=[],bulbs=[],glowS=[];
const stats={lit:1,drafts:0,events:0};
const log=s=>{stats.events++;N.log(s);};
const E={still:null,ember:null,flick:null,dim:null,breeze:null};
const ev=e=>e?smooth(0,e.up,e.age)*(1-smooth(e.dur-e.down,e.dur,e.age)):0;

/* ---------- the air ---------- */
// A grid of nx by ny cells. om is how fast the air turns at each cell, tm how warm it is and hz the haze of old smoke.
// Warm air rises, so the air turns wherever the warmth changes from side to side, and that turning is the whole flow:
// its stream function gives the speed everywhere, and the flow carries the turning, the warmth and the haze along with it.
// D is a draft across each row and V a slow lift of all the air in the room.
const BUOY=25,SOR=1.8,ITER=N.LOWQ?8:10,COOL=10,DAMP=26,SILLD=7,SILLH=46,VISC=.1,WARMV=.5,FOOTV=.3,CONF=.4,STRAT=.0009,HAZEL=13,SPONGE=8;
function makeAir(nx,ny){
  const n=nx*ny,om=new Float32Array(n),tm=new Float32Array(n),hz=new Float32Array(n),psi=new Float64Array(n),u=new Float32Array(n),v=new Float32Array(n),
    a=new Float32Array(n),b=new Float32Array(n),lo=new Float32Array(n),hi=new Float32Array(n),D=new Float32Array(ny+1);
  const A={nx,ny,om,tm,hz,u,v,D,V:0,S:0,step,vel,blob};
  // Carry f along the flow for dt into o. With mm, keep the least and most of the four cells each value came from.
  function carry(f,o,dt,mm){
    const xm=nx-1.001,ym=ny-1.001,V=A.V;
    for(let j=0,k=0;j<ny;j++){const d=D[j];for(let i=0;i<nx;i++,k++){
      let x=i-dt*(u[k]+d),y=j-dt*(v[k]+V);
      x=x<0?0:x>xm?xm:x;y=y<0?0:y>ym?ym:y;
      const i0=x|0,j0=y|0,fx=x-i0,fy=y-j0,q=i0+j0*nx,p00=f[q],p10=f[q+1],p01=f[q+nx],p11=f[q+nx+1];
      o[k]=(p00+(p10-p00)*fx)*(1-fy)+(p01+(p11-p01)*fx)*fy;
      if(mm){lo[k]=Math.min(p00,p10,p01,p11);hi[k]=Math.max(p00,p10,p01,p11);}
    }}
  }
  // A step forward, a step back, and half of what was lost on the way put back, so a curl keeps its edge.
  function carry2(f,dt){
    carry(f,a,dt,true);carry(a,b,-dt,false);
    for(let k=0;k<n;k++){const x=a[k]+.5*(f[k]-b[k]);f[k]=x<lo[k]?lo[k]:x>hi[k]?hi[k]:x;}
  }
  function step(dt){
    for(let j=1;j<ny-1;j++)for(let i=1,k=j*nx+1;i<nx-1;i++,k++)om[k]-=dt*BUOY*.5*(tm[k+1]-tm[k-1]);
    // The stream function, started from the last one. The top and bottom are open and the sides are walls.
    // Cells are done in two passes like the squares of a chessboard, so no cell waits on the one before it.
    const w=SOR*.25,w1=1-SOR;
    for(let it=0;it<ITER*2;it++)for(let j=0;j<ny;j++){
      const up=j>0?-nx:nx,dn=j<ny-1?nx:-nx;
      for(let i=1+((j+it)&1),k=j*nx+i;i<nx-1;i+=2,k+=2)psi[k]=w1*psi[k]+w*(psi[k-1]+psi[k+1]+psi[k+up]+psi[k+dn]+om[k]);
    }
    for(let j=0;j<ny;j++){
      const e=j>0&&j<ny-1;
      for(let i=1,k=j*nx+1;i<nx-1;i++,k++){u[k]=e?(psi[k+nx]-psi[k-nx])*.5:0;v[k]=-(psi[k+1]-psi[k-1])*.5;}
    }
    // A still room is a little warmer toward the ceiling, so air that climbs finds itself among warmer air and loses its lift,
    // and air that sinks gains some. That is what brings smoke to a stand and spreads it out in layers.
    if(A.S>0){const st=A.S*dt;for(let j=1;j<ny-1;j++)for(let i=1,k=j*nx+1;i<nx-1;i++,k++)tm[k]+=st*v[k];}
    carry2(om,dt);carry2(tm,dt);carry(hz,a,dt,false);hz.set(a);
    // Air is only a little sticky, but the column at its foot is far thinner than a cell, and a thin warm column is a smooth one.
    // So the air is stickier where it is warm and just above the sill, which keeps the foot of the column whole and leaves the curls above it alone.
    for(let j=1;j<ny-1;j++){const fv=VISC+FOOTV*(1-smooth(8,SILLH,ny-7-j));for(let i=1,k=j*nx+1;i<nx-1;i++,k++){const c=(fv+(tm[k]>0?WARMV*tm[k]:0))*dt;a[k]=om[k]+c*(om[k-1]+om[k+1]+om[k-nx]+om[k+nx]-4*om[k]);b[k]=tm[k]+c*(tm[k-1]+tm[k+1]+tm[k-nx]+tm[k+nx]-4*tm[k]);}}
    for(let j=1;j<ny-1;j++)for(let i=1,k=j*nx+1;i<nx-1;i++,k++){om[k]=a[k];tm[k]=b[k];}
    // Carrying a curl across the grid smears it, and a smeared curl stops rolling the smoke. So the turning is drawn back toward
    // where it is strongest: each cell hands some of its turning to the neighbour further up the slope, and none is made or lost.
    // It eases off as a curl nears the size of a cell, so a curl is kept and not wound up tighter than the grid can hold.
    for(let j=1;j<ny-1;j++){const cf=CONF*dt*smooth(8,SILLH,ny-7-j);for(let i=1,k=j*nx+1;i<nx-1;i++,k++){
      const ex=Math.abs(om[k+1])-Math.abs(om[k-1]),ey=Math.abs(om[k+nx])-Math.abs(om[k-nx]),g2=ex*ex+ey*ey,w2=om[k]*om[k],
        q=cf*(tm[k]>.4?0:tm[k]>0?1-2.5*tm[k]:1)/(Math.sqrt(g2)+.06)*w2/(w2+.5*g2+1e-6);
      lo[k]=ex*q;hi[k]=ey*q;a[k]=0;
    }}
    for(let j=2;j<ny-2;j++)for(let i=2,k=j*nx+2;i<nx-2;i++,k++){
      let c=.5*(lo[k]+lo[k+1]),fl=c*(c>0?om[k]:om[k+1]);a[k]-=fl;a[k+1]+=fl;
      c=.5*(hi[k]+hi[k+nx]);fl=c*(c>0?om[k]:om[k+nx]);a[k]-=fl;a[k+nx]+=fl;
    }
    for(let j=2;j<ny-1;j++)for(let i=2,k=j*nx+2;i<nx-1;i++,k++)om[k]+=a[k];
    // Warmth and turning die away in time, and at the edges, where the air leaves.
    // The sill drags on the air just above it, so the turning dies soonest down there and the foot of the column stands in calm air.
    const kc=Math.exp(-dt/COOL),kh=Math.exp(-dt/HAZEL);
    for(let j=0,k=0;j<ny;j++){
      const s=j<SPONGE?j/SPONGE:j>ny-3?0:1,ko=Math.exp(-dt/lerp(SILLD,DAMP,smooth(0,SILLH,ny-7-j)));
      for(let i=0;i<nx;i++,k++){
        const e=(i<2||i>nx-3)?0:s;
        let x=om[k]*ko*e;om[k]=x>1e-9||x<-1e-9?x:0;x=tm[k]*kc*e;tm[k]=x>1e-9||x<-1e-9?x:0;x=hz[k]*kh*(e>0?.5+.5*e:0);hz[k]=x>1e-9?x:0;
      }
    }
  }
  // The flow at a point, into o.
  function vel(x,y,o){
    x=x<0?0:x>nx-1.001?nx-1.001:x;y=y<0?0:y>ny-1.001?ny-1.001:y;
    const i0=x|0,j0=y|0,gx=x-i0,gy=y-j0,q=i0+j0*nx,w00=(1-gx)*(1-gy),w10=gx*(1-gy),w01=(1-gx)*gy,w11=gx*gy;
    o.u=u[q]*w00+u[q+1]*w10+u[q+nx]*w01+u[q+nx+1]*w11+D[j0]+(D[j0+1]-D[j0])*gy;
    o.v=v[q]*w00+v[q+1]*w10+v[q+nx]*w01+v[q+nx+1]*w11+A.V;
  }
  // Add g to a field in a soft round patch. With hold, raise the field toward g there instead.
  function blob(f,x,y,r,g,hold){
    const i0=Math.max(1,Math.floor(x-r*2.5)),i1=Math.min(nx-2,Math.ceil(x+r*2.5)),j0=Math.max(1,Math.floor(y-r*2.5)),j1=Math.min(ny-2,Math.ceil(y+r*2.5));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const w=Math.exp(-((i-x)*(i-x)+(j-y)*(j-y))/(r*r)),k=i+j*nx;if(hold){const t=g*w;if(t>f[k])f[k]+=(t-f[k])*hold;}else f[k]+=g*w;}
  }
  return A;
}

/* ---------- the smoke ---------- */
// The smoke is KT threads that leave the ember side by side, as if round the rim of a thin tube seen from the side.
// A ring is one point on every thread, all let go at the same moment. Each thread reads the air a little to one side of where it is,
// by an amount that grows as it ages, so the threads stay together in smooth air and part into a sheet where the air is turning.
const KT=N.LOWQ?8:12,CAP=N.LOWQ?620:1500,LIFE=22,RATE=14,SD=1/60,SPREAD=.15,FOOT=.3,MAXL=3,MINL=.45;
const OX=new Float32Array(KT),OY=new Float32Array(KT);
// The threads are not evenly spaced round the ring and do not carry equal smoke, or the sheet would show as so many even wires.
const TW=new Float32Array(KT);
for(let i=0;i<KT;i++){const t=(i+.5+.7*(hash(i,911)-.5))/KT*TAU;OX[i]=Math.cos(t)*.8;OY[i]=Math.sin(t)*.8;TW[i]=.4+.6*hash(i,577);}
let RS=2,RW=1,RH=1,DN=null,MF=null,LF=null,IMG=null,BOX=[1,1,-1,-1];
let air=null,GH=8,GX=0,GY=0,SX=0,SY=0,rings=[],acc=0,emit=0,gap=true,drafts=[],hzI=null,simMs=0;
const XS=new Float32Array((CAP+4)*KT),YS=new Float32Array((CAP+4)*KT),FD=new Float32Array(CAP+4);
const o2={u:0,v:0},dbg={};
// The cigarette: how long it has burned, how long it has left, and the wait before the next one.
const SM={lit:true,age:0,left:rr(150,340),wait:0,flare:0,st:0};
function layoutAir(){
  // The air reaches past the edges of the picture, and is never narrower than the smoke needs to spread out in,
  // so in a narrow window the walls of the grid stay well away from the column.
  const cells=N.LOWQ?11000:26000,dh=H*1.2;let dw=W*1.24,gh=Math.sqrt(dw*dh/cells);
  for(let i=0;i<5;i++){dw=Math.max(W*1.24,150*gh);gh=Math.max(4.5,Math.sqrt(dw*dh/cells));}
  const nx=Math.ceil(dw/gh),ny=Math.ceil(dh/gh)+14,gx=(W-dw)/2,gy=-.2*H;
  // Smoke that is already up keeps its place on the new grid, and the smoke that follows starts a thread of its own.
  gap=true;
  if(air)for(const r of rings){const p=r.p;for(let i=0;i<KT;i++){p[i*2]=(p[i*2]*GH+GX-gx)/gh;p[i*2+1]=(p[i*2+1]*GH+GY-gy)/gh;}}
  air=makeAir(nx,ny);GH=gh;GX=gx;GY=gy;SX=(SRC-gx)/gh;SY=ny-7;
  // The haze is drawn a pixel to a cell, and the browser stretches it over the air.
  cvH.width=nx;cvH.height=ny;cvH.style.left=(gx-gh/2)+'px';cvH.style.top=(gy-gh/2)+'px';cvH.style.width=nx*gh+'px';cvH.style.height=ny*gh+'px';
  hzI=hzx.createImageData(nx,ny);
  // The smoke is worked out in a picture of its own, RS screen pixels to one of its pixels. DN is how much smoke lies over each of them.
  // MF is how strongly smoke there throws the moon's light on toward us, and LF how much of the lamp reaches it.
  RS=Math.max(N.LOWQ?2.2:1.5,Math.sqrt(W*H/(N.LOWQ?1e5:3e5)));RW=Math.ceil(W/RS)+2;RH=Math.ceil(H/RS)+2;
  cvS.width=RW;cvS.height=RH;cvS.style.width=RW*RS+'px';cvS.style.height=RH*RS+'px';
  DN=new Float32Array(RW*RH);MF=new Float32Array(RW*RH);LF=new Float32Array(RW*RH);IMG=sm.createImageData(RW,RH);BOX=[RW,RH,-1,-1];
  // Smoke sends most of the light that strikes it onward the way it was going, so it is brightest in front of the moon.
  const F=.9*U,fg=.72,f1=(1-fg)*(1-fg),f2=1+fg*fg;
  for(let y=0,k=0;y<RH;y++)for(let x=0;x<RW;x++,k++){
    const X=(x+.5)*RS,Y=(y+.5)*RS,dm=(X-MOON.x)*(X-MOON.x)+(Y-MOON.y)*(Y-MOON.y),c=F/Math.sqrt(F*F+dm),dl=Math.sqrt((X-LP.x)*(X-LP.x)+(Y-LP.y)*(Y-LP.y))/(1.25*U);
    MF[k]=Math.pow(f1/(f2-2*fg*c),1.5);LF[k]=dl<1?Math.pow(1-dl,1.5):0;
  }
}
function airStep(dt){
  const ph=WORLD.ph,nx=air.nx,ny=air.ny;
  // How restless the air is. It drifts over minutes, and now and then it goes quite still.
  const rest=(.2+1.4*noise(T/23+ph[0]))*(1-.94*ev(E.still));
  const jx=.38*rest*((noise(T*3.1+ph[1])-.5)*2+(noise(T*8.3+ph[2])-.5));
  // How hard the ember burns: it takes a moment to catch, wanders while it burns, flares now and then and dies down at the end.
  const st=SM.lit?smooth(0,2.5,SM.age)*smooth(0,6,SM.left)*(.55+.55*noise(T/9+ph[3])+.6*ev(E.ember)):0;
  SM.st=st;
  if(st>.02)air.blob(air.tm,SX+jx,SY,2,.62+.4*st,.5);
  // Drafts: a slow wander of the whole room, and the ones that come in at the window, each across its own band of heights.
  const base=(noise(T/19+ph[4])-.5)*2.2*(1-.9*ev(E.still));
  // A breeze through the open window: it swells, wavers and dies away, and it is weaker close above the sill.
  const bz=E.breeze?E.breeze.amp*ev(E.breeze)*(.7+.6*noise(T*.7+ph[2])):0;BRZ=bz;
  for(let j=0;j<=ny;j++){let d=base*(.45+.55*noise(j/ny*2.2+T/41+ph[6]));if(bz)d+=bz*(.3+.7*smooth(0,40,ny-7-j))*(.8+.4*noise(j/ny*3+T/5+ph[6]));for(const f of drafts){const q=(j-f.yc)/f.wd;d+=f.amp*ev(f)*Math.exp(-q*q);}air.D[j]=d;}
  air.V=-(1.6+2.2*noise(T/31+ph[5]));
  // How much warmer the room is toward the ceiling drifts too, so in some minutes the smoke climbs out of sight and in others it hangs.
  air.S=STRAT*(.25+1.5*noise(T/43+ph[7]));
  air.step(dt);
  // Carry the threads, half a step and then the whole one.
  const n=rings.length;
  for(let j=0;j<n;j++){
    const g=rings[j],p=g.p,k=FOOT+SPREAD*g.a;
    for(let i=0;i<KT;i++){
      const x=p[i*2],y=p[i*2+1],ox=OX[i]*k,oy=OY[i]*k;
      air.vel(x+ox,y+oy,o2);air.vel(x+o2.u*dt*.5+ox,y+o2.v*dt*.5+oy,o2);
      p[i*2]=x+o2.u*dt;p[i*2+1]=y+o2.v*dt;
    }
    g.a+=dt;
    // Old smoke leaves a haze in the air where it is.
    if(g.a>2.5){const w=2*g.r*g.w*smooth(2.5,9,g.a)*(1-smooth(LIFE*.7,LIFE,g.a))*dt;for(let i=0;i<KT;i+=2){const x=p[i*2],y=p[i*2+1];if(x>1&&y>1&&x<nx-2&&y<ny-2)air.hz[(x+.5|0)+(y+.5|0)*nx]+=w;}}
  }
  // Let go of a new ring.
  emit+=dt*RATE;
  if(emit>=1){
    emit-=1;
    if(st>.03){const p=new Float32Array(KT*2);for(let i=0;i<KT;i++){p[i*2]=SX+jx-OX[i]*FOOT;p[i*2+1]=SY-1-OY[i]*FOOT;}rings.push({p,a:0,r:st,w:1,cut:gap});gap=false;}else gap=true;
  }
  // Where a thread has been pulled long between two rings, put a ring between them. Where they have bunched up, take one out.
  for(let j=rings.length-2;j>=0;j--){
    const a=rings[j],b=rings[j+1];if(b.cut)continue;
    const A=a.p,B=b.p;let m=0;for(let i=0;i<KT*2;i+=2){const d=Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1]);if(d>m)m=d;}
    if(m>MAXL&&rings.length<CAP){
      const Z=j>0&&!a.cut?rings[j-1].p:A,Y=j+2<rings.length&&!rings[j+2].cut?rings[j+2].p:B,p=new Float32Array(KT*2);
      for(let i=0;i<KT*2;i++)p[i]=(9*(A[i]+B[i])-Z[i]-Y[i])/16;
      const w=(a.w+b.w)/3;a.w-=w/2;b.w-=w/2;
      rings.splice(j+1,0,{p,a:(a.a+b.a)/2,r:(a.r+b.r)/2,w,cut:false});
    }else if(m<MINL&&j>0&&!a.cut&&a.a>1){
      const Z=rings[j-1].p;let m2=0;for(let i=0;i<KT*2;i+=2){const d=Math.abs(A[i]-Z[i])+Math.abs(A[i+1]-Z[i+1]);if(d>m2)m2=d;}
      if(m2<MINL){rings[j-1].w+=a.w/2;b.w+=a.w/2;rings.splice(j,1);}
    }
  }
  while(rings.length&&(rings[0].a>LIFE||rings.length>CAP-4)){rings.shift();if(rings.length)rings[0].cut=true;}
}
// Draw the smoke. It is not drawn with lines and fills: every piece of it is laid into DN as so much smoke over so many pixels,
// and then each pixel is lit. The same smoke over less of the picture is thicker, so an edge where a sheet turns back on itself
// comes out bright and a sheet seen flat is a faint veil, with no rule saying so.
function drawSmoke(){
  const nx=air.nx,ny=air.ny,n=rings.length,lamp=LEV.lamp,lc0=255*LAMPC[0],lc1=255*LAMPC[1]*1.08,lc2=255*LAMPC[2]*1.25;
  // The haze, in the colour of the room's light.
  {const d=hzI.data,hz=air.hz,w=.22*lamp,r=SMK[0]*.84*(1-w)+lc0*w,g=SMK[1]*.84*(1-w)+lc1*w,b=SMK[2]*.84*(1-w)+lc2*w;
    for(let k=0,m=nx*ny,q=0;k<m;k++,q+=4){const h=hz[k];d[q]=r;d[q+1]=g;d[q+2]=b;d[q+3]=h>.004?80*(1-Math.exp(-h*.9)):0;}
    hzx.putImageData(hzI,0,0);}
  // Where everything is in the smoke's picture, and the part of it that holds any smoke.
  const a=GH/RS,ox=GX/RS,oy=GY/RS;let x0=RW,y0=RH,x1=-1,y1=-1;
  if(n>1){
    // A ring fades with age and near the top of the air. The oldest fade out first when there are too many.
    const tail=n>CAP-90?50:0;
    for(let j=0;j<n;j++){
      const r=rings[j],p=r.p;let f=r.r*r.w*(1-smooth(LIFE*.5,LIFE,r.a))*smooth(2,12,p[1]);if(j<tail)f*=j/tail;FD[j]=f;
      for(let i=0,k=j*KT;i<KT;i++,k++){const x=p[i*2]*a+ox,y=p[i*2+1]*a+oy;XS[k]=x;YS[k]=y;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
    }
    const xm=RW-1,ym=RH-1,SH=.48/KT*a*a,LN=.41/KT*a*a;
    for(let i=0;i<KT;i++){
      const i2=(i+1)%KT,ts=SH*.5*(TW[i]+TW[i2]),tl=LN*TW[i];
      for(let j=0;j<n-1;j++){
        if(rings[j+1].cut)continue;
        const M=FD[j]+FD[j+1];if(M<.004)continue;
        const A=j*KT+i,B=j*KT+i2,ax=XS[A],ay=YS[A],bx=XS[B],by=YS[B],cx=XS[A+KT],cy=YS[A+KT],dx=XS[B+KT],dy=YS[B+KT];
        if((ax<0&&bx<0&&cx<0&&dx<0)||(ay<0&&by<0&&cy<0&&dy<0)||(ax>xm&&bx>xm&&cx>xm&&dx>xm)||(ay>ym&&by>ym&&cy>ym&&dy>ym))continue;
        // The sheet between this thread and the next, as a spread of small drops that add up to the smoke it holds.
        const lu=Math.max(Math.abs(cx-ax)+Math.abs(cy-ay),Math.abs(dx-bx)+Math.abs(dy-by)),lv=Math.max(Math.abs(bx-ax)+Math.abs(by-ay),Math.abs(dx-cx)+Math.abs(dy-cy));
        const nu=lu<1?1:lu>14?14:Math.ceil(lu),nv=lv<1?1:lv>22?22:Math.ceil(lv),m=ts*M/(nu*nv);
        for(let u=0;u<nu;u++){
          const q=(u+.5)/nu,px=ax+(cx-ax)*q,py=ay+(cy-ay)*q,sx=(bx+(dx-bx)*q-px)/nv,sy=(by+(dy-by)*q-py)/nv;
          for(let v=0,x=px+sx*.5,y=py+sy*.5;v<nv;v++,x+=sx,y+=sy){
            if(x<0||y<0||x>=xm||y>=ym)continue;
            const ix=x|0,iy=y|0,gx=x-ix,gy=y-iy,k=ix+iy*RW,m0=m*(1-gy),m1=m*gy;DN[k]+=m0*(1-gx);DN[k+1]+=m0*gx;DN[k+RW]+=m1*(1-gx);DN[k+RW+1]+=m1*gx;
          }
        }
        // And the thread itself, which is what shows as the fine lines along a sheet.
        const nl=lu<1?1:lu>14?14:Math.ceil(lu),ml=tl*M/nl,sx=(cx-ax)/nl,sy=(cy-ay)/nl;
        for(let v=0,x=ax+sx*.5,y=ay+sy*.5;v<nl;v++,x+=sx,y+=sy){
          if(x<0||y<0||x>=xm||y>=ym)continue;
          const ix=x|0,iy=y|0,gx=x-ix,gy=y-iy,k=ix+iy*RW,m0=ml*(1-gy),m1=ml*gy;DN[k]+=m0*(1-gx);DN[k+1]+=m0*gx;DN[k+RW]+=m1*(1-gx);DN[k+RW+1]+=m1*gx;
        }
      }
    }
  }
  // Light each pixel that holds smoke, along with whatever held some last time.
  x0=Math.max(0,Math.floor(x0)-1);y0=Math.max(0,Math.floor(y0)-1);x1=Math.min(RW-1,Math.ceil(x1)+2);y1=Math.min(RH-1,Math.ceil(y1)+2);
  const ux0=Math.min(x0,BOX[0]),uy0=Math.min(y0,BOX[1]),ux1=Math.max(x1,BOX[2]),uy1=Math.max(y1,BOX[3]);BOX=[x0,y0,x1,y1];
  if(ux1<ux0||uy1<uy0)return;
  const d=IMG.data,ms=1.25*(.2+.8*MB),tv=WORLD.tv?.2*LEV.tv:0,fl=SM.flare>.01?SM.flare:0,fx0=SRC/RS,fy0=(H+.04*U)/RS,fr=RS/(.6*U),
    s0=SMK[0]*.8+150*tv,s1=SMK[1]*.8+190*tv,s2=SMK[2]*.8+255*tv,dir=WORLD.lampSide>0?-1:1,xa=dir>0?ux0:ux1,cnt=ux1-ux0+1;
  for(let y=uy0;y<=uy1;y++){
    // What the lamp sends along this row has come through the smoke between: T is how much of it is left.
    let T=1;
    for(let c=0,x=xa,k=y*RW+xa;c<cnt;c++,x+=dir,k+=dir){
      const dn=DN[k],q=k*4;
      if(dn<.003){if(dn>0)DN[k]=0;if(d[q+3])d[q+3]=0;continue;}
      DN[k]=0;
      const e=Math.exp(-dn),kl=lamp*LF[k]*(.3+.7*T),km=ms*MF[k];T*=e;
      let al=1-e,r=s0+lc0*kl+226*km,g=s1+lc1*kl+236*km,b=s2+lc2*kl+255*km;
      if(fl){const fd=1-Math.sqrt((x-fx0)*(x-fx0)+(y-fy0)*(y-fy0))*fr;if(fd>0){const w=fl*fd*1.2;r+=255*w;g+=180*w;b+=100*w;}}
      // Light past what a pixel can show goes into how solid the smoke looks instead.
      const mx=r>g?(r>b?r:b):(g>b?g:b);if(mx>255){const sc=255/mx;r*=sc;g*=sc;b*=sc;al=Math.min(1,al/sc);}
      d[q]=r;d[q+1]=g;d[q+2]=b;d[q+3]=al*255;
    }
  }
  sm.putImageData(IMG,0,0,ux0,uy0,ux1-ux0+1,uy1-uy0+1);
}
// The string lights, and the glow of a lighter below the sill. They hang behind the smoke.
let lit=false,flared=false;
function drawBulbs(){
  const fl=SM.flare>.01,on=bulbs.length>0||fl;if(!on&&!lit)return;lit=on;
  // Only the strip the lights hang in is wiped each frame, unless a lighter's glow is on the canvas too.
  const g=bl;g.setTransform(K,0,0,K,0,0);g.globalAlpha=1;g.clearRect(0,0,W,fl||flared?H:OP.y0+.1*U);flared=fl;
  if(SM.flare>.01){const gr=g.createRadialGradient(SRC,H+.05*U,0,SRC,H+.05*U,.42*U);gr.addColorStop(0,rgba([255,170,90],.5*SM.flare));gr.addColorStop(.4,rgba([255,150,80],.16*SM.flare));gr.addColorStop(1,'rgba(255,150,80,0)');g.fillStyle=gr;g.fillRect(0,0,W,H);}
  if(bulbs.length){
    const fa=WORLD.fairy,r=.02*U;
    // The lights and their wire sway when a breeze comes in, most in the middle of each swag.
    const sw=.0016*U*BRZ,wb=.0011*U*Math.min(1.5,Math.abs(BRZ));
    for(const b of bulbs){b.px=b.x+(sw+wb*Math.sin(T*2.3+b.ph))*b.sg;b.py=b.y+wb*.5*Math.sin(T*1.7+b.ph*1.7)*b.sg;}
    g.strokeStyle='rgba(8,10,20,.8)';g.lineWidth=Math.max(1,.0014*U);g.beginPath();bulbs.forEach((b,i)=>i?g.lineTo(b.px,b.py-.003*U):g.moveTo(b.px,b.py-.003*U));g.stroke();
    for(const b of bulbs){
      const a=LEV.fairy*(FMODE===0?.72+.28*Math.sin(T*fa.f+b.ph):FMODE===1?.35+.65*smooth(-.2,.6,Math.sin(T*fa.f*1.6-b.i*.55)):.5+.5*smooth(-.1,.3,Math.sin(T*fa.f*1.3+(b.i&1)*PI)));
      g.globalAlpha=a;g.fillStyle=b.c;g.beginPath();g.arc(b.px,b.py,.0026*U,0,TAU);g.fill();
      g.globalAlpha=a*.55;g.drawImage(glowS[b.k],b.px-r,b.py-r,r*2,r*2);
    }
    g.globalAlpha=1;
  }
}

/* ---------- painting: the sky ---------- */
const sprite=(c,n=48)=>{const s=layer(n,n),g=s.getContext('2d'),gr=g.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);gr.addColorStop(0,rgba(c,.9));gr.addColorStop(.25,rgba(c,.4));gr.addColorStop(.6,rgba(c,.1));gr.addColorStop(1,rgba(c,0));g.fillStyle=gr;g.fillRect(0,0,n,n);return s;};
function paintSky(){
  const g=ctx,p=stream(SEEDS.sky^0x51ed);g.setTransform(K,0,0,K,0,0);g.globalAlpha=1;
  const gr=g.createLinearGradient(0,OP.y0,0,yH);gr.addColorStop(0,rgb(SKY.top));gr.addColorStop(.48,rgb(SKY.mid));gr.addColorStop(.86,rgb(SKY.low));gr.addColorStop(1,rgb(SKY.hor));
  g.fillStyle=gr;g.fillRect(0,0,W,H);
  // The light of the city pools over downtown.
  const cx=lerp(OP.x0,OP.x1,WORLD.core);let rg=g.createRadialGradient(cx,yH,0,cx,yH,.62*U);
  rg.addColorStop(0,rgba(SKY.glow,.34));rg.addColorStop(.4,rgba(mix(SKY.glow,SKY.hor,.5),.14));rg.addColorStop(1,rgba(SKY.hor,0));g.fillStyle=rg;g.fillRect(0,0,W,yH+2);
  // The moon's glow is centred on its lit limb and falls away smoothly from there, with no edge at the rim of the disc.
  const m=MOON,mo=WORLD.moon,cp=2*mo.f-1,sp=Math.sqrt(Math.max(0,1-cp*cp)),a=(mo.wax?0:PI)+mo.tilt,ca=Math.cos(a),sa=Math.sin(a);
  const hx=m.x+ca*m.r*.5*(1-mo.f),hy=m.y+sa*m.r*.5*(1-mo.f),gk=.25+.75*MB;
  rg=g.createRadialGradient(hx,hy,0,hx,hy,m.r*8);rg.addColorStop(0,rgba(MOONC,.3*gk));rg.addColorStop(.12,rgba(MOONC,.17*gk));rg.addColorStop(.4,rgba(MOONC,.05*gk));rg.addColorStop(1,rgba(MOONC,0));
  g.fillStyle=rg;g.fillRect(hx-m.r*8,hy-m.r*8,m.r*16,m.r*16);
  // Stars fade toward the glow over the city and near a bright moon. The brightest are kept back to twinkle.
  twinkles=[];
  const sw=OP.x1-OP.x0,sh=yH-OP.y0,px=Math.max(1,U/1000);
  for(const s of STARS){
    const x=OP.x0+s.u*sw,y=OP.y0+s.v*sh,dm=Math.hypot(x-m.x,y-m.y);if(dm<m.r*1.15)continue;
    const al=s.b*(1-.9*smooth(.5,1,s.v))*(1-.75*MB*(1-smooth(m.r,m.r*7,dm)))*(1-.25*MB),r=(.45+1.25*s.s)*px;if(al<.03)continue;
    const c=s.t<.2?[255,226,196]:s.t<.45?[200,216,255]:[240,244,255];
    if(s.s>.42&&s.ph){twinkles.push({x,y,r,a:al,c:rgb(c),f:s.f,ph:s.ph,glint:s.s>.7});continue;}
    g.globalAlpha=al;g.fillStyle=rgb(c);
    if(r<1)g.fillRect(x-r,y-r,r*2,r*2);else{g.beginPath();g.arc(x,y,r,0,TAU);g.fill();}
  }
  g.globalAlpha=1;
  // The moon is worked out pixel by pixel as a lit sphere: a soft edge between day and night, faint seas,
  // and no pixels at all on its dark side, so only sky shows there.
  const Rp=Math.max(4,Math.round(m.r*K)),sz=Rp*2+4,mc=layer(sz,sz),c=mc.getContext('2d'),im=c.createImageData(sz,sz),d=im.data,o1=p()*50,o2=p()*50;
  for(let py=0;py<sz;py++)for(let qx=0;qx<sz;qx++){
    const x=(qx+.5-sz/2)/Rp,y=(py+.5-sz/2)/Rp,q=x*x+y*y;if(q>=1.03)continue;
    const z=Math.sqrt(Math.max(0,1-q)),i=(x*ca+y*sa)*sp+z*cp,al=smooth(-.02,.14,i)*(1-smooth(1-2.5/Rp,1,Math.sqrt(q)));if(al<=0)continue;
    const b=(.86+.14*smooth(0,.6,i))*(1-.2*smooth(.42,.68,vn(x*2.1+o1,y*2.1+o2))-.07*vn(x*6+o2,y*6+o1)),k=(py*sz+qx)*4;
    d[k]=250*b;d[k+1]=246*b;d[k+2]=228*b;d[k+3]=255*al;
  }
  c.putImageData(im,0,0);g.drawImage(mc,m.x-sz/(2*K),m.y-sz/(2*K),sz/K,sz/K);
}

/* ---------- painting: the city ---------- */
const HZK=[.8,.62,.45,.26,.1],BASE=[0,.008,.016,.075,.19];
function paintCity(){
  const g=ctx,cx=lerp(OP.x0,OP.x1,WORLD.core),bot=OP.y1+6;
  pool=[];beacons=[];signs=[];trackY=yH+.05*U;
  const halo=sprite([255,206,130]);
  for(let row=0;row<5;row++){
    const hk=HZK[row],by=yH+BASE[row]*U,near=row>2;
    const body=mix(near?[20,24,46]:[26,36,74],HAZE,hk),cap=mix(body,SKY.low.map(v=>v*(.7+.5*MB)),near?.34:.16),foot=mix(body,mix(HAZE,SKY.glow,.25),near?.1:.4);
    // The elevated line runs between the two rows of roofs.
    if(row===4){
      const th=Math.max(1.5,.004*U);g.fillStyle=rgb(mix([18,22,44],HAZE,.3));g.fillRect(0,trackY,W,th);
      for(let x=cx-4*U;x<W;x+=.085*U)if(x>-10)g.fillRect(x,trackY,Math.max(1.5,.005*U),.2*U);
    }
    for(const b of CITY){
      if(b.row!==row)continue;
      const x=cx+b.x*U,w=b.w*U;if(x+w<OP.x0-.1*U||x>OP.x1+.1*U)continue;
      const p=stream(b.seed);let top=by-b.h*U;if(row===4)top=Math.max(top,trackY+.02*U);
      const gr=g.createLinearGradient(0,top,0,Math.min(bot,top+(near?.3:.26)*U));gr.addColorStop(0,rgb(cap));gr.addColorStop(.25,rgb(body));gr.addColorStop(1,rgb(foot));g.fillStyle=gr;
      let wx=x,ww=w;
      if(b.set){const sw=w*b.set.f,sx=x+(w-sw)*b.set.a,sh=b.set.h*U;g.fillRect(sx,top,sw,sh+1);g.fillRect(x,top+sh,w,bot-top-sh);}
      else if(b.roof==='gable'){g.beginPath();g.moveTo(x-.004*U,top+.022*U);g.lineTo(x+w/2,top);g.lineTo(x+w+.004*U,top+.022*U);g.lineTo(x+w,bot);g.lineTo(x,bot);g.closePath();g.fill();}
      else if(b.roof==='shed'){g.beginPath();g.moveTo(x-.003*U,top+.016*U);g.lineTo(x+w+.003*U,top);g.lineTo(x+w,bot);g.lineTo(x,bot);g.closePath();g.fill();}
      else g.fillRect(x,top,w,bot-top);
      // The moon lays a pale edge along the roofs close under the window, and lights the slope that faces it.
      if(near){
        if(b.roof==='gable'){const l=MOON.x<x+w/2;g.fillStyle=rgba(mix(SKY.low,MOONC,.4),.1+.16*MB);g.beginPath();g.moveTo(x+w/2,top);g.lineTo(l?x-.004*U:x+w+.004*U,top+.022*U);g.lineTo(x+w/2,top+.022*U);g.closePath();g.fill();}
        g.strokeStyle=rgba(mix(SKY.low,MOONC,.5),.3+.4*MB);g.lineWidth=Math.max(1,.0022*U);g.beginPath();
        if(b.roof==='gable'){g.moveTo(x-.004*U,top+.022*U);g.lineTo(x+w/2,top);g.lineTo(x+w+.004*U,top+.022*U);}
        else if(b.roof==='shed'){g.moveTo(x-.003*U,top+.016*U);g.lineTo(x+w+.003*U,top);}
        else{g.moveTo(x,top);g.lineTo(x+w,top);}
        g.stroke();
        g.fillStyle=rgb(mix(body,[8,10,24],.35));
        if(b.roof==='tank'){const tw=.018*U,tx=x+w*(.2+.5*p());g.fillRect(tx,top-.02*U,tw,.014*U);g.fillRect(tx+tw*.15,top-.008*U,tw*.1,.008*U);g.fillRect(tx+tw*.75,top-.008*U,tw*.1,.008*U);}
        else if(p()<.5){const ax=x+w*(.15+.7*p());g.fillRect(ax,top-.03*U*(.5+p()),Math.max(1,.0012*U),.05*U);}
        if(p()<.4){const qx=x+w*(.1+.6*p());g.fillRect(qx,top-.012*U,.012*U,.03*U);}
      }
      if(b.spire){g.fillStyle=rgb(cap);const sx=b.set?x+(w-w*b.set.f)*b.set.a+w*b.set.f/2:x+w/2;g.fillRect(sx-Math.max(.6,.0008*U),top-b.spire*U,Math.max(1.2,.0016*U),b.spire*U);if(p()<.7)beacons.push({x:sx,y:top-b.spire*U,p:b.bp,t:p()*2,on:false});}
      // Windows: a grid on each face, some lit. A few are kept back so they can go on and off.
      const cs=near?(row===3?.0085:.0125)*U:Math.max(1.4,(.0036+.0007*row)*U),gx=cs*(near?2.1:1.75),gy=cs*(near?2.5:2.1),t0=top+(b.roof==='gable'?.03*U:b.set?b.set.h*U+cs:cs*1.4);
      const nc=Math.floor((ww-cs*.8)/gx),nr=Math.min(near?5:60,Math.floor((bot-t0)/gy)),mx=wx+(ww-(nc-1)*gx-cs)/2,wc=WINS[b.win],wa=near?1:(1-hk*.5)*.9;
      for(let r=0;r<nr;r++)for(let q=0;q<nc;q++){
        const lit=p()<b.lp*(near?.36:.44),keep=p()<.07,ci=p()*3|0,al=wa*(.55+.45*p());if(!lit&&!keep)continue;
        const X=mx+q*gx,Y=t0+r*gy,hh=cs*(near?1.3:1.15);if(Y+hh>bot)continue;
        if(keep){pool.push({x:X,y:Y,w:cs,h:hh,c:rgba(wc[ci],al),on:lit});continue;}
        g.fillStyle=rgba(wc[ci],al);g.fillRect(X,Y,cs,hh);
        if(near){g.fillStyle=rgba(body,.7);g.fillRect(X+cs*.46,Y,cs*.08,hh);g.fillRect(X,Y+hh*.45,cs,hh*.07);g.globalAlpha=.3;g.drawImage(halo,X-cs*1.6,Y-cs*1.5,cs*4.2,cs*4.2);g.globalAlpha=1;}
      }
      if(b.neon&&b.neon.type==='crown'){g.fillStyle=rgba(b.neon.c,.85*(1-hk*.4));g.fillRect(x,top,w,Math.max(1,.0018*U));g.globalAlpha=.25;g.drawImage(sprite(b.neon.c,32),x-w*.3,top-w*.5,w*1.6,w);g.globalAlpha=1;}
      if(b.neon&&b.neon.type==='sign'){
        const sw2=w*b.neon.len*(near?.6:1),sh2=Math.max(2,sw2*.3),sx2=x+w*b.neon.u*(1-b.neon.len),sy2=top+(near?.02*U:0)+b.neon.v*.06*U;
        g.globalAlpha=.3;g.drawImage(sprite(b.neon.c,32),sx2-sw2*.5,sy2-sw2*.6,sw2*2,sh2+sw2*1.2);g.globalAlpha=1;
        g.fillStyle=rgba(b.neon.c,.85*(1-hk*.4));g.fillRect(sx2,sy2,sw2,sh2);g.fillStyle=rgba(mix(b.neon.c,[255,255,255],.6),.8*(1-hk*.4));g.fillRect(sx2+sw2*.1,sy2+sh2*.36,sw2*.8,sh2*.28);
        signs.push({x:sx2-1,y:sy2-1,w:sw2+2,h:sh2+2,c:rgb(body),t:0});
      }
    }
    // Trees between the nearest roofs, and wires from pole to pole.
    if(row===4){
      const p=stream(SEEDS.sky^0x77);
      for(let x=cx-4*U;x<W+.1*U;x+=(.1+.5*p())*U){
        const ty=by+(.0+.04*p())*U,n=3+(p()*4|0);if(x<-.1*U){for(let i=0;i<n*3;i++)p();continue;}
        for(let i=0;i<n;i++){const r=(.016+.02*p())*U,ox=(p()-.5)*.05*U,oy=-p()*.03*U;g.fillStyle=rgb(mix([14,34,40],HAZE,.08+.1*i/n));g.beginPath();g.arc(x+ox,ty+oy,r,0,TAU);g.fill();
          g.fillStyle=rgba(mix(SKY.low,MOONC,.3),.1+.14*MB);g.beginPath();g.arc(x+ox-r*.2,ty+oy-r*.3,r*.6,0,TAU);g.fill();}
      }
      g.strokeStyle=rgba([10,12,26],.75);g.lineWidth=Math.max(1,.0012*U);let lx=null,ly=0;
      for(let x=cx-4*U+.2*U;x<W+.4*U;x+=(.3+.25*p())*U){
        const py=yH+(.09+.05*p())*U;if(x>-.5*U){g.fillStyle=rgb([12,14,30]);g.fillRect(x,py,Math.max(1.5,.003*U),bot-py);g.fillRect(x-.012*U,py+.006*U,.027*U,Math.max(1,.002*U));
          if(lx!==null)for(let k=0;k<2;k++){g.beginPath();g.moveTo(lx,ly+k*.008*U);g.quadraticCurveTo((lx+x)/2,(ly+py)/2+(.03+k*.01)*U,x,py+k*.008*U);g.stroke();}}
        lx=x;ly=py;
      }
    }
    // Mist at the foot of each row sets it apart from the next.
    if(row<4){const y0=by-.01*U,y1=by+(near?.07:.02)*U,mg=g.createLinearGradient(0,y0,0,y1);mg.addColorStop(0,rgba(HAZE,0));mg.addColorStop(1,rgba(mix(HAZE,SKY.glow,.2),near?.3:.42));g.fillStyle=mg;g.fillRect(0,y0,W,y1-y0);if(!near){g.fillStyle=rgba(mix(HAZE,SKY.glow,.2),.42);g.fillRect(0,y1,W,bot-y1);}}
  }
}

/* ---------- painting: the room ---------- */
// The room is painted once for each light. mode 0 is the night coming in at the window, 1 the lamp and 2 the television.
// A surface takes ka of the night and kr of the lights in the room. The painting draws the same numbers in every mode.
function paintRoom(g,mode){
  const p=stream(SEEDS.room),Lc=mode===1?LAMPC:mode===2?TVC:AMB;
  const tone=(alb,ka,kr)=>{const k=mode?kr:ka;return rgb([alb[0]*Lc[0]*k,alb[1]*Lc[1]*k,alb[2]*Lc[2]*k]);};
  const rim=rgba(MOONC,.22+.34*MB),rw=Math.max(1,.0026*U);
  g.setTransform(K,0,0,K,0,0);g.globalCompositeOperation='source-over';g.globalAlpha=1;g.clearRect(0,0,W,H);
  const ow=OP.x1-OP.x0,oh=OP.y1-OP.y0;
  // The window stands at the back of a recess in a thick wall, and we sit at it. Everything in the recess runs toward one point on the horizon:
  // at(x,y,k) is a point of the window's own plane brought k times nearer to us.
  const B={x0:OP.x0-FW,x1:OP.x1+FW,y0:OP.y0-FW,y1:OP.y1},vx=W/2,vy=yH,kmax=(H-vy)/(B.y1-vy);
  const at=(x,y,k)=>[vx+(x-vx)*k,vy+(y-vy)*k];
  const face=(ax,ay,bx,by)=>{const c=at(bx,by,9),d=at(ax,ay,9);g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.lineTo(c[0],c[1]);g.lineTo(d[0],d[1]);g.closePath();};
  const poly=q=>{g.moveTo(q[0][0],q[0][1]);for(let i=1;i<q.length;i++)g.lineTo(q[i][0],q[i][1]);g.closePath();};
  // The sides of the recess, with the marks of a broad brush. The side nearer the lamp is turned away from it, and the top gets the least light.
  g.fillStyle=tone(WALL,.52,1);g.fillRect(0,0,W,H);
  for(let i=0;i<340;i++){const x=p()*W,y=p()*H,w=(.03+.1*p())*U,h=(.004+.014*p())*U,d=p(),a=(p()-.5)*.5;g.globalAlpha=.05+.07*p();g.fillStyle=tone(WALL,d<.5?.36:.7,d<.5?.78:1.18);g.beginPath();g.ellipse(x,y,w,h,a,0,TAU);g.fill();}
  g.globalAlpha=1;
  if(mode===1){const x=WORLD.lampSide>0?B.x1:B.x0;g.fillStyle='rgba(0,0,0,.66)';face(x,B.y0,x,B.y1);g.fill();}
  g.fillStyle='rgba(0,0,0,.36)';face(B.x0,B.y0,B.x1,B.y0);g.fill();
  // The opening, and the glass in it: a faint tint and a slant of sheen. Where a sash has been slid aside there is none.
  if(mode){g.fillStyle='#000';g.fillRect(OP.x0,OP.y0,ow,oh);}
  else{
    g.globalCompositeOperation='destination-out';g.fillRect(OP.x0,OP.y0,ow,oh);g.globalCompositeOperation='source-over';
    const gg=g.createLinearGradient(0,OP.y0,0,OP.y1);gg.addColorStop(0,'rgba(16,30,70,.2)');gg.addColorStop(1,'rgba(10,16,40,.05)');g.fillStyle=gg;for(const q of panes)g.fillRect(q.x0,q.y0,q.x1-q.x0,q.y1-q.y0);
    g.save();g.beginPath();for(const q of panes)g.rect(q.x0,q.y0,q.x1-q.x0,q.y1-q.y0);g.clip();g.fillStyle='rgba(190,214,255,.035)';
    for(const q of panes){const w=q.x1-q.x0,h=q.y1-q.y0;for(let k=0;k<2;k++){const x=q.x0+w*(.18+.42*k),bw=w*(.1-.05*k);g.beginPath();g.moveTo(x+h*.3,q.y0);g.lineTo(x+h*.3+bw,q.y0);g.lineTo(x+bw-h*.2,q.y1);g.lineTo(x-h*.2,q.y1);g.closePath();g.fill();}}
    g.restore();
  }
  // The sashes and their glazing bars. The night catches both edges of every bar.
  const member=(x,y,w,h,alb,ka,kr)=>{g.fillStyle=tone(alb,ka,kr);g.fillRect(x,y,w,h);if(!mode){g.fillStyle=rim;if(w>h){g.fillRect(x,y,w,rw);g.fillRect(x,y+h-rw,w,rw);}else{g.fillRect(x,y,rw,h);g.fillRect(x+w-rw,y,rw,h);}}};
  for(const s of sashes){member(s.x0,s.y0,SW,s.y1-s.y0,SASH,.3,.92);member(s.x1-SW,s.y0,SW,s.y1-s.y0,SASH,.3,.92);member(s.x0,s.y0,s.x1-s.x0,SW,SASH,.26,.84);member(s.x0,s.y1-SW*1.25,s.x1-s.x0,SW*1.25,SASH,.34,.98);for(const b of s.bars)member(b.x,b.y,b.w,b.h,SASH,.28,.9);}
  // The track the sashes slide in shows where one has been slid aside.
  if(GAP){member(GAP.x0,OP.y0,GAP.x1-GAP.x0,SW*.3,SASH,.22,.7);member(GAP.x0,OP.y1-SW*.4,GAP.x1-GAP.x0,SW*.4,SASH,.3,.9);}
  // The casing round the opening.
  g.fillStyle=tone(WOOD,.34,1);g.fillRect(OP.x0-FW,OP.y0-FW,ow+FW*2,FW);g.fillRect(OP.x0-FW,OP.y0,FW,oh);g.fillRect(OP.x1,OP.y0,FW,oh);
  g.fillStyle=tone(WOOD,.2,.6);g.fillRect(OP.x0-FW,OP.y0-FW,ow+FW*2,rw);g.fillRect(OP.x0-FW,OP.y0-FW,rw,oh+FW);g.fillRect(OP.x1+FW-rw,OP.y0-FW,rw,oh+FW);
  if(!mode){g.fillStyle=rim;g.fillRect(OP.x0-rw,OP.y0,rw,oh);g.fillRect(OP.x1,OP.y0,rw,oh);g.fillRect(OP.x0,OP.y0-rw,ow,rw);}
  // The sill is the floor of the recess, and runs from the foot of the window to us. It is brightest by the glass, and the lamp reaches the near end.
  g.save();face(B.x1,B.y1,B.x0,B.y1);g.clip();
  const st=g.createLinearGradient(0,B.y1,0,H);st.addColorStop(0,tone(SILL,1.02,.84));st.addColorStop(.4,tone(SILL,.74,1.02));st.addColorStop(1,tone(SILL,.5,1.16));g.fillStyle=st;g.fillRect(0,B.y1,W,H-B.y1);
  // The grain of the board runs along it, finer toward the window.
  for(let i=0;i<110;i++){const k=1+(kmax-1)*p(),y=vy+(B.y1-vy)*k,x=p()*W,w=(.03+.09*p())*U*k,h=Math.max(.6,.0011*U*k),d=p();g.globalAlpha=.07+.1*p();g.fillStyle=tone(SILL,d<.6?.3:1.2,d<.6?.6:1.3);g.beginPath();g.ellipse(x,y,w,h,0,0,TAU);g.fill();}
  g.globalAlpha=1;
  const cs=g.createLinearGradient(0,B.y1,0,B.y1+.016*U);cs.addColorStop(0,'rgba(0,0,0,.55)');cs.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=cs;g.fillRect(0,B.y1,W,.016*U);
  // Where each thing stands: how near it is to us, and so how large.
  // A narrow window has room for fewer of them.
  const room=Math.max(2,Math.floor(ow/(.2*U))),kd=kmax-1;
  const things=WORLD.items.filter((it,i)=>it.kind==='cat'||i<room-1).map(it=>{const k=1.03+kd*(it.kind==='cat'?.04+.1*hash(it.seed,3):.1+.5*hash(it.seed,3)),s0=.115*U*(it.kind==='laptop'?1:it.s),sh=SHAPE[it.kind==='laptop'&&!it.open?'shut':it.kind];
    return{it,k,s0,x:OP.x0+SW+it.u*(ow-SW*2),y:vy+(B.y1-vy)*k,w:sh[0]*s0,h:sh[1]*s0};}).sort((a,b)=>a.k-b.k);
  // Each darkens the board it stands on, and the lamp throws its shadow along the sill, away from it and a little toward the glass.
  for(const o of things){
    const wk=o.w*o.k,e=Math.max(1.5,.3*wk);
    if(mode===1){const dx=-WORLD.lampSide*(wk+o.h*o.k*1.3),dy=-.12*o.h*o.k;g.fillStyle='rgba(0,0,0,.55)';g.beginPath();poly([[o.x,o.y-e*.7],[o.x+dx,o.y+dy-e*.5],[o.x+dx,o.y+dy+e*.5],[o.x,o.y+e*.7]]);g.fill();}
    g.fillStyle='rgba(0,0,0,.42)';g.beginPath();g.ellipse(o.x,o.y,wk*1.12,Math.max(1.5,.007*U*o.k),0,0,TAU);g.fill();
  }
  if(!mode){
    // The moon comes in through every pane and lies across the sill, cut by the shadows of the bars and of the things standing there.
    // A point t of the way down a ray from the moon has come t times the moon's height nearer to us, and that far across.
    const mx=MOON.x-vx,up=Math.max(.05*U,vy-MOON.y);
    const fall=(X,t,k0)=>{const k=1/Math.max(.14,1/k0-t);return[vx+(X-mx*t-vx)*k,vy+(B.y1-vy)*k];};
    for(const o of things){const X=vx+(o.x-vx)/o.k,t=o.h/up;g.beginPath();g.rect(-W,-H,W*3,H*3);poly([fall(X-o.w,0,o.k),fall(X+o.w,0,o.k),fall(X+o.w*.7,t,o.k),fall(X-o.w*.7,t,o.k)]);g.clip('evenodd');}
    g.beginPath();for(const q of GAP?[...panes,{x0:GAP.x0,x1:GAP.x1,y0:OP.y0+SW*.3,y1:OP.y1-SW*.4}]:panes){const ta=(B.y1-q.y1)/up,tb=Math.min((B.y1-q.y0)/up,.86);if(tb>ta)poly([fall(q.x0,ta,1),fall(q.x1,ta,1),fall(q.x1,tb,1),fall(q.x0,tb,1)]);}
    const ml=.1+.3*MB;g.globalCompositeOperation='lighter';g.fillStyle=rgb([SILL[0]*MOONC[0]/255*ml,SILL[1]*MOONC[1]/255*ml,SILL[2]*MOONC[2]/255*ml]);g.fill();g.globalCompositeOperation='source-over';
  }
  g.restore();
  // A curtain, tied back on the side away from the ashtray. Its hem rests on the sill.
  if(WORLD.curtain){
    const d=-WORLD.side,xe=d>0?OP.x1+FW*1.5:OP.x0-FW*1.5,yt=OP.y0-FW*1.2,ym=lerp(OP.y0,OP.y1,.58),yb=vy+(B.y1-vy)*1.13,nf=7;
    const xa=(k,y)=>{const t=k/nf,top=xe-d*t*.2*U,mid=xe-d*(.012+t*.045)*U,low=xe-d*t*.1*U;return y<ym?lerp(top,mid,smooth(0,1,(y-yt)/(ym-yt))):lerp(mid,low,smooth(0,1,(y-ym)/(yb-ym)));};
    const sh=g.createLinearGradient(0,yb-.004*U,0,yb+.02*U);sh.addColorStop(0,'rgba(0,0,0,.5)');sh.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=sh;g.fillRect(Math.min(xa(0,yb),xa(nf,yb)),yb-.004*U,Math.abs(xa(nf,yb)-xa(0,yb)),.024*U);
    for(let k=nf-1;k>=0;k--){
      const e=p(),hem=yb+(k&1?0:.005*U);g.fillStyle=tone(WORLD.cloth,(k&1?.5:.6)+.08*e,(k&1?.82:1)+.08*e);g.beginPath();
      for(let i=0;i<=24;i++){const y=lerp(yt,hem,i/24);g.lineTo(xa(k,Math.min(y,yb)),y);}for(let i=24;i>=0;i--){const y=lerp(yt,hem,i/24);g.lineTo(xa(k+1,Math.min(y,yb)),y);}
      g.closePath();g.fill();
    }
    g.fillStyle=tone(mix(WORLD.cloth,WOOD,.5),.5,.9);g.fillRect(Math.min(xa(0,ym),xa(nf,ym))-.004*U,ym-.008*U,Math.abs(xa(nf,ym)-xa(0,ym))+.008*U,.016*U);
  }
  // The things on the sill, far ones first.
  for(const o of things){
    const it=o.it,q=stream(it.seed);
    g.save();g.translate(o.x,o.y);if(it.flip)g.scale(-1,1);ITEM[it.kind](g,tone,q,o.s0*o.k,it,mode);g.restore();
  }
  // A light's layer fades with distance from the light, and the lamp shows faintly in the glass.
  if(mode){
    const c=mode===1?LP:{x:W*(.5-.25*WORLD.side),y:H+.35*U},rad=(mode===1?1.25:1.5)*U,fg=g.createRadialGradient(c.x,c.y,0,c.x,c.y,rad);
    fg.addColorStop(0,'#fff');fg.addColorStop(.22,'#b4b4b4');fg.addColorStop(.5,'#5a5a5a');fg.addColorStop(.8,'#222');fg.addColorStop(1,'#0c0c0c');
    g.globalCompositeOperation='multiply';g.fillStyle=fg;g.fillRect(0,0,W,H);g.globalCompositeOperation='source-over';
    if(mode===1){
      const rx=WORLD.lampSide>0?OP.x1-.15*ow:OP.x0+.15*ow,ry=lerp(OP.y0,OP.y1,.25+.4*WORLD.lampV),lc=[255*LAMPC[0],255*LAMPC[1],255*LAMPC[2]];
      g.save();g.beginPath();for(const q of panes)g.rect(q.x0,q.y0,q.x1-q.x0,q.y1-q.y0);g.clip();
      let rg=g.createRadialGradient(rx,ry,0,rx,ry,.2*U);rg.addColorStop(0,rgba(lc,.16));rg.addColorStop(.3,rgba(lc,.07));rg.addColorStop(1,rgba(lc,0));g.fillStyle=rg;g.fillRect(rx-.2*U,ry-.2*U,.4*U,.4*U);
      rg=g.createRadialGradient(rx,ry,0,rx,ry,.03*U);rg.addColorStop(0,rgba(lc,.3));rg.addColorStop(1,rgba(lc,0));g.fillStyle=rg;g.fillRect(rx-.03*U,ry-.03*U,.06*U,.06*U);
      g.restore();
    }
  }
}
// Each thing is drawn standing at the origin, s tall or so. q is its own stream.
const ITEM={
  mug(g,tone,q,s){
    const C=pick3(q,[[214,206,190],[120,150,190],[196,120,110]]);
    g.strokeStyle=tone(C,.4,.9);g.lineWidth=s*.07;g.beginPath();g.arc(s*.24,-s*.2,s*.12,-1.3,1.3);g.stroke();
    g.fillStyle=tone(C,.46,1);g.beginPath();g.moveTo(-s*.2,-s*.4);g.lineTo(s*.22,-s*.4);g.lineTo(s*.22,-s*.05);g.quadraticCurveTo(s*.22,0,s*.16,0);g.lineTo(-s*.14,0);g.quadraticCurveTo(-s*.2,0,-s*.2,-s*.05);g.closePath();g.fill();
    g.fillStyle=tone(C,.7,1.25);g.beginPath();g.ellipse(s*.01,-s*.4,s*.21,s*.05,0,0,TAU);g.fill();g.fillStyle=tone([70,46,34],.3,.7);g.beginPath();g.ellipse(s*.01,-s*.395,s*.17,s*.032,0,0,TAU);g.fill();
  },
  books(g,tone,q,s){
    let y=0;for(let i=2+(q()*3|0);i>0;i--){const w=s*(.75+.4*q()),h=s*(.12+.09*q()),x=-w/2+(q()-.5)*s*.14,C=pick3(q,[[150,70,60],[70,100,140],[190,160,90],[90,130,100],[120,90,130]]);
      g.fillStyle=tone(C,.4,1);g.fillRect(x,y-h,w,h);g.fillStyle=tone([226,216,196],.5,1.05);g.fillRect(x+w*.04,y-h*.8,w*.04,h*.6);g.fillStyle=tone(C,.6,1.2);g.fillRect(x,y-h,w,h*.14);y-=h;}
  },
  laptop(g,tone,q,s,it,mode){
    // Open and facing us, with its screen turned down low, or shut. The screen is a light of its own, so it is only in the night's layer.
    const B=[150,154,164],w=s*.84,wf=w*.94,d=s*.2,t=s*.03,quad=(x0,y0,x1,y1)=>{g.beginPath();g.moveTo(-x0,y0);g.lineTo(x0,y0);g.lineTo(x1,y1);g.lineTo(-x1,y1);g.closePath();g.fill();};
    if(!it.open){g.fillStyle=tone(B,.3,.72);g.fillRect(-w,-t*2,w*2,t*2);g.fillStyle=tone(B,.62,1.1);quad(w,-t*2,wf,-t*2-d);g.fillStyle=tone(B,.9,1.3);g.fillRect(-w,-t*2,w*2,Math.max(1,s*.008));return;}
    const top=-t-d-s*.98,ws=wf*.985,bz=s*.035;
    g.fillStyle=tone(B,.26,.66);g.fillRect(-w,-t,w*2,t);g.fillStyle=tone(B,.5,1.02);quad(w,-t,wf,-t-d);
    g.fillStyle=tone([44,46,56],.5,.86);quad(w*.86,-t-d*.3,wf*.9,-t-d*.9);g.fillStyle=tone([70,72,84],.5,.9);quad(w*.24,-t-d*.05,w*.238,-t-d*.24);
    g.fillStyle=tone([34,36,46],.5,.84);quad(wf,-t-d,ws,top);
    const x0=-ws+bz,x1=ws-bz,y0=top+bz,y1=-t-d-bz*1.6,n=7+(q()*4|0);
    if(mode){g.fillStyle='#000';g.fillRect(x0,y0,x1-x0,y1-y0);}
    else{const sg=g.createLinearGradient(0,y0,0,y1);sg.addColorStop(0,'rgb(30,40,66)');sg.addColorStop(1,'rgb(22,28,48)');g.fillStyle=sg;g.fillRect(x0,y0,x1-x0,y1-y0);}
    for(let i=0;i<n;i++){const y=lerp(y0,y1,(i+.8)/(n+1.2)),ind=(q()*3|0)*s*.07,l=(x1-x0)*(.16+.5*q()),am=q()<.22;if(!mode){g.fillStyle=am?'rgba(255,207,122,.5)':'rgba(150,184,236,.42)';g.fillRect(x0+s*.07+ind,y,l,Math.max(1,s*.022));}}
    if(!mode){g.fillStyle='rgba(120,150,220,.1)';quad(w,-t,wf,-t-d);}
  },
  diary(g,tone,q,s){
    // Shut, with a band round it and a pen left on top.
    const C=pick3(q,[[124,52,52],[52,74,108],[62,96,74],[156,114,62],[44,44,54]]),w=s*.36,d=s*.16,t=s*.07,sk=(q()-.5)*s*.16,wf=w*.94;
    g.fillStyle=tone([226,216,196],.4,.94);g.fillRect(-w,-t,w*2,t);g.fillStyle=tone(C,.32,.8);g.fillRect(-w,-t,w*2,t*.22);g.fillRect(-w,-t*.22,w*2,t*.22);
    g.fillStyle=tone(C,.58,1.1);g.beginPath();g.moveTo(-w,-t);g.lineTo(w,-t);g.lineTo(wf+sk,-t-d);g.lineTo(-wf+sk,-t-d);g.closePath();g.fill();
    g.fillStyle=tone(C,.3,.7);g.beginPath();g.moveTo(w*.66,-t);g.lineTo(w*.78,-t);g.lineTo(wf*.78+sk,-t-d);g.lineTo(wf*.66+sk,-t-d);g.closePath();g.fill();g.fillRect(w*.66,-t,w*.12,t);
    g.strokeStyle=tone(pick3(q,[[206,206,216],[200,160,70],[60,60,72]]),.7,1.2);g.lineWidth=Math.max(1.2,s*.032);g.lineCap='round';g.beginPath();g.moveTo(-w*.62+sk*.3,-t-d*.3);g.lineTo(w*.3+sk*.75,-t-d*.78);g.stroke();g.lineCap='butt';
  },
  pens(g,tone,q,s){
    // A cup of pens, pencils and a brush or two.
    const C=pick3(q,[[92,112,134],[192,182,162],[134,92,82]]);
    for(let i=4+(q()*3|0);i>0;i--){const a=(q()-.5)*.8,l=s*(.34+.3*q()),x=(q()-.5)*s*.2,P=pick3(q,[[222,182,84],[202,92,82],[92,132,192],[230,230,232],[64,64,74]]),ex=x+Math.sin(a)*l,ey=-s*.4-Math.cos(a)*l;
      g.strokeStyle=tone(P,.5,1.05);g.lineWidth=Math.max(1.2,s*.036);g.beginPath();g.moveTo(x,-s*.3);g.lineTo(ex,ey);g.stroke();g.fillStyle=tone(mix(P,[40,40,46],.5),.5,1);g.beginPath();g.arc(ex,ey,Math.max(1,s*.024),0,TAU);g.fill();}
    g.fillStyle=tone(C,.44,1);g.beginPath();g.moveTo(-s*.17,-s*.44);g.lineTo(s*.17,-s*.44);g.lineTo(s*.14,0);g.lineTo(-s*.14,0);g.closePath();g.fill();
    g.fillStyle=tone(C,.68,1.24);g.fillRect(-s*.17,-s*.44,s*.34,s*.04);
  },
  radio(g,tone,q,s){
    const C=pick3(q,[[150,96,70],[90,110,120],[170,150,120]]);
    g.strokeStyle=tone([150,150,160],.5,1);g.lineWidth=Math.max(1,s*.02);g.beginPath();g.moveTo(s*.3,-s*.5);g.lineTo(s*.52,-s*1.1);g.stroke();
    g.fillStyle=tone(C,.42,1);g.fillRect(-s*.45,-s*.52,s*.9,s*.52);g.fillStyle=tone(C,.25,.6);g.fillRect(-s*.38,-s*.44,s*.44,s*.36);
    g.fillStyle=tone([226,210,170],.6,1.1);g.beginPath();g.arc(s*.24,-s*.28,s*.11,0,TAU);g.fill();g.fillStyle=tone(C,.65,1.25);g.fillRect(-s*.45,-s*.52,s*.9,s*.04);
  },
  cat(g,tone,q,s,it){
    // Asleep in a loaf with its back to us, its tail curled along the sill.
    const C=it.c;
    g.strokeStyle=tone(C,.36,.86);g.lineWidth=s*.1;g.lineCap='round';g.beginPath();g.moveTo(-s*.62,-s*.07);g.bezierCurveTo(-s*.95,-s*.02,-s*1.12,-s*.06,-s*1.1,-s*.24);g.stroke();g.lineCap='butt';
    g.fillStyle=tone(C,.42,1);g.beginPath();g.moveTo(-s*.7,0);g.bezierCurveTo(-s*.94,-s*.3,-s*.56,-s*.66,-s*.04,-s*.64);g.bezierCurveTo(s*.5,-s*.62,s*.94,-s*.42,s*.8,0);g.closePath();g.fill();
    g.beginPath();g.arc(s*.56,-s*.46,s*.25,0,TAU);g.fill();
    g.beginPath();g.moveTo(s*.34,-s*.58);g.lineTo(s*.4,-s*.86);g.lineTo(s*.56,-s*.68);g.closePath();g.fill();g.beginPath();g.moveTo(s*.58,-s*.69);g.lineTo(s*.74,-s*.86);g.lineTo(s*.8,-s*.56);g.closePath();g.fill();
    // The night along its back, and the dark between its head and its shoulder.
    g.fillStyle=tone(C,.36,.9);g.beginPath();g.ellipse(s*.36,-s*.3,s*.05,s*.17,.5,0,TAU);g.fill();
    g.fillStyle=tone(C,.68,1.2);g.beginPath();g.ellipse(-s*.12,-s*.56,s*.4,s*.07,-.03,PI,TAU);g.fill();
  },
};
function pick3(q,a){return a[q()*a.length|0];}
// Half the width and the height of each thing, in units of its size, for the shadow it casts.
const SHAPE={laptop:[.84,1.2],shut:[.84,.08],mug:[.24,.4],books:[.5,.42],diary:[.38,.1],pens:[.17,.9],radio:[.46,.55],cat:[.8,.62]};

/* ---------- layout ---------- */
const ALL=[cv,cvF,cvR,cvL,cvT,cvB];
function layout(){
  W=Math.max(1,innerWidth);H=Math.max(1,innerHeight);U=Math.sqrt(W*H);
  // The canvases hold at most about 2.4 megapixels each: the painting is soft, and the smoke's threads are a pixel wide either way.
  K=Math.min(Math.min(N.LOWQ?1:2,devicePixelRatio||1),Math.sqrt((N.LOWQ?8e5:2.4e6)/(W*H)));
  for(const c of ALL){c.width=Math.max(1,Math.round(W*K));c.height=Math.max(1,Math.round(H*K));c.style.width=W+'px';c.style.height=H+'px';}
  cvT.style.display=WORLD.tv?'':'none';
  // The window: its opening, its sashes side by side, the bars across each, and the panes of glass between them.
  const mx=clamp(.085*W,.045*U,.11*U);
  OP={x0:mx,x1:W-mx,y0:.065*H,y1:(W/H<.8?.85:.865)*H};yH=lerp(OP.y0,OP.y1,.6);
  FW=.03*U;SW=.018*U;GB=.008*U;
  const ns=W/H>2.1?3:W/H>.95||WORLD.open?2:1,sw=(OP.x1-OP.x0)/ns;sashes=[];bars=[];panes=[];GAP=null;
  // On a night with the window open, the sash on the ashtray's side has been slid across in front of the one beside it,
  // and where it stood there is no glass. A breeze through the gap then carries the smoke across the view and not out of it.
  // That sash is the last in the list, so it is painted over the others.
  let oi=-1,od=0;
  if(WORLD.open){
    oi=WORLD.side<0?0:ns-1;const d=oi===0?1:-1;od=d*WORLD.open.amt*(sw-SW);
    GAP=d>0?{x0:OP.x0+oi*sw,x1:OP.x0+oi*sw+od}:{x0:OP.x0+(oi+1)*sw+od,x1:OP.x0+(oi+1)*sw};
  }
  const order=[];for(let i=0;i<ns;i++)if(i!==oi)order.push(i);if(oi>=0)order.push(oi);
  for(const i of order){
    const o=i===oi?od:0,s={x0:OP.x0+i*sw+o,x1:OP.x0+(i+1)*sw+o,y0:OP.y0,y1:OP.y1,bars:[]};sashes.push(s);
    const ix0=s.x0+SW,ix1=s.x1-SW,iy0=s.y0+SW,iy1=s.y1-SW*1.25,ys=[iy0,...WORLD.barH.map(f=>lerp(iy0,iy1,f)),iy1],xs=WORLD.barV||ns===1?[ix0,(ix0+ix1)/2,ix1]:[ix0,ix1];
    for(let k=1;k<ys.length-1;k++)s.bars.push({x:ix0,y:ys[k]-GB/2,w:ix1-ix0,h:GB});
    for(let k=1;k<xs.length-1;k++)s.bars.push({x:xs[k]-GB/2,y:iy0,w:GB,h:iy1-iy0});
    bars.push(...s.bars);
    for(let a=0;a<ys.length-1;a++)for(let b=0;b<xs.length-1;b++)panes.push({x0:xs[b]+(b?GB/2:0),x1:xs[b+1]-(b<xs.length-2?GB/2:0),y0:ys[a]+(a?GB/2:0),y1:ys[a+1]-(a<ys.length-2?GB/2:0)});
  }
  // The moon keeps to the sky above the towers, and moves clear of any bar it would sit behind.
  const mo=WORLD.moon,r=mo.r*U;let x=lerp(OP.x0+SW+r,OP.x1-SW-r,mo.u),y=lerp(OP.y0+SW+r,yH-.09*U-r,mo.v);
  for(const s of sashes){if(Math.abs(x-s.x0)<r+SW)x=s.x0+(x>s.x0?1:-1)*(r+SW+2);if(Math.abs(x-s.x1)<r+SW)x=s.x1+(x>s.x1?1:-1)*(r+SW+2);}
  for(const b of bars){const cx=b.x+b.w/2,cy=b.y+b.h/2;if(b.w>b.h){if(x>b.x-r&&x<b.x+b.w+r&&Math.abs(y-cy)<r+GB)y=cy+(y>cy?1:-1)*(r+GB+2);}else if(y>b.y-r&&y<b.y+b.h+r&&Math.abs(x-cx)<r+GB)x=cx+(x>cx?1:-1)*(r+GB+2);}
  MOON={x:clamp(x,OP.x0+SW+r,OP.x1-SW-r),y:clamp(y,OP.y0+SW+r,OP.y1),r};
  LP={x:WORLD.lampSide>0?W+.14*U:-.14*U,y:lerp(.2,.85,WORLD.lampV)*H};
  SRC=WORLD.side>0?W*(1-WORLD.srcU):W*WORLD.srcU;
  // The string lights hang in swags across the top of the window.
  bulbs=[];
  if(WORLD.fairy){
    const fa=WORLD.fairy,xa=OP.x0-FW*.5,xb=OP.x1+FW*.5,nsw=Math.max(1,Math.round((xb-xa)/(.3*U))),n=Math.max(4,Math.round((xb-xa)/(.036*U)));
    const cols=[[[255,214,140]],[[255,214,140],[255,150,170],[150,220,255],[170,255,190]],[[255,236,200],[150,200,255]]][fa.c];
    glowS=cols.map(c=>sprite(c));
    for(let i=0;i<=n;i++){const t=i/n,q=(t*nsw)%1;bulbs.push({x:lerp(xa,xb,t),y:OP.y0+.012*U+fa.sag*U*4*q*(1-q)+.003*U,i,k:i%cols.length,c:rgb(cols[i%cols.length]),ph:hash(i,91)*TAU,sg:.25+3*q*(1-q),px:0,py:0});}
  }
  paintSky();paintCity();
  paintRoom(cvR.getContext('2d'),0);paintRoom(cvL.getContext('2d'),1);if(WORLD.tv)paintRoom(cvT.getContext('2d'),2);
  layoutAir();
}

/* ---------- lights in the room ---------- */
// How bright each light is now. The lamp breathes a little, the television jumps from shot to shot.
const LEV={lamp:.8,tv:.5,fairy:1},SHOWN={lamp:-1,tv:-1};
let tvAim=.5,FMODE=0;
function lights(dt){
  let l=.72+.12*noise(T/7+WORLD.ph[7]);
  if(E.flick)l*=noise(T*23+WORLD.ph[1])<.45?.25+.5*noise(T*61):1;
  l*=1-.62*ev(E.dim);
  LEV.lamp+=(l-LEV.lamp)*Math.min(1,dt*18);
  if(WORLD.tv)LEV.tv+=(tvAim*(.85+.3*noise(T*5.3+WORLD.ph[2]))-LEV.tv)*Math.min(1,dt*9);
}

/* ---------- what happens ---------- */
const avs=[];let plane=null,meteor=null,train=null;
// Each kind of event has its own timer with exponentially distributed gaps: m is the average gap in seconds, f the average wait for the first.
const SCHED={window:{m:.8,f:.5},draft:{m:34,f:16},stir:{m:44,f:26},ember:{m:48,f:25},still:{m:130,f:70},av:{m:40,f:12},sign:{m:38,f:15},train:{m:80,f:28},plane:{m:120,f:45},meteor:{m:150,f:60},
  lamp:{m:95,f:50},tv:{m:5,f:2},fairy:{m:70,f:40},breeze:{m:24,f:7}};
const nextEv={};for(const k in SCHED)nextEv[k]=expo(SCHED[k].f);
function fire(k){
  switch(k){
    case'window':{if(pool.length){const w=pick(pool);w.on=!w.on;}break;}
    case'draft':{
      const d=chance(.5)?1:-1,f={age:0,dur:rr(5,13),up:rr(1,2.5),down:rr(2,4),amp:d*rr(2.5,7.5),yc:rr(.25,.8)*air.ny,wd:rr(.1,.3)*air.ny};drafts.push(f);stats.drafts++;
      log(pick(['A draft slips in at the window and the smoke leans','The air moves and the column bends','A breath of night air crosses the room']));break;
    }
    case'breeze':if(WORLD.open&&GAP&&!E.breeze){
      // It comes in at the gap, so it carries the smoke away from that side, or across the room if the smoke stands in front of the gap.
      const way=SRC<GAP.x0?-1:SRC>GAP.x1?1:SRC<W/2?1:-1;
      E.breeze={age:0,dur:rr(9,22),up:rr(2.5,5),down:rr(4,8),amp:way*rr(2.4,5.8)};stats.drafts++;
      log(pick(['A light breeze comes in at the open window and the smoke leans away','The night air stirs through the window','A breeze finds the open window and carries the smoke with it']));}break;
    case'stir':{
      // The air turns over: a pair of slow eddies set down near the column.
      const a=rr(0,TAU),r=rr(4,8),s=chance(.5)?1:-1,g=rr(1.2,3),x=SX+rr(-22,22),y=rr(.3,.75)*air.ny;
      air.blob(air.om,x+Math.cos(a)*r,y+Math.sin(a)*r,r,s*g);air.blob(air.om,x-Math.cos(a)*r,y-Math.sin(a)*r,r,-s*g);
      log(pick(['The air in the room turns over','Something stirs the air and the smoke curls round it','A slow eddy drifts through the smoke']));break;
    }
    case'ember':if(SM.lit&&SM.left>12){E.ember={age:0,dur:rr(3,7),up:.6,down:2.5};log(pick(['The ember flares and the smoke thickens','Ash drops and the cigarette burns brighter']));}break;
    case'still':E.still={age:0,dur:rr(16,38),up:6,down:8};log('The air goes still and the smoke stands straight');break;
    case'av':{const d=chance(.5)?1:-1;avs.push({x:d>0?OP.x0-10:OP.x1+10,y:lerp(OP.y0,yH,rr(.4,.96)),vx:d*rr(.03,.07)*U,ph:rr(0,TAU),c:rgb(pick(NEONS)),s:rr(.7,1.3)});log('A flying car threads between the towers');break;}
    case'sign':{if(signs.length){pick(signs).t=rr(.8,3);log('A neon sign stutters');}break;}
    case'train':{if(train)break;const d=chance(.5)?1:-1,n=ri(5,10);train={x:d>0?OP.x0-n*.021*U:OP.x1+2,vx:d*rr(.06,.1)*U,n};log('A train crosses on the elevated line');break;}
    case'plane':{if(plane)break;const d=chance(.5)?1:-1;plane={x:d>0?OP.x0-6:OP.x1+6,y:lerp(OP.y0,yH,rr(.06,.4)),vx:d*rr(.012,.022)*U,vy:rr(-.002,.002)*U};log('A plane blinks across the sky');break;}
    case'meteor':{const a=rr(.3,.9),sp=rr(.7,1.1)*U,d=chance(.5)?1:-1;meteor={x:lerp(OP.x0,OP.x1,rr(.1,.9)),y:lerp(OP.y0,yH,rr(.03,.35)),vx:d*Math.cos(a)*sp,vy:Math.sin(a)*sp,age:0,life:rr(.35,.7)};log('A shooting star falls over Night City');break;}
    case'lamp':if(chance(.6)){E.flick={age:0,dur:rr(.5,2.2),up:.1,down:.1};log('The lamp flickers');}else{E.dim={age:0,dur:rr(25,70),up:3,down:5};log('The lamp burns low for a while');}break;
    case'tv':tvAim=rr(.15,1);break;
    case'fairy':if(WORLD.fairy){FMODE=ri(0,2);log('The string lights change their rhythm');}break;
  }
}

/* ---------- the world, each step ---------- */
function update(dt){
  T+=dt;
  for(const k in SCHED){nextEv[k]-=dt;if(nextEv[k]<=0){nextEv[k]=expo(SCHED[k].m);fire(k);}}
  for(const k in E){const e=E[k];if(e){e.age+=dt;if(e.age>=e.dur){E[k]=null;if(k==='breeze')log(pick(['The breeze dies away and the smoke stands up again','The air settles and the smoke climbs straight once more']));}}}
  for(let i=drafts.length-1;i>=0;i--){drafts[i].age+=dt;if(drafts[i].age>=drafts[i].dur)drafts.splice(i,1);}
  // The cigarette burns down, and after a short wait another is lit.
  if(SM.lit){SM.age+=dt;SM.left-=dt;if(SM.left<=0){SM.lit=false;SM.wait=rr(5,11);log('The cigarette burns down and the last of its smoke climbs away');}}
  else{SM.wait-=dt;if(SM.wait<=0){SM.lit=true;SM.age=0;SM.left=rr(150,340);SM.flare=1;stats.lit++;log('A lighter flares just out of view and a fresh one is set in the ashtray');}}
  SM.flare=Math.max(0,SM.flare-dt/1.8);
  lights(dt);
  // The air runs in steps of its own length, whatever the frame rate.
  acc+=dt;let n=0;
  while(acc>=SD&&n<8){const t0=performance.now();airStep(SD);simMs+=(performance.now()-t0-simMs)*.05;acc-=SD;n++;}
  if(acc>SD)acc=0;
  for(const b of beacons){b.t-=dt;if(b.t<=0){b.on=!b.on;b.t=b.on?.3:b.p;}}
  for(const s of signs)if(s.t>0)s.t-=dt;
  for(let i=avs.length-1;i>=0;i--){const a=avs[i];a.x+=a.vx*dt;if(a.x<OP.x0-40||a.x>OP.x1+40)avs.splice(i,1);}
  if(train){train.x+=train.vx*dt;if(train.x<OP.x0-train.n*.022*U||train.x>OP.x1+10)train=null;}
  if(plane){plane.x+=plane.vx*dt;plane.y+=plane.vy*dt;if(plane.x<OP.x0-20||plane.x>OP.x1+20)plane=null;}
  if(meteor){meteor.age+=dt;meteor.x+=meteor.vx*dt;meteor.y+=meteor.vy*dt;if(meteor.age>meteor.life)meteor=null;}
}

/* ---------- drawing ---------- */
// What moves beyond the glass: stars that twinkle, windows going on and off, beacons, signs and whatever is passing.
function drawFar(){
  const g=fx;g.setTransform(K,0,0,K,0,0);g.clearRect(0,0,W,H);
  for(const s of twinkles){
    const a=s.a*(.35+.65*Math.abs(Math.sin(T*s.f+s.ph)));g.globalAlpha=a;g.fillStyle=s.c;g.beginPath();g.arc(s.x,s.y,s.r,0,TAU);g.fill();
    if(s.glint){g.globalAlpha=a*.35;const l=s.r*4.5,t=Math.max(.5,s.r*.3);g.fillRect(s.x-l,s.y-t/2,l*2,t);g.fillRect(s.x-t/2,s.y-l,t,l*2);}
  }
  g.globalAlpha=1;
  if(meteor){const m=meteor,k=1-m.age/m.life,d=Math.hypot(m.vx,m.vy),l=.09*U,gr=g.createLinearGradient(m.x,m.y,m.x-m.vx/d*l,m.y-m.vy/d*l);gr.addColorStop(0,rgba([255,250,230],.9*k));gr.addColorStop(1,'rgba(255,250,230,0)');g.strokeStyle=gr;g.lineWidth=Math.max(1,.002*U);g.beginPath();g.moveTo(m.x,m.y);g.lineTo(m.x-m.vx/d*l,m.y-m.vy/d*l);g.stroke();}
  if(plane){const b=plane,r=Math.max(1,.0014*U);g.fillStyle='rgb(226,232,255)';g.fillRect(b.x-r,b.y-r,r*2,r*2);if((T*1.1)%1<.12){g.fillStyle='rgb(255,90,70)';g.fillRect(b.x-r*1.6-(b.vx>0?r*3:-r*3),b.y-r*1.6,r*3.2,r*3.2);}}
  for(const w of pool)if(w.on){g.fillStyle=w.c;g.fillRect(w.x,w.y,w.w,w.h);}
  g.fillStyle='rgb(255,84,66)';for(const b of beacons)if(b.on)g.fillRect(b.x-1.1,b.y-1.1,2.2,2.2);
  for(const s of signs)if(s.t>0){const a=noise(T*19+s.x)<.5?.85:.1;g.globalAlpha=a;g.fillStyle=s.c;g.fillRect(s.x,s.y,s.w,s.h);}
  g.globalAlpha=1;
  for(const a of avs){const y=a.y+Math.sin(T*.5+a.ph)*.008*U,r=Math.max(1,.0017*U*a.s),l=.024*U*a.s;g.fillStyle=a.c;g.globalAlpha=.3;g.fillRect(a.vx>0?a.x-l:a.x,y-r*.4,l,r*.8);g.globalAlpha=1;g.fillRect(a.x-r,y-r,r*2,r*2);}
  if(train){
    const h=Math.max(2,.0075*U),cl=.019*U,y=trackY-h;
    for(let i=0;i<train.n;i++){const x=train.x+i*.021*U;g.fillStyle=rgb(mix([54,62,92],HAZE,.3));g.fillRect(x,y,cl,h);g.fillStyle='rgba(255,226,150,.92)';g.fillRect(x+cl*.1,y+h*.22,cl*.8,h*.4);}
  }
}
function draw(){
  if(!dbg.nofar)drawFar();if(!dbg.nosmoke){drawSmoke();drawBulbs();}
  if(Math.abs(LEV.lamp-SHOWN.lamp)>.004){SHOWN.lamp=LEV.lamp;cvL.style.opacity=LEV.lamp.toFixed(3);}
  if(WORLD.tv&&Math.abs(LEV.tv-SHOWN.tv)>.004){SHOWN.tv=LEV.tv;cvT.style.opacity=(LEV.tv*.8).toFixed(3);}
}

function rebuild(){layout();}
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(rebuild,150);});

/* ---------- start ---------- */
function state(){
  let hot=0;if(air)for(let k=0;k<air.tm.length;k++)if(air.tm[k]>hot)hot=air.tm[k];
  return{time:+T.toFixed(1),moon:{lit:+WORLD.moon.f.toFixed(2),phase:PHASE,waxing:WORLD.moon.wax},side:WORLD.side>0?'right':'left',
    cigarette:{lit:SM.lit,burn:+SM.st.toFixed(2),left:+SM.left.toFixed(0)},air:{nx:air.nx,ny:air.ny,cell:+GH.toFixed(2),lift:+(-air.V).toFixed(2),drafts:drafts.length,still:!!E.still,breeze:+BRZ.toFixed(2),hottest:+hot.toFixed(2),ms:+simMs.toFixed(2)},
    smoke:{rings:rings.length,threads:KT,points:rings.length*KT},room:{lamp:+LEV.lamp.toFixed(2),tv:WORLD.tv?+LEV.tv.toFixed(2):null,fairy:!!WORLD.fairy,curtain:WORLD.curtain,open:!!WORLD.open,items:WORLD.items.map(i=>i.kind)},
    far:{windows:pool.length,beacons:beacons.length,signs:signs.length,stars:twinkles.length,cars:avs.length,train:!!train,plane:!!plane},canvas:{W,H,scale:+K.toFixed(2)},stats:{...stats}};
}
// How long one frame takes to draw, in milliseconds, averaged over n frames.
function profile(n=60){const t0=performance.now();for(let i=0;i<n;i++)draw();return+((performance.now()-t0)/n).toFixed(2);}
layout();
// With reduced motion the scene is one still frame, so let the smoke climb before it is drawn.
if(N.RM)for(let i=0;i<420;i++){T+=1/30;if(SM.lit){SM.age+=1/30;SM.left-=1/30;}airStep(1/30);}
N.log(`A window over Night City under a ${PHASE} moon, and a cigarette burning in the ashtray just out of sight`);
N.stats(stats);
if(N.DEBUG)window.SS={WORLD,SM,LEV,dbg,pause(){N.paused=true;},resume(){N.paused=false;},run(s){for(let t=0;t<s;t+=1/30)update(1/30);},step(s){N.paused=true;for(let t=0;t<s;t+=1/60)update(Math.min(1/60,s-t));draw();},
  draw,fire,state,rebuild,profile,nextEv,get air(){return air;},get rings(){return rings;}};
N.run({update(dt){update(dt);N.stats(stats);},draw,step:1/30});
})();
