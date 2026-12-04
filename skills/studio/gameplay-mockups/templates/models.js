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

// =====================================================================
//  Smooth models for the 'real' style (smooth surfaces, PBR materials, procedural patterns)
// =====================================================================
// material helpers: metal, painted plate, fabric, skin (fields r / m / p / s / g read by the 'real' style only)
const METAL=(c,o={})=>({c,r:0.38,m:0.85,p:'panels',s:1,g:0.3,...o});
const PAINT=(c,o={})=>({c,r:0.5,m:0.15,p:'panels',s:0.6,g:0.25,...o});
const GREEBLE=(c,o={})=>({c,r:0.45,m:0.6,p:'greeble',s:2,g:0.45,...o});
const CLOTH=(c,o={})=>({c,r:0.8,m:0,p:'fabric',s:0.4,...o});
const SKIN=(c,o={})=>({c,r:0.5,m:0,p:'skin',s:0.2,...o});

// ---------- smooth character with a pose (feet on y=0, looking towards +Z, its left hand on +X) ----------
// o: {h: height (1.75), build: 'f'|'m', suit, plate, skin, glove, boot: materials; hair: color | null, hairStyle: 'short'|'long'|'tail',
//     helmet: bool, visor: material, plates: bool (armor plates), accent: color of the emissive piping | null, led: color of a temple LED | null,
//     slots: [colors] (glowing modules on the back), spine / head: [rx,ry,rz] degrees,
//     armL / armR: {fwd: swing forward, abd: away from the body, el: elbow bend, tw: twist} or false (torn off), legL / legR: {fwd, abd, knee},
//     toolL / toolR: fn(S) drawn in the fist (origin in the fist, +Z where the thumb points, -Y towards the finger tips), eye: camera pos (LED glow)}
// returns world points {head, eyes, led, chest, back, handL, handR, footL, footR, hip}
function figure(S,o={}){
  const f=(o.build||'f')==='f', k=(o.h||1.75)/1.75, J={};
  const suit=o.suit||CLOTH('#26324d'), plate=o.plate||PAINT('#33415f',{s:0.3}), skin=o.skin||SKIN('#d3ad97');
  const glove=o.glove||{c:'#1b1d22',r:0.55,p:'fabric',s:0.2}, boot=o.boot||{c:'#17191d',r:0.45,m:0.2,p:'panels',s:0.25};
  const acc=o.accent?{c:o.accent,e:0.8,r:0.3}:null;
  // limb lofted along -Y: prof = [[t (0 top .. 1 bottom), width, depth, z offset]], piping on the outer side (sx)
  const limb=(L,prof,m,sx,pipe)=>{ const rings=prof.map(([t,w,d,zo])=>Builder.ring(w,d,-t*L,18,2.2,[0,zo])).reverse();
    S.loft(rings,m,{caps:true});
    if(acc&&pipe){ const pts=prof.filter(([t])=>t>=pipe[0]&&t<=pipe[1]).map(([t,w,d,zo])=>[sx*(w/2-0.002),-t*L,zo]);
      for(let i=0;i+1<pts.length;i++) S.capsule(pts[i],pts[i+1],0.0055,0.0055,acc,6); } };
  const g=f?1:1.06;
  const TH=[[0,0.165*g,0.17*g,0],[0.12,0.158*g,0.165*g,0.006],[0.45,0.13*g,0.14*g,0.008],[0.8,0.104*g,0.112*g,0.002],[1,0.096*g,0.1*g,0]];
  const SH=[[0,0.092*g,0.098*g,0],[0.14,0.096*g,0.108*g,-0.008],[0.32,0.1*g,0.114*g,-0.012],[0.62,0.072*g,0.08*g,-0.004],[0.9,0.058*g,0.062*g,0],[1,0.058*g,0.062*g,0]];
  const BT=[[0.5,0.084*g,0.094*g,-0.004],[0.62,0.08*g,0.088*g,-0.003],[0.9,0.072*g,0.076*g,0],[1,0.074*g,0.078*g,0]];
  const UA=f?[[0,0.088,0.094,0],[0.25,0.084,0.09,0],[0.6,0.074,0.076,0],[1,0.062,0.062,0]]:[[0,0.104,0.11,0],[0.25,0.1,0.106,0],[0.6,0.088,0.09,0],[1,0.072,0.072,0]];
  const FA=f?[[0,0.062,0.062,0],[0.25,0.068,0.064,0.003],[0.7,0.052,0.044,0],[1,0.046,0.036,0]]:[[0,0.072,0.072,0],[0.25,0.08,0.074,0.003],[0.7,0.06,0.05,0],[1,0.052,0.04,0]];
  S.push([0,0,0],[0,0,0],k);
  // ----- legs -----
  for(const [sx,L] of [[1,o.legL||{}],[-1,o.legR||{}]]){ const hx=sx*(f?0.094:0.092);
    S.push([hx,0.93,0],[-(L.fwd||0),0,sx*(L.abd||0)],1);
      limb(0.44,TH,suit,sx,[0.1,1]);
      if(o.plates) S.at([sx*0.004,-0.21,0.064],[5,0,0],1,()=>S.sbox(0.1*g,0.19,0.036,plate,0.45,12));
      S.push([0,-0.44,0],[L.knee||0,0,0],1);
        S.ssphere([0.048*g,0.05,0.052*g],suit,12); if(o.plates) S.at([0,-0.01,0.05*g],[-6,0,0],1,()=>S.sbox(0.07*g,0.085,0.03,plate,0.48,12));
        limb(0.42,SH,suit,sx,null); limb(0.42,BT,boot,sx,[0.5,0.9]);
        if(o.plates) S.at([0,-0.17,0.05],[-4,0,0],1,()=>S.sbox(0.07*g,0.17,0.03,plate,0.45,12));
        S.at([0,-0.455,0.05],[(L.fwd||0)-(L.knee||0),0,0],1,()=>{ S.sbox(0.088*g,0.07,0.25,boot,0.38,14); J[sx>0?'footL':'footR']=S.wp([0,-0.035,0]); });
      S.pop();
    S.pop(); }
  // ----- pelvis -----
  S.at([0,0.975,0],[0,0,0],1,()=>S.ssphere([f?0.172:0.16,0.12,f?0.12:0.112],suit,18));
  J.hip=S.wp([0,0.97,0]);
  // ----- spine: torso, arms, head -----
  S.push([0,0.98,0],o.spine||[0,0,0],1); S.push([0,-0.98,0],[0,0,0],1);
    const R=(y,w,d,zo=0)=>Builder.ring(w,d,y,22,2.5,[0,zo]);
    const T=f?[R(0.98,0.3,0.19),R(1.06,0.27,0.175),R(1.13,0.235,0.165,0.004),R(1.2,0.245,0.17,0.006),R(1.26,0.265,0.19,0.016),R(1.31,0.28,0.21,0.026),R(1.36,0.295,0.195,0.014),R(1.42,0.29,0.155,0.002),R(1.47,0.2,0.12),R(1.5,0.1,0.095)]
             :[R(0.98,0.28,0.18),R(1.06,0.28,0.18),R(1.14,0.29,0.19,0.004),R(1.23,0.32,0.205,0.008),R(1.32,0.36,0.215,0.012),R(1.4,0.38,0.2,0.006),R(1.46,0.33,0.155),R(1.5,0.2,0.12),R(1.53,0.11,0.1)];
    S.loft(T,suit,{caps:true});
    if(o.plates){ if(f) S.at([0,1.41,0.07],[-14,0,0],1,()=>S.sbox(0.2,0.07,0.04,plate,0.45,14));
      else S.at([0,1.33,0.088],[-6,0,0],1,()=>S.sbox(0.27,0.2,0.055,plate,0.45,16));
      S.at([0,1.04,0.08],[4,0,0],1,()=>S.sbox(0.17,0.08,0.035,plate,0.4,12)); }
    if(acc){ for(const x of [-0.05,0.05]) S.capsule([x*1.1,1.02,f?0.093:0.09],[x*0.9,f?1.2:1.42,f?0.084:0.108],0.0055,0.0055,acc,6);
      S.lathe([[f?0.148:0.142,1.0],[f?0.15:0.144,1.01]],acc,{seg:32}); }
    J.chest=S.wp([0,1.32,0.13]); J.back=S.wp([0,1.3,-0.13]);
    // back slots (modules)
    S.at([0,1.29,-0.1],[0,0,0],1,()=>{ S.sbox(0.19,0.3,0.06,o.plates?plate:{c:'#2a2e35',r:0.5,m:0.5,p:'panels',s:0.2},0.35,14);
      (o.slots||[]).forEach((c,i)=>S.at([0,0.09-i*0.09,-0.033],[0,0,0],1,()=>{ S.sbox(0.13,0.06,0.03,{c:'#1d2026',r:0.4,m:0.6},0.3,10);
        S.at([0,0,-0.016],[0,0,0],1,()=>S.sbox(0.1,0.025,0.01,{c,e:1},0.4,8)); })); });
    // arms
    for(const [sx,A,tool,key] of [[1,o.armL===false?false:(o.armL||{}),o.toolL,'handL'],[-1,o.armR===false?false:(o.armR||{}),o.toolR,'handR']]){
      if(A===false){ S.at([sx*(f?0.16:0.19),f?1.42:1.445,0],[0,0,sx*20],1,()=>{ // torn off: a dark socket and cut wires
        S.ssphere([0.042,0.046,0.044],{c:'#1b1d21',r:0.45,m:0.7},12); S.at([0,-0.03,0],[0,0,0],1,()=>S.scyl(0.03,0.036,0.04,{c:'#2a2d33',r:0.4,m:0.8},12));
        for(let i=0;i<5;i++) S.capsule([rnd(-0.015,0.015),-0.04,rnd(-0.015,0.015)],[rnd(-0.05,0.05),-rnd(0.07,0.13),rnd(-0.05,0.05)],0.005,0.004,i%2?{c:'#e0883a',e:0.5}:{c:'#121315',r:0.5},6);
        J[key]=S.wp([0,-0.05,0]); }); continue; }
      S.push([sx*(f?0.16:0.19),f?1.42:1.445,0],[-(A.fwd||0),A.tw||0,sx*(A.abd===undefined?7:A.abd)],1);
        S.at([-sx*0.004,-0.01,0],[0,0,0],1,()=>S.ssphere([f?0.047:0.058,f?0.052:0.062,f?0.05:0.062],o.plates?plate:suit,14));
        limb(0.28,UA,suit,sx,[0.2,1]);
        S.push([0,-0.28,0],[-(A.el||0),0,0],1);
          S.ssphere(f?0.032:0.037,suit,10);
          limb(0.25,FA,suit,sx,null);
          if(o.plates) S.at([0,-0.12,0.006],[0,0,0],1,()=>S.sbox(f?0.07:0.08,0.15,f?0.064:0.072,plate,0.48,12));
          S.push([0,-0.255,0],[0,0,0],1);
            S.at([0,-0.045,0],[0,0,0],1,()=>S.sbox(f?0.064:0.072,0.09,0.032,glove,0.45,12));
            S.at([0,-0.076,0.012],[0,0,0],1,()=>S.sbox(f?0.062:0.07,0.05,0.048,glove,0.5,12));
            S.capsule([-sx*0.03,-0.02,0.012],[-sx*0.034,-0.06,0.035],0.011,0.009,glove,8);
            J[key]=S.wp([0,-0.065,0]);
            if(tool) S.at([0,-0.065,0.012],[0,0,0],1,()=>tool(S));
          S.pop();
        S.pop();
      S.pop(); }
    // neck and head
    S.capsule([0,1.47,-0.004],[0,1.59,0.01],f?0.046:0.054,f?0.042:0.05,skin,14);
    S.at([0,1.495,0],[0,0,0],1,()=>S.torus(f?0.052:0.06,0.028,0.01,{c:'#1b1e24',r:0.4,m:0.7},{seg:28,ss:8,p:6}));
    S.push([0,1.665,0.008],o.head||[0,0,0],1);
      const hs=f?0.94:1;
      if(o.helmet){ S.ssphere([0.108*hs,0.13*hs,0.118*hs],plate,22); S.at([0,0.0,0.07*hs],[0,0,0],1,()=>S.sbox(0.19*hs,0.06,0.07,o.visor||{c:'#101820',r:0.08,m:0.9},0.45,16)); }
      else {
        const H=[[-0.108,0.04,0.035,0.058],[-0.1,0.07,0.07,0.048],[-0.078,0.108,0.12,0.028],[-0.045,0.13,0.162,0.012],[-0.008,0.142,0.184,0.002],
                 [0.032,0.15,0.195,-0.005],[0.072,0.146,0.19,-0.011],[0.104,0.122,0.162,-0.014],[0.124,0.075,0.104,-0.015],[0.132,0.02,0.03,-0.015]];
        S.push([0,0,0],[0,0,0],hs);
        S.loft(H.map(([y,w,d,zo])=>Builder.ring(w,d,y,24,2.3,[0,zo])),skin,{caps:true});
        S.at([0,-0.022,0.094],[-8,0,0],1,()=>S.ssphere([0.011,0.022,0.013],skin,10));
        const eyeM={c:'#101317',r:0.12,m:0.2}, brow={c:o.hair||'#3a3026',r:0.7};
        for(const x of[-0.03,0.03]){ S.at([x,0.004,0.084],[0,0,0],1,()=>S.ssphere([0.011,0.0048,0.004],eyeM,10));
          S.at([x*1.04,0.024,0.087],[0,0,x>0?-6:6],1,()=>S.ssphere([0.015,0.0028,0.004],brow,8)); }
        S.at([0,-0.06,0.087],[0,0,0],1,()=>S.ssphere([0.017,0.0036,0.004],shade(skin,0.62),8));
        for(const x of[-0.071,0.071]) S.at([x,-0.004,-0.008],[0,0,0],1,()=>S.ssphere([0.01,0.024,0.016],skin,8));
        if(o.hair){ const hm={c:o.hair,r:0.62,p:'fabric',s:0.06};
          S.at([0,0.056,-0.014],[-14,0,0],1,()=>S.ssphere([0.0805,0.09,0.104],hm,22));
          for(const x of[-1,1]) S.at([x*0.05,0.06,0.05],[0,0,x*-30],1,()=>S.ssphere([0.034,0.022,0.04],hm,10));
          if(o.hairStyle==='long') S.at([0,-0.04,-0.06],[10,0,0],1,()=>S.ssphere([0.082,0.12,0.045],hm,14));
          if(o.hairStyle==='tail'){ S.capsule([0,0.06,-0.1],[0,-0.13,-0.135],0.03,0.012,hm,10); S.at([0,0.045,-0.1],[25,0,0],1,()=>S.torus(0.02,0.012,0.008,{c:'#15171b',r:0.4},{seg:16,ss:6})); } }
        S.pop(); }
      J.head=S.wp([0,0,0]); J.eyes=S.wp([0,0.005,0.09]);
      if(o.led){ S.at([0.068*hs,0.03,0.042],[0,-28,-90],1,()=>{ S.scyl(0.014,0.015,0.006,{c:'#22262c',r:0.3,m:0.8},16); S.at([0,0.004,0],[0,0,0],1,()=>S.scyl(0.0095,0.0095,0.004,{c:o.led,e:1},16)); });
        J.led=S.wp([0.075*hs,0.03,0.044]); S.light([0.09,0.03,0.05],o.led,0.05,0.5);
        if(o.eye){ const prev=S.cur; S.use('fx','add',{noShadow:1}); S.flare([0.077*hs,0.03,0.044],0.022,o.led,o.eye,{a:0.8}); S.cur=prev; } }
    S.pop();
  S.pop(); S.pop();
  S.pop();
  return J;
}
// ---------- greebled block: a rounded box with a greeble surface, a few real parts on top for the silhouette ----------
// o: {mat, parts (count of extra boxes / pipes), seed, lights: chance of a small lamp}
function greebleBlock(S,w,h,d,o={}){ const m=o.mat||GREEBLE('#4a4f57'); S.sbox(w,h,d,m,0.06,16);
  const n=o.parts===undefined?6:o.parts;
  for(let i=0;i<n;i++){ const fx=rnd(-0.42,0.42)*w, fz=rnd(-0.42,0.42)*d, bw=rnd(0.08,0.25)*w, bd=rnd(0.08,0.25)*d, bh=rnd(0.04,0.15)*h;
    if(rnd()<0.6) S.at([fx,h/2+bh/2,fz],[0,0,0],1,()=>S.sbox(bw,bh,bd,shade(m,rnd(0.75,1.15)),0.08,12));
    else { const r=Math.min(bw,bd)*0.25; S.at([fx,h/2+r,fz],[0,rnd(0,180),0],1,()=>S.capsule([-bw,0,0],[bw,0,0],r,r,shade(m,0.8),10)); }
    if(o.lights&&rnd()<o.lights) S.at([fx,h/2+bh+0.02*h,fz],[0,0,0],1,()=>S.ssphere(Math.min(0.03,0.12*Math.min(bw,bd,h)),{c:o.lightCol||'#ffb25a',e:1},8)); }
}
