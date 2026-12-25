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
// detail drawn from its own generator: the scene's random sequence is drawn exactly as the plain model did (n values), so what a scene places after it stays put
// The reworked models draw from their own sequence: the scene's one advances exactly as with the first shapes (run on a
// throwaway builder - the number of draws depends on the hulls), so what is scattered after them stays in place
function keepSeq(old,fn){ const R=RNG; let first; RNG=()=>{ const v=R(); if(first===undefined) first=v; return v; };
  old(new Builder()); RNG=mulberry32(first*4294967295|0); try{ fn(); } finally{ RNG=R; } }
function clump(S,p,r,col,sq,v=0.22,n=18){ S.at(p,[0,rnd(0,360),0],1,()=>S.rock(r,n,{c:col,j:0.07},sq,v)); }
function roundTree(S,h=5,leaf='#5d9a48',trunk='#6b4a33'){ keepSeq(T=>{ const u=rnd(0,90); T.rock(h*0.33,14,{c:leaf,j:0.08},[1,0.85,1],0.2); T.rock(h*0.2,10,{c:leaf,j:0.08},[1,0.9,1],0.2); },()=>{ // a forked trunk and a crown of leaf clumps, darker below, lighter towards the top
  S.at([0,h*0.25,0],[0,0,0],1,()=>S.cyl(h*0.045,h*0.072,h*0.5,7,trunk));
  for(const [a,t] of [[20,32],[150,38],[265,28]]) S.at([0,h*0.43,0],[0,a,t],1,()=>S.at([0,h*0.11,0],[0,0,0],1,()=>S.cyl(h*0.014,h*0.030,h*0.24,5,trunk)));
  clump(S,[0,h*0.66,0],h*0.25,shade(leaf,0.86).c,[1.05,0.85,1.05],0.18,24);
  for(let i=0;i<6;i++){ const a=i*1.047+rnd(-0.3,0.3), y=rnd(0.55,0.74); clump(S,[Math.cos(a)*h*0.22,h*y,Math.sin(a)*h*0.22],h*rnd(0.13,0.17),shade(leaf,0.72+(y-0.55)*1.7+rnd(-0.04,0.04)).c,[1,0.82,1]); }
  for(let i=0;i<3;i++){ const a=i*2.1+rnd(-0.4,0.4); clump(S,[Math.cos(a)*h*0.12,h*rnd(0.80,0.87),Math.sin(a)*h*0.12],h*rnd(0.12,0.15),shade(leaf,1.1+rnd(0,0.08)).c,[1,0.85,1]); } }); }
function bush(S,r=0.6,col='#4f8a40'){ keepSeq(T=>{ const u=rnd(0,90); T.rock(r,10,{c:col,j:0.1},[1,0.7,1],0.25); },()=>{ // a mound of small clumps
  clump(S,[0,r*0.52,0],r*0.82,shade(col,0.85).c,[1,0.72,1]);
  for(let i=0;i<5;i++){ const a=i*1.256+rnd(-0.3,0.3); clump(S,[Math.cos(a)*r*0.58,r*rnd(0.30,0.55),Math.sin(a)*r*0.58],r*rnd(0.40,0.52),shade(col,rnd(0.9,1.08)).c,[1,0.8,1],0.25,14); }
  clump(S,[r*rnd(-0.2,0.2),r*0.98,r*rnd(-0.2,0.2)],r*0.45,shade(col,1.16).c,[1,0.75,1],0.25,14); }); }
function rockPile(S,r=1,col='#8a8580'){ keepSeq(T=>{ const u=rnd(0,90); T.rock(r,10,{c:col,j:0.06},[1,0.65,1],0.3); const v=rnd(0,90); T.rock(r*0.45,8,{c:col,j:0.06},[1,0.7,1],0.3); },()=>{ // angular blocks sunk in the ground, a few chips around
  clump(S,[0,r*0.38,0],r,col,[1,0.68,0.9],0.36,15); clump(S,[r*0.88,r*0.20,r*0.30],r*0.50,shade(col,0.88).c,[1,0.75,1],0.38,12);
  clump(S,[-r*0.72,r*0.14,r*0.52],r*0.34,shade(col,1.10).c,[1.1,0.7,1],0.4,11);
  for(let i=0;i<5;i++){ const a=rnd(0,6.28), d=r*rnd(0.95,1.45); clump(S,[Math.cos(a)*d,r*0.05,Math.sin(a)*d],r*rnd(0.08,0.16),shade(col,rnd(0.85,1.15)).c,[1,0.65,1],0.4,9); } }); }
function cloudPuff(S,r=4,col='#f4f6fa'){ // soft cloud: smooth flattened puffs, the biggest in the middle
  for(let i=0;i<7;i++){ const x=(i/6-0.5)*r*1.7, k=1-Math.abs(i/6-0.5)*1.1, rr=r*rnd(0.42,0.55)*k;
    S.at([x,rr*0.25+rnd(-0.05,0.1)*r,rnd(-0.25,0.25)*r],[0,rnd(0,90),0],1,()=>S.ssphere([rr*1.15,rr*0.78,rr],{c:col,e:0.12,r:1},14)); }
  S.at([0,-r*0.05,0],[0,0,0],1,()=>S.ssphere([r*1.05,r*0.16,r*0.5],{c:shade(col,0.93).c,e:0.08,r:1},16)); }
// calm water surface (alpha batch) at y=0 with a rounded outline: w x d, n: detail, o.round: 2 ellipse .. 8 nearly a rectangle (4),
// o.rim: color of an opaque bank around it (null: none), o.wave: height of the ripples (0.04)
function water(S,w,d,n,col='#3a8fc0',a=0.75,o={}){
  const pw=o.round||4, na=Math.max(24,n*4), nr=Math.max(2,n>>1), wave=o.wave===undefined?0.04:o.wave;
  const edge=t=>{ const c=Math.cos(t), s=Math.sin(t), k=Math.pow(Math.pow(Math.abs(c),pw)+Math.pow(Math.abs(s),pw),-1/pw); return [c*k*w/2,s*k*d/2]; };
  const P=(i,j,sc=1)=>{ const [x,z]=edge(i/na*Math.PI*2), r=j/nr*sc; return [x*r,j>=nr?0:(vnoise(x*r*0.6,0,z*r*0.6)-0.5)*wave,z*r]; };
  if(o.rim!==null) for(let i=0;i<na;i++) S.tri(P(i,nr),P(i+1,nr,1.12),P(i,nr,1.12),{c:o.rim||'#c9b98a',j:0.04}), S.tri(P(i,nr),P(i+1,nr),P(i+1,nr,1.12),{c:o.rim||'#c9b98a',j:0.04});
  const prev=S.cur; S.use('water','alpha',{noShadow:1});
  for(let i=0;i<na;i++) for(let j=0;j<nr;j++){ S.tri(P(i,j),P(i+1,j+1),P(i,j+1),{c:col,a}); if(j) S.tri(P(i,j),P(i+1,j),P(i+1,j+1),{c:col,a}); }
  S.cur=prev; S.smoothNormals(180,['water']);   // one smooth surface: no facets catching the sun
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
function car(S,o={}){ const body=o.body||'#c94a3a', dark='#22252a', glass={c:'#33485c',r:0.08,m:0.5}, chrome={c:'#b9bfc6',r:0.25,m:0.9}, hover=!!o.hover;
  const at=(x,y,z,fn)=>S.at([x,y,z],[0,0,0],1,fn), solid=(pts,m)=>S.hull(pts,m), both=(z0,y0,w0,z1,y1,w1)=>[[-w0,y0,z0],[w0,y0,z0],[-w1,y1,z1],[w1,y1,z1]];
  at(0,0.75,0,()=>{ solid([...both(-2.1,-0.28,0.92,-2.06,0.22,0.90),...both(-1.2,-0.30,1.0,-1.2,0.34,0.98),...both(1.0,-0.30,1.0,1.0,0.30,0.98),...both(2.1,-0.28,0.88,2.02,0.14,0.86)],body);
    // cabin: sloped glass all round under a smaller roof
    solid([...both(-1.45,0.30,0.88,-0.98,0.84,0.74),...both(1.00,0.28,0.88,0.34,0.84,0.74)],glass);
    solid([...both(-1.02,0.83,0.76,-0.96,0.93,0.70),...both(0.38,0.83,0.76,0.24,0.93,0.70)],shade(body,0.9).c);
    for(const x of [-0.82,0.82]){ solid([-0.38,-0.28].flatMap(z=>[[x*1.04-0.03,0.30,z],[x*1.04+0.03,0.30,z],[x*0.91-0.03,0.86,z],[x*0.91+0.03,0.86,z]]),body);
      at(x*1.22,0.40,0.82,()=>S.box(0.22,0.13,0.14,body,0.04)); }
    for(const z of [-2.12,2.12]) at(0,-0.17,z,()=>S.box(1.82,0.20,0.14,dark,0.05));
    at(0,0.0,2.11,()=>S.box(0.72,0.17,0.05,dark,0.02));
    for(const x of[-0.62,0.62]) at(x,0.02,2.095,()=>S.box(0.36,0.14,0.05,EM('#fff3d8',1),0.02)); for(const x of[-0.64,0.64]) at(x,0.06,-2.11,()=>S.box(0.38,0.11,0.05,EM('#ff4a3a',1),0.02)); });
  if(hover){ for(const sx of[-1,1])for(const sz of[-1.3,1.3]) S.at([sx*0.9,0.35,sz],[0,0,0],1,()=>{ S.cyl(0.35,0.4,0.2,10,dark); S.at([0,-0.11,0],[0,0,0],1,()=>S.cyl(0.3,0.3,0.02,10,EM('#a9e4ff',1.5))); }); }
  else for(const sx of[-1,1])for(const sz of[-1.35,1.35]){ at(sx*0.93,0.42,sz,()=>S.box(0.20,0.34,0.98,dark,0.10));   // the arch shadow over the wheel
      S.at([sx*0.98,0.38,sz],[0,0,90],1,()=>{ S.cyl(0.38,0.38,0.28,20,dark); S.cyl(0.24,0.24,0.30,20,chrome); S.cyl(0.19,0.19,0.31,20,dark);
        for(let k=0;k<5;k++) S.at([0,0,0],[0,k*72,0],1,()=>S.at([0.10,0,0],[0,0,0],1,()=>S.box(0.20,0.33,0.06,chrome,0.015))); S.cyl(0.06,0.06,0.35,10,chrome); }); } }

// ---------- low-poly character ----------
// o: {body, legs, skin, accent, helmet:bool, visor, pack:bool, armL:[rx,rz], armR:[rx,rz], toolL / toolR: fn(S) in the fist (-Y along the arm, +Z ahead of the fist), legL:rx, legR:rx, lean, head:'hair'|'helmet'|'hood'}
// Feet on y=0, looking towards +Z. Angles in degrees (negative rx = arm forward).
function humanoid(S,o={}){ const body=o.body||'#d8dde3', legs=o.legs||shade(body,0.8).c, skin=o.skin||'#e0b08a', acc=o.accent||'#575d66';
  const aL=o.armL||[0,8], aR=o.armR||[0,-8];
  S.at([0,0,0],[0,0,o.lean||0],1,()=>{
    for(const [sx,rx] of [[-1,o.legL||0],[1,o.legR||0]]) S.at([sx*0.13,0.92,0],[rx,0,0],1,()=>{ S.at([0,-0.42,0],[0,0,0],1,()=>S.box(0.2,0.84,0.22,legs,0.04)); S.at([0,-0.86,0.06],[0,0,0],1,()=>S.box(0.22,0.14,0.34,acc,0.03)); });
    S.at([0,0.98,0],[0,0,0],1,()=>S.box(0.46,0.16,0.26,acc,0.03));
    S.at([0,1.3,0],[0,0,0],1,()=>S.box(0.52,0.58,0.3,body,0.07));
    if(o.pack) S.at([0,1.32,-0.24],[0,0,0],1,()=>{ S.box(0.44,0.5,0.2,acc,0.05); for(const sx of[-1,1]) S.at([sx*0.12,-0.33,-0.02],[0,0,0],1,()=>S.cyl(0.06,0.08,0.14,6,'#383c43')); });
    for(const [sx,a] of [[-1,aL],[1,aR]]) S.at([sx*0.33,1.52,0],[a[0],0,a[1]],1,()=>{ S.at([0,-0.28,0],[0,0,0],1,()=>S.box(0.15,0.56,0.16,body,0.04)); S.at([0,-0.6,0],[0,0,0],1,()=>S.box(0.13,0.13,0.14,o.helmet?acc:skin,0.03));
      const tool=sx>0?o.toolR:o.toolL; if(tool) S.at([0,-0.62,0],[0,0,0],1,()=>tool(S)); });
    S.at([0,1.655,0],[0,0,0],1,()=>S.box(0.16,0.19,0.16,skin));   // neck: into the torso and the head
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
  const fist=o.fist||[0.3,-0.33,-0.6], hd=norm(o.handle||[-0.22,0.85,-0.45]), fa=norm(o.fore||[0.5,-0.55,0.62]);
  const at=t=>add(fist,mul(fa,t));
  S.tube(at(0.03),at(0.13),0.05,12,band);                                       // cuff
  [[0.13,0.3,0.05,0.056],[0.3,0.46,0.056,0.062],[0.46,0.62,0.062,0.068],[0.62,0.8,0.068,0.072]].forEach(([t0,t1,r0,r1])=>S.capsule(at(t0),at(t1),r0,r1,sleeve,12));
  S.tube(at(0.44),at(0.48),0.065,12,band);                                       // elbow band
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
// o: {h: height (adult 1.7 / 1.78, child 1.25, teen 1.62), build: 'f'|'m', body: 'slim'|'average'|'athletic'|'heavy', age: 'child'|'teen'|'adult'|'elder',
//     suit, plate, skin, glove (false: bare hands), boot: materials; jacket: material of an outer layer (torso + sleeves, collar, zip, hem) | null,
//     belt: material | null, seams: bool (dark stitched seams, default true), folds: 0..2 (cloth wrinkles, default 1),
//     hair: color | null, hairStyle: 'short'|'long'|'tail'|'bun'|'buzz'|'curly'|'bald', beard: color | null, iris: color, lips: color,
//     helmet: bool, visor: material, plates: bool (armor plates), accent: color of the emissive piping | null, led: color of a temple LED | null,
//     slots: [colors] (glowing modules on the back), backpack: bool (default true: the back module), spine / head: [rx,ry,rz] degrees,
//     armL / armR: {fwd: swing forward, abd: away from the body, el: elbow bend, tw: twist, grip: 0 open .. 1 fist} or false (torn off), legL / legR: {fwd, abd, knee},
//     toolL / toolR: fn(S) drawn in the fist (origin in the fist, +Z where the thumb points, -Y towards the finger tips), eye: camera pos (LED glow)}
// returns world points {head, eyes, led, chest, back, handL, handR, footL, footR, hip}
const SKIN_TONES=['#f2d3bd','#e3b896','#c99470','#a06a48','#6e4630','#4a2e20'];
function figure(S,o={}){
  const f=(o.build||'f')==='f', age=o.age||'adult', J={};
  const k=(o.h||(age==='child'?1.25:age==='teen'?1.62:f?1.7:1.78))/1.75;
  const BODY={slim:[0.9,0.9,0],average:[1,1,0],athletic:[1.07,1.06,0],heavy:[1.16,1.18,1]}[o.body||'average']||[1,1,0];
  const lw=BODY[0]*(age==='child'?0.92:1), tw=BODY[1], belly=BODY[2], headK=age==='child'?1.2:age==='teen'?1.06:1;
  const suit=o.suit||CLOTH('#26324d'), plate=o.plate||PAINT('#33415f',{s:0.3}), skin=o.skin||SKIN('#d3ad97');
  const bare=o.glove===false, glove=bare?skin:(o.glove||{c:'#1b1d22',r:0.55,p:'fabric',s:0.2}), boot=o.boot||{c:'#17191d',r:0.45,m:0.2,p:'panels',s:0.25};
  const acc=o.accent?{c:o.accent,e:0.8,r:0.3}:null, folds=o.folds===undefined?1:o.folds, seamOn=o.seams!==false;
  const seamM=m=>({...MAT(m),c:shade(m,0.62).c,p:0,r:0.85});
  const isCloth=m=>MAT(m).p===PATS.fabric;
  const hairCol=o.hair===undefined?(age==='elder'?'#b9b5ae':null):o.hair, seed=rnd(0,100);
  // limb lofted along -Y: prof = [[t (0 top .. 1 bottom), width, depth, z offset]], resampled every 0.07 for the folds; piping or seam on the outer side (sx)
  const limb=(L,prof,m,sx,pipe,wk=1,fold=folds)=>{ const P=[];
    for(let i=0;i+1<prof.length;i++){ const a=prof[i], b=prof[i+1], n=Math.max(1,Math.ceil((b[0]-a[0])/0.07)); for(let q=0;q<n;q++) P.push(a.map((v,j)=>v+(b[j]-v)*q/n)); }
    P.push(prof[prof.length-1]);
    if(!isCloth(m)) fold=0;
    const rings=P.map(([t,w,d,zo])=>{ const amp=fold*0.045*(0.3+0.7*t)*Math.min(1,t*6,(1-t)*6+0.2);
      return Builder.ring(w*wk,d*wk,-t*L,18,2.2,[0,zo]).map((p,i)=>{ const an=i/18*Math.PI*2, fz=1+amp*(Math.sin(an*3+t*23+seed)*0.6+Math.sin(an*5-t*31+seed*2)*0.4);
        return [p[0]*fz,p[1],(p[2]-zo)*fz+zo]; }); }).reverse();
    S.loft(rings,m,{caps:true});
    const line=(mat,r,t0,t1)=>{ const pts=P.filter(([t])=>t>=t0&&t<=t1).map(([t,w,d,zo])=>[sx*(w*wk/2*(1+fold*0.045)+0.0015),-t*L,zo]);
      for(let i=0;i+1<pts.length;i++) S.capsule(pts[i],pts[i+1],r,r,mat,6); };
    if(acc&&pipe) line(acc,0.0055,pipe[0],pipe[1]); else if(seamOn&&isCloth(m)) line(seamM(m),0.0026,0.02,0.98); };
  // hand: origin at the wrist, fingers along -Y, palm towards -sx (the body), thumb towards +Z; grip 0 open .. 1 fist
  const hand=(sx,grip,m)=>{ const hk=f?0.92:1;
    S.at([0,-0.042*hk,0],[0,0,0],1,()=>S.sbox(0.03*hk,0.085*hk,0.08*hk,m,0.42,12));
    [[0.027,0.077],[0.009,0.085],[-0.009,0.079],[-0.026,0.064]].forEach(([z,l],fi)=>{ const r=0.0085*hk*(fi===3?0.86:1); let n=1;
      S.push([0,-0.082*hk,z*hk],[0,0,-sx*(grip*22+fi*2-3)],1);
      [[0.46,70],[0.3,90],[0.24,55]].forEach(([sl,cu],si)=>{ const L=l*sl*hk; S.push([0,0,0],[0,0,-sx*grip*cu],1); n++;
        S.capsule([0,0,0],[0,-L,0],r*(1-si*0.07),r*(0.93-si*0.07),m,8);
        if(si===2&&bare) S.at([sx*r*0.55,-L*0.6,0],[0,0,0],1,()=>S.ssphere([0.0025,L*0.45,r*0.7],{c:shade(m,1.12).c,r:0.25},8));
        S.push([0,-L,0],[0,0,0],1); n++; });
      for(let q=0;q<n;q++) S.pop(); });
    const L3=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t), t0=[-sx*0.004,-0.022*hk,0.036*hk];
    const t1=L3(add(t0,[-sx*0.01,-0.03*hk,0.02*hk]),add(t0,[-sx*0.02,-0.03*hk,0.008*hk]),grip);
    const t2=add(t1,L3([-sx*0.006,-0.026*hk,0.006*hk],[-sx*0.022,-0.012*hk,-0.012*hk],grip)), t3=add(t2,L3([-sx*0.003,-0.02*hk,0],[-sx*0.012,-0.004*hk,-0.016*hk],grip));
    S.capsule(t0,t1,0.013*hk,0.011*hk,m,8); S.capsule(t1,t2,0.0105*hk,0.0095*hk,m,8); S.capsule(t2,t3,0.0095*hk,0.0085*hk,m,8); };
  const g=f?1:1.06;
  const TH=[[0,0.165*g,0.17*g,0],[0.12,0.158*g,0.165*g,0.006],[0.45,0.13*g,0.14*g,0.008],[0.8,0.104*g,0.112*g,0.002],[1,0.096*g,0.1*g,0]];
  const SH=[[0,0.092*g,0.098*g,0],[0.14,0.096*g,0.108*g,-0.008],[0.32,0.1*g,0.114*g,-0.012],[0.62,0.072*g,0.08*g,-0.004],[0.9,0.058*g,0.062*g,0],[1,0.058*g,0.062*g,0]];
  const BT=[[0.5,0.084*g,0.094*g,-0.004],[0.62,0.08*g,0.088*g,-0.003],[0.9,0.072*g,0.076*g,0],[1,0.074*g,0.078*g,0]];
  const UA=f?[[0,0.088,0.094,0],[0.25,0.084,0.09,0],[0.6,0.074,0.076,0],[1,0.062,0.062,0]]:[[0,0.104,0.11,0],[0.25,0.1,0.106,0],[0.6,0.088,0.09,0],[1,0.072,0.072,0]];
  const FA=f?[[0,0.062,0.062,0],[0.25,0.068,0.064,0.003],[0.7,0.052,0.044,0],[1,0.046,0.036,0]]:[[0,0.072,0.072,0],[0.25,0.08,0.074,0.003],[0.7,0.06,0.05,0],[1,0.052,0.04,0]];
  S.push([0,0,0],[0,0,0],k);
  // ----- legs -----
  for(const [sx,L] of [[1,o.legL||{}],[-1,o.legR||{}]]){ const hx=sx*(f?0.094:0.092)*tw;
    S.push([hx,0.93,0],[-(L.fwd||0),0,sx*(L.abd||0)],1);
      limb(0.44,TH,suit,sx,[0.1,1],lw*(belly?1.08:1));
      if(o.plates) S.at([sx*0.004,-0.21,0.064],[5,0,0],1,()=>S.sbox(0.1*g,0.19,0.036,plate,0.45,12));
      S.push([0,-0.44,0],[L.knee||0,0,0],1);
        S.ssphere([0.048*g*lw,0.05,0.052*g*lw],suit,12); if(o.plates) S.at([0,-0.01,0.05*g],[-6,0,0],1,()=>S.sbox(0.07*g,0.085,0.03,plate,0.45,12));
        limb(0.42,SH,suit,sx,null,lw); limb(0.42,BT,boot,sx,[0.5,0.9],lw,0);
        if(o.plates) S.at([0,-0.17,0.05],[-4,0,0],1,()=>S.sbox(0.07*g,0.17,0.03,plate,0.45,12));
        S.at([0,-0.455,0.05],[(L.fwd||0)-(L.knee||0),0,0],1,()=>{ S.sbox(0.088*g,0.07,0.25,boot,0.38,14);
          S.at([0,-0.03,0.002],[0,0,0],1,()=>S.sbox(0.094*g,0.018,0.262,{c:shade(boot,0.7).c,r:0.8},0.3,12)); J[sx>0?'footL':'footR']=S.wp([0,-0.035,0]); });
      S.pop();
    S.pop(); }
  // ----- pelvis -----
  S.at([0,0.975,0],[0,0,0],1,()=>S.ssphere([(f?0.172:0.16)*tw,0.12,(f?0.12:0.112)*tw*(belly?1.15:1)],suit,18));
  J.hip=S.wp([0,0.97,0]);
  // ----- spine: torso, arms, head -----
  S.push([0,0.98,0],o.spine||(age==='elder'?[9,0,0]:[0,0,0]),1); S.push([0,-0.98,0],[0,0,0],1);
    const bel=y=>belly*Math.exp(-Math.pow((y-1.15)/0.12,2)); // belly bulge
    const R=(y,w,d,zo=0,sc=1)=>Builder.ring(w*tw*sc,d*tw*sc*(1+bel(y)*0.35),y,22,2.5,[0,zo+bel(y)*0.03]);
    const TP=f?[[0.98,0.3,0.19],[1.06,0.27,0.175],[1.13,0.235,0.165,0.004],[1.2,0.245,0.17,0.006],[1.26,0.265,0.19,0.016],[1.31,0.28,0.21,0.026],[1.36,0.295,0.195,0.014],[1.42,0.29,0.155,0.002],[1.47,0.2,0.12],[1.5,0.1,0.095]]
              :[[0.98,0.28,0.18],[1.06,0.28,0.18],[1.14,0.29,0.19,0.004],[1.23,0.32,0.205,0.008],[1.32,0.36,0.215,0.012],[1.4,0.38,0.2,0.006],[1.46,0.33,0.155],[1.5,0.2,0.12],[1.53,0.11,0.1]];
    const T=TP.map(([y,w,d,zo])=>R(y,w,d,zo||0));
    const fold=(rings,amp)=>rings.map((r,j)=>r.map(p=>{ const an=Math.atan2(p[0],p[2]), q=1+amp*Math.sin(an*4+j*1.7+seed)*Math.sin(j*0.9+seed); return [p[0]*q,p[1],p[2]*q]; }));
    const jk=o.jacket||null;
    if(jk){ // outer layer: the torso a little wider, hem, collar, zip
      S.loft(fold(TP.map(([y,w,d,zo])=>R(y<1.02?0.93:y,w,d,zo||0,1.07)),0.012*folds),jk,{caps:true});
      S.at([0,0.935,0],[0,0,0],1,()=>S.torus(0.135*tw*(f?1.1:1.04),0.03,0.016,jk,{sz:(f?0.66:0.68)*(1+belly*0.2),seg:40,ss:8,p:4}));
      S.at([0,1.47,0.004],[-8,0,0],1,()=>S.torus(f?0.062:0.072,0.05,0.016,jk,{sz:0.85,seg:32,ss:8,p:3}));
      const zf=y=>{ const r=T.reduce((b,q)=>Math.abs(q[0][1]-y)<Math.abs(b[0][1]-y)?q:b); return Math.max(...r.map(p=>p[2]))*1.08+0.003; };
      for(let y=0.95;y<1.44;y+=0.05) S.capsule([0,y,zf(y)],[0,y+0.05,zf(y+0.05)],0.0035,0.0035,{c:'#9aa0a8',r:0.3,m:0.9},6); }
    else S.loft(fold(T,0.008*folds),suit,{caps:true});
    if(o.belt) S.at([0,0.99,0],[0,0,0],1,()=>{ S.torus(0.15*tw*(f?1.08:1.02),0.04,0.012,o.belt,{sz:(f?0.7:0.72)*(1+belly*0.2),seg:40,ss:8,p:6});
      S.at([0,0,0.112*tw*(1+belly*0.2)],[0,0,0],1,()=>S.sbox(0.045,0.034,0.01,{c:'#b9bcc2',r:0.25,m:0.95},0.3,10)); });
    if(o.plates){ if(f) S.at([0,1.41,0.07],[-14,0,0],1,()=>S.sbox(0.2,0.07,0.04,plate,0.45,14));
      else S.at([0,1.33,0.088],[-6,0,0],1,()=>S.sbox(0.27,0.2,0.055,plate,0.45,16));
      S.at([0,1.04,0.08],[4,0,0],1,()=>S.sbox(0.17,0.08,0.035,plate,0.4,12)); }
    if(acc){ for(const x of [-0.05,0.05]) S.capsule([x*1.1,1.02,f?0.093:0.09],[x*0.9,f?1.2:1.42,f?0.084:0.108],0.0055,0.0055,acc,6);
      S.lathe([[f?0.148:0.142,1.0],[f?0.15:0.144,1.01]],acc,{seg:32}); }
    J.chest=S.wp([0,1.32,0.13]); J.back=S.wp([0,1.3,-0.13]);
    // back module (slots)
    if(o.backpack!==false||(o.slots||[]).length) S.at([0,1.29,-0.1-(jk?0.012:0)],[0,0,0],1,()=>{ S.sbox(0.19,0.3,0.06,o.plates?plate:{c:'#2a2e35',r:0.5,m:0.5,p:'panels',s:0.2},0.35,14);
      (o.slots||[]).forEach((c,i)=>S.at([0,0.09-i*0.09,-0.033],[0,0,0],1,()=>{ S.sbox(0.13,0.06,0.03,{c:'#1d2026',r:0.4,m:0.6},0.3,10);
        S.at([0,0,-0.016],[0,0,0],1,()=>S.sbox(0.1,0.025,0.01,{c,e:1},0.4,8)); })); });
    // arms
    const sh=(f?0.16:0.19)*tw*(age==='elder'?0.96:1);
    for(const [sx,A,tool,key] of [[1,o.armL===false?false:(o.armL||{}),o.toolL,'handL'],[-1,o.armR===false?false:(o.armR||{}),o.toolR,'handR']]){
      if(A===false){ S.at([sx*sh,f?1.42:1.445,0],[0,0,sx*20],1,()=>{ // torn off: a dark socket and cut wires
        S.ssphere([0.042,0.046,0.044],{c:'#1b1d21',r:0.45,m:0.7},12); S.at([0,-0.03,0],[0,0,0],1,()=>S.scyl(0.03,0.036,0.04,{c:'#2a2d33',r:0.4,m:0.8},12));
        for(let i=0;i<5;i++) S.capsule([rnd(-0.015,0.015),-0.04,rnd(-0.015,0.015)],[rnd(-0.05,0.05),-rnd(0.07,0.13),rnd(-0.05,0.05)],0.005,0.004,i%2?{c:'#e0883a',e:0.5}:{c:'#121315',r:0.5},6);
        J[key]=S.wp([0,-0.05,0]); }); continue; }
      const sl=jk||suit, wk=jk?1.12:1;
      S.push([sx*sh,f?1.42:1.445,0],[-(A.fwd||0),A.tw||0,sx*(A.abd===undefined?7:A.abd)],1);
        S.at([-sx*0.004,-0.01,0],[0,0,0],1,()=>S.ssphere([(f?0.047:0.058)*lw*wk,(f?0.052:0.062)*wk,(f?0.05:0.062)*lw*wk],o.plates?plate:sl,14));
        limb(0.28,UA,sl,sx,[0.2,1],lw*wk);
        S.push([0,-0.28,0],[-(A.el||0),0,0],1);
          S.ssphere((f?0.032:0.037)*lw*wk,sl,10);
          if(jk){ limb(0.19,FA.filter(([t])=>t<=0.7).concat([[0.95,f?0.05:0.057,f?0.041:0.046,0]]),jk,sx,null,lw*1.1);
            S.at([0,-0.182,0],[0,0,0],1,()=>S.torus((f?0.026:0.03)*lw*1.1,0.018,0.008,jk,{sz:0.85,seg:20,ss:6,p:4}));
            limb(0.25,FA.filter(([t])=>t>=0.7),bare?skin:glove,sx,null,lw,0); }
          else limb(0.25,FA,suit,sx,null,lw);
          if(o.plates) S.at([0,-0.12,0.006],[0,0,0],1,()=>S.sbox(f?0.07:0.08,0.15,f?0.064:0.072,plate,0.48,12));
          S.push([0,-0.25,0],[0,0,0],1);
            const grip=A.grip===undefined?(tool?0.9:0.3):A.grip; hand(sx,grip,glove);
            J[key]=S.wp([-sx*0.012,-0.065,0.012]);
            if(tool) S.at([-sx*0.012,-0.065,0.012],[0,0,0],1,()=>tool(S));
          S.pop();
        S.pop();
      S.pop(); }
    // neck and head
    S.capsule([0,1.47,-0.004],[0,1.59,0.01],(f?0.046:0.054)*(belly?1.12:1),(f?0.042:0.05)*(belly?1.1:1),skin,14);
    if(!jk&&o.collar!==false) S.at([0,1.495,0],[0,0,0],1,()=>S.torus(f?0.052:0.06,0.028,0.01,o.collar||{c:'#1b1e24',r:0.4,m:0.7},{seg:28,ss:8,p:6}));
    S.push([0,1.665+(headK-1)*0.07,0.008],o.head||[0,0,0],1);
      const hs=(f?0.94:1)*headK;
      if(o.helmet){ S.ssphere([0.108*hs,0.13*hs,0.118*hs],plate,22); S.at([0,0.0,0.07*hs],[0,0,0],1,()=>S.sbox(0.19*hs,0.06,0.07,o.visor||{c:'#101820',r:0.08,m:0.9},0.45,16)); }
      else { S.push([0,0,0],[0,0,0],hs); figureHead(S,{f,skin,hair:hairCol,style:o.hairStyle||'short',beard:o.beard,iris:o.iris,lips:o.lips,belly}); S.pop(); }
      J.head=S.wp([0,0,0]); J.eyes=S.wp([0,0.005,0.09*hs]);
      if(o.led){ S.at([0.068*hs,0.03,0.042],[0,-28,-90],1,()=>{ S.scyl(0.014,0.015,0.006,{c:'#22262c',r:0.3,m:0.8},16); S.at([0,0.004,0],[0,0,0],1,()=>S.scyl(0.0095,0.0095,0.004,{c:o.led,e:1},16)); });
        J.led=S.wp([0.075*hs,0.03,0.044]); S.light([0.09,0.03,0.05],o.led,0.05,0.5);
        if(o.eye){ const prev=S.cur; S.use('fx','add',{noShadow:1}); S.flare([0.077*hs,0.03,0.044],0.022,o.led,o.eye,{a:0.8}); S.cur=prev; } }
    S.pop();
  S.pop(); S.pop();
  S.pop();
  return J;
}
// head of figure (scale 1 = adult, origin at the eye line, face towards +Z): skull, eyes with lids and iris, nose, lips, cheeks, chin, ears, brows, hair, beard
function figureHead(S,o){ const skin=o.skin, sc=MAT(skin), lipC=o.lips||shade(sc.c.map((v,i)=>v*[1.05,0.78,0.78][i]),0.92).c;
  const H=[[-0.108,0.04,0.035,0.058],[-0.1,0.07,0.07,0.048],[-0.078,0.108+(o.f?0:0.01),0.12,0.028],[-0.045,0.13+(o.f?0:0.006),0.162,0.012],[-0.008,0.142,0.184,0.002],
           [0.032,0.15,0.195,-0.005],[0.072,0.146,0.19,-0.011],[0.104,0.122,0.162,-0.014],[0.124,0.075,0.104,-0.015],[0.132,0.02,0.03,-0.015]];
  S.loft(H.map(([y,w,d,zo])=>Builder.ring(w*(o.belly&&y<-0.03?1.06:1),d,y,24,2.3,[0,zo])),skin,{caps:true});
  const sk=(p,r,rot=[0,0,0],m=skin,seg=12)=>S.at(p,rot,1,()=>S.ssphere(r,m,seg));
  // cheeks and chin
  for(const x of[-1,1]) sk([x*0.042,-0.02,0.07],[0.022,0.018,0.016]);
  sk([0,-0.084,0.074],[o.f?0.02:0.025,0.016,0.016]);
  // nose: bridge, tip, wings
  S.capsule([0,0.016,0.088],[0,-0.02,0.104],0.0062,0.0088,skin,10); sk([0,-0.026,0.105],[0.0105,0.0095,0.0095]);
  for(const x of[-1,1]) sk([x*0.0115,-0.03,0.096],[0.0078,0.0066,0.0078]);
  // lips and the line of the mouth
  const lip={c:lipC,r:0.42,p:'skin',s:0.1};
  sk([0,-0.051,0.09],[o.f?0.0185:0.019,0.0048,0.0068],[8,0,0],lip); sk([0,-0.0605,0.0885],[o.f?0.0165:0.017,0.0058,0.0074],[-6,0,0],lip);
  sk([0,-0.0558,0.092],[0.0178,0.0011,0.003],[0,0,0],{c:shade(lipC,0.4).c,r:0.6},8);
  // eyes: white, iris, pupil, a tiny catch light, then the lids
  const white={c:'#e6e1d8',r:0.12}, iris={c:o.iris||'#5b4331',r:0.15}, pupil={c:'#070809',r:0.06};
  for(const x of[-0.03,0.03]) S.at([x,0.004,0.078],[0,0,0],1,()=>{ S.ssphere(0.0125,white,14);
    sk([0,0,0.0106],[0.0062,0.0062,0.0024],[0,0,0],iris); sk([0,0,0.0124],[0.0027,0.0027,0.0009],[0,0,0],pupil,8);
    sk([0.0022,0.0024,0.0126],[0.0011,0.0011,0.0005],[0,0,0],{c:'#ffffff',e:0.6},6);
    sk([0,0.0098,0.0015],[0.0148,0.0068,0.0138],[-10,0,0]); sk([0,-0.0108,0.001],[0.014,0.0048,0.013],[10,0,0]); });
  // brows
  const brow={c:o.hair||'#3a3026',r:0.7,p:'hair',s:0.01};
  for(const x of[-1,1]){ sk([x*0.022,0.0225,0.0885],[0.009,0.0036,0.0045],[0,x*-10,x*-4],brow,8); sk([x*0.038,0.0245,0.084],[0.0105,0.003,0.0045],[0,x*-25,x*8],brow,8); }
  // ears: shell and its darker hollow
  for(const x of[-1,1]) S.at([x*0.074,-0.006,-0.006],[0,x*18,0],1,()=>{ S.ssphere([0.0095,0.026,0.017],skin,10); sk([x*0.0045,0.001,0.001],[0.004,0.017,0.0095],[0,0,0],{c:shade(sc,0.72).c,r:0.6},8); });
  // hair: a cap over the skull then locks for the volume and a broken outline
  const st=o.style, hc=o.hair;
  if(hc&&st!=='bald'){ const hm={c:hc,r:0.5,p:'hair',s:0.05}, C=[0,0.056,-0.014], Rr=st==='buzz'?[0.077,0.086,0.099]:[0.081,0.091,0.105];
    S.at(C,[-14,0,0],1,()=>S.ssphere(Rr,hm,22));
    if(st!=='buzz'){ const n=st==='curly'?34:st==='long'?22:16;
      for(let i=0;i<n;i++){ const a=rnd(-Math.PI,Math.PI), e=rnd(0.1,1.25), front=Math.abs(a)<0.95;
        if(front&&e<0.62) continue; // keep the forehead clear
        const d=[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)], p0=add(C,[d[0]*Rr[0]*0.95,d[1]*Rr[1]*0.95,d[2]*Rr[2]*0.95-0.01]);
        if(st==='curly'){ S.at(p0,[0,0,0],1,()=>S.ssphere(rnd(0.017,0.024),hm,10)); continue; }
        const long=st==='long'&&!front, Lk=long?rnd(0.12,0.2):rnd(0.03,0.05);
        const fl=front?norm([d[0]*0.4,-0.55,0.45]):long?norm([d[0]*0.12,-1,d[2]*0.15-0.08]):norm([d[0]*0.5,-1,d[2]*0.45-0.2]);
        S.capsule(p0,add(p0,mul(fl,Lk)),long?0.022:0.017,long?0.008:0.006,hm,10); }
      if(st==='long') S.at([0,-0.04,-0.062],[10,0,0],1,()=>S.ssphere([0.084,0.12,0.045],hm,14));
      if(st==='tail'){ S.capsule([0,0.05,-0.1],[0,-0.13,-0.135],0.03,0.012,hm,10); S.at([0,0.045,-0.1],[25,0,0],1,()=>S.torus(0.02,0.012,0.008,{c:'#15171b',r:0.4},{seg:16,ss:6})); }
      if(st==='bun') S.at([0,0.09,-0.1],[0,0,0],1,()=>S.ssphere([0.042,0.038,0.04],hm,14)); } }
  if(o.beard){ const bm={c:o.beard,r:0.6,p:'hair',s:0.04};
    S.at([0,-0.07,0.03],[0,0,0],1,()=>S.ssphere([0.07,0.042,0.068],bm,18)); sk([0,-0.044,0.094],[0.021,0.005,0.007],[0,0,0],bm,10);
    for(const x of[-1,1]) S.at([x*0.062,-0.035,0.025],[0,0,0],1,()=>S.ssphere([0.012,0.04,0.035],bm,10)); }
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

// ---------- poses and inverse kinematics for figure() ----------
// pose(name, o) -> the figure() options of a ready pose (merge them: figure(S, {...pose('walk', {phase: 0.3}), suit: ...}));
// names: idle, walk, run, talk, point, wave, aim, carry, cheer, fight, crouch, sit, kneel, jump; o: {phase 0..1 (walk / run cycle), side 'L'|'R' (point, wave, aim)}
// sit / crouch / kneel / jump also return y: the lift to apply to the figure (negative: lower it, e.g. S.at([0, P.y, 0], ...))
function pose(name,o={}){ const t=(o.phase||0)*Math.PI*2, s=Math.sin(t), c=Math.cos(t), R=o.side==='L';
  const one=(a,b)=>R?{armL:a,armR:b}:{armL:b,armR:a};
  const P={
    idle:{armL:{abd:8,el:12,fwd:3},armR:{abd:7,el:10,fwd:2},spine:[1,0,0]},
    walk:{legL:{fwd:24*s,knee:8+22*Math.max(0,-c)},legR:{fwd:-24*s,knee:8+22*Math.max(0,c)},armL:{fwd:-18*s,el:18,abd:6},armR:{fwd:18*s,el:18,abd:6},spine:[3,0,0]},
    run:{legL:{fwd:45*s,knee:20+60*Math.max(0,-c)},legR:{fwd:-45*s,knee:20+60*Math.max(0,c)},armL:{fwd:-40*s,el:85,abd:10},armR:{fwd:40*s,el:85,abd:10},spine:[12,0,0],y:0.05},
    talk:{armL:{fwd:18,el:70,abd:12,grip:0.2},armR:{abd:7,el:12},spine:[0,0,0],head:[-4,12,0]},
    point:one({fwd:85,abd:8,el:4,grip:0.7},{abd:7,el:10}),
    wave:one({fwd:10,abd:150,el:40,grip:0},{abd:7,el:10}),
    aim:{...one({fwd:80,abd:-10,el:25,grip:0.9},{fwd:75,abd:-38,el:60,grip:0.9}),head:[6,-6,0],spine:[4,0,0]},
    carry:{armL:{fwd:40,el:70,abd:-15,grip:0.5},armR:{fwd:40,el:70,abd:-15,grip:0.5},spine:[-4,0,0]},
    cheer:{armL:{abd:160,el:15,grip:0.9},armR:{abd:160,el:15,grip:0.9},head:[-12,0,0]},
    fight:{legL:{fwd:18,knee:22},legR:{fwd:-14,knee:18,abd:6},armL:{fwd:60,el:110,abd:-12,grip:1},armR:{fwd:40,el:120,abd:-6,grip:1},spine:[8,-15,0],y:-0.03},
    crouch:{legL:{fwd:80,knee:120},legR:{fwd:70,knee:125,abd:8},armL:{fwd:40,el:50,abd:10},armR:{fwd:30,el:40,abd:10},spine:[22,0,0],y:-0.42},
    sit:{legL:{fwd:88,knee:88},legR:{fwd:84,knee:90,abd:4},armL:{fwd:30,el:50,abd:8},armR:{fwd:28,el:52,abd:8},spine:[-2,0,0],y:-0.47},
    kneel:{legL:{fwd:85,knee:85},legR:{fwd:-5,knee:95},armL:{fwd:20,el:30,abd:8},armR:{fwd:20,el:30,abd:8},spine:[6,0,0],y:-0.42},
    jump:{legL:{fwd:35,knee:70},legR:{fwd:10,knee:40},armL:{abd:120,el:20},armR:{abd:130,el:25},spine:[-6,0,0],y:0.45},
  }[name];
  if(!P) throw new Error(`pose: unknown '${name}' (idle walk run talk point wave aim carry cheer fight crouch sit kneel jump)`);
  return JSON.parse(JSON.stringify(P)); }
// two-bone IK: the arm / leg options that bring the hand / the ankle to a target point, given in the figure's own space (feet on y=0, +Z ahead, its left on +X)
// side 'L'|'R'; o: {h height of the figure (1.7 f / 1.78 m), build 'f'|'m', grip}; out-of-reach targets give the straight limb towards them
function ikArm(side,target,o={}){ const f=(o.build||'f')==='f', k=(o.h||(f?1.7:1.78))/1.75, sx=side==='L'?1:-1; const sh=[sx*(f?0.16:0.19)*k,(f?1.42:1.445)*k,0];
  return ik2(sub(target,sh),0.28*k,0.25*k+0.08*k,sx,1,o.grip); }
function ikLeg(side,target,o={}){ const f=(o.build||'f')==='f', k=(o.h||(f?1.7:1.78))/1.75, sx=side==='L'?1:-1; const hp=[sx*0.093*k,0.93*k,0];
  const r=ik2(sub(target,hp),0.44*k,0.455*k,sx,-1); return {fwd:r.fwd,abd:r.abd,knee:r.el}; }
// shared solver: d = target - root, bone lengths a and b, bend +1 (elbow: forearm forward) or -1 (knee: shank backward)
function ik2(d,a,b,sx,bend,grip){ const deg=180/Math.PI, side=sx*d[0], down=Math.hypot(d[1],d[2]);
  const abd=Math.atan2(side,down)*deg, D=Math.min(Math.max(Math.hypot(d[0],d[1],d[2]),Math.abs(a-b)+1e-4),a+b-1e-4);
  const phi=Math.atan2(d[2],-d[1])*deg, inner=Math.acos((a*a+b*b-D*D)/(2*a*b))*deg, al=Math.acos((a*a+D*D-b*b)/(2*a*D))*deg;
  const r={fwd:phi-bend*al,abd,el:180-inner}; if(grip!==undefined) r.grip=grip; return r; }

// =====================================================================
//  Art subjects: finely tessellated curved forms with clean normals, for the pictures where strokes follow the form
//  (portrait head and hair, cloth, fruit)
// =====================================================================
const ramp01=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
const gauss2=(x,y,cx,cy,sx,sy)=>Math.exp(-(((x-cx)/sx)**2+((y-cy)/sy)**2));
const mixC=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
// value of a table [[key, a, b, ...]] (keys rising) at k, Catmull-Rom between the rows
function keyAt(T,k){
  if(k<=T[0][0]) return T[0].slice(1);
  if(k>=T[T.length-1][0]) return T[T.length-1].slice(1);
  let i=0; while(T[i+1][0]<k) i++;
  const p0=T[Math.max(0,i-1)], p1=T[i], p2=T[i+1], p3=T[Math.min(T.length-1,i+2)], h=p2[0]-p1[0], t=(k-p1[0])/h;
  return p1.slice(1).map((v,j)=>{ const m1=(p2[j+1]-p0[j+1])/(p2[0]-p0[0])*h, m2=(p3[j+1]-p1[j+1])/(p3[0]-p1[0])*h, t2=t*t, t3=t2*t;
    return (2*t3-3*t2+1)*v+(t3-2*t2+t)*m1+(-2*t3+3*t2)*p2[j+1]+(t3-t2)*m2; }); }
// surface fn(u,v) -> local point, with a colour per vertex: colFn(point) -> [r,g,b] (0-1), one smooth piece
function paintSurf(S,nu,nv,fn,colFn,m,o={}){
  const pts=[]; S.surf(nu,nv,(u,v)=>{ const p=fn(u,v); pts.push(p); return p; },m,o);
  const B=S.cur, base=B.nv-pts.length;
  if(base<0) return S;
  pts.forEach((p,k)=>{ const c=colFn(p), at=(base+k)*VF+6; B.v[at]=c[0]; B.v[at+1]=c[1]; B.v[at+2]=c[2]; });
  return S; }
// tapered strand along a path (flat oval section, the width lying on the form): hair locks, ribbons, stems, grass
// path: fn(s) -> local point (s 0..1), up: fn(point) -> direction away from the form, w / th: half width / thickness at the root
function strand(S,path,up,w,th,m,o={}){ // o.col(s): colour along the strand (hex array)
  const n=o.n||24, seg=o.seg||10, rings=[];
  for(let i=0;i<=n;i++){ const s=i/n, p=path(s), d=norm(sub(path(Math.min(1,s+0.02)),path(Math.max(0,s-0.02))));
    const side=norm(cross(d,up(p))), out=norm(cross(side,d)), k=Math.max(0.06,(o.taper||((x)=>Math.min(1,0.45+x*4)*(1-x**2.2)))(s));
    const R=[]; for(let j=0;j<seg;j++){ const a=j/seg*Math.PI*2; R.push(add(p,add(mul(side,Math.cos(a)*w*k),mul(out,Math.sin(a)*th*k)))); }
    rings.push(R); }
  if(!o.col) return S.loft(rings,m,{caps:true});
  for(let i=0;i<n;i++) for(let j=0;j<seg;j++){ const k=(j+1)%seg, c={...m,c:o.col((i+0.5)/n,rings[i][j])}; S.tri(rings[i][j],rings[i+1][j],rings[i+1][k],c); S.tri(rings[i][j],rings[i+1][k],rings[i][k],c); }
  return S; }

// ---------- portrait head: one continuous sculpted surface with painted lips, brows and blush, real eyes under lids ----------
// head space: origin between the eyes' height at the skull axis, face towards +Z, chin y=-0.115, crown y=0.122 (life size)
// rows: [y, half width, front z, back z]
const HEAD_PROF=[[-0.118,0.004,0.070,0.062],[-0.113,0.013,0.078,0.046],[-0.104,0.023,0.082,0.022],[-0.090,0.035,0.083,0.002],[-0.072,0.046,0.085,-0.030],
  [-0.052,0.057,0.086,-0.055],[-0.030,0.066,0.086,-0.074],[-0.006,0.0705,0.086,-0.088],[0.018,0.072,0.090,-0.097],[0.042,0.0735,0.089,-0.100],
  [0.066,0.072,0.083,-0.099],[0.090,0.065,0.069,-0.090],[0.106,0.052,0.051,-0.075],[0.117,0.033,0.026,-0.052],[0.122,0.003,-0.010,-0.018]];
function headRing(t,y,off=0){ const [w,zf,zb]=keyAt(HEAD_PROF,y), c=Math.cos(t), s=Math.sin(t), zc=(zf+zb)/2, d=(zf-zb)/2;
  return [Math.sign(s)*Math.abs(s)**0.86*(w+off),y,zc+Math.sign(c)*Math.abs(c)**0.82*(d+off)]; }
function headRelief(x,y){ const a=Math.abs(x);
  const ridge=ramp01(-0.040,-0.028,y)*(1-ramp01(0.006,0.028,y)), rise=0.0045+0.0165*(1-ramp01(-0.031,0.008,y));
  const open=1-ramp01(0.75,1.15,Math.hypot((a-0.030)/0.0136,(y-0.001)/0.0072));
  return -0.0085*gauss2(a,y,0.030,0.002,0.017,0.012) + 0.0042*gauss2(a,y,0.027,0.021,0.024,0.007)
    + ridge*rise*Math.exp(-((x/(0.0062+0.003*(1-ramp01(-0.03,0.01,y))))**2)) + 0.0085*gauss2(a,y,0.0105,-0.031,0.0058,0.0055)
    - 0.0014*gauss2(x,y,0,-0.0435,0.0026,0.006) + 0.0045*gauss2(x,y,0,-0.0525,0.0165,0.0046) - 0.0034*gauss2(x,y,0,-0.0586,0.0135,0.0021)
    + 0.0052*gauss2(x,y,0,-0.0650,0.0145,0.0052) - 0.0030*gauss2(x,y,0,-0.0755,0.015,0.0055) + 0.0040*gauss2(x,y,0,-0.093,0.017,0.012)
    + 0.0048*gauss2(a,y,0.046,-0.016,0.015,0.011) - 0.0036*gauss2(a,y,0.040,-0.055,0.015,0.017) + 0.0026*gauss2(a,y,0.030,0.024,0.022,0.006)
    + 0.0024*gauss2(a,y,0.050,-0.080,0.012,0.010) - 0.013*open; }
// o: {skin, lips, brow, blush, iris (colors), seg}
function portraitHead(S,o={}){
  const skin=hex(o.skin||'#d9a287'), lips=hex(o.lips||'#b4524e'), brow=hex(o.brow||'#3a2318'), blush=hex(o.blush||'#cf7a68'), dark=hex('#5a2c26');
  const nu=o.seg||240, nv=nu+20, m={c:skin,r:0.55,p:0};
  const at=(u,v)=>{ const a=(u*2-1)*Math.PI, t=a-0.62*Math.sin(a), y=-0.118+0.240*v, p=headRing(t,y);
    if(p[2]>0) p[2]+=headRelief(p[0],y)*ramp01(0,0.045,p[2]);
    if(y<-0.045) p[1]=-0.045+(y+0.045)*0.79;                                                // a shorter chin
    return p; };
  paintSurf(S,nu,nv,at,p=>{ const [x,y,z]=p, a=Math.abs(x); if(z<0.02) return skin;
    let c=mixC(skin,blush,0.55*gauss2(a,y,0.043,-0.027,0.019,0.015)+0.4*gauss2(x,y,0,-0.030,0.008,0.008));
    c=mixC(c,[skin[0]*0.86,skin[1]*0.74,skin[2]*0.72],0.55*gauss2(a,y,0.030,0.006,0.017,0.010));                        // eyelid and socket tone
    const lipX=1-ramp01(0.012,0.0225,a), up=-0.0508+0.0022*gauss2(a,y,0.0055,y,0.005,1)-0.010*(x/0.023)**2, low=-0.0710+0.012*(x/0.022)**2;
    c=mixC(c,lips,ramp01(low-0.0030,low+0.0022,y)*(1-ramp01(up-0.0022,up+0.0026,y))*lipX*(0.68+0.16*ramp01(-0.062,-0.056,y)));
    c=mixC(c,dark,0.66*gauss2(x,y,0,-0.0584+0.0007*(x/0.02)**2+0.0005*(x/0.02),0.018,0.0012)*(1-ramp01(0.013,0.024,a)));                                          // the line of the mouth
    c=mixC(c,dark,0.75*gauss2(a,y,0.0066,-0.0368,0.0032,0.0017));                                                       // nostrils
    const by=0.0215+0.0052*Math.sin(Math.PI*Math.min(1,Math.max(0,(a-0.009)/0.050))), bw=0.0042*(1-0.50*ramp01(0.036,0.056,a));
    c=mixC(c,brow,0.64*Math.exp(-(((y-by)/bw)**2))*ramp01(0.006,0.020,a)*(1-ramp01(0.044,0.060,a))*(0.86+0.28*vnoise(x*900,y*260,0)));
    return c; },m,{out:true});
  const iris=hex(o.iris||'#4a5a3c'), white=hex('#cfc6bd'), R=0.0140;
  for(const sx of [-1,1]) S.at([sx*0.030,0.001,0.0589],[0,sx*3,0],1,()=>{
    paintSurf(S,48,64,(u,v)=>{ const a=u*Math.PI*2, b=v*Math.PI; return [R*Math.sin(b)*Math.cos(a),R*Math.sin(b)*Math.sin(a),R*Math.cos(b)]; },
      p=>{ const q=Math.acos(Math.min(1,p[2]/R))*180/Math.PI;
        if(q<12) return [0.012,0.008,0.008];
        if(q<29) return mixC(mixC(iris,[0.55,0.36,0.16],1-ramp01(13,21,q)),[0.04,0.05,0.05],ramp01(23,29,q));
        return mixC(white,[0.66,0.5,0.46],ramp01(35,75,q)); },{c:white,r:0.12},{out:true});
    S.at([0.0030,0.0027,R*0.990],[0,0,0],1,()=>S.ssphere(0.0016,{c:'#ffffff',e:0.92},10));
    // lids: shells around the eye ball, their edge an almond
    const lid=(edge,end,r)=>paintSurf(S,48,12,(u,v)=>{ const f=(u*2-1)*84*Math.PI/180, k=1-(u*2-1)**2, e0=edge*k, e=(e0+(end-e0)*v)*Math.PI/180, rr=r*(1-0.10*v*v);
      return [rr*Math.cos(e)*Math.sin(f),rr*Math.sin(e),rr*Math.cos(e)*Math.cos(f)]; },()=>mixC(skin,dark,0.10),{c:skin,r:0.55},{out:true});
    lid(19.5,66,R+0.0019); lid(-20,-55,R+0.0010);
    const rim=(edge,r,th,col)=>strand(S,s=>{ const f=(s*2-1)*80*Math.PI/180, e=edge*(1-(s*2-1)**2)*Math.PI/180;
      return [r*Math.cos(e)*Math.sin(f),r*Math.sin(e),r*Math.cos(e)*Math.cos(f)]; },p=>norm(p),th,th*0.8,{c:col,r:0.6},{n:24,seg:8,taper:s=>0.35+0.65*Math.sin(Math.PI*s)});
    rim(21.5,R+0.0017,0.0012,'#b0745c'); rim(19,R+0.0025,0.0014,'#170905');                                     // lid margin, then the lashes
    rim(-20,R+0.0010,0.0011,'#b9806a'); rim(31,R+0.0018,0.0006,'#9a6452'); });
}

// ---------- long wavy hair for portraitHead: locks from a side parting, the face kept clear ----------
// o: {col, hi (highlight colour), n (locks), length (lowest y), wave}
function portraitHair(S,o={}){
  const col=hex(o.col||'#4a2417'), hi=hex(o.hi||'#8a4a26'), len_=o.length===undefined?-0.215:o.length, wave=o.wave===undefined?1:o.wave;
  const up=p=>norm([p[0],0.15*p[1],p[2]+0.012]), mat=k=>({c:mixC(col,hi,k),r:0.78,p:'hair',s:0.008});
  const sheen=k=>(s,p)=>mixC(col,hi,Math.min(1,k+0.75*Math.exp(-(((p[1]-0.078-0.008*Math.sin(p[0]*110+p[2]*70))/0.017)**2))));
  const line=t=>{ const a=Math.abs(t); return a<0.9?0.074-0.020*(a/0.9)**2:a<1.6?0.054-(a-0.9)*0.075:-0.055; };  // hair line height by azimuth
  paintSurf(S,120,40,(u,v)=>{ const t=(u*2-1)*Math.PI, y0=line(t), y=y0+(0.1225-y0)*Math.sin(v*Math.PI/2); return headRing(t,y,0.0045*ramp01(0,0.2,v)+0.0008); },
    p=>mixC(col,hi,0.25*ramp01(0.05,0.12,p[1])),mat(0),{out:true});
  const lock=(t0,y0,t1,y1,w,off,k,ph)=>{ const path=s=>{
      const t=t0+(t1-t0)*ramp01(0,0.62,s), fall=s**1.25, y=y0+(y1-y0)*fall+0.012*Math.sin(Math.PI*Math.min(1,s*2))*(y0>0.1?1:0.3);
      const below=ramp01(0.005,-0.11,y), r=off*(0.55+0.45*Math.sin(Math.PI*Math.min(1,s*1.5)))+0.020*below+wave*0.0105*Math.sin(s*11+ph)*below;
      const p=headRing(t+wave*0.10*Math.sin(s*13+ph*1.7)*below,Math.min(0.1222,Math.max(y,-0.012)),r); p[1]=Math.min(y,0.129);
      return p; };
    strand(S,path,up,w,w<0.0009?w:Math.min(w,0.0016),mat(k),{n:34,seg:4,col:sheen(k),taper:q=>1-0.9*q*q*q}); };
  const n=o.n||900, parting=-0.42, locks=30;
  const G=[]; for(let j=0;j<locks;j++){ const t1=((j+rnd(0.2,0.8))/locks*2-1)*Math.PI; G.push({t1,t0:t1>0?parting*0.6+rnd(-0.1,1.2):parting-rnd(0,1.2),y:len_+rnd(-0.015,0.05),off:rnd(0.006,0.021),k:rnd(0,0.22),ph:rnd(0,6.28)}); }
  for(let i=0;i<n;i++){ const g=G[i%locks], t1=g.t1+rnd(-0.10,0.10), a=Math.abs(t1); if(a<1.18) continue;
    lock(g.t0+rnd(-0.08,0.08),0.119+rnd(-0.004,0.003),t1,g.y+rnd(-0.012,0.012)+(a<1.6?0.02:0),rnd(0.0016,0.0034),g.off+rnd(-0.0025,0.0025),g.k+rnd(0,0.08),g.ph+rnd(-0.25,0.25)); }
  // the swept fringe: from the parting across the forehead to the temple, then down with the rest
  for(const [to,m] of [[1,96],[-1,56]]) for(let i=0;i<m;i++){ const f=i/(m-1), side=to>0?1.30+f*0.55:1.30+f*0.4;
    const y1=len_+rnd(0,0.07), top=0.118-f*0.010, mid=0.068+0.040*f+rnd(-0.004,0.004), ph=rnd(0,6.28), tS=parting+to*f*0.05;
    const T=[[0,tS,top],[0.22,parting+to*(to>0?0.55:0.30),mid+0.012],[0.45,to*(to>0?0.80:1.0),mid-0.016],[0.62,to*side,0.012+0.03*f],[0.8,to*(side+0.12),-0.075],[1,to*(side+0.1),y1]];
    const path=s=>{ const [t,y]=keyAt(T,s), below=ramp01(0.0,-0.11,y), r=0.0075+0.008*f+0.024*below+wave*0.010*Math.sin(s*12+ph)*below;
      const p=headRing(t,Math.min(0.1222,Math.max(y,-0.012)),r); p[1]=y+(y>0.1?0.006:0); return p; };
    const k=rnd(0,0.2); strand(S,path,up,rnd(0.0018,0.0036),0.0010,mat(k),{n:40,seg:4,col:sheen(k),taper:q=>1-0.85*q*q}); }
  // stray hairs: thin, a little off the mass, and short wisps that soften the hair line
  for(let i=0;i<130;i++){ const t1=(rnd()<0.5?-1:1)*rnd(1.15,3.1); lock(parting+rnd(-1,1),0.12,t1,len_+rnd(-0.01,0.09),rnd(0.0005,0.0009),rnd(0.016,0.032),rnd(0.3,0.9),rnd(0,6.28)); }
  for(let i=0;i<150;i++){ const t=rnd(-1.7,1.7), y=line(t)+rnd(0.001,0.010), dir=t<parting?-1:1, L=rnd(0.012,0.030);
    strand(S,q=>{ const p=headRing(t+dir*q*L*11,Math.min(0.1222,y+0.012*q-0.016*q*q),0.0016+0.004*q*q); return p; },up,0.0006,0.0005,mat(rnd(0,0.5)),{n:8,seg:4,taper:q=>1-0.9*q}); }
}

// ---------- fruit (stands on y=0); kind: 'apple'|'pear'|'lemon'|'orange'|'plum'|'fig' ----------
function fruit(S,kind,r,o={}){
  const K={apple:{a:'#b3261e',b:'#e0b23a',prof:[[0,0.16],[0.06,0.42],[0.2,0.78],[0.45,0.98],[0.68,1],[0.86,0.82],[0.95,0.55],[0.93,0.3],[0.86,0.04]],h:1.75,rough:0.28},
    pear:{a:'#c9b23c',b:'#7f9a2e',prof:[[0,0.1],[0.04,0.55],[0.16,0.9],[0.34,1],[0.5,0.86],[0.66,0.56],[0.82,0.42],[0.94,0.3],[1,0.04]],h:2.5,rough:0.4},
    lemon:{a:'#f0c81e',b:'#d9a411',prof:[[0,0.03],[0.04,0.2],[0.12,0.55],[0.3,0.92],[0.5,1],[0.72,0.9],[0.88,0.55],[0.95,0.22],[1,0.03]],h:2.6,rough:0.45},
    orange:{a:'#e7781a',b:'#c9540f',prof:[[0,0.05],[0.04,0.4],[0.18,0.78],[0.4,0.98],[0.6,0.99],[0.82,0.8],[0.95,0.45],[0.98,0.2],[0.96,0.02]],h:1.9,rough:0.55},
    plum:{a:'#3b2258',b:'#8a3252',prof:[[0,0.04],[0.06,0.45],[0.22,0.82],[0.46,1],[0.68,0.95],[0.86,0.72],[0.96,0.4],[0.95,0.16],[0.92,0.02]],h:2.15,rough:0.3},
    fig:{a:'#4b2344',b:'#7d8a3a',prof:[[0,0.05],[0.05,0.6],[0.2,0.95],[0.38,1],[0.56,0.8],[0.74,0.45],[0.9,0.22],[1,0.04]],h:2.1,rough:0.6}}[kind];
  const a=hex(o.col||K.a), b=hex(o.col2||K.b), H=K.h*r, T=K.prof.map((q,i)=>[i,q[0],q[1]]), ph=rnd(0,6.28), lobes=kind==='apple'?5:3;
  const at=(u,v)=>{ const t=u*Math.PI*2, [y,w]=keyAt(T,v*(T.length-1)), k=r*w*(1+(kind==='apple'?0.025:0.012)*Math.cos(lobes*t+ph)*(1-v*0.5)+0.02*Math.sin(t+ph));
    return [Math.cos(t)*k,y*H,-Math.sin(t)*k]; };
  paintSurf(S,96,64,at,p=>{ const t=Math.atan2(-p[2],p[0]), n=fbm(p[0]/r*2.2+ph,p[1]/r*1.3,p[2]/r*2.2,4), streak=vnoise(t*9+ph,p[1]/r*1.6,0);
      let c=mixC(a,b,ramp01(0.38,0.66,n+0.16*Math.sin(t*1.0+ph)+(kind==='apple'?(streak-0.5)*0.35:0)));
      c=mixC(c,[0.33,0.22,0.08],0.7*ramp01(0.93,1.0,p[1]/H)*(kind==='lemon'?0:1));
      return c.map(x=>x*(0.94+0.12*vnoise(p[0]/r*14,p[1]/r*14,p[2]/r*14))); },{c:a,r:K.rough},{out:false});
  if(kind!=='orange'&&kind!=='lemon'){ const top=K.prof[K.prof.length-1][0]*H, bend=rnd(-0.4,0.4)*r;
    strand(S,s=>[bend*s*s,top+s*r*0.55,0],()=>[0,0,1],r*0.055,r*0.055,{c:'#4a3018',r:0.7},{n:10,seg:8,taper:s=>1-0.35*s});
    if(o.leaf) leafBlade(S,[bend*0.5,top+r*0.3,0],r*1.2,o.leaf===true?35:o.leaf); }
}
// curved leaf blade from p, length L, turned yaw degrees
function leafBlade(S,p,L,yaw=0,col='#4f6d2c'){ const c=hex(col);
  S.at(p,[0,yaw,0],1,()=>paintSurf(S,32,14,(u,v)=>{ const w=L*0.27*Math.sin(Math.PI*Math.min(0.97,u*0.92+0.04))*(1-0.3*u), q=v*2-1;
    return [u*L,L*(0.28*u-0.30*u*u)+Math.abs(q)*w*0.35+Math.sin(u*9)*L*0.008,q*w]; },
    q=>mixC(c,[c[0]*1.5,c[1]*1.35,c[2]*1.1],Math.exp(-((q[2]/(L*0.012))**2))),{c,r:0.45},{})); }
