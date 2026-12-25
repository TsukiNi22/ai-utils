// =====================================================================
//  Model builders: shapes with holes extruded with a bevel (letters, logos, plates), drawn with S.mesh (reference/build.md)
//  A shape is {pts: [[x, y], ...], holes: [[[x, y], ...], ...]}, y up; a glyph or a logo is a list of shapes.
//  A mesh is {p: positions, n: normals, uv, i: indices, g: [{name, start, count}]}, made once and drawn any number of times.
// =====================================================================

// options over their defaults; an unknown name is an error that gives the right ones
function takeOpts(call,o,d){ for(const k in o) if(!(k in d)) throw new Error(`${call}: no option '${k}' (write one of: ${Object.keys(d).join(' ')})`); const r={...d}; for(const k in o) if(o[k]!==undefined) r[k]=o[k]; return r; }
function takeName(call,what,k,L){ if(!Object.hasOwn(L,k)) throw new Error(`${call}: no ${what} '${k}' (write one of: ${Object.keys(L).join(' ')})`); return L[k]; }

const limit=(v,a,b)=>v<a?a:v>b?b:v;
const ringArea=r=>{ let s=0; for(let i=0,j=r.length-1;i<r.length;j=i++) s+=r[j][0]*r[i][1]-r[i][0]*r[j][1]; return s/2; };
// a clean ring: no double point, turned the way asked (1 counterclockwise, -1 clockwise); null when it has no area
function cleanRing(r,way,eps=1e-9){ const o=[]; for(const p of r){ const q=o[o.length-1]; if(!q||Math.hypot(p[0]-q[0],p[1]-q[1])>eps) o.push([p[0],p[1]]); }
  while(o.length>1&&Math.hypot(o[0][0]-o[o.length-1][0],o[0][1]-o[o.length-1][1])<=eps) o.pop();
  const a=o.length>2?ringArea(o):0; if(Math.abs(a)<eps) return null; return a*way<0?o.reverse():o; }
// any input as a list of clean shapes: one shape, a list of shapes, or a bare list of points
function shapeList(s){ const L=Array.isArray(s)?(s.length&&Array.isArray(s[0])?[{pts:s}]:s):[s];
  return L.map(q=>{ const pts=cleanRing(q.pts,1); return pts&&{pts,holes:(q.holes||[]).map(h=>cleanRing(h,-1)).filter(Boolean)}; }).filter(Boolean); }

// ---------- triangulation (ear clipping, the holes joined to the outline by bridges) ----------
// rings = [outline counterclockwise, hole clockwise, ...] of {x, y, id}; returns the ids of the triangles, counterclockwise
function triangulate(rings){
  const area2=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x), T=[];
  const link=r=>{ const V=r.map(p=>({x:p.x,y:p.y,id:p.id})); V.forEach((v,i)=>{ v.next=V[(i+1)%V.length]; v.prev=V[(i+V.length-1)%V.length]; }); return V; };
  const inside=(a,b,c,p)=>area2(a,b,p)>=0&&area2(b,c,p)>=0&&area2(c,a,p)>=0;
  let start=link(rings[0])[0];
  // the rightmost hole first: a ray to the right finds the edge it sees, then the vertex to bridge to
  const holes=rings.slice(1).map(r=>link(r).reduce((a,b)=>b.x>a.x?b:a)).sort((a,b)=>b.x-a.x);
  for(const h of holes){ let bx=Infinity, e=null, v=start;
    do{ const w=v.next; if(v.y<=h.y&&w.y>=h.y&&w.y>v.y){ const x=v.x+(h.y-v.y)/(w.y-v.y)*(w.x-v.x); if(x>=h.x-1e-9&&x<bx){ bx=x; e=v; } } v=w; }while(v!==start);
    if(!e) continue; // a hole outside of its outline
    let q=e.x>e.next.x?e:e.next; const m={x:bx,y:h.y}; if(e.y===h.y&&e.x===bx) q=e; else if(e.next.y===h.y&&e.next.x===bx) q=e.next;
    if(q.x!==bx||q.y!==h.y){ let best=Infinity; const Q=q, up=Q.y>h.y; v=start;
      do{ if(v!==Q&&v.x>=h.x&&v.x<=Q.x&&area2(v.prev,v,v.next)<=0&&(up?inside(h,m,Q,v):inside(h,Q,m,v))){ const t=Math.abs(v.y-h.y)/(v.x-h.x||1e-12);
          if(t<best-1e-12||(Math.abs(t-best)<=1e-12&&v.x<q.x)){ best=t; q=v; } } v=v.next; }while(v!==start); }
    // several vertices can stand on the point of an older bridge: the one whose corner sees the hole
    const sees=u=>{ const l=area2(u.prev,u,u.next)>0, a=area2(u,u.next,h)>=0, b=area2(u.prev,u,h)>=0; return l?a&&b:a||b; };
    v=start; if(!sees(q)) do{ if(v.x===q.x&&v.y===q.y&&sees(v)){ q=v; break; } v=v.next; }while(v!==start);
    const q2={x:q.x,y:q.y,id:q.id}, h2={x:h.x,y:h.y,id:h.id}; // the bridge, there and back
    q2.next=q.next; q.next.prev=q2; h2.prev=h.prev; h.prev.next=h2; q.next=h; h.prev=q; h2.next=q2; q2.prev=h2; }
  let n=1; for(let v=start.next;v!==start;v=v.next) n++;
  const convex=v=>area2(v.prev,v,v.next)>0; for(let v=start,k=0;k<n;k++,v=v.next) v.cx=convex(v);
  const ear=(v,loose)=>{ const a=v.prev, b=v, c=v.next; if(!v.cx) return false; const x0=Math.min(a.x,b.x,c.x), x1=Math.max(a.x,b.x,c.x), y0=Math.min(a.y,b.y,c.y), y1=Math.max(a.y,b.y,c.y);
    for(let p=c.next;p!==a;p=p.next){ if(p.cx||p.x<x0||p.x>x1||p.y<y0||p.y>y1) continue;
      if((p.x===a.x&&p.y===a.y)||(p.x===b.x&&p.y===b.y)||(p.x===c.x&&p.y===c.y)) continue;
      if(loose?area2(a,b,p)>0&&area2(b,c,p)>0&&area2(c,a,p)>0:inside(a,b,c,p)) return false; } return true; };
  let v=start, miss=0, loose=false;
  while(n>3){ const a0=v.prev, c0=v.next, flat=Math.abs(area2(a0,v,c0))<1e-14&&(loose||(a0.x-v.x)*(c0.x-v.x)+(a0.y-v.y)*(c0.y-v.y)>=0); // a point on a straight side stays: its neighbour face has it too
    if(flat||ear(v,loose)){ if(!flat) T.push(v.prev.id,v.id,v.next.id); const a=v.prev, c=v.next; a.next=c; c.prev=a; a.cx=convex(a); c.cx=convex(c); n--; miss=0; loose=false; v=c.next; }
    else { v=v.next; if(++miss>n){ if(loose) break; loose=true; miss=0; } } }
  if(n===3&&area2(v.prev,v,v.next)>1e-14) T.push(v.prev.id,v.id,v.next.id);
  return T; }

// ---------- outline moved inwards (d > 0) or outwards (d < 0) ----------
// Every edge moves at speed 1 along its normal and keeps its direction. An edge whose length falls to 0 leaves its ring (a small round corner
// becomes a sharp one); a hollow corner that reaches the edge in front cuts the ring in two, or joins two rings: a wide bevel ends in a ridge.
// steps: the distances to record, rising. Returns {faces: pieces of edges with their samples {d, l, r, nl, nr}, rings: what is left}, null when it failed
function insetRings(rings,steps,crease){
  if(steps[steps.length-1]<0){ const r=insetRings(rings.map(q=>[...q].reverse()),steps.map(v=>-v),crease); return r&&{faces:[],rings:r.rings.map(q=>q.reverse())}; }
  const cc=Math.cos(crease*Math.PI/180), faces=[]; let act=[], seen=[], t=0, total=0; const X=(v,q)=>v.x+v.vx*(q-v.t), Y=(v,q)=>v.y+v.vy*(q-v.t);
  const vert=(x,y,pe,ne,open)=>{ const v={x,y,t,pe,ne,open,cut:null}; pe.b=v; ne.a=v; aim(v); return v; };
  // speed that keeps both edges at the same distance; hollow = the corner points into the shape, never after a cut (open)
  const aim=v=>{ const a=v.pe, b=v.ne, k=1+a.nx*b.nx+a.ny*b.ny, c=a.dx*b.dy-a.dy*b.dx; v.hollow=c<-1e-9&&!v.open&&k>1e-6;
    if(k<1e-10||(k<0.5&&c<=0&&!v.hollow)){ v.vx=-a.dx*1e5; v.vy=-a.dy*1e5; } else { const s=-1/k; v.vx=(a.nx+b.nx)*s; v.vy=(a.ny+b.ny)*s; } };
  const piece=(e,sub)=>{ const q={dx:e.dx,dy:e.dy,nx:e.nx,ny:e.ny,len:e.len,u:e.u,s:[],sub,live:true}; faces.push(q); return q; };
  // a sharp hollow corner gets a small flat side of its own, or its tip would run far away
  for(const r of rings){ const n=r.length, D=r.map((p,i)=>{ const q=r[(i+1)%n], l=Math.hypot(q[0]-p[0],q[1]-p[1]); return [(q[0]-p[0])/l,(q[1]-p[1])/l,l]; }), E=[], V=[]; let acc=0;
    r.forEach((p,i)=>{ const a=D[(i+n-1)%n], b=D[i]; if(a[0]*b[1]-a[1]*b[0]<0&&1+a[0]*b[0]+a[1]*b[1]<0.3){ const x=a[0]+b[0], y=a[1]+b[1], l=Math.hypot(x,y); // the two directions nearly opposite: their sum is across the tip
        const d=l>1e-6?[x/l,y/l]:[a[1],-a[0]]; V.push(p); E.push(piece({dx:d[0],dy:d[1],nx:d[1],ny:-d[0],len:0,u:acc},false)); }
      V.push(p); E.push(piece({dx:b[0],dy:b[1],nx:b[1],ny:-b[0],len:b[2],u:acc},false)); acc+=b[2]; });
    V.forEach((p,i)=>vert(p[0],p[1],E[(i+E.length-1)%E.length],E[i])); act.push(E); total+=E.length; }
  const nrm=(v,e)=>{ const o=v.pe===e?v.ne:v.pe; if(e.nx*o.nx+e.ny*o.ny<cc) return [e.nx,e.ny]; const x=e.nx+o.nx, y=e.ny+o.ny, l=Math.hypot(x,y)||1; return [x/l,y/l]; };
  const note=e=>{ const q=e.s[e.s.length-1]; if(!q||t-q.d>1e-12) e.s.push({d:t,l:[X(e.a,t),Y(e.a,t)],r:[X(e.b,t),Y(e.b,t)],nl:nrm(e.a,e),nr:nrm(e.b,e)}); };
  // time at which the edge has no length left
  const life=e=>{ const l=(X(e.b,t)-X(e.a,t))*e.dx+(Y(e.b,t)-Y(e.a,t))*e.dy, c=(e.b.vx-e.a.vx)*e.dx+(e.b.vy-e.a.vy)*e.dy; e.end=l<=1e-10&&c<=0?t:c<-1e-12?t+Math.max(l/-c,0):Infinity; };
  // time at which a hollow corner meets an edge, between its ends
  const meet=(v,e)=>{ if(e===v.pe||e===v.ne||!e.live) return; const x=X(v,t), y=Y(v,t), h=(X(e.a,t)-x)*e.nx+(Y(e.a,t)-y)*e.ny, w=1+v.vx*e.nx+v.vy*e.ny; if(w<=1e-9||h<-1e-9||(h<1e-9&&(e.a===v.ne.b||e.b===v.pe.a))) return;
    const q=t+Math.max(h/w,0); if(q>to||(v.cut&&q>=v.cut.t)||q>e.end+1e-9) return; const px=X(v,q), py=Y(v,q);
    if((px-X(e.a,q))*e.dx+(py-Y(e.a,q))*e.dy<-1e-9||(X(e.b,q)-px)*e.dx+(Y(e.b,q)-py)*e.dy<-1e-9) return; v.cut={t:q,e}; };
  const to=steps[steps.length-1], each=f=>{ for(const R of act) for(const e of R) f(e); };
  const drop=R=>{ for(const e of R){ note(e); e.live=false; } };
  // a ring with no area left is finished
  const flat=R=>{ if(R.length<3) return true; let s=0, l=0; for(const e of R){ const ax=X(e.a,t), ay=Y(e.a,t), bx=X(e.b,t), by=Y(e.b,t); s+=ax*by-bx*ay; l+=Math.abs(bx-ax)+Math.abs(by-ay); } return Math.abs(s)<l*1e-8; };
  each(note); if(to>0) each(life); if(to>0) each(e=>{ if(e.a.hollow){ each(f=>meet(e.a,f)); seen.push(e.a); } });
  const after=(R0,dirty)=>{ const keep=[]; for(const R of R0) if(flat(R)) drop(R); else keep.push(R); act=act.concat(keep); // what the event changed is looked at again
    for(const e of dirty) if(e.live) life(e); const fresh=new Set(); for(const e of dirty) if(e.live){ if(e.a.hollow) fresh.add(e.a); if(e.b.hollow) fresh.add(e.b); }
    seen=seen.filter(v=>v.pe.live&&v.ne.live&&v.pe.b===v&&v.ne.a===v&&!fresh.has(v)); for(const v of seen){ if(v.cut&&(!v.cut.e.live||dirty.includes(v.cut.e))){ v.cut=null; each(f=>meet(v,f)); } else for(const e of dirty) meet(v,e); }
    for(const v of fresh){ v.cut=null; each(f=>meet(v,f)); seen.push(v); } };
  let k=0, turns=0; while(k<steps.length&&steps[k]<=1e-12) k++;
  while(k<steps.length&&act.length){ if(++turns>total*6+60) return null; let at=steps[k], hit=null, cut=null;
    each(e=>{ if(e.end<at){ at=e.end; hit=e; } }); for(const v of seen) if(v.cut&&v.cut.t<at-1e-11){ at=v.cut.t; cut=v; hit=null; }
    t=Math.max(t,at); if(!hit&&!cut){ each(note); k++; continue; }
    if(hit){ const e=hit, R=act.find(r=>r.includes(e)), p=e.a.pe, q=e.b.ne; act.splice(act.indexOf(R),1); note(e); note(p); note(q); e.live=false; R.splice(R.indexOf(e),1);
      if(R.length>2) vert((X(e.a,t)+X(e.b,t))/2,(Y(e.a,t)+Y(e.b,t))/2,p,q); after([R],[p,q]); }
    else { const v=cut, e=v.cut.e, p=v.pe, q=v.ne, x=X(v,t), y=Y(v,t), Rv=act.find(r=>r.includes(p)), Re=act.find(r=>r.includes(e)), a=e.a, b=e.b; note(e); note(p); note(q); e.live=false;
      const e1=piece(e,true), e2=piece(e,true); a.ne=e1; e1.a=a; b.pe=e2; e2.b=b; vert(x,y,e1,q,true); vert(x,y,p,e2,true); note(e1); note(e2);
      const turn=(R,f)=>{ const i=R.indexOf(f); return [...R.slice(i),...R.slice(0,i)]; }; act=act.filter(r=>r!==Rv&&r!==Re); let out;
      if(Rv===Re){ const L=turn(Rv,q), i=L.indexOf(e); out=[[...L.slice(0,i),e1],[e2,...L.slice(i+1)]]; } else out=[[e1,...turn(Rv,q),e2,...turn(Re,e).slice(1)]];
      after(out,[e1,e2,p,q]); } }
  return {faces,rings:act.map(R=>R.map(e=>[X(e.a,t),Y(e.a,t)]))}; }
// true when outlines cross
function ringsCross(rings){ const S=[]; rings.forEach(r=>r.forEach((a,i)=>{ const b=r[(i+1)%r.length]; S.push([a[0],a[1],b[0],b[1],a,b]); })); S.sort((a,b)=>Math.min(a[0],a[2])-Math.min(b[0],b[2]));
  const o=(ax,ay,bx,by,cx,cy)=>{ const v=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax); return Math.abs(v)<1e-10?0:v; };
  for(let i=0;i<S.length;i++){ const s=S[i], x1=Math.max(s[0],s[2]), y0=Math.min(s[1],s[3]), y1=Math.max(s[1],s[3]);
    for(let j=i+1;j<S.length&&Math.min(S[j][0],S[j][2])<=x1;j++){ const q=S[j]; if(Math.min(q[1],q[3])>y1||Math.max(q[1],q[3])<y0||s[4]===q[5]||s[5]===q[4]) continue;
      if(o(s[0],s[1],s[2],s[3],q[0],q[1])*o(s[0],s[1],s[2],s[3],q[2],q[3])<0&&o(q[0],q[1],q[2],q[3],s[0],s[1])*o(q[0],q[1],q[2],q[3],s[2],s[3])<0) return true; } }
  return false; }
// the move asked, or the widest one below it that stays clean (k: the part kept)
function insetSafe(rings,steps,crease){ for(let k=1;k>0.02;k*=0.8){ const r=insetRings(rings,steps.map(v=>v*k),crease); if(r&&!ringsCross(r.rings)) return {...r,k}; }
  return {...insetRings(rings,[0],crease),k:0}; }
// loose rings as shapes: every clockwise ring goes in the smallest outline around it
function ringsToShapes(rings){ const out=[], R=rings.filter(r=>r.length>2), inside=(p,r)=>{ let z=false; for(let i=0,j=r.length-1;i<r.length;j=i++) if((r[i][1]>p[1])!==(r[j][1]>p[1])&&p[0]<(r[j][0]-r[i][0])*(p[1]-r[i][1])/(r[j][1]-r[i][1])+r[i][0]) z=!z; return z; };
  for(const r of R){ const a=ringArea(r); if(a>1e-10) out.push({pts:r,holes:[],a}); } out.sort((a,b)=>a.a-b.a);
  for(const r of R) if(ringArea(r)<-1e-10){ const s=out.find(q=>inside(r[0],q.pts)); if(s) s.holes.push(r); } return out.map(({pts,holes})=>({pts,holes})); }

// ---------- extrusion ----------
// cut of the bevel: t 0 (on the side wall) .. 1 (on the face) -> [part of the inset, part of the height]
const BEVELS={round:t=>[1-Math.cos(t*Math.PI/2),Math.sin(t*Math.PI/2)], chamfer:t=>[t,t], cove:t=>[Math.sin(t*Math.PI/2),1-Math.cos(t*Math.PI/2)],
  step:t=>t<1/3?[0,t*1.5]:t<2/3?[(t-1/3)*3,0.5]:[1,0.5+(t-2/3)*1.5]};
// shapes -> mesh, in the XY plane, the face towards +Z, the middle of the depth on z = 0. o: {depth 0.2, bevel (width, 0 none), bevelH (height along z, = bevel),
//   bevelSteps 4, profile: round | chamfer | cove | step | function, grow 0..1 (part of the bevel put outside of the outline: thin letters stay legible),
//   back: true (same bevel) | 'flat' | false (open), crease 35 (degrees: sharper corners stay sharp), hollow: false fills the holes}
// Parts of the mesh: front, bevel, side, back. uv = the plane of the shape (front, bevel, back), length along the outline and z (side), in units of the shape.
// A bevel wider than half a stroke ends in a ridge (chiselled letters: profile 'chamfer', bevel large: it is cut to the widest stroke, the ridge is bevelH high)
function extrudeShape(shapes,o={}){
  o=takeOpts('extrudeShape',o,{depth:0.2,bevel:0,bevelH:undefined,bevelSteps:4,profile:'round',grow:0,back:true,crease:35,hollow:true});
  const {depth,crease,back}=o; let bw=Math.max(o.bevel,0); const N=Math.max(1,Math.round(o.bevelSteps)), prof=typeof o.profile==='function'?o.profile:takeName('extrudeShape','profile',o.profile,BEVELS);
  const bh=Math.min(o.bevelH===undefined?bw:o.bevelH,depth/(back===true?2.0001:1.0001)), n=o.profile==='chamfer'?1:o.profile==='step'?3:N, round=o.profile==='round';
  const parts={front:[],bevel:[],side:[],back:[]}, P=[], NR=[], UV=[], bevels=[], z1=depth/2;
  const vert=(x,y,z,nx,ny,nz,u,v)=>{ P.push(x,y,z); NR.push(nx,ny,nz); UV.push(u,v); return P.length/3-1; };
  // thin slivers on a ridge may turn over by a rounding: put back on the side of their normals
  const sided=(G,a,b,c)=>{ const v=(i,j)=>[P[j*3]-P[i*3],P[j*3+1]-P[i*3+1],P[j*3+2]-P[i*3+2]], m=cross(v(a,b),v(a,c)); m[0]*NR[a*3]+m[1]*NR[a*3+1]+m[2]*NR[a*3+2]<0?G.push(a,c,b):G.push(a,b,c); };
  // four corners, the left ones first from the wall to the face; a corner closed on itself gives one triangle
  const quad=(G,a,b,c,d,s)=>{ const same=(i,j)=>Math.abs(P[i*3]-P[j*3])<1e-12&&Math.abs(P[i*3+1]-P[j*3+1])+Math.abs(P[i*3+2]-P[j*3+2])<1e-12;
    if(!same(a,b)) s>0?sided(G,a,b,c):sided(G,a,c,b); if(!same(c,d)) s>0?sided(G,a,c,d):sided(G,a,d,c); };
  let list=shapeList(shapes); if(!o.hollow) list=list.map(S=>({pts:S.pts,holes:[]}));
  if(bw>0&&o.grow>0) list=list.flatMap(S=>shapeList(ringsToShapes(insetSafe([S.pts,...S.holes],[-bw*Math.min(o.grow,1)],crease).rings)));
  // a bevel wider than every stroke stops where the widest one closes: its ridge has the whole bevelH
  if(bw>0&&list.length){ let reach=0; for(const S of list){ const I=insetSafe([S.pts,...S.holes],[bw],crease); if(I.rings.length||I.k<1){ reach=bw; break; } for(const e of I.faces) reach=Math.max(reach,e.s[e.s.length-1].d); } if(reach>1e-9) bw=Math.min(bw,reach); }
  for(const S of list){ const rings=[S.pts,...S.holes];
    const K=[]; for(let i=0;i<=n;i++) K.push(prof(i/n)); const ds=K.map(q=>q[0]*bw);
    // a profile may stay at the same distance (the riser of a step): one record per distance is enough
    const I=bw>0?insetSafe(rings,ds.filter((d,i)=>!i||d>ds[i-1]+1e-12),crease):insetRings(rings,[0],crease), k=bw>0?I.k:1; bevels.push(bw*k);
    const H=K.map(q=>[q[0]*bw*k,q[1]*bh*Math.min(1,k*1.0001)]), hTop=bw>0?H[n][1]:0, wall=z1-hTop, zb=back===true?-wall:-z1;
    const at=(s,d)=>{ let i=1; while(i<s.length-1&&s[i].d<d-1e-12) i++; const a=s[i-1]||s[0], b=s[i]||a, w=b.d-a.d; const t=w>1e-12?Math.min(Math.max((d-a.d)/w,0),1):1;
      const m=(p,q)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]; return {l:m(a.l,b.l),r:m(a.r,b.r),nl:t>0.5?b.nl:a.nl,nr:t>0.5?b.nr:a.nr}; };
    for(const e of I.faces){ const s0=e.s[0], dEnd=e.s[e.s.length-1].d;
      if(!e.sub){ const a=vert(s0.l[0],s0.l[1],zb,s0.nl[0],s0.nl[1],0,e.u,zb), b=vert(s0.r[0],s0.r[1],zb,s0.nr[0],s0.nr[1],0,e.u+e.len,zb);
      const c=vert(s0.r[0],s0.r[1],wall,s0.nr[0],s0.nr[1],0,e.u+e.len,wall), d=vert(s0.l[0],s0.l[1],wall,s0.nl[0],s0.nl[1],0,e.u,wall); if(wall>zb+1e-9) quad(parts.side,a,b,c,d,1); }
      if(!(bw>0)) continue;
      for(let i=0;i<n;i++){ const [d0,h0]=H[i], [d1,h1]=H[i+1]; if(d0>dEnd-1e-12&&(!e.live||d1>d0)) break; if(d1<s0.d+1e-12&&d1>d0||d1<s0.d-1e-12) continue; const w=Math.hypot(d1-d0,h1-h0); if(w<1e-12) continue;
        // normal of the cut at both ends: smooth along a curved profile, flat on a chamfer and on the parts of a step
        const slope=(j,f)=>{ let dd=d1-d0, dh=h1-h0; if(n>1&&o.profile!=='step'){ const A=H[Math.max(j-1,0)], B=H[Math.min(j+1,n)]; dd=B[0]-A[0]; dh=B[1]-A[1]; if(round){ if(j===0){ dd=0; dh=1; } else if(j===n){ dd=1; dh=0; } } } const l=Math.hypot(dd,dh)||1; return [dh/l,dd/l]; };
        const from=Math.max(d0,s0.d), stops=[from,...e.s.map(s=>s.d).filter(q=>q>from+1e-9&&q<d1-1e-9),Math.min(d1,dEnd)], S0=slope(i), S1=slope(i+1);
        for(let j=0;j<stops.length-1;j++){ const row=f=>{ const t=d1>d0?(f-d0)/(d1-d0):0, q=at(e.s,f), h=wall+h0+(h1-h0)*t, x=S0[0]+(S1[0]-S0[0])*t, z=S0[1]+(S1[1]-S0[1])*t, l=Math.hypot(x,z)||1; return {q,h,x:x/l,z:z/l}; };
          const A=row(stops[j]), B=row(stops[j+1]); if(d1<=d0+1e-12){ B.h=wall+h1; B.x=S1[0]; B.z=S1[1]; }
          for(const s of back===true?[1,-1]:[1]){ const V=(R,q,m)=>vert(q[0],q[1],R.h*s,m[0]*R.x,m[1]*R.x,R.z*s,q[0],q[1]); quad(parts.bevel,V(A,A.q.l,A.q.nl),V(A,A.q.r,A.q.nr),V(B,B.q.r,B.q.nr),V(B,B.q.l,B.q.nl),s); } } } }
    const cap=(R,z,s,G)=>{ const L=[]; const rs=R.map(r=>r.map(v=>{ L.push(v); return {x:v[0],y:v[1],id:L.length-1}; })); const base=P.length/3; for(const v of L) vert(v[0],v[1],z,0,0,s,v[0],v[1]);
      const T=triangulate(rs); for(let i=0;i<T.length;i+=3) s>0?G.push(base+T[i],base+T[i+1],base+T[i+2]):G.push(base+T[i],base+T[i+2],base+T[i+1]); };
    const face=bw>0?ringsToShapes(I.rings):[S]; for(const q of face){ const r=[q.pts,...q.holes]; cap(r,z1,1,parts.front); if(back===true) cap(r,-z1,-1,parts.back); } if(back==='flat') cap(rings,-z1,-1,parts.back); }
  const thin=bw>0?Math.min(...bevels)/bw:1; if(thin<0.5&&typeof lint==='function') lint('bevel-narrowed',`bevel ${bw} is wider than a stroke, ${(thin*bw).toFixed(3)} kept`,'extrudeShape {bevel: smaller} or {grow: 1}');
  const i=[], g=[]; for(const name in parts) if(parts[name].length){ g.push({name,start:i.length,count:parts[name].length}); for(const q of parts[name]) i.push(q); }
  return new Mesh({p:Float32Array.from(P),n:Float32Array.from(NR),uv:Float32Array.from(UV),i:Uint32Array.from(i),g,bevels}); }

// ---------- drawing ----------
// draws a mesh at the current transform. m: one material, or one per part {front, bevel, side, back} (a missing one takes `front`, or `all`)
Builder.prototype.mesh=function(q,m){ const M=this.M, B=this.cur, per=m&&typeof m==='object'&&!Array.isArray(m)&&m.c===undefined, c1=[M[0],M[1],M[2]], c2=[M[4],M[5],M[6]], c3=[M[8],M[9],M[10]];
  const n1=cross(c2,c3), n2=cross(c3,c1), n3=cross(c1,c2), det=dot(c1,n1), sd=det<0?-1:1, ms=this.mscale(); // normals: the cofactors of the matrix, right under any scale
  for(const g of q.g||[{start:0,count:q.i.length}]){ const own=g.m&&g.m.raw; let t=own?g.m:per?m[g.name]||m.all||m.front:m; if(!t) continue; if(!own) t=MAT(t); if(this.ovr) t={...t,...this.ovr};
    let col=t.c; if(t.j){ const k=1+rnd(-t.j,t.j); col=col.map(v=>v*k); } const k=own?1:ms/(t.s||1), pt=own?own[4]:patCode(t), sp=own?own[6]:this.special(t), at=new Map(), P=q.p, N=q.n, U=q.uv, C=q.c;
    const put=v=>{ let r=at.get(v); if(r!==undefined) return r; const o=v*3, x=P[o], y=P[o+1], z=P[o+2], a=N[o], b=N[o+1], c=N[o+2]; const w=[(n1[0]*a+n2[0]*b+n3[0]*c)*sd,(n1[1]*a+n2[1]*b+n3[1]*c)*sd,(n1[2]*a+n2[2]*b+n3[2]*c)*sd];
      const cl=C?[col[0]*C[o],col[1]*C[o+1],col[2]*C[o+2]]:col; const e=t.tex?1:k;
      r=B.vert([M[0]*x+M[4]*y+M[8]*z+M[12],M[1]*x+M[5]*y+M[9]*z+M[13],M[2]*x+M[6]*y+M[10]*z+M[14]],norm(w),cl,own?own[0]:t.e,own?own[1]:t.a,U?U[v*2]*e:0,U?U[v*2+1]*e:0,own?own[2]:t.r,own?own[3]:t.m,pt,own?own[5]:t.w,sp); at.set(v,r); return r; };
    for(let j=g.start;j<g.start+g.count;j+=3){ const a=put(q.i[j]), b=put(q.i[j+1]), c=put(q.i[j+2]); sd<0?B.tri(a,c,b):B.tri(a,b,c); } }
  return this; };
// extrudes and draws at once: S.extrude(shapes, m, {depth, bevel, ...})
Builder.prototype.extrude=function(shapes,m,o){ return this.mesh(extrudeShape(shapes,o),m); };

// ---------- mesh value: every call gives a new mesh, so they chain ----------
const AXES={x:0,y:1,z:2};
class Mesh{
  constructor(q){ Object.assign(this,q); if(!this.g) this.g=[{name:'all',start:0,count:this.i.length}]; }
  get count(){ return this.p.length/3; }
  // box around it: {min, max, size, mid}
  get bounds(){ const a=[1/0,1/0,1/0], b=[-1/0,-1/0,-1/0], P=this.p; for(let k=0;k<P.length;k+=3) for(let j=0;j<3;j++){ if(P[k+j]<a[j]) a[j]=P[k+j]; if(P[k+j]>b[j]) b[j]=P[k+j]; } return {min:a,max:b,size:sub(b,a),mid:mul(add(a,b),0.5)}; }
  // moved, turned (degrees), scaled, as S.at
  at(pos=[0,0,0],rot=[0,0,0],scl=1){ return this.by(xform(pos,rot,scl)); }
  by(M){ const {p,n}=this, P=new Float32Array(p.length), N=new Float32Array(n.length), c1=[M[0],M[1],M[2]], c2=[M[4],M[5],M[6]], c3=[M[8],M[9],M[10]], a=cross(c2,c3), b=cross(c3,c1), c=cross(c1,c2), s=dot(c1,a)<0?-1:1;
    for(let k=0;k<p.length;k+=3){ const x=p[k], y=p[k+1], z=p[k+2], u=n[k], v=n[k+1], w=n[k+2]; for(let j=0;j<3;j++) P[k+j]=M[j]*x+M[4+j]*y+M[8+j]*z+M[12+j];
      const X=(a[0]*u+b[0]*v+c[0]*w)*s, Y=(a[1]*u+b[1]*v+c[1]*w)*s, Z=(a[2]*u+b[2]*v+c[2]*w)*s, l=Math.hypot(X,Y,Z)||1; N[k]=X/l; N[k+1]=Y/l; N[k+2]=Z/l; }
    let i=this.i; if(s<0){ i=i.slice(); for(let k=0;k<i.length;k+=3){ const t=i[k+1]; i[k+1]=i[k+2]; i[k+2]=t; } } return new Mesh({...this,p:P,n:N,i}); }
  // one name for the whole mesh, to give it its own material once joined: S.mesh(a.as('wood').join(b.as('steel')), {wood: m1, steel: m2})
  as(name){ return new Mesh({...this,g:[{name,start:0,count:this.i.length}]}); }
  // standing on y = 0, centred in x and z
  stand(){ const b=this.bounds; return this.at([-b.mid[0],-b.min[1],-b.mid[2]]); }
  // several meshes as one; parts of the same name and material stay one part
  join(...L){ const all=[this,...L.flat()].filter(m=>m&&m.i.length), key=g=>g.name+JSON.stringify(g.m||0), names=[...new Set(all.flatMap(m=>m.g.map(key)))], nv=all.reduce((s,m)=>s+m.count,0), C=all.some(m=>m.c);
    const r={p:new Float32Array(nv*3),n:new Float32Array(nv*3),uv:new Float32Array(nv*2),i:new Uint32Array(all.reduce((s,m)=>s+m.i.length,0)),g:[],c:C?new Float32Array(nv*3).fill(1):undefined}; let o=0;
    for(const m of all){ r.p.set(m.p,o*3); r.n.set(m.n,o*3); if(m.uv) r.uv.set(m.uv,o*2); if(m.c) r.c.set(m.c,o*3); m._o=o; o+=m.count; }
    let q=0; for(const k of names){ const s=q; let first=null; for(const m of all) for(const g of m.g) if(key(g)===k){ first=first||g; for(let j=g.start;j<g.start+g.count;j++) r.i[q++]=m.i[j]+m._o; } r.g.push({...first,start:s,count:q-s}); }
    return new Mesh(r); }
  // the mesh and its mirror image across x, y or z = at
  mirror(axis='x',at=0){ const k=takeName('mirror','axis',axis,AXES), s=[1,1,1], p=[0,0,0]; s[k]=-1; p[k]=2*at; return this.join(this.at(p,[0,0,0],s)); }
  // n copies, each one moved by step (and turned by rot, scaled by scl) from the one before
  array(n,step=[1,0,0],rot=[0,0,0],scl=1){ const M=xform(step,rot,scl), L=[]; let A=M4.I(); for(let k=1;k<n;k++){ A=M4.mul(A,M); L.push(this.by(A)); } return this.join(L); }
  // n copies around the axis, r away from it, all facing out (a0, a1: part of the circle in degrees)
  ring(n,r=0,axis='y',a0=0,a1=360){ const L=[], full=Math.abs(a1-a0)>=360; takeName('ring','axis',axis,AXES); for(let k=0;k<n;k++){ const a=a0+(a1-a0)*k/(full?n:Math.max(n-1,1));
      L.push(axis==='y'?this.at([0,0,r]).at([0,0,0],[0,a,0]):axis==='x'?this.at([0,r,0]).at([0,0,0],[a,0,0]):this.at([0,r,0]).at([0,0,0],[0,0,a])); } return L[0].join(L.slice(1)); }
  // edges longer than max cut in two, so a flat face can bend
  split(max){ let m=this; for(let turn=0;turn<12;turn++){ const {p,n,uv,c,i}=m, P=[...p], N=[...n], U=uv?[...uv]:null, C=c?[...c]:null, I=[], g=[], mid=new Map(); let cut=false;
      const len2=(a,b)=>(p[a*3]-p[b*3])**2+(p[a*3+1]-p[b*3+1])**2+(p[a*3+2]-p[b*3+2])**2, half=(a,b)=>{ const k=a<b?a*4194304+b:b*4194304+a; let r=mid.get(k); if(r!==undefined) return r; r=P.length/3; mid.set(k,r); for(let j=0;j<3;j++){ P.push((p[a*3+j]+p[b*3+j])/2); if(C) C.push((c[a*3+j]+c[b*3+j])/2); }
        const q=norm([n[a*3]+n[b*3],n[a*3+1]+n[b*3+1],n[a*3+2]+n[b*3+2]]); N.push(...q); if(U) U.push((uv[a*2]+uv[b*2])/2,(uv[a*2+1]+uv[b*2+1])/2); return r; };
      for(const G of m.g){ const s=I.length; for(let k=G.start;k<G.start+G.count;k+=3){ let a=i[k], b=i[k+1], d=i[k+2]; const M2=max*max, e=[len2(a,b)>M2,len2(b,d)>M2,len2(d,a)>M2], cnt=e[0]+e[1]+e[2];
          if(!cnt){ I.push(a,b,d); continue; } cut=true; if(cnt===3){ const x=half(a,b), y=half(b,d), z=half(d,a); I.push(a,x,z,x,b,y,z,y,d,x,y,z); continue; }
          while(cnt===1?!e[0]:e[2]){ [a,b,d]=[b,d,a]; e.push(e.shift()); } const x=half(a,b); if(cnt===1){ I.push(a,x,d,x,b,d); continue; } const y=half(b,d); I.push(x,b,y,a,x,y,a,y,d); }
        g.push({...G,start:s,count:I.length-s}); }
      m=new Mesh({...m,p:Float32Array.from(P),n:Float32Array.from(N),uv:U?Float32Array.from(U):undefined,c:C?Float32Array.from(C):undefined,i:Uint32Array.from(I),g}); if(!cut) break; } return m; }
  // every point moved by fn([x, y, z], normal) -> [x, y, z]; the normals are made again (crease: angle kept sharp, degrees)
  warp(fn,crease=40){ const P=new Float32Array(this.p.length), {p,n}=this; for(let k=0;k<p.length;k+=3){ const q=fn([p[k],p[k+1],p[k+2]],[n[k],n[k+1],n[k+2]]); P[k]=q[0]; P[k+1]=q[1]; P[k+2]=q[2]; } return new Mesh({...this,p:P}).normals(crease); }
  // the length along `axis` turned into an arc of deg degrees, towards the other axis `to`
  bend(deg,axis='x',to='y',crease=40){ const a=takeName('bend','axis',axis,AXES), b=takeName('bend','axis',to,AXES), B=this.bounds, L=B.size[a], w=deg*Math.PI/180, R=L/(w||1e-9), m=B.mid[a];
    return this.split(L/Math.max(8,Math.abs(deg)/5)).warp(p=>{ const q=[...p], t=(p[a]-m)/R, r=R-p[b]; q[a]=m+Math.sin(t)*r; q[b]=R-Math.cos(t)*r; return q; },crease); }
  // turned around the axis, from 0 at the low end to deg at the high end
  twist(deg,axis='y',crease=40){ const a=takeName('twist','axis',axis,AXES), u=(a+1)%3, v=(a+2)%3, B=this.bounds, L=B.size[a]; return this.split(L/Math.max(8,Math.abs(deg)/6)).warp(p=>{ const t=(p[a]-B.min[a])/L*deg*Math.PI/180, c=Math.cos(t), s=Math.sin(t), q=[...p]; q[u]=p[u]*c-p[v]*s; q[v]=p[u]*s+p[v]*c; return q; },crease); }
  // section scaled along the axis: k at the high end (a number, or a function of 0..1)
  taper(k,axis='y',crease=40){ const a=takeName('taper','axis',axis,AXES), B=this.bounds, f=typeof k==='function'?k:t=>1+(k-1)*t, m=typeof k==='function'?this.split(B.size[a]/16):this; return m.warp(p=>{ const s=f((p[a]-B.min[a])/(B.size[a]||1)); return p.map((x,j)=>j===a?x:x*s); },crease); }
  // rough surface: amp in units, size of the bumps; axis: only along it. Points of one place move together, so nothing opens
  rough(amp=0.03,size=0.3,o={}){ o=takeOpts('rough',o,{seed:1,oct:4,axis:null,cut:size/3,crease:50}); const k=o.axis&&takeName('rough','axis',o.axis,AXES), s=o.seed*17.31, m=(o.cut?this.split(o.cut):this).normals(180), h=q=>(fbm(q[0]/size+s,q[1]/size-s,q[2]/size+s*0.7,o.oct)-0.5)*2*amp;
    return m.warp((p,n)=>{ if(o.axis){ const q=[...p]; q[k]+=h(p); return q; } return add(p,mul(n,h(p))); },o.crease); }
  // colour per point: fn([x, y, z], normal) -> '#rrggbb' or [r, g, b]; multiplies the colour of the material
  paint(fn){ const {p,n}=this, C=new Float32Array(p.length); for(let k=0;k<p.length;k+=3){ const c=fn([p[k],p[k+1],p[k+2]],[n[k],n[k+1],n[k+2]]); C.set(typeof c==='string'?hex(c):c,k); } return new Mesh({...this,c:C}); }
  // normals made again: smooth where the faces turn by less than crease degrees
  normals(crease=40){ const {p,uv,c,i}=this, cc=Math.cos(crease*Math.PI/180), B=this.bounds, e=Math.max(...B.size,1e-6)*2e-6, {id,size}=placeIds(p,v=>Math.round(v/e));
    const nt=i.length/3, F=new Float64Array(nt*4), head=new Int32Array(size).fill(-1), next=new Int32Array(i.length);
    for(let t=0;t<nt;t++){ const a=i[t*3]*3, b=i[t*3+1]*3, d=i[t*3+2]*3, ux=p[b]-p[a], uy=p[b+1]-p[a+1], uz=p[b+2]-p[a+2], vx=p[d]-p[a], vy=p[d+1]-p[a+1], vz=p[d+2]-p[a+2]; const x=uy*vz-uz*vy, y=uz*vx-ux*vz, z=ux*vy-uy*vx, l=Math.hypot(x,y,z); if(l>0){ F[t*4]=x/l; F[t*4+1]=y/l; F[t*4+2]=z/l; } F[t*4+3]=l;
      for(let j=0;j<3;j++){ const q=id[i[t*3+j]]; next[t*3+j]=head[q]; head[q]=t*3+j; } }
    const P=[], N=[], U=uv?[]:null, C=c?[]:null, I=new Uint32Array(i.length), first=new Int32Array(this.count).fill(-1), after=[], K=[];
    for(let k=0;k<i.length;k++){ const t=(k/3|0)*4, v=i[k]; let x=0, y=0, z=0; for(let q=head[id[v]];q>=0;q=next[q]){ const f=(q/3|0)*4; if(F[t]*F[f]+F[t+1]*F[f+1]+F[t+2]*F[f+2]<cc) continue;
        const w=F[f+3], a=q%3, o=q-a, A=i[o+a]*3, b=i[o+(a+1)%3]*3, d=i[o+(a+2)%3]*3, l1=Math.hypot(p[b]-p[A],p[b+1]-p[A+1],p[b+2]-p[A+2]), l2=Math.hypot(p[d]-p[A],p[d+1]-p[A+1],p[d+2]-p[A+2]), g=l1*l2>0?Math.asin(Math.min(w/(l1*l2),1)):0; x+=F[f]*g; y+=F[f+1]*g; z+=F[f+2]*g; } // weight: angle of the corner
      const l=Math.hypot(x,y,z); if(l>1e-9){ x/=l; y/=l; z/=l; } else { x=F[t]; y=F[t+1]; z=F[t+2]; }
      const a=Math.round(x*200), b=Math.round(y*200), d=Math.round(z*200); let r=first[v]; while(r>=0&&(K[r*3]!==a||K[r*3+1]!==b||K[r*3+2]!==d)) r=after[r]; if(r<0){ r=P.length/3; after.push(first[v]); first[v]=r; K.push(a,b,d); P.push(p[v*3],p[v*3+1],p[v*3+2]); N.push(x,y,z); if(U) U.push(uv[v*2],uv[v*2+1]); if(C) C.push(c[v*3],c[v*3+1],c[v*3+2]); } I[k]=r; }
    return new Mesh({...this,p:Float32Array.from(P),n:Float32Array.from(N),uv:U?Float32Array.from(U):undefined,c:C?Float32Array.from(C):undefined,i:I}); }
  // n places on the surface, at least `gap` apart: [{p, n, rot}] (rot stands an object on it); up: 0..1 only where the surface faces up more than that
  places(n,o={}){ o=takeOpts('places',o,{seed:1,gap:0,up:-1,stand:false}); const r=mulberry32(o.seed), {p,i}=this, A=new Float64Array(i.length/3); let s=0; const out=[], v=k=>[p[k*3],p[k*3+1],p[k*3+2]];
    for(let t=0;t<A.length;t++){ const c=cross(sub(v(i[t*3+1]),v(i[t*3])),sub(v(i[t*3+2]),v(i[t*3]))), l=len(c); if(l>0&&c[1]/l>o.up) s+=l; A[t]=s; } if(!s) return out;
    for(let k=0;k<n*(o.gap?25:1)&&out.length<n;k++){ const x=r()*s; let a=0, b=A.length-1; while(a<b){ const m=(a+b)>>1; if(A[m]<x) a=m+1; else b=m; } let u=r(), w=r(); if(u+w>1){ u=1-u; w=1-w; }
      const P0=v(i[a*3]), e1=sub(v(i[a*3+1]),P0), e2=sub(v(i[a*3+2]),P0), q=add(P0,add(mul(e1,u),mul(e2,w))); if(o.gap&&out.some(z=>len(sub(z.p,q))<o.gap)) continue; const N=norm(cross(e1,e2)), yaw=r()*360;
      out.push({p:q,n:N,rot:o.stand?[0,yaw,0]:[Math.acos(limit(N[1],-1,1))*180/Math.PI,Math.atan2(N[0],N[2])*180/Math.PI,0],yaw}); } return out; }
}
// points at the same rounded place get the same number: {id: number per point, size: how many}
function placeIds(p,round){ const n=p.length/3, id=new Uint32Array(n), Q=new Float64Array(n*3), bits=Math.ceil(Math.log2(n+1))+1, mask=(1<<bits)-1, T=new Int32Array(1<<bits).fill(-1); let size=0;
  for(let k=0;k<n;k++){ const x=round(p[k*3]), y=round(p[k*3+1]), z=round(p[k*3+2]); let h=Math.imul(x|0,73856093)^Math.imul(y|0,19349663)^Math.imul(z|0,83492791); h=(h^h>>>15)&mask;
    for(;;h=(h+1)&mask){ const r=T[h]; if(r<0){ T[h]=size; Q[size*3]=x; Q[size*3+1]=y; Q[size*3+2]=z; id[k]=size++; break; } if(Q[r*3]===x&&Q[r*3+1]===y&&Q[r*3+2]===z){ id[k]=r; break; } } }
  return {id,size}; }
// the faces of every closed piece turned to the outside (the builder draws both sides and does not care)
function outward(q){ const {p,n,i}=q, nt=i.length/3, {id}=placeIds(p,v=>Math.round(v*1e4)), W=Uint32Array.from(i,k=>id[k]), E=new Map(), key=(a,b)=>a<b?a*4194304+b:b*4194304+a;
  for(let t=0;t<nt;t++) for(let j=0;j<3;j++){ const k=key(W[t*3+j],W[t*3+(j+1)%3]), e=E.get(k); if(e) e.push(t); else E.set(k,[t]); }
  const flip=new Int8Array(nt).fill(-1), has=(t,a,b)=>[0,1,2].some(j=>W[t*3+j]===a&&W[t*3+(j+1)%3]===b); for(let s=0;s<nt;s++){ if(flip[s]>=0) continue; const L=[s]; let v=0; flip[s]=0;
    for(let h=0;h<L.length;h++){ const t=L[h], [a,b,c]=[0,1,2].map(j=>{ const o=i[t*3+j]*3; return [p[o],p[o+1],p[o+2]]; }); v+=dot(a,cross(b,c))*(flip[t]?-1:1);
      for(let j=0;j<3;j++){ const x=W[t*3+j], y=W[t*3+(j+1)%3], e=E.get(key(x,y)); if(x===y||e.length!==2) continue; const o=e[0]===t?e[1]:e[0]; if(flip[o]<0){ flip[o]=has(o,y,x)?flip[t]:1-flip[t]; L.push(o); } } }
    if(v<0) for(const t of L) flip[t]=1-flip[t]; }
  for(let t=0;t<nt;t++){ if(flip[t]){ const a=i[t*3+1]; i[t*3+1]=i[t*3+2]; i[t*3+2]=a; } const v=[0,1,2].map(j=>{ const o=i[t*3+j]*3; return [p[o],p[o+1],p[o+2]]; }), f=cross(sub(v[1],v[0]),sub(v[2],v[0])); for(let j=0;j<3;j++){ const o=i[t*3+j]*3; if(f[0]*n[o]+f[1]*n[o+1]+f[2]*n[o+2]<0) for(let q=0;q<3;q++) n[o+q]=-n[o+q]; } }
  return q; }
// anything drawn with the builder as a mesh: meshOf(S => { S.box(...); crate(S); }) keeps its materials and colours
function meshOf(fn){ const T=new Builder(); fn(T); const L=[]; let nv=0, ni=0; for(const k of T.order){ const B=T.batches[k]; if(B.ni&&B.mode==='opaque'){ L.push(B); nv+=B.nv; ni+=B.ni; } }
  const p=new Float32Array(nv*3), n=new Float32Array(nv*3), uv=new Float32Array(nv*2), c=new Float32Array(nv*3), parts=new Map(); let o=0;
  for(const B of L){ const V=B.v; for(let k=0;k<B.nv;k++){ const a=k*VF, b=(o+k)*3; for(let j=0;j<3;j++){ p[b+j]=V[a+j]; n[b+j]=V[a+3+j]; c[b+j]=V[a+6+j]; } uv[(o+k)*2]=V[a+11]; uv[(o+k)*2+1]=V[a+12]; }
    for(let k=0;k<B.ni;k+=3){ const a=B.i[k]*VF, key=[V[a+9],V[a+10],V[a+13],V[a+14],V[a+15],V[a+16],V[a+17]].join(); let g=parts.get(key); if(!g){ g={raw:[V[a+9],V[a+10],V[a+13],V[a+14],V[a+15],V[a+16],V[a+17]],L:[]}; parts.set(key,g); } g.L.push(B.i[k]+o,B.i[k+1]+o,B.i[k+2]+o); } o+=B.nv; }
  const i=new Uint32Array(ni), g=[]; let q=0; for(const e of parts.values()){ i.set(e.L,q); g.push({name:'all',start:q,count:e.L.length,m:{c:[1,1,1],raw:e.raw}}); q+=e.L.length; }
  return outward(new Mesh({p,n,uv,c,i,g})); }

// ---------- outlines ----------
// ready shapes, all in the format of extrudeShape
const SHAPE={
  rect:(w=1,h=1,r=0)=>{ const p=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]; return {pts:r>0?roundCorners(p,r):p}; },
  circle:(r=0.5,n=48)=>({pts:Array.from({length:n},(_,i)=>[r*Math.cos(i/n*Math.PI*2),r*Math.sin(i/n*Math.PI*2)])}),
  star:(n=5,R=0.5,r=0.22)=>({pts:Array.from({length:n*2},(_,i)=>{ const a=Math.PI/2+i/n*Math.PI, q=i%2?r:R; return [q*Math.cos(a),q*Math.sin(a)]; })}),
  poly:(n=6,r=0.5,a0=90)=>({pts:Array.from({length:n},(_,i)=>{ const a=a0*Math.PI/180+i/n*Math.PI*2; return [r*Math.cos(a),r*Math.sin(a)]; })}),
  // toothed wheel: n teeth, outer radius R, depth of the teeth, hole of radius hole
  gear:(n=12,R=0.5,depth=0.1,hole=0.15)=>({pts:Array.from({length:n*4},(_,i)=>{ const a=([-0.3,-0.17,0.17,0.3][i%4]+(i>>2))/n*Math.PI*2, q=i%4===1||i%4===2?R:R-depth; return [q*Math.cos(a),q*Math.sin(a)]; }),holes:hole>0?[SHAPE.circle(hole,32).pts]:[]}),
  heart:(s=1,n=48)=>({pts:Array.from({length:n},(_,i)=>{ const t=i/n*Math.PI*2; return [-0.5*s*Math.sin(t)**3,(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))/32*s]; })}),
  shield:(w=0.8,h=1)=>({pts:[...Array.from({length:13},(_,i)=>{ const t=i/12; return [-w/2*Math.sqrt(Math.max(1-t*t,0)),h*(0.12-0.62*t)]; }),...Array.from({length:12},(_,i)=>{ const t=1-(i+1)/12; return [w/2*Math.sqrt(Math.max(1-t*t,0)),h*(0.12-0.62*t)]; }),[w/2,h*0.42],[0,h/2],[-w/2,h*0.42]]}),
};
// the corners of an outline made round (r in units, seg points per corner)
function roundCorners(pts,r,seg=6,closed=true){ const out=[], n=pts.length; pts.forEach((p,i)=>{ if(!closed&&(i===0||i===n-1)){ out.push([...p]); return; } const a=pts[(i+n-1)%n], b=pts[(i+1)%n], u=[a[0]-p[0],a[1]-p[1]], v=[b[0]-p[0],b[1]-p[1]], lu=Math.hypot(...u), lv=Math.hypot(...v), c=(u[0]*v[0]+u[1]*v[1])/(lu*lv);
    if(!(lu*lv>0)||c<-0.999){ out.push([...p]); return; } const th=Math.acos(limit(c,-1,1)), d=Math.min(r/Math.tan(th/2),lu*0.49,lv*0.49), q=d*Math.tan(th/2), m=[u[0]/lu+v[0]/lv,u[1]/lu+v[1]/lv], l=Math.hypot(...m), k=q/Math.sin(th/2), C=[p[0]+m[0]/l*k,p[1]+m[1]/l*k];
    const A=[p[0]+u[0]/lu*d-C[0],p[1]+u[1]/lu*d-C[1]], E=[p[0]+v[0]/lv*d-C[0],p[1]+v[1]/lv*d-C[1]]; let a0=Math.atan2(A[1],A[0]), w=Math.atan2(E[1],E[0])-a0; if(w>Math.PI) w-=Math.PI*2; if(w<-Math.PI) w+=Math.PI*2; for(let s=0;s<=seg;s++){ const t=a0+w*s/seg; out.push([C[0]+q*Math.cos(t),C[1]+q*Math.sin(t)]); } }); return out; }

// ---------- sweep, turned, loft ----------
// smooth curve through points (Catmull-Rom), seg per part
function curve3(P,seg=10,closed=false){ const n=P.length, out=[], at=i=>closed?P[(i+n)%n]:P[limit(i,0,n-1)]; for(let i=0;i<(closed?n:n-1);i++) for(let s=0;s<seg;s++){ const t=s/seg, a=at(i-1), b=at(i), c=at(i+1), d=at(i+2);
    out.push(b.map((_,j)=>0.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t))); } if(!closed) out.push([...P[n-1]]); return out; }
// grid of rings -> mesh; caps closed by triangulation
function ringsMesh(R,o){ const k=R[0].length, P=[], U=[], I=[], g=[]; const put=(p,u,v)=>{ P.push(p[0],p[1],p[2]); U.push(u,v); return P.length/3-1; }; let v=0; const nr=R.length;
  for(let j=0;j<=nr-(o.closed?0:1);j++){ const r=R[j%nr]; if(j) v+=len(sub(r[0],R[j-1][0])); let u=0; for(let i=0;i<=k;i++){ if(i) u+=len(sub(r[i%k],r[i-1])); put(r[i%k],u,v); } }
  const rows=nr-(o.closed?0:1); for(let j=0;j<rows;j++) for(let i=0;i<k;i++){ const a=j*(k+1)+i, b=a+1, c=a+k+2, d=a+k+1; I.push(a,b,c,a,c,d); } g.push({name:'side',start:0,count:I.length});
  if(o.caps&&!o.closed){ const s=I.length; for(const [r,way] of [[R[0],-1],[R[nr-1],1]]){ let N=[0,0,0]; for(let i=0;i<k;i++) N=add(N,cross(sub(r[i],r[0]),sub(r[(i+1)%k],r[0]))); if(len(N)<1e-12) continue; N=norm(N); const x=norm(cross(Math.abs(N[1])<0.9?[0,1,0]:[1,0,0],N)), y=cross(N,x), b=P.length/3;
      const f=r.map((p,id)=>({x:dot(p,x),y:dot(p,y),id})); r.forEach((p,i)=>put(p,f[i].x,f[i].y)); const T=triangulate([f]); for(let i=0;i<T.length;i+=3) way>0?I.push(b+T[i],b+T[i+1],b+T[i+2]):I.push(b+T[i],b+T[i+2],b+T[i+1]); } g.push({name:'cap',start:s,count:I.length-s}); }
  return new Mesh({p:Float32Array.from(P),n:new Float32Array(P.length),uv:Float32Array.from(U),i:Uint32Array.from(I),g}).normals(o.crease); }
// a section moved along a path of [x, y, z]: section = radius, or a shape. o: {smooth 8 (points added per part, 0: straight), closed, scale: number | [start, end] | fn(t), twist (degrees), caps, crease, seg (round section), up}
function sweep(section,path,o={}){ o=takeOpts('sweep',o,{smooth:8,closed:false,scale:1,twist:0,caps:true,crease:40,seg:16,up:null}); const sec=(typeof section==='number'?SHAPE.circle(section,o.seg):shapeList(section)[0]).pts, P=o.smooth&&path.length>2?curve3(path,o.smooth,o.closed):path, n=P.length;
  const sc=Array.isArray(o.scale)?t=>o.scale[0]+(o.scale[1]-o.scale[0])*t:typeof o.scale==='function'?o.scale:()=>o.scale, T=P.map((p,i)=>norm(sub(P[o.closed?(i+1)%n:Math.min(i+1,n-1)],P[o.closed?(i+n-1)%n:Math.max(i-1,0)])));
  let x=norm(cross(o.up||(Math.abs(T[0][1])<0.9?[0,1,0]:[0,0,1]),T[0])); const X=[]; for(let i=0;i<n;i++){ if(i&&!o.up) x=norm(sub(x,mul(T[i],dot(x,T[i])))); else if(o.up) x=norm(cross(o.up,T[i])); X.push(x); } // the frame follows the path without spinning
  let fix=0; if(o.closed&&!o.up){ const y=cross(T[0],X[0]), e=norm(sub(X[n-1],mul(T[0],dot(X[n-1],T[0])))); fix=-Math.atan2(dot(e,y),dot(e,X[0])); }
  return ringsMesh(P.map((p,i)=>{ const t=i/(o.closed?n:Math.max(n-1,1)), a=fix*t+o.twist*Math.PI/180*t, c=Math.cos(a), s=Math.sin(a), k=sc(t), y=cross(T[i],X[i]); return sec.map(q=>{ const u=(q[0]*c-q[1]*s)*k, v=(q[0]*s+q[1]*c)*k; return add(p,add(mul(X[i],u),mul(y,v))); }); }),o); }
// a profile [[r, y], ...] from bottom to top turned around Y, hard corners kept (S.lathe smooths them); round: radius of its corners
function turned(prof,o={}){ o=takeOpts('turned',o,{seg:48,round:0,crease:40}); const p=o.round?roundCorners(prof,o.round,4,false):prof; return ringsMesh(p.map(([r,y])=>Array.from({length:o.seg},(_,i)=>{ const a=-i/o.seg*Math.PI*2; return [Math.max(r,0)*Math.cos(a),y,Math.max(r,0)*Math.sin(a)]; })),{caps:true,crease:o.crease}); }
// skin through shapes of any form at heights: [[shape, y, {x, z, turn, scale}], ...]
function loftShapes(L,o={}){ o=takeOpts('loftShapes',o,{n:64,caps:true,crease:40,smooth:0}); let R=L.map(([s,y,q={}])=>{ const r=shapeList(s)[0].pts, a=(q.turn||0)*Math.PI/180, k=q.scale===undefined?1:q.scale, c=Math.cos(a), w=Math.sin(a);
    // the points start on the +X side and share out the outline by angle first, so sections of different forms meet without a twist
    let area=0, cx=0, cy=0; r.forEach((p,i)=>{ const b=r[(i+1)%r.length], f=p[0]*b[1]-b[0]*p[1]; area+=f; cx+=(p[0]+b[0])*f; cy+=(p[1]+b[1])*f; }); cx/=3*area; cy/=3*area;
    let i0=0, best=-1, at=[0,0]; r.forEach((p,i)=>{ const b=r[(i+1)%r.length]; if((p[1]-cy)<=0&&(b[1]-cy)>0){ const x=p[0]+(cy-p[1])/(b[1]-p[1])*(b[0]-p[0]); if(x>best||best<0){ best=x; i0=i; at=[x,cy]; } } });
    const q2=[at,...r.slice(i0+1),...r.slice(0,i0+1)], D=[0]; for(let i=1;i<=q2.length;i++){ const u=q2[i-1], v=q2[i%q2.length]; D.push(D[i-1]+Math.hypot(v[0]-u[0],v[1]-u[1])); } const T=D[q2.length], out=[]; let j=0;
    for(let i=0;i<o.n;i++){ const d=i/o.n*T; while(D[j+1]<d) j++; const f=(d-D[j])/(D[j+1]-D[j]||1), u=q2[j], v=q2[(j+1)%q2.length], x=(u[0]+(v[0]-u[0])*f)*k, z=(u[1]+(v[1]-u[1])*f)*k; out.push([(x*c-z*w)+(q.x||0),y,-(x*w+z*c)+(q.z||0)]); } return out; });
  if(o.smooth&&R.length>2) R=(cols=>cols[0].map((_,j)=>cols.map(c=>c[j])))(R[0].map((_,i)=>curve3(R.map(r=>r[i]),o.smooth))); return ringsMesh(R,o); }

// ---------- solids: joined, cut, melted together (distance functions -> mesh, hard edges kept) ----------
// signed distance to a list of shapes (negative inside)
function sdf2(shapes){ const E=[]; for(const s of shapeList(shapes)) for(const r of [s.pts,...s.holes]) r.forEach((a,i)=>{ const b=r[(i+1)%r.length], x=b[0]-a[0], y=b[1]-a[1]; E.push(a[0],a[1],x,y,1/(x*x+y*y||1e-30)); });
  // runs of 8 edges in a box: a run farther than the nearest edge so far, and not beside the point, changes nothing
  const R=40, G=[]; for(let k=0;k<E.length;k+=R){ let a=1/0, b=1/0, c=-1/0, d=-1/0; for(let q=k;q<Math.min(k+R,E.length);q+=5) for(const t of [0,1]){ const u=E[q]+E[q+2]*t, w=E[q+1]+E[q+3]*t; a=Math.min(a,u); b=Math.min(b,w); c=Math.max(c,u); d=Math.max(d,w); } const s=1e-9*(1+Math.abs(a)+Math.abs(b)+Math.abs(c)+Math.abs(d)); G.push(a-s,b-s,c+s,d+s); } let last=0;
  return (x,y)=>{ let m=1/0, z=false, near=last; const n=G.length/4; for(let j=-1;j<n;j++){ const g=j<0?last:j, o=g*4; if(j===last) continue; const bx=Math.max(G[o]-x,x-G[o+2],0), by=Math.max(G[o+1]-y,y-G[o+3],0), far=bx*bx+by*by; if(far>m&&(by>0||x>G[o+2])) continue; const was=m; for(let k=g*R;k<Math.min(g*R+R,E.length);k+=5){ const ax=x-E[k], ay=y-E[k+1], ex=E[k+2], ey=E[k+3], t=Math.min(Math.max((ax*ex+ay*ey)*E[k+4],0),1), dx=ax-ex*t, dy=ay-ey*t, d=dx*dx+dy*dy; if(d<m) m=d; if((ay<0)!==(ay-ey<0)&&ax<ex*ay/ey) z=!z; } if(m<was&&j>=0) near=g; } last=near; return z?-Math.sqrt(m):Math.sqrt(m); }; }
const shapeBox=s=>{ const a=[1/0,1/0], b=[-1/0,-1/0]; for(const q of shapeList(s)) for(const p of q.pts) for(let j=0;j<2;j++){ a[j]=Math.min(a[j],p[j]); b[j]=Math.max(b[j],p[j]); } return [a,b]; };
class Solid{
  // f(x, y, z): distance; a, b: corners of the box around it; who(x, y, z): name of the part at a point of the surface
  constructor(f,a,b,who=()=>'all'){ this.f=f; this.a=a; this.b=b; this.who=who; }
  // name of this part, to give it its own material: S.mesh(q, {name: material, all: material})
  as(name){ return new Solid(this.f,this.a,this.b,()=>name); }
  // moved, turned (degrees), scaled (one number)
  at(pos=[0,0,0],rot=[0,0,0],scl=1){ if(typeof scl!=='number') throw new Error('solid at: scl is one number (write a box or a shape of the right size instead)'); const M=xform(pos,rot,scl), k=1/(scl*scl), {f,who}=this, a=[1/0,1/0,1/0], b=[-1/0,-1/0,-1/0];
    const inv=g=>(x,y,z)=>{ x-=M[12]; y-=M[13]; z-=M[14]; return g((M[0]*x+M[1]*y+M[2]*z)*k,(M[4]*x+M[5]*y+M[6]*z)*k,(M[8]*x+M[9]*y+M[10]*z)*k); }, F=inv(f);
    for(let c=0;c<8;c++){ const p=M4.xp(M,[c&1?this.a[0]:this.b[0],c&2?this.a[1]:this.b[1],c&4?this.a[2]:this.b[2]]); for(let j=0;j<3;j++){ a[j]=Math.min(a[j],p[j]); b[j]=Math.max(b[j],p[j]); } } return new Solid((x,y,z)=>F(x,y,z)*scl,a,b,inv(who)); }
  // joined with others; soft: width of the melted seam
  add(o,soft=0){ const f=this.f, g=o.f, u=this.who, v=o.who, e=soft/4; return new Solid(soft>0?(x,y,z)=>{ const a=f(x,y,z), b=g(x,y,z), h=Math.max(soft-Math.abs(a-b),0)/soft; return Math.min(a,b)-h*h*soft/4; }:(x,y,z)=>Math.min(f(x,y,z),g(x,y,z)),this.a.map((q,j)=>Math.min(q,o.a[j])-e),this.b.map((q,j)=>Math.max(q,o.b[j])+e),(x,y,z)=>f(x,y,z)<=g(x,y,z)?u(x,y,z):v(x,y,z)); }
  // the other one taken away; soft: rounded edge of the cut. A named cutter gives its name to the cut faces
  cut(o,soft=0){ const f=this.f, g=o.f, u=this.who, v=o.who; return new Solid(soft>0?(x,y,z)=>{ const a=f(x,y,z), b=-g(x,y,z), h=Math.max(soft-Math.abs(a-b),0)/soft; return Math.max(a,b)+h*h*soft/4; }:(x,y,z)=>Math.max(f(x,y,z),-g(x,y,z)),this.a,this.b,(x,y,z)=>{ if(f(x,y,z)>=-g(x,y,z)) return u(x,y,z); const n=v(x,y,z); return n==='all'?u(x,y,z):n; }); }
  // only what both share
  keep(o,soft=0){ const f=this.f, g=o.f, u=this.who, v=o.who; return new Solid(soft>0?(x,y,z)=>{ const a=f(x,y,z), b=g(x,y,z), h=Math.max(soft-Math.abs(a-b),0)/soft; return Math.max(a,b)+h*h*soft/4; }:(x,y,z)=>Math.max(f(x,y,z),g(x,y,z)),this.a.map((q,j)=>Math.max(q,o.a[j])),this.b.map((q,j)=>Math.min(q,o.b[j])),(x,y,z)=>f(x,y,z)>=g(x,y,z)?u(x,y,z):v(x,y,z)); }
  // hollow, wall t thick (inwards)
  shell(t){ const f=this.f; return new Solid((x,y,z)=>{ const d=f(x,y,z); return Math.max(d,-d-t); },this.a,this.b,this.who); }
  // grown by r with round edges
  round(r){ const f=this.f; return new Solid((x,y,z)=>f(x,y,z)-r,this.a.map(q=>q-r),this.b.map(q=>q+r),this.who); }
  // rough surface, as Mesh.rough
  rough(amp=0.02,size=0.3,seed=1){ const f=this.f, s=seed*17.31; return new Solid((x,y,z)=>{ const d=f(x,y,z); return Math.abs(d)>amp*3?d-Math.sign(d)*amp:d-(fbm(x/size+s,y/size-s,z/size+s*0.7,3)-0.5)*2*amp; },this.a.map(q=>q-amp),this.b.map(q=>q+amp),this.who); }
  // to a mesh: res = cells along the longest side, crease: angle kept sharp
  mesh(o={}){ o=takeOpts('solid mesh',o,{res:48,crease:32}); const {f,who}=this, S0=sub(this.b,this.a), h=Math.max(...S0)/o.res; if(!S0.every(q=>q>0&&Number.isFinite(q))) throw new Error('solid mesh: nothing left (the parts do not touch?)'); const O=this.a.map((q,j)=>q-h*(1.37+j*0.11)), N=S0.map(q=>Math.ceil(q/h+3)), nx=N[0]+1, ny=N[1]+1, nz=N[2]+1, sy=nx, sz=nx*ny, V=new Float32Array(nx*ny*nz), done=new Uint8Array(V.length), BL=4, act=[];
    // blocks the surface cannot reach are skipped
    for(let c=0;c<N[2];c+=BL) for(let b=0;b<N[1];b+=BL) for(let a=0;a<N[0];a+=BL){ const d=f(O[0]+(a+BL/2)*h,O[1]+(b+BL/2)*h,O[2]+(c+BL/2)*h), near=Math.abs(d)<BL*h*1.15; if(near) act.push([a,b,c]);
        for(let z=c;z<=Math.min(c+BL,N[2]);z++) for(let y=b;y<=Math.min(b+BL,N[1]);y++) for(let x=a;x<=Math.min(a+BL,N[0]);x++){ const k=x+y*sy+z*sz; if(done[k]) continue; if(near){ V[k]=f(O[0]+x*h,O[1]+y*h,O[2]+z*h); done[k]=1; } else V[k]=d; } }
    const EP=[], EN=[], edge=new Int32Array(V.length*3).fill(-1), step=[1,sy,sz], e=h*0.02;
    const cross1=(k,ax,x,y,z)=>{ let r=edge[k*3+ax]; if(r>=0) return r; const P=[O[0]+x*h,O[1]+y*h,O[2]+z*h], p0=P[ax]; let a=0, b=1, fa=V[k], fb=V[k+step[ax]], t=0.5; for(let j=0;j<5;j++){ t=j&1?(a+b)/2:limit(fa/(fa-fb),0.02,0.98)*(b-a)+a; P[ax]=p0+t*h; const v=f(P[0],P[1],P[2]); if(Math.abs(v)<h*1e-4) break; if((v<0)===(fa<0)){ a=t; fa=v; } else { b=t; fb=v; } }
      const [X,Y,Z]=P, g=norm([f(X+e,Y,Z)-f(X-e,Y,Z),f(X,Y+e,Z)-f(X,Y-e,Z),f(X,Y,Z+e)-f(X,Y,Z-e)]); r=EP.length; EP.push(P); EN.push(g); return edge[k*3+ax]=r; };
    // one point per cell, where the planes of its crossings meet: corners and edges stay sharp
    const cell=new Int32Array(V.length).fill(-1), Q=[], quads=[]; for(const [a,b,c] of act) for(let z=c;z<Math.min(c+BL,N[2]);z++) for(let y=b;y<Math.min(b+BL,N[1]);y++) for(let x=a;x<Math.min(a+BL,N[0]);x++){ const k=x+y*sy+z*sz, i0=V[k]<0; let same=true; for(let q=1;q<8&&same;q++) same=(V[k+(q&1)+(q&2?sy:0)+(q&4?sz:0)]<0)===i0; if(same) continue;
          const L=[]; for(let ax=0;ax<3;ax++){ const u=(ax+1)%3, w=(ax+2)%3; for(let q=0;q<4;q++){ const p=[x,y,z]; p[u]+=q&1; p[w]+=q>>1; const m=p[0]+p[1]*sy+p[2]*sz; if((V[m]<0)!==(V[m+step[ax]]<0)) L.push(cross1(m,ax,...p)); } }
          const m=[0,0,0]; for(const q of L) for(let j=0;j<3;j++) m[j]+=EP[q][j]/L.length; const w=0.004*L.length; let xx=w, yy=w, zz=w, xy=0, xz=0, yz=0, bx=0, by=0, bz=0;
          for(const q of L){ const n=EN[q], d=dot(n,sub(EP[q],m)); xx+=n[0]*n[0]; yy+=n[1]*n[1]; zz+=n[2]*n[2]; xy+=n[0]*n[1]; xz+=n[0]*n[2]; yz+=n[1]*n[2]; bx+=n[0]*d; by+=n[1]*d; bz+=n[2]*d; }
          const c1=yy*zz-yz*yz, c2=xz*yz-xy*zz, c3=xy*yz-xz*yy, D=xx*c1+xy*c2+xz*c3, s=[(bx*c1+by*c2+bz*c3)/D,(bx*c2+by*(xx*zz-xz*xz)+bz*(xy*xz-xx*yz))/D,(bx*c3+by*(xy*xz-xx*yz)+bz*(xx*yy-xy*xy))/D], g=[x,y,z];
          cell[k]=Q.length; Q.push(m.map((v,j)=>limit(v+s[j],O[j]+(g[j]-1)*h,O[j]+(g[j]+2)*h))); }
    for(const [a,b,c] of act) for(let z=c;z<Math.min(c+BL,N[2]);z++) for(let y=b;y<Math.min(b+BL,N[1]);y++) for(let x=a;x<Math.min(a+BL,N[0]);x++){ const k=x+y*sy+z*sz, p=[x,y,z]; for(let ax=0;ax<3;ax++){ const u=(ax+1)%3, w=(ax+2)%3; if(!p[u]||!p[w]||(V[k]<0)===(V[k+step[ax]]<0)) continue;
            const q=[cell[k-step[u]-step[w]],cell[k-step[w]],cell[k],cell[k-step[u]]]; if(q.some(v=>v<0)) continue; quads.push(V[k]<0?q:q.reverse()); } }
    const parts={}, P=[], U=[], at=new Map(), put=(v,ax)=>{ const k=v*3+ax; let r=at.get(k); if(r===undefined){ r=P.length/3; at.set(k,r); const p=Q[v]; P.push(...p); U.push(ax===0?p[2]:p[0],ax===1?p[2]:p[1]); } return r; }, fn=(a,b,c)=>cross(sub(Q[b],Q[a]),sub(Q[c],Q[a])), dn=(a,b)=>{ const l=len(a)*len(b); return l>0?dot(a,b)/l:-1; };
    for(let [a,b,c,d] of quads){ if(dn(fn(a,b,c),fn(a,c,d))<dn(fn(b,c,d),fn(b,d,a))-1e-6) [a,b,c,d]=[b,c,d,a]; for(const t of [[a,b,c],[a,c,d]]){ const n=fn(...t); if(len(n)<h*h*1e-7) continue; const m=mul(add(add(Q[t[0]],Q[t[1]]),Q[t[2]]),1/3), l=n.map(Math.abs), ax=l[0]>l[1]&&l[0]>l[2]?0:l[1]>l[2]?1:2; (parts[who(...m)]=parts[who(...m)]||[]).push(...t.map(v=>put(v,ax))); } }
    const i=[], g=[]; for(const name in parts){ g.push({name,start:i.length,count:parts[name].length}); for(const v of parts[name]) i.push(v); } return new Mesh({p:Float32Array.from(P),n:new Float32Array(P.length),uv:Float32Array.from(U),i:Uint32Array.from(i),g}).normals(o.crease); }
}
const boxDist=(x,y,z)=>Math.hypot(Math.max(x,0),Math.max(y,0),Math.max(z,0))+Math.min(Math.max(x,y,z),0);
const SDF={
  box:(w=1,h=1,d=1,r=0)=>new Solid((x,y,z)=>boxDist(Math.abs(x)-w/2+r,Math.abs(y)-h/2+r,Math.abs(z)-d/2+r)-r,[-w/2,-h/2,-d/2],[w/2,h/2,d/2]),
  ball:(r=0.5)=>new Solid((x,y,z)=>Math.hypot(x,y,z)-r,[-r,-r,-r],[r,r,r]),
  // cylinder along Y, r2: radius of its top
  cyl:(r=0.5,h=1,o=0,r2=r)=>r2===r?new Solid((x,y,z)=>{ const a=Math.hypot(x,z)-r+o, b=Math.abs(y)-h/2+o; return Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0)-o; },[-r,-h/2,-r],[r,h/2,r]):SDF.turned([[0,-h/2],[r,-h/2],[r2,h/2],[0,h/2]]),
  // rounded stick from a to b
  stick:(a,b,r=0.1)=>{ const d=sub(b,a), k=1/(dot(d,d)||1e-9); return new Solid((x,y,z)=>{ const X=x-a[0], Y=y-a[1], Z=z-a[2], t=limit((X*d[0]+Y*d[1]+Z*d[2])*k,0,1); return Math.hypot(X-d[0]*t,Y-d[1]*t,Z-d[2]*t)-r; },a.map((v,j)=>Math.min(v,b[j])-r),a.map((v,j)=>Math.max(v,b[j])+r)); },
  // ring lying flat: R to the middle of the tube, r = tube
  ring:(R=0.5,r=0.1)=>new Solid((x,y,z)=>Math.hypot(Math.hypot(x,z)-R,y)-r,[-R-r,-r,-R-r],[R+r,r,R+r]),
  // any outline, depth along Z, r: round edges
  shape:(s,d=0.2,r=0)=>{ const f=sdf2(s), [a,b]=shapeBox(s); return new Solid((x,y,z)=>{ const u=f(x,y)+r, w=Math.abs(z)-d/2+r; return Math.hypot(Math.max(u,0),Math.max(w,0))+Math.min(Math.max(u,w),0)-r; },[...a,-d/2],[...b,d/2]); },
  // outline [[r, y], ...] turned around Y
  turned:p=>{ const f=sdf2([{pts:p}]), [a,b]=shapeBox([{pts:p}]); return new Solid((x,y,z)=>f(Math.hypot(x,z),y),[-b[0],a[1],-b[0]],[b[0],b[1],b[0]]); },
  // any distance function f(x, y, z) inside the box a..b
  fn:(f,a,b)=>new Solid(f,a,b),
};

// ---------- plaque: a plate with a picture in height ----------
// src: a function (u, v) -> 0..1 (u right, v up, both 0..1), an image / canvas (light = high), or shapes that fill -0.5..0.5 (blown up, soft = width of their slope)
function heightOf(src,o={}){ if(typeof src==='function') return src;
  if(src&&(Array.isArray(src)||src.pts)){ const f=sdf2(src), s=o.soft||0.08; return (u,v)=>{ const t=limit(-f(u-0.5,v-0.5)/s,0,1); return Math.sqrt(1-(1-t)*(1-t)); }; }
  const w=src&&(src.naturalWidth||src.width), h=src&&(src.naturalHeight||src.height); if(!w) throw new Error('plaque: no picture (write a function (u, v) -> 0..1, a loaded image, a canvas or shapes)');
  const c=document.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d',{willReadFrequently:true}); g.drawImage(src,0,0); const d=g.getImageData(0,0,w,h).data, L=new Float32Array(w*h); for(let i=0;i<L.length;i++) L[i]=(d[i*4]*0.2126+d[i*4+1]*0.7152+d[i*4+2]*0.0722)/255*d[i*4+3]/255;
  return (u,v)=>{ const x=limit(u*w-0.5,0,w-1), y=limit((1-v)*h-0.5,0,h-1), i=Math.min(x|0,w-2>0?w-2:0), j=Math.min(y|0,h-2>0?h-2:0), a=x-i, b=y-j, k=j*w+i, r=w>1?1:0, q=h>1?w:0; return (L[k]*(1-a)+L[k+r]*a)*(1-b)+(L[k+q]*(1-a)+L[k+q+r]*a)*b; }; }
// -> mesh facing +Z, its back at z = 0; parts: front, side, back, and `high` where the picture is higher than `split`
function plaque(src,o={}){ o=takeOpts('plaque',o,{w:1,h:1,depth:0.06,base:0.04,form:'rect',res:128,rim:0,rimH:1,soft:0.08,split:0,invert:false}); takeName('plaque','form',o.form,{rect:1,disc:1}); const f=heightOf(src,o), disc=o.form==='disc', nx=Math.max(2,Math.round(o.res*Math.min(1,o.w/o.h))), ny=Math.max(2,Math.round(o.res*Math.min(1,o.h/o.w)));
  const P=[], U=[], H=[], W=nx+1; for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++){ let x=i/nx*2-1, y=j/ny*2-1; const e0=1-Math.max(Math.abs(x),Math.abs(y)); if(disc){ const a=x*Math.sqrt(1-y*y/2), b=y*Math.sqrt(1-x*x/2); x=a; y=b; } const e=disc?1-Math.hypot(x,y):e0, u=(x+1)/2, v=(y+1)/2;
      let q=limit(f(u,v),0,1); if(o.invert) q=1-q; if(o.rim){ const t=o.rim/Math.min(o.w,o.h)*2, d=disc?e:Math.min((1-Math.abs(x))*o.w,(1-Math.abs(y))*o.h)/Math.min(o.w,o.h); q=d<=t?o.rimH*Math.min(1,0.5+d/t*3,(t-d)/t*6):q; } H.push(q); P.push(x*o.w/2,y*o.h/2,o.base+q*o.depth); U.push(x*o.w/2,y*o.h/2); }
  const A=[], B=[], q=(L,a,b,c,d)=>L.push(a,b,c,a,c,d); for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){ const a=j*W+i, b=a+1, c=a+W+1, d=a+W, L=o.split>0&&(H[a]+H[b]+H[c]+H[d])/4>o.split?B:A; Math.abs(P[a*3+2]-P[c*3+2])<Math.abs(P[b*3+2]-P[d*3+2])?L.push(a,b,c,a,c,d):L.push(b,c,d,b,d,a); }
  const E=[]; for(let i=0;i<nx;i++) E.push(i); for(let j=0;j<ny;j++) E.push(j*W+nx); for(let i=nx;i>0;i--) E.push(ny*W+i); for(let j=ny;j>0;j--) E.push(j*W); const n=E.length, s=[], b=[], v0=P.length/3; let l=0; E.concat(E[0]).forEach((e,k)=>{ const x=P[e*3], y=P[e*3+1]; if(k) l+=Math.hypot(x-P[E[k-1]*3],y-P[E[k-1]*3+1]); P.push(x,y,P[e*3+2],x,y,0); U.push(l,P[e*3+2],l,0); });
  for(let k=0;k<n;k++) q(s,v0+k*2+1,v0+k*2+3,v0+k*2+2,v0+k*2); const v1=P.length/3; E.forEach(e=>{ P.push(P[e*3],P[e*3+1],0); U.push(P[e*3],P[e*3+1]); }); P.push(0,0,0); U.push(0,0); for(let k=0;k<n;k++) b.push(v1+n,v1+(k+1)%n,v1+k);
  const I=[], g=[]; for(const [name,L] of [['front',A],['high',B],['side',s],['back',b]]) if(L.length){ g.push({name,start:I.length,count:L.length}); for(const k of L) I.push(k); } return new Mesh({p:Float32Array.from(P),n:new Float32Array(P.length),uv:Float32Array.from(U),i:Uint32Array.from(I),g}).normals(48); }
