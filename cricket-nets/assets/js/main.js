// Cricket Nets. Distances are metres from the batter, with z increasing towards the camera.
(()=>{
'use strict';
const N=NightCity,{rr,ri,expo,fbm,noise,pick}=N;
const cv=document.getElementById('scene'),ctx=cv.getContext('2d',{alpha:false});
const qs=new URLSearchParams(location.search);
const shots=['drive','block','flick','pull'];
const debugShot=N.DEBUG&&qs.get('shot');
const salt=ri(1,2147483647);
function stream(id){
  const r=N.sfc32(salt,id,Math.imul(id,7919),salt^id);
  for(let j=0;j<12;j++)r();
  return r;
}
const round=Math.round, mix=(a,b,t)=>a+(b-a)*t;
function ease(a,b,x){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
}
const H=512, lane=4.3, eye=2.26, horizon=222;
const scale=z=>32*27/(27-z);
const X=(x,z)=>W/2+(x+.56-.041*z)*scale(z);
const Y=(h,z)=>horizon+(eye-h)*scale(z);
const ink='#091725',gold='#ffcc34',ice='#d6ffef';
let W,g,base,mesh,windows,lights,visibleLanes,zoom=1;
function box(x,y,w,h,col){
  g.fillStyle=col;
  g.fillRect(round(x*zoom),round(y*zoom),round(w*zoom),round(h*zoom));
}
function line(x,y,u,v,col,d=1){
  const n=Math.max(1,Math.ceil(zoom*Math.max(Math.abs(u-x),Math.abs(v-y))));
  d=Math.max(1/zoom,d);
  g.fillStyle=col;
  const size=round(d*zoom),offset=(d-1)*.5;
  for(let i=0;i<=n;i++){
    g.fillRect(round((mix(x,u,i/n)-offset)*zoom),round((mix(y,v,i/n)-offset)*zoom),size,size);
  }
}
function oval(x,y,w,h,col){
  g.fillStyle=col;
  for(let i=-Math.floor(h*zoom)/zoom;i<=h;i+=1/zoom){
    const a=w*Math.sqrt(1-(i/(h+.35/zoom))**2);
    g.fillRect(round((x-a)*zoom),round((y+i)*zoom),round(a*2*zoom)+1,1);
  }
}
function glow(x,y,r,col){
  const light=g.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,col);light.addColorStop(.24,col+'55');light.addColorStop(1,col+'00');
  box(x-r,y-r,r*2,r*2,light);
}
function gradient(top,bottom,...colors){
  const fill=g.createLinearGradient(0,top,0,bottom);
  colors.forEach((c,i)=>fill.addColorStop(i/(colors.length-1),c));
  return fill;
}

// The moon sits inside the gap between the two poles, even on a phone.
const moon=stream(71);
const moonX=-28+moon()*73,moonY=54+moon()*24,radius=15+moon()*6;
let sky,stars,clouds,skyline,train,meteor;
function night(){
  const r=stream(95),mx=round(W/2+moonX),my=round(moonY);
  box(0,0,W,200,gradient(0,173,'#080e30','#162578','#394ac0','#965cc7','#ff847e'));
  glow(mx,my,135,'#598bff');
  glow(mx,my,66,'#b4deff');
  glow(mx,my,38,'#fbf4da');
  stars=[];
  for(let i=0;i<W*.65;i++){
    const x=round(r()*W),y=round(r()**1.3*140);
    if(Math.hypot(x-mx,y-my)<radius+2)continue;
    const power=r();
    box(x,y,1,1,power<.6?'#97bdff85':'#f3edff');
    if(power>.94)stars.push({x,y,phase:r()*90});
  }
  for(let y=-22;y<=22;y++)for(let x=-22;x<=22;x++){
    const dist=Math.hypot(x,y);
    if(dist>radius)continue;
    const n=fbm(Math.floor(x/4)+Math.floor(y/4)*13+41)+r()*.12+.13;
    box(mx+x,my+y,1,1,dist>radius-1?'#ebf9ff':n<.4?'#ffe2b4':n<.62?'#fff2cf':'#fffdf1');
  }
  // Broken cloud banks with a mauve rim facing the city lights.
  clouds=[];
  const save=g;
  for(let i=0;i<Math.ceil(W/98)+2;i++){
    const y=round(82+r()*51),w=round(75+r()*125),h=round(w*(.08+r()*.09));
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    g=c.getContext('2d');
    for(let x=0;x<w;x++){
      const u=x/w,t=Math.sin(u*Math.PI),f=x*.037+i*31;
      const top=h*(.76-t*(fbm(f)*.87+.16*noise(f*6)));
      const bottom=h*(.72+.25*t*fbm(f+23));
      for(let j=round(top);j<bottom;j++){
        const k=(bottom-j)/h+.13*(fbm(f+j*.16)-.5);
        box(x,j,1,1,k<.06?'#f588aa':k<.13?'#ae68bb':k<.22?'#6e57aa':'#393c89');
      }
      if(r()<.16)box(x,bottom+2+r()*2,r()*11,1,'#fda1bfaa');
    }
    clouds.push({c,x:r()*(W+w)-w,y,v:.45+r()*.9});
  }
  g=save;
}

function city(){
  // Each block keeps its place relative to the crease when the window changes size.
  for(let row=0;row<3;row++){
    const step=[17,26,36][row],count=Math.ceil(W/(2*step))+1;
    for(let i=-count;i<=count;i++){
      const r=stream(1400+row*300+i),x=round(W/2)+i*step;
      const w=round(step*(.6+.45*r())),top=round(147+row*12-r()**2*(27+row*16));
      const wall=['#785596','#413f81','#1a2957'][row];
      const shadow=['#694f90','#363470','#111c42'][row];
      box(x,top,w,240-top,wall);
      box(x+w*.68,top,w*.32,240-top,shadow);
      box(x+3,top-3,w*.45,4,wall);
      const trim=r()<.5?'#73dfff':'#ff699d';
      if(row&&r()<.38){
        box(x+6,top-14,1,11,shadow);
        box(x+6,top-15,1,2,'#ff7391');
        glow(x+6,top-14,5,'#ff406f');
        box(x,top,w,1,trim);
        box(x+2,top,1,5+r()*12,trim);
      }
      for(let a=2;a<w-2;a+=4)for(let j=top+4;j<202;j+=5){
        if(r()<.44)box(x+a,j,2,2,r()<.55?'#ffd28f':r()<.65?'#9bcffc':'#ea8bb8');
      }
    }
  }
}

function apartments(){
  box(0,184,W,14,'#172344');
  box(0,184,W,2,'#61709e');
  for(let x=0;x<W;x+=8)box(x,188,5,1,'#ffc88f');
  for(let i=-Math.ceil(W/350);i<=Math.ceil(W/350);i++){
    const rand=stream(743+i),x=round(W/2)+i*181-104;
    const top=round(194+rand()*13),side=30+round(rand()*18);
    const wall=gradient(top,248,'#202848','#405476','#648393');
    // Water tank, parapet and pipework.
    box(x+18,top-20,45,22,'#495569');
    box(x+48,top-20,15,21,'#29394b');
    box(x+23,top-35,21,16,'#334358');
    for(let y=top-35;y<top-19;y+=4)box(x+23,y,21,1,'#4f6172');
    box(x+25,top-37,16,2,'#516375');
    box(x+75,top-31,1,32,ink);
    box(x+68,top-26,15,1,ink);
    box(x,top,181-side,241-top,wall);
    box(x+181-side,top,side,241-top,gradient(top,240,'#121932','#293957'));
    box(x-2,top-2,183-side,3,'#808699');
    box(x,top+1,181-side,3,'#2e3a534d');
    if(i!==0&&rand()<.5){
      const u=x+117;
      box(u,top-25,23,25,'#29384f');
      box(u+2,top-24,15,24,'#445066');
      box(u-1,top-27,25,3,'#617182');
      box(u+5,top-29,14,2,'#343b51');
      for(let k=0;k<4;k++)box(u,top-4-k*5,23,1,'#202d42');
      line(u+20,top-20,u+30,top-20,'#637786',2);
      box(u+29,top-20,2,22,'#637786');
    }
    const pipe=x+167-side;
    box(pipe,top+7,3,222,'#414a5f');
    box(pipe,top+7,1,222,'#aeb0ac');
    for(let j=0;j<800;j++)box(x+rand()*(179-side),top+rand()*(240-top),1,rand()*5,'#182d4012');
    for(let y=top+7;y<235;y+=40){
      for(let j=0;j<3;j++){
        const a=x+10+j*42;
        box(a-2,y-2,26,23,'#596377');
        box(a,y,22,20,'#182a40');
        box(a,y+3,22,17,'#33495a');
        const lit=rand()<.4;
        for(let k=0;k<3;k++){
          box(a+k*8,y+2,6,17,lit?(k===1?'#ffe2a1':'#e9a36b'):rand()<.5?'#243a50':'#466070');
          box(a+k*8,y+2,6,rand()*8,'#14223d55');
        }
        if(lit)glow(a+10,y+10,32,'#ffc576');
        box(a,y+6,22,1,'#46515d');
        box(a-3,y+20,28,2,'#babcba');
        box(a-3,y+22,28,2,'#37415388');
        if(rand()<.44){
          box(a+12,y+23,14,8,'#4d5969');
          box(a+11,y+22,14,7,'#a6adb0');
          for(let k=0;k<3;k++)box(a+13,y+23+2*k,8,1,'#555e71');
        }
        if(!lit&&Math.abs(a-W/2)<106)windows.push([a,y]);
      }
      const b=x+185-side;
      box(b,y,side-9,21,'#14273b');
      box(b+3,y+1,side-17,17,rand()<.26?'#b78064':'#30465b');
      box(b-4,y+11,side,1,'#111c2e');
      for(let k=0;k<side;k+=4)box(b-4+k,y+12,1,9,'#15233a');
      box(b-5,y+21,side+2,3,'#7a8492');
      box(b-5,y+24,side+2,4,'#19263c');
    }
  }
}

function trees(){
  for(const side of [-1,1]){
    const r=stream(123+side);
    for(let i=0;i<W/2-135;i+=7){
      const x=W/2+side*(i+135),y=230-95*ease(0,190,i)*(.3+fbm(i*.024+side*59)) + r()*13;
      const size=12+12*r();
      oval(x,y+size,size,1.35*size,'#091d32');
      box(x-3,y+size,8,245-y-size,'#0a1b30');
      for(let j=0;j<38;j++){
        const a=x+(r()-.5)*size*2,b=y+(r()-.5)*size;
        const c=j<14?'#2d5761':j<25?'#123344':'#0a2035';
        oval(a,b+5,4+8*r(),4+4*r(),c);
        for(let k=0;k<12;k++)box(a+20*r()-10,b-r()*6,r()*3+1,1+r()*2,c);
      }
    }
  }
}

// A pair of crossed beams catches dust over the strip.
function floodlight(x,y,dir){
  for(let i=1;i<160;i++){
    const u=i/160;
    box(x-8+i*(dir*.31-.59),y+i,16+i*1.18,1,'rgba(181,255,230,'+.15*(1-u)**2+')');
    box(x-3+i*(dir*.42-.21),y+i,6+i*.42,1,'rgba(207,255,247,'+.1*(1-u)**2+')');
  }
  box(x-13,y-6,27,12,'#0a253b');
  box(x-8,y+6,17,2,'#466982');
  glow(x,y,85,'#52f8e1');
  glow(x,y,34,'#dcffff');
  for(let j=-1;j<=1;j++){
    box(x+j*8-3,y-4,7,8,'#f7ffff');
    box(x+j*8-3,y,7,1,'#d6fff7');
  }
  box(x-28,y-1,57,1,'#e5ffff80');
  box(x,y-16,1,32,'#e5ffff50');
}

function kitBag(){
  const x=round(W/2+Math.min(123,W*.31)),y=468;
  g.save();g.translate(x,y);
  oval(0,1,50,6,'#041226a6');
  oval(0,0,40,4,'#020c1c');
  // Spare bat with a taped grip.
  line(11,-21,28,-82,ink,6);
  line(11,-21,28,-82,'#ed5740',4);
  for(let j=0;j<6;j++)box(26-j*.72,-82+j*3,4,1,'#802947');
  limb(7,-11,19,-57,11,wood);
  line(4,-12,16,-57,'#fff2bb',2);
  line(17,-50,15,-42,'#9d3525',6);
  line(17,-49,16,-46,'#ff6536',4);
  // Red piping, zip, carry handles and a pocket on the end.
  for(let j=0;j<2;j++){
    const u=-21+6*j;
    line(u,-23,u+5,-36,ink,3);
    line(u+5,-36,u+17,-36,ink,3);
    line(u+17,-36,u+22,-23,ink,3);
    box(u+4,-38,13,1,'#467494');
  }
  box(-34,-21,63,20,'#070d24');
  box(-31,-25,57,23,'#122043');
  box(-27,-27,49,4,'#305176');
  box(-25,-27,42,1,'#86bcbd');
  box(-26,-24,50,1,ink);
  box(-22,-24,2,4,'#f4cd7c');
  box(-30,-18,52,14,'#0b1432');
  box(-29,-18,47,2,'#d64736');
  box(-28,-16,48,1,'#7c2633');
  for(const u of [-19,4]){
    box(u,-25,5,21,ink);
    box(u+1,-25,2,20,'#294067');
    box(u+1,-24,2,2,'#6396a7');
  }
  box(13,-19,17,15,ink);
  box(15,-20,13,14,'#243458');
  box(15,-20,13,2,'#f26039');
  box(19,-12,6,2,'#e69655');
  // Water bottle in the spill from the lamps.
  box(-42,-16,8,17,ink);
  box(-41,-17,6,16,'#16878d');
  box(-41,-16,2,14,'#76e4ce');
  box(-41,-13,6,5,'#f0e1bd');
  box(-40,-20,4,3,'#ec5941');
  box(-40,-21,4,1,'#ffb562');
  g.restore();
}

function ground(){
  const r=stream(203);
  const start=round(Y(0,-1.6)),count=Math.ceil(W/(lane*60))+1;
  box(0,start,W,H-start,gradient(start,H,'#3f6651','#90a465','#7f8e5b','#465835'));
  for(let i=-count;i<=count;i++){
    const x=i*lane;
    const a=X(x-lane/2,-1.6),b=X(x+lane/2,-1.6);
    box(a,235,b-a+1,start-233,gradient(235,start,'#428c83','#267069','#134944'));
    for(let j=0;j<32;j++){
      const f=j/32,dx=(b-a)/32;
      box(a+dx*j,234+5*Math.sin(f*Math.PI),dx+1,5,'#38847e');
      box(a+dx*j,235+5*Math.sin(f*Math.PI),dx+1,1,'#81aba0');
      box(a+dx*j,240,dx+1,47,'rgba(3,44,55,'+r()*.08+')');
    }
    box(a,286,b-a,4,'#103e3c');
    if(!visibleLanes.some(d=>d.x===x))continue;
    const mat=gradient(start,421,'#88965e','#bac787','#a5b574');
    for(let y=start;y<422;y++){
      const z=27-864*eye/(y-horizon);
      const l=X(x-1.19,z),u=X(x+1.19,z);
      box(l-1,y,u-l+2,1,'#54693d');
      box(l,y,u-l,1,mat);
      if(y===start+1||y===421)box(l,y,u-l,1,'#616e40');
      if(i)box(l,y,u-l,1,'#214a423d');
    }
    for(const z of [-.67,.56]){
      line(X(x-1.12,z),Y(0,z),X(x+1.12,z),Y(0,z),'#fbf8cd');
    }
    for(const sign of [-1,1]){
      const edge=x+sign*.92;
      line(X(edge,-1.4),Y(0,-1.4),X(edge,.56),Y(0,.56),'#eceac0');
    }
    for(let j=0;j<120;j++){
      const z=r()*4;
      box(X(x+r()-.5,z),Y(0,z),r()*4,1,'#50482a44');
    }
  }
  // Patches of light across the grass fade into cool shadows beyond the net.
  for(let y=start;y<H;y++){
    const z=27-864*eye/(y-horizon),s=scale(z);
    const mid=X(0,z);
    const light=g.createLinearGradient(mid-s*3,0,mid+s*3,0);
    light.addColorStop(0,'#051c34aa');
    light.addColorStop(.27,'#07363722');
    light.addColorStop(.55,'#faffb524');
    light.addColorStop(.73,'#07363722');
    light.addColorStop(1,'#051c34aa');
    box(0,y,W,1,light);
    if(y>421&&Math.floor(z*2)%2)box(0,y,W,1,'#021b3212');
  }
  box(0,365,W,147,gradient(365,H,'#011c3200','#04223933','#00132ab0'));
  for(let j=0;j<W*92;j++){
    const y=start+r()*(H-start),x=r()*W;
    box(x,y,1+2*r()*(y-start)/220,1,r()<.48?'#f5ffae1a':'#182f2425');
  }
  for(let i=-count;i<count;i++){
    const x=(i+.5)*lane;
    const p=X(x,-1.6);
    line(p,start,X(x,21),Y(0,21),'#132f3677',5);
    box(p-2,129,5,start-128,'#102d39');
    box(p-1,130,1,start-129,'#418583');
    box(p-2,223,5,3,'#99c8b8');
    box(p-2,268,5,3,'#91b5a3');
    box(p-3,128,7,3,'#418a94');
    box(p-3,129,7,2,ink);
    if(Math.abs(x)<lane||i%2===0)lights.push([p,193+round(r()*8)]);
  }
}

// Threads follow the sag of the top ropes and gather in loose folds at the foot.
function netting(){
  const r=stream(89),count=Math.ceil(W/(lane*60))+1;
  for(let i=-count;i<count;i++){
    const side=(i+.5)*lane,p=X(side,-1.6);
    const phase=r()*7;
    function hem(t){return (Math.sin(phase+t*17)+.6*Math.sin(phase+t*32))*t*16;}
    const end=X(side,21),width=Math.abs(end-p);
    for(let j=0;j<53;j++){
      g.globalAlpha=.25+.75*ease(5,2,j*.099);
      const h=j*.099;
      for(let k=0;k<=width;k++){
        const t=k/width;
        const x=mix(p,end,t)+hem(t)*Math.exp(-h*1.7);
        const y=mix(Y(h,-1.6),Y(h,21),t)+Math.sin(t*6)*h*2;
        box(x,y,j?1:3,j?1:3,j===0?'#154747':j%20===0?'#16495170':'#15505360');
        if(x<0||x>W||y<0)break;
      }
    }
    g.globalAlpha=.38;
    for(let t=0;t<1;t+=.006+.029*t){
      const x=mix(p,end,t),y=mix(Y(0,-1.6),Y(0,21),t);
      if(x<0||x>W)break;
      const offset=hem(t);
      line(x+offset,y,x+offset*.3,y-40,'#123f4866');
      line(x+offset*.3,y-40,x,Math.max(0,mix(130,Y(5.3,21),t)),'#1446504d');
    }
    g.globalAlpha=1;
    // A few loose rows overhead frame the opening to the sky.
    for(let j=0;j<6;j++){
      for(let k=0;k<=130;k++){
        const x=p+k+(p+k-W/2)*j*.027;
        const y=132-4*j+Math.sin(k/130*Math.PI)*11;
        box(x,y,1,1,'#5ad2d52e');
        if(k%6===0)box(x,y,1,4,'#65ccd32e');
      }
    }
    for(let k=0;k<131;k++){
      const sag=Math.sin(k/130*Math.PI);
      box(p+k,195+8*sag,1,2,'#164d50');
      box(p+k,197+8*sag,1,1,'#73b8a7');
      box(p+k,132+10*sag,1,2,'#1c484e');
    }
  }
}

function layout(){
  W=Math.max(16,Math.min(4096,round(H*innerWidth/Math.max(1,innerHeight))));
  const quality=N.LOWQ ? .75 : 1;
  cv.width=round(W*quality);cv.height=H*quality;
  ctx.scale(quality,quality);
  ctx.imageSmoothingEnabled=false;
  cv.style.width='100%';cv.style.height='100%';
  // Keep a margin for the full swing so a narrow window never cuts a batter in half.
  visibleLanes=lanes.filter(d=>d===main||Math.abs(X(d.x,0)-W/2)+36<=W/2);
  windows=[];lights=[];
  function layer(height=H){
    const c=document.createElement('canvas');
    c.width=W;c.height=height;
    g=c.getContext('2d');
    return c;
  }
  sky=layer(200);
  night();
  skyline=layer(240);
  city();
  base=layer();
  apartments();trees();ground();kitBag();
  for(const d of visibleLanes)wicket(d.x);
  mesh=layer();
  netting();
  for(const [x,y] of lights)floodlight(x,y,x<W/2?1:-1);
  const shade=g.createRadialGradient(W*.5,266,110,W*.5,266,Math.max(310,W*.52));
  shade.addColorStop(0,'#00162b00');shade.addColorStop(.72,'#06113530');shade.addColorStop(1,'#010825a8');
  box(0,0,W,H,shade);
  g=ctx;
}

const kits=[
  ['#501f32','#b9363b','#f46246','#ffae69'],
  ['#17275a','#2458ad','#338be1','#83dfff'],
  ['#362149','#862966','#ce4772','#ff9a99']
];
const kit=pick(kits),navy=['#091326','#182443','#2e4266','#5b8694'];
const skin=['#612f29','#ac5437','#df9058','#ffc589'];
const white=['#526684','#98b9c7','#dbede2','#fffff1'];
const wood=['#885329','#cc8c4a','#f6cd85','#fff1be'];
const pants=['#091125','#141c39','#243055','#44527a'];
const stats={balls:0,hits:0,nets:0};
let time=0,flash=null,billows=null;
const stills=Array.from({length:ri(4,9)},()=>({x:pick([-1,1])*rr(1.38,1.98),z:rr(-1,13)}));
stills.push({x:-.68,z:rr(6,10)});

function wicket(x){
  const a=X(x,-.67),b=Y(0,-.67);
  oval(a,b,8,1,'#3c492e99');
  for(let j=-1;j<=1;j++){
    box(a+j*4-1,b-23,3,23,'#a56515');
    box(a+j*4-1,b-23,2,22,gold);
    box(a+j*4-1,b-22,1,14,'#fffc8a');
  }
  box(a-5,b-24,10,1,'#ffef71');
  box(a-6,b-1,13,2,gold);
}
function yellow(x,z,h){
  const s=scale(z),a=X(x,z),b=Y(h,z),d=Math.max(1.5,s*.043);
  oval(a,Y(0,z),d*1.3,d*.44,'#142b2866');
  oval(a,b,d,d,'#9d6111');
  oval(a,b-.4,d*.86,d*.78,'#ffdb22');
  box(a-d*.45,b-d*.65,Math.max(1,d*.65),Math.max(1,d*.45),'#ffffac');
}

// Player poses use local pixels at the batter's distance. Each limb has a shadow and a lit edge.
function player(x,z,lift=0){
  const s=scale(z)/32,a=X(x,z),b=Y(0,z);
  for(const side of [-1,1]){
    const dx=(x+side*lane/2)*s*6;
    for(let j=0;j<round(16*s);j++){
      const t=j/(16*s),width=s*(6+3*Math.sin(3*t));
      box(a+t*dx-width,b+j,2*width,1,'rgba(4,23,39,'+.32*(1-t*t)+')');
    }
  }
  oval(a,b,13*s,2*s,'#05183280');
  g.save();
  g.translate(round(a),round(b-lift*s));
  zoom=s;
}
function limb(x,y,u,v,d,c){
  line(x,y,u,v,ink,d+2);
  line(x,y,u,v,c[0],d);
  line(x-1,y,u-1,v,c[1],d-2);
  line(x-1,y-1,u-1,v-1,c[2],Math.max(1,d-4));
  if(zoom>1){
    oval(x,y,d*.47,d*.47,c[1]);
    line(x-d*.32,y,u-d*.32,v,c[2],1);
    box(x-d*.32,y-d*.31,1.5,.55,c[3]);
  }
}
function shoe(x,y,dir){
  const a=x+(dir<0?-5.5:-3);
  box(a-.5,y-2,9.5,3,ink);
  box(x-3,y-4,6,4,ink);
  box(a,y-2.5,8.5,2.5,'#f0ffed');
  box(x-2.5,y-3.5,5,2.5,'#bbe2e4');
  box(x-1,y-3,2.5,2,'#ed532b');
  box(a,y-.5,8.5,.6,'#58788c');
}
function batter(d){
  const {x,shirt,hand}=d;
  const drive=d.shot==='drive',flick=d.shot==='flick',pull=d.shot==='pull';
  const t=d.t-d.arrive,wind=ease(-.62,-.19,t),down=ease(-.17,0,t);
  const finish=ease(0,pull ? .22 : .32,t),back=ease(.52,1.34,t);
  const active=wind*(1-back),hit=down*(1-back),follow=finish*(1-back);
  const tap=ease(-1.78,-1.49,t)*(1-ease(-1.4,-1.05,t));
  const breath=fbm(time*.84+x+12)*2+tap*3;
  // Plant before the ball arrives. A short ball sends the weight onto the back foot.
  const plant=ease(-.38,-.055,t)*(1-back);
  const stretch=plant*(1-.45*finish),front=-3-plant*d.step;
  const shift=pull?5*plant:drive?-6*stretch:0;
  const turn=(pull?5:flick?7:3)*follow;
  const hx=round(-3+shift+turn),hy=round(-39+breath+(pull?-2:drive?6:3)*stretch-4*follow);
  const batX=32*(d.target-.38);
  player(x+hand*.38,0);
  g.scale(hand,1);
  // Back leg and planted front pad.
  for(const sign of [1,-1]){
    const lead=sign===-1;
    const foot=lead?round(front):6+(pull?4*plant:0);
    const knee=foot-2-(lead&&drive?5:2)*stretch+turn*.6;
    const y=lead?(drive?4*plant:0)-3*Math.sin(plant*Math.PI):-1;
    const ky=y-15+(lead&&drive?3*stretch:0);
    limb(hx+sign*3,hy+14,knee,ky,6,pants);
    limb(knee,ky,foot,y-4,6,white);
    box(knee-3,ky-1,6,4,'#fcfff1');
    box(knee-2,ky+3,4,1,'#8fa9b9');
    box(foot-1,y-10,1,7,'#ffffed');
    shoe(foot,y,pull&&follow>.55?1:-1);
  }
  limb(hx+3,hy,hx+2,hy+11,11,shirt);
  box(hx-2,hy+9,11,1,'#526186');
  box(hx+5,hy-3,2,10,'#2a748d');
  const head=hx-3+turn*.65;
  oval(head,hy-8,5,6,ink);
  oval(head,hy-10,5,4,'#253454');
  box(head-4,hy-12,5,1,'#6698a7');
  box(head-7,hy-9,10,2,ink);
  box(head-4,hy-7,6,4,skin[1]);
  box(head-4,hy-7,5,1,skin[3]);
  for(let i=0;i<2;i++)box(head-6,hy-5+i*2,9,1,'#75929e');
  box(head-6,hy-7,1,5,ink);
  // At impact the sweet spot is 13 pixels along the blade from the gloves.
  const load=active-hit;
  const rest=(-.78+d.guard+.65*tap+.09*(noise(time*3+x)-.5))*(1-active);
  let gripX,gripY,bx,by;
  if(pull){
    // A horizontal swing foreshortens as the bat points down the lane.
    const tilt=rest-2.38*load-Math.PI/2*hit-.25*follow;
    gripX=mix(-12+load*3,batX+13,hit)+follow*20;
    gripY=mix(-24+breath-12*load,-d.height*32,hit)+follow*5;
    bx=Math.sin(tilt)*Math.cos(Math.PI*follow);
    by=Math.cos(tilt);
  }else{
    const face=flick ? .42 : 0;
    const lift=drive?2.33:flick?1.24:.86;
    const angle=rest-1.98*load+face*hit+follow*lift;
    bx=Math.sin(angle);by=Math.cos(angle);
    const reach=drive?3:flick?21:-3;
    gripX=mix(-12+load*4,batX-13*Math.sin(face),hit)+follow*reach;
    gripY=mix(-24-load*7+breath,-d.height*32-13*Math.cos(face),hit);
    gripY=mix(gripY,drive?-45:flick?-33:-30,follow);
  }
  for(const side of [-1,1]){
    const elbow=mix(hx-7+side*6,(hx+gripX)*.5+side*6,hit);
    const ey=mix(hy+6+side*2,(hy+gripY)*.5+side*4,hit);
    limb(hx+side*4,hy,elbow,ey,5,shirt);
    limb(elbow,ey,gripX,gripY+side*2,4,skin);
  }
  line(gripX-bx*5,gripY-by*5,gripX+bx*7,gripY+by*7,'#673327',2);
  limb(gripX+bx*6,gripY+by*6,gripX+bx*20,gripY+by*20,4,wood);
  line(gripX+bx*8,gripY+by*8,gripX+bx*11,gripY+by*11,'#d45132',2);
  for(const j of [-2,2])oval(gripX+j*bx,gripY+j*by,3,2,'#effff1');
  zoom=1;g.restore();
}

const runUp=2,turnAt=1.28,followThrough=3.1,runStart=26.5;
function bowlerZ(d){
  const t=d.t;
  return t<0?d.release-t*d.run:d.release-followThrough*(1-Math.exp(-t*1.7))+Math.max(0,t-turnAt)*d.jog;
}
function bowler(d){
  const t=d.t,walk=ease(1,1.6,t);
  const z=bowlerZ(d);
  if(z>runStart)return;
  const gather=ease(-.54,-.23,t),plant=ease(-.23,0,t),fall=ease(0,.27,t),recover=ease(.29,1.02,t);
  const bowl=gather-recover,lean=fall-recover;
  const x=d.line-.18*fall-.82*walk-.6*ease(20,26,z)*(1-walk);
  if(X(x,z)< -scale(z))return;
  const stride=((d.release-z)*.72-Math.max(0,t-turnAt)*.6)*Math.PI;
  const sway=Math.sin(stride),bob=1.2*Math.abs(sway)*(1-bowl);
  const jump=2.5*Math.sin((gather-plant)*Math.PI);
  player(x,z,jump+bob);
  const shoulder=bowl*3-lean*9+sway*1.6*(1-bowl);
  const y=-41+lean*8;
  for(const side of [-1,1]){
    const run=side*sway*(1-bowl);
    const foot=side*4+run*1.5+side*lean*4+side*bowl*2;
    // One foot supports the weight as the trailing leg comes through.
    const depth=side*Math.cos(stride)*(1-bowl)*mix(.58,.32,walk);
    const lift=Math.max(0,side*(16*lean-12*(gather-plant)+sway*(1-bowl)*mix(12,6,walk)));
    const groundY=bob+32*eye*depth/Math.max(1,27-z-depth);
    const fy=groundY-lift;
    if(lift+jump<2)oval(foot,groundY+jump,5,1,'#07142999');
    const knee=side*4+run*1.5+lean*3+side*bowl*1.5;
    limb(side*3,-26,knee,-14+fy*.44,7,pants);
    limb(knee,-14+fy*.44,foot,fy-4,5,pants);
    line(knee+side*2,-15+fy*.44,foot+side*2,fy-5,'#678295');
    shoe(foot,fy,walk?-1:side);
  }
  // Jersey folds follow the shoulders as the hips turn.
  for(let j=0;j<21;j++){
    const f=j/20,u=shoulder*(1-f),w=7.1+Math.cos(f*5)*1.1;
    const v=mix(y-3,-24,f);
    box(u-w-1,v,2*w+2,2,ink);
    box(u-w,v,2*w,1.5,kit[0]);
    box(u-w+.7,v,2*w-2,1.3,kit[1]);
    box(u-w+1,v,1+(1-f)*8,1.3,kit[2]);
  }
  line(-5,-24,4,-26,kit[0]);
  line(-5,-26,-1,-27,kit[2]);
  box(shoulder-6,y-3,13,2,kit[3]);
  box(shoulder-4,y-3,8,2,kit[0]);
  if(walk<.5){
    box(shoulder-3,y+2,6,2,'#ffedce');
    line(shoulder+2,y+4,shoulder-1,y+9,'#ffedce',2);
  }else{
    box(shoulder-5,y+3,3,2,ice);
  }
  const head=shoulder-lean*4;
  box(head-2,y-8,5,5,skin[1]);
  oval(head,y-9,4.6,6,ink);
  oval(head,y-9,4,5,walk>.5?skin[2]:skin[0]);
  for(const side of [-1,1])oval(head+side*4.2,y-8,.65,1.4,skin[1]);
  oval(head,y-11,4.9,walk>.5?2.9:5,'#101b30');
  for(let j=0;j<8;j++)oval(head+j-3.5,y-14+Math.abs(j-3.5)*.46,1.35,1.55,j<4?'#283251':'#101b30');
  line(head-3,y-14,head-1,y-15,'#655675',.6);
  if(walk>.5){
    box(head-4,y-9,7,1,ink);
    box(head-3,y-7,4,1,skin[0]);
  }
  for(const side of [-1,1]){
    const a=shoulder+side*6,ay=y+side*(lean*4-plant*3+recover*3);
    const swing=side*sway;
    let ex=a+side*3,ey=y+9,wx=ex+side*(1-swing*3),wy=ey+1+walk*7+swing*6;
    const angle=side>0?Math.PI*(.93-.93*plant-.93*fall):Math.PI*(.08+.8*ease(-.32,-.05,t));
    const reach=side>0?16-12*ease(0,.12,t):10;
    const dx=side*Math.sin(angle)*reach,dy=-Math.cos(angle)*(side>0?21:15);
    ex=mix(ex,a+dx*.55+(side<0?-4:0),bowl);ey=mix(ey,ay+dy*.48,bowl);
    wx=mix(wx,a+dx,bowl);wy=mix(wy,ay+dy,bowl);
    if(side<0)wx+=plant*bowl*2;
    limb(a,ay,ex,ey,5,skin);
    limb(a,ay,mix(a,ex,.53),mix(ay,ey,.53),6,kit);
    limb(ex,ey,wx,wy,4,skin);
    oval(wx,wy,2.3,2.5,skin[0]);
    oval(wx-.3,wy-.3,1.9,2,skin[2]);
    if(side===1&&t<0){
      oval(wx,wy-1,1.65,1.65,gold);
      box(wx-.8,wy-2,1,.8,'#fffab3');
    }
  }
  zoom=1;g.restore();
}

const gravity=9.81,releaseHeight=65/32;
function delivery(r=N.R){
  // Keep the draw order fixed even when a stroke is forced in the debugger.
  const release=mix(16.6,17.4,r()),run=mix(5,5.6,r()),speed=r(),pitch=r(),bounceFactor=r();
  const width=r(),line=mix(-.58,-.48,r()),error=mix(-.104,.104,r()),stride=r();
  const choice=shots[Math.floor(r()*shots.length)],shot=shots.includes(debugShot)?debugShot:choice;
  const drive=shot==='drive',flick=shot==='flick',pull=shot==='pull';
  const pace=pull?mix(24,28,speed):mix(19,25,speed);
  const length=pull?mix(7.2,7.85,pitch):drive?mix(2.3,3.7,pitch):mix(3.1,4.9,pitch);
  const target=pull?mix(-.34,-.2,width):flick?mix(.07,.2,width):mix(-.32,-.16,width);
  const step=drive?mix(8,11,stride):mix(4,7,stride);
  const contact=drive ? .95 : .48,bounce=(release-length)/pace;
  const vy=(.04-releaseHeight)/bounce+gravity*bounce/2;
  const up=(gravity*bounce-vy)*(pull?mix(.74,.81,bounceFactor):mix(.55,.71,bounceFactor));
  const after=(length-contact)/(pace*.86);
  return {shot,release,run,pace,length,bounce,vy,up,contact,arrive:bounce+after,
    height:.04+up*after-gravity*after*after/2,target,line,aim:target+error,step,
    t:-runUp,ball:null};
}
const main={...delivery(),x:0,shirt:navy,hand:1,guard:0};
const other={...delivery(),x:-lane,shirt:kit,hand:1,guard:.45};
main.t=N.RM?-.055:-.78;
other.t=rr(1.6,4);

// Side lanes keep playing off screen, without taking draws from the main session.
const spare=kits.filter(c=>c!==kit);
const lanes=[main,other];
for(let i=0;i<2;i++){
  const r=stream(324+i);
  lanes.push({...delivery(r),r,x:lane*(i+1),shirt:spare[i],hand:i?1:-1,
    guard:i ? .18 : -.43,t:i ? -.9 : .36,due:4+r()*5});
}

// Measure the gap from release to release. The bowler jogs back before the next run-up.
function nextRunUp(){
  const gap=rr(6,8);
  main.jog=(runStart-main.release+followThrough)/(gap-runUp-turnAt-.1);
  if(N.DEBUG)console.assert(bowlerZ({...main,t:gap-runUp})>runStart,'Bowler still in view at the next run-up.');
  return time-main.t+gap-runUp;
}

// The sky and railway keep their own time without changing the deliveries.
const outside=stream(819),wait=mean=>-Math.log(1-outside())*mean;
const next={delivery:nextRunUp(),practice:expo(3),window:expo(6),breeze:expo(4),train:wait(21),meteor:wait(37)};
function fire(event,at=time){
  switch(event){
    case 'delivery':
      Object.assign(main,delivery());
      main.t+=time-at;
      next.delivery=nextRunUp();
      break;
    case 'practice':
      Object.assign(other,delivery());
      next.practice=time+5+expo(4);
      break;
    case 'train':
      train={at:time,dir:outside()<.5?-1:1,speed:78+37*outside(),cars:3+Math.floor(5*outside())};
      next.train=time+26+wait(45);
      break;
    case 'meteor':
      meteor={at:time,x:115*outside()-60,y:18+44*outside(),slope:.18+.28*outside(),
        dir:outside()<.5?-1:1,duration:.54+.86*outside()};
      next.meteor=time+2+wait(62);
      break;
    case 'window':
      flash={at:time,duration:rr(3,20),index:rr(0,1)};
      next.window=time+flash.duration+expo(9);
      break;
    case 'breeze':
      billows={at:time,strength:rr(1,3),duration:rr(3,7)};
      next.breeze=time+billows.duration+expo(5);
      break;
    default:return false;
  }
  return true;
}
function incoming(d,t=d.t){
  const {arrive,bounce,length,pace,vy,up,release}=d;
  const a=t-bounce;
  const z=a<0?release-pace*t:length-pace*.86*a;
  const h=a<0?releaseHeight+vy*t-gravity*t*t/2:.04+up*a-gravity*a*a/2;
  return {x:mix(d.line+9/32,d.aim,t/arrive),z,h};
}
function strike(d){
  if(N.DEBUG){
    const atBat=incoming(d,d.arrive);
    console.assert(Math.abs(atBat.z-d.contact)<1e-6&&Math.abs(atBat.h-d.height)<1e-6&&d.height>.04,
      'The incoming ball must meet the swing at the predicted height.');
    if(d.shot==='pull')console.assert(d.height>1.1&&d.height<1.6,'Bouncer outside pulling height.');
  }
  const hit=Math.abs(d.aim-d.target)<.088;
  // Work in right-handed coordinates and mirror the player and ball together.
  const range=d.r?(a,b)=>mix(a,b,d.r()):rr;
  let speed=-d.pace*.78,angle=0,vy=d.up-gravity*(d.arrive-d.bounce);
  if(hit){
    if(d.shot==='pull'){
      speed=range(17,23);angle=range(1.21,1.52);vy=range(-2.5,.5);
    }else if(d.shot==='flick'){
      speed=range(10,16);angle=range(.68,1.1);vy=range(.4,2.2);
    }else{
      speed=d.shot==='drive'?range(13,21):range(2,7);
      angle=range(-.48,.28);vy=range(-2,2);
    }
  }
  d.ball={x:d.aim,h:d.height,z:d.contact,vx:speed*Math.sin(angle),vz:speed*Math.cos(angle),
    vy,net:false,hit};
  if(N.DEBUG&&hit&&(d.shot==='pull'||d.shot==='flick')){
    console.assert(d.ball.vx>0&&d.ball.vz>0,'Leg-side stroke went the wrong way.');
  }
  if(d!==main)return;
  if(hit)stats.hits++;
  N.log(hit?{
    drive:'A drive off the front foot.',block:'Soft hands, back down the mat.',
    flick:'Flicked off the pads to leg.',pull:'Pulled through square leg.'
  }[d.shot]:'Past the edge.');
  N.stats(stats);
}
function travel(d,dt){
  const b=d.ball;
  b.x+=b.vx*dt;b.z+=b.vz*dt;
  b.h+=(b.vy-gravity*dt*.5)*dt;b.vy-=gravity*dt;
  if(b.z>23){d.ball=null;return;}
  if(b.h<.04){
    b.h=.04;b.vy= -b.vy*.49;
    const friction=Math.exp(-dt*2.5);
    b.vx*=friction;b.vz*=friction;
  }
  if(Math.abs(b.x)>lane/2||b.z< -1.5){
    if(d===main&&!b.net&&b.hit){
      stats.nets++;N.stats(stats);
      b.impact={at:time,x:Math.sign(b.x)*lane/2,z:b.z,h:b.h};
    }
    b.net=true;
    b.x=Math.sign(b.x)*Math.min(Math.abs(b.x),lane/2);
    b.z=Math.max(-1.5,b.z);
    b.vx*= -.12;b.vz*=.12;
    if(b.z===-1.5)b.vz=Math.abs(b.vz);
    b.vy*=.3;
  }
}
function update(dt){
  time+=dt;
  for(const d of lanes){
    if(d.r&&time>=d.due){
      Object.assign(d,delivery(d.r));
      d.due=time+5-4*Math.log(1-d.r());
    }
    const prev=d.t;
    d.t+=dt;
    if(d===main&&prev<0&&d.t>=0){
      stats.balls++;N.stats(stats);
      N.log(d.shot==='pull'?'A bouncer!':d.shot==='flick'?'On the pads.':d.length<3.7?'Pitched right up.':'On a good length.');
    }
    if(prev<d.arrive&&d.t>=d.arrive){
      strike(d);
      travel(d,d.t-d.arrive);
    }else if(d.ball)travel(d,dt);
  }
  for(const key in next)if(time>=next[key])fire(key,next[key]);
}
function drawBall(d){
  const {x,hand}=d;
  const b=d.t>=0&&d.t<d.arrive?incoming(d):d.ball;
  if(!b)return;
  if(b.h>.08){
    // A short exposure makes a fast ball readable against the mat.
    const prev=d.t<d.arrive?incoming(d,Math.max(0,d.t-.024)):
      {x:b.x-b.vx*.024,z:b.z-b.vz*.024,h:b.h-b.vy*.024};
    const a=X(x+hand*b.x,b.z),y=Y(b.h,b.z);
    line(X(x+hand*prev.x,prev.z),Y(prev.h,prev.z),a,y,'#ffdc4366',2);
    glow(a,y,6,'#ffce37');
  }
  yellow(x+hand*b.x,b.z,b.h);
}
function drawMesh(){
  const p=main.ball?.impact;
  if(!p||time-p.at>.55||Y(p.h,p.z)>H+36||Math.abs(X(p.x,p.z)-W/2)>W/2+20){
    ctx.drawImage(mesh,0,0);
    return;
  }
  // Shift just the rows of mesh around the impact, with a damped recoil.
  const t=time-p.at,y=Y(p.h,p.z);
  const pull=Math.sign(p.x)*scale(p.z)*.2*Math.sin(t*25)*Math.exp(-7*t);
  const top=Math.max(0,round(y-37)),bottom=Math.min(H,round(y+37));
  const half=Math.floor(W/2),x=p.x<0?0:half,width=p.x<0?half:W-half;
  ctx.drawImage(mesh,0,0,W,top,0,0,W,top);
  const otherX=x?0:half;
  ctx.drawImage(mesh,otherX,top,W-width,bottom-top,otherX,top,W-width,bottom-top);
  for(let j=top;j<bottom;j++){
    const dx=round(pull*ease(37,0,Math.abs(y-j)));
    ctx.drawImage(mesh,x,j,width,1,x+dx,j,width,1);
  }
  if(bottom<H)ctx.drawImage(mesh,0,bottom,W,H-bottom,0,bottom,W,H-bottom);
}
function metro(){
  const {at,speed,cars,dir}=train;
  const front=round(W/2+dir*((time-at)*speed-720));
  if((time-at)*speed>1440+cars*55)return;
  for(let i=0;i<cars;i++){
    const x=front-dir*i*55-(dir>0?53:0);
    if(x+54<0||x>W)continue;
    box(x,173,54,11,'#142443');
    box(x+2,172,50,1,'#a3b8cf');
    box(x+1,174,52,6,'#475679');
    for(let j=0;j<8;j++){
      box(x+3+j*6,175,4,4,'#ffbf65');
      box(x+3+j*6,175,4,2,'#fff1ad');
      if((j+i)%3===0)box(x+4+j*6,177,2,2,'#995749');
    }
    box(x+1,181,52,1,'#ef5483');
    if(i===0){
      glow(front,180,16,'#ffcb79');
      box(front-1,179,3,2,'#fffce8');
    }
  }
}

function draw(){
  ctx.drawImage(sky,0,0);
  for(const {x,y,phase} of stars){
    ctx.globalAlpha=noise(phase+time*1.4);
    box(x-2,y,5,1,'#9cd5ff');
    box(x,y-2,1,5,'#ceebff');
    box(x,y,1,1,'#ffffff');
  }
  if(meteor){
    const u=(time-meteor.at)/meteor.duration;
    if(u<1){
      for(let j=0;j<35;j++){
        const x=W/2+meteor.x+meteor.dir*(u*105-j);
        const y=meteor.y+(u*105-j)*meteor.slope;
        ctx.globalAlpha=Math.sin(u*Math.PI)*(1-j/35);
        box(x,y,2,1,'#fffacc');
        if(!j)glow(x,y,6,'#c3f6ff');
      }
    }
  }
  for(const {c,x,y,v} of clouds){
    ctx.globalAlpha=.48+.42*fbm(x+time*.028);
    ctx.drawImage(c,round((x+c.width+time*v)%(W+c.width)-c.width),round(y+9*noise(v*71+time*.012)));
  }
  ctx.globalAlpha=1;
  ctx.drawImage(skyline,0,0);
  if(train)metro();
  ctx.drawImage(base,0,0);
  if(windows.length&&flash&&time-flash.at<flash.duration){
    const [x,y]=windows[Math.floor(flash.index*windows.length)];
    for(let k=0;k<3;k++)box(x+k*8,y+2,6,17,'#f3b56e');
    box(x,y+6,22,1,'#875d51');
    glow(x+11,y+9,29,'#ffb55d');
  }
  for(const d of visibleLanes){
    if(d===main)continue;
    batter(d);
    drawBall(d);
  }
  drawMesh();
  batter(main);
  for(const b of stills)yellow(b.x,b.z,.04);
  const inFront=main.ball&&main.ball.z>bowlerZ(main);
  if(!inFront)drawBall(main);
  bowler(main);
  if(inFront)drawBall(main);
  const gust=billows&&time-billows.at<billows.duration?billows.strength:0;
  for(const [x,y] of lights){
    ctx.globalAlpha=.07+.18*fbm(time*.31+x);
    glow(x,y,65,'#c4ffeb');
    ctx.globalAlpha=1;
    const a=x+4;
    for(let j=0;j<5;j++){
      const f=time*.6+j*11+x;
      box(a+noise(f)*38-19,y+noise(f*.74)*26-13,1,1,'#ffffbb');
    }
  }
  // A loose tie on the roof net.
  const a=X(-lane/2,-1.6);
  let px=a,py=133;
  for(let j=1;j<=38;j++){
    const x=a+Math.sin(j*.25)*2+j*.32+(noise(time*1.2-j*.05)-.5)*(6+gust*3)*j/32;
    const slack=Math.sin(j/38*Math.PI);
    for(let k=-3;k<=3;k++)box(x+slack*k*2,py,2,1,k%2?'#44a49599':'#154848bb');
    line(px,py,x,py+1,'#104149',3);
    box(x-2,py,2,1,'#4eafa0');
    px=x;py++;
  }
}
function rebuild(){layout();draw();}
addEventListener('resize',rebuild);
layout();
N.stats(stats);
N.log('The bowler is on the way in.');
N.run({update,draw,step:1/120,still:true});
if(N.DEBUG){
  function step(seconds=1/60){
    for(let t=seconds;t>1e-9;t-=1/120)update(Math.min(t,1/120));
    draw();N.refresh();
  }
  window.CN={pause(){N.paused=true;},resume(){N.paused=false;},run:step,step,draw,fire,rebuild,
    state:()=>({time,main,other,lanes,visible:visibleLanes.length,stats,next,train,meteor})};
}
})();
