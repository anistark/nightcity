/* Ringside: a boxing night in an open-air ring between two buildings, in isometric view.
   Two boxers of one weight class walk on, fight one-minute rounds in their own styles, and walk off for the next two.
   Every choice comes from one generator seeded with the moment the page opens. A punch is thrown at where the other
   boxer's head or body is, and whether it lands depends on where that is when the glove arrives. A boxer who goes down
   falls as a set of joints under gravity, so no two falls are the same. */
(()=>{
'use strict';
const cv=document.getElementById('scene');
let ctx=cv.getContext('2d');
// Seed, frame loop, embed mode and overlay come from the shared runtime, ../assets/js/nightcity.js.
const{RM,LOWQ,DEBUG,R,rr,ri,pick,chance,expo,gauss,shuffle,wpick,noise,fbm,sfc32,cyrb128,seed:SEED_STR}=NightCity;
const QS=new URLSearchParams(location.search);

/* ---------- helpers ---------- */
const PI=Math.PI,clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,u)=>a+(b-a)*u,hyp=Math.hypot,sin=Math.sin,cos=Math.cos;
const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
const mix3=(a,b,u)=>[lerp(a[0],b[0],u),lerp(a[1],b[1],u),lerp(a[2],b[2],u)];
const wrap=a=>{while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a;};
const cap=s=>s[0].toUpperCase()+s.slice(1);
const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const norm=a=>{const l=hyp(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l];};
// x runs right and down the screen, z left and down, h up. With that, forward x up gives a body's right.
const cross=(a,b)=>[a[2]*b[1]-a[1]*b[2],a[0]*b[2]-a[2]*b[0],a[1]*b[0]-a[0]*b[1]];
function mk(w,h){const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return[c,c.getContext('2d')];}
function hex(c){const n=parseInt(c.slice(1),16);return[(n>>16)&255,(n>>8)&255,n&255];}
const shadeMemo=new Map();
function shade(c,f){
  const key=c+(f*100|0);let v=shadeMemo.get(key);
  if(!v){v='#'+hex(c).map(x=>f<0?x*(1+f):x+(255-x)*f).map(x=>clamp(Math.round(x),0,255).toString(16).padStart(2,'0')).join('');shadeMemo.set(key,v);}
  return v;
}
function blend(a,b,u){const p=hex(a),q=hex(b);return'#'+p.map((x,i)=>Math.round(lerp(x,q[i],u)).toString(16).padStart(2,'0')).join('');}

/* ---------- the place, in metres ----------
   The ring is centred on the origin. The red corner is on the left of the screen, the blue on the right, and the two
   neutral corners are at the back and the front. Rings are 16 to 20 feet inside the ropes. */
const RING_FT=DEBUG&&+QS.get('ring')||pick([16,18,18,20]);
const RS=RING_FT*.3048/2,AP=RS+.62,PH=.95;
const POST=RS+.3,POST_H=1.42,ROPES=[.4,.7,1,1.3];
const WALL=AP+3.6,STAIR=RS-.6,DOORU=AP+1;
// The height of whatever is underfoot: the lot, a step up to a corner, or the ring.
function ground(x,z){
  if(Math.abs(x)<AP&&Math.abs(z)<AP)return PH;
  for(let s=0;s<2;s++){const u=s?z:x,v=s?x:z;if(Math.abs(u+STAIR)<.46&&v>=AP&&v<AP+1.04)return PH*(.75-.25*Math.floor((v-AP)/.347));}
  return 0;
}
const MAT=pick([['white','#b9bcc8','#2c4f8f'],['sky','#8fb0cc','#1f3f78'],['grey','#9a9eac','#8a2c3a'],['sand','#c2b49a','#3a4a7a'],['teal','#7fb0ac','#123f4a']]);
const SKIRT=pick(['#1d2440','#31182c','#14323a','#2c2436','#3a1c1c']);
const ROPESET=pick([['#d8404a','#e8e8f0','#3a6ad8','#e8e8f0'],['#e8e8f0','#e8e8f0','#e8e8f0','#e8e8f0'],['#d8404a','#d8404a','#3a6ad8','#3a6ad8'],['#f0c850','#1c1c26','#f0c850','#1c1c26']]);
const RED='#ff4a55',BLUE='#4a8cff',CORNER=[RED,BLUE],CNAME=['Red','Blue'];
// Red's side of everything, swapped across the diagonal for blue.
const M=(s,x,z)=>s?[z,x]:[x,z];
const LIGHTS=[{x:-WALL+.5,z:-1.9,h:7.2},{x:-1.9,z:-WALL+.5,h:7.2},{x:AP+5,z:AP+5,h:7.5}].map(L=>({...L,I:1,mode:null,until:0}));

let t=0;
const stats={bouts:0,rounds:0,landed:0,downs:0,thrown:0,stops:0,ways:{},kinds:{},resets:0,falls:{},moves:{},special:{}};
function log(text){stats.events=(stats.events||0)+1;NightCity.log(text);}

/* ---------- looks ---------- */
const SKIN=['#f0c6a2','#e0ac7e','#c68a5e','#a86f45','#80502f','#5f3a25'];
const HAIR=['#17120f','#2b1e17','#54371d','#8a5a2a','#c9a055','#b8b8c2','#120e0c'];
const CLOTH=['#3a3350','#2d4f48','#6a2f3a','#33405c','#5a4a34','#3a3d4c','#23222e','#8a8a98','#2f6a7a','#84452f','#46603c','#62508a','#a8a4b4','#8a3f5a','#3f5a94','#b08a4a'];
const PANTS=['#1c1b27','#262b45','#33333f','#423930','#33424f','#4a4a58'];
function mkLook(o){
  return Object.assign({skin:pick(SKIN),hair:pick(HAIR),hairdo:wpick([['short',3],['buzz',1.4],['fade',1.6],['curly',1.2],['bun',1],['long',1.6],['bald',.7],['braids',.8]]),
    beard:wpick([[null,4],['stubble',1.2],['goatee',.7],['full',1]]),hat:wpick([[null,5],['cap',1.2],['beanie',1]]),glasses:chance(.18),
    top:wpick([['tee',2],['hoodie',1.6],['jacket',2],['shirt',1]]),topCol:pick(CLOTH),botCol:pick(PANTS),shoes:pick(['#d8dae6','#1c1b27','#6a4a32','#8a8a96']),hatCol:pick(CLOTH)},o||{});
}

/* ---------- people ----------
   Everyone is the same rig. A pose is 18 numbers in the body's own frame: forward, side and height of the hips, chest,
   head and hands, and how far hips and shoulders are turned. Poses ease from one to the next, and sixteen joints are
   worked out from them. A falling boxer is those same sixteen joints left to gravity. */
const HF=0,HS=1,HH=2,HY=3,CF=4,CS=5,CH=6,SY=7,DF=8,DS=9,DH=10,RF=11,RSD=12,RH=13,LF=14,LS=15,LH=16,TL=17,NP=18;
const RATE=[14,14,14,18,16,16,16,20,17,17,17,17,17,17,17,17,17,14];
// Joints: right side then left.
const hipR=0,hipL=1,knR=2,knL=3,anR=4,anL=5,shR=6,shL=7,elR=8,elL=9,haR=10,haL=11,NK=12,HD=13,toR=14,toL=15;
let UID=0;
function mkPerson(o){
  const p={hgt:clamp(1.7+gauss()*.09,1.5,1.95),g:clamp(1+gauss()*.09,.82,1.25),x:0,z:0,h:0,vx:0,vz:0,face:0,look:null,arm:'side',sit:0,kneel:0,crouch:0,lean:0,
    ff:[[0,.1],[0,-.1]],fp:null,C:null,T:new Float64Array(NP),pts:null,path:null,spd:rr(1,1.4),gait:rr(0,6),seed:rr(0,900),turn:0,nod:0,sp:0,rate:1,after:null,dim:0,uid:++UID,rank:1};
  return Object.assign(p,o||{});
}
function faceTo(p,a,dt,rate){p.face+=clamp(wrap(a-p.face),-(rate||6)*dt,(rate||6)*dt);}
const angTo=(p,x,z)=>Math.atan2(z-p.z,x-p.x);

/* Two-bone IK: the middle joint of a limb from a to b, bending toward bend. */
function ik2(a,b,l1,l2,bend){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],L=Math.max(1e-4,hyp(dx,dy,dz)),ux=dx/L,uy=dy/L,uz=dz/L,dl=Math.min(L,(l1+l2)*.999);
  const x=(l1*l1-l2*l2+dl*dl)/(2*dl),y=Math.sqrt(Math.max(0,l1*l1-x*x)),bd=bend[0]*ux+bend[1]*uy+bend[2]*uz;
  const vx=bend[0]-ux*bd,vy=bend[1]-uy*bd,vz=bend[2]-uz*bd,vl=hyp(vx,vy,vz)||1;
  return[a[0]+ux*x+vx/vl*y,a[1]+uy*x+vy/vl*y,a[2]+uz*x+vz/vl*y];
}

/* Feet stay planted where they land and only lift for a step, so nobody skates. A boxer's steps are short and quick,
   and the foot on the side they are going to moves first, so the feet never cross. */
function footHome(p,i,a){const q=p.ff[i],c=cos(p.face),s=sin(p.face);return[p.x+p.vx*a+c*q[0]-s*q[1],p.z+p.vz*a+s*q[0]+c*q[1]];}
// On the steps a foot finds its own step. Anywhere else it is on whatever the body is on.
const gOf=(p,x,z)=>p.climb?ground(x,z):p.h>.4?PH:0;
function plant(p){p.fp=[0,1].map(i=>{const n=footHome(p,i,0);return{x:n[0],z:n[1],h:0,g:gOf(p,n[0],n[1]),g0:0,g1:0,L:0,sw:false,u:0,fx:n[0],fz:n[1],tx:n[0],tz:n[1],yaw:p.face,heel:0};});}
function updateFeet(p,dt){
  if(!p.fp)plant(p);
  const F=p.fp,bx=p.box&&p.guardUp,sp=hyp(p.vx,p.vz);p.sp=sp;
  const T=bx?clamp(.2-sp*.035,.12,.2)*(p.spec&&p.spec.k==='shuffle'?.62:1):clamp(.38-sp*.08,.2,.36);let lift=bx?.025+.015*sp:.05+.045*sp;if(p.hiStep)lift=Math.max(lift,p.hiStep);
  let swinging=false;
  for(let i=0;i<2;i++){
    const f=F[i],ls=p.ls||0,lead=ls>0?0:1;
    let yaw=p.face+(i?-.12:.12),heel=0;
    if(bx){const pv=i===lead?p.pivL||0:p.pivR||0;yaw=p.face-ls*(i===lead?.2-.9*pv:lerp(.85,.05,pv));heel=(i===lead?.005:.03)+.05*pv+(p.hop||0)*.03;}
    f.yaw+=wrap(yaw-f.yaw)*(1-Math.exp(-dt*13));f.heel+=(heel-f.heel)*(1-Math.exp(-dt*16));
    if(!f.sw)continue;
    swinging=true;f.u+=dt/T;
    const u=Math.min(1,f.u),e=u*u*(3-2*u);let n=footHome(p,i,T*(1-u)+T*.5);if(p.cx)n=keepOff(p,n);
    // Each foot has its own ground under it, which matters on the steps.
    const nx=lerp(f.tx,n[0],.3),nz=lerp(f.tz,n[1],.3),ng=gOf(p,nx,nz);if(u<.5||ng===f.g1){f.tx=nx;f.tz=nz;f.g1=ng;}
    f.x=lerp(f.fx,f.tx,e);f.z=lerp(f.fz,f.tz,e);f.g=lerp(f.g0,f.g1,e);f.h=sin(PI*u)*Math.max(f.L,.07+.6*Math.abs(f.g1-f.g0));
    if(f.u>=1){f.sw=false;f.h=0;f.x=f.tx;f.z=f.tz;f.g=f.g1;}
    p.gait=(i?PI:0)+PI*u;
  }
  const start=i=>{const f=F[i];let n=footHome(p,i,T*1.5);if(p.cx)n=keepOff(p,n);f.sw=true;f.u=0;f.fx=f.x;f.fz=f.z;f.tx=n[0];f.tz=n[1];f.g0=f.g;f.g1=gOf(p,n[0],n[1]);f.L=lift;p.lastStep=i;};
  let best=-1,err=0;
  for(let i=0;i<2;i++){
    if(F[i].sw)continue;
    const n=footHome(p,i,0),far=hyp(F[i].x-n[0],F[i].z-n[1]);
    if(far>(bx?.3:.46)){start(i);swinging=true;continue;}
    const m=footHome(p,i,T*.5);let e=hyp(F[i].x-m[0],F[i].z-m[1]);
    if(bx&&sp>.1){const c=cos(p.face),s=sin(p.face),q=p.ff[i],dd=(c*q[0]-s*q[1])*p.vx+(s*q[0]+c*q[1])*p.vz;e*=1+.3*Math.sign(dd);}
    else if(sp>.3&&i===p.lastStep)e*=.6;
    if(e>err){err=e;best=i;}
  }
  if(swinging)return;
  if(best>=0&&err>(bx?.06+sp*T*.4:sp>.3?Math.max(.06,sp*T*.55):.12))start(best);
}

/* Poses for everyone who isn't boxing: the referee, the corners, the officials and the crowd. */
function personSpec(p,T,dt){
  const H=p.hgt,sp=p.sp||0,w=p.seed,br=sin(t*1.7+w)*.006;
  let hip=H*.525-p.crouch*.22,f=0,cf=p.lean*.3+sp*.03,ch=H*.285;
  if(p.sit){hip=p.sit+.07;f=-.04;cf=.02+p.lean*.28;ch=H*.285*(1-.12*p.lean);}
  else if(p.kneel){hip=H*.3;cf=.08+p.lean*.2;}
  else if(sp>.15)hip+=.018*cos(2*p.gait)-.01;
  // Folded over to go between the ropes.
  const dk=p.duck||0;if(dk){hip-=.27*dk*H/1.75;cf+=.36*dk;ch*=1-.6*dk;}
  const cy=hip+ch*(1-.25*p.crouch)+br;
  if(p.crouch)cf+=p.crouch*.28;
  T[HF]=f-p.crouch*.1;T[HS]=0;T[HH]=hip;T[HY]=0;T[CF]=f+cf;T[CS]=p.sway||0;T[CH]=cy;T[SY]=p.turn*.35;T[TL]=0;
  T[DF]=T[CF]+.03+p.nod*.07+.17*dk;T[DS]=T[CS];T[DH]=cy+H*.118-p.nod*.03-H*.1*dk;
  const st=clamp(sp*.13,0,.26),sw=-sin(p.gait)*st,a=p.arm,cx=T[CF];
  const hands=(rf,rs,rh,lf,ls,lh)=>{T[RF]=rf;T[RSD]=rs;T[RH]=rh;T[LF]=lf;T[LS]=ls;T[LH]=lh;};
  const osc=(f,ph)=>sin(t*f+(ph||0)+w);
  if(a==='grab'){
    // Hands on something in the world: a rope, a robe on somebody's shoulders.
    const G=typeof p.grab==='function'?p.grab():p.grab,c=cos(p.face),s=sin(p.face),at=i=>{const g=G&&G[i];if(!g)return[0,(i?-.21:.21)*p.g,hip-.03];const dx=g[0]-p.x,dz=g[1]-p.z;return[dx*c+dz*s,dz*c-dx*s,g[2]-p.h-(p.j||0)];},r=at(0),l=at(1);
    hands(r[0],r[1],r[2],l[0],l[1],l[2]);
  }
  else if(a==='give')hands(cx+.42,.1,cy+.2,cx+.42,-.1,cy+.2);
  else if(a==='shrug')hands(-.14,.25,hip+.12,-.14,-.25,hip+.12);
  else if(a==='drape')hands(sw*.5,.21*p.g,hip-.03,cx+.27,-.1,cy-.2);
  else if(a==='rest')hands(.05,.27,hip+.1,.05,-.27,hip+.1);
  else if(a==='clap'){const g=.035+.07*Math.abs(osc(p.beat||9));hands(cx+.26,g,cy-.1,cx+.26,-g,cy-.09);}
  else if(a==='cheer'){const b=.05*osc(9);hands(cx+.06,.2,cy+.5+b,cx+.06,-.2,cy+.48-b);}
  else if(a==='fist'){const b=.09*osc(8);hands(cx+.12,.18,cy+.42+b,cx+.22,-.12,cy-.2);}
  else if(a==='ohno')hands(cx+.04,.11,cy+.26,cx+.04,-.11,cy+.26);
  else if(a==='mouth')hands(cx+.13,.03,cy+.1,cx+.15,-.05,cy+.08);
  else if(a==='phone')hands(cx+.28,.05,cy+.06,cx+.24,-.08,cy-.02);
  else if(a==='sip'){const u=smooth(sin(t*.8+w)*2.5-.9);hands(lerp(cx+.26,cx+.12,u),lerp(.14,.04,u),lerp(cy-.28,cy+.09,u),.28,-.12,hip+.06);}
  else if(a==='point')hands(cx+.46,.14,cy+.1,.1,-.18,hip-.02);
  else if(a==='write'){hands(cx+.34+.015*osc(11),.08+.02*osc(5),hip+.22,cx+.32,-.14,hip+.22);}
  else if(a==='table')hands(cx+.34,.14,hip+.22,cx+.32,-.14,hip+.22);
  else if(a==='bell'){const b=p.ring>0?.1*Math.abs(sin(t*16)):0;hands(cx+.46,.22,hip+.32+b,cx+.3,-.14,hip+.22);}
  else if(a==='card')hands(cx+.16,.17,cy+.4,cx+.16,-.17,cy+.4);
  else if(a==='count'){const n=p.beatN||0,e=Math.pow(1-clamp(p.beatT||0,0,1),2);hands(cx+.38,.16,cy-.12+.5*e,cx+.16,-.2,cy-.2+(n>5?.34:0));}
  else if(a==='wave'){const b=sin(t*8);hands(cx+.12,-.12+.36*Math.abs(b),cy+.42,cx+.12,.12-.36*Math.abs(b),cy+.42);}
  else if(a==='nodown'){const b=sin(t*8);hands(cx+.3,-.1+.36*Math.abs(b),hip+.02,cx+.3,.1-.36*Math.abs(b),hip+.02);}
  else if(a==='touch')hands(cx+.4,.07,cy-.06,cx+.4,-.07,cy-.06);
  else if(a==='part')hands(cx+.36,.34,cy-.02,cx+.36,-.34,cy-.02);
  else if(a==='call')hands(cx+.34,.3+.08*osc(5),cy+.1,cx+.34,-.3-.08*osc(5,2),cy+.1);
  else if(a==='hold2')hands(.04,.42,hip+.04,.04,-.42,hip+.04);
  else if(a==='raiseR')hands(.02,.36,cy+.52,.04,-.42,hip+.04);
  else if(a==='raiseL')hands(.04,.42,hip+.04,.02,-.36,cy+.52);
  else if(a==='raise2')hands(.02,.36,cy+.52,.02,-.36,cy+.52);
  else if(a==='tend')hands(cx+.36+.02*osc(6),.08+.03*osc(4),cy+.02+.03*osc(5),cx+.33,-.1,cy-.04);
  else if(a==='bottle')hands(cx+.34,.06,cy+.1,cx+.24,-.12,cy-.14);
  else if(a==='fan'){const b=.2*osc(9);hands(cx+.34,.1+b,cy-.05,cx+.34,-.1+b,cy-.05);}
  else if(a==='carry')hands(.28,.17,hip+.2,.28,-.17,hip+.2);
  else if(a==='mop'){const b=.12*osc(4);hands(.3+b,.06,hip+.12,.22+b,-.1,hip+.36);}
  else if(a==='fold')hands(cx+.19,-.09,cy-.16,cx+.2,.1,cy-.2);
  else if(a==='pockets')hands(.1,.19,hip-.02,.1,-.19,hip-.02);
  else if(a==='behind')hands(-.14,.06,hip+.03,-.14,-.06,hip+.02);
  else if(p.sit)hands(.3+.02*p.lean,.12,hip+.07,.3,-.12,hip+.07);
  else if(p.kneel)hands(.26,.16,hip+.06,.3,-.14,hip+.1);
  else hands(sw,.21*p.g,hip-.03+Math.max(0,sw)*.35,-sw,-.21*p.g,hip-.03+Math.max(0,-sw)*.35);
}
function easePose(p,dt){
  const T=p.T;if(!p.C){p.C=Float64Array.from(T);return;}
  const C=p.C,q=p.rate||1;for(let i=0;i<NP;i++)C[i]+=(T[i]-C[i])*(1-Math.exp(-dt*RATE[i]*q));
}
/* Joints from the pose. Gloves follow a punch's path when one is being thrown. */
function buildPts(p){
  const C=p.C,H=p.hgt,c=cos(p.face),s=sin(p.face),X=p.x,Z=p.z,B=p.h+(p.j||0);
  const at=(f,d,h)=>[X+c*f-s*d,Z+s*f+c*d,B+h];
  const hip=at(C[HF],C[HS],C[HH]),ch=at(C[CF],C[CS],C[CH]),hd=at(C[DF],C[DS],C[DH]);
  const hw=H*.052*p.g,sw=H*.112*(.35+.65*p.g),ha=p.face+C[HY],sa=p.face+C[SY],tl=C[TL];
  const P=p.pts||(p.pts=new Array(16));
  P[hipR]=[hip[0]-sin(ha)*hw,hip[1]+cos(ha)*hw,hip[2]];P[hipL]=[hip[0]+sin(ha)*hw,hip[1]-cos(ha)*hw,hip[2]];
  P[shR]=[ch[0]-sin(sa)*sw,ch[1]+cos(sa)*sw,ch[2]+tl];P[shL]=[ch[0]+sin(sa)*sw,ch[1]-cos(sa)*sw,ch[2]-tl];
  P[NK]=[ch[0],ch[1],ch[2]+H*.03];P[HD]=hd;
  for(let i=0;i<2;i++){
    const sd=i?-1:1;let ax,az,ah,ty,th,gb=B;
    if(p.air){const q=at(C[HF]+.08,sd*.13+.22*p.air,C[HH]-H*(.49-.2*p.air));ax=q[0];az=q[1];ah=q[2]-B;ty=p.face;th=ah-.05;}
    else if(p.sit){const q=at(.36+(p.legs?p.legs[i]:0),sd*.13,.07);ax=q[0];az=q[1];ah=q[2]-p.h+(p.footH||0);ty=p.face;th=ah-.04;}
    else if(p.kneel){const dn=i===(p.kneel>0?0:1);const q=dn?at(-.36,sd*.1,.08):at(.24,sd*.13,.07);ax=q[0];az=q[1];ah=.08;ty=p.face;th=dn?.02:.035;}
    else{const f=p.fp[i];ty=f.yaw;ax=f.x-cos(ty)*.05;az=f.z-sin(ty)*.05;ah=f.h+.075+f.heel;th=f.h+.035;gb=f.g;}
    P[4+i]=[ax,az,gb+ah];P[14+i]=[ax+cos(ty)*.19*H/1.8,az+sin(ty)*.19*H/1.8,gb+th];
    const kd=p.kneel?p.face:lerp(0,wrap(ty-p.face),.6)+p.face;
    P[2+i]=ik2(P[i],P[4+i],H*.25,H*.25,[cos(kd)-s*sd*.12,sin(kd)+c*sd*.12,.15]);
    let h=at(C[RF+i*3],C[RSD+i*3],C[RH+i*3]),eu=0;
    const pu=p.pu&&p.pu[i];
    if(pu){h=glovePath(p,pu,h,P[6+i],i);eu=pu.elbow||0;}
    const S=P[6+i],dx=h[0]-S[0],dz=h[1]-S[1],dh=h[2]-S[2],dl=hyp(dx,dz,dh),mx=H*.325;
    if(dl>mx){const q=mx/dl;h=[S[0]+dx*q,S[1]+dz*q,S[2]+dh*q];}
    P[10+i]=h;
    const ow=(p.box?.35:.55)+eu*.9,bk=p.box?.2:.5;
    P[8+i]=ik2(S,h,H*.17,H*.155,[-s*sd*ow-c*bk,c*sd*ow-s*bk,p.arm==='cheer'?.1:-1+eu*1.5]);
  }
  // Where the face points, and which way is up for the head.
  const la=p.face+p.turn+(p.box?C[SY]*.12:0)+(p.snapY||0),pitch=(p.box?-.16:-.04)-p.nod*.5+(p.snapP||0);
  p.fd=[cos(la)*cos(pitch),sin(la)*cos(pitch),sin(pitch)];
  const up=[-cos(la)*sin(pitch),-sin(la)*sin(pitch),cos(pitch)];
  const rl=(p.roll||0)+(p.box?(C[DS]-C[CS])*-1.2:0),rt=cross(p.fd,up);
  p.up=norm([up[0]+rt[0]*rl,up[1]+rt[1]*rl,up[2]+rt[2]*rl]);
}
/* ---------- getting about ----------
   Everyone who walks follows a path of [x, z, height, options] points. On the steps each foot lands on its own step.
   Nobody walks through anybody: a walker slows behind whoever is ahead, goes round whoever is standing in the way, and
   waits where there is only room for one, on the steps and on the apron. Getting through the ropes is a move of its
   own: ducking between them, stepping through while somebody holds them apart, or vaulting the top one. */
const movers=[];
const inRopes=p=>Math.abs(p.x)<RS&&Math.abs(p.z)<RS;
// How far in somebody is: 0 on the lot, a half on the steps, 1 on the apron and 2 inside the ropes.
const depthAt=(x,z,h)=>h<PH-.01?(h>.02?.5:0):Math.abs(x)<RS&&Math.abs(z)<RS?2:1;
const locOf=p=>depthAt(p.x,p.z,p.h);
function go(p,path,spd,after){
  // Somebody halfway through the ropes finishes that first.
  if(p.cx){p.pend=[path,spd,after];return;}
  const w=(typeof path==='function'?path():path).map(q=>[q[0],q[1],q[2]||0,q[3]||0]);
  if(spd)p.spd=spd;p.leg0=[p.x,p.z,p.h];p.want=null;p.stuck=0;p.near=0;
  if(!w.length){p.path=null;p.after=null;if(after)after();return;}
  p.sit=0;p.kneel=0;p.path=w;p.after=after||null;
  const e=w[w.length-1],c=w.find(q=>q[3]&&q[3].cross||depthAt(q[0],q[1],q[2])%2)||e;
  p.sysDir=Math.sign(depthAt(e[0],e[1],e[2])-locOf(p));p.sysS=c[0]-c[1]>0?1:0;
}
function hold(p,dt){const f=Math.exp(-dt*9);p.vx*=f;p.vz*=f;}
// One way at a time on a corner's steps and apron. Whoever is coming out goes first.
function lockBusy(p){
  const d=p.sysDir;if(!d)return false;
  for(const q of movers)if(q!==p&&q.sysS===p.sysS&&q.sysDir===-d&&(d<0?q.rail||q.cx:locOf(q)>0))return true;
  return false;
}
function wayClear(p,ux,uz,dt){
  let v=1,side=0,blk=null;
  for(const q of movers){
    if(q===p||Math.abs(q.h-p.h)>.62)continue;
    const rx=q.x-p.x,rz=q.z-p.z,d=hyp(rx,rz);if(d>1.2||d<1e-3)continue;
    const al=rx*ux+rz*uz,lt=rz*ux-rx*uz;if(al<.05||Math.abs(lt)>.46)continue;
    const qv=hyp(q.vx,q.vz),qs=q.vx*ux+q.vz*uz;
    // Behind somebody going the same way.
    if(qs>.2){v=Math.min(v,clamp((al-.62)*2.4+qs/Math.max(.4,p.spd),0,1));continue;}
    // Round somebody standing there, or somebody who has to give way.
    const mine=p.rank>q.rank||p.rank===q.rank&&p.uid<q.uid;
    if(!p.rail&&(qv<.2&&!q.cx||mine)){side+=(lt>0?-1:1)*(1-Math.abs(lt)/.46)*clamp(1.5-al,0,1)*1.1;continue;}
    v=Math.min(v,clamp((al-.5)*3,0,1));blk=q;
  }
  if(v<.05){
    p.stuck=(p.stuck||0)+dt;
    if(blk&&p.stuck>2&&blk.makeWay&&!blk.path&&!blk.cx&&!blk.waitFor){blk.makeWay();p.stuck=0;}
    if(p.stuck>9){stats.ghosts=(stats.ghosts||0)+1;v=.6;}
  }else p.stuck=0;
  return{v,side:clamp(side,-1.2,1.2)};
}
function walk(p,dt){
  if(p.cx)return crossing(p,dt);
  p.rail=p.h>.02&&!(p.h>=PH-.01&&inRopes(p));
  if(!p.path){if(p.want!=null){faceTo(p,p.want,dt,5.5);if(Math.abs(wrap(p.want-p.face))<.02)p.want=null;}const f=Math.exp(-dt*8);p.vx*=f;p.vz*=f;if(hyp(p.vx,p.vz)<.05)p.vx=p.vz=0;p.climb=false;return;}
  const q=p.path[0],o=q[3];
  if(o&&o.cross){if(!canCross(p,q))return waitCross(p,q,dt);startCross(p,q);return crossing(p,dt);}
  const dx=q[0]-p.x,dz=q[1]-p.z,d=hyp(dx,dz),last=p.path.length===1;
  p.near=d<.45?(p.near||0)+dt:0;
  if(d<(last?.04:.14)||p.near>1.6){
    if(o&&o.lock&&lockBusy(p))return hold(p,dt);
    p.h=q[2];p.leg0=[p.x,p.z,p.h];p.near=0;p.path.shift();
    if(!p.path.length){p.path=null;p.sysDir=0;p.climb=false;const a=p.after;p.after=null;if(a)a();}
    return;
  }
  const l0=p.leg0||[p.x,p.z,p.h],climb=q[2]!==l0[2];p.climb=climb;
  let v=Math.min(p.spd*(climb?.6:p.rail?.8:1),last?Math.max(.25,d*3):9);
  const ux=dx/d,uz=dz/d,w=wayClear(p,ux,uz,dt);v*=w.v;
  const a=1-Math.exp(-dt*7);p.vx+=(ux*v-uz*w.side-p.vx)*a;p.vz+=(uz*v+ux*w.side-p.vz)*a;
  // Feet first, then the turn, so a path with sharp corners doesn't orbit a waypoint.
  if(d<.4&&!last&&!w.side){p.vx=ux*v;p.vz=uz*v;}
  const len=hyp(q[0]-l0[0],q[1]-l0[1])||1;p.h=lerp(l0[2],q[2],clamp(1-d/len,0,1));
  if(!p.keepFace&&v>.05)faceTo(p,Math.atan2(dz,dx),dt,7);
}
/* Through the ropes. The landing has to be clear, and only one goes through a side at a time. */
function canCross(p,q){
  const o=q[3];
  for(const m of movers){if(m===p)continue;if(m.cx&&m.cx.rs===o.rs)return false;if(Math.abs(m.h-PH)<.1&&hyp(m.x-q[0],m.z-q[1])<.44)return false;}
  return depthAt(q[0],q[1],PH)===2||!lockBusy(p);
}
function waitCross(p,q,dt){
  hold(p,dt);p.rail=true;p.stuck=(p.stuck||0)+dt;
  // Somebody is standing just where the landing would be: move along the ropes and try there.
  if(p.stuck>2.4){p.stuck=0;const ax=q[3].rs%2?0:1,d=q[ax]<RS-1.5?.5:-RS*.8,here=[p.x,p.z,PH,0];here[ax]+=d;q[ax]+=d;q[3].u+=d;p.path.unshift(here);}
}
function startCross(p,q){
  const o=q[3];
  p.cx={t:0,style:o.cross,rs:o.rs,u:o.u,from:[p.x,p.z],to:[q[0],q[1]],line:RS,arm0:p.arm,dur:(o.cross==='vault'?1.3:o.cross==='held'?1.4:1.75)*(p.hurry?.7:1)};
  if(o.cross==='vault'&&p.box)log(`${p.name} vaults the top rope`);
}
function crossing(p,dt){
  const c=p.cx,r=ropes[c.rs];c.t+=dt;
  const u=c.t/c.dur,A=Math.atan2(c.to[1]-c.from[1],c.to[0]-c.from[0]),rx=-sin(A),rz=cos(A),bx=c.rs%2?c.u:RS,bz=c.rs%2?RS:c.u,free=c.arm0!=='carry'&&c.arm0!=='drape'&&c.arm0!=='mop';
  let s;faceTo(p,A,dt,9);r.gu=c.u;p.rail=true;
  if(c.style==='vault'){
    // Both hands on the top rope, up and over with the knees tucked, and down in a crouch.
    const a=clamp((u-.26)/.52,0,1),air=u>.26&&u<.78,g=u<.6?smooth(u/.18):1-smooth((u-.6)/.12);
    s=a;p.j=air?3.5*a*(1-a):0;p.air=air?Math.sqrt(sin(PI*a)):0;
    p.crouch=.6*(smooth(u/.2)*(1-smooth((u-.2)/.1))+smooth((u-.76)/.05)*(1-smooth((u-.84)/.16)));
    r.dyW[3]=Math.min(r.dyW[3],-.14*g);
    if(u<.62){p.arm='grab';p.grab=[[bx+rx*.2,bz+rz*.2,PH+1.3+r.dy[3]],[bx-rx*.2,bz-rz*.2,PH+1.3+r.dy[3]]];}else if(p.arm==='grab')p.arm=c.arm0;
    if(!air&&c.wasAir)p.fp=null;c.wasAir=air;
  }else{
    // One rope pushed down and the next pulled up, a high step over, the body folded through, then the other leg.
    const hd=c.style==='held',g=smooth(u/.16)*(1-smooth((u-.8)/.2));
    s=smooth((u-.2)/.62);p.duck=(hd?.62:1)*smooth((u-.05)/.27)*(1-smooth((u-.64)/.3));p.hiStep=u>.1&&u<.9?(hd?.5:.6):0;
    if(!hd){r.dyW[1]=Math.min(r.dyW[1],-.2*g);r.dyW[2]=Math.max(r.dyW[2],.25*g);}
    if(free&&!hd&&u<.72){p.arm='grab';p.grab=[[bx+rx*.27,bz+rz*.27,PH+1+r.dy[2]],[bx-rx*.27,bz-rz*.27,PH+.7+r.dy[1]]];}else if(p.arm==='grab')p.arm=c.arm0;
  }
  p.vx=(lerp(c.from[0],c.to[0],s)-p.x)/dt;p.vz=(lerp(c.from[1],c.to[1],s)-p.z)/dt;
  if(u>=1){
    p.cx=null;p.duck=0;p.hiStep=0;p.j=0;p.air=0;p.crouch=0;p.vx=p.vz=0;if(p.arm==='grab')p.arm=c.arm0;
    p.path.shift();p.leg0=[p.x,p.z,PH];
    if(!p.path.length){p.path=null;p.sysDir=0;const a=p.after;p.after=null;if(a)a();}
    if(p.pend){const a=p.pend;p.pend=null;go(p,a[0],a[1],a[2]);}
  }
}
// A foot comes down on one side of the ropes or the other, never under them.
function keepOff(p,n){const c=p.cx,ax=c.rs%2?1:0,o=n[ax]-c.line;if(Math.abs(o)<.17)n[ax]=c.line+(o>=0?.17:-.17);return n;}
/* What somebody does next: a list of steps done in order. A number waits that many seconds, [path, speed] walks,
   until(test) waits for something to be true, and a function is called at once. A new list drops the old one. */
function run(p,steps){
  const id=p.sid=(p.sid||0)+1;let i=0;p.waitFor=null;
  const next=()=>{
    if(p.sid!==id)return;const s=steps[i++];if(s===undefined)return;
    if(typeof s==='number')setTimeoutSim(s,next);else if(Array.isArray(s))go(p,s[0],s[1],next);
    else if(s.until)p.waitFor={f:s.until,next,max:t+(s.max||90)};else{s();next();}
  };
  next();
}
const until=(f,max)=>({until:f,max});
function scriptTick(p){const w=p.waitFor;if(w&&(w.f()||t>w.max)){p.waitFor=null;w.next();}}
/* Sitting down, standing up and kneeling, and a punch cut short, blend from where the joints were. */
function blendFrom(p,d){if(p.pts)p.blend={from:p.pts.map(v=>v.slice()),t:0,d};}
function stanceChange(p){const k=(p.sit?1:0)+(p.kneel?2:0);if(p.was!==undefined&&p.was!==k)blendFrom(p,.4);p.was=k;}
function applyBlend(p,dt){const b=p.blend;if(!b)return;b.t+=dt;const u=smooth(b.t/b.d);if(u>=1){p.blend=null;return;}for(let i=0;i<16;i++)p.pts[i]=mix3(b.from[i],p.pts[i],u);}
function dropPunches(b){if(b.pu[0]||b.pu[1]){b.pu=[null,null];blendFrom(b,.22);}}
function tickPerson(p,dt){
  scriptTick(p);if(p.tick)p.tick(dt);
  stanceChange(p);
  walk(p,dt);p.x+=p.vx*dt;p.z+=p.vz*dt;
  // Sitting down is the last short move back onto the seat.
  if(p.sit&&p.seatAt){const a=1-Math.exp(-dt*5);p.x+=(p.seatAt[0]-p.x)*a;p.z+=(p.seatAt[1]-p.z)*a;}
  if(!p.sit&&!p.kneel)updateFeet(p,dt);else p.fp=null,p.sp=0;
  personSpec(p,p.T,dt);easePose(p,dt);if(!p.fp)plant(p);buildPts(p);applyBlend(p,dt);
}

/* ---------- things that get carried ----------
   A stool, a robe, a cup. Each is somewhere at every moment, in somebody's hands or where it was put down, and it
   moves between the two, so nothing appears or vanishes. */
const props=[];
function mkProp(kind,o){const q=Object.assign({kind,pos:null,hold:null,at:[0,0,0],mode:null,len:.9,hidden:false},o);props.push(q);return q;}
function propAnchor(q){
  const p=q.hold,P=p&&p.pts;if(!P)return q.at;
  if(q.kind==='stool'){const m=mix3(P[haR],P[haL],.5);return[m[0],m[1],m[2]-.42];}
  if(q.kind==='cup')return[P[haR][0],P[haR][1],P[haR][2]-.03];
  return mix3(P[haR],P[haL],.5);
}
function tickProps(dt){
  for(const q of props){
    if(q.kind==='robe'){tickRobe(q,dt);continue;}
    const a=propAnchor(q);if(!q.pos){q.pos=a.slice();continue;}
    const u=1-Math.exp(-dt*(q.hold?26:12));for(let i=0;i<3;i++)q.pos[i]+=(a[i]-q.pos[i])*u;
  }
}
// A robe off the body is a cloth hung from two points: the shoulders it is coming off, two hands, or a forearm.
function tickRobe(q,dt){
  if(q.worn)return;const p=q.hold,P=p&&p.pts;if(!P)return;
  let a,b,len;
  if(q.mode==='cape'){const c=cos(p.face)*.1,s=sin(p.face)*.1;a=[P[shR][0]-c,P[shR][1]-s,P[shR][2]+.03];b=[P[shL][0]-c,P[shL][1]-s,P[shL][2]+.03];len=.92;}
  else if(q.mode==='arm'){a=P[elL].slice();b=P[haL].slice();len=.5;}
  else{const m=mix3(P[haR],P[haL],.5);a=mix3(P[haR],m,.4);b=mix3(P[haL],m,.4);len=.56;}
  if(!q.top){q.top=[a,b];q.bot=[[a[0],a[1],a[2]-len],[b[0],b[1],b[2]-len]];q.len=len;return;}
  const u=1-Math.exp(-dt*18),v=1-Math.exp(-dt*7);q.len+=(len-q.len)*v;
  [a,b].forEach((g,i)=>{
    const T=q.top[i],B=q.bot[i];for(let j=0;j<3;j++)T[j]+=(g[j]-T[j])*u;
    const fl=(Math.abs(T[0])<AP&&Math.abs(T[1])<AP?PH:0)+.04;B[0]+=(T[0]-B[0])*v;B[1]+=(T[1]-B[1])*v;B[2]+=(Math.max(fl,T[2]-q.len)-B[2])*u;
  });
}

/* ---------- falling ----------
   A boxer who goes down becomes sixteen points joined by bones, moved with Verlet steps under gravity, with the canvas
   under them and the ropes around them. What is left of the boxer's muscles makes the kinds of fall: a stiff plank, legs
   that fold, a spin off a hook, a slump into the ropes. */
const G=9.81,JR=[.1,.1,.06,.06,.06,.06,.08,.08,.05,.05,.09,.09,.08,.12,.03,.03];
const TORSO=[[0,1],[6,7],[0,6],[1,7],[0,7],[1,6],[6,12],[7,12],[0,12],[1,12],[12,13]];
const LIMBS=[[0,2,.25],[2,4,.25],[1,3,.25],[3,5,.25],[6,8,.17],[8,10,.155],[7,9,.17],[9,11,.155]];
const APART=[[0,4,.2],[1,5,.2],[6,10,.12],[7,11,.12],[13,0,.36],[13,1,.36],[13,6,.12],[13,7,.12],[2,3,.07],[4,5,.08],[2,12,.2],[3,12,.2],[10,11,.1],[13,10,.1],[13,11,.1]];
// Each side's ropes: where and how far somebody is leaning on them, and where they are being held apart or pressed down.
const ropes=[0,1,2,3].map(()=>({u:0,a:0,v:0,want:0,h:1,gu:0,dy:[0,0,0,0],dv:[0,0,0,0],dyW:[0,0,0,0]}));
function ropePush(side,u,a,h){const r=ropes[side];if(a>r.want){r.want=a;r.u+=(u-r.u)*.5;r.h=h;}}
function startRag(b,kind,dir,V,spin){
  const pos=b.pts.map(p=>p.slice()),H=b.hgt,len=TORSO.map(([i,j])=>hyp(pos[i][0]-pos[j][0],pos[i][1]-pos[j][1],pos[i][2]-pos[j][2]));
  const cx=(pos[0][0]+pos[1][0])/2,cz=(pos[0][1]+pos[1][1])/2,ux=cos(dir),uz=sin(dir);
  const prev=pos.map((p,i)=>{
    const r=clamp((p[2]-PH)/H,0,1),v=kind==='seat'?(i<2?V*1.2:V*.35*r):V*(.15+r);
    const sp=spin||0;return[p[0]-(b.vx*.5+ux*v-sp*(p[1]-cz))/120,p[1]-(b.vz*.5+uz*v+sp*(p[0]-cx))/120,p[2]];});
  if(kind==='crumple'||kind==='seat')for(const i of[2,3]){prev[i][0]-=cos(b.face)*.9/120;prev[i][1]-=sin(b.face)*.9/120;}
  b.blend=null;b.rag={pos,prev,len,kind,t:0,acc:0,pin:kind==='timber'||kind==='face'?rr(.35,.6):kind==='ropes'?.15:.28,pins:[pos[4].slice(),pos[5].slice()],fence:kind==='timber'?rr(1.2,3.2):kind==='crumple'&&chance(.25)?rr(.8,2):0,side:ri(0,1)};
  b.pts=pos;
}
function chestDir(P){
  const up=norm([P[12][0]-(P[0][0]+P[1][0])/2,P[12][1]-(P[0][1]+P[1][1])/2,P[12][2]-(P[0][2]+P[1][2])/2]);
  const rt=norm([P[6][0]-P[7][0],P[6][1]-P[7][1],P[6][2]-P[7][2]]);
  return{up,rt,f:norm(cross(up,rt))};
}
function solve(b,r,its){
  const P=r.pos,H=b.hgt;
  const pull=(i,j,L,k)=>{const a=P[i],c=P[j],dx=c[0]-a[0],dy=c[1]-a[1],dz=c[2]-a[2],d=hyp(dx,dy,dz)||1e-5,q=(d-L)/d*.5*k;a[0]+=dx*q;a[1]+=dy*q;a[2]+=dz*q;c[0]-=dx*q;c[1]-=dy*q;c[2]-=dz*q;};
  const stiff=r.t<1.1&&(r.kind==='timber'?1:r.kind==='face'?.35:0);
  for(let n=0;n<its;n++){
    for(let i=0;i<TORSO.length;i++)pull(TORSO[i][0],TORSO[i][1],r.len[i],1);
    for(const[i,j,l]of LIMBS)pull(i,j,l*H,1);
    if(stiff){pull(0,4,H*.49,stiff);pull(1,5,H*.49,stiff);pull(12,2,H*.55,stiff*.6);pull(12,3,H*.55,stiff*.6);pull(13,0,H*.4,stiff);}
    for(const[i,j,l]of APART){const a=P[i],c=P[j];if(hyp(a[0]-c[0],a[1]-c[1],a[2]-c[2])<l*H)pull(i,j,l*H,.3);}
    for(let i=0;i<14;i++){
      const p=P[i],f=PH+JR[i];if(p[2]<f)p[2]=f;
      for(const c of movers){if(c===b||c.rail||Math.abs(c.h-PH)>.1||p[2]>PH+c.hgt*.9)continue;const dx=p[0]-c.x,dz=p[1]-c.z,d=hyp(dx,dz),m=.2+JR[i];if(d<m&&d>1e-4){const q=(m-d)/d*.5;p[0]+=dx*q;p[1]+=dz*q;}}
      // The ropes give, then hold. Anything lying low can slide out under them, as far as the edge of the apron.
      const h=p[2]-PH,lim=h<.3?AP-.06:RS-JR[i],soft=h<.3?1:.22;
      for(let a=0;a<2;a++){const o=Math.abs(p[a])-lim;if(o>0){p[a]-=Math.sign(p[a])*o*soft;if(h>=.3&&h<1.6)ropePush(p[a]<0?a:a+2,p[1-a],o,h);}}
    }
    if(r.t<r.pin)for(let i=0;i<2;i++){const p=P[4+i],q=r.pins[i];p[0]=lerp(p[0],q[0],.7);p[1]=lerp(p[1],q[1],.7);if(r.kind!=='spin')p[2]=lerp(p[2],q[2],.5);}
  }
}
function ragStep(b,dt){
  const r=b.rag,P=r.pos,Q=r.prev,H=b.hgt;r.acc=Math.min(r.acc+dt,.1);
  while(r.acc>=1/120){
    const h=1/120;r.acc-=h;r.t+=h;
    for(let i=0;i<14;i++){
      const p=P[i],q=Q[i],low=p[2]<PH+JR[i]+.02,k=low?.8:.997;
      const vx=(p[0]-q[0])*k,vz=(p[1]-q[1])*k,vh=(p[2]-q[2])*.997;q[0]=p[0];q[1]=p[1];q[2]=p[2];
      p[0]+=vx;p[1]+=vz;p[2]+=vh-G*h*h;
    }
    const d=chestDir(P);
    for(let i=0;i<2;i++){
      // Knees only bend forward and elbows only back.
      const hi=P[i],kn=P[2+i],an=P[4+i],kx=((kn[0]-(hi[0]+an[0])/2)*d.f[0]+(kn[1]-(hi[1]+an[1])/2)*d.f[1]+(kn[2]-(hi[2]+an[2])/2)*d.f[2]);
      if(kx<.02){const q=(.02-kx)*.3;for(let a=0;a<3;a++){kn[a]+=d.f[a]*q;an[a]-=d.f[a]*q*.5;}}
      const S=P[6+i],el=P[8+i],ha=P[10+i],ex=((el[0]-(S[0]+ha[0])/2)*d.f[0]+(el[1]-(S[1]+ha[1])/2)*d.f[1]+(el[2]-(S[2]+ha[2])/2)*d.f[2]);
      if(ex>0)for(let a=0;a<3;a++)el[a]-=d.f[a]*ex*.2;
      // After a hard knock the arms can go stiff in the air, one out straight and one bent, until the body lets go.
      if(r.t<r.fence){const str=i===r.side,tf=str?.5:.24,tu=str?.12:.16;for(let a=0;a<3;a++)ha[a]+=(S[a]+d.f[a]*tf+d.up[a]*tu-ha[a])*.045;}
      else if(r.kind==='seat'&&r.t<.8)for(let a=0;a<3;a++)ha[a]+=((a<2?S[a]-d.f[a]*.3+d.rt[a]*(i?-.15:.15):PH+.1)-ha[a])*.03;
      else if(r.kind==='face'&&r.t<.6&&r.catch)for(let a=0;a<3;a++)ha[a]+=((a<2?S[a]+d.f[a]*.3:PH+.1)-ha[a])*.05;
    }
    solve(b,r,5);
  }
  ragToBody(b);
}
function ragToBody(b){
  const P=b.rag.pos,d=chestDir(P);b.pts=P;
  for(let i=0;i<2;i++){
    // A foot hangs square to the shin, toes toward the front of the body, and lies flat if it is on the canvas.
    const a=P[4+i],kn=P[2+i],sh=norm([a[0]-kn[0],a[1]-kn[1],a[2]-kn[2]]),q=dot3(d.f,sh);
    let v=norm([d.f[0]-sh[0]*q,d.f[1]-sh[1]*q,d.f[2]-sh[2]*q]);
    const to=[a[0]+v[0]*.17+sh[0]*.05,a[1]+v[1]*.17+sh[1]*.05,Math.max(PH+.03,a[2]+v[2]*.17+sh[2]*.05)];P[14+i]=to;
  }
  const hd=norm([P[13][0]-P[12][0],P[13][1]-P[12][1],P[13][2]-P[12][2]]),q=dot3(d.f,hd);
  b.up=hd;b.fd=norm([d.f[0]-hd[0]*q,d.f[1]-hd[1]*q,d.f[2]-hd[2]*q]);
  b.x=(P[0][0]+P[1][0])/2;b.z=(P[0][1]+P[1][1])/2;
}
/* Positions on the way back up, in metres for a boxer 1.75 tall: hips, chest, head, hands, ankles. */
const RISE={
  sit:{hip:[0,0,.12],ch:[-.2,0,.56],hd:[-.15,0,.79],ha:[[-.4,.27,.1],[-.42,-.26,.1]],an:[[.56,.17,.09],[.48,-.16,.09]]},
  fours:{hip:[-.28,0,.5],ch:[.17,0,.62],hd:[.35,0,.6],ha:[[.3,.2,.1],[.34,-.2,.1]],an:[[-.7,.13,.09],[-.7,-.13,.09]]},
  fold:{hip:[-.12,0,.42],ch:[.22,0,.62],hd:[.4,0,.58],ha:[[.2,.1,.48],[.42,-.2,.1]],an:[[-.5,.12,.09],[-.5,-.12,.09]]},
  knee:{hip:[-.06,0,.5],ch:[.1,0,.98],hd:[.15,0,1.2],ha:[[.28,.12,.6],[.26,-.14,.62]],an:[[-.46,.11,.09],[.28,-.13,.09]]}
};
function risePts(b,name,x,z,face){
  const q=RISE[name],k=b.hgt/1.75,c=cos(face),s=sin(face),H=b.hgt,at=v=>[x+(c*v[0]-s*v[1])*k,z+(s*v[0]+c*v[1])*k,PH+v[2]*k+(v===q.ch||v===q.hd?.012*sin(t*3.2):0)];
  const P=[],side=(o,w,sd)=>[o[0]-s*w*sd,o[1]+c*w*sd,o[2]],hip=at(q.hip),ch=at(q.ch);
  for(let i=0;i<2;i++){const sd=i?-1:1;P[i]=side(hip,H*.052*b.g,sd);P[6+i]=side(ch,H*.112*(.35+.65*b.g),sd);P[4+i]=at(q.an[i]);P[10+i]=at(q.ha[i]);}
  for(let i=0;i<2;i++){const sd=i?-1:1;P[2+i]=ik2(P[i],P[4+i],H*.25,H*.25,name==='fours'||name==='fold'||name==='knee'&&!i?[c,s,-.7]:[c,s,.8]);P[8+i]=ik2(P[6+i],P[10+i],H*.17,H*.155,[-s*sd*.6-c*.5,c*sd*.6-s*.5,-.2]);}
  P[12]=[ch[0],ch[1],ch[2]+.03*H];P[13]=at(q.hd);return P;
}
// Move the fallen joints toward a position, bones kept at length, so getting up starts from however they landed.
function riseToward(b,name,dt,rate){
  const r=b.rag,T=risePts(b,name,b.dn.x,b.dn.z,b.dn.face),a=1-Math.exp(-dt*rate);
  for(let i=0;i<14;i++)for(let j=0;j<3;j++)r.pos[i][j]+=(T[i][j]-r.pos[i][j])*a;
  r.t=9;solve(b,r,3);r.prev=r.pos.map(p=>p.slice());ragToBody(b);
}

/* ---------- boxing: weight, styles, guards and punches ---------- */
// The seventeen men's divisions of the professional game: name, limit in pounds and a usual height in metres.
const DIVISIONS=[['minimumweight',105,1.57],['light flyweight',108,1.6],['flyweight',112,1.63],['super flyweight',115,1.64],['bantamweight',118,1.66],['super bantamweight',122,1.68],['featherweight',126,1.7],['super featherweight',130,1.72],['lightweight',135,1.74],['super lightweight',140,1.76],['welterweight',147,1.78],['super welterweight',154,1.8],['middleweight',160,1.82],['super middleweight',168,1.84],['light heavyweight',175,1.86],['cruiserweight',200,1.88],['heavyweight',0,1.92]];
/* dist: how far from the other boxer they like to be. vol: how often they let their hands go. foot: speed of foot.
   ctr: how readily they answer a punch. hop, weave: bouncing on the toes and constant head movement. cut: cutting off the ring.
   def: what they do about a straight punch, a hook, an uppercut, an overhand and a punch to the body. */
const STYLES={
  out:{n:'out-boxer',dist:1.42,vol:1.02,foot:1.3,pow:.86,ctr:.55,crouch:.14,hop:1,weave:.2,cut:0,circle:1,tall:.035,stam:1.1,guard:[['high',2],['long',1.4],['low',1.2],['philly',.8]],
    def:{line:{slip:1.2,parry:1.4,pull:1.6,back:1.5,block:.6},hook:{pull:1.4,back:1.6,duck:1,block:1},upper:{pull:2,back:1.5,block:.6},over:{slip:1.2,back:1.5,duck:.7},body:{elbow:1,back:1.8}}},
  swarm:{n:'in-fighter',dist:.7,vol:1.5,foot:1.08,pow:.92,ctr:.35,crouch:.52,hop:.25,weave:1,cut:1,circle:.25,tall:-.035,stam:1.2,guard:[['peek',2.4],['high',1.4],['cross',1]],
    def:{line:{slip:2.4,duck:1.2,block:1,parry:.5},hook:{roll:2.4,duck:1,block:1.2},upper:{block:1.6,slip:.8},over:{roll:1.6,slip:1,block:.8},body:{elbow:2.2}}},
  slug:{n:'slugger',dist:.95,vol:.78,foot:.8,pow:1.3,ctr:.35,crouch:.32,hop:0,weave:.25,cut:.6,circle:.3,tall:0,stam:.88,guard:[['high',2],['low',1],['cross',1]],
    def:{line:{block:2.2,parry:.8,slip:.6},hook:{block:2.2,roll:.5},upper:{block:1.6,pull:.6},over:{block:1.6,back:.5},body:{elbow:1.6}}},
  punch:{n:'boxer-puncher',dist:1.16,vol:1.05,foot:1.08,pow:1.1,ctr:.6,crouch:.26,hop:.5,weave:.4,cut:.35,circle:.6,tall:.01,stam:1,guard:[['high',3],['long',.6],['low',.5]],
    def:{line:{slip:1.4,parry:1.4,block:1.2,pull:.8,back:.7},hook:{roll:1.1,duck:.8,block:1.4,pull:.6},upper:{pull:1,block:1.2,back:.6},over:{slip:1,roll:.8,block:1,back:.6},body:{elbow:1.6,back:.7}}},
  counter:{n:'counterpuncher',dist:1.28,vol:.66,foot:1.12,pow:1,ctr:1,crouch:.28,hop:.3,weave:.45,cut:0,circle:.55,tall:.005,stam:1.05,guard:[['philly',2.4],['low',1],['high',1.4]],
    def:{line:{slip:1.8,shoulder:1.2,pull:1.4,parry:1.4},hook:{roll:1.6,pull:1.2,block:.8,duck:.8},upper:{pull:1.6,back:.8,block:.7},over:{slip:1.2,shoulder:1.2,roll:.8},body:{elbow:1.5,back:1}}}
};
const STYLE_KEYS=Object.keys(STYLES);
// Hands in each guard: [lead, rear], each forward, toward the lead side, and height against the chest. cov is how much it stops.
const GUARDS={
  high:{n:'a high guard',h:[[.27,.1,.15],[.2,-.08,.14]],cov:{line:.5,hook:.5,upper:.32,over:.34,body:.28}},
  peek:{n:'a peek-a-boo guard',h:[[.2,.075,.19],[.2,-.075,.18]],cov:{line:.56,hook:.52,upper:.26,over:.36,body:.34}},
  philly:{n:'a Philly shell',h:[[.2,-.1,-.2],[.17,-.06,.14]],cov:{line:.46,hook:.34,upper:.3,over:.34,body:.5}},
  cross:{n:'a cross-armed guard',h:[[.22,-.09,-.01],[.19,.07,.16]],cov:{line:.56,hook:.44,upper:.38,over:.3,body:.36}},
  long:{n:'a long guard',h:[[.47,.1,.08],[.18,-.08,.14]],cov:{line:.46,hook:.38,upper:.28,over:.28,body:.22}},
  low:{n:'a low lead hand',h:[[.22,.2,-.26],[.2,-.09,.08]],cov:{line:.26,hook:.3,upper:.3,over:.24,body:.4}}
};
/* hand: 0 the lead, 1 the rear. path: how the glove travels. tw, ts, tr: seconds to load, to arrive and to come back.
   best: the distance it is thrown from. yaw: how far that shoulder turns in. dip and lean: what the body does.
   wind and bow: where the glove loads, and how the path bends, as forward, outward and up. */
const PUNCH={
  jab:{n:'jab',hand:0,zone:'head',path:'line',tw:.08,ts:.14,tr:.2,best:1.14,pow:.3,cost:.7,yaw:.95,lean:.07,dip:0,wind:[-.03,0,0],bow:[0,.02,0],elbow:0},
  upjab:{n:'up jab',hand:0,zone:'head',path:'line',tw:.08,ts:.15,tr:.2,best:1.06,pow:.28,cost:.7,yaw:.8,lean:.05,dip:.03,wind:[0,0,-.12],bow:[0,0,-.12],elbow:0},
  power:{n:'stiff jab',hand:0,zone:'head',path:'line',tw:.1,ts:.15,tr:.23,best:1.12,pow:.46,cost:1,yaw:1.05,lean:.12,dip:.02,wind:[-.06,0,0],bow:[0,0,0],elbow:0},
  bjab:{n:'jab to the body',hand:0,zone:'body',path:'line',tw:.1,ts:.16,tr:.24,best:1.1,pow:.36,cost:1,yaw:.95,lean:.14,dip:.24,wind:[-.04,0,0],bow:[0,0,0],elbow:0},
  cross:{n:'cross',hand:1,zone:'head',path:'line',tw:.11,ts:.16,tr:.25,best:1.08,pow:.8,cost:1.4,yaw:.75,lean:.13,dip:.02,wind:[-.07,.02,0],bow:[0,.04,.02],elbow:.1},
  short:{n:'short right',hand:1,zone:'head',path:'line',tw:.08,ts:.13,tr:.2,best:.86,pow:.62,cost:1.1,yaw:.6,lean:.05,dip:.02,wind:[-.03,.02,0],bow:[0,.05,0],elbow:.15},
  bcross:{n:'straight to the body',hand:1,zone:'body',path:'line',tw:.12,ts:.17,tr:.27,best:1.04,pow:.74,cost:1.5,yaw:.75,lean:.16,dip:.26,wind:[-.06,.02,0],bow:[0,.02,0],elbow:.05},
  hook:{n:'left hook',hand:0,zone:'head',path:'hook',tw:.12,ts:.16,tr:.26,best:.84,pow:.86,cost:1.4,yaw:1.25,lean:.06,dip:.02,wind:[-.09,.1,-.02],bow:[.06,.34,.02],elbow:.85},
  check:{n:'check hook',hand:0,zone:'head',path:'hook',tw:.08,ts:.15,tr:.26,best:.9,pow:.82,cost:1.3,yaw:1.25,lean:-.03,dip:0,wind:[-.04,.09,0],bow:[.06,.32,.02],elbow:.85},
  gazelle:{n:'leaping left hook',hand:0,zone:'head',path:'hook',tw:.17,ts:.18,tr:.32,best:.88,pow:1.05,cost:2.2,yaw:1.3,lean:.14,dip:-.04,wind:[-.1,.12,-.12],bow:[.06,.36,-.05],elbow:.85,leap:1},
  rhook:{n:'rear hook',hand:1,zone:'head',path:'hook',tw:.13,ts:.17,tr:.28,best:.8,pow:.9,cost:1.5,yaw:.95,lean:.07,dip:.02,wind:[-.1,.12,0],bow:[.08,.36,.02],elbow:.85},
  bhook:{n:'left hook to the body',hand:0,zone:'body',path:'hook',tw:.13,ts:.16,tr:.26,best:.76,pow:.82,cost:1.5,yaw:1.15,lean:.1,dip:.2,wind:[-.08,.1,-.1],bow:[.02,.3,-.04],elbow:.45},
  brhook:{n:'rear hook to the body',hand:1,zone:'body',path:'hook',tw:.14,ts:.17,tr:.27,best:.74,pow:.78,cost:1.5,yaw:.85,lean:.1,dip:.2,wind:[-.08,.1,-.1],bow:[.02,.3,-.04],elbow:.45},
  shovel:{n:'shovel hook',hand:0,zone:'body',path:'upper',tw:.12,ts:.15,tr:.25,best:.66,pow:.84,cost:1.4,yaw:1.05,lean:.07,dip:.13,wind:[-.08,.08,-.2],bow:[0,.18,-.18],elbow:.2},
  upper:{n:'rear uppercut',hand:1,zone:'head',path:'upper',tw:.14,ts:.16,tr:.28,best:.72,pow:.98,cost:1.6,yaw:.75,lean:.03,dip:.07,wind:[-.04,.04,-.3],bow:[.12,.06,-.34],elbow:.05,rise:1},
  lupper:{n:'lead uppercut',hand:0,zone:'head',path:'upper',tw:.13,ts:.16,tr:.27,best:.7,pow:.82,cost:1.4,yaw:1,lean:.03,dip:.07,wind:[-.02,.05,-.28],bow:[.12,.08,-.32],elbow:.05,rise:1},
  over:{n:'overhand',hand:1,zone:'head',path:'over',tw:.17,ts:.2,tr:.34,best:.98,pow:1.12,cost:2,yaw:.95,lean:.17,dip:.1,wind:[-.12,.12,.08],bow:[0,.2,.38],elbow:.6},
  bolo:{n:'bolo punch',hand:1,zone:'head',path:'upper',tw:.36,ts:.17,tr:.32,best:.8,pow:.96,cost:1.8,yaw:.8,lean:.04,dip:.05,wind:[0,0,0],bow:[.1,.14,-.36],elbow:.1,circle:1},
  hay:{n:'haymaker',hand:1,zone:'head',path:'hook',tw:.24,ts:.22,tr:.42,best:.94,pow:1.3,cost:2.6,yaw:1.1,lean:.14,dip:.02,wind:[-.22,.26,.02],bow:[.1,.52,.08],elbow:.8}
};
// Combinations, with how much each style likes them: out-boxer, in-fighter, slugger, boxer-puncher, counterpuncher.
const COMBOS=[
  ['jab',9,2,3,5,6],['jab jab',6,1.5,1,3,2.5],['upjab',2,.3,.2,.6,1.2],['power',2,1,2.4,2.4,1],['bjab',1.6,.6,.5,1,1.2],['jab cross',5,2,3,6,3],['jab jab cross',3.4,1,1,3,1.2],
  ['jab bcross',1.4,.8,.8,1.6,1.4],['cross',1.2,.6,2.6,2,2.4],['jab cross hook',1.4,2,1.6,4,1],['cross hook cross',.3,1.2,1.6,2.4,.6],['jab upjab cross',1,0,0,.4,.5],['jab hook',1,.8,.6,1.6,.7],
  ['hook',.3,1.6,2.8,1.5,1],['hook cross',.2,1.4,1.4,1.3,.5],['bhook hook',.15,4,1.8,2,.7],['bhook',.15,2,1.4,1,.7],['brhook bhook hook',0,2.6,.6,.6,.1],['upper hook',.05,2.6,1.2,1.3,.6],['lupper cross',.1,1,.6,1,.6],
  ['bhook upper hook',0,2.4,.5,.8,.1],['short hook short',0,2.2,.6,.6,.2],['shovel hook',0,1.8,.6,.5,.2],['short shovel upper',0,1.5,.3,.3,.1],['rhook bhook',0,1.4,.8,.4,.1],['lupper hook cross',0,1.2,.4,.8,.1],
  ['over',.1,.8,3,.7,.5],['jab over',.2,1.2,2,.9,.4],['gazelle',.15,1.6,.9,.6,.05],['hay',.02,.15,1.3,.05,.02],['bolo',.2,.05,.15,.15,.35],['bcross hook',.2,.8,.7,1,.7],['bjab over',.1,.7,.9,.5,.2],['jab bcross hook',.2,.9,.4,1.2,.3]
].map(([s,...w])=>({q:s.split(' '),w}));
const FIRST=['Kid','Iron','Sugar','Lucky','Quiet','Neon','Midnight','Velvet','Rusty','Little','Big','Doc','Gentle','Easy','Dizzy','Silver','Sunny','Slim','Patient','Brass'];
const LAST=['Cobalt','Static','Moth','Lantern','Vega','Monsoon','Copper','Falcon','Tram','Volt','Marble','Comet','Harbor','Ember','Piston','Saffron','Cinder','Anvil','Heron','Mercury','Basalt','Kestrel','Turbine','Juniper','Gravel','Tangent','Pylon','Otter','Meteor','Paprika'];
const usedNames=[];
function ringName(){let a,n=0;do a=pick(LAST);while(usedNames.includes(a)&&n++<60);usedNames.push(a);if(usedNames.length>14)usedNames.shift();return{first:pick(FIRST),last:a};}
const TRUNKS=['#e8e8f0','#1c1c28','#d8a53a','#7a3ad8','#2f9a6a','#c8c8d4','#e86a2a','#20b0c0'];

function mkBoxer(side,div){
  const S0=DEBUG&&QS.get(side?'blue':'red'),style=STYLES[S0]?S0:wpick([['out',1.1],['swarm',1.1],['slug',1],['punch',1.2],['counter',.9]]),S=STYLES[style];
  const heavy=!div[1],lb=heavy?rr(208,268):div[1]-rr(0,1.6),kg=lb*.4536;
  const hgt=clamp(div[2]+S.tall*1.2+gauss()*.026,1.5,2.04),g=clamp(Math.sqrt(kg/(hgt*38.5)),.82,1.32);
  const south=DEBUG&&QS.has('southpaw')?true:chance(.2),nm=ringName(),guard=DEBUG&&GUARDS[QS.get('guard')]?QS.get('guard'):wpick(S.guard);
  const col=CORNER[side],main=wpick([[col,2],[pick(TRUNKS),3]]);
  const b=mkPerson({box:true,rank:5,id:side,side,hgt,g,kg,lb:Math.round(lb),style,S,ls:south?1:-1,south,guard,name:nm.last,full:nm.first+' '+nm.last,col,
    // What makes this boxer this boxer, drawn fresh for every bout.
    pow:S.pow*rr(.84,1.18),hand:rr(.92,1.1)*Math.pow(72/kg,.14),foot:S.foot*rr(.9,1.1)*Math.pow(72/kg,.12),chin:rr(.82,1.22),acc:rr(.45,.95),iq:rr(.4,.95),stam:S.stam*rr(.85,1.15),heart:rr(.4,1),react:rr(.8,1.2),temper:rr(0,1),
    mass:Math.pow(kg/72,.62),tough:Math.pow(kg/72,.3),heft:Math.pow(kg/72,.4),
    fatigue:0,dmg:0,body:0,stun:0,downs:0,roundDowns:0,unanswered:0,
    guardUp:false,pu:[null,null],q:[],qT:0,cool:1,dfn:null,see:null,plan:null,planT:0,cir:chance(.5)?1:-1,hopP:rr(0,6),weaveP:rr(0,6),low:0,
    snap:[0,0,0],act:'walk',inj:{cut:[0,0],swell:[0,0],nose:0,lip:0,ribs:0,hand:[0,0]},blood:0,
    rd:null,tot:{thrown:0,landed:0,power:0},robe:true});
  b.look=mkLook({hat:null,glasses:false,hairdo:wpick([['short',2],['buzz',2.4],['fade',2.4],['curly',.8],['bun',.7],['bald',1.6],['braids',1.2]]),
    trunk:main,trim:main===col?pick(['#f0f0f6','#16161e','#f0c850']):col,band:pick(['#f0f0f6','#16161e',col]),glove:shade(col,-.12),boot:pick(['#e8e8f0','#1c1c26',col]),robeCol:chance(.5)?shade(col,-.35):shade(main,-.2),hood:chance(.6),tattoo:chance(.3)?ri(0,1):-1,shorts:rr(.6,.8)});
  // In a shuffle the feet scissor: each in turn is the one in front.
  b.stanceFeet=()=>{const w=.9+.25*S.crouch,l=b.ls,c=b.spec&&b.spec.k==='shuffle'?1.35*cos(b.spec.t*2*PI*2.6):1;const lead=[.25*w*c,l*.1],rear=[-.24*w*c,-l*.15];b.ff=l>0?[lead,rear]:[rear,lead];};
  b.moves=DEBUG&&QS.has('moves')?QS.get('moves').split(',').filter(k=>MOVEN[k]):MOVES[style].filter(m=>chance(m[1])).map(m=>m[0]);
  // How they will get into the ring, and where the robe comes off.
  b.robeKind=DEBUG&&QS.get('robe')||wpick([['none',1],['floor',.9],['second',1.5],['over',1.5]]);b.robe=b.robeKind!=='none';
  b.enter=DEBUG&&QS.get('enter')||(b.robe&&b.robeKind!=='floor'?wpick([['duck',2],['held',1.4]]):wpick([['duck',1.6],['held',1],['vault',kg<85?1.5:.5]]));
  return b;
}
const leadI=b=>b.ls>0?0:1,other=b=>boxers[1-b.side];
const punchName=(b,k)=>{const n=PUNCH[k].n;return b.ls>0?n.replace('left','right').replace('short right','short left'):n;};
function describe(b){
  const tr=[];
  if(b.pow>1.25)tr.push('heavy hands');if(b.hand>1.08)tr.push('fast hands');if(b.chin>1.14)tr.push('a good chin');else if(b.chin<.88)tr.push('a suspect chin');
  if(b.stam>1.2)tr.push('a big engine');if(b.iq>.85)tr.push('reads punches well');if(b.heart>.9)tr.push('won\'t stay down');
  return`${CNAME[b.side]} corner: ${b.full}, ${b.lb} lb, ${b.hgt.toFixed(2)} m, ${b.south?'southpaw ':''}${b.S.n} with ${GUARDS[b.guard].n}${tr.length?'. '+cap(tr.join(', ')):''}${b.moves.length?'. Has '+b.moves.map(k=>MOVEN[k]).join(' and '):''}`;
}

/* ---------- throwing ---------- */
function bodyPoint(o){const P=o.pts;return[(P[0][0]+P[1][0]+P[6][0]+P[7][0])/4,(P[0][1]+P[1][1]+P[6][1]+P[7][1])/4,(P[0][2]+P[1][2]+P[6][2]+P[7][2])/4];}
function aimAt(b,o,pu){
  const s=pu.s,c=s.zone==='head'?o.pts[HD]:bodyPoint(o),dx=c[0]-b.x,dz=c[1]-b.z,d=hyp(dx,dz)||1,ux=dx/d,uz=dz/d,sd=pu.i?-1:1;
  // The glove stops at the surface: in front for a straight, round the side for a hook, under the chin for an uppercut.
  const bk=s.path==='line'?.13:s.path==='hook'?.03:.07,out=s.path==='hook'?.13:0,dn=s.path==='upper'&&s.zone==='head'?-.12:s.path==='over'?.05:-.01;
  const L=pu.lead;
  return[c[0]-ux*bk-uz*sd*out+pu.err[0]+o.vx*L,c[1]-uz*bk+ux*sd*out+pu.err[1]+o.vz*L,c[2]+dn+pu.err[2]];
}
function throwPunch(b,o,key,feint){
  const s=PUNCH[key],i=s.hand?1-leadI(b):leadI(b);
  if(b.pu[i]&&b.pu[i].t<b.pu[i].tw+b.pu[i].ts)return false;
  const slow=(1+.3*b.fatigue+.25*clamp(b.stun,0,1)+.15*b.inj.hand[i])/b.hand*(b.quick>t?.82:1),e=.028+.05*(1-b.acc)+.05*b.fatigue+.05*clamp(b.stun,0,1);
  const pu={k:key,s,i,t:0,tw:s.tw*slow*rr(.9,1.12),ts:s.ts*slow*rr(.93,1.08),tr:s.tr*slow,err:[gauss()*e,gauss()*e,gauss()*e*.8],lead:rr(.02,.12),feint:!!feint,hit:false,elbow:0,ctr:b.ctrT>0};
  if(b.pu[i]&&b.pts)pu.p0=b.pts[10+i].slice();
  b.pu[i]=pu;b.last=pu;
  if(b.spNext&&!feint){if(t<b.spNext.until){pu.sp=b.spNext.sp;pu.mul=b.spNext.mul;}b.spNext=null;}
  const d=hyp(o.x-b.x,o.z-b.z),need=d-s.best*(b.hgt/1.78),T=pu.tw+pu.ts;
  // A step goes in behind the punch when the other boxer is out of range.
  b.dash=need>.02&&!feint?{v:Math.min(need/T*1.15,2.1*b.foot),t:T}:key==='check'?null:{v:feint?.5:.12,t:T*.7};
  if(key==='check')b.swing={t:.32,v:b.cir*1.7};
  if(!feint){b.tot.thrown++;stats.thrown++;if(b.rd)b.rd.thrown++;b.fatigue=clamp(b.fatigue+s.cost*.0052*(b.kg/72)**.35/b.stam,0,1);}
  // The other boxer sees it coming after a moment, if at all.
  if(!o.see&&!o.dfn){const k=anticipate(o,pu);o.see={t:k?rr(.035,.06):rr(.085,.17)*o.react*(1+.4*o.fatigue),pu,k};}
  return true;
}
/* Where the glove is along a punch. g is where the guard would have it now. */
function glovePath(p,pu,g,S,i){
  const s=pu.s,c=cos(p.face),n=sin(p.face),sd=i?-1:1,off=(f,o,h)=>[c*f-n*o*sd,n*f+c*o*sd,h];
  let u=pu.t;
  if(u<pu.tw){
    const x=u/pu.tw,e=smooth(x);let w=off(s.wind[0],s.wind[1],s.wind[2]);
    if(s.circle)w=off(.22*sin(x*2*PI),.1*sin(x*PI),-.3*(1-cos(x*2*PI))/2-.1*x);
    else w=[w[0]*e,w[1]*e,w[2]*e];
    pu.elbow=s.elbow*e*.6;const at=[g[0]+w[0],g[1]+w[1],g[2]+w[2]];return pu.from=pu.p0?mix3(pu.p0,at,e):at;
  }
  u-=pu.tw;const F=pu.from||g,A=pu.aim||g;
  const end=pu.feint?.38:1;
  if(u<pu.ts*end){
    const e=Math.pow(u/pu.ts,1.45),B=off(s.bow[0],s.bow[1],s.bow[2]),q=1-e;
    pu.elbow=s.elbow;pu.at=[0,1,2].map(a=>q*q*F[a]+2*q*e*((F[a]+A[a])/2+B[a])+e*e*A[a]);
    return pu.at;
  }
  u-=pu.ts*end;const L=pu.at||A;
  if(u<.03)return L;
  const e=smooth((u-.03)/pu.tr);pu.elbow=s.elbow*(1-e);return mix3(L,g,e);
}
function tickPunches(b,o,dt){
  for(let i=0;i<2;i++){
    const pu=b.pu[i];if(!pu)continue;
    const T=pu.tw+pu.ts;
    // The aim follows the target until partway through, then the punch is on its way.
    if(pu.t<pu.tw+pu.ts*.3||!pu.aim)pu.aim=aimAt(b,o,pu);
    pu.t+=dt;
    if(pu.feint){if(pu.t>pu.tw+pu.ts*.38+.03+pu.tr)b.pu[i]=null;continue;}
    if(!pu.hit&&pu.t>=T){pu.hit=true;resolve(b,o,pu);}
    if(pu.t>T+.03+pu.tr)b.pu[i]=null;
  }
}

/* ---------- landing, missing and getting hurt ---------- */
const parts=[],stains=[],hits=[];
/* What a punch looks like when it arrives. F is its force as it shows: about 0.2 for a flyweight's jab, 0.8 for a
   middleweight's cross and 1.6 for a heavyweight's overhand. A mark at the point of contact, the two of them held for
   a few frames, and for the heaviest the whole picture jarred. */
let hitStop=0,shake=0;
function impact(at,F,kind,dir){
  hits.push({p:at.slice(),F,kind,rot:dir+rr(-.4,.4),t:0,d:.15+.07*Math.min(F,1.6)});
  if(kind!=='block'){hitStop=Math.max(hitStop,clamp((F-.5)*.085,0,.11));shake=Math.max(shake,clamp(F-.85,0,1));}
}
// Knock the head, and some of the chest with it, straight to where the punch sends it. It comes back more slowly the harder the punch.
function knock(o,df,ds,dh,F){
  const sn=o.snap;sn[0]=Math.max(-.36,sn[0]+df);sn[1]=clamp(sn[1]+ds,-.3,.3);sn[2]=clamp(sn[2]+dh,-.1,.16);
  if(o.C){o.C[DF]+=df;o.C[DS]+=ds;o.C[DH]+=dh;o.C[CF]+=df*.45;o.C[CS]+=ds*.45;}
  o.snapK=Math.min(o.snapK||11,clamp(11.5-5*F,4,11));
}
function spray(p,dir,n,kind,v){if(parts.length>160)return;for(let i=0;i<n;i++){const a=dir+gauss()*.5,s=rr(.4,1)*v;parts.push({x:p[0],z:p[1],h:p[2],vx:cos(a)*s,vz:sin(a)*s,vh:rr(.3,1.6),kind,r:rr(.008,kind==='blood'?.018:.014)});}}
function miss(b,o,pu,why){
  b.offT=Math.max(b.offT||0,.12+pu.s.pow*.16);if(o.rd)o.rd.def++;
  if(why==='short')return;
  answer(o,b,pu,why);
}
// A boxer who has just made the other one miss may answer, with the punch that the dodge has loaded.
function answer(o,b,pu,why){
  if(o.act!=='box'||o.stun>.5||o.q.length||!chance(o.S.ctr*(.35+.6*o.iq)*(1-.5*o.fatigue)))return;
  const lead=!pu.s.hand,mine=why==='slipOut'?(lead?['cross','over','bcross']:['hook','bhook']):why==='slipIn'?['hook','lupper','bhook']:why==='roll'?['hook','rhook','bhook']:why==='duck'?['bcross','bhook','upper']:why==='pull'?['cross','jab cross','power']:
    why==='parry'?['jab','cross','jab cross']:why==='shoulder'?['cross','upper','cross hook']:why==='elbow'?['short','hook']:['jab','hook','cross'];
  o.q=pick(mine).split(' ');o.qT=rr(.02,.09);o.ctrT=.7;
}
const BLOCKS={block:.42,elbow:.4,cover:.36,parry:0,shoulder:.34};
function resolve(b,o,pu){
  const s=pu.s,F=b.pts[10+pu.i],head=s.zone==='head',d3=q=>hyp(q[0]-F[0],q[1]-F[1],q[2]-F[2]);
  if(o.act==='fall'||o.act==='down'||o.act==='rise')return;
  if(pu.sure)return land(b,o,pu,s.pow*b.pow*b.mass*(pu.mul||1),head);     // a test punch, from ?debug
  const Z=head?o.pts[HD]:bodyPoint(o),dist=d3(Z),df=o.dfn,k=df&&df.k,ready=df?df.e:0;
  if(dist>(head?.245:.33)){
    const why=!df?'short':k==='slip'?(df.out?'slipOut':'slipIn'):k==='back'?'short':k;
    if(df&&k!=='back'&&ready>.4){if(b.rd)o.rd.slips++;noteDodge(o,b,pu,k);}
    return miss(b,o,pu,why);
  }
  const G0=GUARDS[o.guard].cov;let cov=G0[head?s.path:'body']+.08;
  // A glove that is out punching isn't guarding.
  if(o.pu[0]||o.pu[1])cov*=.5;cov*=1-.35*o.fatigue;if(o.stun>.15)cov*=.75;if(o.offT>0)cov*=.4;
  if(df&&BLOCKS[k])cov=Math.min(.95,cov+BLOCKS[k]*ready*(k==='elbow'?(head?0:1.2):1));
  if(k==='parry'&&s.path==='line'&&ready>.5&&chance(.82)){pu.aim=null;b.offT=.2;if(o.rd)o.rd.def++;answer(o,b,pu,'parry');return;}
  const mv=clamp(((b.x-o.x)*o.vx+(b.z-o.z)*o.vz)*.25,0,.3);   // walking onto a punch makes it worse
  let p=s.pow*b.pow*b.mass*(1-.38*b.fatigue)*(1-.45*b.inj.hand[pu.i])*rr(.72,1.22)*(1+mv)*(dist>.2&&head?.72:1)*(pu.mul||1);
  if(chance(cov)){
    // On the gloves or the arms: the guard is driven back, and the heavier the puncher the further.
    const Fv=p*b.heft;
    o.fatigue=clamp(o.fatigue+p*.006,0,1);o.dmg+=p*.05;if(o.rd)o.rd.def++;o.vx+=cos(b.face)*Fv*.45;o.vz+=sin(b.face)*Fv*.45;
    o.jolt=Math.min(1.3,Math.max(o.jolt||0,Fv));knock(o,-(.012+.04*Fv),0,0,Fv*.5);impact(F,Fv*.6,'block',b.face);if(Fv>.9)spray(F,b.face,2,'sweat',1.2);
    // A hard punch on an elbow or a forehead can hurt the hand that threw it.
    if(s.pow>.7&&chance(.0016*p)&&!b.inj.hand[pu.i]){b.inj.hand[pu.i]=rr(.5,1);log(`${b.name} winces. That ${pu.i?'left':'right'} hand is hurt`);}
    answer(o,b,pu,'block');return;
  }
  land(b,o,pu,p,head);
}
let dodgeT=0;
function noteDodge(o,b,pu,k){
  if(t-dodgeT<9||!chance(.35))return;dodgeT=t;
  const n=punchName(b,pu.k);
  log(k==='slip'?`${o.name} slips the ${n}`:k==='roll'?`${o.name} rolls under the ${n}`:k==='duck'?`${o.name} ducks the ${n}`:k==='pull'?`${o.name} leans back, and the ${n} falls short`:k==='shoulder'?`${o.name} rolls the ${n} off the shoulder`:`${o.name} makes the ${n} miss`);
}
let hitLogT=0;
function land(b,o,pu,p,head){
  const s=pu.s,a=b.face,ctr=pu.ctr||!!(o.pu[0]&&!o.pu[0].hit||o.pu[1]&&!o.pu[1].hit),big=s.pow>.55;
  if(ctr)p*=1.32;if(o.offT>0)p*=1.12;
  b.tot.landed++;stats.landed++;stats.kinds[pu.k]=(stats.kinds[pu.k]||0)+1;if(big)b.tot.power++;
  if(b.rd){b.rd.clean++;b.rd.val+=.4+p;}
  b.unanswered=0;o.unanswered=t-(o.lastHit||0)<1.6?o.unanswered+(big?1:.4):0;o.lastHit=t;
  heat(p*(head?.16:.11),b.side);
  // The head goes the way the punch was going: back off a straight, round off a hook, up off an uppercut.
  // How much it shows goes by the force itself, so a heavyweight's punch throws a head further than a flyweight's.
  const sd=pu.i?-1:1,m=clamp(p/o.tough,0,1.5),tw=s.path==='hook'?1:0,up=s.path==='upper',Fv=p*b.heft,G=b.pts[10+pu.i];
  if(head){
    knock(o,-(.035+.12*Fv)*(tw?.55:up?.5:1),(tw?.03+.13*Fv:.02*Fv)*sd,up?.03+.07*Fv:-.01,Fv);
    o.snapY=tw?clamp(.3+.75*Fv,0,1.4)*sd:gauss()*.12;o.snapP=up?clamp(.2+.65*Fv,0,1.1):clamp(.1+.36*Fv,0,.8);
    spray(o.pts[HD],a+(tw?sd*-1:0),Math.round(2+Fv*8),'sweat',1.3+Fv*1.5);
    injure(b,o,s,p);
  }else{knock(o,-(.02+.05*Fv),0,0,Fv*.6);o.fold=Math.min(1,(o.fold||0)+.25+.5*Fv);if(Fv>.5)spray(G,a,Math.round(Fv*3),'sweat',1.2);}
  impact(mix3(G,head?o.pts[HD]:bodyPoint(o),.35),Fv,head?'head':'body',a);
  const kb=Fv*(head?.9:.62);o.vx+=cos(a)*kb;o.vz+=sin(a)*kb;
  if(m>.5)for(let i=0;i<2;i++){const q=o.pu[i];if(q&&!q.hit){q.hit=true;if(q.at)q.t=q.tw+q.ts;else{o.pu[i]=null;blendFrom(o,.2);}}}
  if(m>.35){o.q=[];o.see=null;}
  const nm=punchName(b,pu.k);
  if(head){
    o.dmg+=p;
    // How much it takes depends on the chin, the weight, what has landed already and whether they were tired or coming in.
    const guard=o.chin*o.tough*(1.98-.44*clamp(o.dmg/(26*o.tough),0,1)-.18*o.fatigue-.2*clamp(o.stun,0,1)),shock=p*Math.exp(gauss()*.2)/guard;
    if(shock>1){return knockdown(b,o,pu,shock,nm,ctr);}
    if(shock>.72){const first=o.stun<.2;o.stun=Math.max(o.stun,(shock-.5)*4);heat(.3,b.side);if(first&&t-hitLogT>2){hitLogT=t;log(pick([`${o.name} is hurt by a ${nm}`,`${cap(an(nm))} ${nm} buckles ${o.name}'s legs`,`${o.name} is on unsteady legs after a ${nm}`]));}return;}
  }else{
    o.body+=p;o.fatigue=clamp(o.fatigue+p*.026/o.stam,0,1);o.inj.ribs=clamp(o.inj.ribs+p*.03,0,1);
    // The liver is on the right side, under a left hand. It takes a moment to arrive, and then the legs go.
    const liver=pu.i===1&&s.path!=='line'&&chance(.13),guard=o.chin**.4*o.tough*(1.66-.42*clamp(o.body/(13*o.tough),0,1));
    if(p*(liver?1.4:.82)*Math.exp(gauss()*.2)/guard>1&&!o.liver){o.liver=rr(.35,.9);o.liverBy=b;o.liverN=nm;}
  }
  if(pu.sp){
    stats.special[pu.sp]=(stats.special[pu.sp]||0)+1;
    const said=pu.sp==='xc'?`${b.name} lands a cross-counter over ${o.name}'s jab`:pu.sp==='pull'?`${b.name} leans back out of reach and comes back with a counter that lands`:pu.sp==='shift'?`${b.name} digs the ${nm} in from the new stance`:pu.sp==='dempsey'&&b.spec&&b.spec.n===3?`The hooks are coming off both sides from ${b.name}`:null;
    if(said){log(said);hitLogT=t;}
  }
  if(t-hitLogT>6&&big&&p>.8&&chance(.3)){hitLogT=t;log(ctr?`${b.name} counters with a ${nm}`:pick([`${b.name} lands a ${nm}`,`${cap(an(nm))} ${nm} from ${b.name} gets through`,`${b.name} finds ${o.name} with a ${nm}`]));}
}
function injure(b,o,s,p){
  const I=o.inj,eye=ri(0,1),sharp=s.path==='hook'||s.path==='over'?1.4:1;
  if(chance(.0105*p*sharp)){const w=I.cut[eye]>.05;I.cut[eye]=clamp(I.cut[eye]+rr(.25,.75),0,1.4);if(!w)log(`${o.name} is cut over the ${eye?'left':'right'} eye`);spray(o.pts[HD],b.face,5,'blood',1);}
  else if(I.cut[eye]>.1&&chance(.2*p)){I.cut[eye]=clamp(I.cut[eye]+.1,0,1.4);spray(o.pts[HD],b.face,2,'blood',1);}
  const sw=I.swell[eye];I.swell[eye]=clamp(sw+p*rr(0,.034)*sharp,0,1);if(sw<.6&&I.swell[eye]>=.6)log(`${o.name}'s ${eye?'left':'right'} eye is swelling shut`);
  if(s.path==='line'&&chance(.009*p)){if(I.nose<.1)log(`${o.name}'s nose is bleeding`);I.nose=clamp(I.nose+rr(.4,.9),0,1);}
  if(s.path==='upper'&&chance(.02*p)){if(I.lip<.1)log(`${o.name} has a split lip`);I.lip=clamp(I.lip+.6,0,1);}
}
const FALLN={timber:['goes over backwards, stiff as a board','falls like a plank'],crumple:['folds where they stand','drops straight down, legs gone'],face:['pitches forward onto the canvas','falls face first'],spin:['is spun round by it and goes down','turns right around and falls'],seat:['sits down on the canvas','is down on the seat of the trunks'],ropes:['is knocked back into the ropes and down','falls through the ropes and slides down them'],knee:['takes a knee','sinks to one knee'],stumble:['staggers across the ring and goes down','tries to stay up on legs that won\'t listen, and falls']};
function knockdown(b,o,pu,shock,nm,ctr){
  const s=pu.s,near=RS-Math.max(Math.abs(o.x),Math.abs(o.z)),out=shock>1.5;
  let kind=near<.85&&chance(.6)?'ropes':s.path==='hook'&&chance(.4)?'spin':wpick([['timber',out?2.6:.15],['crumple',out?1.5:.9],['face',out?1:.35],['seat',out?.1:1.7],['stumble',out?.25:.9]]);
  if(o.vx*cos(o.face)+o.vz*sin(o.face)>.5&&kind==='timber'&&chance(.5))kind='face';
  goDown(b,o,kind,shock,s.path==='hook'?(pu.i?1:-1):0);
  log(`${ctr?'A counter':cap(an(nm))} ${nm}${ctr?'':''} from ${b.name}. ${o.name} ${pick(FALLN[kind])}`);
}
const an=w=>/^[aeiou]/i.test(w)?'an':'a';
function goDown(b,o,kind,shock,turn){
  stats.downs++;stats.falls[kind]=(stats.falls[kind]||0)+1;
  if(kind!=='knee'){hitStop=Math.max(hitStop,.12);setTimeoutSim(kind==='stumble'?1.6:.6,()=>{shake=Math.max(shake,.34*Math.pow(o.kg/72,1.2));});}
  o.downs++;o.roundDowns++;if(o.rd)o.rd.kd++;o.q=[];o.see=null;o.dfn=null;dropPunches(o);o.liver=0;o.dash=null;o.spec=null;b.q=[];b.spec=null;
  heat(1,b.side);gasp();
  const hurt=clamp((shock-.9)*.75+.42*clamp(o.dmg/(30*o.tough),0,1)+.1*(o.downs-1)-.22*o.heart+rr(-.12,.2),0,1.4);
  // The count they would be up by. Past ten, they aren't getting up in time.
  o.dn={kind,hurt,t:0,phase:'fall',up:kind==='knee'?ri(5,9)+(hurt>.75?4:0):hurt<.12?ri(2,4):hurt<.75?ri(3,9):99,turn};
  if(kind==='stumble'){o.act='box';o.stumble=rr(.6,1.1);o.stun=2;o.dn.phase='stumble';}
  else dropNow(o);
  bout.down(o);
}
function dropNow(o){
  const d=o.dn,b=other(o),back=Math.atan2(o.z-b.z,o.x-b.x),k=d.kind==='stumble'?pick(['seat','crumple','spin']):d.kind;
  o.act='fall';o.guardUp=false;d.phase='fall';d.t=0;
  if(k==='knee'){o.vx=o.vz=0;startRag(o,'knee',back,0);d.phase='fold';d.x=o.x;d.z=o.z;d.face=o.face;return;}
  const dir=k==='face'?o.face+gauss()*.25:k==='ropes'?(Math.abs(o.x)>Math.abs(o.z)?(o.x>0?0:PI):(o.z>0?PI/2:-PI/2))+gauss()*.2:back+gauss()*.3+(d.turn||0)*.5;
  startRag(o,k,dir,k==='timber'?rr(1.7,2.5):k==='crumple'?rr(.2,.7):k==='face'?rr(1.1,1.8):k==='seat'?rr(1,1.5):k==='ropes'?rr(2.2,3):rr(.9,1.5),k==='spin'?(d.turn||1)*rr(4,7):gauss()*.8);
  o.rag.catch=d.hurt<.7;
}

/* ---------- the fight ---------- */
/* ---------- moves of their own ----------
   Some boxers have a move or two that the rest don't, drawn with everything else about them. They are all real ones.
   The Dempsey roll: weaving from side to side in a figure of eight, lower through the middle, then a hook off each
   swing with the weight of the swing behind it. The cross-counter: slipping outside a jab and sending the rear hand
   over the top of it at the same moment. The pull counter: leaning back just out of reach of a straight punch and
   coming back with one as the hand goes home. A shuffle: the feet scissoring on the spot, hands low, then a fast
   one-two-three. The shift: stepping through behind a right hand into the other stance and digging the new rear
   hand into the body. */
const MOVES={out:[['shuffle',.5],['pull',.45]],swarm:[['dempsey',.65],['shift',.15]],slug:[['shift',.5],['dempsey',.15]],punch:[['xc',.4],['shift',.35],['dempsey',.2],['pull',.25]],counter:[['xc',.65],['pull',.65]]};
const MOVEN={dempsey:'the Dempsey roll',xc:'a cross-counter',pull:'a pull counter',shuffle:'a shuffle',shift:'a shift of stance'};
const used=k=>{stats.moves[k]=(stats.moves[k]||0)+1;};
function trySpecial(b,o,d,dt){
  const M=b.moves,f=b.force;if(!M.length||!f&&t<(b.spCool||0)||b.stun>.2||b.pu[0]||b.pu[1]||b.dfn||bout.clinch)return;
  const on=(k,rate)=>M.includes(k)&&(f===k||!f&&chance(dt*rate));
  if(d<1.6&&b.fatigue<.6&&on('dempsey',o.stun>.2?.5:.09)){
    b.force=null;b.spec={k:'dempsey',t:0,ph:0,amp:0,wind:rr(.8,1.2),n:0,max:ri(4,7),c:1};b.spCool=1e9;b.q=[];used('dempsey');heat(.3,b.side);
    log(pick([`${b.name} starts to weave from side to side: the Dempsey roll`,`${b.name} goes into the Dempsey roll`]));
  }else if(d>1.2&&d<2.2&&b.fatigue<.45&&!o.pu[0]&&!o.pu[1]&&on('shuffle',.1)){
    b.force=null;b.spec={k:'shuffle',t:0,dur:rr(.9,1.3)};b.spCool=1e9;used('shuffle');heat(.3,b.side);
    log(pick([`${b.name} breaks into a shuffle`,`${b.name}'s feet blur in a shuffle, hands down`]));
  }else if(d<1.5&&b.fatigue<.7&&on('shift',.07)){b.force=null;b.q=['cross','@shift','bcross'];b.qT=0;b.spCool=t+rr(22,45);}
}
function dempsey(b,o,d,dt){
  const r=b.spec;r.t+=dt;
  // Faster as it winds up, then steady while the hooks go.
  r.ph+=dt*2*PI*(r.t<r.wind?lerp(1.6,2.4,r.t/r.wind):2);r.amp+=((r.t<r.wind?.14+.13*r.t/r.wind:.27)-r.amp)*(1-Math.exp(-dt*6));
  const c=cos(r.ph);
  // At each end of the swing, the hook from that side.
  if(r.t>r.wind&&c*r.c<0&&d<1.3){
    const lead=sin(r.ph)*b.ls>0,key=r.n%3===2&&chance(.5)?(lead?'bhook':'brhook'):lead?'hook':'rhook';
    if(throwPunch(b,o,key)){b.last.mul=1.15;b.last.sp='dempsey';b.last.ts*=.9;r.n++;}
  }
  r.c=c;
  if(r.n>=r.max||r.t>r.wind+3.4||b.stun>.35||b.fatigue>.85||o.act!=='box'||o.dn||bout.clinch||d>2&&r.t>r.wind){b.spec=null;b.spCool=t+rr(28,55);b.cool=rr(.4,.9);}
}
function feetShuffle(b,o,d,dt){
  const r=b.spec;r.t+=dt;
  if(b.stun>.1||o.act!=='box'||o.dn||d<.95||bout.clinch){b.spec=null;b.spCool=t+rr(20,40);return;}
  if(r.t>=r.dur){b.spec=null;b.spCool=t+rr(35,70);b.q=['jab','jab','cross'];b.qT=0;b.quick=t+1.5;}
}
function shiftStance(b){
  b.ls=-b.ls;b.shiftT=t+rr(2.5,5);b.dash={v:1.25,t:.3};b.spNext={sp:'shift',mul:1.25,until:t+1};used('shift');
  log(pick([`${b.name} steps through into the other stance`,`${b.name} shifts, and the other hand is the big one now`]));
}
/* A counter of their own for a straight punch at the head. It is decided as the punch sets off, because it only works
   if they have seen it coming: they move sooner than anybody reacting would. */
function anticipate(o,pu){
  const s=pu.s,f=o.force;
  if(!o.moves||pu.feint||s.path!=='line'||s.zone!=='head'||o.act!=='box'||o.pu[0]||o.pu[1]||o.spec||o.dfn||o.stun>.2||!f&&t<(o.ctrCool||0))return null;
  const k=!s.hand&&o.moves.includes('xc')&&(f==='xc'||!f&&chance(.2*o.iq+.05))?'xc':o.moves.includes('pull')&&(f==='pull'||!f&&chance(.18*o.iq+.05))?'pull':null;
  if(k){o.force=null;o.ctrCool=t+rr(22,50);}
  return k;
}
function counterMove(b,o,pu,k){
  if(b.act!=='box'||b.pu[0]||b.pu[1]||pu.hit)return;
  used(k);b.q=[];
  if(k==='xc'){
    // Outside the jab, and the rear hand over the top of it.
    b.dfn={k:'slip',t:0,out:true,side:pu.i?1:-1,hand:pu.i?0:1,body:false,dur:.36,e:0};
    if(throwPunch(b,o,'cross')){b.last.sp='xc';b.last.mul=1.1;b.last.ctr=true;}
  }else{
    // Back just out of reach, and in again as the hand goes home.
    b.dfn={k:'pull',t:0,out:true,side:1,hand:pu.i?0:1,body:false,dur:.34,e:0};b.swing={t:.2,v:0,back:.55};
    b.q=['cross'];b.qT=.2;b.ctrT=.9;b.spNext={sp:'pull',mul:1.2,until:t+.9};
  }
}
const boxers=[null,null];
function react(b,o,pu){
  if(b.act!=='box'||b.stun>1||pu.hit)return;
  const s=pu.s,tired=b.fatigue;
  // Busy hands and tired legs read less. Then the guard is all there is.
  let read=(.34+.5*b.iq)*(1-.45*tired)*(1-.5*clamp(b.stun,0,1));if(b.pu[0]||b.pu[1])read*=.45;if(b.inj.swell[pu.i?0:1]>.5)read*=.7;if(pu.feint)read*=.9;
  if(!chance(read))return;
  const tbl=b.S.def[s.zone==='body'?'body':s.path==='line'?'line':s.path==='hook'?'hook':s.path],L=Object.entries(tbl).map(([k,w])=>[k,w]);
  if(b.stun>.3)L.push(['cover',3]);if(tired>.6)L.push(['block',2]);
  const k=wpick(L),out=chance(.62),side=(pu.i?1:-1)*(k==='slip'&&!out?-1:1);
  b.dfn={k:k==='back'?'back':k,t:0,out,side,hand:pu.i?0:1,body:s.zone==='body',dur:k==='roll'?.42:k==='cover'?.6:.34,e:0};
  if(k==='back'||k==='pull')b.swing={t:.2,v:0,back:k==='back'?1.7*b.foot:.5};
  if(pu.feint&&chance(.5))b.q=[];
}
function newPlan(b,o,d){
  const k=b.style,hurt=o.stun>.25;
  b.planT=expo(1.8)+.7;b.off=gauss()*.1;
  if(chance(.45))b.cir*=-1;
  b.plan=hurt?'finish':b.stun>.4?'survive':wpick(k==='out'?[['stick',4],['inout',2],['angle',1.4],['rest',.8]]:k==='swarm'?[['press',5],['inside',2],['angle',1],['rest',.4]]:k==='slug'?[['press',3],['stick',1.6],['rest',1]]:k==='punch'?[['stick',2.4],['press',1.8],['angle',1.2],['inout',1]]:[['wait',4],['stick',1.6],['angle',1.4],['inout',.8]]);
  if(b.behind&&bout.round>=bout.rounds-1&&chance(.6))b.plan='press';
}
function attack(b,o,d){
  const si=STYLE_KEYS.indexOf(b.style),reach=d/(b.hgt/1.78),hurt=o.stun>.25||o.fold>.4,step=.34*b.foot+(b.plan==='finish'?.2:0);
  const L=[];
  for(const c of COMBOS){
    const f=PUNCH[c.q[0]],need=reach-f.best,allow=f.leap?step+.3:step;if(need>allow||need<-.5)continue;
    let w=c.w[si]*(1-.6*Math.abs(need));if(hurt)w*=f.pow>.5||c.q.length>2?2.2:.5;
    if(b.fatigue>.6&&c.q.length>2)w*=.4;for(const k of c.q)if(b.inj.hand[PUNCH[k].hand?1-leadI(b):leadI(b)])w*=.5;
    if(o.inj.ribs>.35&&c.q.some(k=>PUNCH[k].zone==='body'))w*=1.5;if((o.inj.cut[0]>.3||o.inj.cut[1]>.3)&&c.q[0].includes('jab'))w*=1.3;
    L.push([c.q,w]);
  }
  if(!L.length)return;
  b.q=wpick(L).slice();b.qT=0;
  if(chance(.16*b.iq+.05)&&!hurt){b.q.unshift('feint:'+pick(['jab','jab','bjab','cross']));}
}
function brain(b,o,dt){
  const dx=o.x-b.x,dz=o.z-b.z,d=hyp(dx,dz)||.01,ux=dx/d,uz=dz/d,A=Math.atan2(dz,dx),S=b.S,hurt=clamp(b.stun,0,1),tired=b.fatigue;
  faceTo(b,A,dt,hurt>.3?3:8);
  b.planT-=dt;if(b.planT<=0)newPlan(b,o,d);
  if(b.see){b.see.t-=dt;if(b.see.t<=0){const s=b.see;b.see=null;if(s.k)counterMove(b,o,s.pu,s.k);else react(b,o,s.pu);}}
  b.ctrT=Math.max(0,(b.ctrT||0)-dt);b.offT=Math.max(0,(b.offT||0)-dt);b.cool-=dt;
  const oUp=o.act==='box'&&!o.dn;
  // A move of their own, if they have one and the moment is right. After a shift they go back to their own stance.
  if(b.spec){if(b.spec.k==='dempsey')dempsey(b,o,d,dt);else feetShuffle(b,o,d,dt);}
  else if(oUp&&!b.q.length)trySpecial(b,o,d,dt);
  if(b.shiftT&&t>b.shiftT&&!b.pu[0]&&!b.pu[1]&&!b.q.length){b.ls=-b.ls;b.shiftT=0;}
  // Hands.
  if(b.q.length){
    b.qT-=dt;
    if(b.qT<=0&&hurt<.8&&oUp){
      if(b.q[0]==='@shift'){b.q.shift();shiftStance(b);}
      const k=b.q[0],ft=k.startsWith('feint:'),key=ft?k.slice(6):k,need=d/(b.hgt/1.78)-PUNCH[key].best;
      if(need>.62*b.foot+.1){b.qT=.05;b.wait=(b.wait||0)+.05;if(b.wait>.5){b.q=[];b.wait=0;}}
      else if(throwPunch(b,o,key,ft)){b.q.shift();b.wait=0;const p=PUNCH[key];b.qT=ft?.2:(p.tw+p.ts)*(.95+.35*tired)/b.hand+rr(.0,.06);if(!b.q.length)b.cool=rr(.1,.5)+tired*.5;}
      else b.qT=.04;
    }
  }else if(b.cool<=0&&oUp&&(!b.dfn||b.dfn.t>.2)&&hurt<.5&&!b.pu[0]&&!b.pu[1]&&!b.spec){
    const inR=d<1.62;
    let rate=S.vol*1.28*Math.pow(72/b.kg,.16)*(1-.55*tired)*(b.plan==='finish'?2:b.plan==='rest'?.35:b.plan==='wait'?.6:b.plan==='press'||b.plan==='inside'?1.15:1)*(inR?1:.1);
    if(o.offT>0)rate*=2.5;
    if(chance(rate*dt))attack(b,o,d);
  }
  // Someone rushing in can be met with a check hook: a lead hook thrown while pivoting out of the way.
  if(!b.q.length&&!b.spec&&oUp&&hurt<.3&&d<1.25&&d>.7&&!b.pu[0]&&!b.pu[1]&&o.vx*-ux+o.vz*-uz>.75&&chance(S.ctr*b.iq*.8*dt)){b.q=['check'];b.qT=0;b.ctrT=.4;}
  // Feet: how far away to be, which way to circle, and where the ropes are.
  let D=S.dist*(b.hgt/1.78)+(b.off||0);
  if(b.plan==='rest')D+=.28;if(b.plan==='inside')D=.62;if(b.plan==='finish')D=Math.min(D,.95);if(b.plan==='survive')D=1.8;if(b.plan==='wait')D+=.08;
  if(b.plan==='inout')D+=.24*sin(t*3.1+b.seed);
  if(b.q.length&&hurt<.4&&b.q[0][0]!=='@')D=Math.min(D,PUNCH[b.q[0].replace('feint:','')].best*(b.hgt/1.78)+.04);
  if(b.spec&&b.spec.k==='dempsey')D=.74*(b.hgt/1.78);
  const top=(1.12+.2*S.hop)*b.foot*(1-.38*tired)*(1-.4*hurt);
  let vr=clamp((d-D)*3.2,-top,top*(S.cut?1:.85));if(Math.abs(d-D)<.06)vr*=.3;
  let vt=b.cir*top*.5*S.circle*(b.plan==='angle'?1.8:b.plan==='rest'?.8:1)*(.55+.9*noise(t*.5+b.seed));
  if(S.cut&&d>D)vt+=S.cut*.6*(o.vx*-uz+o.vz*ux);
  if(b.spec&&b.spec.k==='shuffle'){vr*=.2;vt=0;}
  let vx=ux*vr-uz*vt,vz=uz*vr+ux*vt;
  // Nobody good stays on the ropes. Turn off them, and circle the way that has room.
  const lim=RS-.75;
  for(const[a,v]of[['x',b.x],['z',b.z]]){const over=Math.abs(v)-lim;if(over>0){const k=over*(S.cut?1.6:2.8)*b.foot;if(a==='x')vx-=Math.sign(v)*k;else vz-=Math.sign(v)*k;if(-uz*b.cir*b.x+ux*b.cir*b.z>0&&chance(dt*2.2))b.cir*=-1;}}
  const pun=b.pu[0]||b.pu[1];if(pun){vx*=.45;vz*=.45;}
  if(b.dash){b.dash.t-=dt;vx+=ux*b.dash.v;vz+=uz*b.dash.v;if(b.dash.t<=0)b.dash=null;}
  if(b.swing){b.swing.t-=dt;const k=b.swing;vx+=-uz*k.v-ux*(k.back||0);vz+=ux*k.v-uz*(k.back||0);if(k.t<=0)b.swing=null;}
  if(hurt>.15){const w=noise(t*2.3+b.seed)*6.3;vx+=cos(w)*.7*hurt;vz+=sin(w)*.7*hurt;}
  if(b.stumble>0){b.stumble-=dt;const w=noise(t*1.9+b.seed*2)*7;vx=-ux*1.3+cos(w)*1.1;vz=-uz*1.3+sin(w)*1.1;if(b.stumble<=0){dropNow(b);return;}}
  const a=1-Math.exp(-dt*(pun?9:8));b.vx+=(vx-b.vx)*a;b.vz+=(vz-b.vz)*a;
  // Tying up: hurt, tired, or crowded by someone who likes it in there.
  if(d<.82&&!bout.clinch&&oUp&&!b.dn&&bout.phase==='round'){const w=(b.stun>.35?1.6:0)+(tired>.5?.28*tired:0)+(b.style==='out'?.16:b.style==='counter'?.09:.02);if(chance(w*dt))startClinch(b,o);}
}
function startClinch(b,o){
  for(const p of boxers){p.act='clinch';p.q=[];dropPunches(p);p.dfn=null;p.see=null;p.dash=null;}
  bout.clinch={t:0,dur:rr(1.3,3.2),by:b,brk:0};stats.clinches=(stats.clinches||0)+1;
  if(chance(.45))log(b.stun>.3?`${b.name} grabs and holds on`:pick([`${b.name} ties ${o.name} up`,`They fall into a clinch`,`${b.name} smothers it in close`]));
}

/* The pose of a boxer with hands up: the stance, then the dodge, the punch and the damage on top of it. */
function boxSpec(b,T,dt){
  const H=b.hgt,ls=b.ls,S=b.S,k=H/1.78,tired=b.fatigue,hurt=clamp(b.stun,0,1),df=b.dfn;
  b.hopP+=dt*lerp(9.5,7,S.crouch)*(1-.4*tired);b.weaveP+=dt*(2.1+S.weave*1.6)*(1-.4*tired);
  const hp=S.hop*(1-.8*tired)*(1-hurt)*(b.pu[0]||b.pu[1]?.2:1);b.hop=hp*Math.max(0,sin(b.hopP));
  b.low+=((b.plan==='press'||b.plan==='inside'?.12:0)-b.low)*(1-Math.exp(-dt*3));
  const sp=b.spec,roll=sp&&sp.k==='dempsey'?sp:null,cr=clamp(S.crouch+b.low+.08*tired+(roll?.22:0),0,1);
  let f=0,s=sin(b.weaveP)*.085*S.weave*(1-.5*tired),dip=.05*S.weave*(1+cos(b.weaveP*2))*.5,sy=.52,hy=.42,lean=.05+.13*cr,tl=0;
  // The roll: side to side and down through the middle, so the head draws a figure of eight.
  if(roll){s=roll.amp*sin(roll.ph);dip+=.04+.13*Math.abs(cos(roll.ph));lean+=.06;tl-=.07*sin(roll.ph);}
  const gd=GUARDS[b.guard].h,hand=[gd[0].slice(),gd[1].slice()];
  // Tired hands drop, and hurt ones come up to cover.
  for(const h of hand){h[2]-=.1*tired;if(hurt>.1){h[0]=lerp(h[0],.17,hurt);h[2]=lerp(h[2],.2,hurt);}}
  if(sp&&sp.k==='shuffle'){hand[0][2]-=.22;hand[1][2]-=.1;}
  // A punch on the guard drives the gloves back toward the face.
  if(b.jolt>.02){for(const h of hand){h[0]-=.07*b.jolt;h[2]-=.02*b.jolt;}b.jolt*=Math.exp(-dt*9);}
  if(hurt>.1){hand[0][1]=lerp(hand[0][1],.08,hurt);hand[1][1]=lerp(hand[1][1],-.08,hurt);}
  if(df){
    df.t+=dt;const inn=smooth(df.t/.12),e=inn*(1-smooth((df.t-df.dur)/.2));df.e=e;
    if(df.k==='slip'){s+=df.side*.2*e;f+=.04*e;dip+=.06*e;sy+=(df.side*ls>0?-.5:.4)*e;tl-=df.side*.06*e;}
    else if(df.k==='duck'){dip+=.28*e;f+=.06*e;}
    else if(df.k==='roll'){const u=clamp(df.t/df.dur,0,1);dip+=.25*Math.sin(PI*Math.min(1,u*1.05))*inn;s+=-df.side*lerp(.1,-.2,u)*e;f+=.05*e;}
    else if(df.k==='pull'){f-=.2*e;lean-=.08*e;}
    else if(df.k==='shoulder'){sy+=.55*e;f-=.07*e;tl+=ls*.07*e;hand[1][2]+=.02;}
    else if(df.k==='parry'){const lead=df.hand===leadI(b)?0:1;hand[lead]=[.33,(lead?.06:-.04),.13];}
    else if(df.k==='block'||df.k==='cover'){const x=e;for(let j=0;j<2;j++){hand[j][0]=lerp(hand[j][0],.17,x);hand[j][1]=lerp(hand[j][1],(j?-1:1)*.09,x);hand[j][2]=lerp(hand[j][2],.2,x);}dip+=.03*e;lean+=.03*e;}
    else if(df.k==='elbow'){dip+=.08*e;lean+=.07*e;for(const h of hand){h[0]=lerp(h[0],.15,e*.6);h[2]-=.1*e;}}
    if(df.t>df.dur+.2)b.dfn=null;
  }
  // The punch that moves the body is the latest one. The hips turn first, then the shoulders.
  const pu=b.last&&(b.pu[0]===b.last||b.pu[1]===b.last)?b.last:null;b.pivL=b.pivR=0;b.rate=1;
  if(pu){
    const p=pu.s,T1=pu.tw,T2=pu.ts,lead=!p.hand;
    const w=pu.t<T1?smooth(pu.t/T1):0,e=pu.t<T1?0:pu.t<T1+T2?Math.pow((pu.t-T1)/T2,.7):1-smooth((pu.t-T1-T2-.03)/pu.tr),q=pu.feint?.35:1;
    const y=lead?p.yaw:-p.yaw;
    sy=lerp(sy,y,e*q)+(lead?-.28:.22)*w*q*(p.pow>.5?1:.4);hy=lerp(hy,lead?.8:-.35,e*q*Math.min(1,p.pow+.15))+(lead?-.2:.14)*w*q;
    lean+=p.lean*(e+.25*w)*q;f+=p.lean*.45*e*q;dip+=p.dip*Math.max(w,e)*q*(p.rise?1-.8*e:1);s+=(lead?-1:1)*ls*(-.05)*e*(p.pow>.5?1:.3);
    if(lead)b.pivL=(p.path==='hook'?1:.15)*e;else b.pivR=e;b.rate=2;
    // The other hand stays home.
    if(e>.2){const g=hand[lead?1:0];g[0]=lerp(g[0],.17,.6);g[2]=lerp(g[2],.16-.1*tired,.6);}
  }
  b.fold=Math.max(0,(b.fold||0)-dt*2.2);const fo=b.fold;lean+=.2*fo;dip+=.12*fo;
  const wob=hurt*(.03+.035*sin(t*8.3+b.seed));
  let hip=H*(.516-.1*cr)-dip*.62*k-wob+b.hop*.022+(sp&&sp.k==='shuffle'?.03*Math.abs(sin(sp.t*2*PI*2.6)):0);
  b.snapK=Math.min(11,(b.snapK||11)+dt*9);const sn=b.snap,dk=Math.exp(-dt*b.snapK);
  b.snapY=(b.snapY||0)*dk;b.snapP=(b.snapP||0)*dk;
  const cf=f+lean*k,cs=s*k+hurt*.06*sin(t*3.1+b.seed),ch=hip+H*.285-dip*.4*k*.62-.02*cr+.004*sin(t*(5+4*tired))*(1+3*tired);
  T[HF]=f*.4-.01*cr-.09*fo+sn[0]*.12;T[HS]=s*.4;T[HH]=hip;T[HY]=-ls*hy;T[CF]=cf+sn[0]*.45;T[CS]=cs+sn[1]*.45;T[CH]=ch;T[SY]=-ls*sy;T[TL]=tl;
  T[DF]=cf+.045+.02*cr+sn[0];T[DS]=cs*1.12+sn[1];T[DH]=ch+H*.108+sn[2]-.03*hurt;
  sn[0]*=dk;sn[1]*=dk;sn[2]*=dk;
  for(let j=0;j<2;j++){const i=j?1-leadI(b):leadI(b),o=RF+i*3,h=hand[j];T[o]=cf+h[0]*k;T[o+1]=cs+h[1]*ls*k;T[o+2]=ch+h[2]*k+(b.hop||0)*.01;}
  b.roll=0;b.turn=0;b.nod=.2*hurt+.25*fo;
}
function clinchSpec(b,T,dt){
  const H=b.hgt,c=bout.clinch,w=sin(t*2.6+b.seed)*.02,by=c&&c.by===b;b.stun=Math.max(0,b.stun-dt*.4);b.rate=1;b.pivL=b.pivR=0;b.hop=0;
  const hip=H*.47+w*.5,ch=hip+H*.275;
  T[HF]=-.06;T[HS]=w;T[HH]=hip;T[HY]=0;T[CF]=.12;T[CS]=w*2;T[CH]=ch;T[SY]=(by?.15:-.15);T[TL]=0;T[DF]=.22;T[DS]=.11+w;T[DH]=ch+H*.09;
  // One goes over the shoulders, the other under the arms. A free hand may still thump the ribs.
  const th=!by&&c&&sin(c.t*7+b.seed)>.55?.12:0;
  T[RF]=by?.5:.42-th;T[RSD]=by?.2:.25+th;T[RH]=ch+(by?.06:-.24);T[LF]=by?.48:.42;T[LS]=by?-.2:-.24;T[LH]=ch+(by?.02:-.2);b.nod=.4;b.turn=0;
}
function tickBoxer(b,dt){
  const o=other(b),a=b.act;
  scriptTick(b);if(b.wipe&&(b.wipe.t+=dt)>=b.wipe.d)b.wipe=null;
  b.stun=Math.max(0,b.stun-dt*(.34+.3*b.heart));
  for(let e=0;e<2;e++)if(b.inj.cut[e]>.1&&a!=='fall'&&chance(b.inj.cut[e]*.5*dt)&&b.pts)drip(b.pts[HD],.012);
  if(b.inj.nose>.1&&chance(.4*dt)&&b.pts)drip(b.pts[HD],.01);
  if(a==='fall'||a==='down'||a==='rise')return tickDown(b,dt);
  if(b.liver>0){b.liver-=dt;b.plan='survive';b.fold=Math.max(b.fold||0,.5);if(b.liver<=0){b.liver=0;if(a==='box'&&bout.phase==='round'){log(`The ${b.liverN.replace(' to the body','')} to the liver catches up with ${b.name}, who sinks to one knee`);goDown(b.liverBy,b,'knee',1.1,0);return tickDown(b,dt);}}}
  if(b.slipT>0){b.slipT-=dt;}
  if(a==='box'){brain(b,o,dt);if(b.act==='fall')return;}
  else if(a==='clinch'){
    const c=bout.clinch;if(!c){b.act='box';}
    else{const d=hyp(o.x-b.x,o.z-b.z),A=angTo(b,o.x,o.z),w=c.brk?1.35:.44,v=clamp((d-w)*(c.brk?3:4),-1.1,1.1),q=1-Math.exp(-dt*8);faceTo(b,A,dt,6);
      const dr=.16*sin(t*.7+c.dur*9);b.vx+=(cos(A)*v-sin(A)*dr-b.vx)*q;b.vz+=(sin(A)*v+cos(A)*dr-b.vz)*q;}
  }else walk(b,dt);
  b.x+=b.vx*dt;b.z+=b.vz*dt;
  if(b.sit&&b.seatAt){const k=1-Math.exp(-dt*5);b.x+=(b.seatAt[0]-b.x)*k;b.z+=(b.seatAt[1]-b.z)*k;}
  const inside=b.h>PH-.02&&Math.abs(b.x)<RS&&Math.abs(b.z)<RS&&!b.path&&!b.cx;
  if(inside&&(a==='box'||a==='clinch')){const m=RS-.2;b.x=clamp(b.x,-m,m);b.z=clamp(b.z,-m,m);}
  stanceChange(b);b.guardUp=a==='box'||a==='clinch'||a==='ready';
  if(b.sit||b.kneel){b.fp=null;b.sp=0;}else{if(b.guardUp)b.stanceFeet();else b.ff=[[0,.11],[0,-.11]];updateFeet(b,dt);}
  if(a==='box'||a==='ready')boxSpec(b,b.T,dt);else if(a==='clinch'&&bout.clinch&&!bout.clinch.brk)clinchSpec(b,b.T,dt);else if(a==='clinch')boxSpec(b,b.T,dt);else{b.rate=1;b.hop=0;b.snapY=b.snapP=0;personSpec(b,b.T,dt);}
  easePose(b,dt);if(!b.fp)plant(b);
  buildPts(b);
  applyBlend(b,dt);
  if(a==='box'&&boxers[0]&&boxers[1])tickPunches(b,o,dt);
  if(inside)for(const i of[6,7,0,1])leanRopes(b.pts[i],.1);
}
function leanRopes(p,r){for(let a=0;a<2;a++){const o=Math.abs(p[a])+r-RS;if(o>0)ropePush(p[a]<0?a:a+2,p[1-a],Math.min(o,.4),p[2]-PH);}}
function drip(p,r){if(stains.length<220)stains.push({x:p[0]+gauss()*.12,z:p[1]+gauss()*.12,r:r*rr(.7,2),a:.75});}
function tickDown(b,dt){
  const d=b.dn;d.t+=dt;b.fatigue=Math.max(0,b.fatigue-dt*.006);b.stun=0;
  if(d.phase==='fall'){ragStep(b,dt);if(d.t>2.1){d.phase='lie';d.t=0;b.act='down';}}
  else if(d.phase==='lie'){
    ragStep(b,dt);
    if(d.go){
      const dir=chestDir(b.rag.pos),P=b.rag.pos,hx=(P[0][0]+P[1][0])/2,hz=(P[0][1]+P[1][1])/2,fx=(P[4][0]+P[5][0])/2,fz=(P[4][1]+P[5][1])/2;
      const up=dir.f[2]>.15;d.phase=up?'sit':'fours';d.face=up?Math.atan2(fz-hz,fx-hx):Math.atan2(P[12][1]-hz,P[12][0]-hx);d.x=clamp(hx,-RS+.5,RS-.5);d.z=clamp(hz,-RS+.5,RS-.5);d.t=0;b.act='rise';
    }
  }else if(d.phase==='fold'){b.act='down';riseToward(b,'fold',dt,5);if(d.go&&d.t>1){d.phase='knee';d.t=0;b.act='rise';}}
  else{
    const slow=1+.7*d.hurt;
    if(d.phase==='sit'||d.phase==='fours'){riseToward(b,d.phase,dt,5.5/slow);if(d.t>.95*slow){d.phase='knee';d.t=0;}}
    else if(d.phase==='knee'){riseToward(b,'knee',dt,5.5/slow);if(d.t>.85*slow){
      // On the feet: the ordinary pose takes over from where the joints are.
      b.blend={from:b.rag.pos.map(p=>p.slice()),t:0,d:.75*slow};b.x=d.x;b.z=d.z;b.want=d.face;b.h=PH;b.vx=b.vz=0;b.fp=null;b.C=null;b.rag=null;b.act='stand';b.arm='side';b.path=null;b.sit=0;b.kneel=0;b.crouch=.2;setTimeoutSim(.5,()=>{b.crouch=0;});d.phase='up';b.pts=null;
      b.ff=[[0,.14],[0,-.14]];plant(b);b.guardUp=false;personSpec(b,b.T,dt);easePose(b,dt);buildPts(b);b.pts=b.blend.from.map(p=>p.slice());
    }}
  }
}
const timers=[];
function setTimeoutSim(s,f){timers.push({t:t+s,f});}

/* ---------- the referee ---------- */
const ref=mkPerson({hgt:1.76,g:1,look:mkLook({top:'ref',topCol:'#dfe2ec',botCol:'#16161e',shoes:'#101016',hat:null,hairdo:pick(['short','bald','buzz','bun','fade']),glove:'#5a86c8'}),spd:2,rank:0,away:true});
ref.mode='off';ref.sideP=1;
function steer(p,x,z,v,dt){const dx=x-p.x,dz=z-p.z,d=hyp(dx,dz),s=d<.06?0:Math.min(v,d*2.6),a=1-Math.exp(-dt*7);p.vx+=((d?dx/d:0)*s-p.vx)*a;p.vz+=((d?dz/d:0)*s-p.vz)*a;return d;}
function tickRef(dt){
  const p=ref,[a,b]=boxers,lim=RS-.34;
  if(p.away)return;
  if(p.path||p.cx||p.mode==='enter'){tickPerson(p,dt);return;}
  scriptTick(p);
  let x=0,z=0,look=null,v=2,arm='side',cr=0;
  const mx=a?(a.x+b.x)/2:0,mz=a?(a.z+b.z)/2:0;
  if(p.mode==='follow'){
    // Square on to the two of them, on whichever side there is room, and closer when they are holding.
    const A=a?Math.atan2(b.z-a.z,b.x-a.x):0,r=bout.clinch?1.05:bout.clock<10?1.5:1.85;
    const c=[1,-1].map(s=>{const q=[mx-sin(A)*r*s,mz+cos(A)*r*s],out=Math.max(0,Math.abs(q[0])-lim)+Math.max(0,Math.abs(q[1])-lim);return{s,q,w:out*3+(q[0]+q[1])*.12+hyp(q[0]-p.x,q[1]-p.z)*.32-(s===p.sideP?.25:0)};});
    const k=c[0].w<c[1].w?c[0]:c[1];p.sideP=k.s;x=clamp(k.q[0],-lim,lim);z=clamp(k.q[1],-lim,lim);look=[mx,mz];v=2.3;arm=bout.clinch?'part':'ready';
    if(bout.clinch&&bout.clinch.brk){x=mx;z=mz;v=1.6;if(hyp(mx-p.x,mz-p.z)<.75){x=p.x;z=p.z;}}
  }else if(p.mode==='count'){
    // Beside whoever is down, on the far side, so as not to hide them.
    const o=bout.cnt.o,q=o.pts[12],h=o.pts[0],st=o.act==='stand',A=st?o.face+PI/2:Math.atan2(q[1]-h[1],q[0]-h[0]),at=s=>[clamp(q[0]-sin(A)*.92*s,-lim,lim),clamp(q[1]+cos(A)*.92*s,-lim,lim)],u=at(1),w=at(-1),far=v=>hyp(v[0]-q[0],v[1]-q[1])>.6;
    const k=st?[clamp(o.x+cos(o.face)*.9,-lim,lim),clamp(o.z+sin(o.face)*.9,-lim,lim)]:(u[0]+u[1]<w[0]+w[1])===far(u)||!far(w)?u:w;x=k[0];z=k[1];look=[q[0],q[1]];
    arm=bout.cnt.n>0?'count':'point';p.beatN=bout.cnt.n;p.beatT=bout.cnt.b;cr=o.act==='stand'?0:.35+.35*smooth((bout.cnt.n-2)/4);
    if(arm==='point'){look=[bout.cnt.nx,bout.cnt.nz];cr=0;}
  }else if(p.mode==='check'){const o=bout.cnt?bout.cnt.o:a,A=o.face;x=o.x+cos(A)*.72;z=o.z+sin(A)*.72;look=[o.x,o.z];arm='tend';}
  else if(p.mode==='stop'){const o=bout.lost,q=o&&o.pts?[(o.pts[12][0]+0)/1,o.pts[12][1]]:[0,0],l=hyp(q[0]+.4,q[1]+.4)||1;x=clamp(q[0]-(q[0]+.4)/l*1,-lim,lim);z=clamp(q[1]-(q[1]+.4)/l*1,-lim,lim);look=[q[0],q[1]];arm=p.waveT>t?'wave':'side';cr=p.waveT>t?0:.4;}
  else if(p.mode==='nodown'){x=p.x;z=p.z;look=[mx,mz];arm='nodown';}
  else if(p.mode==='centre'){x=-.5;z=-.5;look=[.6,.6];arm=p.sign||'behind';}
  else if(p.mode==='mid'){x=-.02;z=-.02;look=[2,2];arm=p.sign||'hold2';v=1.4;}
  else{x=-RS+.6;z=-RS+.6;look=[0,0];arm='behind';v=1.2;}
  steer(p,x,z,v,dt);
  for(const q of boxers)if(q&&(q.act==='box'||q.act==='clinch')&&p.mode==='follow'&&!(bout.clinch&&bout.clinch.brk)){const dx=p.x-q.x,dz=p.z-q.z,d=hyp(dx,dz);if(d<.8&&d>.01){p.vx+=dx/d*(.8-d)*9*dt*8;p.vz+=dz/d*(.8-d)*9*dt*8;}}
  p.x=clamp(p.x,-lim,lim);p.z=clamp(p.z,-lim,lim);
  if(look)faceTo(p,angTo(p,look[0],look[1]),dt,7);
  p.arm=arm==='ready'?'refidle':arm;p.crouch+=(cr-p.crouch)*(1-Math.exp(-dt*5));p.keepFace=true;
  p.x+=p.vx*dt;p.z+=p.vz*dt;updateFeet(p,dt);personSpec(p,p.T,dt);
  if(p.arm==='refidle'){const T=p.T;T[RF]=T[CF]+.22;T[RSD]=.2;T[RH]=T[CH]-.26;T[LF]=T[CF]+.2;T[LS]=-.2;T[LH]=T[CH]-.28;}
  easePose(p,dt);buildPts(p);p.keepFace=false;
}

/* ---------- corners, the table and the doctor ----------
   Places are given for the red corner, on the left, and mirrored across the ring's diagonal for the blue. */
const rsOf=s=>s?2:3;
const Fp=(s,x,z,h,o)=>{const m=M(s,x,z);return[m[0],m[1],h||0,o||0];};
const inAng=s=>s?PI*.75:-PI*.25,outAng=s=>s?PI/2:0,upAng=s=>s?PI:-PI/2;
const stoolAt=s=>M(s,-RS+.46,RS-.46);
// Where along the ropes a boxer goes through into the corner, and where the seconds do, clear of the stool.
const UC=-RS+.8,UC2=-RS+1.55;
const PRE=(s,e)=>Fp(s,-STAIR+(e?.72:-.72),AP+1.5,0,{lock:1}),FOOT=s=>Fp(s,-STAIR,AP+1.3),TOP=s=>Fp(s,-STAIR,RS+.33,PH);
const doorSpot=(s,i)=>Fp(s,-WALL-1.6-i*1.05,DOORU),wayOn=s=>[Fp(s,-WALL+.3,DOORU),Fp(s,-AP-.9,DOORU)],wayOff=s=>[Fp(s,-AP-.9,DOORU),Fp(s,-WALL-2.4,DOORU)];
// From wherever somebody is: up the steps and through the ropes at u, up as far as the apron, and back down to the lot.
function wayIn(p,s,u,style,how){
  const d=locOf(p),w=[];if(d===2)return w;
  if(d===0){if(how!=='direct')w.push(PRE(s,how==='east'));w.push(FOOT(s));}
  if(d<1)w.push(TOP(s));
  w.push(Fp(s,u,RS+.33,PH),Fp(s,u,RS-.38,PH,{cross:style||'duck',rs:rsOf(s),u}));return w;
}
function wayOut(p,s,u){
  const d=locOf(p),w=[];if(d===0)return w;
  if(d===2)w.push(Fp(s,u,RS-.38,PH,{lock:1}),Fp(s,u,RS+.33,PH,{cross:'duck',rs:rsOf(s),u}));
  if(d>=1)w.push(TOP(s));w.push(FOOT(s));return w;
}
function wayUp(p,s){const d=locOf(p),w=d===2?wayOut(p,s,UC).slice(0,2):d===0?[PRE(s),FOOT(s)]:[];w.push(TOP(s));return w;}
// Two seconds a corner: one looks after the boxer, with the water bottle, and one carries the stool.
const seconds=[];
for(let s=0;s<2;s++)for(let n=0;n<2;n++){
  // Their places by the corner are side by side as we see them. The first goes round the second to get to its own.
  const p=mkPerson({side:s,n,rank:4,away:true,hurry:true,home:Fp(s,n?-AP-.05:-AP-.42,n?AP+.62:AP-.35),via:n?null:Fp(s,-AP-.55,AP+1.05)});
  p.makeWay=()=>run(p,[()=>{p.lean=0;p.crouch=0;},[()=>[...wayOut(p,s,UC2),...homeWay(p)],1.6],()=>{p.want=inAng(s);}]);seconds.push(p);
}
const homeWay=p=>p.via?[p.via,p.home]:[p.home],fromHome=p=>p.via&&hyp(p.x-p.home[0],p.z-p.home[1])<.7?[p.via]:[];
const stools=[0,1].map(s=>mkProp('stool',{side:s,rest:Fp(s,-AP+.45,AP+.72),hold:seconds[s*2+1],hidden:true}));
function dressCorner(s,b){for(const p of seconds)if(p.side===s){p.look=mkLook({top:'jacket',topCol:shade(b.col,-.5),trim:b.col,botCol:'#1a1a24',towel:p.n===1,kit:p.n?null:'bottle'});p.hgt=clamp(1.7+gauss()*.08,1.52,1.9);p.g=rr(.95,1.25);}}
const idleArm=A=>props.some(q=>q.kind==='robe'&&q.hold===A)?'drape':'side';
// Standing on the apron beside the gap, one rope pulled up and the next trodden down for the boxer.
function holdRopes(A,s,on){
  const u=UC+.26;
  if(on){
    A.tick=()=>{const r=ropes[rsOf(s)];r.gu=u;r.dyW[1]=Math.min(r.dyW[1],-.24);r.dyW[2]=Math.max(r.dyW[2],.32);};
    A.grab=()=>{const r=ropes[rsOf(s)],q=Fp(s,u+.12,RS);return[[q[0],q[1],PH+1+r.dy[2]],[q[0],q[1],PH+.7+r.dy[1]]];};A.arm='grab';A.lean=.5;
  }else{A.tick=null;A.grab=null;A.arm=idleArm(A);A.lean=0;}
}
/* Three ways a robe comes off. A second lifts it off the shoulders from behind, or the boxer shrugs it off and hands
   it out over the ropes. Either way it ends up over the second's arm, and stays there until they all leave. */
function takeOff(A,b){
  const R=b.robeP;
  return[until(()=>!b.path&&!b.cx),()=>{A.want=angTo(A,b.x,b.z);},.35,
    ()=>{A.arm='grab';A.grab=()=>[b.pts[shR],b.pts[shL]].map(v=>[v[0],v[1],v[2]+.05]);b.arm='shrug';},.55,
    ()=>{b.robe=false;b.wipe={t:0,d:.5,to:A};R.worn=false;R.hold=b;R.mode='cape';},.5,
    ()=>{R.hold=A;R.mode='hands';A.arm='carry';A.grab=null;b.arm='side';if(chance(.5))log(`${b.name}'s corner takes the robe`);},.6,
    ()=>{A.arm='drape';R.mode='arm';}];
}
function shrug(b){
  const R=b.robeP;b.arm='shrug';
  setTimeoutSim(.4,()=>{b.robe=false;b.wipe={t:0,d:.5,to:null};R.worn=false;R.hold=b;R.mode='cape';});
  setTimeoutSim(.95,()=>{R.mode='hands';b.arm='carry';});
}
function takeOver(A,b){
  const R=b.robeP;
  return[until(()=>b.gave),()=>{A.arm='give';A.lean=.6;},.4,()=>{R.hold=A;R.mode='hands';if(chance(.5))log(`${b.name} hands the robe out over the ropes`);},.45,()=>{A.arm='drape';R.mode='arm';A.lean=0;}];
}
/* Coming out: the boxer, then the two seconds, in file from the door. How the boxer gets into the ring and where the
   robe comes off are drawn for each one. */
function walkOn(s,delay){
  const b=boxers[s],A=seconds[s*2],B=seconds[s*2+1],st=stools[s],R=b.robeP,robe=b.robeKind,held=b.enter==='held',v=rr(1.12,1.32);
  const K=Fp(s,-RS+.95,RS-.95,PH),FW=Fp(s,-STAIR-.15,AP+1.75),AW=Fp(s,-STAIR-.15,AP+2.22),BK=Fp(s,-RS+.6,RS-.6,PH),GV=Fp(s,-RS+.62,RS-.45,PH),HL=Fp(s,UC+.68,RS+.33,PH);
  [b,A,B].forEach((p,i)=>{const q=doorSpot(s,i);Object.assign(p,{x:q[0],z:q[1],h:0,vx:0,vz:0,face:outAng(s),fp:null,C:null,pts:null,away:false,path:null,sit:0,kneel:0,crouch:0,lean:0,arm:'side',cx:null,pend:null,tick:null,spd:v});});
  b.act='walk';B.arm='carry';st.hold=B;st.hidden=false;st.pos=null;A.up=A.atTop=false;b.gave=false;
  const inNow=()=>locOf(b)===2&&!b.cx;
  // The boxer.
  const sb=[delay,[()=>[...wayOn(s),...(robe==='floor'||held?[FW]:[])],v]];
  if(robe==='floor'||held)sb.push(()=>{b.want=upAng(s);});
  if(robe==='floor')sb.push(until(()=>!b.robe&&!b.wipe&&R.hold===A),.4);
  if(held)sb.push(until(()=>A.up));
  sb.push([()=>wayIn(b,s,UC,b.enter,'direct'),v*.92],.2,[()=>[K],1.1],()=>{b.want=inAng(s);});
  if(robe==='second')sb.push(until(()=>!b.robe&&!b.wipe),.5);
  if(robe==='over')sb.push(.6,()=>shrug(b),1.25,[()=>[GV],.9],()=>{b.want=angTo(b,TOP(s)[0],TOP(s)[1]);},until(()=>A.atTop),.4,()=>{b.arm='give';},.5,()=>{b.gave=true;},until(()=>R.hold===A),.35,()=>{b.arm='side';},[()=>[K],1],()=>{b.want=inAng(s);});
  sb.push(.3,()=>{b.act='ready';b.warm=true;b.arm='side';heat(.45,s);});
  run(b,sb);
  // The second who looks after the boxer.
  const home=[()=>[...wayOut(A,s,UC),...homeWay(A)],v*1.1],sa=[delay+.2];
  if(robe==='floor')sa.push([()=>[...wayOn(s),AW],v],...takeOff(A,b));
  if(held){
    sa.push([()=>[...(robe==='floor'?[]:wayOn(s)),...wayUp(A,s),HL],v*1.15],()=>{A.want=upAng(s);},.3,()=>{holdRopes(A,s,true);A.up=true;if(chance(.5))log(`${b.name}'s corner holds the ropes apart`);},until(inNow,40),.3,()=>holdRopes(A,s,false));
    if(robe==='second')sa.push([()=>wayIn(A,s,UC+.68),v],[()=>[BK],1],...takeOff(A,b),home);
    else if(robe==='over')sa.push([()=>[TOP(s)],1],()=>{A.atTop=true;A.want=angTo(A,GV[0],GV[1]);},...takeOver(A,b),home);
    else sa.push(home);
  }else if(robe==='second')sa.push([()=>[...wayOn(s),...wayIn(A,s,UC)],v],[()=>[BK],1],...takeOff(A,b),home);
  else if(robe==='over')sa.push([()=>[...wayOn(s),...wayUp(A,s)],v],()=>{A.atTop=true;A.want=angTo(A,GV[0],GV[1]);},...takeOver(A,b),home);
  else if(robe==='floor')sa.push(home);else sa.push([()=>[...wayOn(s),...homeWay(A)],v]);
  sa.push(()=>{A.want=inAng(s);});
  run(A,sa);
  // The second with the stool puts it down by the foot of the ring.
  run(B,[delay+.4,[()=>[...wayOn(s),B.home],v],()=>{B.want=angTo(B,st.rest[0],st.rest[1]);},.4,()=>{st.hold=null;st.at=st.rest.slice(0,3);B.arm='side';},.4,()=>{B.want=inAng(s);}]);
}
/* Between rounds. With a full break the stool goes in, the boxer sits, one second works in the ring and the other
   leans over the ropes with the bottle. With a short one there is only time for water from the apron. */
function cornerBreak(s){
  const b=boxers[s],A=seconds[s*2],B=seconds[s*2+1],st=stools[s],full=bout.brk>=10,Kb=Fp(s,-RS+.8,RS-.8,PH),sp=stoolAt(s);
  b.act='walk';b.arm='side';
  run(b,[[()=>[Kb],full?1.7:1.5],()=>{b.want=full?inAng(s):angTo(b,TOP(s)[0],TOP(s)[1]);b.arm='rest';}]);
  if(full){
    run(B,[()=>{B.want=angTo(B,st.rest[0],st.rest[1]);},.25,()=>{st.hold=B;B.arm='carry';},.3,[()=>wayIn(B,s,UC2),2],[()=>[Fp(s,-RS+1.05,RS-.4,PH)],1.6],()=>{B.want=angTo(B,sp[0],sp[1]);},.2,
      ()=>{st.hold=null;st.at=[sp[0],sp[1],PH];B.arm='side';},.3,
      ()=>{if(bout.phase==='break'&&b.act==='walk'&&!b.path){b.sit=.5;b.seatAt=sp;b.lean=-.3;b.legs=[.12,.05];b.arm='side';b.want=inAng(s);}B.crouch=.35;B.arm='tend';}]);
    run(A,[1,[()=>[...fromHome(A),...wayUp(A,s)],2],()=>{A.want=angTo(A,sp[0],sp[1]);A.lean=.8;A.arm=pick(['bottle','tend']);}]);
  }else run(A,[.2,[()=>[...fromHome(A),...wayUp(A,s)],2.2],()=>{A.want=angTo(A,Kb[0],Kb[1]);A.lean=.7;A.arm='bottle';}]);
}
function cornerOut(s){
  const b=boxers[s],A=seconds[s*2],B=seconds[s*2+1],st=stools[s];
  run(A,[()=>{A.lean=0;A.arm=idleArm(A);},[()=>[...wayOut(A,s,UC2),...homeWay(A)],2],()=>{A.want=inAng(s);}]);
  if(b.sit){b.sit=0;b.seatAt=null;b.lean=0;b.arm='side';run(b,[[()=>[Fp(s,-RS+.85,RS-.85,PH)],1]]);}
  if(locOf(B)>0||st.hold===B)run(B,[.4,()=>{B.crouch=0;B.arm='side';if(st.pos)B.want=angTo(B,st.pos[0],st.pos[1]);},.25,()=>{if(!st.hold&&st.pos[2]>.5){st.hold=B;B.arm='carry';}},.3,
    [()=>[...wayOut(B,s,UC2),B.home],2],()=>{B.want=angTo(B,st.rest[0],st.rest[1]);},.25,()=>{if(st.hold===B){st.hold=null;st.at=st.rest.slice(0,3);}B.arm='side';},.3,()=>{B.want=inAng(s);}]);
}
/* When a boxer stays down the doctor comes from the table and a second from the corner, and they kneel beside them. */

function tendTo(l){
  const s=l.side,A=seconds[s*2];
  // Through the ropes somewhere the boxer isn't lying.
  const pickU=sd=>[UC2,-RS+2.4,.3,RS-1.7].find(u=>{const q=Fp(sd,u,RS-.38);return u<RS-1&&[13,12,0,2,3,4,5,10,11].every(i=>hyp(l.pts[i][0]-q[0],l.pts[i][1]-q[1])>.8);})||UC2;
  doctor.out=true;doctor.u=pickU(0);A.u=pickU(s);
  run(doctor,[()=>{doctor.arm='side';},[()=>[[tableSeat(0),SEATZ-.2,0],[tableSeat(0)-.62,SEATZ-.15,0],...wayIn(doctor,0,doctor.u,'duck','east')],1.9],[()=>[nearBody(l,.82,0)],1.5],()=>{doctor.kneel=1;doctor.arm='tend';doctor.want=angTo(doctor,l.x,l.z);}]);
  run(A,[.7,()=>{A.lean=0;},[()=>[...fromHome(A),...wayIn(A,s,A.u)],2],[()=>[nearBody(l,.86,1)],1.5],()=>{A.kneel=1;A.arm='tend';A.want=angTo(A,l.x,l.z);}]);
}
function tendDone(l){
  if(!doctor.out)return;const s=l.side,A=seconds[s*2],x=tableSeat(0);
  run(doctor,[1.2,()=>{doctor.kneel=0;doctor.arm='side';},.3,[()=>[...wayOut(doctor,0,doctor.u||UC2),[x-.62,SEATZ-.15,0],[x,SEATZ-.2,0]],1.6],()=>{doctor.want=-PI/2;},.4,()=>{doctor.sit=.45;doctor.arm='table';doctor.out=false;}]);
  run(A,[.8,()=>{A.kneel=0;A.arm=idleArm(A);},.3,[()=>[...wayOut(A,s,A.u||UC2),...homeWay(A)],1.7],()=>{A.want=inAng(s);}]);
}
/* Going home: the boxer out through the ropes and down the steps, the seconds falling in behind with the stool. */
function walkOff(s,delay){
  const b=boxers[s],A=seconds[s*2],B=seconds[s*2+1],st=stools[s],won=b===bout.won,v=rr(1.15,1.35);
  const past=()=>b.away||b.h<.02&&M(s,b.x,b.z)[0]<-STAIR-.55;
  b.act='walk';b.sit=0;b.seatAt=null;
  run(b,[delay,()=>{b.arm=won?pick(['cheer','fist']):'side';},won?1.5:.2,()=>{b.arm='side';},[()=>[...wayOut(b,s,UC),...wayOff(s)],v],()=>{b.away=true;}]);
  run(A,[until(past,120),.3,()=>{A.kneel=0;A.lean=0;A.arm=idleArm(A);},[()=>[...fromHome(A),...wayOut(A,s,UC2),...wayOff(s)],v],()=>{A.away=true;for(let i=props.length-1;i>=0;i--)if(props[i].kind==='robe'&&props[i].hold===A)props.splice(i,1);}]);
  run(B,[until(past,120),1,()=>{B.crouch=0;if(st.pos)B.want=angTo(B,st.pos[0],st.pos[1]);},.3,()=>{st.hold=B;B.arm='carry';},.35,[()=>[...wayOut(B,s,UC2),...wayOff(s)],v],()=>{B.away=true;st.hidden=true;}]);
}

/* The table: the doctor nearest the red corner's steps, the timekeeper with the bell, then three judges. */
const TZ=AP+1,TX=-.95,SEATZ=TZ+.66,C3=TZ+1.38,XL=AP+1.875;
const tableSeat=i=>TX+.3+i*.9;
const official=(i,look,o)=>mkPerson(Object.assign({look,x:tableSeat(i),z:SEATZ,face:-PI/2,sit:.45,arm:'table',seatI:i,seatAt:[tableSeat(i),SEATZ],rank:2},o));
const doctor=official(0,mkLook({top:'shirt',topCol:'#d8dde6',hat:null,vest:'#c23a44'}),{hgt:1.72,rank:4,hurry:true});
const keeper=official(1,mkLook({top:'shirt',topCol:'#3a4a68',hat:null,glasses:true}),{hgt:1.7});
const judges=[2,3,4].map(i=>({i,p:official(i,mkLook({top:'jacket',suit:true,topCol:pick(['#262a3a','#33303e','#2b2b30','#3a2f34']),hat:null})),here:true,card:[],missed:0,cup:null}));
const officials=[doctor,keeper,...judges.map(j=>j.p)];
const table={card:0,cardT:0};
/* Ways in and out for everyone who isn't in the show: far enough along a line across the lot to be off the screen.
   W runs down the left of the lot, E along the back on the right, S and C out past the front corner. */
const GATE={W:{x:-XL,z:AP+6.6,dx:0,dz:1},E:{x:AP+5.6,z:-XL,dx:1,dz:0},S:{x:tableSeat(4)+1.5,z:C3+.45,dx:.7071,dz:.7071},C:{x:AP+1.2,z:AP+1.2,dx:.7071,dz:.7071}};
function offScreen(x,z){const q=P3(x,z,0),m=.9*k;return q[0]<-m||q[0]>W+m||q[1]-2*kh>H||q[1]<-m;}
function gateFar(g){let d=0;while(d<70&&!offScreen(g.x+g.dx*d,g.z+g.dz*d))d+=.5;return[g.x+g.dx*(d+.7),g.z+g.dz*(d+.7),0];}
const gateOut=n=>[[GATE[n].x,GATE[n].z,0],gateFar(GATE[n])],gateIn=n=>gateOut(n).reverse();
// Keep walking until out of sight, even if the window has grown since setting off.
function leaveScreen(p,n,done){const f=gateFar(GATE[n]);if(offScreen(p.x,p.z)||hyp(f[0]-p.x,f[1]-p.z)<.2)return done();go(p,[f],0,()=>leaveScreen(p,n,done));}
// A judge gets out between two chairs and walks round behind them.
const seatWay=i=>{const x=tableSeat(i);return[[x,SEATZ-.2,0],[x+.45,SEATZ-.15,0],[x+.45,C3,0],[tableSeat(4)+1.05,C3,0]];};
function judgeLeaves(j,why){
  // One judge on the move at a time: there is only room for one behind the chairs.
  if(!j.here||judges.some(o=>o.moving)||j.p.arm==='sip')return false;j.here=false;j.moving=true;const p=j.p;
  run(p,[()=>{p.arm='side';p.nod=0;},[()=>[...seatWay(j.i),...gateOut('S')],rr(1,1.3)],()=>leaveScreen(p,'S',()=>{j.moving=false;j.gone=true;p.away=true;})]);
  log(pick(why||['A judge gets up from the table and wanders off','One of the judges leaves the table to stretch','A judge slips away for a coffee']));return true;
}
function judgeComes(j){
  if(j.here||!j.gone||judges.some(o=>o.moving))return false;j.moving=true;j.gone=false;const p=j.p,g=gateIn('S'),coffee=!j.cup&&chance(.5);
  Object.assign(p,{x:g[0][0],z:g[0][1],h:0,vx:0,vz:0,fp:null,C:null,pts:null,away:false,arm:coffee?'carry':'side',face:-PI*.75});
  if(coffee)j.cup=mkProp('cup',{hold:p,at:[tableSeat(j.i)+.3,TZ-.02,.75]});
  run(p,[[()=>[g[1],...seatWay(j.i).reverse()],rr(1,1.3)],()=>{p.want=-PI/2;},.4,()=>{p.sit=.45;p.arm='table';j.moving=false;j.here=true;if(j.cup)j.cup.hold=null;}]);
  log(coffee?'A judge comes back with a coffee and sits down':'A judge takes a seat at the table');return true;
}
function bell(n){keeper.ring=.3+.35*n;keeper.arm='bell';bellFx.t=1;bellFx.n=n;}
const bellFx={t:0,n:1};

/* ---------- the night's bouts ---------- */
const bout={no:0,phase:'start',T:0,round:0,rounds:4,brk:15,clock:60,clinch:null,cnt:null,cards:[],lost:null,won:null,step:0,
  down(o){
    const w=other(o);
    if(this.cnt){this.cnt.both=true;return;}
    // The one still standing goes to the neutral corner that is further away.
    const far=(o.x+o.z)>0?-1:1,n=far*(RS-.5);
    this.cnt={o,n:0,b:0,wait:o.dn.kind==='stumble'?1.6:1.25,nx:n,nz:n,gone:false};this.clinch=null;
    ref.mode='count';
  }};
function pathAround(b,x,z,o){
  // Walk round whoever is lying there, not over them.
  const dx=x-b.x,dz=z-b.z,l=hyp(dx,dz)||1,u=clamp(((o.x-b.x)*dx+(o.z-b.z)*dz)/(l*l),0,1),px=b.x+dx*u,pz=b.z+dz*u,d=hyp(px-o.x,pz-o.z);
  if(d>1||u<=0||u>=1)return[[x,z,PH]];
  const s=((px-o.x)*-dz+(pz-o.z)*dx)>0?1:-1;return[[clamp(o.x-dz/l*s*1.15,-RS+.4,RS-.4),clamp(o.z+dx/l*s*1.15,-RS+.4,RS-.4),PH],[x,z,PH]];
}
function newBout(){
  const D=DEBUG&&QS.has('class')?DIVISIONS[clamp(+QS.get('class')||0,0,16)]:pick(DIVISIONS);
  bout.no++;stats.bouts++;bout.div=D;bout.round=0;bout.rounds=DEBUG&&+QS.get('rounds')||wpick([[3,1.4],[4,2],[5,1],[6,1.2],[8,.5]]);bout.brk=DEBUG&&+QS.get('break')||(chance(.72)?15:5);bout.cards=[];bout.lost=bout.won=null;bout.cnt=null;bout.clinch=null;
  for(let i=props.length-1;i>=0;i--)if(props[i].kind==='robe')props.splice(i,1);
  for(let s=0;s<2;s++){
    const b=boxers[s]=mkBoxer(s,D);dressCorner(s,b);
    if(b.robe)b.robeP=mkProp('robe',{worn:true,col:b.look.robeCol,trim:b.look.trim});
    walkOn(s,s?rr(2.8,4.4):rr(.2,.9));
  }
  // The referee comes out once, ahead of the blue corner, and stays in the ring all night.
  if(ref.away){const q=doorSpot(1,0);Object.assign(ref,{x:q[0],z:q[1],h:0,face:outAng(1),fp:null,C:null,pts:null,away:false,mode:'enter'});run(ref,[[()=>[...wayOn(1),...wayIn(ref,1,UC)],1.45],[()=>[[.3,-.5,PH]],1.3],()=>{ref.mode='centre';ref.sign='behind';}]);}
  else{ref.mode='centre';ref.sign='behind';}
  for(const j of judges)j.card=[];
  setPhase('walkon');scoreDirty=true;
  log(`Bout ${bout.no}: ${D[0]}${D[1]?`, ${D[1]} lb`:', no limit'}. ${bout.rounds} rounds of one minute, ${bout.brk} seconds between`);
  setTimeoutSim(1.5,()=>log(describe(boxers[0])));setTimeoutSim(4,()=>log(describe(boxers[1])));
}
function setPhase(p){bout.phase=p;bout.T=0;bout.step=0;scoreDirty=true;}
function startRound(){
  bout.round++;stats.rounds++;bout.clock=60;bout.warned=false;bout.clinch=null;bout.cnt=null;bell(1);
  for(const b of boxers){b.act='box';b.sit=0;b.kneel=0;b.path=null;b.plan=null;b.planT=0;b.q=[];dropPunches(b);b.cool=rr(.6,1.4);b.stun=0;b.wait=0;b.roundDowns=0;b.unanswered=0;b.dn=null;b.want=null;b.dfn=null;b.see=null;b.liver=0;b.warm=false;b.crouch=0;b.spec=null;b.ls=b.south?1:-1;b.shiftT=0;b.spNext=null;b.force=null;b.spCool=t+rr(4,18);b.sid=(b.sid||0)+1;b.waitFor=null;b.seatAt=null;b.lean=0;b.arm='side';b.rd={thrown:0,clean:0,val:0,def:0,slips:0,kd:0};}
  ref.mode='follow';table.cardT=0;setPhase('round');
  log(`Round ${bout.round}${bout.round===bout.rounds?', the last':''}`);
}
function scoreRound(){
  const[a,b]=boxers.map(x=>x.rd);
  for(const j of judges){
    if(!j.here){j.missed++;continue;}
    const edge=(a.val-b.val)+(a.clean-b.clean)*.16+(a.def-b.def)*.07+(a.thrown-b.thrown)*.025+gauss()*1.3;
    let r=Math.abs(edge)<.1&&!a.kd&&!b.kd?[10,10]:edge>0?[10,9]:[9,10];
    if(a.kd>b.kd)r=[10-a.kd-(edge>0?0:0),10];else if(b.kd>a.kd)r=[10,10-b.kd];
    r=r.map(v=>Math.max(7,v));if(a.kd>b.kd&&edge<0||b.kd>a.kd&&edge>0){const i=a.kd>b.kd?0:1;r[i]=Math.max(7,r[i]-1);}
    j.card.push(r);
  }
  const sum=judges.reduce((s,j)=>{for(const r of j.card)s+=r[0]-r[1];return s;},0);boxers[0].behind=sum<-2;boxers[1].behind=sum>2;
}
function stopFight(lost,how,text){
  const won=other(lost);bout.lost=lost;bout.won=won;bout.how=how;stats.stops++;stats.ways[how]=(stats.ways[how]||0)+1;
  if(text)log(text);
  bell(3);ref.mode='stop';ref.waveT=t+2.6;bout.cnt=null;bout.clinch=null;heat(1.4,won.side);
  for(const b of boxers){b.q=[];dropPunches(b);b.dfn=null;b.see=null;if(b.act==='box'||b.act==='clinch'){b.act='stand';b.arm='side';b.path=null;}}
  won.act='stand';won.arm=pick(['cheer','raise2','fist']);won.path=null;setPhase('stopped');
}
function flow(dt){
  const B=bout,[a,b]=boxers;B.T+=dt;
  if(B.phase==='start'){newBout();return;}
  if(B.phase==='walkon'){
    for(const p of boxers)if(p.warm&&p.act==='ready')warmUp(p,dt);
    const set=a.warm&&b.warm&&ref.mode==='centre'&&!seconds.some(p=>locOf(p)===2||p.cx);
    if(set&&B.T>6||B.T>150){
      if(B.T>150){placeAll();stats.resets++;}
      setPhase('intro');
      if(!judges.some(j=>j.here)&&chance(.7))for(const j of judges)if(j.gone&&!j.moving){judgeComes(j);break;}
      for(const p of boxers){p.warm=false;dropPunches(p);p.act='walk';p.arm='side';const q=M(p.side,-.36,.36);run(p,[[[[q[0],q[1],PH]],1.1],()=>{p.want=inAng(p.side);}]);}
      ref.mode='centre';ref.sign='point';log('The referee calls them to the centre');
    }
  }else if(B.phase==='intro'){
    const ready=!a.path&&!b.path;
    if(B.step===0&&(ready&&B.T>1||B.T>8)){B.step=1;B.T=0;ref.sign='part';}
    else if(B.step===1&&B.T>2.4){B.step=2;B.T=0;for(const p of boxers)p.arm='touch';log(pick(['They touch gloves','A nod, and they touch gloves','Gloves touch']));ref.sign='behind';}
    else if(B.step===2&&B.T>1){B.step=3;B.T=0;for(const p of boxers){const c=M(p.side,-RS+.8,RS-.8);p.arm='side';p.act='walk';run(p,[[[[c[0],c[1],PH]],1.4],()=>{p.act='ready';p.want=inAng(p.side);}]);}}
    else if(B.step===3&&(a.act==='ready'&&b.act==='ready'&&B.T>1.6||B.T>9)){startRound();}
  }else if(B.phase==='round')roundTick(dt);
  else if(B.phase==='break')breakTick(dt);
  else if(B.phase==='cards'){if(B.T>3){decide();toVerdict();}}
  else if(B.phase==='both'){if(!boxers.some(q=>q.act!=='stand'||q.blend)&&B.T>3||B.T>22)toVerdict();}
  else if(B.phase==='stopped'){
    const l=B.lost,w=B.won;
    if(B.step===0&&B.T>2.2){B.step=1;
      if(l.act==='fall'||l.act==='down'){tendTo(l);setTimeoutSim(rr(7.5,10.5),()=>{if(l.dn){l.dn.go=true;l.dn.hurt=Math.min(l.dn.hurt,.8);}});}
      w.act='stand';
    }
    if(B.step===1&&B.T>2.6&&(l.act==='stand'||l.act==='walk'||l.act==='box')&&!l.blend){B.step=2;B.T=0;
      if(doctor.out){log(pick([`${l.name} is up and talking to the doctor`,`${l.name} is back on two feet, and the crowd claps`,`The doctor is happy with ${l.name}`]));heat(.35,l.side);tendDone(l);}
    }
    if(B.step===2&&B.T>2.2||B.T>45)toVerdict();
  }else if(B.phase==='verdict'){
    if(B.step===0&&(!a.path&&!b.path&&B.T>2.2||B.T>9)){B.step=1;B.T=0;ref.sign='hold2';}
    else if(B.step===1&&B.T>1.8){B.step=2;B.T=0;announce();}
    else if(B.step===2&&B.T>3.6){
      setPhase('leaving');ref.mode='wait';if(doctor.out)tendDone(B.lost||a);
      for(let s=0;s<2;s++)walkOff(s,boxers[s]===B.won?1.3:.3);
    }
  }else if(B.phase==='leaving'){
    const all=a.away&&b.away&&seconds.every(p=>p.away);
    if(all||B.T>150){
      if(!all){stats.resets++;for(const p of[a,b,...seconds])p.away=true;for(const st of stools)st.hidden=true;}
      setPhase('interval');B.wait=rr(6,14);if(stains.length>6)mopIn();if(!judges.some(j=>!j.here)&&chance(.35))judgeLeaves(pick(judges));ref.mode='wait';turnover();
    }
  }else if(B.phase==='interval'){
    if(B.T>B.wait&&!mopper.busy||B.T>120)newBout();
  }
}
function nearBody(o,r,sd){const q=o.pts[12],A=Math.atan2(-q[1]-.3,-q[0]-.3)+(sd||0)*1.25;return[clamp(q[0]+cos(A)*r,-RS+.35,RS-.35),clamp(q[1]+sin(A)*r,-RS+.35,RS-.35),PH];}

function warmUp(p,dt){
  // Shadow boxing in the corner while the other one walks in.
  p.warmT=(p.warmT||rr(.4,1.5))-dt;
  for(let i=0;i<2;i++){const pu=p.pu[i];if(pu){pu.t+=dt;if(!pu.aim){const r=.95,A=p.face;pu.aim=[p.x+cos(A)*r,p.z+sin(A)*r,PH+p.hgt*(pu.s.zone==='head'?.84:.62)];}if(pu.t>pu.tw+pu.ts+pu.tr+.03)p.pu[i]=null;}}
  if(p.warmT<=0){if(!p.wq||!p.wq.length)p.wq=chance(.5)?pick(COMBOS).q.slice():[];const k=p.wq.shift();p.warmT=p.wq.length?rr(.22,.34):rr(.8,2.6);if(k){const s=PUNCH[k],i=s.hand?1-leadI(p):leadI(p);if(!p.pu[i]){p.pu[i]=p.last={k,s,i,t:0,tw:s.tw*1.1,ts:s.ts*1.1,tr:s.tr,err:[0,0,0],lead:0,hit:true,elbow:0};}}}
}
// A last resort if a walk-on ever fails to finish: everyone to their places.
function placeAll(){for(const p of boxers){const c=M(p.side,-RS+.75,RS-.75);Object.assign(p,{x:c[0],z:c[1],h:PH,path:null,cx:null,pend:null,fp:null,robe:false,act:'ready',warm:true,face:inAng(p.side),duck:0,j:0,air:0});p.sid=(p.sid||0)+1;p.waitFor=null;if(p.robeP)p.robeP.hidden=true;}
  for(const p of seconds)if(locOf(p)>0||p.cx){p.cx=null;p.pend=null;p.duck=0;p.h=0;p.x=p.home[0];p.z=p.home[1];p.fp=null;run(p,[]);p.tick=null;}
  if(ref.mode!=='centre'){ref.sid=(ref.sid||0)+1;ref.path=null;ref.cx=null;ref.duck=0;ref.x=ref.z=-.5;ref.h=PH;ref.fp=null;ref.away=false;ref.mode='centre';}}
function roundTick(dt){
  const B=bout,[a,b]=boxers;
  if(B.clock>0){B.clock-=dt;
    if(B.clock<=10&&!B.warned){B.warned=true;keeper.arm='clap';keeper.beat=14;setTimeoutSim(.7,()=>{if(keeper.arm==='clap')keeper.arm='table';});}
  }
  const c=B.cnt;
  if(c){
    const o=c.o,w=other(o);
    if(!c.gone&&o.act!=='box'){c.gone=true;c.nx=c.nz=(o.x+o.z>0?-1:1)*(RS-.5);if(!w.dn){w.act='walk';w.arm='side';w.q=[];dropPunches(w);w.sit=0;go(w,pathAround(w,c.nx,c.nz,o),1.7,()=>{if(w.act==='walk'){w.act='stand';w.want=c.nx>0?-PI*.75:PI*.25;w.arm=chance(.4)?'raise2':'side';}});}}
    if(c.wait>0){c.wait-=dt;if(c.wait<=0){c.n=1;c.b=0;}}
    else if(!c.done){
      c.b+=dt;
      if(c.b>=1){c.b=0;c.n++;c.shown=true;
        // Both down: the count runs for both, and it ends when both are up.
        for(const q of boxers)if(q.dn&&!q.dn.go&&c.n>=q.dn.up-2&&q.dn.up<20)q.dn.go=true;
        const still=boxers.filter(q=>q.dn&&q.act!=='stand');
        if(c.n>=10&&still.length){
          if(still.length===2){B.draw='technical draw';B.lost=null;B.won=null;bell(3);log('Ten. Both of them are still down. A technical draw');for(const q of still){q.dn.go=true;q.dn.hurt=.6;}ref.mode='stop';ref.waveT=t+2.6;B.cnt=null;setPhase('both');return;}
          return stopFight(still[0],'KO',`Ten. ${still[0].name} is counted out`);
        }
        // A referee who has seen enough doesn't finish the count.
        if(c.n===4&&o.dn.up>20&&o.dn.hurt>1&&chance(.45))return stopFight(o,'KO',`The referee stops counting and waves it off. ${o.name} is out`);
        if(c.n>=8&&!still.length){
          c.done=true;c.chk=0;ref.mode='check';const z=o.dn.hurt;
          c.verdict=o.roundDowns>=3||z>.62&&chance(.45)||z>.4&&chance(.12)?'stop':'on';
          if(z>.45&&chance(.5))log(`The referee asks ${o.name} to walk a few steps and looks at the legs`);
        }
      }
    }else{
      c.chk+=dt;faceTo(o,angTo(o,ref.x,ref.z),dt,5);o.arm='touch';
      if(c.chk>1.9){
        if(c.verdict==='stop')return stopFight(o,'TKO',o.roundDowns>=3?`Three knockdowns in the round. The referee has seen enough of ${o.name} getting hurt`:`${o.name} beats the count, but the referee doesn't like the legs and stops it`);
        B.cnt=null;ref.mode='follow';log(pick([`${o.name} beats the count. Box on`,`Up at eight, gloves wiped, and on they go`,`The referee waves them back in`]));
        for(const q of boxers){q.act='box';q.path=null;q.dn=null;q.plan=null;q.planT=0;q.cool=rr(.5,1);q.unanswered=0;q.arm='side';}
        o.stun=.35*z01(c.o);o.fatigue=Math.max(o.fatigue-.06,0);if(B.clock<=0)endRound();
      }
    }
    return;
  }
  const cl=B.clinch;
  if(cl){cl.t+=dt;
    if(!cl.brk&&cl.t>cl.dur&&hyp(ref.x-(a.x+b.x)/2,ref.z-(a.z+b.z)/2)<1.35||cl.t>6&&!cl.brk){cl.brk=.001;}
    if(cl.brk){cl.brk+=dt;if(cl.brk>.95){B.clinch=null;for(const q of boxers){q.act='box';q.cool=rr(.3,.8);q.planT=0;}}}
  }
  // A one-sided beating is stopped before the fall.
  for(const q of boxers)if(q.act==='box'&&!q.dn&&q.stun>.45&&q.unanswered>=5.5&&!q.stumble){const w=other(q);return stopFight(q,'TKO',`${w.name} has ${q.name} covering up and not punching back. The referee steps in between them`);}
  for(const q of boxers)if(q.slipped&&q.act==='stand'&&!q.blend){q.slipped=false;for(const p of boxers){p.act='box';p.dn=null;p.cool=rr(.4,.9);p.planT=0;}ref.mode='follow';}
  // Now and then somebody's foot goes from under them on a wet patch, and the referee waves it off.
  if(B.clock<50&&B.clock>6&&chance(dt/420)){const q=pick(boxers);if(q.act==='box'&&q.stun<.1&&!B.clinch)slipUp(q);}
  if(B.clock<=0&&!boxers.some(q=>q.dn||q.act==='fall'||q.slipped))endRound();
}
const z01=o=>clamp(o.dn?o.dn.hurt:.4,0,1);
function slipUp(q){
  const w=other(q);q.dn={kind:'seat',hurt:0,t:0,phase:'fall',up:2,turn:0,slip:true};q.q=[];dropPunches(q);q.act='fall';q.slipped=true;q.guardUp=false;
  startRag(q,'seat',q.face+PI+gauss()*.6,rr(.7,1.1),gauss());q.rag.catch=true;ref.mode='nodown';log(`${q.name} slips on a wet patch. The referee waves it off, no knockdown`);
  w.act='stand';w.arm='side';w.path=null;setTimeoutSim(1.6,()=>{if(q.dn)q.dn.go=true;ref.mode='follow';});
}
function endRound(){
  const B=bout;bell(1);B.clinch=null;scoreRound();
  for(const b of boxers){b.q=[];dropPunches(b);b.dfn=null;b.see=null;b.stumble=0;b.liver=0;b.fold=0;b.dash=b.swing=null;b.ring=0;b.spec=null;b.shiftT=0;b.ls=b.south?1:-1;}
  if(B.round>=B.rounds){log(`The final bell. ${B.rounds} rounds done`);heat(.8,-1);ref.mode='centre';ref.sign='behind';for(const b of boxers){const hug=chance(.6);b.act='walk';const q=M(b.side,-.3,.3);run(b,[[[[q[0],q[1],PH]],1],()=>{b.want=inAng(b.side);b.arm=hug?'touch':'side';}]);}setPhase('cards');return;}
  setPhase('break');ref.mode='wait';table.card=B.round+1;
  for(let s=0;s<2;s++)cornerBreak(s);
  const hurtB=boxers.find(b=>Math.max(...b.inj.cut)>.95);B.doc=hurtB&&B.brk>=10&&chance(.5)?hurtB:null;
}
function breakTick(dt){
  const B=bout,full=B.brk>=10;
  for(const b of boxers)b.fatigue=Math.max(0,b.fatigue-dt*.0165*b.stam*(full?1:.9)),b.stun=0;
  if(B.step===0&&B.T>Math.min(4.5,B.brk*.4)){B.step=1;table.cardT=1;
    for(const b of boxers){const I=b.inj,c=Math.max(...I.cut),had=c>.3||I.nose>.3||Math.max(...I.swell)>.5;
      if(full){for(let e=0;e<2;e++){I.cut[e]*=rr(.25,.8);I.swell[e]*=.9;}I.nose*=rr(0,.5);I.lip*=.4;
        if(had&&chance(.6))log(c>.3?`The cutman works on the cut over ${b.name}'s eye`:I.swell[0]>.45||I.swell[1]>.45?`Cold steel on the swelling under ${b.name}'s eye`:`A swab for ${b.name}'s nose`);
        // A corner that has seen enough keeps its boxer on the stool.
        if(b.dmg>30*b.tough&&b.behind&&chance(.25)&&!B.retire)B.retire=b;
      }}
  }
  // Seconds out. The stool leaves with them, so the boxer is on their feet first.
  if(B.step===1&&B.T>(full?B.brk-5.6:B.brk-2.2)){B.step=2;
    for(let s=0;s<2;s++)cornerOut(s);
    if(full&&B.doc&&Math.max(...B.doc.inj.cut)>.6){const l=B.doc;B.doc=null;return stopFight(l,'TKO',`The doctor looks at ${l.name}'s cut and shakes a head. It's over`);}
    if(full&&B.retire){const l=B.retire;B.retire=null;return stopFight(l,'RTD',`${l.name}'s corner has seen enough and pulls the boxer out`);}
  }
  if(B.step===2&&B.T>B.brk-1.5){B.step=3;for(const b of boxers){b.sit=0;b.lean=0;b.seatAt=null;b.act='ready';b.arm='side';b.want=inAng(b.side);}ref.mode='centre';ref.sign='behind';}
  if(B.T>=B.brk){table.card=0;startRound();}
}
function toVerdict(){
  setPhase('verdict');ref.mode='mid';ref.sign='side';
  for(const p of boxers){const q=M(p.side,-.62,.62);p.act='walk';p.arm='side';p.sit=0;p.seatAt=null;p.kneel=0;p.dn=null;p.stumble=0;run(p,[[[[q[0],q[1],PH]],1.2],()=>{p.act='stand';p.want=PI/4;}]);}
}
function announce(){
  const B=bout,[a,b]=boxers;
  if(B.won){ref.sign=B.won.side?'raiseL':'raiseR';B.won.arm='raise2';B.lost.arm=chance(.5)?'clap':'side';heat(1,B.won.side);
    const stop={KO:'knockout',TKO:'technical knockout',RTD:'corner retirement'}[B.how];
    log(`${B.won.full} wins by ${stop?`${stop} in round ${B.round}`:B.how}`);
  }
  else if(B.draw){ref.sign='raise2';a.arm=b.arm='raise2';log('Nobody wins. '+cap(B.draw));B.draw=null;}
  scoreDirty=true;
}
// The judges' cards, once the last bell has gone.
function decide(){
  const B=bout,cards=judges.filter(j=>j.card.length>=B.rounds*.6).map(j=>j.card.reduce((s,r)=>[s[0]+r[0],s[1]+r[1]],[0,0]));
  let way;
  if(!cards.length){const[a,b]=boxers,v=q=>q.tot.landed+q.tot.power-8*q.downs;const d=v(a)-v(b);cards.push(Math.abs(d)<2?[0,0]:d>0?[1,0]:[0,1]);way='points on the referee\'s card, with no judges at the table';}
  const w=[0,0];for(const c of cards){if(c[0]>c[1])w[0]++;else if(c[1]>c[0])w[1]++;}
  const n=cards.length,dr=n-w[0]-w[1];
  if(w[0]===w[1]){B.draw=dr===n?'unanimous draw':w[0]?'split draw':'majority draw';B.won=B.lost=null;stats.ways.draw=(stats.ways.draw||0)+1;}
  else{const s=w[0]>w[1]?0:1;B.won=boxers[s];B.lost=boxers[1-s];B.how=way||(w[s]===n?(n>1?'unanimous decision':'decision'):w[1-s]?'split decision':'majority decision');stats.ways.points=(stats.ways.points||0)+1;B.how+=way?'':', '+cards.map(c=>`${c[s]}-${c[1-s]}`).join(', ');}
}

/* ---------- the crowd ----------
   Folding chairs in pairs on all four sides, with gaps between the pairs and an aisle between the two rows, and a few
   places to stand. Nobody has to climb over anybody: a back-row seat is reached from the aisle in front of it, and a
   front-row seat through the gap beside it. One party at a time moves on each side of the lot, so people never meet
   head on in an aisle. Everyone has a favourite, or none, and makes up their own mind when something happens. */
const S4=(s,r,v)=>s===0?[-r,v]:s===1?[v,-r]:s===2?[r,v]:[v,r],SFACE=[0,PI/2,PI,-PI/2];
// How far out the two rows are on each side. The table pushes one side back, and the blue corner's steps another.
const ROWS=[[AP+1.3,AP+2.75],[AP+1.3,AP+2.75],[AP+2.2,AP+3.65],[AP+3.3,AP+4.75]];
const spots=[],PC=Math.max(2,AP-1.25);
for(let s=0;s<4;s++)for(let row=0;row<2;row++)for(const c of[-PC,0,PC]){
  if(s===2&&c<0)continue;       // the way to the blue corner's steps
  for(const e of[-.4,.4]){const r=ROWS[s][row],v=c+e,q=S4(s,r,v);spots.push({s,row,r,v,c,e,x:q[0],z:q[1],a:SFACE[s]+rr(-.05,.05),who:null,grp:s%3?'E':'W'});}
}
for(const v of[-2.4,-.8,.8,2.4])spots.push({stand:true,x:v,z:AP+5.75,grp:'W'});
for(const v of[-.6,1,2.6])spots.push({stand:true,x:AP+4.65,z:v,grp:'E'});
spots.push({stand:true,corner:true,x:-(AP+1.15),z:-(AP+.75),grp:'W'},{stand:true,corner:true,x:-(AP+.75),z:-(AP+1.45),grp:'E'});
for(const q of spots)if(q.stand){q.x+=rr(-.08,.08);q.z+=rr(-.08,.08);q.a=Math.atan2(-q.z,-q.x)+rr(-.15,.15);q.who=null;q.row=2;q.s=q.x+q.z>0?2:0;}
const crowd=[];
const mood={e:.1,side:-1,chant:0};
function dimLook(L,f){for(const k of['skin','hair','topCol','botCol','shoes','hatCol','trim'])if(L[k])L[k]=blend(shade(L[k],-f),'#1a1430',f*.35);return L;}
// The way from a side's gate to a place. Worked out for the west side of the lot, and mirrored for the east.
function seatRoute(q){
  const E=q.grp==='E',w=[],m=E?[q.z,q.x]:[q.x,q.z];
  if(q.corner)w.push([-XL,-(AP+.6)],m);
  else if(q.stand)w.push([-XL,m[1]+.7],[m[0],m[1]+.7],m);
  else{
    const s=E?(q.s===1?0:3):q.s,L=ROWS[q.s][0]+.575,vg=q.c+Math.sign(q.e)*(q.c*q.e>0?1.05:PC/2),P=(r,v)=>s===0?[-r,v]:[v,r];
    if(s===3)w.push([-XL,L]);
    if(q.row)w.push(P(L,q.v),P(q.r-.34,q.v));else w.push(P(L,vg),P(q.r-.45,vg),P(q.r-.36,q.v));
  }
  return w.map(a=>E?[a[1],a[0],0]:[a[0],a[1],0]);
}
const routeLen=w=>w.reduce((n,a,i)=>i?n+hyp(a[0]-w[i-1][0],a[1]-w[i-1][1]):0,0);
function mkFan(q){
  // Some hold a cup or a phone, and keep hold of it whatever else they do.
  const item=wpick([[null,6],['cup',1],['phone',1.2]]);
  const p=mkPerson({look:dimLook(mkLook(),q.stand?.3:.2+.06*q.row+(q.s>1?.06:0)),seat:q,fav:wpick([[-1,1.2],[0,1],[1,1]]),until:0,loud:rr(.2,1),fan:true,item,pace:rr(1,1.3),
    rest:item==='cup'?'sip':item==='phone'?'phone':q.stand?wpick([['fold',2],['pockets',2],['side',1]]):wpick([['side',4],['fold',1.4]]),lod:1});
  q.who=p;crowd.push(p);return p;
}
function settle(p){const q=p.seat;p.x=q.x;p.z=q.z;p.h=0;p.sit=q.stand?0:.45;p.face=q.a;p.arm=p.rest;p.lean=rr(-.3,.5);p.vx=p.vz=0;p.home=true;p.legs=[rr(-.06,.1),rr(-.06,.1)];}
const FILL=rr(.42,.8);
for(const q of spots)if(chance(FILL*(q.stand?.7:1)))settle(mkFan(q));
const tok={W:null,E:null};let burst=0;
function freeTok(g){tok[g]=null;if(burst>0){burst--;SCHED.arrive.next=Math.min(SCHED.arrive.next,t+rr(1.5,4));}}
function arrive(n){
  const gs=['W','E'].filter(g=>!tok[g]);if(!gs.length)return false;
  const grp=pick(gs),free=spots.filter(q=>!q.who&&q.grp===grp);if(!free.length)return false;
  const q=pick(free),qs=[q];
  if(n>1&&!q.stand){const o=free.find(o=>o!==q&&!o.stand&&o.s===q.s&&o.row===q.row&&o.c===q.c);if(o)qs.push(o);}
  const ws=qs.map(seatRoute);
  // Whoever is going further goes first.
  if(qs.length>1&&routeLen(ws[0])<routeLen(ws[1])){qs.reverse();ws.reverse();}
  const g=GATE[grp],far=gateFar(g),party={left:qs.length,t0:t},v=rr(1,1.3);tok[grp]=party;
  qs.forEach((o,i)=>{
    const p=mkFan(o);Object.assign(p,{home:false,x:far[0]+g.dx*i*.95,z:far[1]+g.dz*i*.95,face:Math.atan2(-g.dz,-g.dx),arm:p.item?p.rest:'side'});
    run(p,[[[[g.x,g.z,0],...ws[i]],v],()=>{p.want=o.a;},.45,()=>{p.home=true;p.arm=p.rest;p.lean=rr(-.3,.5);p.legs=[rr(-.06,.1),rr(-.06,.1)];p.until=t+rr(1,4);if(!--party.left)freeTok(grp);}]);
  });
  return true;
}
function depart(p){
  const q=p.seat,grp=q.grp;if(!p.home||p.tall||p.leaving||tok[grp])return false;
  tok[grp]={left:1,t0:t};p.leaving=true;p.until=1e9;p.arm=p.item?p.rest:'side';p.lean=0;p.chat=0;
  // Up out of the chair first, then back the way they came.
  run(p,[.9,()=>{p.home=false;p.turn=0;p.nod=0;},[()=>[...seatRoute(q).reverse(),...gateOut(grp)],p.pace],()=>leaveScreen(p,grp,()=>{p.gone=true;q.who=null;freeTok(grp);})]);
  return true;
}
function turnover(){burst=ri(1,4);SCHED.arrive.next=t+rr(1,5);if(chance(.6))SCHED.leave.next=t+rr(2,9);}
function heat(a,side){mood.e=Math.min(1.6,mood.e+a*.55);mood.side=side;if(a>.3)for(const p of crowd)if(p.home&&!p.leaving&&chance(clamp(a*.5,0,.75)*p.loud))cheerFor(p,side,a);}
function cheerFor(p,side,a){
  const mine=side<0||p.fav<0||p.fav===side;p.until=t+rr(.9,2.6)*(1+a*.6);
  p.arm=mine?wpick([['clap',p.item?.3:2.4],['fist',1.4],['cheer',.5+a]]):wpick([['mouth',1],['ohno',.7+a],['fold',p.item?0:1]]);p.beat=rr(8,12);
  p.tall=!p.seat.stand&&chance(.15+.4*a);p.lean=.4;
}
function gasp(){for(const p of crowd)if(p.home&&!p.leaving&&chance(.8))setTimeoutSim(rr(.05,.55),()=>{if(p.home&&!p.leaving)cheerFor(p,mood.side,1.2);});}
function tickFan(p,dt){
  if(!p.home){tickPerson(p,dt);return;}
  const q=p.seat;
  if(t>p.until){
    const e=mood.e;p.tall=false;p.until=t+expo(5.5)+1;p.nod=0;p.chat=0;
    const k=mood.chant>t&&!p.item&&chance(.8)?'chant':wpick([['rest',5],['lean',1.6+e*2],['clap',p.item?0:.15+e*1.2],['fist',e*.5],['chat',e>.5?.3:1.4],['point',p.item?0:.18],['up',e*.35]]);
    p.arm=p.rest;p.lean=rr(-.35,.3);
    if(k==='chant'){p.arm='clap';p.beat=PI*2;p.until=Math.max(t+1,mood.chant);}
    else if(k==='lean'){p.lean=rr(.5,1);if(!p.item)p.arm='side';}else if(k==='clap'){p.arm='clap';p.beat=rr(8,11);p.until=t+rr(1,3);}else if(k==='fist'){p.arm='fist';p.until=t+rr(.8,2);}
    else if(k==='chat'){p.chat=chance(.5)?1:-1;p.until=t+rr(1.5,5);}else if(k==='point'){p.arm='point';p.until=t+rr(1,2);}else if(k==='up'){p.tall=true;p.until=t+rr(2,5);}
  }
  const up=p.tall||p.leaving,sit=q.stand||up?0:.45;
  if(sit!==p.sit){p.sit=sit;p.fp=null;}stanceChange(p);
  // Standing up is a step forward, clear of the chair, and sitting down a step back onto it.
  const fw=q.stand?0:p.leaving?.34:p.tall?.16:0,a=1-Math.exp(-dt*5);p.x+=(q.x+cos(q.a)*fw-p.x)*a;p.z+=(q.z+sin(q.a)*fw-p.z)*a;p.vx=p.vz=0;
  faceTo(p,q.a,dt,4);
  const look=p.chat?p.chat*1.1:clamp(wrap(angTo(p,focus.x,focus.z)-p.face),-.9,.9);p.turn+=(look-p.turn)*(1-Math.exp(-dt*4));
  if(!p.sit)updateFeet(p,dt);personSpec(p,p.T,dt);easePose(p,dt);if(!p.fp)plant(p);buildPts(p);applyBlend(p,dt);
}
const focus={x:0,z:0};

/* ---------- small things around the ring, each on its own timer ----------
   Whatever comes and goes does it by a door or from beyond the edge of the screen. */
const E={cats:[],leaves:[],bats:[],planes:[],flashes:[],vendor:null};
const mopper=mkPerson({look:mkLook({top:'tee',topCol:'#4a5468',hat:'cap'}),away:true,busy:false,rank:3,has:'mop',arm:'mop'});
function mopIn(){
  const p=mopper,q=doorSpot(0,0);Object.assign(p,{busy:true,away:false,x:q[0],z:q[1],h:0,vx:0,vz:0,face:0,fp:null,C:null,pts:null,cx:null,pend:null});
  const st=[[()=>[...wayOn(0),...wayIn(p,0,UC2)],1.5]];
  for(let i=0;i<3;i++){const s=pick(stains),m=[clamp(s.x,-RS+.6,RS-.6),clamp(s.z,-RS+.6,RS-.6),PH];st.push([[m],1.2],()=>{p.mopping=true;},rr(1.2,2.2),()=>{p.mopping=false;});}
  st.push([()=>[...wayOut(p,0,UC2),...wayOff(0)],1.5],()=>{p.away=true;p.busy=false;});
  run(p,st);log('Someone climbs in with a mop and goes over the canvas');
}
const SCHED={
  neon:{m:34,f:9},light:{m:170,f:70},cat:{m:170,f:45},gust:{m:85,f:24},plane:{m:120,f:40},bats:{m:210,f:90},vendor:{m:150,f:40},flash:{m:9,f:3},
  arrive:{m:45,f:14},leave:{m:80,f:50},judge:{m:150,f:40},chant:{m:110,f:50},window:{m:16,f:6},steam:{m:26,f:5}
};
// Things in the air cross from one edge of the screen to the other, above everybody's heads.
const airStart=dir=>{const m=W/(2*k)+1.5,c=rr(1,15),u=dir*(m+rr(0,3));return{x:(c+u)/2,z:(c-u)/2,m};};
const SPAWN={
  neon(){const n=pick(NEON);n.until=t+rr(.4,2.4);n.mode=chance(.14)?'off':'buzz';if(n.mode==='off'){n.until=t+rr(5,20);log(`The ${n.text.toLowerCase()} sign goes dark`);}else if(chance(.2))log(`The ${n.text.toLowerCase()} sign buzzes and flickers`);},
  light(){const L=pick(LIGHTS);if(L.mode)return false;L.mode=chance(.75)?'flicker':'out';L.until=t+(L.mode==='out'?rr(3,7):rr(.5,1.6));log(L.mode==='out'?'One of the floodlights cuts out':'A floodlight flickers');},
  cat(){
    if(E.cats.length||mood.e>.8)return false;
    const coat=pick([['black','#1c1b27','#1c1b27'],['ginger','#c8742f','#e3a160'],['grey','#6c7084','#8d91a6'],['white','#c6c4ce','#eeeef4'],['tabby','#8a6a48','#a8875e']]);
    // In past the front corner, along the foot of the ring on one side of it, and back out the same way.
    const Rt=chance(.5),P=u=>Rt?[AP+.3,u]:[u,AP+.3],g=GATE.C,far=gateFar(g),us=[rr(AP-1.2,AP-.5),rr(.6,2),rr(-STAIR+.95,0)].filter(()=>chance(.75));
    if(!us.length)us.push(rr(0,2));
    const way=[[g.x,g.z],[AP+.34,AP+.34],...us.map(u=>[...P(u),1])];
    E.cats.push({x:far[0],z:far[1],path:[...way,...way.slice(0,-1).reverse().map(q=>[q[0],q[1]])],coat,T:0,state:'walk',spd:rr(.5,.9),ph:rr(0,9),face:0,dur:0});
    log(`A ${coat[0]} cat walks along the foot of the ring`);
  },
  gust(){const n=ri(3,10),v=rr(1.6,3),dir=chance(.5)?1:-1;for(let i=0;i<n;i++)E.leaves.push({...airStart(dir),h:rr(2.3,4.4),v:-dir*v*rr(.8,1.2),ph:rr(0,6),col:pick(['#8a6a34','#70402a','#c8c4b4','#5a5a3a']),paper:chance(.2)});log(v>2.4?'A gust carries litter over the ring':'A breeze carries a few leaves over the lot');},
  plane(){E.planes.push({x:-20,y:rr(.02,.12),v:rr(40,80),ph:0});},
  bats(){const dir=chance(.5)?1:-1;for(let i=ri(2,5);i>0;i--)E.bats.push({...airStart(dir),h:rr(3.8,5.6),v:-dir*rr(3.4,5.4),ph:rr(0,6),wob:rr(2,5)});log('Bats flit through the lights');},
  vendor(){
    const gs=['W','E'].filter(g=>!tok[g]);if(E.vendor||!gs.length||bout.phase==='leaving')return false;
    // Down the aisle between the rows on one side, stopping here and there, and back.
    const grp=pick(gs),Em=grp==='E',s=Em?2:3,L=ROWS[s][0]+.575,g=GATE[grp],far=gateFar(g),P=(a,b)=>Em?[b,a,0]:[a,b,0];
    const p=mkPerson({look:dimLook(mkLook({top:'shirt',topCol:'#c23a44',hat:'cap',hatCol:'#e8e0d0'}),.12),arm:'carry',has:'tray',rank:2,x:far[0],z:far[1],face:Math.atan2(-g.dz,-g.dx)});
    E.vendor=p;tok[grp]={left:1,t0:t};
    const vs=[-1.6,0,1.6].filter(()=>chance(.7));if(!vs.length)vs.push(0);
    const st=[[[[g.x,g.z,0],P(-XL,L)],1.05]];
    for(const v of vs)st.push([[P(v,L)],1],()=>{p.want=SFACE[s]+PI;},rr(1.4,3.2));
    st.push([()=>[P(-XL,L),...gateOut(grp)],1.1],()=>leaveScreen(p,grp,()=>{E.vendor=null;freeTok(grp);}));
    run(p,st);log(pick(['Someone comes round with cold drinks on a tray','A vendor works the back row with peanuts']));
  },
  flash(){const l=crowd.filter(p=>p.home&&p.item==='phone'&&p.arm==='phone');if(!l.length||bout.phase==='interval')return false;E.flashes.push({p:pick(l),t:0});},
  arrive(){if(!arrive(chance(.35)?2:1))return false;if(chance(.2))log('More people come in and find a seat');},
  leave(){const p=pick(crowd);if(!p||crowd.length<16||!depart(p))return false;if(chance(.3))log('Somebody gives up their place and heads off');},
  judge(){const ok=bout.phase==='interval'||bout.phase==='walkon'||bout.phase==='break'||chance(.25);if(!ok)return false;const gone=judges.filter(j=>j.gone&&!j.here&&!j.moving),here=judges.filter(j=>j.here&&!j.moving);if(gone.length&&chance(.6))return judgeComes(pick(gone));if(here.length>1||chance(.15))return here.length?judgeLeaves(pick(here)):false;return false;},
  chant(){if(bout.phase!=='round')return false;mood.chant=t+rr(4,9);for(const p of crowd)if(p.home&&chance(.6))p.until=Math.min(p.until,t+rr(0,.8));log(pick(['The crowd starts clapping in time','A slow clap builds around the ring','Half the crowd takes up a chant']));},
  window(){if(!WINDOWS.length)return false;const w=pick(WINDOWS);w.on=!w.on;w.fade=0;},
  steam(){steam.until=t+rr(4,12);}
};
for(const k in SCHED)SCHED[k].next=SCHED[k].f*rr(.5,1.5);
const steam={until:0,p:[]};
function runSched(){for(const k in SCHED){const s=SCHED[k];if(t<s.next)continue;if(SPAWN[k]()===false){s.next=t+rr(2,7);continue;}s.next=t+expo(s.m)+.4;}}
function updateAmbient(dt){
  mood.e=Math.max(bout.phase==='round'?.12:.04,mood.e*Math.exp(-dt*.28));
  for(const L of LIGHTS){if(L.mode==='flicker'){if(chance(.5))L.I=rr(.3,1);if(t>L.until){L.mode=null;L.I=1;}}else if(L.mode==='out'){L.I=t>L.until-.8?(chance(.5)?1:.15):.08;if(t>L.until){L.mode=null;L.I=1;log('The floodlight hums back on');}}else L.I=1;}
  for(const n of NEON){n.I=n.mode&&t<n.until?(n.mode==='off'?.04:(chance(.4)?rr(.2,1):n.I)):1;if(n.mode&&t>=n.until)n.mode=null;}
  for(const c of E.cats){
    c.T+=dt;const scared=mood.e>1.1;if(scared)c.spd=Math.min(2.6,c.spd+dt*3);
    if(c.state!=='walk'){if(c.T>c.dur||scared)c.state='walk';continue;}
    const g=c.path[0];
    if(!g){if(offScreen(c.x,c.z)){c.gone=true;continue;}c.path.push(gateFar(GATE.C));continue;}
    const dx=g[0]-c.x,dz=g[1]-c.z,d=hyp(dx,dz);
    if(d<.1){c.path.shift();if(g[2]&&!scared){c.state=pick(['sit','groom','sit']);c.dur=expo(5)+2;c.T=0;}continue;}
    c.x+=dx/d*c.spd*dt;c.z+=dz/d*c.spd*dt;c.face=Math.atan2(dz,dx);
  }
  E.cats=E.cats.filter(c=>!c.gone);
  for(const l of E.leaves){l.x+=l.v*.707*dt;l.z-=l.v*.707*dt;l.ph+=dt*6;l.h=clamp(l.h+sin(l.ph*.7)*.5*dt,2.2,4.8);}E.leaves=E.leaves.filter(l=>Math.abs(l.x-l.z)<l.m+4);
  for(const b of E.bats){b.x+=b.v*.707*dt;b.z-=b.v*.707*dt;b.h+=sin(t*b.wob)*.5*dt;b.ph+=dt*14;}E.bats=E.bats.filter(b=>Math.abs(b.x-b.z)<b.m+4);
  for(const p of E.planes){p.x+=p.v*dt*DPR;p.ph+=dt;}E.planes=E.planes.filter(p=>p.x<W+40);
  for(const f of E.flashes)f.t+=dt;E.flashes=E.flashes.filter(f=>f.t<.16);
  if(E.vendor)tickPerson(E.vendor,dt);
  if(!mopper.away){tickPerson(mopper,dt);if(mopper.mopping)for(const s of stains)if(hyp(s.x-mopper.x,s.z-mopper.z)<1.1)s.a-=dt*.7;}
  for(let i=stains.length-1;i>=0;i--)if(stains[i].a<=0)stains.splice(i,1);
  // Drops land on the canvas, or on the lot if they were knocked that far.
  for(const p of parts){p.x+=p.vx*dt;p.z+=p.vz*dt;p.h+=p.vh*dt;p.vh-=G*dt;if(p.h<(Math.abs(p.x)<AP&&Math.abs(p.z)<AP?PH:0)+.01){p.dead=true;if(p.kind==='blood'&&Math.abs(p.x)<RS&&Math.abs(p.z)<RS&&stains.length<220)stains.push({x:p.x,z:p.z,r:p.r*1.3,a:.7});}}
  for(let i=parts.length-1;i>=0;i--)if(parts[i].dead)parts.splice(i,1);
  for(const f of hits)f.t+=dt;for(let i=hits.length-1;i>=0;i--)if(hits[i].t>=hits[i].d)hits.splice(i,1);
  shake*=Math.exp(-dt*8);
  if(t<steam.until&&chance(dt*7))steam.p.push({x:0,y:0,a:0,s:rr(.7,1.2),d:rr(-.2,.3)});
  for(const p of steam.p){p.a+=dt/3.4;p.x+=p.d*dt;p.y+=.55*dt;}steam.p=steam.p.filter(p=>p.a<1);
  for(const r of ropes){const f=(r.want-r.a)*(r.want>r.a?900:260)-r.v*(r.want>r.a?40:9);r.v+=f*dt;r.a+=r.v*dt;r.a=clamp(r.a,-.12,.5);r.want=0;for(let i=0;i<4;i++){r.dv[i]+=((r.dyW[i]-r.dy[i])*340-r.dv[i]*17)*dt;r.dy[i]+=r.dv[i]*dt;r.dyW[i]=0;}}
  if(bellFx.t>0)bellFx.t-=dt*.9;
  if(keeper.ring>0){keeper.ring-=dt;if(keeper.ring<=0)keeper.arm='table';}
  table.cardT=Math.max(0,table.cardT-dt*.13);if(table.card&&table.cardT>0&&keeper.arm==='table')keeper.arm='card';if(keeper.arm==='card'&&!(table.cardT>0))keeper.arm='table';
  // A party that never finished would close its side of the lot for good.
  for(const g in tok)if(tok[g]&&t-tok[g].t0>200){tok[g]=null;stats.resets++;}
}

/* ---------- update ---------- */
let half=0;const dbg={};
// Nobody shares a spot. Whoever matters less to the show steps aside: the referee for anyone, the crowd for the corners.
function separate(){
  const n=movers.length;
  for(let i=0;i<n;i++){const a=movers[i];for(let j=i+1;j<n;j++){
    const b=movers[j];if(Math.abs(a.h-b.h)>.5)continue;
    const dx=b.x-a.x,dz=b.z-a.z,d=hyp(dx,dz);if(d>=.43||d<1e-4)continue;
    const fa=a.fixed||a.rail||a.cx,fb=b.fixed||b.rail||b.cx;if(fa&&fb)continue;
    const wa=fa?0:fb?1:a.rank<b.rank?.85:a.rank>b.rank?.15:.5,o=(.43-d)/d;a.x-=dx*o*wa;a.z-=dz*o*wa;b.x+=dx*o*(1-wa);b.z+=dz*o*(1-wa);
  }}
  // Nobody treads on a boxer who is down, and nobody on their feet in the ring leaves it except through the ropes.
  for(const a of movers){
    if(a.h<PH-.01||a.rail||a.cx)continue;
    if(!a.fixed)for(const b of boxers)if(b&&b.rag&&!b.away)for(const i of[13,12,0,1,2,3,4,5,10,11]){const q=b.rag.pos[i];if(q[2]>PH+.7)continue;const dx=a.x-q[0],dz=a.z-q[1],d=hyp(dx,dz),m=.24+JR[i];if(d<m&&d>1e-4){a.x+=dx/d*(m-d);a.z+=dz/d*(m-d);}}
    const m=RS-.24;a.x=clamp(a.x,-m,m);a.z=clamp(a.z,-m,m);
  }
}
function update(dt){
  t+=dt;
  for(let i=timers.length-1;i>=0;i--)if(timers[i].t<=t){const f=timers[i].f;timers.splice(i,1);f();}
  // Everybody on their feet, or sitting where somebody might walk, for everybody else to go round.
  movers.length=0;
  for(const p of[boxers[0],boxers[1],ref,...seconds,...officials,mopper,E.vendor])if(p&&!p.away&&p.pts&&!p.rag){p.fixed=!!(p.sit||p.kneel||p.box&&(p.act==='box'||p.act==='clinch'));movers.push(p);}
  for(const p of crowd)if(!p.home&&p.pts){p.fixed=false;movers.push(p);}
  runSched();flow(dt);
  const[a,b]=boxers;
  if(a&&b){
    // A hard punch holds the two of them where they are for a few frames.
    const bd=hitStop>0?dt*.12:dt;if(hitStop>0)hitStop-=dt;
    for(const p of boxers)if(!p.away)tickBoxer(p,bd);
    const up=p=>!p.away&&(p.act==='box'||p.act==='clinch');
    if(up(a)&&up(b)){const dx=b.x-a.x,dz=b.z-a.z,d=hyp(dx,dz),m=bout.clinch?.4:.5;if(d<m&&d>1e-4){const p=(m-d)/2;a.x-=dx/d*p;a.z-=dz/d*p;b.x+=dx/d*p;b.z+=dz/d*p;}}
    const ax=a.away?0:a.x,az=a.away?0:a.z,bx=b.away?0:b.x,bz=b.away?0:b.z,q=1-Math.exp(-dt*3);focus.x+=((ax+bx)/2-focus.x)*q;focus.z+=((az+bz)/2-focus.z)*q;
  }
  tickRef(dt);
  for(const p of seconds)if(!p.away)tickPerson(p,dt);
  for(const p of officials){
    if(p.away)continue;
    if(p.sit){p.turn+=(clamp(wrap(angTo(p,focus.x,focus.z)-p.face),-.7,.7)-p.turn)*.05;if(p.arm==='table'&&p.seatI>1&&bout.phase==='round'&&chance(dt*.25))p.arm='write',p.nod=.6;else if(p.arm==='write'&&chance(dt*.7))p.arm='table',p.nod=0;}else p.turn*=.9;
    tickPerson(p,dt);
  }
  // A judge with a coffee drinks it now and then, and puts it back down on the table.
  for(const j of judges)if(j.cup&&j.here){const p=j.p;if(p.arm==='table'&&chance(dt*.05))p.arm='sip';else if(p.arm==='sip'&&chance(dt*.22))p.arm='table';j.cup.hold=p.arm==='sip'?p:null;}
  // Those sitting down move every other step, which is plenty.
  half^=1;if(!dbg.nocrowd)crowd.forEach((p,i)=>{if(!p.home||p.leaving||!p.sit)tickFan(p,dt);else if((i&1)===half||!p.pts)tickFan(p,dt*2);});
  for(let i=crowd.length-1;i>=0;i--)if(crowd[i].gone)crowd.splice(i,1);
  updateAmbient(dt);
  separate();tickProps(dt);
}

/* ---------- projection ----------
   A true isometric view: k pixels to a metre along the ground axes, kh up, and kr across a limb, so a round head is round. */
let W=0,H=0,DPR=1,k=10,kh=10,kr=10,ox=0,oy=0,groundC=null,ringC=null,shadowS=null,ZOOM=null;
const sx=(x,z)=>ox+(x-z)*k,sy=(x,z,h)=>oy+(x+z)*k*.5-(h||0)*kh;
const pr=v=>[ox+(v[0]-v[1])*k,oy+(v[0]+v[1])*k*.5-v[2]*kh];
const P3=(x,z,h)=>[sx(x,z),sy(x,z,h)];
const toGround=(g,h)=>g.setTransform(k,k*.5,-k,k*.5,ox,oy-(h||0)*kh);
const toPlaneZ=(g,z)=>g.setTransform(k,k*.5,0,-kh,ox-z*k,oy+z*k*.5);       // units: x, height
const toPlaneX=(g,x)=>g.setTransform(-k,k*.5,0,-kh,ox+x*k,oy+x*k*.5);      // units: z, height
const reset=g=>g.setTransform(1,0,0,1,0,0);
const KH=1.16,CAM=norm([KH,KH,1]),SCR_R=norm([1,-1,0]),SCR_U=norm(cross(CAM,SCR_R).map(v=>-v));
if(SCR_U[2]<0)for(let i=0;i<3;i++)SCR_U[i]*=-1;
const near=v=>(v[0]+v[1])*KH+v[2];

/* Neon and windows on the two buildings. wall 0 is the one on the left, 1 the one on the right. */
// Short words go on the two signs low on the walls, where a small screen still shows them whole.
const SIGNS=[...shuffle([['GYM','#ff4a6a'],['BAR','#ff5ad0'],['HOTEL','#4ad8ff'],['RAMEN','#ff8a3a'],['VIDEO','#4affd8'],['CAFE','#7aff9a']]).slice(0,2),...shuffle([['NOODLES','#ffb43a'],['OPEN LATE','#7aff9a'],['BOXING','#ff5a3a'],['LAUNDRY','#6aa8ff'],['ARCADE','#b07aff'],['BILLIARDS','#ff5ad0']])];
const NEON=[{wall:0,u:rr(-1.9,-1.1),h:rr(2.1,2.5),s:.62},{wall:1,u:rr(-1.9,-1.1),h:rr(2.1,2.5),s:.62},{wall:rr(0,1)<.5?0:1,u:rr(2.2,3.2),h:rr(2.9,3.3),s:.56},{wall:ri(0,1),u:rr(-6,-4.8),h:rr(5.6,6.4),s:1.1}].map((n,i)=>({...n,text:SIGNS[i][0],col:SIGNS[i][1],I:1,mode:null,until:0,c:null}));
const WINDOWS=[];
for(let w=0;w<2;w++)for(let f=0;f<3;f++)for(let u=-6.6;u<9;u+=1.75){if(chance(.12))continue;WINDOWS.push({w,u:u+rr(-.05,.05),h:4.5+f*2.5,on:chance(.3),col:pick(['#ffcf7a','#ffbf66','#ffe3a6','#cfe2ff','#ff9ad0','#9ae0d8']),blind:rr(0,.8),who:chance(.2)});}

function build(){
  DPR=LOWQ?1:Math.min(2,devicePixelRatio||1);
  W=Math.max(320,Math.round(innerWidth*DPR));H=Math.max(240,Math.round(innerHeight*DPR));
  cv.width=W;cv.height=H;
  // The ring, the first rows of chairs and the table. On a tall narrow screen the ring fills the width.
  const top=RS+(PH+1.9)*KH*.96,bot=AP+1.75;
  k=Math.min(W/(4*AP+1.1),H/(top+bot));kh=k*KH;kr=k*1.36;
  ox=W/2;oy=H*.5+(top-bot)/2*k+Math.max(0,H-(top+bot)*k)*.06;
  if(ZOOM){const[x,z,h,f]=ZOOM;k*=f;kh*=f;kr*=f;ox=oy=0;const p=P3(x,z,h);ox=W/2-p[0];oy=H/2-p[1];}
  const[sc,sg]=mk(64,64);shadowS=sc;const g=sg.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(0,0,8,.95)');g.addColorStop(.55,'rgba(0,0,8,.5)');g.addColorStop(1,'rgba(0,0,8,0)');sg.fillStyle=g;sg.fillRect(0,0,64,64);
  paintGround();paintRing();for(const n of NEON)paintNeon(n);paintChairs();
}
function noiseTile(T,n){const[c,g]=mk(n,n);const im=g.createImageData(n,n);for(let i=0;i<im.data.length;i+=4){im.data[i]=im.data[i+1]=im.data[i+2]=T()*255;im.data[i+3]=255;}g.putImageData(im,0,0);return c;}
function paintGround(){
  const[c,g]=mk(W,H);groundC=c;
  // Textures come from a generator of their own, so a resize repaints the same lot and never moves the world's numbers.
  const T=sfc32(...cyrb128(SEED_STR+'/lot')),tr=(a,b)=>a+(b-a)*T(),tp=a=>a[Math.floor(T()*a.length)];
  const hz=sy(-WALL,-WALL,11);
  const s=g.createLinearGradient(0,0,0,Math.max(40,hz+4*k));s.addColorStop(0,'#04040e');s.addColorStop(.7,'#12102c');s.addColorStop(1,'#2c1a3c');g.fillStyle=s;g.fillRect(0,0,W,H);
  for(let i=0;i<160;i++){g.globalAlpha=tr(.15,.7);g.fillStyle='#fff';const q=tr(.6,1.5)*DPR;g.fillRect(tr(0,W),tr(0,Math.max(1,hz+3*k)),q,q);}g.globalAlpha=1;
  // Asphalt.
  toGround(g);g.fillStyle='#1b1b25';g.fillRect(-WALL,-WALL,60,60);
  g.strokeStyle='rgba(220,214,190,.07)';g.lineWidth=.09;g.beginPath();for(let x=-WALL+1;x<WALL+14;x+=2.5){g.moveTo(x,AP+.6);g.lineTo(x,AP+30);g.moveTo(AP+.6,x);g.lineTo(AP+30,x);}g.stroke();
  for(let i=0;i<26;i++){const x=tr(-WALL,WALL+6),z=tr(-WALL,WALL+6),r=tr(.3,1.4);g.fillStyle=T()<.5?'rgba(0,0,0,.12)':'rgba(120,120,150,.03)';g.beginPath();g.ellipse(x,z,r,r*tr(.4,.9),tr(0,3),0,7);g.fill();}
  g.strokeStyle='rgba(0,0,0,.4)';g.lineWidth=.02;for(let n=9;n>0;n--){let x=tr(-WALL,WALL+5),z=tr(-WALL,WALL+5);g.beginPath();g.moveTo(x,z);for(let i=0;i<6;i++){x+=tr(-.6,.6);z+=tr(-.6,.6);g.lineTo(x,z);}g.stroke();}
  // The lights on the ring spill over the first rows, and the far chairs sit in the dark.
  g.globalCompositeOperation='lighter';let l=g.createRadialGradient(0,0,AP*.8,0,0,AP+6);l.addColorStop(0,'rgba(255,214,168,.2)');l.addColorStop(.4,'rgba(255,200,160,.08)');l.addColorStop(1,'rgba(255,200,160,0)');g.fillStyle=l;g.fillRect(-16,-16,40,40);g.globalCompositeOperation='source-over';
  for(const w of[0,1])paintWall(g,w,T,tr,tp);
  // Cars left in the lot, past the last chairs. Only a tall screen reaches down to them.
  {const a0=-WALL+1,slots=[];for(let n=0;n<7;n++)for(const s of[0,1]){const u=a0+2.5*n+1.25;if(u>.5&&u<AP+4.9&&T()<.72)slots.push([s,u]);}slots.sort((a,b)=>a[1]-b[1]);for(const[s,u]of slots)paintCar(g,s,u,AP+9.6+tr(-.2,.4),tp(['#3a3f58','#6a2c34','#2c4a52','#8a8a96','#4a3a5c','#22232e','#7a5a34']));}
  // Cables from the table to the ring, and the ring's own shadow.
  toGround(g);g.strokeStyle='#0c0c12';g.lineWidth=.045;g.beginPath();g.moveTo(TX+.4,TZ);g.bezierCurveTo(TX-.2,TZ-.3,TX+1.4,AP+.5,TX+1.1,AP);g.moveTo(AP,1.2);g.bezierCurveTo(AP+1.2,1,AP+.8,3.2,AP+3.4,4.6);g.stroke();
  for(const[a,o]of[[.34,.16],[.2,.45],[.12,.9]]){g.fillStyle=`rgba(0,0,6,${a})`;g.beginPath();g.roundRect(-AP-o,-AP-o,2*AP+2*o,2*AP+2*o,o);g.fill();}
  reset(g);g.save();g.globalCompositeOperation='overlay';g.globalAlpha=.1;g.fillStyle=g.createPattern(noiseTile(T,128),'repeat');g.fillRect(0,0,W,H);g.restore();
}
// A parked car, nose to the ring: boxes drawn back to front in the lot's own light.
function paintCar(g,s,u,v,col){
  const P=(a,b,h)=>P3(...(s?[v+b,u+a]:[u+a,v+b]),h),quad=(p,c)=>{g.fillStyle=c;g.strokeStyle=c;g.lineWidth=.05*k;g.lineJoin='round';g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();g.fill();g.stroke();};
  reset(g);const w=.88,l=2.15,d=s?-.1:0,top=shade(col,-.28+d),end=shade(col,-.55+d),side=shade(col,-.45-d),gl='#0c101c';
  quad([P(-w-.12,-l-.1,0),P(w+.12,-l-.1,0),P(w+.12,l+.1,0),P(-w-.12,l+.1,0)],'rgba(0,0,6,.4)');
  for(const b of[-1.3,1.35]){const q=P(w,b,.32);g.fillStyle='#08080c';g.beginPath();g.ellipse(q[0],q[1],.27*k,.36*k,0,0,7);g.fill();}
  quad([P(w,-l,.82),P(w,l,.78),P(w,l,.32),P(w,-l,.32)],side);quad([P(-w,l,.78),P(w,l,.78),P(w,l,.32),P(-w,l,.32)],end);quad([P(-w,-l,.8),P(w,-l,.82),P(w,l,.78),P(-w,l,.78)],top);
  quad([P(w-.04,-.95,.84),P(w-.04,1.45,.8),P(w-.18,1.0,1.32),P(w-.18,-.45,1.34)],gl);quad([P(-w+.06,1.45,.8),P(w-.06,1.45,.8),P(w-.2,1.0,1.32),P(-w+.2,1.0,1.32)],'#121829');quad([P(-w+.18,-.45,1.34),P(w-.18,-.45,1.34),P(w-.18,1.0,1.32),P(-w+.18,1.0,1.32)],shade(col,-.2+d));
  for(const a of[-w+.2,w-.2]){const q=P(a,l+.02,.62);g.fillStyle='#7a1620';g.fillRect(q[0]-.13*k,q[1]-.05*k,.26*k,.1*k);}const n=P(0,l+.02,.5);g.fillStyle='#6a6a70';g.fillRect(n[0]-.16*k,n[1]-.05*k,.32*k,.1*k);toGround(g);
}
function paintWall(g,w,T,tr,tp){
  const to=()=>(w?toPlaneZ:toPlaneX)(g,-WALL),top=11+w*1.4,base=w?'#33232c':'#2a2734',U0=-WALL,U1=34;
  to();g.fillStyle=base;g.fillRect(U0,0,U1-U0,top);
  g.save();g.beginPath();g.rect(U0,0,U1-U0,top);g.clip();
  // Brick by brick near the ground, courses only above.
  const bh=.11,bw=.32;g.lineWidth=.014;g.strokeStyle='rgba(0,0,0,.34)';g.beginPath();for(let y=0,r=0;y<top;y+=bh,r++){g.moveTo(U0,y);g.lineTo(U1,y);if(y<7)for(let u=U0+(r%2)*bw/2;u<U1*.45;u+=bw){g.moveTo(u,y);g.lineTo(u,y+bh);}}g.stroke();
  for(let i=0;i<420;i++){const r=Math.floor(tr(0,62)),u=U0+(r%2)*bw/2+Math.floor(tr(0,46))*bw;g.fillStyle=T()<.5?`rgba(0,0,0,${tr(.05,.22)})`:`rgba(255,200,180,${tr(.02,.07)})`;g.fillRect(u+.01,r*bh+.01,bw-.02,bh-.02);}
  for(let i=0;i<9;i++){const u=tr(U0,9),y=tr(1,9),h=tr(1,3);const sg=g.createLinearGradient(0,y,0,y-h);sg.addColorStop(0,'rgba(0,0,0,.25)');sg.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=sg;g.fillRect(u,y-h,tr(.2,.8),h);}
  // Stone band, pipes and the doorway the boxers use.
  g.fillStyle='#3d3644';g.fillRect(U0,3.95,U1-U0,.16);g.fillRect(U0,top-.4,U1-U0,.4);g.fillStyle='rgba(0,0,0,.4)';g.fillRect(U0,3.88,U1-U0,.07);
  for(const u of[tr(-5.8,-5),tr(2.3,3)]){g.fillStyle='#17151f';g.fillRect(u,0,.13,top);g.fillStyle='rgba(200,200,240,.12)';g.fillRect(u+.02,0,.03,top);}
  const d=DOORU;let dg=g.createLinearGradient(0,0,0,2.5);dg.addColorStop(0,'#ffcf8a');dg.addColorStop(1,'#a8683a');g.fillStyle='#0d0c14';g.fillRect(d-.75,0,1.5,2.6);g.fillStyle=dg;g.fillRect(d-.62,0,1.24,2.45);g.fillStyle='rgba(60,24,20,.5)';g.fillRect(d-.62,0,.34,2.45);
  // Bills pasted on the wall, for fights that never were.
  for(let i=0;i<7;i++){const u=tr(-6.4,4),y=tr(1.3,2.1),a=tr(.42,.6);g.fillStyle=tp(['#c8bfa4','#b04a44','#3f5f8a','#b8963a','#8a8a94']);g.globalAlpha=.6;g.fillRect(u,y,a,a*1.4);g.fillStyle='#14141c';g.globalAlpha=.5;g.fillRect(u+a*.1,y+a*1.08,a*.8,a*.2);g.beginPath();g.arc(u+a*.33,y+a*.6,a*.15,0,7);g.arc(u+a*.67,y+a*.6,a*.15,0,7);g.fill();g.fillRect(u+a*.15,y+a*.14,a*.7,a*.07);g.globalAlpha=1;}
  for(const q of WINDOWS)if(q.w===w){g.fillStyle='#463d4c';g.fillRect(q.u-.06,q.h-.1,1.12,1.72);g.fillStyle='#0a0b16';g.fillRect(q.u,q.h,1,1.55);}
  // Light from the ring reaches the foot of the wall, and the neon washes it.
  g.globalCompositeOperation='lighter';let l=g.createLinearGradient(0,0,0,5);l.addColorStop(0,'rgba(255,190,140,.13)');l.addColorStop(1,'rgba(255,190,140,0)');g.fillStyle=l;g.fillRect(U0,0,18,5);
  l=g.createRadialGradient(d,1.2,.2,d,1.2,2.8);l.addColorStop(0,'rgba(255,190,110,.3)');l.addColorStop(1,'rgba(255,190,110,0)');g.fillStyle=l;g.fillRect(d-3,0,6,4.4);
  g.globalCompositeOperation='source-over';g.restore();
  g.fillStyle=w?'rgba(8,6,20,.12)':'rgba(8,6,20,.3)';g.fillRect(U0,0,U1-U0,top);reset(g);
}
function paintNeon(n){
  // Each sign is lit on its own small canvas, so it can flicker without repainting the wall.
  const x=n.wall?n.u:-WALL,z=n.wall?-WALL:n.u,c=P3(x,z,n.h+n.s*.4),[cv2,g]=mk(8.6*n.s*k+20,9*n.s*k);n.c=cv2;n.x=c[0]-cv2.width/2;n.y=c[1]-cv2.height/2;
  const len=n.text.length*n.s*.66,ink=(g,lit)=>{g.save();if(n.wall){g.transform(k,k*.5,0,kh,0,0);}else g.transform(k,-k*.5,0,kh,0,0);g.font=`800 ${n.s}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
    g.strokeStyle=lit?n.col:shade(n.col,-.75);g.lineWidth=n.s*.1;if(lit){g.shadowColor=n.col;g.shadowBlur=.34*k;}g.strokeText(n.text,0,0,len*1.5);if(lit){g.strokeText(n.text,0,0,len*1.5);g.shadowBlur=0;g.strokeStyle=shade(n.col,.7);g.lineWidth=n.s*.035;g.strokeText(n.text,0,0,len*1.5);}g.restore();};
  g.translate(cv2.width/2,cv2.height/2);
  const gl=g.createRadialGradient(0,0,0,0,0,cv2.height*.5),q=hex(n.col);gl.addColorStop(0,`rgba(${q},.3)`);gl.addColorStop(1,`rgba(${q},0)`);g.fillStyle=gl;g.fillRect(-cv2.width/2,-cv2.height/2,cv2.width,cv2.height);ink(g,true);
  const b=groundC.getContext('2d');b.save();b.translate(c[0],c[1]);ink(b,false);b.restore();
}
/* The platform: skirt, steps, canvas and what is printed on it. */
const LOGO=pick(['NIGHT CITY','RINGSIDE','NIGHT CITY A.C.','SOUTH LOT']);
function paintRing(){
  const[c,g]=mk(W,H);ringC=c;const T=sfc32(...cyrb128(SEED_STR+'/ring')),tr=(a,b)=>a+(b-a)*T();
  // Two faces of the skirt are in view.
  for(const f of[0,1]){
    (f?toPlaneX:toPlaneZ)(g,AP);const s=g.createLinearGradient(0,PH,0,0);s.addColorStop(0,shade(SKIRT,f?.02:.14));s.addColorStop(1,shade(SKIRT,-.6));g.fillStyle=s;g.fillRect(-AP,0,2*AP,PH-.07);
    g.strokeStyle='rgba(0,0,0,.28)';g.lineWidth=.02;g.beginPath();for(let u=-AP;u<AP;u+=.36){g.moveTo(u,0);g.lineTo(u+.03,PH-.08);}g.stroke();
    g.fillStyle='rgba(255,255,255,.05)';for(let u=-AP+.1;u<AP;u+=.36)g.fillRect(u,0,.08,PH-.08);
    g.save();g.translate(0,PH*.5);g.scale(f?-1:1,-1);g.font='800 .5px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle=f?'rgba(232,230,245,.5)':'rgba(244,240,255,.62)';try{g.letterSpacing='.08px';}catch(e){}g.fillText(LOGO,f?-.95:.95,.02,AP*1.2);g.restore();
  }
  // Steps up to the red and the blue corner.
  reset(g);
  for(const s of[0,1])for(let i=0;i<3;i++){
    const h=PH*(1-(i+1)*.25),a=AP+i*.34,b=a+.36,q=(x,z,y)=>P3(...M(s,x,z),y),u0=-STAIR-.42,u1=-STAIR+.42;
    const quad=(p,col)=>{g.fillStyle=col;g.beginPath();p.forEach((v,j)=>j?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));g.closePath();g.fill();};
    quad([q(u0,b,h),q(u1,b,h),q(u1,b,0),q(u0,b,0)],s?'#1b1c27':'#262836');
    const sd=s?u1:u1;quad([q(sd,a,h),q(sd,b,h),q(sd,b,0),q(sd,a,0)],s?'#2a2c3b':'#191a24');
    quad([q(u0,a,h),q(u1,a,h),q(u1,b,h),q(u0,b,h)],'#4a4d60');const e0=q(u0,b,h),e1=q(u1,b,h);g.strokeStyle='rgba(255,240,210,.35)';g.lineWidth=.02*k;g.beginPath();g.moveTo(...e0);g.lineTo(...e1);g.stroke();
  }
  // The canvas, stretched over the platform and laced down the sides.
  toGround(g,PH);g.fillStyle=shade(MAT[1],-.42);g.fillRect(-AP,-AP,2*AP,2*AP);
  g.fillStyle=MAT[1];g.fillRect(-RS-.12,-RS-.12,2*RS+.24,2*RS+.24);
  g.save();g.beginPath();g.rect(-AP,-AP,2*AP,2*AP);g.clip();
  // The house name, turned to face the corner of the ring nearest the viewer.
  g.save();g.rotate(-PI/4);g.scale(1,1);g.globalAlpha=.62;g.strokeStyle=MAT[2];g.fillStyle=MAT[2];g.lineWidth=.07;g.beginPath();g.arc(0,0,1.22,0,7);g.stroke();g.lineWidth=.025;g.beginPath();g.arc(0,0,1.1,0,7);g.stroke();
  g.font='800 .46px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';const w=LOGO.split(' ');w.length>1?(g.fillText(w[0],0,-.25,1.8),g.fillText(w.slice(1).join(' '),0,.27,1.8)):g.fillText(LOGO,0,.02,1.9);g.restore();
  for(const[x,z,col]of[[-1,1,RED],[1,-1,BLUE],[-1,-1,'#e8e8f0'],[1,1,'#e8e8f0']]){g.globalAlpha=.5;g.fillStyle=col;g.beginPath();g.moveTo(x*(RS+.1),z*(RS+.1));g.lineTo(x*(RS+.1),z*(RS-.75));g.lineTo(x*(RS-.75),z*(RS+.1));g.closePath();g.fill();}g.globalAlpha=1;
  // Seams, wrinkles and scuffs from the nights before.
  g.strokeStyle='rgba(0,0,20,.1)';g.lineWidth=.018;g.beginPath();for(const v of[-RS*.5,RS*.5]){g.moveTo(-AP,v);g.lineTo(AP,v);}g.stroke();
  for(let i=0;i<70;i++){const x=gauss2(T)*RS*.45,z=gauss2(T)*RS*.45;g.fillStyle=T()<.6?'rgba(20,18,40,.045)':'rgba(255,255,255,.05)';g.beginPath();g.ellipse(x,z,tr(.06,.5),tr(.04,.22),tr(0,3),0,7);g.fill();}
  for(let i=0;i<16;i++){const x=tr(-RS,RS)*.8,z=tr(-RS,RS)*.8;g.fillStyle=`rgba(90,24,26,${tr(.06,.16)})`;g.beginPath();g.arc(x,z,tr(.015,.06),0,7);g.fill();}
  // The pool of light in the middle, falling off toward the ropes.
  g.globalCompositeOperation='multiply';let l=g.createRadialGradient(0,0,RS*.3,0,0,RS*1.75);l.addColorStop(0,'#ffffff');l.addColorStop(.55,'#d4cbd2');l.addColorStop(1,'#746c92');g.fillStyle=l;g.fillRect(-AP,-AP,2*AP,2*AP);
  g.globalCompositeOperation='lighter';l=g.createRadialGradient(-.3,-.3,0,0,0,RS*1.1);l.addColorStop(0,'rgba(255,232,190,.2)');l.addColorStop(1,'rgba(255,220,170,0)');g.fillStyle=l;g.fillRect(-AP,-AP,2*AP,2*AP);g.globalCompositeOperation='source-over';
  g.restore();
  for(const f of[0,1]){(f?toPlaneX:toPlaneZ)(g,AP);g.fillStyle=shade(MAT[1],f?-.6:-.48);g.fillRect(-AP,PH-.09,2*AP,.09);g.fillStyle='rgba(255,246,224,.3)';g.fillRect(-AP,PH-.014,2*AP,.016);}
  // A bucket on the apron at each corner.
  reset(g);for(const s of[0,1]){const[bx,bz]=M(s,-AP+.22,RS-.1),a=P3(bx,bz,PH),w=.095*kr,h=.21*kr;g.fillStyle='#6a6f84';g.beginPath();g.moveTo(a[0]-w*.82,a[1]);g.lineTo(a[0]+w*.82,a[1]);g.lineTo(a[0]+w,a[1]-h);g.lineTo(a[0]-w,a[1]-h);g.fill();g.beginPath();g.ellipse(a[0],a[1],w*.82,w*.4,0,0,7);g.fill();g.fillStyle='#9aa0b6';g.beginPath();g.ellipse(a[0],a[1]-h,w,w*.5,0,0,7);g.fill();g.fillStyle='#3f7fb4';g.beginPath();g.ellipse(a[0],a[1]-h+.01*kr,w*.8,w*.38,0,0,7);g.fill();}
  g.save();g.globalCompositeOperation='source-atop';g.globalAlpha=.05;g.fillStyle=g.createPattern(noiseTile(T,96),'repeat');g.fillRect(0,0,W,H);g.restore();
}
function gauss2(T){return(T()+T()+T()+T()-2)*1.4;}
/* A folding chair for each way they face: the seat and legs, then the back, which goes over a sitter seen from behind. */
const chairS=[];
function paintChairs(){
  for(let s=0;s<4;s++){
    const im=[];for(let part=0;part<2;part++){
      const w=1.5*k,h=1.9*k,[c,g]=mk(w,h),cx=w/2,cy=h*.72,A=SFACE[s],ca=cos(A),sa=sin(A);
      const q=(f,d,y)=>[cx+((ca*f-sa*d)-(sa*f+ca*d))*k,cy+((ca*f-sa*d)+(sa*f+ca*d))*k*.5-y*kh];
      const ln=(a,b,wd,col)=>{g.strokeStyle=col;g.lineWidth=wd*k;g.lineCap='round';g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();},poly=(p,col)=>{g.fillStyle=col;g.beginPath();p.forEach((v,i)=>i?g.lineTo(...v):g.moveTo(...v));g.closePath();g.fill();};
      if(!part){for(const d of[-.2,.2]){ln(q(.2,d,0),q(-.12,d,.44),.035,'#23232f');ln(q(-.22,d,0),q(.16,d,.43),.035,'#2d2d3b');}poly([q(.2,-.22,.44),q(.2,.22,.44),q(-.2,.22,.44),q(-.2,-.22,.44)],'#3a3b4c');ln(q(.2,-.22,.44),q(.2,.22,.44),.025,'#5a5c70');}
      else{for(const d of[-.21,.21])ln(q(-.2,d,.42),q(-.27,d,.86),.035,'#2d2d3b');poly([q(-.25,-.22,.64),q(-.25,.22,.64),q(-.28,.22,.88),q(-.28,-.22,.88)],s>1?'#33344a':'#2c2d3c');ln(q(-.28,-.22,.88),q(-.28,.22,.88),.025,'#62647a');}
      im.push(c);
    }
    chairS.push(im);
  }
  chairS.splice(0,Math.max(0,chairS.length-4));
}

/* ---------- drawing people ---------- */
const circ=(x,y,r,col)=>{ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();};
function line(a,b,w,col){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();}
// A tapered limb with round ends, in one path.
function taper(ax,ay,bx,by,ra,rb){
  const dx=bx-ax,dy=by-ay,L=hyp(dx,dy);ctx.beginPath();
  if(L<=Math.abs(ra-rb)+.2){ctx.arc(ra>rb?ax:bx,ra>rb?ay:by,Math.max(ra,rb),0,7);return;}
  const an=Math.atan2(dy,dx),q=Math.acos((ra-rb)/L);ctx.arc(ax,ay,ra,an+q,an-q+2*PI);ctx.arc(bx,by,rb,an-q,an+q);ctx.closePath();
}
function limb(a,b,ra,rb,col,lod){
  ra*=kr;rb*=kr;
  if(lod){ctx.fillStyle=col;taper(a[0],a[1],b[0],b[1],ra,rb);ctx.fill();return;}
  // Dark underneath, the colour itself over it nearer the light, and a soft highlight along the top edge.
  ctx.fillStyle=shade(col,-.42);taper(a[0],a[1],b[0],b[1],ra,rb);ctx.fill();
  ctx.fillStyle=col;taper(a[0]-ra*.13,a[1]-ra*.13,b[0]-rb*.13,b[1]-rb*.13,ra*.84,rb*.84);ctx.fill();
  ctx.globalAlpha=.42;ctx.fillStyle=shade(col,.32);taper(a[0]-ra*.36,a[1]-ra*.3,b[0]-rb*.36,b[1]-rb*.3,ra*.36,rb*.36);ctx.fill();ctx.globalAlpha=1;
}
// A soft-cornered shape round a few points, for torsos and trunks.
function blob(ps,r,fill){
  let cx=0,cy=0;for(const p of ps){cx+=p[0];cy+=p[1];}cx/=ps.length;cy/=ps.length;
  const q=ps.map(p=>[p[0],p[1],Math.atan2(p[1]-cy,p[0]-cx)]).sort((a,b)=>a[2]-b[2]);
  ctx.fillStyle=ctx.strokeStyle=fill;ctx.lineWidth=2*r*kr;ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(q[0][0],q[0][1]);for(let i=1;i<q.length;i++)ctx.lineTo(q[i][0],q[i][1]);ctx.closePath();ctx.stroke();ctx.fill();
}
/* The part of a ball within an angle of an axis, as seen by the viewer: hair, hats, beards and shade on a head. */
function capPath(c,r,ax,phi){
  const N=20,cp=cos(phi),sp=sin(phi),e1=norm(cross(ax,Math.abs(ax[2])<.9?[0,0,1]:[1,0,0])),e2=cross(ax,e1),q=[];let nf=0;
  for(let j=0;j<N;j++){const a=j/N*2*PI,ca=cos(a)*sp,sa=sin(a)*sp,n=[ax[0]*cp+e1[0]*ca+e2[0]*sa,ax[1]*cp+e1[1]*ca+e2[1]*sa,ax[2]*cp+e1[2]*ca+e2[2]*sa],f=dot3(n,CAM)>0;if(f)nf++;q.push([c[0]+dot3(n,SCR_R)*r,c[1]-dot3(n,SCR_U)*r,f]);}
  const on=dot3(CAM,ax)>cp;ctx.beginPath();
  if(!nf){if(!on)return false;ctx.arc(c[0],c[1],r,0,7);return true;}
  if(nf===N){q.forEach((p,j)=>j?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();if(!on)ctx.arc(c[0],c[1],r,0,7);return true;}
  let s=0;while(!(q[s][2]&&!q[(s+N-1)%N][2]))s++;
  const arc=[];for(let j=0;j<N&&q[(s+j)%N][2];j++)arc.push(q[(s+j)%N]);
  arc.forEach((p,j)=>j?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));
  const A=p=>Math.atan2(p[1]-c[1],p[0]-c[0]),a0=A(arc[arc.length-1]),a1=A(arc[0]);let d=a1-a0;while(d<0)d+=2*PI;
  const m=a0+d/2,nm=[0,1,2].map(i=>SCR_R[i]*cos(m)-SCR_U[i]*sin(m)),ccw=dot3(nm,ax)<cp;ctx.arc(c[0],c[1],r,a0,a1,ccw);ctx.closePath();return true;
}
const addv=(a,x,b,y,c,z)=>norm([a[0]*x+b[0]*y+c[0]*z,a[1]*x+b[1]*y+c[1]*z,a[2]*x+b[2]*y+c[2]*z]);
const DOWN=norm([.5,.1,-1]);
function drawHead(p,lod){
  const L=p.look,f=p.fd,u=p.up,r3=cross(f,u),R0=(p.box?.112:.108)*Math.pow(p.hgt/1.75,.4),r=R0*kr,c=pr(p.pts[HD]);
  const on=(a,b,d,q)=>{const n=addv(f,a,u,b,r3,d),s=q||1;return[c[0]+dot3(n,SCR_R)*r*s,c[1]-dot3(n,SCR_U)*r*s,dot3(n,CAM)];};
  const jaw=on(.55,-.83,0,.62),skin=L.skin;
  // Skull and jaw.
  if(L.hairdo==='long'&&!L.hood){const b=on(-.6,-.8,0,.75);ctx.fillStyle=shade(L.hair,-.15);taper(c[0],c[1],b[0],b[1],r*1.04,r*.8);ctx.fill();}
  if(L.hairdo==='braids')for(const d of[-.5,0,.5]){const a=on(-.8,.1,d),b=on(-.9,-1.2,d,1.35);line(a,b,r*.3,shade(L.hair,-.1));}
  ctx.fillStyle=lod?skin:shade(skin,-.06);taper(c[0],c[1],jaw[0],jaw[1],r,r*.68);ctx.fill();
  if(!lod){ctx.globalAlpha=.3;ctx.fillStyle='#1a0c14';if(capPath(c,r*.99,DOWN,1.15))ctx.fill();ctx.globalAlpha=.3;circ(c[0]-r*.35,c[1]-r*.42,r*.4,shade(skin,.5));ctx.globalAlpha=1;}
  const ear=s=>{const e=on(-.1,-.1,s,1.02);if(e[2]>-.15)circ(e[0],e[1],r*.2,shade(skin,-.18));};ear(-1);ear(1);
  const face=dot3(f,CAM);
  if(L.beard&&L.beard!=='stubble'||L.beard==='stubble'&&!lod){ctx.globalAlpha=L.beard==='stubble'?.3:.9;ctx.fillStyle=L.hair;const full=L.beard!=='goatee';if(capPath([lerp(c[0],jaw[0],.75),lerp(c[1],jaw[1],.75)],r*(full?.86:.7),addv(f,full?.5:.75,u,-.85,r3,0),full?1.0:.62))ctx.fill();ctx.globalAlpha=1;}
  // Hair, or whatever is on top of it.
  const hd=L.hairdo;
  if(hd!=='bald'){
    ctx.fillStyle=L.hair;const big=hd==='curly'?1.2:hd==='buzz'?1.015:1.08,ax=addv(f,hd==='buzz'||hd==='fade'?-.42:-.5,u,.85,r3,0),ph=hd==='fade'?1.02:hd==='buzz'?1.22:1.38;
    if(hd==='buzz')ctx.globalAlpha=.72;if(capPath(c,r*big,ax,ph))ctx.fill();ctx.globalAlpha=1;
    if(hd==='bun'){const b=on(-.6,.9,0,1.25);circ(b[0],b[1],r*.4,shade(L.hair,.06));}
    if(hd==='curly')for(const[a,b,d]of[[-.2,1,.5],[-.2,1,-.5],[-.7,.6,.6],[-.7,.6,-.6],[.35,.9,0]]){const q=on(a,b,d,1.05);if(q[2]>-.4)circ(q[0],q[1],r*.34,L.hair);}
    if(!lod&&hd!=='buzz'){ctx.globalAlpha=.16;ctx.fillStyle='#fff';if(capPath([c[0]-r*.1,c[1]-r*.12],r*big*.8,addv(f,-.2,u,1,r3,0),.6))ctx.fill();ctx.globalAlpha=1;}
  }
  if(L.hat){ctx.fillStyle=L.hatCol;if(capPath(c,r*1.12,addv(f,-.2,u,1,r3,0),L.hat==='beanie'?1.32:1.2))ctx.fill();if(L.hat==='cap'){const a=on(.8,.42,.45,1.15),b=on(.8,.42,-.45,1.15),m=on(1,.28,0,1.75);ctx.fillStyle=shade(L.hatCol,-.25);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.quadraticCurveTo(m[0],m[1],b[0],b[1]);ctx.closePath();ctx.fill();}}
  if(p.robe&&L.hood){ctx.fillStyle=L.robeCol;if(capPath(c,r*1.26,addv(f,-.75,u,.6,r3,0),1.6))ctx.fill();}
  // The face, where it can be seen.
  if(face>-.35){
    const out=p.dn&&(p.act==='fall'||p.act==='down')&&p.dn.hurt>.5,I=p.inj;
    for(const s of[1,-1]){
      const e=on(.87,.06,s*.36,.97),e2=on(.9,.06,s*.18,.97);if(e[2]<.06)continue;const i=s>0?0:1,sw=I?I.swell[i]:0;
      if(sw>.12){ctx.globalAlpha=Math.min(.75,sw);circ(e[0],e[1]+r*.06,r*(.16+.2*sw),'#7a2f4a');ctx.globalAlpha=1;}
      if(lod){circ(e[0],e[1],r*.1,'#120c10');continue;}
      if(out||sw>.8)line(e,e2,r*.07,'#1c1014');else{ctx.fillStyle='#efe9e4';ctx.beginPath();ctx.ellipse(e[0],e[1],r*.13,r*.085*(1-sw*.7),0,0,7);ctx.fill();circ(e[0],e[1],r*.07,'#150d10');}
      const b0=on(.86,.3,s*.5,1.02),b1=on(.93,.26,s*.14,1.02);line(b0,b1,r*.1,shade(L.hair,-.1));
      if(I&&I.cut[i]>.08){const w=Math.min(1,I.cut[i]);line(on(.86,.38,s*.44,1.03),on(.92,.34,s*.2,1.03),r*(.06+.07*w),'#b3121e');if(w>.3)line(on(.8,.2,s*.5,1.02),on(.78,-.3*w-.1,s*.52,1),r*(.05+.07*w),'#a5101c');}
    }
    if(L.glasses&&face>.1){ctx.strokeStyle='#16161e';ctx.lineWidth=r*.07;for(const s of[1,-1]){const e=on(.87,.06,s*.36,1.02);if(e[2]>.1){ctx.beginPath();ctx.arc(e[0],e[1],r*.2,0,7);ctx.stroke();}}}
    if(!lod){const n0=on(1,.02,0,1),n1=on(1,-.2,0,1.2);if(n1[2]>-.1){line(n0,n1,r*.17,shade(skin,-.14));circ(n1[0]-r*.04,n1[1]-r*.04,r*.09,shade(skin,.14));}
      if(I&&I.nose>.1)line(on(.97,-.26,.05,1.06),on(.9,-.26-.36*I.nose,.07,1),r*.11,'#b3121e');
      const m0=on(.9,-.5,.2,.95),m1=on(.9,-.5,-.2,.95);if((m0[2]+m1[2])>0){const open=p.box&&p.fatigue>.45;line(m0,m1,r*(open?.15:.08),'#4a1c20');if(open)line(m0,m1,r*.07,p.look.mouth||'#e8ecf4');if(I&&I.lip>.1)circ(m0[0],m0[1],r*.09,'#b3121e');}}
  }
}
/* A body is drawn in parts, each sorted by how near the viewer it is: shins, thighs, torso, upper arms, forearms, head.
   Two boxers in close are sorted together, so an arm can go between a body and a glove. */
const SHIN=0,THIGH=1,BODY=2,UPPER=3,FORE=4,HEAD=5;
function partsOf(p,out,skipLegs){
  const P=p.pts;if(!P)return;
  const hx=(P[0][0]+P[1][0])/2,hz=(P[0][1]+P[1][1])/2,hh=(P[0][2]+P[1][2])/2,N=P[NK],ax=[N[0]-hx,N[1]-hz,N[2]-hh],al=dot3(ax,ax)||1;
  const base=(hx+N[0])/2+(hz+N[1])/2,dpt=m=>{const u=clamp(((m[0]-hx)*ax[0]+(m[1]-hz)*ax[1]+(m[2]-hh)*ax[2])/al,0,1);return base*KH+(m[0]+m[1])*KH+m[2]-((hx+ax[0]*u+hz+ax[1]*u)*KH+hh+ax[2]*u)+((hx+ax[0]*u+hz+ax[1]*u)-base)*KH;};
  out.push({d:base*KH,p,k:BODY,i:0});
  for(let i=0;i<2;i++){
    if(!skipLegs){out.push({d:dpt(mix3(P[2+i],P[4+i],.5))-.02,p,k:SHIN,i});out.push({d:dpt(mix3(P[i],P[2+i],.6)),p,k:THIGH,i});}
    const S=P[6+i],El=P[8+i],sd=((S[0]-N[0])+(S[1]-N[1]))*KH;
    out.push({d:base*KH+sd*.9+((El[0]+El[1])-(S[0]+S[1]))*KH*.5,p,k:UPPER,i});out.push({d:dpt(mix3(El,P[10+i],.7))+.05,p,k:FORE,i});
  }
  const hd=dpt(P[HD]);out.push({d:Math.max(hd,base*KH+.04),p,k:HEAD,i:0});
}
const cloth=L=>L.top;
function drawPart(q,lod){
  // A robe on its way off is drawn over the bare body and wiped away toward whoever is pulling it.
  const p=q.p;if(!p.wipe)return drawPart0(q,lod);
  drawPart0(q,lod);ctx.save();wipeClip(p);p.robe=true;drawPart0(q,lod);p.robe=false;ctx.restore();
}
function wipeClip(p){
  const w=p.wipe,o=pr([p.x,p.z,p.h+p.hgt*.62]),u=w.t/w.d,dx=w.to?w.to.x-p.x:-cos(p.face),dz=w.to?w.to.z-p.z:-sin(p.face);
  let nx=dx-dz,ny=(dx+dz)*.5;const l=hyp(nx,ny)||1;nx/=l;ny/=l;
  const R=.7*kr,cx=o[0]+nx*(2*R*u-R),cy=o[1]+ny*(2*R*u-R),B=4*kr;
  ctx.beginPath();ctx.moveTo(cx-ny*B,cy+nx*B);ctx.lineTo(cx+ny*B,cy-nx*B);ctx.lineTo(cx+ny*B+nx*B,cy-nx*B+ny*B);ctx.lineTo(cx-ny*B+nx*B,cy+nx*B+ny*B);ctx.closePath();ctx.clip();
}
function drawPart0(q,lod){
  const p=q.p,P=p.pts,L=p.look,i=q.i,g=p.g,s=p.hgt/1.78;ctx.lineCap='round';
  if(q.k===SHIN){
    const K=pr(P[2+i]),A=pr(P[4+i]),T=pr(P[14+i]);
    if(p.box&&!p.robe){limb(K,A,.056*g,.04*g,L.skin);const m=[lerp(K[0],A[0],.5),lerp(K[1],A[1],.5)];limb(m,A,.052*g,.046*g,L.boot);limb(A,T,.05,.042,L.boot);line([A[0],A[1]+.035*kr],[T[0],T[1]+.03*kr],.02*kr,'#e8e8f0');}
    else if(p.box){limb(K,A,.056*g,.046*g,L.boot);limb(A,T,.05,.042,L.boot);}
    else{limb(K,A,.056*g,.046*g,L.botCol,lod);limb(A,T,.045,.04,L.shoes,lod);}
  }else if(q.k===THIGH){
    const A=pr(P[i]),K=pr(P[2+i]);
    if(p.box&&!p.robe){limb(A,K,.084*g,.062*g,L.skin);const e=[lerp(A[0],K[0],L.shorts),lerp(A[1],K[1],L.shorts)];limb(A,e,.096*g,.106*g,L.trunk);
      const sd=i?-1:1,o=pr([P[i][0]-sin(p.face)*sd*.085*g,P[i][1]+cos(p.face)*sd*.085*g,P[i][2]]);if(p.act!=='fall'&&p.act!=='down')line([o[0],o[1]],[e[0]+(o[0]-A[0])*1.08,e[1]+(o[1]-A[1])*1.08],.028*kr,L.trim);}
    else if(p.robe)limb(A,K,.11*g,.12*g,L.robeCol);
    else limb(A,K,.08*g,.06*g,L.botCol,lod);
  }else if(q.k===BODY)drawTorso(p,lod);
  else if(q.k===UPPER){
    const S=pr(P[6+i]),E2=pr(P[8+i]);
    if(p.box&&!p.robe){limb(S,E2,.057*g,.044*g,L.skin);limb(S,[lerp(S[0],E2[0],.3),lerp(S[1],E2[1],.3)],.066*g,.056*g,L.skin);if(L.tattoo===i){ctx.globalAlpha=.4;line([lerp(S[0],E2[0],.35),lerp(S[1],E2[1],.35)],[lerp(S[0],E2[0],.7),lerp(S[1],E2[1],.7)],.05*kr,'#1c2440');ctx.globalAlpha=1;}}
    else if(L.top==='tee'||L.top==='ref'){limb(S,E2,.052*g,.042*g,L.skin,lod);limb(S,[lerp(S[0],E2[0],.6),lerp(S[1],E2[1],.6)],.062*g,.06*g,L.topCol,lod);}
    else limb(S,E2,.064*g,.054*g,p.robe?L.robeCol:L.topCol,lod);
  }else if(q.k===FORE){
    const E2=pr(P[8+i]),h=P[10+i],F=pr(h);
    if(p.box){
      limb(E2,F,p.robe?.056*g:.046*g,.036*g,p.robe?L.robeCol:L.skin);
      const e=P[8+i],dr=norm([h[0]-e[0],h[1]-e[1],h[2]-e[2]]),sz=1.04,a=pr([h[0]-dr[0]*.09,h[1]-dr[1]*.09,h[2]-dr[2]*.09]),b=pr([h[0]+dr[0]*.045,h[1]+dr[1]*.045,h[2]+dr[2]*.045]);
      limb(a,F,.05*sz,.056*sz,'#e4e2ec');limb(F,b,.073*sz,.08*sz,L.glove);circ(b[0]-.03*kr,b[1]-.036*kr,.018*kr,shade(L.glove,.6));
    }else{
      limb(E2,F,.048*g,.038*g,L.top==='tee'||L.top==='ref'?L.skin:L.topCol,lod);circ(F[0],F[1],.042*kr,L.glove||L.skin);
      if(p.item==='phone'&&!i){ctx.save();ctx.translate(F[0],F[1]-.05*kr);ctx.fillStyle='#0c0c14';ctx.fillRect(-.035*kr,-.07*kr,.07*kr,.13*kr);if(p.arm==='phone'&&(p.face<0||p.face>PI*.9)){ctx.fillStyle='#bfe0ff';ctx.fillRect(-.028*kr,-.06*kr,.056*kr,.11*kr);}ctx.restore();}
      if(p.item==='cup'&&!i)limb([F[0],F[1]-.05*kr],[F[0],F[1]+.04*kr],.03,.026,L.cup||'#c8ccd8',1);
      if(L.kit==='bottle'&&!i)limb([F[0],F[1]-.1*kr],[F[0],F[1]+.06*kr],.02,.036,'#8ad0ff',1);
    }
  }else drawHead(p,lod);
}
function drawTorso(p,lod){
  const P=p.pts,L=p.look,g=p.g,c=cos(p.face),n=sin(p.face),R3=P[shR],L3=P[shL];
  const sR=mix3(R3,L3,.17),sL=mix3(L3,R3,.17),hR=P[0],hL=P[1],rR=mix3(sR,hR,.5),rL=mix3(sL,hL,.5);
  const a=pr(sR),b=pr(sL),d=pr(rR),e=pr(rL),f=pr(hR),h=pr(hL),N=pr(P[NK]),hd=pr(P[HD]);
  const bare=p.box&&!p.robe,col=p.robe?L.robeCol:bare?L.skin:L.topCol;
  if(lod){
    limb([lerp(N[0],hd[0],.0),N[1]],hd,.058*g,.05,shade(L.skin,-.12),1);blob([a,b,d,e],.1*g,col);blob([d,e,f,h],.098*g,col);
    // Light from the ring along the shoulders.
    ctx.globalAlpha=.16;line([a[0],a[1]-.075*kr*g],[b[0],b[1]-.075*kr*g],.03*kr,'#ffe2b8');ctx.globalAlpha=1;
    if(L.top==='hoodie'){const q=pr([P[NK][0]-c*.09,P[NK][1]-n*.09,P[NK][2]+.01]);ctx.fillStyle=shade(col,-.2);ctx.beginPath();ctx.ellipse(q[0],q[1],.12*kr,.07*kr,0,0,7);ctx.fill();}
    if(L.suit||L.vest)front(p,sR,sL,hR,hL,q=>{if(L.suit){blobTri(q(-.28,.0),q(.28,.0),q(0,.5),'#c8ccd8');line(q(0,.06),q(0,.42),.028*kr,'#7a2a34');}else{line(q(-.5,0),q(-.4,1),.1*kr,L.vest);line(q(.5,0),q(.4,1),.1*kr,L.vest);}});
    return;
  }
  const gr=(x)=>{const q=ctx.createLinearGradient(N[0]-.12*kr,N[1]-.05*kr,(f[0]+h[0])/2+.1*kr,(f[1]+h[1])/2);q.addColorStop(0,shade(x,.16));q.addColorStop(.5,x);q.addColorStop(1,shade(x,-.34));return q;};
  const dark=shade(col,-.45);
  limb([N[0],N[1]+.01*kr],[lerp(N[0],hd[0],.75),lerp(N[1],hd[1],.75)],.06*g,.056*g,shade(L.skin,-.1));
  blob([a,b,d,e],.104*g,dark);blob([d,e,f,h],.092*g,dark);const G1=gr(col);blob([a,b,d,e].map(v=>[v[0]-.008*kr,v[1]-.008*kr]),.095*g,G1);blob([d,e,f,h].map(v=>[v[0]-.008*kr,v[1]-.006*kr]),.083*g,G1);
  if(bare){
    // Muscle, drawn as a few soft lines on the side of the body that shows.
    const dk=shade(L.skin,-.5),lt=shade(L.skin,.4),ink=(al,w,col2)=>{ctx.globalAlpha=al;ctx.strokeStyle=col2||dk;ctx.lineWidth=w*kr;};
    const curve=(q,A,B,C)=>{const x=q(...A),y=q(...B),z=q(...C);ctx.beginPath();ctx.moveTo(x[0],x[1]);ctx.quadraticCurveTo(y[0],y[1],z[0],z[1]);ctx.stroke();};
    const fr=front(p,sR,sL,hR,hL,(q,v)=>{
      const m=Math.min(1,v*1.5),lean=clamp(1.25-g,.1,.45);
      ink(.4*m,.014);curve(q,[-.98,.2],[-.62,.4],[-.06,.3]);curve(q,[.98,.2],[.62,.4],[.06,.3]);
      ink((.16+lean*.6)*m,.011);curve(q,[0,.06],[0,.5],[0,.86]);for(const y of[.48,.6,.72])curve(q,[-.34,y],[0,y+.03],[.34,y]);
      ink(.26*m,.013);curve(q,[-.8,.5],[-.6,.72],[-.64,.92]);curve(q,[.8,.5],[.6,.72],[.64,.92]);
      ink(.2*m,.03,lt);curve(q,[-.8,.12],[-.5,.2],[-.2,.14]);
      if(p.inj.ribs>.1){const z=q(.72,.55);ctx.globalAlpha=.4*p.inj.ribs*m;circ(z[0],z[1],.07*kr,'#b0303a');}
    });
    if(!fr)front(p,sR,sL,hR,hL,(q,v)=>{const m=Math.min(1,v*1.5);ink(.36*m,.015);curve(q,[0,.04],[0,.5],[0,.9]);ink(.26*m,.014);curve(q,[-.75,.1],[-.3,.22],[-.46,.42]);curve(q,[.75,.1],[.3,.22],[.46,.42]);curve(q,[-.9,.4],[-.6,.7],[-.3,.86]);curve(q,[.9,.4],[.6,.7],[.3,.86]);ink(.18*m,.03,lt);curve(q,[-.7,.06],[-.4,.1],[-.12,.06]);},true);
    ctx.globalAlpha=1;
    // Sweat catches the light as the rounds go by.
    const wet=clamp((p.fatigue-.12)*1.2,0,.6);if(wet>0){ctx.globalAlpha=wet*.5;line([a[0]-.03*kr,a[1]-.06*kr],[lerp(a[0],b[0],.4),lerp(a[1],b[1],.4)-.07*kr],.018*kr,'#fff');ctx.globalAlpha=1;}
    // Trunks and waistband.
    const w0=mix3(sR,hR,.84),w1=mix3(sL,hL,.84),A=pr(w0),B=pr(w1);blob([A,B,f,h],.099*g,shade(L.trunk,-.4));blob([A,B,f,h].map(v=>[v[0]-.01*kr,v[1]-.008*kr]),.088*g,L.trunk);
    const mx=(A[0]+B[0])/2,my=(A[1]+B[1])/2;
    const X=[A[0]-B[0],A[1]-B[1]],xl=hyp(X[0],X[1])||1,up=[N[0]-(f[0]+h[0])/2,N[1]-(f[1]+h[1])/2],ul=hyp(up[0],up[1])||1,wx=-up[1]/ul,wy=up[0]/ul,hw=xl*.5+.068*g*kr;ctx.lineCap='butt';
    line([mx-wx*hw,my-wy*hw],[mx+wx*hw,my+wy*hw],.062*kr,shade(L.band,-.12));line([mx-wx*hw*.8,my-wy*hw*.8-.008*kr],[mx+wx*hw*.5,my+wy*hw*.5-.008*kr],.02*kr,shade(L.band,.3));
  }else if(p.robe){const z=pr([hR[0]*.5+hL[0]*.5,hR[1]*.5+hL[1]*.5,hR[2]-.3]);blob([f,h,[z[0]-.1*kr,z[1]],[z[0]+.1*kr,z[1]]],.1*g,G1);
    front(p,sR,sL,hR,hL,q=>{line(q(-.1,.0),q(.06,1.1),.03*kr,L.trim);line(q(.2,.0),q(.1,1.1),.03*kr,L.trim);});line(pr(mix3(hR,sR,.25)),pr(mix3(hL,sL,.25)),.045*kr,L.trim);}
  else{
    if(L.top==='ref')front(p,sR,sL,hR,hL,q=>{line(q(0,.12),q(0,1),.012*kr,'#8a90a0');const z=q(0,.03);ctx.fillStyle='#101018';ctx.beginPath();ctx.moveTo(z[0]-.05*kr,z[1]-.025*kr);ctx.lineTo(z[0]+.05*kr,z[1]+.025*kr);ctx.lineTo(z[0]+.05*kr,z[1]-.025*kr);ctx.lineTo(z[0]-.05*kr,z[1]+.025*kr);ctx.fill();});
    if(L.trim&&L.top==='jacket'){front(p,sR,sL,hR,hL,q=>line(q(0,.05),q(0,1),.02*kr,L.trim));front(p,sR,sL,hR,hL,q=>{const z=q(0,.3);ctx.globalAlpha=.8;ctx.fillStyle=L.trim;ctx.fillRect(z[0]-.1*kr,z[1]-.03*kr,.2*kr,.06*kr);ctx.globalAlpha=1;},true);}
    if(L.top==='ref'){ctx.lineCap='butt';const q=norm([f[0]-h[0],f[1]-h[1],.01*kr]),m=[(f[0]+h[0])/2,(f[1]+h[1])/2-.05*kr],w=.5*hyp(f[0]-h[0],f[1]-h[1])+.075*g*kr;line([m[0]-q[0]*w,m[1]-q[1]*w],[m[0]+q[0]*w,m[1]+q[1]*w],.04*kr,'#0a0a10');ctx.lineCap='round';}
    if(L.towel){const q0=pr(mix3(P[shR],P[NK],.5)),q1=pr(mix3(rR,sR,.3));line(q0,q1,.09*kr,'#e8e6ee');}
  }
}
function blobTri(a,b,c,col){ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();ctx.fill();}
/* Run f with a function from a place on the chest, across from -1 to 1 and down from 0 to 1, to the screen, if the
   chest can be seen. back is for the other side of the body. */
function front(p,sR,sL,hR,hL,f,back){
  const up=norm([sR[0]+sL[0]-hR[0]-hL[0],sR[1]+sL[1]-hR[1]-hL[1],sR[2]+sL[2]-hR[2]-hL[2]]),rt=norm([sR[0]-sL[0],sR[1]-sL[1],sR[2]-sL[2]]);let n=norm(cross(up,rt));if(back)n=n.map(v=>-v);
  const v=dot3(n,CAM);if(v<.12)return false;const o=.088*p.g,w=.5+.1/Math.max(.05,hyp(sR[0]-sL[0],sR[1]-sL[1],sR[2]-sL[2]))*.75;
  ctx.lineCap='round';f((x,y)=>{const a=mix3(sL,sR,.5+x*w),b=mix3(hL,hR,.5+x*w*1.25),m=mix3(a,b,y),cv2=o*(1-.55*x*x);return pr([m[0]+n[0]*cv2,m[1]+n[1]*cv2,m[2]+n[2]*cv2]);},v);return true;
}
function drawWhole(p,lod,skipLegs){const o=[];partsOf(p,o,skipLegs);o.sort((a,b)=>a.d-b.d);for(const q of o)drawPart(q,lod);extras(p);}
function extras(p){
  if(p.has==='mop'&&p.pts){const a=pr(p.pts[11]),h=p.pts[10],b=pr([h[0]+cos(p.face)*.35,h[1]+sin(p.face)*.35,p.h+.03]);line([a[0]+(a[0]-b[0])*.35,a[1]+(a[1]-b[1])*.35],b,.026*kr,'#8a7a5a');blob([[b[0]-.06*kr,b[1]],[b[0]+.06*kr,b[1]+.01*kr]],.035,'#b8bcc8');}
  if(p.has==='tray'&&p.pts){const m=mix3(p.pts[10],p.pts[11],.5),q=pr([m[0]+cos(p.face)*.08,m[1]+sin(p.face)*.08,m[2]+.04]);ctx.fillStyle='#8a2c34';ctx.beginPath();ctx.ellipse(q[0],q[1],.24*kr,.13*kr,0,0,7);ctx.fill();for(const[x,y,c]of[[-.12,-.02,'#e8d8a0'],[0,-.05,'#8ad0ff'],[.11,0,'#e8e8f0'],[.02,.04,'#f0a050']])limb([q[0]+x*kr,q[1]+(y-.08)*kr],[q[0]+x*kr,q[1]+y*kr],.032,.026,c,1);}
}

/* ---------- drawing the rest ---------- */
function softShadow(x,z,h,rx,rz,rot,a){toGround(ctx,h);ctx.translate(x,z);if(rot)ctx.rotate(rot);ctx.globalAlpha=a;ctx.drawImage(shadowS,-rx,-rz,2*rx,2*rz);ctx.globalAlpha=1;reset(ctx);}
function bodyShadows(p){
  const P=p.pts;if(!P)return;const h=p.h>PH*.6?PH:p.h;
  if(p.act==='fall'||p.act==='down'||p.act==='rise'){for(const i of[0,12,13,2,3,10,11]){const q=P[i],u=clamp((q[2]-PH)/1.2,0,1);softShadow(q[0]+.05,q[1]+.05,PH,.3+.2*u,.22+.2*u,0,.5*(1-.7*u));}return;}
  const m=P[12],x=(P[0][0]+P[1][0]+m[0])/3,z=(P[0][1]+P[1][1]+m[1])/3;
  for(const L of LIGHTS){if(L.I<.15)continue;const a=Math.atan2(z-L.z,x-L.x),l=p.sit?.4:.62;softShadow(x+cos(a)*l,z+sin(a)*l,h,l+.16,.23,a,.34*L.I);}
  for(const i of[4,5])softShadow(P[i][0],P[i][1],h,.2,.14,0,clamp(.6-(P[i][2]-p.h-.08)*2,.1,.6));
}
function drawRopes(front){
  // Each rope runs from post to post. It bows out where somebody leans on it, and lifts or dips where it is held.
  for(let s=0;s<4;s++){
    if((s>1)!==front)continue;const r=ropes[s],o=s<2?-1:1,e=RS+.02,ru=clamp(r.u,-RS+.3,RS-.3);
    const pt=(u,h,a)=>s%2?P3(u,o*(RS+a),PH+h):P3(o*(RS+a),u,PH+h);
    const at=(u,i)=>{
      const f=Math.exp(-Math.pow((ROPES[i]-clamp(r.h,.3,1.4))*1.1,2)),w=u<ru?(u+e)/(ru+e):(e-u)/(e-ru),a=r.a*(.45+.55*f)*Math.pow(clamp(w,0,1),1.3);
      return pt(u,ROPES[i]+r.dy[i]*Math.exp(-Math.pow((u-r.gu)/.45,2))-.012*(1-u*u/(e*e))-Math.abs(a)*.12,a);
    };
    const us=[];for(let j=0;j<=12;j++)us.push(-e+2*e*j/12);
    if(Math.abs(r.a)>.01)us.push(ru);
    if(r.dy.some(v=>Math.abs(v)>.008))for(const d of[-.6,-.4,-.2,0,.2,.4,.6])if(Math.abs(r.gu+d)<e)us.push(r.gu+d);
    us.sort((a,b)=>a-b);
    ctx.lineCap=ctx.lineJoin='round';
    ROPES.forEach((h,i)=>{
      const P=us.map(u=>at(u,i)),w=.034*kr,path=()=>{ctx.beginPath();P.forEach((v,j)=>j?ctx.lineTo(v[0],v[1]):ctx.moveTo(v[0],v[1]));ctx.stroke();};
      ctx.strokeStyle=shade(ROPESET[i],-.55);ctx.lineWidth=w;path();ctx.save();ctx.translate(-w*.1,-w*.16);ctx.strokeStyle=shade(ROPESET[i],front?-.05:-.2);ctx.lineWidth=w*.62;path();ctx.restore();
    });
    // Ties that keep the ropes apart.
    for(const u of[-RS*.34,RS*.34]){ctx.strokeStyle='rgba(226,226,240,.7)';ctx.lineWidth=.016*kr;ctx.beginPath();ROPES.forEach((h,i)=>{const v=at(u,i);i?ctx.lineTo(v[0],v[1]):ctx.moveTo(v[0],v[1]);});ctx.stroke();}
  }
}
function drawPost(cx,cz,col){
  const x=cx*POST,z=cz*POST,a=P3(x,z,PH),b=P3(x,z,PH+POST_H);limb(a,b,.045,.045,'#3a3d4e');circ(b[0],b[1],.055*kr,'#5a5e74');
  // Turnbuckles, and the pads in the corner's colour.
  for(const h of ROPES)line(P3(x,z,PH+h),P3(cx*RS,cz*RS,PH+h),.026*kr,'#9aa0b4');
  const p0=P3(cx*(RS+.02),cz*(RS+.02),PH+.32),p1=P3(cx*(RS+.02),cz*(RS+.02),PH+ROPES[3]+.04);limb(p1,p0,.075,.075,col);ctx.globalAlpha=.25;for(const h of ROPES.slice(0,3)){const q=P3(cx*(RS+.02),cz*(RS+.02),PH+h+.15);line([q[0]-.06*kr,q[1]],[q[0]+.06*kr,q[1]],.012*kr,'#000');}ctx.globalAlpha=1;
}
// A stool, a cup, or a robe that is off somebody's back.
function drawProp(q){
  if(q.kind==='robe'){const[a,b]=q.top.map(pr),[c,d]=q.bot.map(pr);blob([a,b,d,c],.05,shade(q.col,-.42));blob([a,b,d,c].map(v=>[v[0]-.012*kr,v[1]-.012*kr]),.04,q.col);ctx.lineCap='round';line(a,c,.028*kr,q.trim);return;}
  const[x,z,h]=q.pos;
  if(q.kind==='cup'){limb(P3(x,z,h+.11),P3(x,z,h),.032,.026,'#e8e4dc',1);return;}
  const c=P3(x,z,h+.47),col=CORNER[q.side];ctx.lineCap='round';
  for(const[a,b]of[[-.15,-.15],[.15,-.15],[-.15,.15],[.15,.15]])line(P3(x+a*.7,z+b*.7,h+.45),P3(x+a,z+b,h),.03*kr,'#2a2c3a');
  ctx.fillStyle=shade(col,-.45);ctx.beginPath();ctx.ellipse(c[0],c[1]+.05*kr,.2*kr,.11*kr,0,0,7);ctx.fill();ctx.fillStyle=shade(col,-.15);ctx.beginPath();ctx.ellipse(c[0],c[1],.2*kr,.11*kr,0,0,7);ctx.fill();
}
// Somebody behind a wall is only seen through its doorway.
function doorClip(s){const q=(u,h)=>s?P3(u,-WALL,h):P3(-WALL,u,h);ctx.beginPath();for(const[u,h]of[[DOORU-.62,0],[DOORU+.62,0],[DOORU+.62,2.45],[DOORU-.62,2.45]]){const v=q(u,h);ctx.lineTo(v[0],v[1]);}ctx.closePath();ctx.clip();}
const partMid=q=>{const P=q.p.pts,i=q.i;return q.k===SHIN?mix3(P[2+i],P[4+i],.6):q.k===THIGH?mix3(P[i],P[2+i],.5):q.k===BODY?mix3(mix3(P[0],P[1],.5),P[NK],.5):q.k===UPPER?mix3(P[6+i],P[8+i],.5):q.k===FORE?P[10+i]:P[HD];};
const TW=tableSeat(4)+.42-TX;
function drawTable(){
  const x0=TX-.12,x1=TX+TW,z0=TZ-.32,z1=TZ+.3,h=.74,quad=(p,c)=>{ctx.fillStyle=c;ctx.beginPath();p.forEach((v,i)=>i?ctx.lineTo(v[0],v[1]):ctx.moveTo(v[0],v[1]));ctx.closePath();ctx.fill();};
  // A cloth to the ground, then what is on it.
  quad([P3(x0,z1,h),P3(x1,z1,h),P3(x1,z1,.05),P3(x0,z1,.05)],'#1a1c33');quad([P3(x1,z0,h),P3(x1,z1,h),P3(x1,z1,.05),P3(x1,z0,.05)],'#232648');
  quad([P3(x0,z0,h),P3(x1,z0,h),P3(x1,z1,h),P3(x0,z1,h)],'#39406e');line(P3(x0,z1,h),P3(x1,z1,h),.018*kr,'#7a84c0');
  for(const j of judges){const x=tableSeat(j.i);quad([P3(x-.15,TZ-.02,h+.01),P3(x+.12,TZ-.05,h+.01),P3(x+.15,TZ+.2,h+.01),P3(x-.12,TZ+.23,h+.01)],'#d8d6cc');}
  // The bell, on a board in front of the timekeeper, with its hammer.
  const bx=tableSeat(1)+.24,bz=TZ-.06,sh=bellFx.t>0?sin(t*70)*.012*bellFx.t:0,b=P3(bx+sh,bz,h+.2);
  quad([P3(bx-.2,bz-.16,h+.03),P3(bx+.2,bz-.16,h+.03),P3(bx+.2,bz+.16,h+.03),P3(bx-.2,bz+.16,h+.03)],'#5a3a24');line(P3(bx,bz,h),b,.03*kr,'#6a5030');
  const r=.15*kr,gg=ctx.createRadialGradient(b[0]-r*.4,b[1]-r*.4,r*.1,b[0],b[1],r*1.1);gg.addColorStop(0,'#fff0b0');gg.addColorStop(.4,'#e0a838');gg.addColorStop(1,'#6a4210');ctx.fillStyle=gg;ctx.beginPath();ctx.arc(b[0],b[1],r,0,7);ctx.fill();ctx.strokeStyle='rgba(80,48,10,.7)';ctx.lineWidth=.012*kr;ctx.beginPath();ctx.arc(b[0],b[1],r*.6,0,7);ctx.stroke();circ(b[0],b[1],r*.16,'#6a4210');
  if(bellFx.t>0){ctx.strokeStyle='#ffe6a0';ctx.lineWidth=.014*kr;for(let i=0;i<2;i++){const u=(1-bellFx.t)*1.4-i*.25;if(u<=0||u>1)continue;ctx.globalAlpha=(1-u)*.6;ctx.beginPath();ctx.arc(b[0],b[1],r*(1+u*2.6),0,7);ctx.stroke();}ctx.globalAlpha=1;}
  // A desk lamp for the cards.
  const l=P3(tableSeat(4)-.1,TZ-.16,h+.34);line(P3(tableSeat(4)-.1,TZ-.16,h),l,.018*kr,'#3a3a48');ctx.fillStyle='#1f4a3a';ctx.beginPath();ctx.moveTo(l[0]-.035*kr,l[1]-.03*kr);ctx.lineTo(l[0]+.035*kr,l[1]-.03*kr);ctx.lineTo(l[0]+.1*kr,l[1]+.06*kr);ctx.lineTo(l[0]-.1*kr,l[1]+.06*kr);ctx.fill();ctx.fillStyle='#ffe2a0';ctx.beginPath();ctx.ellipse(l[0],l[1]+.06*kr,.1*kr,.032*kr,0,0,7);ctx.fill();ctx.globalCompositeOperation='lighter';const lg=ctx.createRadialGradient(l[0]-.08*kr,l[1]+.14*kr,0,l[0]-.08*kr,l[1]+.14*kr,.75*kr);lg.addColorStop(0,'rgba(255,214,140,.34)');lg.addColorStop(1,'rgba(255,214,140,0)');ctx.fillStyle=lg;ctx.fillRect(l[0]-kr,l[1]-.7*kr,2*kr,1.7*kr);ctx.globalCompositeOperation='source-over';
}
function drawCard(){
  // The card with the next round's number lies on the table by the timekeeper, and goes up in both hands.
  if(!keeper.pts)return;
  const m=mix3(keeper.pts[haR],keeper.pts[haL],.5),u=keeper.sit?smooth((m[2]-.86)/.3):0,x=tableSeat(1)-.3,s=.2*kr;
  if(u<.5){const q=(a,b)=>P3(x+a,TZ+.08+b,.752);ctx.fillStyle='#f0eee4';ctx.beginPath();for(const[a,b]of[[-.11,-.14],[.11,-.14],[.11,.14],[-.11,.14]]){const v=q(a,b);ctx.lineTo(v[0],v[1]);}ctx.closePath();ctx.fill();ctx.strokeStyle='#c23a44';ctx.lineWidth=.014*kr;ctx.stroke();return;}
  const c=pr(m);ctx.fillStyle='#f0eee4';ctx.fillRect(c[0]-s,c[1]-s*1.7,2*s,s*1.9);ctx.strokeStyle='#c23a44';ctx.lineWidth=.02*kr;ctx.strokeRect(c[0]-s*.88,c[1]-s*1.58,s*1.76,s*1.66);ctx.fillStyle='#16161e';ctx.font=`800 ${Math.round(s*1.5)}px system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(table.card||bout.round+1),c[0],c[1]-s*.72);
}
function drawCat(c){
  const mv=c.state==='walk',[px,py]=P3(c.x,c.z,0),s=.62*k,d=cos(c.face)-sin(c.face)>=0?1:-1,ph=(t+c.ph)*7;
  ctx.save();ctx.translate(px,py);ctx.scale(d,1);ctx.fillStyle=ctx.strokeStyle=c.coat[1];ctx.lineCap='round';
  if(!mv){const hy=c.state==='groom'?-s*.42:-s*.66;ctx.beginPath();ctx.ellipse(0,-s*.32,s*.2,s*.3,0,0,7);ctx.fill();ctx.beginPath();ctx.arc(s*.08,hy,s*.13,0,7);ctx.fill();ctx.beginPath();ctx.moveTo(0,hy-s*.08);ctx.lineTo(s*.04,hy-s*.22);ctx.lineTo(s*.1,hy-s*.1);ctx.moveTo(s*.12,hy-s*.1);ctx.lineTo(s*.19,hy-s*.22);ctx.lineTo(s*.2,hy-s*.06);ctx.fill();ctx.lineWidth=s*.07;ctx.beginPath();ctx.moveTo(-s*.15,-s*.05);ctx.quadraticCurveTo(-s*.45,0,-s*.35,-s*.25);ctx.stroke();ctx.fillStyle=c.coat[2];ctx.beginPath();ctx.ellipse(s*.08,-s*.3,s*.08,s*.15,0,0,7);ctx.fill();}
  else{ctx.lineWidth=s*.07;for(const[lx,o]of[[-.22,0],[-.12,PI],[.16,PI],[.24,0]]){ctx.beginPath();ctx.moveTo(s*lx,-s*.2);ctx.lineTo(s*lx+sin(ph+o)*s*.07,0);ctx.stroke();}ctx.beginPath();ctx.ellipse(0,-s*.26,s*.32,s*.13,0,0,7);ctx.fill();ctx.beginPath();ctx.arc(s*.34,-s*.42,s*.12,0,7);ctx.fill();ctx.beginPath();ctx.moveTo(s*.27,-s*.5);ctx.lineTo(s*.29,-s*.64);ctx.lineTo(s*.35,-s*.52);ctx.moveTo(s*.38,-s*.52);ctx.lineTo(s*.45,-s*.62);ctx.lineTo(s*.45,-s*.46);ctx.fill();ctx.lineWidth=s*.06;ctx.beginPath();ctx.moveTo(-s*.3,-s*.3);ctx.quadraticCurveTo(-s*.55,-s*.5+sin(ph*.3)*s*.08,-s*.5,-s*.7);ctx.stroke();}
  ctx.restore();
}

function drawFloorItems(list){
  list.sort((a,b)=>a.d-b.d);
  for(const it of list){
    if(it.seat){
      // A chair and whoever belongs in it. Its back goes over them when we are behind it, unless they are on their feet.
      const q=it.seat,im=chairS[q.s],[x,y]=P3(q.x,q.z,0),w=im[0].width,h=im[0].height,p=q.who&&q.who.home&&q.who.pts?q.who:null,bk=q.s>1;
      ctx.drawImage(im[0],x-w/2,y-h*.72);if(!bk)ctx.drawImage(im[1],x-w/2,y-h*.72);
      if(p&&(!bk||p.sit))drawWhole(p,1);if(bk)ctx.drawImage(im[1],x-w/2,y-h*.72);if(p&&bk&&!p.sit)drawWhole(p,1);}
    else it.f();
  }
}
let ringList=[];
function draw(){
  if(shake>.03){const a=3.4*shake;cv.style.transform=`translate(${(a*sin(t*83)).toFixed(2)}px,${(a*cos(t*61)).toFixed(2)}px)`;cv.jar=true;}else if(cv.jar){cv.style.transform='';cv.jar=false;}
  reset(ctx);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.drawImage(groundC,0,0);
  for(const p of E.planes){const y=p.y*H;circ(p.x,y,1.4*DPR,'#e8ecff');if(p.ph%1<.15)circ(p.x-4*DPR,y,1.4*DPR,'#ff4a4a');}
  for(const w of WINDOWS){w.fade=Math.min(1,(w.fade===undefined?1:w.fade)+.05);const a=w.on?w.fade:1-w.fade;if(a<=.02)continue;const q=P3(w.w?w.u:-WALL,w.w?-WALL:w.u,w.h);if(q[1]<-3*k||q[0]<-2*k||q[0]>W+2*k)continue;
    (w.w?toPlaneZ:toPlaneX)(ctx,-WALL);ctx.globalAlpha=a*.85;ctx.fillStyle=w.col;ctx.fillRect(w.u+.03,w.h+.03,.94,1.49);ctx.fillStyle='rgba(20,12,24,.55)';ctx.fillRect(w.u+.03,w.h+1.52-w.blind*1.2,.94,w.blind*1.2);if(w.who){ctx.fillStyle='#140e18';ctx.beginPath();ctx.ellipse(w.u+.5,w.h+.62,.13,.15,0,0,7);ctx.fill();ctx.fillRect(w.u+.27,w.h,.46,.46);}ctx.fillStyle='#3a3040';ctx.fillRect(w.u+.48,w.h,.04,1.55);ctx.fillRect(w.u,w.h+.75,1,.04);ctx.globalAlpha=1;reset(ctx);}
  ctx.globalCompositeOperation='lighter';for(const n of NEON){ctx.globalAlpha=n.I;ctx.drawImage(n.c,n.x,n.y);}ctx.globalAlpha=1;
  const sp=P3(-WALL+.1,-2.2,0);for(const p of steam.p){ctx.globalAlpha=.017*sin(p.a*PI);const r=(.3+1.1*p.a)*k*p.s;ctx.fillStyle='#8a86b0';ctx.beginPath();ctx.arc(sp[0]+p.x*k,sp[1]-p.y*kh,r,0,7);ctx.fill();}ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  // Sort everybody into behind the ring, in it, and in front of it. The ring's own list is of parts of bodies.
  const back=[],front=[],ring=[],L=[],place=(x,z,o)=>(x<-AP+.05&&z<AP-.4||z<-AP+.05&&x<AP-.4?back:front).push(o);
  // Depth on the lot. The long table needs telling who is in front of it and who is behind.
  const D0=TX+1.6+TZ-.4,atTable=x=>x>TX-.7&&x<TX+TW+.5,fd=(x,z)=>atTable(x)&&z>TZ+.3&&z<TZ+2.2?Math.max(x+z,D0+.3+(z-TZ)*.5):atTable(x)&&z<TZ-.3&&z>AP?Math.min(x+z,D0-.05):x+z;
  const behindWall=(x,z)=>x<-WALL+.02?0:z<-WALL+.02?1:-1,clipped=(x,z,f)=>{const dr=behindWall(x,z);return dr<0?f:()=>{ctx.save();doorClip(dr);f();ctx.restore();};};
  const floorP=(p,lod)=>place(p.x,p.z,{d:fd(p.x,p.z),f:clipped(p.x,p.z,()=>drawWhole(p,lod))});
  for(const q of spots)if(!q.stand)(q.s<2?back:front).push({d:q.x+q.z,seat:q});
  for(const p of crowd)if(p.pts&&(!p.home||p.seat.stand))floorP(p,1);
  if(E.vendor&&E.vendor.pts)floorP(E.vendor,1);
  for(const c of E.cats)place(c.x,c.z,{d:fd(c.x,c.z),f:()=>drawCat(c)});
  for(const p of[boxers[0],boxers[1],ref,...seconds,mopper,...officials]){
    if(!p||p.away||!p.pts||p.sit&&p.seatI!==undefined)continue;
    if(p.cx){
      // Halfway through the ropes: what is outside them is drawn after them.
      const o=[],rs=p.cx.rs,out=[];partsOf(p,o);for(const q of o)((rs===3?partMid(q)[1]:partMid(q)[0])>RS?out:L).push(q);
      front.push({d:p.x+p.z+.3,f:()=>{out.sort((a,b)=>a.d-b.d);for(const q of out)drawPart(q,0);}});
    }else if(p.h>PH-.15&&inRopes(p)){ring.push(p);partsOf(p,L);}
    else floorP(p,0);
  }
  // The officials' chairs stay where they are, with whoever is sitting in them.
  for(let i=0;i<5;i++){const x=tableSeat(i),o=officials.find(p=>p.seatI===i&&p.sit&&!p.away&&p.pts);front.push({d:D0+.63+i*.001,f:()=>{const im=chairS[3],[cx,cy]=P3(x,SEATZ,0);ctx.drawImage(im[0],cx-im[0].width/2,cy-im[0].height*.72);if(o)drawWhole(o,0);ctx.drawImage(im[1],cx-im[0].width/2,cy-im[0].height*.72);}});}
  front.push({d:D0,f:drawTable});
  for(const q of props){
    if(q.hidden||q.worn||!(q.kind==='robe'?q.top:q.pos))continue;
    const m=q.kind==='robe'?mix3(mix3(q.top[0],q.top[1],.5),mix3(q.bot[0],q.bot[1],.5),.5):q.pos,f=()=>drawProp(q);
    if(m[2]>PH-.3&&Math.abs(m[0])<RS+.05&&Math.abs(m[1])<RS+.05)L.push({d:(m[0]+m[1])*KH-(q.kind==='stool'?.1:0),f});
    else place(m[0],m[1],{d:fd(m[0],m[1])+.01,f:clipped(m[0],m[1],f)});
  }
  drawFloorItems(back);
  ctx.drawImage(ringC,0,0);
  // Drips and sweat on the canvas, then shadows.
  toGround(ctx,PH);ctx.fillStyle='#7a1a20';for(const s of stains){ctx.globalAlpha=clamp(s.a,0,1)*.8;ctx.beginPath();ctx.arc(s.x,s.z,s.r,0,7);ctx.fill();}ctx.globalAlpha=1;reset(ctx);
  for(const p of ring)bodyShadows(p);
  for(const L of LIGHTS)if(L.I<.97){toGround(ctx,PH);ctx.globalAlpha=.16*(1-L.I);ctx.fillStyle='#04040e';ctx.fillRect(-AP,-AP,2*AP,2*AP);ctx.globalAlpha=1;reset(ctx);}
  drawPost(-1,-1,'#d8d8e4');drawRopes(false);
  // Everyone in the ring, part by part, with the side posts and stools among them.
  L.push({d:0,f:()=>drawPost(-1,1,RED)},{d:0,f:()=>drawPost(1,-1,BLUE)});
  L.sort((a,b)=>a.d-b.d);for(const q of L)q.f?q.f():drawPart(q,0);for(const p of ring)if(p.has)extras(p);
  for(const p of parts){const q=pr([p.x,p.z,p.h]);circ(q[0],q[1],p.r*kr,p.kind==='blood'?'#b3121e':'rgba(236,244,255,.8)');}
  // Where a punch has just landed: a burst of short spikes and a ring, bigger for a bigger punch, duller on a guard.
  for(const f of hits){
    const u=f.t/f.d,q=pr(f.p),blk=f.kind==='block',F=Math.min(f.F,1.9),R=(.06+.17*F)*kr,n=blk?5:6+Math.round(F*3),r0=R*(.28+.75*u),col=blk?'#c5cde6':u<.35?'#ffffff':'#ffe6a8';
    ctx.globalAlpha=(1-u*u)*(blk?.6:.95);ctx.fillStyle=ctx.strokeStyle=col;ctx.beginPath();
    for(let i=0;i<n;i++){const a=f.rot+i/n*2*PI,c=cos(a),s=sin(a)*.86,l=R*(i%2?.55:1)*(1-.45*u),w=R*.11*(1-.5*u);ctx.moveTo(q[0]+c*r0-s*w,q[1]+s*r0+c*w);ctx.lineTo(q[0]+c*(r0+l),q[1]+s*(r0+l));ctx.lineTo(q[0]+c*r0+s*w,q[1]+s*r0-c*w);}
    ctx.fill();
    if(!blk){ctx.lineWidth=Math.max(.5,R*.1*(1-u));ctx.beginPath();ctx.ellipse(q[0],q[1],R*(.35+.8*u),R*(.35+.8*u)*.86,0,0,7);ctx.stroke();if(u<.3){ctx.globalAlpha=.9*(1-u/.3);circ(q[0],q[1],R*.36,'#ffffff');}}
    ctx.globalAlpha=1;
  }
  drawRopes(true);drawPost(1,1,'#d8d8e4');
  drawFloorItems(front);drawCard();
  // Beams from the floodlights, hung with dust, and phones going off in the crowd.
  ctx.globalCompositeOperation='lighter';
  for(const l of LIGHTS.slice(0,2)){if(l.I<.05)continue;const h=P3(l.x,l.z,l.h),a=P3(-RS,RS,PH),b=P3(RS,-RS,PH),m=P3(0,0,PH),g=ctx.createLinearGradient(h[0],h[1],m[0],m[1]);g.addColorStop(0,`rgba(255,228,186,${(.13*l.I).toFixed(3)})`);g.addColorStop(1,'rgba(255,228,186,0)');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(h[0],h[1]);ctx.lineTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.closePath();ctx.fill();
    const r=.8*k,c=ctx.createRadialGradient(h[0],h[1],0,h[0],h[1],r);c.addColorStop(0,`rgba(255,244,216,${(.9*l.I).toFixed(3)})`);c.addColorStop(.3,`rgba(255,220,170,${(.3*l.I).toFixed(3)})`);c.addColorStop(1,'rgba(255,220,170,0)');if(h[1]>-r){ctx.fillStyle=c;ctx.fillRect(h[0]-r,h[1]-r,2*r,2*r);}}
  for(const f of E.flashes){const p=f.p.pts&&f.p.pts[10];if(!p)continue;const q=pr(p),r=kr*.5,a=.8*(1-f.t/.16),c=ctx.createRadialGradient(q[0],q[1],0,q[0],q[1],r);c.addColorStop(0,`rgba(235,242,255,${a})`);c.addColorStop(.2,`rgba(200,220,255,${a*.4})`);c.addColorStop(1,'rgba(200,220,255,0)');ctx.fillStyle=c;ctx.fillRect(q[0]-r,q[1]-r,2*r,2*r);}
  ctx.globalCompositeOperation='source-over';
  for(const l of E.leaves){const[x,y]=P3(l.x,l.z,l.h);ctx.save();ctx.translate(x,y);ctx.rotate(l.ph);ctx.fillStyle=l.col;if(l.paper)ctx.fillRect(-.07*k,-.05*k,.14*k,.1*k);else{ctx.beginPath();ctx.ellipse(0,0,.07*k,.035*k,0,0,7);ctx.fill();}ctx.restore();}
  for(const b of E.bats){const[px,py]=P3(b.x,b.z,b.h),u=sin(b.ph),s=.26*k;ctx.fillStyle='#05050c';ctx.beginPath();ctx.moveTo(px,py);ctx.quadraticCurveTo(px-s*.5,py-s*u,px-s,py-s*.3*u);ctx.quadraticCurveTo(px-s*.5,py+s*.1,px,py+s*.15);ctx.quadraticCurveTo(px+s*.5,py+s*.1,px+s,py-s*.3*u);ctx.quadraticCurveTo(px+s*.5,py-s*u,px,py);ctx.fill();}
}

/* ---------- the overlay ---------- */
let scoreDirty=true,lastClock='';const scoreEl=document.getElementById('score');
function updateUI(){
  NightCity.stats({bouts:stats.bouts,rounds:stats.rounds,landed:stats.landed,downs:stats.downs});
  if(!scoreEl||!boxers[0])return;
  if(scoreDirty){
    scoreDirty=false;scoreEl.textContent='';
    const nm=(b)=>{const w=document.createElement('span');w.className='team';const d=document.createElement('i');d.style.background=b.col;const e=document.createElement('b');e.style.color=b.col;e.textContent=b.name;w.append(d,e);return w;},m=document.createElement('span');m.className='to';m.id='roundClock';
    scoreEl.append(nm(boxers[0]),m,nm(boxers[1]));lastClock='';scoreEl.title=`${cap(bout.div[0])}, ${bout.rounds} rounds`;
  }
  const B=bout,p=B.phase,s=n=>String(Math.max(0,Math.ceil(n))).padStart(2,'0');
  const c=p==='round'?(B.cnt&&B.cnt.n?`Count ${Math.min(10,B.cnt.n)}`:`R${B.round}/${B.rounds} 0:${s(Math.min(59,B.clock))}`):p==='break'?`Rest 0:${s(B.brk-B.T)}`:p==='walkon'||p==='intro'?'vs':p==='stopped'?B.how:p==='verdict'||p==='cards'?'Decision':'vs';
  if(c!==lastClock){lastClock=c;document.getElementById('roundClock').textContent=c;}
}

/* ---------- start ---------- */
// ?debug exposes the live state for poking at in the console.
if(DEBUG)window.BX={dbg,hits,impact,proj:P3,WALL,AP,RS,PH,props,movers,spots,tok,officials,stools,ropes,GATE,offScreen,locOf,get paused(){return NightCity.paused;},pause(){NightCity.paused=true;},resume(){NightCity.paused=false;},boxers,bout,ref,judges,seconds,doctor,keeper,mopper,crowd,stats,E,mood,SCHED,PUNCH,STYLES,DIVISIONS,GUARDS,get t(){return t;},
  stepOnce(){update(1/60);},
  run(s){for(let i=0;i<s*60;i++)update(1/60);draw();NightCity.refresh();},step(s){for(let i=0;i<s*60;i++)update(1/60);},draw,
  fire(e){return SPAWN[e]&&SPAWN[e]();},
  skip(){for(let i=0;i<60*200&&!(bout.phase==='round'&&bout.clock<58);i++)update(1/60);},
  down(kind,side){const o=boxers[side||0],b=other(o);if(!o||o.act!=='box')return false;o.dmg+=8;goDown(b,o,kind||'timber',1.3,kind==='spin'?1:0);return true;},
  throwIt(k,side){const b=boxers[side||0];return throwPunch(b,other(b),k);},
  // Throw a punch that is sure to land clean at its usual force, for looking at what a hit does.
  // Have a boxer do one of the moves in MOVEN now. For the two counters the other boxer throws the jab to counter.
  special(k,side){const b=boxers[side||0],o=other(b);if(b.act!=='box'||!MOVEN[k])return false;if(!b.moves.includes(k))b.moves.push(k);b.force=k;b.spec=null;b.q=[];if(k==='xc'||k==='pull'){b.see=null;b.dfn=null;dropPunches(b);throwPunch(o,b,'jab');}return true;},
  landIt(k,side){const b=boxers[side||0];if(!throwPunch(b,other(b),k))return false;b.last.sure=true;return true;},
  // Enlarge the scene around a point, for checking poses. zoom() with nothing goes back.
  zoom(x,z,h,f){ZOOM=f?[x,z,h,f]:null;build();draw();},
  state(){return{t:+t.toFixed(1),phase:bout.phase,round:bout.round,clock:+bout.clock.toFixed(1),boxers:boxers.map(b=>b&&{name:b.name,style:b.style,guard:b.guard,act:b.act,fatigue:+b.fatigue.toFixed(2),dmg:+b.dmg.toFixed(1),thrown:b.tot.thrown,landed:b.tot.landed,downs:b.downs,inj:b.inj}),crowd:crowd.length,stats};}};
build();
newBout();
// Reduced motion: let the fight get going out of sight, then show one still frame of it.
if(RM)for(let i=0;i<60*140&&!(bout.phase==='round'&&bout.clock<46);i++)update(1/60);
else update(1/60);
NightCity.run({step:1/60,update,draw,ui:updateUI});
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{build();draw();},200);});
})();
