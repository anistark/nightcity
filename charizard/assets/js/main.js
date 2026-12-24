/* Charizard, the last embers. */
(()=>{
'use strict';
const N=NightCity,{rr,pick,expo,noise,chance}=N;
const {sin,cos,PI,min,max,round,abs}=Math;
const canvas=document.querySelector('#scene');
const ctx=canvas.getContext('2d',{alpha:false});
let g=ctx;
let t=0,W,H,scale,land,grass,stars,water,horizon,moon,fire,ox,oy;
const clamp=x=>min(1,max(0,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const mix=(a,b,t)=>a+(b-a)*t;
// Painting a new piece of the landscape must never change the next breath.
const world=rr(0,4000);
const stream=id=>N.sfc32(...N.cyrb128(N.seed+'/'+id));
function box(c,x,y,w=1,h=1){
  g.fillStyle=c;g.fillRect(round(x),round(y),round(w),round(h));
}
function oval(c,x,y,w,h=w,a=0){
  g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,a,0,2*PI);g.fill();
}
function poly(c,...p){
  g.beginPath();g.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
  g.closePath();g.fillStyle=c;g.fill();
}
const lights=new Map();
// The scenery, glows and body parts all lose their pixels on a canvas reset.
function restore(){
  if(!land)return;
  land=null;
  lights.clear();
  requestAnimationFrame(draw);
}
canvas.addEventListener('contextrestored',restore);
function cacheCanvas(){
  const c=document.createElement('canvas');
  c.addEventListener('contextlost',restore);
  return c;
}
function glow(x,y,r,color){
  if(!lights.has(color)){
    const c=cacheCanvas();
    c.width=c.height=128;
    const b=c.getContext('2d');
    const light=b.createRadialGradient(64,64,0,64,64,64);
    light.addColorStop(0,color);light.addColorStop(1,color.slice(0,7)+'00');
    b.fillStyle=light;b.fillRect(0,0,128,128);
    lights.set(color,c);
  }
  g.drawImage(lights.get(color),x-r,y-r,r*2,r*2);
}
function gradient(y,h,colors){
  const ramp=g.createLinearGradient(0,y,0,y+h);
  colors.forEach((c,i)=>ramp.addColorStop(i/(colors.length-1),c));
  return ramp;
}

function shape(fill,d,stroke,w=1.45){
  const p=new Path2D(d);
  if(fill){g.fillStyle=fill;g.fill(p);}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke(p);}
}

function place(x,y,s=1,a=0){
  g.save();g.translate(x,y);g.rotate(a);g.scale(s,s);
}
function layer(name,paint,w=canvas.width,h=canvas.height){
  const c=cacheCanvas();
  c.width=w;c.height=h;
  g=c.getContext('2d');g.scale(scale,scale);paint(stream(name));g=ctx;
  return c;
}
// Paint the rigid parts once per layout. The joints and expression still move every frame.
const parts=new Map();
function part(paint,x,y,w,h){
  if(!parts.has(paint)){
    const c=cacheCanvas();
    const res=scale*1.5;
    c.width=Math.ceil(w*res);c.height=Math.ceil(h*res);
    const target=g;
    g=c.getContext('2d');g.scale(c.width/w,c.height/h);g.translate(-x,-y);
    g.lineJoin='round';g.lineCap='round';paint();
    g=target;parts.set(paint,c);
  }
  const c=parts.get(paint);
  g.drawImage(c,x,y,w,h);
}
const pulse=(v,a,b,c,d)=>smooth((v-a)/(b-a))*smooth((d-v)/(d-c));

const sky=pick([
  ['#050a23','#111e48','#203e74','#4e6597','#bb839b','#f3a682'],
  ['#030a20','#0a234a','#104773','#307591','#7096ac','#f0a58e'],
  ['#080920','#181940','#35376a','#675381','#bd768e','#ffb17c']
]);
const moonU=rr(.24,.375),moonV=rr(.156,.236),crescent=rr(.36,.81);
let pixels=N.LOWQ?436000:1080000;
function layout(){
  parts.clear();
  const q=min(devicePixelRatio||1,1.65,Math.sqrt(pixels/(innerWidth*innerHeight)));
  canvas.width=max(1,round(innerWidth*q));canvas.height=max(1,round(innerHeight*q));
  // Leave room beside the chin until there's enough height for the fire below it.
  const aspect=innerWidth/innerHeight;
  W=max(682+262*smooth((aspect-.65)/.43),568*aspect);
  H=W/aspect;
  scale=max(canvas.width/W,canvas.height/H);
  const narrow=smooth((944-W)/262),near=smooth((944-W)/129),tall=max(0,H-568);
  ox=W*.5-521-83*narrow;
  const foreground=48*(1-smooth(tall/230));
  oy=H*.8-444-tall*.202-32*near-foreground;
  fire={x:max(ox+181,129+20*narrow),y:oy+453+near*min(260,190+tall*.085),s:1+.18*narrow};
  moon={x:W*moonU,y:H*moonV,r:min(W*.081,H*.083)};
  horizon=H*.475-foreground*.5;
  land=layer('valley',valley);
  const bank=Math.floor((oy+411)*scale);
  grass=layer('bank',r=>{
    g.translate(0,-bank/scale);
    forestFloor(r,true);
  },canvas.width,canvas.height-bank);
}
function pine(r,x,y,h,c){
  g.fillStyle=c;g.fillRect(x-h*.011,y-h*.92,h*.022,h*.94);
  g.beginPath();
  for(const side of [-1,1]){
    g.moveTo(x,y-h);
    for(let i=0;i<25;i++){
      const f=i/25,a=x+side*h*(.025+.16*f)*(.55+r()*.62),b=y-h*(.98-f*.88);
      g.lineTo(a,b+h*.078);g.lineTo(mix(x,a,.66),b+h*.041);
      g.lineTo(a,b+h*.051);g.lineTo(mix(x,a,.24),b);
    }
    g.lineTo(x,y);
  }
  g.fill();
}
function nightSky(r){
  g.fillStyle=gradient(0,horizon*1.06,sky);g.fillRect(0,0,W,H);
  const {x,y,r:a}=moon;
  glow(x,y,a*5,'#7acbff66');
  stars=[];
  for(let i=0;i<W*horizon*.015;i++){
    const u=W*r(),v=i%2?horizon*r():horizon*(.92-u/W+(r()+r()-1)*.35);
    if(v<0||Math.hypot(u-x,v-y)<a)continue;
    const k=r()**12;
    oval(i%3?'#c1e4ff99':'#fff4d491',u,v,.22+.77*k);
    if(k>.92){
      glow(u,v,5,'#81c0ffaa');
      stars.push({x:u,y:v,phase:r()*24});
    }
  }
  glow(x,y,a*2.5,'#b7e8ff66');glow(x,y,a*1.32,'#ffe8b273');
  place(x,y,a,-.56);
  g.save();g.beginPath();g.arc(0,0,1,0,PI*2);g.clip();
  g.beginPath();g.rect(-1,-1,2,2);g.arc(crescent,-.38,1,0,PI*2);
  g.fillStyle=gradient(-1,2,['#fffce4','#fff3c9','#ffd297']);g.fill('evenodd');
  g.restore();g.restore();
  for(let i=0;i<31;i++){
    const x=r()*W,y=(.41+r()*.43)*horizon,w=r()*107+28;
    oval('#ffbdc331',x,y,w,.6+r()*.65);
    for(let j=0;j<16;j++){
      const f=r()-.5;
      oval(i%3?'#3339682d':'#ffc4d51a',x+w*f*1.5,y-2-r()*(1-abs(f)*2)*6,w*r()*.41,1+r()*3);
    }
  }
}
function valley(r){
  nightSky(r);
  const y=horizon;
  for(let k=0;k<4;k++){
    const points=[0,y];
    const color=['#62527c','#3a3c68','#202e55','#101f3d'][k];
    for(let x=0;x<=W+3;x+=2){
      const f=abs(x/W-.31);
      const ridge=N.fbm(x*.009+world+43*k)*.66+N.fbm(x*.035+world)*.08+f*.58;
      const v=y-(.69-.145*k)*ridge*y-r()*2;
      points.push(x,v);
      if(k>=2&&r()<.74)pine(r,x,v+4,5+r()*15,color);
    }
    poly(gradient(y*.48,y*.52,[color,k<2?'#8f6889':color]),...points,W,y);
    g.fillStyle=gradient(y*.74,y*.26,['#ffb79a00',k<2?'#ff997956':'#b393d521']);g.fillRect(0,y*.74,W,y*.26);
  }
  g.fillStyle=gradient(y,H*.2,['#83739c','#324978','#102447','#0c1737']);
  g.fillRect(0,y,W,H-y);
  water=[];
  for(let i=0;i<920;i++){
    const v=r()**1.55,x=r()*W;
    oval(i%2?'#17294c72':'#f9dcdc35',x,y+v*H*.235,1+r()*17,.28+r()*.55);
    if(i%6===0)water.push({x:moon.x+(r()+r()-1)*(22+84*v),y:y+v*.191*H,p:r()*50});
  }
  for(let i=0;i<8;i++){
    const a=r()*W;
    for(let j=0;j<18;j++){
      const x=a+(r()-.5)*91,d=1+7*r();
      box('#171935',x,y-d,7,d+1);
      if(r()<.34)continue;
      oval('#ffd279',x+2,y-d*.54,.9,.72);glow(x+2,y-d*.54,6,'#ff802958');
      for(let q=0;q<4;q++)oval('#ffbd8572',x+r()*3,y+r()**2*17,1+r()*1.7,.53);
    }
  }
  for(const side of [-1,1])for(let k=0;k<2;k++){
    const c=k?'#081229':'#0e2040';
    for(let i=0;i<106;i++){
      const f=r()**1.5,q=(side<0?.18:.46)*(1-.34*k);
      const u=side<0?f*q*W:W-f*q*W,v=y+(.04+.066*(k+1)*(1-f))*H;
      const h=(.19+.13*k)*(1-f*.93)*H*(.62+r());
      pine(r,u,v+2,h,c);
      oval(c,u,v,6+h*.18,6+.08*h);
    }
  }
  canopy(r);
  forestFloor(r,false);
}
function canopy(r){
  for(const side of [-1,1]){
    place(side<0?0:W,0);g.scale(-side,1);
    const breadth=W*(side<0?.22:.35);
    const height=H*(side<0?.33:.45);
    const d=W*.057;
    if(side>0){
      shape('#070d1f',`M0 0 H${d*1.68} Q${d*.52} ${H*.42} ${d} ${H*.61} L${d*2.5} ${H*.7} H0Z`);
      for(let j=0;j<12;j++)oval('#36213766',r()*d,H*.24,1+r()*3,r()*H*.32,.061);
    }
    for(let i=0;i<91;i++){
      const x=breadth*r(),y=height*(1-x/breadth)**1.83*r()**.55;
      const a=9+r()*41;
      oval('#080f22',x,y-a*.45,a,a*.64);
      for(let j=0;j<17;j++){
        const q=r()*PI,b=r()*a;
        oval(['#153551','#102941','#0d1e38','#09172d'][j%4],x+b*cos(q),y+b*sin(q)*.65,r()*10+3,2+r()*4,q-.62);
      }
    }
    for(let i=0;i<230;i++){
      const x=breadth*r(),y=height*(1-x/breadth)**1.8*r();
      oval('#050d21',x,y-15,7+r()*14,3+r()*6,r()*3);
    }
    g.restore();
  }
}
function forestFloor(r,near){
  const y=oy+(near?461:329),height=H-y;
  if(!near){
    g.fillStyle=gradient(y,height,['#163548','#141d31','#080d22']);
    g.fillRect(0,y,W,height+1);
    for(let i=0;i<1120;i++){
      const x=r()*W,v=y+r()*height;
      oval(i%2?'#44645a35':'#07163246',x,v,4+r()*32,r()*7);
    }
    glow(fire.x,fire.y,298,'#ff8a274d');
    oval('#0c0d21bb',ox+596,oy+441,309,37);
  }
  for(let i=0;i<W*(near?2:3.7);i++){
    const x=r()*W;
    const v=y+(r()**1.5)*height+6*sin(x*.039+world);
    if(near&&v<max(fire.y+45-abs(x-fire.x)*.44,oy+458))continue;
    const d=(.38+r())*(6+clamp((v-oy-327)/240)*(near?21:12));
    const warm=Math.hypot(x-fire.x,(v-fire.y)*2)<178+r()*52;
    g.fillStyle=(warm?['#693426','#a94d21','#e38137','#5d2d26']:['#102b3b','#16404c','#225158','#38605b'])[i%4];
    g.globalAlpha=.26+.62*r();
    for(let j=-1;j<=1;j++){
      const dx=d*(j*.66+r()*.43);
      g.beginPath();g.moveTo(x,v);g.quadraticCurveTo(x,v-.4*d,x+dx,v-d);
      g.lineTo(x+1+d*.12,v);g.fill();
    }
    if(r()<.024){
      for(let j=0;j<5;j++)oval(warm?'#ffc05f':'#8799db',x+cos(1.257*j)*d*.18,v-d+sin(1.257*j)*d*.13,d*.133,d*.101);
      oval('#ffe063',x,v-d,d*.095);
    }
  }
  g.globalAlpha=1;
  g.fillStyle=gradient(y,height,near?['#060a1d00','#05071c63']:['#060a1d00','#05071cc4']);
  g.fillRect(0,y,W,height);
}

const ink='#321835',dark='#863338',honey='#ffbe59',rim='#ffec9e';
function eye(open,look){
  place(-38,-9);
  const h=24*open;
  const lid=`M-21 0 Q-10 ${12-h*1.57} 21 ${-5-h*.31}`;
  if(open>.1){
    g.save();
    const socket=new Path2D(lid+' Q-8 14 -21 0Z');
    g.clip(socket);
    g.fillStyle=gradient(-17,24,['#777290','#d9d3cf','#fff4d8']);
    g.fillRect(-22,-24,45,38);
    const x=-9+look*3;
    oval('#142039',x,-4,9.5,15);
    oval('#197194',x,-4,8,14);
    oval('#65dff7',x,4,6.6,5.1);
    oval('#0b1331',x-2,-5,5.5,12);
    oval('#fffce0',x-4,-5,2.9);
    oval('#fff7cc',x+4,1,1.35);
    g.restore();
    shape(null,'M-20 1 Q-8 14 21 '+(-5-h*.31),ink,1.45);
  }
  shape(null,lid,ink,3.1);
  shape(null,`M-23 -4 Q-16 ${4-h} -4 ${-2-h*.65}`,'#ae4831',1.6);
  shape(null,'M-11 10 Q-4 13 6 10','#ffbc61',1.6);
  g.restore();
}
function head(p){
  place(p.x,p.y,1,p.tilt);
  // The far horn peeks out over the crown.
  shape(gradient(-95,83,['#f9aa5e','#be5440','#712e40']),
    'M-14 -50 Q14 -59 54 -101 C61 -107 69 -101 65 -93 Q50 -67 34 -42 L7 -22Z',ink,2);
  shape(null,'M8 -56 Q37 -77 56 -99','#ffda91',2.5);
  // The lower jaw rotates at the cheek.
  const angle=-p.jaw*.365;
  place(-21,16,1,angle);g.translate(21,-16);
  shape(gradient(14,51,['#db622c','#ffae46','#b8562b']),
    'M-145 17 C-142 47 -120 55 -80 56 Q-11 68 11 41 L5 5Z',ink,2.1);
  shape('#fee594','M-140 25 Q-138 46 -101 51 Q-132 40 -132 25Z');
  shape('#a23b29','M-87 48 Q-29 57 -8 36 L4 41 Q-26 64 -87 48Z');
  if(p.jaw>.015){
    const mx=-21-122*cos(angle)+2*sin(angle),my=16+122*sin(angle)+2*cos(angle);
    shape('#45132c',`M-16 16 Q-59 50 -137 25 L${mx} ${my} Q-120 ${-5+129*sin(angle)} -83 ${-4+92*sin(angle)} L-10 8Z`,ink);
    shape('#ef6364','M-131 26 Q-105 7 -61 31 Q-98 36 -131 26Z');
    shape('#fff3c9','M-131 25 L-127 14 L-121 29Z',ink,1);
  }
  g.restore();
  const face='M-145 1 Q-135 5 -127 0 Q-110 -19 -99 -14 Q-86 -10 -75 -18 C-66 -51 -39 -69 -1 -61 Q23 -59 40 -44 Q58 -47 111 -81 C120 -85 126 -75 119 -69 Q61 -22 52 -7 Q59 16 41 36 Q21 56 -23 52 L-21 25 Q-42 15 -68 11 Q-96 4 -117 21 Q-133 34 -146 21 Q-157 4 -145 1Z';
  shape(gradient(-66,120,['#f59451','#ef762f','#ffa334','#d45325']),face,ink,2.2);
  shape('#c84d2a','M21 -39 Q36 -29 56 -38 Q91 -56 117 -73 Q64 -27 49 -8 Q55 16 39 34 L19 43 Q38 19 30 4 Q22 -21 21 -39Z');
  shape('#8a3236','M36 12 Q49 -1 46 -10 Q62 -30 75 -37 L51 -7 Q57 18 39 34 L24 40Z');
  shape('#ffb446','M-150 7 Q-146 3 -141 5 Q-132 10 -115 -6 Q-107 -15 -97 -11 Q-80 -9 -75 -13 Q-64 -48 -33 -54 Q-63 -35 -63 -13 Q-78 -3 -93 -3 Q-103 -3 -112 7 Q-138 32 -149 18Z');
  shape(null,'M-145 3 Q-134 7 -125 -1 Q-109 -18 -100 -13 Q-82 -8 -74 -19 Q-65 -46 -40 -56',rim,3.1);
  shape(null,'M-39 -56 Q-2 -69 26 -51 M42 -43 Q65 -48 111 -79','#ffdfa6',2);
  oval('#fff5b8',-144,9,4.6,2.2,.11);
  shape(ink,'M-117 -1 Q-108 -12 -100 -4 Q-107 -7 -117 -1Z');
  shape('#ca5225','M-68 -20 Q-59 -14 -34 -29 Q-12 -42 10 -27 Q-20 -34 -34 -22 Q-56 -10 -68 -20Z');
  shape(null,'M-69 -24 Q-59 -18 -36 -32 Q-13 -45 5 -34',honey,2.6);
  eye(p.eye,p.look);
  shape('#e46828','M-69 10 Q-15 5 5 19 L31 38 Q19 53 -21 51 Q-14 28 -26 21Z');
  shape('#ef762d','M-24 18 Q-12 31 16 28 Q-2 53 -62 50 Q-17 41 -24 18Z');
  shape(null,'M-146 21 Q-134 34 -117 21 Q-96 4 -68 11 Q-39 17 -25 18 Q-13 19 -12 26',ink,2.1);
  shape('#fff7d6','M-106 15 Q-102 27 -96 29 L-90 10 Q-98 10 -106 15Z',ink,1.45);
  poly('#a899aa',-101,15,-92,11,-96,26);
  shape(null,'M-24 15 Q-11 15 -9 26',honey,1.6);
  g.restore();
}

function wing(far,p){
  const rise=p.lift*.72+p.stretch;
  place(far?590:602,289-p.breath,far?.88:1,-rise*(far?.29:.13));
  if(far)g.scale(-.61,.9);
  g.scale(1,1+rise*.12);
  part(far?farWing:membrane,-12,-172,280,222);
  g.restore();
}
function farWing(){membrane(true);}
function membrane(far=false){
  const edge='M-7 0 Q20 -42 25 -90 Q29 -117 33 -128 L28 -157 Q28 -164 35 -162 L49 -140 Q76 -139 97 -123 Q124 -104 149 -99 Q165 -96 170 -86 Q188 -57 212 -46 Q245 -30 260 41 Q247 9 202 -2 Q154 -24 123 24 Q81 -12 11 9Z';
  shape(gradient(-132,145,['#ffaf61','#d66332','#ad4429','#823044']),edge,ink,2.35);
  shape(null,'M-4 -3 Q19 -39 27 -92 L35 -127 L30 -156 M49 -138 Q79 -136 96 -122 Q115 -107 151 -97 Q164 -94 169 -84 Q184 -60 207 -48',far?'#a69cc4':'#ffcf83',2.2);
  shape('#883139','M42 -125 Q104 -63 158 -85 Q180 -46 219 -37 Q248 -15 257 33 Q204 -6 165 0 L57 1 L12 -1Z');
  shape(gradient(-130,147,['#2c96af','#2186a0','#114762','#132846']),
    'M0 5 Q24 -32 35 -99 Q38 -132 51 -129 Q71 -128 96 -109 Q136 -84 156 -87 Q179 -56 210 -40 Q244 -20 260 41 Q241 7 197 -1 Q152 -13 123 25 Q85 -11 12 11Z',ink,1.65);
  shape('#11425c','M49 -126 Q70 -51 123 24 Q108 -21 76 -85 L61 -110 L93 -82Z');
  shape('#092942','M49 -126 Q76 -74 102 -49 Q82 -65 77 -77 Q87 -40 123 24 Q58 -71 49 -126Z');
  shape('#207c91','M44 -120 Q40 -73 28 -50 L52 -76 L44 -54 L66 -76 Q48 -110 44 -120Z');
  shape('#0b334c','M55 -123 Q109 -88 155 -86 Q184 -43 218 -35 Q193 -35 174 -51 Q194 -21 197 -2 Q172 -55 143 -74 Q92 -85 55 -123Z');
  shape(null,'M48 -126 Q104 -76 156 -85 Q189 -36 198 -1 M47 -125 Q74 -46 123 24','#09263b',2.05);
  shape(null,'M55 -126 Q121 -82 153 -89 M160 -83 Q183 -55 211 -40 Q230 -29 236 -16 M38 -101 Q40 -120 46 -124','#83dbdf',1.65);
  if(far)shape('#0d1c4459',edge);
  g.translate(-602,-289);shade();
}
function tail(p){
  const x=p.tailX,y=p.tailY;
  shape(gradient(y,442-y,['#ffb945','#eb762e','#b03b27','#50213a']),
    `M750 330 Q894 432 ${x-10} ${y-2} L${x+7} ${y-5} C956 429 874 467 746 426Z`,ink,2.4);
  shape(gradient(y,438-y,['#fff1a9','#f8ac58','#915244']),
    `M${x+2} ${y} L${x+6} ${y-4} C954 425 882 466 767 431 L799 422 Q913 433 ${x+2} ${y}Z`,ink,1.35);
  shape(null,`M750 332 Q894 434 ${x-10} ${y}`,'#ffde65',2.4);
}
function torso(){
  shape(gradient(201,244,['#e88451','#c15436','#b03d2d','#722937']),
    'M472 370 C490 258 565 189 702 209 C820 216 856 313 824 385 Q798 455 608 439 Q499 448 472 370Z',ink,2.3);
  shape('#9b3632','M563 271 Q670 218 793 259 Q828 297 821 352 Q759 283 718 310 Q650 234 563 271Z');
  shape(gradient(285,157,['#f7c984','#ffc36d','#f79244','#8f372b']),
    'M500 334 Q526 270 592 289 Q669 308 709 424 Q690 444 567 436 Q489 423 500 334Z',dark,1.7);
  shape('#a635214f','M547 302 Q601 262 682 369 L652 402 L626 401 Q594 307 547 302Z');
  shade();
}
function haunch(){
  shape(gradient(287,162,['#ed8755','#c8502d','#b03924','#682339']),
    'M674 365 C666 305 745 265 791 302 C850 342 810 431 769 439 Q729 450 693 439 L637 441 Q605 433 635 414 Q649 407 681 405Z',ink,2.35);
  shape('#992e2b','M777 298 Q846 349 769 401 Q739 419 728 399 Q719 412 725 426 L750 431 L731 439 Q814 439 819 360 Q818 315 777 298Z');
  shape('#752638','M804 393 Q784 423 737 430 Q793 436 804 393Z');
  shape('#ffad51','M680 357 Q678 304 744 293 Q700 309 688 360 L692 386 Q683 383 680 357Z');
  shape(null,'M674 366 Q676 400 695 403 M651 411 Q686 402 699 406 M745 409 Q736 416 742 425',dark,1.75);
  shape(null,'M687 324 Q710 292 743 293 M791 305 Q813 317 818 349','#ffd880',2.3);
  oval('#ffcc68',698,337,10,4,-1.15);
  toes(635,422,1.17);shade();
}
function toes(x,y,s){
  place(x,y,s);
  for(let i=0;i<3;i++){
    place(23*i,3*i+(i===1?4:0),i===1?1.06:.89,.1-i*.21);
    shape('#d45a2c','M-9 4 Q-1 -18 17 -8 L26 6 Q22 14 6 12Z',ink,1.65);
    shape('#ff9a3c','M-6 0 Q4 -14 15 -8 L18 -4 L6 2Z');
    shape(gradient(-5,26,['#fffcda','#ffd994','#a97278']),
      'M-24 18 Q-17 -4 1 -4 Q14 -3 8 10 Q-3 8 -24 18Z',ink,1.85);
    shape('#fffce4','M-18 12 Q-11 -1 2 -2 Q-9 3 -18 12Z');
    g.restore();
  }
  g.restore();
}

function neck(p){
  const {x,y}=p;
  shape(gradient(y-30,160,['#f58332','#ec682a','#bf4024','#7d2434']),
    `M${x+11} ${y-38} C${x+85} ${y-25} 529 ${284-p.breath} 594 286 L575 391 Q489 456 ${x-1} ${y+43}Z`);
  shape(null,`M${x+11} ${y-38} C${x+85} ${y-25} 529 ${284-p.breath} 594 286 M575 391 Q489 456 ${x-1} ${y+43}`,ink,2.25);
  shape('#b04328',`M${x+26} ${y-27} Q${x+55} ${y-18} 558 308 Q571 314 582 320 Q537 321 ${x+34} ${y+9}Z`);
  shape('#ff953a',`M${x+25} ${y} Q${x+18} ${y+48} 545 358 L548 396 Q494 414 ${x+2} ${y+45}Z`);
  shape('#fcbd54',`M${x} ${y+43} Q${x+17} ${y+63} 531 386 L539 409 Q482 417 ${x} ${y+43}Z`);
}
function farPaw(){
  shape(gradient(390,55,['#c14c22','#f78a2c','#9c3630']),
    'M318 427 Q306 393 375 398 L488 393 L527 431 Q483 451 336 438Z',ink,2);
  toes(330,422,.8);shade();
}
function nearPaw(){
  shape(gradient(300,148,['#ef7731','#f6862d','#eb6a25','#b64026']),
    'M544 313 C567 281 601 298 604 327 Q607 359 587 411 C580 437 534 441 498 442 Q419 449 409 425 Q418 399 463 400 Q502 393 530 389 Q528 361 544 313Z',ink,2);
  shape('#a03828','M588 306 Q612 336 574 386 Q562 409 536 411 Q557 411 550 420 Q528 438 475 436 L493 441 Q579 441 586 410 Q619 326 588 306Z');
  shape('#ffad45','M530 390 Q465 399 455 408 L498 403 L483 409 L542 397 L553 373 Q535 391 542 339Z');
  shape(null,'M510 393 Q538 382 542 390 M575 412 Q574 419 562 419',dark,1.8);
  shape(null,'M546 311 Q566 287 586 305 M529 358 L527 386 L464 399','#ffcf67',2.4);
  oval('#ffd75f',494,403,7,1.8,-.16);
  toes(420,427,.88);shade();
}
function shade(){
  g.globalCompositeOperation='source-atop';
  const light=g.createRadialGradient(286,360,20,286,360,640);
  light.addColorStop(0,'#21143700');
  light.addColorStop(.51,'#25103a2f');
  light.addColorStop(.78,'#170f395f');
  light.addColorStop(1,'#2911421d');
  g.fillStyle=light;g.fillRect(267,0,672,465);
  glow(683,105,244,'#78acff32');
}
function dragon(p,heat){
  place(ox,oy);
  tail(p);
  wing(true,p);
  place(629,437);g.scale(1+p.breath*.001,1+p.breath*.0045);g.translate(-629,-437);
  part(torso,460,195,395,263);g.restore();
  neck(p);
  wing(false,p);
  part(haunch,597,279,235,189);
  place(-p.lift*12,0);
  part(farPaw,297,385,238,80);g.restore();
  place(552,443);g.scale(1+.085*p.lift,1+.003*p.breath);g.translate(-552,-443);
  part(nearPaw,386,284,230,179);g.restore();
  g.globalAlpha=(1-p.lift)*.32;
  oval('#60192c',417,410,84,12,.005);
  g.globalAlpha=1;
  head(p);
  glow(p.tailX,p.tailY-30,141,'#ff942867');
  g.globalAlpha=clamp(.58-heat*.7)*(1-pulse(p.a,4,4.22,4.84,5.2));
  glow(402,312,213,'#1a153ab7');
  g.restore();
}

// A visitor has time to approach, hover, dart ahead and fly out of the clearing.
const kid={u:rr(.32,.79),z:.45,dir:-1,act:'watch',until:rr(.35,1.2),start:0,wait:0,duration:0,
  stride:0,pace:0,speed:0,nest:0,jump:0,reach:0,peek:-10,blink:-10,nextBlink:rr(.9,4),turn:-1};
const ball={u:kid.u<.55?rr(.69,.8):rr(.2,.31),z:.65,h:0,spin:0};
kid.dir=kid.turn=ball.u>kid.u?1:-1;
const bloom={side:pick([-1,1]),z:rr(.08,.32),color:pick(['#ff9eac','#ffd766','#c5a3ff'])};
bloom.u=bloom.side===1?.93:.07;
let breeze=0,nextBreeze=rr(2,9),gust,nextBug=chance(.28)?0:rr(5,10),nextNap=rr(16,31),nextFlower=rr(5,14);
function play(act){
  const k=kid;
  k.start=t;k.act=act;k.nest=0;k.from=k.u;k.depth=k.z;
  k.guest=act==='chase'||act==='perch';
  const side=k.u>.5?-1:1;
  k.to=k.u;k.end=k.z;k.wait=0;k.height=0;
  if(k.guest){
    k.wait=rr(2.05,3.06);
    k.to=side>0?rr(.65,.88):rr(.12,.35);
    k.end=rr(.13,.9);
    k.duration=.53+abs(k.to-k.u)/rr(.4,.64);
    if(act==='chase')k.height=rr(27,56);
    k.depart=k.wait+k.duration+rr(.82,1.89);
    k.until=t+k.depart+rr(1.95,2.95);
    k.out=chance(.6)?side:-side;
    k.altitude=rr(.36,.76);
    nextBug=k.until+2+expo(6);
  }else if(act==='ball'){
    k.origin=ball.u;k.shot=ball.u<.5?1:-1;
    k.to=ball.u-.12*k.shot;
    k.end=ball.z;
    k.goal=k.shot>0?rr(.67,.81):rr(.19,.33);
    k.duration=.92+abs(k.to-k.u)/rr(.45,.69);
    k.roll=rr(1.48,2.12);
    k.bounce=rr(18,54);
    k.until=t+k.duration+k.roll+rr(.91,1.78);
  }else if(act==='flower'){
    k.to=bloom.u;k.end=bloom.z;
    k.duration=.69+abs(k.to-k.u)/rr(.32,.49);
    k.until=t+k.duration+rr(2.6,3.9);
    nextFlower=k.until+9+expo(14);
  }else if(act==='nap'){
    k.to=.32;k.end=.21;
    k.duration=rr(1.81,2.25)+abs(k.u-k.to);
    k.until=t+k.duration+6.42;
    nextNap=k.until+31+expo(24);
    N.log('Charmander pads over to curl up on Charizard\'s paw.');
  }else{
    k.to=.025;k.duration=2.04*wake.pace;
    k.until=t+6.4*wake.pace;
  }
  k.turn=k.to>k.from?1:-1;
}
function choosePlay(){
  if(kid.act==='nap')play(chance(.62)?'flower':'ball');
  else if(t>=nextNap&&!wake&&!moth&&fuel>low+burn*12)play('nap');
  else if(t>=nextBug&&!moth)play(chance(.64)?'chase':'perch');
  else if(t>=nextFlower||kid.act==='ball'&&moth)play('flower');
  else if(kid.act==='ball')play('chase');
  else play('ball');
}
function playStep(dt){
  const k=kid;
  if(t>=k.nextBlink){
    k.blink=t;k.nextBlink=t+1.4+expo(3.3);
  }
  if(t>=k.until&&(wake||fuel>low))choosePlay();
  if(!k.duration)return;
  const age=t-k.start,move=age-k.wait,after=move-k.duration;
  const u=smooth(move/k.duration),old=k.u;
  k.u=mix(k.from,k.to,u);k.z=mix(k.depth,k.end,u);
  if(k.guest&&move>=-.78&&move<-.78+dt)N.log('A dragonfly hovers just out of reach.');
  if(k.guest&&age>k.depart+.6)k.turn=k.out;
  let steps=abs(k.u-old);
  if(k.act==='ball'){
    if(after>-.44)k.turn=k.shot;
    if(after>=0){
      // The first bounce is the highest. Rolling friction brings the ball to rest.
      const f=clamp(after/k.roll),last=ball.u;
      ball.u=mix(k.origin,k.goal,1-(1-f)**2);
      ball.spin+=ball.u-last;
      const up=f<.37?f/.37:f<.58?(f-.37)/.21:clamp((f-.58)/.12);
      ball.h=4*up*(1-up)*k.bounce*(f<.37?1:f<.58?.32:.1);
      k.u=mix(k.to,k.goal-.19*k.shot,smooth((after-.22)/k.roll));
      steps=abs(k.u-old);
      if(after<dt){counts.kicks++;N.stats(counts);N.log('A kick sends the striped ball bouncing through the grass.');}
    }
  }
  if(k.act==='flower'&&after>-.4)k.turn=bloom.side;
  if(k.act==='flower'&&after>=0&&after<dt)N.log('Charmander stops to sniff a wildflower.');
  if(k.act==='nap'){
    const prev=k.nest;
    k.nest=pulse(age,.18,k.duration,k.duration+4.58,k.duration+6.42);
    steps+=.48*abs(k.nest-prev);
    if(after>-.82)k.turn=after>4.4?1:-1;
  }
  if(k.act==='help')k.turn=wake.tail&&after>0?1:-1;
  k.dir+=(k.turn-k.dir)*(1-Math.exp(-dt*7));
  k.pace=(k.u-old)/dt;
  k.speed=steps/dt;
  k.stride+=steps*31;
  const flight=clamp(1+after/.61);
  const jump=k.height*4*flight*(1-flight);
  if(k.jump>0&&after>=0){
    k.landed=t;counts.jumps++;N.stats(counts);
    k.peek=t;N.log('Charmander leaps up and waves at the dragonfly.');
  }
  if(k.act==='perch'&&after>=0&&after<dt)N.log('The dragonfly lands on Charmander\'s head.');
  k.jump=jump;
  k.reach=k.guest?pulse(move,-.8,-.43,.03,.41):0;
  if(k.height)k.reach=max(k.reach,pulse(after,-.72,-.27,.01,.36));
  if(k.act==='perch'&&age>=k.depart-.24&&age<k.depart-.24+dt)k.peek=t;
}
function clearing(u,z){
  const near=smooth((944-W)/129),s=.91+.069*z+.27*near;
  const left=max(ox+367,fire.x+114*fire.s+64),right=min(W-106*s,ox+855);
  const x=mix(left,right,u);
  const y=mix(oy+565+18*z,min(H-42,fire.y+46+(.48-u)*155+43*z),near);
  return {x,y,s};
}
function ballSpot(u){
  const p=clearing(u,ball.z);
  p.y=min(H-24,p.y+54*smooth((944-W)/129));
  return p;
}
function littlePose(p){
  const k=kid;
  let {x,y,s}=clearing(k.u,k.z);
  const age=t-k.start,move=age-k.wait,after=move-k.duration;
  const chase=k.act==='ball',flower=k.act==='flower';
  const kick=chase?pulse(after,-.23,.02,.09,.34):0;
  const sniff=flower?pulse(after,.1,.83,1.66,2.43):0;
  const nap=k.act==='nap'?pulse(after,.38,.96,3.96,4.54):0;
  const stretch=k.act==='nap'?pulse(after,4.01,4.42,4.58,4.97):0;
  const turn=k.act==='help'&&wake.tail;
  const sit=turn?pulse(p.a,2.34,2.96,5.26,5.72):max(nap,.68*sniff);
  const dip=turn?pulse(p.a,3.04,4.72,4.94,5.57):0;
  if(turn){
    const near=pulse(p.a,0,2.04,5.48,6.4);
    x=mix(x,fire.x+113*fire.s,near);
    y=mix(y,fire.y+32*fire.s,near);
  }
  if(k.nest){
    x=mix(x,ox+514,k.nest)+(k.from>.32?23:-23)*sin(PI*k.nest);
    y=mix(y,oy+444-.12*p.breath,k.nest);
    s=mix(s,.81,k.nest);
  }
  if(chase){
    const spot=ballSpot(k.origin),aim=pulse(after,-.75,-.14,.06,.83);
    x=mix(x,spot.x-53*s*k.shot,aim);
    y=mix(y,spot.y,aim);
    if(move<k.duration)y-=s*21*sin(PI*move/k.duration)**2;
  }
  const stare=k.guest?pulse(move,-2.33,-1.37,-.32,.27):0;
  const perch=k.act==='perch'?pulse(age,k.wait+k.duration-.37,k.wait+k.duration+.05,k.depart-.24,k.depart+.22):0;
  const cheer=k.act==='chase'?pulse(after,-.39,-.06,.77,1.37):0;
  const excited=wake?.child?0:pulse(p.a,4.4,4.77,5.08,5.76);
  const proud=wake?.child?pulse(p.a,4.93,5.31,6.44,7.38):0;
  const shake=k.act==='perch'?pulse(age-k.depart,-.31,-.04,.14,.5):0;
  const bound=turn?pulse(p.a,5.5,5.89,5.89,6.39):0;
  const speed=clamp(k.speed*1.6),hop=max(clamp(k.jump/32),bound*.72);
  const bounce=(1-hop)*speed*sin(k.stride)**4*7;
  const squash=k.landed?pulse(t-k.landed,0,.08,.1,.31)*8:0;
  const h=y+s*(17*sit+squash-k.jump-bounce-26*bound);
  const help=wake?.child&&!wake.tail?pulse(p.a,3.77,4.25,4.78,5.04):0;
  const follow=k.guest?pulse(age,k.depart,k.depart+.74,k.until-k.start-.6,k.until-k.start):0;
  const track=chase?pulse(age,0,.32,k.until-k.start-.38,k.until-k.start):0;
  const look=k.dir*(.2*stare+.22*follow+.22*perch+.28*help+.23*cheer-.11*nap+.26*dip-.31*sniff-.24*track+.22*stretch)+.038*sin(t*3)+.17*shake*sin(age*27);
  return {x,y,h,s,sit,nap,stretch,kick,sniff,stare,excited,perch,cheer,dip,proud,shake,speed,hop,help,look};
}

// The fire burns at a different rate after every breath of flame.
const counts={wakes:0,kindled:0,visits:0,jumps:0,helps:0,kicks:0};
let low=rr(.32,.44),fuel=rr(.64,.97),burn=rr(.044,.095),wake,moth,visit=Infinity;
let lungs=0,period=rr(3,5),depth=rr(4,7);
function update(dt){
  t+=dt;
  if(t>=nextBreeze){
    gust={start:t,span:rr(1.6,6.2),force:pick([-1,1])*rr(.32,1.13)};
    nextBreeze=t+gust.span+expo(6);
  }
  const air=gust?(t-gust.start)/gust.span:1;
  breeze=.29*(noise(t*.58)-.5)+(gust?gust.force*pulse(air,0,.33,.49,1):0);
  playStep(dt);
  lungs+=dt/period;
  if(lungs>=1){
    lungs--;
    period=rr(3.1,5.4);depth=rr(4,9);
  }
  fuel=max(.12,fuel-burn*dt*(1+.47*abs(breeze)));
  if(!wake&&fuel<=low&&t>=kid.until){
    const child=chance(.74);
    wake={start:t,pace:rr(.89,1.29),height:rr(91,132),child,tail:child&&chance(.5),yawn:!child&&chance(.62),fed:false};
    if(child)play('help');
    counts.wakes++;N.stats(counts);
    N.log(child?'Charmander hurries over to the embers.':'The fire is low. One eye opens.');
  }
  if(wake){
    const a=(t-wake.start)/wake.pace;
    if(!wake.fed&&a>=4.84){
      wake.fed=true;
      burn=rr(.017,.031);
      low=rr(.25,.45);
      if(wake.child)counts.helps++;
      counts.kindled++;N.stats(counts);
      N.log(wake.tail?'A flick of the tail lights the kindling.':wake.child?'Charmander blows a spark onto the logs.':'A sleepy puff lights the logs.');
      visit=t+rr(6,19);
    }
    if(wake.fed)fuel=min(1,fuel+dt*max(0,5.69-a)*(wake.child?2.1:3.1));
    if(a>9.7){
      wake=null;
      N.log('Chin back on paws.');
    }
  }
  if(t>=visit&&!wake&&!kid.guest&&kid.act!=='nap'&&fuel>.495){
    const perch=chance(.63);
    moth={start:t,up:rr(.16,.67),side:pick([-1,1]),perch,pace:rr(1.13,1.6)};
    visit=t+11+expo(18);
    N.log(perch?'A moth finds a warm perch.':'A moth circles the sleeping dragon.');
    counts.visits++;N.stats(counts);
  }
  if(moth&&t-moth.start>6.8*moth.pace)moth=null;
  if(N.DEBUG)console.assert(ball.u>=0&&ball.u<=1&&ball.h>=0&&(kid.act==='ball'||ball.h===0),
    'The ball must finish its bounce before Charmander leaves');
  if(N.DEBUG)console.assert(kid.u>=0&&kid.u<=1&&kid.jump>=0&&(!wake?.child||wake.fed||kid.act==='help'),
    'Charmander must stay in the clearing and reach the embers before lighting them');
  if(N.DEBUG)console.assert(counts.wakes-counts.kindled===(wake&&!wake.fed?1:0)&&fuel>=.12&&fuel<=1,
    'Each wake should light the fire exactly once');
}
function pose(){
  const a=wake?(t-wake.start)/wake.pace:-1;
  const m=moth?(t-moth.start)/moth.pace:-1;
  const lift=pulse(a,.8,3.1,6.1,9.5)*(wake?.child ? .23 : 1);
  const glance=max(pulse(t-kid.peek,0,.36,.74,1.75),wake?.child?lift*4:0);
  const peek=max(pulse(m,2.37,3.45,4.16,5.27),wake?0:glance);
  const yawn=wake?.yawn?pulse(a,2.44,3.42,3.53,4.11):0;
  const puff=wake?.child?0:pulse(a,4.04,4.31,4.55,4.93);
  const stretch=.51*yawn+.1*peek;
  const breath=depth*(.5-.5*cos(lungs*2*PI))+stretch*12;
  const blink=pulse(a,1.02,1.24,1.3,1.68)+pulse(a,4.59,4.84,5.07,5.65);
  const eye=(.44*pulse(a,0,1.14,7.74,9.08)+.47*pulse(a,1.16,2.73,5.82,7.53))*
    (1-blink)*(1-yawn)+.54*peek;
  const nod=wake?.child?0:pulse(a,3.8,4.43,4.8,5.94);
  const sway=noise(17+t*.52)-.5;
  return {
    a,m,lift,eye:clamp(eye),breath,stretch,look:mix(2*noise(t*1.35)-1,2+3*kid.u,glance),jaw:yawn+.57*puff,
    x:455-10*lift+10*yawn-10*nod+4*sway,
    y:352-(wake?wake.height*lift:0)-3*peek-breath*(.28+lift*.4)+16*nod,
    tilt:-.173*lift+.27*yawn-.154*nod+.014*sway+.026*peek,
    tailX:902+14*sway,tailY:324-24*lift-9*noise(462+t*.81)-breath*.73
  };
}

// A moving bend travels from the base of each tongue to its tip.
function flame(x,y,width,height,seed,pace=0){
  place(x,y);
  const time=t*4.9+seed;
  const wind=.73*breeze+.52*(noise(t*.91+seed)-.5)-.8*pace;
  glow(0,-height*.35,height*1.18,'#ff5b046e');
  glow(0,-height*.27,width*1.7,'#ff7b1288');
  const colors=['#ff411b','#ff9320','#ffdf3b','#fff99f','#ffffda'];
  for(let k=0;k<colors.length;k++){
    const f=1-k*.145;
    const w=width*f;
    for(let i=-1;i<=1;i++){
      const u=time+41*i-.45*k;
      const b=w*i*.59;
      const h=height*f*(.68+.52*noise(u))*(i===0?1:.69);
      const bend=(noise(u-.8)-.5)*w*1.24;
      const tip=b+(noise(u-1.52)-.5)*w+wind*h*.44;
      g.fillStyle=colors[k];
      g.beginPath();
      g.moveTo(b-w*.41,0);
      g.bezierCurveTo(b-w*.82,-h*.34,b+bend-w*.19,-h*.49,b+bend-w*.28,-h*.67);
      g.quadraticCurveTo(b+bend+w*.04,-h*.56,tip,-h);
      g.bezierCurveTo(tip+w*.7,-h*.53,b-bend+w*.42,-h*.22,b+w*.44,0);
      g.quadraticCurveTo(b,w*.53,b-w*.41,0);g.fill();
    }
  }
  for(let i=0;i<(width<12?6:17);i++){
    const j=i*31+seed;
    const a=(t*(.58+noise(j)*.64)+noise(j+3))%1;
    const u=(noise(j+5)-.5)*width*1.93+sin(t*3+j)*width*.2+a*wind*height*.75;
    const v=-height*(.16+1.59*a);
    g.globalAlpha=sin(PI*a);
    oval(i%2?'#fff69e':'#ff8831',u,v,width*.037,1+width*(1-a)*.122,wind+.3*sin(i+t));
    if(i%3===0)glow(u,v,7,'#ff8726b0');
  }
  g.restore();
}
const stones=Array.from({length:18},(_,i)=>({a:PI*i/9,s:rr(.83,1.12),tilt:rr(-.28,.28)}));
function ring(front){
  for(const {a,s,tilt} of stones){
    if((a<PI)!==front)continue;
    place(83*cos(a),26*sin(a),s,tilt);
    shape(gradient(-12,26,front?['#ff9b44','#783331','#402338','#231936']:['#a3543b','#ff9e4c']),
      'M-15 3 L-9 -9 L1 -12 L13 -7 L18 6 L8 11 L-10 10Z','#271831',1.6);
    shape('#ffd0788c','M-14 1 L-9 -9 L1 -11 L9 -8 L-2 -7Z');
    shape('#150e304d','M3 -6 L12 -5 L17 6 L8 10 L-4 8Z');
    g.restore();
  }
}
function log(x,y,angle){
  place(x,y,1,angle);
  shape(gradient(-23,31,['#ffad39','#e74914','#7c2728','#442033','#231634']),
    'M-57 3 L-60 -21 L-29 -23 L-23 -20 L51 -24 L57 -4 L44 6 L12 4 L8 1 L-24 6Z',ink,2);
  shape('#ff9129','M-51 -17 L-26 -20 L-19 -16 L7 -17 L-18 -14 L-29 -17Z M-7 -10 L40 -17 L-2 -6 L-17 -7Z');
  shape(ink,'M-37 0 L-7 -5 L-29 -4 L-44 -7 L-28 -10 L-52 -8 L-51 1Z M12 1 L42 -7 L34 -2Z');
  oval('#24132a',-57,-9,10,14);
  oval('#9b4327',-57,-10,8,11);
  oval('#4e1c23',-56,-11,5,8);
  oval('#d36425',-57,-12,3,4);
  g.restore();
}
function backLogs(){
  oval('#210e23d9',0,7,106,38);
  oval('#eb3418',0,0,84,23);
  ring(false);
  log(-6,-7,-.26);
}
function frontLogs(){
  g.save();g.scale(-1,1);log(-5,1,-.32);g.restore();
  log(0,5,-.23);
  ring(true);
}
function camp(heat){
  place(fire.x,fire.y,fire.s);
  for(let i=0;i<17;i++){
    const u=(t*.29+i/17)%1;
    g.globalAlpha=sin(u*PI)*.14;
    const x=sin(u*8+t*1.63)*16*u+u*(110*breeze+82*(noise(85+t*.42)-.6));
    glow(x,-41-221*u,17+45*u,'#bfafd077');
  }
  g.globalAlpha=1;
  g.save();g.scale(1,.51);
  g.globalAlpha=.27+.64*heat;
  glow(0,-24,274,'#ff9212be');
  g.restore();
  part(backLogs,-114,-56,228,106);
  g.globalAlpha=.83;
  for(let i=0;i<19;i++)oval(i%3?'#ff7a10':'#ffdd47',(noise(i+5)-.5)*128,14*noise(i),2+6*noise(i+t*2),2.4);
  g.globalAlpha=1;
  flame(0,-21,24+heat*17,36+heat*110,75);
  part(frontLogs,-114,-56,228,106);
  glow(4,-28,54+heat*32,'#ff74267d');
  g.restore();
}

function snout(p,x,y){
  return {x:ox+p.x+x*cos(p.tilt)-y*sin(p.tilt),y:oy+p.y+x*sin(p.tilt)+y*cos(p.tilt)};
}
function smallEye(x,y,width,blink,gaze){
  place(x,y);
  if(blink>.73){
    shape(null,'M-7 2 Q0 -4 7 2',ink,2.3);
  }else{
    g.scale(width,1-blink);
    oval(ink,0,0,8.3,15.4);
    oval('#fff8e6',0,0,7.4,14.1);
    oval('#181728',gaze,-.1,6.65,14.3);
    shape('#18737a','M-6 4 Q0 12 6 4 Q6 14 0 14 Q-5 14 -6 4Z');
    oval('#5fe3d2',1,10,4,1.5,-.24);
    oval('#fff',-2,-6,3.1,6);
    oval('#fffde0',3,5,1.3);
  }
  g.restore();
}
function smallHead(b){
  const k=kid,d=mix(k.dir,-1,b.dip);
  place(4*d,-101-b.speed*2+sin(t*3)*1.1+6*b.nap+5*b.sniff,1,-b.look);
  if(k.act==='perch')b.crown=g.getTransform().transformPoint({x:0,y:-43});
  const face='M-38 3 C-38 -25 -22 -43 0 -43 C23 -43 38 -25 38 3 Q44 29 1 35 Q-44 29 -38 3Z';
  shape(gradient(-44,79,['#ffa442','#f67928','#ec6429','#ad3c2d']),face,ink,2.1);
  shape('#8b303953','M22 -34 Q54 9 12 31 Q43 23 37 3 Q36 -21 22 -34Z');
  shape(null,'M-36 -6 Q-32 -38 -5 -41 Q7 -43 15 -38',rim,2.45);
  oval('#ffd278',-22,-26,7.3,2.35,-.68);
  g.translate(9*d,0);
  const blink=max(pulse(t-k.blink,0,.055,.087,.171),b.help,b.nap,b.shake*.75);
  for(const side of [-1,1]){
    const far=side*d;
    const x=side*(22-2*far);
    if(b.nap===1)shape(null,`M${x-7} 1 q7 6 14 0`,ink,2.5);
    else{
      smallEye(x,-2+far-3*b.perch,1-.24*far,blink,d*(1-3*b.perch));
      const lift=2*b.stare+3*b.excited+2*b.perch;
      shape(null,`M${x-6} ${-20-lift} q6 -5 12 0`,'#ab462a',1.65);
    }
    oval('#f56b36',side*20,14,6.5,2.6);
    oval('#76332d',d*4+3*side,11,.83,1.63,side*.46);
  }
  if(k.act==='help'&&!wake.tail)b.mouth=g.getTransform().transformPoint({x:-6,y:21});
  if(b.help>.55){
    oval(ink,-6,21,7.4,5.3);
    oval('#ffd073',-6,21,5.7,4.1);
    g.restore();
    return;
  }
  const joy=max(b.proud,b.perch,b.hop*.82,b.cheer,b.speed*.65,b.kick,b.stretch,b.excited,b.stare*.48);
  if(joy<.18||b.nap>.26){
    shape(null,'M-13 16 Q0 30 13 16',ink,2.4);
    g.restore();return;
  }
  const happy=3+joy*11;
  g.translate(0,19);g.scale(.5+.5*joy,.25+.75*joy);g.translate(0,-19);
  shape('#612035',`M-21 15 Q-1 25 21 15 Q1 ${24+happy*1.54} -21 15Z`,ink,1.5);
  shape('#fa8880',`M-10 21 Q0 20 10 21 Q1 ${24+happy*.87} -10 21Z`);
  shape('#fff7d6','M-17 17 L-13 23 L-11 19Z M17 17 L14 23 L11 19Z',ink,.72);
  g.restore();
}
function smallFoot(x,y,tilt,far){
  place(x,y,1,tilt);
  shape(far?'#a53b2b':'#f77e2c','M-13 -14 Q-15 -36 1 -38 Q14 -38 13 -17 L18 -6 Q19 2 -14 0Z',ink,1.8);
  shape('#b3442c','M-12 -21 Q-3 -5 11 -14 L16 -6 L-12 -5Z');
  for(let i=-1;i<=1;i++){
    place(8*i,-5,1,.22*i);
    shape('#ffefd4','M-5 1 Q-1 -8 3 -1 L6 5 L-4 5Z',ink,1.15);
    g.restore();
  }
  g.restore();
}
function smallArm(side,swing){
  place(side*19,-68,1,side*swing);
  g.scale(side,1);
  shape(gradient(-9,40,['#ffaf47','#f67827','#c44b26']),
    'M-7 -5 Q6 -15 15 2 L26 21 L23 21 L25 27 L21 26 L19 30 Q1 28 -7 9',ink,1.68);
  shape('#b5472d','M-3 10 Q4 23 18 25 L19 29 Q7 27 -3 10Z');
  shape(null,'M1 -8 Q8 -8 12 0',honey,2);
  g.restore();
}
function wildflower(b){
  const {x,y,s}=clearing(bloom.u,bloom.z);
  const sway=6*breeze+2*sin(t*2.4)+bloom.side*7*b.sniff;
  place(x+59*bloom.side*s,y,s);
  oval('#0c112583',0,1,23,5);
  shape(null,`M0 0 Q6 -24 ${sway} -55`,'#375f38',4);
  shape('#68ad56','M0 -14 Q-18 -10 -20 -28 Q-2 -27 0 -14 M1 -8 Q21 -10 20 -24 Q3 -23 1 -8Z','#203841',1.5);
  g.translate(sway,-55+3*b.sniff);g.rotate(.1*sway);
  for(let i=0;i<7;i++){
    g.rotate(2*PI/7);
    oval('#a75447',0,-11,6.2,9);
    oval(bloom.color,0,-12,5.5,7.5);
    oval('#fff5b9',0,-16,3,2);
  }
  oval('#ee8543',0,0,8);
  oval('#ffdf62',0,-1,6.6);
  oval('#fff3ab',-2,-3,3);
  g.restore();
}
function stripedBall(){
  const {x,y,s}=ballSpot(ball.u);
  place(x,y,s);
  oval('#101029a6',0,0,17-ball.h*.11,4);
  g.translate(0,-17-ball.h);
  oval(ink,0,0,18.5);
  oval(gradient(-17,34,['#6ff7ea','#1eacc0','#205795']),0,0,17);
  g.save();
  g.rotate(.48+ball.spin*(clearing(1,ball.z).x-clearing(0,ball.z).x)/(17*s));
  shape('#fbc74f','M-16 -5 Q0 2 16 -5 L17 0 Q0 9 -17 0Z M-13 10 Q0 16 13 10 Q0 24 -13 10Z');
  shape('#ed6e44','M-17 0 Q0 9 17 0 L16 5 Q0 13 -16 5Z');
  g.restore();
  oval('#fffed2',-7,-9,5.6,2.65,-.59);
  oval('#fffec1',0,-11,1.6);
  g.restore();
}
function charmander(b){
  const k=kid,d=k.dir;
  const step=sin(k.stride),stride=clamp(k.speed*3.1)*(1-b.hop);
  const lean=.21*k.pace+.046*sin(t*1.68)-b.help*.13
    +d*(1.27*b.nap+.44*b.sniff+.11*b.stare-.21*b.kick);
  const tail=mix(-d*67-11*k.pace+6*sin(t*3.5),(fire.x+18*fire.s-b.x)/b.s,b.dip);
  const tip=mix(-52-10*sin(t*3.3)-8*k.reach+19*b.nap,(fire.y-17*fire.s-b.h)/b.s,b.dip);
  const drop=(b.h-b.y)/b.s;
  place(b.x,b.y,b.s);
  oval('#0f0a22a0',-tail*.06,1,44-11*b.hop,8-2*b.hop);
  glow(tail,3,49,'#ff752d53');
  g.translate(0,drop);
  const hind=d>0?-1:1;
  shape(gradient(tip,55,['#ffaf35','#f57921','#bd4330']),
    `M0 -42 Q${tail*.77} -9 ${tail-4*d} ${tip} L${tail+4*d} ${tip} Q${tail*.91} 0 0 -13Z`,ink,1.8);
  shape('#ffda68',`M0 -20 Q${tail*.85} -8 ${tail} ${tip} Q${tail*.88} -3 0 -14Z`);
  flame(tail,tip,9.4,32+8*b.speed+8*noise(t*4)-12*b.nap+12*b.proud,41,k.pace);
  function foot(side){
    const lift=max(0,side*cos(k.stride))*stride;
    const kick=side===hind?b.kick:0;
    const x=side*(15+19*d*step*stride)+d*44*kick;
    const y=-16*lift-6*b.hop-17*b.sit-10*kick;
    smallFoot(x,y,side*(b.hop*.33+b.sit*.41)-d*.44*lift,side===-hind);
  }
  foot(-hind);
  place(0,-37,1,lean);g.translate(0,37);
  const wave=step*stride*.88;
  const curl=.62*b.nap-.87*b.proud-.65*b.cheer-1.28*b.stretch-.93*b.excited-.51*b.kick;
  smallArm(-hind,-.28-wave-.59*b.hop-1.12*k.reach+b.sit*.38+curl);
  shape(gradient(-86,78,['#bf492b','#fa832a','#db5927']),
    'M-16 -86 Q-20 -69 -29 -46 Q-40 -13 0 -11 Q42 -13 29 -46 Q21 -69 16 -86Z',ink,1.9);
  place(7*d,-40);
  shape(gradient(-33,62,['#ffce57','#ffed97','#e9a94d']),
    'M-20 15 C-22 -3 -9 -31 0 -31 C11 -31 22 1 18 15 Q12 28 0 28 Q-13 27 -20 15Z','#92352a',1.15);
  g.restore();
  smallArm(hind,-.32+wave-.53*b.hop-1.29*k.reach+b.sit*.46+curl);
  smallHead(b);
  g.restore();
  foot(hind);
  g.restore();
  if(k.guest)dragonfly(b);
}
function dragonfly(b){
  const k=kid,age=t-k.start,move=age-k.wait;
  const side=k.from>.5?-1:1;
  const a=clearing(k.from,k.depth),c=clearing(k.to,k.end);
  const enter=1-smooth(age/(k.wait-.78));
  const dart=smooth((move+.54)/(k.duration+.24));
  const leave=smooth((age-k.depart)/(k.until-k.start-k.depart));
  const hover=mix(a.x+side*77*a.s,c.x+side*69*c.s,dart);
  const rise=mix(a.y-a.s*112,c.y-c.s*(k.height?201:160),dart);
  let x=mix(hover,side>0?W+98:-98,enter)+19*sin(t*4.8)+21*breeze;
  let y=mix(rise,H*k.altitude,enter)+14*sin(t*4)+28*sin(enter*PI);
  if(k.act==='perch'){
    x=mix(x,b.crown.x/scale,b.perch);
    y=mix(y,b.crown.y/scale-4*b.s,b.perch);
  }
  x=mix(x,k.out>0?W+78:-78,leave);
  y=mix(y,H*(.89-k.altitude),leave)-74*sin(PI*leave);
  if(N.DEBUG&&(age<1/60||k.until-t<1/60))console.assert(x<0||x>W,'The dragonfly must fly out of view');
  const beat=.34+.65*abs(sin(t*38)),rest=b.perch;
  place(x,y,b.s,.2*sin(t*4)*(1-rest)-.33*sin(PI*leave)*k.out);
  const face=side*(2*smooth((move+.91)/.48)-1);
  const turn=mix(face,k.out,smooth(leave*4));
  g.scale((turn<0?-1:1)*(.55+.45*abs(turn)),1);
  glow(0,0,25,'#64ffd973');
  for(let i=0;i<7;i++)oval(i%2?'#226786':'#82efca',-4-i*2.8,i*.44,2.1,1.6);
  for(const d of [-1,1]){
    const flap=d*mix(beat,.28,rest);
    oval('#ccfcffb8',-6,flap*6,12,2.64,-flap*.8);
    oval('#90f4ffee',3,flap*8,2.41,10,-flap*.41);
  }
  oval('#174463',1,0,6,3.4);
  oval('#5ef2d6',1,-1,5,1.8);
  oval('#123048',7,-1,4);
  oval('#f9ff89',8,-2,2.7);
  g.restore();
}

function kindle(p,b){
  const u=(p.a-4.19)/.65;
  if(!wake||wake.tail||u<0||u>(wake.child?2:1.69))return;
  const start=wake.child?{x:b.mouth.x/scale,y:b.mouth.y/scale}:snout(p,-135,32);
  const x=fire.x,y=fire.y-27;
  for(let k=0;k<3;k++){
    g.strokeStyle=['#ff5418','#ffbf23','#fffdb1'][k];
    let last;
    for(let i=0;i<=36;i++){
      const a=u-i*(wake.child?1/36:.019);
      if(a<0||a>1)continue;
      const f=sin(PI*a),r=(4+19*a)*(1+.23*sin(16*a+t*13))*
        pulse(a,-.06,.09,.82,1.06)*(1-.31*k);
      const px=mix(start.x,x,a)+f*(sin(a*10+t*5)*9-31+16*breeze);
      const py=mix(start.y,y,a**1.28)+f*(sin(17*a+10*t)*5-(wake.child?49:19));
      if(k===0){
        if(i%3===0)glow(px,py,4*r,'#ff651556');
        if(i%4===0){
          oval('#ffcf32',px+f*25*sin(i*11),py-f*(19+8*sin(6*t+i)),r*.18);
          oval('#ff8319',px+f*12,py+f*21,r*.31);
        }
      }
      if(last){
        g.lineWidth=2*r;
        g.beginPath();g.moveTo(last.x,last.y);g.lineTo(px,py);g.stroke();
      }
      last={x:px,y:py};
    }
  }
  glow(start.x,start.y,max(1,pulse(u,0,.17,.52,.84)*(wake.child?52:104)),'#ffba479e');
}
// A slow screen can afford more motion with fewer pixels. Keep world coordinates unchanged.
let sampleStart,frames=0;
function draw(){
  if(!land)layout();
  if(!N.RM&&frames<32&&canvas.width*canvas.height>580000&&!document.hidden){
    if(++frames===2)sampleStart=performance.now();
    if(frames===32&&performance.now()-sampleStart>980){
      pixels=580000;
      layout();
    }
  }
  const p=pose(),b=littlePose(p);
  if(N.DEBUG&&wake?.tail&&p.a>=4.8&&p.a<4.9)console.assert(b.dip===1&&kid.dir>.99,'Tail must reach the logs');
  const heat=fuel*(.83+.29*noise(41+t*7));
  g.resetTransform();g.drawImage(land,0,0);
  g.scale(scale,scale);g.lineCap='round';g.lineJoin='round';
  for(const {x,y,phase} of stars){
    const f=sin(t*1.74+phase);
    if(y<horizon*.47&&f>.47){
      g.globalAlpha=(f-.47)*1.7;
      oval('#fefeff',x,y,1.1);oval('#bbdfff',x,y,3.8,.32);oval('#bbdfff',x,y,.33,3.8);
    }
  }
  for(const {x,y,p} of water){
    g.globalAlpha=.62*(.5+.5*sin(t*2+p));
    oval('#fff7c3',x+3*sin(t+p),y,3+sin(t+p)*2,.58);
  }
  g.globalAlpha=1;
  dragon(p,heat);
  const tx=ox+p.tailX,ty=oy+p.tailY;
  flame(tx,ty,18+3*noise(t*4),82+27*noise(t*3)+p.lift*23,31);
  g.globalAlpha=.35+.56*heat;
  glow(ox+300,oy+376,234,'#ff971a55');
  g.globalAlpha=1;
  camp(heat);
  if(!wake?.child)kindle(p,b);
  visitors(p);
  g.resetTransform();g.drawImage(grass,0,canvas.height-grass.height);
  g.scale(scale,scale);
  wildflower(b);
  charmander(b);
  stripedBall();
  if(wake?.child)kindle(p,b);
}

const flies=Array.from({length:32},()=>({x:rr(0,1),y:rr(0,1),phase:rr(0,150),speed:rr(.38,1.4)}));
function visitors(p){
  for(const f of flies){
    const a=f.phase+f.speed*t;
    const k=sin(a);
    if(k<.28)continue;
    const x=W*f.x+32*f.y*breeze+66*(noise(a*.35)-.5);
    const y=mix(horizon,H,f.y)+26*sin(a*.81);
    const d=Math.hypot(x-ox-p.x,y-oy-p.y);
    g.globalAlpha=(k-.28)*.83*smooth((d-93)/104);
    glow(x,y,11,'#f8ff5da0');
    oval('#fff596',x,y,1.68);
  }
  g.globalAlpha=1;
  const nose=snout(p,-110,-6);
  if(!wake&&lungs>.52){
    const u=(lungs-.52)/.48;
    for(let i=0;i<6;i++){
      const v=u-i*.031;
      if(v<=0)break;
      g.globalAlpha=.115*sin(PI*v);
      glow(nose.x-73*v,nose.y-52*v*v,3+22*v,'#ffefcece');
    }
    g.globalAlpha=1;
  }
  if(!moth)return;
  const a=p.m;
  const land=pulse(a,0,2.48,3.81,6.8);
  const side=a<3?moth.side:-moth.side;
  const drift=1-land+(moth.perch?0:land*.69);
  const x=mix(side>0?W+144:-144,nose.x,land)+drift*(cos(5*a)*45+breeze*32);
  const y=mix(H*moth.up,nose.y-5,land)-drift*(69+33*sin(4*a));
  place(x,y);
  glow(0,0,27,'#ffde7c6d');
  for(const s of [-1,1]){
    const angle=s*(.65+(.54-.41*land)*sin(24*a));
    oval('#fff6a3',sin(angle)*6,-cos(angle)*6,3,7,angle);
    oval('#ffb951',s*4,-1,3,2);
  }
  oval('#442736',0,-2,1.3,3.2);
  g.restore();
}

if(N.DEBUG)window.CZ={draw,state:()=>({t,fuel,burn,period,lungs,wake,moth,visit,counts,kid,ball,bloom,breeze,pose:pose()})};
layout();
addEventListener('resize',()=>{layout();draw();});
N.stats(counts);
N.log('Charizard is asleep by the lake.');
// Carry partial ticks between frames so display speed cannot reorder seeded events.
let ticks=0;
function advance(dt){
  ticks+=dt*60;
  while(ticks>=1-1e-8){ticks--;update(1/60);}
}
N.run({draw,update:advance});
})();
