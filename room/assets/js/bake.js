/* Room baker: works out what the camera sees of the room, once per light.
   main.js describes the room as boxes and small voxel models, with its materials and lights, and asks for the picture a few
   rows at a time. For every pixel a ray finds the surface, and each light's share of the light on it goes to that light's
   own layer, with its shadows. main.js then stacks the layers and fades each one on its own, so a lamp can flicker without
   anything being worked out again. This file runs in a worker, or on the page itself where workers are not allowed.
   Nothing here draws from the shared generator: detail comes from a hash of its position mixed with the seed. */
(()=>{
'use strict';
function make(sc){
  const M=sc.mats,L=sc.lights,G=sc.groups,SALT=sc.salt|0,EXP=sc.exp,AMB=sc.amb,REST=sc.rest;
  const h3=(a,b,c)=>{let h=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul((c|0)+SALT,2246822519);h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return(h>>>0)/4294967296;};
  // The last hit: distance, material, the axis and sign of the face, and the voxel when it was one.
  let hM=0,hAx=0,hV=null,hIx=0,hIy=0,hIz=0,vT=0,vM=0,vAx=0,vIx=0,vIy=0,vIz=0;

  /* ---------- finding what a ray hits ---------- */
  // Boxes and voxel models are sorted into a grid of cells, and a ray only looks at the cells it passes through.
  function vox(V,ox,oy,oz,dx,dy,dz,idx,idy,idz,tn,ax,best){
    const s=V.s,nx=V.nx,ny=V.ny,nz=V.nz,D=V.d;
    let t=tn>0?tn:0,skip=tn<=0;
    const e=t+1e-5;
    let ix=Math.floor((ox+dx*e-V.x)/s),iy=Math.floor((oy+dy*e-V.y)/s),iz=Math.floor((oz+dz*e-V.z)/s);
    ix=ix<0?0:ix>=nx?nx-1:ix;iy=iy<0?0:iy>=ny?ny-1:iy;iz=iz<0?0:iz>=nz?nz-1:iz;
    const sx=dx>0?1:-1,sy=dy>0?1:-1,sz=dz>0?1:-1;
    let tmx=(V.x+(ix+(dx>0?1:0))*s-ox)*idx,tmy=(V.y+(iy+(dy>0?1:0))*s-oy)*idy,tmz=(V.z+(iz+(dz>0?1:0))*s-oz)*idz;
    const tdx=s*Math.abs(idx),tdy=s*Math.abs(idy),tdz=s*Math.abs(idz);
    for(;;){
      const m=D[ix+nx*(iy+ny*iz)];
      if(m){if(!skip){if(t>1e-7){vT=t;vM=m;vAx=ax;vIx=ix;vIy=iy;vIz=iz;return true;}}}
      else skip=false;
      if(tmx<tmy&&tmx<tmz){t=tmx;tmx+=tdx;ix+=sx;ax=0;if(ix<0||ix>=nx)return false;}
      else if(tmy<tmz){t=tmy;tmy+=tdy;iy+=sy;ax=1;if(iy<0||iy>=ny)return false;}
      else{t=tmz;tmz+=tdz;iz+=sz;ax=2;if(iz<0||iz>=nz)return false;}
      if(t>=best)return false;
    }
  }
  function accel(BX,VX,bd,cs){
    const nB=BX.length/7,nP=nB+VX.length,A=new Float32Array(nP*6);
    for(let i=0;i<nB;i++)for(let k=0;k<6;k++)A[i*6+k]=BX[i*7+k];
    VX.forEach((v,i)=>{const a=(nB+i)*6;A[a]=v.x;A[a+1]=v.y;A[a+2]=v.z;A[a+3]=v.x+v.nx*v.s;A[a+4]=v.y+v.ny*v.s;A[a+5]=v.z+v.nz*v.s;});
    const gx=Math.max(1,Math.ceil((bd[3]-bd[0])/cs)),gy=Math.max(1,Math.ceil((bd[4]-bd[1])/cs)),gz=Math.max(1,Math.ceil((bd[5]-bd[2])/cs));
    const cl=(v,n)=>v<0?0:v>=n?n-1:v;
    const each=(p,f)=>{
      const a=p*6,x0=cl(Math.floor((A[a]-bd[0])/cs),gx),x1=cl(Math.floor((A[a+3]-bd[0])/cs),gx),y0=cl(Math.floor((A[a+1]-bd[1])/cs),gy),y1=cl(Math.floor((A[a+4]-bd[1])/cs),gy),z0=cl(Math.floor((A[a+2]-bd[2])/cs),gz),z1=cl(Math.floor((A[a+5]-bd[2])/cs),gz);
      for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)f(x+gx*(y+gy*z));
    };
    const CS=new Int32Array(gx*gy*gz+1);
    for(let p=0;p<nP;p++)each(p,c=>CS[c+1]++);
    for(let c=0;c<gx*gy*gz;c++)CS[c+1]+=CS[c];
    const CI=new Int32Array(CS[gx*gy*gz]),fill=new Int32Array(gx*gy*gz);
    for(let p=0;p<nP;p++)each(p,c=>{CI[CS[c]+fill[c]++]=p;});
    const stamp=new Int32Array(nP);let rid=0;
    // Returns the distance to the nearest surface, or -1. With any set, the first surface found will do.
    return function trace(ox,oy,oz,dx,dy,dz,tmax,any){
      if(dx===0)dx=1e-12;if(dy===0)dy=1e-12;if(dz===0)dz=1e-12;
      const idx=1/dx,idy=1/dy,idz=1/dz;
      let t0=0,t1=tmax,a,b;
      a=(bd[0]-ox)*idx;b=(bd[3]-ox)*idx;if(a>b){const q=a;a=b;b=q;}if(a>t0)t0=a;if(b<t1)t1=b;
      a=(bd[1]-oy)*idy;b=(bd[4]-oy)*idy;if(a>b){const q=a;a=b;b=q;}if(a>t0)t0=a;if(b<t1)t1=b;
      a=(bd[2]-oz)*idz;b=(bd[5]-oz)*idz;if(a>b){const q=a;a=b;b=q;}if(a>t0)t0=a;if(b<t1)t1=b;
      if(t0>t1)return -1;
      rid++;
      const e=t0+1e-6;
      let ix=cl(Math.floor((ox+dx*e-bd[0])/cs),gx),iy=cl(Math.floor((oy+dy*e-bd[1])/cs),gy),iz=cl(Math.floor((oz+dz*e-bd[2])/cs),gz);
      const sx=dx>0?1:-1,sy=dy>0?1:-1,sz=dz>0?1:-1;
      let tmx=(bd[0]+(ix+(dx>0?1:0))*cs-ox)*idx,tmy=(bd[1]+(iy+(dy>0?1:0))*cs-oy)*idy,tmz=(bd[2]+(iz+(dz>0?1:0))*cs-oz)*idz;
      const tdx=cs*Math.abs(idx),tdy=cs*Math.abs(idy),tdz=cs*Math.abs(idz);
      let best=t1,hit=false;
      for(;;){
        const c=ix+gx*(iy+gy*iz);
        for(let k=CS[c],ke=CS[c+1];k<ke;k++){
          const p=CI[k];if(stamp[p]===rid)continue;stamp[p]=rid;
          const a6=p*6;
          let tn=(A[a6]-ox)*idx,tf=(A[a6+3]-ox)*idx,ax=0,u,w;if(tn>tf){u=tn;tn=tf;tf=u;}
          u=(A[a6+1]-oy)*idy;w=(A[a6+4]-oy)*idy;if(u>w){const q=u;u=w;w=q;}if(u>tn){tn=u;ax=1;}if(w<tf)tf=w;
          u=(A[a6+2]-oz)*idz;w=(A[a6+5]-oz)*idz;if(u>w){const q=u;u=w;w=q;}if(u>tn){tn=u;ax=2;}if(w<tf)tf=w;
          if(tn>tf||tf<=1e-7||tn>=best)continue;
          if(p<nB){
            if(tn<=1e-7)continue;
            best=tn;hM=BX[p*7+6];hAx=ax;hV=null;hit=true;if(any)return best;
          }else{
            const V=VX[p-nB];
            if(vox(V,ox,oy,oz,dx,dy,dz,idx,idy,idz,tn,ax,best<tf?best:tf)&&vT<best){
              best=vT;hM=vM;hAx=vAx;hV=V;hIx=vIx;hIy=vIy;hIz=vIz;hit=true;if(any)return best;
            }
          }
        }
        const tc=tmx<tmy?(tmx<tmz?tmx:tmz):(tmy<tmz?tmy:tmz);
        if(best<=tc)break;
        if(tmx<tmy&&tmx<tmz){tmx+=tdx;ix+=sx;if(ix<0||ix>=gx)break;}
        else if(tmy<tmz){tmy+=tdy;iy+=sy;if(iy<0||iy>=gy)break;}
        else{tmz+=tdz;iz+=sz;if(iz<0||iz>=gz)break;}
      }
      return hit?best:-1;
    };
  }
  const trace=accel(sc.boxes,sc.vox,sc.bounds,.3);
  const traceFg=accel(sc.fgBoxes,sc.fgVox,sc.fgBounds,.3);

  /* ---------- materials ---------- */
  // Every surface is painted in small squares fixed to the room, not to the screen, so they shrink with distance.
  let aR=0,aG=0,aB=0;
  const mixc=(c,d,k)=>{aR=c[0]+(d[0]-c[0])*k;aG=c[1]+(d[1]-c[1])*k;aB=c[2]+(d[2]-c[2])*k;};
  function tex(m,x,y,z,ax){
    const k=m.k||.04,ix=Math.floor(x/k),iy=Math.floor(y/k),iz=Math.floor(z/k),c=m.c,h=h3(ix,iy,iz);
    let s=1;
    switch(m.t){
      case'wood':{
        // Planks run along z, each with its own tone, with a dark joint between them.
        const pw=m.pw||.15,pi=Math.floor(x/pw),pj=Math.floor((z+h3(pi,7,1)*1.6)/1.6),tone=h3(pi,pj,2);
        mixc(c,m.c2,tone);s=.8+.3*h3(ix,0,Math.floor(z/(k*5)))+.1*h;
        if(x-pi*pw<k*.55)s*=.4;
        break;
      }
      case'rug':{
        // A carpet, mirrored about both of its middles: a border of bands, a lattice of diamonds and a medallion.
        const p=m.p,ux=Math.abs(x-p[0]),uz=Math.abs(z-p[1]),u=ux/p[2],v=uz/p[3],iu=Math.floor(ux/k),iv=Math.floor(uz/k),e=Math.max(u,v),P=m.pal;
        let j;
        if(e>.97)j=(iu+iv)&1?0:3;
        else if(e>.8){const b=Math.floor((1-e)/.17*5);j=b===0||b===4?1:b===2?((iu+iv)%6<3?2:0):3;}
        else{
          const r=Math.hypot(u*p[2],v*p[3])/Math.min(p[2],p[3]);
          if(r<.42){const ring=Math.floor(r*14);j=ring%3===0?1:ring%3===1?2:(iu%4<2)!==(iv%4<2)?0:3;}
          else{const d1=(iu+iv)%14,d2=(iu-iv+1400)%14;j=d1<1||d2<1?1:d1<2||d2<2?3:h3(Math.floor((iu+iv)/14),Math.floor((iu-iv+1400)/14),5)<.5?0:(d1+d2)%5<2?2:0;}
        }
        const q=P[j];aR=q[0];aG=q[1];aB=q[2];s=.78+.44*h;break;
      }
      case'knit':mixc(c,m.c2,(ix+iy+iz)&1?.85:.1);s=.86+.28*h;break;
      case'stripe':{const a=m.p[0],v=a===0?x:a===1?y:z;mixc(c,m.c2,Math.floor(v/m.p[1])&1);s=.9+.2*h;break;}
      case'books':{const a=m.p[0],v=a===0?x:a===1?y:z,i=Math.floor(v/m.p[1]+h3(Math.floor(v/.3),3,3)*2),q=m.pal[Math.floor(h3(i,11,m.p[2]|0)*m.pal.length)];aR=q[0];aG=q[1];aB=q[2];s=(v/m.p[1]-Math.floor(v/m.p[1])<.14?.5:1)*(.85+.3*h);break;}
      case'frame':{
        // A picture: a pale frame round a few blocks of colour.
        const p=m.p,u=((p[0]===0?z:x)-p[1])/p[3],v=(y-p[2])/p[4];
        if(ax!==p[0]||Math.abs(u)>1||Math.abs(v)>1){aR=c[0]*.6;aG=c[1]*.6;aB=c[2]*.6;}
        else if(Math.abs(u)>1-p[5]/p[3]||Math.abs(v)>1-p[5]/p[4]){aR=c[0];aG=c[1];aB=c[2];}
        else{const n=m.p[6],q=m.pal[Math.floor(h3(Math.floor((u+1)*n),Math.floor((v+1)*n*p[4]/p[3]),p[7]|0)*m.pal.length)];aR=q[0];aG=q[1];aB=q[2];}
        s=.9+.2*h;break;
      }
      case'cone':{
        // A loudspeaker: a dark cone with a pale surround and a dust cap, and a tweeter above it.
        const p=m.p,u=p[0]===0?z:x;aR=c[0];aG=c[1];aB=c[2];s=.85+.3*h;
        if(ax===p[0]){
          const r=Math.hypot(u-p[1],y-p[2])/p[3],r2=Math.hypot(u-p[1],y-p[4])/p[5];
          if(r<1){const q=r<.28?m.c2:r>.8?m.c3:m.c4;aR=q[0];aG=q[1];aB=q[2];s=r<.28?1:r>.8?1:.7+.5*r;}
          else if(r2<1){const q=r2<.5?m.c2:m.c4;aR=q[0];aG=q[1];aB=q[2];s=1;}
        }
        break;
      }
      case'leaf':mixc(c,m.c2,h);s=.75+.5*h3(ix,iz,iy+9);break;
      case'wall':{const K=m.K||.42;mixc(c,m.c2||c,h3(Math.floor(x/K),Math.floor(y/K),Math.floor(z/K)));s=1+(m.a||.2)*(h-.5);break;}
      default:aR=c[0];aG=c[1];aB=c[2];s=1+(m.a||.16)*(h-.5);
    }
    aR*=s;aG*=s;aB*=s;
  }

  /* ---------- light ---------- */
  let rs=1;
  const rnd=()=>{rs^=rs<<13;rs^=rs>>>17;rs^=rs<<5;return(rs>>>0)/4294967296;};
  let ux=0,uy=0,uz=0;
  const sphere=()=>{const z=1-2*rnd(),r=Math.sqrt(1-z*z),a=6.2831853*rnd();ux=r*Math.cos(a);uy=r*Math.sin(a);uz=z;};
  const acc=new Float32Array(G*3);
  const OUT=sc.bounds[5]+50;
  // A voxel model is lit as if it were round: the normal leans away from the voxels around the one that was hit.
  function soft(V,ix,iy,iz,n){
    const nx=V.nx,ny=V.ny,nz=V.nz,D=V.d;let gx=0,gy=0,gz=0;
    for(let c=-1;c<=1;c++){const z=iz+c;if(z<0||z>=nz)continue;for(let b=-1;b<=1;b++){const y=iy+b;if(y<0||y>=ny)continue;for(let a=-1;a<=1;a++){const x=ix+a;if(x<0||x>=nx)continue;if(D[x+nx*(y+ny*z)]){gx+=a;gy+=b;gz+=c;}}}}
    const l=Math.hypot(gx,gy,gz);if(l>.01){n[0]-=1.5*gx/l;n[1]-=1.5*gy/l;n[2]-=1.5*gz/l;}
    const q=Math.hypot(n[0],n[1],n[2]);n[0]/=q;n[1]/=q;n[2]/=q;
  }
  const N3=[0,0,0];
  // The light from the hallway comes through the doorway, and main.js cuts it down as the door swings and people
  // stand in it. For that it needs to know where each pixel's light crossed the doorway: across it (dU) and up it (dV).
  const DOOR=L.find(l=>l.door)||null;
  let dU=0,dV=0,dHas=0;
  function cross(ox,oy,oz,dx,dy,dz){
    const D=DOOR.door,tt=(D.z-oz)/dz;if(!(tt>0))return;
    const u=(ox+dx*tt-D.x0)/D.w,v=(oy+dy*tt)/D.h;if(u<-.05||u>1.05||v<-.05||v>1.05)return;
    dU=u;dV=v;dHas=1;
  }
  // Light on the point (x, y, z) that a ray along (vx, vy, vz) has just hit. Each light adds to its own group in acc.
  function shade(x,y,z,vx,vy,vz,q){
    const m=M[hM],ax=hAx,V=hV,sg=(ax===0?vx:ax===1?vy:vz)>0?-1:1;
    const gx=ax===0?sg:0,gy=ax===1?sg:0,gz=ax===2?sg:0;
    N3[0]=gx;N3[1]=gy;N3[2]=gz;
    if(V){soft(V,hIx,hIy,hIz,N3);tex(m,V.x+(hIx+.5)*V.s,V.y+(hIy+.5)*V.s,V.z+(hIz+.5)*V.s,ax);}
    else{const k=(m.k||.04)*.5;tex(m,x-gx*k,y-gy*k,z-gz*k,ax);}
    // Whatever glows shows its own light and nothing else.
    if(m.em){const g=m.g*3;acc[g]+=m.em[0];acc[g+1]+=m.em[1];acc[g+2]+=m.em[2];return;}
    const nx=N3[0],ny=N3[1],nz=N3[2],cr=aR,cg=aG,cb=aB,off=V?V.s*.35+.002:.002;
    // Light is looked for from a little above a voxel model, so its own small bumps do not put it in shadow.
    const lift=V?V.s*1.6:0,px=x+gx*off+nx*lift,py=y+gy*off+ny*lift,pz=z+gz*off+nz*lift;
    // How open the point is to the room around it, for the light that has no one direction.
    const na=q?4:2;let open=0;
    for(let i=0;i<na;i++){sphere();let dx=nx+ux,dy=ny+uy,dz=nz+uz;const l=Math.hypot(dx,dy,dz)||1;dx/=l;dy/=l;dz/=l;if(dx*gx+dy*gy+dz*gz<.02||trace(px,py,pz,dx,dy,dz,.55,true)<0)open++;}
    const ao=.3+.7*open/na;
    acc[0]+=cr*AMB[0]*ao;acc[1]+=cg*AMB[1]*ao;acc[2]+=cb*AMB[2]*ao;
    for(let li=0;li<L.length;li++){
      const l=L[li],g=l.g*3,c=l.c;let r=0,gg=0,b=0;
      if(l.t==='dir'){
        const d=l.d,cs=-(nx*d[0]+ny*d[1]+nz*d[2]);let k=(l.amb||0)*ao;
        if(cs>0){
          const n=q?l.n:1;let vis=0;
          for(let i=0;i<n;i++){sphere();if(trace(px,py,pz,-d[0]+ux*l.sp,-d[1]+uy*l.sp,-d[2]+uz*l.sp,OUT,true)<0)vis++;}
          k+=cs*vis/n;
        }
        if(k<=0)continue;r=c[0]*k;gg=c[1]*k;b=c[2]*k;
      }else if(l.t==='pt'){
        const p=l.p,dx0=p[0]-px,dy0=p[1]-py,dz0=p[2]-pz,d2=dx0*dx0+dy0*dy0+dz0*dz0,R2=l.R*l.R;
        if(d2>=R2)continue;
        const win=(1-d2/R2)*(1-d2/R2),d=Math.sqrt(d2),cs=(nx*dx0+ny*dy0+nz*dz0)/d;
        let k=l.amb*ao;
        if(cs>0){
          const n=q?l.n:1;let vis=0;
          for(let i=0;i<n;i++){sphere();const ex=dx0+ux*l.r,ey=dy0+uy*l.r,ez=dz0+uz*l.r,el=Math.hypot(ex,ey,ez);if(trace(px,py,pz,ex/el,ey/el,ez/el,el-l.r*1.2,true)<0)vis++;}
          k+=cs*vis/n;
          if(l.door&&vis)cross(px,py,pz,dx0,dy0,dz0);
        }
        k*=win/(d2+l.r*l.r+.01);r=c[0]*k;gg=c[1]*k;b=c[2]*k;
      }else if(l.t==='line'){
        const A=l.a,B=l.b,n=q?l.n:2;let k=0,ka=0;
        for(let i=0;i<n;i++){
          const f=(i+rnd())/n,dx0=A[0]+(B[0]-A[0])*f-px,dy0=A[1]+(B[1]-A[1])*f-py,dz0=A[2]+(B[2]-A[2])*f-pz,d2=dx0*dx0+dy0*dy0+dz0*dz0,d=Math.sqrt(d2),cs=(nx*dx0+ny*dy0+nz*dz0)/d;
          ka+=1/(d2+.6);
          if(cs>0&&trace(px,py,pz,dx0/d,dy0/d,dz0/d,d-.06,true)<0)k+=cs/(d2+.05);
        }
        k=(k+ka*l.amb*ao)*l.len/n;r=c[0]*k;gg=c[1]*k;b=c[2]*k;
      }else{
        // A window, as a sheet of light: blue or violet high up, warm from the streets low down.
        const a=l.ax,wa=l.a1-l.a0,wy=l.y1-l.y0;
        const cxw=a===0?l.pos:(l.a0+l.a1)/2,czw=a===0?(l.a0+l.a1)/2:l.pos,cyw=(l.y0+l.y1)/2;
        const D2=(cxw-px)*(cxw-px)+(cyw-py)*(cyw-py)+(czw-pz)*(czw-pz);
        const n=q?Math.max(2,Math.min(l.n,Math.round(l.n*wa*wy/D2*2))):1,ar=wa*wy/n;
        for(let i=0;i<n;i++){
          const u=l.a0+wa*(i+rnd())/n,yy=l.y0+wy*rnd(),dx0=(a===0?l.pos:u)-px,dy0=yy-py,dz0=(a===0?u:l.pos)-pz,d2=dx0*dx0+dy0*dy0+dz0*dz0,d=Math.sqrt(d2),cs=(nx*dx0+ny*dy0+nz*dz0)/d;
          if(cs<=0)continue;
          const cw=Math.abs(a===0?dx0:dz0)/d;
          if(trace(px,py,pz,dx0/d,dy0/d,dz0/d,d-.01,true)>=0)continue;
          const kk=cs*cw*ar/(3.1416*d2+.2),f=(yy-l.y0)/wy,c0=l.c0;
          r+=(c0[0]+(c[0]-c0[0])*f)*kk;gg+=(c0[1]+(c[1]-c0[1])*f)*kk;b+=(c0[2]+(c[2]-c0[2])*f)*kk;
        }
      }
      acc[g]+=cr*r;acc[g+1]+=cg*gg;acc[g+2]+=cb*b;
    }
    // A polished surface also mirrors the windows and whatever glows.
    if(m.gl){
      const d=2*(vx*gx+vy*gy+vz*gz),n=q?2:1,ro=m.ro||0;
      for(let i=0;i<n;i++){
        sphere();let rx=vx-d*gx+ux*ro,ry=vy-d*gy+uy*ro,rz=vz-d*gz+uz*ro;const l=Math.hypot(rx,ry,rz);rx/=l;ry/=l;rz/=l;
        if(rx*gx+ry*gy+rz*gz<.01)continue;
        const k=m.gl/n,t=trace(px,py,pz,rx,ry,rz,OUT,false);
        if(t<0){sky(rx,ry,rz);acc[0]+=sR*k;acc[1]+=sG*k;acc[2]+=sB*k;}
        else{const e=M[hM];if(e.em){const g=e.g*3;acc[g]+=e.em[0]*k;acc[g+1]+=e.em[1]*k;acc[g+2]+=e.em[2]*k;if(DOOR&&e.g===DOOR.g&&!dHas)cross(px,py,pz,rx,ry,rz);}}
      }
    }
  }
  // The colour of the night outside, in a given direction.
  let sR=0,sG=0,sB=0;
  const SK=sc.sky;
  function sky(dx,dy,dz){const f=Math.max(0,Math.min(1,.5+dy*1.6)),s=Math.max(0,Math.min(1,.5+dx*.8)),lo=SK[0],a=SK[1],b=SK[2];sR=lo[0]+(a[0]+(b[0]-a[0])*s-lo[0])*f;sG=lo[1]+(a[1]+(b[1]-a[1])*s-lo[1])*f;sB=lo[2]+(a[2]+(b[2]-a[2])*s-lo[2])*f;}

  /* ---------- the picture ---------- */
  const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  // job: the picture is W by H, with the camera's focal length fl and its centre (cx, cy) in pixels. Rows y0 to y1 are worked out.
  function band(job){
    const{W,y0,y1,q,fl,cx,cy}=job,n=(y1-y0)*W,C=job.cam,F=C.f,RT=C.r,UP=C.u,O=C.o;
    const out=[];for(let g=0;g<G;g++)out.push(new Uint8ClampedArray(n*4));
    const fg=new Uint8ClampedArray(n*4),em=new Uint8Array(n),du=new Uint8Array(n*2).fill(255),scr=[];
    const mark=()=>{du[i2]=Math.max(0,Math.min(254,Math.round(dU*254)));du[i2+1]=Math.max(0,Math.min(254,Math.round(dV*254)));};let i2=0;
    const enc=(v,d)=>v<=0?0:Math.sqrt(v>1?1:v)*255+d;
    for(let y=y0;y<y1;y++)for(let x=0;x<W;x++){
      const i=(y-y0)*W+x,i4=i*4,a=x+.5-cx,b=cy-(y+.5);
      let dx=F[0]*fl+RT[0]*a+UP[0]*b,dy=F[1]*fl+RT[1]*a+UP[1]*b,dz=F[2]*fl+RT[2]*a+UP[2]*b;
      const l=Math.hypot(dx,dy,dz);dx/=l;dy/=l;dz/=l;
      rs=(Math.imul(x+1,73856093)^Math.imul(y+1,19349663)^SALT)|1;rnd();rnd();
      const dth=(BAY[(y&3)*4+(x&3)]+.5)/16-.5;
      acc.fill(0);dHas=0;i2=i*2;
      const t=trace(O[0],O[1],O[2],dx,dy,dz,OUT,false);
      if(t>=0){
        const m=M[hM],hx=O[0]+dx*t,hy=O[1]+dy*t,hz=O[2]+dz*t;
        if(m.em)em[i]=m.g+1;
        if(m.scr){const s=m.scr,ex=hx-s.o[0],ey=hy-s.o[1],ez=hz-s.o[2];scr.push(y*W+x,(ex*s.u[0]+ey*s.u[1]+ez*s.u[2])/s.uu,(ex*s.v[0]+ey*s.v[1]+ez*s.v[2])/s.vv,s.id);}
        shade(hx,hy,hz,dx,dy,dz,q);
        if(dHas)mark();
        for(let g=0;g<G;g++){const o=out[g];o[i4]=enc(acc[g*3]*EXP,dth);o[i4+1]=enc(acc[g*3+1]*EXP,dth);o[i4+2]=enc(acc[g*3+2]*EXP,dth);o[i4+3]=255;}
      }else{
        // Through the glass to the night. The pane still mirrors, faintly, whatever glows in the room.
        const P=sc.panes;let bt=1e9,bn=0,bs=0;
        for(let k=0;k<P.length;k++){const p=P[k],tt=(p[1]-(p[0]===0?O[0]:O[2]))/(p[0]===0?dx:dz);if(tt>0&&tt<bt){bt=tt;bn=p[0];bs=p[2];}}
        if(bt<1e9){
          const gx=bn===0?bs:0,gz=bn===2?bs:0,d=2*(dx*gx+dz*gz),rx=dx-d*gx,rz=dz-d*gz,hx=O[0]+dx*bt-gx*.3,hy=O[1]+dy*bt,hz=O[2]+dz*bt-gz*.3;
          if(trace(hx,hy,hz,rx,dy,rz,OUT,false)>=0){const e=M[hM];if(e.em){const g=e.g*3,k=.1;acc[g]+=e.em[0]*k;acc[g+1]+=e.em[1]*k;acc[g+2]+=e.em[2]*k;if(DOOR&&e.g===DOOR.g){cross(hx,hy,hz,rx,dy,rz);if(dHas)mark();}}}
        }
        for(let g=1;g<G;g++){
          const r=enc(acc[g*3]*EXP,0),gg=enc(acc[g*3+1]*EXP,0),b2=enc(acc[g*3+2]*EXP,0),al=Math.max(r,gg,b2);
          if(al>1){const o=out[g],k=255/al;o[i4]=r*k;o[i4+1]=gg*k;o[i4+2]=b2*k;o[i4+3]=al;}
        }
      }
      // Whatever stands close to the camera goes to a layer of its own, lit as the room is at rest.
      const tf=traceFg(O[0],O[1],O[2],dx,dy,dz,t>=0?t:OUT,false);
      if(tf>=0){
        acc.fill(0);shade(O[0]+dx*tf,O[1]+dy*tf,O[2]+dz*tf,dx,dy,dz,0);
        let r=0,gg=0,b2=0;for(let g=0;g<G;g++){const w=REST[g];r+=acc[g*3]*w;gg+=acc[g*3+1]*w;b2+=acc[g*3+2]*w;}
        fg[i4]=enc(r*EXP,dth);fg[i4+1]=enc(gg*EXP,dth);fg[i4+2]=enc(b2*EXP,dth);fg[i4+3]=255;
      }
    }
    return{id:job.id,y0,y1,out,fg,em,du,scr:new Float32Array(scr)};
  }
  return{band};
}
if(typeof document==='undefined'){
  // A worker is given the whole list of pictures and takes every n-th band of each, so it never waits for the page.
  // Between bands it lets a message in, and a new list replaces the old one.
  let B=null,list=[],at=0,k=0,n=1;
  const ch=new MessageChannel();
  ch.port1.onmessage=()=>{
    const j=list[0];if(!j)return;
    const y0=(k+at*n)*j.rows;
    if(y0>=j.H){list.shift();at=0;ch.port2.postMessage(0);return;}
    at++;
    const r=B.band({...j,y0,y1:Math.min(j.H,y0+j.rows)});
    postMessage(r,r.out.map(o=>o.buffer).concat([r.fg.buffer,r.em.buffer,r.du.buffer,r.scr.buffer]));
    ch.port2.postMessage(0);
  };
  self.onmessage=e=>{
    const m=e.data;
    if(m.scene){B=make(m.scene);return;}
    list=m.jobs;at=0;k=m.k;n=m.n;ch.port2.postMessage(0);
  };
}else self.RoomBake={make};
})();
