/* Night Drive: the view through a windscreen on the road to Night City, in pixel art.
   The city stays on the horizon and the road never ends. The land beside it is a function of how far we have come,
   so it is never stored and never comes round again, and the sky turns overhead faster than ours does.
   Every choice comes from the shared seeded generator in ../assets/js/nightcity.js, so no two drives are the same. */
(()=>{
'use strict';
const cv=document.getElementById('scene'),ctx=cv.getContext('2d');
const N=NightCity;
const{R,rr,ri,chance,expo,wpick,pick,noise,fbm}=N;
const QS=new URLSearchParams(location.search);

/* ---------- helpers ---------- */
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,k)=>a+(b-a)*k;
const smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v);};
// The land comes from a seeded hash of where it is, and painting from private streams,
// so neither a resize nor the frame rate ever moves the shared generator.
const SALT=Math.floor(R()*4294967296);
function hash(a,b,c){let h=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul((c|0)+SALT,2246822519);h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return(h>>>0)/4294967296;}
function n1(x,k){const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return lerp(hash(i,0,k),hash(i+1,0,k),u);}
function f1(x,k){return n1(x,k)*.5+n1(x*2.03+7.1,k+1)*.25+n1(x*4.1+3.3,k+2)*.15+n1(x*8.3+1.7,k+3)*.1;}
const stream=n=>{const g=N.sfc32(SALT,Math.imul(n+1,2654435761)>>>0,(n^0x9e3779b9)>>>0,(n*7919+1)>>>0);for(let i=0;i<12;i++)g();return g;};
const B4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
const cl=v=>v<0?0:v>255?255:v|0;
const pack=(r,g,b)=>(255<<24|cl(b)<<16|cl(g)<<8|cl(r))>>>0;
const mix3=(a,b,k)=>[lerp(a[0],b[0],k),lerp(a[1],b[1],k),lerp(a[2],b[2],k)];

/* ---------- the world, picked once ---------- */
const WORLD={
  // The wheel is on the right, so this country keeps to the left of the road.
  side:-1,
  hour:wpick([['night',5],['dusk',2.5],['dawn',2.5]]),
  twi:rr(.5,1),sunAz:(chance(.5)?1:-1)*rr(.15,1.3),
  // The sky turns round a pole whose height and direction depend on where on this earth the road runs.
  pole:{alt:rr(.25,1),az:rr(0,6.2832)},spin:rr(.0045,.0075),
  moon:chance(.65)?{ra:rr(0,6.2832),dec:rr(-.3,.5),phase:rr(.12,1),tilt:rr(-1.2,1.2)}:null,
  land:wpick([['flat',3],['hills',4],['peaks',3],['mesas',2]]),
  start:rr(2e4,6e5),cruise:rr(11.5,14.5),
  car:{glow:pick([[255,170,70],[90,230,255],[120,255,150],[255,90,110],[200,150,255]]),charm:pick(['tassel','beads','lantern','star','none']),unit:wpick([['map',3],['radio',3],['apps',3],['tape',2.5],['none',1.5]]),trim:pick([[26,26,34],[34,28,26],[22,28,32]]),knobs:ri(0,3),hazard:chance(.7),clock:chance(.55),items:[]},
  off:Array.from({length:12},()=>rr(0,3000)),
};
// A few things left on the dashboard, different in every car.
{const kinds=N.shuffle(['duck','plant','cup','bobble','cat','tapes','shades','tissues','toycar','globe']),slots=N.shuffle([-.41,-.33,-.25,-.17]);for(let i=wpick([[0,1],[1,3],[2,3.5],[3,2]]);i>0;i--)WORLD.car.items.push({kind:kinds[i],u:slots[i]+rr(-.02,.02),c:ri(0,5)});}
const radio={f:rr(88,107),to:0,seed:rr(0,99)};radio.to=radio.f;
if(N.DEBUG){
  if(['night','dusk','dawn'].includes(QS.get('hour')))WORLD.hour=QS.get('hour');
  if(['map','radio','apps','tape','none'].includes(QS.get('unit')))WORLD.car.unit=QS.get('unit');
  if(QS.has('items'))WORLD.car.items=QS.get('items').split(',').filter(Boolean).map((kind,i)=>({kind,u:[-.41,-.33,-.25,-.17][i%4],c:i}));
  if(QS.has('moon')){const p=parseFloat(QS.get('moon'));WORLD.moon=p>0?{ra:0,dec:.25,phase:clamp(p,.05,1),tilt:.4,pin:true}:null;}
}
const TW=WORLD.hour==='night'?0:WORLD.twi;
const SKYS={
  night:{zen:[4,6,18],mid:[8,12,38],low:[18,22,62],amb:[.19,.22,.36]},
  dusk:{zen:[8,10,34],mid:[30,22,74],low:[72,38,98],g1:[240,112,58],g2:[156,62,122],amb:[.46,.36,.46]},
  dawn:{zen:[8,16,46],mid:[26,46,98],low:[72,88,142],g1:[252,180,112],g2:[204,112,132],amb:[.38,.42,.56]},
};
const SK=SKYS[WORLD.hour];
// What unlit ground takes from the sky, and the colours of our own lamps and of the city's glow.
const AMB=mix3(SKYS.night.amb,SK.amb,TW).map(v=>v*(1+(WORLD.moon?WORLD.moon.phase*.45:0)));
const HEAD=[1.3,1.2,1],DOME=[150,84,112];
// The city: towers set out by direction, so any window shows the same skyline.
const CITY=[];
for(let i=0;i<86;i++){
  const az=clamp((R()+R()+R()-1.5)*.24,-.31,.31),core=Math.exp(-((az/.15)**2));
  CITY.push({az,w:rr(.005,.017),h:.006+(.012+.085*Math.pow(R(),2.4))*(.25+.75*core),layer:ri(0,2),lit:rr(.2,.6),
    hue:wpick([['warm',5],['white',3],['cyan',2],['pink',1.5]]),step:chance(.4)?rr(.3,.7):0,ant:chance(.3)?rr(.006,.02):0,
    sign:chance(.16)?pick([[255,70,190],[70,230,255],[255,190,60],[150,255,120]]):null,seed:ri(1,1e9)});
}
CITY.sort((a,b)=>a.layer-b.layer);
const WINC={warm:[255,204,120],white:[226,232,255],cyan:[96,228,255],pink:[255,96,200]};

/* ---------- the road ---------- */
// The road is two functions of the distance travelled: which way it points and how high it lies.
// Its direction wanders but always comes back toward the city.
const RW=3.6,SHO=1.3,CAMH=1.18;
// Hill country, and jungle a little, add bends and climbs of their own, eased in and out at each end of the stretch.
const HILLY={hills:1,jungle:.4};
function hilly(s){const c=Math.floor(s/ZLEN),k=HILLY[zone(c).name];if(!k)return 0;const u=s/ZLEN-c;return k*smooth(0,.16,u)*smooth(1,.84,u);}
const theta=s=>{const k=hilly(s);return .44*(f1(s/950,11)-.5)+.1*(n1(s/240,15)-.5)+(k?k*.62*(f1(s/270,13)-.5):0);};
const elev=s=>{const k=hilly(s);return 26*(f1(s/1250,21)-.5)+2*(n1(s/170,25)-.5)+(k?k*46*(f1(s/520,23)-.5):0);};
// The land changes every kilometre or two. A zone is a kind of country with its own ground on each side and its own things.
const ZLEN=1300,TS=5;
const BIOMES=['plain','forest','desert','coast','fields','town','works','jungle','hills','causeway','tunnel','cave'];
const BW=[4,4,3,3,3,4,2.5,3.5,3.5,2.8,1.8,1.4];
const GROUND={plain:[0,0],forest:[2,2],desert:[1,1],coast:[6,0],fields:[3,3],town:[4,4],works:[5,5],jungle:[7,7],hills:[0,0],causeway:[6,6],tunnel:[0,0],cave:[0,0]};
const zones=new Map();
const boreAt=s=>{const z=zone(Math.floor(s/ZLEN));return z.b1&&s>z.b0&&s<z.b1?z:null;};
function zone(c){
  let z=zones.get(c);if(z)return z;
  let r=hash(c,1,31)*BW.reduce((a,b)=>a+b,0),b=0;while(b<BW.length-1&&(r-=BW[b])>0)b++;
  let name=BIOMES[b];
  if(N.DEBUG&&BIOMES.includes(QS.get('land')))name=QS.get('land');
  const flip=hash(c,2,31)<.5,g=GROUND[name];
  z={c,name,gl:flip?g[1]:g[0],gr:flip?g[0]:g[1],ws:flip?1:-1,den:.5+hash(c,3,31),v:hash(c,4,31),w:hash(c,5,31),b0:0,b1:0};
  // A tunnel or a cave runs under part of its stretch, from b0 to b1.
  if(name==='tunnel'||name==='cave'){const a=.14+.2*z.v,len=name==='cave'?.16+.12*z.w:.3+.2*z.w;z.b0=Math.ceil((c+a)*ZLEN/TS)*TS;z.b1=Math.floor((c+a+len)*ZLEN/TS)*TS;}
  if(zones.size>40)zones.clear();
  zones.set(c,z);return z;
}

/* ---------- layout ---------- */
let S=2,W=0,H=0,f=400,U=1,cx=0,hy0=0,SW=0,SH=0,HZ0=0,PADX=0,yBot=0;
let PADY=20;
let img,fb,sky32,skyM,cab,cabLit,rowZ,rowD,rowX,T,TW_=0,TH=0;
let wins=[],beacons=[],neons=[],HAZE=[20,22,50],HORZ=[30,30,70];
function layout(){
  // A scene pixel is a whole number of device pixels, so it stays sharp on any screen.
  const dpr=window.devicePixelRatio||1;
  const want=Math.max(1.5,Math.min(innerWidth/720,innerHeight/405))*(N.LOWQ?1.5:1);
  S=Math.max(1,Math.round(want*dpr))/dpr;
  if(N.DEBUG&&QS.has('px'))S=Math.max(.25,parseFloat(QS.get('px'))||1);
  W=Math.max(32,Math.ceil(innerWidth/S));H=Math.max(32,Math.ceil(innerHeight/S));
  cv.width=W;cv.height=H;cv.style.width=W*S+'px';cv.style.height=H*S+'px';
  f=Math.max(W*.62,H*.6);U=f/400;cx=W>>1;hy0=Math.round(H*.47);
  PADX=Math.ceil(f*.36)+2;PADY=Math.ceil(f*.09)+10;SW=W+2*PADX;HZ0=hy0+PADY;SH=HZ0+PADY+6;
  img=ctx.createImageData(W,H);fb=new Uint32Array(img.data.buffer);
  rowZ=new Float32Array(H);rowD=new Float32Array(H);rowX=new Float32Array(H);
  paintSky();paintCity();paintCabin();
}

/* ---------- the sky ---------- */
const SC=[0,0,0];
function skyCol(az,alt){
  const k=Math.pow(clamp(alt/1.15,0,1),.55);
  let r,g,b;
  if(k<.42){const u=k/.42;r=lerp(SK.low[0],SK.mid[0],u);g=lerp(SK.low[1],SK.mid[1],u);b=lerp(SK.low[2],SK.mid[2],u);}
  else{const u=(k-.42)/.58;r=lerp(SK.mid[0],SK.zen[0],u);g=lerp(SK.mid[1],SK.zen[1],u);b=lerp(SK.mid[2],SK.zen[2],u);}
  if(SK.g1){
    // What is left of the sun: a band of colour low in one part of the sky, with a wider flush above it.
    const da=az-WORLD.sunAz,dir=.25+.75*Math.exp(-da*da/1.2),k2=TW*dir*Math.exp(-alt/.4)*.8,k1=TW*dir*Math.exp(-alt/.12);
    r=lerp(r,SK.g2[0],k2);g=lerp(g,SK.g2[1],k2);b=lerp(b,SK.g2[2],k2);
    r=lerp(r,SK.g1[0],k1);g=lerp(g,SK.g1[1],k1);b=lerp(b,SK.g1[2],k1);
  }
  // The city lights the air above it.
  const dm=Math.exp(-((az/.55)**2)-((alt/.24)**2))*.46+Math.exp(-((az/.26)**2)-((alt/.06)**2))*.4;
  SC[0]=r+DOME[0]*dm;SC[1]=g+DOME[1]*dm;SC[2]=b+DOME[2]*dm;
}
// Each channel is rounded to a few steps through an ordered dither, which is what gives the sky its bands.
const QD=6;
const packD=(r,g,b,x,y)=>{const d=(B4[(y&3)<<2|(x&3)]-.5)*QD;return pack(Math.round((r+d)/QD)*QD,Math.round((g+d)/QD)*QD,Math.round((b+d)/QD)*QD);};
function crestAt(az,layer){
  const a=az*(layer?1.7:1)+WORLD.off[layer]*.01,L=WORLD.land,far=smooth(.05,.34,Math.abs(az));
  let h=.004+.004*f1(a*9,40+layer);
  if(L==='hills')h+=.03*f1(a*2.2,44+layer)*(layer?.6:1);
  else if(L==='peaks')h+=(.075*(1-Math.abs(2*f1(a*1.6,48+layer)-1))+.012*f1(a*13,52))*(layer?.5:1);
  else if(L==='mesas')h+=.034*smooth(.5,.56,f1(a*1.4,56+layer))*(layer?.55:1)+.004*n1(a*30,58);
  return h*(.25+.75*far);
}
function paintSky(){
  sky32=new Uint32Array(SW*SH);skyM=new Uint8Array(SW*SH);
  skyCol(0,.004);HORZ=[SC[0],SC[1],SC[2]];
  // Far ground takes the colour of the air at the horizon.
  HAZE=mix3([HORZ[0]*.34,HORZ[1]*.34,HORZ[2]*.4],[6,8,16],.35);
  for(let by=0;by<SH;by++)for(let bx=0;bx<SW;bx++){
    const u=(bx-SW/2)/f,az=Math.atan(u),alt=Math.atan((HZ0-by)/f*Math.cos(az)),i=by*SW+bx;
    if(alt<=0){sky32[i]=packD(HAZE[0],HAZE[1],HAZE[2],bx,by);skyM[i]=1;continue;}
    skyCol(az,alt);sky32[i]=packD(SC[0],SC[1],SC[2],bx,by);
  }
  // Two lines of far country stand on the horizon, pale with distance, and open where the city is.
  for(let layer=0;layer<2;layer++)for(let bx=0;bx<SW;bx++){
    const az=Math.atan((bx-SW/2)/f),h=Math.round(crestAt(az,layer)*f);
    skyCol(az,.01);const k=layer?.74:.5,r=lerp(SC[0],7,k),g=lerp(SC[1],9,k),b=lerp(SC[2],22,k);
    for(let by=HZ0-h;by<HZ0;by++){if(by<0)continue;const i=by*SW+bx;sky32[i]=packD(r,g,b,bx,by);skyM[i]=1;}
  }
}
function paintCity(){
  wins=[];beacons=[];neons=[];
  const g=stream(77),put=(x,y,c,m)=>{if(x<0||x>=SW||y<0||y>=HZ0)return -1;const i=y*SW+x;sky32[i]=c;if(m)skyM[i]=m;return i;};
  for(const tw of CITY){
    const x0=Math.round(SW/2+Math.tan(tw.az-tw.w/2)*f),x1=Math.max(x0+2,Math.round(SW/2+Math.tan(tw.az+tw.w/2)*f)),h=Math.max(2,Math.round(tw.h*f)),w=x1-x0;
    const k=[.5,.72,.9][tw.layer],body=[lerp(HORZ[0],8,k),lerp(HORZ[1],9,k),lerp(HORZ[2],26,k)],bc=pack(body[0],body[1],body[2]),edge=pack(body[0]+10,body[1]+10,body[2]+16);
    // A tower may step in toward its top, and may carry a mast.
    const hs=tw.step?Math.round(h*tw.step):h,in1=tw.step&&w>4?Math.max(1,Math.round(w*.22)):0;
    for(let y=0;y<h;y++){const a=y>=hs?x0+in1:x0,b=y>=hs?x1-in1:x1;for(let x=a;x<b;x++)put(x,HZ0-1-y,x===a&&tw.layer?edge:bc,2);}
    const wc=WINC[tw.hue],dim=[.55,.8,1][tw.layer];
    for(let y=1;y<h-1;y+=2)for(let x=x0+1+(y>=hs?in1:0);x<x1-1-(y>=hs?in1:0);x+=2){
      const on=g()<tw.lit,c2=g()<.2?WINC[pick2(g)]:wc,c=pack(lerp(body[0],c2[0],dim),lerp(body[1],c2[1],dim),lerp(body[2],c2[2],dim));
      const i=put(x,HZ0-1-y,on?c:bc,2);if(i>=0)wins.push({i,c,bc,on});
    }
    let top=HZ0-h;
    if(tw.ant){const n=Math.max(2,Math.round(tw.ant*f)),ax=x0+(w>>1);for(let j=1;j<=n;j++)put(ax,top-j,bc,2);top-=n;const i=put(ax,top,bc,2);if(i>=0)beacons.push({i,bc,ph:g()*7,rate:.7+g()*.9});}
    if(tw.sign&&h>8*U&&w>3){const sx=g()<.5?x0:x1-1,n=Math.max(3,Math.round(h*(.2+.3*g()))),y0=HZ0-h+2+Math.floor(g()*(h-n-3)),px=[];for(let j=0;j<n;j++){const i=put(sx,y0+j,pack(tw.sign[0],tw.sign[1],tw.sign[2]),2);if(i>=0)px.push(i);}neons.push({px,c:pack(tw.sign[0],tw.sign[1],tw.sign[2]),bc,on:true,next:0});}
  }
}
function pick2(g){const v=g();return v<.4?'warm':v<.65?'white':v<.85?'cyan':'pink';}

/* ---------- the stars ---------- */
// Stars are fixed points on a sphere that turns round the pole. Nearly half of them lie along one band, the galaxy.
const NSTAR=9000,SX=new Float32Array(NSTAR),SY=new Float32Array(NSTAR),SZ=new Float32Array(NSTAR),SB=new Float32Array(NSTAR),SP=new Float32Array(NSTAR),SCI=new Uint8Array(NSTAR);
const STARC=[[255,255,255],[190,214,255],[255,238,200],[255,196,150],[170,196,255]];
{
  const inc=rr(.3,1.2),ci=Math.cos(inc),si=Math.sin(inc);
  for(let i=0;i<NSTAR;i++){
    let x,y,z;const band=i<NSTAR*.45;
    if(band){const a=rr(0,6.2832),o=(R()+R()+R()-1.5)*.3,c=Math.cos(o);x=Math.cos(a)*c;const yy=Math.sin(o),zz=Math.sin(a)*c;y=yy*ci-zz*si;z=yy*si+zz*ci;}
    else{y=rr(-1,1);const a=rr(0,6.2832),q=Math.sqrt(1-y*y);x=Math.cos(a)*q;z=Math.sin(a)*q;}
    SX[i]=x;SY[i]=y;SZ[i]=z;SB[i]=.16+.84*Math.pow(R(),band?5.5:3.4);SP[i]=rr(0,900);SCI[i]=wpick([[0,5],[1,3],[2,2.5],[3,1],[4,1.5]]);
  }
}
// The pole's direction as we see it, with two more axes to carry the sphere.
const PV=[Math.cos(WORLD.pole.alt)*Math.sin(WORLD.pole.az),Math.sin(WORLD.pole.alt),Math.cos(WORLD.pole.alt)*Math.cos(WORLD.pole.az)];
const EX=(()=>{const l=Math.hypot(PV[2],PV[0])||1;return[PV[2]/l,0,-PV[0]/l];})();
const EZ=[EX[1]*PV[2]-EX[2]*PV[1],EX[2]*PV[0]-EX[0]*PV[2],EX[0]*PV[1]-EX[1]*PV[0]];
let LX=0,LY=0,LZ=0;
function turnSky(x,y,z,ca,sa){const rx=x*ca+z*sa,rz=z*ca-x*sa;LX=EX[0]*rx+PV[0]*y+EZ[0]*rz;LY=EX[1]*rx+PV[1]*y+EZ[1]*rz;LZ=EX[2]*rx+PV[2]*y+EZ[2]*rz;}
function addPx(i,r,g,b){const c=fb[i],nr=(c&255)+r,ng=(c>>8&255)+g,nb=(c>>16&255)+b;fb[i]=(255<<24|(nb>255?255:nb)<<16|(ng>255?255:ng)<<8|(nr>255?255:nr))>>>0;}
function drawStars(){
  const a=t*WORLD.spin,ca=Math.cos(a),sa=Math.sin(a),half=SW/2,lim=Math.min(gTop,H)-1;
  for(let i=0;i<NSTAR;i++){
    turnSky(SX[i],SY[i],SZ[i],ca,sa);
    if(LZ<.25||LY<=.004)continue;
    const bx=half+f*LX/LZ,by=HZ0-f*LY/LZ,x=bx-ox,y=by-oy;
    if(x<0||x>=W-1||y<0||y>=lim||by<0)continue;
    const bi=(by|0)*SW+(bx|0);if(skyM[bi])continue;
    const sc=sky32[bi],vis=1.3-((sc&255)+(sc>>8&255)+(sc>>16&255))/190;if(vis<=0)continue;
    // Stars dim toward the horizon and twinkle more there.
    const low=smooth(.01,.16,LY),tw=1-(1-low*.6)*.5*noise(t*(1.5+SP[i]%2)+SP[i]);
    const b=SB[i]*Math.min(1,vis)*low*tw*255;if(b<9)continue;
    const c=STARC[SCI[i]],x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,p=y0*W+x0;
    // A star's light is shared between the pixels it lies across, which is what lets it glide.
    const w00=(1-fx)*(1-fy)*b,w10=fx*(1-fy)*b,w01=(1-fx)*fy*b,w11=fx*fy*b;
    if(w00>4)addPx(p,c[0]*w00>>8,c[1]*w00>>8,c[2]*w00>>8);
    if(w10>4)addPx(p+1,c[0]*w10>>8,c[1]*w10>>8,c[2]*w10>>8);
    if(w01>4)addPx(p+W,c[0]*w01>>8,c[1]*w01>>8,c[2]*w01>>8);
    if(w11>4)addPx(p+W+1,c[0]*w11>>8,c[1]*w11>>8,c[2]*w11>>8);
    if(SB[i]>.62&&x0>0&&y0>0){const k=b*.22|0;addPx(p-1,k,k,k);addPx(p+1,k,k,k);addPx(p-W,k,k,k);addPx(p+W,k,k,k);}
  }
}
// The moon rides the same sphere. Only its lit part is drawn, so its dark side is the sky.
let moonUp=false;
function drawMoon(){
  const m=WORLD.moon;moonUp=false;if(!m)return;
  const a=m.pin?0:t*WORLD.spin+m.ra,cd=Math.cos(m.dec);
  if(m.pin){LX=.32;LY=.34;LZ=.9;}else turnSky(Math.cos(m.ra)*cd,Math.sin(m.dec),Math.sin(m.ra)*cd,Math.cos(t*WORLD.spin),Math.sin(t*WORLD.spin));
  if(LZ<.25||LY<-.02)return;
  const bx=SW/2+f*LX/LZ,by=HZ0-f*LY/LZ,mx=Math.round(bx-ox),my=Math.round(by-oy),mr=Math.max(3,Math.round(.021*f));
  if(mx<-mr||mx>=W+mr||my<-mr)return;
  moonUp=LY>.02;
  const ia=Math.acos(clamp(2*m.phase-1,-1,1)),lx=Math.sin(ia)*Math.cos(m.tilt),ly=Math.sin(ia)*Math.sin(m.tilt),lz=Math.cos(ia),low=smooth(-.01,.2,LY),lim=Math.min(gTop,H);
  for(let dy=-mr;dy<=mr;dy++)for(let dx=-mr;dx<=mr;dx++){
    const x=mx+dx,y=my+dy,d2=dx*dx+dy*dy;if(d2>(mr+.4)*(mr+.4)||x<0||x>=W||y<0||y>=lim)continue;
    const bi=(y+oy)*SW+x+ox;if(skyM[bi])continue;
    const nx=dx/(mr+.4),ny=-dy/(mr+.4),nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny)),l=nx*lx+ny*ly+nz*lz;
    if(l<=.02){fb[y*W+x]=sky32[bi];continue;}
    const sea=hash(Math.round(dx*5/mr),Math.round(dy*5/mr),91)<.3?.8:1,v=(l<.25?.7:1)*sea*(.55+.45*low);
    fb[y*W+x]=pack(lerp(255,250,low)*v,lerp(150,244,low)*v,lerp(90,222,low)*v);
  }
  if(m.phase>.3)glowAt(mx,my,mr*3.2,[70,80,110],.5*m.phase*low,lim,true);
}

/* ---------- the road ahead, worked out each frame ---------- */
// The road is sampled at distances that grow by a constant ratio, out to a few kilometres.
const NS=140,GR=1.033,D0=3,DK=1.6,LGR=Math.log(GR);
const sd=new Float32Array(NS),gX=new Float32Array(NS),gZ=new Float32Array(NS),gE=new Float32Array(NS),gY=new Float32Array(NS),gC=new Int16Array(NS);
for(let i=0;i<NS;i++)sd[i]=D0+DK*(Math.pow(GR,i)-1)/(GR-1);
let t=0,pos=WORLD.start,speed=WORLD.cruise,carLat=WORLD.side*1.8,yaw=0,pitch=0,bump=0,beam=1,hyF=0,hyI=0,gTop=0,ox=0,oy=0;
function geometry(){
  yaw=theta(pos+10);
  hyF=hy0+f*pitch+bump;hyI=Math.round(hyF);
  ox=clamp(Math.round(PADX+f*Math.tan(yaw)),0,SW-W);oy=clamp(PADY-(hyI-hy0),0,SH-1);
  const e0=elev(pos)+CAMH;
  let X=0,Z=0,prev=0;
  for(let i=0;i<NS;i++){
    const d=sd[i],a=theta(pos+(prev+d)/2)-yaw;X+=Math.sin(a)*(d-prev);Z+=Math.cos(a)*(d-prev);prev=d;
    gX[i]=X;gZ[i]=Z;gE[i]=elev(pos+d)-e0;gY[i]=hyF-f*gE[i]/Z;
  }
  // Each row of the screen is given the piece of ground it shows, nearest first, so a crest hides what lies behind it.
  rowZ.fill(0);
  let clip=yBot;
  for(let i=0;i<NS-1;i++){
    gC[i]=clip;
    const ya=gY[i],yb=gY[i+1];if(yb>=ya)continue;
    const top=Math.max(0,Math.ceil(yb)),za=1/gZ[i],zb=1/gZ[i+1];
    for(let y=Math.min(i?Math.ceil(ya)-1:yBot-1,clip-1);y>=top;y--){
      const k=(ya-y)/(ya-yb),w0=(1-k)*za,w1=k*zb,iz=w0+w1;if(iz<=0)continue;
      rowZ[y]=1/iz;rowD[y]=(sd[i]*w0+sd[i+1]*w1)/iz;rowX[y]=(gX[i]*w0+gX[i+1]*w1)/iz;
    }
    if(top<clip)clip=top;
  }
  gC[NS-1]=clip;gTop=clip;
}
// Where a point on the ground at a distance ahead lands on the screen, and how large a metre is there.
let PZ=1,PX=0,PY=0,PS=1,PC=0,LIFT=0;
function proj(d){
  const i=d<=D0?0:Math.min(NS-2,Math.floor(Math.log(1+(d-D0)*(GR-1)/DK)/LGR)),k=(d-sd[i])/(sd[i+1]-sd[i]);
  PZ=gZ[i]+(gZ[i+1]-gZ[i])*k;if(PZ<.3)PZ=.3;
  PS=f/PZ;PX=cx+(gX[i]+(gX[i+1]-gX[i])*k-carLat)*PS;PY=hyF-(gE[i]+(gE[i+1]-gE[i])*k+LIFT)*PS;PC=gC[i];
}

/* ---------- light ---------- */
// Our own lamps: bright from a few metres out, fading with distance, and wider the farther they reach.
const headF=d=>smooth(1,6,d)*(1.25/(1+(d/30)*(d/30))+.1/(1+(d/90)*(d/90)));
const GT=new Float32Array(257);for(let i=0;i<257;i++)GT[i]=Math.exp(-((i/64)**2));
// Other lights that fall on the ground, gathered each frame: street lamps, shop fronts and other people's lamps.
const pools=[];let npool=0;
function pool(d,lat,r,c,k){let p=pools[npool];if(!p)p=pools[npool]={d:0,lat:0,r:1,c:null,k:0};npool++;p.d=d;p.lat=lat;p.r=r;p.c=c;p.k=k;}
let LR=1,LG=1,LB=1,FOG=0;
function lightAt(d,lat,refl){
  const u=(lat-carLat-WORLD.side*.3)/(1.7+.11*d),h=headF(d)*(Math.exp(-u*u)+.2*Math.exp(-u*u*.2))*beam*(refl||1);
  LR=AMB[0]+HEAD[0]*h;LG=AMB[1]+HEAD[1]*h;LB=AMB[2]+HEAD[2]*h;
  for(let j=0;j<npool;j++){const p=pools[j],dd=(d-p.d)/p.r,ll=(lat-p.lat)/p.r,q=1-dd*dd-ll*ll;if(q>0){const k=q*p.k;LR+=p.c[0]*k;LG+=p.c[1]*k;LB+=p.c[2]*k;}}
  FOG=1-Math.exp(-PZ/650);
}
// A surface colour under the light just worked out, and a light's own colour, both thinned by distance.
const lc=(c,k)=>{k=k||1;const r=c[0]*LR*k,g=c[1]*LG*k,b=c[2]*LB*k;return pack(r+(HAZE[0]-r)*FOG,g+(HAZE[1]-g)*FOG,b+(HAZE[2]-b)*FOG);};
const ec=(c,k)=>{k=(k||1)*(1-FOG*.55);return pack(c[0]*k,c[1]*k,c[2]*k);};

/* ---------- drawing tools ---------- */
// Everything is flat fills on whole pixels. CL is the row a nearer crest of the road hides things below.
let CL=0;
function target(buf,w,h){T=buf;TW_=w;TH=h;CL=h;}
function rect(x0,y0,x1,y1,c){
  let a=Math.round(x0),b=Math.round(x1),p=Math.round(y0),q=Math.round(y1);
  if(b<=a){if(x1-x0<.3)return;b=a+1;}
  if(q<=p){if(y1-y0<.3)return;q=p+1;}
  if(a<0)a=0;if(b>TW_)b=TW_;if(p<0)p=0;const ym=CL<TH?CL:TH;if(q>ym)q=ym;
  if(b<=a)return;
  for(let y=p;y<q;y++)T.fill(c,y*TW_+a,y*TW_+b);
}
// A shape between two level edges, and one between two upright edges.
function trap(y0,y1,l0,r0,l1,r1,c){
  let p=Math.round(y0),q=Math.round(y1);if(q<=p)q=p+1;const ym=CL<TH?CL:TH,h=y1-y0||1;
  for(let y=Math.max(0,p);y<q&&y<ym;y++){const k=clamp((y+.5-y0)/h,0,1);let a=Math.round(l0+(l1-l0)*k),b=Math.round(r0+(r1-r0)*k);if(b<=a)b=a+1;if(a<0)a=0;if(b>TW_)b=TW_;if(b>a)T.fill(c,y*TW_+a,y*TW_+b);}
}
function vq(xa,ta,ba,xb,tb,bb,c){
  if(xb<xa){let s=xa;xa=xb;xb=s;s=ta;ta=tb;tb=s;s=ba;ba=bb;bb=s;}
  const a=Math.round(xa),b=Math.round(xb),w=xb-xa||1,ym=CL<TH?CL:TH;
  for(let x=Math.max(0,a);x<b&&x<TW_;x++){const k=clamp((x+.5-xa)/w,0,1);let p=Math.round(ta+(tb-ta)*k),q=Math.round(ba+(bb-ba)*k);if(p<0)p=0;if(q>ym)q=ym;for(let y=p;y<q;y++)T[y*TW_+x]=c;}
}
function line(x0,y0,x1,y1,c){
  const ym=CL<TH?CL:TH;
  if(x0<0&&x1<0||x0>=TW_&&x1>=TW_||y0<0&&y1<0||y0>=ym&&y1>=ym)return;
  const n=Math.min(6000,Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0)))));
  for(let i=0;i<=n;i++){const x=Math.round(x0+(x1-x0)*i/n),y=Math.round(y0+(y1-y0)*i/n);if(x>=0&&x<TW_&&y>=0&&y<ym)T[y*TW_+x]=c;}
}
function disc(x,y,rx,ry,c){
  if(rx<.6||ry<.6){rect(x-rx,y-ry,x+rx,y+ry,c);return;}
  const ym=CL<TH?CL:TH;
  for(let yy=Math.max(0,Math.round(y-ry));yy<Math.min(ym,y+ry);yy++){const k=(yy+.5-y)/ry,hw=rx*Math.sqrt(Math.max(0,1-k*k));let a=Math.round(x-hw),b=Math.round(x+hw);if(a<0)a=0;if(b>TW_)b=TW_;if(b>a)T.fill(c,yy*TW_+a,yy*TW_+b);}
}
// Light added on top of the picture, in a few dithered rings.
function glowAt(x,y,rad,c,k,ym,soft){
  if(k<=.02||rad<.7)return;
  if(ym===undefined)ym=CL<H?CL:H;
  const x0=Math.max(0,Math.floor(x-rad)),x1=Math.min(W-1,Math.ceil(x+rad)),y0=Math.max(0,Math.floor(y-rad)),y1=Math.min(ym-1,Math.ceil(y+rad)),ir=1/rad,n=soft?16:7;
  for(let yy=y0;yy<=y1;yy++)for(let xx=x0;xx<=x1;xx++){
    const d=Math.hypot(xx-x,yy-y)*ir;if(d>=1)continue;
    const v=Math.floor(k*(1-d)*(1-d)*n+B4[(yy&3)<<2|(xx&3)])/n;if(v<=0)continue;
    addPx(yy*W+xx,c[0]*v|0,c[1]*v|0,c[2]*v|0);
  }
}

/* ---------- the ground ---------- */
const RP=[],RQ=new Float32Array(32);
function drawGround(){
  const hc=carLat+WORLD.side*.3,H0=HAZE[0],H1=HAZE[1],H2=HAZE[2];
  for(let y=gTop;y<yBot;y++){
    const Z=rowZ[y];if(!Z)continue;
    const d=rowD[y],ws=pos+d,mpp=Z/f,row=y*W;
    const zc=Math.floor(ws/ZLEN),za=zone(zc),zf=ws/ZLEN-zc,zb=zf>.94?zone(zc+1):za,zm=zf>.94?(zf-.94)/.06:0;
    const inb=za.b1&&ws>za.b0&&ws<za.b1,fog=1-Math.exp(-Z/650),tex=clamp(1.5-mpp*8,0,1),fine=clamp(1.9-mpp*22,0,1),hRow=headF(d)*beam,hw=1/(1.7+.11*d);
    const lw=Math.max(.14,mpp*1.05),cw=Math.max(.075,mpp*.6),dash=((ws%12)+12)%12<4.2,dbl=hash(Math.floor(ws/260),7,33)<.3;
    const is=Math.floor(ws*10),ig=Math.floor(ws*5),ic=Math.floor(ws/2.6),joint=((ws%1.6)+1.6)%1.6<mpp*1.2,fb0=Math.floor(ws/190);
    let np=0;for(let j=0;j<npool&&np<32;j++){const p=pools[j],dd=(d-p.d)/p.r;if(dd>-1&&dd<1){RP[np]=p;RQ[np++]=1-dd*dd;}}
    // Water mirrors the sky above the horizon, shaken sideways by its ripples.
    const my=2*hyI-y-1,mrow=my>=0&&my<gTop?my*W:-1,wob=Math.round((noise(ws*.6+t*1.1)-.5)*(2+3/(mpp*30+.2)));
    let lat=-cx*mpp-rowX[y]+carLat;
    for(let x=0;x<W;x++,lat+=mpp){
      const a=lat<0?-lat:lat;
      let r,g,b,rf=1;
      if(a<RW){
        const n=fine>0?(hash(Math.floor(lat*14),is,61)-.5)*fine*6:0;
        r=50+n;g=50+n;b=58+n;
        if(a>RW-.2-lw&&a<RW-.2){r=g=b=178;rf=1.6;}
        else if(dbl?a>.07&&a<.07+lw:a<cw&&dash){r=216;g=178;b=70;rf=1.7;}
        else if(tex>0&&hash(Math.floor(lat/1.7+.5),Math.floor(ws/7),62)<.1){r-=3*tex;g-=3*tex;b-=3*tex;}
      }else if(a<RW+SHO){
        const n=fine>0?(hash(Math.floor(lat*7),is,63)-.5)*fine:0;r=66+n*18;g=60+n*16;b=56+n*14;
      }else{
        let gt=inb?5:lat<0?za.gl:za.gr;
        if(zm>0&&hash(Math.floor(lat/2.5),Math.floor(ws/2.5),64)<zm)gt=lat<0?zb.gl:zb.gr;
        const n=hash(Math.floor(lat*5),ig,65),n2=(n-.5)*fine*.8+(hash(Math.floor(lat/2.6),ic,72)-.5)*tex*.5;
        if(gt===6&&a>RW+SHO+2.4){
          if(mrow<0){r=H0*.8;g=H1*.8;b=H2*.9;}
          else{let xs=x+wob;if(xs<0)xs=0;else if(xs>=W)xs=W-1;const c=fb[mrow+xs];r=(c&255)*.6+3;g=(c>>8&255)*.64+6;b=(c>>16&255)*.7+11;
            if(tex>0&&hash(Math.floor(lat*1.4),Math.floor(ws*.7+t*1.6),69)>.955){r+=22;g+=24;b+=30;}}
          fb[row+x]=pack(r+(H0-r)*fog*.5,g+(H1-g)*fog*.5,b+(H2-b)*fog*.5);continue;
        }
        switch(gt){
          case 1:r=126+n2*28;g=106+n2*24;b=76+n2*18;if(hash(Math.floor(lat/2.6),Math.floor(ws/2.6),70)>.86){r*=.6;g*=.72;b*=.62;}break;
          case 2:r=30+n2*16;g=40+n2*20;b=28+n2*10;break;
          case 3:{const st=Math.floor(lat/.8)&1,k=hash(fb0,lat<0?1:2,66);
            if(k<.3){r=st?72:54;g=st?54:42;b=st?38:30;}else if(k<.52){r=st?132:108;g=st?112:92;b=st?60:48;}else{r=st?40:30;g=st?74:48;b=st?36:28;}
            r+=n2*14;g+=n2*14;b+=n2*8;break;}
          case 4:if(a<RW+SHO+2.3){r=g=96+n2*10;b=102+n2*10;if(joint||a>RW+SHO+2.3-lw){r-=26;g-=26;b-=26;}}
            else if(hash(Math.floor(ws/16),lat<0?3:4,67)<.55){r=40+n2*22;g=62+n2*30;b=38+n2*14;}else{r=74+n2*20;g=64+n2*18;b=54+n2*14;}break;
          case 7:r=24+n2*16;g=48+n2*26;b=28+n2*12;if(n>.9&&fine>.3){r+=8;g+=22;b+=6;}break;
          case 5:r=80+n2*22;g=78+n2*22;b=82+n2*22;if(hash(Math.floor(lat/3.1),Math.floor(ws/3.1),71)>.9){r*=.6;g*=.6;b*=.62;}break;
          default:r=38+n2*22;g=60+n2*34;b=36+n2*16;if(n>.93&&fine>.3){r+=14;g+=24;b+=8;}
        }
      }
      // Light arrives in a few steps with dithered edges, like everything else here.
      const u=(lat-hc)*hw*64,ui=u<0?-u:u;
      let hl=ui<560?hRow*((ui<256?GT[ui|0]:0)+.2*GT[ui*.45|0])*rf:0;
      if(hl>0)hl=Math.floor(hl*14+B4[(y&3)<<2|(x&3)])/14;
      let lr=AMB[0]+HEAD[0]*hl,lg=AMB[1]+HEAD[1]*hl,lb=AMB[2]+HEAD[2]*hl;
      for(let j=0;j<np;j++){const p=RP[j],ll=(lat-p.lat)/p.r,q=RQ[j]-ll*ll;if(q>0){const k=Math.floor(q*p.k*10+B4[(y&3)<<2|(x&3)])/10;lr+=p.c[0]*k;lg+=p.c[1]*k;lb+=p.c[2]*k;}}
      r*=lr;g*=lg;b*=lb;
      fb[row+x]=pack(r+(H0-r)*fog,g+(H1-g)*fog,b+(H2-b)*fog);
    }
  }
}

function tri(x0,y0,x1,y1,x2,y2,c){
  let s;
  if(y1<y0){s=x0;x0=x1;x1=s;s=y0;y0=y1;y1=s;}
  if(y2<y0){s=x0;x0=x2;x2=s;s=y0;y0=y2;y2=s;}
  if(y2<y1){s=x1;x1=x2;x2=s;s=y1;y1=y2;y2=s;}
  const ym=CL<TH?CL:TH,h=y2-y0||1;
  for(let y=Math.max(0,Math.round(y0));y<Math.round(y2)&&y<ym;y++){
    const yy=y+.5,xa=x0+(x2-x0)*(yy-y0)/h,xb=yy<y1?x0+(x1-x0)*(yy-y0)/(y1-y0||1):x1+(x2-x1)*(yy-y1)/(y2-y1||1);
    let a=Math.round(xa<xb?xa:xb),b=Math.round(xa<xb?xb:xa);if(a<0)a=0;if(b>TW_)b=TW_;if(b>a)T.fill(c,y*TW_+a,y*TW_+b);
  }
}
const quad=(x0,y0,x1,y1,x2,y2,x3,y3,c)=>{tri(x0,y0,x1,y1,x2,y2,c);tri(x0,y0,x2,y2,x3,y3,c);};

/* ---------- what stands beside the road ---------- */
// Each kind of country has rows of things: [kind, spacing in metres, how often, which sides, nearest and farthest
// distance from the road's edge, how far off it is drawn]. Sides: 0 both, 1 ours, -1 the other, 2 the zone's own side, -2 its other.
// Whether a thing stands at a place is a hash of the place, so the same road is there if we look again and none of it is kept.
const STRIPS={
  all:[['stud',12,1,0,-.27,-.27,130],['stud',12,1,1,-RW,-RW,130],['post',50,1,0,.9,.9,240],['sign',430,.55,1,2,2,420]],
  plain:[['tree',36,.32,0,5,42,900],['bush',15,.35,0,2.5,30,260],['pole',46,1,2,5.5,5.5,800],['fence',6,1,-2,4,4,200],['barn',430,.55,0,18,60,1500],['pylon',340,.8,-2,60,150,2600]],
  forest:[['pine',6.5,.93,0,3.2,7,650],['pine',7.5,.9,0,8,16,560],['pine',9,.85,0,16,36,480],['bush',9,.4,0,2.2,4,180]],
  desert:[['bush',9,.5,0,2.5,40,260],['rock',24,.42,0,3,46,400],['cactus',40,.5,0,4,40,480],['pole',52,1,2,6,6,800],['board',560,.7,0,6,9,1300]],
  coast:[['rail',4,1,2,1.5,1.5,240],['palm',28,.62,-2,4,22,700],['bush',12,.4,-2,2.5,20,260],['lamp',72,.6,-2,1.9,1.9,1700],['boat',240,.65,2,40,220,2200],['house',150,.35,-2,10,30,1300]],
  fields:[['pole',46,1,2,5.5,5.5,800],['tree',64,.42,0,5,12,900],['barn',380,.6,0,25,80,1500],['fence',6,1,2,3,3,200],['bale',36,.3,0,8,50,380]],
  town:[['lamp',38,1,0,1.9,1.9,1800],['house',18,.8,0,7,10,1300],['tree',22,.36,0,3.2,5,560],['parked',26,.26,0,.95,.95,500],['shop',110,.62,0,7,9,1600],['stop',470,.65,1,2.6,2.6,800],['board',400,.5,0,6,10,1500]],
  jungle:[['jtree',7,.9,0,2.6,6,480],['jtree',9,.85,0,7,18,420],['palm',17,.5,0,3,12,480],['fern',4.5,.7,0,1.5,5,150],['bush',8,.4,0,2.2,6,200]],
  hills:[['bank',5,1,2,2.4,2.4,420],['rail',4,1,-2,1.5,1.5,240],['rock',14,.5,-2,2.5,30,400],['bush',10,.45,-2,2.5,20,260],['pine',17,.5,-2,6,40,650]],
  causeway:[['rail',4,1,0,1.5,1.5,240],['lamp',96,.55,1,1.9,1.9,1700],['boat',190,.6,0,40,240,2200]],
  tunnel:[['pine',13,.6,0,6,40,600],['rock',16,.5,0,2.5,30,400],['bush',10,.4,0,2.5,20,260]],
  cave:[['pine',15,.5,0,6,40,600],['rock',11,.6,0,2.5,30,400],['bush',10,.4,0,2.5,20,260]],
  works:[['lamp',52,1,2,1.9,1.9,1800],['shed',66,.75,0,10,26,1500],['fence',6,1,0,4.5,4.5,200],['pylon',250,.9,-2,40,120,2600],['tank',160,.5,0,14,40,1200],['stack',480,.6,0,40,130,3200],['board',480,.5,0,6,10,1500]],
};
{let id=100;for(const k in STRIPS)for(const st of STRIPS[k])st.id=id+=7;}
const REGULAR={stud:1,post:1,pole:1,fence:1,rail:1,lamp:1,pylon:1,bank:1},LONG={house:14,shop:20,shed:34,barn:18,parked:6,stop:6,fence:6,rail:4,bank:5};
const OB=[],ORD=new Int32Array(4096);let nob=0;
function ob(d,fn,a,b,c,e){if(nob>=4096)return;let o=OB[nob];if(!o)o=OB[nob]={d:0,fn:null,a:0,b:0,c:0,e:0};nob++;o.d=d;o.fn=fn;o.a=a;o.b=b;o.c=c;o.e=e;}
const lampCol=z=>z.v<.5?[1.5,.95,.42]:z.v<.8?[1.1,1.25,1.45]:[1.5,.75,1.1];
const lampRGB=z=>z.v<.5?[255,176,84]:z.v<.8?[214,236,255]:[255,150,214];
function gather(){
  nob=0;npool=0;
  // A thing stands up to half a space ahead of the place it is counted from, so the search starts behind us:
  // otherwise it would go while it was still in view.
  for(let zc=Math.floor((pos-300)/ZLEN),z1=Math.floor((pos+3200)/ZLEN);zc<=z1;zc++){
    const z=zone(zc),zs=zc*ZLEN,ze=zs+ZLEN;
    for(const list of[STRIPS.all,STRIPS[z.name]])for(const st of list){
      const kind=st[0],sp=st[1],reg=REGULAR[kind],back=LONG[kind]||0,a=Math.max(zs,pos-back),b=Math.min(ze,pos+st[6]),fn=DRAW[kind];
      for(let c=Math.max(Math.ceil(zs/sp),Math.floor((pos-back)/sp)-1);c*sp<b;c++)for(let s=-1;s<=1;s+=2){
        const sc=st[3];if(sc===1&&s!==WORLD.side||sc===-1&&s===WORLD.side||sc===2&&s!==z.ws||sc===-2&&s===z.ws)continue;
        if(hash(c,s,st.id)>st[2]*(reg?1:z.den))continue;
        const d=c*sp+(reg?(kind==='lamp'&&s>0?sp*.5:0):(hash(c,s,st.id+1)-.5)*.8*sp)-pos;
        if(d<(back?-back:.7))continue;
        const lat=s*(RW+st[4]+(st[5]-st[4])*hash(c,s,st.id+2)),h=hash(c,s,st.id+3);
        // Nothing stands inside the hill a tunnel runs through.
        if(z.b1&&d+pos>z.b0-4&&d+pos<z.b1+4&&Math.abs(lat)>RW+1.2)continue;
        ob(d,fn,lat,h,s,kind==='pole'||kind==='fence'||kind==='rail'||kind==='pylon'||kind==='bank'?sp:c);
        // What a thing lights on the ground is noted now, because the ground is drawn before the things on it.
        if(kind==='lamp'&&h>.07&&d<400)pool(d,lat-s*2.3,10,lampCol(z),h<.13?.9*(noise(t*9+c)>.45?1:.1):.9);
        else if(kind==='shop'&&d<300)pool(d+5,lat-s*4,9,h<.5?[1.2,.5,1.1]:[.5,1.1,1.3],.55);
        else if(kind==='stop'&&d<300)pool(d+2,lat-s*1.5,5,[1,1.1,1.2],.7);
        else if(kind==='board'&&d<300)pool(d,lat,7,[.9,.9,1],.3);
      }
    }
    // A tunnel is drawn as rings of wall and roof, one every few metres, and its lamps light the road under them.
    if(z.b1){
      for(let sx=Math.max(z.b0,Math.floor(pos/TS)*TS);sx<z.b1&&sx<pos+700;sx+=TS){const d=sx-pos;if(d+TS<1.2)continue;ob(d,DRAW.bore,0,Math.round(sx/TS),0,z);if(z.name==='tunnel'&&Math.round(sx/TS)%5===0&&d<420&&d>-12)pool(d,0,10,[1.5,.98,.46],.85);}
      if(z.b0-pos>.8&&z.b0-pos<1700)ob(z.b0-pos-.01,DRAW.portal,0,0,0,z);
    }
  }
}
const X=lat=>PX+lat*PS,Y=h=>PY-h*PS;
// A point on a wall that runs along the road, a share u of the way from its near end to its far end and hh metres up.
let bnx=0,bny=0,bns=1,bfx=0,bfy=0,bfs=1,WXp=0,WYp=0,WSp=1;
function wp(u,hh){WSp=1/((1-u)/bns+u/bfs);const k=(WSp-bns)/(bfs-bns||1e-9);WXp=bnx+(bfx-bnx)*k;WYp=bny+(bfy-bny)*k-hh*WSp;}
function wallRect(u0,u1,h0,h1,c){wp(u0,h1);const xa=WXp,ta=WYp;wp(u0,h0);const ba=WYp;wp(u1,h1);const xb=WXp,tb=WYp;wp(u1,h0);vq(xa,ta,ba,xb,tb,WYp,c);}
// A box beside the road: its end wall faces us and its long wall faces the road.
function box(d,len,lat,dep,h,s,cEnd,cSide){
  const d0=Math.max(.8,d);if(d+len<1.6)return false;
  proj(d+len);bfx=X(lat);bfy=PY;bfs=PS;
  proj(d0);CL=PC;bnx=X(lat);bny=PY;bns=PS;
  wallRect(0,1,0,h,cSide);
  if(d>=.8){const e=X(lat+s*dep);rect(Math.min(bnx,e),bny-h*bns,Math.max(bnx,e),bny,cEnd);}
  return true;
}
const WARM=[255,198,112],COOL=[196,226,255],RED=[255,48,40];
const bankH=s=>1.6+5.5*n1(s/37,310);
// The shape of a tunnel's mouth at a place: its two walls, where they turn in, and its roof. A cave's wanders.
let BL=0,BR=0,BH=0,BK=0;
function boreShape(s,cave){if(!cave){BL=-(RW+1.3);BR=RW+1.3;BH=5.7;BK=3.7;return;}const id=Math.round(s/TS);BL=-(RW+.9+2.6*n1(s/11,301)+1.3*hash(id,1,304));BR=RW+.9+2.6*n1(s/13,302)+1.3*hash(id,2,304);BH=4.5+3*n1(s/17,303)+1.2*hash(id,3,304);BK=BH*(.45+.25*hash(id,4,304));}
const DRAW={
  // A stud set in the road: nothing until our lamps reach it, then a point of light.
  stud(o){proj(o.d);CL=PC;lightAt(o.d,o.a,5);const hl=LR-AMB[0];if(hl<.3)return;const x=X(o.a);rect(x-.5,PY-1,x+.5,PY,ec(Math.abs(o.a)<.1?[255,204,96]:o.a*WORLD.side>0?[255,76,56]:[236,240,255],Math.min(1,hl*.45)));},
  post(o){proj(o.d);CL=PC;lightAt(o.d,o.a,1);const x=X(o.a),w=Math.max(.5,.05*PS);rect(x-w,Y(1),x+w,PY,lc([150,150,156]));
    lightAt(o.d,o.a,4);rect(x-w,Y(.9),x+w,Y(.72),lc(o.c===WORLD.side?[240,120,50]:[230,230,236]));},
  pole(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const x=X(o.a),w=Math.max(.5,.13*PS),c=lc([72,58,46]),ty=Y(8.2),ay=Y(7.5),ax=1.1*PS,wy=Y(7.6);
    rect(x-w,ty,x+w,PY,c);rect(x-ax,ay-Math.max(.5,.07*PS),x+ax,ay+Math.max(.5,.07*PS),c);
    // The wires hang in a shallow curve to the next pole.
    const wc=pack(HAZE[0]*.35,HAZE[1]*.35,HAZE[2]*.4);proj(o.d+o.e);const x2=X(o.a),y2=Y(7.6),a2=1.1*PS;
    for(const k of[-1,0,1]){const mx=(x+k*ax+x2+k*a2)/2,my=(wy+y2)/2+.5*PS;line(x+k*ax,wy,mx,my,wc);line(mx,my,x2+k*a2,y2,wc);}},
  tree(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const x=X(o.a),h=5+7*o.b,r=h*.3*PS,g=[34,60,36],bare=o.b>.9;
    rect(x-Math.max(.5,.16*PS),Y(h*.55),x+Math.max(.5,.16*PS),PY,lc([62,48,38]));
    if(bare){const c=lc([62,48,38]);for(let i=0;i<7;i++){const a=-1.3+i*.43+(hash(o.e,i,201)-.5)*.3,l=h*(.3+.25*hash(o.e,i,202))*PS,by=Y(h*(.45+.07*i));line(x,by,x+Math.sin(a)*l,by-Math.cos(a)*l,c);}return;}
    disc(x,Y(h*.72),r,r*.9,lc(g,.62));if(r>2.5){disc(x-r*.42,Y(h*.6),r*.62,r*.5,lc(g,.5));disc(x+r*.4,Y(h*.66),r*.6,r*.5,lc(g,.74));disc(x-o.c*r*.2,Y(h*.84),r*.62,r*.5,lc(g,.95));}},
  pine(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const x=X(o.a),h=7+11*o.b,w=h*.21*PS,n=4+Math.floor(o.b*3),th=h*.86/n,g=[22,48,36];
    rect(x-Math.max(.5,.14*PS),Y(h*.2),x+Math.max(.5,.14*PS),PY,lc([52,40,32]));
    if(h*PS<7){trap(Y(h),Y(h*.14),x,x+.6,x-w,x+w,lc(g,.7));return;}
    for(let i=0;i<n;i++){const y0=Y(h-i*th),y1=Y(h-(i+1.3)*th),hw=w*(i+1)/n;trap(y0,y1,x-hw*.16,x+hw*.16,x-hw,x+hw,lc(g,i&1?.6:.76));trap(y0,y1,x-o.c*hw*.16,x-o.c*hw*.16+.5,x-o.c*hw,x-o.c*hw*.45,lc(g,1.15));}},
  palm(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const h=6+6*o.b,lean=(o.b-.5)*1.6,c=lc([70,58,44]),g=lc([30,62,42]),g2=lc([24,46,36]);let px0=X(o.a),py0=PY;
    for(let i=1;i<=6;i++){const k=i/6,x1=X(o.a+lean*k*k),y1=Y(h*k);line(px0,py0,x1,y1,c);if(PS>5)line(px0+1,py0,x1+1,y1,c);px0=x1;py0=y1;}
    // Each frond leaves the crown, arches over and hangs.
    for(let i=0;i<8;i++){const a=-1.75+i*.5+(hash(o.e,i,203)-.5)*.3,l=(2.4+1.2*hash(o.e,i,204))*PS,c=i&1?g:g2;let qx=px0,qy=py0;
      for(let k=1;k<=4;k++){const u=k/4,x1=px0+Math.sin(a)*l*u,y1=py0-Math.cos(a)*l*.45*u+l*.6*u*u,w=Math.max(.5,.2*PS*(1.15-u));quad(qx,qy-w,x1,y1-w,x1,y1+w,qx,qy+w,c);qx=x1;qy=y1;}}},
  bush(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const x=X(o.a),r=(.5+1*o.b)*PS;disc(x,Y(.3+.4*o.b),r,r*.62,lc([34,54,34],.7));if(r>2)disc(x+r*.3*o.c,Y(.5+.5*o.b),r*.6,r*.45,lc([34,54,34],1));},
  rock(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const x=X(o.a),w=(.5+1.6*o.b)*PS,h=(.4+1.1*hash(o.e,o.c,205))*PS;trap(PY-h,PY,x-w*.5,x+w*.3,x-w,x+w,lc([86,82,80],.7));trap(PY-h,PY-h*.45,x-w*.5,x+w*.3,x-w*.75,x+w*.1,lc([86,82,80],1.1));},
  cactus(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const x=X(o.a),h=2+3.5*o.b,w=Math.max(.5,.22*PS),c=lc([40,76,50]),c2=lc([40,76,50],.65);
    rect(x-w,Y(h),x+w,PY,c);rect(x,Y(h),x+w,PY,c2);
    for(const s of[-1,1])if(hash(o.e,s,206)<.7){const ah=h*(.35+.3*hash(o.e,s,207)),al=.8*PS,top=h*(.6+.3*hash(o.e,s,208));rect(Math.min(x,x+s*al),Y(ah+.2),Math.max(x,x+s*al),Y(ah-.15),c);rect(x+s*al-w*.8,Y(top),x+s*al+w*.8,Y(ah-.15),s<0?c:c2);}},
  bale(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const x=X(o.a),r=.7*PS;disc(x,Y(.7),r*1.1,r,lc([150,128,72],.8));disc(x-r*.2,Y(.75),r*.7,r*.7,lc([150,128,72],1.05));},
  fence(o){proj(o.d);const tall=zone(Math.floor((pos+o.d)/ZLEN)).name==='works';CL=PC;lightAt(o.d,o.a);const h=tall?2.2:1.15,x=X(o.a),c=lc(tall?[110,114,120]:[96,78,58]),w=Math.max(.5,.05*PS),ya=Y(h*.92),yb=Y(h*.45);
    rect(x-w,Y(h),x+w,PY,c);proj(o.d+o.e);const x2=X(o.a);line(x,ya,x2,Y(h*.92),c);line(x,yb,x2,Y(h*.45),c);if(tall)line(x,(ya+yb)/2,x2,(Y(h*.92)+Y(h*.45))/2,c);},
  rail(o){proj(o.d);CL=PC;lightAt(o.d,o.a,1.2);const x=X(o.a),c=lc([112,116,124]),c2=lc([78,80,86]),ta=Y(.78),ba=Y(.48);
    rect(x-Math.max(.5,.05*PS),ta,x+Math.max(.5,.05*PS),PY,c2);proj(o.d+o.e);vq(x,ta,Math.max(ba,ta+1),X(o.a),Y(.78),Math.max(Y(.48),Y(.78)+1),c);},
  lamp(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const z=zone(Math.floor((pos+o.d)/ZLEN)),x=X(o.a),w=Math.max(.5,.08*PS),c=lc([70,72,80]),top=Y(8.6),hx=X(o.a-o.c*2.3);
    rect(x-w,top,x+w,PY,c);rect(Math.min(x,hx),top-w,Math.max(x,hx),top+w,c);
    if(o.b<=.07||o.b<.13&&noise(t*9+o.e)<=.45)return;
    const rgb=lampRGB(z),hw=Math.max(.6,.35*PS);rect(hx-hw,top+w,hx+hw,top+w+Math.max(1,.16*PS),ec(rgb));
    glowAt(hx,top+w+1,Math.max(2.5,Math.min(60*U,1.7*PS+2*U)),rgb,.5*(1-FOG*.5));},
  sign(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const x=X(o.a),w=Math.max(.5,.04*PS),k=o.b;rect(x-w,Y(2.1),x+w,PY,lc([120,120,126]));
    lightAt(o.d,o.a,3.2);
    if(k<.3){const r=.38*PS;disc(x,Y(2.3),r,r,lc([220,40,40]));disc(x,Y(2.3),r*.68,r*.68,lc([236,236,236]));rect(x-r*.3,Y(2.38),x+r*.3,Y(2.22),lc([20,20,24]));}
    else if(k<.6){const r=.5*PS,cy=Y(2.35),c=lc([238,196,40]);tri(x-r,cy,x,cy-r,x+r,cy,c);tri(x-r,cy,x,cy+r,x+r,cy,c);rect(x-r*.12,cy-r*.45,x+r*.12,cy+r*.2,lc([20,20,24]));}
    else{const bw=1.5*PS,g=lc(k<.8?[28,112,72]:[36,84,190]),wt=lc([236,236,236]);rect(x-bw,Y(3.5),x+bw,Y(2),g);rect(x-bw*.8,Y(3.2),x+bw*.3,Y(3.02),wt);rect(x-bw*.8,Y(2.8),x-bw*.1,Y(2.62),wt);rect(x+bw*.5,Y(3.2),x+bw*.75,Y(2.4),wt);rect(x-bw*.8,Y(2.42),x+bw*.2,Y(2.26),wt);}},
  // A hoarding lit by its own lamps, with an advertisement made of a few blocks of colour.
  board(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const x=X(o.a),bw=4.6*PS,y0=Y(9),y1=Y(4.8),leg=lc([60,60,68]),e=o.e;
    for(const s of[-.6,.6])rect(x+s*bw-Math.max(.5,.1*PS),y1,x+s*bw+Math.max(.5,.1*PS),PY,leg);
    const fl=hash(e,1,210)<.25?(noise(t*7+e)>.3?1:.45):1,pal=[[255,70,190],[70,230,255],[255,190,60],[150,255,120],[255,90,70],[150,120,255]],c1=pal[Math.floor(hash(e,2,210)*6)],c2=pal[Math.floor(hash(e,3,210)*6)],bg=[c1[0]*.16,c1[1]*.16,c1[2]*.2];
    rect(x-bw-1,y0-1,x+bw+1,y1+1,leg);rect(x-bw,y0,x+bw,y1,ec(bg,fl));
    const hh=y1-y0,kind=Math.floor(hash(e,4,210)*3);
    if(kind===0){disc(x-bw*.5,(y0+y1)/2,hh*.3,hh*.3,ec(c1,fl));rect(x-bw*.05,y0+hh*.25,x+bw*.8,y0+hh*.4,ec(c2,fl));rect(x-bw*.05,y0+hh*.55,x+bw*.5,y0+hh*.68,ec(c2,fl*.7));}
    else if(kind===1){for(let i=0;i<5;i++)rect(x-bw*.85+i*bw*.36,y0+hh*(.2+.5*hash(e,i,211)),x-bw*.85+i*bw*.36+bw*.22,y1-hh*.14,ec(i&1?c1:c2,fl));}
    else{tri(x-bw*.8,y1-hh*.15,x-bw*.3,y0+hh*.15,x+bw*.2,y1-hh*.15,ec(c1,fl));rect(x+bw*.3,y0+hh*.2,x+bw*.85,y0+hh*.36,ec(c2,fl));rect(x+bw*.3,y0+hh*.5,x+bw*.7,y0+hh*.62,ec(c2,fl*.7));}
    glowAt(x,(y0+y1)/2,Math.min(70*U,bw*1.5),c1,.22*fl*(1-FOG*.5));},
  house(o){const h=3.1,len=7+5*o.b,dep=7,e=o.e,s=o.c,lat=o.a,wall=[[150,140,128],[120,128,140],[150,120,104],[110,130,118]][Math.floor(hash(e,s,220)*4)];
    proj(Math.max(.8,o.d)+len/2);lightAt(o.d+len/2,lat);
    if(!box(o.d,len,lat,dep,h,s,lc(wall,.6),lc(wall,.9)))return;
    const roof=lc([64,44,44],.8),roof2=lc([64,44,44],.55);
    // The roof: a slope toward the road and a gable over the end wall.
    wp(0,h);const ax=WXp,ay=WYp;wp(1,h);const bx=WXp,by=WYp,mid=(bnx+X(lat+s*dep))/2,rs=bns,rn=bny-(h+2.2)*rs;
    proj(o.d+len);const fm=X(lat+s*dep*.5),fr=PY-(h+2.2)*PS;proj(Math.max(.8,o.d));
    quad(ax,ay,bx,by,fm,fr,mid,rn,roof);
    if(o.d>=.8)tri(bnx,bny-h*bns,X(lat+s*dep),bny-h*bns,mid,rn,roof2);
    const n=2+Math.floor(hash(e,s,221)*2);
    for(let i=0;i<n;i++){const u=(i+.3)/n,on=hash(e,i,222)<.55;wallRect(u,u+.42/n,1,2.2,on?ec(hash(e,i,223)<.2?COOL:WARM,.9):lc([30,34,46]));}
    wallRect(.86,.95,0,2,lc([70,52,40]));
    if(hash(e,s,224)<.4){wp(.9,2.5);glowAt(WXp,WYp,Math.max(2,1.4*WSp),WARM,.4*(1-FOG*.5));}},
  barn(o){const h=5,len=14,dep=10,s=o.c,lat=o.a;proj(Math.max(.8,o.d)+len/2);lightAt(o.d+len/2,lat);
    if(!box(o.d,len,lat,dep,h,s,lc([112,50,42],.6),lc([112,50,42],.9)))return;
    wp(0,h);const ax=WXp,ay=WYp;wp(1,h);const bx=WXp,by=WYp,mid=(bnx+X(lat+s*dep))/2,rn=bny-(h+3)*bns;proj(o.d+len);const fm=X(lat+s*dep*.5),fr=PY-(h+3)*PS;proj(Math.max(.8,o.d));
    quad(ax,ay,bx,by,fm,fr,mid,rn,lc([70,72,80],.8));if(o.d>=.8)tri(bnx,bny-h*bns,X(lat+s*dep),bny-h*bns,mid,rn,lc([112,50,42],.5));
    wallRect(.35,.65,0,3.4,lc([60,30,26]));if(o.b<.6){wp(.5,4.2);rect(WXp-1,WYp-1,WXp+1,WYp+1,ec(WARM));glowAt(WXp,WYp,Math.max(2.5,2.4*WSp),WARM,.5*(1-FOG*.5));}},
  shop(o){const h=4,len=16,dep=9,s=o.c,lat=o.a,e=o.e,nc=o.b<.5?[255,70,190]:[70,230,255],wall=[84,84,96];proj(Math.max(.8,o.d)+len/2);lightAt(o.d+len/2,lat);
    if(!box(o.d,len,lat,dep,h,s,lc(wall,.6),lc(wall,.9)))return;
    const open=hash(e,s,230)<.75,fl=hash(e,s,231)<.3?(noise(t*8+e)>.35?1:.3):1;
    wallRect(.06,.94,.5,2.5,open?ec([236,226,196],.85):lc([24,28,40]));
    if(open)for(let i=1;i<5;i++)wallRect(i/5-.006,i/5+.006,.5,2.5,lc([40,40,48]));
    wallRect(.14,.86,2.85,3.6,ec(nc,fl));wallRect(.2,.5,3.05,3.4,ec([255,255,255],fl*.9));
    wp(.5,3.2);glowAt(WXp,WYp,Math.min(64*U,Math.max(3,5*WSp)),nc,.34*fl*(1-FOG*.5));},
  shed(o){const h=7+4*o.b,len=22+10*hash(o.e,o.c,240),dep=18,s=o.c,lat=o.a,wall=[96,100,110];proj(Math.max(.8,o.d)+len/2);lightAt(o.d+len/2,lat);
    if(!box(o.d,len,lat,dep,h,s,lc(wall,.55),lc(wall,.85)))return;
    for(let i=1;i<8;i++)wallRect(i/8-.004,i/8+.004,0,h,lc(wall,.6));
    const lit=hash(o.e,o.c,241)<.6;wallRect(.3,.52,0,4.2,lit?ec([240,214,150],.8):lc([40,44,54]));
    wp(.7,h-.8);rect(WXp-1,WYp,WXp+1,WYp+1,ec(COOL));glowAt(WXp,WYp+1,Math.min(50*U,Math.max(2.5,3*WSp)),COOL,.4*(1-FOG*.5));},
  stop(o){const s=o.c,lat=o.a;proj(Math.max(.8,o.d)+2);lightAt(o.d+2,lat);const c=lc([70,76,90]);
    proj(o.d+4.5);bfx=X(lat);bfy=PY;bfs=PS;proj(Math.max(.8,o.d));CL=PC;bnx=X(lat);bny=PY;bns=PS;
    wallRect(0,1,0,2.3,lc([40,52,70],.8));wallRect(.1,.9,.9,2.1,ec([150,190,220],.5));wallRect(0,1,2.3,2.5,c);wallRect(.02,.98,2.18,2.3,ec([236,244,255]));
    wallRect(0,.03,0,2.4,c);wallRect(.97,1,0,2.4,c);wallRect(.2,.8,.4,.5,c);
    wp(.5,2.1);glowAt(WXp,WYp,Math.max(2.5,3*WSp),COOL,.35*(1-FOG*.5));},
  pylon(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const x=X(o.a),h=30,c=pack(HAZE[0]*.4+4,HAZE[1]*.4+4,HAZE[2]*.4+8),bw=3.4*PS,ty=Y(h);
    line(x-bw,PY,x-bw*.12,ty,c);line(x+bw,PY,x+bw*.12,ty,c);
    for(const k of[.62,.78,.92]){const aw=(k<.9?7:4.5)*PS;line(x-aw,Y(h*k),x+aw,Y(h*k),c);}
    if(PS>1.2)for(let i=0;i<5;i++){const k0=i/5,k1=(i+1)/5;line(x-bw*(1-k0*.88),Y(h*k0),x+bw*(1-k1*.88),Y(h*k1),c);}
    if(noise(t*.9+o.e)>.45)rect(x-.5,ty-1,x+.5,ty,ec(RED));
    const ax=7*PS,ay=Y(h*.62);proj(o.d+o.e);const x2=X(o.a),a2=7*PS,y2=Y(h*.62);for(const k of[-1,1]){const mx=(x+k*ax+x2+k*a2)/2,my=(ay+y2)/2+Math.abs(ay-y2)*.2+2*U;line(x+k*ax,ay,mx,my,c);line(mx,my,x2+k*a2,y2,c);}},
  tank(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const x=X(o.a),r=(4+4*o.b)*PS,h=6+5*o.b;rect(x-r,Y(h),x+r,PY,lc([120,122,130],.7));rect(x-r,Y(h),x-r*.3,PY,lc([120,122,130],1));disc(x,Y(h),r,r*.16,lc([150,152,160]));},
  stack(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const x=X(o.a),h=40+25*o.b,w=Math.max(.5,1.3*PS),c=pack(HAZE[0]*.4+5,HAZE[1]*.4+5,HAZE[2]*.4+9);trap(Y(h),PY,x-w*.6,x+w*.6,x-w,x+w,c);
    const on=noise(t*.8+o.e)>.4;for(const k of[1,.55])if(on)rect(x-Math.max(.5,w*.6),Y(h*k),x+Math.max(.5,w*.6),Y(h*k)+1,ec(RED));},
  boat(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const x=X(o.a),c=o.b<.5?WARM:[120,255,170];rect(x-2*PS,Y(.8),x+2*PS,PY,pack(8,10,18));rect(x-.5,Y(2.4)-1,x+.5,Y(2.4),ec(c));
    for(let j=1;j<5*U;j++)if(noise(t*3+j*1.7+o.e)>.45)rect(x-.5+Math.round((noise(t*2+j)-.5)*2),PY+j,x+.5+Math.round((noise(t*2+j)-.5)*2),PY+j+1,ec(c,.5));},
  // A jungle tree leans over the road under a wide crown, with creepers hanging from it.
  jtree(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const x=X(o.a),h=10+9*o.b,s=o.c,g=[26,66,40],tw=Math.max(.5,.24*PS),tx=X(o.a-s*(1.5+2.5*hash(o.e,s,260))),ty=Y(h*.8),r=(4+3.5*hash(o.e,s,261))*PS;
    quad(x-tw,PY,x+tw,PY,tx+tw*.7,ty,tx-tw*.7,ty,lc([56,48,38]));
    disc(tx,Y(h),r,r*.6,lc(g,.5));disc(tx-r*.5,Y(h*.9),r*.7,r*.45,lc(g,.42));disc(tx+r*.5,Y(h*.93),r*.7,r*.45,lc(g,.6));disc(tx-s*r*.3,Y(h*.84),r*.75,r*.36,lc(g,.9));
    if(PS>1.5)for(let j=0;j<3;j++){const vx=tx+(hash(o.e,j,262)-.5)*r*1.6,vy=Y(h*.86),l=(2+5*hash(o.e,j,263))*PS;line(vx,vy,vx+Math.sin(t*.7+o.e+j)*.06*l,vy+l,lc([30,62,38],.7));}},
  fern(o){proj(o.d);CL=PC;lightAt(o.d,o.a);const x=X(o.a),l=(.7+.9*o.b)*PS,c=lc([34,86,48]),c2=lc([28,64,40]);for(let j=0;j<5;j++){const a=-1.2+j*.6;tri(x-l*.12,PY,x+l*.12,PY,x+Math.sin(a)*l,PY-Math.cos(a)*l*.9-l*.1,j&1?c:c2);}},
  // A cut bank of rock on the uphill side of a hill road, with a pine on top here and there.
  bank(o){const s=o.c,a=o.a,s0=pos+o.d,id=Math.round(s0/o.e),h0=bankH(s0),h1=bankH(s0+o.e),d0=Math.max(.8,o.d);
    proj(o.d+o.e);const fx=X(a),fx2=X(a+s*h1*.45),fy=PY,ft=Y(h1),fs=PS;
    proj(d0);CL=PC;lightAt(d0+2,a);const nx=X(a),nx2=X(a+s*h0*.45),nt=Y(h0);
    quad(nx,PY,fx,fy,fx2,ft,nx2,nt,lc([92,84,76],.72+.36*hash(id,s,313)));
    quad(nx2,nt,fx2,ft,fx2,ft+Math.max(1,.3*fs),nx2,nt+Math.max(1,.3*PS),lc([40,62,40]));
    if(hash(id,s,314)<.3&&o.d>1){LIFT=h0;DRAW.pine({d:o.d,a:a+s*(h0*.45+2),b:hash(id,s,315),c:s,e:0});LIFT=0;}},
  // One ring of a tunnel or a cave: two walls, two shoulders and the roof, between one station and the next.
  bore(o){
    const z=o.e,cave=z.name==='cave',d0=Math.max(.8,o.d),d1=o.d+TS;
    boreShape(pos+d1,cave);proj(d1);const fl=X(BL),fr=X(BR),fy=PY,fk=Y(BK),ft=Y(BH),fl2=X(BL*.55),fr2=X(BR*.55),fs=PS;
    boreShape(pos+d0,cave);proj(d0);CL=PC;const nl=X(BL),nr=X(BR),ny=PY,nk=Y(BK),nt=Y(BH),nl2=X(BL*.55),nr2=X(BR*.55),ns=PS;
    // No light from the sky in here: only our lamps and the tunnel's own.
    lightAt((d0+d1)/2,0);{const dm=cave?.7:.46;LR=(LR-AMB[0]*.7)*dm;LG=(LG-AMB[1]*.7)*dm;LB=(LB-AMB[2]*.7)*dm;}
    const base=cave?[84,74,66]:[104,104,108],k=cave?.6+.55*hash(o.b,1,306):o.b&1?.93:1,wall=lc(base,k),bev=lc(base,k*.8),top=lc(base,k*.62);
    quad(nl2,nt,fl2,ft,fr2,ft,nr2,nt,top);
    quad(nl,nk,fl,fk,fl2,ft,nl2,nt,bev);quad(nr,nk,fr,fk,fr2,ft,nr2,nt,bev);
    quad(nl,ny,fl,fy,fl,fk,nl,nk,wall);quad(nr,ny,fr,fy,fr,fk,nr,nk,wall);
    if(!cave){
      const tile=lc([132,132,126],k);quad(nl,ny-.2*ns,fl,fy-.2*fs,fl,fy-1.4*fs,nl,ny-1.4*ns,tile);quad(nr,ny-.2*ns,fr,fy-.2*fs,fr,fy-1.4*fs,nr,ny-1.4*ns,tile);
      if((o.b+1)%5===0)for(const[a,b]of[[fl,fl2],[fr,fr2]]){const lx=(a+b)/2,ly=(fk+ft)/2;rect(lx-.5*fs,ly-.12*fs,lx+.5*fs,ly+.12*fs,ec([255,196,110]));glowAt(lx,ly,Math.min(40*U,Math.max(2,1.6*fs)),[255,176,84],.45*(1-FOG*.5));}
    }else{
      // Stone hangs from the roof, and in some caves small lights live on the rock.
      if(hash(o.b,2,306)<.4){const xc=lerp(fl2,fr2,hash(o.b,3,306)),w=(.2+.4*hash(o.b,4,306))*fs;tri(xc-w,ft,xc+w,ft,xc,ft+(1+1.6*hash(o.b,5,306))*fs,top);}
      if(z.w>.3)for(let j=0;j<3;j++){const h1=hash(o.b,j,307);if(h1<.5&&Math.sin(t*(1+h1*3)+o.b+j)>-.3){const u=hash(o.b,j,308),up=h1<.22,x=up?lerp(fl2,fr2,u):j&1?fl:fr,y=up?ft:lerp(fk,fy,u*.7);rect(x-.5,y-.5,x+.5,y+.5,ec([120,255,226]));}}
    }},
  // The hillside a tunnel goes into, with the mouth left open.
  portal(o){
    const z=o.e,cave=z.name==='cave';boreShape(z.b0,cave);proj(o.d);CL=PC;lightAt(o.d,0);
    const MH=BH+7+7*z.w,out=60,mc=cave?[72,68,64]:[40,58,44],mt=lc(mc,.5),xl=X(BL),xr=X(BR),yk=Y(BK),yt=Y(BH),ym=Y(MH);
    lightAt(o.d,BL-16);const m=lc(mc,.85);lightAt(o.d,BR+16);const m2=lc(mc,.62);
    if(o.d>690)rect(xl,yt,xr,PY,pack(3,3,6));
    quad(X(BL-out),PY,xl,PY,xl,ym,X(BL-out*.4),ym,m);quad(X(BR+out),PY,xr,PY,xr,ym,X(BR+out*.4),ym,m2);
    rect(xl,ym,xr,yt,mt);tri(xl,yk,xl,yt,X(BL*.55),yt,mt);tri(xr,yk,xr,yt,X(BR*.55),yt,mt);
    if(cave)for(let j=1;j<5;j++){const yb=lerp(PY,ym,j/5+(hash(j,z.c,316)-.5)*.1),th=Math.max(1,.3*PS);rect(X(BL-out*(.3+.6*hash(j,z.c,317))),yb,xl,yb+th,m2);rect(xr,yb+th*2,X(BR+out*(.3+.6*hash(j,z.c,318))),yb+th*3,mt);}
    lightAt(o.d,0);
    for(let j=-7;j<=7;j++){const hx=hash(j,z.c,311);disc(X(j*9+hx*5),ym,(2+3.5*hx)*PS,(1.6+2.6*hash(j,z.c,312))*PS,j&1?m:m2);}
    if(!cave){const c=lc([150,150,146]),w=.55*PS,xa=X(BL*.55),xb=X(BR*.55);rect(xl-w,yk,xl,PY,c);rect(xr,yk,xr+w,PY,c);rect(xa,yt-w,xb,yt,c);quad(xl-w,yk,xl,yk,xa,yt,xa,yt-w,c);quad(xr+w,yk,xr,yk,xb,yt,xb,yt-w,c);}},
  parked(o){drawVehicle(o.d,o.a,o.b<.75?'car':'van',CARC[Math.floor(hash(o.e,o.c,250)*CARC.length)],o.c===WORLD.side?-1:1,false,o.e);},
};

/* ---------- what moves on the road ---------- */
const CARC=[[150,40,40],[40,70,140],[190,190,196],[34,34,40],[150,120,40],[40,110,90],[120,60,130],[200,120,50],[230,226,214]];
const VK={car:{w:1.8,h:1.42,l:4.3,top:.92},van:{w:2,h:2.1,l:5,top:2.1},truck:{w:2.5,h:3.5,l:10.5,top:3.5},bus:{w:2.55,h:3.1,l:11,top:3.1},rick:{w:1.35,h:1.75,l:2.7,top:1.75}};
const TYRE=pack(5,5,8);
// A vehicle is a box seen from one end: the far end first, then the side toward us, then the near end with its lamps.
// facing 1 is one coming toward us, so its near end is its front.
function drawVehicle(d,lat,kind,col,facing,lit,seed,brake){
  const v=VK[kind],d0=Math.max(.8,d),d1=d+v.l;if(d1<1.6)return;
  proj((d0+d1)/2);lightAt((d0+d1)/2,lat);
  const body=lc(col),side=lc(col,.72),dark=lc(col,.5),glass=lc([22,28,44]),hw=v.w/2,s=lat>carLat?-1:1,top=v.top;
  proj(d1);const fxc=X(lat),fs=PS,fy=PY;
  rect(fxc-hw*fs,fy-v.h*fs,fxc+hw*fs,fy-.25*fs,dark);
  proj(d0);CL=PC;const nxc=X(lat),ns=PS,ny=PY;
  bnx=nxc+s*hw*ns;bny=ny;bns=ns;bfx=fxc+s*hw*fs;bfy=fy;bfs=fs;
  if((bfx-bnx)*s>0){
    wallRect(0,1,.25,top,side);
    if(kind==='car'){wallRect(.2,.8,.92,1.42,dark);wallRect(.24,.76,1,1.36,glass);}
    else if(kind==='bus')wallRect(.04,.96,1.5,2.55,lit?ec([226,218,180],.62):glass);
    else if(kind==='truck'){const a=facing>0?0:.8;wallRect(a,a+.2,.3,2.7,lc(col,.9));wallRect(facing>0?.22:0,facing>0?1:.78,1,3.5,lc([150,150,156],.7));}
    else wallRect(facing>0?.05:.6,facing>0?.4:.95,top*.55,top*.9,glass);
    wallRect(.1,.24,0,.64,TYRE);wallRect(.74,.88,0,.64,TYRE);
  }
  if(d<.8)return;
  const l=nxc-hw*ns,r=nxc+hw*ns;
  rect(l,ny-.3*ns,l+hw*.4*ns,ny,TYRE);rect(r-hw*.4*ns,ny-.3*ns,r,ny,TYRE);
  rect(l,ny-top*ns,r,ny-.28*ns,body);
  if(kind==='car'){trap(ny-1.42*ns,ny-.92*ns,nxc-hw*.72*ns,nxc+hw*.72*ns,nxc-hw*.94*ns,nxc+hw*.94*ns,dark);trap(ny-1.36*ns,ny-.96*ns,nxc-hw*.64*ns,nxc+hw*.64*ns,nxc-hw*.82*ns,nxc+hw*.82*ns,glass);}
  else if(facing>0||kind==='bus')rect(l+hw*.14*ns,ny-top*.92*ns,r-hw*.14*ns,ny-top*.55*ns,kind==='bus'&&lit?ec([226,218,180],.5):glass);
  else if(kind==='truck'){rect(nxc-Math.max(.5,.03*ns),ny-top*ns,nxc+Math.max(.5,.03*ns),ny-.9*ns,dark);rect(l,ny-.9*ns,r,ny-.75*ns,lc([220,60,40]));}
  // Lamps: two at the corners, or one in the middle of a three-wheeler.
  const ly0=ny-.76*ns,ly1=ny-.58*ns,lw=Math.max(.6,.3*ns),one=kind==='rick'&&facing>0,xs=one?[nxc]:[l+lw*.7,r-lw*.7];
  if(!lit){lightAt(d0,lat,3);const c=lc(facing>0?[210,210,214]:[190,30,30]);for(const x of xs)rect(x-lw/2,ly0,x+lw/2,ly1,c);return;}
  if(facing>0){
    const k=Math.min(1,.45+8/PZ)*Math.min(1,PZ/7)*(1-FOG*.5),rad=U*(2+320/(PZ+8));
    for(const x of xs){rect(x-lw/2,ly0,x+lw/2,ly1,ec([255,246,220]));glowAt(x,(ly0+ly1)/2,rad,[255,236,196],k);}
  }else{
    const b=brake?1:.62;for(const x of xs){rect(x-lw/2,ly0,x+lw/2,ly1,ec(RED,b+.3));glowAt(x,(ly0+ly1)/2,U*(1.5+70/(PZ+6)),[255,40,30],.5*b*(1-FOG*.5));}
    rect(nxc-.25*ns,ny-.5*ns,nxc+.25*ns,ny-.38*ns,ec([200,200,176],.5));
    if(kind==='bus'||kind==='truck')for(const x of xs)rect(x-.5,ny-top*ns,x+.5,ny-top*ns+1,ec([255,150,40]));
  }
}
const SKIN=[[224,172,130],[190,136,96],[140,96,66],[96,64,46]],CLOTH=[[190,60,50],[50,90,170],[200,200,196],[40,44,56],[214,170,50],[60,140,100],[150,80,150],[230,120,60]];
// A rider seen from behind or in front, on a motorbike or a bicycle.
function drawRider(m,d){
  proj(d);CL=PC;lightAt(d,m.lat);const x=X(m.lat),s=PS,y=PY,moto=m.kind==='moto',front=m.v<0,col=lc(CLOTH[m.c1]),dark=lc([30,30,36]);
  rect(x-Math.max(.5,.06*s),y-.66*s,x+Math.max(.5,.06*s),y,TYRE);
  if(moto)rect(x-.22*s,y-1*s,x+.22*s,y-.42*s,lc(CARC[m.c2]));
  const sw=Math.sin(m.ph);
  if(moto){rect(x-.34*s,y-.92*s,x-.18*s,y-.36*s,dark);rect(x+.18*s,y-.92*s,x+.34*s,y-.36*s,dark);}
  else{rect(x-.2*s,y-.95*s,x-.08*s,y-.3*s-.16*s*sw,dark);rect(x+.08*s,y-.95*s,x+.2*s,y-.3*s+.16*s*sw,dark);}
  rect(x-.25*s,y-1.58*s,x+.25*s,y-.86*s,col);rect(x-.42*s,y-1.2*s,x+.42*s,y-1.1*s,dark);
  disc(x,y-1.74*s,.14*s,.15*s,moto?lc([36,36,44],1.2):lc(front?SKIN[m.c2%4]:[40,30,26]));
  if(front){if(moto){rect(x-.12*s,y-1.05*s,x+.12*s,y-.9*s,ec([255,246,220]));glowAt(x,y-.98*s,U*(2+260/(PZ+8)),[255,236,196],Math.min(1,.4+7/PZ)*Math.min(1,PZ/7)*(1-FOG*.5));}else rect(x-.5,y-1.02*s-1,x+.5,y-1.02*s,ec([255,246,220],.8));}
  else if(moto){rect(x-.12*s,y-.88*s,x+.12*s,y-.76*s,ec(RED));glowAt(x,y-.82*s,U*(1.5+50/(PZ+6)),[255,40,30],.4*(1-FOG*.5));}
  else if(noise(t*5+m.ph0)>.45)rect(x-.5,y-.9*s-1,x+.5,y-.9*s,ec(RED));
}
function drawPerson(m,d){
  proj(d);CL=PC;lightAt(d,m.lat);
  const x=X(m.lat),s=PS,sw=Math.sin(m.ph),moving=m.v!==0||m.cross,y=PY-(moving?Math.abs(sw)*.03*s:0),front=m.v<=0,C=CLOTH[m.c1];
  const shirt=lc(C),shade=lc(C,.66),pants=lc(m.c2&1?[40,46,70]:[34,34,40]),shoe=lc([18,18,22]),skin=lc(SKIN[m.c2%4]),hair=lc([36,28,24]),lw=Math.max(.5,.075*s),lift=moving?.14*s:0,ns=carLat>m.lat?1:-1;
  for(const q of[-1,1]){const fy=PY-Math.max(0,q*sw)*lift,lx=x+q*.1*s;rect(lx-lw,y-.9*s,lx+lw,fy-.07*s,pants);rect(lx-lw,fy-.07*s,lx+lw*1.2,fy,shoe);}
  rect(x-.2*s,y-1.46*s,x+.2*s,y-.86*s,shirt);
  // The half of a body away from our lamps is in its own shade.
  if(ns>0)rect(x-.2*s,y-1.46*s,x-.03*s,y-.86*s,shade);else rect(x+.03*s,y-1.46*s,x+.2*s,y-.86*s,shade);
  for(const q of[-1,1]){const ay=y-(.92+(moving?.1*q*sw:0))*s,ax=x+q*.24*s;rect(ax-lw*.8,y-1.43*s,ax+lw*.8,ay,shade);rect(ax-lw*.8,ay,ax+lw*.8,ay+.08*s,skin);}
  if(!front&&m.c2>5)rect(x-.15*s,y-1.4*s,x+.15*s,y-1.02*s,lc([64,74,54]));
  rect(x-.05*s,y-1.53*s,x+.05*s,y-1.46*s,skin);
  disc(x,y-1.63*s,.11*s,.125*s,front?skin:hair);if(front)disc(x,y-1.7*s,.115*s,.07*s,hair);
  if(m.vest){lightAt(d,m.lat,3);rect(x-.2*s,y-1.22*s,x+.2*s,y-1.12*s,lc([230,236,120]));}
  if(m.phone)rect(x+.2*s,y-1.2*s,x+.2*s+Math.max(1,.07*s),y-1.08*s,ec([190,220,255],.9));
}
// A dog, a cat or a deer, seen from the side when it crosses and end on when it goes along the road.
function drawBeast(m,d){
  proj(d);CL=PC;lightAt(d,m.lat);const hl=LR-AMB[0];
  const x=X(m.lat),s=PS*m.size,y=PY,B=m.kind==='deer'?{l:1.5,h:.95,b:.42,leg:.6,c:[120,88,60]}:m.kind==='cat'?{l:.46,h:.26,b:.14,leg:.13,c:m.c1&1?[36,34,36]:[190,120,60]}:{l:.72,h:.5,b:.24,leg:.26,c:[[120,84,50],[40,36,34],[200,180,150],[90,60,40]][m.c1%4]};
  const c=lc(B.c),c2=lc(B.c,.6),eye=(vx,vy)=>{if(hl>.12&&s>2.5)rect(vx-.5,vy-.5,vx+.5,vy+.5,ec(m.kind==='deer'?[255,230,170]:[180,255,140],Math.min(1,hl*4)));};
  if(m.sit){
    // Sitting and watching us come, with eyes that throw our own light back.
    const w=B.l*.42*s,h=B.h*1.5*s;trap(y-h,y,x-w*.5,x+w*.5,x-w,x+w,c);disc(x,y-h-w*.5,w*.75,w*.7,c);
    tri(x-w*.7,y-h-w*.9,x-w*.25,y-h-w*.9,x-w*.55,y-h-w*1.6,c);tri(x+w*.7,y-h-w*.9,x+w*.25,y-h-w*.9,x+w*.55,y-h-w*1.6,c);
    eye(x-w*.32,y-h-w*.55);eye(x+w*.32,y-h-w*.55);
    line(x+w,y-1,x+w*1.5,y-1-(.5+.5*Math.sin(t*2+m.ph0))*w*.6,c2);return;
  }
  const dir=m.cross?m.cross:(m.v<0?1:-1)*.001,len=m.cross?B.l*s:B.l*.4*s,sgn=dir>0?1:-1,sw=Math.sin(m.ph),bob=Math.abs(sw)*B.b*.12*s,top=y-(B.leg+B.b)*s-bob,bot=y-B.leg*s-bob,lw=Math.max(.5,B.b*.16*s);
  for(const[k,p]of[[-.42,1],[-.28,-1],[.3,-1],[.44,1]]){const lx=x+k*len*(m.cross?1:.6)+p*sw*B.leg*.5*s*(m.cross?1:0);rect(lx-lw,bot,lx+lw,y-(p*sw>0&&!m.cross?B.leg*.3*s:0),c2);}
  rect(x-len*.5,top,x+len*.5,bot,c);
  const hx=x+sgn*len*.5*(m.cross?1:0),hy=top-(m.kind==='deer'?.5:.12)*s,hr=B.b*.62*s;
  if(m.kind==='deer'){quad(hx-sgn*hr*.9,top+hr,hx,top+hr*.8,hx+sgn*hr*.6,hy,hx-sgn*hr*.3,hy,c);if(m.c1&1)for(const q of[-1,1]){line(hx,hy-hr,hx+q*hr*1.1,hy-hr*2.6,c2);line(hx+q*hr*.6,hy-hr*1.8,hx+q*hr*1.6,hy-hr*2,c2);}}
  disc(hx+sgn*hr*.4,hy,hr,hr*.85,c);
  tri(hx-hr*.3,hy-hr*.6,hx+hr*.2,hy-hr*.6,hx-hr*.1,hy-hr*1.5,c);tri(hx+sgn*hr*.9,hy-hr*.6,hx+sgn*hr*.5,hy-hr*.6,hx+sgn*hr*.8,hy-hr*1.4,c);
  if(m.cross){eye(hx+sgn*hr*.8,hy-hr*.15);}else if(m.v<0){eye(hx-hr*.35,hy-hr*.1);eye(hx+hr*.35,hy-hr*.1);}
  const tx=x-sgn*len*.5*(m.cross?1:0);line(tx,top+1,tx-sgn*hr*(m.cross?1.2:.2),top-(m.kind==='cat'?1.6:.9)*hr*(.6+.4*Math.sin(t*3+m.ph0)),c2);
}
const movers=[];
const MDRAW={veh:(m,d)=>drawVehicle(d,m.lat,m.type,CARC[m.c1],m.v<0?1:-1,true,m.c2,m.brake),rider:drawRider,person:drawPerson,beast:drawBeast};
function drawMover(o){const m=o.e;MDRAW[m.kind==='moto'||m.kind==='cycle'?'rider':m.kind==='dog'||m.kind==='cat'||m.kind==='deer'?'beast':m.kind](m,o.d);}
// Fireflies, leaves and moths: small things in the air beside the road.
const motes=[];
function drawMote(o){
  const p=o.e;proj(o.d);CL=PC;const x=X(p.lat),y=Y(p.h);
  if(p.kind==='fly'){if(Math.sin(t*p.rate+p.ph)>.2)rect(x-.5,y-.5,x+.5,y+.5,ec([190,255,110]));}
  else{lightAt(o.d,p.lat,p.kind==='moth'?1.6:1);const w=Math.max(.5,(p.kind==='leaf'?.08:.03)*PS);rect(x-w,y-w,x+w,y+w,lc(p.kind==='leaf'?[150,110,50]:[230,226,214]));}
}

/* ---------- events ---------- */
const stats={km:'0.0',met:0,events:0};
let warming=false,dist=0;
function log(text){if(warming)return;stats.events++;N.log(text);}
// Each kind of thing has its own clock, with gaps drawn from an exponential, so they bunch and thin out by themselves.
const SCHED={car:{m:16,f:5},pass:{m:120,f:50},slow:{m:150,f:60},cycle:{m:520,f:200},walker:{m:300,f:90},dog:{m:150,f:50},cat:{m:210,f:70},deer:{m:260,f:90},
  window:{m:2.5,f:1},meteor:{m:80,f:25},plane:{m:170,f:60},sat:{m:240,f:100},beam:{m:330,f:120},flies:{m:200,f:80},leaves:{m:130,f:45},moths:{m:160,f:50},jolt:{m:70,f:25},tune:{m:260,f:90}};
const nextEv={};for(const k in SCHED)nextEv[k]=expo(SCHED[k].f);
const meteors=[],planes=[];let beams=null,laneTo=WORLD.side*1.8,passing=null,caution=0,lastZone='';
const zoneNow=()=>zone(Math.floor(pos/ZLEN));
const ahead=(lat,a,b)=>movers.find(m=>Math.abs(m.lat-lat)<1.2&&m.s-pos>a&&m.s-pos<b);
const mk=(kind,s,lat,v,o)=>{if(kind!=='veh'&&kind!=='moto'&&kind!=='cycle'&&boreAt(s))return null;const m=Object.assign({kind,s,lat,v,ph:rr(0,6),ph0:rr(0,99),c1:ri(0,7),c2:ri(0,8),size:1,lane:lat,seen:false},o);movers.push(m);return m;};
const VNAME={car:'A car',van:'A van',truck:'A lorry',bus:'A bus',rick:'A three-wheeler',moto:'A motorbike'};
function fire(k){
  const sd_=WORLD.side,z=zoneNow().name;
  // Nobody walks in a tunnel, and nothing in the sky can be seen from one.
  if(under&&(k==='meteor'||k==='plane'||k==='sat'||k==='beam'))return;
  switch(k){
    case'car':{
      // Someone coming the other way: a point of light first, then two.
      const type=wpick([['car',6],['van',1.4],['truck',1.3],['bus',.8],['rick',z==='town'?1.5:.3],['moto',1]]);
      const s0=pos+rr(1100,2000);if(movers.some(m=>m.v<0&&Math.abs(m.s-s0)<150))break;
      mk(type==='moto'?'moto':'veh',s0,-sd_*(type==='moto'?1.6:1.8),-rr(10,16)*(type==='truck'||type==='bus'?.8:1),{type});break;
    }
    case'pass':{
      if(passing||movers.some(m=>m.lat*sd_<0&&m.v<0&&m.s-pos<1300)||movers.some(m=>m.s-pos<60&&m.s-pos>-30&&m.v>0))break;
      const type=wpick([['car',6],['van',1],['moto',1.5]]);
      mk(type==='moto'?'moto':'veh',pos-rr(40,70),-sd_*1.8,speed+rr(3,6),{type,over:true});log(VNAME[type]+' comes up behind and pulls out to overtake');break;
    }
    case'slow':{
      if(ahead(sd_*1.8,0,2400))break;
      const type=wpick([['truck',3],['bus',2],['van',2],['rick',z==='town'?3:.6],['car',1.5]]);
      mk('veh',pos+rr(600,1000),sd_*1.8,rr(5.5,8.5),{type,slow:true});break;
    }
    case'cycle':{const on=chance(.7);mk('cycle',pos+rr(350,600),(on?sd_:-sd_)*(RW-.55),(on?1:-1)*rr(3,5),{vest:chance(.4)});break;}
    case'walker':{
      // People keep to the edge of the road, alone or in twos, and some only stand there.
      const s0=pos+rr(280,560),side=chance(.5)?1:-1,n=wpick([[1,6],[2,1]]),v=chance(.12)?0:(chance(.5)?1:-1)*(chance(.15)?rr(2.6,3.4):rr(1.1,1.6)),town=z==='town';
      if(!town&&chance(.7))break;
      if(boreAt(s0))break;
      for(let i=0;i<n;i++)mk('person',s0+i*rr(.5,1.1),side*(RW+rr(.5,1.4)+i*.5),v,{vest:Math.abs(v)>2&&chance(.6),phone:v===0&&chance(.6)});break;
    }
    case'dog':{const side=chance(.5)?1:-1,st=chance(.3);mk('dog',pos+rr(260,500),side*(RW+rr(.6,1.6)),st?0:(chance(.5)?1:-1)*rr(1.8,3),{size:rr(.8,1.3),sit:st,crossAt:chance(.35)?rr(110,170):0});break;}
    case'cat':{const side=chance(.5)?1:-1;mk('cat',pos+rr(240,460),side*(RW+rr(.3,1.2)),0,{sit:true,crossAt:chance(.5)?rr(100,160):0});break;}
    case'deer':{if(z!=='forest'&&z!=='plain'&&z!=='fields')break;const side=chance(.5)?1:-1;mk('deer',pos+rr(300,520),side*(RW+rr(1.5,3)),0,{size:rr(.9,1.15),crossAt:chance(.6)?rr(130,190):0,stand:true});break;}
    case'window':{for(let i=ri(1,5);i>0&&wins.length;i--){const w=wins[Math.floor(R()*wins.length)];w.on=!w.on;sky32[w.i]=w.on?w.c:w.bc;}break;}
    case'meteor':{const a=rr(.5,1.2)*(chance(.5)?1:-1);meteors.push({x:rr(.05,.95),y:rr(.02,.3),vx:Math.sin(a)*rr(.5,.9),vy:Math.cos(a)*rr(.25,.5),age:0,life:rr(.4,.9),len:rr(10,26)});log('A shooting star');break;}
    case'plane':{const dir=chance(.5)?1:-1;planes.push({x:dir>0?-.05:1.05,y:rr(.04,.3),vx:dir*rr(.012,.03),vy:rr(-.003,.003),age:0,life:120,sat:false,ph:rr(0,9)});log('An aircraft crosses, blinking, on its way to the city');break;}
    case'sat':{const dir=chance(.5)?1:-1;planes.push({x:rr(.2,.8),y:rr(.03,.12),vx:dir*rr(.01,.016),vy:rr(.004,.01),age:0,life:rr(25,40),sat:true,ph:0});break;}
    case'beam':{if(beams)break;beams={age:0,life:rr(30,70),list:Array.from({length:ri(1,3)},()=>({az:rr(-.2,.2),ph:rr(0,6),rate:rr(.15,.4),sw:rr(.3,.7),c:pick([[120,200,255],[255,150,220],[255,230,170]])}))};log('Searchlights sweep the sky over the city');break;}
    case'flies':{if(z==='town'||z==='works'||z==='desert'||z==='causeway')break;const s0=pos+rr(150,300);if(boreAt(s0)||boreAt(s0+160))break;const side=chance(.5)?1:-1;for(let i=ri(14,40);i>0;i--)motes.push({kind:'fly',s:s0+rr(0,160),lat:side*(RW+rr(1,22)),h:rr(.3,2.6),ph:rr(0,9),rate:rr(1.5,4),vx:0,vs:0,off:rr(0,99)});log('Fireflies in the grass beside the road');break;}
    case'leaves':{const s0=pos+rr(60,140),dir=chance(.5)?1:-1;for(let i=ri(8,26);i>0;i--)motes.push({kind:'leaf',s:s0+rr(0,90),lat:-dir*rr(4,14),h:rr(.05,1.2),ph:rr(0,9),rate:1,vx:dir*rr(2,5),vs:rr(-1,1),off:rr(0,99)});log(z==='desert'?'A gust blows grit across the road':'A gust sends leaves across the road');break;}
    case'moths':{for(let i=ri(5,16);i>0;i--)motes.push({kind:'moth',s:pos+rr(15,70),lat:carLat+rr(-3,3),h:rr(.5,2.2),ph:rr(0,9),rate:1,vx:rr(-1,1),vs:rr(-2,2),off:rr(0,99)});break;}
    case'jolt':bumpV+=rr(10,28)*U*(chance(.5)?1:-1);swingV+=rr(-.6,.6);break;
    case'tune':{if(WORLD.car.unit==='radio'){radio.to=rr(88,107);log('The radio slides along the dial to another station');}else if(WORLD.car.unit==='tape'||WORLD.car.unit==='apps'){radio.seed=rr(0,99);trackT=0;log(WORLD.car.unit==='tape'?'The tape runs on into the next song':'The next song comes on');}break;}
  }
}
let bumpV=0,steer=0,swing=0,swingV=0,cabL=[0,0,0],glare=0,under=null,trackT=0;
function update(dt){
  t+=dt;
  for(const k in SCHED){nextEv[k]-=dt;if(nextEv[k]<=0){nextEv[k]=expo(SCHED[k].m);fire(k);}}
  const sd_=WORLD.side,z=zoneNow();
  if(z.name!==lastZone){if(lastZone)log(ZLOG[z.name]);lastZone=z.name;}
  const ub=boreAt(pos);if(ub!==under){log(ub?(ub.name==='cave'?'Into the cave, and the sky is gone':'Into the tunnel, lamps sliding overhead'):'Out under the sky again');under=ub;}
  trackT+=dt;radio.f+=clamp(radio.to-radio.f,-3*dt,3*dt);
  /* our own driving */
  // Slow for what is in the lane ahead, and pull out round it once the other lane is clear a long way down.
  let want=WORLD.cruise*({town:.62,works:.8,forest:.9,coast:.92}[z.name]||1)*(.94+.12*fbm(t*.02+WORLD.off[0]));
  const lead=ahead(laneTo,2,140),other=movers.some(m=>m.lat*sd_<0&&m.v<0&&m.s-pos>-10&&m.s-pos<460);
  if(lead){const gap=lead.s-pos;want=Math.min(want,lead.v+(gap-14)*.35);if(!passing&&lead.slow&&gap<26&&!other&&!boreAt(pos)&&laneTo*sd_>0){passing=lead;laneTo=-sd_*1.8;log('We pull out to pass '+VNAME[lead.type].toLowerCase());}}
  if(passing){want=WORLD.cruise+3;if(passing.s-pos<-9||!movers.includes(passing)){passing=null;laneTo=sd_*1.8;}}
  caution=Math.max(0,caution-dt);if(caution>0)want=Math.min(want,7);
  speed+=clamp(want-speed,-2.4*dt,1*dt);if(speed<2)speed=2;
  pos+=speed*dt;dist+=speed*dt;stats.km=(dist/1000).toFixed(1);
  // Ease away from a cyclist or someone on foot at our edge.
  let nudge=0;for(const m of movers){const d=m.s-pos;if(d>-4&&d<45&&(m.kind==='cycle'||m.kind==='person'||m.kind==='dog')&&m.lat*sd_>0&&m.lat*sd_<RW+1)nudge=.9;}
  const lt=laneTo-sd_*nudge*(passing?0:1),dl=clamp(lt-carLat,-1.1*dt,1.1*dt);carLat+=dl;
  const curv=(theta(pos+14)-theta(pos+2))/12;
  steer+=((curv*90+dl/(dt||1)*.12)-steer)*Math.min(1,dt*6);
  pitch+=((elev(pos+6)-elev(pos-2))/8-pitch)*Math.min(1,dt*3);
  // The car rides its springs: a little all the time, and a jolt now and then.
  bumpV+=(-bump*120-bumpV*11)*dt+(noise(pos*.3)-.5)*30*U*dt*(speed/14);bump+=bumpV*dt;
  swingV+=(-swing*22-swingV*.9-(speed*speed*curv+dl/(dt||1))*3.2)*dt;swing+=swingV*dt;
  /* everyone else */
  let dip=0,gl=0;
  for(let i=movers.length-1;i>=0;i--){
    const m=movers[i];let d=m.s-pos;
    if(m.kind==='veh'||m.kind==='moto'){
      // Traffic keeps its lane, slows behind what is in front of it, and an overtaker moves back in once it is clear of us.
      if(m.over&&d>26){m.lane=sd_*1.8;m.over=false;}
      m.lat+=clamp(m.lane-m.lat,-1.2*dt,1.2*dt);
      m.brake=false;
      if(m.v>0){const fr=movers.find(o=>o!==m&&Math.abs(o.lat-m.lat)<1.2&&o.s>m.s&&o.s-m.s<30);if(fr&&fr.v<m.v){m.v=Math.max(fr.v,m.v-4*dt);m.brake=true;}if(m.slow&&Math.abs(m.lat-carLat)<1.2&&d<10&&d>0)m.v=Math.max(m.v,speed);}
      if(m.v<0){const fr=movers.find(o=>o!==m&&o.v<0&&o.v>m.v&&Math.abs(o.lat-m.lat)<1.2&&o.s<m.s&&m.s-o.s<26);if(fr)m.v=fr.v;}
      if(m.v<0&&d<300&&d>0){dip=1;gl=Math.max(gl,smooth(300,20,d)*smooth(2,12,d));if(!m.seen&&d<60){m.seen=true;stats.met++;}}
    }else{
      m.ph+=dt*(m.kind==='cycle'?9:m.kind==='person'?Math.abs(m.v)*4.6:m.cross?16:Math.abs(m.v)*5);
      // An animal may make up its mind to cross while we are still a long way off, and we ease off for it.
      if(m.crossAt&&d<m.crossAt&&d>60){m.cross=m.lat>0?-1:1;m.crossAt=0;m.sit=false;m.stand=false;caution=2.5;log(m.kind==='deer'?'A deer bounds across the road ahead':m.kind==='cat'?'A cat darts across the road, eyes shining':'A dog trots across the road ahead');}
      if(m.cross){m.lat+=m.cross*(m.kind==='deer'?7:m.kind==='cat'?6:3.6)*dt;if(Math.abs(m.lat)>RW+3+m.ph0%3){m.cross=0;m.v=0;m.sit=m.kind==='cat';m.stand=true;}}
    }
    m.s+=m.v*dt;d=m.s-pos;
    if(d<-90||d>3000||m.v>0&&!m.slow&&d>2400)movers.splice(i,1);
  }
  beam+=((dip?.72:1)-beam)*Math.min(1,dt*4);glare+=(gl-glare)*Math.min(1,dt*6);
  for(let i=motes.length-1;i>=0;i--){const p=motes[i];p.s+=p.vs*dt;p.lat+=(p.vx+(noise(t*.7+p.off)-.5)*2.4)*dt;p.h=Math.max(.03,p.h+(noise(t*.9+p.off+40)-.5)*1.6*dt);if(p.s-pos<-2||p.kind==='leaf'&&Math.abs(p.lat)>30)motes.splice(i,1);}
  for(const list of[meteors,planes])for(let i=list.length-1;i>=0;i--){const o=list[i];o.age+=dt;o.x+=o.vx*dt;o.y+=o.vy*dt;if(o.age>o.life||o.x<-.1||o.x>1.1)list.splice(i,1);}
  if(beams){beams.age+=dt;if(beams.age>beams.life)beams=null;}
  // Signs on the towers stutter, and masts blink.
  for(const n of neons)if((n.next-=dt)<=0){n.on=!n.on||chance(.7);n.next=n.on?expo(9):rr(.05,.5);for(const i of n.px)sky32[i]=n.on?n.c:n.bc;}
  for(const b of beacons){const on=Math.sin(t*b.rate*3+b.ph)>.55;sky32[b.i]=on?0xff2830ff:b.bc;}
}
const ZLOG={jungle:'Jungle closes over the road',hills:'The road climbs into hill country',causeway:'A causeway, with water on both sides',tunnel:'Hills ahead, and the road goes under them',cave:'Rock ahead, and a cave mouth over the road',plain:'Open grassland on both sides',forest:'The road runs into forest',desert:'Dry country, sand and scrub',coast:'Water beside the road, and the city mirrored in it',fields:'Farmland, furrows running off into the dark',town:'A roadside town, lamps over the road',works:'Sheds and yards, the edge of something industrial'};

/* ---------- the inside of the car ---------- */
// The dashboard, pillars, roof and mirror are painted once. The wheel, the dials, the screen and whatever hangs
// from the mirror are drawn over them each frame.
let dashY,MIR=null,SCR=null,WH=null,CLK=null,GCL=null,mb=null,REAR=null;
function paintCabin(){
  cab=new Uint32Array(W*H);target(cab,W,H);
  const ds=-WORLD.side,tr=WORLD.car.trim,G=WORLD.car.glow,tall=H>W;
  // Eight shades of the trim, from deep shadow to where the sky lights it, with a dither between neighbours.
  const TN=[.34,.54,.76,1,1.28,1.6,2,2.5].map(v=>{const k=Math.max(0,v-.8)*.16;return pack(tr[0]*v+HORZ[0]*k,tr[1]*v+HORZ[1]*k,tr[2]*v+HORZ[2]*k*1.2);});
  const sh=(v,x,y)=>{const f=clamp(v,0,.999)*7,i=f|0;return TN[i+(f-i>B4[(y&3)<<2|(x&3)]?1:0)];};
  const gl=k=>pack(G[0]*k,G[1]*k,G[2]*k),ink=pack(6,7,11);
  const base=H*(tall?.8:.775),xw=Math.round(cx+ds*W*(tall?.2:.25)),r=Math.round(tall?W*.3:Math.min(W*.16,H*.25)),lit=[];
  WH={x:xw,y:H-Math.round(r*.36),r};
  // The dashboard has a padded top that catches the sky, a shadow under its lip, a thin strip of coloured light
  // along the face, and a face that darkens toward the floor.
  const band=Math.max(4,Math.round(H*.03)),strip=band+3;
  dashY=new Int16Array(W);let ymax=0;
  for(let x=0;x<W;x++){
    // It rises in a hood over the dials and turns up toward the pillars.
    const u=(x-cx)/W,q=(x-xw)/(r*1.05),y=clamp(Math.round(base-H*.05*Math.exp(-q*q*q*q)-H*.035*(2*u)*(2*u)),0,H-1);
    dashY[x]=y;if(y>ymax)ymax=y;
    for(let yy=y;yy<H;yy++){
      const j=yy-y,i=yy*W+x;let c;
      if(j===0)c=TN[6];
      else if(j<band){c=sh(.78-.3*j/band,x,yy);lit.push(i);}
      else if(j<band+2)c=TN[0];
      else if(j===strip)c=gl(.6);
      else if(j<strip+4)c=B4[(yy&3)<<2|(x&3)]<.62-(j-strip)*.17?gl(.2):sh(.5,x,yy);
      else c=sh(.6-.34*(j-band)/(H-y-band+1)-.1*Math.abs(u),x,yy);
      cab[i]=c;
    }
    lit.push(y*W+x);
  }
  cabLit=Int32Array.from(lit);yBot=Math.min(H,ymax+1);
  const dY=x=>dashY[clamp(Math.round(x),0,W-1)];
  // The dials sit in a dark panel under the hood.
  const gy=WH.y-Math.round(r*.56);GCL={x:xw,y:gy,r:Math.max(5,Math.round(r*.25))};
  disc(xw,gy-1,r*.9,r*.37,TN[4]);disc(xw,gy,r*.88,r*.36,ink);
  // The middle of the dashboard: a screen or a radio or a tape deck, or none, set in a panel with knobs and switches under it.
  SCR=null;CLK=null;
  const unit=WORLD.car.unit,sw=Math.round(Math.max(40,W*(unit==='apps'?.17:.15))),sh_=Math.round(sw*(unit==='radio'||unit==='tape'?.44:.58)),ucx=Math.round(cx-ds*W*.08),uy=dY(ucx)+strip+Math.round(H*.024),pd=Math.round(4*U),sx=Math.round(ucx-sw/2);
  rect(sx-pd,uy-pd,sx+sw+pd,H,TN[1]);rect(sx-pd,uy-pd,sx+sw+pd,uy-pd+1,TN[4]);rect(sx-pd,uy-pd,sx-pd+1,H,TN[3]);rect(sx+sw+pd-1,uy-pd,sx+sw+pd,H,TN[0]);
  if(unit!=='none'){rect(sx-1,uy-1,sx+sw+1,uy+sh_+1,ink);SCR={x:sx,y:uy,w:sw,h:sh_};}
  else for(let j=0;j<4;j++)rect(sx+2,uy+2+j*4,sx+sw-2,uy+3+j*4,TN[0]);
  {const y0=(SCR?uy+sh_:uy+16)+3,kr=Math.max(2,Math.round(2.6*U)),ky=y0+4,n=WORLD.car.knobs;
    for(let j=0;j<7;j++)rect(sx+2+j*(sw-4)/7,y0,sx+4+j*(sw-4)/7,y0+1,gl(j===2?1:.3));
    for(let j=0;j<n;j++){const kx=ucx+(j-(n-1)/2)*kr*4;disc(kx,ky+kr,kr+1,kr+1,TN[4]);disc(kx,ky+kr,kr,kr,TN[0]);rect(kx-.5,ky,kx+.5,ky+kr,gl(.8));}
    if(WORLD.car.hazard){const hx=ucx+(n+1)*kr*2+kr;tri(hx-kr,ky+kr*1.8,hx+kr,ky+kr*1.8,hx,ky+.2*kr,pack(170,36,36));}}
  // Round air vents, each with three slats.
  for(const vx of[sx-pd-12*U,sx+sw+pd+12*U,cx-ds*W*.455]){if(Math.abs(vx-xw)<r+9*U)continue;const vr=Math.max(5,8*U),vy=dY(vx)+strip+Math.round(H*.022)+vr;
    disc(vx,vy,vr,vr,TN[5]);disc(vx,vy,vr-1,vr-1,ink);for(const o of[-.38,0,.38])rect(vx-vr*Math.sqrt(1-o*o)+1.5,vy+o*vr,vx+vr*Math.sqrt(1-o*o)-1.5,vy+o*vr+1,TN[2]);}
  // The glovebox on the far side, with a handle, and sometimes a clock above it.
  {const g0=Math.round(cx-ds*W*.2),g1=Math.round(cx-ds*W*.41),a=Math.min(g0,g1),b=Math.max(g0,g1),gy0=dY(a)+strip+Math.round(H*.085);
    rect(a,gy0,b,gy0+1,TN[0]);rect(a,gy0+1,b,gy0+2,TN[4]);rect(a,gy0,a+1,H,TN[0]);rect(b-1,gy0,b,H,TN[0]);rect(a+(b-a)*.4,gy0+H*.03,a+(b-a)*.6,gy0+H*.03+2,TN[5]);
    if(WORLD.car.clock){const qx=Math.round((a+b)/2-9),qy=dY(qx)+strip+Math.max(7,Math.round(H*.022));rect(qx-3,qy-3,qx+20,qy+8,ink);rect(qx-3,qy-3,qx+20,qy-2,TN[3]);CLK={x:qx,y:qy};}}
  // The pillar on our side is the nearer and the wider one. Then the roof.
  quad(cx+ds*W*.4,-1,cx+ds*W*1.2,-1,cx+ds*W*1.2,base,cx+ds*W*.53,base,TN[0]);line(cx+ds*W*.4,0,cx+ds*W*.53,base,TN[3]);
  quad(cx-ds*W*.46,-1,cx-ds*W*1.2,-1,cx-ds*W*1.2,base,cx-ds*W*.62,base,TN[0]);
  for(let x=0;x<W;x++){const u=(x-cx)/W,h=Math.round(H*(.026+.04*(2*u)*(2*u)));for(let y=0;y<h;y++)cab[y*W+x]=y===h-1?TN[3]:TN[0];}
  // The mirror, on a short stem. What it shows is drawn into a small picture of its own each frame.
  const mw=Math.round(Math.max(48,W*.2)),mh=Math.round(mw*.27),mx0=Math.round(cx-ds*W*.1-mw/2),my0=Math.round(H*.07);
  rect(mx0+mw/2-1.5,0,mx0+mw/2+1.5,my0,TN[1]);rect(mx0-2,my0-2,mx0+mw+2,my0+mh+2,TN[1]);rect(mx0-2,my0-2,mx0+mw+2,my0-1,TN[4]);
  MIR={x:mx0,y:my0,w:mw,h:mh};mb=new Uint32Array(mw*mh);
  skyCol(Math.PI,.5);const up=[SC[0],SC[1],SC[2]];skyCol(Math.PI,.03);REAR=[up,[SC[0],SC[1],SC[2]]];
}
function ring(x0,y0,r,a0,a1,c){for(let a=a0;a<=a1;a+=.9/r){const x=Math.round(x0+Math.cos(a)*r),y=Math.round(y0+Math.sin(a)*r);if(x>=0&&x<W&&y>=0&&y<H)fb[y*W+x]=c;}}
// Small numerals, three pixels wide, for the clock and the radio.
const DG=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001001001001','111101111101111','111101111001111'],BADGE=['00100','01010','10001','10001','11111','10001','10001'];
function num(str,x,y,c){
  x=Math.round(x);y=Math.round(y);
  for(const ch of str){
    if(ch===' '){x+=2;continue;}
    if(ch==='.'||ch===':'){if(ch===':')rect(x,y+1,x+1,y+2,c);rect(x,y+(ch==='.'?4:3),x+1,y+(ch==='.'?5:4),c);x+=2;continue;}
    const g=DG[+ch];if(g)for(let i=0;i<15;i++)if(g[i]==='1')rect(x+i%3,y+(i/3|0),x+i%3+1,y+(i/3|0)+1,c);x+=4;
  }
}
const APPC=[[255,96,96],[96,200,255],[120,230,130],[255,204,84],[200,124,255],[255,140,204],[124,164,255],[236,236,236]];
function drawUnit(gc,gd){
  const s=SCR;if(!s)return;
  const u=WORLD.car.unit,x=s.x,y=s.y,w=s.w,h=s.h,white=pack(220,224,236);
  rect(x,y,x+w,y+h,pack(5,9,20));
  if(u==='map'){
    // The road ahead as a line, with the city as a dot at the top.
    const kz=(h-5)/gZ[86],bx=x+w/2,by=y+h-3;let px0=bx,py0=by;
    for(let i=2;i<=86;i+=3){const xx=clamp(bx+gX[i]*kz*1.6,x+1,x+w-2),yy=by-gZ[i]*kz;line(px0,py0,xx,yy,gd);px0=xx;py0=yy;}
    rect(bx-1,by-1,bx+1,by+1,gc);const cxx=clamp(bx-Math.tan(yaw)*w,x+1,x+w-2);if(Math.sin(t*3)>0)rect(cxx-.5,y+1,cxx+.5,y+2,white);
  }else if(u==='radio'){
    // A dial with a needle, the frequency in numerals, and a few bars that move with the music.
    const tuning=Math.abs(radio.to-radio.f)>.05,by=y+h-5;
    num(radio.f.toFixed(1),x+3,y+3,gc);
    rect(x+3,by,x+w-3,by+1,gd);for(let j=0;j<=10;j++)rect(x+3+j*(w-7)/10,by-(j%5?1:2),x+4+j*(w-7)/10,by,gd);
    const nx=x+3+(radio.f-87)/21*(w-7);rect(nx,by-4,nx+1,by+2,pack(255,70,60));
    for(let j=0;j<7;j++){const bh=1+Math.round((tuning?hash(j,Math.floor(t*20),401)*.3:noise(t*(2.2+j*.5)+j*13+radio.seed))*(h*.42)),bx=x+w-4-(7-j)*3;rect(bx,y+3+h*.42-bh,bx+2,y+3+h*.42,j>4?gd:gc);}
  }else if(u==='apps'){
    // A screen of app tiles, with the time at the side and a song playing along the bottom.
    const d=new Date(),sz=Math.max(3,Math.round(h*.19)),gap=Math.max(1,Math.round(sz*.5)),x0=x+17,cols=Math.max(2,Math.floor((w-19)/(sz+gap)));
    num(N.p2(d.getHours())+':'+N.p2(d.getMinutes()),x+2,y+2,white);
    for(let j=0;j<3;j++)rect(x+3,y+11+j*(sz*.7+1),x+3+sz*.7,y+11+j*(sz*.7+1)+sz*.7,pack(50,60,90));
    for(let rw=0;rw<2;rw++)for(let cl=0;cl<cols;cl++){const c=APPC[(rw*cols+cl+WORLD.car.knobs*3)%8],ax=x0+cl*(sz+gap),ay=y+3+rw*(sz+gap);rect(ax,ay,ax+sz,ay+sz,pack(c[0]*.8,c[1]*.8,c[2]*.8));rect(ax+1,ay+1,ax+sz-1,ay+2,pack(c[0],c[1],c[2]));}
    const py=y+h-4,k=(trackT/200)%1;rect(x0,py,x+w-3,py+1,pack(40,48,74));rect(x0,py,x0+(x+w-3-x0)*k,py+1,gc);rect(x0-5,py-1,x0-2,py+2,gc);
  }else{
    // A tape deck: two reels that turn, and a counter.
    const rr_=h*.27,cy=y+h*.48,sp=trackT*2.2;
    rect(x+w*.12,y+h*.14,x+w*.88,y+h*.82,pack(16,18,28));
    for(const q of[.32,.68]){const rx=x+w*q;ring(rx,cy,rr_,0,6.3,gd);ring(rx,cy,rr_*.35,0,6.3,white);for(let j=0;j<3;j++){const a=sp*(q<.5?1:1.25)+j*2.094;line(rx+Math.cos(a)*rr_*.4,cy+Math.sin(a)*rr_*.4,rx+Math.cos(a)*rr_*.9,cy+Math.sin(a)*rr_*.9,gd);}}
    rect(x+w*.32,cy-rr_-1,x+w*.68,cy-rr_,pack(70,50,40));
    num(String(Math.floor(trackT*1.5)%1000).padStart(3,'0'),x+w-14,y+h-7,gc);rect(x+2,y+h-4,x+4,y+h-2,pack(255,60,50));
  }
}
// What is left on the dashboard. Each thing is drawn where it stands, dim, because the car is dark inside.
const IPK=.52+.5*Math.max(AMB[0],AMB[1],AMB[2]);
const ip=(r,g,b)=>pack(r*IPK,g*IPK,b*IPK*1.08);
const ITEM={
  duck(x,y,q){disc(x,y-2.2*q,3*q,2.4*q,ip(214,170,34));disc(x+2*q,y-5*q,1.8*q,1.8*q,ip(226,184,44));rect(x+3.5*q,y-5*q,x+4.8*q,y-4.2*q,ip(220,104,34));rect(x+2.3*q,y-5.7*q,x+2.3*q+1,y-5.7*q+1,pack(8,8,10));},
  plant(x,y,q){trap(y-3.4*q,y,x-2.4*q,x+2.4*q,x-1.8*q,x+1.8*q,ip(128,66,46));for(let j=0;j<5;j++){const a=-1.1+j*.55+swing*.7,l=(4+(j&1)*1.6)*q;tri(x-q*.8,y-3.4*q,x+q*.8,y-3.4*q,x+Math.sin(a)*l,y-3.4*q-Math.cos(a)*l,j&1?ip(34,96,56):ip(46,124,68));}},
  // A paper cup, still hot.
  cup(x,y,q){trap(y-5.2*q,y,x-2*q,x+2*q,x-1.5*q,x+1.5*q,ip(200,196,186));rect(x-1.9*q,y-3.6*q,x+1.9*q,y-1.8*q,ip(128,86,58));rect(x-2.2*q,y-5.9*q,x+2.2*q,y-5.1*q,ip(70,58,52));
    for(let j=0;j<12;j++){const k=(t*.3+j/12)%1,xi=Math.round(x+Math.sin(k*5+j*2+t*.5)*3.2*q*k),yi=Math.round(y-6.2*q-k*10*q),b=(1-k)*(1-k)*52|0;if(xi>=0&&xi<W&&yi>=0&&yi<H)addPx(yi*W+xi,b,b,b);}},
  // A dog whose head nods with the road.
  bobble(x,y,q){const nod=clamp(bump/U*.7+swing*3,-1.7,1.7)*q,hx=x+2*q+nod*.5,hy=y-5.2*q+Math.abs(nod)*.4;rect(x-2.6*q,y-3.2*q,x+2*q,y-.9*q,ip(136,96,60));rect(x-2.4*q,y-1*q,x-1.4*q,y,ip(110,76,48));rect(x+.8*q,y-1*q,x+1.8*q,y,ip(110,76,48));
    disc(hx,hy,2.5*q,2.1*q,ip(156,112,70));rect(hx-2.8*q,hy-1.4*q,hx-1.8*q,hy+1.2*q,ip(96,64,40));rect(hx+1.9*q,hy+.2*q,hx+2.9*q,hy+1*q,pack(10,10,12));rect(hx+.4*q,hy-.8*q,hx+.4*q+1,hy-.8*q+1,pack(10,10,12));},
  // A lucky cat with a paw that waves.
  cat(x,y,q){const wv=Math.sin(t*2.3)*1.3*q,wt=ip(226,222,210);disc(x,y-2.4*q,2.7*q,2.4*q,wt);disc(x,y-6*q,2.3*q,2*q,wt);tri(x-2.2*q,y-7*q,x-.8*q,y-7.4*q,x-1.9*q,y-8.8*q,wt);tri(x+2.2*q,y-7*q,x+.8*q,y-7.4*q,x+1.9*q,y-8.8*q,wt);
    rect(x-1.7*q,y-4.5*q,x+1.7*q,y-3.9*q,ip(210,50,50));rect(x-.6*q,y-3.2*q,x+.6*q,y-1.8*q,ip(230,190,60));rect(x+2.2*q,y-7.4*q-wv,x+3.4*q,y-4.6*q-wv,wt);
    rect(x-1.1*q,y-6.3*q,x-1.1*q+1,y-6.3*q+1,pack(10,10,12));rect(x+.9*q,y-6.3*q,x+.9*q+1,y-6.3*q+1,pack(10,10,12));},
  tapes(x,y,q,it){const C=[[64,64,76],[156,64,54],[54,96,136],[156,136,64],[96,64,126],[64,126,96]];for(let j=0;j<3;j++){const c=C[(it.c+j*2)%6],o=(j-1)*.7*q;rect(x-4*q+o,y-(j+1)*1.7*q,x+4*q+o,y-j*1.7*q,ip(c[0],c[1],c[2]));rect(x-2.6*q+o,y-(j+1)*1.7*q+.5*q,x+2.6*q+o,y-(j+1)*1.7*q+.5*q+1,ip(220,214,196));}},
  shades(x,y,q){rect(x-4.4*q,y-2.2*q,x-.6*q,y-.2*q,pack(10,10,16));rect(x+.6*q,y-2.2*q,x+4.4*q,y-.2*q,pack(10,10,16));rect(x-.6*q,y-2*q,x+.6*q,y-1.5*q,pack(44,44,54));rect(x-3.8*q,y-1.8*q,x-3.8*q+1,y-1.8*q+1,pack(100,108,150));rect(x+1.2*q,y-1.8*q,x+1.2*q+1,y-1.8*q+1,pack(100,108,150));},
  tissues(x,y,q,it){const c=[[150,172,204],[204,162,172],[162,204,172]][it.c%3];rect(x-4*q,y-2.7*q,x+4*q,y,ip(c[0],c[1],c[2]));rect(x-4*q,y-2.7*q,x+4*q,y-2.7*q+1,ip(c[0]+30,c[1]+30,c[2]+30));tri(x-1.5*q,y-2.7*q,x+1.5*q,y-2.7*q,x+.4*q,y-5.2*q,ip(226,226,230));},
  toycar(x,y,q,it){const c=CARC[it.c];rect(x-3.8*q,y-2.3*q,x+3.8*q,y-.7*q,ip(c[0],c[1],c[2]));trap(y-3.9*q,y-2.3*q,x-1.4*q,x+1.6*q,x-2.5*q,x+2.7*q,ip(c[0]*.7,c[1]*.7,c[2]*.7));disc(x-2.3*q,y-.8*q,q,q,pack(8,8,10));disc(x+2.3*q,y-.8*q,q,q,pack(8,8,10));},
  // A snow globe, with snow that the road keeps stirring.
  globe(x,y,q){rect(x-2.7*q,y-1.5*q,x+2.7*q,y,ip(96,64,48));disc(x,y-4.6*q,3.3*q,3.3*q,pack(22,32,56));ring(x,y-4.6*q,3.3*q,0,6.3,ip(130,150,196));tri(x-1.5*q,y-2.4*q,x+1.5*q,y-2.4*q,x,y-6*q,ip(40,124,76));
    for(let j=0;j<5;j++){const k=(t*.12+j/5+bump*.02)%1,xi=Math.round(x+Math.sin(j*2.4+t*.4)*2*q),yi=Math.round(y-7*q+((k+1)%1)*4.6*q);if(xi>=0&&xi<W&&yi>=0&&yi<H)addPx(yi*W+xi,70,70,76);}},
};
function drawItems(){for(const it of WORLD.car.items){const x=clamp(Math.round(cx+it.u*W),6,W-7),fn=ITEM[it.kind];if(fn)fn(x,dashY[x]+1,Math.max(1.4,U*3),it);}}
/* ---------- the mirror ---------- */
// The mirror shows the road we have come along: its lines running away, what stood beside it, the lamps we passed
// and whoever is behind us, through the back window. It is a small picture of its own, worked out from the same road.
// Each kind of thing is a height in metres and a shape: 0 a lamp, 1 a round crown, 2 a pine, 3 a pole, 4 a building, 5 a lit front.
const MKIND={lamp:[8.6,0],tree:[8,1],pine:[12,2],jtree:[13,1],palm:[9,1],pole:[8,3],cactus:[3.5,3],house:[4.6,4],barn:[7,4],shop:[4.2,5],shed:[9,4],board:[9,5],tank:[8,4],rock:[1.2,1],bush:[1.1,1]};
const GCOL=[[38,60,36],[126,106,76],[30,40,28],[44,62,34],[80,80,84],[80,78,82],[20,28,50],[24,48,28]];
const MLX=new Float32Array(50),MQ=[];
const lxAt=b=>{const f=b/5,i=Math.min(48,f|0);return MLX[i]+(MLX[i+1]-MLX[i])*(f-i);};
function mglow(x,y,rad,c,k){
  const w=MIR.w,h=MIR.h;
  for(let yy=Math.max(0,Math.floor(y-rad));yy<=Math.min(h-1,Math.ceil(y+rad));yy++)for(let xx=Math.max(0,Math.floor(x-rad));xx<=Math.min(w-1,Math.ceil(x+rad));xx++){
    const d=Math.hypot(xx-x,yy-y)/rad;if(d>=1)continue;const v=k*(1-d)*(1-d),i=yy*w+xx,p=mb[i];mb[i]=pack((p&255)+c[0]*v,(p>>8&255)+c[1]*v,(p>>16&255)+c[2]*v);
  }
}
function drawMirror(){
  const m=MIR,w=m.w,h=m.h,mc=w/2,fm=w*1.15,B0=2.4,hz=Math.round(h*.4),inb=!!under,yaw0=theta(pos),e0=elev(pos),up=REAR[0],lo=REAR[1];
  target(mb,w,h);
  // Where the road's centre lies at each distance behind us.
  MLX[0]=0;for(let i=1;i<50;i++)MLX[i]=MLX[i-1]-Math.sin(theta(pos-i*5+2.5)-yaw0)*5;
  for(let y=0;y<hz;y++){const k=1-y/hz;mb.fill(inb?pack(16,14,13):pack(lerp(lo[0],up[0],k),lerp(lo[1],up[1],k),lerp(lo[2],up[2],k)),y*w,y*w+w);}
  if(!inb)for(let j=0;j<16;j++){const sx=Math.floor(hash(j,1,501)*w),sy=Math.floor(hash(j,2,501)*hz*.8);if(noise(t*.8+j*7)>.35)mb[sy*w+sx]=pack(168,174,200);}
  for(let y=hz;y<h;y++){
    const b=fm*CAMH/(y-hz+.6)-B0;if(b<.4||b>240){mb.fill(b<.4?pack(4,4,6):pack(lo[0]*.3,lo[1]*.3,lo[2]*.34),y*w,y*w+w);continue;}
    const k=fm/(b+B0),ws=pos-b,z=zone(Math.floor(ws/ZLEN)),bore=z.b1&&ws>z.b0&&ws<z.b1,lx=lxAt(b),tail=Math.max(0,1-b/9),dash=((ws%12)+12)%12<4.2,cw=Math.max(.09,.55/k);
    for(let x=0;x<w;x++){
      const lat=(x-mc)/k-lx+carLat,a=lat<0?-lat:lat;let r,g,bl;
      if(a<RW){r=g=50;bl=58;if(a>RW-.2-Math.max(.14,.8/k)&&a<RW-.2||a<cw&&dash){r=g=150;bl=154;}}
      else if(bore){r=g=bl=26;}
      else{const gt=lat<0?z.gl:z.gr;if(gt===6&&a>RW+3.7){mb[y*w+x]=pack(lo[0]*.5+2,lo[1]*.5+4,lo[2]*.56+8);continue;}const c=GCOL[gt];r=c[0];g=c[1];bl=c[2];}
      // Our own tail lamps redden the road just behind.
      mb[y*w+x]=pack(r*AMB[0]*1.15+(a<RW+1?70:16)*tail,g*AMB[1]*1.15+6*tail,bl*AMB[2]*1.15+5*tail);
    }
  }
  // What stood beside the road, found the same way as for the windscreen, then whoever is on the road.
  let n=0;
  const push=(b,lat,kind,hh,c)=>{let o=MQ[n];if(!o)o=MQ[n]={b:0,lat:0,kind:0,h:0,c:null};n++;o.b=b;o.lat=lat;o.kind=kind;o.h=hh;o.c=c;};
  for(let zc=Math.floor((pos-260)/ZLEN),z1=Math.floor((pos+300)/ZLEN);zc<=z1;zc++){
    const z=zone(zc),zs=zc*ZLEN,ze=zs+ZLEN;
    for(const st of STRIPS[z.name]){
      const mk_=MKIND[st[0]];if(!mk_)continue;const sp=st[1],reg=REGULAR[st[0]],sc=st[3];
      for(let c=Math.max(Math.ceil(zs/sp),Math.floor((pos-232)/sp)-1);c*sp<Math.min(ze,pos+sp);c++)for(let sd2=-1;sd2<=1;sd2+=2){
        if(sc===1&&sd2!==WORLD.side||sc===-1&&sd2===WORLD.side||sc===2&&sd2!==z.ws||sc===-2&&sd2===z.ws)continue;
        if(hash(c,sd2,st.id)>st[2]*(reg?1:z.den))continue;
        const sa=c*sp+(reg?(st[0]==='lamp'&&sd2>0?sp*.5:0):(hash(c,sd2,st.id+1)-.5)*.8*sp),b=pos-sa;if(b<1.5||b>230)continue;
        if(z.b1&&sa>z.b0-4&&sa<z.b1+4)continue;
        const hh=hash(c,sd2,st.id+3);
        push(b,sd2*(RW+st[4]+(st[5]-st[4])*hash(c,sd2,st.id+2)),mk_[1],mk_[0]*(.7+.6*hh),st[0]==='lamp'?(hh>.07?lampRGB(z):null):hh);
      }
    }
    // A tunnel behind us: its lamps while we are in it, the way we came in, and the hill once we are out.
    if(z.b1){
      if(under===z){for(let sx=Math.floor(pos/25)*25;sx>z.b0&&pos-sx<230;sx-=25)if(pos-sx>1.5&&z.name==='tunnel')for(const q of[-1,1])push(pos-sx,q*(RW+.4),7,4.7,null);if(pos-z.b0<230)push(pos-z.b0,0,8,0,z);}
      else if(pos-z.b1>1&&pos-z.b1<230)push(pos-z.b1,0,6,0,z);
    }
  }
  for(const v of movers){const b=pos-v.s;if(b>1.5&&b<230)push(b,v.lat,v.kind==='veh'||v.kind==='moto'?(v.v>0?9:10):11,0,v);}
  const list=MQ.slice(0,n).sort((p,q)=>q.b-p.b),sil=pack(lo[0]*.2+3,lo[1]*.2+3,lo[2]*.22+5);
  for(const o of list){
    const k=fm/(o.b+B0),x=mc+(lxAt(o.b)+o.lat-carLat)*k,y=hz+(CAMH-(elev(pos-o.b)-e0))*k,top=y-o.h*k;
    switch(o.kind){
      case 0:rect(x-.5,top,x+.5,y,sil);if(o.c){const hx=x-(o.lat>0?1:-1)*2.3*k;rect(hx-.5,top-.5,hx+.5,top+.5,pack(o.c[0],o.c[1],o.c[2]));mglow(hx,top,Math.max(1.6,2.4*k),o.c,.7);mglow(hx,y,Math.max(2,5*k),o.c,.22);}break;
      case 1:rect(x-.5,top+o.h*k*.4,x+.5,y,sil);disc(x,top+o.h*k*.36,o.h*.36*k,o.h*.36*k,sil);break;
      case 2:trap(top,y,x,x+.6,x-o.h*.2*k,x+o.h*.2*k,sil);break;
      case 3:rect(x-.5,top,x+.5,y,sil);break;
      case 4:rect(x-4.5*k,top,x+4.5*k,y,sil);if(o.c<.45)rect(x-.5,y-o.h*k*.5-.5,x+.5,y-o.h*k*.5+.5,pack(255,198,112));break;
      case 5:{rect(x-4.5*k,top,x+4.5*k,y,sil);const c=o.c<.5?[255,70,190]:[70,230,255];rect(x-3*k,y-o.h*k*.8,x+3*k,y-o.h*k*.8+1,pack(c[0],c[1],c[2]));mglow(x,y-o.h*k*.7,Math.max(2,4*k),c,.4);break;}
      case 6:{const z=o.c,cave=z.name==='cave',xl=mc+(lxAt(o.b)-RW-1.3-carLat)*k,xr=mc+(lxAt(o.b)+RW+1.3-carLat)*k;quad(xl-58*k,y,xr+58*k,y,xr+24*k,y-17*k,xl-24*k,y-17*k,sil);rect(xl,y-5.7*k,xr,y,cave?pack(3,3,5):pack(120,84,40));if(!cave)mglow((xl+xr)/2,y-3*k,Math.max(2,6*k),[255,176,84],.4);break;}
      case 7:rect(x-.5,top-.5,x+.5,top+.5,pack(255,196,110));mglow(x,top,Math.max(1.5,2.2*k),[255,176,84],.6);break;
      case 8:{const xl=mc+(lxAt(o.b)-RW-1.3-carLat)*k,xr=mc+(lxAt(o.b)+RW+1.3-carLat)*k;rect(xl,y-5.7*k,xr,y-CAMH*k*.2,pack(lo[0]*.8,lo[1]*.8,lo[2]*.8));break;}
      case 9:{const v=o.c,ly=y-.66*k;rect(x-.9*k,y-1.4*k,x+.9*k,y,sil);for(const q of v.kind==='moto'?[0]:[-.7,.7])rect(x+q*k-.5,ly-.5,x+q*k+.5,ly+.5,0xffffffff);mglow(x,ly,Math.max(2.2,1.4+k*1.6),[255,236,196],.75);break;}
      case 10:{const v=o.c,ly=y-.66*k;rect(x-.9*k,y-1.4*k,x+.9*k,y,sil);for(const q of v.kind==='moto'?[0]:[-.7,.7])rect(x+q*k-.5,ly-.5,x+q*k+.5,ly+.5,pack(255,48,40));mglow(x,ly,Math.max(1.5,1+k),[255,40,30],.5);break;}
      default:rect(x-.5,y-1.6*k,x+.5,y,sil);
    }
  }
  // The inside of the car as the mirror sees it: the back window's frame, the shelf and two headrests.
  const dk=pack(5,5,8);
  rect(0,0,w,Math.max(1,h*.1),dk);rect(0,0,w*.06,h,dk);rect(w*.94,0,w,h,dk);rect(0,h*.86,w,h,dk);disc(w*.27,h*.87,w*.075,h*.22,dk);disc(w*.71,h*.87,w*.075,h*.22,dk);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){if((x<2||x>=w-2)&&(y<2||y>=h-2)&&(x===0||x===w-1||y===0||y===h-1))continue;fb[(m.y+y)*W+m.x+x]=mb[y*w+x];}
  target(fb,W,H);
}
function drawCabin(){
  for(let i=0,n=W*H;i<n;i++){const c=cab[i];if(c)fb[i]=c;}
  target(fb,W,H);
  const G=WORLD.car.glow,gc=pack(G[0],G[1],G[2]),gd=pack(G[0]*.4,G[1]*.4,G[2]*.4),ds=-WORLD.side;
  // Lamps and oncoming lights wash over the top of the dashboard as they pass.
  let lr=glare*46,lg=glare*42,lb=glare*34;
  for(let j=0;j<npool;j++){const p=pools[j];if(p.d>-6&&p.d<16&&p.k>.3){const k=(1-Math.abs(p.d-5)/11)*26*p.k;lr+=p.c[0]*k;lg+=p.c[1]*k;lb+=p.c[2]*k;}}
  cabL[0]+=(lr-cabL[0])*.3;cabL[1]+=(lg-cabL[1])*.3;cabL[2]+=(lb-cabL[2])*.3;
  if(cabL[0]+cabL[1]+cabL[2]>3)for(let j=0;j<cabLit.length;j++)addPx(cabLit[j],cabL[0]|0,cabL[1]|0,cabL[2]|0);
  drawMirror();const m=MIR;
  // What hangs from it swings with the bends and the bumps.
  const ch=WORLD.car.charm;
  if(ch!=='none'){const ax=m.x+m.w/2,ay=m.y+m.h+1,L=H*.075,ex=ax+Math.sin(swing)*L,ey=ay+Math.cos(swing)*L,sc=pack(70,70,84);line(ax,ay,ex,ey,sc);
    if(ch==='tassel'){rect(ex-1,ey,ex+2,ey+3*U,gc);for(let j=-1;j<=1;j++)line(ex+j,ey+3*U,ex+j+Math.sin(swing)*2,ey+6*U,gd);}
    else if(ch==='beads'){for(let j=1;j<=4;j++)disc(ax+(ex-ax)*j/4,ay+(ey-ay)*j/4,1.2*U,1.2*U,j&1?gc:sc);}
    else if(ch==='lantern'){rect(ex-2*U,ey,ex+2*U,ey+5*U,pack(40,30,30));rect(ex-U,ey+U,ex+U,ey+4*U,gc);glowAt(ex,ey+2.5*U,7*U,G,.3,H);}
    else{rect(ex-.5,ey-2*U,ex+.5,ey+3*U,gc);rect(ex-2.5*U,ey,ex+2.5*U,ey+1,gc);}}
  // The screen lights the panel round it, and shows faintly in the glass above.
  if(SCR){const ux=SCR.x+SCR.w/2,uy=dashY[clamp(Math.round(ux),0,W-1)];glowAt(ux,SCR.y+SCR.h/2,SCR.w*.95,G,.13,H,true);glowAt(ux,uy-2*U,SCR.w*.5,G,.07,uy,true);}
  drawUnit(gc,gd);
  if(CLK){const d=new Date();num(N.p2(d.getHours())+(d.getSeconds()&1?':':' ')+N.p2(d.getMinutes()),CLK.x,CLK.y,gd);}
  drawItems();
  // The dials, seen through the top half of the wheel: dark faces with lit ticks, and the speed in numerals between.
  const w=WH,r=w.r,g=GCL,dr=g.r,kmh=Math.round(speed*3.6);
  glowAt(g.x,g.y+r*.1,r*.7,G,.1,H,true);
  for(const q of[-1,1]){const gx=g.x+q*r*.44,v=q<0?clamp(speed/30,0,1):clamp(.25+((speed*3.1)%9)/26,0,1),a=2.4+v*4.6;
    disc(gx,g.y,dr,dr,pack(9,10,16));
    for(let j=0;j<=10;j++){const ta=2.4+j*.46,x1=gx+Math.cos(ta)*dr*.8,y1=g.y+Math.sin(ta)*dr*.8;rect(x1-.5,y1-.5,x1+.5,y1+.5,j%5===0?gc:gd);}
    ring(gx,g.y,dr,2.3,7.1,gd);
    line(gx,g.y,gx+Math.cos(a)*dr*.76,g.y+Math.sin(a)*dr*.76,q<0?pack(255,244,230):gc);rect(gx-.5,g.y-.5,gx+.5,g.y+.5,0xffffffff);}
  num(String(kmh),g.x-(kmh>99?5:kmh>9?3:1),g.y-3,gc);
  for(let j=0;j<5;j++)rect(g.x-5+j*2,g.y+5,g.x-4+j*2,g.y+7,j<3?gc:gd);
  // The wheel: a thin rim that catches a little light along its top, three spokes and the hub, turned by the road.
  const rim=pack(22,22,28),rimD=pack(11,11,15),hi=pack(70,70,86),th=Math.max(2.5,r*.085),ry=r*.94,ri_=r-th,ryi=ry-th,e0=1-1.7/r,e1=ri_/r+1.5/r;
  for(let y=Math.max(0,Math.round(w.y-ry));y<H;y++){
    const k=(y+.5-w.y)/ry,ho=r*Math.sqrt(Math.max(0,1-k*k)),ki=(y+.5-w.y)/ryi,hin=ki>-1&&ki<1?ri_*Math.sqrt(1-ki*ki):0,row=y*W;
    for(let x=Math.max(0,Math.round(w.x-ho));x<Math.min(W,Math.round(w.x+ho));x++){const dx=x+.5-w.x;if(dx>-hin&&dx<hin)continue;const rn=Math.hypot(dx/r,k);fb[row+x]=rn>e0&&k<-.15?hi:rn<e1?rimD:rim;}
  }
  const spk=pack(25,25,32);
  for(const a of[Math.PI,0,Math.PI/2]){const ca=Math.cos(a+steer),sa=Math.sin(a+steer),ex=w.x+ca*ri_,ey=w.y+sa*ryi,nx=-sa,ny=ca,w0=r*.1,w1=r*.06;quad(w.x+nx*w0,w.y+ny*w0,ex+nx*w1,ey+ny*w1,ex-nx*w1,ey-ny*w1,w.x-nx*w0,w.y-ny*w0,spk);}
  disc(w.x,w.y,r*.27,r*.255,pack(28,28,36));ring(w.x,w.y,r*.27,3.4,6,hi);
  // The maker's badge on the hub: an A in a ring.
  {const a=Math.max(1,Math.round(r*.2*1.05/7)),bc=pack(156,158,176),x0=Math.round(w.x-2.5*a),y0=Math.round(w.y-3.5*a);ring(w.x,w.y,Math.max(a*5,r*.2),0,6.3,bc);
    for(let j=0;j<7;j++)for(let i=0;i<5;i++)if(BADGE[j][i]==='1')rect(x0+i*a,y0+j*a,x0+(i+1)*a,y0+(j+1)*a,bc);}
  const sn=Math.sin(steer),cs=Math.cos(steer),tx=w.x+sn*(r-th/2),ty=w.y-cs*(ry-th/2);rect(tx-1,ty-th/2,tx+1,ty+th/2,gc);
}

/* ---------- drawing ---------- */
function drawSky(){
  const hz=pack(HAZE[0],HAZE[1],HAZE[2]);
  for(let y=0,n=Math.min(H,yBot);y<n;y++){const sr=y+oy;if(sr<SH)fb.set(sky32.subarray(sr*SW+ox,sr*SW+ox+W),y*W);else fb.fill(hz,y*W,y*W+W);}
}
function drawSkyThings(){
  const lim=Math.min(gTop,H),open=(x,y)=>x>=0&&x<W&&y>=0&&y<lim&&!skyM[(y+oy)*SW+x+ox];
  for(const m of meteors){const k=m.age/m.life,l=Math.hypot(m.vx,m.vy),n=Math.round(m.len*U);
    for(let j=0;j<n;j++){const x=Math.round(m.x*W-m.vx/l*j),y=Math.round(m.y*H-m.vy/l*j),b=(1-j/n)*Math.sin(Math.PI*k)*220|0;if(b>12&&open(x,y))addPx(y*W+x,b,b,b);}}
  for(const p of planes){const x=Math.round(p.x*W),y=Math.round(p.y*H);if(!open(x,y)||!open(x+2,y))continue;
    if(p.sat){const b=110*Math.sin(Math.PI*p.age/p.life)|0;addPx(y*W+x,b,b,b);}
    else{addPx(y*W+x,200,30,30);addPx(y*W+x+2,30,200,60);if((t*.9+p.ph)%1<.08){addPx(y*W+x+1,255,255,255);addPx(y*W+x+1-W,90,90,90);}}}
  if(beams){const fade=Math.sin(Math.PI*beams.age/beams.life),len=Math.round(110*U);
    for(const b of beams.list){const bx=SW/2+Math.tan(b.az)*f-ox,by=HZ0-oy-3*U,a=Math.sin(t*b.rate+b.ph)*b.sw;
      for(let j=0;j<len;j++){const x=Math.round(bx+Math.sin(a)*j),y=Math.round(by-Math.cos(a)*j),v=(1-j/len)*.3*fade;
        for(let q=0,w=1+(j>>5);q<w;q++)if(open(x+q,y)&&v>B4[(y&3)<<2|((x+q)&3)]*.3)addPx(y*W+x+q,b.c[0]*.22|0,b.c[1]*.22|0,b.c[2]*.22|0);}}}
}
function drawThings(){
  for(const m of movers){const d=m.s-pos;if(d>-14&&d<2800)ob(d,drawMover,0,0,0,m);}
  for(const p of motes){const d=p.s-pos;if(d>.7&&d<420)ob(d,drawMote,0,0,0,p);}
  for(let i=0;i<nob;i++)ORD[i]=i;
  const ord=ORD.subarray(0,nob).sort((a,b)=>OB[b].d-OB[a].d);
  for(let i=0;i<nob;i++){const o=OB[ord[i]];o.fn(o);}
  CL=H;
}
// What other lamps throw on the road has to be known before the road is drawn.
function gatherLights(){
  for(const m of movers){const d=m.s-pos;if(d<-30||d>500||m.kind!=='veh'&&m.kind!=='moto')continue;
    const l=m.kind==='moto'?2:VK[m.type].l;
    if(m.v<0)pool(d-11,m.lat,13,[1.15,1.08,.9],.7);else{pool(d+l+11,m.lat,13,[1.15,1.08,.9],.7);pool(d-1.5,m.lat,3.5,[1.3,.14,.1],.5);}}
}
function present(){ctx.putImageData(img,0,0);}
const STAGES=[['road',()=>{geometry();gather();gatherLights();}],['sky',()=>{target(fb,W,H);drawSky();drawStars();drawMoon();drawSkyThings();}],['ground',drawGround],['things',drawThings],['car',drawCabin],['present',present]];
function draw(){for(const s of STAGES)s[1]();}

/* ---------- start ---------- */
layout();
lastZone=zoneNow().name;
warming=true;for(let i=0;i<2400;i++)update(1/30);warming=false;stats.met=0;dist=0;stats.km='0.0';
if(N.DEBUG)window.ND={WORLD,CITY,stats,nextEv,movers,motes,fire,draw,zone:zoneNow,
  jump(m){pos+=m;movers.length=0;motes.length=0;passing=null;laneTo=WORLD.side*1.8;pitch=(elev(pos+6)-elev(pos-2))/8;draw();return{pitch:+pitch.toFixed(3),yaw:+theta(pos+10).toFixed(3)};},
  put(kind,d,lat,v,o){return mk(kind,pos+d,lat,v||0,o||{});},
  // What stood beside the road in the last frame drawn: how far ahead and how far to the side.
  things:()=>OB.slice(0,nob).filter(o=>o.a).map(o=>[+o.d.toFixed(2),+o.a.toFixed(2)]),
  pause(){N.paused=true;},resume(){N.paused=false;},
  step(sec=1/60){update(sec);draw();N.refresh();},
  run(sec){for(let i=0;i<sec*30;i++)update(1/30);draw();N.refresh();},
  rebuild(){layout();draw();},
  // Jump ahead to the next stretch of one kind of country.
  goto(name){for(let c=Math.floor(pos/ZLEN)+1,i=0;i<400;i++,c++)if(zone(c).name===name){pos=c*ZLEN+60;movers.length=0;motes.length=0;passing=null;laneTo=WORLD.side*1.8;draw();return true;}return false;},
  profile(n=30){const o={};for(const[name,fn]of STAGES){const a=performance.now();for(let i=0;i<n;i++)fn();o[name]=+((performance.now()-a)/n).toFixed(2);}return o;},
  state:()=>({t:+t.toFixed(1),size:[W,H],pixel:S,hour:WORLD.hour,land:zoneNow().name,under:under?under.name:null,car:{unit:WORLD.car.unit,items:WORLD.car.items.map(i=>i.kind),charm:WORLD.car.charm},speed:+speed.toFixed(1),lane:+carLat.toFixed(2),passing:!!passing,movers:movers.map(m=>[m.kind==='veh'?m.type:m.kind,Math.round(m.s-pos),+m.lat.toFixed(1)]),motes:motes.length,things:nob,pools:npool,moon:WORLD.moon?{phase:+WORLD.moon.phase.toFixed(2),up:moonUp}:null,beam:+beam.toFixed(2)})};
const HOURLOG={night:'Night',dusk:'Dusk',dawn:'First light'};
N.log(`${HOURLOG[WORLD.hour]} on the road to Night City, its towers on the horizon${WORLD.moon?' and a moon in the sky':''}. ${ZLOG[lastZone]}`);
N.stats(stats);
N.run({step:1/60,update,draw,ui:()=>N.stats(stats)});
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{layout();draw();},150);});
})();
