/* Lantern Flight */
(()=>{
'use strict';
const N=NightCity,{R,rr,pick,expo,noise}=N;
const {sin,cos,PI,min,max,round,abs}=Math;
const canvas=document.querySelector('#scene');
let g=canvas.getContext('2d',{alpha:false});
let t=0,W,H,S,sky,twinkles,bands,peaks;
const clamp=x=>min(1,max(0,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const mix=(a,b,t)=>a+(b-a)*t;
// Painting a new piece of the landscape must never change the next flight.
const world=rr(0,4000);
const stream=id=>N.sfc32(...N.cyrb128(N.seed+'/'+id));
function layer(w,h,paint){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  const prev=g;
  g=c.getContext('2d');
  paint();
  g=prev;
  return c;
}
function box(c,x,y,w=1,h=1){
  g.fillStyle=c;g.fillRect(round(x),round(y),round(w),round(h));
}
function oval(c,x,y,w,h=w){
  g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,2*PI);g.fill();
}
function poly(c,...p){
  g.beginPath();g.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
  g.closePath();g.fillStyle=c;g.fill();
}
function line(c,w,...p){
  g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
  g.stroke();
}
function glow(x,y,r,color){
  const light=g.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,color);light.addColorStop(1,color.slice(0,7)+'00');
  g.fillStyle=light;g.fillRect(x-r,y-r,r*2,r*2);
}
function gradient(y,h,colors){
  const ramp=g.createLinearGradient(0,y,0,y+h);
  colors.forEach((c,i)=>ramp.addColorStop(i/(colors.length-1),c));
  return ramp;
}

const moonX=rr(.693,.787),moonY=rr(.212,.265),moonSize=rr(.138,.163);
const twilight=pick([
  ['#070c28','#101b46','#223b76','#4365a6','#867ec1','#ec92aa'],
  ['#0c0c2c','#20194e','#343877','#5664a1','#9779b9','#ffb594'],
  ['#060c28','#0b1e48','#164074','#31719c','#788cc0','#bd9dea']
]);
function paintSky(){
  const r=stream('sky'),x=W*moonX,y=H*moonY,a=min(H*moonSize,W*.172);
  box(gradient(0,H*.76,twilight),0,0,W,H);
  // A band of star dust behind the moon.
  twinkles=[];
  for(let i=0;i<W*H*.022;i++){
    const u=r()*W,v=i%2?r()*H*.63:H*(.42-.56*u/W+(r()+r()+r()-1.5)*.16);
    if(v<0)continue;
    const k=r()**7;
    g.globalAlpha=.07+k*.82;
    box(i%5?'#b6e3ff':'#fff1cf',u,v);
    if(k>.97){
      glow(u,v,4,'#70cffe64');
      if(r()<.25&&Math.hypot(u-x,v-y)>a+3)twinkles.push({x:u,y:v,phase:r()*40});
    }
  }
  g.globalAlpha=1;
  glow(x,y,a*2.95,'#62beff66');
  glow(x,y,a*1.65,'#a0edff83');
  glow(x,y,a*1.16,'#e3ffffab');
  g.save();
  g.beginPath();g.arc(x,y,a,0,2*PI);g.clip();
  box(gradient(y-a,a*2,['#fffde1','#fff9dc','#ffd1ad']),x-a-1,y-a-1,a*2+2,a*2+2);
  for(let i=0;i<24;i++){
    const u=x+(r()-.5)*a*2,v=y+(r()-.5)*a*2,b=a*(.035+.19*r()**2);
    for(let j=0;j<11;j++){
      const q=b*(.15+r()*.6);
      oval('#f6b39b22',u+(r()-.5)*b*2,v+(r()-.5)*b*1.7,q,q*.74);
    }
  }
  g.beginPath();g.arc(x,y,a,0,2*PI);
  g.strokeStyle='#fffde2';g.lineWidth=2.5;g.stroke();g.restore();
}

// Each bank is built back to front. Smaller curls break up the light on the crest.
function clouds(r,base,w,h,colors){
  const [rim,high,mid,low,deep]=colors;
  const haze=max(h,H*.087);
  box(gradient(base-haze,haze,[mid+'00',mid+'8a']),0,base-haze,w,haze+1);
  box(gradient(base-6,haze,[mid,low,deep]),0,base,w,H);
  for(let i=0;i<48;i++){
    const x=r()*w,y=base+(noise(x*.018+base)*.6-.45)*h,a=h*(.22+.72*r());
    for(let j=0;j<9;j++){
      const u=(r()-.5)*a*2.3,b=a*(.24+r()*.47);
      const v=y+abs(u)*.32+r()*a*.29;
      for(const m of [x+u-w,x+u,x+u+w]){
        if(m+b<0||m-b>w)continue;
        oval(rim,m,v,b,b*.55);
        oval(high,m-1,v+1,b,b*.55);
        oval(mid,m-b*.09,v+b*.18+1,b*1.04,b*.48);
        if(b>7)oval(low,m-b*.16,v+b*.27+2,b*.88,b*.36);
      }
    }
  }
  box(gradient(base-h*.18,haze*.93,[mid+'00',low,deep]),0,base-h*.18,w,H);
  for(let i=0;i<160;i++){
    const x=r()*w,y=base+haze*(r()-.18);
    box((i%3?high:rim)+'39',x,y,3+(r()**3)*69,1);
    if(i%4===0)wisp(r,x,y,65,7,low+'2f');
  }
}
function wisp(r,x,y,w,h,c){
  for(let i=0;i<16;i++){
    const u=r()-.5;
    box(c,x+w*(u-.27*r()),y+u*h*.45+h*(r()-.5)*(.95-abs(u)),w*(.045+r()*.48),1+r()*h*.25);
  }
}
function pine(x,y,h,c){
  box(c,x,y-h,1,h);
  for(let i=0;i<5;i++){
    const w=h*(.07+i*.038),b=y-h+h*(i*.16+.3);
    poly(c,x,b-h*.38,x-w,b,x,b-1,x+w,b);
  }
}
function temple(r,x,y,s){
  g.save();g.translate(x,y);g.scale(s,s);
  const roof='#131330',tile='#525592',lit='#ffcb74';
  const floors=3+Math.floor(3*r());
  for(let i=0;i<floors;i++){
    const w=15-i*1.7,b=-i*11;
    box('#301929',-w,b-9,w*2,10);
    box('#953e36',-w,b-8,2,9);
    for(let j=-w+3;j<w-1;j+=3)box(r()<.7?lit:'#ce593c',j,b-6,1.6,4);
    box(roof,-w-2,b-2,w*2+4,2);
    box('#c35c45',-w-2,b-2,w*2+4,1);
    for(const d of [-1,1]){
      g.save();g.scale(d,1);
      poly(roof,-1,b-19,w*.6,b-14,w+5,b-11,w+10,b-13,w+7,b-9,w,b-7,-1,b-8);
      line(tile,1,0,b-19,w*.6,b-14,w+5,b-11,w+10,b-13);
      box('#e75b34',w+3,b-8,2,3);
      box(lit,w+3,b-8);
      g.restore();
    }
    glow(0,b-5,w,'#ff773d51');
  }
  const top=-floors*11-8;
  box(roof,-1,top-10,2,12);
  for(let i=0;i<3;i++)box(roof,-2,top-i*3,4,1);
  box('#ffdd8f',-1,top-11,2,2);glow(0,top-10,8,'#ff632f80');
  g.restore();
}
function cliff(r,x,y,w,near,built){
  const rock=near?'#101332':'#292853',shade=near?'#1c2146':'#3c3c72';
  const trees=near?'#090e29':'#202047';
  for(let i=-w;i<=w;i++){
    const v=y+max(0,abs(i)-w*.31)*1.35+16*noise(.105*i+y)+4*r()-5;
    const a=noise(y+i*.36);
    box(rock,x+i,v,1,240);
    box(a>.59?shade:rock,x+i,v,1,30+75*a);
    box('#a4a2d84a',x+i,v,1,1+a*5);
    if(r()<.23){
      const q=v+16+46*r();
      box(r()<.7?'#ffd48c':'#e65e42',x+i,q,1+r()*2,1);glow(x+i,q,6,'#ff784f77');
    }
    if(r()<.14)pine(x+i,v+2,6+r()*16,trees);
  }
  if(built)temple(r,x,y+5,near?1:.63);
  else for(let i=0;i<12;i++)pine(x+w*(r()-.5)*.65,y+8,r()*32+8,trees);
  for(let i=0;i<18;i++){
    const u=x+(r()-.5)*w*1.45,v=y+10+max(0,abs(x-u)-w*.31)*1.8+r()*18;
    if(i%4)pine(u,v,5+r()*13,trees);
    else{
      box(rock,u-6,v-5,12,6);poly(trees,u-9,v-4,u,v-10,u+9,v-4);
      box('#ffaf62',u-4,v-4,2,2);box('#ffcf87',u,v-4,2,2);
      glow(u,v-2,8,'#ff63335f');
    }
  }
}

function layout(){
  const px=max(.5,min(innerWidth/310,innerHeight/346))/(N.LOWQ?.8:1);
  W=canvas.width=min(1440,round(innerWidth/px));
  H=canvas.height=min(960,round(innerHeight/px));
  S=min(W/357,H/332);
  sky=layer(W,H,paintSky);
  const w=1152;
  bands=[];
  const band=(speed,top,h,paint)=>bands.push({speed,top,img:layer(w,h,()=>paint(stream(speed)))});
  band(3,.13,H*.43,r=>{
    for(let i=0;i<25;i++)wisp(r,w*r(),H*.39*r(),45+r()*125,2+8*r(),'#accbff10');
    wisp(r,moonX*W,(moonY-.13)*H+min(H*.095,W*.1),132,5,'#ffdcdf28');
  });
  band(6,.46,H*.54,r=>{
    for(let i=0;i<35;i++)wisp(r,w*r(),r()*H*.17,30+r()*160,3+7*r(),'#ffd9d31c');
    for(let i=0;i<2;i++){
      const y=H*(.152+i*.066);
      const paint=gradient(y-28,80,i?['#433878','#6964a4']:['#786aaa','#b88dc3']);
      for(let j=0;j<w;j++){
        const f=j/w*2*PI+world;
        const v=y+sin(9*f)*9+cos(17*f+i)*9+sin(53*f)*2.7+sin(84*f)*1.8+3*r()+cos(4*f+i)*11;
        box(paint,j,v,1,H);
        if(r()<.1)box('#ffcf9890',j,v+4+r()*22,r()*2+1,1);
      }
    }
  });
  band(11,.51,H*.49,r=>clouds(r,H*.202,w,23,['#ffddcb','#dca9cd','#b993c7','#9185bd','#7269a1']));
  band(24,.59,H*.42,r=>clouds(r,H*.236,w,33,['#ffcec6','#c697c0','#917db6','#6765a3','#434881']));
  band(51,.74,H*.26+18,r=>clouds(r,H*.219,w,42,['#b19dd9','#7169a6','#3b3974','#222656','#101539']));
  peaks=[new Map(),new Map()];
}
function range(near,dy){
  const step=near?435:221,offset=near?W*.16:W*.81;
  const shift=offset-travel*(near?38:17);
  const start=Math.ceil((-170-shift)/step),end=Math.floor((W+170-shift)/step);
  const row=peaks[near?1:0];
  for(const i of row.keys())if(i<start)row.delete(i);
  for(let i=start;i<=end;i++){
    if(!row.has(i)){
      const r=stream((near?'n':'f')+i);
      const y=H*(near?.751:.697)+r()*26-12;
      const img=layer(226,320,()=>cliff(r,113,94,48+r()*53,near,i===0||r()<.6));
      if(!near){
        const c=img.getContext('2d');
        c.globalCompositeOperation='source-atop';
        c.fillStyle='#9878c06e';c.fillRect(0,0,img.width,img.height);
      }
      row.set(i,{img,x:(r()-.5)*step*.25,y});
    }
    const p=row.get(i);
    if(!near)festival(shift+i*step+p.x,p.y,i);
    g.drawImage(p.img,round(shift+i*step+p.x-113),round(p.y-94+dy));
  }
}
function landscape(dy){
  g.drawImage(sky,0,0);
  for(const p of twinkles){
    const a=sin(p.phase+t*(1+noise(p.phase)));
    if(a<.5)continue;
    g.globalAlpha=(a-.5)*1.6;
    box('#e0ffff',p.x-1,p.y,3,1);box('#e0ffff',p.x,p.y-2,1,5);
  }
  g.globalAlpha=1;
  for(const star of stars){
    const x=star.x*W-star.v*star.age,y=star.y*H+star.v*star.age*star.slope;
    const alpha=sin(PI*star.age/star.life);
    g.globalAlpha=alpha;
    for(let i=0;i<30;i++){
      g.globalAlpha*=.92;
      box('#edffff',x+i*2,y-i*2*star.slope,2,1);
    }
    g.globalAlpha=alpha;glow(x,y,5,'#a9ffffaf');box('#ffffff',x,y,2,1);g.globalAlpha=1;
  }
  for(const b of bands){
    if(b.speed===11)farDragons();
    if(b.speed===24)range(false,dy*.45);
    if(b.speed===51)range(true,dy*.8);
    const w=b.img.width;
    for(let x=-(b.speed*travel%w);x<W;x+=w)
      g.drawImage(b.img,round(x),round(H*b.top+dy*b.speed/40));
  }
}

// The near wing reaches towards the camera and the far wing reaches away.
// Each flight feather trails the shoulder by a little more than the last.
const ink='#0d1030',ice='#caf9e0';
const [navy,jade,aqua]=pick([['#192858','#158295','#63d7cc'],['#252455','#3169b4','#7ae7ff'],['#272155','#6154ad','#bbadff']]);
const wine='#761c41',red='#cb3037',flame='#ff642e',gold='#ffbc49',light='#ffec93';
const feathers=[[10,-46],[18,-58],[27,-68],[36,-79],[46,-88],[57,-95],[69,-105],
                [81,-109],[93,-106],[106,-99],[116,-88],[124,-73],[129,-56],[130,-38]];
function wing(far){
  const depth=far?1:-1;
  const bank=.17+.085*wind+(1-power)*(.19+.09*sin(swim))+.18*bend;
  const fore=far?'#6e254a':red,mid=far?'#b2394a':flame,edge=far?'#ff8551':gold;
  const fold=max(0,-sin(beat))*power+.42*bend;
  // Project a point at a distance along the wing and a sweep behind its leading edge.
  function at(d,x){
    const k=d/130,lag=beat-.81*k;
    const lift=mix(.024,cos(lag),power)*(1-.3*bend);
    const spread=1-.42*lift*lift-.2*bend;
    return [x+d*spread*(far?.64:-.29)+d*.102*sin(lag)*power-17*fold*sin(k*PI),
      -7-d*(lift*.83+depth*bank)+(-x)*.115-12*fold*k*(1-k)];
  }
  const root=at(0,6),elbow=at(31,-5),wrist=at(71,14);
  const joint=i=>i<6?at(i*5,-4-i):at(30+(i-6)*6.2,-9+(i-6)*3.2);
  const tips=feathers.map(([d,x],i)=>at(d,x+fold*(i-6)*1.6));
  const inside=feathers.map((_,i)=>joint(i));
  // The webs between feathers remain joined when a wing turns edge on.
  const web=tips.map(([u,v],i)=>[mix(u,inside[i][0],.31),mix(v,inside[i][1],.31)]);
  poly(far?ink:wine,...root,...elbow,...wrist,...web.reverse().flat());
  for(let i=0;i<tips.length;i++){
    const [x,y]=inside[i],[u,v]=tips[i],dx=u-x,dy=v-y;
    const len=Math.hypot(dx,dy);
    if(len<1)continue;
    const w=(i<6?8:11)*min(1,abs(dy)/len+.48);
    const a=-dy/len*w,b=dx/len*w;
    const bow=.62*cos(beat-.65)*power+depth*.16;
    const cx=x+dx*.6+a*bow,cy=y+dy*.6+b*bow;
    poly(ink,x-a,y-b,cx-a,cy-b,u,v,cx+a,cy+b,x+a,y+b);
    poly(fore,x-a*.84,y-b*.84,cx-a*.85,cy-b*.85,u-dx*.055,v-dy*.055,cx+a*.88,cy+b*.88,x+a*.83,y+b*.83);
    poly(mid,x,y,cx+a*.59,cy+b*.59,u-dx*.06,v-dy*.06,cx-a*.14,cy-b*.14);
    poly(edge,cx+a*.53,cy+b*.53,u,v,cx-a*.09,cy-b*.09);
    if(!far)line(light,1.3,cx+dx*.15+a*.24,cy+dy*.15+b*.24,u,v);
  }
  for(const [f,c] of [[.6,far?'#461941':wine],[.48,fore],[.32,far?'#302047':navy]]){
    for(let i=0;i<tips.length;i++){
      const [x,y]=inside[i],[u,v]=tips[i];
      const ex=mix(x,u,f),ey=mix(y,v,f);
      const dx=ex-x,dy=ey-y;
      const a=-dy*.22,b=dx*.22;
      poly(c,x-a,y-b,x+dx*.4-a,y+dy*.4-b,ex,ey,x+dx*.4+a,y+dy*.4+b,x+a,y+b);
      if(f===.48)line(mid,1,x+dx*.58,y+dy*.58,ex,ey);
    }
  }
  g.lineJoin='round';g.lineCap='round';
  for(const [w,c] of [[12,ink],[9,far?'#292147':navy],[5,far?wine:jade],[1.7,far?flame:ice]]){
    const k=(w-10)*.36;
    g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(root[0]-k,root[1]+k);
    g.quadraticCurveTo(elbow[0]-k,elbow[1]+k,elbow[0]-k+(wrist[0]-elbow[0])*.15,elbow[1]+k+(wrist[1]-elbow[1])*.15);
    g.lineTo(wrist[0]-k,wrist[1]+k);g.stroke();
  }
  const [x,y]=wrist;
  poly(ink,x-4,y-5,x+2,y-10,x+12,y-9,x+5,y-5,x+4,y+2,x-4,y+3);
  poly(edge,x-3,y-4,x+3,y-9,x+11,y-9,x+4,y-6,x+2,y,x-3,y+1);
}

function spine(x){
  const n=smooth((x-3)/58),tail=clamp(-x/146);
  return -22*n-bend*(.0024*x*x)+sin(swim+x*.047)*(.9+6*n+24*tail**1.53)+
    3*tail*sin(swim*1.82+x*.086)+power*3*sin(beat+.03*x)*(1-n);
}
function radius(x){
  return 2+7*smooth((x+148)/108)+7*Math.exp(-((x+2)**2)/560)+4*max(0,1-abs(x+53)/26);
}
function limb(x,front,far){
  const a=sin(beat-.6)*power+sin(swim-1)*.58;
  const y=spine(x)+(far?3:6);
  const knee=x+(front?-11:2)+a*2,ky=y+(front?11:13)-bend*6;
  const heel=x+(front?3:-20)+(far?4:0)+3*a,hy=ky+(front?5:4)+2*a;
  const toes=heel-3+2*a;
  for(const [w,c] of [[12,ink],[9,far?navy:jade],[4,far?navy:aqua]]){
    const offset=w===4?2:0;
    line(c,w,x+offset,y,knee+offset,ky);
    line(c,w*.73,knee,ky-offset,heel,hy-offset);
    line(c,w*.56,heel,hy,toes,hy+6);
  }
  poly(far?navy:jade,x+6,y-4,knee+4,ky,knee-5,ky-2,x-5,y-5);
  if(!far){
    poly(aqua,x+6,y-4,x+4,y+5,knee+3,ky,knee,ky-3);
    poly(navy,x-3,y-2,x-6,y+3,knee-5,ky,knee-1,ky-5);
    line(ice,1.3,x+6,y-4,x+4,y+4);
  }
  line(wine,4,heel-3,hy,heel+3,hy+1);
  line(gold,2,heel-3,hy,heel+3,hy+1);
  for(let j=0;j<3;j++){
    const u=toes-j*3,v=hy+4+j*1.6;
    poly(ink,u-4,v-3,u+3,v,u+3,v+4,u,v+7,u,v+3,u-5,v+1);
    poly(far?'#d3895a':light,u-3,v-1,u+2,v+1,u+2,v+4,u,v+6,u,v+2);
  }
}
function body(){
  // Tapered layers share one moving spine, including the underside and dorsal spines.
  const edge=(x,q)=>spine(x)+radius(x)*q;
  for(let i=-2;i<=2;i++){
    const n=50-abs(i)*4+2*sin(3*swim+i);
    const barbs=[];
    for(let j=0;j<=12;j++){
      const f=j/12,x=-132-n*f;
      barbs.push([x,spine(x)+i*5.5*f+3*sin(3*swim-5*f)*f]);
    }
    for(const [c,w] of [[ink,5],[i?red:flame,3.8],[gold,1.5]]){
      const pts=[],other=[];
      for(const [x,y] of barbs){
        const k=(abs(x)-132)/n;
        const a=w*(1-k*k);
        pts.push(x,y-a);other.unshift(x,y+a);
      }
      poly(c,...pts,...other);
    }
  }
  for(let x=-141;x<=49;x+=7){
    const y=edge(x,-.63),l=4+.67*radius(x);
    const tip=edge(x-11,-.63)-l-1.4*sin(swim+x);
    poly(ink,x+5,y+1,x+1,y-l*.59,x-14,tip,x-6,y+3);
    poly(red,x+3,y,x,y-l*.54,x-11,tip+2,x-5,y+1);
    poly(flame,x,y-l*.54,x-12,tip+1,x-6,y-1);
    line(gold,1.3,x-12,tip+1,x,y-l*.54);
  }
  const back=[];
  for(let x=-146;x<=66;x+=2)back.push({x,y:spine(x),r:radius(x)});
  for(const [low,high,c] of [[-1.09,1.12,ink],[-.94,.99,'#b8654f'],[-.93,.84,'#ffd585'],
        [-.93,.51,navy],[-.93,.13,'#185478'],[-.95,-.32,jade],[-.95,-.75,aqua]]){
    const pts=[];
    for(const p of back)pts.push(p.x,p.y+low*p.r);
    for(let i=back.length-1;i>=0;i--){
      const p=back[i];pts.push(p.x,p.y+high*p.r);
    }
    poly(c,...pts);
  }
  for(let x=-133;x<60;x+=6){
    const a=edge(x,.5),b=edge(x,.88);
    line('#cb7852',1,x,a,x+2,b);
    line('#ffe9a4',1,x+1,a,x+3,b);
    line('#72e0cb',1.4,x,edge(x,-.62),x+3,edge(x,-.37),x+6,edge(x+6,-.62));
    if(x>-95)poly('#25989c',x,edge(x,-.19),x+3,edge(x,.12),x+6,edge(x,-.19));
  }
}

function antler(x,y,k){
  g.save();g.translate(x,y);g.scale(k,k);
  for(const [w,c] of [[6,ink],[3.5,'#d37036'],[1.8,light]]){
    const a=(w-6)*.23;
    line(c,w,0,a,-9,-9+a,-28,-12+a,-39,-21+a);
    line(c,w*.72,-14,-10+a,-19,-19,-19,-26);
    line(c,w*.6,-27,-12+a,-35,-12+a,-45,-16);
  }
  g.restore();
}
function face(snap,open){
  g.save();g.translate(61,spine(61));g.rotate(snap);g.scale(1.13,1.2);
  antler(4,-6,.82);
  // A loose mane follows the skull with a delay.
  for(let j=0;j<6;j++){
    const y=-10+j*5,v=y+5*sin(swim*2+j*.83),x=-31-13*noise(.8*j+11+t*.97);
    poly(ink,3,y+5,-16,y-6,x+6,v-5,x-6,v-11,x,v,-14,y+6);
    poly(red,-4,y+5,-16,y-5,x+6,v-4,x-4,v-9,x+2,v-1,-12,y+5);
    poly(flame,-7,y,-17,y-4,x+5,v-3,x+2,v-1,-19,y+1);
    line(gold,1,x+1,v-5,-16,y-5);
  }
  antler(-6,-6,1.03);
  // Ear, cheek frill and jaw.
  poly(ink,-7,-7,-34,-15,-23,-2,-5,3);
  poly(aqua,-9,-6,-31,-13,-22,-5,-10,-2);
  poly(wine,-12,-5,-27,-10,-21,-5);
  poly(ink,-6,3,33,0,31,6+open*8,17,8+open*6,3,11,-6,11);
  poly(wine,4,4,29,3,28,5+open*6,15,7+open*4);
  g.save();g.translate(1,4);g.rotate(.32*open);
  poly(ink,-6,0,31,0,29,5,12,6,3,11,-5,8);
  poly('#e79b5f',-4,1,30,1,28,4,11,5,3,9,-3,6);
  poly(light,0,1,29,1,24,3,10,3,1,7,-4,5);
  poly('#fffbcb',20,1,22,-3,24,1);
  g.restore();
  poly(ink,-17,0,-12,-11,6,-15,15,-5,27,-5,31,-8,36,-4,34,3,30,6,12,4,6,2,-3,10,-14,13);
  poly(jade,-15,-1,-10,-10,6,-13,15,-4,27,-4,31,-6,35,-3,33,2,30,4,11,2,5,1,-5,9,-12,10);
  poly(aqua,-7,-10,6,-13,14,-4,27,-4,31,-6,34,-3,27,-1,14,-1,8,-4);
  poly(ice,3,-12,6,-13,15,-4,25,-4,24,-3,13,-2);
  poly(navy,-18,0,2,-3,6,2,-5,8,-15,10,-10,6,-19,6);
  poly(light,-2,8,7,1,17,1,25,3,31,2,30,4,12,3,6,2);
  poly('#fff9c8',10,3,14,3,12,7);
  poly(ink,26,0,29,-3,32,-3,30,0);
  poly(gold,23,-5,25,-10,28,-4);
  // Eye and brow.
  poly(ink,-7,-9,11,-6,8,1,1,2);
  if(t>blinkUntil){
    poly('#fff4ac',-3,-6,9,-5,7,0,2,0);
    box(ink,5,-5,2,5);box('#ffffff',6,-5);
  }
  poly(gold,-14,-15,-1,-11,12,-7,10,-4,0,-6,-8,-10);
  poly(light,-14,-15,-1,-11,10,-7,2,-8);
  poly(aqua,-17,-4,-9,-2,-3,2,-10,1,-22,-4);
  line(ice,1,-16,-4,-6,-1);
  poly(gold,-5,8,-12,17,-11,10,-20,13,-9,5);
  // Whiskers stream back in the slipstream.
  for(let j=0;j<2;j++){
    const pts=[];
    for(let i=0;i<=58;i++){
      const u=i/58;
      pts.push(26-i*1.23,1+u*(24+7*j)+sin(9*u-1.6*j-swim*2.8)*u*8-sin(PI*u*2)*1.5);
    }
    line(wine,2,...pts);line(j?gold:'#fff3a5',1.1,...pts);
  }
  g.restore();
}

function lantern(x,y,heat,tilt,paper='#c05652'){
  g.save();g.translate(round(x),round(y));g.rotate(tilt);
  if(heat>0){
    g.globalAlpha=heat;
    glow(0,0,35,'#ff633a67');glow(0,1,18,'#ff913dbb');
  }
  g.globalAlpha=1;
  const c=heat>.3?'#c3422b':'#542842';
  poly(c,-8,-7,-6,-10,6,-10,8,-7,7,5,4,9,-4,9,-7,5);
  poly(paper,-7,-7,-5,-9,5,-9,7,-7,5,5,3,8,-3,8,-5,5);
  g.globalAlpha=heat;
  poly(gradient(-10,19,['#fb5936','#ffab37','#fff6a2']),-7,-7,-5,-9,5,-9,7,-7,6,5,3,8,-3,8,-6,5);
  box('#ffdb60',-4,-5,8,10);
  box('#fff9bd',-3,0,6,7);
  g.globalAlpha=1;
  for(let j=-1;j<=1;j++)box('#a03d4940',-6,j*4-2,12,1);
  box('#ffda89',-5,-10,10,1);
  box('#732138',-4,8,8,2);box('#f28b37',-3,8,6,1);
  if(heat>.2){
    poly('#fffaca',-2,9,0,3,2,9);
    box('#ffb73e',0,10,1,2+sin(t*18+x));
    glow(0,5,14,'#ffca54bc');
  }
  g.restore();
}

// A rising current carries the paper. A lit wick gives it extra lift.
const bright=layer(70,70,()=>lantern(35,35,1,0));
const lights=Array.from({length:22},()=>({x:R(),y:rr(.06,.91),size:rr(.13,.64),phase:rr(0,30)}));
// Lights rising behind each ridge stay with that ridge when the camera moves.
function festival(x,y,id){
  const start=world+id*137;
  for(let i=0;i<20;i++){
    const k=start+i*5,age=t*(.031+.028*noise(k))+noise(k+1);
    const u=age%1,release=k+Math.floor(age)*71;
    const rise=H*u*(.43+.32*noise(release+3));
    const drift=(noise(release+2)-.5)*62+sin(4*u+i)*13;
    const a=x+drift+u*(wind*14-74+93*noise(release));
    const b=y+20-rise;
    if(a<-12||a>W+12)continue;
    const size=8+12*noise(release+1);
    g.globalAlpha=(1-smooth((u-.71)/.29))*(.83+.15*sin(t*2+i));
    g.drawImage(bright,a-size/2,b-size/2,size,size);
    box('#ffdd8a',a-1,b-1,2,2);
  }
  g.globalAlpha=1;
}

// A loose formation crosses the moon, sometimes dipping behind the temples.
const flight=[];
let nextFlight=0;
function crossing(first){
  const dir=pick([-1,1]),n=first?N.ri(2,4):N.ri(1,5);
  const x=first?.5-dir*(.13+.14*noise(world)):dir>0?-.22:1.22;
  const y=first?rr(.15,.24):pick([rr(.13,.32),rr(.46,.58)]);
  const speed=rr(.051,.092),phase=rr(0,50);
  for(let i=0;i<n;i++){
    const row=Math.ceil(i/2);
    flight.push({dir,x:x-dir*(row*.114+i*.031),y:y+row*(i%2?1:-1)*.057,
      speed,phase:phase-i*.53,beat:rr(0,6),size:rr(.62,.94)*(i?1:1.26),drift:rr(0,80)});
  }
  nextFlight=t+(first?.67:1.08)/speed+expo(3.5);
  if(!first)N.log(n>1?'A flight of dragons crosses the valley.':'A lone dragon slips past the ridge.');
}
crossing(true);
function farDragons(){
  for(const d of flight){
    // Banking away shortens the body and opens the wings across the view.
    const u=t*.48+d.phase;
    const a=2*PI*clamp(((d.x-.5)*d.dir+.26)/.52);
    const depth=(1-cos(a))*.5,radius=.104+.113*noise(d.drift);
    const x=W*(d.x+d.dir*radius*sin(a)*depth);
    if(x < -64||x>W+64)continue;
    const y=H*(d.y+.053*sin(u)+.046*(noise(d.drift+t*.3)-.5)+depth*(d.y<.36?.112:-.137))+.9*cos(d.beat);
    const size=d.size*min(W,H)/356*(1.16-depth*.64);
    const dx=1+radius*PI/.52*(cos(a)-cos(2*a));
    const heading=dx/Math.hypot(dx,1.34*sin(a)),bank=sin(u)*.14+.31*sin(a);
    const flap=.2+.8*smooth((noise(d.drift+t*.31)-.25)*3);
    const stroke=flap*cos(d.beat);
    g.save();g.translate(round(x),round(y));g.scale(size*d.dir,size);g.rotate(bank);
    const shade='#232049',lit='#fb9856';
    function sail(far){
      const spread=(far?1:-1)*(1-abs(heading));
      g.save();g.transform(heading-spread*1.36,0,0,1,0,0);
      const tip=-(far?9:-3)-stroke*19,elbow=tip*.58-4;
      const a=far?1:-6;
      poly(far?'#534575':shade,5,-1,a,elbow,a-14,tip,a-24,tip+3,a-17,tip+4,
        a-19,tip+7,a-13,tip+6,a-12,tip+9,-5,3);
      line(far?'#c16e77':lit,1.5,5,-2,a,elbow,a-14,tip,a-21,tip+2);
      if(!far)poly('#a44357',1,-2,a,elbow+1,a-14,tip+2,a-9,tip+6,-5,1);
      g.restore();
    }
    sail(true);
    oval(shade,0,0,4,4);
    g.save();g.scale(heading,1);
    const tail=sin(u*3.6)*5+16*(1-abs(heading));
    line(shade,2,-6,0,-16,2,-25,tail+3,-32,tail,-36,tail-4);
    line(lit,1,-14,0,-25,tail+2,-32,tail-1,-36,tail-5);
    poly(shade,-18,1,-4,-4,7,-3,15,-7,19,-7,24,-4,23,-2,16,-2,6,3,-5,4);
    line(shade,1.7,17,-5,11,-11,10,-15,12,-10,7,-12);
    line(lit,1.3,5,2,16,-3,22,-3);
    line(shade,2,-5,1,-9,6,-13,6);
    line(shade,2,6,0,5,5,9,5);
    box('#ffe4a0',18,-6,2,1);
    g.restore();
    sail(false);
    g.restore();
  }
}


function driftLights(){
  for(const l of lights){
    const x=l.x*W+sin(l.phase+t*.8)*6,y=l.y*H;
    g.globalAlpha=clamp((.95-l.y)*10)*clamp((l.y+.07)*10);
    if(l.size<.29){
      glow(x,y,7,'#ff6d4a7f');
      box('#fe8b52',x-1,y-1,3,3);box('#fff6b1',x,y,1,2);
    }else{
      const d=70*l.size;
      g.save();g.translate(x,y);g.rotate(.21*wind+.18*sin(t*1.5+l.phase));
      g.drawImage(bright,-d/2,-d/2,d,d);g.restore();
    }
    g.globalAlpha=1;
  }
}
function breath(x,y,u,v,age){
  const first=smooth((age-.15)/.53),last=smooth((age+.6)/.6);
  if(first>=last)return;
  const pt=f=>[mix(x,u,f),mix(y,v,f)+sin(f*PI)*(4*sin(t*14-6*f)-6-6*wind)];
  const [tx,ty]=pt(last);
  for(let i=0;i<14;i++){
    const f=(t*1.37+i*.67)%1;
    if(f<=first+.09||f>=last)continue;
    const [a,b]=pt(f),[c,d]=pt(f-.09);
    const h=(i%2?-1:1)*(4+10*f);
    poly(i%2?flame:red,a,b,c,d+h*1.3,c+3,d+h*.34,c,d);
  }
  glow(tx,ty,34,'#fc662493');
  for(const [radius,c] of [[1,'#e53532'],[.72,'#ff7424'],[.48,'#ffce3a'],[.21,'#fffbd7']]){
    const p=[],q=[];
    for(let i=0;i<=32;i++){
      const f=mix(first,last,i/32),[a,b]=pt(f);
      const w=radius*(1.5+f*(6+7*noise(t*18-f*11)))*(.6+.4*sin(PI*i/32));
      p.push(a,b-w);q.unshift(a,b+w);
    }
    poly(c,...p,...q);
    oval(c,tx,ty,8*radius*last);
  }
  for(let i=0;i<30;i++){
    const f=(i*.381+t*1.8)%1;
    if(f<first||f>last)continue;
    const [a,b]=pt(f);
    box(i%2?gold:light,a,b+sin(i*45)*f*18,1+i%4,1);
  }
}

let travel=0,swim=rr(-.8,.8),beat=rr(.08,.53),power=1;
let blinkUntil=-1,glideUntil=0,nextGlide=rr(2,6),nextStar=expo(6),nextBlink=expo(3);
const counts={lit:0,glides:0,stars:0,shared:0,turns:0},stars=[],lamps=[];
let lamp=null,nextGroup=rr(4,9),wind=0,draft=0;
function launch(first=false){
  const n=pick([1,1,2,2,N.ri(3,5)]);
  const speed=rr(32,49),height=rr(-44,49),gap=rr(.39,2.3);
  for(let i=0;i<n;i++){
    const warm=i>0?R()<(gap<1.1?.14:.35):!first&&R()<.16;
    const x=first?rr(226,251)+i*gap*speed:349;
    const vx=speed+rr(-3,3),vy=warm?-rr(21,36):-rr(8,16);
    const y=height+(i?rr(-75,gap<1.1?2:67):0)-(x-155)*vy/vx;
    lamps.push({x,y,vx,vy,wait:first?0:i*gap,size:rr(.73,1.22),phase:rr(0,20),
      rise:rr(41,84),reach:rr(141,174),lit:warm?-10:null,tilt:0,when:null});
  }
}
launch(true);
function lightLamp(l,shared){
  l.lit=t;counts.lit++;
  if(shared){
    counts.shared++;
    N.log('A stray spark catches the next wick.');
  }else N.log('A spark catches. The lantern lifts.');
}
// The extra distance on tall and wide screens is outside the dragon's reach.
function edge(v,span,limit){
  return v+Math.sign(v)*smooth((abs(v)-limit*.54)/(.46*limit))*max(0,span+49-limit);
}
function moveLamps(dt){
  wind=(noise(world+t*.34)-.5)*1.7+.36*(noise(t*1.4)-.5);
  draft=noise(t*.18+77)-.45;
  if(t>=nextGroup){launch();nextGroup=t+3.9+expo(5.8);}
  if(lamp&&t-lamp.when>2.05*lamp.pace)lamp=null;
  for(let i=lamps.length-1;i>=0;i--){
    const l=lamps[i];
    if(l.wait>0){l.wait-=dt;continue;}
    const wobble=sin(l.phase+t*1.7);
    const wash=power*max(0,sin(beat-.66))*clamp(1-Math.hypot(l.x-5,l.y-23)/129);
    const speed=l.vx-12*wind+3*wobble+23*wash;
    l.x-=speed*dt;
    l.tilt+=(.32*wind+.18*wobble-.52*wash-l.tilt)*dt*3;
    if(l.lit===null){
      // Commit to just one reachable wick. The others keep drifting.
      const eta=(l.x-l.reach)/speed;
      if(!orbit&&!lamp&&!l.ember&&eta>=1.22&&eta<1.94&&abs(l.y+l.vy*eta)<83){
        l.when=t+eta;l.pace=rr(.68,1.18);lamp=l;
      }
      if(l===lamp&&t>=l.when)lightLamp(l,false);
      if(l.ember){
        if(t>=l.ember.arrival){lightLamp(l,true);l.ember=null;}
      }else if(!l.when)for(const hot of lamps){
        if(hot.lit===null||t-hot.lit>1.45||t-hot.lit<.12)continue;
        const dx=l.x-hot.x,dy=hot.y-l.y;
        if(dy>18&&dy<70&&abs(dx-28*wind)<37){
          l.ember={x:hot.x,y:hot.y,arrival:t+.32};
          break;
        }
      }
    }
    if(l.lit!==null)l.vy+=(-l.rise-l.vy)*dt*(l.lit<0?.13:2.2);
    const rise=max(3,-l.vy+8*draft-4*wobble-8*wash);
    l.y-=rise*dt;
    if(N.DEBUG)console.assert(rise>0,'A lantern must keep rising');
    if(l!==lamp&&(l.x < -344||abs(l.y)>287&&l.x<165))lamps.splice(i,1);
  }
  if(N.DEBUG)console.assert(!lamp||lamps.includes(lamp),'Lost the lantern in reach');
}
function paintLamps(front){
  for(const l of lamps){
    if(l.wait>0||front!==(l.size>1.05))continue;
    const x=edge(l.x,.52*W/S,340),y=edge(l.y,.505*H/S,280);
    const heat=l.lit===null?0:smooth((t-l.lit)/.23);
    g.save();g.translate(x,y);g.scale(l.size,l.size);
    lantern(0,0,heat,l.tilt,l.phase<6?'#a96480':l.phase<12?'#df7852':'#c05652');
    if(l.size>.91){
      const dx=wind*4-l.tilt*11+sin(t*3+l.phase)*2;
      line(wine,1,-4,9,-4+dx,15,-6+dx+sin(t*6+l.phase)*2,21);
      box(gold,-5+dx,14,2,2);
    }
    g.restore();
    if(l.ember){
      const f=1-(l.ember.arrival-t)/.32;
      const u=mix(edge(l.ember.x,.52*W/S,340),x,f)+8*wind*sin(f*PI);
      const v=mix(edge(l.ember.y,.505*H/S,280),y+9*l.size,f);
      glow(u,v,13,'#ff9216e2');box(light,u-1,v-1,3,3);
    }
    if(heat&&t-l.lit<1.6){
      for(let i=0;i<36;i++){
        const f=(t-l.lit)/(.5+noise(i)*1.1);
        if(f>=1)continue;
        const a=i*2.4,s=(12+27*noise(i+20))*f;
        box(i%2?light:gold,x+cos(a)*s+wind*f*20,y+7+sin(a)*s-24*f,2-f,2-f);
      }
    }
  }
}
function pose(){
  const age=lamp?(t-lamp.when)/lamp.pace:-3;
  const look=smooth((age+1.03)/.67)*(1-smooth((age-.54)/1.50));
  const scale=.77+.26*noise(t*.23+world)-look*.09;
  const x=24+41*(noise(t*.32+world)-.5)+10*sin(swim*.6)-look*13;
  const level=-draft*29+(noise(t*.315+world+6)-.5)*43+sin(swim*.88)*7+power*4*cos(beat-.41);
  const y=mix(level,lamp?lamp.y*.59-4:level,look*.86);
  const pitch=.07*cos(swim*.88)-.06*(1-power)+.045*power*sin(beat);
  if(!orbit)return {age,look,scale,x,y,pitch};
  // Fly a vertical circle, receding on the climb and swooping back past the camera.
  const a=orbit.angle,up=(1-cos(a))*.5;
  const tangent=Math.atan2(-orbit.ry*sin(a),orbit.rx*cos(a));
  return {age,look,scale:mix(scale,mix(.64,orbit.far,up),bend),
    x:mix(x,orbit.rx*sin(a)+9,bend),y:mix(y,orbit.ry*cos(a)-5,bend),
    pitch:mix(pitch,tangent,bend)};
}
let orbit,nextOrbit=rr(3.4,6.7),bend=0;
const sparks=[],ribbon=[];
function circle(){
  if(!orbit&&!lamp&&t>=nextOrbit){
    orbit={start:t,duration:rr(4.8,6.95),rx:rr(88,116),ry:rr(58,81),far:rr(.3,.44)};
    N.log('The dragon climbs in a circle and dives back towards the valley.');
    counts.turns++;
  }
  if(!orbit)return;
  const u=(t-orbit.start)/orbit.duration;
  bend=smooth(u/.15)*smooth((1-u)/.15);
  orbit.angle=u*(2*PI+.5)-.25;
  if(u>=1){orbit=null;nextOrbit=t+8+expo(9);}
}
let nextSpark=0;
function trail(){
  while(ribbon.length&&ribbon[0].t<t-1.36)ribbon.shift();
  if(!orbit&&t<nextSpark)return;
  const {x,y,scale,pitch}=pose();
  const tail=spine(-172);
  const u=x-scale*(172*cos(pitch)+tail*sin(pitch));
  const v=y+scale*(tail*cos(pitch)-172*sin(pitch));
  if(orbit)ribbon.push({x:u,y:v,t,bend});
  if(t<nextSpark)return;
  sparks.push({t,x:u,y:v,drift:rr(-20,20),speed:rr(54,105),life:rr(.33,1.25)});
  nextSpark=t+.01+expo(.034);
  while(sparks[0].t<t-1.25)sparks.shift();
}
function update(dt){
  t+=dt;
  if(t>nextBlink){blinkUntil=t+rr(.08,.18);nextBlink=blinkUntil+1+expo(3.6);}
  if(t>=nextGlide){
    glideUntil=t+rr(1.3,3.9);nextGlide=glideUntil+2.8+expo(5);
    counts.glides++;N.log('The wings open wide to ride a warm current.');
  }
  if(t>=nextStar){
    stars.push({age:0,x:rr(.54,1),y:rr(.02,.25),v:rr(105,182),slope:rr(.22,.52),life:rr(.64,1.6)});
    nextStar=t+.3+expo(12);counts.stars++;N.log('A shooting star crosses the ridge.');
  }
  for(let i=stars.length-1;i>=0;i--){
    const p=stars[i];p.age+=dt;if(p.age>=p.life)stars.splice(i,1);
  }
  if(t>=nextFlight)crossing(false);
  for(let i=flight.length-1;i>=0;i--){
    const d=flight[i];
    d.x+=d.dir*dt*d.speed*(1+.17*(noise(d.drift+t*.4)-.5));
    d.beat+=dt*(4.4+noise(d.drift+t*.9)*2.4);
    if((d.x-.5)*d.dir>.72)flight.splice(i,1);
  }
  if(N.DEBUG)console.assert(flight.every(d=>Number.isFinite(d.x+d.beat)),'Invalid flight path');
  circle();
  moveLamps(dt);
  for(const l of lights){
    l.x-=dt*(.081-.046*wind)*l.size;l.y-=dt*(.063+.04*draft)*l.size;
    if(l.x<-.07||l.y<-.08){
      if(R()<.48){l.x=1.08;l.y=rr(.36,.93);}
      else{l.x=R();l.y=.94;}
      l.size=rr(.13,.64);l.phase=rr(0,30);
    }
  }
  power+=((t<glideUntil?0:1)-power)*dt*3.6;
  beat+=dt*(3.6+1.75*noise(t*.61+world))*(1+.12*power-.15*draft);
  swim+=dt*(1.57+.8*noise(t*.39));
  travel+=dt*(.8+noise(t*.13)*.4+(1-power)*.19);
  trail();
  N.stats(counts);
}

function draw(){
  const {age,look,scale,x,y,pitch}=pose();
  const open=smooth((age+.89)/.35)*(1-smooth((age-.13)/.36));
  const lx=lamp?edge(lamp.x,.52*W/S,340)-9*lamp.size*sin(lamp.tilt):0;
  const ly=lamp?edge(lamp.y,.505*H/S,280)+9*lamp.size*cos(lamp.tilt):0;
  const hx=x+scale*(61*cos(pitch)-spine(61)*sin(pitch));
  const hy=y+scale*(61*sin(pitch)+spine(61)*cos(pitch));
  const tilt=mix(pitch*bend+.07*sin(swim)-.18*bend,min(.74,max(-.68,Math.atan2(ly-hy,max(18,lx-hx)))),look);
  const mx=hx+scale*(33*cos(tilt)-10*sin(tilt));
  const my=hy+scale*(33*sin(tilt)+10*cos(tilt));
  landscape(-y*.28);
  driftLights();
  g.save();g.translate(W*.48,H*.505);g.scale(S,S);
  for(let i=1;i<ribbon.length;i++){
    const a=ribbon[i-1],b=ribbon[i],age=t-b.t;
    const heat=b.bend*(1-age/1.36);
    g.globalAlpha=heat;
    line('#ff914868',5*heat+.1,a.x,a.y,b.x,b.y);
    line(light,1.6*heat+.1,a.x,a.y,b.x,b.y);
  }
  for(const p of sparks){
    const dt=t-p.t,f=dt/p.life;
    if(f>=1)continue;
    const u=p.x-(p.speed-17*wind)*dt,v=p.y+dt*(p.drift+dt*19-18*draft);
    g.globalAlpha=1-f;
    box(f<.24?light:gold,u,v,3-2*f,1);
    if(f<.46)glow(u,v,5,'#ff5818a3');
  }
  g.globalAlpha=1;
  paintLamps(false);
  g.save();g.translate(x,y);g.scale(scale,scale);g.rotate(pitch);
  wing(true);
  limb(-44,false,true);limb(19,true,true);
  body();
  limb(-56,false,false);limb(4,true,false);
  wing(false);
  face(tilt-pitch,open);
  g.restore();
  paintLamps(true);
  if(lamp)breath(mx,my,lx,ly,age);
  if(open)glow(mx-6,my,36,'#ff7f335e');
  g.restore();
}

layout();
addEventListener('resize',()=>{layout();draw();});
if(N.DEBUG)window.LF={draw,state:()=>({t,beat,power,lamp,lamps,wind,draft,flight,orbit,pose:pose(),counts,sparks:sparks.length,peaks:peaks[0].size+peaks[1].size})};
N.log('Above the clouds, the lanterns are rising.');
// Carry partial ticks across frames so display speed cannot reorder encounters.
let ticks=0;
function advance(dt){
  ticks+=dt*60;
  while(ticks>=1-1e-8){ticks--;update(1/60);}
}
N.run({update:advance,draw});
})();
