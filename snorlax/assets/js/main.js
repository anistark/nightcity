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
  g.save();g.translate(0,-b*.78);turn(962,167,.018*sin(t));
  path(blue,'M707 264 Q750 213 834 164 L1050 105 Q1100 128 1108 180 L1054 182 Q993 283 850 218 Q810 216 776 244 L738 257Z');
  path(wash(882,155,189,'#5686a4','#33698d','#214873'),
    'M817 193 Q808 97 906 56 C1000 22 1113 101 1056 178 Q979 295 817 193Z');
  path('#1b4068','M826 174 Q981 206 1039 120 L1069 168 Q1010 297 826 207Z');
  for(let j=0;j<5;j++)nail(819+j*44,181+28*sin(j*.64),.5-j*.21,j===0?.72:1);
  g.restore();
}

const counts={breaths:0,twitches:0,leaves:0};
let breath=rr(0,.09),period=rr(4,5.5),depth=rr(26,48),twitch=-5,toe=-3;
let nextEar=rr(1.5,3.4),nextToe=expo(6),nextLeaf=rr(.3,2.4),leaf=null;
const pollen=Array.from({length:51},()=>({x:N.R(),y:N.R(),phase:rr(0,20)}));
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
  if(t>=nextLeaf){
    const fall=rr(3.1,4.6),rest=rr(4,8);
    leaf={start:t,x:rr(904,1120),y:rr(435,599),fall,rest,angle:rr(-.9,.45),gold:N.chance(.28)};
    nextLeaf=t+fall+rest+5+expo(8);
    N.log('A leaf tumbles down from the tree.');
  }
  if(leaf){
    const age=t-leaf.start;
    if(!leaf.landed&&age>=leaf.fall){
      leaf.landed=true;counts.leaves++;N.log('The leaf settles and rises with each breath.');
    }
    if(age>leaf.fall+leaf.rest+4)leaf=null;
  }
  N.stats(counts);
}
function pose(){
  const wave=sin(PI*breath)**2;
  const rise=depth*wave;
  return {rise,twitch:sin((t-twitch)*18)*(1-smooth((t-twitch)/.75)),
    toe:sin((t-toe)*8)*(1-smooth((t-toe)/1.5)),sigh:wave**2*(depth-27)/28};
}
function leafAt(p){
  const a=t-leaf.start,land=clamp(a/leaf.fall),fly=clamp((a-leaf.fall-leaf.rest)/4);
  const lift=1-land;
  const x=leaf.x+855*lift+141*sin(land*PI*4)*lift-1250*fly;
  const y=leaf.y-581*lift+76*sin(land*PI*5)*lift-320*fly-135*sin(PI*fly*3)-p.rise*.49;
  g.save();g.translate(x,y);g.rotate(leaf.angle+lift*11+fly*13-.003*p.rise);
  g.globalAlpha=smooth(land*4)*(1-smooth((fly-.63)/.36));
  oval('#62391931',7+lift*74,10+lift*53,54,19,-.14);
  g.scale(1,1-.67*sin(9*lift+8*fly)**2);
  path(leaf.gold?'#d8922e':'#599532','M-56 9 Q-23 -47 50 -6 Q18 36 -56 9');
  path(leaf.gold?'#ffcc52':'#96c943','M-56 9 Q-23 -47 50 -6 Q3 -14 -56 9');
  stroke('#658b28',3,'M-68 15 Q-19 -9 46 -6 M-17 -3 L5 14 M-4 -5 L16 -18');
  g.restore();
  if(N.DEBUG&&land===1&&!fly)console.assert(abs(y+p.rise*.49-leaf.y)<.01,'Leaf lost contact');
}
function draw(){
  const p=pose();
  g.drawImage(ground,0,0);
  g.save();view();
  snorlax(p);
  if(leaf)leafAt(p);
  // A moving canopy casts one continuous shadow over the grass, belly and feet.
  g.globalAlpha=.22+.03*sin(t*.7);
  g.drawImage(canopy,891+93*noise(t*.39+meadow)+16*cos(1.7*t),-148+46*sin(.58*t),1480,1180);
  g.restore();
  const sway=.017*sin(t*1.13)+.06*(noise(t*.44)-.5);
  branches(W*1.04,-6,S*(.86+1.45*angle),sway);
  if(angle>.1)branches(-W*.13,H*1.04,S*angle*2,PI+sway);
  for(const m of pollen){
    const x=W*((m.x+t*.021)%1)+11*sin(t*.84+m.phase),y=H*m.y+27*cos(t*.99+m.phase);
    g.globalAlpha=(.5+.5*sin(t*1.43+m.phase))**2;
    oval('#fffdebbe',x,y,1.1+S*3);
  }
  g.globalAlpha=1;
}
layout();addEventListener('resize',()=>{layout();draw();});
if(N.DEBUG)window.SL={draw,state:()=>({t,breath,counts,leaf,nextLeaf,...pose()})};
N.log('A quiet patch of grass under the fruit tree.');
// Carry partial ticks between frames so display speed cannot reorder seeded events.
let ticks=0;
function advance(dt){
  ticks+=dt*60;
  while(ticks>=1-1e-8){ticks--;update(1/60);}
}
N.run({update:advance,draw});
})();
