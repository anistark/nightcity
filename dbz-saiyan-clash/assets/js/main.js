/* DBZ Saiyan Clash */
(()=>{
'use strict';
const N=NightCity,{rr,ri,expo,pick,chance,noise}=N;
const {min,max,abs,round,PI,sin,cos,sqrt,atan2,hypot}=Math,TAU=2*PI;
const canvas=document.querySelector('#scene');
let g=canvas.getContext('2d',{alpha:false});
let W,H,S,sky,stars,groundScale,t=0;
const mix=(a,b,u)=>a+(b-a)*u;
const clip=a=>max(0,min(1,a));
const smooth=u=>clip(u)**2*(3-2*clip(u));
const phase=(t,a,b)=>smooth((t-a)/(b-a));
const pulse=(t,a,b,c,d)=>phase(t,a,b)*(1-phase(t,c,d));
const ink='#0b0821',gold='#ffcb76',white='#fff7db';
function place(x,y,angle=0,w=1,h=w){
  g.save();g.translate(x,y);g.rotate(angle);g.scale(w,h);
}
function oval(c,x,y,w,h=w,a=0){
  g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,a,0,TAU);g.fill();
}
function box(c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h);}
function trace(p){
  g.beginPath();g.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
}
function line(c,w,...p){
  trace(p);g.lineWidth=w;g.strokeStyle=c;g.stroke();
}
function poly(c,...p){trace(p);g.closePath();g.fillStyle=c;g.fill();}
function shape(c,...p){
  poly(c,...p);g.strokeStyle=ink;g.lineWidth=1.75;g.stroke();
}
function ramp(y,h,...cs){
  const fill=g.createLinearGradient(0,y,0,y+h);
  cs.forEach((c,i)=>fill.addColorStop(i/(cs.length-1),c));
  return fill;
}
// Reuse soft lights across frames. A rotating gradient is costly in software Canvas.
const halos=new Map();
function glow(x,y,r,c,a=1){
  const alpha=g.globalAlpha;
  g.globalAlpha*=a;
  if(g.canvas===canvas){
    if(!halos.has(c)){
      const lamp=document.createElement('canvas');
      lamp.width=lamp.height=192;
      lamp.addEventListener('contextlost',()=>halos.delete(c));
      const ctx=lamp.getContext('2d'),f=light(ctx,96,96,96,c);
      ctx.fillStyle=f;ctx.fillRect(0,0,192,192);
      halos.set(c,lamp);
    }
    g.drawImage(halos.get(c),x-r,y-r,r*2,r*2);
  }else box(light(g,x,y,r,c),x-r,y-r,r*2,r*2);
  g.globalAlpha=alpha;
}
function light(ctx,x,y,r,c){
  const f=ctx.createRadialGradient(x,y,0,x,y,r);
  f.addColorStop(0,c+'ff');f.addColorStop(.38,c+'63');f.addColorStop(1,c+'00');
  return f;
}
const breeze=pick([-1,1]),horizon=rr(.68,.75);
const dusk=pick(['#ff9d74','#ffbc81','#f78387']);
const strata=[
  ['#995f87','#cf8585','#976385','#ffac8b'],
  ['#563b70','#bd6c6c','#774570','#ffac6c'],
  ['#271c46','#b85148','#6f344e','#ff9c5b']
];
// Stack ledges around a wandering centre line. Each layer has a sunward face and an undercut.
function mesa(r,x,y,w,h,row){
  const [dark,face,shade,rim]=strata[row];
  const n=3+Math.floor(r()*5),slant=(r()-.5)*.62;
  const flip=x<W*.5?1:-1;
  place(x,y,0,w*flip,h);
  let a=0,b=.56+r()*.39,v=0;
  for(let i=1;i<=n;i++){
    const u=i/n,c=u*slant+(r()-.5)*.22,d=.45+r()*.48+u*.44;
    const z=i===n?1:u+(r()-.5)*.56/n,k=(z-v);
    poly(dark,a-b,v,a+b,v,c+d,z+.02,c-d,z+.02);
    poly(shade,a-b*.43,v,a+b,v,c+d,z,c-d*.2,z,c-d*.46,z-k*.22);
    poly(face,a+b*.33,v,a+b,v,c+d,z-k*.13,c+d*.79,z,c+d*.31,z-k*.39,c+d*.06,z-k*.73);
    poly(dark,c-d,z-k*.29,c+d*.26,z-k*.09,c+d*.86,z-k*.26,c+d,z,c-d,z+k*.13);
    poly(rim,a-b,v,a+b*.21,v-k*.14,a+b,v,a+b*.85,v+k*.17,a-b*.34,v+k*.055);
    for(let j=0;j<9;j++){
      const f=.23+r()*.62,o=mix(a,c,f),l=mix(b,d,f),s=o+l*(r()*1.4-.52),q=v+k*f;
      poly(j%3?dark+'5c':rim+'6b',s,q,s-l*r()*.57,q-k*.07,s-l*.06,q+k*r()*.168);
    }
    a=c;b=d;v=z;
  }
  g.restore();
}
function landscape(){
  const r=N.sfc32(...N.cyrb128(N.seed+'/canyon'));
  const layer=document.createElement('canvas');
  layer.width=canvas.width;layer.height=canvas.height;
  layer.addEventListener('contextlost',restore);
  const prev=g;
  g=layer.getContext('2d',{alpha:false});g.scale(S,S);
  const y=H*horizon;
  box(ramp(0,y,'#080c36','#182976','#385798','#be7691',dusk),0,0,W,H);
  glow(W*.54,y,370,'#ffb174',.76);
  for(let i=0;i<450;i++){
    const u=r()*W,v=r()*y*.78;
    box(i%3?'#f2dbfa8e':'#87deff7e',u,v,1.1,1.1);
  }
  stars=Array.from({length:18},()=>({x:r()*W,y:r()*y*.58,a:r()*TAU}));
  for(let j=0;j<27;j++){
    const x=r()*W,v=y*(.08+r()*.86),sz=.27+r();
    place(x,v,0,sz);
    const c=v>y*.54?'#734579':'#252864';
    for(let i=-4;i<=4;i++){
      const u=i*28,l=(5-abs(i))*(1+r()*4);
      oval(c+'7a',u,-l*.73,28+r()*32,l+.8);
    }
    poly('#ffb1a496',-172,1,10,-1,180,2,-17,4);
    g.restore();
  }
  for(let j=0;j<2;j++){
    const z=y+H*j*.043;
    for(let x=-35;x<W+55;x+=25+r()*80){
      const h=16+r()**2*(j?H*.2:H*.31);
      mesa(r,x,z-h,18+r()*41,h+4,j);
    }
    box(strata[j][0],0,z,W,H-z);
    box(ramp(z-H*.17,H*.19,'#ffb17c00','#ff997571'),0,z-H*.17,W,H*.19);
  }
  for(const side of [-1,1]){
    for(let j=0;j<3;j++){
      const x=W*(.5+side*(.31+.091*j+.025*r())),v=H*(.43+.18*r()-.135*j);
      mesa(r,x,v,38+48*r(),H*.87-v,2);
    }
  }
  const floor=H*.765;
  box(ramp(floor,H-floor,'#ed986b','#ac5655','#653450','#311e39'),0,floor,W,H-floor);
  for(let i=0;i<850;i++){
    const u=r(),x=r()*W,v=floor+u*(H-floor),w=(7+r()*59)*(.4+u),h=(1+u*6)*r();
    poly(i%3?'#461f423d':'#ffc47c59',x,v,x+w,v-h,x+w*1.43,v,x+w*.4,v+h*.36);
  }
  for(let j=0;j<18;j++){
    let x=r()*W,v=floor+r()*H*.105;
    for(let i=0;i<6;i++){
      const a=x+(x-W*.5)*.11+(r()-.5)*73,b=v+r()*15;
      line('#58223f',1+i*.29,x,v,a,b);x=a;v=b;
    }
  }
  for(let j=0;j<78;j++){
    const u=r(),x=W*r(),v=floor+u*(H-floor),w=(2+24*r()**3)*(.36+u),h=w*(.35+.77*r());
    oval('#3715358c',x-w*.5,v,w*1.94,h*.25);
    poly('#301939',x-w,v,x-w*.42,v-h,x+w*.4,v-h*.85,x+w,v,x,v+h*.24);
    poly('#854055',x-w*.42,v-h,x+w*.4,v-h*.85,x+w,v,x,v+h*.24,x+w*.3,v-h*.48);
    poly('#f0926b',x-w*.42,v-h,x+w*.4,v-h*.85,x+w*.88,v-h*.28,x,v-h*.71);
  }
  for(let i=0;i<28;i++){
    const x=W*r(),h=H*(.01+.05*r())*(.6+abs(x/W-.5)),w=h*(.75+2*r());
    poly('#1c142f',x-w,H,x-w*.24,H-h,x+w*.51,H-h*.6,x+w,H);
    poly('#69354e',x-w,H,x-w*.24,H-h,x+w*.51,H-h*.6,x-w*.23,H-h*.72);
  }
  g=prev;return layer;
}
function restore(){
  if(!sky)return;
  sky=null;requestAnimationFrame(draw);
}
let budget=N.LOWQ?280000:850000;
function layout(){
  const q=min(innerWidth<800?1.5:1,sqrt(budget/max(1,innerWidth*innerHeight)));
  canvas.width=max(1,round(innerWidth*q));canvas.height=max(1,round(innerHeight*q));
  S=min(canvas.width/820,canvas.height/558);
  W=canvas.width/S;H=canvas.height/S;
  groundScale=min(H/558,W/760);
  sky=landscape();
}

// The two fighters share a tilted axis. All contact distances are in its local coordinates.
const palettes=[
  {name:'Goku',beam:'Kamehameha',prince:false,mid:'#1178ed',hot:'#4cdcfe',light:'#e2fcff'},
  {name:'Vegeta',beam:'Galick Gun',prince:true,mid:'#773ffa',hot:'#c891ff',light:'#f6ebff'}
];
if(chance(.5))palettes.reverse();
const hero=palettes.findIndex(p=>!p.prince);
let nextKai=rr(1.8,3.7),boost,volley=0;
const counts={beans:0,steals:0,kaiokens:0,forms:0,strikes:0,blocks:0,dodges:0,clashes:0};
const sparks=[],meteors=[],trail=[],debris=[];
const condition=palettes.map(()=>({hurt:0,hits:0}));
let nextBean=15;
function damage(f,force){
  const c=condition[f.i];
  c.hurt=clip(c.hurt+force);
  c.hits=min(14,c.hits+1);
  if(c.hits===14&&!c.broken&&force>=.24&&chance(.43)){
    c.broken=true;
    N.log(f.p.prince?'Vegeta’s chest armor shatters.':'The last of Goku’s shirt tears away.');
    const colors=f.p.prince?['#f6f5ff','#e9a836','#2043af']:['#ff8512','#d3470d','#133767'];
    for(let i=0;i<15;i++){
      sparks.push({...world(f,0,-23),birth:t,vx:rr(-357,357),vy:rr(-294,48),
        life:rr(.4,1),c:pick(colors),size:rr(4,10),spin:rr(-14,14)});
    }
  }
}
function rubble(x,force){
  for(let i=0;i<16*force;i++){
    const side=pick([-1,1]);
    debris.push({x,birth:t,speed:side*rr(32,255)*force,lift:rr(70,350)*force,
      size:rr(2,8),spin:rr(-11,11),dust:chance(.45)});
  }
}
let nextMoon=rr(7,12),move,orientation=1,remaining=0,wind=0,nextBeam=rr(4,8),nextBolt=rr(1.4,3.8),nextStar=expo(6),nextGust=expo(4),gust=0;
const hold={x:0,y:0,gap:rr(145,211),tilt:rr(-.28,.28)};
function next(){
  const first=!move;
  const from=first?hold:move.to;
  if(move?.swap)orientation*=-1;
  if(move?.slam){
    const victim=1-move.who;
    move={kind:'fall',start:t,duration:.73,who:victim,from,to:{...from,y:26,tilt:0},impact:.38,arc:0,side:1};
    return;
  }
  let who=first?ri(0,1):chance(move.block?.82:.51)?1-move.who:move.who;
  let kind,quick=false;
  const boosted=boost?.left>0;
  if(boosted){
    who=move.block&&chance(.6)?1-move.who:hero;
    quick=--boost.left>0;
    kind=quick?pick(['punch','uppercut','kick','hammer']):boost.finish;
    if(kind===move.kind)kind=kind==='kick'?'uppercut':'kick';
  }else if(remaining){
    quick=--remaining>0;
    // A clean hit gives the attacker another opening, a parry can reverse the rush.
    who=chance(move.block||move.dodge?.74:.22)?1-move.who:move.who;
    kind=quick?pick(['punch','kick','uppercut','hammer']):pick(['heel','hammer','uppercut']);
    if(kind===move.kind)kind=kind==='punch'?'kick':'punch';
  }else if(volley){
    who=1-hero;kind='bolt';volley--;
  }else if(t>=nextBean&&condition[hero].hurt>=.48){
    const steal=condition[1-hero].hurt>.15&&chance(.31);
    move={kind:'senzu',start:t,duration:steal?4.5:3.18,who:hero,steal,from,
      to:{x:0,y:30,gap:177,tilt:0},impact:.5,arc:0,side:1,loft:rr(141,196)};
    nextBean=t+move.duration+17+expo(13);
    N.log('Krillin rushes in with a Senzu bean.');
    return;
  }else if(t>=nextMoon){beginMoon(from);return;}
  else if(t>=nextKai){
    const duration=rr(1.04,1.36);
    boost={start:t+duration*.36,left:ri(5,9),finish:pick(['beam','heel','hammer','beam'])};
    nextKai=t+13+expo(11);
    move={kind:'kaioken',who:hero,from,to:{x:0,y:51,gap:rr(145,190),tilt:0},
      start:t,duration,impact:.5,arc:0,side:1,force:1};
    N.log('Goku plants his feet and draws a breath.');
    return;
  }else if(t>=nextBeam)kind='beam';
  else if(t>=nextBolt){
    kind='bolt';nextBolt=t+4.3+expo(5);
    if(who!==hero&&chance(.72)){
      volley=ri(1,3);
      N.log('Vegeta opens a volley.');
    }
  }
  else if(move?.swing&&chance(.67))kind='circle';
  else{
    remaining=ri(2,6);
    quick=true;
    kind=pick(['punch','uppercut','kick','heel','hammer']);
  }
  const beam=kind==='beam';
  if(beam){
    nextBeam=t+8+expo(8);
    if(chance(.52)){
      who=boosted?hero:ri(0,1);
      N.log(palettes[who].name+' charges '+palettes[who].beam+'.');
    }else{
      kind='clash';
      N.log('Kamehameha meets Galick Gun.');
    }
  }
  const shot=kind==='bolt'||beam,swing=!shot&&kind!=='circle';
  const kick=kind==='kick'||kind==='heel';
  const defend=swing||kind==='bolt';
  const block=defend&&chance(.53-.17*condition[1-who].hurt);
  const dodge=kind==='beam'||(defend&&!block&&chance(.31));
  const reach=(kick?107:92)+(block?52:21);
  const powered=boosted&&(who===hero||kind==='clash');
  const swap=kind==='circle'&&chance(.84);
  const vanish=swap&&chance(.68);
  const launch=swing&&from.gap>125;
  let duration;
  if(kind==='circle')duration=vanish?.34:rr(.55,.85);
  else if(beam)duration=rr(2.06,2.38);
  else if(shot)duration=move?.kind==='bolt'?rr(.29,.43):rr(.55,.82);
  else if(launch)duration=rr(.37,.47);
  else if(quick)duration=powered?rr(.18,.23):rr(.22,.32);
  else duration=rr(.4,.56);
  if(boosted&&!boost.left)boost.end=t+duration;
  const to={x:rr(-48,48),y:rr(-65,71),gap:rr(154,211),tilt:rr(-.42,.42)};
  if(quick){
    const push=(who?-1:1)*orientation;
    to.x=max(-125,min(125,from.x+push*rr(17,51)));
    to.y=from.y*.75+(kind==='uppercut'?-41:kind==='hammer'?42:rr(-20,20));
    to.gap=rr(78,94);
    to.tilt=from.tilt*.7+rr(-.13,.13);
  }else if(swing&&!dodge&&!block){
    if(kind==='uppercut')to.y=-91;
    if(kind==='hammer')to.y=89;
  }
  const deflect=kind==='bolt'&&block&&chance(.64);
  move={kind,beam,from,to,swap,vanish,quick,launch,deflect,who,block,dodge,kick,shot,swing,duration,reach,start:t,hit:false,side:pick([-1,1]),
    impact:shot?rr(.54,.61):launch?.58:rr(.4,.51),force:rr(.76,1.21)*(quick?.61:powered?1.28:1),
    arc:quick?rr(-.09,.09):rr(-.4,.4),shift:powered&&kind==='clash'?(hero?-1:1)*orientation*rr(-.1,.34):rr(-.26,.26)};
}
function pose(){
  const m=move,u=clip((t-m.start)/m.duration),hit=m.impact,d=u-hit;
  // Lock the firing line before the defender moves. Only the dodge leaves it.
  const solo=m.kind==='beam',lock=solo?pulse(d,-.35,-.17,.23,.38):0;
  const frame=mix(u,hit,lock),clock=mix(t,m.start+hit*m.duration,lock);
  const at=key=>mix(m.from[key],m.to[key],smooth(frame));
  const arc=sin(PI*frame)**2,bank=at('tilt')+m.arc*arc;
  const x=at('x')+15*sin(clock*1.41),y=at('y')+10*cos(clock*1.27);
  const windup=pulse(u,0,hit*.45,hit*.49,hit*.92);
  const upper=m.kind==='uppercut',hammer=m.kind==='hammer';
  const punch=pulse(d,-.26,0,.095,.39),shoot=pulse(d,-.33,-.19,solo?.23:.15,.35);
  const clash=m.kind==='clash',charge=m.shot?pulse(d,-hit,-.27,-.18,.17):0;
  const block=m.block?pulse(d,-.24,-.022,.09,.29):0;
  const recoil=pulse(d,0,.13,.13,.39);
  const lunge=m.swing?pulse(d,-hit*.65,0,.095,.42):0;
  const duck=solo?pulse(d,-.15,-.025,.21,.38):m.dodge?pulse(d,-.21,.004,.036,.37):0;
  const angle=bank*(upper||hammer?1-.58*arc:1)+sin(clock*.77)*.053+(clash?(palettes[0].prince?1:-1)*orientation*arc*.32:0);
  const base=at('gap'),gap=m.shot?mix(base,211,arc):m.swing?mix(base+windup*(m.quick?6:26),m.reach/2,lunge):base;
  const offset=clash?0:(base-gap)*(m.who?1:-1)*orientation*.72;
  const orbit=m.swap?PI*phase(u,m.vanish?.34:0,m.vanish?.66:1):0;
  const pressure=clash?phase(d,0,.19)*m.shift+.13*m.side*sin(12*PI*d)*pulse(d,0,.05,.12,.19):0;
  const fighters=palettes.map((p,i)=>{
    const a=i===m.who||clash,side=(i?-1:1)*orientation;
    const dir=cos(orbit)<0?-side:side;
    const thrust=a?m.shot?shoot:m.swing?punch:0:0;
    const guard=!a&&m.kind!=='circle'?block:0;
    const flinch=(m.swing||m.shot)&&(!a&&!m.dodge||clash)?recoil*m.force:0;
    const pass=!a?duck*m.side*(m.quick?.62:1):0;
    const spring=a&&m.swing?windup*(m.quick&&!m.launch?.56:1):0;
    const back=(m.quick?16:m.block?20:58)*flinch*(1-dir*pressure*3);
    const px=offset-side*gap*cos(orbit)-dir*(back+duck*(!a&&m.swing?81:0));
    const lift=upper?1:hammer?-1:0;
    const py=pass*(solo?216:124)+(m.kick?-32*spring:0)+side*m.side*144*sin(orbit)
      +lift*(86*spring-69*flinch-42*thrust*phase(d,0,.15));
    const kick=m.kick?thrust:0,arm=thrust-kick;
    const power=a?charge:0;
    const dash=m.launch&&a?pulse(d,-.42,-.25,-.17,0):0;
    const tilt=dash*.82+(m.kind==='heel'?-.79:-.48)*kick+spring*(upper?.39:-.23)
      -flinch*.43-pass*.26+arm*(hammer?.26:upper?-.17:.22);
    const drift=2*t+2.3*i;
    // Resolve an aimed strike in the torso frame so leaning does not move contact.
    const target=upper?-48-phase(d,0,.16)*36:hammer?-38+phase(d,0,.16)*48:-29;
    const fist={x:mix(19-42*spring-23*power+9*cos(drift),92*cos(tilt)+target*sin(tilt),arm)+26*guard,
      y:mix(-8+17*power+6*sin(drift)-(p.prince?10:0)+(hammer?-80:22)*spring,
        target*cos(tilt)-92*sin(tilt),arm)-24*guard};
    // Plant the heel in the opponent's frame while the torso leans back.
    const targetY=m.kind==='heel'?-51:-27;
    const foot={x:mix(22+15*sin(drift)-42*arm-55*dash,107*cos(tilt)+targetY*sin(tilt),kick),
      y:mix(104+11*cos(drift)-25*spring,-107*sin(tilt)+targetY*cos(tilt),kick)};
    if(solo&&!a){
      foot.x-=54*duck;
      foot.y-=39*duck;
      fist.y-=27*duck;
    }
    if(m.beam&&a&&p.prince){
      const gather=charge*(1-arm);
      fist.y-=52*gather;fist.x-=51*gather;
    }
    const speed=clip((a?lunge*1.4:0)+spring*.3+abs(pass)+flinch+sin(orbit));
    return {p,i,dir,tilt,kick,arm,speed,fist,foot,spring,guard,flinch,power,...condition[i],
      x:x+px*cos(angle)-py*sin(angle),y:y+px*sin(angle)+py*cos(angle),angle};
  });
  if(N.DEBUG&&m.swap)console.assert(hypot(fighters[0].x-fighters[1].x,fighters[0].y-fighters[1].y)>180,'Crossing too close');
  const z={fighters,x,y,angle,u,d,clash,pressure};
  if(solo&&d>-.14&&d<.32){
    const a=fighters[m.who],b=fighters[1-m.who],origin=hand(a);
    const dx=a.dir*cos(angle),dy=a.dir*sin(angle);
    const travel=(2*gap-92)/.14;
    const along=dist=>({x:origin.x+dist*dx,y:origin.y+dist*dy});
    z.beam={start:along(max(0,d-.065)*travel),tip:along((d+.14)*travel)};
    if(N.DEBUG&&d>=-.025&&d<=.21){
      const clearance=abs((b.x-origin.x)*dy-(b.y-origin.y)*dx);
      console.assert(clearance>180,'Beam too close to defender');
    }
  }
  const k=fighters[hero];
  k.kai=boost?phase(t,boost.start,boost.start+.27)*(boost.end?1-phase(t,boost.end-.29,boost.end):1):0;
  if(m.kind==='fall'||m.kind==='senzu'){
    const age=t-m.start;
    const stage=z.stage=m.kind==='fall'?pulse(u,0,.38,.71,1):pulse(age,0,.45,m.duration-.42,m.duration);
    for(const f of fighters){
      const down=m.kind==='fall'&&f.i===m.who;
      const land=down?stage*stage:stage;
      f.flinch=0;f.angle*=1-stage;f.stand=land;
      f.y=mix(f.y,down?103:70,land);
      f.foot.x=mix(f.foot.x,39,land);f.foot.y=mix(f.foot.y,down?65:98,land);
      if(down){
        f.tilt=.29*land;f.look=.24*land;
        f.foot.y-=9*land;
        f.fist.y=mix(f.fist.y,43,land);
      }
    }
    if(m.kind==='senzu')senzuPose(z,age);
  }
  if(m.kind==='kaioken'||(m.kind==='circle'&&!m.swap)){
    z.stage=pulse(u,0,.34,.7,1);
    for(const f of fighters){
      f.stand=z.stage;
      f.y=mix(f.y,70,z.stage);
      f.angle*=1-z.stage;
      f.foot.x=mix(f.foot.x,37,z.stage);
      f.foot.y=mix(f.foot.y,98,z.stage);
    }
  }
  if(m.kind==='kaioken'){
    z.focus=pulse(u,.05,.39,.68,.99);
    const crouch=pulse(u,.11,.34,.37,.51);
    k.flex=pulse(u,.12,.34,.73,.98);
    k.look=.23*crouch-.29*k.kai*k.flex;
    k.y+=13*crouch;
    k.foot.y-=13*crouch;
    k.fist.x=mix(k.fist.x,-37+21*crouch,k.flex);
    k.fist.y=mix(k.fist.y,17-10*crouch,k.flex);
    fighters[1-hero].guard=.68*k.kai*k.flex;
  }
  if(N.DEBUG&&k.kai)console.assert(m.kind!=='moon'&&k.kai<=1,'Invalid Kaioken');
  if(m.kind==='moon')moonPose(z,t-m.start);
  return z;
}
// The same arc supplies the catch position and the point where Vegeta cuts in.
const toss=.84,flight=.91,second=1.32;
function beanAt(m,u){
  const loft=m.loft+(m.steal?19:0);
  return {x:mix(334,-112,u),y:mix(54,-14,u)-4*loft*u*(1-u)};
}
function senzuPose(z,age){
  const m=move,k=z.fighters[hero],v=z.fighters[1-hero],dir=k.dir;
  const cut=m.steal&&age<toss+second-.25;
  const release=toss+(m.steal&&!cut?second:0);
  const u=(age-release)/flight;
  const stop=cut?.61:1,at=beanAt(m,stop);
  const reach=pulse(u,stop-.38,stop-.03,stop+.04,stop+.33);
  const eat=pulse(u,stop+.07,stop+.34,stop+.41,stop+(cut?.56:.77));
  const jump=cut?pulse(u,.13,.59,.76,1.16):0;
  const target=cut?v:k;
  const slump=(1-phase(age,toss+(m.steal?second:0)+.41,toss+(m.steal?second:0)+.81))*z.stage;
  k.x=mix(k.x,-184*dir,z.stage);
  k.y+=24*slump;k.look=.19*slump-.26*reach;
  k.foot.y-=24*slump;k.fist.y+=31*slump;
  v.x=mix(v.x,(171-51*jump)*dir,z.stage);
  v.y=mix(v.y,at.y+61,jump);
  v.stand*=1-jump;v.speed=jump;v.foot.y-=31*jump;
  target.fist.x=mix(target.fist.x, (at.x*dir-target.x)*target.dir,reach);
  target.fist.y=mix(target.fist.y,at.y-target.y,reach);
  target.fist.x=mix(target.fist.x,32,eat);
  target.fist.y=mix(target.fist.y,-49,eat);
  target.reach=u>stop-.21&&u<stop;
  k.look-=eat*.14;
  const p=beanAt(m,clip(u));
  z.bean={dir,age,u,stop,cut,target,point:u<stop?{x:dir*p.x,y:p.y}:hand(target)};
  if(N.DEBUG&&abs(u-stop)<.02){
    const h=hand(target);
    console.assert(hypot(h.x-at.x*dir,h.y-at.y)<1,'Missed bean catch');
  }
}
function senzuTick(m,age){
  const {u,stop,cut,target,dir}=pose().bean;
  if(cut&&!m.taken&&u>=stop){
    m.taken=true;counts.steals++;N.stats(counts);
    N.log('Vegeta snatches the bean in midair.');
  }
  if(m.steal&&!m.leapt&&u>=.13&&cut){
    m.leapt=true;rubble(171*dir,.66);
  }
  if(m.taken&&!m.retry&&age>=toss+second-.31){
    m.retry=true;N.log('Krillin reaches for a second bean.');
  }
  if(u>=stop+.39&&!(cut?m.fedVegeta:m.fedGoku)){
    if(cut)m.fedVegeta=true;else m.fedGoku=true;
    condition[target.i].hurt=0;
    condition[target.i].healed=t;
    counts.beans++;N.stats(counts);
    N.log(target.p.name+' eats the bean and recovers.');
  }
}
function world(f,x,y){
  const a=f.angle+f.tilt*f.dir,k=f.scale||1;
  x*=k;y*=k;
  return {x:f.x+x*f.dir*cos(a)-y*sin(a),y:f.y+x*f.dir*sin(a)+y*cos(a)};
}
const hand=f=>world(f,f.fist.x,f.fist.y);
const contact=f=>move.kick?world(f,f.foot.x,f.foot.y):hand(f);
function impact(m){
  const z=pose(),a=z.fighters[m.who],b=z.fighters[1-m.who];
  const spot=z.clash?{x:z.x,y:z.y-24}:m.shot?world(b,m.block?46:18,-24):contact(a);
  if(N.DEBUG&&m.swing){
    const dx=spot.x-a.x,dy=spot.y-a.y;
    const reach=(dx*cos(z.angle)+dy*sin(z.angle))*a.dir;
    console.assert(abs(reach-(m.kick?107:92))<4,'Strike missed its reach');
    if(m.dodge)console.assert(hypot(spot.x-b.x,spot.y-b.y)>78,'Dodge too close');
  }
  const who=a.p.name;
  if(z.clash){
    counts.clashes++;
    const lead=z.fighters.find(f=>f.dir*m.shift>0);
    N.log(abs(m.shift)<.07?'The beams hold steady.':lead.p.name+' pushes the clash back.');
  }
  else{
    counts.strikes++;
    const strike={punch:'a straight punch',uppercut:'an uppercut',hammer:'an overhead smash',kick:'a side kick',heel:'a rising heel',bolt:'a bolt of energy',beam:a.p.beam}[m.kind];
    if(m.block){counts.blocks++;N.log(b.p.name+(m.deflect?' deflects ':' blocks ')+strike+'.');}
    else if(m.dodge){counts.dodges++;N.log(b.p.name+' slips past '+strike+'.');}
    else N.log(who+' lands '+strike+'.');
  }
  if(z.clash){
    if(abs(m.shift)>.07)damage(z.fighters.find(f=>f.dir*m.shift<0),.28);
  }else if(!m.block&&!m.dodge){
    damage(b,m.quick?.13:.24);
    m.slam=!m.quick&&!m.shot&&chance(m.kind==='hammer'?.94:.48);
  }
  N.stats(counts);
  if(m.dodge)return;
  scatter(m,spot,z.clash?55:m.quick?9:m.block?19:32);
}
function scatter(m,spot,count){
  const [p,q]=palettes;
  for(let j=0;j<count;j++){
    const angle=rr(0,TAU),v=rr(93,650)*m.force;
    sparks.push({...spot,birth:t,vx:cos(angle)*v,vy:sin(angle)*v,life:rr(.23,.86),
      c:pick([p.hot,q.hot,gold,white]),size:rr(.7,3)});
  }
  m.spot=spot;m.when=t;
}
function update(dt){
  t+=dt;
  const m=move;
  // The arc follows the actual path of a fist or boot, even through a miss.
  while(trail.length&&t-trail[0].birth>.15)trail.shift();
  if(trail.length&&trail[0].birth<m.start)trail.length=0;
  if(m.launch&&!m.ghost&&t-m.start>=.31*m.duration){
    m.ghost=pose().fighters[m.who];
    if(m.from.y>45)rubble(m.ghost.x,.71);
  }
  if(m.swing&&abs((t-m.start)/m.duration-m.impact+.095)<.135){
    const a=pose().fighters[m.who];
    trail.push({...contact(a),p:a.p,kai:a.kai,birth:t});
  }
  if(m.kind==='senzu')senzuTick(m,t-m.start);
  else if(m.kind==='fall'){
    if(!m.landed&&t-m.start>=.38*m.duration){
      m.landed=true;
      rubble(pose().fighters[m.who].x,1.3);
      N.log(palettes[m.who].name+' crashes into the stone.');
    }
  }
  else if(m.kind==='moon')moonTick(m,t-m.start);
  else if(m.kind==='kaioken'){
    if(!m.ignited&&t>=boost.start){
      m.ignited=true;counts.kaiokens++;gust=2.4;rubble(pose().fighters[hero].x,.88);
      N.stats(counts);N.log('Kaioken! Goku drives forward.');
    }
  }
  else if(!m.hit&&m.kind!=='circle'&&t>=m.start+m.impact*m.duration){
    m.hit=true;impact(m);
  }
  if(t-m.start>=m.duration)next();
  if(t>=nextGust){
    gust=rr(.8,1.8);nextGust=t+3+expo(6);
  }
  gust*=1-dt*1.35;
  wind=.53+.42*sin(t*1.79)+gust;
  if(t>=nextStar){
    meteors.push({x:rr(.18,.96),y:rr(.015,.27),age:0,v:rr(131,274)});
    nextStar=t+1+expo(9);
  }
  for(let i=meteors.length-1;i>=0;i--)if((meteors[i].age+=dt)>1.28)meteors.splice(i,1);
  for(let i=sparks.length-1;i>=0;i--){
    const a=sparks[i];
    if(t-a.birth>a.life){sparks.splice(i,1);continue;}
    a.x+=a.vx*dt;a.y+=a.vy*dt;a.vy+=dt*276;
    a.vx*=1-dt*2.5;a.vy*=1-dt*2.5;
  }
  for(let i=debris.length-1;i>=0;i--){
    const r=debris[i];
    if(t-r.birth>r.lift/490)debris.splice(i,1);
  }
  if(N.DEBUG)console.assert(!move.hit||move.dodge||Number.isFinite(move.spot.x+move.spot.y),'Missing contact');
}


// A two-link limb folds towards its elbow or knee as the target comes closer.
function joint(a,b,len,bend){
  const dx=b.x-a.x,dy=b.y-a.y,d=max(1,hypot(dx,dy));
  const angle=atan2(dy,dx)+bend*Math.acos(min(1,d/(2*len)));
  return {x:a.x+max(len,d/2)*cos(angle),y:a.y+max(len,d/2)*sin(angle)};
}
// Limbs are drawn in the axis of each bone so folds follow the bend.
function muscle(a,b,w,base,shade,edge){
  place(a.x,a.y,atan2(b.y-a.y,b.x-a.x),hypot(b.x-a.x,b.y-a.y)/48,w/15);
  cel(base,'M-7 -7 Q2 -20 15 -15 Q26 -18 40 -10 L49 -10 Q59 -3 50 9 Q42 13 36 10 Q23 19 8 13 Q-9 13 -7 -7 Z',1.55);
  cel(shade,'M-6 0 Q3 9 17 6 L11 10 Q26 11 35 0 L31 7 Q37 4 44 6 L40 8 L52 5 Q48 13 36 9 Q26 17 8 12 Q-5 12 -6 0');
  cel(edge,'M3 -13 Q12 -16 21 -12 L15 -10 L33 -10 L25 -7 Q15 -5 3 -13');
  cel(ink,'M11 -2 Q15 -4 18 -10 Q17 -4 11 -2 M31 8 L41 3 L37 7 Z');
  g.restore();
}
function tail(f){
  const a=f.ape||0;
  const sway=sin(t*3.4+f.i)*17,tip=sin(t*5.7)*12;
  for(const [c,w,y] of [[ink,12,0],['#763b30',8,0],['#d2834c',2,-2]]){
    g.beginPath();g.moveTo(-18,20+y);
    g.bezierCurveTo(-55,44+y,-110,17+sway+y,-106,-9-28*f.speed+y);
    g.bezierCurveTo(-99,-58+tip+y,-57,-8+sway+y,-69-23*a,-59+tip+y);
    g.strokeStyle=c;g.lineWidth=w;g.stroke();
  }
}
function plate(){
  shape('#fffdea',-40,-6,-21,-16,4,-17,10,-10,4,10,-9,14,-27,5);
  poly('#d49925',-37,-6,-20,-14,3,-15,8,-10,3,8,-9,12,-25,4);
  poly('#ffed88',-37,-6,-20,-14,3,-15,6,-12,-16,-10,-29,-3);
  poly('#905022',-33,-2,-11,5,4,1,3,8,-9,12);
  for(let i=0;i<4;i++)line('#784523',1,-26+i*8,-10-min(i*2,4),-22+i*8,4+min(6,i*3));
  line(white,1.5,-38,-6,-22,-14,-5,-16);
}
function chestPlate(f){
  shape('#bf663d',-6,-57,17,-56,21,-39,8,-30,-7,-39);
  place(24,-35,.06,-.89,.88);plate();g.restore();
  shape('#dedcf1',-26,18,-24,3,-35,-27,-26,-42,-8,-47,3,-38,17,-38,22,-44,36,-31,39,-14,24,5,22,21,-8,26);
  poly('#77759f',-32,-24,-10,-17,-6,-8,8,-4,27,-9,35,-19,33,-7,17,9,-19,13);
  poly('#fffbeb',-23,-36,-11,-42,6,-33,22,-38,33,-29,37,-17,29,-12,12,-11,9,-24,7,-10,-19,-16);
  line('#464069',1.4,-18,-14,-6,-9,8,-8,10,-11,24,-8,33,-12);
  line('#273456',2.5,-8,-44,4,-36,18,-36,24,-42);
  shape('#da9430',-14,20,-7,-1,13,-6,21,2,20,18,4,21);
  poly('#ffda59',-6,1,12,-5,18,2,6,18,-10,19);
  for(let i=0;i<3;i++)line('#855120',1.2,-6-i*2,4+i*6,19,i*6+1);
  if(f.hits){
    line('#322842',2,29,-37,22,-24,27,-21,17,-13,21,-6);
    line('#322842',1.3,24,-21,11,-24,6,-31);
    if(f.hits>=6){
      shape('#15206b',12,-34,21,-29,34,-32,30,-22,36,-19,24,-12,27,-8,11,-11,16,-19,9,-24,17,-25);
      poly('#244dc8',18,-25,30,-28,23,-21,30,-19,15,-13,21,-21);
      line(white,1.4,35,-18,23,-12,26,-8);
    }
    if(f.hits>=12)line(ink,2,-17,-9,-4,-6,-11,2,-2,11,3,9,6,17);
  }
}
function armor(f){
  const a=f.ape||0;
  place(0,0,0,1+.49*a,1+.17*a);
  if(f.broken)torso(f);else chestPlate(f);
  for(const j of [0,1]){
    place(j?12:-18,20,j?-.14:.9,.68,.85);
    shape('#fffcec',-18,1,15,-3,7,27,-1,35,-13,30);
    poly('#bf842a',-15,2,13,0,6,25,-1,32,-11,28);
    for(let i=0;i<4;i++)line('#68401c',1,-14+i,6+i*6,10-i,5+i*6);
    g.restore();
  }
  line(ink,9,-23,18,-6,22,17,19);
  line('#6d3527',6,-23,18,-6,22,17,19);
  line('#af6640',1.5,-23,16,-6,20,16,17);
  g.restore();
}
// Only fixed ink drawings go here. The pose supplies the transforms.
const paths=new Map();
function cel(c,d,w=0){
  if(!paths.has(d))paths.set(d,new Path2D(d));
  const path=paths.get(d);
  g.fillStyle=c;g.fill(path);
  if(w){g.strokeStyle=ink;g.lineWidth=w;g.stroke(path);}
}
function apeHead(f){
  const roar=f.roar;
  place(14,-67,-.05-.49*roar+.036*sin(6*t),1.08);
  shape('#40212b',-32,13,-45,3,-36,-2,-51,-16,-36,-17,-52,-41,-29,-34,-39,-50,-15,-40,-5,-46,11,-35,21,-40,28,-25,36,-17,32,11,22,32,4,44,-23,36);
  poly('#8d4c3a',-45,-37,-21,-30,-32,-43,-8,-34,5,-37,21,-30,31,-18,-2,-23,-16,-13);
  poly('#25142a',-35,4,-20,9,12,25,26,29,3,43,-17,34,-11,35);
  line('#ffc785',1.7,-48,-39,-28,-33,-37,-49,-15,-39,-5,-45);
  shape('#d18b5e',-11,-7,-40,-27,-28,0,-12,11,-6,1);
  poly('#69352b',-14,-4,-35,-21,-22,-4,-20,3);
  shape('#cd8054',-8,-16,13,-28,27,-20,36,-9,21,10,12,21,0,16,2,7,-6,4);
  poly('#f6b86c',-7,-16,12,-26,26,-20,12,-20,18,-12);
  shape('#2c1121',-4,-14,7,-15,22,-6,10,-2,1,-5);
  glow(10,-8,24,'#ff243c',.9);
  poly('#fb1831',0,-12,7,-13,19,-6,6,-6);
  line('#ffaa81',1.9,4,-11,14,-8);
  // The jaw hinges below the cheek. Upper fangs stay fixed during the roar.
  const y=15+22*roar;
  shape('#a96146',6,6,49,-1,43,y+3,28,y+9,15,y+5,9,y-1);
  poly('#280e20',11,4,48,-1,39,y,26,y+4,15,y);
  poly('#db4960',15,y-3,22,y-8,34,y-9,40,y-4,30,y+1,20,y+1);
  for(let i=0;i<6;i++){
    const x=16+i*4.55,h=y+1-abs(i-3);
    poly(white,x,h,x+2,h-(i===5?11:5),x+4.5,h);
  }
  shape('#da9461',17,-9,29,-17,48,-18,54,-13,52,-4,43,1,16,7,8,4);
  poly('#ffcf84',20,-9,32,-16,48,-17,52,-13,31,-12);
  poly('#572635',36,-12,42,-10,39,-6);poly(ink,47,-11,50,-12,48,-7);
  for(let i=0;i<7;i++){
    const x=13+5.1*i,v=6-i*1.15;
    poly(white,x,v,x+3,v+(i===5?12:5),x+5,v-1);
  }
  line('#784533',1.4,0,0,8,3,5,7);
  g.restore();
}
function leg(f,far){
  const {p,kick,speed}=f,b=p.prince;
  const hip={x:far?-15:3,y:22},stand=f.stand||0;
  const crouch=f.flex||move.kind==='senzu'&&!b;
  const height=crouch?168-f.y:move.kind==='fall'&&move.who===f.i?84:98;
  const ankle=far?{x:mix(-65-49*speed+12*cos(t*2+f.i),-73,stand),
    y:mix(106-50*speed+7*sin(t*3+f.i),height,stand)}:f.foot;
  const knee=joint(hip,ankle,far?52:56,-1);
  const red=f.kai>.35;
  const cloth=b?'#214ac1':red?'#ff4925':'#ff850c',shade=b?'#100f50':red?'#911533':'#b7380c';
  const base=far?(b?'#192780':red?'#d72629':'#cf480e'):cloth;
  const edge=b?'#6085fe':'#ffc354';
  if(b)muscle(hip,knee,17,base,shade,edge);
  else{
    place(hip.x,hip.y,atan2(knee.y-hip.y,knee.x-hip.x),hypot(knee.x-hip.x,knee.y-hip.y)/55,1);
    cel(base,'M-10 -14 L7 -21 Q28 -24 39 -19 L45 -21 L55 -15 Q67 -12 65 4 L57 14 L50 13 L41 19 L19 21 L8 18 L-10 16 Z',1.5);
    cel(shade,'M-8 -7 L25 4 L10 5 L34 13 L54 6 L42 17 L18 20 L-8 15 Z M14 -20 L24 -16 L10 -16 L34 -11 L26 -16 L39 -15 Z');
    cel(edge,'M26 -18 L38 -17 L45 -19 L52 -15 L41 -15 L44 -12 Z');
    line(ink,1,23,0,38,6,30,2,41,3);g.restore();
  }
  if(f.hits>(far?10:3)){
    place(knee.x,knee.y,atan2(knee.y-hip.y,knee.x-hip.x));
    shape('#a54834',-33,-3,-17,-13,-19,-6,-7,-10,-12,0,-6,3,-21,9,-17,3);
    poly('#f9a464',-26,-3,-18,-9,-21,-4,-11,-7,-15,-1,-13,2,-24,4);
    line(edge,1.4,-33,-5,-17,-14,-19,-7,-7,-12);
    g.restore();
  }
  const d=hypot(ankle.x-knee.x,ankle.y-knee.y);
  if(b)muscle(knee,ankle,12,base,shade,edge);
  place(knee.x,knee.y,atan2(ankle.y-knee.y,ankle.x-knee.x));
  if(!b){
    cel(base,'M-10 -13 Q3 -21 14 -17 L24 -19 L20 -14 L35 -16 L39 -8 L33 14 L23 13 L17 18 L2 16 L-9 11',1.4);
    cel(shade,'M-8 3 L4 10 L18 4 L11 12 L29 7 L21 12 L17 17 L1 15 L-7 11 Z M4 -3 L23 -17 L14 -6 L33 -14 L12 0 Z');
    line(edge,2,1,-16,11,-15,22,-17);
  }
  const boot=b?'#f0e0df':'#154686';
  shape(boot,d-26,-13,d-15,-11,d+3,-9,d+5,11,d-25,13);
  poly(b?'#ae94a8':'#0a1c49',d-25,2,d-8,6,d+4,4,d+4,10,d-25,12);
  line(b?white:'#eb3833',2.5,d-24,-11,d-24,11);
  if(!b)line(gold,2,d-16,-10,d-15,11);
  g.restore();
  place(ankle.x,ankle.y,far?(.6+speed*.54)*(1-stand):-.18*(1-stand)-kick*.86);
  cel(boot,'M-9 -7 L6 -10 Q11 -3 19 -3 Q29 -1 24 6 Q15 11 -10 9 L-12 5 Z',1.6);
  poly(b?'#ad8ea2':'#0e204e',-10,0,8,3,17,0,22,5,-10,7);
  line(b?white:gold,2.2,-10,6,10,7,22,5);
  if(!b)line('#fb4730',2.2,4,-7,7,5);
  g.restore();
}
function arm(f,far){
  const {p,guard,spring,power}=f,b=p.prince;
  const start={x:(far?20:-20)*(1+.45*(f.ape||0)),y:-27};
  const wrist=far?{x:62-24*guard-9*spring-52*f.arm,y:-47+8*cos(t*4.2+f.i)+13*spring+52*f.arm}:f.fist;
  if(far&&f.flex){
    wrist.x=mix(wrist.x,55,f.flex);wrist.y=mix(wrist.y,11,f.flex);
  }
  if(far&&(power||move.beam)){
    const brace=move.beam?max(power,f.arm):power;
    wrist.x=mix(wrist.x,f.fist.x+4,brace);
    wrist.y=mix(wrist.y,f.fist.y-15,brace);
  }
  if(far&&f.ball)Object.assign(wrist,f.ball);
  if(far&&f.ape){
    wrist.x=mix(wrist.x,89+8*sin(3*t),f.ape);
    wrist.y=mix(wrist.y,5-17*f.roar+5*sin(5*t),f.ape);
  }
  const elbow=joint(start,wrist,(far?34:41)+12*(f.ape||0),1);
  const sleeve=b&&!f.broken,fur=f.ape>.5;
  const base=sleeve?'#244acf':fur?'#6f372e':far?'#da8653':'#ffb16e';
  const shade=sleeve?'#161355':fur?'#381628':'#a44a30';
  const edge=sleeve?'#6585fd':fur?'#b56448':'#ffe398';
  const bulk=1.04+.42*(f.ape||0);
  muscle(start,elbow,14*bulk,base,shade,edge);
  muscle(elbow,wrist,12*bulk,base,shade,edge);
  if(f.broken){
    place(start.x,start.y,atan2(elbow.y-start.y,elbow.x-start.x),bulk);
    cel(base,'M14 -13 Q-14 -24 -16 1 Q-14 19 10 13 L4 7 L15 4',1.3);
    cel(edge,'M-12 -2 Q-8 -17 11 -12 L-4 -7 Z');
    cel(shade,'M-14 1 L-5 7 L9 5 L3 8 L8 12 Q-12 16 -14 1');
    g.restore();
  }else{
    place(start.x,start.y,atan2(elbow.y-start.y,elbow.x-start.x));
    shape(b?'#2343b5':'#0f3868',-13,-8,-6,-15,9,-16,16,-11,20,-12,17,12,8,14,-9,14,-14,6);
    poly(b?'#182361':'#06152e',-12,1,1,8,14,0,6,9,17,6,16,12,6,13,-9,12);
    line(b?'#668eea':'#348bc6',1.8,-6,-14,8,-15,15,-11);
    if(!b){
      shape('#ff920c',-11,-13,-4,-18,10,-16,5,-8,8,4,4,15,-9,16,-15,7);
      poly('#b84415',-12,-1,-6,7,-1,-1,4,14,-8,15);
      line('#ffe45c',1.9,-11,-12,-4,-17,8,-15);
      if(f.hits>=2&&!far){
        shape('#132849',-13,4,-8,-8,-6,-3,0,-14,4,-6,12,-10,10,6,4,3,2,12,-4,6,-8,12);
        if(f.hits>=9)poly('#ffae72',-10,4,-5,-5,0,-2,8,-8,13,7,5,2,1,9,-3,4,-7,9);
      }
    }
    g.restore();
    if(b&&!far){
      place(start.x,start.y-11,-.05,bulk,bulk);
      if(f.hits>=9){
        shape('#ffda59',-19,-3,-10,-2,-16,-10,-6,-9,-4,-15,5,-14,8,-5,4,9,-9,12);
        line('#904722',1.7,-6,-8,-4,9);
      }else plate();
      g.restore();
    }
  }
  place(wrist.x,wrist.y,atan2(wrist.y-elbow.y,wrist.x-elbow.x),bulk);
  if(f.power>.23||move.shot&&f.arm>.45||!far&&f.reach){
    const skin=b?'#ebe9ff':'#ffc187';
    shape(b?skin:'#113578',b?-30:-21,-11,-6,-9,-6,10,b?-31:-20,11);
    oval(skin,0,0,12,10);
    for(let j=-2;j<=2;j++){
      place(3,j*3.5,j*.38);
      const l=j===-2?12:21-abs(j)*3;
      shape(skin,0,-2.5,l-4,-3,l,-1,l-1,2,0,2.5);
      line(shade,1,5,1,l-2,1);g.restore();
    }
    g.restore();return;
  }
  if(b){
    shape('#e5e8ff',-31,-12,-14,-10,-2,-10,9,-12,14,-6,13,7,6,11,-10,8,-29,12);
    poly('#9493b3',-29,1,-14,5,-1,2,10,5,13,0,12,7,6,10,-10,7,-28,11);
    line(white,2,-28,-10,-14,-9,-8,-9);
    line('#494472',1,-13,-9,-10,-4,-14,6);
    if(far&&(f.ape>.5||f.ball?.y < -77)){
      for(let j=0;j<4;j++){
        const y=j*5.6-9,x=21+6*sin(j+.4)+4*sin(t*3+j);
        shape('#dddcec',5,y-2,x-5,y-4,x,y-2,x-1,y+2,8,y+3);
        line('#767892',.8,x-7,y-1,x-5,y+1);
      }
    }else{
      for(let j=0;j<3;j++)line('#494472',1,6,-6+j*4,13,-5+j*4);
    }
    poly('#aaa7c9',-7,2,2,-3,7,0,5,5,-1,6);
    line('#393357',1.1,-6,2,2,-3,7,0,5,4);
    g.restore();return;
  }
  shape('#135099',-20,-10,-8,-9,-6,9,-19,10);
  poly('#071d50',-19,1,-10,3,-7,8,-18,9);
  cel('#ffc185','M-8 -7 L-3 -11 L8 -11 L13 -7 L12 -3 L14 0 L12 4 L12 7 L6 10 L-4 9 L-9 4 Z',1.4);
  poly('#ca6643',-8,-1,2,1,7,-5,11,-4,11,5,6,9,-4,8,-8,4);
  line('#ffe7ab',1.7,-3,-9,8,-9,11,-6);
  for(let j=0;j<3;j++)line('#6e3027',1,5,-4+j*3.6,12,-5+j*3.6);
  line('#763a2f',1.3,-5,1,3,-3,7,0,5,4);
  g.restore();
}
function torso(f){
  const fur=f.ape>.5,skin=fur?'#713929':f.kai>.35?'#ff9464':'#ffb477';
  const shade=fur?'#351529':'#ab4935',light=fur?'#a55a3d':'#ffdb95';
  cel(skin,'M-5 -58 L18 -57 L20 -44 Q34 -42 37 -25 L34 -13 L26 -3 L21 23 L-24 23 L-23 3 L-34 -25 Q-34 -42 -8 -46 Z',1.7);
  cel(shade,'M-6 -48 L14 -34 L12 -27 L4 -33 L-14 -32 L-8 -37 L-23 -33 Z M-29 -24 Q-9 -6 10 -15 L13 -26 L14 -15 Q25 -10 34 -23 L32 -14 L23 -9 L10 -11 L-6 -8 L-12 -1 L-5 -3 L-10 13 L-22 15 L-21 2 Z');
  cel(light,'M-13 -29 Q-2 -36 10 -29 L-4 -26 L-1 -24 L-15 -20 Z M17 -30 L26 -38 L31 -32 L23 -32 Z M-5 -5 L5 -9 L6 -6 L-4 -1 Z');
  line(shade,1.5,9,-9,7,2,8,11);
  for(const y of [-2,6])line(shade,1.3,-5,y,1,y+1,8,y-1,16,y+1,21,y-1);
  if(f.hurt>.2)line('#78282a',1.5,17,-22,23,-27,20,-21,27,-26);
  shape(f.p.prince?'#142576':'#e95c10',-25,19,-29,5,-18,11,-16,3,-6,13,3,10,8,15,20,7,18,14,24,11,21,24,-22,25);
}
function shirt(f){
  const cloth=f.kai>.35?'#ff4a1d':'#ff8009',fold=f.kai>.35?'#ab1124':'#be360b';
  const rim='#ffdc47';
  shape(cloth,-25,16,-21,-4,-32,-25,-27,-36,-3,-46,19,-43,33,-32,38,-17,33,-6,17,14,20,24,-25,24);
  poly(fold,-24,14,-17,3,-22,-6,4,6,32,-9,15,10,3,15,18,13,16,21,-24,23);
  poly(fold,-21,-13,3,-1,17,-5,-3,7);
  poly(rim,-30,-24,-25,-35,-6,-42,-17,-34);
  shape('#eb8c4a',-4,-44,1,-65,20,-58,22,-42,30,-37,18,-22,4,-29);
  poly('#9f412b',0,-50,19,-53,19,-41,11,-33);
  poly('#ffe196',17,-43,21,-46,21,-41,28,-37,19,-28);
  shape('#093458',-7,-45,3,-34,12,-31,27,-37,20,-16,16,-6,-1,-20);
  poly('#06162f',0,-33,15,-26,23,-32,13,-13);
  line(rim,2,-9,-42,-2,-22,13,-6);
  line(fold,2,18,-5,26,-30,32,-33);
  // The small gi crest reads the same whichever side Goku starts on.
  place(23,-16,-.02,f.dir,.98);
  oval(ink,0,0,10);oval(white,0,0,8.4);
  line(ink,1.5,-4,-5,-4,5);line(ink,1.3,-6,-2,-6,1);
  line(ink,1.5,-1,-5,5,-5);line(ink,1.3,1,-5,0,0);
  line(ink,1.3,-2,-3,4,-3,4,0);line(ink,1.5,-2,0,6,0);
  box(ink,-1,1,6,5);box(white,.5,2.5,3,2);g.restore();
  if(f.hits>=1){
    shape('#132749',-19,5,2,-6,-3,-1,17,-5,9,3,20,1,6,11,2,7,-9,10,-4,5);
    if(f.hits>=6){
      shape('#123259',-12,-36,3,-24,9,-12,20,-21,17,-9,34,-16,29,-6,14,6,10,1,-3,9,2,-3,-14,-11,-7,-14);
      poly('#386095',-6,-23,4,-14,-6,-12,3,-9,8,-6,14,-11,7,-2);
    }
    if(f.hits>=12)shape('#f59b5b',-5,-16,14,-6,27,-11,14,-2,18,1,7,4,3,-2,-6,-6,2,-7);
  }
}
function gi(f){
  if(f.broken)torso(f);else shirt(f);
  const belt='#102b55';
  shape(belt,-25,11,-8,15,19,12,17,24,0,28,-26,25);
  poly('#070e27',-24,16,-6,21,17,16,16,23,0,27,-24,24);
  line('#3970af',2,-24,14,-11,16,16,14);
  const y=31-f.speed*17+7*sin(7*t+f.i);
  shape(belt,-15,16,-32,22,-54,y,-74,y+4,-61,y+10,-39,y+7,-15,24);
  line('#467ab5',1.8,-19,19,-56,y+3,-71,y+5);
  shape(belt,-15,16,-8,20,-15,28,-22,23);
}
function head(f){
  const {p,flinch,speed,kai}=f,b=p.prince;
  const shouting=f.power>.4||((f.arm>.8||f.kick>.8)&&!move.quick)||(kai&&f.flex>.54);
  const red=kai>.35;
  place(10,-69,-.035-flinch*.33+.09*speed-.34*f.tilt+.034*sin(t*3+f.i)+(f.look||0),.95);
  const hair=red?'#270a1d':'#090818',sheen=red?'#792039':'#242135';
  const rim=red?'#ffb496':b?'#9da8f6':'#97dfff';
  if(b){
    cel(hair,'M-12 16 Q-34 11 -41 -7 L-32 -4 Q-51 -21 -52 -46 L-37 -33 Q-49 -57 -36 -81 Q-34 -66 -26 -60 Q-26 -77 -15 -89 Q-15 -78 -6 -70 Q10 -82 11 -99 Q28 -83 23 -58 Q30 -65 34 -78 Q41 -55 32 -38 L44 -52 Q45 -26 28 -5 L22 -18 L12 -8 L0 -19 Z',1.5);
    cel(sheen,'M-44 -33 Q-33 -18 -20 -17 Q-34 -31 -35 -48 Q-28 -32 -17 -31 L-22 -45 L-6 -23 Q-25 -13 -44 -33 M-17 -80 Q-14 -62 -5 -62 L-6 -37 Q-22 -62 -17 -80 M1 -63 Q12 -74 13 -91 Q21 -71 9 -47 L10 -64 L0 -46 Z');
    line(rim,1.35,-51,-45,-38,-33,-41,-47,-41,-59,-36,-78);
    line(rim,1,-14,-87,-12,-78,-7,-72,3,-81,9,-98);
  }else{
    cel(hair,'M-8 19 Q-27 15 -51 21 L-38 11 Q-50 6 -72 10 Q-56 -8 -36 -10 Q-55 -21 -77 -16 Q-54 -39 -22 -32 Q-32 -48 -59 -49 Q-31 -62 -13 -47 Q-12 -61 -27 -80 Q3 -70 7 -37 Q25 -45 42 -26 L32 -27 Q47 -20 55 -7 L36 -10 L43 -1 L27 6 L16 -10 L-7 6 Z',1.5);
    cel(sheen,'M-69 -20 Q-48 -36 -25 -30 L-14 -23 L-38 -27 L-29 -23 Z M-66 7 Q-49 -7 -32 -6 L-44 0 L-26 -2 L-39 5 Q-50 2 -66 7 M-52 -51 Q-22 -58 -11 -39 L-26 -47 L-23 -43 Q-39 -52 -52 -51 M-22 -76 Q-4 -66 0 -46 L-9 -56 L-5 -42 Q-12 -65 -22 -76');
    line(rim,1.3,-75,-17,-59,-27,-43,-32,-23,-32);
    line(rim,1.2,-57,-49,-39,-53,-26,-52,-14,-47);
    line(rim,1,-25,-79,-12,-71,-4,-63);
  }
  const skin=red?'#ff9b7a':b?'#ffbd90':'#ffc48f',shadow=red?'#b83341':b?'#bf6047':'#d77148';
  // Keep the nose inside the cheek silhouette in three-quarter view.
  cel(skin,b?'M-14 1 Q-12 -17 -6 -25 Q2 -32 10 -11 Q18 -33 26 -25 Q33 -20 31 3 L29 14 L19 27 Q16 30 13 28 L-5 16 L-13 10 Z':
    'M-15 -3 Q-8 -39 22 -25 Q33 -20 32 1 L30 13 Q26 22 17 28 Q14 30 11 28 L-7 16 L-14 9 Z',1.4);
  cel(shadow,'M-12 -5 L-6 -12 L-7 1 L1 11 L-2 10 L4 18 L16 28 L12 27 L-6 15 L-12 9 Z M-2 -8 L13 -2 L18 4 L14 3 Z');
  cel(red?'#ffcf97':'#ffdfa8','M-4 -14 Q-2 -24 10 -9 Q19 -24 25 -20 L28 -9 L19 2 L17 -3 L17 0 L6 -7 L-3 -6 Z M2 9 L13 7 L17 11 L8 12 Z M22 9 L30 6 L28 13 L23 14 Z');
  cel(skin,'M-10 2 Q-18 -10 -21 -2 Q-23 6 -16 12 Q-11 16 -8 10',1.4);
  cel(shadow,'M-18 4 Q-19 -6 -12 3 L-11 9 L-14 9 L-13 5 L-16 6 L-15 2 Z');
  line('#7a372f',1,-18,3,-17,0,-14,2,-12,6);
  if(flinch>.62){
    line(ink,1.5,-1,5,11,3,14,5);line(ink,1.3,21,5,28,2);
  }else{
    cel('#fffcf7',b?'M-2 -4 L14 3 L12 6 Q5 7 1 5 Z M20 3 L30 -4 L28 5 L22 6 Z':
      'M-2 -5 Q8 -3 15 3 L13 7 Q6 9 1 6 Z M20 3 L30 -5 L29 5 Q26 8 21 7 Z',.88);
    oval(ink,10.4,2.5,b?2.25:2.85,b?3.15:4);
    oval(ink,25.8,2.2,b?1.8:2.16,b?3:3.6);
  }
  cel(hair,b?'M-5 -10 Q4 -9 15 0 L16 4 Q5 -3 -5 -6 Z M19 4 L21 -1 L32 -10 L31 -5 Z':
    'M-5 -8 Q3 -10 15 0 L16 4 Q4 -4 -4 -5 Z M19 4 Q23 -5 32 -9 L31 -5 Z');
  cel(shadow,'M17 4 L22 11 L17 13 L15 11 Z M10 21 L20 21 L15 23 Z');
  line('#6d312b',.96,18,7,21,10.5,18,11.5);
  line('#944733',.8,3,9,9,10);line('#944733',.8,25,9,28,8);
  if(f.hurt>.18){
    line('#a94438',1.5,-4,6,2,10,-1,7,5,12);
    if(f.hurt>.44){
      line('#873328',1.5,25,12,29,8,27,13);
      line('#863929',1.4,0,-12,4,-9,2,-13,6,-9);
    }
  }
  if(shouting){
    cel('#571229','M7 18 Q10 13 22 15 L20 24 L12 24 Z',1.1);
    poly('#ed5b65',12,22,17,20,20,21,19,23,13,23);
    poly(white,9,17,13,15,21,15.5,21,17,14,16.8);
  }else if(flinch>.3||f.guard>.4){
    cel(white,'M7 17 Q14 13 23 16 L22 19 Q13 17 8 19 Z',.9);
  }else if(b){
    cel(ink,'M6 13 Q10 17 23 15 Q11 19 6 13');
  }else{
    line(ink,1.15,8,17.5,13,16,22,16.5);
  }
  if(!b){
    cel(hair,'M-19 -14 Q-14 -34 15 -34 L35 -17 L33 -4 Q29 -16 23 -19 Q23 -7 12 -2 Q16 -13 9 -20 Q-3 -12 -6 4 L-11 -4 L-10 5 Z');
    cel(sheen,'M-13 -9 Q-12 -26 12 -27 Q-6 -21 -7 -7 L-9 -13 Z M9 -23 Q21 -17 16 -10 Q16 -17 9 -23');
  }
  g.restore();
}
// Krillin runs along the far edge of the plateau and pitches over Vegeta.
function krillin(z,scale){
  const {age,dir,u}=z.bean;
  const run=1-pulse(age,0,.54,move.duration-.62,move.duration);
  const step=sin(25*age)*run;
  const swing=phase(u,-.27,-.12),pitch=phase(u,-.12,0),follow=phase(u,0,.12);
  const armAngle=1.43+2.58*swing+1.323*pitch+.69*follow+1.69*phase(u,.17,.54)-.34*step;
  const x=mix(348,W*.5/scale+90,run);
  place(dir*x,156-abs(step)*6,0,-dir*.73,.73);
  oval('#36172b99',0,abs(step)*6,66,7);
  for(const side of [-1,1]){
    const dx=side*(34+26*step),lift=max(0,side*step)*24;
    place(dx,-lift);
    shape('#f7e4cd',-10,-21,8,-20,9,-8,21,-4,21,0,-12,0);
    poly('#172755',-12,-7,8,-9,22,-5,24,0,-12,0);
    g.restore();
    const knee=dx*.6+9;
    shape('#c73217',-15,-62,16,-61,knee+16,-43,dx+13,-14-lift,dx-9,-13-lift,knee-14,-34);
    poly('#761324',-8,-55,knee+8,-40,knee-4,-37,dx+9,-21-lift,dx-6,-15-lift,knee-13,-34);
  }
  const skin='#ffbb84';
  line(ink,19,14,-89,38,-68,54,-82);
  line(skin,15,14,-89,38,-68,54,-82);
  oval('#18357c',52,-79,10);oval(skin,56,-89,9);
  cel('#d83818','M-23 -46 L-29 -89 L-15 -103 L12 -106 L30 -95 L20 -54 L24 -46 Z',2.4);
  poly('#971f17',-26,-88,-8,-64,18,-72,-5,-60,20,-53,-23,-53);
  poly(skin,-4,-103,20,-102,10,-85);
  line(ink,7,-23,-54,18,-52);line(ink,5,7,-52,18,-29);
  oval(ink,18,-76,8,10);oval(gold,18,-76,6,8);
  line(ink,1.9,15,-80,21,-80,16,-75,21,-72,15,-72);
  place(4,-122,-.19+.16*follow);
  cel(skin,'M-28 -2 C-31 -44 33 -47 30 -3 Q30 17 13 25 L0 25 Q-27 19 -28 -2',2);
  cel('#cd6c48','M-24 -19 Q-15 13 9 24 Q-23 22 -27 0 Z');
  oval(skin,-23,3,7,9);line('#9e482e',1.5,-25,-1,-22,3,-23,7);
  oval('#ffebc5',-10,-25,9,3,-.38);
  for(let j=0;j<3;j++)for(const a of [5,14])oval('#8e4936',a,-23+j*5,1.4);
  cel(white,'M-12 -4 L6 7 Q-9 12 -12 -4 M14 7 L27 -4 Q25 10 14 7',1);
  cel(ink,'M-15 -9 Q-3 -10 8 7 L-13 -3 Z M13 6 Q21 -9 29 -9 L27 -4 Z');
  oval(ink,2,4,1.8,2.4);oval(ink,23,2,1.6,2);
  if(follow>.2)shape('#70142a',6,13,18,12,15,20,10,20);
  else line(ink,1.7,6,15,13,14,17,16);
  g.restore();
  place(-17,-89,armAngle);
  line(ink,22,0,0,32,-6,59,0);
  line(skin,18,0,0,32,-6,59,0);
  line('#173677',20,44,-3,51,-1);
  oval(skin,62,0,11,10);
  if(follow>.38&&u<.38)for(let i=-1;i<=1;i++)line(skin,5,62,i*4,76,i*8);
  if(u<0){
    place(62,0,-armAngle,phase(u,-.28,-.19)/.73);
    bean();
    g.restore();
  }
  g.restore();g.restore();
}
function drawBean(z){
  const {point,u,stop,dir}=z.bean;
  if(u<0||u>stop+.39)return;
  place(point.x,point.y,dir*(u<stop?u*10:0),1-phase(u,stop+.31,stop+.39));
  bean();g.restore();
}
function bean(){
  glow(0,0,38,'#d8ff60',.92);
  cel('#a7e83a','M-9 0 Q-7 -9 3 -7 Q15 -4 9 3 Q6 7 2 4 Q-1 2 -3 6 Q-11 8 -9 0',1.8);
  line(white,2,-6,-2,-2,-5,3,-5);
}
function fighter(f){
  const k=f.scale||1;
  place(f.x,f.y,f.angle+f.dir*f.tilt,f.dir*k,k);
  if(f.p.prince)tail(f);
  leg(f,true);arm(f,true);leg(f,false);
  if(f.p.prince)armor(f);else gi(f);
  if(f.ape>.5)apeHead(f);else head(f);
  arm(f,false);
  g.restore();
}
// The outer flame leans into the wake. The inner flame rises even during a dash.
function kaioken(f){
  place(f.x,f.y,f.angle,f.dir,1);
  const k=f.kai;
  glow(-15,-24,244,'#ff1529',k);
  for(let j=0;j<3;j++){
    const w=103-15*j,h=216-j*23;
    g.globalAlpha=k*(.67-j*.07);
    g.beginPath();g.moveTo(-.5*w,98);
    for(let i=-8;i<=8;i++){
      const a=i/8,n=noise(i*21+9*t+33*j),y=24-h*(1-.62*a*a);
      const x=a*w-f.speed*(62+65*n);
      g.quadraticCurveTo(x-19,y+118,x-52*f.speed+25*sin(i+6*t),y-64*n);
      g.quadraticCurveTo(x+21,y+6,x+5,y+60);
    }
    g.quadraticCurveTo(w+21,109,12,103);
    g.closePath();g.fillStyle=['#e90439','#ff3b29','#ffca8f'][j];g.fill();
  }
  for(let j=0;j<37;j++){
    const r=noise(j*7),u=(t*(.69+.61*r)+noise(j))%1;
    const x=(j%2?1:-1)*(58+73*r)-f.speed*u*135,y=105-u*335;
    g.globalAlpha=k*sin(PI*u);
    poly(j%3?'#ff5261':white,x,y,x+4,y+16,x+3-38*f.speed,y-18-37*r);
  }
  g.restore();
}
// Charged air stretches into streamers behind a moving body.
function aura(f){
  const {p,dir,power,speed}=f;
  const flare=speed+power;
  place(f.x,f.y,f.angle,dir,1);
  glow(-21,-8,162+26*flare,p.hot,.46+.22*flare);
  const phase=t*2.3+f.i*5;
  for(let i=0;i<16;i++){
    const a=phase*.13+TAU*i/16,r=noise(phase+i*41),d=59+28*r;
    const x=d*cos(a)-19,y=d*sin(a)*1.34-7;
    const w=2+4*r;
    g.globalAlpha=.15+.29*r;
    poly(p.mid,x,y,x-22,y+7,x-32-47*r-54*flare,y*1.28+19*sin(i+phase*2),x-32,y+6,x-4,y-w);
    if(r>.61)line(p.light,1.25,x,y,x-21*r,y+5,x-61*r-39*flare,y*1.16+20*sin(i+phase*2));
  }
  for(let i=0;i<15;i++){
    const a=i*2.4,u=(t*(.55+.39*noise(i))+noise(i+61))%1;
    const x=75*cos(a)-u*(110+74*flare),y=104*sin(a)+u*26*sin(i*21+t);
    g.globalAlpha=sin(PI*u);
    line(i%2?p.hot:p.light,1.4+ripple(i)*2,x,y,x-5-speed*29,y+2);
  }
  g.restore();
}
const ripple=i=>noise(i*13+t*3);
function burst(x,y,c,r){
  glow(x,y,r*3.6,c,.88);
  oval(c,x,y,r*1.12);oval(white,x,y,r*.84);
  for(let i=0;i<9;i++){
    const a=TAU*i/9+t*2,d=r*(1.3+noise(i+t*11));
    line(i%2?white:c,1.6,x+cos(a)*d,y+sin(a)*d,x+cos(a+.38)*r,y+sin(a+.38)*r);
  }
}
function ray(a,b,c,w,alpha){
  place(a.x,a.y,atan2(b.y-a.y,b.x-a.x));
  const len=hypot(b.x-a.x,b.y-a.y);
  g.globalAlpha=alpha*.32;
  poly(c,0,-w*.46,len,-w*1.66,len,w*1.66,0,w*.46);
  g.globalAlpha=alpha;
  poly(c,0,-w*.32,len,-w,len,w,0,w*.32);
  poly(white,0,-w*.12,len,-w*.5,len,w*.5,0,w*.12);
  for(let i=0;i<8;i++){
    const a=(t*1.98+i*.125)%1,d=w*(.5+a)*sin(i*145+t*14);
    line(i%3?white:c,1.9,a*len,d,a*len-21,d+6,a*len-35,d-1);
  }
  g.restore();
}
function energy(z){
  const {fighters,clash,d}=z,m=move;
  const a=fighters[m.who],b=fighters[1-m.who],p=a.p;
  for(const f of fighters){
    const u=hand(f);
    if(f.power>.01)burst(u.x,u.y,f.p.hot,2+f.power*(21+4*sin(t*23)));
    if(f.guard>.1){
      place(f.x,f.y,f.angle,f.dir*(f.scale||1),f.scale||1);
      g.globalAlpha=f.guard;
      g.beginPath();g.ellipse(28,-24,35,60,0,-1.47,1.47);
      g.fillStyle=f.p.hot+'39';g.fill();g.lineWidth=3;g.strokeStyle=f.p.light;g.stroke();g.restore();
    }
  }
  if(m.deflect&&m.spot&&d>=0&&d<.32){
    const {x,y}=m.spot;
    const angle=m.side*.42+m.arc,dx=sin(angle)*760,dy=-cos(angle)*760;
    const h=d/.32,l=max(0,h-.12);
    const tip={x:x+h*dx,y:y+h*dy};
    ray({x:x+l*dx,y:y+l*dy},tip,p.hot,11,1-h*h);
    burst(tip.x,tip.y,p.hot,12*(1-h*h));
  }
  if(z.beam){
    const {start,tip}=z.beam,alpha=1-phase(d,.22,.32);
    ray(start,tip,p.hot,29+3*sin(t*28),alpha);
    burst(tip.x,tip.y,p.hot,22*alpha);
  }else if(clash&&d>-.2&&d<.24){
    const k=phase(d,-.2,0),alpha=1-phase(d,.18,.24);
    const surge=z.pressure*260;
    const x=z.x+cos(z.angle)*surge,y=z.y-24+sin(z.angle)*surge;
    for(const f of fighters){
      const u=hand(f);
      ray(u,{x:mix(u.x,x,k),y:mix(u.y,y,k)},f.p.hot,(19+5*sin(t*23))*alpha,alpha);
    }
    if(k===1)burst(x,y,white,alpha*29);
  }else if(m.kind==='bolt'&&d>-.22&&d<(m.dodge?.32:0)){
    const u=hand(a),v=world(b,m.block?47:18,-24);
    if(m.dodge){
      v.x=u.x+390*a.dir*cos(z.angle);
      v.y=u.y+390*a.dir*sin(z.angle);
    }
    const k=1+d/.22;
    const x=mix(u.x,v.x,k),y=mix(u.y,v.y,k);
    const length=max(0,k-.29);
    ray({x:mix(u.x,v.x,length),y:mix(u.y,v.y,length)},{x,y},p.hot,14,1);
    burst(x,y,p.hot,14);
  }
  if(m.spot){
    const {x,y}=m.spot,u=clip((t-m.when)/(clash?.54:m.quick?.14:.28)),r=m.quick?12+u*39:22+u*(clash?185:86);
    g.save();g.globalAlpha=(1-u)**2;
    glow(x,y,r*2,p.hot,.84);
    g.strokeStyle=white;g.lineWidth=3;g.beginPath();g.arc(x,y,r,0,TAU);g.stroke();
    for(let i=0;i<15;i++){
      const a=i*2.4,dx=cos(a),dy=sin(a),w=7*(1-u),s=(i%2?1.4:.86)*r;
      poly(i%3?white:p.hot,x-dy*w,y+dx*w,x+dx*s,y+dy*s,x+dy*w,y-dx*w);
    }
    oval(white,x,y,(m.quick?10:24)*(1-u)+1);
    g.restore();
  }
  g.save();
  for(const a of sparks){
    g.globalAlpha=1-((t-a.birth)/a.life)**2;
    if(a.spin){
      place(a.x,a.y,(t-a.birth)*a.spin,a.size);
      poly(a.c,-1,-.4,.2,-.6,1,.3,-.24,.1,-.8,.6);
      g.restore();
    }else line(a.c,a.size,a.x,a.y,a.x-.038*a.vx,a.y-.038*a.vy);
  }
  g.restore();
}
// The ape can attack as soon as the transformation finishes.
function beginMoon(from){
  let end=2.88;
  const attacks=[];
  for(let i=ri(2,4);i>0;i--){
    const beam=attacks.length===1?!attacks[0].beam:chance(.46),span=rr(.87,1.31);
    attacks.push({start:end,span,beam,counter:chance(.48),jump:rr(151,235),hit:false});
    end+=span;
  }
  if(chance(.68))pick(attacks).block=true;
  const to={x:rr(-30,30),y:rr(-40,54),gap:rr(173,201),tilt:rr(-.22,.22)};
  move={kind:'moon',from,to,who:palettes.findIndex(p=>p.prince),start:t,duration:end+1.6,
    attacks,arc:0,impact:.5,force:1.15,side:1,moonX:rr(-44,46)};
  nextMoon=t+move.duration+22+expo(19);
  N.log('Vegeta gathers a Power Ball.');
}
function moonPose(z,age){
  const m=move,remain=m.duration-age;
  const v=z.fighters[m.who],k=z.fighters[1-m.who],dir=v.dir;
  const stage=z.stage=smooth(age/.57)*smooth(remain/.62);
  const grow=phase(age,1.64,2.59)*phase(remain,.54,1.42);
  const raise=pulse(age,.39,.9,1.05,1.5);
  const beat=m.attacks.find(a=>age>=a.start&&age<a.start+a.span);
  const u=beat?(age-beat.start)/beat.span:0;
  const windup=pulse(u,.02,.25,.29,.5),strike=pulse(u,.27,.52,.57,.84);
  const swipe=beat?.beam?0:strike;
  const defend=beat?pulse(u,.24,.46,.63,.94):0;
  const dodge=beat?.block?0:defend;
  const counter=beat?.counter?pulse(u,.41,.6,.7,.93):0;
  const roar=max(pulse(age,2,2.36,2.58,2.88),beat?.beam?pulse(u,.02,.32,.6,.83):0);
  const breath=sin(3.1*t);
  v.ape=grow;v.roar=roar;v.look=-.38*pulse(age,.91,1.21,2.06,2.42);
  v.scale=1+grow*.94;
  k.scale=1-grow*.36;
  for(const f of [v,k]){
    f.angle*=1-stage;f.tilt*=1-stage;f.stand=stage;f.flinch=0;
    f.foot.x=mix(f.foot.x,39,stage);f.foot.y=mix(f.foot.y,98,stage);
  }
  v.x=mix(v.x,dir*(-178+54*swipe+13*grow-17*windup-22*counter),stage);
  v.y=mix(v.y,177-v.scale*107+3*breath+11*swipe,stage);
  v.tilt+=.14*swipe-.085*windup-.08*counter;
  v.ball={x:53+12*raise,y:mix(-50+4*cos(t*4.2+v.i),-102,raise)};
  v.fist.x=mix(v.fist.x,36-27*raise+89*swipe-34*windup,stage);
  v.fist.y=mix(v.fist.y,-6+11*raise+44*grow+11*swipe-46*windup,stage);
  k.x=mix(k.x,dir*(177+12*grow-55*counter+21*dodge),stage);
  k.y=mix(k.y,177-k.scale*107-dodge*(beat?.jump||0),stage);
  k.tilt+=.29*dodge;
  k.look=-.32*grow*(1-dodge);
  k.fist.x=mix(k.fist.x,33+51*counter,stage);
  k.fist.y=mix(k.fist.y,-13-22*counter,stage);
  if(beat?.block){
    k.guard=defend*(1-counter);
    k.x+=dir*phase(u,.5,.62)*(1-phase(u,.64,.97))*31;
    k.fist.x+=8*k.guard;k.fist.y-=13*k.guard;
    k.tilt-=.18*k.guard;
  }
  k.power=counter;k.speed=dodge;k.stand*=1-dodge;
  k.foot.y-=32*dodge;
  if(N.DEBUG)console.assert(v.scale>=1&&k.scale>0&&v.dir===-k.dir&&Number.isFinite(v.x+v.y+k.x+k.y),'Invalid transformation');
  z.moon={v,k,age,remain,beat,u,counter,grow};
}
function moonTick(m,age){
  if(!m.transformed&&age>=2.12){
    counts.forms++;N.stats(counts);N.log('Vegeta takes Great Ape form.');
    m.transformed=true;gust=2;
  }
  for(const a of m.attacks){
    if(a.hit||age<a.start+.54*a.span)continue;
    a.hit=true;
    const {v,k}=pose().moon;
    const spot=a.block?world(k,56,-20):a.beam?{x:v.dir*188,y:161}:hand(v);
    scatter(m,spot,36);
    if(a.counter)damage(v,.18);
    if(!a.block)rubble(spot.x,1);
    counts.strikes+=a.counter?2:1;
    if(a.block)counts.blocks++;else counts.dodges++;
    N.stats(counts);
    N.log((a.block?'Goku blocks ':'Goku leaps over ')+(a.beam?'a mouth blast':'a sweeping fist')+(a.counter?' and fires back.':'.'));
  }
}
function powerBall(z){
  const {v,age,remain,grow}=z.moon;
  const arc=phase(age,.88,1.54),amount=phase(age,.43,.85)*phase(remain,.8,1.49);
  if(!amount)return;
  const height=max(188,H*.62/groundScale-177);
  const u=world(v,v.ball.x,v.ball.y),x=mix(u.x,move.moonX,arc),y=mix(u.y-18,-height,arc)-sin(PI*arc)*49;
  const r=(21+arc*min(98,39+(height-188)*.13)+1.4*sin(8*t))*amount;
  glow(x,y,r*3.9,'#83caff',.95);
  oval('#c0faff',x,y,r+1);oval('#fffef0',x,y,r*.93);
  for(let i=0;i<9;i++){
    const a=t*1.7+i*2.4,l=r*(1.08+.31*noise(i+t*3));
    line('#c0faff',1.45,x+r*cos(a),y+r*sin(a),x+l*cos(a),y+l*sin(a));
  }
  const change=sin(grow*PI)**4;
  if(change>.01){
    glow(v.x,v.y,248,'#bb98ff',change);
    for(let i=0;i<12;i++){
      const dx=i*21-110,h=110+175*noise(i+t*7);
      line('#fbe9ff',change*3,v.x+dx,154,v.x+dx*.7,90,v.x+dx*.84,25,v.x+dx,154-h);
    }
  }
}
function apeStrike(z){
  const {beat,v,k,u,counter}=z.moon;
  if(!beat)return;
  const angle=-.05-.49*v.roar+.036*sin(6*t);
  const mouth=world(v,14+41*cos(angle)-15*sin(angle),-67+41*sin(angle)+15*cos(angle));
  if(beat.beam){
    const power=pulse(u,.13,.4,.57,.68);
    if(power){
      burst(mouth.x,mouth.y,'#ff8045',23*power);
      const a=phase(u,.41,.54);
      const aim=beat.block?world(k,56,-20):{x:v.dir*188,y:161};
      if(a>0)ray(mouth,{x:mix(mouth.x,aim.x,a),y:mix(mouth.y,aim.y,a)},'#ff6331',21*power,power);
    }
  }
  if(counter){
    const a=hand(k),b=world(v,30,-12),f=phase(u,.55,.68);
    if(f>0)ray(a,{x:mix(a.x,b.x,f),y:mix(a.y,b.y,f)},k.p.hot,13*counter,counter);
    if(f===1)burst(b.x,b.y,white,14*counter);
  }
}
// The split view shows who is charging and who is bracing for a dodge.
function chargeView(z){
  const amount=phase(z.d,-.5,-.29);
  const tall=H>W,scale=(.86+.14*amount)*(tall?min(W/220,H/445):min(W/458,H/222));
  const dx=tall?W*.5:-H*.14,dy=tall?W*.14:H*.5;
  g.save();
  for(const f of z.fighters){
    const dir=f.dir;
    place(W/2,H/2);
    const ex=dir*dx,ey=dir*dy;
    const sx=tall?0:-dir*W,sy=tall?dir*H:0;
    poly(f.p.prince?'#210f43':'#09274a',-ex,-ey,ex,ey,ex+sx,ey+sy,-ex+sx,-ey+sy);
    g.clip();
    g.scale(scale,scale);
    const close={...f,x:-dir*(tall?14:W/scale*.25),y:53+dir*(tall?H/scale*.25:0),angle:-.1*dir};
    place(close.x,close.y);
    glow(0,-43,175,f.p.hot,.7);
    for(let i=0;i<32;i++){
      const angle=i*2.4,r=88+((i*19+t*270)%112);
      place(0,-50,angle);
      poly(f.p.hot+'68',r,0,r+386,-6,r+386,6);
      g.restore();
    }
    g.restore();
    fighter(close);
    if(f.power){
      const palm=hand(close);
      burst(palm.x,palm.y,f.p.hot,7+f.power*(19+3*sin(t*19)));
    }
    g.restore();
  }
  line(white,4,W*.5-dx,H*.5-dy,W*.5+dx,H*.5+dy);
  g.restore();
}
function draw(){
  if(document.hidden&&!N.EMBED)return;
  if(!sky)layout();
  const z=pose(),m=move;
  g.resetTransform();g.drawImage(sky,0,0);
  g.scale(S,S);g.lineCap='round';g.lineJoin='round';
  for(const a of stars){
    const u=sin(a.a+t*.91);
    if(u<.31)continue;
    g.globalAlpha=u;box('#fafbff',a.x-2,a.y,5,1);box('#fafbff',a.x,a.y-3,1,7);
  }
  for(const a of meteors){
    const x=a.x*W-a.age*a.v,y=a.y*H+a.age*a.v*.43;
    g.globalAlpha=sin(PI*a.age/1.28);line('#d5ffff',1.5,x,y,x+57,y-24.5);
  }
  g.globalAlpha=1;
  if(m.beam&&z.d>=-.49&&z.d<=-.292){chargeView(z);return;}
  const jolt=m.kind==='fall'?pulse(z.u,.35,.38,.43,.61):m.spot?(m.quick?.28:1)*(1-phase(t-m.when,0,.17)):0;
  const [a,b]=z.fighters,span=abs(a.y-b.y),mid=(a.y+b.y)*.5;
  const zoom=(H>W?1.06:.88)+(m.swing&&!m.quick?.13:.035)*sin(z.u*PI)**2+.023*jolt;
  const stage=z.stage||0;
  const focus=z.focus||0,k=z.fighters[hero];
  const ground=z.moon?groundScale:min(.89,groundScale);
  const scale=mix(mix(min(zoom,H*.86/(span+310),W/(abs(a.x-b.x)+282)),ground,stage),min(H/324,W/245),focus);
  const half=(span*.5+155)*scale,edge=W*.5-scale*141;
  const x=mix(max(-edge-min(a.x,b.x)*scale,min(0,edge-max(a.x,b.x)*scale)),0,stage)-focus*(k.x-45*k.dir*phase(W/H,1.4,1.94))*scale;
  const y=mix(mix(max(half,min(H*.88-half,H*.47+mid*scale))+(27-mid)*scale,H*.88-177*scale,stage),H*.88-177*scale,focus);
  const floor=H*.88;
  if(focus){
    box('#320620'+round(125*focus).toString(16).padStart(2,'0'),0,0,W,H);
    const cx=W*.5+x+scale*k.x;
    const shock=phase(z.u,.36,.67);
    if(shock>0&&shock<1){
      place(cx,floor,0,scale,.105*scale);
      g.globalAlpha=1-shock;
      for(const r of [57,88]){
        g.beginPath();g.arc(0,0,r+shock*285,0,TAU);
        g.lineWidth=12;g.strokeStyle='#ffb97e';g.stroke();
      }
      g.restore();
    }
    for(let i=0;i<32;i++){
      const v=noise(i*13),u=focus*(.23+v*.77);
      const dx=(i%2?1:-1)*(42+noise(i+9)*173)*scale;
      const h=floor-u*(74+170*k.kai+12*sin(i+7*t))*scale;
      oval('#401636',cx+dx,h,6*u*scale,3*u*scale,t*4+i);
      line('#ff9a67',1.4,cx+dx,h,cx+dx+u*scale*3,h-2);
    }
  }
  for(const f of z.fighters){
    const d=clip((floor-y-scale*f.y)/H),w=scale*(f.scale||1)*(79-42*d);
    oval('#260f32a9',W*.5+x+scale*f.x,floor,w,w*.118);
  }
  place(W*.5+x+4*jolt*sin(t*85),y+4*jolt*cos(t*97),0,scale);
  if(z.moon)powerBall(z);
  if(z.bean)krillin(z,scale);
  // Leave a fading pose at takeoff. Streaks point back along the actual dash.
  if(m.ghost){
    const f=z.fighters[m.who],a=m.ghost,dx=a.x-f.x,dy=a.y-f.y;
    const len=hypot(dx,dy),amount=pulse(z.u,.31,.5,.59,.83);
    if(amount>0&&len>8){
      g.globalAlpha=.29*amount;
      fighter(a);
      place(f.x,f.y,atan2(dy,dx));
      for(let i=0;i<31;i++){
        const y=(noise(i*37)-.5)*234,v=noise(i+2),x=16+v*41;
        g.globalAlpha=(.12+.54*v)*amount;
        poly(i%3?white:f.kai?'#ff2747':f.p.hot,x,y,x+len*(.6+v),y,x+4,y+v*4);
      }
      g.restore();g.globalAlpha=1;
    }
  }
  if(k.kai)kaioken(k);
  for(const f of z.fighters)if(!f.kai&&(!z.stage||f.power||f.speed))aura(f);
  g.save();
  for(let i=1;i<trail.length;i++){
    const a=trail[i-1],b=trail[i],u=1-(t-b.birth)/.15;
    g.globalAlpha=u*.43;
    line(b.kai?'#ff2445':b.p.hot,33*u,a.x,a.y,b.x,b.y);
    g.globalAlpha=u*.84;
    line(b.p.light,5*u,a.x,a.y,b.x,b.y);
  }
  g.restore();
  const turn=m.vanish?pulse(z.u,.04,.3,.7,.96):m.swap?pulse(z.u,.41,.49,.51,.59):0;
  for(const f of z.fighters){
    if(turn){
      place(f.x,f.y,f.angle);
      g.globalAlpha=turn;
      for(let i=-8;i<=8;i++){
        const x=60*noise(i+t*22),y=i*11;
        line(i%2?f.p.light:f.p.hot,3,-x-16,y,x+16,y);
      }
      glow(0,0,107,f.p.hot);
      g.restore();
    }
    g.globalAlpha=1-turn;
    fighter(f);
  }
  g.globalAlpha=1;
  if(k.kai){
    place(k.x,k.y,k.angle,k.dir,1);
    glow(-49,72,119,'#ff1726',.63*k.kai);
    glow(58,-62,87,'#ff452c',.32*k.kai);
    for(let j=0;j<17;j++){
      const u=(t*1.35+noise(21*j))%1;
      const dx=(j%2?1:-1)*(31+noise(j)*60)-u*84*k.speed;
      const dy=117-u*(142+133*noise(j*4));
      g.globalAlpha=k.kai*sin(PI*u)*.88;
      poly(j%3?'#ffedb2':'#ff3852',dx,dy,dx+4,dy-9,dx-13*k.speed+9*sin(j+t*6),dy-44);
    }
    g.restore();
  }
  if(z.moon){
    apeStrike(z);
    const {grow,v}=z.moon;
    glow(v.x,v.y-75,206,'#fbf7ff',sin(PI*grow)**16);
  }
  if(z.bean)drawBean(z);
  for(const f of z.fighters){
    const u=(t-f.healed)/.73;
    if(!(u>=0&&u<1))continue;
    g.save();g.globalAlpha=sin(PI*u);
    glow(f.x,f.y,160,'#9fff66',.89);
    for(let j=0;j<21;j++){
      const dx=f.x+81*sin(j*29),dy=f.y+98-210*((u+noise(j))%1);
      line('#c6ff7e',2,dx,dy-7,dx,dy+7);
      line(white,2,dx-4,dy,dx+4,dy);
    }
    g.restore();
  }
  energy(z);
  g.restore();
  for(const r of debris){
    const age=t-r.birth,u=age*490/r.lift;
    const dx=W*.5+x+scale*(r.x+age*r.speed);
    const dy=floor-scale*age*(r.lift-490*age);
    const size=scale*r.size;
    if(r.dust){
      oval('#ffc18942',dx,mix(floor,dy,.37),size*(2+u*4),size*(1-u)*2);
    }else{
      place(dx,dy,r.spin*age,size);
      poly('#482036',-1,-.24,-.24,-.88,.91,-.29,.66,.64,-.56,.89);
      poly('#e38152',-1,-.24,-.24,-.88,.91,-.29,.2,.16);
      g.restore();
    }
  }
  for(let i=0;i<24;i++){
    const v=noise(i*41),x=(noise(i+8)*W+breeze*t*(15+v*25)+11*wind)%(W+120);
    const u=x<0?x+W+120:x;
    oval('#ffc47e4d',u-60,H*(.78+.18*v)+5*sin(i+t),v*20+2,1.45);
  }
}

let ticks=0;
// Sample real playback only. Resizing must never change a move or consume the simulation seed.
let seconds=0,frames=0;
function playback(dt){
  if(!N.EMBED){
    if(document.hidden)return;
    if(budget>450000&&canvas.width*canvas.height>540000){
      seconds+=dt/N.SPEED;frames++;
      if(seconds>=2){
        if(frames<40*seconds){budget=450000;restore();}
        seconds=frames=0;
      }
    }
  }
  advance(dt);
}
function advance(dt){
  ticks+=dt*60;
  while(ticks>=1-1e-8){ticks--;update(1/60);}
}
next();layout();
canvas.addEventListener('contextrestored',restore);
addEventListener('resize',restore);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&N.RM)draw();});
N.log('Goku and Vegeta square off in the wasteland.');
N.stats(counts);
if(N.DEBUG)window.ND={draw,state:()=>({t,move,flight:pose(),counts,condition,debris:debris.length,sparks:sparks.length})};
// A high refresh rate can request several paints of the same simulation step.
let painted=-1;
N.run({update:playback,draw(){
  if(t===painted&&sky&&!N.EMBED)return;
  draw();painted=t;
}});
})();
