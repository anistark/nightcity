// Cricket Nets. Distances are metres from the batter, with z increasing towards the camera.
(()=>{
'use strict';
const N=NightCity,{rr,ri,expo,fbm,noise}=N;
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
const H=512, lane=4.3, matHalf=1.19, eye=2.26, horizon=222;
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
  // Batch runs of opaque pixels along a row or column, especially on the near bowler.
  const vertical=Math.abs(u-x)<Math.abs(v-y);
  const dx=(u-x)*zoom/n,dy=(v-y)*zoom/n;
  const a=(x-offset)*zoom,b=(y-offset)*zoom;
  let x0=round(a),y0=round(b),px=x0,py=y0;
  for(let i=1;i<=n;i++){
    const x1=round(a+i*dx),y1=round(b+i*dy);
    if(col.length!==7||(vertical?x1!==px:y1!==py)){
      g.fillRect(Math.min(x0,px),Math.min(y0,py),size+Math.abs(px-x0),size+Math.abs(py-y0));
      x0=x1;y0=y1;
    }
    px=x1;py=y1;
  }
  g.fillRect(Math.min(x0,px),Math.min(y0,py),size+Math.abs(px-x0),size+Math.abs(py-y0));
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

// A basket of practice balls just outside the net at the bowling end.
function basket(){
  const x=round(W/2)-278,y=458;
  if(x<33)return;
  oval(x,y,32,5,'#041226aa');
  box(x-22,y-30,44,30,ink);
  oval(x,y-30,23,5,ink);
  for(let i=0;i<4;i++)for(let j=0;j<5;j++){
    const a=x-17+j*8+i%2*3,b=y-32+i*8+Math.sin(i*3+j)*1.5;
    oval(a,b,4,4,i?'#be781e':'#efae15');
    oval(a-1,b-1,3,3,i?'#eaa425':'#ffdc29');
    box(a-2,b-3,2,1,'#ffffb3');
  }
  for(let i=-3;i<=3;i++)line(x+i*7,y-29,x+i*6,y-2,i<1?'#d74830':'#9c3030',4);
  for(let i=0;i<=3;i++){
    box(x-24+i,y-30+i*9,49-2*i,4,'#a5302a');
    box(x-24+i,y-30+i*9,33-i,2,'#f46236');
  }
  box(x-23,y-30,34,1,'#ffc36c');
  line(x-19,y-27,x-10,y-16,ink,2);
  line(x-10,y-16,x+10,y-16,ink,3);
  line(x+10,y-16,x+19,y-27,ink,2);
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
    const mat=i?gradient(start,421,'#869e78','#a4c593','#849e76'):gradient(start,421,'#88965e','#bac787','#a5b574');
    for(let y=start;y<422;y++){
      const z=27-864*eye/(y-horizon);
      const l=X(x-matHalf,z),u=X(x+matHalf,z);
      box(l-1,y,u-l+2,1,'#54693d');
      box(l,y,u-l,1,mat);
      if(y===start+1||y===421)box(l,y,u-l,1,'#616e40');
      if(i){
        box(l,y,1,1,'#a2d0ad');
        box(u,y,1,1,'#9ab994');
      }
    }
    for(const z of [-.67,.56]){
      line(X(x-1.12,z),Y(0,z),X(x+1.12,z),Y(0,z),'#fbf8cd');
    }
    for(const sign of [-1,1]){
      const edge=x+sign*.92;
      line(X(edge,-1.4),Y(0,-1.4),X(edge,.56),Y(0,.56),'#eceac0');
    }
    // Worn popping crease and the two return creases at the bowler's end.
    const chalk=i?'#d2e1ca':'#ffffda';
    for(const z of [16.45,17.64]){
      const y=Y(0,z),w=z<17?1.43:1.15;
      box(X(x-w,z),y,2*w*scale(z),2, chalk);
      box(X(x-w,z),y+2,2*w*scale(z),1,'#c4cda8');
    }
    for(const dir of [-1,1]){
      const a=x+dir*1.14;
      line(X(a,16.45),Y(0,16.45),X(a,18.42),Y(0,18.42),chalk,2);
    }
    for(let j=0;j<160;j++){
      const z=16.3+r()*1.5;
      box(X(x+r()*2.2-1.1,z),Y(0,z),1+r()*5,1,'#53623566');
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
    light.addColorStop(0,'#051c347e');
    light.addColorStop(.27,'#07363722');
    light.addColorStop(.55,'#faffb524');
    light.addColorStop(.73,'#07363722');
    light.addColorStop(1,'#051c347e');
    box(0,y,W,1,light);
    if(y>421&&Math.floor(z*2)%2)box(0,y,W,1,'#021b3212');
  }
  box(0,365,W,147,gradient(365,H,'#011c3200','#04223929','#00132aab'));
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
      if(t>.12)line(x+offset+1,y,x+offset*.3+1,y-40,'#74a8944d');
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
  apartments();trees();ground();basket();kitBag();
  mesh=layer();
  netting();
  for(const [x,y] of lights)floodlight(x,y,x<W/2?1:-1);
  const shade=g.createRadialGradient(W*.5,266,110,W*.5,266,Math.max(310,W*.52));
  shade.addColorStop(0,'#00162b00');shade.addColorStop(.72,'#06113530');shade.addColorStop(1,'#010825a8');
  box(0,0,W,H,shade);
  g=ctx;
}

// Draw the eight shirts without replacement so neighbouring nets are easy to follow.
const kits=[
  ['#501f32','#b9363b','#f46246','#ffae69'],
  ['#17275a','#2458ad','#338be1','#83dfff'],
  ['#362149','#862966','#ce4772','#ff9a99'],
  ['#104053','#087d82','#11cdb2','#98ffe0'],
  ['#803321','#e57614','#ffbb25','#fff69c'],
  ['#242656','#623cb9','#9877ff','#e3ceff'],
  ['#124435','#398449','#83cc4e','#e2ff98'],
  ['#091326','#182443','#2e4266','#5b8694']
];
const skins=[
  ['#612f29','#ac5437','#df9058','#ffc589'],
  ['#3b1d29','#7c382f','#b6633e','#f5ac6b'],
  ['#703734','#bb694e','#f3a16d','#ffdc95']
];
const wardrobe=stream(809);
const choose=list=>list[Math.floor(wardrobe()*list.length)];
const shirt=()=>kits.splice(Math.floor(wardrobe()*kits.length),1)[0];
const white=['#526684','#98b9c7','#dbede2','#fffff1'];
const wood=['#885329','#cc8c4a','#f6cd85','#fff1be'];
const pants=['#091125','#141c39','#243055','#44527a'];
const stats={balls:0,hits:0,nets:0,wickets:0};
let time=0,flash=null,billows=null;
const ballRadius=.045;
const onMat=b=>Math.abs(b.x)<matHalf+ballRadius;
const stopped=b=>!b.vx&&!b.vz&&!b.vy&&b.h===ballRadius;
function loose(x,z){
  return {x,z,h:ballRadius,vx:0,vy:0,vz:0};
}

// The two bails spin free, bounce once, then go back on the stumps one at a time.
function bail(side,t){
  const flight=side<0?1.06:.82,land=side<0?-17:-1;
  const lift=side<0?1.4:2.12;
  const replace=ease(lift,lift+.37,t);
  const u=Math.min(t/flight,1),bounce=Math.min(.24,Math.max(0,t-flight));
  const y=-24*(1-u)-16*gravity*(t*flight*(1-u)+bounce*(.24-bounce));
  return {x:mix(side*2.5,land,u*(1-replace)),y:mix(y,-24,replace),
    angle:side*(Math.PI*3*u+.4*bounce/.24*(1-replace))};
}
function wicket(d){
  const a=X(d.x,-.67),b=Y(0,-.67),age=time-d.rattle;
  const t=d.bowled?time-d.bowled.at:Infinity;
  const lit=t<.68;
  oval(a,b,8,1,'#3c492e99');
  if(lit)glow(a,b-14,24,'#ff3a19');
  for(let j=-1;j<=1;j++){
    const x=a+d.hand*j*4;
    const knocked=d.bowled?.stump===j&&t<1;
    const tilt=knocked?-1.37*(ease(0,.13,t)-ease(.44,.95,t)):
      age<1.5 ? .34*Math.sin(23*age)*Math.exp(-3*age):0;
    const dx=d.hand*23*Math.sin(tilt),dy=-23*Math.cos(tilt);
    line(x,b,x+dx,b+dy,'#a56515',3);
    line(x-1,b,x+dx-1,b+dy,lit?'#ff3d22':gold,2);
    line(x+dx*.35-1,b+dy*.35,x+dx-1,b+dy,'#fffc8a');
    if(j===0&&t>2.5)box(a+dx-5,b+dy-1,10,1,'#ffef71');
  }
  box(a-6,b-1,13,2,gold);
  if(t<=2.5)for(const side of [-1,1]){
    const p=bail(side,t),x=a+d.hand*p.x,y=b+p.y;
    const dx=d.hand*2.5*Math.cos(p.angle),dy=2.5*Math.sin(p.angle);
    if(t<1.1)glow(x,y,8,'#ff4718');
    line(x-dx,y-dy,x+dx,y+dy,t<1.1?'#ff5928':gold,2);
    line(x-dx,y-dy,x+dx,y+dy,'#fffbd7');
  }
}
function yellow(x,z,h){
  const s=scale(z),a=X(x,z),b=Y(h,z),d=Math.max(1.9,s*ballRadius);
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
// A planted shoe falls behind the hips at ground speed. The other swings past it.
function stepFoot(metres,side,length){
  const stride=metres/(2*length)+(side<0?.5:0);
  const u=stride-Math.floor(stride);
  return {along:length*(.5-2*u+2*ease(.5,1,u)),lift:Math.max(0,-Math.sin(2*Math.PI*u))};
}
function batter(d){
  const {x,shirt,skin,hand}=d;
  const drive=d.shot==='drive',flick=d.shot==='flick',pull=d.shot==='pull';
  const t=d.t-d.arrive,wind=ease(-.62,-.19,t),down=ease(-.17,0,t);
  const finish=ease(0,pull ? .22 : .32,t),back=ease(.52,1.34,t);
  const active=wind*(1-back),hit=down*(1-back),follow=finish*(1-back);
  const tap=ease(-1.78,-1.49,t)*(1-ease(-1.4,-1.05,t));
  const out=d.bowled?time-d.bowled.at:-1;
  const reset=ease(.72,1.25,out)*(1-ease(2.5,2.94,out));
  const look=ease(.04,.32,out)*(1-ease(.77,1.24,out));
  const c=d.clear;
  const walk=c?ease(c.from,c.tap,time)*(1-ease(c.tap,c.end,time)):0;
  const push=c?ease(c.tap-.3,c.tap,time)*(1-ease(c.tap,c.tap+.43,time)):0;
  const moving=ease(0,.1,walk)*(1-ease(.87,1,walk));
  const stride=c?Math.sin(walk*c.dist*Math.PI/.76)*moving:0;
  const breath=fbm(time*.84+x+12)*2+tap*3-2*Math.abs(stride)+6*push;
  // Plant before the ball arrives. A short ball sends the weight onto the back foot.
  const plant=ease(-.38,-.055,t)*(1-back);
  const stretch=plant*(1-.45*finish),front=-3-plant*d.step;
  const shift=pull?5*plant:drive?-6*stretch:0;
  const turn=(pull?5:flick?7:3)*follow;
  const hx=-3+shift+turn+push*(c?.dx||0)*.4-7*reset;
  const hy=-39+breath+(pull?-2:drive?6:3)*stretch-4*follow+17*reset;
  const batX=32*(d.target-.38);
  player(x+hand*(c?mix(.38,c.x,walk):.38+.35*look),c?c.z*walk:0);
  g.scale(hand,1);
  // Back leg and planted front pad.
  for(const sign of [1,-1]){
    const lead=sign===-1;
    const step=stepFoot(c?c.dist*walk:0,sign,.76);
    const reach=c?moving*step.along/Math.max(.1,c.dist):0;
    const foot=(lead?front:6+(pull?4*plant:0))+(c?32*reach*(c.x-.38):0);
    const knee=(foot+sign*5)*.5-2-(lead&&drive?5:2)*stretch+turn*.6-9*reset;
    const y=(lead?(drive?4*plant:0)-3*Math.sin(plant*Math.PI):-1)-4*Math.sin(look*Math.PI)
      + (c?reach*c.z*3-7*moving*step.lift:0);
    const ky=y-15+(lead&&drive?3*stretch:0)+5*reset;
    limb(hx+sign*3,hy+14,knee,ky,6,pants);
    limb(knee,ky,foot,y-4,6,white);
    box(knee-3,ky-1,6,4,'#fcfff1');
    box(knee-2,ky+3,4,1,'#8fa9b9');
    box(foot-1,y-10,1,7,'#ffffed');
    shoe(foot,y,pull&&follow>.55?1:-1);
  }
  limb(hx+3,hy,hx+2,hy+11,11,shirt);
  box(hx-2,hy+9,11,1,'#526186');
  box(hx+5,hy-3,2,10,shirt[3]);
  const watch=ease(0,.24,t)*(1-ease(.57,1.23,t));
  const head=hx-3+turn*.65+(flick||pull?3:-1)*watch+push*3-3*look;
  oval(head,hy-8,5,6,ink);
  oval(head,hy-10,5,4,shirt[0]);
  box(head-4,hy-11,8,2,shirt[1]);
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
  if(c){
    // Meet the ball with the toe of the bat, then lift the blade on the way back.
    const sweep=(ease(c.tap-.23,c.tap+.23,time)-.5)*(c.sweep||1);
    const reach=ease(c.tap-.42,c.tap-.12,time)*(1-ease(c.tap+.12,c.tap+.52,time));
    gripX=mix(gripX,c.dx+6*sweep,reach);
    gripY=mix(gripY,-18-6*Math.abs(sweep),reach);
    bx=mix(bx,sweep,reach);by=mix(by,1-sweep*sweep,reach);
  }
  // Hold the bat to one side and follow each bail with the free glove.
  let leftX=gripX,leftY=gripY;
  if(reset){
    const first=bail(-1,out),second=bail(1,out),swap=ease(1.77,2.12,out);
    leftX=mix(leftX,mix(first.x,second.x,swap)-12,reset);
    leftY=mix(leftY,mix(first.y,second.y,swap)-2,reset);
    gripX=mix(gripX,5,reset);gripY=mix(gripY,-19,reset);
    bx=mix(bx,.4,reset);by=mix(by,.91,reset);
  }
  for(const side of [-1,1]){
    const u=side<0?leftX:gripX,v=side<0?leftY:gripY;
    const elbow=mix(hx-7+side*6,(hx+u)*.5+side*6,hit+reset);
    const ey=mix(hy+6+side*2,(hy+v)*.5+side*4,hit+reset);
    limb(hx+side*4,hy,elbow,ey,5,shirt);
    limb(elbow,ey,u,v+side*2,4,skin);
  }
  line(gripX-bx*5,gripY-by*5,gripX+bx*7,gripY+by*7,'#673327',2);
  limb(gripX+bx*6,gripY+by*6,gripX+bx*20,gripY+by*20,4,wood);
  line(gripX+bx*8,gripY+by*8,gripX+bx*11,gripY+by*11,'#d45132',2);
  oval(leftX-2*bx*(1-reset),leftY-2*by*(1-reset),3,2,'#effff1');
  oval(gripX+2*bx,gripY+2*by,3,2,'#effff1');
  zoom=1;g.restore();
}

const runUp=2,turnAt=1.28,followThrough=3.1,runStart=26.5;
const releaseX=9/32,releaseHeight=65/32;
function bowlerZ(d){
  const t=d.t,p=d.pickup;
  if(t<0)return d.release-t*d.run;
  const stop=p?p.at:turnAt;
  const end=p?p.z:d.release-followThrough;
  if(t<stop){
    if(p)return mix(p.startZ,end,ease(p.from,stop,t));
    const u=t/stop;
    return d.release-followThrough*u*(2-u);
  }
  // Accelerate out of the turn, then jog at a steady speed until the player is out of frame.
  const u=t-stop;
  return end+(runStart-end)*(u<.32?u*u/.64:u-.16)/(d.gap-runUp-stop-.16);
}

const digits=['75557','26227','71747','71717','55711','74717','74757','71111','75757','75717'];
function jersey(number,x,y){
  for(let i=0;i<number.length;i++){
    const rows=digits[number[i]];
    for(let j=0;j<5;j++)for(let k=0;k<3;k++){
      if(rows[j]&(4>>k))box(x-2*number.length+i*4+k,y+j*1.48,1.2,1.6,'#fffbe0');
    }
  }
}
function bowler(d,z){
  if(z>runStart)return;
  const {t,kit,tone:skin,pickup:p}=d;
  const walk=p?ease(p.from,p.at,t):ease(.99,1.7,t);
  const scoop=p?ease(p.at-.37,p.at,t)*(1-ease(p.at,p.at+.41,t)):0;
  // The last stride depends on run-up speed. Zero is the instant the ball leaves the fingers.
  const phase=t<0?t*d.run/5.3:t;
  const gather=ease(-.68,-.43,phase),brace=ease(-.29,-.085,phase);
  const high=ease(-.23,0,phase),fall=ease(0,.21,t),recover=ease(.22,.6,t);
  const bowl=gather-recover,lean=fall-recover,coil=gather-high;
  const lineX=d.line-.18*fall-.6*ease(20,26,z)*(1-walk);
  const back=p?ease(p.at,p.at+1.15,t):0;
  const offset=p?mix(mix(lineX,p.x,walk),p.x>0?1.12:-1,back):lineX-.5*walk;
  const x=d.x+d.hand*offset;
  if(Math.abs(X(x,z)-W/2)>W/2+scale(z))return;
  const stop=p?p.at:turnAt;
  const distance=p?d.release-p.startZ+p.dist*walk+(t>stop?z-p.z:0):
    t<stop?d.release-z:d.release+z-2*(d.release-followThrough);
  // Start the next running stride on the foot that comes through after release.
  const dist=distance+1.18*fall;
  const stride=dist*Math.PI/1.28;
  const sway=Math.sin(stride),bob=1.55*Math.abs(sway)*(1-bowl)*(1-scoop);
  const cross=p?ease(p.from,p.from+.22,t)*(1-ease(stop,stop+.3,t)):0;
  const across=p?cross*(p.x-d.line+.18)/p.dist:0;
  const along=p?mix(t<stop?-1:1,(p.z-p.startZ)/p.dist,cross):mix(-1,1,walk);
  const bound=Math.sin(Math.PI*ease(-.52,-.27,phase));
  const jump=3.8*bound;
  player(x,z,jump+bob);
  g.scale(d.hand,1);
  const shoulder=high-recover-3*coil-9*lean+sway*1.6*(1-bowl)+(p?p.side*6*scoop:0);
  const y=-41+2*coil+9*lean+22*scoop;
  const wind=ease(-.43,-.26,phase),swing=ease(-.12,.02,phase);
  for(const side of [-1,1]){
    const step=stepFoot(dist,side,1.28),front=side<0;
    const stretch=step.along*(1-bowl)*(1-scoop);
    const swingFoot=front?0:Math.sin(Math.PI*ease(-.09,.34,phase));
    const foot=side*(4+3*scoop)+32*stretch*across+(front?-3*coil:7*swingFoot);
    // Brace on the front heel while the trailing knee folds and swings past.
    const plantZ=front?d.release-.54:d.release+1.3;
    const depth=stretch*along+bowl*Math.max(-.8,Math.min(.78,plantZ-z));
    const lift=front?14*(gather-brace):16*swingFoot;
    const groundY=bob+32*eye*depth/Math.max(1,27-z-depth);
    const fy=groundY-lift-step.lift*(1-bowl)*(1-scoop)*mix(12,8,walk);
    if(groundY-fy+jump<2)oval(foot,groundY+jump,5,1,'#07142999');
    const knee=side*4+(foot-side*4)*.5+across*lift*.45+(front?-4*coil:4*swingFoot);
    limb(side*3,-26+14*scoop,knee,-14+fy*.44+6*scoop,7,pants);
    limb(knee,-14+fy*.44+6*scoop,foot,fy-4,5,pants);
    line(knee+side*2,-15+fy*.44+6*scoop,foot+side*2,fy-5,kit[3]);
    shoe(foot,fy,walk>.5?-1:side);
  }
  const profile=Math.sin(walk*Math.PI)+.84*coil;
  function arm(side){
    const a=shoulder+side*(6-3*profile),ay=y+side*(3*coil-3*(high-recover)+6*lean);
    const run=side*sway;
    let ex=a+side*3,ey=y+9,wx=ex+side*(1-run*3),wy=ey+1+walk*7+run*6;
    if(bowl>0){
      // Bring both hands to the chest before the arms separate.
      let u=shoulder+side*2,v=y-2;
      if(side>0){
        // Project the straight arm through the top of the arc without stopping at release.
        const angle=Math.PI*(1-2*ease(-.26,.26,phase*d.pace/23));
        const reach=a+2+14*Math.sin(angle)-15*ease(.1,.26,t);
        u=mix(u,reach,wind);
        v=mix(v,ay-20*Math.cos(angle),wind);
      }else{
        const pull=ease(-.24,-.025,phase);
        u=mix(u,a-6,wind)+pull*7-10*fall;
        v=mix(v,ay-17,wind)+pull*30-10*fall;
      }
      const bend=side>0?1-wind:1-wind+swing;
      ex=mix(ex,(a+u)*.5+side*6*bend,bowl);
      ey=mix(ey,(ay+v)*.5+8*bend,bowl);
      wx=mix(wx,u,bowl);wy=mix(wy,v,bowl);
    }
    if(side<0&&d.bowled){
      const age=time-d.bowled.at;
      const cheer=ease(.1,.32,age)-ease(.56,.86,age);
      ex-=6*cheer;ey-=9*cheer;wx-=4*cheer;wy=mix(wy,y-10,cheer);
    }
    if(p){
      wx=mix(wx,side*11,scoop);
      wy=mix(wy,side===p.side?-1.5:-7,scoop);
      ex=mix(ex,side*13,scoop);ey=mix(ey,-10,scoop);
    }
    if(N.DEBUG&&side>0&&Math.abs(t)<1e-6){
      console.assert(Math.hypot(wx-32*releaseX,wy-1+32*releaseHeight)<.01,'The ball must leave from the bowling hand.');
    }
    limb(a,ay,ex,ey,5,skin);
    limb(a,ay,mix(a,ex,.53),mix(ay,ey,.53),6,kit);
    limb(ex,ey,wx,wy,4,skin);
    oval(wx,wy,2.3,2.5,skin[0]);
    oval(wx-.3,wy-.3,1.9,2,skin[2]);
    if((side===1&&t<0)||(p?.held&&p.side===side)){
      oval(wx,wy-1,1.65,1.65,gold);
      box(wx-.8,wy-2,1,.8,'#fffab3');
    }
  }
  // Looking from behind, the bowling arm passes beyond the head on the way down.
  const behind=t>.025&&t<.42;
  if(behind)arm(1);
  if(coil>.4)arm(-1);
  // Jersey folds follow the shoulders as the hips turn.
  for(let j=0;j<21;j++){
    const f=j/20,u=shoulder*(1-f),w=7.1+Math.cos(f*5)*1.1-1.8*profile;
    const v=mix(y-3,-24+14*scoop,f);
    box(u-w-1,v,2*w+2,2,ink);
    box(u-w,v,2*w,1.5,kit[0]);
    box(u-w+.7,v,2*w-2,1.3,kit[1]);
    box(u-w+1,v,1+(1-f)*8,1.3,kit[2]);
  }
  line(-5,-24+14*scoop,4,-26+14*scoop,kit[0]);
  line(-5,-26+14*scoop,-1,-27+14*scoop,kit[2]);
  box(shoulder-6,y-3,13,2,kit[3]);
  box(shoulder-4,y-3,8,2,kit[0]);
  if(walk<.45){
    g.save();g.scale(d.hand,1);
    jersey(d.number,d.hand*(shoulder*.72+5*walk),y+2);
    g.restore();
  }else if(walk>.6)box(shoulder-5,y+3,3,2,ice);
  const head=shoulder-lean*4+2*Math.sin(Math.PI*walk)-2*bowl;
  box(head-2,y-8,5,5,skin[1]);
  oval(head,y-9,4.6,6,ink);
  const face=ease(.32,.76,walk);
  oval(head,y-9,4,5,skin[0]);
  if(face>0)oval(head+3*profile,y-8,4*face,4,skin[2]);
  for(const side of [-1,1])oval(head+side*4.2,y-8,.65,1.4,skin[1]);
  oval(head-profile,y-11,4.9,5-2.3*face,'#101b30');
  if(d.hair==='curls'){
    for(let j=0;j<8;j++)oval(head+j-3.5,y-14+Math.abs(j-3.5)*.46,1.65,1.96,j<4?'#283251':'#101b30');
  }else if(d.hair==='band'){
    box(head-5,y-11,10,1.8,kit[3]);
    box(head+2,y-11,2,1.8,ice);
  }
  line(head-3,y-14,head-1,y-15,'#655675',.6);
  if(face>.5){
    for(const side of [-1,1])box(head+profile*3+side*1.8-1,y-8.5,1.4,1.1,ink);
    box(head+profile*3-1.4,y-6,2.7,1,skin[0]);
  }
  if(coil<=.4)arm(-1);
  if(!behind)arm(1);
  zoom=1;g.restore();
}

const gravity=9.81;
function delivery(r,previewWicket=false){
  // Keep the draw order fixed even when a stroke is forced in the debugger.
  const release=mix(16.6,17.4,r()),run=mix(5,5.6,r()),speed=r(),pitch=r(),bounceFactor=r();
  const width=r(),line=mix(-.58,-.48,r()),error=mix(-.104,.104,r()),stride=r();
  const choice=shots[Math.floor(r()*shots.length)];
  const shot=previewWicket?'drive':shots.includes(debugShot)?debugShot:choice;
  const drive=shot==='drive',flick=shot==='flick',pull=shot==='pull';
  const yorker=previewWicket||(drive&&pitch<.22&&debugShot!=='drive');
  const pace=pull?mix(24,28,speed):mix(19,25,speed);
  const length=yorker?1.45+pitch*.55:pull?mix(7.2,7.85,pitch):drive?mix(2.3,3.7,pitch):mix(3.1,4.9,pitch);
  // A yorker is aimed at the base of the stumps and gives the batter less room for error.
  const target=yorker?mix(-.22,-.16,width):pull?mix(-.34,-.2,width):flick?mix(.07,.2,width):mix(-.32,-.16,width);
  const aim=previewWicket?-.06:yorker?-.1+error*.7:target+error;
  const step=drive?mix(8,11,stride):mix(4,7,stride);
  const contact=drive ? .95 : .48,bounce=(release-length)/pace;
  const vy=(ballRadius-releaseHeight)/bounce+gravity*bounce/2;
  const up=(gravity*bounce-vy)*(pull?mix(.74,.81,bounceFactor):mix(.55,.71,bounceFactor));
  const after=(length-contact)/(pace*.86);
  return {shot,yorker,release,run,pace,length,bounce,vy,up,contact,arrive:bounce+after,
    height:ballRadius+up*after-gravity*after*after/2,target,line,aim,step,
    t:-runUp,ball:null,pickup:null,bowled:null};
}
function makeLane(i,hand,guard,t){
  const r=stream(324+i);
  const d={...delivery(r,i===0&&debugShot==='bowled'),r,x:lane*i,hand,guard,t,rattle:-2,shirt:shirt(),skin:choose(skins),
    kit:shirt(),tone:choose(skins),number:String(1+Math.floor(wardrobe()*99)),hair:choose(['band','curls','short']),
    balls:[],stock:i===0?6:3};
  // Spares start in the grass between the mat and the nets.
  for(let j=0;j<d.stock;j++){
    const x=j===0?-1.65:j<3?1.85+.22*r():(r()<.5?1:-1)*(1.4+.65*r());
    d.balls.push(loose(x,j===0?5+r()*5:j<3?j-1+r()*.8:3+(j-3)*4+r()*3));
  }
  return d;
}
const main=makeLane(0,1,0,N.RM?-.02:-.78),other=makeLane(-1,1,.45,1.85);
const lanes=[main,other,makeLane(1,-1,-.43,.36),makeLane(2,1,.18,-1.7)];

// Measure the gap from release to release, including the run back.
function schedule(d){
  d.gap=d===main?6+2*d.r():6.6+4*d.r();
  d.resetAt=2.15+(d.shot==='block' ? .12 : .52)*d.r();
  d.due=time-d.t+d.gap-runUp;
}
for(const d of lanes)schedule(d);
function start(d,at){
  const last=d.ball;
  Object.assign(d,delivery(d.r));
  if(N.DEBUG&&last&&last.z<=21.5)console.assert(d.balls.includes(last),'A new run-up must leave the previous ball in play.');
  d.t+=time-at;
  schedule(d);
}

// The sky and railway keep their own time without changing the deliveries.
const outside=stream(819),wait=mean=>-Math.log(1-outside())*mean;
const next={delivery:main.due,practice:other.due,window:expo(6),breeze:expo(4),train:wait(5),meteor:wait(37)};
function fire(event,at=time){
  switch(event){
    case 'delivery':
      start(main,at);next.delivery=main.due;
      break;
    case 'practice':
      start(other,at);next.practice=other.due;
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
  const h=a<0?releaseHeight+vy*t-gravity*t*t/2:ballRadius+up*a-gravity*a*a/2;
  return {x:mix(d.line+releaseX,d.aim,t/arrive),z,h};
}
function strike(d){
  if(N.DEBUG){
    const atBat=incoming(d,d.arrive);
    console.assert(Math.abs(atBat.z-d.contact)<1e-6&&Math.abs(atBat.h-d.height)<1e-6&&d.height>ballRadius,
      'The incoming ball must meet the swing at the predicted height.');
    if(d.shot==='pull')console.assert(d.height>1.1&&d.height<1.6,'Bouncer outside pulling height.');
  }
  const hit=Math.abs(d.aim-d.target)<.088;
  // Work in right-handed coordinates and mirror the player and ball together.
  const range=(a,b)=>mix(a,b,d.r());
  let speed=-d.pace*.78,angle=0,vy=d.up-gravity*(d.arrive-d.bounce);
  if(hit){
    if(d.shot==='pull'){
      speed=range(17,23);angle=range(1.21,1.52);vy=range(-2.5,.5);
    }else if(d.shot==='flick'){
      speed=range(10,16);angle=range(.68,1.1);vy=range(.4,2.2);
    }else{
      // Take the pace off a block so the batter can reach it before the next run-up.
      const block=d.shot==='block';
      speed=block?range(1.05,1.56):range(13,21);
      angle=range(-.48,.28);vy=range(-2,block?-.3:2);
    }
  }
  d.ball={x:d.aim,h:d.height,z:d.contact,vx:speed*Math.sin(angle),vz:speed*Math.cos(angle),
    vy,net:false,hit};
  d.balls.push(d.ball);
  if(N.DEBUG&&hit&&(d.shot==='pull'||d.shot==='flick')){
    console.assert(d.ball.vx>0&&d.ball.vz>0,'Leg-side stroke went the wrong way.');
  }
  if(d!==main)return;
  if(hit)stats.hits++;
  N.log(hit?{
    drive:'A drive off the front foot.',block:'Soft hands, back down the mat.',
    flick:'Flicked off the pads to leg.',pull:'Pulled through square leg.'
  }[d.shot]:'Beaten by the ball.');
  N.stats(stats);
}
// Equal masses. Only the part of velocity along the line of centres changes hands.
function collide(a,b){
  const x=b.x-a.x,z=b.z-a.z,y=b.h-a.h,dist=x*x+z*z+y*y;
  if(!dist||dist>4*ballRadius*ballRadius)return false;
  const approach=(a.vx-b.vx)*x+(a.vz-b.vz)*z+(a.vy-b.vy)*y;
  if(approach<=0)return false;
  const impulse=.86*approach/dist;
  a.vx-=impulse*x;a.vz-=impulse*z;a.vy-=impulse*y;
  b.vx+=impulse*x;b.vz+=impulse*z;b.vy+=impulse*y;
  return true;
}
function travel(d,b,dt){
  // The slack net and long grass catch the rebound beside the raised mat.
  if(Math.abs(b.x)>matHalf){
    const side=Math.sign(b.x);
    b.vx=side*Math.max(side*b.vx,4*(matHalf+.18-Math.abs(b.x)));
  }
  b.x+=b.vx*dt;b.z+=b.vz*dt;
  b.h+=(b.vy-gravity*dt*.5)*dt;b.vy-=gravity*dt;
  if(b.h<=ballRadius){
    b.h=ballRadius;
    b.vy=b.vy<-.48?-b.vy*.49:0;
    const speed=Math.hypot(b.vx,b.vz);
    const drag=Math.abs(b.x)<matHalf?1.55:2.4;
    const friction=b.vy ? .93 : speed?Math.max(0,1-dt*drag/speed):0;
    b.vx*=friction;b.vz*=friction;
  }
  // A deflection off the top of a loose ball can reach the roof net.
  if(b.h>5.2){b.h=5.2;b.vy*=-.2;b.vx*=.5;b.vz*=.5;}
  if(b.z<=-.58&&b.z-b.vz*dt>-.58&&Math.abs(b.x)<.19&&b.h<.78){
    // A glancing blow sends the ball away from the stumps while the batter resets them.
    b.vx=-Math.sign(b.x||1)*b.vz*.25;
    b.vz*=-.19;b.vy=Math.abs(b.vy)*.4;
    d.rattle=time;
    if(b===d.ball&&b.hit===false&&!b.net&&!d.bowled){
      d.bowled={at:time,stump:Math.sign(b.x)*Math.round(Math.abs(b.x)/.13)};
      if(d===main){
        stats.wickets++;N.stats(stats);
        N.log('Bowled! Both bails go flying.');
      }
    }else if(d===main)N.log('Off the stumps!');
  }
  const edge=lane/2-ballRadius;
  if(Math.abs(b.x)>edge||b.z< -1.5){
    const side=Math.abs(b.x)>edge;
    b.x=Math.max(-edge,Math.min(edge,b.x));
    b.z=Math.max(-1.5,b.z);
    if(d===main&&b===d.ball&&!b.net&&b.hit&&!b.returned){
      stats.nets++;N.stats(stats);
      b.impact={at:time,x:b.x,z:b.z,h:b.h};
    }
    b.net=true;
    b.vx=side?-.14*b.vx:-Math.sign(b.x||1)*b.vz*.22;
    b.vz*=side ? .82 : -.06;b.vy*=.32;
    // A hard strike lifts the loose hem and rolls nearby balls out of the folds.
    const kick=Math.abs(side?b.vx:b.vz);
    if(kick>.7)for(const a of d.balls){
      const f=1-Math.hypot(b.x-a.x,b.z-a.z)/1.35;
      if(f<=0||a===b||a.h>.1)continue;
      a.vx+=b.vx*f*.67;a.vz+=(a.z-b.z+.4)*kick*f;a.vy+=kick*f*.5;
    }
  }
}
function moveBalls(d,dt){
  // At top pace a ball can cross another in one tick. Resolve that part of play in smaller steps.
  const balls=d.balls;
  const fast=d.t>=d.arrive&&d.t<d.arrive+dt||balls.some(b=>Math.abs(b.vx)+Math.abs(b.vz)>7);
  const n=fast?Math.ceil(dt*420):1,step=dt/n;
  for(let j=1;j<=n;j++){
    const t=d.t-(n-j)*step;
    if(!d.ball&&t>=d.arrive&&t-step<d.arrive)strike(d);
    for(let i=balls.length-1;i>=0;i--){
      const b=balls[i];
      if(stopped(b))continue;
      travel(d,b,b===d.ball?Math.min(step,t-d.arrive):step);
      // Beyond the bottom of the view, past the bowling crease.
      if(b.z>21.5&&(b.z>26.5||Y(b.h+ballRadius,b.z)>H+1)){balls.splice(i,1);continue;}
      for(const a of balls)if(a!==b&&collide(b,a)&&d===main&&b===d.ball&&!b.returned)N.log('Clips a spare ball and sends it rolling.');
    }
  }
}

// Clear the strip first, then work through the oldest spares along the net.
function collect(d,byBat,blocking){
  if(d.clear||(!blocking&&d.balls.length<=d.stock+(d.pickup&&!d.pickup.held?1:0)))return;
  for(const b of d.balls){
    if(!stopped(b)||(blocking?b!==blocking:b===d.ball))continue;
    if(byBat){
      if(b.z>=9)continue;
      const sweep=blocking?Math.sign(b.x||1):0;
      const x=sweep?b.x-sweep*.46:Math.min(1.75,b.x+.46),z=b.z-.24,dist=Math.hypot(x-.38,z);
      const reach=.4+dist/4.75;
      if(d.t+2*reach>d.gap-.85)continue;
      d.clear={b,x,z,dist,sweep,dx:32*(b.x-x),from:time,tap:time+reach,end:time+2*reach};
      if(d.balls.length>d.stock+1)d.resetAt=d.t+2*reach+.18;
    }else{
      if(b.z<9)continue;
      const side=b.x<0?-1:1,x=b.x-side*.34;
      const z=bowlerZ(d),dist=Math.max(.1,Math.hypot(z-b.z,d.line-.18-x)),reach=.46+dist/4.7;
      if((runStart-b.z)/(d.gap-runUp-d.t-reach-.16)>7)continue;
      d.pickup={b,side,x,z:b.z,dist,startZ:z,from:d.t,at:d.t+reach};
    }
    break;
  }
}
function field(d,prev){
  // Wait for a missed delivery to clear the wicket before crossing the pitch.
  const ready=Math.max(.9,d.arrive+.13);
  if(!d.bowled&&prev<ready&&d.t>=ready)collect(d,false);
  if(!d.bowled&&d.t>=d.resetAt){
    const blocking=d.balls.find(onMat);
    if(!blocking||stopped(blocking)){
      d.resetAt=Infinity;
      collect(d,true,blocking);
    }
  }
  const p=d.pickup;
  if(p&&prev<p.at&&d.t>=p.at){
    const i=d.balls.indexOf(p.b);
    if(i>=0&&Math.hypot(p.b.x-p.x,p.b.z-p.z)<.56){
      d.balls.splice(i,1);p.held=true;
      if(d===main)N.log('The bowler scoops one up.');
    }
  }
  const c=d.clear;
  if(c&&time>=c.tap&&!c.swung){
    c.swung=true;
    const b=c.b;
    if(Math.hypot(b.x-c.x,b.z-c.z)<.65&&b.h<.12){
      b.returned=true;
      if(c.sweep&&d.balls.length<=d.stock+1){
        b.vx=c.sweep*3.8;b.vz=1+d.r();b.vy=.4+d.r()*.4;
        if(d===main)N.log('The batter taps the ball off the pitch.');
      }else{
        // Send excess balls back along the same side, clear of the run-up.
        b.vz=16+d.r()*1.7;b.vy=3.7+d.r()*.9;
        b.vx=(Math.sign(b.x||1)*1.7-b.x)*b.vz/((c.sweep?14:20)-b.z);
        if(d===main)N.log('The batter knocks a spare ball back.');
      }
    }
  }
  if(c&&time>=c.end)d.clear=null;
}
function update(dt){
  time+=dt;
  for(const d of lanes){
    const prev=d.t;
    d.t+=dt;
    if(N.DEBUG&&prev<0&&d.t>=0)console.assert(!d.balls.some(onMat),'The mat must be clear at release.');
    if(d===main&&prev<0&&d.t>=0){
      stats.balls++;N.stats(stats);
      N.log(d.yorker?'A yorker at the toes.':d.shot==='pull'?'A bouncer!':d.shot==='flick'?'On the pads.':d.length<3.7?'Pitched right up.':'On a good length.');
    }
    moveBalls(d,dt);
    field(d,prev);
    if(d!==main&&d!==other&&time>=d.due)start(d,d.due);
  }
  for(const key in next)if(time>=next[key])fire(key,next[key]);
}
function drawBall(d,b){
  const {x,hand}=d;
  if(b.h>.08){
    // A short exposure makes a fast ball readable against the mat.
    const prev=b.vx===undefined?incoming(d,Math.max(0,d.t-.024)):
      {x:b.x-b.vx*.024,z:b.z-b.vz*.024,h:b.h-b.vy*.024};
    const a=X(x+hand*b.x,b.z),y=Y(b.h,b.z);
    line(X(x+hand*prev.x,prev.z),Y(prev.h,prev.z),a,y,'#ffdc4399',2);
    glow(a,y,6,'#ffce37');
  }
  yellow(x+hand*b.x,b.z,b.h);
}
function drawLane(d){
  const z=bowlerZ(d),age=d.t-d.bounce;
  wicket(d);
  for(const b of d.balls)if(b.z<0)drawBall(d,b);
  batter(d);
  if(age>0&&age<.24){
    const p=incoming(d,d.bounce);
    const x=X(d.x+d.hand*p.x,p.z),y=Y(0,p.z);
    for(let j=0;j<8;j++){
      const u=age/(.13+.014*j);
      if(u<1)box(x+(j-3.5)*u*3,y-u*(1-u)*(8+j*2),1,1,j%2?'#fff8c1':'#6f6843');
    }
  }
  for(const b of d.balls)if(b.z>=0&&b.z<=z)drawBall(d,b);
  if(d.t>=0&&d.t<d.arrive&&!d.ball)drawBall(d,incoming(d));
  bowler(d,z);
  for(const b of d.balls)if(b.z>z)drawBall(d,b);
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
  for(const d of visibleLanes)if(d!==main)drawLane(d);
  drawMesh();
  drawLane(main);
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
  for(const side of [-1,1]){
    const home=bail(side,2.5);
    console.assert(bail(side,.3).y< -24&&home.x===side*2.5&&home.y===-24,'A bail must lift and return to its slot.');
  }
  const a=loose(0,0),b=loose(2*ballRadius,0);
  a.vx=10;
  console.assert(collide(a,b)&&b.vx>a.vx&&Math.abs(a.vx+b.vx-10)<1e-6,'A loose ball must take momentum from the shot.');
  function step(seconds=1/60){
    for(let t=seconds;t>1e-9;t-=1/120)update(Math.min(t,1/120));
    draw();N.refresh();
  }
  window.CN={pause(){N.paused=true;},resume(){N.paused=false;},run:step,step,draw,fire,rebuild,
    state:()=>({time,main,other,lanes,visible:visibleLanes.length,stats,next,train,meteor})};
}
})();
