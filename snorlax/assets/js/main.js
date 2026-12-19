/* Snorlax, an afternoon under the fruit trees. */
(()=>{
'use strict';
const N=NightCity,{rr,expo,noise}=N;
const {sin,cos,PI,min,max,abs,round}=Math;
const canvas=document.querySelector('#scene');
let g=canvas.getContext('2d',{alpha:false});
let W,H,S,angle,ground,canopy,tree,t=0;
const clamp=x=>max(0,min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const stream=key=>N.sfc32(...N.cyrb128(N.seed+'/'+key));
const meadow=rr(0,2000);
function layer(w,h,paint){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  const prev=g;g=c.getContext('2d');paint();g=prev;
  return c;
}
function oval(c,x,y,w,h=w,a=0){
  g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,a,0,2*PI);g.fill();
}
function path(c,d){
  g.fillStyle=c;g.fill(new Path2D(d));
}
function stroke(c,w,d){
  g.strokeStyle=c;g.lineWidth=w;g.lineCap='round';g.stroke(new Path2D(d));
}
function wash(x,y,r,...colors){
  const grad=g.createRadialGradient(x,y,0,x,y,r);
  colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));
  return grad;
}
function turn(x,y,a){
  g.translate(x,y);g.rotate(a);g.translate(-x,-y);
}
function view(){
  g.translate(W*(.5+.085*angle),H*.5);
  g.scale(S,S);g.rotate(angle);g.translate(-960,-(558+102*angle));
}

// Back through view(), including the rotation on phones. The flight begins beyond the frame.
function meadowPoint(u,v){
  const x=(u-.5-.085*angle)*W/S,y=(v-.5)*H/S;
  return {x:960+cos(angle)*x+sin(angle)*y,y:558+102*angle+cos(angle)*y-sin(angle)*x};
}

// The ground and the overhanging leaves are painted once from separate streams.
function tuft(r,x,y,s,c){
  g.beginPath();g.fillStyle=c;
  for(let j=0;j<8;j++){
    const u=x+(r()-.5)*s*2,v=y+r()*s*.3;
    const a=(r()-.5)*s,b=s*(.3+r()*.72);
    g.moveTo(u,v);g.quadraticCurveTo(u+a*.25,v-b*.64,u+a,v-b);
    g.quadraticCurveTo(u+a*.41+s*.1,v-b*.34,u+.23*s,v);
  }
  g.fill();
}
function flower(r,x,y,size,c){
  g.save();g.translate(x,y);g.rotate(r()*.9);g.scale(size,size*.84);
  oval('#56934970',0,5,14,12);
  for(let j=0;j<5;j++){
    g.rotate(2*PI/5);oval(c,0,7,5,8);oval('#ffffff96',0,10,3,4);
  }
  oval('#f9b444',0,0,4.8);oval('#fff087',-1,-1,3);
  g.restore();
}
const fruitTones=[['#ffa056','#ef5743','#ad3053'],['#ffe679','#f6bd3a','#d1782a'],['#95d8ff','#4999dd','#435fa4']];
function fruit(x,y,s,i){
  g.save();g.translate(x,y);g.scale(s,s);
  oval('#2a623b51',7,13,30,17,-.14);
  const [a,b,c]=fruitTones[i];
  oval(wash(-9,-12,35,a,b,c),0,0,24,23);
  oval('#fffcca99',-12,-9,6,3,-.8);
  stroke('#7f4a29',3,'M0 -19 Q-3 -30 1 -34');
  oval('#39723f',10,-25,13,5,-.53);oval('#7fc63c',9,-27,11,3,-.56);
  g.restore();
}
function basket(x,y){
  g.save();g.translate(x,y);g.rotate(-.43);
  oval('#38753577',12,9,150,105);
  path('#995637','M-127 -82 L124 -82 L112 84 L-123 84Z');
  path('#d0884a','M-127 -89 H127 V49 H-127Z');
  path('#834834','M-116 -76 H113 V40 H-116Z');
  for(let j=0;j<3;j++)for(let i=0;i<5;i++)fruit(i*42-88,j*43-48,.96,(i+2*j)%3);
  for(let i=0;i<4;i++)stroke('#bf8046',9,`M-115 ${50+9*i} H112`);
  stroke('#f4bd7a',12,'M-126 -83 H123 V44 H-126Z');
  g.restore();
}
function lawn(){
  const r=stream('meadow');
  const patch=['#ffff8e35','#c5ff8938','#57bc5b22','#39ae6d20','#6edc6925'];
  g.fillStyle=wash(W*.29,H*.25,max(W,H)*.81,'#c9f982','#94e77b','#70cc79');
  g.fillRect(0,0,W,H);
  const area=W*H/(S*S);
  for(let i=0;i<area/7200;i++){
    const x=r()*W,y=r()*H,s=S*(40+r()*156);
    const c=patch[Math.floor(r()*patch.length)];
    for(let j=0;j<6;j++)oval(c,x+s*(r()-.5),y+s*.65*(r()-.5),s*r()*.46,s*r()*.29,-.2);
  }
  for(let i=0;i<area/2550;i++)tuft(r,W*r(),H*r(),S*(9+r()**2*40),patch[Math.floor(r()*patch.length)]);
  for(let i=0;i<area/68000;i++){
    const x=W*r(),y=H*r(),c=r()<.25?'#ffb5c3':'#fffde1';
    for(let j=0;j<8;j++)flower(r,x+S*(r()-.5)*139,y+S*(r()-.5)*75,S*(.28+r()*.62),c);
  }
  g.save();
  if(angle>.25){
    g.translate(W*.75,H*.193);g.scale(S,S);g.rotate(.76);basket(0,0);
  }
  g.restore();
  g.save();view();
  if(angle<=.25)basket(31,296);
  for(const [x,y,s,i] of [[168,62,.91,0],[1720,375,1.68,1],[1846,330,1,2],[1582,143,.82,0],
      [188,1201,1.1,2],[548,1281,1.33,1],[1411,1390,1,0],[76,897,1.12,0],[513,34,.81,2]]){
    fruit(x,y,s,i);
    tuft(r,x,y+26*s,s*17,'#3e98395c');
  }
  for(let j=0;j<95;j++){
    const x=960+1030*cos(j*2.4),y=616+657*sin(j*2.4);
    tuft(r,x,y,r()*43+10,'#36895975');
  }
  for(let j=0;j<38;j++)flower(r,1150+r()*220,29+r()*86,.48+r(),j%4?'#fffde1':'#ffabc3');
  // Back, weight on the grass and the far paw behind the shoulder.
  g.save();g.translate(6,23);
  path('#21564267','M194 453 Q230 559 302 569 L406 648 Q100 964 225 1119 Q267 1155 636 995 Q818 1233 1109 1192 C1318 1226 1488 1063 1562 870 Q1799 801 1790 557 Q1738 433 1521 475Z');
  g.restore();
  path(wash(997,418,794,'#33799a','#2f678d','#213757'),
    `M575 505 Q735 120 970 122 C1244 120 1528 294 1592 536 C1696 853 1464 1162 1097 1199 Q832 1242 631 978 L466 932Z`);
  path(blue,'M634 343 Q707 205 871 122 L915 311 L616 572 L503 635Z');
  g.restore();
}
function foliage(){
  const r=stream('shadow');
  for(let i=0;i<161;i++){
    const x=r()*1330,y=r()*1160;
    if(x+(.34+.12*sin(y*.015))*y<390||y-x>180)continue;
    for(let j=0;j<29;j++){
      const u=x+(r()-.5)*114,v=y+(r()-.5)*118;
      oval('#282244',u,v,11+r()*17,6+r()*13,r()*PI);
    }
  }
  g.globalCompositeOperation='destination-in';
  oval(wash(730,327,704,'#fff','#fff','#ffffffed','#ffffff00'),730,327,705);
}
// Branches on the camera side of the picture frame the patch of sunlight.
function crown(){
  const r=stream('branches');
  const colors=['#193d42','#195053','#126062','#237265','#439459','#79b84f'];
  for(let j=0;j<34;j++){
    const x=92+r()*798,y=x*.31+r()*119-35;
    for(let k=0;k<87;k++){
      const u=x+95*(r()+r()-1),v=y+60*(r()+r()-1);
      const a=r()*PI;
      const c=colors[min(5,max(0,Math.floor((y-v)/18+r()*2+1)))];
      oval(c,u,v,12+r()*27,8+r()*16,a);
      if(k%4===0)oval('#b4ed6829',u-5,v-5,14,5,a);
    }
  }
  for(let i=0;i<625;i++){
    const x=45+r()*854,y=r()*(49+.34*x);
    const k=Math.floor(2+r()*3);
    oval(colors[k],x,y,15+17*r(),12+r()*8,-.8);
    oval(colors[k+1],x-8,y-6,12,8,-.8);
  }
  for(let i=0;i<16;i++)fruit(441+r()*448,r()*100+138,.53+r()*.36,0);
}
function branches(x,y,scale,rot){
  g.save();g.translate(x,y);g.rotate(rot);g.scale(scale,scale);
  g.drawImage(tree,-864,-175,1000,512);
  g.restore();
}
function layout(){
  const d=min(devicePixelRatio||1,Math.sqrt(921600/(innerWidth*innerHeight)))*(N.LOWQ?.77:1);
  W=canvas.width=max(1,round(innerWidth*d));
  H=canvas.height=max(1,round(innerHeight*d));
  angle=.77*smooth((1-W/H)*2.4);
  S=min(W/(1930-338*angle),H/(1090+1010*angle));
  ground=layer(W,H,lawn);
  if(!canopy)canopy=layer(740,590,()=>{g.scale(.5,.5);foliage();});
  if(!tree)tree=layer(640,328,()=>{g.scale(.64,.64);crown();});
}

const blue='#17365b',navy='#182f51',cream='#fff7e5',face='#51465a';
function nail(x,y,a,s=1){
  g.save();g.translate(x,y);g.rotate(a);g.scale(s,s);
  path('#25456358','M-18 4 Q-15 -16 0 -16 Q18 -15 20 8 L1 31Z');
  path('#d2ccd0','M-18 1 Q-14 -17 1 -17 Q16 -16 18 2 Q11 17 0 26 Q-14 19 -18 1');
  path('#fffdf4','M-18 1 Q-15 -16 0 -16 Q10 -16 13 -8 Q-1 -5 0 24 Q-12 18 -18 1');
  g.restore();
}
function foot(x,y,a,k){
  g.save();g.translate(x,y);g.rotate(a);g.scale(k,k);
  path(navy,'M-94 -79 Q-47 -223 39 -193 Q110 -191 111 41 Q105 170 38 217 C-74 211 -125 96 -94 -79');
  const pad='M-77 -122 C-88 -40 -107 150 -34 194 C21 222 69 192 94 120 C135 -13 111 -193 38 -202 Q-34 -221 -77 -122Z';
  path(wash(-45,-30,226,'#fff9e5','#f8eac9','#d5b787'),pad);
  oval('#b38062',75,27,31,99,-.04);
  oval('#cc9577',64,6,19,72,.02);
  nail(42,-182,-2.9,1.48);nail(3,-138,-3,1.51);nail(-21,-61,3.03,1.57);
  g.restore();
}
function head(twitch,sigh){
  g.save();turn(349,435,twitch*.12);
  path(wash(326,389,203,'#336789','#234977','#162942'),
    'M358 340 Q244 381 204 444 Q177 499 332 578 L435 474Z');
  path('#193a62','M206 433 Q236 486 327 504 L332 566 Q165 490 206 433');
  g.restore();
  g.save();turn(466,252,-.25*twitch);
  path(wash(487,173,123,'#4c7a97','#29567c'),'M389 272 Q421 186 458 154 Q502 133 601 217Z');
  g.restore();
  path(wash(425,223,435,'#447ca1','#23577d','#1c3558'),
    'M415 654 Q264 571 303 374 Q315 285 414 225 Q485 165 615 186 Q701 200 751 284 L594 614Z');
  path(cream,'M712 277 C630 155 458 176 444 244 C267 311 325 451 351 499 Q406 603 539 574 L704 614 L770 303Z');
  path('#faefd9','M712 276 Q667 295 662 373 Q706 279 799 246Z');
  path('#f3e3c5','M468 579 Q530 559 586 501 Q567 560 550 616 L514 575Z');
  stroke(face,7.5,'M387 396 Q411 347 451 312 M517 250 Q550 218 581 211');
  g.save();g.translate(545,325);g.rotate(-.821);
  const teeth='M-66 -5 Q-62 -41 -44 -1Z M44 0 Q55 -38 62 -3Z';
  path('#fff',teeth);stroke('#cdb9ae',2.1,teeth);
  path('#b76b63',`M-69 -5 Q-7 9 66 -4 Q9 ${9+34*sigh} -69 -5`);
  stroke('#453947',4.7,`M-69 -5 Q-7 ${9+4*sigh} 66 -4 Q9 ${9+35*sigh} -69 -5`);
  g.restore();
  for(const [x,y] of [[453,426],[619,267]]){
    g.save();g.translate(x,y);g.rotate(-.79);g.scale(1,.44);
    oval(wash(0,0,52,'#ff94603a','#ffad6900'),0,0,52);g.restore();
  }
}
function snorlax(p){
  const b=p.rise;
  g.save();g.translate(0,-b*.2);
  head(p.twitch,p.sigh);
  g.restore();
  // Move the top, sides and highlight of the belly while the lower edge rests on the ground.
  const belly=`M655 ${336-b*.18} Q774 ${180-b} 1035 ${178-b}
    C1321 ${152-b} ${1550+b*.6} ${305-b} ${1510+b*.46} 581
    C1486 754 1299 832 1173 924 Q980 1023 787 879 Q632 776 574 660
    L546 ${552-b*.2} Q586 405 655 ${336-b*.18}Z`;
  path(wash(971,317-b,680,'#fff9ed','#fff7e8','#ffefd7','#d8cbb6'),belly);

  // The near arm sprawls across the grass.
  g.save();turn(473,769,.012*sin(t*.76));
  path(wash(457,619,500,'#447ca3','#296994','#2a5780','#1e375b'),
    'M506 574 Q621 638 629 940 Q506 1027 290 1107 Q200 1150 205 1027 C204 913 368 643 506 574Z');
  path('#1d376257','M210 1049 C279 1099 427 989 594 839 Q615 908 651 974 C365 1077 196 1201 210 1049');
  path('#205076','M374 702 Q459 603 506 574 Q556 593 558 662 Q460 636 374 702Z');
  for(let j=0;j<5;j++)nail(210+j*30,1053+37*sin(j*.82)-j*7,.84-j*.08,1.07);
  g.restore();
  foot(1670,697,.43+p.toe*.095,.98);
  foot(1283,1164,.94+.018*sin(t*1.2),1.19);
  g.save();g.translate(0,-b*.78);turn(962,167,p.pawTurn);
  path(blue,'M707 264 Q750 213 834 164 L1050 105 Q1100 128 1108 180 L1054 182 Q993 283 850 218 Q810 216 776 244 L738 257Z');
  path(wash(882,155,189,'#5686a4','#33698d','#214873'),
    'M817 193 Q808 97 906 56 C1000 22 1113 101 1056 178 Q979 295 817 193Z');
  path('#1b4068','M826 174 Q981 206 1039 120 L1069 168 Q1010 297 826 207Z');
  for(let j=0;j<5;j++)nail(819+j*44,181+28*sin(j*.64),.5-j*.21,j===0?.72:1);
  g.restore();
}

const counts={breaths:0,twitches:0,leaves:0,gusts:0};
let breath=rr(0,.09),period=rr(4,5.5),depth=rr(26,48),twitch=-5,toe=-3;
let nextEar=rr(1.5,3.4),nextToe=expo(6),nextLeaf=rr(.25,1.8),nextGust=rr(2.7,6.2);
let wind=0,waft=0,gust=null,butterfly,nextVisit=rr(7,18);
const leaves=[];
const pollen=Array.from({length:51},()=>({x:N.R(),y:N.R(),phase:rr(0,20),s:rr(.5,1.4)}));
const tones=[
  ['#ffcf50','#d88424'],['#a7d849','#568e31'],['#f78c44','#c65527'],
  ['#66ca6b','#309352'],['#dbde52','#81af3b']
];
function shed(n){
  // One bough lets go in stages. Mass and curl decide where each leaf ends up.
  const x=rr(290,1600),y=rr(258,990),vx=rr(-67,67);
  const branch=wind>.16?rr(.02,.38):rr(.56,.99);
  for(let i=0;i<n;i++){
    const height=rr(462,618);
    leaves.push({start:t+rr(.09,.37)*i,x:x+rr(-136,136),y:y+rr(-138,138),
      branch:branch+rr(-.07,.07),height,z:height,vx:vx+rr(-62,62),vy:rr(-52,52),vz:rr(-96,-68),
      phase:rr(0,20),curl:rr(2.3,4.4),a:rr(-PI,PI),spin:rr(-1.1,1.1),
      size:rr(.4,.79),weight:rr(.51,.97),color:N.pick(tones),life:rr(14,33),rest:0,bounces:0});
  }
  counts.leaves+=n;
  N.log(n===1?'A leaf breaks free.':n===2?'Two leaves tumble together.':'A shower of leaves rustles overhead.');
}
function windAt(x,y){
  return wind+.23*(noise(t*.89+x*.0017-y*.0009)-.5);
}
function flutter(l,dt){
  const breeze=windAt(l.x,l.y),f=l.phase+t*l.curl;
  if(!l.exit&&t-l.start>l.life&&abs(breeze)>.36){
    l.exit={x:Math.sign(breeze)*rr(187,310),y:rr(-97,97)};
  }
  if(l.rest){
    const tickle=((l.x-526)/147)**2+((l.y-325)/119)**2<1;
    const exhale=breath>.45&&breath<.7&&tickle;
    const wobble=l.y>305&&l.y<890&&l.x>660&&l.x<1450&&breath>.18&&breath<.32;
    if(!exhale&&!l.exit&&abs(breeze)<.19+.63*l.weight){
      if(t<l.rest||(!wobble&&abs(breeze)<.16))return;
      l.vx=110*breeze+(wobble?(l.x-1020)*.41:0);
      l.vy=wobble?(l.y-496)*.34:0;
      l.vz=rr(29,53);l.z=1;l.rest=0;
      return;
    }
    if(exhale){
      twitch=t;counts.twitches++;
      N.log('A soft snort sends a leaf spinning.');
    }
    l.rest=0;
    l.vx=exhale?rr(-220,-100):breeze*240+rr(-50,50);
    l.vy=exhale?rr(-225,-124):rr(-77,77);
    l.vz=rr(94,164)+abs(breeze)*112;
    l.spin=rr(-2,2);
  }
  const air=clamp(l.z/90),lift=max(0,abs(breeze)-.35);
  const drift=(l.exit?.x||0)+(l.exit?82:164)*breeze/l.weight;
  l.vx+=(drift+136*sin(f)-l.vx)*dt*1.5;
  l.vy+=((l.exit?.y||0)+69*cos(.66*f)+59*breeze*sin(l.phase)-l.vy)*dt*1.1;
  const fall=l.exit?66:236*l.weight;
  l.vz+=(-fall+78*cos(2*f)+138*lift-l.vz*1.29)*dt;
  if(!l.bounces)l.vz=min(-26,l.vz);
  l.x+=l.vx*dt;l.y+=l.vy*dt;l.z+=l.vz*dt;
  l.a+=(l.spin+1.1*breeze+.9*sin(f))*dt*(.27+.73*air);
  if(l.z<=0){
    l.z=0;
    if(l.exit)l.vz=rr(12,56);
    else if(l.bounces++<2&&l.vz<-78&&N.chance(.58)){
      l.vz*=-rr(.18,.46);
    }else{
      const belly=((l.x-1034)/455)**2+((l.y-536)/376)**2<1;
      l.rest=t+rr(4,19);
      if(belly&&l.bounces<=2)N.log('A leaf rides the rise of the belly.');
      if(((l.x-318)/120)**2+((l.y-480)/120)**2<1){twitch=t;counts.twitches++;}
      if(((l.x-1670)/126)**2+((l.y-676)/190)**2<1)toe=t;
    }
  }
}
function update(dt){
  t+=dt;breath+=dt/period;
  if(breath>=1){
    counts.breaths++;breath-=1;
    period=rr(3.9,6.6);depth=rr(27,55);
  }
  if(t>=nextEar){
    nextEar=t+3+expo(9);twitch=t;
    counts.twitches++;N.log('One ear flicks in the breeze.');
  }
  if(t>=nextToe){toe=t;nextToe=t+5+expo(12);}
  if(t>=nextGust){
    const duration=rr(2.1,6.5);
    gust={start:t,duration,strength:rr(.45,1.13)*N.pick([-1,1])};
    nextGust=t+duration+1.2+expo(6);
    counts.gusts++;
    if(N.chance(.42))shed(N.ri(3,8));
    else N.log('The breeze ripples through the grass.');
  }
  const u=gust?clamp((t-gust.start)/gust.duration):0;
  wind=.54*(noise(meadow+t*.18)-.5)+(gust?gust.strength*sin(PI*u)**2:0);
  waft+=dt*wind;
  if(t>=nextLeaf){
    shed(N.pick([1,1,2,2,N.ri(3,6)]));
    nextLeaf=t+3+expo(8);
  }
  for(let i=leaves.length-1;i>=0;i--){
    const l=leaves[i],age=t-l.start;
    if(age<0)continue;
    flutter(l,dt);
    if(l.x < -2900||l.x>4820||l.y < -3180||l.y>4300)leaves.splice(i,1);
  }
  if(!butterfly&&t>=nextVisit){
    const perch=leaves.filter(l=>l.rest&&l.x>162&&l.x<1740&&l.y>124&&l.y<940);
    if(perch.length&&abs(wind)<.32){
      const land=t+rr(3.1,5.1);
      butterfly={leaf:N.pick(perch),start:t,land,side:N.pick([-1,1]),inY:rr(.1,.88),outY:rr(.07,.85),
        tone:N.pick(['#67dbff','#b497ff','#ffb349']),leave:land+rr(1.6,5),flight:rr(3.8,6)};
      N.log('A butterfly flutters down towards a leaf.');
    }
    nextVisit=t+2;
  }
  if(butterfly){
    const b=butterfly;
    if(t<b.leave&&(!b.leaf.rest||abs(wind)>.48))b.leave=t;
    if(t<=b.leave){b.x=b.leaf.x;b.y=b.leaf.y;}
    if(t>b.leave+b.flight){butterfly=null;nextVisit=t+7+expo(18);}
  }
  N.stats(counts);
}
function pose(){
  const wave=sin(PI*breath)**2;
  const rise=depth*wave;
  return {rise,pawTurn:.018*sin(t),twitch:sin((t-twitch)*18)*(1-smooth((t-twitch)/.75)),
    toe:sin((t-toe)*8)*(1-smooth((t-toe)/1.5)),sigh:wave**2*(depth-27)/28};
}
// A resting leaf and its visitor move with the same patch of fur.
function surface(x,y,p){
  const belly=smooth(2-2*(((x-1035)/492)**2+((y-543)/421)**2));
  const head=smooth(1-((x-490)/221)**2-((y-367)/211)**2);
  const paw=smooth(3-3*(((x-940)/147)**2+((y-142)/106)**2));
  const foot=smooth(3-3*(((x-1670)/132)**2+((y-697)/203)**2));
  const rise=p.rise*((belly*clamp((964-y)/766)+.2*head)*(1-paw)+.78*paw);
  const a=.095*p.toe*foot,b=p.pawTurn*paw;
  return {x:x-a*(y-697)-b*(y-167),y:y-rise+a*(x-1670)+b*(x-962),tilt:a+b-.002*rise};
}
function visitor(b,p){
  const approach=1-smooth((t-b.start)/(b.land-b.start)),leave=smooth((t-b.leave)/b.flight);
  const arrive=approach*(1-leave),flight=arrive+leave;
  const spot=surface(b.x,b.y,p);
  const from=meadowPoint(.5-.59*b.side,b.inY),to=meadowPoint(.5+.59*b.side,b.outY);
  const sweep=sin(PI*flight);
  const x=spot.x+(from.x-spot.x)*arrive+(to.x-spot.x)*leave+sweep*(97*sin(3*t)+121*wind);
  const y=spot.y+(from.y-spot.y)*arrive+(to.y-spot.y)*leave-sweep*(152+66*cos(4*t));
  if(N.DEBUG&&(t-b.start<1/60||b.leave+b.flight-t<1/60)){
    const point=g.getTransform().transformPoint({x,y});
    console.assert(point.x<0||point.x>W,'Butterfly must cross the edge of the meadow');
  }
  const lift=clamp(flight*5);
  g.save();
  oval('#362f6026',x+4+24*lift,y+5+34*lift,21,8);
  g.translate(x,y);g.rotate(b.side*(1.25+.32*sin(t*3))+.46*sweep*sin(4*t));
  const spread=.78+.17*sin(t*3.7)+lift*(.39*sin(t*26)-.18);
  for(const side of [-1,1]){
    g.save();g.scale(side*spread,1);
    oval('#392c62',16,-7,22,12,-.64);
    oval(b.tone,15,-7,17,9,-.64);
    oval('#392c62',12,8,13,9,.36);
    oval(b.tone,11,8,9,7,.36);
    oval('#fffbef',25,-16,3.5);oval('#fff8d7',15,9,2.4);
    g.restore();
  }
  oval('#342042',0,0,3,12);g.restore();
}
function leafAt(l,p){
  if(t<l.start)return;
  const air=clamp(l.z/190),f=l.phase+t*l.curl;
  const spot=surface(l.x,l.y,p);
  // As it falls the leaf loses the offset between its branch and its drift over the ground.
  const approach=l.bounces?0:(l.z/l.height)**1.38;
  const branch=approach?meadowPoint(l.branch,-.09):spot;
  const sway=air*(1-approach);
  const x=spot.x+(branch.x-spot.x)*approach+36*sway*sin(f);
  const y=spot.y+(branch.y-spot.y)*approach+sway*(18*cos(2*f)-l.z*.36);
  const turn=l.a+air*.57*sin(f)+(1-air)*spot.tilt;
  const size=l.size*(1+.19*air),fold=1-.74*air*sin(f+.3)**2;
  if(N.DEBUG&&t-l.start<1/60)console.assert(g.getTransform().transformPoint({x,y}).y<0,'Leaf must enter from above');
  const blade='M-56 9 Q-23 -47 50 -6 Q18 36 -56 9';
  // Light comes from the upper left. A high leaf casts only a diffuse, faint shadow.
  const shade=1-smooth(l.z/225);
  if(shade){
    g.save();
    g.translate(x+3+.19*l.z,y+4+.31*l.z);g.rotate(turn);
    g.scale(size,size*fold);
    g.globalAlpha=shade;
    oval('#49364513',0,0,54+14*air,17+16*air);
    g.globalAlpha=shade*shade;
    path('#472b3d34',blade);
    g.restore();
  }
  g.save();g.translate(x,y);g.rotate(turn);g.scale(size,size*fold);
  path(l.color[1],blade);
  path(l.color[0],'M-56 9 Q-23 -47 50 -6 Q3 -14 -56 9');
  stroke('#51452491',2.8,'M-68 15 Q-19 -9 46 -6 M-17 -3 L5 14 M-4 -5 L16 -18');
  g.restore();
  if(N.DEBUG&&l.rest)console.assert(l.z===0&&y===spot.y&&x===spot.x,'Leaf lost contact');
}
// Seed tufts outside the silhouette. The tip bends while the root stays in the soil.
const blades=Array.from({length:210},()=>({x:rr(-340,2290),y:rr(-350,1590),h:rr(13,53)}))
  .filter(({x,y})=>((x-995)/900)**2+((y-587)/626)**2>1.14&&(x>650||y<332||x<148||y>1140));
function grass(){
  g.fillStyle='#438a4466';g.beginPath();
  for(const {x,y,h} of blades){
    const bend=h*windAt(x,y)*.76;
    for(let i=-1;i<=1;i++){
      g.moveTo(x+i*6,y);
      g.quadraticCurveTo(x+i*8,y-h*.48,x+h*.38*i+bend,y-h);
      g.quadraticCurveTo(x+i*8+4,y-h*.48,x+i*6+5,y);
    }
  }
  g.fill();
}
function draw(){
  const p=pose();
  g.drawImage(ground,0,0);
  g.save();view();
  grass();
  snorlax(p);
  const sway=.017*sin(t*1.13)+.06*(noise(t*.44)-.5)+.058*wind;
  g.save();turn(1940,-32,sway);
  g.globalAlpha=.22+.055*(noise(t*.39+meadow)-.5)+.025*wind;
  g.drawImage(canopy,938+29*wind,-148,1480,1180);
  g.restore();
  for(const l of leaves)leafAt(l,p);
  if(butterfly)visitor(butterfly,p);
  g.restore();
  branches(W*1.04,-6,S*(.86+1.45*angle),sway);
  if(angle>.1)branches(-W*.13,H*1.04,S*angle*2,PI+sway);
  for(const m of pollen){
    const u=m.x+t*.009+waft*m.s*.106;
    const x=W*(u-Math.floor(u))+11*sin(t*.84+m.phase);
    const y=H*m.y+36*wind*m.s+27*cos(t*.99+m.phase);
    g.globalAlpha=(.5+.5*sin(t*1.43+m.phase))**2;
    oval('#fffdebbe',x,y,1.1+S*3);
  }
  g.globalAlpha=1;
}
layout();addEventListener('resize',()=>{layout();draw();});
if(N.DEBUG)window.SL={draw,state:()=>({t,breath,counts,leaves,nextLeaf,wind,gust,butterfly,...pose()})};
N.log('A quiet patch of grass under the fruit tree.');
// Carry partial ticks between frames so display speed cannot reorder seeded events.
let ticks=0;
function advance(dt){
  ticks+=dt*60;
  while(ticks>=1-1e-8){ticks--;update(1/60);}
}
N.run({update:advance,draw});
})();
