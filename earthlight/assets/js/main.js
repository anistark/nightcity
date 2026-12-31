/* Earthlight: two people sit on the Moon with their helmets off and watch the Earth turn, in pixel art.
   The Earth is a globe worked out from rules: coastlines, deserts, city lights, and weather that is made again every few
   seconds and never comes back the same. The ground is a field of heights lit by a low sun, and the two people are small
   reliefs lit by the same sun, so they can move in any way without a single stored frame. Every choice comes from the
   shared seeded generator in ../assets/js/nightcity.js, so no two visits are the same. */
(()=>{
'use strict';
const cv=document.getElementById('scene'),ctx=cv.getContext('2d');
const N=NightCity;
const{R,rr,ri,chance,expo,pick,wpick,noise,fbm,NT}=N;
const QS=new URLSearchParams(location.search);

/* ---------- helpers ---------- */
const PI=Math.PI,TAU=PI*2,RAD=PI/180;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,k)=>a+(b-a)*k;
const smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v);};
// Fixed detail comes from a seeded hash of its position, and layout from private streams, so a resize paints the same
// world again without drawing from the shared generator.
const SALT=Math.floor(R()*4294967296);
function hash(a,b,c){let h=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul((c|0)+SALT,2246822519);h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return(h>>>0)/4294967296;}
function vn(x,y,k){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy);return lerp(lerp(hash(ix,iy,k),hash(ix+1,iy,k),ux),lerp(hash(ix,iy+1,k),hash(ix+1,iy+1,k),ux),uy);}
const vf=(x,y,k)=>vn(x,y,k)*.55+vn(x*2.07+5.3,y*2.07+1.9,k+1)*.3+vn(x*4.3+2.2,y*4.3+8.4,k+2)*.15;
const stream=n=>{const g=N.sfc32(SALT,Math.imul(n+1,2654435761)>>>0,(n^0x9e3779b9)>>>0,(n*7919+1)>>>0);for(let i=0;i<12;i++)g();return g;};
// Smooth noise through space, read from the shared table of random numbers. The weather is made of this.
function n3(x,y,z){
  const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);let fx=x-ix,fy=y-iy,fz=z-iz;
  fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);fz=fz*fz*(3-2*fz);
  const a=Math.imul(ix,374761393),b=Math.imul(iy,668265263),c=Math.imul(iz,1440662683),a1=a+374761393|0,b1=b+668265263|0,c1=c+1440662683|0;
  const h=(p,q,r)=>{let v=p+q+r|0;v=Math.imul(v^(v>>>15),1274126177);return NT[v>>>20];};
  const u=h(a,b,c),v=h(a,b1,c),w=h(a,b,c1),s=h(a,b1,c1);
  const x0=u+(h(a1,b,c)-u)*fx,x1=v+(h(a1,b1,c)-v)*fx,x2=w+(h(a1,b,c1)-w)*fx,x3=s+(h(a1,b1,c1)-s)*fx;
  const y0=x0+(x1-x0)*fy,y1=x2+(x3-x2)*fy;return y0+(y1-y0)*fz;
}
// A 4 by 4 ordered pattern. Steps of tone are flat, and only the middle of a step is dithered.
const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
const bay=(x,y)=>BAY[(y&3)*4+(x&3)];
const q=(v,x,y,w=.45)=>{const b=Math.floor(v),f=(v-b-.5)/w+.5;return b+(f>bay(x,y)?1:0);};
const rgb=(r,g,b)=>(255<<24|clamp(Math.round(b),0,255)<<16|clamp(Math.round(g),0,255)<<8|clamp(Math.round(r),0,255))>>>0;
const hex=s=>[parseInt(s.slice(0,2),16),parseInt(s.slice(2,4),16),parseInt(s.slice(4,6),16)];
const mix=(a,b,k)=>[lerp(a[0],b[0],k),lerp(a[1],b[1],k),lerp(a[2],b[2],k)];

/* ---------- the world, picked once ---------- */
const WORLD={
  roll:rr(-PI,PI),tilt:rr(-26,26)*RAD,       // how the globe leans, and which latitude faces us
  turn:TAU/900,start:rr(0,TAU),             // one full turn in fifteen minutes, and where it begins
  sunX:rr(-.28,.28),sunY:rr(-.68,-.57),      // where on the globe the sun glints
  side:chance(.7)?-1:1,sunUp:rr(.27,.38),    // which side the sun lights the ground from, and how high it stands
  cx:rr(-.03,.03),gap:rr(.8,.96),            // where the two sit, in metres
  stars:rr(.4,.62),river:rr(.25,.75),riverW:rr(.1,.2),  // how full the sky is, and where its river of small stars runs
  off:Array.from({length:12},()=>rr(0,900)),
};
if(N.DEBUG){
  if(QS.has('roll'))WORLD.roll=(parseFloat(QS.get('roll'))||0)*RAD;
  if(QS.has('lon'))WORLD.start=(parseFloat(QS.get('lon'))||0)*RAD;
  if(QS.has('side'))WORLD.side=QS.get('side')==='right'?1:-1;
}

/* ---------- layout ---------- */
let S=2,W=0,H=0,Q=1,hz=0,cx=0,ecx=0,ecy=0,ER=1,F=1,P=100;
let frame,img,out32,sky;
const CAM=.135,ZP=4;       // the eye's height over the dust, and how far off the two sit, in metres
function layout(){
  // A scene pixel is a whole number of device pixels, so it stays sharp on any screen.
  const dpr=window.devicePixelRatio||1;
  const want=Math.max(1.25,Math.min(innerWidth/800,innerHeight/450))*(N.LOWQ?1.45:1);
  S=Math.max(1,Math.round(want*dpr))/dpr;
  // ?debug&px=1 sets the size of a scene pixel in CSS pixels, to look at the picture at one size on any window.
  if(N.DEBUG&&QS.has('px'))S=Math.max(.25,parseFloat(QS.get('px'))||1);
  W=Math.max(32,Math.ceil(innerWidth/S));H=Math.max(32,Math.ceil(innerHeight/S));
  cv.width=W;cv.height=H;cv.style.width=W*S+'px';cv.style.height=H*S+'px';
  // Q is the height the picture is composed for. On a tall window it follows the width instead.
  Q=Math.min(H,W*1.25);
  hz=Math.round(H-Math.min(H*.2,Q*.3));cx=Math.round(W/2);
  P=.335*Q;F=P*ZP;
  ER=.685*Q;ecx=cx+Math.round(.006*Q);ecy=hz-.135*Q-ER;
  img=ctx.createImageData(W,H);out32=new Uint32Array(img.data.buffer);
  paintSky();globe();ground();setPeople();
}

/* ---------- the sky ---------- */
// Black, with the blue edge of the air round the globe.
function paintSky(){
  sky=new Uint32Array(W*H).fill(rgb(1,1,3));
  const halo=[[1,1,3],[2,3,10],[2,5,20],[3,9,34],[4,16,52],[6,30,74],[12,54,98],[30,98,130],[78,160,176]].map(c=>rgb(...c));
  const s=sunView();
  for(let y=0;y<hz+20&&y<H;y++)for(let x=0;x<W;x++){
    const dx=x+.5-ecx,dy=y+.5-ecy,d=Math.hypot(dx,dy);if(d<ER-2)continue;
    const e=(d-ER)/Q,lit=smooth(-.55,.75,(dx*s[0]-dy*s[1])/d);
    if(e>.2)continue;
    const v=(8.4*Math.exp(-Math.max(0,e)/.011)+4.6*Math.exp(-Math.max(0,e)/.05))*(.12+.88*lit);
    sky[y*W+x]=halo[clamp(q(Math.min(v,8),x,y,.8),0,8)];
  }
}
// The stars don't twinkle, because there is no air. They slide behind the Earth as the Moon goes round it.
let slide=WORLD.off[0]*40;
// Most are faint. A river of small ones, the rest of the galaxy seen edge on, winds across the sky and thickens and thins.
const TINT=[[.8,.88,1],[.92,.95,1],[1,.98,.92],[1,.88,.7],[1,.74,.56]];
function drawStars(){
  const C=10,sh=Math.floor(slide),c0=Math.floor(sh/C),rows=Math.ceil(hz/C),r2=(ER+5)*(ER+5);
  for(let c=c0;c<=c0+Math.ceil(W/C)+1;c++){
    const X=c*C/H,mid=WORLD.river+(vn(X*.9,3,16)-.5)*.9,thick=WORLD.riverW*(.6+.8*vn(X*2.2,7,17));
    for(let r=0;r<rows;r++){
      const h=hash(c,r,11),d=(r*C/hz-mid)/thick,v0=Math.exp(-d*d)*(.35+.9*vn(X*7,r*C/H*7,18));if(h>WORLD.stars*(.4+1.5*v0))continue;
      const x=c*C+Math.floor(hash(c,r,12)*C)-sh,y=r*C+Math.floor(hash(c,r,13)*C);
      if(x<0||x>=W||y>=hz)continue;
      const dx=x-ecx,dy=y-ecy;if(dx*dx+dy*dy<r2)continue;
      const m=hash(c,r,14),v=m>.993?250:m>.96?205:m>.87?148:m>.62?98:62,k=TINT[Math.floor(hash(c,r,15)*5)];
      frame[y*W+x]=rgb(v*k[0],v*k[1],v*k[2]);
      // The few brightest spread onto the pixels beside them.
      if(m>.993)for(const o of[-1,1,-W,W]){const i=y*W+x+o;if(i>=0)frame[i]=rgb(62*k[0],62*k[1],66*k[2]);}
    }
  }
}

/* ---------- the globe: coastlines ---------- */
// The outlines of the land, as longitude and latitude, drawn by hand and very roughly. Noise gives them their coasts.
const LAND=`-17 15 -16 21 -13 27 -9.5 30 -6 35 0 36 10 37 11 33.5 20 31 25 32 32 31 34 28 37 21 39 15.5 43 12 51 12 48 5 42 -2 39 -7 41 -15 35 -20 35 -24 32.5 -28 27 -34 18.5 -34.5 15 -27 12 -17 13.5 -11 9 -1 9.5 4 4 6.3 -4 5 -8 4.4 -13 8.5
-9 37 -9 43 -1.5 43.5 -1 46 -4.5 48.5 2 51 8 54 8.5 57 10.5 57.5 10.5 54.5 14 54 19 54.5 21 57 24 59 30 60 22 60.5 22 63 25 65.5 22 65.8 17 61.5 18.5 60 16 56.5 13 55.5 11 59 6 58.2 5 62 13 67 20 70 28 71 40 67 33 66.5 38 64.5 45 68 55 68.5 68 69 70 73 80 73 88 75.5 104 77.5 113 74 130 71 140 73 160 70 180 69 190 66 180 64.5 178 62.5 164 60 162 55 157 51 156 57 162 61 155 59 143 59 135 55 141 52.5 140 48 133 43 128 40 129 35.5 126.5 34.5 125 39 121.5 40 118 39 122 37 119 35 122 31 120 26 114 22.3 108 21.5 106 19 109 13 105 9 103 11 100.5 13.5 99.5 10 103.5 1.5 101 3 98.5 8 98 15 94.5 16 94 19 91 22.5 87 21 80 15 80 12 77.5 8 73 18 72 21 67 25 57 26 50 30 48 30 51 25 56 26 59.5 22.5 55 17.5 45 13 43 13 39 21 35 28 34.5 31.5 36 36.5 28 36.5 26.5 39.5 30 41 38 41 41 42 37 45 39 47 33 46 30 45 28 42 26 40.5 23 40 24 38 22.5 36.7 19.5 41 14 45.2 12.5 45 13 43 18 40 16 38 15.5 40 10.5 43 8.5 44.3 3.5 43.3 0 40 -1 37.5 -5.5 36
-168 66 -156 71 -140 70 -127 70 -115 68 -108 68 -95 69 -94 72 -85 69.5 -82 67 -87 64 -94 60.5 -92 57 -82 55 -80 51.5 -79 55 -77 58 -78 62.5 -70 61 -65 59 -61 56 -56 52 -65 50 -65 48 -61 46 -66 44 -70 43 -70 41.5 -74 40.5 -76 36 -81 31.5 -80 26 -82 27 -84 30 -90 29.5 -97 27.5 -97.5 22 -95 18.5 -91 18.7 -90 21 -87 21.3 -88.5 16 -83.5 15 -83.5 10.5 -79.5 9.3 -77.5 8.3 -80 7.5 -85.5 10.5 -87.5 13 -94 16 -102 18 -105.5 20.5 -109 26 -114.5 31.5 -110 23.5 -113 27 -117 32.5 -120.5 34.5 -124 40 -124 47.5 -130 54.5 -138 59 -147 61 -153 58.5 -164 54.5 -158 58.5 -165 61.5 -161 64.5
-77.5 8.3 -72 12 -62 10.5 -51.5 4.5 -50 0 -44 -2.5 -35 -5.5 -35 -9 -39 -14 -41 -22 -48.5 -27 -53.5 -34 -58 -34.5 -57 -38 -62 -39 -65 -43 -66 -47 -69 -51 -66 -55 -74 -52 -75 -46 -73.5 -38 -71 -30 -70.3 -18.5 -76 -14 -81 -5 -80 -2 -77.5 3
114 -22 122 -18 129 -15 132 -11.5 136.5 -12 135.5 -15 140 -17.5 142.5 -10.8 145.5 -15 149 -20.5 153 -26 152.5 -32 150 -37.5 146 -39 140.5 -38 138 -34 135 -34.5 131 -31.5 124 -33 118 -35 115 -34 115.5 -31
-45 60 -53 66 -54 70 -60 76 -70 77.5 -60 82 -35 83.5 -18 80 -20 74 -25 70.5 -38 66
-180 -78 -150 -77 -130 -74 -100 -73 -75 -73 -66 -67 -58 -63.5 -62 -70 -60 -75 -40 -78 -25 -75 -10 -71 30 -69 55 -66.5 90 -66.5 135 -66 165 -71 165 -78 180 -78 180 -90 -180 -90
49 -12 50 -16 47 -25 44 -23 44.5 -17
-5 50 1 51.3 0 53.5 -3 56 -2 57.5 -5 58.5 -6 56.5 -3 54.5 -5 52
-10 52 -6 52.3 -6 55 -9.5 54
-24 65.5 -19 63.4 -14 65 -17 66.4
131 31.5 135 34 140 35.5 142 39.5 145 43.5 142 45.3 140.5 42 139.5 38 133 35.5 130 33
120 18 122 18 124 13 126 7 122 7 123 11 120 14
109 1.5 113 4 117 7 119 5 117.5 1 116 -4 110.5 -3
95.5 5.5 99 3 104 -2 106 -6 102 -4.5
105.5 -6.5 114.5 -7.5 114.5 -8.7 106 -7.5
119.5 0 124.5 1.2 121 -1 123 -5 120 -5.5
131 -1 135 -3.3 141 -2.6 147.5 -6.5 150.5 -10.5 144 -8 138 -8.3 133 -4
173 -34.5 178.5 -37.7 175 -41.5 174 -41.5 171 -46.5 166.5 -46 172.5 -40.5 174.5 -38
-85 22 -75 20 -77 21.5 -82 23.2
-74 18.3 -68.5 18.5 -70 19.8 -73 19.9
80 9.5 82 7 80.5 6 79.8 8
145 -41 148.3 -41 147 -43.5
-59 47.7 -53 46.7 -55.5 51.5
-62 66.5 -72 62.5 -78 65 -73 68 -88 71 -80 73.7 -68 70
-117 70 -105 69 -105 73 -115 73
-90 77 -78 76.5 -65 82 -90 82
11 79 17 76.7 27 80
52 71 57 71 68 76.7 60 76
142 46 143.5 49 143 54`.split('\n').map(l=>l.split(' ').map(Number));
const LAKES=['49 45 53 46 53 40 54 37 50 37 49 41 47 43','-92 47 -85 48 -84 46 -88 46','-87 45 -86 42 -88 42','-84 45.5 -80 44 -82.5 42.5','31.5 0.5 34 0.5 33.5 -2.5 31.8 -2.5'].map(l=>l.split(' ').map(Number));
const MW=1440,MH=720;let landMask=null;
function rasterLand(){
  landMask=new Uint8Array(MW*MH);
  const fill=(p,v)=>{
    const n=p.length/2;
    for(let r=0;r<MH;r++){
      const lat=90-(r+.5)*180/MH,xs=[];
      for(let i=0,j=n-1;i<n;j=i++){const y0=p[j*2+1],y1=p[i*2+1];if(y0>lat!==y1>lat)xs.push(p[j*2]+(lat-y0)/(y1-y0)*(p[i*2]-p[j*2]));}
      xs.sort((a,b)=>a-b);
      for(let k=0;k+1<xs.length;k+=2)for(let c=Math.ceil((xs[k]+180)*MW/360-.5);c<(xs[k+1]+180)*MW/360-.5;c++)landMask[r*MW+(c+MW)%MW]=v;
    }
  };
  for(const p of LAND)fill(p,1);for(const p of LAKES)fill(p,0);
}
const landAt=(lon,lat)=>landMask[clamp(Math.floor((90-lat)*MH/180),0,MH-1)*MW+((Math.floor((lon+180)*MW/360)%MW)+MW)%MW];
// Where the dry country, the forest and the crowded places are: longitude, latitude and how far each reaches.
const DRY=[[8,23,30,9],[46,24,12,9],[62,38,18,8],[103,42,16,7],[72,27,6,5],[130,-25,17,8],[20,-24,7,8],[-70,-26,4,14],[-68,-44,5,8],[-112,34,10,8],[46,6,6,6]];
const WET=[[-62,-5,14,12],[21,0,12,8],[112,1,24,13],[-88,14,8,6],[95,22,8,8],[5,7,16,3]];
const CROWD=[[8,49,17,9,1],[-82,38,13,9,1],[78,22,10,12,1],[115,31,9,11,1],[137,35.5,5,4,1.3],[31,28,2.5,5,1.3],[-46,-22,8,6,.9],[108,-7,8,3,1.1],[6,7,9,3,.8],[28,-27,5,5,.7],[148,-35,5,5,.7],[-119,36,4,5,1.2],[-100,20,6,4,.9],[48,28,7,6,.8],[-59,-34,4,4,.9],[127,37,3,3,1.3],[121,15,3,3,1],[101,14,5,6,.9],[38,55,12,6,.6],[-97,33,6,5,.8]];
const reach=(list,lon,lat)=>{let v=0;for(const[a,b,rx,ry,k=1]of list){const d=((lon-a)/rx)**2+((lat-b)/ry)**2;if(d<4)v=Math.max(v,k*Math.exp(-d*.9));}return v;};

/* ---------- the globe: maps ---------- */
// What the ground is, cell by cell: a map unrolled from the globe, as wide as the globe is round on the screen.
const DEEP=0,SEA=1,SHELF=2,FOREST=3,GREEN=4,PLAIN=5,SAND=6,DUNE=7,ROCK=8,ICE=9,TUNDRA=10,PACK=11,TOWN=12,CITY=13,NEON=14,CLOUD=16;
let mc=0,mr=0,surf=null,cloudA=null,cloudB=null,cloudC=null,cosLon,sinLon;
const neonAt=(()=>{const c=pick([[-122,37],[-46,-23.5],[139.5,35.7],[151,-33.8],[18.6,-33.9],[72.9,19],[114,22.4],[-74,40.7],[4,51.5],[-77,-12]]);return[c[0]+rr(-1,1),c[1]+rr(-1,1)];})();
function buildMaps(){
  const c=2*PI*ER>1300?2048:1024;if(c===mc)return;
  mc=c;mr=c/2;surf=new Uint8Array(mc*mr);cloudA=new Uint8Array(mc*mr);cloudB=new Uint8Array(mc*mr);cloudC=new Uint8Array(mc*mr);
  cosLon=new Float32Array(mc);sinLon=new Float32Array(mc);for(let i=0;i<mc;i++){const a=(i+.5)/mc*TAU-PI;cosLon[i]=Math.cos(a);sinLon[i]=Math.sin(a);}
  if(!landMask)rasterLand();
  for(let r=0;r<mr;r++){
    const lat=90-(r+.5)*180/mr,cl=Math.cos(lat*RAD),y=Math.sin(lat*RAD);
    for(let i=0;i<mc;i++){
      const x=sinLon[i]*cl,z=cosLon[i]*cl,lon=(i+.5)/mc*360-180;
      const a=n3(x*14,y*14,z*14)-.5,b=n3(x*14+40,y*14,z*14)-.5,a2=n3(x*42,y*42,z*42)-.5,b2=n3(x*42,y*42+40,z*42)-.5;
      const wl=lon+(a*4+a2*2)/Math.max(.25,cl),wt=lat+b*4+b2*2;
      let m;
      if(!landAt(wl,wt)){
        const near=landAt(wl+2/Math.max(.25,cl),wt)||landAt(wl-2/Math.max(.25,cl),wt)||landAt(wl,wt+2)||landAt(wl,wt-2);
        const a3=n3(x*120,y*120,z*120)-.5,ice=Math.abs(lat)+a*14+a2*10+a3*9>(lat>0?79:70);
        m=ice?(a2+b2+a3>-.12?PACK:SEA):near?SHELF:n3(x*7+9,y*7,z*7)*.6+a*.5+a2*.4>.42?SEA:DEEP;
      }else{
        const a3=n3(x*110,y*110,z*110)-.5,b3=n3(x*230,y*230,z*230)-.5,f=a3*.6+b3*.5,dry=reach(DRY,wl,wt)+a*.4+a2*.3+f*.3,wet=reach(WET,wl,wt)+b*.4+b2*.2+f*.35,al=Math.abs(lat)+a*9+f*8;
        if(lat<-61||al>74||lat>60&&lon>-58&&lon<-18&&al>59)m=a2+f>.5?ROCK:ICE;
        else if(al>66)m=b2+f>.16?ICE:TUNDRA;
        else if(dry>.42)m=a2+b+f*.6>.3?ROCK:dry>.72&&b2+f>-.05?DUNE:SAND;
        else if(wet>.4||al>50)m=b2+f>.24?GREEN:FOREST;
        else m=a2+f*.7>.42?ROCK:a+b+f*.8>.08?PLAIN:b2+f>.02?GREEN:PLAIN;
        if(al<66){
          const cr=reach(CROWD,wl,wt),v=n3(x*90,y*90,z*90)*.6+n3(x*200,y*200,z*200)*.4;
          if(v+cr*.42>.99)m=CITY;else if(v+cr*.42>.88)m=TOWN;
        }
      }
      const nd=Math.hypot((lon-neonAt[0])*cl,lat-neonAt[1]);
      if(m!==DEEP&&m!==SEA&&nd<1.5+a2*1.6)m=NEON;
      surf[r*mc+i]=m;
    }
  }
  weather(cloudA,1);weather(cloudB,1);pass=0;
}

/* ---------- the globe: weather ---------- */
// Storms wind the cloud round themselves. Each is born, drifts with its latitude's wind, and falls apart.
const storms=[];let wt=WORLD.off[1],pass=0,passRow=0;const PASS=7;
function newStorm(age=0){
  const kind=wpick([['low',6],['cyclone',2.4],['curl',4]]),south=chance(.5)?-1:1;
  const lat=south*(kind==='cyclone'?rr(9,24):kind==='low'?rr(34,63):rr(20,60));
  const s={kind,lat,lon:rr(-180,180),r:kind==='cyclone'?rr(.1,.17):kind==='low'?rr(.24,.44):rr(.08,.2),
    tw:(kind==='cyclone'?rr(4.5,6.5):rr(2.4,4.2))*south,age,life:rr(380,980),vx:Math.abs(lat)>28?rr(.012,.035):-rr(.012,.03),vy:south*rr(0,.009)};
  storms.push(s);return s;
}
for(let i=0;i<15;i++){const s=newStorm();s.age=rr(.1,.8)*s.life;}
let seenAt=[0,0,1];
// One pass writes the whole map of cloud as it will be a few seconds from now, a few rows a frame, and the picture
// blends from the last pass to this one. Only the side that faces us, and a little more, is worked out.
// Storms go on moving while a pass is under way, so it works from the storms and the time as they were when it began.
let cast=[],castT=0;
function weather(map,all){
  castT=wt*.0042;seenAt=toGlobe(0,0,1,rot);
  cast=storms.map(s=>{
    const a=s.lat*RAD,b=s.lon*RAD,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
    // v points at the storm from the middle of the globe, and u and w lie along the ground there, east and north.
    return{la:a,r:s.r,tw:s.tw,spin:Math.sign(s.tw)*s.age*.0036,eye:s.kind==='cyclone',env:smooth(0,.16,s.age/s.life)*smooth(1,.7,s.age/s.life),cut:1-(s.r*2.3)**2/2,v:[ca*sb,sa,ca*cb],u:[cb,0,-sb],w:[-sa*sb,ca,-sa*cb]};
  });
  if(all)for(let r=0;r<mr;r++)weatherRow(map,r,all);
}
function weatherRow(map,r,all){
  const la=(90-(r+.5)*180/mr),lat=la*RAD,cl=Math.cos(lat),y0=Math.sin(lat),al=Math.abs(la);
  // The wet belts and the dry ones: rain along the equator, clear air over the deserts, storms further out.
  const belt=.075*Math.exp(-(((la-4)/8)**2))-.085*Math.exp(-(((al-22)/9)**2))+.075*Math.exp(-(((al-50)/15)**2))+.03*smooth(62,75,al);
  const e=castT,near=cast.filter(s=>Math.abs(s.la-lat)<s.r*2.4&&s.env>0);
  for(let i=0;i<mc;i++){
    const x0=sinLon[i]*cl,z0=cosLon[i]*cl;let x=x0,y=y0,z=z0;
    if(!all&&x*seenAt[0]+y*seenAt[1]+z*seenAt[2]<-.12)continue;
    let add=belt,eye=1,arm=0;
    for(const s of near){
      const v=s.v,d0=x*v[0]+y*v[1]+z*v[2];if(d0<s.cut)continue;
      const d=Math.sqrt(Math.max(0,2-2*d0))/s.r,g=Math.exp(-d*d*1.1),out=1-d/2.3,an=s.env*(s.tw*Math.exp(-d*1.35)*Math.max(0,out)+s.spin*g);
      const c=Math.cos(an),sn=Math.sin(an),k=d0*(1-c),nx=x*c+(v[1]*z-v[2]*y)*sn+v[0]*k,ny=y*c+(v[2]*x-v[0]*z)*sn+v[1]*k,nz=z*c+(v[0]*y-v[1]*x)*sn+v[2]*k;
      x=nx;y=ny;z=nz;add+=s.env*g*(s.eye?.17:.05);
      // A spiral of cloud and clear air winds out of every storm.
      const ax=x-v[0]*d0,az=z-v[2]*d0,ay=y-v[1]*d0,fr=ax*s.u[0]+ay*s.u[1]+az*s.u[2],si=ax*s.w[0]+ay*s.w[1]+az*s.w[2];
      arm+=s.env*Math.exp(-((d-.75)*(d-.75))*2.2)*fr/(Math.hypot(fr,si)+1e-4)*(s.eye?.07:.12);
      if(s.eye&&d<.1)eye=Math.min(eye,d/.1);
    }
    // Broad shapes follow the storms all the way round. Fine ones follow only part of the way, so cloud breaks up into
    // flecks and holes instead of being drawn out into threads.
    const wx=n3(x*2.3+e,y*2.3,z*2.3)-.5,wy=n3(x*2.3,y*2.3+31+e,z*2.3)-.5,wz=n3(x*2.3,y*2.3,z*2.3+57-e)-.5;
    const ux=x+wx*.38,uy=y+wy*.3,uz=z+wz*.38,fx=lerp(x0,ux,.55),fy=lerp(y0,uy,.55),fz=lerp(z0,uz,.55);
    const big=n3(ux*2.6+e,uy*4.4,uz*2.6)*.6+n3(ux*5.6+20,uy*10-e,uz*5.6)*.4;
    const mid=n3(ux*12+3,uy*19-e,uz*12)*.55+n3(fx*25,fy*36+7,fz*25+e*2)*.45;
    const fine=n3(fx*52+e*3,fy*66,fz*52)*.5+n3(x0*104,y0*118+e*4,z0*104)*.32+n3(x0*205,y0*205,z0*205)*.18;
    // Thin curved streaks, where two bodies of air slide past each other.
    const rid=1-Math.abs(n3(ux*5+70,uy*11,uz*5+e)*2-1);
    const v=big*.46+mid*.3+fine*.24+smooth(.8,1,rid)*.07+add+arm;
    map[r*mc+i]=clamp((v-.378)*640*eye,0,255);
  }
}

/* ---------- the globe: light and colour ---------- */
// Every pixel of the disc has a place on the globe, a zone of light and a zone of air. A table gives the colour of each
// kind of ground or cloud in each zone, so the picture keeps to a limited set of colours.
const LZ=20,AZ=6;let eN=0,eIdx,eRow,eLon,eZone,eNx,eNy,eBay,LUT;
let rot=WORLD.start,sunX=WORLD.sunX,sunY=WORLD.sunY,zoneRow=0;
// The glint stands where the globe would mirror the sun to us, so the sun's direction follows from it.
function sunView(){const z=Math.sqrt(1-sunX*sunX-sunY*sunY);return[2*z*sunX,2*z*sunY,2*z*z-1];}
const ct=Math.cos(WORLD.tilt),st=Math.sin(WORLD.tilt),cr=Math.cos(WORLD.roll),sr=Math.sin(WORLD.roll);
// From the screen's axes, right, up and toward us, to the globe's, and back.
function toGlobe(x,y,z,r){const x1=x*cr+y*sr,y1=-x*sr+y*cr,y2=y1*ct+z*st,z2=-y1*st+z*ct,c=Math.cos(r),s=Math.sin(r);return[x1*c+z2*s,y2,z2*c-x1*s];}
function toView(lon,lat){const cl=Math.cos(lat*RAD),a=lon*RAD-rot,x=Math.sin(a)*cl,y2=Math.sin(lat*RAD),z2=Math.cos(a)*cl,y1=y2*ct-z2*st,z=y2*st+z2*ct;return[x*cr-y1*sr,x*sr+y1*cr,z];}
function globe(){
  buildMaps();
  const x0=Math.max(0,Math.floor(ecx-ER)),x1=Math.min(W,Math.ceil(ecx+ER)),y0=Math.max(0,Math.floor(ecy-ER)),y1=Math.min(H,hz+12,Math.ceil(ecy+ER));
  const cap=Math.max(0,(x1-x0)*(y1-y0));
  eIdx=new Uint32Array(cap);eRow=new Uint32Array(cap);eLon=new Float32Array(cap);eZone=new Uint16Array(cap);eNx=new Float32Array(cap);eNy=new Float32Array(cap);eBay=new Float32Array(cap);eN=0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const nx=(x+.5-ecx)/ER,ny=(ecy-y-.5)/ER,d=nx*nx+ny*ny;if(d>=1)continue;
    const g=toGlobe(nx,ny,Math.sqrt(1-d),0),j=eN++;
    eIdx[j]=y*W+x;eNx[j]=nx;eNy[j]=ny;
    eRow[j]=clamp(Math.floor((.5-Math.asin(clamp(g[1],-1,1))/PI)*mr),0,mr-1)*mc;
    eLon[j]=(Math.atan2(g[0],g[2])/TAU+.5)*mc+mc-.5;
    eBay[j]=(bay(x,y)-.5)*9;
  }
  zones(0,eN);
  if(!LUT)colours();
}
function zones(a,b){
  const s=sunView();
  for(let j=a;j<b;j++){
    const nx=eNx[j],ny=eNy[j],nz=Math.sqrt(Math.max(0,1-nx*nx-ny*ny)),l=nx*s[0]+ny*s[1]+nz*s[2],i=eIdx[j],x=i%W,y=(i/W)|0;
    const gx=nx-sunX,gy=ny-sunY,g=Math.exp(-(gx*gx+gy*gy*2.2)/.003)*.75+Math.exp(-(gx*gx+gy*gy*2.2)/.016)*.5+Math.exp(-(gx*gx+gy*gy)/.09)*.4;
    // Zones 0 to 14 run from night to noon and the last five are the glint.
    const lz=clamp(q(clamp((l+.2)/1.2,0,1)*14+g*4.4,x,y,.6),0,LZ-1),az=clamp(q(Math.pow(1-nz,1.7)*7.2-.3,x,y,.6),0,AZ-1);
    eZone[j]=(lz*AZ+az)*32;
  }
}
function colours(){
  LUT=new Uint32Array(LZ*AZ*32);
  const day=[];
  const put=(i,h)=>day[i]=hex(h);
  put(DEEP,'10141c');put(SEA,'141b24');put(SHELF,'21414a');put(FOREST,'2b3826');put(GREEN,'424b2e');put(PLAIN,'5d5636');put(SAND,'94744a');put(DUNE,'a98955');put(ROCK,'64503a');put(ICE,'e9ece6');put(TUNDRA,'6f6f5c');put(PACK,'a9bcc0');put(TOWN,'5c5a40');put(CITY,'6e6a5a');put(NEON,'6e6a64');
  // Five steps of cloud, from a thin veil to the thick white of a storm.
  for(const[i,h]of['6a6860','aea38a','d9c9a4','f4e6c4','fff6de'].entries())put(CLOUD+i,h);
  for(let l=0;l<LZ;l++)for(let a=0;a<AZ;a++)for(let m=0;m<32;m++){
    const c0=day[m];if(!c0)continue;
    const v=l/14*1.2-.2,gl=Math.max(0,l-14)/5,cl=m>=CLOUD,sea=m<=SHELF;
    // Light comes up through brown and amber near the edge of night, as every sunset on the globe is seen at once.
    const br=smooth(-.09,.62,v),low=smooth(.62,.02,v);
    let c=mix(c0,[c0[0]*1.02,c0[1]*.74,c0[2]*.42],low*.85).map(k=>k*br);
    if(gl)c=mix(c,sea?[255,222,158]:[255,246,214],sea?Math.pow(gl,1.7)*.95:gl*.8);
    const air=Math.pow(a/(AZ-1),1.15),teal=[104,186,192];
    c=mix(c,teal.map(k=>k*br),air*(cl?.42:.72));
    if(a===AZ-1)c=mix(c,[150,222,226].map(k=>k*br),.4);
    // Night: the blue of moonlight on cloud, and the lights of the towns.
    const nt=smooth(.16,-.06,v);
    if(nt>0){
      const n=m===CITY?[255,214,140]:m===TOWN?[150,98,46]:m===NEON?[255,120,200]:cl?[9+m-CLOUD,12+(m-CLOUD)*2,20+(m-CLOUD)*3]:sea?[2,3,7]:[5,6,9];
      c=[c[0]+n[0]*nt,c[1]+n[1]*nt,c[2]+n[2]*nt];
    }
    LUT[(l*AZ+a)*32+m]=rgb(...c);
  }
}
const STEP=new Uint8Array(512);for(let v=0;v<512;v++){const d=v-128;STEP[v]=d<66?0:d<92?CLOUD:d<118?CLOUD+1:d<152?CLOUD+2:d<192?CLOUD+3:CLOUD+4;}
function drawEarth(){
  const turn=rot/TAU*mc,M=mc-1,k=clamp(pass/PASS,0,1),A=cloudA,B=cloudB,sh=((turn%mc)+mc)%mc;
  for(let j=0;j<eN;j++){
    const p=eLon[j]+sh,c=p|0,f=p-c,r=eRow[j],a=r+(c&M),b=r+(c+1&M);
    const u=A[a]+(A[b]-A[a])*f,v=B[a]+(B[b]-B[a])*f,s=STEP[(u+(v-u)*k+eBay[j]+128)|0];
    frame[eIdx[j]]=LUT[eZone[j]+(s||surf[f<.5?a:b])];
  }
}
/* ---------- the ground ---------- */
// The dust is a grid of heights fanned out from the eye: a column of it for each column of the screen, with some to spare
// at the sides, and rows that spread further apart with distance. Stones are cut from flat faces, so they catch the light
// on one side like broken rock.
let gW=0,gM=0,gK=0,gZ0=1,gLn=1,grid,gRow,gCol,gIdx,gN=0,gTex,gNor,ground32,gTop,lightRow=0;
const WARM='060608 15140f 2b2821 48443a 6b6556 918a75 b8ae94 ddd2b2 f8efd2'.split(' ').map(h=>rgb(...hex(h)));
const COOL='050609 0a0f14 121b21 1c2b31 2b4147'.split(' ').map(h=>rgb(...hex(h)));
const FARW='060608 141316 262429 3d3a3f 57535a 747078 938d8e b3aa9f d2c7b0'.split(' ').map(h=>rgb(...hex(h)));
const craters=[],prints=[];
{
  const g=stream(3),u=(a,b)=>a+(b-a)*g();
  for(let i=0;i<26;i++){const z=1.2*Math.pow(40,g());craters.push([u(-.75,.75)*z*1.2,z,u(.05,.13)*Math.pow(z,.95)]);}
  // Two lines of boot prints come in from one side and end where the two sat down.
  const from=g()<.5?-1:1;
  for(const s of[-1,1]){
    const x1=WORLD.cx+s*WORLD.gap/2,x0=from*u(1.5,2.1),z0=u(.9,1.5),bend=u(-.3,.3),n=13;
    for(let i=0;i<n;i++){const k=i/n,x=lerp(x0+s*.2,x1,k)+Math.sin(k*PI)*bend,z=lerp(z0,ZP-.35,k),dx=(x1-x0),dz=ZP-z0,l=Math.hypot(dx,dz);const o=(i&1?1:-1)*.1;prints.push([x-dz/l*o+u(-.02,.02),z+dx/l*o,dx/l,dz/l]);}
  }
}
function ground(){
  gM=Math.round(W*.22);gW=W+gM*2;gK=330;
  const near=F*CAM/(H-hz);gZ0=near*.5;gLn=Math.log(60/gZ0)/gK;
  grid=new Float32Array(gW*gK);
  const K=z=>Math.log(z/gZ0)/gLn;
  const zs=new Float32Array(gK);for(let k=0;k<gK;k++)zs[k]=gZ0*Math.exp(k*gLn);
  for(let k=0;k<gK;k++){
    const z=zs[k],far=smooth(9,30,z),flat=smooth(.25,1.1,Math.abs(z-ZP));
    for(let c=0;c<gW;c++){
      const x=(c-gM-cx)/F*z,seat=Math.max(flat,smooth(1,2,Math.abs(x)));
      let h=((vf(x*.8,z*.9,21)-.5)*.1+(vf(x*4.5,z*6,24)-.5)*.024)*lerp(.12,1,seat);
      if(z>5)h+=far*(vf(x*.09+3,z*.1,27)-.28)*1.25+far*(vn(x*.9,z*.5,30)-.5)*.16-.07*smooth(5,9,z)*(1-far);
      grid[k*gW+c]=h;
    }
  }
  // Runs a function over every point of the grid within r of a place on the ground.
  const splat=(x0,z0,r,fn)=>{
    const k0=Math.max(0,Math.floor(K(Math.max(gZ0,z0-r)))),k1=Math.min(gK-1,Math.ceil(K(z0+r)));
    for(let k=k0;k<=k1;k++){
      const z=zs[k],c0=Math.max(0,Math.floor((x0-r)/z*F+cx+gM)),c1=Math.min(gW-1,Math.ceil((x0+r)/z*F+cx+gM));
      for(let c=c0;c<=c1;c++)fn(k*gW+c,(c-gM-cx)/F*z-x0,z-z0);
    }
  };
  for(const[x,z,r]of craters){
    if(Math.abs(z-ZP)<r*1.6+.4&&Math.abs(x)<1.2+r)continue;
    splat(x,z,r*1.7,(i,dx,dz)=>{const d=Math.hypot(dx,dz)/r;grid[i]+=d<1?-.24*r*(1-d*d)+.05*r*d*d:.05*r*smooth(1.7,1,d);});
  }
  for(const[x,z,ux,uz]of prints)splat(x,z,.17,(i,dx,dz)=>{
    const a=(dx*ux+dz*uz)/.145,b=(dx*uz-dz*ux)/(.052+.012*Math.sin(a*2.4)),d=a*a*a*a+b*b;
    if(d<1)grid[i]-=.013+(Math.sin(a*15)>0?.004:0);else if(d<2.4)grid[i]+=.004;
  });
  // Stones of every size, each size only over the stretch of ground where it is worth drawing.
  for(let j=0,s=.02;j<9;j++,s*=1.75){
    const zn=Math.max(gZ0,s*F/(.085*Q)),zf=Math.min(58,s*F/1.7),C=s*2.7,half=(W/2+gM)/F;if(zn>zf)continue;
    for(let iz=Math.floor(zn/C);iz<=zf/C;iz++)for(let ix=Math.floor(-half*(iz+1)*C/C)-1;ix<=half*(iz+1)+1;ix++){
      const h=hash(ix,iz,40+j);
      const x=(ix+hash(ix,iz,60+j))*C,z=(iz+hash(ix,iz,80+j))*C;if(z<zn||z>zf)continue;
      const crowd=vn(x/(s*13),z/(s*13),50+j);if(h>.1+.62*smooth(.4,.85,crowd))continue;
      if(Math.abs(z-ZP)<.75&&Math.abs(x)<1.15&&s>.03||Math.abs(z-ZP)<.4&&Math.abs(x)<1)continue;
      const r=s*(.5+.75*hash(ix,iz,100+j)),top=r*(.16+.42*Math.pow(hash(ix,iz,120+j),1.6)),pl=[];
      const n=4+Math.floor(hash(ix,iz,140+j)*3),a0=hash(ix,iz,160+j)*TAU;
      for(let p=0;p<n;p++){const a=a0+(p+.5*hash(ix+p,iz,180+j))/n*TAU,e=r*(.55+.45*hash(ix,iz+p,200+j)),st=.45+2.4*hash(ix+p,iz+p,220+j);pl.push([Math.cos(a)*st,Math.sin(a)*st,e*st]);}
      const tx=(hash(ix,iz,240+j)-.5)*.7,tz=(hash(ix,iz,260+j)-.5)*.7;
      // Nothing near may stand in front of the two.
      const lim=z<ZP-.1?Math.max(.012,(CAM-.043*z)*1.05):9;
      splat(x,z,r,(i,dx,dz)=>{
        let v=top+tx*dx+tz*dz;for(const p of pl)v=Math.min(v,p[2]-p[0]*dx-p[1]*dz);
        if(v>0){v=Math.min(v,lim+(v-lim)*.12);grid[i]+=v*.96;}
      });
    }
  }
  // Seen from the eye, near ground hides what is behind it, so each column is filled from the bottom of the window up.
  const cap=W*(H-hz+Math.round(.09*Q));gIdx=new Uint32Array(cap);gRow=new Float32Array(cap);gCol=new Uint16Array(cap);gTex=new Float32Array(cap);gNor=new Float32Array(cap*3);gN=0;
  ground32=new Uint32Array(W*H);gTop=new Int16Array(W).fill(H);
  const rows=Array.from({length:H},()=>[]);
  for(let x=0;x<W;x++){
    const c=x+gM;let top=H,py=1e9;
    for(let k=0;k<gK&&top>0;k++){
      const y=hz+F*(CAM-grid[k*gW+c])/zs[k],yi=Math.ceil(y);
      if(yi<top){for(let v=Math.max(0,yi);v<top;v++)rows[v].push(x,k-(py>y&&py<1e8?clamp((v-y)/(py-y),0,1):0));top=Math.max(0,yi);}
      py=y;
    }
    gTop[x]=top;
  }
  for(let y=0;y<H;y++){const l=rows[y];for(let j=0;j<l.length&&gN<cap;j+=2){
    const x=l[j],k=Math.max(0,l[j+1]),c=x+gM,k0=clamp(Math.round(k),1,gK-2),z=gZ0*Math.exp(k*gLn),X=(x-cx)/F*z,i=k0*gW+c;
    const hx=(grid[i+1]-grid[i-1])/(2*z/F),hk=(grid[i+gW]-grid[i-gW])/(zs[k0+1]-zs[k0-1]),hzz=hk-(x-cx)/F*hx,m=1/Math.hypot(hx,1,hzz);
    gIdx[gN]=y*W+x;gRow[gN]=k;gCol[gN]=c;gNor[gN*3]=-hx*m;gNor[gN*3+1]=m;gNor[gN*3+2]=-hzz*m;
    // Streaks and specks in the dust, drawn out sideways as the low view flattens them.
    const w=Math.max(.012,z*.012);
    gTex[gN]=(vf(X/w/5,z/w/2.2,290)-.5)*1.5+(hash(x,y,300)-.5)*.35;
    gN++;
  }}
  lightGround(0,gN);
}
// The sun over the ground creeps round very slowly, so the light is worked out again a few rows at a time, for ever.
let sunDrift=0;
const sunG=()=>{const a=(WORLD.side*(57+sunDrift*14))*RAD,e=WORLD.sunUp+sunDrift*.05,l=1/Math.hypot(1,e);return[Math.sin(a)*l,e*l,-Math.cos(a)*l];};
function lightGround(a,b){
  const s=sunG(),lk=1/gLn;
  for(let j=a;j<b;j++){
    const k=gRow[j],c=gCol[j],z=gZ0*Math.exp(k*gLn),x=(c-gM-cx)/F*z,k0=k|0,nx=gNor[j*3],ny=gNor[j*3+1],nz=gNor[j*3+2],h=grid[Math.min(gK-1,k0)*gW+c];
    let l=nx*s[0]+ny*s[1]+nz*s[2],lit=l>0;
    if(lit){
      // Walk toward the sun and see whether anything stands in the way.
      let d=.006*z+.004;
      for(let n=0;n<17;n++,d*=1.42){
        const X=x+s[0]*d,Z=z+s[2]*d;if(Z<=gZ0)break;
        const kk=Math.log(Z/gZ0)*lk,cc=X/Z*F+cx+gM;if(kk>=gK-1||cc<0||cc>=gW)break;
        if(grid[(kk|0)*gW+(cc|0)]>h+s[1]*d+.002+d*.02){lit=false;break;}
      }
      if(lit&&z>ZP-.12){
        const d=(z-ZP)/-s[2],X=x+s[0]*d,Y=h+s[1]*d;
        for(const p of people){const u=(X-p.pose.x)/p.size,v=Y/p.size;if(v<.62&&Math.abs(u)<(v<.5?.24:.24-(v-.5)*1.5)||u*u+(v-.76)*(v-.76)<.013){lit=false;break;}}
        if(lit)for(const o of things){const u=(X-o.x)/o.w,v=Y/o.h;if(v<1&&Math.abs(u)<.5){lit=false;break;}}
      }
    }
    const i=gIdx[j],px=i%W,py=(i/W)|0,far=z>8;
    // The two press a little shade into the dust round them.
    let ao=1;if(Math.abs(z-ZP)<.5)for(const p of people)ao=Math.min(ao,.45+.55*smooth(.2,.42,Math.hypot(x-p.pose.x,(z-ZP)*.7)));
    if(lit){
      const v=(4.75*Math.pow(l/s[1],.55)+gTex[j]*1.5)*ao;
      ground32[i]=(far?FARW:WARM)[clamp(q(v,px,py),0,8)];
    }else{
      // Out of the sun, only the Earth lights the ground.
      const e=ny*.34+Math.max(0,nz)*.94;
      ground32[i]=COOL[clamp(q((.5+2.9*e+gTex[j]*.7)*ao,px,py),0,4)];
    }
  }
}
// Where a point over the ground stands on the screen: x along, y up and z away, in metres.
const proj=(x,y,z)=>[cx+x/z*F,hz+F*(CAM-y)/z];
function dot(x,y,c){x=Math.round(x);y=Math.round(y);if(x>=0&&x<W&&y>=0&&y<H)frame[y*W+x]=c;}

/* ---------- reliefs ---------- */
// The two, and the things lying by them, are drawn as reliefs: every part is laid into a small buffer of depths, near over
// far, and the finished depths are lit by the sun. Parts melt together where they meet, folds of cloth are pushed into
// the depths, and one part throws a shadow on another.
const SKIN=1,HAIR=2,COAT=3,TRIM=4,RIB=5,PANTS=6,GLOVE=7,METAL=8,GLOW=9,BAND=10,VISOR=11,LEAF=12,SHELL=13,INK=14;
let rw=0,rh=0,rox=0,roy=0,rz,rmat,rpart,rt,rs,rd;
function relief(w,h,ox,oy){
  if(!rz||rz.length<w*h){const n=w*h;rz=new Float32Array(n);rmat=new Uint8Array(n);rpart=new Uint8Array(n);rt=new Float32Array(n);rs=new Float32Array(n);rd=new Float32Array(n);}
  rw=w;rh=h;rox=ox;roy=oy;rz.fill(-9,0,w*h);rmat.fill(0,0,w*h);
}
function put(i,z,mat,part,t,s,k){
  const o=rz[i];
  if(o<-8||k<=0||Math.abs(o-z)>=k){if(z>o){rz[i]=z;rmat[i]=mat;rpart[i]=part;rt[i]=t;rs[i]=s;}return;}
  const g=(k-Math.abs(o-z))/k;if(z>o){rmat[i]=mat;rpart[i]=part;rt[i]=t;rs[i]=s;}rz[i]=Math.max(o,z)+g*g*k*.25;
}
// A limb: a rod from a to b, ra thick at one end and rb at the other.
function rod(a,b,ra,rb,mat,part=0,k=.012,fl=1){
  const ax=a[0],ay=a[1],bx=b[0]-ax,by=b[1]-ay,l2=bx*bx+by*by+1e-9,m=Math.max(ra,rb);
  const x0=Math.max(0,Math.floor(rox+(Math.min(ax,b[0])-m)*RP)),x1=Math.min(rw-1,Math.ceil(rox+(Math.max(ax,b[0])+m)*RP)),y0=Math.max(0,Math.floor(roy-(Math.max(ay,b[1])+m)*RP)),y1=Math.min(rh-1,Math.ceil(roy-(Math.min(ay,b[1])-m)*RP));
  const il=1/Math.sqrt(l2);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const px=(x+.5-rox)/RP-ax,py=(roy-y-.5)/RP-ay,t=clamp((px*bx+py*by)/l2,0,1),dx=px-bx*t,dy=py-by*t,r=ra+(rb-ra)*t,d=dx*dx+dy*dy;
    if(d>=r*r)continue;
    put(y*rw+x,a[2]+(b[2]-a[2])*t+Math.sqrt(r*r-d)*fl,mat,part,t,(px*by-py*bx)*il/r,k);
  }
}
// An egg of three radii turned by the axes in m. pickMat sees the place on it, in its own axes, and says what is there.
function egg(c,m,r,mat,part=0,k=.01,pickMat){
  const R0=Math.max(r[0],r[1],r[2]),x0=Math.max(0,Math.floor(rox+(c[0]-R0)*RP)),x1=Math.min(rw-1,Math.ceil(rox+(c[0]+R0)*RP)),y0=Math.max(0,Math.floor(roy-(c[1]+R0)*RP)),y1=Math.min(rh-1,Math.ceil(roy-(c[1]-R0)*RP));
  const v0=m[2]/r[0],v1=m[5]/r[1],v2=m[8]/r[2],A=v0*v0+v1*v1+v2*v2;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const dx=(x+.5-rox)/RP-c[0],dy=(roy-y-.5)/RP-c[1],u0=(dx*m[0]+dy*m[1])/r[0],u1=(dx*m[3]+dy*m[4])/r[1],u2=(dx*m[6]+dy*m[7])/r[2];
    const B=u0*v0+u1*v1+u2*v2,C=u0*u0+u1*u1+u2*u2-1,D=B*B-A*C;if(D<0)continue;
    const z=(-B+Math.sqrt(D))/A,l0=u0+z*v0,l1=u1+z*v1,l2=u2+z*v2;
    const mt=pickMat?pickMat(l0,l1,l2):mat;if(mt<0)continue;
    put(y*rw+x,c[2]+z,mt,part,l1,l0,k);
  }
}
// A body shape: half widths and depths at a list of heights, with a line down its middle that may lean.
function loft(keys,mat,part,k,mid,e=2.4){
  const top=keys[keys.length-1][0],bot=keys[0][0];
  for(let y=Math.max(0,Math.floor(roy-top*RP));y<=Math.min(rh-1,Math.ceil(roy-bot*RP));y++){
    const v=(roy-y-.5)/RP;if(v<bot||v>top)continue;
    let i=0;while(i<keys.length-2&&v>keys[i+1][0])i++;
    const a=keys[i],b=keys[i+1],f=(v-a[0])/(b[0]-a[0]),g=f*f*(3-2*f)*.6+f*.4,w=lerp(a[1],b[1],g),d=lerp(a[2],b[2],g),z=lerp(a[3]||0,b[3]||0,g),c=mid?mid(v):0;
    for(let x=Math.max(0,Math.floor(rox+(c-w)*RP));x<=Math.min(rw-1,Math.ceil(rox+(c+w)*RP));x++){
      const u=((x+.5-rox)/RP-c)/w;if(Math.abs(u)>=1)continue;
      put(y*rw+x,z+d*Math.pow(1-Math.pow(Math.abs(u),e),1/e),mat,part,v,u,k);
    }
  }
}
const ONE=[1,0,0,0,1,0,0,0,1];
// The axes of something turned by yaw, then tipped by pitch and roll. Its back faces us at rest.
function axes(yaw,pitch,roll){
  const c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cl=Math.cos(roll),sl=Math.sin(roll);
  // Looking up takes the crown toward us and the back of the head down.
  const X=[c,0,s],Y=[-s*sp,cp,c*sp],Z=[-s*cp,-sp,c*cp];
  const turn=v=>[v[0]*cl+v[1]*sl,-v[0]*sl+v[1]*cl,v[2]];
  return[...turn(X),...turn(Y),...turn(Z)];
}
const at=(c,m,x,y,z)=>[c[0]+m[0]*x+m[3]*y+m[6]*z,c[1]+m[1]*x+m[4]*y+m[7]*z,c[2]+m[2]*x+m[5]*y+m[8]*z];
// Six tones of one colour, from ink to where the sun is full on it. Shade leans to the blue-green of the Earth.
function ramp(h){
  const c=typeof h==='string'?hex(h):h;
  return[[.1,.1],[.24,.3],[.46,.22],[.74,.08],[1,0],[1.16,0]].map(([v,cool],i)=>{let o=[c[0]*v,c[1]*v,c[2]*v];o=mix(o,[26,58,70],cool);if(i===5)o=mix(o,[255,246,214],.3);return o;});
}
let RP=100;
// Lights the reliefs and writes them out as pixels. fold(i) gives the depth to add at a pixel, and may change its material.
function develop(out,ramps,fold,seed){
  const n=rw*rh,s=sunG(),il=1/Math.hypot(s[0]*.8,.52,.62),lx=s[0]*.8*il,ly=.52*il,lz=.62*il;
  if(fold)for(let i=0;i<n;i++)rd[i]=rmat[i]?fold(i):0;
  if(fold)for(let i=0;i<n;i++)if(rmat[i])rz[i]+=rd[i];
  const stp=RP*.017,sx=lx*stp,sy=-ly*stp,sz=lz*.017;
  for(let y=0;y<rh;y++)for(let x=0;x<rw;x++){
    const i=y*rw+x,m=rmat[i];if(!m){out[i]=0;continue;}
    const z=rz[i],a=x>0?rz[i-1]:-9,b=x<rw-1?rz[i+1]:-9,c=y>0?rz[i-rw]:-9,d=y<rh-1?rz[i+rw]:-9;
    const E=.045,za=Math.abs(a-z)<E?a:z,zb=Math.abs(b-z)<E?b:z,zc=Math.abs(c-z)<E?c:z,zd=Math.abs(d-z)<E?d:z;
    const nx=(za-zb)*RP/((za!==z)+(zb!==z)||1),ny=(zd-zc)*RP/((zc!==z)+(zd!==z)||1),nl=1/Math.hypot(nx,ny,1);
    let l=(nx*lx+ny*ly+lz)*nl;
    if(l>0){for(let j=1;j<12;j++){const X=Math.round(x+sx*j),Y=Math.round(y+sy*j);if(X<0||X>=rw||Y<0)break;const o=rz[Y*rw+X];if(o>z+sz*j+.012&&o<z+sz*j+.3){l*=.12;break;}}}
    let v=l<=.12?1:l<.4?2:l<.68?3:l<.93?4:5;
    const C=ramps[m]||ramps[COAT];
    // Ink where one part passes behind another, and light from the Earth along every edge that stands against the sky.
    const edge=a<-8||b<-8||c<-8;
    if(!edge&&Math.max(a,b,c,d)-z>.03)v=Math.min(v,m===HAIR?2:Math.max(a,b,c,d)-z>.06?0:1);
    let o=C[v];
    if(m===GLOW)o=C[4];
    else if(edge&&m!==INK){const up=c<-8?.62:.42;o=mix(C[Math.max(v,3)],[206,232,224],up);}
    out[i]=rgb(o[0],o[1],o[2]);
  }
}

/* ---------- the two ---------- */
const COATS=['c8502c','a8283a','2f7a74','44599c','66753e','d8d2c4','4a4c5c','7d4c8c','d08294','b0683a','5088ac','93a2a6'];
const TRIMS=['e9e4d4','ffcf7a','30303c','62d2ca','e0653a','d84f7a','f2f0ea'];
const HAIRS=['2c2320','4c3224','7d5432','c08c4c','1f212c','93342a','2f8f88','cf5a8c','4a62b8','5c3a52','8a8f98'];
const SKINS=['f0c6a4','dca67e','b87c54','8c583a','5e3a28'];
const people=[];
function dress(side,used){
  const p={side,size:rr(.95,1.04),phase:rr(0,TAU),rate:rr(.2,.28)};
  do{p.cut=wpick([['bomber',3],['puffer',3],['hoodie',3],['parka',2],['suit',3],['coat',2.4]]);}while(used&&used.cut===p.cut);
  do{p.coat=pick(COATS);}while(used&&used.coat===p.coat);
  do{p.trim=pick(TRIMS);}while(p.trim===p.coat);
  do{p.hair=wpick([['crop',3],['messy',3],['pony',2.6],['bun',2],['long',3],['curls',2.6],['braids',2],['beanie',2.4],['bob',1.6]]);}while(used&&used.hair===p.hair);
  do{p.tint=pick(HAIRS);}while(used&&used.tint===p.tint);
  p.skin=pick(SKINS);p.pants=pick(['2e323e','3c3a34','4a4640','2a3a44','453548']);p.gloves=chance(p.cut==='suit'?.8:.3);p.seed=ri(1,1e6);p.bulk=rr(.94,1.08);
  p.badge=chance(.62);p.pipe=chance(.35);
  p.sit=wpick([['prop',5],['one',3],['lap',2],['back',2],['knees',2]]);p.legs=chance(.5)?'crossed':'ahead';
  p.free=chance(.5)?-1:1;
  p.home=WORLD.cx+side*WORLD.gap/2;p.gaze={yaw:0,pitch:0,left:0};
  p.pose={x:p.home,lean:0,hunch:0,yaw:0,pitch:.05,roll:0,L:[-.32,.03,.05],R:[.32,.03,.05]};
  p.vel={lean:0,hunch:0,yaw:0,pitch:0,roll:0,L:[0,0,0],R:[0,0,0]};p.sway=0;p.swayV=0;
  p.ramps={[SKIN]:ramp(p.skin),[HAIR]:ramp(p.tint),[COAT]:ramp(p.coat),[TRIM]:ramp(p.trim),[RIB]:ramp(mix(hex(p.coat),[30,30,40],.62)),[PANTS]:ramp(p.pants),[GLOVE]:ramp(p.gloves?mix(hex(p.trim),[60,60,70],.5):p.skin),
    [METAL]:ramp('b8bcc0'),[GLOW]:ramp(pick(['62f0e4','ff8a5c','ffcf7a','ff7ac0'])),[BAND]:ramp(p.trim),[INK]:ramp('1a1c22')};
  return p;
}
people.push(dress(-1,null));people.push(dress(1,people[0]));
if(N.DEBUG)for(const[k,i]of[['a',0],['b',1]])if(QS.has(k))for(const v of QS.get(k).split(',')){
  const p=people[i];if(['bomber','puffer','hoodie','parka','suit','coat'].includes(v))p.cut=v;else if(['prop','one','lap','back','knees'].includes(v))p.sit=v;else p.hair=v;
}
function setPeople(){
  for(const p of people){p.w=Math.ceil(1.56*P*p.size);p.h=Math.ceil(1.34*P*p.size);p.ox=p.w/2;p.oy=p.h-Math.ceil(.05*P);p.px=new Uint32Array(p.w*p.h);paintPerson(p);}
  for(const o of things)paintThing(o);
}
// A joint between two points: where the elbow goes, bent toward a side.
function elbow(a,b,l1,l2,pole){
  const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];let l=Math.hypot(...d)||1e-6;const reach=(l1+l2)*.995;
  if(l>reach){for(let i=0;i<3;i++){d[i]*=reach/l;b[i]=a[i]+d[i];}l=reach;}
  const u=d.map(v=>v/l),k=(l*l+l1*l1-l2*l2)/(2*l),h=Math.sqrt(Math.max(0,l1*l1-k*k)),dt=pole[0]*u[0]+pole[1]*u[1]+pole[2]*u[2];
  const w=[pole[0]-u[0]*dt,pole[1]-u[1]*dt,pole[2]-u[2]*dt],m=Math.hypot(...w)||1;
  return[0,1,2].map(i=>a[i]+u[i]*k+w[i]/m*h);
}
function paintPerson(p){
  const o=p.pose,B=p.bulk;RP=P*p.size;
  relief(p.w,p.h,p.ox,p.oy);
  const br=Math.sin(p.phase),low=1-.055*clamp(o.hunch,-1,1),mid=y=>o.lean*Math.pow(Math.max(0,y)/.75,1.4);
  const zz=y=>-.16*o.hunch*Math.pow(Math.max(0,y)/.7,1.6);           // hunching takes the shoulders away from us
  const big=p.cut==='puffer'?1.13:p.cut==='parka'?1.1:p.cut==='coat'?1.02:p.cut==='suit'?.93:p.cut==='hoodie'?1.03:1.05;
  const g=B*big;
  // Legs and seat.
  const cross=p.legs==='crossed'&&p.sit!=='knees';
  loft([[-.004,.184,.115,-.01],[.04,.192,.125,-.01],[.12,.172,.12,-.01],[.2,.14,.1,-.01]],PANTS,1,.02,mid);
  for(const s of[-1,1])if(cross){rod([s*.1,.08,-.02],[s*.35,.1,-.16],.075,.062,PANTS,1,.02);rod([s*.35,.1,-.17],[s*.1,.05,-.36],.06,.05,PANTS,1,.02);}
    else rod([s*.1,.075,-.02],[s*.17,p.sit==='knees'?.36:.08,-.4],.078,.06,PANTS,1,.02);
  // The body of the coat.
  const Y=v=>v*low+(v>.3?br*.0035:0),W1=1+br*.006;
  const row=(y,w,d)=>[Y(y),w*g*W1,d*g,zz(y)];
  const hem=p.cut==='coat'?[[-.002,.262,.17],[.04,.236,.16],[.12,.196,.14],[.22,.158,.118]]:p.cut==='suit'?[[.1,.17,.115],[.15,.158,.112],[.22,.146,.108]]:
    p.cut==='parka'?[[.004,.208,.15],[.06,.205,.15],[.16,.186,.135],[.24,.172,.125]]:[[.045,.184,.136],[.08,.197,.143],[.15,.188,.135],[.24,.168,.122]];
  loft([...hem.map(k=>row(...k)),row(.33,.172,.118),row(.43,.19,.115),row(.505,.192,.102),row(.55,.158,.088),row(.59,.092,.07),row(.615,.068,.058)],COAT,2,.012,mid);
  // Arms.
  const hands=[];
  for(const s of[-1,1]){
    const T=(s<0?o.L:o.R).slice(),sh=[mid(.5)+s*.165*g,Y(.505),zz(.5)+.005];
    const grounded=T[1]<.1&&T[2]>-.1;
    const el=elbow(sh,T,.268,.255,grounded?[s*.5,-.1,.8]:[s*.9,-.35,.25]);
    const r=p.cut==='puffer'?1.24:p.cut==='suit'?.88:p.cut==='parka'?1.12:1;
    rod(sh,el,.064*r*B,.055*r*B,COAT,s<0?3:4,.016);
    const cu=[0,1,2].map(i=>lerp(el[i],T[i],.86));
    rod(el,cu,.056*r*B,.043*r*B,COAT,s<0?5:6,.02);
    hands.push([s,T,el,cu,grounded]);
  }
  for(const[s,T,el,cu,grounded]of hands){
    rod(cu,T,.03,.026,GLOVE,7,.008);
    if(grounded){
      egg([T[0]+s*.022,T[1]+.002,T[2]+.01],ONE,[.04,.022,.04],GLOVE,7,.008);
      for(let f=0;f<4;f++)rod([T[0]+s*.045,T[1]-.002,T[2]+.03-f*.014],[T[0]+s*(.1-.012*Math.abs(f-1.3)),.008+f*.0035,T[2]+.052-f*.034],.0098,.0075,GLOVE,7,.002);
      rod([T[0]+s*.01,T[1],T[2]+.03],[T[0]+s*.034,.006,T[2]+.075],.011,.0085,GLOVE,7,.002);
    }else{
      const d=[T[0]-el[0],T[1]-el[1],T[2]-el[2]],l=Math.hypot(...d)||1,u=d.map(v=>v/l),e=[T[0]+u[0]*.035,T[1]+u[1]*.035,T[2]+u[2]*.035];
      rod(T,e,.03,.031,GLOVE,7,.008,.7);
      for(let f=0;f<4;f++){const o2=(f-1.5)*.0155,len=.062-.007*Math.abs(f-1.6),q0=[e[0]-u[1]*o2,e[1]+u[0]*o2,e[2]];rod(q0,[q0[0]+u[0]*len-u[1]*o2*.5,q0[1]+u[1]*len+u[0]*o2*.5,q0[2]+u[2]*len],.0095,.0075,GLOVE,7,.002);}
      rod([T[0]+u[1]*s*.02,T[1]-u[0]*s*.02,T[2]],[T[0]+u[1]*s*.05+u[0]*.03,T[1]-u[0]*s*.05+u[1]*.03,T[2]],.011,.009,GLOVE,7,.002);
    }
  }
  // Neck and head.
  const nk=[mid(.6),Y(.585),zz(.6)-.012],roll=o.roll+o.lean*.5,M=axes(o.yaw,o.pitch,roll);
  const hd=[mid(.76)+Math.sin(roll)*.05,Y(.738)-.012*Math.abs(roll)+Math.min(0,-o.pitch*.012),zz(.76)-.02+o.pitch*.03];
  rod(nk,at(hd,M,0,-.05,.012),.05,.047,SKIN,8,.012);
  collar(p,mid,Y,zz,g);
  head(p,hd,M);
  const D=p.seed%997;
  develop(p.px,p.ramps,i=>cloth(p,i,D,low),p.seed);
  p.head=hd;
}
function collar(p,mid,Y,zz,g){
  const c=mid(.58),z=zz(.58);
  if(p.cut==='hoodie'||p.cut==='parka'){
    egg([c,Y(.572),z+.05],ONE,[.128*g,.062,.075],COAT,9,.02);egg([c,Y(.602),z+.028],ONE,[.1*g,.034,.07],p.cut==='parka'?TRIM:RIB,10,.004);
  }else if(p.cut==='suit'){loft([[Y(.572),.098,.092,z-.005],[Y(.588),.102,.098,z-.005],[Y(.604),.096,.09,z-.005]],METAL,11,0,mid);
    loft([[Y(.265),.066,.03,z+.1],[Y(.275),.074,.036,z+.1],[Y(.43),.074,.036,z+.1],[Y(.44),.064,.03,z+.1]],TRIM,12,0,mid,7);loft([[Y(.33),.048,.03,z+.112],[Y(.395),.048,.03,z+.112]],INK,12,0,mid,7);rod([c-.03,Y(.3),z+.13],[c+.03,Y(.3),z+.13],.006,.006,GLOW,12,0);for(const s of[-1,1])rod([c+s*.045,Y(.45),z+.105],[c+s*.075,Y(.575),z+.07],.0085,.0085,INK,13,.001);}
  else if(p.cut==='coat')loft([[Y(.54),.118*g,.09,z],[Y(.58),.096*g,.09,z+.006],[Y(.645),.088*g,.086,z+.008]],COAT,9,.006,mid);
  else if(p.cut==='puffer')loft([[Y(.55),.115,.092,z],[Y(.585),.1,.1,z+.004],[Y(.628),.092,.092,z+.004]],COAT,9,.006,mid);
  else loft([[Y(.555),.105,.082,z],[Y(.585),.086,.084,z+.004],[Y(.622),.078,.078,z+.004]],RIB,9,.004,mid);
}
function head(p,h,M){
  const e=(x,y,z,r,mat,part,k,f)=>egg(at(h,M,x,y,z),M,r,mat,part,k,f),sw=p.sway;
  e(0,.018,.004,[.074,.098,.092],SKIN,14,.01);
  e(0,-.05,-.034,[.054,.056,.058],SKIN,14,.03);
  e(0,-.012,-.092,[.011,.019,.019],SKIN,14,.012);
  for(const s of[-1,1]){e(s*.076,-.012,.002,[.011,.026,.017],SKIN,15,.002);e(s*.034,.004,-.081,[.0065,.0055,.007],INK,15,0);}
  if(p.hair==='beanie'){
    e(0,.04,.004,[.09,.096,.104],TRIM,16,.004,(x,y,z)=>y<-.12?-1:TRIM);
    e(0,.028,.004,[.094,.05,.108],RIB,17,0,(x,y,z)=>y<-.75||y>.45?-1:TRIM);
    e(0,-.012,.03,[.082,.07,.074],HAIR,18,.004,(x,y,z)=>z<-.1||y<-.8?-1:HAIR);
    return;
  }
  const face=(x,y,z)=>z<-.42&&y<.42||z<-.05&&y<-.12||y<-.72;
  const cap=(rx,ry,rz2,low=-.72)=>e(0,.03,.01,[rx,ry,rz2],HAIR,16,.004,(x,y,z)=>z<-.42&&y<.42||z<-.05&&y<-.12||y<low?-1:HAIR);
  const g=stream(p.seed),u=(a,b)=>a+(b-a)*g();
  // Locks: tapered rods out of the head, from a point on it along a direction.
  const lock=(a,b,l,r,lay=.5)=>{const x=Math.sin(a)*Math.cos(b),y=Math.sin(b),z=Math.cos(a)*Math.cos(b),c=at(h,M,x*.07,.03+y*.082,.01+z*.08),d=[x*(1-lay),y*(1-lay)-lay*.8,z*(1-lay)],n=Math.hypot(...d),t=at(c,M,d[0]/n*l,d[1]/n*l,d[2]/n*l);t[0]+=sw*l*4;rod(c,t,r,.002,HAIR,16,.006);};
  switch(p.hair){
    case'crop':cap(.081,.104,.1,-.66);for(let i=0;i<14;i++)lock(u(-1.6,1.6),u(.3,1.4),u(.026,.042),.02,.1);break;
    case'messy':cap(.083,.104,.101);for(let i=0;i<30;i++){const b=u(-.45,1.4);lock(u(-1.8,1.8),b,u(.045,.078),u(.016,.026),b>.5?u(0,.3):u(.5,.85));}break;
    case'bob':cap(.088,.108,.106);e(0,-.024,.008,[.097,.088,.1],HAIR,16,.02,(x,y,z)=>z<-.4||y<-.78?-1:HAIR);break;
    case'pony':case'bun':{
      cap(.082,.104,.102);const b=at(h,M,0,.075,.095);
      if(p.hair==='bun'){egg(at(h,M,0,.11,.085),M,[.045,.042,.042],HAIR,17,.006);for(let i=0;i<4;i++)lock(u(-1.2,1.2),u(-.5,-.2),.05,.007,.8);}
      else{egg(b,M,[.02,.02,.02],TRIM,17,0);let a=b;for(let i=1;i<=6;i++){const n=[b[0]+sw*i*i*.028,b[1]+.012-i*.0345+(i===1?.012:0),b[2]+.028+.006*Math.min(i,3)-Math.max(0,i-3)*.006];rod(a,n,.024+.004*Math.min(i,3)-(i>4?.008*(i-4):0),.024+.004*Math.min(i+1,3)-(i>3?.008*(i-3):0),HAIR,17,.012);a=n;}}
      break;
    }
    case'long':{
      cap(.086,.107,.105);const c=at(h,M,0,.02,.02);
      for(let i=0;i<9;i++){const k=(i-4)/4,a=at(h,M,k*.078,-.01,.04+.035*(1-k*k)),l=u(.24,.33);let b=a;for(let j=1;j<=4;j++){const f=j/4,n=[a[0]+(c[0]-a[0])*.05*f+k*.022*f+sw*f*f*1.1,a[1]-l*f,Math.max(a[2],.06+.045*f)+.018*f];rod(b,n,.027-.003*j,j===4?.004:.024-.003*j,HAIR,17,.012);b=n;}}
      break;
    }
    case'curls':cap(.09,.112,.11);for(let i=0;i<90;i++){const a=u(-1.9,1.9),b=u(-.6,1.5),x=Math.sin(a)*Math.cos(b),y=Math.sin(b),z=Math.cos(a)*Math.cos(b);egg(at(h,M,x*.095,.034+y*.108,.01+z*.1),M,[.021,.021,.021],HAIR,17,.004);}break;
    case'braids':cap(.084,.105,.103);for(const s of[-1,1]){let a=at(h,M,s*.05,-.045,.07);for(let i=0;i<9;i++){const n=[a[0]+s*.0035+sw*i*.022,a[1]-.026,Math.max(a[2],.05+i*.012)];rod(a,n,i<8?.0195-.0006*i:.008,i<8?.0125:.003,HAIR,17,.002);if(i===7)egg(n,ONE,[.013,.008,.013],TRIM,18,0);a=n;}}break;
  }
}
// Folds, seams, stripes and badges, by part of the body.
function cloth(p,i,D,low){
  const part=rpart[i],m=rmat[i],t=rt[i],s=rs[i],C=p.cut;
  if(m===HAIR){
    if(p.hair==='curls')return 0;
    const x=i%rw,y=(i/rw)|0,k=RP/140;
    return(vn((x+y*.12)/(2.1*k),y/(15*k),D)-.5)*.013;
  }
  if(m===TRIM&&part>=16)return Math.sin(s*42)*.0022;
  if(part===2){
    // The back. t is height, s runs from one side to the other.
    const y=t/low,w=Math.abs(s);
    if(C==='puffer'){const f=((y+.012)/.073)%1,e=2*f-1;return .019*Math.sqrt(Math.max(0,1-e*e))+(vn(s*9+D,Math.floor((y+.012)/.073)*7+f*1.3,400)-.5)*.013*(1.2-Math.abs(e));}
    let d=0;
    // Creases run in from the armpits, across the small of the back, and gather over the hem.
    const a=vn(s*1.5+D+Math.sign(s)*w,y*11+w*3,402)*.8+vn(s*3+D,y*19+w*4,403)*.2,b=vn(s*2+D+9,y*13-w*3.4,405);
    const amp=(C==='suit'?.45:C==='hoodie'?1.05:C==='coat'?.8:1)*(.35+.9*smooth(.44,.2,y));
    d+=(1-Math.abs(a*2-1)*1.5)*.022*amp+(b-.5)*.012*amp;
    if(C==='bomber'){if(y<.072){rmat[i]=RIB;return Math.sin(s*70)*.0025-.006;}if(y>.345&&y<.415){rmat[i]=BAND;}if(Math.abs(y-.345)<.006||Math.abs(y-.415)<.006)d-=.006;}
    if(C==='hoodie'&&y<.07){rmat[i]=RIB;return Math.sin(s*70)*.0022-.006;}
    if(C==='coat'){if(w<.022)d-=.012;if(y>.215&&y<.25){rmat[i]=RIB;d=.005;}if(y<.2&&w<.05)d-=.012;}
    if(C==='parka'){if(Math.abs(y-.235)<.012)d-=.013;if(y>.44&&Math.abs(y-.445)<.006)d-=.007;}
    if(C==='suit'){if(Math.abs(w-.56)<.035||Math.abs(y-.24)<.007)d-=.006;if(w>.6&&y>.24&&y<.46)rmat[i]=BAND;if(y<.145&&y>.118){rmat[i]=INK;d=.004;}}
    if(p.pipe&&C!=='suit'&&Math.abs(w-.8)<.035&&y>.12&&y<.44)rmat[i]=GLOW;
    // A badge, made up on the spot: a pattern of nine by nine, the same on both sides.
    if(p.badge&&(C==='hoodie'||C==='coat'||C==='parka'||C==='bomber')){
      const cell=.0165,cy=C==='bomber'?.245:.36,gx=Math.floor(Math.abs(s*.18)/cell),gy=Math.floor((y-cy+cell*4.5)/cell);
      if(gx<5&&gy>=0&&gy<9){const r=Math.hypot(gx,gy-4);if(r<4.7&&(r>3.6||hash(gx,gy,p.seed)<.46))rmat[i]=C==='bomber'?BAND:TRIM;}
    }
    return d;
  }
  if(part>=3&&part<=6){
    const up=part<5,v=up?t:1+t;
    if(C==='puffer'){const f=(v*3.1)%1,e=2*f-1;return .017*Math.sqrt(Math.max(0,1-e*e))+(vn(s*3+D+part,v*20,410)-.5)*.006;}
    if(C==='suit'){if(Math.abs(v-1)<.26)return Math.abs(Math.sin(v*28))*.009;if(!up&&t>.84){rmat[i]=METAL;return .004;}if(up&&t<.42&&t>.3)rmat[i]=BAND;return(vn(s*2+D,v*7+part*9,411)-.5)*.012;}
    if(!up&&t>.86&&C!=='coat'){rmat[i]=RIB;return Math.sin(s*26)*.002-.004;}
    if(C==='bomber'&&up&&t>.46&&t<.72)rmat[i]=BAND;
    const n=vn(s*.8+D+part*7,v*7+s*1.2*(part&1?1:-1),412)*.85+vn(s+D,v*15,413)*.15,k=.55+.75*Math.exp(-(((v-1)/.32)**2))+.5*smooth(1.6,1.85,v);
    return(1-Math.abs(n*2-1)*1.8)*.017*k;
  }
  if(part===1)return(vf(s*2+D,t*22,416)-.5)*.016;
  if(part===9)return C==='puffer'?0:(vf(s*3+D,t*4,418)-.5)*.02;
  if(part===10)return(hash(i%rw,(i/rw)|0,420)-.5)*(C==='parka'?.02:.004);
  return 0;
}

/* ---------- things lying by them ---------- */
const things=[];
{
  // Something small may stand in the dust between the two, and something larger off to one side.
  const kinds=[pick(['flask','jar','lamp']),pick(['radio','case','jar'])],spare=ri(0,2);
  for(const p of people){const s=p.side;things.push({kind:'helmet',x:p.home+s*rr(.5,.64),z:rr(3.72,4.1),w:.34,h:.34,yaw:s*rr(1.5,2.7),tint:chance(.5)?p.coat:'e2ddd0',seed:ri(1,1e6)});}
  for(let i=0;i<spare;i++)things.push({kind:kinds[i],x:i?WORLD.cx+(chance(.5)?1:-1)*rr(1.34,1.5):WORLD.cx+rr(-.06,.06),z:i?rr(3.75,4.05):rr(3.44,3.54),w:.2,h:.22,yaw:rr(-.5,.5),tint:pick(COATS),seed:ri(1,1e6),blink:rr(0,9)});
}
function paintThing(o){
  RP=F/o.z;o.pw=Math.ceil(.44*RP);o.ph=Math.ceil(.42*RP);o.px=new Uint32Array(o.pw*o.ph);const ox=o.pw/2,oy=o.ph-2;
  relief(o.pw,o.ph,ox,oy);
  const ramps={[SHELL]:ramp(o.tint),[METAL]:ramp('a8acb0'),[INK]:ramp('22242a'),[VISOR]:ramp('c98a34'),[LEAF]:ramp('5fa04a'),[GLOW]:ramp('ffcf7a'),[COAT]:ramp(o.tint)};
  const M=axes(o.yaw,.12,o.yaw*.06);
  switch(o.kind){
    case'helmet':
      loft([[0,.115,.115],[.02,.12,.12],[.045,.112,.112]],METAL,1,0);
      egg([0,.165,0],M,[.142,.142,.148],SHELL,2,.006);
      egg([0,.17,0],M,[.146,.135,.158],VISOR,3,0,(x,y,z)=>z>-.3||Math.abs(y)>.62?-1:Math.abs(y)>.52||z>-.37?INK:VISOR);
      egg(at([0,.165,0],M,.135,0,.01),M,[.022,.034,.034],METAL,4,0);egg(at([0,.165,0],M,-.135,0,.01),M,[.022,.034,.034],METAL,4,0);break;
    case'radio':loft([[0,.1,.05],[.13,.1,.05]],SHELL,1,0,null,9);egg([-.045,.062,.045],ONE,[.036,.036,.012],INK,2,0);egg([.045,.08,.045],ONE,[.034,.016,.012],METAL,2,0);rod([.08,.12,0],[.14,.32,0],.005,.003,METAL,3,0);break;
    case'flask':loft([[0,.036,.036],[.17,.036,.036]],SHELL,1,0,null,2);loft([[.17,.032,.032],[.215,.03,.03]],METAL,2,0,null,2);break;
    case'jar':loft([[0,.052,.052],[.05,.054,.054]],INK,1,0,null,2);for(let i=0;i<7;i++){const a=i*2.4,l=.05+.09*hash(i,o.seed,7);rod([0,.05,0],[Math.cos(a)*.04,.05+l,Math.sin(a)*.04],.006,.004,LEAF,2,0);egg([Math.cos(a)*.045,.055+l,Math.sin(a)*.04],ONE,[.02,.012,.015],LEAF,2,0);}break;
    case'lamp':loft([[0,.05,.05],[.03,.05,.05]],INK,1,0,null,2);loft([[.03,.038,.038],[.12,.038,.038]],GLOW,2,0,null,2);loft([[.12,.048,.048],[.145,.03,.03]],INK,3,0,null,2);break;
    case'case':loft([[0,.13,.06],[.17,.13,.06]],SHELL,1,0,null,10);loft([[.075,.132,.064],[.095,.132,.064]],INK,2,0,null,10);rod([-.035,.18,0],[.035,.18,0],.01,.01,INK,3,0);break;
  }
  develop(o.px,ramps,null,o.seed);
}
function blit(px,w,h,x0,y0){
  for(let y=Math.max(0,-y0);y<h&&y+y0<H;y++){const r=y*w,f=(y+y0)*W;for(let x=Math.max(0,-x0);x<w&&x+x0<W;x++){const c=px[r+x];if(c)frame[f+x+x0]=c;}}
}
function drawThing(o){
  const[x,y]=proj(o.x,0,o.z);blit(o.px,o.pw,o.ph,Math.round(x-o.pw/2),Math.round(y)-o.ph+3);
  if(o.kind==='radio'&&noise(t*1.7+o.blink*30)>.52)dot(x+.045*RP2(o),y-.1*RP2(o),rgb(255,96,72));
}
const RP2=o=>F/o.z;
function drawPerson(p){const[x,y]=proj(p.pose.x,0,ZP);blit(p.px,p.w,p.h,Math.round(x-p.ox),Math.round(y-p.oy));}

/* ---------- how they move ---------- */
const GROUND=s=>[s*.345,.03,.05];
function rest(p,s){
  switch(p.sit){
    case'prop':return[s*(.335+.015*p.bulk),.03,.05];
    case'back':return[s*.29,.03,.17];
    case'one':return s===p.free?[s*.1,.17,-.27]:GROUND(s);
    case'lap':return[s*.07,.15,-.29];
    default:return[-s*.02,.33,-.38];
  }
}
// Every number of a pose follows its goal like a weight on a damped spring, so nobody ever snaps from one to another.
function ease(o,v,k,goal,w,dt){const a=(goal-o[k])*w*w-2*w*v[k];v[k]+=a*dt;o[k]+=v[k]*dt;}
function movePerson(p,dt){
  const o=p.pose,v=p.vel;
  p.phase+=dt*TAU*p.rate;
  const g={lean:.012*Math.sin(t*.05+p.phase*.1),hunch:p.sit==='knees'?.75:p.sit==='lap'?.4:p.sit==='back'?-.45:.05,yaw:0,pitch:p.sit==='back'?.2:.06,roll:(fbm(t*.03+p.seed)-.5)*.18,L:rest(p,-1),R:rest(p,1)};
  if(p.sit==='one')g.lean-=p.free*.03;
  g.yaw=(fbm(t*.045+p.seed%500)-.5)*.5;g.pitch+=(fbm(t*.04+p.seed%700)-.5)*.2;
  if((p.gaze.left-=dt)>0){g.yaw=p.gaze.yaw;g.pitch=p.gaze.pitch;}
  // Nobody hurries here. Heads turn slowly and hands take a few seconds to settle somewhere new.
  ease(o,v,'lean',g.lean,1.1,dt);ease(o,v,'hunch',g.hunch,.9,dt);
  ease(o,v,'yaw',g.yaw,1.7,dt);ease(o,v,'pitch',g.pitch,1.4,dt);ease(o,v,'roll',g.roll,1.2,dt);
  for(const k of['L','R'])for(let i=0;i<3;i++)ease(o[k],v[k],i,g[k][i],1.3,dt);
  // A hand never goes under the dust, and a hand on the way past the body goes round it.
  for(const k of['L','R'])o[k][1]=Math.max(.028,o[k][1]);
  const pull=-v.yaw*.02-v.lean*.3;p.swayV+=((pull-p.sway)*7-p.swayV*1.3)*dt;p.sway+=p.swayV*dt;
}
/* ---------- what passes ---------- */
const meteors=[],crafts=[],bolts=[];let shade=null,strike=null,comet=null,shower=null,aurora=0,auroraTo=0;
const auroraEnd=chance(.5)?1:-1;
// Lightning runs through the thickest storm cloud on the night side of the globe. Whether a place is in view depends on
// the window, so it has a stream of its own and never moves the world's random numbers.
const LR=stream(9),lspread=()=>LR()+LR()-1;
function lightning(){
  for(let n=0;n<24;n++){
    const s=storms[Math.floor(LR()*storms.length)],lon=s.lon+lspread()*s.r*50,lat=clamp(s.lat+lspread()*s.r*45,-80,80),v=toView(lon,lat);if(v[2]<.15)continue;
    const l=sunView();if(v[0]*l[0]+v[1]*l[1]+v[2]*l[2]>.05)continue;
    const x=ecx+v[0]*ER,y=ecy-v[1]*ER;if(x<0||x>=W||y<0||y>=hz)continue;
    bolts.push({lon,lat,age:0,life:.12+LR()*.58,r:.006+LR()*.012,id:Math.floor(LR()*9999)});return;
  }
}
function drawBolts(){
  for(const b of bolts){
    if(noise(b.id+b.age*26)<.45)continue;
    const v=toView(b.lon,b.lat),x0=ecx+v[0]*ER,y0=ecy-v[1]*ER,r=b.r*ER*(1.4-b.age/b.life);
    for(let y=Math.floor(y0-r*1.5);y<=y0+r*1.5;y++)for(let x=Math.floor(x0-r*2);x<=x0+r*2;x++){
      if(x<0||x>=W||y<0||y>=hz)continue;const d=Math.hypot((x-x0)/1.5,y-y0)/r+vn(x*.4,y*.4,b.id)*.8;
      if(d<1.3)frame[y*W+x]=d<.55?rgb(226,230,255):d<.9?rgb(124,130,190):bay(x,y)>.5?rgb(56,60,104):frame[y*W+x];
    }
  }
}
// The aurora is a ring round the pole of the Earth's magnet, seen where it is night.
function drawAurora(){
  if(aurora<.03)return;const l=sunView(),lat0=auroraEnd*67;
  for(let i=0;i<900;i++){
    const lon=i*.4,h=noise(i*.07+t*.12)*.6+noise(i*.31-t*.3)*.4;if(h<.62-aurora*.32)continue;
    const la=lat0+auroraEnd*(noise(i*.035+t*.03)*7-3.5),a=(lon-20)*RAD,ml=11*RAD;
    // The magnet leans eleven degrees from the axis.
    const y=Math.sin(la*RAD),x=Math.cos(la*RAD)*Math.cos(a),z=Math.cos(la*RAD)*Math.sin(a),y2=y*Math.cos(ml)-x*Math.sin(ml),x2=y*Math.sin(ml)+x*Math.cos(ml);
    const v=toView(Math.atan2(z,x2)/RAD,Math.asin(clamp(y2,-1,1))/RAD);
    if(v[2]<.02||v[0]*l[0]+v[1]*l[1]+v[2]*l[2]>.02)continue;
    const k=1+.012*h,px=ecx+v[0]*ER,py=ecy-v[1]*ER;
    dot(px,py,h>.72?rgb(150,255,190):rgb(40,150,104));dot(ecx+v[0]*ER*k,ecy-v[1]*ER*k,h>.75?rgb(150,84,170):rgb(20,70,58));
  }
}
const BURN=[[[255,246,214],[255,176,96],[120,60,40]],[[232,255,232],[120,220,150],[32,92,70]],[[240,246,255],[150,184,255],[52,66,128]],[[255,236,190],[255,130,70],[128,40,28]]].map(l=>l.map(c=>rgb(...c)));
function drawMeteors(){
  for(const m of meteors){
    const k=m.age/m.life,n=Math.round(m.len*Q/450*Math.sin(PI*k)),c=BURN[m.hue];
    for(let j=0;j<n;j++){const x=m.x+m.vx*m.age-m.vx*j*m.gap,y=m.y+m.vy*m.age-m.vy*j*m.gap,f=1-j/n;dot(x*Q+ecx,y*Q+hz,f>.7?c[0]:f>.35?c[1]:c[2]);}
    // A big one swells and flares before it goes out.
    if(m.big&&n>2){const x=(m.x+m.vx*m.age)*Q+ecx,y=(m.y+m.vy*m.age)*Q+hz;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]])dot(x+a,y+b,k>.55?c[0]:c[1]);}
  }
}
// A comet hangs in the black for a few minutes with its tail blown out behind it, fading in and out at either end.
function drawComet(){
  if(!comet)return;const c=comet,x0=ecx+(c.x+c.vx*c.age)*Q,y0=hz+(c.y+c.vy*c.age)*Q,f=smooth(0,.18,c.age/c.life)*smooth(1,.82,c.age/c.life),L=c.len*Q,ux=Math.cos(c.ang),uy=-Math.sin(c.ang);
  for(let a=-1;a<L;a++)for(let b=-a*.2-1.5;b<=a*.2+1.5;b++){
    const x=Math.round(x0+ux*a-uy*b),y=Math.round(y0+uy*a+ux*b);if(x<0||x>=W||y<0||y>=hz)continue;
    const dx=x-ecx,dy=y-ecy;if(dx*dx+dy*dy<(ER+3)*(ER+3))continue;
    const v=f*(a<1.5?4:3.1*Math.pow(1-a/L,1.4)*(1-Math.abs(b)/(a*.2+1.6))+(Math.abs(b)<.8?.5*(1-a/L):0)),n=Math.floor(v+bay(x,y));
    if(n>0)frame[y*W+x]=[0,rgb(26,38,52),rgb(62,92,112),rgb(134,170,184),rgb(236,248,246)][Math.min(4,n)];
  }
}
// The Moon's own shadow, a soft dark spot, crossing the face of the Earth.
function drawShade(){
  if(!shade)return;const x0=ecx+shade.x*ER,y0=ecy-shade.y*ER,r=shade.r*ER;
  for(let y=Math.max(0,Math.floor(y0-r));y<Math.min(hz,y0+r);y++)for(let x=Math.max(0,Math.floor(x0-r));x<Math.min(W,x0+r);x++){
    const a=(x-ecx)/ER,b=(y-ecy)/ER;if(a*a+b*b>=1)continue;
    const d=Math.hypot(x-x0,y-y0)/r,v=(1-d)*3.4+bay(x,y)-.5;if(v<.6)continue;
    const i=y*W+x;let c=frame[i];const n=Math.min(3,Math.round(v));c=(c&0xffffff)>>>0;
    c=n===1?(c>>>1&0x7f7f7f)+(c>>>2&0x3f3f3f):n===2?(c>>>1&0x7f7f7f):(c>>>2&0x3f3f3f);frame[i]=(c|0xff000000)>>>0;
  }
}
const STATION=['..#...#..','#.#...#.#','#.#.o.#.#','#######o#','#.#.o.#.#','#.#...#.#','..#...#..'];
function drawCrafts(){
  const u=Math.max(1,Math.round(Q/400));
  for(const c of crafts){
    const x=ecx+c.x*Q,y=hz+c.y*Q;
    if(c.behind){const a=x-ecx,b=y-ecy;if(a*a+b*b<ER*ER)continue;}
    if(c.kind==='sat'){
      // Some shine steadily, some tumble and glint, some only blink. A string of them follows one path.
      for(let j=0;j<c.n;j++){
        const s=j*c.sp*Q,px=x-c.ux*s,py=y-c.uy*s,b=c.br*(c.way==='tumble'?.25+.95*Math.pow(noise(c.age*c.rate+j*7+c.id),3)*2:c.way==='blink'?(noise(c.age*c.rate+c.id)>.62?1.2:.22):1);
        const v=clamp(b,.1,1);dot(px,py,rgb(255*v,250*v,232*v));if(v>.8&&c.n<2)dot(px-Math.sign(c.vx),py,rgb(120,116,104));
      }
    }else if(c.kind==='ship'){
      const s=Math.sign(c.vx),l=Math.round(c.len*u);for(let k=0;k<l;k++)dot(x-s*k,y,k%4===1?rgb(255,214,140):rgb(120,124,132));
      for(let k=0;k<l-2;k++)dot(x-s*(k+1),y+1,rgb(52,56,66));
      dot(x-s*l,y,rgb(190,230,255));if(noise(c.age*3+c.id)>.4)dot(x-s*(l+1),y,rgb(70,120,170));if(noise(c.age*.8+c.id)>.6)dot(x,y-1,rgb(255,84,64));
    }
    else if(c.kind==='station'){for(let r=0;r<7;r++)for(let k=0;k<9;k++){const ch=STATION[r][k];if(ch!=='.')for(let a=0;a<u;a++)for(let b=0;b<u;b++)dot(x+(k-4)*u+a,y+(r-3)*u+b,ch==='o'?rgb(255,250,232):r===3?rgb(150,144,132):r&1?rgb(40,48,92):rgb(74,92,156));}}
    else{
      // A lander, far off, riding a small flame that lights nothing but the dust under it.
      const s=u;for(let k=-1;k<=1;k++){dot(x+k*s,y,rgb(226,220,200));dot(x+k*s,y-s,rgb(168,162,148));}dot(x-2*s,y+s,rgb(110,106,98));dot(x+2*s,y+s,rgb(110,106,98));
      if(c.burn)for(let k=1;k<=2+noise(t*19)*3;k++)dot(x,y+k*s,k<2?rgb(255,250,226):rgb(140,190,230));
      if(noise(t*.9+c.id)>.6)dot(x,y-2*s,rgb(255,84,64));
    }
  }
}
// A stone from space hits the plain: a flash, then a fan of dust that rises and falls in perfect arcs.
function drawStrike(){
  if(!strike)return;const s=strike,[x,y]=proj(s.x,s.h,s.z),k=F/s.z;
  if(s.age<.25)for(let a=-3;a<=3;a++)for(let b=-3;b<=0;b++)if(a*a+b*b<10*(1-s.age*4))dot(x+a,y+b,rgb(255,252,236));
  for(const p of s.bits){const yy=p.vy*s.age-.81*s.age*s.age;if(yy<0)continue;dot(x+p.vx*s.age*k,y-yy*k,p.b?rgb(216,206,178):rgb(130,124,110));}
}

/* ---------- events ---------- */
const stats={looks:0,meteors:0,events:0};
let t=0,warming=false;
function log(text){if(warming)return;stats.events++;N.log(text);}
const SCHED={look:{m:48,f:14},shift:{m:170,f:80},
  sat:{m:42,f:10},string:{m:460,f:190},ship:{m:300,f:110},station:{m:330,f:130},bolt:{m:5,f:2},aurora:{m:420,f:160},meteor:{m:42,f:14},shower:{m:640,f:260},comet:{m:900,f:380},strike:{m:480,f:220},lander:{m:520,f:240},shade:{m:1300,f:700},storm:{m:80,f:35}};
const nextEv={};for(const k in SCHED)nextEv[k]=expo(SCHED[k].f);
const SITS={prop:'puts both hands down in the dust',one:'rests one hand in their lap',lap:'folds their hands in their lap',back:'leans back on both hands',knees:'pulls their knees up and holds them'};
const Who=p=>p===people[0]?'The one on the left':'The one on the right';
// A satellite, or a string of them, on any path across the sky, in front of the Earth or behind it.
function pass1(n){
  const a=rr(-.6,.6)+(chance(.5)?PI:0),v=n>1?rr(.03,.05):rr(.018,.085),L=1.35,ux=Math.cos(a),uy=Math.sin(a);
  crafts.push({kind:'sat',n,ux,uy,sp:rr(.018,.032),x:rr(-.4,.4)-ux*L,y:rr(-.72,-.2)-uy*L,vx:ux*v,vy:uy*v,br:rr(.35,1),way:n>1?'steady':wpick([['steady',4],['tumble',3],['blink',2]]),rate:rr(.8,3),behind:chance(.4),age:0,life:(L*2+.4)/v,id:ri(0,999)});
}
// A meteor burns up somewhere over the globe, heading along b.
function burn(b){
  const a=rr(0,TAU),d=rr(.2,.92)*.685,x=Math.cos(a)*d,y=-.135-.685+Math.abs(Math.sin(a))*d,v=rr(.04,.14),big=chance(.09);
  meteors.push({x,y,vx:Math.cos(b)*v,vy:Math.sin(b)*v,len:rr(4,13)*(big?1.7:1),gap:rr(.009,.016),hue:wpick([[0,5],[1,2],[2,2],[3,3]]),big,age:0,life:rr(.4,1.2)*(big?1.7:1)});stats.meteors++;
}
function fire(k){
  switch(k){
    case'look':{
      const p=pick(people),o=people[p===people[0]?1:0],d=o.pose.x>p.pose.x?1:-1,hold=rr(2.5,8);
      if(chance(.28)){p.gaze={yaw:rr(-.4,.4),pitch:rr(.3,.55),left:hold};break;}
      p.gaze={yaw:d*rr(.85,1.35),pitch:rr(-.08,.12),left:hold};stats.looks++;
      if(chance(.45)){o.gaze={yaw:-d*rr(.85,1.35),pitch:rr(-.08,.1),left:hold*rr(.6,1.1)};log('They look at each other, then back at the Earth');}
      break;
    }
    case'shift':{const p=pick(people);let s;do{s=wpick([['prop',5],['one',3],['lap',2.4],['back',2.4],['knees',2]]);}while(s===p.sit);p.sit=s;p.free=chance(.5)?-1:1;log(`${Who(p)} ${SITS[s]}`);break;}
    case'sat':pass1(1);break;
    case'string':{const n=ri(4,14);pass1(n);log(`A string of ${n} satellites goes by, one behind another`);break;}
    case'ship':{const d=chance(.5)?1:-1;crafts.push({kind:'ship',x:-d*1.35,y:rr(-.74,-.2),vx:d*rr(.012,.03),vy:rr(-.003,.003),len:rr(5,10),behind:chance(.5),age:0,life:240,id:ri(0,999)});log('A ship crosses the dark, a long way off');break;}
    case'station':{if(crafts.some(c=>c.kind==='station'))break;const d=chance(.5)?1:-1;crafts.push({kind:'station',x:-d*(W/Q/2+.05),y:rr(-.62,-.28),vx:d*rr(.018,.03),vy:rr(-.004,.004),age:0,life:140,id:ri(0,999)});log('A station crosses the face of the Earth');break;}
    case'lander':{if(crafts.some(c=>c.kind==='lander'))break;const up=chance(.5),x=(chance(.5)?-1:1)*rr(.42,.75)*Math.min(1,W/Q/1.7);crafts.push({kind:'lander',up,x,y:up?.02:-rr(.5,.75),vx:rr(-.006,.006),vy:up?-.002:rr(.02,.03),burn:up,age:0,life:120,id:ri(0,999)});log(up?'A lander lifts off beyond the ridge':'A lander comes down beyond the ridge');break;}
    case'bolt':for(let i=ri(1,3);i>0;i--)lightning();break;
    case'aurora':auroraTo=rr(.55,1);log(`The ${auroraEnd>0?'northern':'southern'} lights come up on the night side`);break;
    case'meteor':burn(rr(0,TAU));break;
    case'shower':shower={left:ri(7,22),next:rr(.5,2),ang:rr(0,TAU)};log('Meteors begin to fall over the Earth, one after another');break;
    case'comet':{if(comet)break;const s=chance(.5)?1:-1;comet={x:s*rr(.68,.84),y:rr(-.72,-.3),vx:s*rr(-.0002,.0004),vy:rr(-.0003,.0003),len:rr(.07,.17),ang:PI/2-s*rr(.1,1.2),age:0,life:rr(160,340)};log('A comet has come into the sky, with its tail behind it');break;}
    case'strike':{const z=rr(24,44),bits=[],e=rr(3.4,6);for(let i=0;i<320;i++){const a=rr(-1,1);bits.push({vx:a*e*.55*rr(.5,1),vy:e*rr(.35,1)*(1-.35*Math.abs(a)),b:chance(.5)});}strike={x:rr(-.55,.55)*W/F*z,z,h:.2,bits,age:0,life:e*1.3};for(const p of people)if(chance(.7))p.gaze={yaw:clamp(strike.x/z*2.5,-1,1),pitch:-.05,left:rr(3,7)};log('A stone falls on the plain without a sound, and the dust fans out');break;}
    case'shade':{if(shade)break;const d=chance(.5)?1:-1;shade={x:-d*1.1,y:rr(-.72,-.3),vx:d*rr(.014,.022),vy:rr(-.002,.002),r:rr(.13,.2)};log('The Moon\'s own shadow starts across the Earth');break;}
    case'storm':{const s=newStorm();if(s.kind==='cyclone'){const v=toView(s.lon,s.lat);if(v[2]>.2)log('A cyclone begins to turn over warm water');}break;}
  }
}
function update(dt){
  t+=dt;slide+=dt*.12;wt+=dt;
  for(const k in SCHED){nextEv[k]-=dt;if(nextEv[k]<=0){nextEv[k]=expo(SCHED[k].m);fire(k);}}
  rot-=WORLD.turn*dt;if(rot<-TAU)rot+=TAU;
  // The sun wanders a little, and the glint, the edge of night and the shadows on the ground wander with it.
  sunX=clamp(WORLD.sunX+(fbm(t*.0024+WORLD.off[2])-.5)*.5,-.4,.4);sunY=clamp(WORLD.sunY+(fbm(t*.0021+WORLD.off[3])-.5)*.22,-.74,-.5);
  sunDrift=(fbm(t*.003+WORLD.off[4])-.5)*2;
  for(let i=storms.length-1;i>=0;i--){const s=storms[i];s.age+=dt;s.lon+=s.vx*dt;s.lat+=s.vy*dt;if(s.lon>180)s.lon-=360;if(s.lon<-180)s.lon+=360;if(s.age>s.life)storms.splice(i,1);}
  while(storms.length<11)newStorm();
  for(const p of people)movePerson(p,dt);
  for(const list of[meteors,bolts,crafts])for(let i=list.length-1;i>=0;i--){const o=list[i];o.age+=dt;if(o.age>o.life)list.splice(i,1);}
  for(const c of crafts){
    c.x+=c.vx*dt;c.y+=c.vy*dt;
    if(c.kind==='lander'){if(c.up)c.vy-=.0035*dt*(1+c.age*.1);else{const low=c.y>-.16;c.burn=low||noise(c.age*.3+c.id)>.7;if(low)c.vy+=(.011-c.vy)*dt*.5;if(c.y>.04)c.age=1e9;}if(c.y<-1.2)c.age=1e9;}
  }
  if(shade){shade.x+=shade.vx*dt;shade.y+=shade.vy*dt;if(Math.abs(shade.x)>1.25)shade=null;}
  if(comet&&(comet.age+=dt)>comet.life)comet=null;
  if(shower&&(shower.next-=dt)<=0){burn(shower.ang+rr(-.18,.18));shower.next=expo(2.2);if(--shower.left<=0)shower=null;}
  if(strike&&(strike.age+=dt)>strike.life)strike=null;
  aurora+=clamp(auroraTo-aurora,-dt/60,dt/14);if(aurora>=auroraTo-.01)auroraTo=0;
  pass+=dt;
}

/* ---------- drawing ---------- */
let tick=0;
// Work that is spread over many frames: the next picture of the weather, the light on the globe and on the ground.
function chores(){
  const due=Math.min(mr,Math.ceil(pass/PASS*mr*1.04));
  let n=0;while(passRow<due&&n<48){weatherRow(cloudC,passRow++);n++;}
  if(pass>=PASS&&passRow>=mr){const a=cloudA;cloudA=cloudB;cloudB=cloudC;cloudC=a;pass=0;passRow=0;weather(cloudC);}
  const zn=Math.ceil(eN/420);zones(zoneRow,Math.min(eN,zoneRow+zn));zoneRow+=zn;if(zoneRow>=eN)zoneRow=0;
  const gn=Math.ceil(gN/300);lightGround(lightRow,Math.min(gN,lightRow+gn));lightRow+=gn;if(lightRow>=gN)lightRow=0;
}
function drawFar(){drawComet();drawBolts();drawAurora();drawMeteors();drawShade();drawCrafts();}
function drawNear(){
  for(let j=0;j<gN;j++){const i=gIdx[j];frame[i]=ground32[i];}
  drawStrike();
  const back=things.filter(o=>o.z>=ZP),front=things.filter(o=>o.z<ZP);
  for(const o of back)drawThing(o);
  for(const p of people)drawPerson(p);
  for(const o of front)drawThing(o);
}
const STAGES=[['sky',()=>{frame.set(sky);drawStars();}],['earth',drawEarth],['far',drawFar],['people',()=>{paintPerson(people[tick&1]);}],['near',drawNear],['present',()=>ctx.putImageData(img,0,0)]];
function draw(){tick++;for(const s of STAGES)if(s[0]!=='people'||tick%3===0||N.LOWQ)s[1]();}

/* ---------- start ---------- */
frame=null;
const fit=()=>{layout();frame=out32;};
fit();
warming=true;for(let i=0;i<900;i++)update(1/30);warming=false;stats.looks=stats.meteors=0;pass=0;
zones(0,eN);lightGround(0,gN);for(const p of people)paintPerson(p);
if(N.DEBUG)window.EL={WORLD,people,things,storms,crafts,stats,nextEv,SCHED,fire,draw,update,
  pause(){N.paused=true;},resume(){N.paused=false;},
  step(sec=1/30){update(sec);chores();draw();N.refresh();},
  run(sec){for(let i=0;i<sec*30;i++){update(1/30);chores();}zones(0,eN);lightGround(0,gN);for(const p of people)paintPerson(p);draw();N.refresh();},
  skip(sec){for(let i=0;i<sec*30;i++)update(1/30);pass=0;passRow=0;weather(cloudA,1);weather(cloudB,1);weather(cloudC);this.run(.1);},
  rebuild(){fit();draw();},
  profile(n=30){const o={};for(const[name,fn]of[['chores',()=>{pass+=1/60;chores();}],...STAGES]){const a=performance.now();for(let i=0;i<n;i++){tick++;fn();}o[name]=+((performance.now()-a)/n).toFixed(2);}return o;},
  state:()=>({t:+t.toFixed(1),size:[W,H],pixel:S,earth:Math.round(ER),facing:[+(rot/RAD).toFixed(1),+(WORLD.tilt/RAD).toFixed(1),+(WORLD.roll/RAD).toFixed(1)],glint:[+sunX.toFixed(2),+sunY.toFixed(2)],storms:storms.length,
    people:people.map(p=>`${p.hair} hair, ${p.cut}, ${p.sit}`),things:things.map(o=>o.kind),crafts:crafts.map(c=>c.kind),comet:!!comet,shower:!!shower,aurora:+aurora.toFixed(2)})};
N.log('Two people take their helmets off, sit down in the dust, and the Earth is right there');
N.stats(stats);
N.run({step:1/30,update(dt){update(dt);},draw(){chores();draw();},ui:()=>N.stats(stats)});
let rz2=0;addEventListener('resize',()=>{clearTimeout(rz2);rz2=setTimeout(()=>{fit();draw();},150);});
})();
