'use strict';
// =====================================================================
//  Library of generic models (Y up, 1 unit = 1 m, object standing on y=0 unless said otherwise)
//  The models of the game itself go in game.js and reuse these bricks.
// =====================================================================
const EM=(c,e=1)=>({c,e});                  // emissive material
const GLASS=(c='#8fb8d8',a=0.45)=>({c,e:0.15,a}); // to put in an 'alpha' batch

// ---------- technical bricks ----------
function panelGrid(S,w,h,nx,ny,cell,frame,missing=null){ // panel (solar, window, screen) in the XY plane, facing +Z
  S.box(w,h,0.06,frame); const gw=w/nx, gh=h/ny, pad=Math.min(gw,gh)*0.07;
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){ if(missing&&missing(i,j)) continue;
    S.at([-w/2+gw*(i+.5),-h/2+gh*(j+.5),0.035],[0,0,0],1,()=>S.box(gw-pad*2,gh-pad*2,0.03,shade(cell,rnd(0.88,1.1)))); }
}
function truss(S,L,w,col,t=0.12){ // truss along X
  const c=[[w/2,w/2],[-w/2,w/2],[-w/2,-w/2],[w/2,-w/2]];
  for(const [y,z] of c) S.boxBetween([-L/2,y,z],[L/2,y,z],t,t,col);
  const n=Math.max(1,Math.round(L/w));
  for(let i=0;i<=n;i++){ const x=-L/2+L*i/n; for(let k=0;k<4;k++){ const a=c[k],b=c[(k+1)%4]; S.boxBetween([x,a[0],a[1]],[x,b[0],b[1]],t*.8,t*.8,col);
    if(i<n){ const x2=-L/2+L*(i+1)/n; S.boxBetween([x,a[0],a[1]],[x2,b[0],b[1]],t*.6,t*.6,shade(col,0.85)); } } }
}
function lamp(S,col='#ffae35',r=0.08,body='#383c43'){ S.cyl(r*.9,r,r*.6,6,body); S.at([0,r*.5,0],[0,0,0],1,()=>S.cyl(r*.6,r*.75,r*.5,6,EM(col,1))); }
function cable(S,a,b,sag,r,m,n=14){ let p0=a; for(let i=1;i<=n;i++){ const t=i/n; const p=add(lerp3(a,b,t),[0,-sag*4*t*(1-t),0]); S.tube(p0,p,r,5,m,false); p0=p; } }
function sparks(S,p,n,r,col='#fff1c4'){ // impact sparks (additive batch)
  const prev=S.cur; S.use('fx','add',{noShadow:1});
  for(let i=0;i<n;i++){ const d=norm([rnd(-1,1),rnd(-1,1),rnd(-1,1)]); const a=add(p,mul(d,rnd(0.05,r*0.3))); S.tube(a,add(a,mul(d,rnd(r*0.3,r))),rnd(0.012,0.02)*r/0.35,4,{c:col,e:1,a:1},false); }
  for(let k=0;k<3;k++) S.at(p,[0,0,0],1,()=>S.sphere(r*0.1*(k+1),1,{c:'#fff6dc',e:1,a:0.5/(k+1)}));
  S.cur=prev;
}
function gridLines(S,x0,x1,z0,z1,y,step,major,col='#8fe8ff'){ // build grid (additive)
  const prev=S.cur; S.use('grid','add',{noShadow:1});
  for(let x=x0;x<=x1+1e-6;x+=step){ const mj=Math.abs((x-x0)%major)<1e-6; S.at([x,y,(z0+z1)/2],[0,0,0],1,()=>S.box(mj?0.06:0.025,0.01,z1-z0,{c:col,e:1,a:mj?0.32:0.1})); }
  for(let z=z0;z<=z1+1e-6;z+=step){ const mj=Math.abs((z-z0)%major)<1e-6; S.at([(x0+x1)/2,y,z],[0,0,0],1,()=>S.box(x1-x0,0.01,mj?0.06:0.025,{c:col,e:1,a:mj?0.32:0.1})); }
  S.cur=prev;
}
function ghost(S,fn,col='#8fe8ff'){ // translucent placement ghost
  const prev=S.cur; S.use('ghost','alpha',{noShadow:1}); S.ovr={c:hex(col),e:0.45,a:0.33,j:0}; fn(); S.ovr=null; S.cur=prev;
}
function conveyor(S,a,b,o={}){ // conveyor belt between two points on the ground (y=0), optional items: o.items = [fn(S)…]
  const h=o.h||0.9, d=sub(b,a), L=len(d), dir=mul(d,1/L), ang=Math.atan2(dir[0],dir[2])*180/Math.PI;
  S.at(lerp3(a,b,0.5),[0,ang,0],1,()=>{
    S.at([0,h,0],[0,0,0],1,()=>{ S.box(1.1,0.18,L,o.belt||'#22252a'); for(const sx of[-1,1]) S.at([sx*0.62,0.06,0],[0,0,0],1,()=>S.box(0.14,0.34,L,o.frame||'#575d66',0.03)); });
    const n=Math.max(2,Math.floor(L/2)); for(let i=0;i<=n;i++){ const z=-L/2+L*i/n; for(const sx of[-1,1]) S.at([sx*0.55,h/2-0.05,z],[0,0,0],1,()=>S.box(0.1,h-0.1,0.1,'#383c43')); }
    if(o.items) o.items.forEach((it,i)=>{ const z=-L/2+L*(i+0.5)/o.items.length; S.at([rnd(-0.15,0.15),h+0.22,z],[0,rnd(0,360),0],1,()=>it(S)); });
  });
}

// ---------- nature ----------
function pineTree(S,h=6,leaf='#3f7a45',trunk='#6b4a33'){ S.at([0,h*0.12,0],[0,0,0],1,()=>S.cyl(h*0.04,h*0.055,h*0.24,6,trunk));
  for(let i=0;i<3;i++){ const r=h*(0.3-i*0.07), y=h*(0.3+i*0.2); S.at([0,y+h*0.12,0],[0,rnd(0,60),0],1,()=>S.cyl(0,r,h*0.36,7,{c:shade(leaf,1+i*0.08).c,j:0.06})); } }
function roundTree(S,h=5,leaf='#5d9a48',trunk='#6b4a33'){ S.at([0,h*0.25,0],[0,0,0],1,()=>S.cyl(h*0.05,h*0.07,h*0.5,6,trunk));
  S.at([0,h*0.68,0],[0,rnd(0,90),0],1,()=>S.rock(h*0.33,14,{c:leaf,j:0.08},[1,0.85,1],0.2));
  S.at([h*0.15,h*0.8,h*0.05],[0,0,0],1,()=>S.rock(h*0.2,10,{c:shade(leaf,1.1).c,j:0.08},[1,0.9,1],0.2)); }
function bush(S,r=0.6,col='#4f8a40'){ S.at([0,r*0.6,0],[0,rnd(0,90),0],1,()=>S.rock(r,10,{c:col,j:0.1},[1,0.7,1],0.25)); }
function rockPile(S,r=1,col='#8a8580'){ S.at([0,r*0.4,0],[0,rnd(0,90),0],1,()=>S.rock(r,10,{c:col,j:0.06},[1,0.65,1],0.3));
  S.at([r*0.9,r*0.2,r*0.3],[0,rnd(0,90),0],1,()=>S.rock(r*0.45,8,{c:col,j:0.06},[1,0.7,1],0.3)); }
function cloudPuff(S,r=4,col='#f4f6fa'){ for(let i=0;i<5;i++) S.at([rnd(-r,r),rnd(-r*0.15,r*0.25),rnd(-r*0.4,r*0.4)],[0,rnd(0,90),0],1,()=>S.rock(r*rnd(0.35,0.6),10,{c:col,j:0.03},[1,0.6,1],0.2)); }
function water(S,w,d,n,col='#3a8fc0',a=0.75){ // faceted water surface (alpha batch), at y=0
  const prev=S.cur; S.use('water','alpha',{noShadow:1});
  const P=(i,k)=>[-w/2+w*i/n,(vnoise(i*0.7,0,k*0.7)-0.5)*0.15,-d/2+d*k/n];
  for(let i=0;i<n;i++)for(let k=0;k<n;k++){ S.tri(P(i,k),P(i+1,k),P(i+1,k+1),{c:col,a,j:0.05}); S.tri(P(i,k),P(i+1,k+1),P(i,k+1),{c:col,a,j:0.05}); }
  S.cur=prev;
}

// ---------- objects ----------
function crate(S,s=1,col='#b08a5a',band='#6b4a33'){ S.at([0,s/2,0],[0,0,0],1,()=>{ S.box(s,s,s,col,s*0.04); for(const y of[-0.38,0.38]) S.at([0,y*s,0],[0,0,0],1,()=>S.box(s*1.02,s*0.1,s*1.02,band)); }); }
function barrel(S,r=0.35,h=1,col='#a33b2f'){ S.at([0,h/2,0],[0,0,0],1,()=>{ S.cyl(r,r,h,10,col); for(const y of[-0.3,0.3]) S.at([0,y*h,0],[0,0,0],1,()=>S.cyl(r*1.03,r*1.03,h*0.07,10,'#383c43')); }); }
function gem(S,r=0.3,col='#5fd3ff'){ S.hull([[0,r*1.4,0],[0,-r*1.4,0],[r,0,0],[-r,0,0],[0,0,r],[0,0,-r]],EM(col,0.6)); }
function coin(S,r=0.3,col='#f2c14e'){ S.at([0,0,0],[90,0,0],1,()=>S.cyl(r,r,r*0.25,12,EM(col,0.35))); }
function house(S,w=6,d=5,h=3,o={}){ const wall=o.wall||'#e2d6c0', roof=o.roof||'#a8463a';
  S.at([0,h/2,0],[0,0,0],1,()=>S.box(w,h,d,wall,0.05));
  S.at([0,h,0],[0,0,0],1,()=>S.hull([[-w/2-0.3,0,-d/2-0.3],[w/2+0.3,0,-d/2-0.3],[-w/2-0.3,0,d/2+0.3],[w/2+0.3,0,d/2+0.3],[-w/2-0.3,h*0.55,0],[w/2+0.3,h*0.55,0]],{c:roof,j:0.05}));
  S.at([0,1.05,d/2+0.02],[0,0,0],1,()=>S.box(1,2.1,0.08,o.door||'#6b4a33'));
  for(const x of[-w/3,w/3]) S.at([x,h*0.55,d/2+0.02],[0,0,0],1,()=>{ S.box(1.1,1,0.06,'#4a3a2a'); S.at([0,0,0.02],[0,0,0],1,()=>S.box(0.9,0.8,0.04,o.window||{c:'#ffd9a0',e:o.night?0.9:0.2})); }); }
function lampPost(S,h=4,col='#383c43',light='#ffd27a'){ S.at([0,h/2,0],[0,0,0],1,()=>S.cyl(0.07,0.1,h,6,col)); S.at([0,h,0],[0,0,0],1,()=>{ S.box(0.4,0.15,0.4,col,0.03); S.at([0,-0.15,0],[0,0,0],1,()=>S.box(0.3,0.15,0.3,EM(light,1.2))); }); }
function fence(S,L=4,col='#8a6a4a'){ for(const x of[-L/2,0,L/2]) S.at([x,0.5,0],[0,0,0],1,()=>S.box(0.12,1,0.12,col)); for(const y of[0.35,0.75]) S.at([0,y,0],[0,0,0],1,()=>S.box(L,0.1,0.06,col)); }

// ---------- generic vehicle ----------
function car(S,o={}){ const body=o.body||'#c94a3a', dark='#22252a', hover=!!o.hover;
  S.at([0,0.75,0],[0,0,0],1,()=>{ S.box(2,0.6,4.2,body,0.12); S.at([0,0.55,-0.2],[0,0,0],1,()=>{ S.box(1.7,0.55,2.1,shade(body,0.9),0.12); S.at([0,0.05,1.06],[0,0,0],1,()=>S.box(1.5,0.4,0.05,{c:'#8fb8d8',e:0.15})); });
    for(const x of[-0.7,0.7]) S.at([x,0,2.11],[0,0,0],1,()=>S.box(0.4,0.15,0.04,EM('#fff3d8',1))); for(const x of[-0.7,0.7]) S.at([x,0.05,-2.11],[0,0,0],1,()=>S.box(0.4,0.12,0.04,EM('#ff4a3a',1))); });
  if(hover){ for(const sx of[-1,1])for(const sz of[-1.3,1.3]) S.at([sx*0.9,0.35,sz],[0,0,0],1,()=>{ S.cyl(0.35,0.4,0.2,10,dark); S.at([0,-0.11,0],[0,0,0],1,()=>S.cyl(0.3,0.3,0.02,10,EM('#a9e4ff',1.5))); }); }
  else for(const sx of[-1,1])for(const sz of[-1.35,1.35]) S.at([sx*1.0,0.38,sz],[0,0,90],1,()=>{ S.cyl(0.38,0.38,0.3,12,dark); S.cyl(0.2,0.2,0.32,8,'#8a9099'); }); }

// ---------- low-poly character ----------
// o: {body, legs, skin, accent, helmet:bool, visor, pack:bool, armL:[rx,rz], armR:[rx,rz], legL:rx, legR:rx, lean, head:'hair'|'helmet'|'hood'}
// Feet on y=0, looking towards +Z. Angles in degrees (negative rx = arm forward).
function humanoid(S,o={}){ const body=o.body||'#d8dde3', legs=o.legs||shade(body,0.8).c, skin=o.skin||'#e0b08a', acc=o.accent||'#575d66';
  const aL=o.armL||[0,8], aR=o.armR||[0,-8];
  S.at([0,0,0],[0,0,o.lean||0],1,()=>{
    for(const [sx,rx] of [[-1,o.legL||0],[1,o.legR||0]]) S.at([sx*0.13,0.92,0],[rx,0,0],1,()=>{ S.at([0,-0.42,0],[0,0,0],1,()=>S.box(0.2,0.84,0.22,legs,0.04)); S.at([0,-0.86,0.06],[0,0,0],1,()=>S.box(0.22,0.14,0.34,acc,0.03)); });
    S.at([0,0.98,0],[0,0,0],1,()=>S.box(0.46,0.16,0.26,acc,0.03));
    S.at([0,1.3,0],[0,0,0],1,()=>S.box(0.52,0.58,0.3,body,0.07));
    if(o.pack) S.at([0,1.32,-0.24],[0,0,0],1,()=>{ S.box(0.44,0.5,0.2,acc,0.05); for(const sx of[-1,1]) S.at([sx*0.12,-0.33,-0.02],[0,0,0],1,()=>S.cyl(0.06,0.08,0.14,6,'#383c43')); });
    for(const [sx,a] of [[-1,aL],[1,aR]]) S.at([sx*0.33,1.52,0],[a[0],0,a[1]],1,()=>{ S.at([0,-0.28,0],[0,0,0],1,()=>S.box(0.15,0.56,0.16,body,0.04)); S.at([0,-0.6,0],[0,0,0],1,()=>S.box(0.13,0.13,0.14,o.helmet?acc:skin,0.03)); });
    S.at([0,1.7,0],[0,0,0],1,()=>S.box(0.16,0.08,0.16,skin));
    if(o.helmet){ S.at([0,1.88,0],[0,0,0],1,()=>{ S.sphere(0.22,1,{c:body}); S.at([0,0.0,0.12],[0,0,0],1,()=>S.box(0.3,0.16,0.12,o.visor||{c:'#2a3a4a',e:0.1},0.04)); }); }
    else { S.at([0,1.88,0],[0,0,0],1,()=>S.box(0.28,0.3,0.28,skin,0.05)); S.at([0,2.0,-0.02],[0,0,0],1,()=>S.box(0.3,0.1,0.3,o.hair||'#4a3020',0.03));
      for(const x of[-0.06,0.06]) S.at([x,1.9,0.141],[0,0,0],1,()=>S.box(0.04,0.05,0.01,'#22252a')); }
  });
}

// ---------- arm + tool in first-person view ----------
// fist, handle, fore: in the camera frame (x right, y up, -z forward). tool: 'hammer'|'sword'|'pistol'|'torch'|'pickaxe'|function(S)
// In the tool frame: handle along +Y, front of the tool towards +Z. Returns {tip} (world point of the tool's end).
function fpArm(S,cam,o){
  S.pushM(camFrame(cam));
  const sleeve=o.sleeve||{c:'#d8dde3',j:0.04}, band=o.band||{c:'#7b8794'}, glove=o.glove||{c:'#3a3f47'};
  const fist=o.fist||[0.36,-0.4,-0.62], hd=norm(o.handle||[-0.22,0.85,-0.45]), fa=norm(o.fore||[0.42,-0.75,0.5]);
  for(let i=0;i<5;i++){ const a=add(fist,mul(fa,0.12+i*0.13)), b=add(fist,mul(fa,0.25+i*0.13)); S.tube(a,b,0.052+i*0.005,10,i%2?band:sleeve); }
  S.tube(add(fist,mul(fa,0.04)),add(fist,mul(fa,0.13)),0.058,10,band);
  const x=norm(cross(fa,hd)), z=norm(cross(x,hd)); let tip=null;
  S.pushM(M4.basis(x,hd,z,fist)); S.push([0,0,0],[0,0,0],o.scale||0.7);
  S.box(0.095,0.09,0.095,glove,0.02);
  for(let i=0;i<4;i++) S.at([0.028,0.036-i*0.024,0.048],[0,0,0],1,()=>S.box(0.04,0.021,0.032,shade(glove,1.18),0.006));
  const T=o.tool, g='#383c43', m='#a9aeb5';
  if(typeof T==='function') T(S);
  else if(T==='hammer'){ S.tube([0,-0.13,0],[0,0.31,0],0.014,6,g); S.at([0,0.33,0],[0,0,0],1,()=>{ S.box(0.055,0.07,0.19,'#7f868f',0.012); tip=S.wp([0,0,0.1]); }); }
  else if(T==='sword'){ S.at([0,-0.08,0],[0,0,0],1,()=>S.cyl(0.018,0.018,0.14,6,'#5a3a22')); S.at([0,0.02,0],[0,0,0],1,()=>S.box(0.16,0.025,0.04,'#c9a24a',0.008));
    S.at([0,0.36,0],[0,0,0],1,()=>S.box(0.05,0.64,0.012,{c:'#dfe4ea'},0.004)); S.at([0,0.7,0],[0,0,0],1,()=>S.hull([[-0.025,0,-0.006],[0.025,0,-0.006],[-0.025,0,0.006],[0.025,0,0.006],[0,0.07,0]],'#dfe4ea')); tip=S.wp([0,0.75,0]); }
  else if(T==='pistol'){ S.at([0,0.02,0],[0,0,0],1,()=>S.box(0.035,0.12,0.06,g,0.008)); S.at([0,0.1,0.07],[0,0,0],1,()=>{ S.box(0.04,0.06,0.2,'#575d66',0.01); tip=S.wp([0,0,0.11]); }); S.at([0,0.135,0.0],[0,0,0],1,()=>S.box(0.012,0.012,0.03,EM('#7fe8ff',1))); }
  else if(T==='torch'){ S.tube([0,-0.12,0],[0,0.3,0],0.02,6,'#6b4a33'); S.at([0,0.33,0],[0,0,0],1,()=>{ S.cyl(0.04,0.03,0.06,6,'#383c43'); const p=S.cur; S.use('fx','add',{noShadow:1}); S.at([0,0.08,0],[0,0,0],1,()=>{ S.cyl(0,0.05,0.14,6,{c:'#ffb347',e:1,a:0.8},false); S.cyl(0,0.03,0.09,6,{c:'#fff1c4',e:1,a:0.9},false); }); S.cur=p; tip=S.wp([0,0.12,0]); }); }
  else if(T==='pickaxe'){ S.tube([0,-0.13,0],[0,0.33,0],0.016,6,'#6b4a33'); S.at([0,0.34,0],[0,0,0],1,()=>{ S.hull([[0,-0.02,-0.2],[0,0.02,-0.2],[0.015,0,0.0],[-0.015,0,0],[0,-0.02,0.2],[0,0.02,0.2],[0,0.035,0],[0,-0.035,0]],m); tip=S.wp([0,0,0.2]); }); }
  S.pop(); S.pop(); S.pop(); return {tip};
}
