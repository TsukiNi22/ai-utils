// inspect.js - the check before the render (loaded after the engine; optional in the page): finds the mistakes of a scene from its triangles, with
// no browser and no GPU. In node: `python3 scripts/inspect_scene.py <game> [scenes]` (or `node inspect.js <game>`); in a scene: the helpers rest,
// against, pushOut, clear. Rules, names and levels: reference/inspect.md
/* global Builder, Batch, VF, M4, cross, invert4, lookOf, applyLook, lightOf, skyModeOf, mirrorsOf, smoothMetal, METAL_PART, styleDefaults, HUD_RULES, MEDIA */
const INSPECT=(()=>{
// ========== what a name means ==========
// models that only hold other ones: each thing inside is an object of its own
const GROUPS=new Set('room cityBlock landscape artRoom crowd forestKit scatter'.split(' '));
// functions of the templates that draw one piece, not a model
const PIECES=new Set('paintSurf strand leafBlade cable clump keepSeq artFeather artSweep'.split(' '));
const PRIMS='box cyl tube boxBetween rock dish quad poly tri hull sphere ssphere sbox lathe loft surf surfIdx torus scyl capsule limb ellipsoid blockText texQuad'.split(' ');
const word=(list)=>new RegExp('(^|[^a-z])('+list.replace(/ /g,'|')+')(s|es)?([^a-z]|$)','i');
const split=n=>String(n||'').replace(/([a-z])([A-Z])/g,'$1 $2');
const FLIERS=word('bird cloud drone spark sun moon star planet plane jet fighter starfighter balloon bat butterfly dragonfly kite rocket missile bullet laser beam ghost gem coin star snow rain dust fish shark whale jellyfish turtle submarine diver bubble swimmer astronaut satellite asteroid fire smoke flame ember leaf lightning explosion firefly comet asteroid ship ufo helicopter arrow glow halo');
const GROUND=word('ground floor terrain land road street sea ocean river water lake platform rug carpet path rail field snow sand grass deck court track island sky backdrop landscape');
const PLANT=word('tree pine bush forest grass plant leaf fern clump rock stone boulder cliff cloud puff hedge flower strand broadleaf conifer palm canopy leaves cactus mushroom coral kelp seaweed crystal gem iceberg mountain hill ridge log roots branch vine ivy moss reed debris rubble');

// ========== recording: which object each triangle belongs to ==========
let nodes=[], hooked=false;
const open=n=>n.kind==='root'||n.kind==='group'||n.kind==='push';
function node(S,kind,name){ const n={id:nodes.length,kind,name,up:S._nd,M:S.M,err:null,faults:0,opts:null}; if(kind!=='root'){ const e={}; Error.captureStackTrace(e); n.err=e; }
  nodes.push(n); return n; }
function inside(S,n,fn){ const k=S._nd; S._nd=n; try{ return fn(); }finally{ S._nd=k; } }
// patches the Builder of the engine and the model functions (global functions whose first parameter is S); drawing itself is unchanged
function hook(scope=globalThis){ if(hooked) return; hooked=true; const B=Builder.prototype, T=Batch.prototype.tri;
  Object.defineProperty(B,'_nd',{get(){ return this._n0||(this._n0={id:-1,kind:'root',up:null}); },set(v){ this._n0=v; },configurable:true});
  Batch.prototype.tri=function(a,b,c){ const k=this.ni/3; if(!this.nd||k>=this.nd.length){ const n=new Int32Array(this.i.length/3+1); if(this.nd) n.set(this.nd); this.nd=n; }
    if(k>=this.nd.length){ const n=new Int32Array(this.nd.length*2+1); n.set(this.nd); this.nd=n; } this.nd[k]=this.own?this.own._nd.id:-1; return T.call(this,a,b,c); };
  const id=B.id; B.id=function(name,fn,o){ const n=node(this,'part',name); n.opts=o||{}; return inside(this,n,()=>id.call(this,name,fn,o)); };
  const pushM=B.pushM, pop=B.pop; B.pushM=function(m){ const k=this._nd; (this._ns||(this._ns=[])).push(k); const up=this.M; pushM.call(this,m); const M=this.M;
    if(open(k)&&k.kind!=='push') this._nd=node(this,'push',null); const d=Math.abs(M[0]*(M[5]*M[10]-M[6]*M[9])-M[4]*(M[1]*M[10]-M[2]*M[9])+M[8]*(M[1]*M[6]-M[2]*M[5]));
    if(!(d>1e-18)&&this._nd.kind!=='root'){ const u=Math.abs(up[0]*(up[5]*up[10]-up[6]*up[9])-up[4]*(up[1]*up[10]-up[2]*up[9])+up[8]*(up[1]*up[6]-up[2]*up[5])); if(u>1e-18||Number.isNaN(d)) this._nd.bad=Number.isNaN(d)?'nan':'zero'; }
    return this; };
  B.pop=function(){ pop.call(this); if(this._ns&&this._ns.length) this._nd=this._ns.pop(); return this; };
  for(const p of PRIMS){ const f=B[p]; if(!f) continue; B[p]=function(...a){ const k=this._nd; if(!(k.kind==='root'||k.kind==='group')||k.id===-2) return f.apply(this,a); return inside(this,node(this,'prim',p),()=>f.apply(this,a)); }; }
  const triW=B.triW; B.triW=function(a,b,c,m,al,uvs){ if(!(Number.isFinite(a[0]+a[1]+a[2]+b[0]+b[1]+b[2]+c[0]+c[1]+c[2]))) this._nd.faults++; return triW.call(this,a,b,c,m,al,uvs); };
  const surf=B.surfIdx; B.surfIdx=function(nu,nv,fn,m,o){ const n=this.cur.nv; surf.call(this,nu,nv,fn,m,o); if(this.cur.nv===n) this._nd.faults++; return this; };
  const inst=B.inst; B.inst=function(name,...a){ const k=this._nd; if(!open(k)) return inst.call(this,name,...a); return inside(this,node(this,'model',name),()=>inst.call(this,name,...a)); };
  for(const name of Object.getOwnPropertyNames(scope)){ let d; try{ d=Object.getOwnPropertyDescriptor(scope,name); }catch(e){ continue; } const f=d&&d.value; if(typeof f!=='function'||/^[A-Z]/.test(name)) continue;
    const src=Function.prototype.toString.call(f).slice(0,120); if(!/^(async\s+)?(function\s*\w*\s*)?\(?\s*S\b/.test(src)) continue;
    const kind=GROUPS.has(name)?'group':PIECES.has(name)?'prim':'model';
    scope[name]=function(S,...a){ if(!(S instanceof Builder)||!open(S._nd)||(kind==='prim'&&S._nd.kind==='push')) return f.call(this,S,...a); return inside(S,node(S,kind,name),()=>f.call(this,S,...a)); }; } }
const reset=()=>{ nodes=[]; };

// ========== vectors on flat arrays, a tree of boxes per object ==========
const LEAF=8;
class Mesh{ // triangles of one object: 9 floats each, and a box tree built at the first use
  constructor(p){ this.p=p; this.n=p.length/9; this.t=null; }
  tree(){ if(this.t) return this; const n=this.n, p=this.p, ord=new Uint32Array(n), c=new Float32Array(n*3), T=new Float32Array(n*6), box=new Float32Array(n*12+12), kid=new Int32Array(n*4+4); let N=0;
    for(let i=0,k=0,q=0,r=0;i<n;i++,k+=9,q+=6,r+=3){ ord[i]=i; for(let x=0;x<3;x++){ const u=p[k+x], v=p[k+3+x], w=p[k+6+x]; c[r+x]=(u+v+w)/3; T[q+x]=u<v?(u<w?u:w):(v<w?v:w); T[q+3+x]=u>v?(u>w?u:w):(v>w?v:w); } }
    const make=(a,b)=>{ const id=N++, d=id*6; let x0=1/0,y0=1/0,z0=1/0,x1=-1/0,y1=-1/0,z1=-1/0, X0=1/0,Y0=1/0,Z0=1/0,X1=-1/0,Y1=-1/0,Z1=-1/0;
      for(let q=a;q<b;q++){ const i=ord[q], o=i*6, r=i*3, x=c[r], y=c[r+1], z=c[r+2]; if(T[o]<x0)x0=T[o]; if(T[o+1]<y0)y0=T[o+1]; if(T[o+2]<z0)z0=T[o+2]; if(T[o+3]>x1)x1=T[o+3]; if(T[o+4]>y1)y1=T[o+4]; if(T[o+5]>z1)z1=T[o+5];
        if(x<X0)X0=x; if(x>X1)X1=x; if(y<Y0)Y0=y; if(y>Y1)Y1=y; if(z<Z0)Z0=z; if(z>Z1)Z1=z; }
      box[d]=x0; box[d+1]=y0; box[d+2]=z0; box[d+3]=x1; box[d+4]=y1; box[d+5]=z1; if(b-a<=LEAF){ kid[id*2]=-a-1; kid[id*2+1]=b; return id; }
      const X=X1-X0, Y=Y1-Y0, Z=Z1-Z0, ax=X>=Y&&X>=Z?0:Y>=Z?1:2, mid=ax===0?(X0+X1)/2:ax===1?(Y0+Y1)/2:(Z0+Z1)/2; let i=a, j=b-1;
      while(i<=j){ if(c[ord[i]*3+ax]<mid) i++; else { const t=ord[i]; ord[i]=ord[j]; ord[j]=t; j--; } } if(i===a||i===b) i=(a+b)>>1;
      const l=make(a,i), r=make(i,b); kid[id*2]=l; kid[id*2+1]=r; return id; };
    if(n) make(0,n); const q=new Float32Array(n*9); for(let i=0;i<n;i++) for(let k=0,o=ord[i]*9;k<9;k++) q[i*9+k]=p[o+k]; this.p=q; this.t={box,kid}; return this; } }
// segment p q against the triangle at o of T (moved by m): the point, or null
function segTri(px,py,pz,qx,qy,qz,T,o){ const ax=T[o],ay=T[o+1],az=T[o+2], e1x=T[o+3]-ax,e1y=T[o+4]-ay,e1z=T[o+5]-az, e2x=T[o+6]-ax,e2y=T[o+7]-ay,e2z=T[o+8]-az, dx=qx-px,dy=qy-py,dz=qz-pz;
  const hx=dy*e2z-dz*e2y, hy=dz*e2x-dx*e2z, hz=dx*e2y-dy*e2x, a=e1x*hx+e1y*hy+e1z*hz; if(a>-1e-14&&a<1e-14) return null; const f=1/a, sx=px-ax,sy=py-ay,sz=pz-az, u=f*(sx*hx+sy*hy+sz*hz); if(u<0||u>1) return null;
  const kx=sy*e1z-sz*e1y, ky=sz*e1x-sx*e1z, kz=sx*e1y-sy*e1x, v=f*(dx*kx+dy*ky+dz*kz); if(v<0||u+v>1) return null; const t=f*(e2x*kx+e2y*ky+e2z*kz); return t>=0&&t<=1?[px+dx*t,py+dy*t,pz+dz*t]:null; }
const TA=new Float64Array(9);
// where the surfaces of A (moved by m) and B cross: up to max points
function cross2(A,B,m=[0,0,0],max=1,out=[]){ if(!A.n||!B.n) return out; A.tree(); B.tree(); const a=A.t, b=B.t, [mx,my,mz]=m, st=[0,0];
  while(st.length){ const j=st.pop(), i=st.pop(), I=i*6, J=j*6, x=a.box, y=b.box; if(x[I]+mx>y[J+3]||x[I+3]+mx<y[J]||x[I+1]+my>y[J+4]||x[I+4]+my<y[J+1]||x[I+2]+mz>y[J+5]||x[I+5]+mz<y[J+2]) continue;
    const ka=a.kid[i*2], kb=b.kid[j*2]; if(ka<0&&kb<0){ for(let s=-ka-1;s<a.kid[i*2+1];s++){ const o=s*9; for(let k=0;k<9;k+=3){ TA[k]=A.p[o+k]+mx; TA[k+1]=A.p[o+k+1]+my; TA[k+2]=A.p[o+k+2]+mz; }
        const lx=Math.min(TA[0],TA[3],TA[6]),hx=Math.max(TA[0],TA[3],TA[6]),ly=Math.min(TA[1],TA[4],TA[7]),hy=Math.max(TA[1],TA[4],TA[7]),lz=Math.min(TA[2],TA[5],TA[8]),hz=Math.max(TA[2],TA[5],TA[8]);
        for(let t=-kb-1;t<b.kid[j*2+1];t++){ const q=t*9, Q=B.p; if(Math.min(Q[q],Q[q+3],Q[q+6])>hx||Math.max(Q[q],Q[q+3],Q[q+6])<lx||Math.min(Q[q+1],Q[q+4],Q[q+7])>hy||Math.max(Q[q+1],Q[q+4],Q[q+7])<ly||Math.min(Q[q+2],Q[q+5],Q[q+8])>hz||Math.max(Q[q+2],Q[q+5],Q[q+8])<lz) continue;
          for(let k=0;k<3;k++){ const u=k*3, v=(k+1)%3*3; const h=segTri(TA[u],TA[u+1],TA[u+2],TA[v],TA[v+1],TA[v+2],Q,q)||segTri(Q[q+u],Q[q+u+1],Q[q+u+2],Q[q+v],Q[q+v+1],Q[q+v+2],TA,0); if(h){ out.push(h); if(out.length>=max) return out; } } } } }
    else if(kb<0||(ka>=0&&x[I+3]-x[I]+x[I+4]-x[I+1]+x[I+5]-x[I+2]>y[J+3]-y[J]+y[J+4]-y[J+1]+y[J+5]-y[J+2])) st.push(ka,j,a.kid[i*2+1],j); else st.push(i,kb,i,b.kid[j*2+1]); }
  return out; }
// squared distance point - triangle, then segment - segment
function ptTri(px,py,pz,T,o){ const ax=T[o],ay=T[o+1],az=T[o+2],abx=T[o+3]-ax,aby=T[o+4]-ay,abz=T[o+5]-az,acx=T[o+6]-ax,acy=T[o+7]-ay,acz=T[o+8]-az,apx=px-ax,apy=py-ay,apz=pz-az;
  const d1=abx*apx+aby*apy+abz*apz,d2=acx*apx+acy*apy+acz*apz; const D=(x,y,z)=>(px-x)**2+(py-y)**2+(pz-z)**2; if(d1<=0&&d2<=0) return D(ax,ay,az);
  const bx=T[o+3],by=T[o+4],bz=T[o+5],bpx=px-bx,bpy=py-by,bpz=pz-bz,d3=abx*bpx+aby*bpy+abz*bpz,d4=acx*bpx+acy*bpy+acz*bpz; if(d3>=0&&d4<=d3) return D(bx,by,bz);
  const vc=d1*d4-d3*d2; if(vc<=0&&d1>=0&&d3<=0){ const v=d1/(d1-d3||1); return D(ax+abx*v,ay+aby*v,az+abz*v); }
  const cx=T[o+6],cy=T[o+7],cz=T[o+8],cpx=px-cx,cpy=py-cy,cpz=pz-cz,d5=abx*cpx+aby*cpy+abz*cpz,d6=acx*cpx+acy*cpy+acz*cpz; if(d6>=0&&d5<=d6) return D(cx,cy,cz);
  const vb=d5*d2-d1*d6; if(vb<=0&&d2>=0&&d6<=0){ const w=d2/(d2-d6||1); return D(ax+acx*w,ay+acy*w,az+acz*w); }
  const va=d3*d6-d5*d4; if(va<=0&&d4-d3>=0&&d5-d6>=0){ const w=(d4-d3)/((d4-d3)+(d5-d6)||1); return D(bx+(cx-bx)*w,by+(cy-by)*w,bz+(cz-bz)*w); }
  const e=1/(va+vb+vc||1),v=vb*e,w=vc*e; return D(ax+abx*v+acx*w,ay+aby*v+acy*w,az+abz*v+acz*w); }
function segSeg(P,p,q,Q,r,s){ const d1x=P[q]-P[p],d1y=P[q+1]-P[p+1],d1z=P[q+2]-P[p+2],d2x=Q[s]-Q[r],d2y=Q[s+1]-Q[r+1],d2z=Q[s+2]-Q[r+2],rx=P[p]-Q[r],ry=P[p+1]-Q[r+1],rz=P[p+2]-Q[r+2];
  const a=d1x*d1x+d1y*d1y+d1z*d1z,e=d2x*d2x+d2y*d2y+d2z*d2z,f=d2x*rx+d2y*ry+d2z*rz,c=d1x*rx+d1y*ry+d1z*rz,b=d1x*d2x+d1y*d2y+d1z*d2z,den=a*e-b*b, cl=v=>v<0?0:v>1?1:v;
  let u=den>1e-18?cl((b*f-c*e)/den):0, t=e>1e-18?(b*u+f)/e:0; if(t<0){ t=0; u=a>1e-18?cl(-c/a):0; } else if(t>1){ t=1; u=a>1e-18?cl((b-c)/a):0; } return (rx+d1x*u-d2x*t)**2+(ry+d1y*u-d2y*t)**2+(rz+d1z*u-d2z*t)**2; }
// are A and B closer than e somewhere (or crossing)?
function near(A,B,e){ if(!A.n||!B.n) return false; A.tree(); B.tree(); const a=A.t, b=B.t, st=[0,0], x=a.box, y=b.box, E=e*e;
  while(st.length){ const j=st.pop(), i=st.pop(), I=i*6, J=j*6; if(x[I]>y[J+3]+e||x[I+3]<y[J]-e||x[I+1]>y[J+4]+e||x[I+4]<y[J+1]-e||x[I+2]>y[J+5]+e||x[I+5]<y[J+2]-e) continue;
    const ka=a.kid[i*2], kb=b.kid[j*2]; if(ka<0&&kb<0){ const P=A.p, Q=B.p; for(let s=-ka-1;s<a.kid[i*2+1];s++){ const o=s*9; const lx=Math.min(P[o],P[o+3],P[o+6])-e,hx=Math.max(P[o],P[o+3],P[o+6])+e,ly=Math.min(P[o+1],P[o+4],P[o+7])-e,hy=Math.max(P[o+1],P[o+4],P[o+7])+e,lz=Math.min(P[o+2],P[o+5],P[o+8])-e,hz=Math.max(P[o+2],P[o+5],P[o+8])+e;
        for(let t=-kb-1;t<b.kid[j*2+1];t++){ const q=t*9; if(Math.min(Q[q],Q[q+3],Q[q+6])>hx||Math.max(Q[q],Q[q+3],Q[q+6])<lx||Math.min(Q[q+1],Q[q+4],Q[q+7])>hy||Math.max(Q[q+1],Q[q+4],Q[q+7])<ly||Math.min(Q[q+2],Q[q+5],Q[q+8])>hz||Math.max(Q[q+2],Q[q+5],Q[q+8])<lz) continue;
          for(let k=0;k<9;k+=3){ if(ptTri(P[o+k],P[o+k+1],P[o+k+2],Q,q)<=E||ptTri(Q[q+k],Q[q+k+1],Q[q+k+2],P,o)<=E) return true; }
          for(let k=0;k<3;k++){ const u=o+k*3, v=o+(k+1)%3*3; if(segTri(P[u],P[u+1],P[u+2],P[v],P[v+1],P[v+2],Q,q)) return true; const u2=q+k*3, v2=q+(k+1)%3*3; if(segTri(Q[u2],Q[u2+1],Q[u2+2],Q[v2],Q[v2+1],Q[v2+2],P,o)) return true;
            for(let l=0;l<3;l++) if(segSeg(P,u,v,Q,q+l*3,q+(l+1)%3*3)<=E) return true; } } } }
    else if(kb<0||(ka>=0&&x[I+3]-x[I]+x[I+4]-x[I+1]+x[I+5]-x[I+2]>y[J+3]-y[J]+y[J+4]-y[J+1]+y[J+5]-y[J+2])) st.push(ka,j,a.kid[i*2+1],j); else st.push(i,kb,i,b.kid[j*2+1]); }
  return false; }
// ray p + t d through M: every t > 0 (sorted), or the first one under far
function ray(M,p,d,far=1/0,all=false){ if(!M.n) return all?[]:far; M.tree(); const {box,kid}=M.t, P=M.p, st=[0], hit=[], inv=[1/d[0],1/d[1],1/d[2]]; let best=far;
  while(st.length){ const i=st.pop(), o=i*6; let t0=0, t1=best; for(let k=0;k<3;k++){ let a=(box[o+k]-1e-7-p[k])*inv[k], b=(box[o+3+k]+1e-7-p[k])*inv[k]; if(a>b){ const t=a; a=b; b=t; } if(a>t0) t0=a; if(b<t1) t1=b; } if(!(t0<=t1)) continue;
    const k=kid[i*2]; if(k>=0){ st.push(k,kid[i*2+1]); continue; }
    for(let s=-k-1;s<kid[i*2+1];s++){ const q=s*9, e1x=P[q+3]-P[q],e1y=P[q+4]-P[q+1],e1z=P[q+5]-P[q+2],e2x=P[q+6]-P[q],e2y=P[q+7]-P[q+1],e2z=P[q+8]-P[q+2], hx=d[1]*e2z-d[2]*e2y,hy=d[2]*e2x-d[0]*e2z,hz=d[0]*e2y-d[1]*e2x,a=e1x*hx+e1y*hy+e1z*hz; if(a>-1e-14&&a<1e-14) continue;
      const f=1/a, sx=p[0]-P[q],sy=p[1]-P[q+1],sz=p[2]-P[q+2],u=f*(sx*hx+sy*hy+sz*hz); if(u<0||u>1) continue; const kx=sy*e1z-sz*e1y,ky=sz*e1x-sx*e1z,kz=sx*e1y-sy*e1x,v=f*(d[0]*kx+d[1]*ky+d[2]*kz); if(v<0||u+v>1) continue;
      const t=f*(e2x*kx+e2y*ky+e2z*kz); if(t<=0) continue; if(all) hit.push(t); else if(t<best) best=t; } }
  return all?hit.sort((a,b)=>a-b):best; }
const RAYS=[[0.0371,0.9983,0.0452],[0.8132,0.2119,-0.5420],[-0.4327,0.1093,0.8949]];
const within=(M,p)=>p.every((v,k)=>v>M.lo[k]&&v<M.hi[k])&&RAYS.every(d=>ray(M.mesh,p,d,1/0,true).filter((t,i,l)=>!i||t-l[i-1]>1e-6).length%2===1);

// ========== the objects of a scene ==========
const WET=/water|sea|ocean|lake/, SKIP=(B,name)=>B.mode==='add'||(B.mode==='alpha'&&!!B.opts.noShadow&&!WET.test(name||''))||!!B.opts.earth;
// the line that made an object: the outermost call of a drawing function in a file of the scene (not the one that runs the scene or changes it), else the last one
const DRAWS=new RegExp('^(at|part|push|pushM|inst|id|'+PRIMS.join('|')+')\\(');
// a function of the scene file that draws without being given S: const box=(x,y,z)=>S.at(...)
const HELP=new WeakMap(), helper=(l,n)=>{ if(!l) return false; let m=HELP.get(l); if(!m) HELP.set(l,m=new Map()); if(!m.has(n)){ const d=new RegExp('\\b(?:const|let|var|function)\\s[^;]*?\\b'+n+'(?:\\s*=\\s*(?:\\(|\\w+\\s*=>|function)|\\()'), i=l.findIndex(t=>t.includes(n)&&d.test(t)); m.set(n,i>=0&&/\bS\.\w+\(|\(S\b/.test(l.slice(i,i+4).join('\n').slice(l[i].search(d)))); } return m.get(n); };
function sceneName(e,src){ const l=String(e.stack).split('\n').map(s=>s.match(/((?:scenes?|game)[\w.]*\.js):(\d+):(\d+)/)).filter(Boolean).map(m=>({file:m[1],line:+m[2],col:+m[3]})); if(!l.length) return null;
  for(let i=l.length-1;i>=0&&src;i--){ const t=(src[l[i].file]||[])[l[i].line-1]||'', a=t.slice(l[i].col-1), f=/^(\w+)\(/.exec(a); if((f&&!/^(fn|f|cb|draw|mut)$/.test(f[1])&&(/^\w+\(S\b/.test(a)||helper(src[l[i].file],f[1])))||(/\b[A-Za-z]\w*\.$/.test(t.slice(0,l[i].col-1))&&DRAWS.test(a))) return l[i]; }
  return l[l.length-1]; }
// objects of S: [{name, kind, box lo hi, tris, mesh, mode, ...}]; src: {file: [lines]} names the unnamed ones from the comment above their line
let SRC={}; // the files of the scene when they are known (node): the names asked for are those printed
function objects(S,src=SRC){ const use=new Map(), get=k=>{ let o=use.get(k); if(!o){ o={key:k,refs:[],n:0,lo:[1/0,1/0,1/0],hi:[-1/0,-1/0,-1/0],low:[0,0],e:0,solid:0,water:0,sum:[0,0,0]}; use.set(k,o); } return o; };
  const byNode=S.order.some(n=>S.batches[n].nd);
  S.order.forEach((bn,bi)=>{ const B=S.batches[bn]; if(SKIP(B,bn)) return; const V=B.v, I=B.i; for(let t=0;t<B.ni;t+=3){ let k=byNode?B.nd[t/3]:B.ob[I[t]]; const o=get(k); o.refs.push(bi,t); o.n++; if(B.mode==='opaque') o.solid++; if(B.mode==='water'||(B.mode==='alpha'&&WET.test(bn))) o.water++; if(B.mode==='alpha') o.glass=1;
      for(let j=0;j<3;j++){ const q=I[t+j]*VF; for(let c=0;c<3;c++){ const v=V[q+c]; if(v<o.lo[c]){ o.lo[c]=v; if(c===1){ o.low[0]=V[q]; o.low[1]=V[q+2]; } } if(v>o.hi[c]) o.hi[c]=v; } } const q=I[t]*VF; o.e+=V[q+9]; o.sum[0]+=V[q+6]; o.sum[1]+=V[q+7]; o.sum[2]+=V[q+8]; } });
  const out=[]; for(const [k,o] of use){ const n=byNode?nodes[k]:null, q=byNode?null:S.objs[k]; o.node=n; o.kind=n?n.kind:q&&q.name?'part':'push'; o.raw=n?n.name:q&&q.name; o.opts=(n&&n.opts)||(q&&q.o)||{}; o.e/=o.n; o.size=o.hi.map((v,i)=>v-o.lo[i]); o.mid=o.hi.map((v,i)=>(v+o.lo[i])/2);
    let name=o.raw; const far=()=>n&&n.err?sceneName(n.err,src):null, at=!name||o.kind==='prim'||o.kind==='push'?far():undefined; let spot=at; Object.defineProperty(o,'at',{get(){ return spot===undefined?spot=far():spot; }}); if(!name||o.kind==='prim'||o.kind==='push'){ const l=at&&src[at.file], tell=l&&said(l,at.line); const call=l&&!tell&&!o.raw?/^(?!S\b|at\b|for\b)([a-z]\w*)\(/i.exec((l[at.line-1]||'').slice(at.col-1)):null; name=(tell||o.raw||(call&&call[1])||'object')+(at?'@'+at.line:''); o.word=tell||(call?call[1]:''); o.code=l&&l[at.line-1]?l[at.line-1].slice(at.col-1).replace(/^at\(/,'S.at(').slice(0,46):''; } o.name=name; out.push(o);
    Object.defineProperty(o,'mesh',{get(){ if(!this._m) this._m=new Mesh(points(S,this)); return this._m; }}); }
  const seen={}; for(const o of out) seen[o.name]=(seen[o.name]||0)+1; const num={}; for(const o of out) if(seen[o.name]>1){ num[o.name]=(num[o.name]||0)+1; o.base=o.name; o.name+='#'+num[o.name]; } else o.base=o.name;
  return out; }
// the comment at the end of a line, or just above it: its first words before a `:`, `,` or `(`
function said(l,line){ for(const c of [/[;,)}\]]\s*\/\/\s*(\D.*)$/.exec(l[line-1]||''),/^\s*\/\/\s*(.+)$/.exec(l[line-2]||'')]){ if(!c) continue; const w=c[1].split(/[:,;(.]/)[0].trim().replace(/^(a|an|the|some)\s+/i,''); if(w.split(/\s+/).length<=3&&/^[\w' -]+$/.test(w)) return w.toLowerCase(); } return ''; }
// corners of its triangles, turned so that the normals of the vertices are on the front side
function points(S,o){ const p=new Float32Array(o.n*9); for(let r=0,k=0;r<o.refs.length;r+=2,k+=9){ const B=S.batches[S.order[o.refs[r]]], t=o.refs[r+1], v=B.v, a=B.i[t]*VF; let b=B.i[t+1]*VF, c=B.i[t+2]*VF; const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2],X=v[c]-v[a],Y=v[c+1]-v[a+1],Z=v[c+2]-v[a+2];
    if((y*Z-z*Y)*(v[a+3]+v[b+3]+v[c+3])+(z*X-x*Z)*(v[a+4]+v[b+4]+v[c+4])+(x*Y-y*X)*(v[a+5]+v[b+5]+v[c+5])<0){ const q=b; b=c; c=q; } for(let j=0;j<3;j++){ p[k+j]=v[a+j]; p[k+3+j]=v[b+j]; p[k+6+j]=v[c+j]; } } return p; }


// ========== the camera, and which object each pixel shows ==========
// the camera the render takes (a look can change the projection), asp = width / height; px of a point are given for a picture 1920 wide
function viewOf(S,P,asp=16/9){ let cam={...P.cam}; if(P.look&&lookOf(P.look)&&lookOf(P.look).proj){ const T=Object.create(S); T._vox=T._smooth=1; cam={...applyLook(T,{...P,cam}).cam}; } if(!cam.pos||!cam.target) return null;
  const fov=(cam.fov||40)*Math.PI/180, near=cam.near||(cam.ortho?0.1:0.05), far=cam.far||(cam.ortho?2000:9000), o=cam.ortho;
  const VP=M4.mul(o?M4.ortho(-o*asp,o*asp,-o,o,near,far):M4.persp(fov,asp,near,far),M4.lookAt(cam.pos,cam.target,cam.up||[0,1,0])), H=1920/asp;
  const w=p=>o?1:VP[3]*p[0]+VP[7]*p[1]+VP[11]*p[2]+VP[15];
  return {VP,cam,asp,near,far,H,px:p=>{ const k=w(p); return [((VP[0]*p[0]+VP[4]*p[1]+VP[8]*p[2]+VP[12])/k*0.5+0.5)*1920,(0.5-(VP[1]*p[0]+VP[5]*p[1]+VP[9]*p[2]+VP[13])/k*0.5)*H,k]; },
    m:p=>o?2*o/H:Math.max(w(p),near)*2*Math.tan(fov/2)/H}; } // m: size in metres of one pixel at p
// only: index of the one object to draw. Software picture: the object (index + 1) and the depth of each pixel, w pixels wide; cards and glass: glass is looked through
function idBuffer(S,O,V,w=480,only=-1){ const h=Math.round(w/V.asp), id=new Int32Array(w*h), z=new Float32Array(w*h).fill(1/0), tb=new Int16Array(w*h), tt=new Int32Array(w*h), cut=new Map(), M=V.VP, o=!!V.cam.ortho; let nb=0, nt=0; // tb, tt: batch and first corner of the triangle of each pixel; cut: objects that the near plane cuts in the picture
  const own=S.order.map(n=>new Int32Array(S.batches[n].ni/3)); O.forEach((q,i)=>{ for(let r=0;r<q.refs.length;r+=2) own[q.refs[r]][q.refs[r+1]/3]=i+1; });
  S.order.forEach((bn,bi)=>{ const B=S.batches[bn]; if(SKIP(B,bn)||B.mode==='alpha') return; const n=B.nv, X=new Float32Array(n), Y=new Float32Array(n), Z=new Float32Array(n), v=B.v, I=B.i, W=own[bi]; nb=bi;
    for(let i=0,q=0;i<n;i++,q+=VF){ const x=v[q],y=v[q+1],c=v[q+2], k=o?1:M[3]*x+M[7]*y+M[11]*c+M[15]; Z[i]=o?M[2]*x+M[6]*y+M[10]*c+M[14]:k; X[i]=((M[0]*x+M[4]*y+M[8]*c+M[12])/k*0.5+0.5)*w; Y[i]=(0.5-(M[1]*x+M[5]*y+M[9]*c+M[13])/k*0.5)*h; }
    const nr=o?-1:V.near; for(let t=0;t<B.ni;t+=3){ if(only>=0&&W[t/3]!==only+1) continue; nt=t; const a=I[t],b=I[t+1],c=I[t+2]; if(!(Z[a]>nr&&Z[b]>nr&&Z[c]>nr)){ if(Z[a]>nr||Z[b]>nr||Z[c]>nr) clipped(v,a,b,c,W[t/3]); continue; } fill(X[a],Y[a],Z[a],X[b],Y[b],Z[b],X[c],Y[c],Z[c],W[t/3]); } });
  function clipped(v,a,b,c,k){ const nr=V.near*1.001, P=[a,b,c].map(i=>{ const q=i*VF, x=v[q],y=v[q+1],e=v[q+2]; return [M[0]*x+M[4]*y+M[8]*e+M[12],M[1]*x+M[5]*y+M[9]*e+M[13],M[3]*x+M[7]*y+M[11]*e+M[15]]; }), R=[];
    for(let i=0;i<3;i++){ const p=P[i], q=P[(i+1)%3]; if(p[2]>=nr) R.push(p); if((p[2]>=nr)!==(q[2]>=nr)){ const u=(nr-p[2])/(q[2]-p[2]); R.push([p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u,nr]); } }
    const E=R.filter(p=>p[2]===nr); if(E.length===2) for(let u=0;u<=8;u++){ const x=(E[0][0]+(E[1][0]-E[0][0])*u/8)/nr, y=(E[0][1]+(E[1][1]-E[0][1])*u/8)/nr; if(Math.abs(x)<0.98&&Math.abs(y)<0.98){ cut.set(k,[(x*0.5+0.5)*1920,(0.5-y*0.5)*V.H]); break; } }
    const s=R.map(p=>[(p[0]/p[2]*0.5+0.5)*w,(0.5-p[1]/p[2]*0.5)*h,p[2]]); for(let i=1;i+1<s.length;i++) fill(...s[0],...s[i],...s[i+1],k); }
  function fill(x0,y0,z0,x1,y1,z1,x2,y2,z2,k){ const ax=Math.max(0,Math.ceil(Math.min(x0,x1,x2)-0.5)), bx=Math.min(w-1,Math.floor(Math.max(x0,x1,x2)-0.5)), ay=Math.max(0,Math.ceil(Math.min(y0,y1,y2)-0.5)), by=Math.min(h-1,Math.floor(Math.max(y0,y1,y2)-0.5)); if(ax>bx||ay>by) return;
    const ar=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0); if(!ar) return; const f=1/ar, i0=o?z0:1/z0, i1=o?z1:1/z1, i2=o?z2:1/z2;
    for(let y=ay;y<=by;y++) for(let x=ax;x<=bx;x++){ const px=x+0.5, py=y+0.5, u=((x1-px)*(y2-py)-(x2-px)*(y1-py))*f; if(u<0) continue; const s=((x2-px)*(y0-py)-(x0-px)*(y2-py))*f; if(s<0) continue; const t=1-u-s; if(t<0) continue;
      const q=u*i0+s*i1+t*i2, d=o?q:1/q, j=y*w+x; if(d<z[j]){ z[j]=d; id[j]=k; tb[j]=nb; tt[j]=nt; } } }
  const seen=new Int32Array(O.length+1); for(const k of id) seen[k]++; const b={w,h,id,z,tb,tt,cut,seen:i=>seen[i+1]};
  // is the world point p on screen and not behind something else (tolerance e in metres)
  b.sees=(p,e=0)=>{ const [X,Y,k]=V.px(p); if(!o&&k<V.near) return false; const x=Math.floor(X/1920*w), y=Math.floor(Y/V.H*h); if(x<0||y<0||x>=w||y>=h) return false; const d=o?M[2]*p[0]+M[6]*p[1]+M[10]*p[2]+M[14]:k, t=o?(e+0.02)*2/(V.far-V.near):e+k*0.006;
    for(let j=Math.max(0,y-1);j<=Math.min(h-1,y+1);j++) for(let i=Math.max(0,x-1);i<=Math.min(w-1,x+1);i++) if(z[j*w+i]>=d-t) return true; return false; };
  return b; }

// ========== pairs ==========
// [i, j] of the objects whose boxes are closer than e(o)
function pairs(O,e){ const s=O.map((o,i)=>i).filter(i=>O[i].n).sort((a,b)=>O[a].lo[0]-e(O[a])-O[b].lo[0]+e(O[b])), out=[]; let live=[];
  for(const i of s){ const a=O[i], ea=e(a), x=a.lo[0]-ea; live=live.filter(j=>O[j].hi[0]+e(O[j])>=x); for(const j of live){ const b=O[j], g=ea+e(b); if(a.lo[1]<=b.hi[1]+g&&b.lo[1]<=a.hi[1]+g&&a.lo[2]<=b.hi[2]+g&&b.lo[2]<=a.hi[2]+g) out.push(i<j?[i,j]:[j,i]); } live.push(i); }
  return out; }
const DIRS=[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]];
// smallest move of a that takes it out of b: {d metres, dir}; eps: below it the two only touch
function apart(a,b,eps,dirs=DIRS){ const A=a.mesh, B=b.mesh; let best={d:1/0,dir:null}; const hit=(d,t)=>cross2(A,B,[d[0]*t,d[1]*t,d[2]*t]).length>0;
  const lim=dirs.map(d=>{ const k=d.findIndex(v=>v!==0); return {d,max:d[k]>0?b.hi[k]-a.lo[k]:a.hi[k]-b.lo[k]}; }).sort((p,q)=>p.max-q.max); for(const d of DIRS){ const k=d.findIndex(v=>v!==0), m=d[k]>0?b.hi[k]-a.lo[k]:a.hi[k]-b.lo[k]; if(m<=eps) return {d:Math.max(0,m),dir:d}; } if(!lim.length) return {d:Math.max(0,lim[0].max),dir:lim[0].d}; // only on each other's face
  for(const {d,max} of lim){ let lo=0, hi=null; for(let t=eps;t<Math.min(max,best.d);t*=2){ if(!hit(d,t)){ hi=t; break; } lo=t; } if(hi===null){ if(max>=best.d) continue; hi=max; }
    for(let k=0;k<4&&hi>eps;k++){ const t=(lo+hi)/2; if(hit(d,t)) lo=t; else hi=t; } if(hi<best.d) best={d:hi,dir:d}; if(best.d<=eps) break; }
  return best; }


// ========== classes: what may cross what ==========
const LIVING=word('humanoid figure quadruped bird fish crowd person man woman hero player enemy npc soldier animal dog wolf horse cat deer bust head portrait hair drake dragon creature arm hand');
const BODY=word('head hair face eye beard bust body arm hand helmet hat hood cape cloak wing horn tail torso leg boot glove armor mask');
const STRUCT=word('house building variants wall fence bridge dock roof tower cabin castle gate arch sill shelf cornice radiator pillar column barrier rail truss stairs ramp scaffold window door frame ceiling skirt beam cable pipe panel tent ruin container shelf');
const name0=o=>split(o.kind==='push'||o.kind==='prim'?(o.word||'').replace(/\b(arm|hand)s?\b/g,''):o.base); // the arm of a sign, the hand of a clock
// held by the player: starts right at the camera and hangs from the bottom of the picture
const P_fp=(V,o)=>{ const c=V.cam.pos; let d=0; for(let k=0;k<3;k++) d+=Math.max(o.lo[k]-c[k],0,c[k]-o.hi[k])**2; return o.kind!=='push'&&Math.sqrt(d)<0.5&&Math.max(...o.size)<2; };
function classes(S,O,V){ const foot=o=>o.size[0]*o.size[2], cam=V?V.cam.pos[1]:1/0; let big=0; for(const o of O) big=Math.max(big,foot(o)); const fam={};
  for(const o of O) (fam[o.base]||(fam[o.base]=[])).push(o);
  for(const k in fam){ const l=fam[k], lo=[0,1,2].map(c=>Math.min(...l.slice(0,4000).map(o=>o.lo[c]))), hi=[0,1,2].map(c=>Math.max(...l.slice(0,4000).map(o=>o.hi[c]))), f=(hi[0]-lo[0])*(hi[2]-lo[2]), h=hi[1]-lo[1]; let sum=0; for(const o of l) sum+=foot(o);
    const flat=h<Math.sqrt(f)*0.12&&sum>f*0.5&&(f>big*0.02||(l[0].raw==='paintSurf'&&f>9))&&f>1; for(const o of l) o.fam=l.length, o.slab=flat&&(l[0].kind==='push'||l[0].kind==='prim'||l[0].kind==='group'); }
  for(const o of O){ const n=name0(o), f=foot(o), named=o.kind==='part'||o.kind==='model', fl=S.batches[S.order[o.refs[0]]].opts.noShadow;
    o.held=o.opts.fly||/^fp[A-Z]/.test(o.raw||'')||(V&&P_fp(V,o)); o.cls=o.water||(o.glass&&f>=big*0.25)?'ground':o.glass||fl?'card':f>=big*0.25&&o.size[1]<Math.sqrt(f)*0.6&&o.lo[1]<cam?'ground':GROUND.test(n)&&o.size[1]<Math.sqrt(f)*0.6?'ground':o.slab&&o.lo[1]<cam?'ground':PLANT.test(n)?'plant':LIVING.test(n)?'living':STRUCT.test(n)?'structure':named?'thing':'piece';
    o.fly=!!o.held||fl||(!o.opts.hang&&FLIERS.test(n))||(o.e>0.5&&!named); } }
// an open surface (cloth, card): its border edges are more than a few
function isSheet(o){ if(o.sheet!==undefined) return o.sheet; if(o.n>60000||!(o.raw==='paintSurf'||o.raw==='surf'||o.kind==='part')) return o.sheet=false; const p=o.mesh.p, q=Math.max(...o.size)*1e-5+1e-7, E=new Map(), key=k=>Math.round(p[k]/q)+','+Math.round(p[k+1]/q)+','+Math.round(p[k+2]/q);
  for(let t=0;t<o.n;t++){ const v=[key(t*9),key(t*9+3),key(t*9+6)]; for(let k=0;k<3;k++){ const a=v[k],b=v[(k+1)%3]; if(a===b) continue; const e=a<b?a+'|'+b:b+'|'+a; E.set(e,(E.get(e)||0)+1); } }
  let n=0; for(const c of E.values()) if(c===1) n++; return o.sheet=n>Math.sqrt(o.n)*1.2; }

// ========== the checks ==========
const r3=v=>+(Math.abs(v)>=100?v.toFixed(0):Math.abs(v)>=1?v.toFixed(2):v.toFixed(3)), cm=v=>v<0.01?r3(v*1000)+' mm':v<1?+(v*100).toFixed(1)+' cm':r3(v)+' m', vec=d=>'['+d.map(r3).join(', ')+']';
const tell=o=>o.name+(o.code&&!o.word?` \`${o.code}\``:'');
// the touch list of a or of b allows the other one
// what to write to allow a crossing: the name printed in the line, on the thing that is an S.part
const nameOf=o=>o.word||(o.kind==='part'||o.kind==='model'?o.raw:'')||o.base;
const letTouch=(a,b)=>{ const [x,y]=a.kind==='part'||b.kind!=='part'?[a,b]:[b,a], t=`{touch:['${nameOf(y)}']}`; return x.kind==='part'?(x===a?t:`${t} on ${x.name}`):`S.part('${nameOf(x).split('@')[0]}', fn, ${t})`; };
const meant=(a,b,allow)=>{ const ok=(o,q)=>(o.opts.touch||[]).some(t=>t===q.raw||t===q.name||t===q.base||t===q.word||t==='*'); return ok(a,b)||ok(b,a)||(allow||[]).some(([x,y])=>(x===a.base&&y===b.base)||(x===b.base&&y===a.base)); };
const epsOf=(V,o)=>{ const m=V?V.m(o.mid):0; return Math.max(0.003,Math.min(o.size[1]*0.01,0.05),Math.min(m*2.5,Math.max(...o.size)*0.05)); };
// pixels (picture 1920 wide) that a length d at p covers
const span=(V,p,d)=>V?d/V.m(p):1/0;

// how deep the corners of one are in the other (0: none is inside)
function deep(a,b){ let best=0; for(const [x,y] of [[a,b],[b,a]]){ const p=x.mesh.p, n=p.length/3, I=[]; for(let k=0,q=0;k<n;k++,q+=3) if(p[q]>y.lo[0]&&p[q]<y.hi[0]&&p[q+1]>y.lo[1]&&p[q+1]<y.hi[1]&&p[q+2]>y.lo[2]&&p[q+2]<y.hi[2]) I.push(q);
    const step=Math.max(1,I.length/160); for(let k=0;k<I.length;k+=step){ const q=I[k|0], c=[p[q],p[q+1],p[q+2]]; if(!within(y,c)) continue; let d=1/0; for(const v of DIRS) d=ray(y.mesh,c,v.map(t=>t||1e-7),d); if(d<1/0&&d>best) best=d; } } return best; }
function checkOverlap(C){ const {O,V,B,all}=C, out=[]; for(const [i,j] of C.seenFirst){ if(C.late()){ C.left.add('overlap'); break; } const a=O[i], b=O[j]; if(a.base===b.base&&a.kind!=='part'&&a.kind!=='model') continue; if(a.cls==='card'||b.cls==='card'||meant(a,b,C.allow)) continue;
    if(!all&&((B.seen(i)<4||B.seen(j)<4)||a.cls==='ground'||b.cls==='ground'||!B.seen(i)||!B.seen(j))) continue; const k=[a.cls,b.cls], has=c=>k.includes(c), sheet=()=>isSheet(a)||isSheet(b);
    const loose=o=>o.kind==='push'||o.kind==='prim', one=a.at&&b.at&&a.at.line===b.at.line&&loose(a)&&loose(b), body=o=>o.cls==='living'||BODY.test(split(o.base)), solid=c=>c==='thing'||c==='living';
    let level=one||(body(a)&&body(b)&&(BODY.test(split(a.base))||BODY.test(split(b.base))))?'info':has('plant')?(k.some(solid)?'warning':'info'):k.every(c=>c==='piece'||c==='structure')?'info':has('piece')?'warning':'error';
    if(level==='info'&&!one&&!has('plant')&&has('piece')&&sheet()) level='error'; if(!B.seen(i)||!B.seen(j)) level='info'; if(level==='info'&&!all) continue;
    const c=cross2(a.mesh,b.mesh,[0,0,0],48); if(!c.length) continue; const eps=Math.max(0.0015,Math.min(...a.size,...b.size)*0.015), vis=c.filter(p=>B.sees(p,0.01)); if(!vis.length){ if(!all) continue; level='info'; }
    const [s,t]=foot(a)*a.size[1]<=foot(b)*b.size[1]?[a,b]:[b,a], w=apart(s,t,eps,DIRS.slice(0,5)); if(w.d<=eps*1.01) continue; const move=w.d, dp=isSheet(a)||isSheet(b)?0:deep(s,t); if(dp>0&&has('plant')) w.d=Math.min(w.d,Math.max(dp,eps)); const p=vis[vis.length>>1]||c[0], px=span(V,p,w.d); const part=w.d/Math.max(1e-6,Math.min(...s.size)); if(px<5||(px<12&&part<0.1)||(has('plant')&&part<0.25)) level='info'; else if(px<10&&level==='error') level='warning';
    if(level==='warning'&&w.d<Math.min(0.03,Math.min(...s.size)*0.25)) level='info'; if(a.cls==='ground'||b.cls==='ground') level='info';
    out.push({level,code:'overlap',a:s,b:t,p,px,num:w.d,what:`goes ${cm(w.d)} into ${tell(t)}`,fix:`move ${s.name} by ${vec(w.dir.map(v=>v*move*1.02))}, or ${letTouch(s,t)} if it is meant`}); }
  return out; }
const foot=o=>Math.max(o.size[0],1e-3)*Math.max(o.size[2],1e-3);

// low points of an object: its lowest vertices, one per cell of the footprint
function lows(o,tol,cell){ const p=o.mesh.p, y=o.lo[1]+tol, G=new Map(); for(let i=0;i<p.length;i+=3) if(p[i+1]<=y){ const k=Math.round(p[i]/cell)+','+Math.round(p[i+2]/cell), q=G.get(k); if(!q||p[i+1]<q[1]) G.set(k,[p[i],p[i+1],p[i+2]]); } return [...G.values()]; }
// first surface under a point among the objects not in skip: {h, on}
function under(C,p,skip){ let h=1/0, on=null; for(let k=0;k<C.O.length;k++){ const q=C.O[k]; if(skip.has(k)||q.cls==='card'||q.lo[0]>p[0]||q.hi[0]<p[0]||q.lo[2]>p[2]||q.hi[2]<p[2]||q.lo[1]>p[1]) continue; const d=ray(q.mesh,p,[1e-7,-1,1e-7],h); if(d<h){ h=d; on=q; } } return {h,on}; }
// a thing on a wall that does not reach it: the wall next to its back, closer than its size and 40 cm
function side(C,o,skip){ let best=Math.min(0.4,Math.max(...o.size)), q=null, D=null; for(let k=0;k<C.O.length;k++){ const w=C.O[k]; if(skip.has(k)||w.cls==='card'||w.cls==='plant'||w.size[1]<o.size[1]||Math.max(w.size[0],w.size[2])<Math.max(o.size[0],o.size[2])) continue;
    for(const d of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]]){ const c=o.mid.map((v,i)=>v+d[i]*o.size[i]/2+1e-5), h=ray(w.mesh,c,d.map(v=>v||1e-7),best); if(h<best){ best=h; q=w; D=d; } } } return q&&`move ${o.name} by ${vec(D.map(v=>v*best))} to touch ${q.name}, or {hang:true} if it is meant`; }
function checkFlying(C){ const {O,V,B,P}=C, out=[], up=O.map((o,i)=>i), root=i=>{ while(up[i]!==i) i=up[i]=up[up[i]]; return i; }; let g=-1;
  O.forEach((o,i)=>{ if(o.cls==='ground'){ if(g<0) g=i; else up[root(i)]=root(g); } }); if(g<0) return out;
  O.forEach((o,i)=>{ if(o.cls==='plant'&&!B.seen(i)) up[root(i)]=root(g); });
  // quick way: the lowest point is on or in the ground
  const gr=O.map((o,i)=>i).filter(i=>O[i].cls==='ground'); O.forEach((o,i)=>{ if(root(i)===root(g)) return; const e=epsOf(V,o), c=[o.low[0],o.lo[1]+e,o.low[1]];
    for(const q of gr){ const b=O[q]; if(b.lo[0]>c[0]||b.hi[0]<c[0]||b.lo[2]>c[2]||b.hi[2]<c[2]) continue; if(ray(b.mesh,c,[1e-7,-1,1e-7],e*2)<e*2||ray(b.mesh,c,[1e-7,1,1e-7],o.size[1])<o.size[1]||(b.water&&c[1]-b.hi[1]<0.5)){ up[root(i)]=root(g); break; } } });
  for(const [i,j] of P){ if(C.late()){ C.left.add('flying'); return []; } const a=root(i), b=root(j); // two plants: their boxes are enough
    if(a!==b&&((O[i].cls==='plant'&&O[j].cls==='plant')||near(O[i].mesh,O[j].mesh,Math.max(epsOf(V,O[i]),epsOf(V,O[j]))))) up[a]=b; }
  const lost=[], G={}, r=root(g); O.forEach((o,i)=>{ const k=root(i); if(k!==r) (G[k]||(G[k]=[])).push(i); }); C.held=i=>root(i)===r;
  for(const l of Object.values(G)){ if(l.some(i=>O[i].cls==='card')||l.every(i=>O[i].fly)) continue; const seen=l.reduce((s,i)=>s+B.seen(i),0); let k=l[0]; for(const i of l) if(O[i].lo[1]<O[k].lo[1]) k=i; const o=O[k]; if(o.fly||(seen<20&&!C.all)) continue; const skip=new Set(l);
    let h=1/0, on=null; const L=lows(o,o.size[1]*2+1,Math.max(o.size[0],o.size[2],0.01)/7); for(const p of L){ const u=under(C,[p[0],p[1]+1e-4,p[2]],skip); if(u.h<h){ h=u.h; on=u.on; } } if(on&&o.lo[1]>on.hi[1]) h=Math.min(h,o.lo[1]-on.hi[1]);
    let roof=1/0, top=null; for(const [x,z] of [[0,0],[-0.3,-0.3],[0.3,0.3]]) for(let q=0;q<O.length;q++){ const c=O[q]; if(skip.has(q)||c.cls==='card'||c.hi[1]<o.hi[1]) continue; const d=ray(c.mesh,[o.mid[0]+x*o.size[0],o.hi[1]-1e-4,o.mid[2]+z*o.size[2]],[1e-7,1,1e-7],roof); if(d<roof){ roof=d; top=c; } }
    const gap=Math.min(h,roof), px=gap===1/0?99:Math.min(99,span(V,[o.mid[0],o.lo[1],o.mid[2]],gap)); if(roof<h*0.25){ out.push({level:seen<20||px<5?'info':'warning',code:'flying',a:o,p:[o.mid[0],o.hi[1],o.mid[2]],px,num:roof,seen,what:`hangs ${cm(roof)} below ${tell(top)} without touching it`,fix:`raise ${o.name} by ${r3(roof)}`}); continue; }
    if(o.opts.hang){ if(roof<1/0&&seen>=20&&px>=0&&span(V,[o.mid[0],o.hi[1],o.mid[2]],roof)>=8) out.push({level:'warning',code:'flying',a:o,p:[o.mid[0],o.hi[1],o.mid[2]],px:Math.min(99,span(V,[o.mid[0],o.hi[1],o.mid[2]],roof)),num:roof,seen,what:`hangs ${cm(roof)} below ${tell(top)} without touching it`,fix:`raise ${o.name} by ${r3(roof)}, or draw what holds it`}); continue; }
    const none=h===1/0; if(none) lost.push(out.length); const [X,Y]=V?V.px([o.mid[0],o.lo[1],o.mid[2]]):[0,0], out0=V&&(X<0||Y<0||X>1920||Y>V.H); const level=seen<20||px<4||(out0&&!none)?'info':o.cls==='plant'&&px<12||px<8?'warning':'error', more=l.length>1?` (and ${l.length-1} on it)`:'';
    out.push({level,code:'flying',a:o,p:[o.mid[0],o.lo[1],o.mid[2]],px,num:h,seen,what:h===1/0?`flies${more}: nothing under it, bottom at y ${r3(o.lo[1])}`:`flies ${cm(h)} over ${tell(on)}${more}`,fix:side(C,o,skip)||(h===1/0?`put something under it, or {fly:true} if it is meant`:`lower ${o.name} by ${r3(h)}, or {${h>0.3?'hang':'fly'}:true} if it is meant`)}); }
  // many things with nothing under them: the ground of this scene is not under them on purpose (space, a cut ground)
  if(lost.length>5&&lost.length>O.length*0.1) for(const i of lost) out[i].level='info'; return out; }
// feet, wheels, table legs: at least 3 small contact zones at the same height of the object: all must touch what is under them
function checkFeet(C){ const {O,V,B}=C, out=[]; O.forEach((o,i)=>{ if(C.late()){ C.left.add('feet'); return; } if(!(o.cls==='thing'||o.cls==='piece')||o.fly||o.n<24||o.n>200000||B.seen(i)<20||!C.held||!C.held(i)||!o.node||o.kind==='prim') return; const M=invert4(o.node.M), p=o.mesh.p, n=p.length/3; let y0=1/0, y1=-1/0; const Y=new Float32Array(n);
    for(let k=0,q=0;k<n;k++,q+=3){ const y=Y[k]=M[1]*p[q]+M[5]*p[q+1]+M[9]*p[q+2]+M[13]; if(y<y0)y0=y; if(y>y1)y1=y; } const tol=Math.max((y1-y0)*0.02,1e-4), W=Math.max(o.size[0],o.size[2]), R=W*0.14, F=[];
    for(let k=0,q=0;k<n;k++,q+=3) if(Y[k]<y0+tol){ const x=p[q], y=p[q+1], z=p[q+2]; let f=F.find(f=>Math.hypot(f.x-x,f.z-z)<R); if(!f){ if(F.length>8) return; F.push(f={x,z,p:[x,y,z],n:0,X0:x,X1:x,Z0:z,Z1:z}); } f.n++; if(y<f.p[1]) f.p=[x,y,z]; f.X0=Math.min(f.X0,x); f.X1=Math.max(f.X1,x); f.Z0=Math.min(f.Z0,z); f.Z1=Math.max(f.Z1,z); }
    if(F.length<3||F.length>8) return; const skip=new Set([i]), e=epsOf(V,o);
    if(F.length<8&&F.every(f=>f.X1-f.X0<R&&f.Z1-f.Z0<R)){ const X=[o.lo[0],o.hi[0]], cx=(X[0]+X[1])/2, cz=(o.lo[2]+o.hi[2])/2, G=[]; for(const f of F) for(const [mx,mz] of [[-1,1],[1,-1]]){ const x=cx+mx*((f.X0+f.X1)/2-cx), z=cz+mz*((f.Z0+f.Z1)/2-cz); if(![...F,...G].some(g=>Math.hypot(g.x-x,g.z-z)<R)) G.push({x,z,y:1/0,p:null}); }
      if(G.length===1&&F.length===3) for(const g of G){ for(let k=0;k<p.length;k+=3) if(Math.hypot(p[k]-g.x,p[k+2]-g.z)<R*0.5&&p[k+1]<g.y){ g.y=p[k+1]; g.p=[p[k],p[k+1],p[k+2]]; } const h=g.y-o.lo[1], W=g.p&&span(V,g.p,h);
        if(g.p&&h<o.size[1]*0.4&&h>e&&W>=3) out.push({level:'warning',code:'feet',a:o,p:g.p,px:W,num:h,what:`one of its 4 feet ends ${cm(h)} above the others at ${vec(g.p)}`,fix:`make this leg ${r3(h)} longer`}); } } for(const f of F){ const c=[(f.X0+f.X1)/2,f.p[1],(f.Z0+f.Z1)/2], lift=Math.max(o.size[1]*0.1,0.05), u=under(C,[c[0],c[1]+lift,c[2]],skip); f.h=u.h-lift; f.on=u.on; }
    const off=F.filter(f=>f.h>Math.max(e,(y1-y0)*0.01)&&span(V,f.p,Math.min(f.h,1))>=3); if(!off.length||off.length===F.length) return; const w=off.reduce((a,b)=>b.h>a.h?b:a); const px=w.h===1/0?99:span(V,w.p,w.h);
    out.push({level:'warning',code:'feet',a:o,p:w.p,px,num:w.h,what:`${off.length} of its ${F.length} feet do not touch: ${w.h===1/0?'nothing under':cm(w.h)+' over '+tell(w.on)} at ${vec(w.p)}`,fix:`tilt it with the ground, lower it, or put it on flat ground`}); }); return out; }
function checkSunk(C){ const {O,V,B}=C, out=[], G=O.filter(o=>o.cls==='ground'&&!o.water); if(!G.length) return out; O.forEach((o,i)=>{ if(!(o.cls==='thing'||o.cls==='living')||o.fly||B.seen(i)<8||o.opts.touch) return; let d=1/0, on=null; const x=o.size[0]*0.3, z=o.size[2]*0.3;
    for(const [a,b] of [[0,0],[-x,-z],[x,-z],[x,z],[-x,z]]){ let top=-1/0, q=null; for(const g of G){ const p=[o.mid[0]+a,o.hi[1],o.mid[2]+b]; if(g.lo[0]>p[0]||g.hi[0]<p[0]||g.lo[2]>p[2]||g.hi[2]<p[2]) continue; const h=ray(g.mesh,p,[1e-7,-1,1e-7]); if(h<1/0&&p[1]-h>top){ top=p[1]-h; q=g; } } if(top-o.lo[1]<d){ d=top-o.lo[1]; on=q; } }
    const post=o.size[1]>Math.max(o.size[0],o.size[2])*3; if(!(d>o.size[1]*(post?0.4:0.08)&&d<1e9)) return; const px=span(V,[o.mid[0],o.lo[1]+d,o.mid[2]],d); if(px<4) return; out.push({level:d>o.size[1]*0.3?'error':'warning',code:'sunk',a:o,p:[o.mid[0],o.lo[1]+d,o.mid[2]],px,num:d,what:`is ${cm(d)} (${Math.round(d/o.size[1]*100)} %) under the surface of ${tell(on)}`,fix:`raise ${o.name} by ${r3(d)}`}); }); return out; }
// what the code of the scene did wrong without stopping: lost points, empty objects, zero scale, normals against their faces
function checkCode(C){ const out=[], {O,S}=C, by=new Map(O.map(o=>[o.key,o])); for(const n of nodes){ if(n.kind==='root') continue; const at=n.err&&(n.faults||n.bad)?sceneName(n.err,C.src):null, a=by.get(n.id)||{name:(n.name||'object')+(at?'@'+at.line:''),base:'',opts:{},mid:null};
    if(n.bad) out.push({level:'error',code:n.bad==='zero'?'zero scale':'NaN',a,num:0,what:n.bad==='zero'?'has a scale of 0 on an axis: flat or gone':'has a NaN in its position, rotation or scale',fix:'check the numbers given to S.at / S.push'});
    else if(n.faults) out.push({level:'error',code:'NaN',a,num:n.faults,what:`${n.faults} faces lost: a point is NaN or infinite`,fix:'check the divisions, roots and missing arguments of what it draws'});
    else if(n.kind==='part'&&!by.has(n.id)&&!nodes.some(k=>k.up===n)&&!(n.own>0)) out.push({level:'warning',code:'empty',a,num:0,what:'draws nothing',fix:'check its loop counts, or remove it'}); }
  O.forEach((o,i)=>{ if(C.B.seen(i)<12) return; let bad=0, n=0; for(let r=0;r<o.refs.length;r+=2*Math.max(1,(o.n/400)|0)){ const B=S.batches[S.order[o.refs[r]]], t=o.refs[r+1], [a,b,c]=[0,1,2].map(j=>B.i[t+j]*VF), v=B.v; const e=[0,1,2].map(k=>v[b+k]-v[a+k]), f=[0,1,2].map(k=>v[c+k]-v[a+k]), N=cross(e,f); let d=0; for(let k=0;k<3;k++) d+=N[k]*(v[a+3+k]+v[b+3+k]+v[c+3+k]); if(d===0) continue; n++; if(d<0) bad++; }
    if(n>8&&bad>n*0.6) out.push({level:'warning',code:'normals',a:o,num:bad/n,what:`${Math.round(bad/n*100)} % of its normals point inside: it is lit from the wrong side`,fix:'a negative scale (mirror) on S.inst, or {flip:true} on the surface'}); });
  return out; }

// ========== pieces of one model that touch nothing of it (a head over its neck) ==========
// the triangles of o joined by shared points: a list of meshes
function pieces(o){ const p=o.mesh.p, n=p.length/9, q=Math.max(...o.size)*1e-4+1e-7, up=new Int32Array(n).map((v,i)=>i), root=i=>{ while(up[i]!==i) i=up[i]=up[up[i]]; return i; }, at=new Map();
  for(let i=0,k=0;i<n;i++) for(let j=0;j<3;j++,k+=3){ const key=Math.round((p[k]-o.lo[0])/q)+Math.round((p[k+1]-o.lo[1])/q)*131072+Math.round((p[k+2]-o.lo[2])/q)*17179869184, w=at.get(key); if(w===undefined) at.set(key,i); else{ const a=root(w), b=root(i); if(a!==b) up[a]=b; } }
  const L=new Map(); for(let i=0;i<n;i++){ const r=root(i); let l=L.get(r); if(!l) L.set(r,l=[]); l.push(i); }
  return [...L.values()].map(l=>{ const a=new Float32Array(l.length*9), lo=[1/0,1/0,1/0], hi=[-1/0,-1/0,-1/0]; l.forEach((i,k)=>{ for(let c=0;c<9;c++){ const v=p[i*9+c], x=c%3; a[k*9+c]=v; if(v<lo[x]) lo[x]=v; if(v>hi[x]) hi[x]=v; } }); return {mesh:new Mesh(a),lo,hi,n:a.length/9,refs:l}; }); }
const apartBox=(a,b)=>Math.hypot(...[0,1,2].map(k=>Math.max(a.lo[k]-b.hi[k],b.lo[k]-a.hi[k],0)));
function checkLoose(C){ const {O,V,B}=C, out=[], by=new Map(); if(!V) return out;
  O.forEach((o,i)=>{ if(!(o.kind==='model'||o.kind==='part')||o.cls==='plant'||o.cls==='card'||o.cls==='ground'||o.fly||o.opts.hang||o.opts.loose||o.solid<o.n*0.5||o.n<24||o.n>40000||B.seen(i)<4) return; const k=(o.raw||o.base)+' '+o.n, l=by.get(k); if(!l) by.set(k,[i]); else l.push(i); });
  for(const l of by.values()){ if(C.late()){ C.left.add('loose'); break; } const i=l.reduce((a,b)=>B.seen(b)>B.seen(a)?b:a), o=O[i], T=pieces(o); if(T.length<2||T.length>600) continue; const e=Math.max(0.002,Math.max(...o.size)*0.004), up=T.map((t,k)=>k), root=k=>{ while(up[k]!==k) k=up[k]=up[up[k]]; return k; }, big=T.map((t,k)=>k).sort((a,b)=>T[b].n-T[a].n);
    for(let a=0;a<big.length;a++) for(let b=a+1;b<big.length;b++){ const x=big[a], y=big[b], p=T[x], q=T[y]; if(root(x)===root(y)||apartBox(p,q)>e) continue; if(near(p.mesh,q.mesh,e)||within(q,p.mesh.p.slice(0,3))||within(p,q.mesh.p.slice(0,3))) up[root(x)]=root(y); }
    const G=new Map(); T.forEach((t,k)=>{ const r=root(k), g=G.get(r)||{T:[],lo:[1/0,1/0,1/0],hi:[-1/0,-1/0,-1/0],n:0}; g.T.push(t); g.n+=t.n; for(let c=0;c<3;c++){ g.lo[c]=Math.min(g.lo[c],t.lo[c]); g.hi[c]=Math.max(g.hi[c],t.hi[c]); } G.set(r,g); }); if(G.size<2) continue;
    // a group is held when it stands on the ground or touches another object; with none held, the largest one holds the others
    const g=[...G.values()], vol=q=>[0,1,2].reduce((v,c)=>v*(q.hi[c]-q.lo[c]+e),1), box=q=>q.T.map(t=>t.mesh), ea=epsOf(V,o), held=q=>O.some((b,k)=>k!==i&&b.cls!=='card'&&apartBox(q,b)<=ea&&box(q).some(m=>near(m,b.mesh,ea)||(b.cls==='ground'&&within(b,m.p.slice(0,3)))));
    const main=g.reduce((a,b)=>vol(b)>vol(a)?b:a), bad=g.filter(q=>q!==main&&!held(q)); if(!bad.length) continue;
    const rest=g.filter(q=>!bad.includes(q)), gapOf=q=>{ let lo=0, hi=Math.max(...o.size); for(let k=0;k<9;k++){ const m=(lo+hi)/2; if(rest.some(r=>apartBox(q,r)<=m&&r.T.some(a=>apartBox(q,a)<=m&&q.T.some(b=>apartBox(a,b)<=m&&near(a.mesh,b.mesh,m))))) hi=m; else lo=m; } return hi; };
    const F=bad.slice(0,40).map(q=>({q,d:gapOf(q)})).sort((a,b)=>vol(b.q)-vol(a.q)), {q,d}=F[0], M=o.node?invert4(o.node.M):[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
    // in the coordinates of the model: the numbers its code uses
    const tight=l=>{ const lo=[1/0,1/0,1/0], hi=[-1/0,-1/0,-1/0]; for(const t of l){ const c=t.mesh.p; for(let k=0;k<c.length;k+=3) for(let x=0;x<3;x++){ const v=M[x]*c[k]+M[4+x]*c[k+1]+M[8+x]*c[k+2]+M[12+x]; if(v<lo[x]) lo[x]=v; if(v>hi[x]) hi[x]=v; } } return {lo,hi}; }, {lo,hi}=tight(q.T), R=rest.flatMap(r=>r.T).map(t=>tight([t])), one=Math.cbrt(Math.abs(M[0]*(M[5]*M[10]-M[6]*M[9])-M[4]*(M[1]*M[10]-M[2]*M[9])+M[8]*(M[1]*M[6]-M[2]*M[5])))||1;
    const p=q.lo.map((v,k)=>(v+q.hi[k])/2), px=span(V,p,d), near0=R.reduce((a,b)=>apartBox({lo,hi},b)<apartBox({lo,hi},a)?b:a), ax=[0,1,2].reduce((a,k)=>{ const w=Math.max(lo[k]-near0.hi[k],near0.lo[k]-hi[k]); return w>a[1]?[k,w]:a; },[1,-1/0])[0], up1=lo[ax]>=(near0.lo[ax]+near0.hi[ax])/2, g1=d*one;
    const small=vol(q)<vol(main)*1e-4||d<Math.max(...o.size)*0.01||!q.T.some(t=>B.sees(p,Math.max(...o.size))); out.push({level:small||px<1?'info':px<4?'warning':'error',code:'loose',a:o,p,px,num:d,what:`has a piece of ${vec(hi.map((v,k)=>v-lo[k]))} at ${vec(lo)} to ${vec(hi)} in ${o.kind==='model'?o.raw+'()':'it'} that touches nothing: ${cm(g1)} from the rest${F.length>1?` (${F.length} loose pieces)`:''}`,fix:`${ax===1?(up1?'lower':'raise'):'move'} this piece by ${r3(ax===1?g1:up1?-g1:g1)}${ax===1?'':' along '+'xyz'[ax]}, or {loose:true} if it is meant`}); }
  return out; }

// ========== flicker: two surfaces of two objects in the same plane, both seen ==========
function clipArea(A,B){ let P=A; const sg=(B[1][0]-B[0][0])*(B[2][1]-B[0][1])-(B[2][0]-B[0][0])*(B[1][1]-B[0][1])>0?1:-1; for(let i=0;i<3&&P.length;i++){ const a=B[i], b=B[(i+1)%3], side=p=>sg*((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])), R=[];
    for(let k=0;k<P.length;k++){ const p=P[k], q=P[(k+1)%P.length], u=side(p), v=side(q); if(u>=0) R.push(p); if((u>=0)!==(v>=0)){ const t=u/(u-v); R.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]); } } P=R; }
  let s=0, x=0, y=0; for(let k=0;k<P.length;k++){ const p=P[k], q=P[(k+1)%P.length]; s+=p[0]*q[1]-q[0]*p[1]; x+=p[0]; y+=p[1]; } return {area:Math.abs(s)/2,c:[x/P.length,y/P.length]}; }
// unit normal of each triangle of a mesh, made once (0 0 0: no area)
function normals(M){ if(M.N) return M.N; const p=M.p, n=p.length/9, N=M.N=new Float32Array(n*3); for(let i=0,q=0,k=0;i<n;i++,q+=9,k+=3){ const ax=p[q+3]-p[q],ay=p[q+4]-p[q+1],az=p[q+5]-p[q+2],bx=p[q+6]-p[q],by=p[q+7]-p[q+1],bz=p[q+8]-p[q+2], x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,l=Math.sqrt(x*x+y*y+z*z); if(l>1e-12){ N[k]=x/l; N[k+1]=y/l; N[k+2]=z/l; } } return N; }
function coplanar(C,a,b){ const {V,B}=C, A=a.mesh.tree(), D=b.mesh.tree(), x=A.t, y=D.t, st=[0,0], NA=normals(A), ND=normals(D), q=D.p, L=a.lo.map((v,k)=>Math.max(v,b.lo[k])-0.004), H=a.hi.map((v,k)=>Math.min(v,b.hi[k])+0.004), out=(X,I)=>X[I]>H[0]||X[I+3]<L[0]||X[I+1]>H[1]||X[I+4]<L[1]||X[I+2]>H[2]||X[I+5]<L[2]; let px=0, at=null, work=0;
  const tolAt=p=>V.cam.ortho?(V.far-V.near)/2**23:Math.min(0.03,Math.max(1e-5,V.px(p)[2]**2/(V.near*2**23)));
  while(st.length&&px<4000&&work<3e5){ const j=st.pop(), i=st.pop(), I=i*6, J=j*6, X=x.box, Y=y.box, e=0.004; if(out(X,I)||out(Y,J)||X[I]>Y[J+3]+e||X[I+3]<Y[J]-e||X[I+1]>Y[J+4]+e||X[I+4]<Y[J+1]-e||X[I+2]>Y[J+5]+e||X[I+5]<Y[J+2]-e) continue;
    const ka=x.kid[i*2], kb=y.kid[j*2]; if(ka<0&&kb<0){ for(let s=-ka-1;s<x.kid[i*2+1];s++){ const n0=NA[s*3], n1=NA[s*3+1], n2=NA[s*3+2]; if(!n0&&!n1&&!n2) continue; const x0=A.p[s*9], y0=A.p[s*9+1], z0=A.p[s*9+2]; let P=null, n=null; const l=1;
        for(let t=-kb-1;t<y.kid[j*2+1];t++){ work++; const o=t*9; if(Math.abs(ND[t*3]*n0+ND[t*3+1]*n1+ND[t*3+2]*n2)<0.999) continue;
          const d0=(q[o]-x0)*n0+(q[o+1]-y0)*n1+(q[o+2]-z0)*n2, d1=(q[o+3]-x0)*n0+(q[o+4]-y0)*n1+(q[o+5]-z0)*n2, d2=(q[o+6]-x0)*n0+(q[o+7]-y0)*n1+(q[o+8]-z0)*n2; if(Math.abs(d0)>0.03||Math.abs(d1)>0.03||Math.abs(d2)>0.03) continue;
          if(!P){ P=[0,3,6].map(k=>[A.p[s*9+k],A.p[s*9+k+1],A.p[s*9+k+2]]); n=[n0,n1,n2]; } const d=[d0,d1,d2], Q=[0,3,6].map(k=>[q[o+k],q[o+k+1],q[o+k+2]]);
          const ax=Math.abs(n[0])>Math.abs(n[1])&&Math.abs(n[0])>Math.abs(n[2])?0:Math.abs(n[1])>Math.abs(n[2])?1:2, u=(ax+1)%3, v=(ax+2)%3, r=clipArea(P.map(p=>[p[u],p[v]]),Q.map(p=>[p[u],p[v]])); if(!(r.area>1e-10)) continue;
          const c=[0,0,0]; c[u]=r.c[0]; c[v]=r.c[1]; c[ax]=P[0][ax]-(n[u]*(c[u]-P[0][u])+n[v]*(c[v]-P[0][v]))/n[ax]; const tol=tolAt(c); if(d.some(v=>Math.abs(v)>tol)||!B.sees(c,0)) continue; const e0=V.cam.ortho?sub(V.cam.pos,V.cam.target):sub(V.cam.pos,c), el=Math.hypot(...e0), e1=e0.map(k=>k/el||1e-9), o1=c.map((k,z)=>k+e1[z]*Math.max(tol*4,1e-4)); if(ray(A,o1,e1,el)<el||ray(D,o1,e1,el)<el) continue;   // the contact face of a thing put on another one: hidden by it
          const w=V.cam.ortho?1:Math.abs((V.cam.pos[0]-c[0])*n[0]+(V.cam.pos[1]-c[1])*n[1]+(V.cam.pos[2]-c[2])*n[2])/l/Math.max(1e-6,V.px(c)[2]); px+=Math.min(4000,r.area*l/Math.abs(n[ax])*w/V.m(c)**2); at=c; } } }
    else if(kb<0||(ka>=0&&A.n>=D.n)) st.push(ka,j,x.kid[i*2+1],j); else st.push(i,kb,i,y.kid[j*2+1]); }
  return {px,at}; }
function checkFlicker(C){ const {O,V,B}=C, out=[]; if(!V) return out; for(const [i,j] of C.seenFirst){ if(C.late()){ C.left.add('flicker'); break; } const a=O[i], b=O[j]; if(B.seen(i)<6||B.seen(j)<6||(a.cls==='plant'&&b.cls==='plant')||a.cls==='card'||b.cls==='card'||a.water||b.water) continue; const f=coplanar(C,a,b); if(f.px<150) continue;
    const same=[0,1,2].every(k=>Math.abs(a.sum[k]/a.n-b.sum[k]/b.n)<0.02), [s,t]=foot(a)<=foot(b)?[a,b]:[b,a]; out.push({level:same?'info':f.px>1500?'error':'warning',code:'flicker',a:s,b:t,p:f.at,px:Math.min(99,Math.sqrt(f.px)),num:f.px,what:`has a face in the same plane as ${tell(t)}: they flicker (about ${f.px>=4000?'4000+':Math.round(f.px)} px)`,fix:`move ${s.name} by ${cm(Math.max(0.004,V.m(f.at)*0.5))} out of that plane`}); } return out; }
// ========== names used only at the render: the tables of the engine, checked before ==========
function checkNames(P,out=[]){ const bad=(what,name,l)=>out.push({level:'error',code:'name',a:{name:'P'},num:0,what:nameHelp(what,name,l),fix:''}), has=n=>{ try{ return Function(`return typeof ${n}!=='undefined'?${n}:null`)(); }catch(e){ return null; } };
  const test=(what,name,l)=>{ if(typeof name==='string'&&l&&!l.includes(name)) bad(what,name,l); }, keys=(...n)=>{ const l=n.map(has).filter(Boolean); return l.length?l.flatMap(Object.keys):null; };
  test('light preset',P.preset,keys('LIGHT_PRESETS')); test('environment (P.env)',typeof P.env==='object'&&P.env?P.env.name:P.env,keys('ENVS')); if(!has('MEDIA')||Object.keys(has('MEDIA')).length){ test('look',P.look,keys('LOOKS','MEDIA')); test('medium',typeof P.medium==='object'&&P.medium?P.medium.name:P.medium,keys('MEDIA')); }
  for(const x of Array.isArray(P.post)?P.post:P.post?[P.post]:[]) if(x&&!x.glsl) test('post pass',x.fx,keys('POST_FX')); return out; }

// ========== risks of the picture, told by numbers ==========
// they need the camera and the light only; what cannot be known (looks with a medium, textures, automatic exposure) is not said
const WALLS=o=>o.cls==='structure'||o.cls==='ground', bright=c=>0.2126*c[0]+0.7152*c[1]+0.0722*c[2], unit=v=>{ const l=Math.hypot(...v)||1; return v.map(x=>x/l); };
// the subject: {at, r} given by the scene (subject, else focal), else the being or the thing at the target of the camera, else the one clearly the biggest; null: unknown, nothing is said about it
function subjectOf(C){ const {O,V,B,sc}=C, ok=q=>q&&Array.isArray(q.at)&&q.r>0, P=sc.P, s=[P.subject,sc.subject].find(ok), f=[P.focal,sc.focal].find(ok);
  if(s||f) return {at:(s||f).at,r:(s||f).r,sized:!!s,focal:f,o:null,name:'the subject'};
  const l=O.map((o,i)=>i).filter(i=>(O[i].cls==='living'||(O[i].cls==='thing'&&O[i].kind!=='push'))&&!O[i].held&&!O[i].fly&&B.seen(i)>0), size=i=>O[i].size.reduce((a,b)=>a*Math.max(b,1e-3),1), t=V.cam.target;
  let i=l.filter(i=>O[i].lo.every((v,k)=>t[k]>=v-O[i].size[k]*0.1&&t[k]<=O[i].hi[k]+O[i].size[k]*0.1)).sort((a,b)=>size(a)-size(b))[0];
  if(i===undefined){ const q=l.sort((a,b)=>B.seen(b)-B.seen(a)); if(!q.length||B.seen(q[0])<B.w*B.h*0.03||(q.length>1&&B.seen(q[0])<B.seen(q[1])*2)) return null; i=q[0]; }
  return {at:O[i].mid,r:Math.hypot(...O[i].size)/2,sized:false,focal:null,o:O[i],i,name:O[i].name}; }
// where the picture shows the world: point and depth (metres) of a pixel of B, light that its surface gets
function sampler(C,P){ const {S,V,B,O}=C, cam=V.cam, F=unit(sub(cam.target,cam.pos)), R=unit(cross(F,cam.up||[0,1,0])), U=cross(R,F), tan=Math.tan((cam.fov||40)*Math.PI/360), L=unit(P.sun);
  const depth=j=>cam.ortho?V.near+(B.z[j]+1)/2*(V.far-V.near):B.z[j];
  const point=j=>{ const x=((j%B.w)+0.5)/B.w*2-1, y=1-((j/B.w|0)+0.5)/B.h*2, d=depth(j), k=cam.ortho?cam.ortho:d*tan; return cam.pos.map((v,i)=>v+F[i]*d+R[i]*x*k*V.asp+U[i]*y*k); };
  const surf=j=>{ const b=S.batches[S.order[B.tb[j]]], v=b.v, q=[0,1,2].map(k=>b.i[B.tt[j]+k]*VF), m=k=>(v[q[0]+k]+v[q[1]+k]+v[q[2]+k])/3; return {n:unit([m(3),m(4),m(5)]),c:[m(6),m(7),m(8)],e:m(9),metal:Math.min(1,v[q[0]+14]%2),tex:v[q[0]+17]>15.5}; };
  const shaded=p=>{ const d=L.map(v=>v||1e-7), q=p.map((v,k)=>v+d[k]*0.02); return O.some(o=>{ if(o.cls==='card'||o.water) return false; let t0=0, t1=1/0; for(let k=0;k<3;k++){ const a=(o.lo[k]-q[k])/d[k], b=(o.hi[k]-q[k])/d[k]; t0=Math.max(t0,Math.min(a,b)); t1=Math.min(t1,Math.max(a,b)); } return t0<=t1&&ray(o.mesh,q,d)<1/0; }); };
  // light on a surface of normal n at p: the sun, the sky, the lamps (none of them hidden)
  const light=(p,n,lamps=true)=>{ const s=Math.max(0,n[0]*L[0]+n[1]*L[1]+n[2]*L[2]), h=n[1]*0.5+0.5, out=[0,1,2].map(k=>P.gnd[k]+(P.sky[k]-P.gnd[k])*h+P.sunCol[k]*s); if(lamps) for(const l of S.lights){ if(!Array.isArray(l.c)) return null; const e=sub(l.p,p), d=Math.hypot(...e), w=Math.max(0,1-(d/l.r)**4)**2/(1+d*d)*Math.max(0,(e[0]*n[0]+e[1]*n[1]+e[2]*n[2])/(d||1))*(l.power||1); for(let k=0;k<3;k++) out[k]+=l.c[k]*w; } return out; };
  return {depth,point,surf,shaded,light}; }
const aces=x=>Math.min(1,Math.max(0,(x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14)))**(1/2.2);
function risks(C){ const {S,O,V,B,sc}=C, finds=[], none={finds,subject:null,kind:null,medium:null}; if(!V) return none;
  const P0={focal:sc.focal,subject:sc.subject,...sc.P}, U=lightOf(P0), T=Object.create(S); T._vox=T._smooth=1; const P=P0.look&&lookOf(P0.look)?applyLook(T,U.P):U.P, G=P.grade||{}, ST=styleDefaults(P.style), ortho=!!V.cam.ortho, N=B.w*B.h, K=1920/B.w, cam=V.cam;
  const medium=P.medium?(typeof P.medium==='string'?P.medium:P.medium.name):null, scene={name:'the camera',base:'camera',opts:{}}, add=(code,a,what,fix,o={})=>finds.push({level:'warning',code,a,what,fix,px:0,num:0,...o}), X=sampler(C,P), Q=subjectOf(C);
  // ----- the camera -----
  let inside=false; O.forEach((o,i)=>{ if(o.cls==='card'||o.cls==='plant'||o.held||o.water||o.e>0.3||o.n<4||cam.pos.some((v,k)=>v<o.lo[k]||v>o.hi[k])||!within(o,cam.pos)) return; const part=B.seen(i)/N; if(part<0.85&&Math.min(...o.size)>1) return; inside=true;
    add('camera',scene,`is inside ${tell(o)}${part>=0.85?`, which fills ${Math.round(part*100)} % of the picture`:''}`,`move cam.pos out of ${vec(o.lo)} to ${vec(o.hi)}`,{level:part>=0.85?'error':'warning'}); });
  if(!inside&&!ortho){ const c=cam.pos, G0=O.map((o,i)=>i).filter(i=>O[i].cls==='ground'&&!O[i].water&&O[i].lo[0]<c[0]&&O[i].hi[0]>c[0]&&O[i].lo[2]<c[2]&&O[i].hi[2]>c[2]); for(const i of G0){ const h=ray(O[i].mesh,c,[1e-7,1,1e-7]); if(h===1/0||B.seen(i)<N*0.4||O.some(o=>o.cls!=='card'&&o.lo[1]<c[1]&&ray(o.mesh,c,[1e-7,-1,1e-7])<1/0)) continue; inside=true; add('camera',scene,`is ${cm(h)} under ${tell(O[i])}`,`raise cam.pos by ${r3(h+1.6)}`,{level:'error'}); break; } }
  if(!inside) for(const [k,at] of B.cut){ const o=O[k-1]; if(!o||WALLS(o)&&o.cls==='ground'||o.cls==='plant'||o.cls==='card'||o.held||o.water) continue; add('near',o,`is cut open by the near plane of the camera (${r3(V.near)} m) at ${at.map(Math.round)}`,V.near>0.06?`cam.near: ${r3(Math.max(0.02,V.near/4))}, or move the camera back`:`move the camera or ${o.name} away`); }
  { const F=new Map(); for(let j=0;j<N;j++) if(B.id[j]&&(ortho?B.z[j]>1:B.z[j]>V.far)) F.set(B.id[j],(F.get(B.id[j])||0)+1); for(const [k,n] of F){ const o=O[k-1]; if(!o||o.cls==='ground'||o.cls==='card'||n<40) continue; const all=n>B.seen(k-1)*0.95; add('far',o,`${all?'is not drawn: it is':'is cut: a part of it is'} farther than cam.far (${r3(V.far)} m)`,`cam.far: ${Math.ceil(Math.max(...[0,1,2,3,4,5,6,7].map(q=>Math.hypot(...[0,1,2].map(a=>(q>>a&1?o.hi[a]:o.lo[a])-cam.pos[a]))))*1.1)}`,{px:n*K}); } }
  // ----- the subject -----
  let kind=null; const L=[], ring=[], sky=[0]; if(Q){ const [x,y,w]=V.px(Q.at), R=Q.r/V.m(Q.at), here=(ortho||w>V.near)&&x>=0&&y>=0&&x<=1920&&y<=V.H, who={name:Q.name,base:Q.name,opts:{},word:Q.o?Q.o.word:'x'}, at=` at ${Math.round(x)},${Math.round(y)}`;
    const ds=V.cam.ortho?0:w, part=Math.PI*R*R/(1920*V.H);
    if(!Q.o&&!here) add('subject',who,!ortho&&w<=V.near?'is behind the camera':`is outside the picture${at}`,`cam.target: ${vec(Q.at)}, or correct subject.at`);
    else if(Q.sized&&part<0.004) add('subject',who,`is a disc of ${Math.round(R*2)} px: ${(part*100).toFixed(1)} % of the picture`,ortho?`cam.ortho: ${r3(V.cam.ortho*Math.sqrt(part/0.03))}`:`cam.fov: ${Math.max(5,Math.round((cam.fov||40)*Math.sqrt(part/0.03)))}, or come closer`);
    // the pixels of the subject, and those that something in front of it covers
    const front=new Map(); let disc=0, hid=0, out=0; const rr=Q.o?0:R/K*0.75, cx=x/K, cy=y/K; if(!Q.o&&here&&rr>=2) for(let j=Math.floor(cy-rr);j<=cy+rr;j++) for(let i=Math.floor(cx-rr);i<=cx+rr;i++){ if(Math.hypot(i+0.5-cx,j+0.5-cy)>rr) continue; disc++; if(i<0||j<0||i>=B.w||j>=B.h){ out++; continue; } const q=j*B.w+i, d=X.depth(q), s=ortho?X.depth(q)-dotF(V,sub(X.point(q),Q.at)):ds; if(!B.id[q]) continue; if(d<s-Q.r*1.4){ hid++; front.set(B.id[q],(front.get(B.id[q])||0)+1); } else if(d<s+Q.r*1.4) L.push(q); }
    if(Q.o){ for(let q=0;q<N;q++) if(B.id[q]===Q.i+1) L.push(q); const solo=idBuffer(S,O,V,B.w,Q.i); disc=solo.seen(Q.i); hid=0; for(let q=0;q<N;q++) if(solo.id[q]&&B.id[q]!==Q.i+1){ hid++; if(B.id[q]) front.set(B.id[q],(front.get(B.id[q])||0)+1); } }
    if(out>disc*0.6) add('subject',who,`is ${Math.round(out/disc*100)} % outside the picture${at}`,`cam.target: ${vec(Q.at)}`);
    const by=[...front].sort((a,b)=>b[1]-a[1])[0], lim=Q.o?0.7:0.5; if(by&&disc>20&&hid>disc*lim) add('hidden',who,`is ${Math.round(hid/disc*100)} % hidden by ${tell(O[by[0]-1])}${at}`,`move the camera or ${O[by[0]-1].name}`);
    // ----- its shadow, focus and light -----
    const sun=unit(P.sun), SB=P.shadow||{c:[0,0,0],r:40}, away=(c,r)=>{ const d=sub(Q.at,c), k=d[0]*sun[0]+d[1]*sun[1]+d[2]*sun[2]; return Math.hypot(...d.map((v,i)=>v-sun[i]*k))-r*1.42; }, lit=Math.max(...P.sunCol)>0.15&&P.shadow!==false, inNear=SB.near&&away(SB.nearC||cam.target,SB.near)<0;
    if(SB.c&&SB.r&&lit&&here&&!inNear){ if(away(SB.c,SB.r)>0) add('shadow',who,`is out of the shadow zone (centre ${vec(SB.c)}, r ${r3(SB.r)}): it casts and gets no shadow`,`P.shadow: {c:${vec(Q.at)}, r:${r3(Math.max(Q.r*4,Math.min(SB.r,40)))}}`);
      else{ const px=2*SB.r/(P.smap||4096)/V.m(Q.at); if(px>14) add('shadow',who,`has shadows in steps of ${Math.round(px)} px: the zone (r ${r3(SB.r)}) is too wide (to confirm)`,`P.shadow.near: ${r3(Q.r*3)}, P.shadow.nearC: ${vec(Q.at)}`); } }
    const D=P0.dof; if(D&&!ortho&&here&&!ST.pixel&&D.max!==0){ const max=D.max===undefined?6:D.max, blur=Math.min(...[Q,Q.focal].filter(Boolean).map(q=>Math.min(1,Math.max(0,Math.abs(V.px(q.at)[2]-(D.focus||10))-q.r)/(D.range||20))*max)); if(blur>=3) add('focus',who,`is out of focus: ${r3(ds)} m away, the focus is at ${r3(D.focus||10)} m (blur ${blur.toFixed(1)} px)`,`dof.focus: ${r3(ds)}`); }
    const n0=Q.o?name0(Q.o):'', seen=k=>O.reduce((s,o,i)=>s+(o.cls===k?B.seen(i):0),0)/N; kind=Q.o?(/\b(head|bust|portrait|face)\b/.test(n0)?'portrait':/\b(dragon|drake|creature|monster|beast|wolf|horse|bird|fish|quadruped)\b/.test(n0)?'creature':Q.o.cls==='thing'?'object':null):null; if(!Q.o||L.length<N*0.05) kind=seen('ground')+seen('plant')>0.6&&seen('plant')>0.1?'landscape':kind;
    const known=!medium&&!mirrorsOf(P,U.ENV,skyModeOf(P.bg||{mode:'space'},P.hdri||null))&&typeof (G.expo||0.92)==='number'&&!P.gi&&(G.tone||'aces')==='aces'&&!(P.post||[]).length&&!P.look; if(known&&L.length>=60){ const expo=G.expo||0.92, step=Math.max(1,L.length/200), I=[], M=[]; let odd=false;
      for(let q=0;q<L.length;q+=step){ const j=L[q|0], s=X.surf(j), p=X.point(j), l=X.light(p,s.n); if(!l||s.tex){ odd=true; break; } I.push(aces((s.e>0.05?1:0.5*bright(l))*expo)); M.push(l.map((v,k)=>aces(s.c[k]*(s.e>0.2?1:v)*expo))); }
      const mark=new Uint8Array(N); for(const j of L) mark[j]=1; const g=Math.max(3,Math.round(Math.sqrt(L.length)*0.15)); for(const j of L) for(const d of [-g,g,-g*B.w,g*B.w]){ const q=j+d; if(q<0||q>=N||mark[q]||(Math.abs(d)===g&&(q/B.w|0)!==(j/B.w|0))) continue; mark[q]=2; if(B.id[q]) ring.push(q); else sky[0]++; }
      if(!odd&&I.length>20){ const s=[...I].sort((a,b)=>a-b)[Math.floor(I.length*0.9)]; if(s<0.09&&sky[0]<ring.length*0.3) add('light',who,`gets no light: ${Math.round(s*100)} % of white at most on a mid grey, shadows not counted`,'a lamp in front of it (S.light), a sun on its side, or a higher P.sky');
        else if(ring.length>40&&sky[0]<ring.length*0.1){ const A=[], st=Math.max(1,ring.length/200); let bad=false; for(let q=0;q<ring.length;q+=st){ const j=ring[q|0], f=X.surf(j), l=X.light(X.point(j),f.n); if(!l||f.tex){ bad=true; break; } A.push(l.map((v,k)=>aces(f.c[k]*(f.e>0.2?1:v)*expo))); }
          if(!bad){ const mean=l=>[0,1,2].map(k=>l.reduce((s,c)=>s+c[k],0)/l.length), spread=l=>{ const m=mean(l).reduce((a,b)=>a+b)/3; return Math.sqrt(l.reduce((s,c)=>s+(((c[0]+c[1]+c[2])/3)-m)**2,0)/l.length); }, a=mean(M), b=mean(A), d=Math.max(...a.map((v,k)=>Math.abs(v-b[k]))); if(d<0.035&&bright(a)<0.96&&spread(M)<0.06&&spread(A)<0.06) add('contrast',who,`has the value and the colour of what is behind it (${Math.round(bright(a)*100)} % and ${Math.round(bright(b)*100)} %): it does not stand out (to confirm)`,'a lighter or darker background, or a light behind it'); } } } } }
  // ----- surfaces too bright: the sun and the sky alone burn them -----
  if(!medium&&!P.look&&!mirrorsOf(P,U.ENV,skyModeOf(P.bg||{mode:'space'},P.hdri||null))&&typeof (G.expo||0.92)==='number'&&(G.tone||'aces')==='aces'&&!(P.post||[]).length){ const st=Math.max(1,Math.round(Math.sqrt(N/1500))), H=new Map(); let n=0, burnt=0; const l=[]; for(let y=st>>1;y<B.h;y+=st) for(let x=st>>1;x<B.w;x+=st){ n++; const j=y*B.w+x; if(!B.id[j]) continue; const s=X.surf(j); if(s.e>0.2||s.tex||s.metal>0.5) continue; const q=X.light(X.point(j),s.n,false).map((v,k)=>aces(v*s.c[k]*(G.expo||0.92))); if(Math.min(...q)>=0.985) l.push(j); }
    if(l.length>n*0.25&&l.length<=6000){ for(const j of l) if(!X.shaded(X.point(j))){ burnt++; H.set(B.id[j],(H.get(B.id[j])||0)+1); } if(burnt>n*0.25){ const k=[...H].sort((a,b)=>b[1]-a[1])[0][0]; add('exposure',O[k-1],`and what is around it are burnt white on ${Math.round(burnt/n*100)} % of the picture`,`grade.expo: ${r3((G.expo||0.92)*0.5)}, or a weaker P.sunCol`); } } }
  // ----- the rule of the engine: metal with nothing to mirror -----
  if(ST.real&&!mirrorsOf(P,U.ENV,skyModeOf(P.bg||{mode:'space'},P.hdri||null))){ let a=0, n=0; for(const k of S.order){ const b=S.batches[k]; if(b.mode==='opaque') for(let i=0;i<b.nv;i++){ n++; if(smoothMetal(b.v,i*VF)) a++; } } if(n&&a/n>METAL_PART) add('metal',{name:'smooth metal',base:'metal',opts:{}},'has nothing to mirror: it looks like plastic',"P.env: 'studio'"); }
  return {finds,subject:Q&&{at:Q.at,r:Q.r,name:Q.name},kind,medium}; }
const dotF=(V,d)=>{ const f=unit(sub(V.cam.target,V.cam.pos)); return f[0]*d[0]+f[1]*d[1]+f[2]*d[2]; };

// ========== the HUD, from its HTML and its CSS: no font is measured, so each size is a low estimate (what is told is at least that bad) ==========
function treeOf(html){ const root={tag:'#hud',cls:[],attr:{},kids:[],up:null}, css=[]; let e=root; for(const m of html.matchAll(/<!--[\s\S]*?-->|<style[^>]*>([\s\S]*?)<\/style>|<(\/?)([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)/g)){ if(m[1]!==undefined){ css.push(m[1]); continue; } if(m[5]!==undefined){ const t=m[5].replace(/&\w+;|&#\w+;/g,'x').replace(/\s+/g,' '); if(t.trim()) e.kids.push({text:t.trim(),up:e}); continue; } if(!m[3]) continue; const tag=m[3].toLowerCase();
    if(m[2]){ for(let q=e;q!==root&&q;q=q.up) if(q.tag===tag){ e=q.up; break; } continue; } const attr={}; for(const a of m[4].matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) attr[a[1].toLowerCase()]=a[2]===undefined?a[3]===undefined?a[4]||'':a[3]:a[2];
    const n={tag,cls:(attr.class||'').split(/\s+/).filter(Boolean),attr,kids:[],up:e}; e.kids.push(n); if(!/\/\s*$/.test(m[4])&&!/^(br|img|hr|input|path|circle|rect|line|use|stop)$/.test(tag)) e=n; }
  return {root,css:css.join('\n')}; }
const decls=t=>{ const o={}; for(const d of t.split(/;(?![^(]*\))/)){ const i=d.indexOf(':'); if(i>0) o[d.slice(0,i).trim().toLowerCase()]=d.slice(i+1).replace(/!important/,'').trim(); } return o; };
function rulesOf(css){ const out=[]; for(const m of css.replace(/\/\*[\s\S]*?\*\//g,'').replace(/@[\w-]+[^{;]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g,'').matchAll(/([^{}]+)\{([^{}]*)\}/g)) for(const s of m[1].split(',')){ const l=s.trim().replace(/\s*>\s*/g,' >').split(/\s+/); if(/[:+~\[*]/.test(s)) continue; const parts=l.map(p=>({near:p[0]==='>',tag:(/^>?([a-z][\w-]*)/i.exec(p)||[])[1],id:(/#([\w-]+)/.exec(p)||[])[1],cls:[...p.matchAll(/\.([\w-]+)/g)].map(c=>c[1])})); out.push({parts,w:parts.reduce((n,p)=>n+(p.id?100:0)+p.cls.length*10+(p.tag?1:0),0),d:decls(m[2])}); }
  return out.map((r,i)=>[r,i]).sort((a,b)=>a[0].w-b[0].w||a[1]-b[1]).map(r=>r[0]); }
const isIt=(e,p)=>(!p.id||(p.id==='hud'?e.tag==='#hud':e.attr.id===p.id))&&(!p.tag||p.tag===e.tag)&&p.cls.every(c=>e.cls.includes(c));
const fits=(e,l,k=l.length-1)=>{ if(!isIt(e,l[k])) return false; if(!k) return true; for(let q=e.up;q;q=q.up){ if(fits(q,l,k-1)) return true; if(l[k].near) return false; } return false; };
// every element: its style, the size of its letters, and its box (null: not known)
function hudBoxes(html,H=1080){ const {root,css}=treeOf(html), R=rulesOf(css), all=[];
  const px=(v,e,base)=>{ if(v===undefined) return undefined; const m=/^(-?[\d.]+)(px|em|rem|%|)$/.exec(v); if(!m) return v==='auto'?undefined:NaN; const n=+m[1]; return m[2]==='em'?n*e.fs:m[2]==='rem'?n*16:m[2]==='%'?(base===undefined?NaN:n*base/100):m[2]===''&&n?NaN:n; };
  const side=(s,k,name)=>{ const a=(s[name]||'').split(/\s+/), i={top:0,right:1,bottom:2,left:3}[k]; return s[`${name}-${k}`]||(a[0]?a[i]===undefined?a[i===3?1:0]&&(i===3?a[1]||a[0]:a[0]):a[i]:undefined); };
  const style=(e,up)=>{ const s={}; for(const r of R) if(fits(e,r.parts)) Object.assign(s,r.d); Object.assign(s,decls(e.attr.style||'')); e.s=s; const f=s['font-size']||((s.font||'').match(/([\d.]+(?:px|em|rem))/)||[])[1]; const u=/^([\d.]+)(px|em|rem|%)$/.exec(f||''); e.fs=!f?up.fs:u?+u[1]*(u[2]==='px'?1:u[2]==='rem'?16:u[2]==='%'?up.fs/100:up.fs):NaN;
    e.weight=s['font-weight']?(s['font-weight']==='bold'?700:+s['font-weight']||400):/\b(bold|[6-9]00)\b/.test(s.font||'')?700:up.weight; e.wrap=s['white-space']?!/nowrap|pre$/.test(s['white-space']):up.wrap; e.odd=up.odd||e.cls.includes('u')||e.tag==='svg'||e.tag==='canvas'||!!s.zoom||!!s.scale||!!s.rotate||/rotate|scale|matrix|skew|perspective/.test(s.transform||'')||/calc|var\(/.test(`${s.left}${s.top}${s.right}${s.bottom}${s.width}${s.height}`); e.gone=up.gone||s.display==='none'||s.visibility==='hidden'; e.op=up.op*(s.opacity===undefined?1:+s.opacity);
    e.abs=/absolute|fixed/.test(s.position||''); all.push(e); for(const k of e.kids) if(k.tag) style(k,e); };
  root.fs=16; root.weight=400; root.wrap=true; root.odd=root.gone=false; root.op=1; root.s={}; { const s={}; for(const r of R) if(r.parts.length===1&&isIt(root,r.parts[0])) Object.assign(s,r.d); root.s=s; if(parseFloat(s['font-size'])) root.fs=parseFloat(s['font-size']); } for(const k of root.kids) if(k.tag) style(k,root);
  const pad=(e,k)=>(px(side(e.s,k,'padding'),e)||0)+(/none|^0/.test(e.s.border||'0')?0:parseFloat(e.s.border)||0), mar=(e,k)=>px(side(e.s,k,'margin'),e)||0;
  const text=(k,e)=>k.text.length*Math.max(0,e.fs*(e.weight>=700?0.44:0.4)+Math.min(0,px(e.s['letter-spacing'],e)||0));
  // [width, height] with its padding, at least; W: the width that the content may take
  function size(e,W,cw,ch){ if(e.gone) return [0,0]; const s=e.s, bb=s['box-sizing']==='border-box', dx=pad(e,'left')+pad(e,'right'), dy=pad(e,'top')+pad(e,'bottom'); let w=px(s.width,e,cw), h=px(s.height,e,ch); if(e.tag==='svg'||e.tag==='img'||e.tag==='canvas'){ w=w===undefined?parseFloat(e.attr.width)||0:w; h=h===undefined?parseFloat(e.attr.height)||0:h; return [w||0,h||0]; }
    const flex=/flex/.test(s.display||''), col=/column/.test(s['flex-direction']||''), grid=/grid/.test(s.display||''), gap=px((s.gap||'0').split(' ')[0],e)||0; let run=0, tall=0, mw=0, mh=0, n=0; const inner=w>0?w-(bb?dx:0):W-dx, flush=()=>{ if(!tall) return; mw=Math.max(mw,e.wrap?Math.min(run,inner):run); mh+=tall; run=tall=0; };
    for(const k of e.kids){ if(k.text!==undefined){ run+=text(k,e); tall=Math.max(tall,e.fs); n++; continue; } if(k.abs||k.gone) continue; if(k.tag==='br'){ flush(); continue; } let [a,b]=size(k,inner,inner,undefined); a+=mar(k,'left')+mar(k,'right'); b+=mar(k,'top')+mar(k,'bottom'); n++; const inline=/inline/.test(k.s.display||'')||(!k.s.display&&/^(span|b|i|em|strong|small|svg|img|a|u|s|sup|sub|kbd|code)$/.test(k.tag));
      if(grid){ mw=Math.max(mw,a); mh=Math.max(mh,b); } else if(flex&&!col){ run+=a; tall=Math.max(tall,b); } else if(!flex&&inline){ run+=a; tall=Math.max(tall,b); } else{ flush(); mw=Math.max(mw,a); mh+=b; } }
    if(flex&&!col&&n>1) run+=gap*(n-1); flush(); if(flex&&col&&n>1) mh+=gap*(n-1); const min=px(s['min-width'],e,cw)||0, max=px(s['max-width'],e,cw); let rw=w>=0?w+(bb?0:dx):Math.max(mw,min)+dx; if(max>=0) rw=Math.min(rw,max+(bb?0:dx)); return [rw,h>=0?h+(bb?0:dy):Math.max(mh,px(s['min-height'],e,ch)||0)+dy]; }
  const place=(e,box)=>{ for(const k of e.kids){ if(!k.tag||k.gone) continue; let b=null; if(k.abs&&box&&!k.odd){ const s=k.s, bw=box[2]-box[0], bh=box[3]-box[1], ins=(s.inset||'').split(/\s+/), l=px(s.left||ins[3]||ins[1]||ins[0]||undefined,k,bw), r=px(s.right||ins[1]||ins[0]||undefined,k,bw), t=px(s.top||ins[0]||undefined,k,bh), d=px(s.bottom||ins[2]||ins[0]||undefined,k,bh);
        let [w,h]=size(k,Math.max(0,bw-(l||0)-(r||0)),bw,bh); if(l!==undefined&&r!==undefined&&!s.width) w=bw-l-r; if(t!==undefined&&d!==undefined&&!s.height) h=bh-t-d; const x=l!==undefined?box[0]+l+mar(k,'left'):r!==undefined?box[2]-r-w-mar(k,'right'):NaN, y=t!==undefined?box[1]+t+mar(k,'top'):d!==undefined?box[3]-d-h-mar(k,'bottom'):NaN; let mx=0, my=0; const T=s.transform&&s.transform!=='none'?/^translate(X|Y|)\(([^,)]+)(?:,([^)]+))?\)$/.exec(s.transform.trim()):null; if(s.transform&&s.transform!=='none'&&!T) mx=NaN; else if(T){ if(T[1]==='Y') my=px(T[2].trim(),k,h); else{ mx=px(T[2].trim(),k,w); my=T[3]?px(T[3].trim(),k,h):0; } }
        b=[x+mx,y+my,x+mx+w,y+my+h]; if(b.some(v=>!isFinite(v))) b=null; } k.box=b; place(k,k.abs||/relative/.test(k.s.position||'')?b:box); } }; place(root,[0,0,1920,H]);
  return {root,all}; }
// css: reads a colour, [r, g, b, a] in 0..255 or null
function checkHud(C,html,css){ const out=[], V=C.V, H=V?V.H:1080, {all}=hudBoxes(html,H), U=HUD_RULES, words=e=>e.kids.map(k=>k.text!==undefined?k.text:words(k)).filter(Boolean).join(' ').replace(/\s+/g,' ').trim(), nameIt=e=>{ const t=words(e).slice(0,28); return {name:t?`'${t}'`:e.attr['data-b']||(e.cls[0]?'.'+e.cls[0]:e.tag),base:t||e.cls.join('.')||e.tag,opts:{}}; };
  const add=(code,e,what,fix,o)=>out.push({level:'warning',code,a:nameIt(e),what,fix,px:0,num:0,...o}), R=b=>b.map(Math.round).join(','), block=e=>e.attr['data-b']!==undefined||e.attr['data-at']!==undefined||e.cls.some(c=>/^(p|slot|tag|big)$/.test(c)), area=b=>Math.max(0,b[2]-b[0])*Math.max(0,b[3]-b[1]), holds=(a,b)=>{ for(let q=b;q;q=q.up) if(q===a) return true; return false; };
  const L=all.filter(e=>e.abs&&e.box&&!e.odd&&!e.gone&&e.op>0.05&&area(e.box)>0);
  for(const e of L){ if(!(block(e)||words(e))||L.some(q=>q!==e&&holds(q,e))) continue; const b=e.box, over=[-b[0],-b[1],b[2]-1920,b[3]-H], k=over.indexOf(Math.max(...over)); if(over[k]>U.out&&area([Math.max(0,b[0]),Math.max(0,b[1]),Math.min(1920,b[2]),Math.min(H,b[3])])>0) add('ui-frame',e,`goes ${Math.round(over[k])} px out of the picture ${['on the left','at the top','on the right','at the bottom'][k]} (box ${R(b)}${e.s.width?'':', to confirm'})`,`move it by ${Math.ceil(over[k])+12} px, or make it smaller`,{px:over[k]});
    else if(area([Math.max(0,b[0]),Math.max(0,b[1]),Math.min(1920,b[2]),Math.min(H,b[3])])<=0) add('ui-frame',e,`is outside the picture (box ${R(b)})`,`the picture goes to 1920,${Math.round(H)}`); }
  const Bk=L.filter(block); for(let i=0;i<Bk.length;i++) for(let j=i+1;j<Bk.length;j++){ const a=Bk[i], b=Bk[j]; if(holds(a,b)||holds(b,a)) continue; const x=a.box, y=b.box, m=Math.min(area(x),area(y)), c=[Math.max(x[0],y[0]),Math.max(x[1],y[1]),Math.min(x[2],y[2]),Math.min(x[3],y[3])], k=c[2]>c[0]&&c[3]>c[1]?area(c):0; if(!U.cross(k,m)||k>=m*0.98) continue; add('ui-overlap',b,`covers ${Math.round(k/m*100)} % of ${nameIt(a).name} (${R(c)}${a.s.width&&b.s.width?'':', to confirm'})`,`move it by ${Math.ceil(Math.min(c[2]-c[0],c[3]-c[1]))+8} px`,{px:Math.min(c[2]-c[0],c[3]-c[1])}); }
  const Q=C.subject; if(Q&&V){ const [x,y,w]=V.px(Q.at), r=Q.r/V.m(Q.at)*0.7; if((V.cam.ortho||w>V.near)&&r>8&&r<500) for(const e of L){ const b=e.box, s=[x-r,y-r,x+r,y+r], c=[Math.max(b[0],s[0]),Math.max(b[1],s[1]),Math.min(b[2],s[2]),Math.min(b[3],s[3])], bg=css((e.s.background||e.s['background-color']||'').trim()); if(!bg||bg[3]<100||area(b)>1920*H*0.5||e.cls.includes('tag')||!(c[2]>c[0]&&c[3]>c[1])||area(c)<area(s)*0.5) continue; add('ui-overlap',e,`covers ${Math.round(area(c)/area(s)*100)} % of ${Q.name} (box ${R(b)})`,'move it to an edge of the picture'); } }
  const small=U.small(1920,H); for(const e of all){ if(e.odd||e.gone||!(e.op>=0.55)||!e.kids.some(k=>k.text!==undefined&&/[\p{L}\p{N}]/u.test(k.text))) continue; if(e.fs>0&&e.fs<small) add('ui-small',e,`has letters of ${r3(e.fs)} px: not readable`,`font-size: ${Math.ceil(small)+2}px or more`,{num:e.fs});
    // contrast: told when it is too low over a black and over a white picture
    let fg, q=e, skip=false; for(;q&&!fg;q=q.up) if(q.s.color&&!/^(inherit|currentcolor)$/i.test(q.s.color)) fg=css(q.s.color); if(!fg||fg[3]<140) continue; const lay=[]; for(q=e;q&&!skip;q=q.up){ const s=q.s, g=(s['background-color']||s.background||'').trim(); if(s['text-shadow']||s['-webkit-text-stroke']||s.filter||s['mix-blend-mode']||s['background-clip']||s['-webkit-text-fill-color']||s['background-image']) skip=true; if(g&&!/^(none|transparent)$/.test(g)){ const c=css(g); if(!c) skip=true; else{ lay.push(c); if(c[3]>250) break; } } else if(q.abs&&q!==e.up&&q.up&&q.up.kids.some(k=>k.tag&&k!==q)&&!lay.length) skip=true; else if(q.abs&&!lay.length&&q.up&&q.up.tag!=='#hud') skip=true; }
    if(skip||!lay.length) continue; const f=v=>[v[0]/255,v[1]/255,v[2]/255,v[3]/255], ra=[0,1].map(v=>{ let c=[v,v,v]; for(const l of [...lay].reverse()) c=U.over(f(l),c); return U.ratio(U.over(f(fg),c),c); }), need=U.contrast(e.fs,e.weight); if(Math.max(...ra)<need) add('ui-contrast',e,`has a contrast of ${Math.max(...ra).toFixed(1)}:1 at most with its panel, ${need}:1 is needed`,'a lighter or darker color'); }
  return out; }

const RANK={error:0,warning:1,info:2};
// everything about a built scene: sc = what the scene function gives ({S, P, ...}); o: {src, allow, all, budget: ms after which the slow checks stop}
// left: the checks that had no time to end. The cheap ones go first, the pairs in the order of what is seen
function run(sc,o={}){ const S=sc.S, t=[], now=()=>performance.now(), t0=now(), step=()=>t.push(now()-t0), O=objects(S,o.src), V=viewOf(S,sc.P,o.asp); classes(S,O,V); const B=idBuffer(S,O,V); step();
  const P=pairs(O,q=>epsOf(V,q)/2), w=([i,j])=>Math.min(B.seen(i),B.seen(j)), C={S,O,V,B,sc,src:o.src,all:o.all,allow:o.allow,P,left:new Set(),late:()=>!!o.budget&&now()-t0>o.budget}; C.seenFirst=o.budget?P.map(p=>[w(p),p]).sort((a,b)=>b[0]-a[0]).map(p=>p[1]):P; step();
  const F=checkCode(C), wrong=checkNames(sc.P), K=wrong.length?{finds:[],subject:null,kind:null,medium:null}:risks(C); F.push(...wrong); C.subject=K.subject; F.push(...K.finds); step(); F.push(...checkFlying(C)); step(); F.push(...checkSunk(C),...checkFeet(C),...checkLoose(C)); step(); F.push(...checkOverlap(C)); step(); F.push(...checkFlicker(C)); step();
  F.sort((a,b)=>RANK[a.level]-RANK[b.level]||(b.px||0)-(a.px||0)); return {finds:F,O,V,B,C,ms:t,left:[...C.left],subject:K.subject,kind:K.kind,medium:K.medium}; }
// ========== lines ==========
// one line per problem; the same problem on things of one kind: the worst one, and how many more
function group(F){ const m=new Map(); for(const f of F){ const k=f.level+f.code+(f.a.base||f.a.name)+(f.b?f.b.base:''), g=m.get(k); if(g) g.more++; else m.set(k,{...f,more:0}); } return [...m.values()]; }
const line=(scene,f,V)=>{ const q=f.p&&V?V.px(f.p):null, at=q?` at ${Math.round(q[0])},${Math.round(q[1])}`:''; return `${f.level} ${scene} ${f.code}: ${tell(f.a)} ${f.what}${q&&f.px?` (${f.px>=99?'99+':Math.round(f.px)} px${at})`:''}${f.more?` [+${f.more} alike]`:''}${f.fix?' -> '+f.fix:''}`; };
const plain=(scene,F,V)=>group(F).map(f=>({level:f.level,code:f.code,object:f.a.name,other:f.b?f.b.name:null,number:r3(f.num||0),px:Math.round(f.px||0),at:f.p&&V?V.px(f.p).slice(0,2).map(Math.round):null,world:f.p?f.p.map(r3):null,more:f.more,line:line(scene,f,V)}));

// ========== asked by name: a scene, a person, a script ==========
const find=(O,n)=>{ const l=O.filter(o=>o.name===n||o.base===n||o.raw===n||(o.word&&o.word===n)||o.name.split('@')[0]===n||o.base===n.replace(/#\d+$/,'')&&o.name===n); if(l.length) return l; throw new Error(nameHelp('object',n,[...new Set(O.map(o=>o.base))])); };
const list=(S,n)=>{ const O=objects(S); return n===undefined?O:(Array.isArray(n)?n:[n]).flatMap(k=>find(O,k)); };
// every crossing of a with b, of a list, or of the whole scene, seen or not: [{a, b, depth, at, move}]
function overlap(S,a,b){ const A=list(S,a), B=b===undefined?A:list(S,b), out=[], done=new Set(); for(const x of A) for(const y of B){ if(x.key===y.key||done.has(y.key+' '+x.key)) continue; done.add(x.key+' '+y.key); if([0,1,2].some(k=>x.lo[k]>y.hi[k]||y.lo[k]>x.hi[k])) continue;
    const eps=Math.max(0.0015,Math.min(...x.size,...y.size)*0.015), c=cross2(x.mesh,y.mesh,[0,0,0],24); if(c.length){ const w=apart(x,y,eps); if(w.d>eps*1.01) out.push({a:x.name,b:y.name,depth:Math.min(w.d,deep(x,y)||1/0),at:c[c.length>>1],move:w.dir.map(v=>v*w.d)}); continue; }
    const q=o=>[o.mesh.p[0],o.mesh.p[1],o.mesh.p[2]]; for(const [i,o] of [[x,y],[y,x]]) if(within(o,q(i))) out.push({a:i.name,b:o.name,inside:true,depth:Math.min(...i.size),at:i.mid,move:null}); }
  return out.sort((p,q)=>q.depth-p.depth); }
// one line per object: size, place, rectangle in the picture, visible part, nearest other object
function describe(S,P,src){ const O=objects(S,src), V=viewOf(S,P); classes(S,O,V); const B=idBuffer(S,O,V); return O.map((o,i)=>{ let x0=1/0,y0=1/0,x1=-1/0,y1=-1/0, full=0; for(let k=0;k<8;k++){ const [x,y,w]=V.px([k&1?o.hi[0]:o.lo[0],k&2?o.hi[1]:o.lo[1],k&4?o.hi[2]:o.lo[2]]); if(w>0||V.cam.ortho){ x0=Math.min(x0,x); x1=Math.max(x1,x); y0=Math.min(y0,y); y1=Math.max(y1,y); } }
    full=Math.max(1,(x1-x0)*(y1-y0)); let n=null, d=1/0; for(const q of O) if(q!==o&&q.cls!=='card'){ let g=0; for(let k=0;k<3;k++) g+=Math.max(o.lo[k]-q.hi[k],0,q.lo[k]-o.hi[k])**2; if(g<d||(g===d&&foot(q)<foot(n))){ d=g; n=q; } } const seen=B.seen(i)*(1920/B.w)**2;
    return `${o.name}${o.code&&!o.word?` \`${o.code}\``:''} ${o.cls} size ${vec(o.size)} at ${vec(o.mid)} bottom ${r3(o.lo[1])} ${x1>x0?`picture ${Math.round(x0)},${Math.round(y0)} to ${Math.round(x1)},${Math.round(y1)}`:'behind the camera'} seen ${Math.round(seen)} px (${Math.min(100,Math.round(seen/full*100))} % of its rectangle)${n?` near ${n.name} ${cm(Math.sqrt(d))}`:''}`; }); }
// ---------- helpers for the scene function: they move what is already drawn, and give the move [x, y, z] ----------
function shift(S,o,d){ const done=new Set(); for(let r=0;r<o.refs.length;r+=2){ const b=o.refs[r], B=S.batches[S.order[b]]; for(let j=0;j<3;j++){ const i=B.i[o.refs[r+1]+j], k=b*1e7+i; if(done.has(k)) continue; done.add(k); for(let c=0;c<3;c++) B.v[i*VF+c]+=d[c]; } } return d; }
const one=(S,n)=>{ const l=list(S,n); if(l.length>1) throw new Error(`'${n}': ${l.length} objects have this name (${l.slice(0,4).map(o=>o.name).join(' ')}), name one with S.part`); return l[0]; };
// distance that a can go along dir before it touches b (corners of each against the faces of the other)
function gapTo(a,b,dir){ const far=1e4, back=dir.map(v=>-v+1e-7), fwd=dir.map(v=>v+1e-7); let h=1/0; for(const [x,y,d] of [[a,b,fwd],[b,a,back]]){ const p=x.mesh.p, step=3*Math.max(1,Math.floor(p.length/3/6000)); for(let q=0;q<p.length;q+=step){ const c=[p[q]-d[0]*far,p[q+1]-d[1]*far,p[q+2]-d[2]*far]; void c; const t=ray(y.mesh,[p[q],p[q+1],p[q+2]],d,h); if(t<h) h=t; } } return h; }
// puts a on b (or on whatever is under it): lifted out first when it is sunk, then lowered until it touches
function rest(S,a,on){ const o=one(S,a), B=on===undefined?list(S).filter(q=>q.key!==o.key):list(S,on), top=Math.max(...B.filter(q=>q.lo[0]<=o.hi[0]&&q.hi[0]>=o.lo[0]&&q.lo[2]<=o.hi[2]&&q.hi[2]>=o.lo[2]&&(on!==undefined||q.lo[1]<=o.lo[1]+o.size[1]*0.5)).map(q=>q.hi[1])); if(!(top>-1/0)) throw new Error(`rest('${a}'): nothing under it`);
  const up=Math.max(0,top-o.lo[1])+0.001, q={mesh:new Mesh(o.mesh.p.map((v,i)=>i%3===1?v+up:v))}; let h=1/0; for(const b of B) if(on!==undefined||b.lo[1]<=o.lo[1]+o.size[1]*0.5) h=Math.min(h,gapTo(q,b,[0,-1,0])); if(h===1/0) throw new Error(`rest('${a}'): nothing under it`); return shift(S,o,[0,up-h,0]); }
// slides a along the ground until it touches the wall; gap: metres left between them
function against(S,a,wall,gap=0){ const o=one(S,a), w=one(S,wall), k=w.size[0]<=w.size[2]?0:2, s=w.mid[k]>=o.mid[k]?1:-1, d=[0,0,0]; d[k]=s; const back=Math.max(0,s>0?o.hi[k]-w.lo[k]:w.hi[k]-o.lo[k])+0.001, q={mesh:new Mesh(o.mesh.p.map((v,i)=>i%3===k?v-s*back:v))}, h=gapTo(q,w,d);
  if(h===1/0) throw new Error(`against('${a}', '${wall}'): the wall is not in front of it`); const m=[0,0,0]; m[k]=s*(h-back-gap); return shift(S,o,m); }
// smallest move of a, on the ground (up too when {up:true}), that takes it out of b
function pushOut(S,a,b,o={}){ const x=one(S,a); let m=[0,0,0]; for(const y of list(S,b)){ if(y.key===x.key||!cross2(x.mesh,y.mesh).length) continue; const w=apart(x,y,1e-3,o.up?DIRS.slice(0,5):DIRS.slice(0,4)); if(!w.dir) continue; const d=w.dir.map(v=>v*(w.d*1.01+1e-4)); shift(S,x,d); m=m.map((v,k)=>v+d[k]); x._m=null; x.lo=x.lo.map((v,k)=>v+d[k]); x.hi=x.hi.map((v,k)=>v+d[k]); } return m; }
// takes a out of every one of the list (some tries: getting out of one can push into the next)
function clear(S,a,l,o={}){ const x=one(S,a), L=list(S,l).filter(y=>y.key!==x.key), at=m=>({size:x.size,lo:x.lo.map((v,k)=>v+m[k]),hi:x.hi.map((v,k)=>v+m[k]),mesh:new Mesh(x.mesh.p.map((v,i)=>v+m[i%3]))}); let best=null;
  for(const d of o.up?DIRS.slice(0,5):DIRS.slice(0,4)){ let t=0, ok=false; for(let k=0;k<12&&!ok;k++){ const q=at(d.map(v=>v*t)); ok=true; for(const y of L) if(cross2(q.mesh,y.mesh).length||within(y,q.mesh.p.slice(0,3))){ const w=apart(q,y,1e-3,[d]); if(w.d<=1e-3) continue; t+=w.d*1.01+1e-4; ok=false; break; } } if(ok&&(!best||t<best.t)) best={t,d}; }
  if(!best) throw new Error(`clear('${a}'): no free place found next to it, move it by hand`); const m=best.d.map(v=>v*best.t); if(best.t) shift(S,x,m); return m; }

const API={source:l=>{ SRC=l; },hook,reset,run,plain,line,overlap,describe,rest,against,pushOut,clear,objects,viewOf,idBuffer,pairs,risks,hudBoxes,checkHud,apart,cross2,near,ray,within,Mesh,nodes:()=>nodes,tell};
return API;
})();

// ========== node: node inspect.js <game> [scene...] [--all] [--pair a,b] [--list], one JSON line per scene ==========
if(typeof process!=='undefined'&&process.versions&&process.versions.node&&typeof window==='undefined'&&typeof require==='function'&&require.main===module) (async()=>{
  const fs=require('fs'), vm=require('vm'), path=require('path'), all=process.argv.slice(2), flag=f=>{ const i=all.indexOf(f); if(i<0) return false; all.splice(i,1); return true; };
  const every=flag('--all'), show=flag('--list'), ib=all.indexOf('--budget'), budget=ib<0?0:+all.splice(ib,2)[1]||0, ip=all.indexOf('--pair'), pair=ip<0?null:all.splice(ip,2)[1].split(','), dir=path.resolve(all.shift()||'.'), out=o=>fs.writeSync(1,JSON.stringify(o)+'\n'), read=f=>fs.readFileSync(path.join(dir,f),'utf8');
  // a page without a picture: a rough 2D canvas, files are read from the folder
  const NAMED={}; for(const q of 'alicebluef0f8ff antiquewhitefaebd7 aqua00ffff aquamarine7fffd4 azuref0ffff beigef5f5dc bisqueffe4c4 black000000 blanchedalmondffebcd blue0000ff blueviolet8a2be2 browna52a2a burlywooddeb887 cadetblue5f9ea0 chartreuse7fff00 chocolated2691e coralff7f50 cornflowerblue6495ed cornsilkfff8dc crimsondc143c cyan00ffff darkblue00008b darkcyan008b8b darkgoldenrodb8860b darkgraya9a9a9 darkgreen006400 darkgreya9a9a9 darkkhakibdb76b darkmagenta8b008b darkolivegreen556b2f darkorangeff8c00 darkorchid9932cc darkred8b0000 darksalmone9967a darkseagreen8fbc8f darkslateblue483d8b darkslategray2f4f4f darkslategrey2f4f4f darkturquoise00ced1 darkviolet9400d3 deeppinkff1493 deepskyblue00bfff dimgray696969 dimgrey696969 dodgerblue1e90ff firebrickb22222 floralwhitefffaf0 forestgreen228b22 fuchsiaff00ff gainsborodcdcdc ghostwhitef8f8ff goldffd700 goldenroddaa520 gray808080 green008000 greenyellowadff2f grey808080 honeydewf0fff0 hotpinkff69b4 indianredcd5c5c indigo4b0082 ivoryfffff0 khakif0e68c lavendere6e6fa lavenderblushfff0f5 lawngreen7cfc00 lemonchiffonfffacd lightblueadd8e6 lightcoralf08080 lightcyane0ffff lightgoldenrodyellowfafad2 lightgrayd3d3d3 lightgreen90ee90 lightgreyd3d3d3 lightpinkffb6c1 lightsalmonffa07a lightseagreen20b2aa lightskyblue87cefa lightslategray778899 lightslategrey778899 lightsteelblueb0c4de lightyellowffffe0 lime00ff00 limegreen32cd32 linenfaf0e6 magentaff00ff maroon800000 mediumaquamarine66cdaa mediumblue0000cd mediumorchidba55d3 mediumpurple9370db mediumseagreen3cb371 mediumslateblue7b68ee mediumspringgreen00fa9a mediumturquoise48d1cc mediumvioletredc71585 midnightblue191970 mintcreamf5fffa mistyroseffe4e1 moccasinffe4b5 navajowhiteffdead navy000080 oldlacefdf5e6 olive808000 olivedrab6b8e23 orangeffa500 orangeredff4500 orchidda70d6 palegoldenrodeee8aa palegreen98fb98 paleturquoiseafeeee palevioletreddb7093 papayawhipffefd5 peachpuffffdab9 perucd853f pinkffc0cb plumdda0dd powderblueb0e0e6 purple800080 rebeccapurple663399 redff0000 rosybrownbc8f8f royalblue4169e1 saddlebrown8b4513 salmonfa8072 sandybrownf4a460 seagreen2e8b57 seashellfff5ee siennaa0522d silverc0c0c0 skyblue87ceeb slateblue6a5acd slategray708090 slategrey708090 snowfffafa springgreen00ff7f steelblue4682b4 tand2b48c teal008080 thistled8bfd8 tomatoff6347 turquoise40e0d0 violetee82ee wheatf5deb3 whiteffffff whitesmokef5f5f5 yellowffff00 yellowgreen9acd32'.split(' ')) NAMED[q.slice(0,-6)]=q.slice(-6);
  const hue=(h,s,l)=>[0,8,4].map(n=>{ const k=(n+h/30)%12; return 255*(l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1))); });
  const cssOf=v=>{ v=String(v).trim().toLowerCase(); if(v==='transparent') return [0,0,0,0]; const x=(/^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.exec(v)||[])[1]||NAMED[v]; if(x){ const l=x.length<5?[...x].map(c=>c+c):x.match(/../g), n=l.map(c=>parseInt(c,16)); return n.length>3?n:[...n,255]; }
    const m=/^(rgb|hsl)a?\(([^()]+)\)$/.exec(v); if(!m) return /^(color|color-mix|oklch|oklab|lab|lch|hwb)\(.+\)$/.test(v)?[128,128,128,255]:null; const p=m[2].split(/[\s,\/]+/).filter(Boolean), n=p.map(parseFloat); if(n.length<3||n.some(isNaN)) return null;
    return [...(m[1]==='hsl'?hue((n[0]%360+360)%360,n[1]/100,n[2]/100):n.slice(0,3).map((c,k)=>p[k].endsWith('%')?c*2.55:c)),n.length>3?(p[3].endsWith('%')?n[3]*2.55:n[3]*255):255]; };
  // the canvas keeps the last rectangles put on it: a letter is its box, an image file an oval of it; enough for sizes and for the colour of one pixel
  // the fonts of the computer, asked to fc-list the first time a page wants to know; null: no fc-list
  const SAME={arial:'liberation sans',helvetica:'liberation sans','times new roman':'liberation serif',times:'liberation serif','courier new':'liberation mono',courier:'liberation mono',calibri:'carlito',cambria:'caladea'}, OWN=new Set(), GENERIC={'sans-serif':0.55,'system-ui':0.55,'ui-sans-serif':0.55,serif:0.5,'ui-serif':0.5,monospace:0.6,'ui-monospace':0.6,cursive:0.51,fantasy:0.54}; let FC;
  const fonts=()=>{ if(FC===undefined) try{ FC=new Set(require('child_process').execFileSync('fc-list',[':','family'],{encoding:'utf8',timeout:5000,maxBuffer:1<<26,stdio:['ignore','pipe','ignore']}).toLowerCase().split(/[\n,]/).map(v=>v.replace(/\\/g,'').trim()).filter(Boolean)); }catch(e){ FC=null; } return FC; };
  const hasFont=n=>OWN.has(n)||(fonts()?FC.has(n)||FC.has(SAME[n]):true);
  // width of a letter: the first family of the list that exists. An installed font gives another width than the generic ones, as in a browser: a page tells by this if it has the font
  const letter=font=>{ for(const f of String(font).replace(/^.*?[\d.]+(px|em|rem|pt|%)(\/\S+)?\s+/,'').split(',')){ const n=f.trim().replace(/^["']|["']$/g,'').toLowerCase(); if(GENERIC[n]) return GENERIC[n]; if(n&&hasFont(n)) return 0.53; } return 0.5; };
  const ctx2d=c=>{ let ink=[], m=[1,1,0,0], st=[]; const em=o=>parseFloat((/([\d.]+)px/.exec(o.font)||[0,10])[1]), wide=(o,s)=>String(s).length*em(o)*letter(o.font), put=(x,y,w,h,col,oval)=>{ ink.push([x*m[0]+m[2],y*m[1]+m[3],w*m[0],h*m[1],col||[128,128,128,255],oval]); if(ink.length>24) ink.shift(); };
    const own={canvas:c,font:'10px sans-serif',fillStyle:'#000',globalAlpha:1,save(){ st.push([...m]); },restore(){ m=st.pop()||m; },translate(x,y){ m[2]+=x*m[0]; m[3]+=y*m[1]; },scale(x,y){ m[0]*=x; m[1]*=y; },setTransform(a,b,d,e,x,y){ m=typeof a==='number'?[a,e,x,y]:[1,1,0,0]; },resetTransform(){ m=[1,1,0,0]; },getTransform:()=>({a:m[0],b:0,c:0,d:m[1],e:m[2],f:m[3]}),
      fillRect(x,y,w,h){ put(x,y,w,h,cssOf(own.fillStyle)); },clearRect(x,y,w,h){ if(w*m[0]>=c.width&&h*m[1]>=c.height) ink=[]; },fillText(s,x,y){ const w=wide(own,s); put(x-(own.textAlign==='center'?w/2:/right|end/.test(own.textAlign)?w:0),y-em(own)*0.72,w,em(own)*0.72,cssOf(own.fillStyle)); },strokeText(){},fill(p){ if(p instanceof Path2D) put(0,0,(c.width-8)/m[0],(c.height-8)/m[1],cssOf(own.fillStyle),true); },
      drawImage(im,...a){ const [x,y,w,h]=a.length>4?a.slice(4):[a[0],a[1],a[2]||im.width,a[3]||im.height]; put(x,y,w,h,null,im instanceof Picture); },measureText:s=>({width:wide(own,s),actualBoundingBoxAscent:em(own)*0.72,actualBoundingBoxDescent:/[gjpqy,]/.test(s)?em(own)*0.2:0,actualBoundingBoxLeft:0,actualBoundingBoxRight:wide(own,s),fontBoundingBoxAscent:em(own)*0.9,fontBoundingBoxDescent:em(own)*0.25}),
      createImageData(w,h){ if(typeof w==='object'){ h=w.height; w=w.width; } return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}; },
      getImageData(X,Y,w,h){ const D=new Uint8ClampedArray(w*h*4), n32=new Uint32Array(D.buffer); for(const [x,y,iw,ih,col,oval] of ink){ if(!col[3]) continue; const v=new Uint32Array(new Uint8ClampedArray(col).buffer)[0], x0=Math.max(0,Math.round(Math.min(x,x+iw)-X)), x1=Math.min(w,Math.round(Math.max(x,x+iw)-X)), y1=Math.min(h,Math.round(Math.max(y,y+ih)-Y));
        for(let q=Math.max(0,Math.round(Math.min(y,y+ih)-Y));q<y1;q++){ let a=x0, b=x1; if(oval){ const k=(q+Y+0.5-y-ih/2)/(ih/2), t=Math.abs(iw)/2*Math.sqrt(Math.max(0,1-k*k)), mid=x+iw/2-X; a=Math.max(a,Math.round(mid-t)); b=Math.min(b,Math.round(mid+t)); } if(b>a) n32.fill(v,q*w+a,q*w+b); } } return {width:w,height:h,data:D}; }};
    return new Proxy(own,{get:(o,k)=>k in o?o[k]:/create.*Gradient|createPattern/.test(String(k))?()=>({addColorStop(){}}):()=>undefined,set:(o,k,v)=>{ o[k]=v; return true; }}); };
  const el=()=>{ const e={style:{setProperty(){}},dataset:{},width:300,height:150,children:[],classList:{add(){},remove(){},toggle(){},contains:()=>false},appendChild:x=>x,append(){},prepend(){},remove(){},replaceWith(){},setAttribute(){},getAttribute:()=>null,addEventListener(){},closest:()=>null,querySelector:q=>q==='.u'?el():null,querySelectorAll:()=>[],getBoundingClientRect:()=>({x:0,y:0,left:0,top:0,right:0,bottom:0,width:0,height:0}),toDataURL:()=>'data:image/png;base64,',toBlob:f=>f(new Blob([]))}; e.getContext=()=>e._c||(e._c=ctx2d(e)); return e; };
  const page=Object.assign(el(),{width:1920,height:1080}), hudEl=Object.assign(el(),{previousElementSibling:page}); hudEl.style.width='1920px'; hudEl.style.height='1080px'; // the picture, and the HUD over it
  const file=u=>path.resolve(dir,decodeURIComponent(String(u).replace(/^file:\/\//,'').replace(/[?#].*$/,'')));
  const sizeOf=b=>b.length>24&&b.readUInt32BE(0)===0x89504e47?[b.readUInt32BE(16),b.readUInt32BE(20)]:[256,256];
  const isPic=b=>/^(\x89PNG|\xff\xd8\xff|GIF8|BM|RIFF|\0\0\x01\0)/.test(b.toString('latin1',0,8))||/ftyp/.test(b.toString('latin1',4,8))||/<svg/i.test(b.toString('utf8',0,4000)), BLOBS={}; URL.createObjectURL=b=>{ const u='blob:'+Object.keys(BLOBS).length; BLOBS[u]=b; return u; }; URL.revokeObjectURL=()=>{};
  class Picture{ constructor(){ this.width=this.height=this.naturalWidth=this.naturalHeight=0; this._w=[]; } get src(){ return this._s; } set src(u){ this._s=u; setImmediate(async()=>{ try{ const b=/^data:/.test(u)?Buffer.alloc(0):BLOBS[u]?Buffer.from(await BLOBS[u].arrayBuffer()):fs.readFileSync(file(u)); if(!/^data:/.test(u)&&!isPic(b)) throw new Error('not an image'); [this.width,this.height]=sizeOf(b); this.naturalWidth=this.width; this.naturalHeight=this.height; this.ok=true; if(this.onload) this.onload(); }catch(e){ this.ok=false; if(this.onerror) this.onerror(e); } this._w.forEach(f=>f()); }); }
    decode(){ return new Promise((y,n)=>{ const f=()=>this.ok?y():n(new Error(`${this._s}: not an image or missing`)); if(this.ok!==undefined) f(); else this._w.push(f); }); } }
  class Xhr{ open(m,u){ this.u=u; } send(){ setImmediate(()=>{ try{ const b=fs.readFileSync(file(this.u)); this.status=200; this.response=this.responseType==='arraybuffer'?b.buffer.slice(b.byteOffset,b.byteOffset+b.length):this.responseType==='blob'?new Blob([b]):b.toString('utf8'); this.responseText=this.responseType?undefined:this.response; this.onload&&this.onload(); }catch(e){ this.onerror&&this.onerror(e); } }); } }
  const said=[], log=globalThis.console, G={window:globalThis,self:globalThis,Image:Picture,XMLHttpRequest:Xhr,Path2D:class{ addPath(){} moveTo(){} lineTo(){} closePath(){} },ImageData:class{ constructor(d,w,h){ if(typeof d==='number'){ h=w; w=d; d=new Uint8ClampedArray(w*h*4); } this.data=d; this.width=w; this.height=h||d.length/4/w; } },document:{createElement:el,createElementNS:el,getElementById:n=>n==='hud'?hudEl:el(),querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},body:el(),head:el(),documentElement:el(),fonts:{add(){},ready:Promise.resolve(),load:async()=>[],check:()=>true}},
    location:{search:'',hash:'',href:'file://'+dir+'/render.html'},addEventListener(){},requestAnimationFrame:f=>setTimeout(f,0),devicePixelRatio:1,W:1920,H:1080,FRAME:{i:0,n:1,t:0,u:0},FontFace:class{ constructor(n,d){ this.d=d; OWN.add(String(n).replace(/["']/g,'').toLowerCase()); } load(){ return !this.d||typeof this.d==='string'||/^(\0\x01\0\0|OTTO|wOFF|wOF2|true|ttcf)/.test(Buffer.from(this.d).toString('latin1',0,4))?Promise.resolve(this):Promise.reject(new Error('unknown format')); } },CSS:{supports:(p,v)=>!/color/.test(p)||cssOf(v)!==null,escape:String},XMLSerializer:class{ serializeToString(){ return ''; } },createImageBitmap:async im=>({width:im.width||256,height:im.height||256,close(){}}),getComputedStyle:()=>new Proxy({},{get:(o,k)=>k==='getPropertyValue'?()=>'':''}),console:{...log,log(){},info(){},warn:(...a)=>said.push(a.join(' ')),error:(...a)=>said.push(a.join(' '))}};
  for(const k in G) Object.defineProperty(globalThis,k,{value:G[k],writable:true,configurable:true});
  const late=[]; for(const k of ['uncaughtException','unhandledRejection']) process.on(k,e=>late.push(e)); // errors out of any try: told with the scene, the next ones go on
  const fail=(scene,e,code='code')=>{ const s=String(e&&e.stack||e), m=/((?:scenes?|game)[\w.]*\.js):(\d+)/.exec(s)||/(\w+\.js):(\d+)/.exec(s), what=String(e&&e.message||e), text=m&&m[1].startsWith('scene')?(read(m[1]).split('\n')[m[2]-1]||'').trim().slice(0,90):''; return {level:'error',code,object:m?`${m[1]}:${m[2]}`:'',other:null,number:0,px:0,at:null,world:null,more:0,line:`error ${scene} ${code}: ${m?`${m[1]}:${m[2]} `:''}${what}${text?` -> \`${text}\``:''}`}; };
  const html=read('render.html'), files=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]).filter(f=>f!=='inspect.js'&&fs.existsSync(path.join(dir,f))); let broken=null; const DOM0=new Set(Object.getOwnPropertyNames(globalThis));
  // `const f=(S, ...)=>` of a game: `var`, so that the recorder can wrap it as the functions of the templates
  for(const f of files) try{ const own=new Set(Object.getOwnPropertyNames(globalThis)), txt=read(f), twice=[...txt.matchAll(/^const (\w+)=(?:\(S\b|S=>)/gm)].find(m=>(own.has(m[1])&&!DOM0.has(m[1]))||/^(top|window|document|location)$/.test(m[1])); if(twice) throw Object.assign(new Error(`'${twice[1]}' has already been declared in a file of the templates: the page does not load, give it another name`),{stack:`${f}:${txt.slice(0,twice.index).split('\n').length}`});
    vm.runInThisContext(read(f).replace(/^const (\w+)=(\(S\b|S=>)/gm,'var $1=$2'),{filename:f}); }catch(e){ broken=fail('*',e); if(!/\.js:\d/.test(broken.line)) broken.line=`error * code: ${f} ${e.message}`; break; }
  if(broken){ out({scene:'*',finds:[broken],objects:0,build:0,ms:0}); return; }
  const SC=vm.runInThisContext('SCENES'), I=vm.runInThisContext('('+fs.readFileSync(__filename,'utf8').match(/const INSPECT=([\s\S]*?\n\}\)\(\));/)[1]+')',{filename:'inspect.js'}); globalThis.INSPECT=I; I.hook(globalThis);
  const LN=vm.runInThisContext('typeof LINTS!=="undefined"?LINTS:[]'), lintP=vm.runInThisContext('typeof lintP==="function"?lintP:null'), src={}; for(const f of files) if(/^(scenes?|game)/.test(f)) src[f]=read(f).split('\n'); I.source(src);
  for(const n of all.length?all:Object.keys(SC)){ if(!SC[n]){ out({scene:n,finds:[fail(n,new Error(vm.runInThisContext('nameHelp')('scene',n,Object.keys(SC))),'name')],objects:0,build:0,ms:0}); continue; }
    I.reset(); LN.length=0; said.length=0; late.length=0; const t0=performance.now(); let t1=t0, c1=null; try{ const sc=await SC[n](0); t1=performance.now(); c1=process.cpuUsage(); if(!sc||!sc.S||!sc.P||!sc.P.cam) throw new Error('the scene gives no {S, P:{cam}}'); if(lintP) lintP(sc.P);
      if(show){ out({scene:n,list:I.describe(sc.S,sc.P,src)}); continue; } if(pair){ out({scene:n,pair:I.overlap(sc.S,...(pair.length===2?pair:[pair]))}); continue; }
      const r=I.run(sc,{src,all:every,budget}); hudEl.style.height=page.height=Math.round(r.V.H); let html=''; const F=[], add=(level,code,text)=>F.push({level,code,object:'',other:null,number:0,px:0,at:null,world:null,more:0,line:`${level} ${n} ${code}: ${text}`});
      if(sc.hud) try{ html=sc.hud({project:p=>r.V.px(p),cam:r.V.cam,W:1920,H:Math.round(r.V.H),src:page}); }catch(e){ const f=fail(n,e,'hud'); if(!/, write '|^no /.test(e.message)) f.level='info'; F.push(f); }
      await new Promise(f=>setImmediate(f)); for(const e of late.splice(0)){ const f=fail(n,e,'hud'); if(!/^(scenes?|game)/.test(f.object)) f.level='info'; F.push(f); } // what it does later (juice.js): an error of a template here is one of this rough page
      const theme=vm.runInThisContext('typeof hudTheme==="function"?hudTheme:null'); if(typeof html==='string'&&html) try{ r.finds.push(...I.checkHud(r.C,(theme?theme(sc.theme||'flat',sc.themeOver||{}):'')+html,cssOf)); }catch(e){ add('info','hud',`its boxes are not checked: ${e.message}`); }
      F.push(...I.plain(n,r.finds,r.V));
      for(const l of LN) if(!r.finds.some(f=>f.code===l.code&&l.code==='metal')) add('warning',l.code,l.what+(l.fix?' -> '+l.fix:'')); for(const l of new Set(said)) if(FC===null&&/not installed/.test(l)) add('info','engine',`${l.replace(/ (is )?not installed.*/,'')}: not checked, no fc-list here`); else add(/yours to check/.test(l)?'info':'warning','engine',l); const K={error:0,warning:1,info:2}; F.sort((a,b)=>K[a.level]-K[b.level]);
      out({scene:n,finds:F,objects:r.O.length,left:r.left,kind:r.kind,medium:r.medium,build:Math.round(t1-t0),ms:Math.round(performance.now()-t1),cpu:Math.round((u=>u.user+u.system)(process.cpuUsage(c1))/1000),steps:r.ms.map(Math.round)}); }catch(e){ out({scene:n,finds:[fail(n,e)],objects:0,build:Math.round(performance.now()-t0),ms:0}); } }
})().catch(e=>{ require('fs').writeSync(2,String(e&&e.stack||e)+'\n'); process.exitCode=2; });
