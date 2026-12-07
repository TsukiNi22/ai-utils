'use strict';
// =====================================================================
//  Mini WebGL2 engine for fake game screenshots and concept renders
//  styles: flat (matte low-poly), toon, pixel, real (PBR + procedural surfaces + SSAO + volumetrics)
// =====================================================================

// ---------- RNG / noise ----------
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
let RNG = mulberry32(1);
function seed(s){ RNG = mulberry32(s); }
function rnd(a=0,b=1){ return a+(b-a)*RNG(); }
function rndi(a,b){ return Math.floor(rnd(a,b+1)); }
function pick(a){ return a[Math.floor(RNG()*a.length)]; }
function hash3(x,y,z){ let h=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791))|0; h=Math.imul(h^(h>>>13),1274126177); h^=h>>>16; return (h>>>0)/4294967295; }
function vnoise(x,y,z){
  const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z);
  const xf=x-xi,yf=y-yi,zf=z-zi;
  const u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf),w=zf*zf*(3-2*zf);
  const L=(a,b,t)=>a+(b-a)*t;
  const c=(i,j,k)=>hash3(xi+i,yi+j,zi+k);
  return L(L(L(c(0,0,0),c(1,0,0),u),L(c(0,1,0),c(1,1,0),u),v),L(L(c(0,0,1),c(1,0,1),u),L(c(0,1,1),c(1,1,1),u),v),w);
}
function fbm(x,y,z,o=5){ let s=0,a=0.5,f=1,n=0; for(let i=0;i<o;i++){ s+=a*vnoise(x*f,y*f,z*f); n+=a; f*=2.03; a*=0.5; } return s/n; }

// ---------- vectors ----------
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.hypot(a[0],a[1],a[2]);
const norm=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l];};
const lerp3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];

// ---------- colors / materials ----------
// material: '#hex' | [r,g,b] | {c, e: emissive 0-1, a: alpha, j: color variation per face,
//   r: roughness 0-1 (0.65), m: metal 0-1 (0), p: surface pattern (name or id), g: grime 0-1, s: pattern tile size in m (1),
//   L: tiny greeble lights on/off (on by default with p:'greeble'), w: wear 0-1 (chipped paint, worn edges, streaks),
//   tri: triplanar pattern from the world position (true or tiles per m; terrains, rocks: no stretching), tex: name of a texture of S.texture(),
//   shield: energy shield (fresnel glow, in an 'add' or 'alpha' batch)}
//   - r, m, p, g, s, L, w, tri are used by the 'real' style only; tex by every style
const PATS={none:0,panels:1,greeble:2,grate:3,fabric:4,suit:4,rust:5,skin:6,rock:7,hex:8,stripes:9,hair:10};
function hex(h){ h=h.replace('#',''); return [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255]; }
function MAT(x){
  if(typeof x==='string') return {c:hex(x),e:0,a:1,j:0,r:0.65,m:0,p:0,g:0,s:1,L:0,w:0,tri:0,tex:null};
  if(Array.isArray(x)) return {c:x,e:0,a:1,j:0,r:0.65,m:0,p:0,g:0,s:1,L:0,w:0,tri:0,tex:null};
  const c = typeof x.c==='string'?hex(x.c):x.c;
  const p = typeof x.p==='string'?(PATS[x.p]||0):(x.p||0);
  return {c, e:x.e||0, a:(x.a===undefined?1:x.a), j:x.j||0, r:(x.r===undefined?0.65:x.r), m:x.m||0, p, g:x.g||0, s:x.s||1,
    L:(x.L===undefined?(p===2?1:0):(x.L?1:0)), w:x.w||0, tri:x.tri?(x.tri===true?0.5:+x.tri):0, tex:x.tex||null, shield:x.shield?1:0};
}
const shade=(m,k)=>{ m=MAT(m); return {...m,c:m.c.map(v=>Math.min(1,v*k))}; };
const patCode=m=>(m.p||m.g)?(m.p||0)+Math.min(m.g||0,1)*0.49+(m.L?0.5:0):0;
const linCol=c=>{ c=typeof c==='string'?hex(c):c; return c.map(v=>Math.pow(v,2.2)); };

// ---------- matrices (column-major) ----------
const M4={
  I(){const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m;},
  mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;},
  T(x,y,z){const m=M4.I();m[12]=x;m[13]=y;m[14]=z;return m;},
  S(x,y,z){const m=M4.I();m[0]=x;m[5]=y;m[10]=z;return m;},
  RX(a){const c=Math.cos(a),s=Math.sin(a),m=M4.I();m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;},
  RY(a){const c=Math.cos(a),s=Math.sin(a),m=M4.I();m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;},
  RZ(a){const c=Math.cos(a),s=Math.sin(a),m=M4.I();m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m;},
  persp(fovy,asp,n,f){const t=1/Math.tan(fovy/2),m=new Float32Array(16);m[0]=t/asp;m[5]=t;m[10]=(f+n)/(n-f);m[11]=-1;m[14]=2*f*n/(n-f);return m;},
  ortho(l,r,b,t,n,f){const m=M4.I();m[0]=2/(r-l);m[5]=2/(t-b);m[10]=-2/(f-n);m[12]=-(r+l)/(r-l);m[13]=-(t+b)/(t-b);m[14]=-(f+n)/(f-n);return m;},
  lookAt(e,c,up){const z=norm(sub(e,c)),x=norm(cross(up,z)),y=cross(z,x);const m=M4.I();
    m[0]=x[0];m[4]=x[1];m[8]=x[2];m[1]=y[0];m[5]=y[1];m[9]=y[2];m[2]=z[0];m[6]=z[1];m[10]=z[2];
    m[12]=-dot(x,e);m[13]=-dot(y,e);m[14]=-dot(z,e);return m;},
  xp(m,p){return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];},
  xv(m,p){return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2],m[1]*p[0]+m[5]*p[1]+m[9]*p[2],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]];},
  // basis from axes
  basis(x,y,z,o){const m=M4.I();m[0]=x[0];m[1]=x[1];m[2]=x[2];m[4]=y[0];m[5]=y[1];m[6]=y[2];m[8]=z[0];m[9]=z[1];m[10]=z[2];m[12]=o[0];m[13]=o[1];m[14]=o[2];return m;}
};
function xform(pos=[0,0,0],rot=[0,0,0],scl=1){
  const d=Math.PI/180; let m=M4.T(pos[0],pos[1],pos[2]);
  m=M4.mul(m,M4.RY(rot[1]*d)); m=M4.mul(m,M4.RX(rot[0]*d)); m=M4.mul(m,M4.RZ(rot[2]*d));
  const s=Array.isArray(scl)?scl:[scl,scl,scl]; return M4.mul(m,M4.S(s[0],s[1],s[2]));
}
// frame with y along a->b (for tubes, limbs, beams)
function segFrame(a,b){ const d=sub(b,a), L=len(d); const y=mul(d,1/(L||1));
  const x=Math.abs(y[1])<0.9?norm(cross(y,[0,1,0])):norm(cross(y,[1,0,0])); const z=cross(x,y); return {m:M4.basis(x,y,z,lerp3(a,b,0.5)),L}; }

// ---------- convex hull (small point clouds) ----------
function hull3(pts){
  // remove duplicates
  const P=[]; for(const p of pts){ if(!P.some(q=>Math.abs(q[0]-p[0])+Math.abs(q[1]-p[1])+Math.abs(q[2]-p[2])<1e-7)) P.push(p); }
  const n=P.length; let size=0; for(const p of P) size=Math.max(size,Math.abs(p[0]),Math.abs(p[1]),Math.abs(p[2]));
  const eps=1e-5*Math.max(size,1e-3); const faces=[]; const planes=[];
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){
    let nn=cross(sub(P[j],P[i]),sub(P[k],P[i])); const l=len(nn); if(l<1e-12) continue; nn=mul(nn,1/l);
    let d=dot(nn,P[i]); let pos=0,neg=0;
    for(let m=0;m<n;m++){ const s=dot(nn,P[m])-d; if(s>eps) pos++; else if(s<-eps) neg++; if(pos&&neg) break; }
    if(pos&&neg) continue;
    if(pos>0){ nn=mul(nn,-1); d=-d; }
    if(planes.some(q=>dot(q.n,nn)>0.99999&&Math.abs(q.d-d)<eps*10)) continue;
    planes.push({n:nn,d});
    const cop=P.filter(p=>Math.abs(dot(nn,p)-d)<=eps*2);
    const c=mul(cop.reduce((a,b)=>add(a,b),[0,0,0]),1/cop.length);
    let u=norm(sub(cop[0],c)); const v=cross(nn,u);
    cop.sort((a,b)=>Math.atan2(dot(sub(a,c),v),dot(sub(a,c),u))-Math.atan2(dot(sub(b,c),v),dot(sub(b,c),u)));
    faces.push(cop);
  }
  return faces;
}

// ---------- 5x7 pixel font ----------
const FONT={
 'A':['01110','10001','10001','11111','10001','10001','10001'],'B':['11110','10001','10001','11110','10001','10001','11110'],
 'C':['01111','10000','10000','10000','10000','10000','01111'],'D':['11110','10001','10001','10001','10001','10001','11110'],
 'E':['11111','10000','10000','11110','10000','10000','11111'],'É':['00010','11111','10000','11110','10000','10000','11111'],
 'F':['11111','10000','10000','11110','10000','10000','10000'],'G':['01111','10000','10000','10011','10001','10001','01111'],
 'H':['10001','10001','10001','11111','10001','10001','10001'],'I':['11111','00100','00100','00100','00100','00100','11111'],
 'K':['10001','10010','10100','11000','10100','10010','10001'],'L':['10000','10000','10000','10000','10000','10000','11111'],
 'M':['10001','11011','10101','10101','10001','10001','10001'],'N':['10001','11001','10101','10011','10001','10001','10001'],
 'O':['01110','10001','10001','10001','10001','10001','01110'],'Ô':['00100','01010','01110','10001','10001','10001','01110'],'P':['11110','10001','10001','11110','10000','10000','10000'],
 'R':['11110','10001','10001','11110','10100','10010','10001'],'S':['01111','10000','10000','01110','00001','00001','11110'],
 'T':['11111','00100','00100','00100','00100','00100','00100'],'U':['10001','10001','10001','10001','10001','10001','01110'],
 'V':['10001','10001','10001','10001','10001','01010','00100'],'Y':['10001','10001','01010','00100','00100','00100','00100'],
 '.':['00000','00000','00000','00000','00000','01100','01100'],'-':['00000','00000','00000','11111','00000','00000','00000'],
 ' ':['00000','00000','00000','00000','00000','00000','00000'],'0':['01110','10011','10101','10101','11001','10001','01110'],
 '1':['00100','01100','00100','00100','00100','00100','01110'],'2':['01110','10001','00001','00110','01000','10000','11111'],
 '3':['11110','00001','00001','01110','00001','00001','11110'],'4':['10010','10010','10010','11111','00010','00010','00010'],
 '7':['11111','00001','00010','00100','01000','01000','01000'],'#':['01010','11111','01010','01010','11111','01010','00000'],
 'J':['00111','00010','00010','00010','00010','10010','01100'],'Q':['01110','10001','10001','10001','10101','10010','01101'],
 'W':['10001','10001','10001','10101','10101','10101','01010'],'X':['10001','10001','01010','00100','01010','10001','10001'],
 'Z':['11111','00001','00010','00100','01000','10000','11111'],'5':['11111','10000','11110','00001','00001','10001','01110'],
 '6':['00110','01000','10000','11110','10001','10001','01110'],'8':['01110','10001','10001','01110','10001','10001','01110'],
 '9':['01110','10001','10001','01111','00001','00010','01100'],':':['00000','01100','01100','00000','01100','01100','00000'],
 '!':['00100','00100','00100','00100','00100','00000','00100'],'?':['01110','10001','00001','00010','00100','00000','00100'],
 '/':['00001','00001','00010','00100','01000','10000','10000'],'+':['00000','00100','00100','11111','00100','00100','00000'],
 "'":['00100','00100','01000','00000','00000','00000','00000'],'(':['00010','00100','01000','01000','01000','00100','00010'],
 ')':['01000','00100','00010','00010','00010','00100','01000'],',':['00000','00000','00000','00000','01100','00100','01000'],
 '%':['11001','11010','00010','00100','01000','01011','10011'],'=':['00000','00000','11111','00000','11111','00000','00000']
};
const FONT_WARNED=new Set();

// ---------- geometry batch (indexed, 18 floats per vertex) ----------
// vertex: pos3 nrm3 col3 emissive alpha uv2 rough metal pattern wear special (1 triplanar, 16+k texture slot k)
const VF=18;
class Batch{
  constructor(mode,opts){ this.mode=mode; this.opts=opts; this.v=new Float32Array(VF*4096); this.nv=0; this.i=new Uint32Array(4096*3); this.ni=0; }
  get data(){ return {length:this.ni*11}; } // old API: data.length/33 = triangles
  vert(p,n,c,e,a,u,v,r,m,pt,w=0,sp=0){
    if((this.nv+1)*VF>this.v.length){ const nb=new Float32Array(this.v.length*2); nb.set(this.v); this.v=nb; }
    const o=this.nv*VF, V=this.v; V[o]=p[0];V[o+1]=p[1];V[o+2]=p[2];V[o+3]=n[0];V[o+4]=n[1];V[o+5]=n[2];V[o+6]=c[0];V[o+7]=c[1];V[o+8]=c[2];
    V[o+9]=e;V[o+10]=a;V[o+11]=u;V[o+12]=v;V[o+13]=r;V[o+14]=m;V[o+15]=pt;V[o+16]=w;V[o+17]=sp; return this.nv++;
  }
  tri(a,b,c){ if(this.ni+3>this.i.length){ const nb=new Uint32Array(this.i.length*2); nb.set(this.i); this.i=nb; } this.i[this.ni++]=a; this.i[this.ni++]=b; this.i[this.ni++]=c; }
}

// planar uv of a point from the dominant axis of a normal
function planarUV(p,n){ const ax=Math.abs(n[0]),ay=Math.abs(n[1]),az=Math.abs(n[2]);
  if(ax>=ay&&ax>=az) return [p[2]*Math.sign(n[0]||1),p[1]]; if(ay>=az) return [p[0],p[2]*Math.sign(n[1]||1)]; return [-p[0]*Math.sign(n[2]||1),p[1]]; }

// ---------- water and particles helpers (shared by the Builder and the scenes) ----------
// sea state -> Gerstner wave list [[dx, dz, amplitude, wavelength], ...] for a water batch (opts.waves)
// o: {wind: [x, z] direction (where the waves go), h: wave height in m (0.3 calm .. 2 rough .. 6 storm), n: count 3-8 (6), len: longest wavelength (h*18), seed}
function seaWaves(o={}){ const w=o.wind||[1,0.35], a0=Math.atan2(w[1],w[0]), h=o.h===undefined?0.8:o.h, n=Math.min(o.n||6,8), L0=o.len||Math.max(4,h*18);
  const r=mulberry32(o.seed||7), out=[];
  for(let i=0;i<n;i++){ const f=i/(n-1||1); const a=a0+(r()-0.5)*(0.35+f*1.6), L=L0*Math.pow(0.55,i)*(0.85+r()*0.3);
    out.push([+Math.cos(a).toFixed(4),+Math.sin(a).toFixed(4),+(h*0.5*Math.pow(0.62,i)).toFixed(4),+L.toFixed(3)]); }
  return out; }
// the same Gerstner sum as the water shader, at world (x, z) and time t: {p: displaced surface point, y, n: normal, J: folding (< 0.4 = breaking crest)}
// the surface point is found by 2 fixed-point steps (the waves also move the water sideways)
function waveAt(waves,x,z,t=0,q=0.6,y0=0){ const nw=Math.min(waves.length,8); const sum=(px,pz)=>{ let dx=0,dy=0,dz=0,nx=0,ny=1,nz=0,J=1;
    for(let i=0;i<nw;i++){ const [Dx,Dz,A,L]=waves[i]; const k=2*Math.PI/L, w=Math.sqrt(9.81*k), ph=k*(Dx*px+Dz*pz)-w*t+i*1.7, S=Math.sin(ph), C=Math.cos(ph);
      const Q=q/(k*A*nw+1e-4), WA=k*A; dx+=Q*A*Dx*C; dy+=A*S; dz+=Q*A*Dz*C; nx-=Dx*WA*C; ny-=Q*WA*S; nz-=Dz*WA*C; J-=Q*WA*S; }
    return {dx,dy,dz,n:norm([nx,ny,nz]),J}; };
  let px=x, pz=z, r=sum(px,pz); for(let k=0;k<2;k++){ px=x-r.dx; pz=z-r.dz; r=sum(px,pz); }
  return {p:[x,y0+r.dy,z],y:y0+r.dy,n:r.n,J:r.J}; }
// value of a curve over life u (0..1): a number, a color ('#hex' or [r,g,b]) or a list of them spread evenly (linear between)
function curveAt(c,u,isCol=false){ if(c===undefined||c===null||typeof c==='string'||typeof c==='number') return c; if(isCol&&typeof c[0]==='number') return c;
  if(c.length===1) return c[0]; const f=Math.min(Math.max(u,0),1)*(c.length-1), i=Math.min(Math.floor(f),c.length-2), t=f-i, a=c[i], b=c[i+1];
  if(typeof a==='number') return a+(b-a)*t; return lerp3(typeof a==='string'?hex(a):a,typeof b==='string'?hex(b):b,t); }
// ---------- scene builder ----------
class Builder{
  constructor(){ this.batches={}; this.order=[]; this.stack=[M4.I()]; this.decals=[]; this.lights=[]; this.textures=[]; this.protos={}; this.heats=[]; this.parts=[]; this.use('main'); }
  // texture slot (up to 4): src = an Image / canvas / ImageBitmap (load files with loadImage of assets.js); o: {repeat (true), srgb (true)}
  texture(name,src,o={}){ let i=this.textures.findIndex(t=>t.name===name); if(i<0){ if(this.textures.length>=4){ console.warn(`texture '${name}': 4 textures at most, ignored`); return this; } i=this.textures.length; this.textures.push({}); }
    this.textures[i]={name,src,repeat:o.repeat!==false}; return this; }
  special(m){ if(m.tex){ const i=this.textures.findIndex(t=>t.name===m.tex); if(i>=0) return 16+i; if(!this.warnTex){ this.warnTex=1; console.warn(`material tex '${m.tex}': no such S.texture(), drawn without it`); } }
    return m.tri?1+Math.min(Math.max(m.tri,0.01),8)/8*0.99:m.shield?2:0; }
  // textured quad (uv 0..1 over the whole quad, XY plane facing +Z): posters, screens, cut-out images in the scene; o: {e emissive, a, back: also the back face}
  texQuad(w,h,name,o={}){ const m={...MAT({c:o.c||'#ffffff',e:o.e||0,a:o.a===undefined?1:o.a,r:o.r===undefined?0.8:o.r}),tex:name};
    const P=[[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0]].map(q=>this.wp(q)), U=[[0,0],[1,0],[1,1],[0,1]];
    this.triW(P[0],P[1],P[2],m,null,[U[0],U[1],U[2]]); this.triW(P[0],P[2],P[3],m,null,[U[0],U[2],U[3]]);
    if(o.back){ this.triW(P[0],P[2],P[1],m,null,[U[0],U[2],U[1]]); this.triW(P[0],P[3],P[2],m,null,[U[0],U[3],U[2]]); } return this; }
  // ----- instancing: build a model once (proto), then stamp copies (inst) - much faster to build than calling the model again -----
  // fn(S) draws the model at the origin into any batches; o.lod: [[distance, fnLow], ...] cheaper versions used beyond each distance (needs S.eye)
  proto(name,fn,o={}){ const mk=f=>{ const T=new Builder(); T.textures=this.textures; seed(o.seed||1); f(T); return T; };
    this.protos[name]={levels:[{d:0,T:mk(fn)},...(o.lod||[]).map(([d,f])=>({d,T:mk(f)}))]}; return this; }
  inst(name,pos,rot=[0,0,0],scl=1){ const P=this.protos[name]; if(!P) throw new Error(`inst: no proto '${name}' (S.proto first)`);
    this.push(pos,rot,scl); const M=this.M; const wp=this.wp([0,0,0]); let L=P.levels[0];
    if(this.eye){ const d=len(sub(wp,this.eye)); for(const l of P.levels) if(d>=l.d) L=l; }
    const sx=Math.hypot(M[0],M[1],M[2]), sy=Math.hypot(M[4],M[5],M[6]), sz=Math.hypot(M[8],M[9],M[10]);
    for(const bn of L.T.order){ const src=L.T.batches[bn]; if(!src.ni) continue; this.use(bn,src.mode,src.opts); const B=this.cur, base=B.nv;
      for(let k=0;k<src.nv;k++){ const o=k*VF, V=src.v; const p=M4.xp(M,[V[o],V[o+1],V[o+2]]); const n=norm(M4.xv(M,[V[o+3]/sx/sx,V[o+4]/sy/sy,V[o+5]/sz/sz]));
        B.vert(p,n,[V[o+6],V[o+7],V[o+8]],V[o+9],V[o+10],V[o+11],V[o+12],V[o+13],V[o+14],V[o+15],V[o+16],V[o+17]); }
      for(let k=0;k+2<src.ni;k+=3) B.tri(base+src.i[k],base+src.i[k+1],base+src.i[k+2]); }
    for(const l of L.T.lights) this.lights.push({...l,p:M4.xp(M,l.p)});
    this.pop(); this.use('main'); return this; }
  // ----- area / spot lights -----
  // soft area light (softbox, window, screen): an emissive panel w x h facing its local +Z + a sphere light of the same size (soft highlights)
  areaLight(w,h,col,power=4,range=12,o={}){ this.quad(w,h,{c:col,e:1}); const r=Math.max(w,h)/2;
    return this.light([0,0,Math.min(w,h)*0.25],col,power,range,{...o,size:r,dir:M4.xv(this.M,[0,0,1]),cone:o.cone===undefined?170:o.cone}); }
  // spot light at pos aiming at target (local points): cone (full angle, degrees), o: {soft 0..1 edge, shadow: true (shadow map), vol, flicker}
  spot(pos,target,col,power=3,range=20,cone=40,o={}){ const d=norm(sub(this.wp(target),this.wp(pos)));
    return this.light(pos,col,power,range,{...o,dir:d,cone}); }
  // heat haze region (local center, radius m, k strength): distorts the image there (fires, exhausts, explosions)
  heat(pos,r=1,k=1){ this.heats.push({p:this.wp(pos),r,k}); return this; }
  // ----- water: ocean, river, floating things -----
  // ocean surface (a water batch with a grid denser near o.c / S.eye): o: {y 0, size 600, res 150, c: center [x, z], waves (list) or the sea state
  //   {h, wind, storm 0..1, n, seed} for seaWaves, q (wave sharpness 0.6), deep, abs, foamCol, foam, clarity, ripple, spray: count of spray puffs on the crests near o.c (0),
  //   name 'sea'}; the water uses the shared transform-free world space; P.t animates it (and the spray)
  ocean(o={}){ const y=o.y||0, size=o.size||600, res=o.res||150, st=o.storm||0, h=o.h===undefined?0.6+st*4:o.h;
    const waves=o.waves||seaWaves({h,wind:o.wind,n:o.n,seed:o.seed}); const ctr=o.c||(this.eye?[this.eye[0],this.eye[2]]:[0,0]);
    const deep=o.deep||lerp3([0.02,0.11,0.14],[0.035,0.07,0.075],st);
    const opts={y,waves,q:o.q===undefined?0.55+st*0.25:o.q,storm:st,deep,abs:o.abs,foamCol:o.foamCol,foam:o.foam===undefined?1:o.foam,clarity:o.clarity,ripple:o.ripple,sea:true};
    if(st>0&&!o.abs) opts.abs=[0.38,0.09,0.05].map(v=>v+st*0.55); // storm water is churned and full of bubbles: grey extinction
    if(o.clarity===undefined&&st>0) opts.clarity=1/(1+st*1.5);
    this.use(o.name||'sea','water',opts); const B=this.cur, base=B.nv; const col=[0.02,0.08,0.1];
    const g=u=>{ const v=u*2-1; return Math.sign(v)*Math.pow(Math.abs(v),2.2)*size/2; };
    for(let j=0;j<=res;j++) for(let i=0;i<=res;i++) B.vert([ctr[0]+g(i/res),y,ctr[1]+g(j/res)],[0,1,0],col,0,1,i/res,j/res,0.05,0,0);
    for(let j=0;j<res;j++) for(let i=0;i<res;i++){ const a=base+j*(res+1)+i; B.tri(a,a+res+1,a+1); B.tri(a+1,a+res+1,a+res+2); }
    // skirt: the border of the grid stretched out to the horizon (o.far, 30 km), so the sea meets the sky
    const far=o.far||30000, R1=res+1, ring=[]; for(let i=0;i<res;i++) ring.push(i); for(let j=0;j<res;j++) ring.push(j*R1+res); for(let i=res;i>0;i--) ring.push(res*R1+i); for(let j=res;j>0;j--) ring.push(j*R1);
    const sb=B.nv; for(const k of ring){ const o2=(base+k)*VF, x=B.v[o2]-ctr[0], z=B.v[o2+2]-ctr[1], L=Math.hypot(x,z)||1; B.vert([ctr[0]+x/L*far,y,ctr[1]+z/L*far],[0,1,0],col,0,1,0,0,0.05,0,0); }
    for(let q=0;q<ring.length;q++){ const a=base+ring[q], b2=base+ring[(q+1)%ring.length], c=sb+q, d=sb+(q+1)%ring.length; B.tri(a,b2,c); B.tri(b2,d,c); }
    this.sea={waves,q:opts.q,y}; this.use('main');
    if(o.spray) this.seaSpray({n:o.spray,c:ctr,r:o.sprayR||Math.min(size/4,60+h*12),storm:st,t:o.t||0});
    return this; }
  // spray / mist puffs and droplets on the breaking crests of the last ocean (o: {n, c center [x, z], r radius, storm, t time, seed})
  seaSpray(o={}){ if(!this.sea) return this; const {waves,q,y}=this.sea, r=mulberry32(o.seed||11), N=o.n||300, R=o.r||60, c=o.c||[0,0], st=o.storm||0;
    let tries=0, made=0; while(made<N&&tries<N*25){ tries++; const a=r()*Math.PI*2, d=Math.sqrt(r())*R; const x=c[0]+Math.cos(a)*d, z=c[1]+Math.sin(a)*d;
      const w=waveAt(waves,x,z,o.t||0,q,y); if(w.J>0.42+st*0.2) continue; made++; const k=1-Math.min(w.J,1);
      const up=0.2+r()*(0.8+st*1.6)*k, s=0.35+r()*(0.7+st*1.1)*k;
      this.part([x+(r()-0.5)*s,w.y+up,z+(r()-0.5)*s],{kind:'smoke',s,c:'#f4f8fa',a:(0.1+0.3*k)*(0.5+r()*0.5),lit:1,soft:1.2,seed:r()*99});
      if(r()<0.5) this.part([x,w.y+up*0.6,z],{kind:'rain',s:0.03+r()*0.04,c:'#e8f2f5',a:0.7,vel:[(r()-0.5)*2,1.5+r()*3,(r()-0.5)*2],stretch:0.06,seed:r()*99}); }
    return this; }
  // a point on the last ocean at world (x, z) (with the time t of the frame): {p, y, n, J}
  waveAt(x,z,t=0){ return this.sea?waveAt(this.sea.waves,x,z,t,this.sea.q,this.sea.y):{p:[x,0,z],y:0,n:[0,1,0],J:1}; }
  // draw fn(S) floating on the last ocean at world (x, z): lifted and tilted with the waves; o: {yaw (degrees), k 0..1 (how much it follows the slope),
  //   L length / B beam of the hull (m, 0: a point): the height and the tilt come from its bow, stern and sides, so a long boat rides the waves instead of sinking in one, dy, t}
  floatOn(x,z,fn,o={}){ const k=o.k===undefined?0.7:o.k, t=o.t||0, L=o.L||0, B=o.B||L*0.3, ya=(o.yaw||0)*Math.PI/180;
    const f=[Math.sin(ya),0,Math.cos(ya)], s=[Math.cos(ya),0,-Math.sin(ya)], at=(a,b)=>this.waveAt(x+f[0]*a+s[0]*b,z+f[2]*a+s[2]*b,t).y;
    let y, n; if(L>0){ const yb=at(L*0.45,0), ys=at(-L*0.45,0), yp=at(0,-B*0.5), yr=at(0,B*0.5), yc=at(0,0); y=(yb+ys+yp+yr)*0.2+yc*0.2;
      const fw=norm([f[0]*L*0.9,yb-ys,f[2]*L*0.9]), sw=norm([s[0]*B,yr-yp,s[2]*B]); n=norm(cross(sw,fw)); if(n[1]<0) n=mul(n,-1); }
    else { const w=this.waveAt(x,z,t); y=w.y; n=w.n; }
    n=norm(lerp3([0,1,0],n,k)); const rx=Math.atan2(n[2],n[1])*180/Math.PI, rz=-Math.atan2(n[0],n[1])*180/Math.PI;
    this.push([x,y+(o.dy||0),z],[rx,0,rz]); this.push([0,0,0],[0,o.yaw||0,0]); fn(this); this.pop(); this.pop(); return this; }
  // river / stream: a water ribbon along path (world points [x, y, z]), width w (number or [start, end]); o: {flow speed 1.2, abs, deep, clarity, foam, waves (small ripples by default), name}
  river(path,w=4,o={}){ const fl=o.flow===undefined?1.2:o.flow; const d=norm(sub(path[path.length-1],path[0]));
    const opts={y:o.y,sea:false,waves:o.waves||[[d[0],d[2],0.03,1.6],[d[2],-d[0],0.02,0.9]],q:0.3,flow:[d[0]*fl,d[2]*fl],abs:o.abs||[0.5,0.18,0.12],deep:o.deep||[0.03,0.07,0.06],clarity:o.clarity||1,foam:o.foam===undefined?1:o.foam,ripple:o.ripple||1.4};
    this.use(o.name||'river'+(this._rv=(this._rv||0)+1),'water',opts); const B=this.cur, base=B.nv, col=[0.03,0.08,0.07];
    const W=t=>Array.isArray(w)?w[0]+(w[1]-w[0])*t:w; let acc=0;
    for(let i=0;i<path.length;i++){ const a=path[Math.max(i-1,0)], b=path[Math.min(i+1,path.length-1)]; const t=norm([b[0]-a[0],0,b[2]-a[2]]), sd=[-t[2],0,t[0]];
      if(i) acc+=len(sub(path[i],path[i-1])); const hw=W(i/(path.length-1))/2;
      B.vert(add(path[i],mul(sd,-hw)),[0,1,0],col,0,1,0,acc,0.05,0,0); B.vert(add(path[i],mul(sd,hw)),[0,1,0],col,0,1,1,acc,0.05,0,0); }
    for(let i=0;i<path.length-1;i++){ const a=base+i*2; B.tri(a,a+2,a+1); B.tri(a+1,a+2,a+3); }
    this.use('main'); return this; }
  // ----- particles (drawn after the scene: sorted, soft, lit, in every style) -----
  // one particle at pos (local); o: {kind: smoke fire spark glow ring rain debris rune, s size (m, half width), c color, a alpha, add (additive 0/1),
  //   lit (takes the sun and the lights: smoke / debris), soft (depth fade, m), temp (fire 0..1.5), life (0..1, shapes smoke / fire), vel (streaks: spark / rain),
  //   stretch, n (normal: lies flat, e.g. a ring or a rune on the ground), rot (radians), seed, world (pos already in world space)}
  part(pos,o={}){ const K={smoke:0,fire:1,spark:2,glow:3,ring:4,rain:5,debris:6,rune:7}; const k=typeof o.kind==='number'?o.kind:(K[o.kind||'smoke']??0);
    const add=o.add===undefined?(k===2||k===3||k===4||k===7||k===1?1:0):(o.add?1:0);
    const W=o.world?M4.I():this.M; this.parts.push({p:o.world?pos:this.wp(pos),s:o.s||0.3,c:linCol(o.c||(k===1?'#ffffff':k===0?'#8a8a8a':'#ffd9a0')),a:o.a===undefined?1:o.a,k,sd:o.seed===undefined?rnd(0,99):o.seed,add,
      lit:o.lit===undefined?(k===0||k===6?1:0):o.lit,soft:o.soft===undefined?Math.max(0.2,(o.s||0.3)*0.8):o.soft,temp:o.temp===undefined?1:o.temp,life:o.life||0,
      vel:o.vel?M4.xv(W,o.vel):null,n:o.n?norm(M4.xv(W,o.n)):null,rot:o.rot===undefined?rnd(0,6.283):o.rot,stretch:o.stretch||1});
    return this; }
  // emitter: n particles of a running (or burst) effect, each at its own age; o:
  //   shape: point | sphere | box | cone | ring | mesh | path; r (radius / box size [x, y, z]), dir [x, y, z] + angle (cone, degrees), path [points], mesh (batch name)
  //   speed (m/s, number or [min, max]), life (s, number or [min, max]), time: age of a burst (s; burst: all born together) - else a steady stream
  //   gravity (m/s2, -9.8 falls, + rises), drag (1/s), wind [x, y, z], spin (rad/s), size / color / alpha / temp: a value or a curve over life [v0, v1, ...]
  //   kind, add, lit, soft, stretch (streaks along the velocity), seed; local space (the current transform)
  emit(o={}){ const r=mulberry32(o.seed||5), N=o.n||40, sh=o.shape||'point', rr=o.r===undefined?0.2:o.r; const R2=(v,d)=>v===undefined?d:Array.isArray(v)?v[0]+(v[1]-v[0])*r():v;
    const dir=norm(o.dir||[0,1,0]), ang=(o.angle===undefined?25:o.angle)*Math.PI/180, g=o.gravity||0, drag=o.drag||0, wind=o.wind||[0,0,0];
    const bx=norm(cross(Math.abs(dir[1])<0.95?[0,1,0]:[1,0,0],dir)), by=cross(dir,bx);
    let tris=null, tot=0; if(sh==='mesh'){ const B=this.batches[o.mesh]; if(!B||!B.ni) throw new Error(`emit: no batch '${o.mesh}' for shape mesh`); tris=[];
      for(let t=0;t<B.ni;t+=3){ const P=[0,1,2].map(j=>{ const q=B.i[t+j]*VF; return [B.v[q],B.v[q+1],B.v[q+2]]; }); const ar=len(cross(sub(P[1],P[0]),sub(P[2],P[0])))/2; tot+=ar; tris.push({P,ar,acc:tot}); } }
    const plen=o.path?o.path.slice(1).reduce((s2,p,i)=>s2+len(sub(p,o.path[i])),0):0;
    for(let i=0;i<N;i++){ let p=[0,0,0], v=dir, world=false;
      if(sh==='sphere'){ const u=r()*2-1, a=r()*Math.PI*2, q=Math.cbrt(r())*rr, s2=Math.sqrt(1-u*u); v=[s2*Math.cos(a),u,s2*Math.sin(a)]; p=mul(v,q); }
      else if(sh==='box'){ const b=Array.isArray(rr)?rr:[rr,rr,rr]; p=[(r()-0.5)*b[0],(r()-0.5)*b[1],(r()-0.5)*b[2]]; }
      else if(sh==='ring'){ const a=r()*Math.PI*2; p=add(mul(bx,Math.cos(a)*rr),mul(by,Math.sin(a)*rr)); v=norm(add(p,mul(dir,0.3))); }
      else if(sh==='cone'||sh==='point'){ if(sh==='cone'){ const a=r()*Math.PI*2, c=Math.cos(ang*Math.sqrt(r())), s2=Math.sqrt(1-c*c); v=norm(add(mul(dir,c),add(mul(bx,Math.cos(a)*s2),mul(by,Math.sin(a)*s2)))); }
        else { const u=r()*2-1, a=r()*Math.PI*2, s2=Math.sqrt(1-u*u); v=o.dir?dir:[s2*Math.cos(a),u,s2*Math.sin(a)]; } p=mul(v,rr*r()*0.3); }
      else if(sh==='mesh'){ const x=r()*tot; const T=tris.find(t=>t.acc>=x)||tris[tris.length-1]; let a=r(), b=r(); if(a+b>1){ a=1-a; b=1-b; }
        p=add(T.P[0],add(mul(sub(T.P[1],T.P[0]),a),mul(sub(T.P[2],T.P[0]),b))); v=norm(cross(sub(T.P[1],T.P[0]),sub(T.P[2],T.P[0]))); world=true; }
      else if(sh==='path'){ let x=r()*plen, k=0; while(k<o.path.length-2&&x>len(sub(o.path[k+1],o.path[k]))){ x-=len(sub(o.path[k+1],o.path[k])); k++; }
        const sl=len(sub(o.path[k+1],o.path[k]))||1; p=add(lerp3(o.path[k],o.path[k+1],Math.min(x/sl,1)),[(r()-0.5)*rr,(r()-0.5)*rr,(r()-0.5)*rr]); }
      const life=R2(o.life,1.5), age=o.time!==undefined?o.time*(0.85+r()*0.3):r()*life; if(age>life) continue; const u=age/life;
      const sp=R2(o.speed,1); const v0=mul(v,sp); const dk=drag>0?(1-Math.exp(-drag*age))/drag:age;
      const vel=add(add(mul(v0,drag>0?Math.exp(-drag*age):1),[0,g*age,0]),wind);
      const pos=add(add(add(p,mul(v0,dk)),[0,0.5*g*age*age,0]),mul(wind,age));
      const c=curveAt(o.color,u,true), sz=curveAt(o.size,u), al=curveAt(o.alpha,u), tp=curveAt(o.temp,u);
      const q={kind:o.kind,s:(sz===undefined?0.2:sz)*(0.75+r()*0.5),c:c===undefined?undefined:c,a:al===undefined?1:al,add:o.add,lit:o.lit,soft:o.soft,temp:tp,life:u,
        vel:(o.stretch||o.kind==='spark'||o.kind==='rain')?(vel.every(x=>x===0)?[0,-1,0]:vel):undefined,stretch:o.stretch,rot:r()*6.283+(o.spin||0)*age,seed:r()*99,n:o.flat?dir:undefined};
      q.world=world; this.part(pos,q); }
    return this; }
  // ----- voxel look: rebuilds the opaque batches as cubes of size vs (colors of the surfaces) -----
  // smooth shading: each vertex takes the mean normal of the faces that share its position within crease degrees (clay)
  smoothNormals(crease=70,only=null,inflate=0){ const cs=Math.cos(crease*Math.PI/180);   // only: names of the batches to smooth (any mode), else every opaque one; inflate: push along the new normals (m)
    for(const bn of this.order){ const B=this.batches[bn]; if(only?!only.includes(bn):(B.mode!=='opaque'||B.opts.earth||B.nv>400000)) continue; const V=B.v, at=new Map();
      for(let k=0;k<B.nv;k++){ const o=k*VF, key=Math.round(V[o]*500)+','+Math.round(V[o+1]*500)+','+Math.round(V[o+2]*500); let L=at.get(key); if(!L) at.set(key,L=[]); L.push(k); }
      const N=new Float32Array(B.nv*3);
      for(const L of at.values()) for(const k of L){ const o=k*VF; let x=0,y=0,z=0;
        for(const j of L){ const q=j*VF; if(V[o+3]*V[q+3]+V[o+4]*V[q+4]+V[o+5]*V[q+5]>=cs){ x+=V[q+3]; y+=V[q+4]; z+=V[q+5]; } }
        const l=Math.hypot(x,y,z); if(l<0.3){ x=V[o+3]; y=V[o+4]; z=V[o+5]; } const m=l<0.3?1:l; N[k*3]=x/m; N[k*3+1]=y/m; N[k*3+2]=z/m; }   // a thin two-sided sheet keeps its own normal
      for(let k=0;k<B.nv;k++){ const o=k*VF; V[o+3]=N[k*3]; V[o+4]=N[k*3+1]; V[o+5]=N[k*3+2]; if(inflate){ V[o]+=N[k*3]*inflate; V[o+1]+=N[k*3+1]*inflate; V[o+2]+=N[k*3+2]*inflate; } } }
    return this; }
  // voxels of the opaque batches; area {c,r}: only the cells within r (x / z) of c (the part the camera sees)
  voxelize(vs=0.25,area){ const cells=new Map(); const key=(x,y,z)=>x+','+y+','+z;
    for(const bn of this.order){ const B=this.batches[bn]; if(B.mode!=='opaque'||B.opts.earth) continue;
      for(let t=0;t<B.ni;t+=3){ const I=[B.i[t],B.i[t+1],B.i[t+2]].map(k=>k*VF); const P=I.map(o=>[B.v[o],B.v[o+1],B.v[o+2]]);
        const c=[B.v[I[0]+6],B.v[I[0]+7],B.v[I[0]+8]], e=B.v[I[0]+9]; const L=Math.max(len(sub(P[1],P[0])),len(sub(P[2],P[0])),len(sub(P[2],P[1])));
        const n=Math.min(200,Math.ceil(L/vs*1.5)+1);
        for(let i=0;i<=n;i++) for(let j=0;j<=n-i;j++){ const u=i/n, v=j/n; const q=add(add(mul(P[0],1-u-v),mul(P[1],u)),mul(P[2],v));
          if(area&&(Math.abs(q[0]-area.c[0])>area.r||Math.abs(q[2]-area.c[2])>area.r)) continue;
          const x=Math.floor(q[0]/vs), y=Math.floor(q[1]/vs), z=Math.floor(q[2]/vs); const k=key(x,y,z); if(!cells.has(k)) cells.set(k,{x,y,z,c,e}); } }
      B.nv=0; B.ni=0; }
    this.stack=[M4.I()]; this.use('main');
    const F=[[[1,0,0],[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]],[[-1,0,0],[[0,0,0],[0,0,1],[0,1,1],[0,1,0]]],[[0,1,0],[[0,1,0],[0,1,1],[1,1,1],[1,1,0]]],
      [[0,-1,0],[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]],[[0,0,1],[[0,0,1],[1,0,1],[1,1,1],[0,1,1]]],[[0,0,-1],[[0,0,0],[0,1,0],[1,1,0],[1,0,0]]]];
    for(const v of cells.values()){ const sh=0.92+0.16*hash3(v.x,v.y,v.z); const m={c:v.c.map(q=>q*sh),e:v.e,a:1,r:0.7,m:0,p:0,s:1};
      for(const [d,q] of F){ if(cells.has(key(v.x+d[0],v.y+d[1],v.z+d[2]))) continue; const W=q.map(o=>[(v.x+o[0])*vs,(v.y+o[1])*vs,(v.z+o[2])*vs]);
        this.triW(W[0],W[1],W[2],m); this.triW(W[0],W[2],W[3],m); } }
    return this; }
  use(name,mode='opaque',opts={}){ if(!this.batches[name]){ this.batches[name]=new Batch(mode,opts); this.order.push(name);} this.cur=this.batches[name]; return this; }
  triCount(){ return Object.values(this.batches).reduce((s,b)=>s+b.ni/3,0)|0; }
  get M(){ return this.stack[this.stack.length-1]; }
  push(pos,rot,scl){ this.stack.push(M4.mul(this.M,xform(pos,rot,scl))); return this; }
  pushM(m){ this.stack.push(M4.mul(this.M,m)); return this; }
  pop(){ this.stack.pop(); return this; }
  at(pos,rot,scl,fn){ this.push(pos,rot,scl); fn(); this.pop(); return this; }
  wp(p){ return M4.xp(this.M,p); }
  mscale(){ const M=this.M; return (Math.hypot(M[0],M[1],M[2])+Math.hypot(M[4],M[5],M[6])+Math.hypot(M[8],M[9],M[10]))/3; }
  // world triangle, flat normal (uvs: optional [[u,v]x3] in pattern tiles)
  triW(a,b,c,m,al,uvs){
    if(this.ovr) m=this.ovr;
    if(typeof m.c==='string') m=MAT(m);
    let n=cross(sub(b,a),sub(c,a)); const l=len(n); if(!(l>1e-14)) return; n=mul(n,1/l);
    let col=m.c; if(m.j){ const k=1+rnd(-m.j,m.j); col=col.map(v=>v*k); }
    const s=m.s||1, r=m.r===undefined?0.65:m.r, mt=m.m||0, pt=patCode(m), B=this.cur;
    if(!uvs) uvs=[a,b,c].map(p=>planarUV(p,n).map(v=>v/s));
    const sp=this.special(m), w=m.w||0;
    const i0=B.nv; [a,b,c].forEach((p,i)=>B.vert(p,n,col,m.e||0,al?al[i]:(m.a===undefined?1:m.a),uvs[i][0],uvs[i][1],r,mt,pt,w,sp));
    B.tri(i0,i0+1,i0+2);
  }
  tri(a,b,c,m){ m=MAT(m); const ln=cross(sub(b,a),sub(c,a)); const k=this.mscale()/(m.s||1);
    this.triW(this.wp(a),this.wp(b),this.wp(c),m,null,[a,b,c].map(p=>planarUV(p,ln).map(v=>v*k))); }
  poly(pts,m){ m=MAT(m); if(m.j){ const k=1+rnd(-m.j,m.j); m={...m,c:m.c.map(v=>v*k),j:0}; }
    let ln=[0,0,0]; for(let i=1;i<pts.length-1;i++) ln=add(ln,cross(sub(pts[i],pts[0]),sub(pts[i+1],pts[0])));
    const k=this.mscale()/(m.s||1); const W=pts.map(p=>this.wp(p)), U=pts.map(p=>planarUV(p,ln).map(v=>v*k));
    for(let i=1;i<W.length-1;i++) this.triW(W[0],W[i],W[i+1],m,null,[U[0],U[i],U[i+1]]); }
  hull(pts,m){ m=MAT(m); for(const f of hull3(pts)) this.poly(f,m); return this; }
  box(w,h,d,m,ch=0){
    const x=w/2,y=h/2,z=d/2; const P=[];
    if(ch<=0){ for(const sx of[-1,1])for(const sy of[-1,1])for(const sz of[-1,1])P.push([sx*x,sy*y,sz*z]); }
    else { ch=Math.min(ch,x*0.49,y*0.49,z*0.49);
      for(const sx of[-1,1])for(const sy of[-1,1])for(const sz of[-1,1]){ P.push([sx*x,sy*(y-ch),sz*(z-ch)],[sx*(x-ch),sy*y,sz*(z-ch)],[sx*(x-ch),sy*(y-ch),sz*z]); } }
    return this.hull(P,m);
  }
  // cylinder along Y (flat facets; scyl for a smooth one)
  cyl(rt,rb,h,seg,m,caps=true,a0=0){
    m=MAT(m); const T=[],B=[];
    for(let i=0;i<seg;i++){ const a=a0+i/seg*Math.PI*2, c=Math.cos(a), s=Math.sin(a); T.push([rt*c,h/2,rt*s]); B.push([rb*c,-h/2,rb*s]); }
    for(let i=0;i<seg;i++){ const j=(i+1)%seg;
      if(rt>1e-6&&rb>1e-6) this.poly([B[i],B[j],T[j],T[i]],m);
      else if(rt<=1e-6) this.tri(B[i],B[j],[0,h/2,0],m); else this.tri(T[i],T[j],[0,-h/2,0],m); }
    if(caps){ if(rt>1e-6) this.poly(T,m); if(rb>1e-6) this.poly(B,m); }
    return this;
  }
  // tube between two points (local space)
  tube(a,b,r,seg,m,caps=true){ const f=segFrame(a,b); if(f.L<1e-6) return this; this.pushM(f.m); this.cyl(r,r,f.L,seg,m,caps); this.pop(); return this; }
  boxBetween(a,b,w,h,m,ch=0){ const f=segFrame(a,b); if(f.L<1e-6) return this; this.pushM(f.m); this.box(w,f.L,h,m,ch); this.pop(); return this; }
  rock(r,n,m,sq=[1,1,1],var_=0.3){
    const P=[]; for(let i=0;i<n;i++){ const u=rnd(-1,1),t=rnd(0,Math.PI*2),s=Math.sqrt(1-u*u),rr=r*(1-var_+rnd(0,var_));
      P.push([s*Math.cos(t)*rr*sq[0],u*rr*sq[1],s*Math.sin(t)*rr*sq[2]]); }
    return this.hull(P,m);
  }
  // paraboloid open towards +Y
  dish(r,depth,seg,rings,m){
    m=MAT(m); const pt=(i,k)=>{ const rho=r*k/rings, a=i/seg*Math.PI*2; return [rho*Math.cos(a),depth*(rho/r)*(rho/r),rho*Math.sin(a)]; };
    for(let k=0;k<rings;k++)for(let i=0;i<seg;i++){ const j=(i+1)%seg;
      if(k===0) this.tri(pt(0,0),pt(i,1),pt(j,1),m); else this.poly([pt(i,k),pt(j,k),pt(j,k+1),pt(i,k+1)],m); }
    return this;
  }
  quad(w,h,m){ return this.poly([[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0]],m); }
  // block text (XY plane, depth along Z), centered; lowercase is drawn in capitals, the runs of a row are merged into one box
  blockText(str,cell,depth,m,gap=1,ch=0){
    const chars=[...str.toUpperCase()]; const W=chars.length*(5+gap)-gap; const x0=-W*cell/2;
    chars.forEach((c,ci)=>{ let g=FONT[c];
      if(!g){ if(!FONT_WARNED.has(c)){ FONT_WARNED.add(c); console.warn(`blockText: no glyph for '${c}', drawn as a space`); } g=FONT[' ']; }
      for(let r=0;r<7;r++){ let k=0; while(k<5){ if(g[r][k]!=='1'){ k++; continue; } let e=k; while(e<5&&g[r][e]==='1') e++;
        const n=e-k; this.at([x0+(ci*(5+gap)+k+n/2)*cell,(3-r)*cell,0],[0,0,0],1,()=>this.box(cell*(n-0.02),cell*0.98,depth,m,ch)); k=e; } } });
    return this;
  }
  // icosphere (flat facets; ssphere for a smooth one)
  sphere(r,detail,m,jit=0){ for(const t of icoTris(detail)){ this.tri(...t.map(p=>mul(p,r*(1+jit*(hash3(Math.round(p[0]*1e4),Math.round(p[1]*1e4),Math.round(p[2]*1e4))-0.5)))),m); } return this; }
  // camera-facing streak (world coordinates), alpha fading head -> tail
  streak(head,tail,w,col,eye,ah=1,at=0){
    const m=MAT(col); const d=norm(sub(tail,head)); const v=norm(sub(eye,head)); const s=mul(norm(cross(d,v)),w/2); const s2=mul(s,0.15);
    const A=add(head,s),B=sub(head,s),C=sub(tail,s2),D=add(tail,s2);
    this.triW(A,B,C,m,[ah,ah,at]); this.triW(A,C,D,m,[ah,at,at]); return this; }
  decal(w,h,canvas,opts={}){ const c=[[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0]].map(p=>this.wp(p)); this.decals.push({c,canvas,e:opts.e||0,a:opts.a===undefined?1:opts.a,add:!!opts.add}); return this; }

  // ----- smooth surfaces (shared vertices, smooth normals, uv = arc length in pattern tiles) -----
  // grid surface: fn(i,j) -> local point, i in 0..nu, j in 0..nv; o: {closeU, closeV, flip, out: orient normals away from the local origin}
  surfIdx(nu,nv,fn,m,o={}){
    m=MAT(m); if(this.ovr) m={...MAT({c:[1,1,1]}),...this.ovr};
    let col=m.c; if(m.j){ const k=1+rnd(-m.j,m.j); col=col.map(v=>v*k); }
    const NU=nu+1, NV=nv+1, cu=!!o.closeU, cv=!!o.closeV;
    const W=new Array(NU*NV); for(let j=0;j<NV;j++)for(let i=0;i<NU;i++) W[j*NU+i]=this.wp(fn(cu&&i===nu?0:i,cv&&j===nv?0:j));
    if(!W.every(p=>Number.isFinite(p[0])&&Number.isFinite(p[1])&&Number.isFinite(p[2]))){ console.warn('surface skipped: a point is NaN / Infinity (check the radii and the transforms)'); return this; }
    const at=(i,j)=>{ if(cu){ i=((i%nu)+nu)%nu; } else i=Math.max(0,Math.min(nu,i)); if(cv){ j=((j%nv)+nv)%nv; } else j=Math.max(0,Math.min(nv,j)); return W[j*NU+i]; };
    const N=new Array(NU*NV); const bad=[];
    for(let j=0;j<NV;j++)for(let i=0;i<NU;i++){ const du=sub(at(i+1,j),at(i-1,j)), dv=sub(at(i,j+1),at(i,j-1)); const n=cross(du,dv); const l=len(n);
      if(l<1e-12){ N[j*NU+i]=null; bad.push([i,j]); } else N[j*NU+i]=mul(n,1/l); }
    for(const [i,j] of bad){ let s=[0,0,0]; for(const jj of [j-1,j+1]){ if(jj<0||jj>nv) continue; for(let ii=0;ii<NU;ii++){ const q=N[jj*NU+ii]; if(q) s=add(s,q); } }
      N[j*NU+i]=len(s)>1e-9?norm(s):[0,1,0]; }
    let flip=!!o.flip;
    if(o.out){ const c=this.wp([0,0,0]); let sc=0; for(let k=0;k<W.length;k+=Math.max(1,(W.length/64)|0)) sc+=dot(N[k],sub(W[k],c)); if(sc<0) flip=!flip; }
    const s=m.s||1, B=this.cur, pt=patCode(m), al=m.a===undefined?1:m.a;
    // arc-length uv
    const U=new Float32Array(NU*NV), V=new Float32Array(NU*NV);
    for(let j=0;j<NV;j++){ let acc=0; for(let i=0;i<NU;i++){ if(i) acc+=len(sub(W[j*NU+i],W[j*NU+i-1])); U[j*NU+i]=acc/s; } }
    for(let i=0;i<NU;i++){ let acc=0; for(let j=0;j<NV;j++){ if(j) acc+=len(sub(W[j*NU+i],W[(j-1)*NU+i])); V[j*NU+i]=acc/s; } }
    const base=B.nv, sp=this.special(m), w=m.w||0;
    for(let k=0;k<NU*NV;k++){ const n=flip?mul(N[k],-1):N[k]; B.vert(W[k],n,col,m.e||0,al,o.uv?o.uv(k%NU,(k/NU)|0)[0]:U[k],o.uv?o.uv(k%NU,(k/NU)|0)[1]:V[k],m.r===undefined?0.65:m.r,m.m||0,pt,w,sp); }
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){ const a=base+j*NU+i, b=a+1, c=a+NU+1, d=a+NU;
      if(flip){ B.tri(a,c,b); B.tri(a,d,c); } else { B.tri(a,b,c); B.tri(a,c,d); } }
    return this;
  }
  // same with fn(u,v), u and v in 0..1
  surf(nu,nv,fn,m,o={}){ return this.surfIdx(nu,nv,(i,j)=>fn(i/nu,j/nv),m,o); }
  // surface of revolution around Y: prof = [[r,y],...] from bottom to top; o: {seg, a0, a1 (degrees), caps}
  lathe(prof,m,o={}){ const seg=o.seg||32, a0=(o.a0||0)*Math.PI/180, a1=(o.a1===undefined?360:o.a1)*Math.PI/180, full=Math.abs(a1-a0-Math.PI*2)<1e-6;
    this.surfIdx(seg,prof.length-1,(i,j)=>{ const a=a0+(a1-a0)*i/seg; const [r,y]=prof[j]; return [r*Math.cos(a),y,-r*Math.sin(a)]; },m,{closeU:full,flip:o.flip});
    if(o.caps){ const b=prof[0], t=prof[prof.length-1];
      if(b[0]>1e-6) this.surfIdx(seg,1,(i,j)=>{ const a=a0+(a1-a0)*i/seg; const r=j?0:b[0]; return [r*Math.cos(a),b[1],-r*Math.sin(a)]; },m,{closeU:full,flip:!o.flip});
      if(t[0]>1e-6) this.surfIdx(seg,1,(i,j)=>{ const a=a0+(a1-a0)*i/seg; const r=j?0:t[0]; return [r*Math.cos(a),t[1],-r*Math.sin(a)]; },m,{closeU:full,flip:!!o.flip}); }
    return this; }
  // loft through closed rings: rings = [[p0,p1,...],...] (same count each, local points); o.caps closes both ends
  loft(rings,m,o={}){ const k=rings[0].length;
    this.surfIdx(k,rings.length-1,(i,j)=>rings[j][i%k],m,{closeU:true,out:o.out===undefined?true:o.out,flip:o.flip});
    if(o.caps){ for(const r of [rings[0],rings[rings.length-1]]){ const c=mul(r.reduce((a,b)=>add(a,b),[0,0,0]),1/k); this.surfIdx(k,1,(i,j)=>j?c:r[i%k],m,{closeU:true,out:true}); } }
    return this; }
  // superellipse ring (rounded rectangle when p is high): w along x, d along z, at height y
  static ring(w,d,y,n=16,p=4,off=[0,0]){ const R=[]; for(let i=0;i<n;i++){ const a=i/n*Math.PI*2, c=Math.cos(a), s=Math.sin(a);
    R.push([off[0]+Math.sign(c)*Math.pow(Math.abs(c),2/p)*w/2,y,off[1]+Math.sign(s)*Math.pow(Math.abs(s),2/p)*d/2]); } return R; }
  // smooth sphere / ellipsoid (r: number or [rx,ry,rz])
  ssphere(r,m,seg=24){ const R=Array.isArray(r)?r:[r,r,r]; const n=Math.max(4,seg>>1); const prof=[];
    for(let k=0;k<=n;k++){ const t=-Math.PI/2+Math.PI*k/n; prof.push([Math.cos(t),Math.sin(t)]); }
    return this.at([0,0,0],[0,0,0],R,()=>this.lathe(prof,m,{seg})); }
  ellipsoid(r,m,seg=24){ return this.ssphere(r,m,seg); }
  // smooth cylinder / cone along Y
  scyl(rt,rb,h,m,seg=24,caps=true){ return this.lathe([[rb,-h/2],[(rb+rt)/2,0],[rt,h/2]],m,{seg,caps}); }
  // capsule between two local points, radius r0 at a and r1 at b (limbs, cables, pipes)
  capsule(a,b,r0,r1,m,seg=16){ const f=segFrame(a,b); if(r1===undefined) r1=r0;
    if(!(f.L>=1e-6)) return this.at(a,[0,0,0],1,()=>this.ssphere(Math.max(r0,r1),m,seg)); const q=Math.max(2,seg>>2); const prof=[]; const h=f.L/2;
    for(let k=0;k<=q;k++){ const t=-Math.PI/2+k/q*Math.PI/2; prof.push([r0*Math.cos(t)+(k===q?0:0),-h+r0*Math.sin(t)]); }
    for(let k=0;k<=q;k++){ const t=k/q*Math.PI/2; prof.push([r1*Math.cos(t),h+r1*Math.sin(t)]); }
    this.pushM(f.m); this.lathe(prof,m,{seg}); this.pop(); return this; }
  limb(a,b,r0,r1,m,seg=16){ return this.capsule(a,b,r0,r1,m,seg); }
  // band ring around Y: radius R (center of the section), section w (along Y) x t (radial), p: squareness of the section (2 round .. 12 square)
  // o: {sx, sz (oval scale), a0, a1 (degrees, partial ring), seg, ss, p}
  torus(R,w,t,m,o={}){ const seg=o.seg||96, ss=o.ss||24, p=o.p||8, sx=o.sx||1, sz=o.sz||1, a0=(o.a0||0)*Math.PI/180, a1=(o.a1===undefined?360:o.a1)*Math.PI/180;
    const full=Math.abs(a1-a0-Math.PI*2)<1e-6;
    return this.surfIdx(seg,ss,(i,j)=>{ const a=a0+(a1-a0)*i/seg, f=j/ss*Math.PI*2, c=Math.cos(f), s=Math.sin(f);
      const cx=Math.sign(c)*Math.pow(Math.abs(c),2/p)*t/2, cy=Math.sign(s)*Math.pow(Math.abs(s),2/p)*w/2, rr=R+cx;
      return [rr*Math.cos(a)*sx,cy,-rr*Math.sin(a)*sz]; },m,{closeU:full,closeV:true}); }
  // rounded box (superellipsoid), r: roundness 0..0.5 of the smallest side
  sbox(w,h,d,m,r=0.15,seg=16){ const p=Math.max(2.2,2/Math.max(0.05,r*2)*2), e=2/p, n=Math.max(4,seg>>1);
    const sp=(v,x)=>Math.sign(v)*Math.pow(Math.abs(v),x);
    return this.surfIdx(seg,n,(i,j)=>{ const u=i/seg*Math.PI*2, v=-Math.PI/2+j/n*Math.PI; const cv=Math.cos(v);
      return [w/2*sp(cv,e)*sp(Math.cos(u),e),h/2*sp(Math.sin(v),e),-d/2*sp(cv,e)*sp(Math.sin(u),e)]; },m,{closeU:true,out:true}); }

  // ----- lights and glows -----
  // point light (local position): lights the 'real' surfaces; o.vol: volumetric in-scatter (0.02 - 0.3), o.flare: also a camera-facing glow (needs o.eye)
  // o: {size: radius of a sphere / area light (soft highlights), dir + cone: spot (degrees), soft, shadow: shadow map (spots, and 1 point light),
  //   flicker 0-1 (fires: P.t changes it), lens: lens-flare ghosts, shafts: god rays from this light}
  light(pos,col,power=1,range=10,o={}){ const p=this.wp(pos); const c=linCol(col).map(v=>v*power);
    this.lights.push({p,c,r:range,vol:o.vol||0,power,size:o.size||0,dir:o.dir?norm(o.dir):null,cone:o.cone||0,soft:o.soft===undefined?0.25:o.soft,
      shadow:!!o.shadow,flicker:o.flicker||0,lens:o.lens||0,shafts:o.shafts||0,id:this.lights.length}); if(o.flare&&o.eye){ const prev=this.cur; this.use('fx','add',{noShadow:1}); this.flare(pos,o.flare,col,o.eye); this.cur=prev; }
    return this; }
  // soft beam from a to b (local), width w0 -> w1, alpha a0 -> a1, facing the eye (world): jets, light cones, lasers; put it in an 'add' batch
  beam(a,b,w0,w1,col,eye,o={}){ const m={...MAT(col),e:1}; const A=this.wp(a), B=this.wp(b); const n=o.n||16, a0=o.a0===undefined?1:o.a0, a1=o.a1===undefined?0:o.a1;
    const d=norm(sub(B,A)); const cols=[[-1,0],[-0.45,0.62],[0,1],[0.45,0.62],[1,0]]; let prev=null;
    for(let k=0;k<=n;k++){ const t=k/n, P=lerp3(A,B,t), v=norm(sub(eye,P)), s=norm(cross(d,v)), w=(w0+(w1-w0)*t)/2, al=a0+(a1-a0)*t;
      const row=cols.map(([x,f])=>({p:add(P,mul(s,x*w)),a:al*f}));
      if(prev) for(let c=0;c<4;c++){ const p0=prev[c],p1=prev[c+1],q0=row[c],q1=row[c+1];
        this.triW(p0.p,p1.p,q1.p,m,[p0.a,p1.a,q1.a]); this.triW(p0.p,q1.p,q0.p,m,[p0.a,q1.a,q0.a]); }
      prev=row; }
    return this; }
  // camera-facing radial glow at pos (local), size = radius; o: {a, spikes: count, spikeLen, rot}; put it in an 'add' batch
  flare(pos,size,col,eye,o={}){ const m={...MAT(col),e:1}; const P=this.wp(pos); const f=norm(sub(eye,P)); const x=norm(cross(Math.abs(f[1])<0.95?[0,1,0]:[1,0,0],f)), y=cross(f,x);
    const A=o.a===undefined?1:o.a, rr=[0,0.06,0.18,0.42,1], aa=[1,0.85,0.4,0.12,0].map(v=>v*A), seg=28;
    const pt=(r,i)=>{ const t=i/seg*Math.PI*2; return add(P,add(mul(x,Math.cos(t)*r*size),mul(y,Math.sin(t)*r*size))); };
    for(let k=0;k<rr.length-1;k++)for(let i=0;i<seg;i++){
      if(k===0){ this.triW(P,pt(rr[1],i),pt(rr[1],i+1),m,[aa[0],aa[1],aa[1]]); continue; }
      const a=pt(rr[k],i),b=pt(rr[k],i+1),c=pt(rr[k+1],i+1),d=pt(rr[k+1],i);
      this.triW(a,b,c,m,[aa[k],aa[k],aa[k+1]]); this.triW(a,c,d,m,[aa[k],aa[k+1],aa[k+1]]); }
    if(o.spikes){ const L=(o.spikeLen||4)*size, r0=(o.rot||0)*Math.PI/180;
      for(let s=0;s<o.spikes;s++){ const t=r0+s/o.spikes*Math.PI; const dir=add(mul(x,Math.cos(t)),mul(y,Math.sin(t)));
        const w=size*0.035, side=add(mul(x,-Math.sin(t)),mul(y,Math.cos(t)));
        const E1=add(P,mul(dir,L)), E2=sub(P,mul(dir,L)), S1=add(P,mul(side,w)), S2=sub(P,mul(side,w));
        this.triW(S1,S2,E1,m,[A*0.7,A*0.7,0]); this.triW(S2,S1,E2,m,[A*0.7,A*0.7,0]); } }
    return this; }
}

function icoTris(detail, keep){
  const t=(1+Math.sqrt(5))/2;
  let V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(norm);
  let F=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]].map(f=>f.map(i=>V[i]));
  for(let d=0;d<detail;d++){ const N=[];
    for(const [a,b,c] of F){ if(keep&&!keep(a,b,c,d)) continue; const ab=norm(lerp3(a,b,.5)),bc=norm(lerp3(b,c,.5)),ca=norm(lerp3(c,a,.5)); N.push([a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]); }
    F=N; }
  if(keep) F=F.filter(f=>keep(...f,detail));
  return F;
}

// ---------- low-poly Earth ----------
// Low-poly planet seen from orbit (visible cap only). E: {R, alt, detail(7), capY(0.85), rot, colors, clouds}
// The default colors make an Earth; for another planet, pass colors:{deep,mid,coast,land1,land2,dry,mount,snow,cloud}.
function buildEarth(S, E){
  const K=Object.assign({deep:'#1d5a8a',mid:'#2b7aa3',coast:'#3f9fb8',land1:'#5f8f3e',land2:'#4f7f36',dry:'#b8a06a',mount:'#7d7a5e',snow:'#e8eef2',cloud:'#f2f5fa'},E.colors||{});
  const R=E.R, C=[0,-(R+E.alt),0];
  const keep=(a,b,c,d)=>Math.max(a[1],b[1],c[1])>E.capY-1.3/Math.pow(2,d);
  const tris=icoTris(E.detail||7,keep);
  const rot=E.rot||[0.3,0.2,0.1];
  const N=p=>{ const q=[p[0]+rot[0]*3,p[1]+rot[1]*3,p[2]+rot[2]*3]; return fbm(q[0]*2.4+7,q[1]*2.4+3,q[2]*2.4+11,6); };
  const H=p=>{ const n=N(p); const land=n>0.53; return land?(1+(n-0.53)*0.02):1; };
  S.use('earth','opaque',{earth:1,noShadow:1});
  for(const [a,b,c] of tris){
    const ce=norm([(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3]);
    const n=N(ce), n2=fbm(ce[0]*9+1,ce[1]*9+2,ce[2]*9+5,3);
    let col;
    if(n>0.53){ const dry=fbm(ce[0]*3.1+20,ce[1]*3.1,ce[2]*3.1,4);
      col = n>0.62? hex(K.mount) : dry>0.56? hex(K.dry) : (n2>0.5?hex(K.land1):hex(K.land2));
      if(n>0.66) col=hex(K.snow);
    } else { const k=(0.53-n); col = k<0.02? hex(K.coast) : k<0.06? hex(K.mid) : hex(K.deep); }
    col=col.map(v=>v*(0.94+0.12*n2));
    const P=[a,b,c].map(p=>add(C,mul(p,R*H(p))));
    S.triW(P[0],P[1],P[2],{c:col,e:0,a:1});
  }
  if(E.clouds===false){ S.use('main'); return C; }
  // clouds
  S.use('clouds','alpha',{earth:1,noShadow:1});
  const ctris=icoTris((E.detail||7)-1,keep);
  for(const [a,b,c] of ctris){
    const ce=norm([(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3]);
    const n=fbm(ce[0]*5+40,ce[1]*5+12,ce[2]*5+3,5);
    if(n<0.56) continue;
    const r=R*(1.006+ (n-0.56)*0.012);
    const P=[a,b,c].map(p=>add(C,mul(p,r)));
    S.triW(P[0],P[1],P[2],{c:hex(K.cloud),e:0.0,a:Math.min(0.8,(n-0.56)*7)});
  }
  S.use('main');
  return C;
}

const buildPlanet=buildEarth;

// ---------- low-poly terrain (outdoor ground) ----------
// w,d: size (m); n: cells per side; hFn(x,z) -> height; cFn(x,y,z,slope) -> hex color or [r,g,b]
function terrain(S,w,d,n,hFn,cFn,j=0.03){   // j: colour jitter per facet (0: even, for the cel / ink looks)
  const P=(i,k)=>{ const x=-w/2+w*i/n, z=-d/2+d*k/n; return [x,hFn(x,z),z]; };
  for(let i=0;i<n;i++)for(let k=0;k<n;k++){ const a=P(i,k),b=P(i+1,k),c=P(i+1,k+1),e=P(i,k+1);
    for(const t of ((i+k)%2?[[a,b,c],[a,c,e]]:[[a,b,e],[b,c,e]])){ const ce=mul(add(add(t[0],t[1]),t[2]),1/3);
      const nn=norm(cross(sub(t[1],t[0]),sub(t[2],t[0]))); const sl=1-Math.abs(nn[1]); let c=cFn(ce[0],ce[1],ce[2],sl); if(typeof c==='string') c=hex(c);
      S.tri(t[0],t[1],t[2],{c,j}); } }
}
// simple noise for terrains: relief(x,z,scale,amplitude)
function relief(x,z,sc=0.05,amp=3){ return (fbm(x*sc+50,0.5,z*sc+50,4)-0.5)*2*amp; }

// =====================================================================
//  Rendering
// =====================================================================
const NL=16; // point lights shaded per scene (the strongest as seen from the camera: power and distance)
const VS_MAIN=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec3 aCol; layout(location=3) in vec2 aEA;
layout(location=4) in vec2 aUV; layout(location=5) in vec3 aRMP; layout(location=6) in vec2 aX;
uniform mat4 uVP; uniform vec2 uSnap; out vec3 vPos; out vec3 vNrm; out vec3 vCol; out vec2 vEA; out vec2 vUV; out vec3 vRMP; out vec2 vX; out vec3 vUVa;
void main(){ vPos=aPos; vNrm=aNrm; vCol=pow(aCol,vec3(2.2)); vEA=aEA; vUV=aUV; vRMP=aRMP; vX=aX; gl_Position=uVP*vec4(aPos,1.); vUVa=vec3(aUV*gl_Position.w,gl_Position.w); // affine uv (low-fi): divided back in the fragment shader
  if(uSnap.x>0.){ vec4 c=gl_Position; c.xy=floor(c.xy/c.w*uSnap*.5+.5)/(uSnap*.5)*c.w; gl_Position=c; } } // low-fi: vertices snapped to a coarse grid`;
const FS_MAIN=`#version 300 es
precision highp float;
in vec3 vPos; in vec3 vNrm; in vec3 vCol; in vec2 vEA; in vec2 vUV; in vec3 vRMP; in vec2 vX; in vec3 vUVa; out vec4 o;
uniform vec3 uSun, uSunCol, uSky, uGnd, uCam, uFogCol, uAtmo, uEarthC; uniform float uFog, uEarth, uR, uShadowOn, uEmisK, uToon, uRim, uAnime;
uniform float uReal, uOpaque, uSoft, uBump, uGLK, uGLD; uniform vec3 uGL1, uGL2;
uniform vec4 uLP[${NL}]; uniform vec3 uLC[${NL}]; uniform float uNL; uniform vec4 uLD[${NL}]; uniform vec4 uLX[${NL}];
uniform mat4 uLVP, uLVP2; uniform highp sampler2DShadow uShadow, uShadow2, uLShadow; uniform mat4 uSVP[16]; uniform float uCas;
uniform sampler2D uT0, uT1, uT2, uT3, uEnv; uniform float uEnvOn, uEnvK, uEnvMax;
uniform vec2 uClip; uniform float uWaterY, uCaus, uTime, uWet, uSnow, uCloudCov, uCloudH, uClay, uFogH, uFogSun, uSeed, uAffine; uniform vec2 uWind; uniform vec3 uWaterAbs;
float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec3 fin(vec3 c){ return (any(isnan(c))||any(isinf(c)))?vec3(0.):clamp(c,0.,6e4); } // one NaN pixel would spread through the DOF and the bloom
const vec2 PD[16]=vec2[](vec2(-.94,-.4),vec2(.95,-.77),vec2(-.09,-.93),vec2(.34,.29),vec2(-.92,.46),vec2(-.82,-.14),vec2(-.38,.28),vec2(-.19,.96),
  vec2(.44,-.18),vec2(.54,.85),vec2(-.24,-.33),vec2(.8,.37),vec2(.28,-.62),vec2(-.6,-.78),vec2(.07,.63),vec2(-.62,.8));
float sunMap(highp sampler2DShadow sm, mat4 M, vec3 p, vec3 nl, float soft, int taps){
  vec4 ls=M*vec4(p+nl*0.04,1.); vec3 q=ls.xyz/ls.w*0.5+0.5;
  if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.;
  vec2 ts=soft/vec2(textureSize(sm,0)); float a=h12(gl_FragCoord.xy+uSeed)*6.2832; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
  float s=0.; for(int i=0;i<16;i++){ if(i>=taps) break; s+=texture(sm, vec3(q.xy+R*PD[i]*ts, q.z-0.0006)); }
  return s/float(taps);
}
// sun shadow: the near cascade (sharper) inside its square, else the wide map
float shadowAt(vec3 p, vec3 n, float soft, int taps){ vec3 nl=dot(n,uSun)>0.? n : -n;
#ifdef F_CAS
  if(uCas>.5){ vec4 l2=uLVP2*vec4(p,1.); vec3 q=l2.xyz/l2.w*.5+.5; if(q.x>.03&&q.x<.97&&q.y>.03&&q.y<.97&&q.z<1.) return sunMap(uShadow2,uLVP2,p,nl*.4,soft,taps); }
#endif
  return sunMap(uShadow,uLVP,p,nl,soft,taps); }
float shadow(vec3 p, vec3 n){ return shadowAt(p,n,1.4,9); }
float shadowSoft(vec3 p, vec3 n){ return shadowAt(p,n,uSoft,16); }
// shadow of a spot / point light: tiles of a 4x4 atlas (a spot uses 1 tile, a point light 6: one per cube face)
float lshadow(int i, vec3 p, vec3 n, vec3 ld){
#ifndef F_ATLAS
  return 1.;
#endif
  float t=uLX[i].z; if(t<0.) return 1.;
  if(uLX[i].w>.5){ vec3 d=-ld, a=abs(d); t+= a.x>=a.y&&a.x>=a.z ? (d.x>0.?0.:1.) : a.y>=a.z ? (d.y>0.?2.:3.) : (d.z>0.?4.:5.); }
  vec4 c=uSVP[int(t+.5)]*vec4(p+n*0.02*max(1.,length(uLP[i].xyz-p)*.15),1.); if(c.w<=0.) return 1.; vec3 q=c.xyz/c.w*.5+.5;
  if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.;
  vec2 uv=(vec2(mod(t,4.),floor(t/4.))+q.xy*(1.-8./512.)+4./512.)/4.;
  float s=0.; for(int k=0;k<5;k++) s+=texture(uLShadow,vec3(uv+(k==0?vec2(0.):PD[k*3]*1.5/2048.),q.z-0.00025)); return s/5.; }
float spotK(int i, vec3 ld){
#ifndef F_SPOT
  return 1.;
#endif
  if(uLD[i].w<-1.5) return 1.; return smoothstep(uLD[i].w,uLX[i].x,dot(-ld,uLD[i].xyz)); }
vec4 texSlot(float sp, vec2 uv){ int k=int(sp-15.5); vec4 t= k==0?texture(uT0,uv):k==1?texture(uT1,uv):k==2?texture(uT2,uv):texture(uT3,uv); return vec4(pow(t.rgb,vec3(2.2)),t.a); }
vec2 eqUV(vec3 d){ return vec2(atan(d.z,d.x)/6.2832+.5, asin(clamp(d.y,-1.,1.))/3.14159+.5); }
vec3 envAt(vec3 d, float lod){ return textureLod(uEnv,eqUV(d),lod).rgb*uEnvK; }
// water caustics (iterated warp, tileable)
float caus(vec2 uv, float t){ vec2 p=mod(uv*6.2832,6.2832)-250.; vec2 i=p; float c=1.;
  for(int n=0;n<4;n++){ float tt=t*(1.-3.5/float(n+1)); i=p+vec2(cos(tt-i.x)+sin(tt+i.y),sin(tt-i.y)+cos(tt+i.x)); c+=1./length(vec2(p.x/(sin(i.x+tt)/.005),p.y/(cos(i.y+tt)/.005))); }
  c/=4.; c=1.17-pow(c,1.4); return min(pow(abs(c),8.),6.); }
// exponential fog, thinner with the height when uFogH > 0 (valleys, morning mist)
float fogAt(vec3 p){ float d=length(uCam-p); if(uFogH<=0.) return 1.-exp(-d*uFog);
  float dy=p.y-uCam.y, k=uFogH; float f=abs(dy)>1e-3?(exp(-k*uCam.y)-exp(-k*p.y))/(k*dy):exp(-k*uCam.y); return 1.-exp(-d*uFog*max(f,0.)); }
vec3 fogCol(vec3 v){ return uFogCol+uSunCol*pow(max(dot(-v,uSun),0.),8.)*.25*uFogSun; }
// ----- procedural surfaces (uv in tiles) -----
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s/.9375; }
// one level of irregular panels: rows of height 1, random panel widths; returns (local x, local y, width, edge distance), id in out
vec4 panel(vec2 q, float lvl, out float id){
  float row=floor(q.y); float w=mix(.55,2.3,h12(vec2(row,lvl*7.1+1.))); float off=h12(vec2(row,lvl*3.3+5.))*9.;
  float x=(q.x+off)/w; float cx=floor(x); vec2 f=vec2(fract(x)*w, fract(q.y));
  id=h12(vec2(cx,row)+lvl*13.7);
  return vec4(f, w, min(min(f.x,w-f.x),min(f.y,1.-f.y)));
}
struct Pt{ vec3 alb; float h; float rough; vec3 emis; float metal; };
Pt pattern(float code, vec2 uv, vec3 alb, float rough){
  Pt r; r.alb=alb; r.h=0.; r.rough=rough; r.emis=vec3(0.); r.metal=0.;
  int id=int(floor(code+1e-3)); float fr=code-float(id); bool lights=fr>=.4999; float grime=(fr-(lights?.5:0.))/.49;
  float fw=max(length(fwidth(uv)),1e-5);
  if(id==1){ // panels
    float cid; vec4 p=panel(uv,0.,cid); float k=1.-smoothstep(.12,.45,fw);
    float seam=1.-smoothstep(0.,.03+fw*.6,p.w);
    r.h=(-seam*.55+step(.72,cid)*(cid-.72)*1.2*(1.-seam))*k;
    r.alb*=mix(1.,(.84+.3*cid)*(1.-seam*.6),k); r.rough=clamp(rough+(cid-.5)*.22*k,.05,1.);
    // rivets / bolts at the panel corners
    float b=length(vec2(min(p.x,p.z-p.x),min(p.y,1.-p.y))-.07);
    r.h+=smoothstep(.03,.0,b)*.25*k*(1.-smoothstep(.05,.2,fw));
  } else if(id==2){ // greeble: 3 levels of panels, raised blocks, seams, tiny lights
    float H=0.; vec3 al=alb; float th=1.-.016*uGLD;
    for(int l=0;l<3;l++){ float sc=l==0?1.:l==1?3.3:10.7; float k=1.-smoothstep(.1,.5,fw*sc); if(k<=0.) break;
      float cid; vec2 q=uv*sc+float(l)*31.7; vec4 p=panel(q,float(l),cid);
      float seam=1.-smoothstep(0.,.045+fw*sc*.6,p.w);
      float raise=step(.42,cid)*(.25+cid)*(1.-seam);
      float inner=0.; if(cid>.78){ vec2 c=vec2(p.z*.5,.5); vec2 d=abs(p.xy-c)-vec2(p.z*.28,.22); inner=1.-smoothstep(0.,.03,max(d.x,d.y)); }
      H+=(raise+inner*.6-seam*.7)*k/sc;
      al*=mix(1.,(.78+.44*cid)*(1.-seam*.55),k*(l==0?1.:.7));
      if(lights && l>0){ float lh=h12(vec2(cid*91.3,float(l)+2.)); if(lh>th){
        vec2 lc=vec2(p.z*(.2+.6*h12(vec2(cid,7.))),.2+.6*h12(vec2(cid,9.))); float d=length(p.xy-lc);
        float rr=.06, rp=max(rr,fw*sc*.9); float I=(rr*rr)/(rp*rp);
        vec3 lcol=h12(vec2(cid,3.))>.5?uGL1:uGL2; r.emis+=lcol*uGLK*I*smoothstep(rp,rp*.3,d); } }
    }
    r.h=H; r.alb=al; r.rough=clamp(rough+(fb(uv*3.)-.5)*.25,.05,1.);
  } else if(id==3){ // grate / slats
    float fx=max(fwidth(uv.x)*4.,1e-5); float k=1.-smoothstep(.12,.45,fx); float s=fract(uv.x*4.);
    float slat=smoothstep(0.,.08+fx,s)*smoothstep(.62,.54-fx,s); slat=mix(.6,slat,k); // the slats fade to their mean far away (no moire)
    r.h=(slat-.6)*.5*k; r.alb*=.25+.75*slat;
  } else if(id==4){ // fabric / suit: weave + soft folds
    float k=1.-smoothstep(.05,.3,fw*16.); float wv=sin(uv.x*100.)*sin(uv.y*100.);
    r.h=wv*.02*k+(fb(uv*1.5)-.5)*.25; r.alb*=.92+.16*fb(uv*6.); r.rough=clamp(rough+.15,0.,1.);
  } else if(id==5){ // rust patches
    float n=fb(uv*1.7); float m=smoothstep(.48,.7,n); vec3 rc=vec3(.3,.15,.08)*(.6+.8*fb(uv*9.));
    r.alb=mix(alb,rc,m); r.rough=mix(rough,.95,m); r.metal=-m; r.h=(fb(uv*14.)-.5)*.2*m;
  } else if(id==6){ // skin
    r.alb*=.95+.1*fb(uv*8.); r.h=(fb(uv*30.)-.5)*.03; r.rough=clamp(rough,.35,.8);
  } else if(id==7){ // rock
    float n=fb(uv*2.); r.h=(n-.5)*1.2+(fb(uv*9.)-.5)*.3; r.alb*=.75+.5*n; r.rough=.9;
  } else if(id==8){ // hex cells
    vec2 q=uv*vec2(1.,1.1547); q.x+=mod(floor(q.y),2.)*.5; vec2 f=fract(q)-.5; float e=max(abs(f.x),abs(f.y)*.866+abs(f.x)*.5);
    float k=1.-smoothstep(.1,.4,fw); float seam=mix(.2,smoothstep(.42-fw,.48+fw,e),k); r.h=-seam*.4*k; r.alb*=1.-seam*.5;
  } else if(id==10){ // hair: strands along v, darker roots between the locks, sheen
    float k=1.-smoothstep(.15,.5,fw*25.); float st=fb(vec2(uv.x*38.,uv.y*2.5)); float lk=fb(vec2(uv.x*7.,uv.y*.7)+3.);
    r.alb*=mix(1.,.62+.7*st,k)*(.8+.4*lk); r.h=(st-.5)*.3*k; r.rough=clamp(rough-.12+st*.25,.2,1.);
  } else if(id==9){ // hazard stripes
    float x=(uv.x+uv.y)*1.5, w=max(fwidth(x),1e-5); float s=clamp((abs(fract(x+.25)-.5)-.25)/w+.5,0.,1.);
    s=mix(.5,s,1.-smoothstep(.3,.6,w)); r.alb=mix(alb,vec3(.03),s);
  }
  if(grime>0.){ float n=fb(uv*.37+11.); float n2=fb(uv*2.3+5.); float g=smoothstep(.38,.85,n*.7+n2*.3)*grime;
    r.alb*=1.-.6*g; r.alb=mix(r.alb,r.alb*vec3(1.2,.92,.7),g*.7); r.rough=mix(r.rough,1.,g*.6); r.metal-=g*.5; }
  return r;
}
vec3 bump(vec3 p, vec3 n, float h){ vec3 dpx=dFdx(p), dpy=dFdy(p); float dhx=dFdx(h), dhy=dFdy(h);
  vec3 r1=cross(dpy,n), r2=cross(n,dpx); float det=dot(dpx,r1); if(abs(det)<1e-12) return n;
  vec3 g=sign(det)*(dhx*r1+dhy*r2); return normalize(abs(det)*n-g); }
// ka: energy kept by a sphere light that widened the highlight (area lights)
vec3 brdf(vec3 n, vec3 v, vec3 l, vec3 dc, vec3 f0, float a, float wrap, float ka){
  float nl0=dot(n,l); float nlw=clamp((nl0+wrap)/(1.+wrap),0.,1.); float nl=max(nl0,0.);
  vec3 h=normalize(l+v); float nh=max(dot(n,h),0.), vh=max(dot(v,h),0.), nv=max(dot(n,v),1e-3);
  float a2=a*a; float d=nh*nh*(a2-1.)+1.; float D=a2/(3.14159*d*d);
  float k=a*.5; float V=.25/((nv*(1.-k)+k)*(nl*(1.-k)+k)+1e-4);
  vec3 F=f0+(1.-f0)*pow(1.-vh,5.);
  return dc*nlw*(1.-F)+min(D*V*ka,40.)*F*nl*3.14159;
}
// point, spot and area lights (shadow maps, cones, sizes)
vec3 lightsSum(vec3 n, vec3 v, vec3 dc, vec3 f0, float a, float wrap, bool pbr){ vec3 s=vec3(0.);
  for(int i=0;i<${NL};i++){ if(float(i)>=uNL) break; vec3 ld=uLP[i].xyz-vPos; float d=length(ld); ld/=d;
    float fall=clamp(1.-pow(d/uLP[i].w,4.),0.,1.); fall=fall*fall/(1.+d*d)*spotK(i,ld); if(fall<=0.) continue;
    fall*=lshadow(i,vPos,n,ld);
    if(pbr){ float aa=clamp(a+uLX[i].y/(2.*d),a,1.); s+=brdf(n,v,ld,dc,f0,aa,wrap,(a*a)/(aa*aa))*uLC[i]*fall; }
    else s+=dc*uLC[i]*max(dot(n,ld),0.)*fall; }
  return s; }
// sunlight under the water: absorbed with the depth, focused into caustics
vec3 sunUW(vec3 p){
#ifndef F_WATER
  return uSunCol;
#endif
  if(p.y>=uWaterY) return uSunCol; float dd=uWaterY-p.y; vec3 c=uSunCol*exp(-uWaterAbs*dd/max(uSun.y,.25));
  if(uCaus>0.){ vec2 q=(p.xz+uSun.xz/max(uSun.y,.2)*dd)*.11; c*=.35+caus(q*3.,uTime*.7)*uCaus*2.6*exp(-dd*.05); } return c; }
// shadows of the clouds on the ground
float cloudSh(vec3 p){
#ifndef F_CLOUD
  return 1.;
#endif
  if(uCloudCov<=0.) return 1.; vec3 q=p+uSun*max(uCloudH-p.y,0.)/max(uSun.y,.08);
  float c=fb(q.xz/900.+uWind*uTime*.002+3.7); return 1.-.72*smoothstep(1.-uCloudCov,1.-uCloudCov+.28,c); }
// snow cover, wet ground with puddles, wear (chipped paint on the edges, streaks, dust)
void weather(inout vec3 base, inout float rough, inout float metal, vec3 n, vec3 n0, float w, out float refl){ refl=0.;
#ifdef F_WEAR
  if(w>0.){ float curv=clamp(length(fwidth(n0))/max(length(fwidth(vPos)),1e-4)*.12,0.,1.);
    float nz=fb(vPos.xy*2.3+vPos.z*1.7+.5), nz2=fb(vPos.zy*7.1+vPos.x*3.3);
    float chip=smoothstep(.62,.72,nz*.55+nz2*.25+curv*.7)*w;
    base=mix(base,vec3(.42,.41,.4),chip); metal=mix(metal,1.,chip); rough=mix(rough,.38,chip);
    float st=fb(vec2((vPos.x+vPos.z)*5.,vPos.y*.35)); base*=1.-w*.4*smoothstep(.45,.8,st)*(1.-abs(n.y));
    base=mix(base,vec3(.46,.42,.36),w*.45*smoothstep(.55,.95,n.y)*fb(vPos.xz*1.3)); rough=mix(rough,1.,w*.25); }
#endif
#ifdef F_WEATHER
  if(uSnow>0.){ float c=smoothstep(1.-uSnow,1.-uSnow+.18,n.y*.85+(fb(vPos.xz*.6)-.5)*.35+.15);
    base=mix(base,vec3(.9,.93,.98),c); rough=mix(rough,.75,c); metal*=1.-c; }
  if(uWet>0.){ float up=smoothstep(.55,.9,n.y); float pud=smoothstep(.5,.6,fb(vPos.xz*.22+1.3))*up*uWet;
    base*=1.-.38*uWet*up*(1.-metal); rough=mix(rough,rough*.35,uWet*up); rough=mix(rough,.02,pud); refl=max(pud,uWet*up*.25); }
#endif
  refl=max(refl,smoothstep(.55,.92,1.-rough)*(.25+.75*metal)); }
// hexagon cell edges of an energy shield, laid out by the direction of the surface normal (24 cells around)
float shieldHex(vec3 n){ vec2 q=vec2(atan(n.z,n.x)*3.8197, asin(clamp(n.y,-1.,1.))*3.8197*1.1547);
  vec2 r=vec2(1.,1.7320508), h=r*.5, a=mod(q,r)-h, b=mod(q-h,r)-h, g=dot(a,a)<dot(b,b)?a:b;
  float d=max(dot(abs(g),vec2(.5,.8660254)),abs(g.x)); return smoothstep(.43,.49,d); }
void main(){
#ifdef F_CLIP
  if(uClip.y>0.){ float dc=length(uCam-vPos); if(dc<uClip.x||dc>=uClip.y) discard; }
#endif
  vec3 n=normalize(vNrm); if(!gl_FrontFacing) n=-n; vec3 n0=n;
  vec3 v=normalize(uCam-vPos);
  vec3 base=vCol; float alpha=vEA.y, sp=vX.y; vec2 uv=vUV;
#ifdef F_AFFINE
  uv=vUVa.xy/vUVa.z; { vec3 tc=floor(vPos*2.5+n0*.01); base*=.84+.3*fract(sin(dot(tc,vec3(12.9898,78.233,37.719)))*43758.5453); }
#endif
#ifdef F_TEX
  if(sp>15.5){ vec4 t=texSlot(sp,uv); base*=t.rgb; alpha*=t.a; if(t.a<.5&&uOpaque>.5) discard; }
#endif
  float rough=vRMP.x, metal=vRMP.y, refl=0.;
  bool shield=false;
#ifdef F_SHIELD
  shield=sp>1.5&&sp<2.5;
#endif
  float nvS=max(dot(n,v),0.);
#if !defined(F_REAL) || defined(F_EARTH)
  if(uReal<0.5 || uEarth>0.5){
    weather(base,rough,metal,n,n0,vX.x,refl);
    float ndl=dot(n,uSun);
    float sh = (uShadowOn>0.5 && uEarth<0.5) ? shadow(vPos,n)*cloudSh(vPos) : 1.;
    float diff=max(ndl,0.)*sh;
    if(uToon>0.5){ float t=ndl*sh; diff=0.45*smoothstep(0.0,0.06,t)+0.55*smoothstep(0.42,0.48,t); }
    if(uAnime>0.5){ float t=ndl*sh; diff=.92*smoothstep(.02,.05,t)+.18*smoothstep(.8,.83,t); }
    vec3 up = uEarth>0.5 ? normalize(vPos-uEarthC) : vec3(0,1,0);
    float hemi = dot(n,up)*0.5+0.5;
    vec3 amb = mix(uGnd,uSky,hemi);
    if(uAnime>0.5) amb=mix(uGnd,uSky,.6)*vec3(.82,.86,1.12)*1.15;
#ifdef F_ENV
    if(uEnvOn>.5&&uEarth<.5) amb=envAt(n,uEnvMax-1.);
#endif

    float rim = pow(1.-nvS,4.);
    vec3 col = base*(amb + sunUW(vPos)*diff) + rim*uSky*uRim*base + lightsSum(n,v,base,vec3(0.),1.,0.,false);
    if(uAnime>0.5) col+=(base*.6+.25)*uSunCol*smoothstep(.55,.62,1.-nvS)*smoothstep(-.2,.3,dot(n,uSun)+.3)*.55;
    if(uEarth>0.5){
      float fr = pow(1.-max(dot(up,v),0.),2.5);
      float lit = clamp(dot(up,uSun)*2.+0.3,0.,1.);
      col = mix(col, uAtmo*(0.25+0.6*lit), clamp(fr*0.6,0.,1.));
    }
    col = mix(col, base*uEmisK, vEA.x);
    if(shield){ float fr=pow(1.-nvS,2.5), hx=shieldHex(normalize(vNrm)); col=base*uEmisK*(.06+1.6*fr+.55*hx); alpha*=.1+.8*fr+.35*hx; }
    float f=fogAt(vPos)*(1.-vEA.x*0.7)*(uEarth>0.5?0.35:1.);
    col=mix(col,fogCol(v),f);
    o=vec4(fin(col), uOpaque>0.5&&uReal>0.5 ? 0. : alpha);
    return;
  }
#endif
#ifdef F_REAL
  // ----- real: PBR + procedural surface -----
  vec3 emis=vec3(0.); float wrap=0., h=0.;
  if(vRMP.z>0.){ Pt p; float tw;
#ifdef F_TRI
    if(sp>.5&&sp<1.5){ float sc=(sp-1.)/.99*8.; vec3 w3=pow(abs(n),vec3(4.)); w3/=w3.x+w3.y+w3.z; // triplanar: 3 projections blended by the normal
      Pt px=pattern(vRMP.z,vPos.zy*sc,base,rough), py=pattern(vRMP.z,vPos.xz*sc,base,rough), pz=pattern(vRMP.z,vPos.xy*sc,base,rough);
      p.alb=px.alb*w3.x+py.alb*w3.y+pz.alb*w3.z; p.h=px.h*w3.x+py.h*w3.y+pz.h*w3.z; p.rough=px.rough*w3.x+py.rough*w3.y+pz.rough*w3.z;
      p.emis=px.emis*w3.x+py.emis*w3.y+pz.emis*w3.z; p.metal=px.metal*w3.x+py.metal*w3.y+pz.metal*w3.z; tw=1./max(sc,1e-3); }
    else
#endif
    { p=pattern(vRMP.z,uv,base,rough); tw=length(dFdx(vPos))/max(length(dFdx(uv)),1e-6); }
    base=p.alb; rough=p.rough; metal=clamp(metal+p.metal,0.,1.); emis=p.emis;
    if(int(floor(vRMP.z+1e-3))==6) wrap=.35;
    h=p.h*tw*uBump*.06; }
#ifdef F_CLAY
  if(uClay>0.){ vec3 fq=fract(vPos*.9)-.5; h+=uClay*sin(dot(vPos,vec3(31.,17.,23.))+fb(vPos.xy*2.+vPos.z)*9.)*.002+uClay*(fb(vPos.xz*4.+vPos.y*3.)-.5)*.012
      +uClay*smoothstep(.55,.7,fb(vPos.xz*.8+vPos.y*.6))*sin(length(fq)*80.)*.012;
    rough=mix(rough,.36,uClay); metal*=1.-uClay; wrap=max(wrap,.45*uClay); }
#endif
  if(vRMP.z>0.||uClay>0.) n=bump(vPos,n,h);
  weather(base,rough,metal,n,n0,vX.x,refl);
  float a=max(rough*rough,.01); vec3 f0=mix(vec3(.04),base,metal); vec3 dc=base*(1.-metal);
  float sh=uShadowOn>0.5?shadowSoft(vPos,n)*cloudSh(vPos):1.;
  vec3 sunC=sunUW(vPos);
  vec3 Lo=brdf(n,v,uSun,dc,f0,a,wrap,1.)*sunC*sh;
  if(wrap>0.){ float nl=dot(n,uSun); Lo+=dc*sunC*vec3(1.,.32,.18)*(.3+uClay*.25)*clamp(1.-abs(nl-.1)*1.6,0.,1.)*mix(.35,1.,sh); } // subsurface: red light bleeding past the terminator
  Lo+=lightsSum(n,v,dc,f0,a,wrap,true);
  vec3 rf=reflect(-v,n); vec3 amb, env;
#ifdef F_ENV
  if(uEnvOn>.5){ amb=envAt(n,uEnvMax-1.); env=envAt(rf,rough*(uEnvMax-1.5)); }
  else
#endif
  { float hemi=dot(n,vec3(0,1,0))*.5+.5; amb=mix(uGnd,uSky,hemi); env=mix(uGnd,uSky,clamp(rf.y*.5+.5,0.,1.))*(1.3-rough*.6); }
#ifdef F_WATER
  if(vPos.y<uWaterY){ vec3 k=exp(-uWaterAbs*(uWaterY-vPos.y)*.5); amb*=k; env*=k; }
#endif
  float nv=max(dot(n,v),1e-3); vec3 F=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.);
  vec3 ambC=dc*amb+env*F;
  vec3 col=Lo+ambC+pow(1.-nv,4.)*uSky*uRim*base;
  col=mix(col,base*uEmisK,vEA.x)+emis*uEmisK;
  if(shield){ float fr=pow(1.-nvS,2.5), hx=shieldHex(normalize(vNrm)); col=base*uEmisK*(.06+1.6*fr+.55*hx); alpha*=.1+.8*fr+.35*hx; }
  float f=fogAt(vPos)*(1.-vEA.x*0.7);
  col=mix(col,fogCol(v),f);
  // alpha of an opaque surface = how much of it is ambient light (the SSAO darkens that part only) + 2 x the screen-space reflection level (0..7)
  float aoW=clamp(dot(ambC,vec3(.3,.6,.1))/max(dot(col,vec3(.3,.6,.1)),1e-4)*1.3+.2,0.,1.)*(1.-vEA.x)*(1.-f);
  o=vec4(fin(col), uOpaque>0.5 ? aoW+2.*floor(refl*(1.-f)*7.+.5) : clamp(alpha,0.,1.));
#endif
}`;

const VS_SH=`#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=4) in vec2 aUV; layout(location=6) in vec2 aX; uniform mat4 uVP; out vec2 vUV; out float vS; out vec3 vW;
void main(){ vUV=aUV; vS=aX.y; vW=aPos; gl_Position=uVP*vec4(aPos,1.); }`;
// depth only (shadow maps, prepass): the texels of a cut-out texture under alpha 0.5 are holes
// Z (point / spot tiles of the atlas): the depth from the interpolated position, with the slope bias of the polygon offset;
// the software GL gave a wrong depth (and made-up fragments) to the triangles cut by the near plane of a cube face
const fsSh=(Z)=>`#version 300 es
precision highp float; in vec2 vUV; in float vS; in vec3 vW; out vec4 o; uniform sampler2D uT0, uT1, uT2, uT3; uniform mat4 uVP; uniform vec4 uVPr;
void main(){ if(vS>15.5){ int k=int(vS-15.5); float a= k==0?texture(uT0,vUV).a:k==1?texture(uT1,vUV).a:k==2?texture(uT2,vUV).a:texture(uT3,vUV).a; if(a<.5) discard; }
${Z?`  vec4 c=uVP*vec4(vW,1.); if(c.w<=0.) discard;
  vec2 sp=uVPr.xy+(c.xy/c.w*.5+.5)*uVPr.zw; if(any(greaterThan(abs(sp-gl_FragCoord.xy),vec2(3.)))) discard;
  float d=c.z/c.w*.5+.5; gl_FragDepth=clamp(d+max(abs(dFdx(d)),abs(dFdy(d)))*1.5+4e-7,0.,1.);
`:''}  o=vec4(1.); }`;
const FS_SH=fsSh(false), FS_SHZ=fsSh(true);
const VS_DEC=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec2 aUV; uniform mat4 uVP; out vec3 vPos; out vec2 vUV;
void main(){ vPos=aPos; vUV=aUV; gl_Position=uVP*vec4(aPos,1.); }`;
const FS_DEC=`#version 300 es
precision highp float;
in vec3 vPos; in vec2 vUV; out vec4 o; uniform sampler2D uTex; uniform vec3 uN, uSun, uSunCol, uSky, uGnd, uCam, uFogCol; uniform float uFog, uE, uA;
uniform mat4 uLVP; uniform highp sampler2DShadow uShadow;
float shadow(vec3 p, vec3 n){ vec3 nl = dot(n,uSun)>0.? n : -n; vec4 ls=uLVP*vec4(p+nl*0.04,1.); vec3 q=ls.xyz/ls.w*0.5+0.5;
  if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.; float s=0.; vec2 ts=1./vec2(textureSize(uShadow,0));
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) s+=texture(uShadow,vec3(q.xy+vec2(i,j)*ts,q.z-0.0008)); return s/9.; }
void main(){ vec4 t=texture(uTex,vUV); if(t.a<0.02) discard; vec3 b=pow(t.rgb,vec3(2.2));
  vec3 n=normalize(uN); if(!gl_FrontFacing) n=-n; float diff=max(dot(n,uSun),0.)*shadow(vPos,n);
  vec3 amb=mix(uGnd,uSky,n.y*.5+.5); vec3 c=b*(amb+uSunCol*diff); c=mix(c,b*2.2,uE);
  float d=length(uCam-vPos); c=mix(c,uFogCol,(1.-exp(-d*uFog))*(1.-uE*.7)); o=vec4(c,t.a*uA); }`;
const VS_FS=`#version 300 es
precision highp float; layout(location=0) in vec2 aP; out vec2 vUV; void main(){ vUV=aP*.5+.5; gl_Position=vec4(aP,0.,1.); }`;
const FS_SKY=`#version 300 es
precision highp float; in vec2 vUV; out vec4 o;
uniform mat4 uInvVP; uniform vec3 uCam, uEarthC, uAtmo, uSpace, uSun, uZen, uHor, uBelow; uniform float uR, uH, uStars, uMode, uSunSize;
uniform vec3 uGalN, uGalCore, uGalCol, uGalDust; uniform float uGalW, uGalK, uGalaxies, uSunDisc;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float stars(vec3 d, float sc, float th){
  vec2 uv=vec2(atan(d.z,d.x), asin(clamp(d.y,-1.,1.)))*sc; vec2 c=floor(uv); vec2 f=fract(uv);
  float s=0.; for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){ vec2 cc=c+vec2(i,j); float h=h21(cc); if(h>th){ vec2 sp=vec2(h21(cc+7.1),h21(cc+3.7))*.8+.1; float dd=length(f-vec2(i,j)-sp); s+=smoothstep(.09,0.,dd)*(h-th)/(1.-th)*2.; } }
  return s;
}
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb3(vec3 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n3(p); p=p*2.07+vec3(13.1,7.7,3.3); a*=.5; } return s/.96875; }
// far galaxies: small soft ellipses
float galaxies(vec3 d){ vec2 uv=vec2(atan(d.z,d.x), asin(clamp(d.y,-1.,1.)))*38.; vec2 c=floor(uv), f=fract(uv); float h=h21(c+.37);
  if(h<.94) return 0.; vec2 p=f-(vec2(h21(c+5.1),h21(c+9.3))*.6+.2); float an=h21(c+2.2)*3.14; mat2 R=mat2(cos(an),sin(an),-sin(an),cos(an)); p=R*p;
  float e=.25+.6*h21(c+4.4); float r=length(p/vec2(1.,e)); float sz=.035+.05*h21(c+6.6); return exp(-r*r/(sz*sz))*(h-.94)*12.; }
uniform float uCloudCov, uCloudH, uCloudT, uCloudDen, uTime, uEquirect, uSkyK, uSeed, uHdrK, uHdrRot, uMoonK; uniform vec2 uWind; uniform vec3 uSunC, uSkyA, uGndC, uMoon, uFogC;
uniform sampler2D uHdr;
// sky of the atmosphere (single scattering, Rayleigh + Mie), the camera on the ground of an Earth-sized planet
const vec3 BR=vec3(5.8e-6,13.5e-6,33.1e-6); const float BM=21e-6;
vec3 atmo(vec3 d, vec3 s){ float R0=6360e3, R1=6420e3; vec3 o=vec3(0.,R0+2.,0.); d.y=max(d.y,0.)*.96+.04; d=normalize(d); // the grazing path is lifted: 12 even steps over 900 km of air would darken the horizon
  float b=dot(o,d), c=dot(o,o)-R1*R1; float t1=-b+sqrt(max(b*b-c,0.)); float ds=t1/12.;
  vec3 sR=vec3(0.), sM=vec3(0.); float odR=0., odM=0.; float mu=dot(d,s); float pR=.0597*(1.+mu*mu); float g=.76;
  float pM=.1194*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
  for(int i=0;i<12;i++){ vec3 p=o+d*(float(i)+.5)*ds; float hh=length(p)-R0; float hr=exp(-hh/8e3)*ds, hm=exp(-hh/1.2e3)*ds; odR+=hr; odM+=hm;
    float bl=dot(p,s), cl=dot(p,p)-R1*R1; float tl=-bl+sqrt(max(bl*bl-cl,0.)); float dl=tl/4.; float lR=0., lM=0., ok=1.;
    for(int j=0;j<4;j++){ vec3 q=p+s*(float(j)+.5)*dl; float hl=length(q)-R0; if(hl<0.){ ok=0.; break; } lR+=exp(-hl/8e3)*dl; lM+=exp(-hl/1.2e3)*dl; }
    vec3 at=exp(-(BR*(odR+lR)+BM*1.1*(odM+lM))); sR+=at*hr*ok; sM+=at*hm*ok; }
  vec3 sc=(sR*BR*pR+sM*BM*pM)*20.;
  // multiple scattering (missing from the single-scattering march): a whiter, bluer horizon while the sun is up
  float hz=exp(-d.y*7.)*.9*clamp(s.y*4.+.2,0.,1.); return mix(sc,vec3(dot(sc,vec3(.3,.5,.2)))*vec3(.86,.95,1.12),hz); }
// volumetric clouds: a slab from uCloudH to uCloudH + uCloudT, raymarched with a few light steps toward the sun
float cden(vec3 p, int oc){ float hf=clamp((p.y-uCloudH)/uCloudT,0.,1.); float prof=smoothstep(0.,.18,hf)*smoothstep(1.,.45,hf);
  vec3 q=p/1100.+vec3(uWind.x,0.,uWind.y)*uTime*.002; float s=0.,a=.5; for(int i=0;i<5;i++){ if(i>=oc) break; s+=a*n3(q); q=q*2.07+vec3(13.1,7.7,3.3); a*=.5; }
  s/=1.-pow(.5,float(oc)); float cov=uCloudCov; return clamp((s-(1.-cov))/max(cov,.05)*1.6,0.,1.)*prof; }
vec4 clouds(vec3 ro, vec3 d){ if(uCloudCov<=0.) return vec4(0.,0.,0.,1.);
  // far away the slab melts into an even layer of its average colour (no clear band at the horizon); dense clouds have dark bellies
  float dk=clamp((uCloudDen-1.)/1.5,0.,1.), cv=clamp(uCloudCov*1.15,0.,1.); vec3 far=uSkyA*(.5+.3*(1.-dk))+uSunC*max(uSun.y,0.)*.25*(1.-dk);
  if(d.y<=.015) return vec4(far*cv,1.-cv);
  float t0=max((uCloudH-ro.y)/d.y,0.), t1=(uCloudH+uCloudT-ro.y)/d.y; if(t1<=0.) return vec4(0.,0.,0.,1.); t1=min(t1,t0+7000.);
  float st=(t1-t0)/16.; float T=1.; vec3 L=vec3(0.); float j=h21(gl_FragCoord.xy+uSeed); float mu=dot(d,uSun);
  float ph=mix(.08*(1.+mu*mu),.6*pow(max(mu,0.),12.),.35)+.08;
  for(int i=0;i<16;i++){ vec3 p=ro+d*(t0+(float(i)+j)*st); float den=cden(p,4); if(den<.005) continue;
    float ls=0.; for(int k=1;k<=3;k++) ls+=cden(p+uSun*float(k*k)*70.,3)*float(k*2-1)*70.;
    float tl=exp(-ls*uCloudDen*.012); float pw=1.-exp(-den*uCloudDen*1.2);
    vec3 Lc=uSunC*tl*ph*(.6+.8*pw)*4.*(1.-.5*dk)+uSkyA*(.3+.7*clamp((p.y-uCloudH)/uCloudT,0.,1.))*(1.-.45*dk)*(1.25-.6*den);
    float a=exp(-den*st*uCloudDen*.0035); L+=T*(1.-a)*Lc; T*=a; if(T<.03) break; }
  float fade=exp(-t0*1.2e-4); return vec4(L*fade+far*cv*(1.-fade),mix(1.-cv,T,fade)); }
mat3 rotY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
vec3 dirOf(){ if(uEquirect>.5){ float ph=(vUV.x-.5)*6.2832, th=(vUV.y-.5)*3.14159; return vec3(cos(th)*cos(ph),sin(th),cos(th)*sin(ph)); }
  vec4 p0=uInvVP*vec4(vUV*2.-1.,-1.,1.), p1=uInvVP*vec4(vUV*2.-1.,1.,1.); return normalize(p1.xyz/p1.w-p0.xyz/p0.w); }
void main(){
  vec3 d=dirOf();
  float sd=max(dot(d,uSun),0.);
  if(uMode>3.5){ vec3 r=rotY(uHdrRot)*d; o=vec4(texture(uHdr,vec2(atan(r.z,r.x)/6.2832+.5,asin(clamp(r.y,-1.,1.))/3.14159+.5)).rgb*uHdrK,0.); return; }
  if(uMode>2.5){ vec3 c; if(d.y>=0.){ c=atmo(d,uSun)*uSkyK;
      c+=uSunC*smoothstep(1.-uSunSize*0.00004,1.-uSunSize*0.00002,sd)*60.*step(-.02,uSun.y); // sun disc
      // twilight (sun just under the horizon): a deep blue dome and the orange afterglow on the sun side
      float tw=smoothstep(.04,-.04,uSun.y)*smoothstep(-.2,-.06,uSun.y); vec3 sh=normalize(vec3(uSun.x,0.,uSun.z)+1e-5);
      c+=tw*(vec3(.03,.055,.13)*(1.-d.y*.5)+vec3(.16,.06,.02)*pow(max(dot(sh,d),0.),3.)*exp(-d.y*7.));
      float night=clamp(-uSun.y*8.,0.,1.); if(night>0.){ c+=stars(d,140.,.985)*night*vec3(.9,.95,1.)*.8+vec3(.004,.006,.012)*night;
        float md=max(dot(d,uMoon),0.); c+=vec3(.9,.92,1.)*uMoonK*(smoothstep(.99994,.99997,md)*3.+pow(md,300.)*.08); }
      vec4 cl=clouds(uCam,d); cl.rgb=mix(cl.rgb,c*(1.-cl.a),exp(-max(d.y,0.)*18.)); c=c*cl.a+cl.rgb; } // far clouds melt into the haze of the horizon
    else c=mix(uFogC,atmo(vec3(d.x,0.,d.z),uSun)*uSkyK,exp(d.y*60.)); // under the horizon: the far fog, so a far ground or sea melts into it
    o=vec4(c,0.); return; }
  if(uMode>1.5){ o=vec4(uSpace,0.); return; }
  if(uMode>0.5){ float y=d.y; vec3 c = y>0. ? mix(uHor,uZen,pow(clamp(y,0.,1.),0.55)) : mix(uHor,uBelow,clamp(-y*6.,0.,1.));
    c += vec3(1.,.93,.78)*(smoothstep(1.-uSunSize*0.0004,1.-uSunSize*0.0002,sd)*6.+pow(sd,24.)*.35+pow(sd,4.)*.08);
    c += stars(d,140.,.99)*uStars*clamp(y*3.,0.,1.); o=vec4(c,0.); return; }
  vec3 oc=uCam-uEarthC; float b=dot(oc,d);
  float tca=-b; vec3 cp=uCam+d*max(tca,0.); float dist=length(cp-uEarthC);
  float h=max(dist-uR,0.);
  float glow=exp(-h/uH);
  float g2=exp(-h/(uH*4.));
  vec3 col=uSpace*(0.6+0.4*(1.-abs(d.y)));
  col += stars(d,180.,.985)*vec3(.9,.95,1.)*uStars + stars(d,90.,.992)*vec3(1.,.95,.9)*uStars*1.2;
  if(uGalK>0.){ // galactic band with dust lanes, a brighter core and far galaxies
    float y=dot(d,uGalN); float band=exp(-y*y/(uGalW*uGalW)); float wide=exp(-y*y/(uGalW*uGalW*6.));
    float core=pow(max(dot(d,uGalCore),0.),5.);
    float cl=fb3(d*5.+2.), cl2=fb3(d*17.+7.);
    float lane=exp(-pow((y+(fb3(d*3.)-.5)*uGalW*.6)/(uGalW*.33),2.))*smoothstep(.38,.72,fb3(d*8.+11.));
    float dust=smoothstep(.45,.8,fb3(d*13.+3.))*band;
    vec3 g=uGalCol*(band*(.25+1.25*cl*cl2)+wide*.18+core*band*1.8);
    g*=1.-.88*lane; g*=1.-.5*dust; g+=uGalDust*lane*.05;
    col+=g*uGalK;
    col+=stars(d,300.,.975)*band*uGalK*.8*vec3(1.,.93,.85)+stars(d,520.,.985)*band*uGalK*.5;
    col+=galaxies(d)*uGalaxies*vec3(1.,.9,.8)*.6;
  }
  float sunside = clamp(dot(normalize(cp-uEarthC),uSun)*1.5+0.6,0.15,1.);
  if(uR>0.){ col = mix(col, uAtmo*1.6*sunside, clamp(glow,0.,1.));
  col += uAtmo*0.35*g2*sunside; }
  col+=vec3(1.,.95,.85)*(pow(sd,2000.)*30.+pow(sd,60.)*.15)*uSunDisc;
  o=vec4(col,0.);
}`;
const FS_POST=`#version 300 es
precision highp float; in vec2 vUV; out vec4 o;
uniform sampler2D uCol, uDepth, uBloomT, uBloom2T, uShaftT, uShaftT2; uniform vec2 uRes; uniform vec4 uFl[4], uHt[8]; uniform vec3 uFlC[4], uShaftCol2; uniform float uNF, uNH, uShaftK2, uAlphaOut; uniform float uNear,uFar,uFocus,uRange,uMaxCoC,uNearSharp,uSkyCoC;
uniform vec3 uTint, uLift, uOutCol, uShaftCol; uniform float uSat, uCon, uVig, uExpo, uFrost, uHeat, uBlurAll, uBloom, uBloomWide, uShaftK, uCA, uGrain, uTime, uOrtho, uPixel, uPoster, uOutline, uOutTh;
float lin(float z){ if(z>=0.99999) return 1e6; if(uOrtho>0.5) return uNear+z*(uFar-uNear); z=z*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
float coc(float d){ if(d>1e5) return uSkyCoC+uBlurAll; if(d<uNearSharp) return uBlurAll; return clamp(abs(d-uFocus)/uRange,0.,1.)*uMaxCoC+uBlurAll; }
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p*=2.1; a*=.5;} return s; }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  vec2 uv=vUV;
  if(uPixel>1.){ uv=(floor(uv*uRes/uPixel)+.5)*uPixel/uRes; }
  float rad = length((uv-.5)*vec2(uRes.x/uRes.y,1.))/0.95;
  // heat: distortion
  if(uHeat>0.){ float m=uHeat*(0.35+0.65*smoothstep(.2,1.,rad)); uv+=vec2(fb(uv*vec2(9.,22.)+uTime)-.5, fb(uv*vec2(14.,30.)-uTime)-.5)*0.012*m; }
  // heat haze above fires, explosions, engines (S.heat regions)
  for(int k=0;k<8;k++){ if(float(k)>=uNH) break; vec2 d=(uv-uHt[k].xy)*vec2(uRes.x/uRes.y,1.); float r=length(d)/max(uHt[k].z,1e-4);
    if(r<1.){ float m=(1.-r*r)*uHt[k].w; uv+=vec2(fb(uv*vec2(30.,55.)+vec2(0.,-uTime*2.))-.5,fb(uv*vec2(38.,64.)+vec2(5.,-uTime*2.6))-.5)*.018*m; } }
  // frost
  float frost=0.;
  if(uFrost>0.){ float n=fb(uv*vec2(uRes.x/uRes.y,1.)*5.); frost=smoothstep(.76,1.08,rad+(n-.5)*.5)*uFrost; }
  float d0=lin(texture(uDepth,uv).r); float c0=coc(d0)+frost*6.;
  vec3 acc=vec3(0.); float wsum=0.;
  const int N=56; const float GA=2.39996323;
  for(int i=0;i<N;i++){
    float r=sqrt((float(i)+.5)/float(N)); float a=float(i)*GA; vec2 off=vec2(cos(a),sin(a))*r*c0/uRes;
    vec2 su=uv+off; float ds=lin(texture(uDepth,su).r); float cs=coc(ds)+frost*6.;
    float w=1.; if(ds<d0 && cs<r*c0*0.9) w=0.05;
    vec3 t=texture(uCol,su).rgb; if(!(t.r<6e4&&t.g<6e4&&t.b<6e4&&t.r>-1.&&t.g>-1.&&t.b>-1.)) t=vec3(0.);
    acc+=t*w; wsum+=w;
  }
  vec3 col=acc/wsum;
  // chromatic aberration (pixels at the frame edge)
  if(uCA>0.){ vec2 off=(uv-.5)*2.*uCA/uRes; vec3 c=texture(uCol,uv).rgb; col.r+=texture(uCol,uv+off).r-c.r; col.b+=texture(uCol,uv-off).b-c.b; col=max(col,0.); }
  // bloom
  if(uBloom>0.){ col+=texture(uBloomT,vUV).rgb*uBloom; if(uBloomWide>0.) col+=texture(uBloom2T,vUV).rgb*uBloomWide; }
  if(uShaftK>0.) col+=texture(uShaftT,vUV).rgb*uShaftK*uShaftCol;
  if(uShaftK2>0.) col+=texture(uShaftT2,vUV).rgb*uShaftK2*uShaftCol2;
  // lens flares of the sun / bright lights: core glow, ghosts along the line through the center, halo, anamorphic streak (hidden when occluded)
  for(int k=0;k<4;k++){ if(float(k)>=uNF) break; vec2 L=uFl[k].xy; vec2 asp=vec2(uRes.x/uRes.y,1.); float vis=0.;
    for(int s=0;s<5;s++){ vec2 so=s==0?vec2(0.):vec2(s==1?3.:s==2?-3.:0.,s==3?3.:s==4?-3.:0.)/uRes; vis+=texture(uDepth,clamp(L+so,0.,1.)).r>=uFl[k].z-2e-5?1.:0.; }
    vis*=.2*smoothstep(-.15,.05,min(min(L.x,1.-L.x),min(L.y,1.-L.y))); if(vis<=0.) continue;
    vec3 fc=uFlC[k]*uFl[k].w*vis; vec2 dir=vec2(.5)-L; float hr=length((vUV-L)*asp);
    col+=fc*(exp(-hr*hr*500.)*.9+exp(-hr*7.)*.05);
    for(int g=0;g<5;g++){ float t=g==0?.45:g==1?.8:g==2?1.2:g==3?1.55:1.95, sz=g==0?.05:g==1?.025:g==2?.085:g==3?.035:.13;
      vec3 tn=g==0?vec3(.4,.7,1.):g==1?vec3(1.,.6,.3):g==2?vec3(.5,1.,.6):g==3?vec3(1.,.4,.8):vec3(.5,.6,1.);
      float dd=length((vUV-L-dir*t)*asp); col+=fc*tn*smoothstep(sz,sz*.55,dd)*.05; }
    col+=fc*vec3(.6,.8,1.)*smoothstep(.035,0.,abs(hr-.34))*.035;
    col+=fc*vec3(.5,.7,1.)*exp(-abs(vUV.y-L.y)*uRes.y*.35)*exp(-abs(vUV.x-L.x)*asp.x*2.5)*.3; }
  if(uOutline>0.){ vec2 px=uOutline/uRes; if(uPixel>1.) px=max(px,vec2(uPixel)/uRes); float dc=lin(texture(uDepth,uv).r); float e=0.;
    for(int k=0;k<4;k++){ vec2 off=k==0?vec2(px.x,0):k==1?vec2(-px.x,0):k==2?vec2(0,px.y):vec2(0,-px.y); float dn=lin(texture(uDepth,uv+off).r); e=max(e,(dn-dc)/min(dc,1e4)); }
    col=mix(col,uOutCol,smoothstep(uOutTh,uOutTh*2.,e)); }
  col*=uExpo; col=col*uTint+uLift;
  col=aces(col);
  col=pow(col,vec3(1./2.2));
  float l=dot(col,vec3(.299,.587,.114)); col=mix(vec3(l),col,uSat); col=(col-.5)*uCon+.5;
  if(uFrost>0.){ vec2 a=uv*vec2(uRes.x/uRes.y,1.); float n2=fb(a*22.); vec3 fc=vec3(.84,.92,1.);
     float cr=smoothstep(.035,0.,abs(fb(a*9.)-.5))+smoothstep(.03,0.,abs(fb(a*21.+3.)-.5))*.7;
     col=mix(col,fc,clamp(frost*(.35+.4*n2)+cr*frost*.6,0.,.8)); }
  if(uHeat>0.){ col+=vec3(.12,.04,-.02)*uHeat*smoothstep(.3,1.1,rad); }
  col*=1.-uVig*smoothstep(.45,1.25,rad);
  if(uPoster>1.) col=floor(col*uPoster+.5)/uPoster;
  col+=(h(uv*uRes+uTime)-.5)*uGrain;
  o=vec4(clamp(col,0.,1.),uAlphaOut>.5&&texture(uDepth,uv).r>=.99999?0.:1.);
}`;
const FS_BRIGHT=`#version 300 es
precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uCol; uniform vec2 uTexel; uniform float uTh;
void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++)for(int j=0;j<4;j++){ vec2 off=vec2(float(i)-1.5,float(j)-1.5)*uTexel; vec3 t=texture(uCol,vUV+off).rgb;
    if(!(t.r<1e4&&t.g<1e4&&t.b<1e4&&t.r>-1.&&t.g>-1.&&t.b>-1.)) t=vec3(0.); c+=min(t,vec3(32.)); } c/=16.; // NaN / Inf safe: one bad pixel would fill a block of the bloom
  float l=max(c.r,max(c.g,c.b)); float k=max(l-uTh,0.)/max(l,1e-4); o=vec4(c*k,1.); }`;
const FS_BLUR=`#version 300 es
precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uTex; uniform vec2 uDir;
void main(){ float w[5]=float[](0.227027,0.1945946,0.1216216,0.054054,0.016216); vec3 c=texture(uTex,vUV).rgb*w[0];
  for(int i=1;i<5;i++){ c+=texture(uTex,vUV+uDir*float(i)).rgb*w[i]; c+=texture(uTex,vUV-uDir*float(i)).rgb*w[i]; } o=vec4(c,1.); }`;
// screen-space ambient occlusion (half resolution, or full resolution with more samples: P.ao.hq)
const FS_AO=`#version 300 es
precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uDepth; uniform mat4 uInvP, uP; uniform float uR, uRK, uPow, uN, uSeed; uniform vec2 uPx;
float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec3 vp(vec2 uv){ float z=texture(uDepth,uv).r; vec4 p=uInvP*vec4(uv*2.-1.,z*2.-1.,1.); return p.xyz/p.w; }
void main(){
  float z=texture(uDepth,vUV).r; if(z>=.99999){ o=vec4(1.); return; }
  vec3 p=vp(vUV);
  vec3 r1=vp(vUV+vec2(uPx.x,0.))-p, l1=p-vp(vUV-vec2(uPx.x,0.)), u1=vp(vUV+vec2(0.,uPx.y))-p, d1=p-vp(vUV-vec2(0.,uPx.y));
  vec3 dx=abs(r1.z)<abs(l1.z)?r1:l1, dy=abs(u1.z)<abs(d1.z)?u1:d1;
  vec3 n=normalize(cross(dx,dy)); if(dot(n,-p)<0.) n=-n;
  float R=uR+(-p.z)*uRK; float a0=h12(gl_FragCoord.xy+uSeed*17.)*6.2832;
  vec3 t=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))); vec3 b=cross(n,t);
  float occ=0.;
  for(int i=0;i<24;i++){ if(float(i)>=uN) break; float fi=(float(i)+.5)/uN; float an=a0+float(i)*2.39996; float st=sqrt(fi), ct=sqrt(1.-fi);
    vec3 dir=t*cos(an)*st+b*sin(an)*st+n*ct; float sc=mix(.15,1.,fi*fi);
    vec3 sp=p+dir*R*sc; vec4 q=uP*vec4(sp,1.); vec2 su=q.xy/q.w*.5+.5;
    if(su.x<0.||su.x>1.||su.y<0.||su.y>1.) continue;
    float sz=vp(su).z; float rc=smoothstep(0.,1.,R/max(abs(p.z-sz),1e-4));
    occ+=(sz>=sp.z+R*.03?1.:0.)*rc; }
  o=vec4(vec3(pow(clamp(1.-occ/uN,0.,1.),uPow)),1.);
}`;
// composition: SSAO, screen-space reflections, contact shadows, bounce light (gi-lite), underwater light, sun god rays,
// spot cones in the fog (shadowed), analytic in-scatter of the point lights
// the alpha of an opaque pixel holds aoW + 2 * reflectance step (0..7)
const FS_COMP=`#version 300 es
precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uCol, uAO, uDepth, uGI; uniform highp sampler2DShadow uShadow, uLShadow;
uniform float uAOk, uAOon, uNV, uSkyT, uSSR, uContact, uGIk, uUnder, uWaterY, uCaus, uVolSun, uVolSunD, uSeed, uTime, uNS;
uniform mat4 uInvVP, uVP, uLVP; uniform mat4 uSVP[16]; uniform vec2 uRes; uniform vec3 uCam, uSun, uSunCol, uSky, uFogCol, uWaterAbs, uDeep;
uniform vec4 uVLP[8]; uniform vec3 uVLC[8]; uniform vec4 uSP[4], uSD[4], uSX[4]; uniform vec3 uSC[4];
float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec3 wpos(vec2 uv, float z){ vec4 p=uInvVP*vec4(uv*2.-1.,z*2.-1.,1.); return p.xyz/p.w; }
vec3 proj(vec3 p){ vec4 c=uVP*vec4(p,1.); return vec3(c.xy/c.w*.5+.5, c.z/c.w*.5+.5)*(c.w>0.?1.:-1.); }
float sunSh(vec3 p){ vec4 l=uLVP*vec4(p,1.); vec3 q=l.xyz/l.w*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.; return texture(uShadow,vec3(q.xy,q.z-.0015)); }
float tileSh(vec3 p, int t){ vec4 l=uSVP[t]*vec4(p,1.); if(l.w<=0.) return 1.; vec3 q=l.xyz/l.w*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.;
  vec2 tc=(vec2(float(t%4),float(t/4))+q.xy*(1.-8./512.)+4./512.)/4.; return texture(uLShadow,vec3(tc,q.z-.002)); }
// caustic pattern; the offset far from 0 avoids 0 / 0 (NaN) near the origin
float caus(vec2 q){ vec2 p=mod(q,6.2832)-250.; vec2 i=p; float c=1.;
  for(int n=0;n<3;n++){ float t=uTime*(1.-3.5/float(n+1)); i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x)); c+=1./length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005))); }
  c=1.17-pow(c/3.,1.4); return min(pow(abs(c),8.),6.); }
void main(){ vec4 c=texture(uCol,vUV); vec3 col=c.rgb; float A=max(c.a,0.); float rk=floor(A*.5)/7.; float aoW=A-2.*floor(A*.5);
  float z=texture(uDepth,vUV).r; bool sky=z>=.99999; vec3 P=wpos(vUV,z); vec3 ro=uCam; vec3 rd=normalize(P-ro); float T=sky?uSkyT:length(P-ro);
  float j=h12(gl_FragCoord.xy+uSeed*31.);
  vec3 N=vec3(0.,1.,0.);
  if(!sky&&(uSSR>.5||uContact>0.)){ vec2 px=1./uRes; vec3 a=wpos(vUV+vec2(px.x,0.),texture(uDepth,vUV+vec2(px.x,0.)).r)-P, b=P-wpos(vUV-vec2(px.x,0.),texture(uDepth,vUV-vec2(px.x,0.)).r);
    vec3 cc=wpos(vUV+vec2(0.,px.y),texture(uDepth,vUV+vec2(0.,px.y)).r)-P, d=P-wpos(vUV-vec2(0.,px.y),texture(uDepth,vUV-vec2(0.,px.y)).r);
    vec3 dx=dot(a,a)<dot(b,b)?a:b, dy=dot(cc,cc)<dot(d,d)?cc:d; N=normalize(cross(dx,dy)); if(dot(N,-rd)<0.) N=-N; }
  if(uAOon>.5){ float ao=texture(uAO,vUV).r; col*=mix(1.,ao,clamp(aoW,0.,1.)*uAOk); }
  // contact shadows: a short march toward the sun through the depth buffer (thin occluders the shadow map misses)
  if(uContact>0.&&!sky&&aoW>0.&&dot(N,uSun)>0.){ float L=.03+T*.004; float sh=0.; vec3 p=P+N*(.01+T*.002);
    for(int i=0;i<10;i++){ p+=uSun*L*(float(i)==0.?j:1.); vec3 s=proj(p); if(s.x<0.||s.x>1.||s.y<0.||s.y>1.) break; float zs=texture(uDepth,s.xy).r; if(zs>=.99999) continue;
      float dz=length(wpos(s.xy,zs)-ro)-length(p-ro); if(dz< -.02*L&&dz> -.3){ sh=1.; break; } }
    col*=1.-sh*uContact*aoW*.55; }
  // screen-space reflections (glossy parts: reflectance step > 1; the lowest step is too rough for a sharp reflection, it only made blocks on the facets)
  if(uSSR>.5&&!sky&&rk>.15){ vec3 r=reflect(rd,N); float st=.08+T*.012; vec3 p=P+N*.01*T; vec3 hit=vec3(0.); float hk=0.;
    for(int i=0;i<24;i++){ p+=r*st*(i==0?j:1.); st*=1.12; vec3 s=proj(p); if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z<0.) break; float zs=texture(uDepth,s.xy).r; if(zs>=.99999) continue;
      float dz=length(p-ro)-length(wpos(s.xy,zs)-ro); if(dz>0.&&dz<st*3.){ vec3 a=p-r*st/1.12, b=p;
        for(int k=0;k<5;k++){ vec3 m=(a+b)*.5; vec3 sm=proj(m); float dm=length(m-ro)-length(wpos(sm.xy,texture(uDepth,sm.xy).r)-ro); if(dm>0.) b=m; else a=m; }
        s=proj(b); float ed=smoothstep(0.,.12,min(min(s.x,1.-s.x),min(s.y,1.-s.y))); hit=texture(uCol,s.xy).rgb; hk=ed; break; } }
    float nv=max(dot(N,-rd),0.); float F=mix(.25,1.,pow(1.-nv,3.)); col=mix(col,max(hit,0.),hk*rk*F*.85); }
  // bounce light: the blurred scene colors on the surfaces next to them
  if(uGIk>0.&&!sky) col+=texture(uGI,vUV).rgb*aoW*uGIk*.12;
  // under the water: absorption, sun shafts through the waves (shadowed, caustic), deep color
  if(uUnder>.5){ float Tw=min(T,90.); vec3 tr=exp(-uWaterAbs*Tw); float acc=0.; float dt=Tw/16.;
    for(int i=0;i<16;i++){ vec3 p=ro+rd*dt*(float(i)+j); float dd=max(uWaterY-p.y,0.); vec2 q=p.xz+uSun.xz/max(uSun.y,.2)*dd; acc+=sunSh(p)*exp(-.08*dd)*(.1+.5*caus(q*2.1))*dt; } // q: where the sun ray through p enters the water, so the shafts follow the sun
    vec3 lightIn=uSunCol*max(uSun.y,.05)+uSky; col=col*tr+uDeep*lightIn*(1.-tr)*.45+(uDeep*2.+vec3(.04,.1,.1))*uSunCol*acc*.035*(1.+4.*pow(max(dot(rd,uSun),0.),6.)); }
  // sun god rays: a march through the shadow map (Mie phase); under the water the shafts above take their place
  if(uVolSun>0.&&uUnder<.5){ float Tm=min(T,uVolSunD); float dt=Tm/16.; float acc=0.; for(int i=0;i<16;i++){ vec3 p=ro+rd*dt*(float(i)+j); acc+=sunSh(p)*dt; }
    float mu=dot(rd,uSun); float ph=.08+(1.-.58)*(1.-.58)/pow(1.+.58*.58-2.*.58*mu,1.5)*.25; col+=uSunCol*acc*uVolSun*ph*.01; }
  // spot cones seen in the fog (shadowed by their atlas tile)
  for(int k=0;k<4;k++){ if(float(k)>=uNS) break; vec3 L=uSP[k].xyz; float R=uSP[k].w; float Tm=min(T,length(L-ro)+R); float dt=Tm/16.; float acc=0.;
    for(int i=0;i<16;i++){ vec3 p=ro+rd*dt*(float(i)+j); vec3 ld=p-L; float d=length(ld); if(d>R) continue; float cs=dot(ld/d,uSD[k].xyz);
      float cone=smoothstep(uSD[k].w,uSX[k].x,cs); if(cone<=0.) continue; float s=uSX[k].z>=0.?tileSh(p,int(uSX[k].z+.5)):1.;
      acc+=cone*s*(1.-d/R)/(.3+d*d*.15)*dt; }
    col+=uSC[k]*acc; }
  if(uNV>0.){
    for(int i=0;i<8;i++){ if(float(i)>=uNV) break; vec3 L=uVLP[i].xyz; float t0=dot(L-ro,rd); float hh=max(length(ro+rd*t0-L),uVLP[i].w);
      col+=uVLC[i]*(atan((T-t0)/hh)-atan(-t0/hh))/hh; } }
  if(!(col.r<1e4&&col.g<1e4&&col.b<1e4&&col.r>-1.&&col.g>-1.&&col.b>-1.)) col=vec3(0.); o=vec4(col,1.); }`;
// light shafts: radial blur of the bright parts towards the light on screen
const FS_SHAFT=`#version 300 es
precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uCol; uniform vec2 uL; uniform float uTh, uDecay, uDen;
void main(){ vec2 d=(uL-vUV)*uDen/48.; vec2 p=vUV; float il=1.; vec3 acc=vec3(0.);
  for(int i=0;i<48;i++){ p+=d; vec3 c=texture(uCol,p).rgb; if(!(c.r<6e4&&c.g<6e4&&c.b<6e4&&c.r>-1.&&c.g>-1.&&c.b>-1.)) c=vec3(0.); float l=max(c.r,max(c.g,c.b)); acc+=c*(max(l-uTh,0.)/max(l,1e-4))*il; il*=uDecay; }
  o=vec4(acc/48.,1.); }`;
// ---------- water (Gerstner waves, refraction, screen-space reflection, foam), glass, particles ----------
const GLSL_WAVES=`uniform vec4 uWv[8]; uniform float uNW, uQ, uTime;
// Gerstner sum at xz: displacement (out), normal, folding (1 = calm, < 0.4 = breaking crest)
vec3 waves(vec2 x, out vec3 nrm, out float J){ vec3 d=vec3(0.); vec3 nn=vec3(0.,1.,0.); J=1.;
  for(int i=0;i<8;i++){ if(float(i)>=uNW) break; vec2 D=uWv[i].xy; float A=uWv[i].z, k=6.2832/uWv[i].w, w=sqrt(9.81*k);
    float ph=k*dot(D,x)-w*uTime+float(i)*1.7; float S=sin(ph), C=cos(ph); float Q=uQ/(k*A*uNW+1e-4); float WA=k*A;
    d+=vec3(Q*A*D.x*C, A*S, Q*A*D.y*C); nn-=vec3(D.x*WA*C, Q*WA*S, D.y*WA*C); J-=Q*WA*S; }
  nrm=normalize(nn); return d; }`;
const VS_WATER=`#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=2) in vec3 aCol; uniform mat4 uVP; uniform float uAmpV;
${GLSL_WAVES}
out vec3 vPos; out vec2 vXZ; out vec3 vCol;
void main(){ vec3 n; float J; vec3 d=waves(aPos.xz,n,J)*uAmpV; vXZ=aPos.xz; vCol=aCol; vPos=aPos+d; gl_Position=uVP*vec4(vPos,1.); }`;
const FS_WATER=`#version 300 es
precision highp float; in vec3 vPos; in vec2 vXZ; in vec3 vCol; out vec4 o;
${GLSL_WAVES}
uniform sampler2D uCol0, uDep0, uEnv; uniform mat4 uVP, uInvVP, uLVP; uniform highp sampler2DShadow uShadow; uniform vec2 uRes, uFlow;
uniform vec3 uSun, uSunCol, uSky, uGnd, uCam, uFogCol, uAbs, uDeep, uFoamCol; uniform float uSunVis, uFog, uFoamK, uStorm, uEnvOn, uEnvK, uEnvMax, uRipple, uFogH, uFogSun, uSeed, uOrtho, uClarity;
float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s/.9375; }
vec2 eqUV(vec3 d){ return vec2(atan(d.z,d.x)/6.2832+.5, asin(clamp(d.y,-1.,1.))/3.14159+.5); }
vec3 skyC(vec3 d, float lod){ if(uEnvOn>.5) return textureLod(uEnv,eqUV(d),lod).rgb*uEnvK; return mix(uGnd,uSky,clamp(d.y*.5+.5,0.,1.))*1.3; }
vec3 wpos(vec2 uv, float z){ vec4 p=uInvVP*vec4(uv*2.-1.,z*2.-1.,1.); return p.xyz/p.w; }
float sunSh(vec3 p){ vec4 l=uLVP*vec4(p,1.); vec3 q=l.xyz/l.w*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.; return texture(uShadow,vec3(q.xy,q.z-.001)); }
float fogAt(vec3 p){ float d=length(uCam-p); if(uFogH<=0.) return 1.-exp(-d*uFog);
  float dy=p.y-uCam.y, k=uFogH; float f=abs(dy)>1e-3?(exp(-k*uCam.y)-exp(-k*p.y))/(k*dy):exp(-k*uCam.y); return 1.-exp(-d*uFog*max(f,0.)); }
void main(){
  vec3 n; float J; waves(vXZ,n,J);
  // ripples: two scrolling noise layers (the flow of a river moves them)
  vec2 q=vXZ*.9+uFlow*uTime; float e=.08; vec2 g=vec2(fb(q+vec2(e,0.))-fb(q-vec2(e,0.)), fb(q+vec2(0.,e))-fb(q-vec2(0.,e)))/(2.*e);
  vec2 q2=vXZ*2.7-uFlow.yx*uTime*1.3+5.; g+=.5*vec2(fb(q2+vec2(e,0.))-fb(q2-vec2(e,0.)), fb(q2+vec2(0.,e))-fb(q2-vec2(0.,e)))/(2.*e);
  float dist=length(uCam-vPos); n=normalize(n+vec3(-g.x,0.,-g.y)*uRipple*(.12+uStorm*.2)/(1.+dist*.01));
  bool under=uCam.y<vPos.y; if(under) n=-n;
  vec3 v=normalize(uCam-vPos); float nv=max(dot(n,v),0.);
  vec2 suv=gl_FragCoord.xy/uRes;
  vec3 wn; float wj; float y0=vPos.y-waves(vXZ,wn,wj).y; // rest level of the water
  float zb=texture(uDep0,suv).r; float thick=zb>=.99999?400.:length(wpos(suv,zb)-vPos), dB=0.;
  // refraction: the scene under the surface, bent by the normal, absorbed with the depth
  vec2 ruv=suv+n.xz*.035*clamp(thick*.25,0.,1.)/(1.+dist*.02); float zr=texture(uDep0,ruv).r;
  if(zr<gl_FragCoord.z) ruv=suv; else { vec3 pb=wpos(ruv,zr); thick=zr>=.99999?400.:length(pb-vPos); dB=zr>=.99999?0.:max(y0+waves(pb.xz,wn,wj).y-pb.y,0.); }
  vec3 refr=texture(uCol0,ruv).rgb; float sh=sunSh(vPos);
  vec3 lightIn=uSunCol*uSunVis*max(uSun.y,0.)*(.35+.65*sh)+uSky;
  vec3 tr=exp(-uAbs*thick*uClarity); refr=refr*exp(-uAbs*dB*uClarity)*tr+uDeep*lightIn*(1.-tr)*.35; // dB: the light also went down to it
  // reflection: screen-space march, the sky / environment when it leaves the screen
  vec3 rd=reflect(-v,n); if(!under) rd.y=abs(rd.y);
  vec3 refl=skyC(rd,1.); float hitK=0.;
  if(!under){ float st=.6+dist*.03; vec3 p=vPos; float j=h12(gl_FragCoord.xy+uSeed);
    for(int i=0;i<20;i++){ p+=rd*st*(i==0?j:1.); st*=1.18; vec4 c=uVP*vec4(p,1.); vec2 su=c.xy/c.w*.5+.5; if(su.x<0.||su.x>1.||su.y<0.||su.y>1.||c.w<0.) break;
      float zs=texture(uDep0,su).r; if(zs>=.99999) continue; vec4 cs=uVP*vec4(p,1.); float zp=cs.z/cs.w*.5+.5;
      if(zp>zs){ float dd=length(wpos(su,zs)-p); if(dd<st*2.5){ float ed=smoothstep(0.,.1,min(min(su.x,1.-su.x),min(su.y,1.-su.y))); refl=mix(refl,texture(uCol0,su).rgb,ed); hitK=ed; } break; } } }
  float F=.02+.98*pow(1.-nv,5.);
  if(under){ F=nv<.66?1.:mix(1.,.04,smoothstep(.66,.75,nv)); refl=uDeep*.25*(uSky+uSunCol*.2); // total internal reflection outside the Snell window
    vec3 rt=refract(-v,n,1.333); refr=rt.y>0.?skyC(rt,1.)*1.3+uSunCol*uSunVis*(pow(max(dot(rt,uSun),0.),80.)*6.+pow(max(dot(rt,uSun),0.),6.)*.4):uDeep; } // the sky through the window
  vec3 col=mix(refr,refl,F);
  // subsurface light through the thin wave crests (green-blue glow facing away from the sun)
  if(!under){ float thin=smoothstep(.95,.35,J)*(.35+.65*pow(max(dot(-v,normalize(vec3(-uSun.x,.25,-uSun.z))),0.),2.));
    col+=uDeep*vec3(.6,1.,.9)*(uSunCol*uSunVis*max(uSun.y,.05)*.9+uSky*.5)*thin*(1.-F)*.9; }
  // sun glints
  vec3 hv=normalize(uSun+v); float nh=max(dot(n,hv),0.); if(!under) col+=uSunCol*sh*(pow(nh,900.)*28.+pow(nh,120.)*1.2)*(1.-uStorm*.85)*uSunVis*smoothstep(.06,.5,uSunVis); // no glints under an overcast sky
  // foam: breaking crests (folding), the shore (thin water), storms (streaks along the wind)
  float fn=fb(vXZ*1.7+vec2(uTime*.3,0.))*.6+fb(vXZ*6.3-uTime*.2)*.4;
  float crest=smoothstep(.42+uStorm*.18,.0,J)*(.7+uStorm*.6);
  float shore=smoothstep(1.4,.0,thick)*(.6+.4*sin(thick*9.-uTime*2.));
  vec2 wa=vec2(dot(vXZ,uWv[0].xy),dot(vXZ,vec2(-uWv[0].y,uWv[0].x)));
  float marb=fb(wa*vec2(.05,.4)+fb(vXZ*.15)*2.);
  float streak=uStorm*smoothstep(.56,.86,marb)*smoothstep(.3,.7,fb(vXZ*.6+7.))*(.35+.65*fb(vXZ*2.1+3.));
  float foam=clamp((crest*smoothstep(.2,.6,fn+crest*.4)+shore*.8*smoothstep(.25,.7,fn)+streak*(.4+.7*uStorm))*uFoamK,0.,1.);
  vec3 fl=uFoamCol*(uSunCol*uSunVis*max(uSun.y,0.)*(.4+.6*sh)+uSky*1.1);
  col=mix(col,fl,foam);
  if(!under){ float f=fogAt(vPos); col=mix(col,uFogCol+uSunCol*pow(max(dot(-v,uSun),0.),8.)*.25*uFogSun,f); }
  o=vec4((any(isnan(col))||any(isinf(col)))?vec3(0.):clamp(col,0.,6e4),0.); }`;
const FS_GLASS=`#version 300 es
precision highp float;
in vec3 vPos; in vec3 vNrm; in vec3 vCol; in vec2 vEA; in vec2 vUV; in vec3 vRMP; in vec2 vX; in vec3 vUVa; out vec4 o;
uniform sampler2D uCol0, uDep0, uEnv; uniform mat4 uVP, uLVP; uniform highp sampler2DShadow uShadow; uniform vec2 uRes;
uniform vec3 uSun, uSunCol, uSky, uGnd, uCam, uFogCol; uniform float uFog, uEnvOn, uEnvK, uEmisK;
vec2 eqUV(vec3 d){ return vec2(atan(d.z,d.x)/6.2832+.5, asin(clamp(d.y,-1.,1.))/3.14159+.5); }
vec3 skyC(vec3 d, float lod){ if(uEnvOn>.5) return textureLod(uEnv,eqUV(d),lod).rgb*uEnvK; return mix(uGnd,uSky,clamp(d.y*.5+.5,0.,1.))*1.3; }
float sunSh(vec3 p){ vec4 l=uLVP*vec4(p,1.); vec3 q=l.xyz/l.w*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.; return texture(uShadow,vec3(q.xy,q.z-.001)); }
void main(){ vec3 n=normalize(vNrm); if(!gl_FrontFacing) n=-n; vec3 v=normalize(uCam-vPos); float nv=max(dot(n,v),0.);
  vec2 suv=gl_FragCoord.xy/uRes; vec4 vn=uVP*vec4(n,0.); vec2 ruv=suv-vn.xy*.04*(.4+vRMP.y*2.); // vRMP.y (metal slot) = thickness of the glass / liquid
  vec3 refr=texture(uCol0,clamp(ruv,0.,1.)).rgb*mix(vec3(1.),vCol,clamp(vEA.y,0.,1.));
  float rough=vRMP.x; vec3 refl=skyC(reflect(-v,n),rough*6.); float F=.04+.96*pow(1.-nv,5.);
  vec3 hv=normalize(uSun+v); float sh=sunSh(vPos); vec3 col=mix(refr,refl,F)+uSunCol*sh*pow(max(dot(n,hv),0.),mix(800.,40.,rough))*(rough<.3?12.:2.);
  col+=vCol*uEmisK*vEA.x; float f=1.-exp(-length(uCam-vPos)*uFog); col=mix(col,uFogCol,f);
  o=vec4((any(isnan(col))||any(isinf(col)))?vec3(0.):clamp(col,0.,6e4),0.); }`;
// particles: camera-facing quads built per frame, sorted back to front, premultiplied (alpha and additive in one pass)
// kinds: 0 smoke / dust (lit, soft), 1 fire (noise, blackbody ramp), 2 spark / streak, 3 glow, 4 ring (shockwave), 5 rain streak, 6 debris, 7 rune / magic disc
const VS_PART=`#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec2 aUV; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aK; layout(location=4) in vec4 aX;
uniform mat4 uVP; out vec3 vPos; out vec2 vUV; out vec4 vCol; out vec4 vK; out vec4 vX;
void main(){ vPos=aPos; vUV=aUV; vCol=aCol; vK=aK; vX=aX; gl_Position=uVP*vec4(aPos,1.); }`;
const FS_PART=`#version 300 es
precision highp float; in vec3 vPos; in vec2 vUV; in vec4 vCol; in vec4 vK; in vec4 vX; out vec4 o;
uniform sampler2D uDep0; uniform mat4 uLVP; uniform highp sampler2DShadow uShadow; uniform vec2 uRes; uniform float uNear, uFar, uOrtho, uTime, uFog, uFogH;
uniform vec3 uSun, uSunCol, uSky, uGnd, uCam, uFogCol, uCR, uCU; uniform vec4 uLP[${NL}]; uniform vec3 uLC[${NL}]; uniform float uNL, uEmisK, uToon;
float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s/.96875; }
float lin(float z){ if(uOrtho>.5) return uNear+z*(uFar-uNear); z=z*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
float sunSh(vec3 p){ vec4 l=uLVP*vec4(p,1.); vec3 q=l.xyz/l.w*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.;
  float s=0.; for(int i=0;i<4;i++) s+=texture(uShadow,vec3(q.xy+vec2(float(i&1)-.5,float(i>>1)-.5)*2./4096.,q.z-.002)); return s/4.; }
// blackbody-like ramp: 0 dark red .. 1 white-yellow
vec3 fireRamp(float t){ t=clamp(t,0.,1.); return vec3(1.,.28,.04)*smoothstep(0.,.3,t)+vec3(0.,.42,.08)*smoothstep(.25,.65,t)+vec3(.05,.25,.5)*smoothstep(.6,1.,t); }
void main(){
  vec2 uv=vUV*2.-1.; float r=length(uv); int kind=int(vK.x+.5); float sd=vK.y, add=vK.z, lit=vK.w, soft=vX.x, temp=vX.y, life=vX.z;
  float a=0.; vec3 c=vCol.rgb; vec3 em=vec3(0.);
  if(kind==0||kind==6){ float n=fb(uv*1.6+sd*7.+vec2(0.,life*1.5)); float sh=r+(n-.5)*.75; a=smoothstep(1.,.25,sh)*(kind==6?1.:.85);
    if(kind==6) a=step(.5,a); }
  else if(kind==1){ float n=fb(vec2(uv.x*1.8,uv.y*1.4-uTime*2.2)+sd*5.); float n2=fb(uv*3.5+vec2(sd,-uTime*3.)); float up=uv.y*.5+.5;
    float sh=smoothstep(1.,.15,length(vec2(uv.x*(1.25+up*.6),uv.y*.85))+(n-.5)*.9+(n2-.5)*.3); float t=clamp(sh*temp*(1.25-up*.5),0.,1.);
    em=fireRamp(t)*(t*t*3.+t)*vCol.a; a=smoothstep(.0,.25,sh)*vCol.a; o=vec4(em*a, a*(1.-add)*smoothstep(.6,.2,t)*.6); }
  else if(kind==2||kind==5){ float w=abs(uv.x), l=abs(uv.y); a=smoothstep(1.,.2,w)*smoothstep(1.,.6,l); em=c*(kind==2?3.:.6)*a; }
  else if(kind==3){ a=exp(-r*r*4.)*(1.-smoothstep(.9,1.,r)); em=c*a*1.5; }
  else if(kind==4){ float rr=abs(r-.8); a=smoothstep(.2,.0,rr)*(.6+.4*fb(uv*4.+sd)); em=c*a; }
  else if(kind==7){ float an=atan(uv.y,uv.x); float ring=smoothstep(.04,.0,abs(r-.9))+smoothstep(.03,.0,abs(r-.72));
    float rune=step(.5,fb(vec2(floor(an*6.)+sd*9.,floor(r*9.))))*smoothstep(.03,.0,abs(r-.81))*step(.2,fract(an*6.*1.592));
    float spokes=0.;
    for(int i=0;i<5;i++){ float th=float(i)*1.2566+sd; vec2 p0=vec2(cos(th),sin(th))*.72, p1=vec2(cos(th+2.513),sin(th+2.513))*.72; vec2 pa=uv-p0, ba=p1-p0; float hh=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); spokes+=smoothstep(.022,.0,length(pa-ba*hh)); }
    a=clamp(ring+rune*.9+spokes*.8,0.,1.)*(1.-smoothstep(.95,1.,r)); em=c*a*2.; }
  if(kind!=1){ a*=vCol.a;
    // lit: sun (shadow map) + point lights on a soft sphere normal; emissive: em
    vec3 L=vec3(0.); if(lit>0.){ vec3 toC=normalize(uCam-vPos); vec3 nn=normalize(uCR*uv.x+uCU*uv.y+toC*sqrt(max(1.-r*r,.05)));
      float wr=clamp(dot(nn,uSun)*.5+.5,0.,1.); L=uSunCol*sunSh(vPos)*wr+mix(uGnd,uSky,nn.y*.5+.5);
      for(int i=0;i<${NL};i++){ if(float(i)>=uNL) break; vec3 ld=uLP[i].xyz-vPos; float d=length(ld); float f=clamp(1.-pow(d/uLP[i].w,4.),0.,1.); L+=uLC[i]*(f*f/(1.+d*d))*(.5+.5*dot(nn,ld/d)); } }
    // smoke / debris: lit color (premultiplied); additive smoke keeps no alpha; the other kinds glow
    vec3 col=(kind==0||kind==6)?c*mix(vec3(1.),L,lit)*a:em*uEmisK*.5;
    o=vec4(col, a*(1.-add)); }
  // soft particles: fade where they cut into the scene, and close to the camera
  float zs=texture(uDep0,gl_FragCoord.xy/uRes).r; float ds=lin(zs)-lin(gl_FragCoord.z); float fd=clamp(ds/max(soft,1e-3),0.,1.)*smoothstep(uNear*4.,uNear*30.,lin(gl_FragCoord.z));
  float f=1.-exp(-length(uCam-vPos)*uFog); o.rgb=mix(o.rgb,uFogCol*o.a,f*(kind==1||add>.5?.7:1.));
  o*=fd; if(o.a<=0.&&max(o.r,max(o.g,o.b))<=0.) discard; }`;
// ---------- daylight: sun position and colors from a time of day (same atmosphere model as the sky shader) ----------
const ATM={BR:[5.8e-6,13.5e-6,33.1e-6],BM:21e-6,R0:6360e3,R1:6420e3};
function atmoJS(d,s){ const {BR,BM,R0,R1}=ATM; d=norm([d[0],Math.max(d[1],0)*0.96+0.04,d[2]]); const o=[0,R0+2,0];
  const b=dot(o,d), c=dot(o,o)-R1*R1, t1=-b+Math.sqrt(Math.max(b*b-c,0)), ds=t1/12; const mu=dot(d,s), g=0.76;
  const pR=0.0597*(1+mu*mu), pM=0.1194*((1-g*g)*(1+mu*mu))/((2+g*g)*Math.pow(1+g*g-2*g*mu,1.5));
  const sR=[0,0,0], sM=[0,0,0]; let odR=0, odM=0;
  for(let i=0;i<12;i++){ const p=add(o,mul(d,(i+0.5)*ds)); const hh=len(p)-R0; const hr=Math.exp(-hh/8e3)*ds, hm=Math.exp(-hh/1.2e3)*ds; odR+=hr; odM+=hm;
    const bl=dot(p,s), cl=dot(p,p)-R1*R1, tl=-bl+Math.sqrt(Math.max(bl*bl-cl,0)), dl=tl/4; let lR=0, lM=0, ok=1;
    for(let j=0;j<4;j++){ const q=add(p,mul(s,(j+0.5)*dl)); const hl=len(q)-R0; if(hl<0){ ok=0; break; } lR+=Math.exp(-hl/8e3)*dl; lM+=Math.exp(-hl/1.2e3)*dl; }
    for(let k=0;k<3;k++){ const at=Math.exp(-(BR[k]*(odR+lR)+BM*1.1*(odM+lM))); sR[k]+=at*hr*ok; sM[k]+=at*hm*ok; } }
  const sc=[0,1,2].map(k=>(sR[k]*BR[k]*pR+sM[k]*BM*pM)*20);
  // multiple scattering: the same horizon whitening as the shader
  const hz=Math.exp(-d[1]*7)*0.9*Math.min(Math.max(s[1]*4+0.2,0),1), l=sc[0]*0.3+sc[1]*0.5+sc[2]*0.2, wt=[0.86,0.95,1.12];
  return sc.map((v,k)=>v+(l*wt[k]-v)*hz); }
// P.time 'HH:MM' (solar time), o: {lat 45, day 172 (day of the year), sunAz (degrees, turns the sky), clouds {cov}}
// returns {sun, sunCol, sky, gnd, fogCol, skySun, moon, moonK, sunC, skyA, gndC}: the key light is the moon at night
function daylight(time,o={}){
  const [hh,mm]=String(time).split(':').map(Number); const h=(hh||0)+(mm||0)/60;
  const lat=(o.lat===undefined?45:o.lat)*Math.PI/180, day=o.day===undefined?172:o.day;
  const dec=23.44*Math.PI/180*Math.sin(2*Math.PI*(284+day)/365), H=(h-12)*15*Math.PI/180;
  const se=Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(H), el=Math.asin(se);
  const az=Math.atan2(Math.sin(H),Math.cos(H)*Math.sin(lat)-Math.tan(dec)*Math.cos(lat))+(o.sunAz||0)*Math.PI/180;
  const skySun=norm([Math.sin(az)*Math.cos(el),se,Math.cos(az)*Math.cos(el)]);
  const sm=(a,b,x)=>{ const t=Math.min(Math.max((x-a)/(b-a),0),1); return t*t*(3-2*t); };
  // sun color: transmittance along the sun ray (the same optical depths as the shader)
  const elD=el*180/Math.PI, m=Math.min(40,1/(Math.max(se,0)+0.50572*Math.pow(Math.max(elD,0)+6.07995,-1.6364)));
  const T=[0.11,0.2,0.42].map(t=>Math.exp(-t*m)); const up=sm(-0.05,0.04,se);
  const cov=o.clouds&&o.clouds.cov||0, dim=1-0.75*cov*cov;
  let sunCol=T.map(v=>v*1.55*up*dim);
  // sky ambient: the atmosphere averaged over the upper hemisphere; fog: the horizon
  let sky=[0,0,0], fog=[0,0,0]; const ss=[skySun[0],Math.max(skySun[1],-0.2),skySun[2]];
  const fh=[]; for(let i=0;i<8;i++){ const a=i/8*Math.PI*2; const dh=[Math.cos(a),0.05,Math.sin(a)], du=[Math.cos(a)*0.6,0.8,Math.sin(a)*0.6];
    sky=add(sky,mul(atmoJS(du,ss),1/8)); fh.push(atmoJS(dh,ss)); }
  // the fog: the horizon without its 2 brightest directions (the glow toward the sun is added by the shaders' fog sun term)
  fh.sort((p,q)=>p[0]+p[1]+p[2]-q[0]-q[1]-q[2]); for(let i=0;i<6;i++) fog=add(fog,mul(fh[i],1/6));
  sky=add(mul(sky,0.85),mul(atmoJS([0,1,0],ss),0.15));
  const grey=v=>{ const l=(v[0]+v[1]+v[2])/3; return v.map(x=>x+(l*1.25-x)*cov); };
  sky=grey(sky).map(v=>v*1.6); fog=grey(fog).map(v=>v*1.05);
  // twilight: the blue hour sky light (the same terms as the sky shader)
  const twi=sm(0.04,-0.04,se)*sm(-0.2,-0.06,se); sky=add(sky,mul([0.03,0.05,0.12],twi)); fog=lerp3(fog,[0.05,0.075,0.14],twi*0.6);
  const night=sm(-0.02,-0.2,se); const moon=norm([-skySun[0]*0.8,0.55,-skySun[2]*0.8+0.2]);
  sky=add(sky,mul([0.008,0.012,0.028],night)); fog=add(fog,mul([0.006,0.009,0.02],night));
  const moonCol=[0.07,0.09,0.15].map(v=>v*night*dim);
  const useMoon=se<-0.035; const sun=useMoon?moon:skySun; if(useMoon) sunCol=moonCol;
  const gnd=add(mul(sky,0.42),mul([0.7,0.6,0.45],Math.max(se,0)*0.12*dim));
  return {sun,sunCol,sky,gnd,fogCol:fog,skySun,moon,moonK:night,sunC:T.map(v=>v*up*dim*1.2),skyA:sky.map(v=>v*0.9),gndC:gnd.map(v=>v*0.6)}; }
// lighting presets (P.preset): any field can be overridden by P
const LIGHT_PRESETS={
  noon:{time:'12:30'}, morning:{time:'07:40',fog:0.004,fogH:0.06}, golden:{time:'18:55'}, sunset:{time:'19:32',fog:0.0025},
  bluehour:{time:'20:05',fog:0.002}, night:{time:'23:40',fog:0.003}, dawn:{time:'04:35',fog:0.006,fogH:0.08},
  overcast:{time:'13:00',clouds:{cov:0.95,den:1.4},fog:0.004}, storm:{time:'15:30',clouds:{cov:1,den:2.2,h:900},fog:0.008,wet:0.8,grade:{expo:0.85}},
  studio:{bg:{mode:'sky',zenith:[0.06,0.06,0.07],horizon:[0.2,0.2,0.22],below:[0.16,0.16,0.17],sunSize:0},sun:[-0.5,0.75,0.6],sunCol:[1.5,1.45,1.4],sky:[0.34,0.34,0.37],gnd:[0.18,0.18,0.18],shadowSoft:6,sunDisc:0},
};
// looks (P.look): a name or {proj, render, post, ...}; proj: persp iso side top 2.5d hd2d; render: real flat toon pixel voxel clay paper lowfi anime
const LOOKS={
  'pixel-iso':{proj:'iso',render:'pixel'}, 'real-iso':{proj:'iso',render:'real'}, 'toon-iso':{proj:'iso',render:'toon'}, 'voxel-iso':{proj:'iso',render:'voxel'},
  hd2d:{proj:'hd2d',render:'real',grade:{pixel:2,bloom:1.1,vig:0.45},post:[{fx:'tiltShift',y:0.5,w:0.12,blur:9,sat:1.2}]},
  'side-25d':{proj:'2.5d',render:'toon'}, 'top-toon':{proj:'top',render:'toon'}, lowfi32:{render:'lowfi'}, clay:{render:'clay'}, paper:{render:'paper'},
  anime:{render:'anime'}, manga:{render:'toon',own:1,grade:{vig:0},post:[{fx:'manga'}]}, ink:{render:'flat',own:1,grade:{vig:0,outline:0},post:[{fx:'ink',color:1}]},
  watercolor:{render:'flat',own:1,grade:{vig:0,outline:0},post:[{fx:'watercolor'}]}, ukiyoe:{render:'toon',own:1,grade:{vig:0,sat:1.25},post:[{fx:'ukiyoe'}]},
  blueprint:{render:'flat',post:[{fx:'blueprint'}]}, synthwave:{render:'toon',post:[{fx:'synthwave'},{fx:'crt',curve:0.02,scan:0.25,mask:0.12,vig:0.4}]},
  bit16:{render:'flat',grade:{pixel:3,outline:1},post:[{fx:'dither',levels:6,size:3}]}, miniature:{render:'real',post:[{fx:'tiltShift',y:0.5,w:0.1,blur:12,sat:1.35}]},
  noir:{render:'real',post:[{fx:'grade',look:'noir'}],grade:{grain:0.06,vig:0.6}}, map:{proj:'top',render:'flat',grade:{outline:1.2}},
};
// apply a look: camera projection, rendering style and post passes; S may be voxelized
function applyLook(S,P){ let L=P.look; if(!L) return P; if(typeof L==='string'){ if(!LOOKS[L]){ console.warn(`look '${L}' unknown (${Object.keys(LOOKS).join(' ')})`); return P; } L=LOOKS[L]; }
  const Q={...P}; const cam={...P.cam}; const dist=len(sub(cam.pos,cam.target)), fov=(cam.fov||40)*Math.PI/180, half=dist*Math.tan(fov/2);
  const dir=norm(sub(cam.pos,cam.target)); const az=Math.atan2(dir[0],dir[2]);
  const place=(elev,d)=>{ const e=elev*Math.PI/180; cam.pos=add(cam.target,mul([Math.sin(az)*Math.cos(e),Math.sin(e),Math.cos(az)*Math.cos(e)],d)); };
  if(L.proj==='iso'){ place(35.264,dist*3); cam.ortho=cam.ortho||half; cam.near=0.1; cam.far=dist*8; }
  else if(L.proj==='side'){ place(0,dist*3); cam.ortho=cam.ortho||half; cam.far=dist*8; }
  else if(L.proj==='top'){ cam.pos=add(cam.target,[0,dist*3,0]); cam.up=[Math.sin(az)*-1,0,-Math.cos(az)]; cam.ortho=cam.ortho||half; cam.far=dist*8; }
  else if(L.proj==='2.5d'){ const f=16; place(12,half/Math.tan(f*Math.PI/360)); cam.fov=f; }
  else if(L.proj==='hd2d'){ const f=24; place(32,half/Math.tan(f*Math.PI/360)); cam.fov=f; Q.dof=Q.dof||{focus:half/Math.tan(f*Math.PI/360),range:half*0.8,max:7}; }
  Q.cam=cam; const r=L.render;
  // a look with its own style (own, or an own render) drops the scene's grade and post passes (its exposure kept); orthographic views get no fog
  const own=L.own||['anime','clay','lowfi','voxel','paper'].includes(r);
  const G={...(L.grade||{}),...(own?{}:(P.grade||{}))}; if(own){ Q.post=[]; if(P.grade&&P.grade.expo) G.expo=P.grade.expo; }
  if(cam.ortho) Q.fog=0;
  if(r==='real'||r==='flat'||r==='toon'||r==='pixel') Q.style=r;
  else if(r==='voxel'){ const vs=L.voxel||P.voxel||Math.max(0.2,half/32);
    if(!S._vox){ S.voxelize(vs,{c:cam.target,r:half*(cam.ortho?2.2:4)}); S._vox=1; } Q.style='real'; Q.ao={hq:1,k:1}; Q.fog=0; Q.dof=null; G.sat=G.sat||1.28; G.con=G.con||1.12; }
  else if(r==='clay'){ if(!S._smooth){ S.smoothNormals(180,null,Math.max(0.02,half*0.004)); S._smooth=1; } Q.style='real'; Q.clay=1; Q.shadowSoft=Math.max(Q.shadowSoft||0,12);
    G.sat=G.sat||0.84; G.con=G.con||1.02; G.tint=G.tint||[1.06,1.0,0.9]; G.lift=G.lift||[0.035,0.03,0.025]; G.vig=G.vig??0.42; G.bloom=G.bloom??0.15; Q.fog=0;
    Q.bg={mode:'sky',zenith:[0.36,0.42,0.5],horizon:[0.84,0.8,0.72],below:[0.55,0.5,0.44],sunSize:0};   // a painted studio sweep, not a sky
    Q.sky=(Q.sky||[0.3,0.32,0.36]).map(v=>v*1.5); Q.dof=Q.dof||{focus:dist,range:dist*0.22,max:7}; }
  else if(r==='paper'){ Q.style='flat'; G.outline=0; G.sat=G.sat||0.9; G.vig=G.vig??0.25; Q.fog=(Q.fog||0)*0.5; Q.dof=null; Q.post=[...(Q.post||[]),{fx:'cutpaper'}]; }
  else if(r==='lowfi'){ Q.style='flat'; Q.snap=Q.snap||[160,120]; Q.affine=1; G.pixel=G.pixel||8; G.poster=0; G.sat=G.sat||0.88; G.con=G.con||1.12; G.bloom=0; Q.dof=null;   // ~240x135 inside
    const fc=[0.3,0.33,0.4]; Q.fog=Math.max(Q.fog||0,0.022); Q.fogH=0; Q.fogCol=fc; Q.fogSun=0; if(!cam.ortho) Q.bg={mode:'sky',zenith:[0.16,0.2,0.3],horizon:fc,below:fc,sunSize:0}; Q.post=[...(Q.post||[]),{fx:'dither',levels:32,size:8}]; }   // a short draw distance, 15-bit colour
  else if(r==='anime'){ Q.style='toon'; Q.anime=1; G.outline=G.outline||1.6; G.sat=G.sat||1.3; G.con=G.con||1.08; G.bloom=G.bloom??0.45; Q.fog=(Q.fog||0)*0.3; Q.dof=null;
    if(Q.bg&&Q.bg.mode==='sky'&&!Q.time) Q.bg={...Q.bg,zenith:[0.04,0.22,0.85],horizon:[0.3,0.62,1.0]}; }
  Q.grade=G; if(L.post) Q.post=[...L.post,...(Q.post||[])]; return Q; }
// ---------- post passes (P.post): presets and custom GLSL, chained on the final image (sRGB 0..1) ----------
// a pass is the code of `vec3 fx(vec2 uv)`; uniforms given to every pass: uTex (image so far), uDepth (raw depth), uBloomT (HDR bloom),
// uRes (pixels), uTime, uNear, uFar, uOrtho, uP uQ uR uS uT (vec4 params); helpers: tex(uv), depth(uv) (linear, sky = 1e6), luma, hash, noise, fbm
const POST_HEAD=`#version 300 es
precision highp float; in vec2 vUV; out vec4 o;
uniform sampler2D uTex, uDepth, uBloomT; uniform vec2 uRes; uniform float uTime, uNear, uFar, uOrtho, uAlphaOut; uniform vec4 uP, uQ, uR, uS, uT;
vec3 tex(vec2 uv){ return texture(uTex,uv).rgb; }
float depth(vec2 uv){ float z=texture(uDepth,uv).r; if(z>=.99999) return 1e6; if(uOrtho>.5) return uNear+z*(uFar-uNear); z=z*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
float luma(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
float hash(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+17.1; a*=.5; } return s/.96875; }
`;
const POST_MAIN=`
void main(){ vec3 c=fx(vUV); if(any(isnan(c))||any(isinf(c))) c=vec3(0.); o=vec4(clamp(c,0.,1.),uAlphaOut>.5?texture(uTex,vUV).a:1.); }`;
const GRADE_LOOKS={ // P.post [{fx:'grade', look}] (any field below can be given too)
  tealOrange:{shadows:[0.2,0.55,0.62],shadowsK:0.28,highs:[0.85,0.58,0.32],highsK:0.22,sat:1.1,con:1.05},
  bleach:{sat:0.55,con:1.25}, noir:{sat:0,con:1.35,gamma:[0.9,0.9,0.9]}, sepia:{sat:0,shadows:[0.45,0.32,0.2],shadowsK:0.35,highs:[0.9,0.78,0.58],highsK:0.3},
  warm:{temp:0.6}, cool:{temp:-0.6}, faded:{lift:[0.08,0.08,0.1],con:0.9,sat:0.8},
  vintage:{lift:[0.05,0.04,0],highs:[0.92,0.8,0.6],highsK:0.2,sat:0.8,con:0.95}, night:{gain:[0.6,0.75,1.1],sat:0.7,lift:[0,0.01,0.03]}
};
const POST_FX={
  // zoom blur from a center: c [x,y] (0..1), k length
  radialBlur:{u:o=>({uP:[...(o.c||[0.5,0.5]),o.k??0.05,0]}), src:`vec3 fx(vec2 uv){ vec2 d=(uv-uP.xy)*uP.z/24.*smoothstep(0.,.45,length(uv-uP.xy)); vec3 s=vec3(0.); for(int i=0;i<24;i++) s+=tex(uv-d*float(i)); return s/24.; }`},
  // directional blur: dir [x,y] in pixels, depth 0..1 (near objects streak more, ref = distance of a normal streak)
  motionBlur:{u:o=>({uP:[...(o.dir||[40,0]),o.depth??0,o.ref??10]}), src:`vec3 fx(vec2 uv){ float s=uP.z>0.?mix(1.,clamp(uP.w/depth(uv),0.,2.),uP.z):1.;
  vec2 d=uP.xy/uRes*s/16.; vec3 a=vec3(0.); for(int i=-8;i<8;i++) a+=tex(uv+d*(float(i)+.5)); return a/16.; }`},
  // miniature look: sharp band at y (0 bottom .. 1 top), half width w, blur px elsewhere, sat and con boost
  tiltShift:{u:o=>({uP:[o.y??0.45,o.w??0.1,o.blur??10,o.sat??1.25],uQ:[o.con??1.08,0,0,0]}), src:`vec3 fx(vec2 uv){ float b=smoothstep(uP.y,uP.y+.25,abs(uv.y-uP.x))*uP.z; vec3 a=vec3(0.);
  for(int i=0;i<32;i++){ float r=sqrt((float(i)+.5)/32.), an=float(i)*2.39996; a+=tex(uv+vec2(cos(an),sin(an))*r*b/uRes); }
  vec3 c=a/32.; c=mix(vec3(luma(c)),c,uP.w); return (c-.5)*uQ.x+.5; }`},
  // smudges and specks on the lens lit by the bloom: k strength, scale, seed
  lensDirt:{u:o=>({uP:[o.k??0.8,o.scale??1,o.seed??3.7,0]}), src:`vec3 fx(vec2 uv){ vec3 c=tex(uv); vec2 a=uv*vec2(uRes.x/uRes.y,1.)*uP.y+uP.z;
  float d=smoothstep(.55,.85,fbm(a*3.))*.7+smoothstep(.72,.95,noise(a*16.))*.6+smoothstep(.6,1.,fbm(a*.8+5.))*.4;
  vec3 w=vec3(0.); for(int i=0;i<8;i++){ float an=float(i)*.785; w+=texture(uBloomT,uv+vec2(cos(an),sin(an))*.08).rgb; }
  return c+(texture(uBloomT,uv).rgb*.4+w/8.)*d*uP.x; }`},
  // color grade (a LUT in parameters): look (GRADE_LOOKS) or lift / gamma / gain [r,g,b], sat, con, temp (-1 cold .. 1 warm), split toning shadows / highs [r,g,b] + K
  grade:{u:o=>{ const g={...(GRADE_LOOKS[o.look]||{}),...o}; if(o.look&&!GRADE_LOOKS[o.look]) console.warn(`post grade: unknown look '${o.look}' (${Object.keys(GRADE_LOOKS).join(' ')})`);
    return {uP:[...(g.lift||[0,0,0]),g.sat??1],uQ:[...(g.gamma||[1,1,1]),g.con??1],uR:[...(g.gain||[1,1,1]),g.temp??0],uS:[...(g.shadows||[0.5,0.5,0.5]),g.shadowsK??0],uT:[...(g.highs||[0.5,0.5,0.5]),g.highsK??0]}; },
    src:`vec3 fx(vec2 uv){ vec3 c=tex(uv); c=mix(vec3(luma(c)),c,uP.w); c=c*uR.xyz+uP.xyz*(1.-c); c=pow(max(c,0.),1./max(uQ.xyz,vec3(.05))); float l=luma(c);
  c+=(uS.xyz-.5)*uS.w*(1.-smoothstep(0.,.55,l))+(uT.xyz-.5)*uT.w*smoothstep(.45,1.,l); c+=vec3(.05,0.,-.05)*uR.w; return (c-.5)*uQ.w+.5; }`},
  // print dots: size px, angle deg, k mix, color 1 keeps the hues (else ink on paper), paper / ink [r,g,b]
  halftone:{u:o=>({uP:[o.size??7,o.angle??45,o.k??1,o.color?1:0],uQ:[...(o.paper||[0.96,0.94,0.88]),0],uR:[...(o.ink||[0.08,0.08,0.1]),0]}), src:`vec3 fx(vec2 uv){ float a=radians(uP.y); mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
  vec2 q=R*(uv*uRes)/uP.x; vec2 cc=floor(q)+.5; vec3 c=tex(transpose(R)*(cc*uP.x)/uRes); float r=sqrt(clamp(1.-luma(c),0.,1.))*.72;
  float d=length(q-cc), aa=max(fwidth(d),1e-3); float ink=1.-smoothstep(r-aa,r+aa,d);
  vec3 h=uP.w>.5?mix(uQ.xyz,c*.85,ink):mix(uQ.xyz,uR.xyz,ink); return mix(tex(uv),h,uP.z); }`},
  // oil paint (Kuwahara, 4 sectors): r radius px (1..6), canvas grain
  painterly:{u:o=>({uP:[o.r??4,o.grain??0.08,0,0]}), src:`vec3 fx(vec2 uv){ int R=int(clamp(uP.x,1.,6.)); vec2 px=1./uRes; vec3 m0=vec3(0.),m1=m0,m2=m0,m3=m0,s0=m0,s1=m0,s2=m0,s3=m0;
  for(int j=0;j<=6;j++){ if(j>R) break; for(int i=0;i<=6;i++){ if(i>R) break; float x=float(i), y=float(j);
    vec3 a=tex(uv+vec2(-x,-y)*px), b=tex(uv+vec2(x,-y)*px), c=tex(uv+vec2(x,y)*px), d=tex(uv+vec2(-x,y)*px);
    m0+=a; s0+=a*a; m1+=b; s1+=b*b; m2+=c; s2+=c*c; m3+=d; s3+=d*d; } }
  float n=float((R+1)*(R+1)); m0/=n; m1/=n; m2/=n; m3/=n;
  vec3 v0=abs(s0/n-m0*m0), v1=abs(s1/n-m1*m1), v2=abs(s2/n-m2*m2), v3=abs(s3/n-m3*m3);
  float e0=v0.r+v0.g+v0.b, e1=v1.r+v1.g+v1.b, e2=v2.r+v2.g+v2.b, e3=v3.r+v3.g+v3.b; vec3 col=m0; float e=e0;
  if(e1<e){ e=e1; col=m1; } if(e2<e){ e=e2; col=m2; } if(e3<e){ col=m3; }
  return col*(1.+(fbm(uv*uRes/3.)-.5)*uP.y); }`},
  // old screen: curve, scan (line darkness), line px, mask (RGB triads), vig
  crt:{u:o=>({uP:[o.curve??0.06,o.scan??0.35,o.mask??0.25,o.vig??0.6],uQ:[o.line??3,0,0,0]}), src:`vec3 fx(vec2 uv){ vec2 q=uv*2.-1.; q+=q*dot(q,q)*uP.x; vec2 u=q*.5+.5;
  if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) return vec3(0.);
  vec2 dx=vec2(1.5/uRes.x,0.); vec3 c=(tex(u)+(tex(u+dx)+tex(u-dx))*.15)/1.3;
  float sl=.5+.5*cos(u.y*uRes.y/uQ.x*6.2832); c*=(1.-uP.y*(1.-sl))*(1.+uP.y*.45);
  int m=int(mod(floor(uv.x*uRes.x),3.)); vec3 mk=m==0?vec3(1.,.72,.72):m==1?vec3(.72,1.,.72):vec3(.72,.72,1.); c*=mix(vec3(1.),mk,uP.z)*(1.+uP.z*.25);
  return c*(1.-uP.w*smoothstep(.4,1.6,dot(q,q))); }`},
  // ink lines from the depth (silhouettes) and the colors (inner edges): w px, th (depth), colorK, col, a
  outline:{u:o=>({uP:[o.w??1.5,o.th??0.04,o.colorK??1,0],uQ:[...(o.col||[0.05,0.05,0.07]),o.a??1]}), src:`vec3 fx(vec2 uv){ vec3 c=tex(uv); vec2 px=uP.x/uRes; float dc=depth(uv); float e=0., ce=0.;
  for(int k=0;k<4;k++){ vec2 d=k==0?vec2(px.x,0):k==1?vec2(-px.x,0):k==2?vec2(0,px.y):vec2(0,-px.y); e=max(e,(depth(uv+d)-dc)/min(dc,1e4)); ce+=length(tex(uv+d)-c); }
  float ed=max(smoothstep(uP.y,uP.y*2.,e),smoothstep(.3,.7,ce*uP.z)); return mix(c,uQ.xyz,ed*uQ.w); }`},
  // unsharp mask: k
  sharpen:{u:o=>({uP:[o.k??0.5,0,0,0]}), src:`vec3 fx(vec2 uv){ vec2 p=1./uRes; vec3 c=tex(uv); vec3 b=(tex(uv+vec2(p.x,0))+tex(uv-vec2(p.x,0))+tex(uv+vec2(0,p.y))+tex(uv-vec2(0,p.y)))*.25; return c+(c-b)*uP.x*2.; }`},
  // ordered (Bayer) dithering: levels per channel, size px
  dither:{u:o=>({uP:[o.levels??4,o.size??2,0,0]}), src:`const float BY[16]=float[](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
vec3 fx(vec2 uv){ vec2 p=floor(uv*uRes/uP.y); vec3 c=tex((p+.5)*uP.y/uRes); ivec2 i=ivec2(mod(p,4.)); float t=(BY[i.x+i.y*4]+.5)/16.; float L=max(uP.x-1.,1.); return floor(c*L+t)/L; }`},
  // paper / canvas texture (watercolor, sketch, papercraft): k, scale, color [r,g,b] of the paper, edge darkening (watercolor pigment)
  paper:{u:o=>({uP:[o.k??0.5,o.scale??1,o.edges??0.6,0],uQ:[...(o.col||[0.97,0.95,0.9]),0]}), src:`vec3 fx(vec2 uv){ vec3 c=tex(uv); vec2 a=uv*uRes/(3.*uP.y);
  float g=fbm(a)*.6+fbm(a*.23)*.4; float fib=noise(a*vec2(6.,.6))*.5+noise(a*vec2(.6,6.))*.5;
  vec2 p=1./uRes; float ed=length(tex(uv+vec2(p.x*2.,0))-tex(uv-vec2(p.x*2.,0)))+length(tex(uv+vec2(0,p.y*2.))-tex(uv-vec2(0,p.y*2.)));
  c*=1.-smoothstep(.05,.5,ed)*uP.z*.35; c=mix(c,c*uQ.xyz*(.82+.3*g+.08*fib),uP.x); return c; }`},
  // ink drawing: lines from the depth and the colors, cross-hatching in the shadows; color 1 keeps washed colors; w px, th, hatch, ink / paper [r,g,b]
  ink:{u:o=>({uP:[o.w??1.7,o.th??0.03,o.color?1:0,o.hatch??1],uQ:[...(o.ink||[0.06,0.05,0.07]),0],uR:[...(o.paper||[0.97,0.95,0.9]),0]}), src:`vec3 fx(vec2 uv){ vec3 c=tex(uv); vec2 px=uP.x/uRes; float dc=depth(uv); float e=0., ce=0.;
  for(int k=0;k<8;k++){ float an=float(k)*.785; vec2 d=vec2(cos(an),sin(an))*px; e=max(e,abs(depth(uv+d)-dc)/min(dc,1e4)); ce=max(ce,length(tex(uv+d)-c)); }
  float line=max(smoothstep(uP.y,uP.y*2.,e),smoothstep(.22,.34,ce)); float l=luma(c); vec2 q=uv*uRes;
  float h1=(1.-smoothstep(.45,1.,abs(fract((q.x+q.y)/7.)-.5)*4.95))*step(l,.42);
  float h2=(1.-smoothstep(.45,1.,abs(fract((q.x-q.y)/7.)-.5)*4.95))*step(l,.2);
  vec3 hue=clamp(c/max(l,.05),0.,2.); vec3 base=uP.z>.5?uR.xyz*mix(vec3(1.),hue*.5+.5,.38)*mix(.88,1.,step(.3,l)):uR.xyz; if(dc>1e5) base=uR.xyz;
  return mix(base,uQ.xyz,clamp(max(line,max(h1,h2)*uP.w),0.,1.)); }`},
  // manga: black lines, a clean 45 degree dot screentone in the shadows only, pure white lights and sky, solid black in the darkest; w, dot (px), th
  manga:{u:o=>({uP:[o.w??1.3,o.dot??5,o.th??0.03,0]}), src:`vec3 fx(vec2 uv){ vec3 c=tex(uv); float d=depth(uv); vec2 px=uP.x/uRes; float e=0., ce=0.;
  for(int k=0;k<8;k++){ float an=float(k)*.785; vec2 o2=vec2(cos(an),sin(an))*px; e=max(e,abs(depth(uv+o2)-d)/min(d,1e4)); ce=max(ce,length(tex(uv+o2)-c)); }
  float line=max(smoothstep(uP.z,uP.z*2.,e),smoothstep(.22,.34,ce)); float l=luma(c);
  vec2 r=mat2(.7071,-.7071,.7071,.7071)*(uv*uRes)/uP.y; float tone=clamp((.58-l)/.46,0.,1.), rad=sqrt(tone)*.6;
  float dots=(1.-smoothstep(rad-.07,rad+.07,length(fract(r)-.5)))*step(.03,tone);
  float v=1.-dots; if(l<.12) v=0.; if(d>1e5) v=1.; v=min(v,1.-line); return vec3(v)*vec3(.98,.975,.96); }`},
  // watercolor: flat transparent washes (shading removed), colour bleeding between areas, pigment pooled in a dark wet edge, the white paper left
  //   in the lights, the sky and ragged gaps, granulation and a light pencil line under the wash; wobble, r (bleed px), levels (washes), gran, pencil
  watercolor:{u:o=>({uP:[o.wobble??1,o.r??3,o.levels??3,o.gran??0.14],uQ:[o.pencil??0.4,0,0,0]}), src:`vec3 fx(vec2 uv){ vec2 px=1./uRes, w=(vec2(fbm(uv*5.),fbm(uv*5.+5.))-.5)*uP.x*22.*px;
  vec2 u2=uv+w; vec3 b=tex(u2); float d=depth(u2), sky=step(1e5,d); vec3 a=vec3(0.);
  for(int i=0;i<16;i++){ float an=float(i)*2.39996, rr=uP.y*1.8*sqrt(float(i)+.5); a+=tex(u2+vec2(cos(an),sin(an))*rr*px); } a/=16.;
  vec3 c=mix(b,a,.6); float l=max(luma(c),.02); float lq=l*uP.z+(fbm(uv*4.)-.5)*.9; c=clamp(c*((floor(lq)+smoothstep(.3,.7,fract(lq))+.35)/uP.z)/l,0.,1.2);
  float ed=0.; for(int k=0;k<8;k++){ float an=float(k)*.785; ed=max(ed,length(tex(u2+vec2(cos(an),sin(an))*uP.y*1.6*px)-b)); }
  c=mix(vec3(1.),c,.8); c*=1.-smoothstep(.06,.35,ed)*.32;
  float wp=smoothstep(.8,.94,l+(noise(uv*20.)-.5)*.14)+smoothstep(.8,.86,fbm(uv*uRes/90.)+ed*.7)*.8;
  if(sky>.5){ c=mix(vec3(1.),c,.5*smoothstep(.25,.85,uv.y+(fbm(uv*3.)-.5)*.4)); wp=0.; }
  c=mix(c,vec3(1.),clamp(wp,0.,1.)); c*=1.-uP.w*(1.-clamp(wp+sky,0.,1.))*(noise(uv*uRes/5.)-.35);
  float e=0., d0=depth(uv); for(int k=0;k<4;k++){ float an=float(k)*1.571; float dn=depth(uv+vec2(cos(an),sin(an))*1.2*px); e=max(e,abs(dn-d0)/min(min(dn,d0),1e4)); }
  float pl=smoothstep(.04,.12,e)*uQ.x*(.6+.4*noise(uv*uRes/4.)); c=mix(c,vec3(.32,.31,.33),pl);
  return c*vec3(.99,.97,.93)*(.96+.06*fbm(uv*uRes/40.)); }`},
  // wash: the soft watercolor of a fused look (bleeding washes over the shading, paper in the lights); wobble, r, levels, gran
  wash:{u:o=>({uP:[o.wobble??1,o.r??3,o.levels??5,o.gran??0.12]}), src:`vec3 fx(vec2 uv){ vec2 w=(vec2(noise(uv*7.),noise(uv*7.+5.))-.5)*uP.x*12./uRes;
  vec3 b=tex(uv+w), a=vec3(0.); for(int i=0;i<12;i++){ float an=float(i)*.5236; a+=tex(uv+w+vec2(cos(an),sin(an))*uP.y*(1.+float(i%3))/uRes); } a/=12.;
  vec3 c=mix(b,a,.65); float l=max(luma(c),.02); float lq=l*uP.z+(noise(uv*9.)-.5)*.7; c=c*((floor(lq)+smoothstep(.3,.7,fract(lq)))/uP.z)/l;
  c=mix(vec3(1.),c,.86); c*=1.-clamp(length(a-b)*4.,0.,1.)*.5;
  float wp=smoothstep(.84,.96,l+(noise(uv*22.)-.5)*.1); if(depth(uv)>1e5) wp=max(wp,.3); c=mix(c,vec3(1.),wp);
  c*=1.-uP.w*(1.-wp)*(noise(uv*uRes/7.)-.3); return c*vec3(.98,.96,.92); }`},
  // cut paper: flat layers of coloured paper (lightness in a few steps), a drop shadow cast by each nearer layer, a light cut edge, ragged
  //   edges and paper fibre; levels, wobble (px), shadow (px at 1080p), dark (shadow strength)
  cutpaper:{u:o=>({uP:[o.levels??3,o.wobble??1,o.shadow??22,o.dark??0.55]}), src:`float iz(vec2 p){ return 1./max(depth(p),.01); }
vec3 fx(vec2 uv){ vec2 px=1./uRes; float sc=uRes.y/1080.; vec2 dr=vec2(-.75,.75)*sc*px;
  vec2 u2=uv+(vec2(noise(uv*uRes/(9.*sc)),noise(uv*uRes/(9.*sc)+7.))-.5)*uP.y*4.*sc*px; vec3 c=tex(u2); float z0=iz(u2);
  float l=max(luma(c),.02); float lv=(floor(l*uP.x+.5)+.2)/uP.x; c=clamp(c*lv/l,0.,1.);
  float sh=0.; for(int i=1;i<=7;i++){ vec2 o2=dr*float(i)*uP.z/7.; float pr=2.*z0-iz(u2-o2); sh=max(sh,step(pr*1.1+1e-4,iz(u2+o2))*(1.-float(i)/9.)); }
  vec2 o1=dr*2.; float rim=step(iz(u2-o1)*1.1+1e-4,2.*z0-iz(u2+o1))*step(1e-5,z0);
  c=mix(c,vec3(1.),rim*.45); c*=1.-sh*uP.w;
  float g=fbm(uv*uRes/(3.*sc))*.6+fbm(uv*uRes/(16.*sc))*.4, fib=noise(uv*uRes*vec2(1.,.12)/(2.*sc))*.5+noise(uv*uRes*vec2(.12,1.)/(2.*sc))*.5;
  return c*vec3(1.,.97,.92)*(.84+.18*g+.06*fib); }`},
  // woodblock print: flat strong tones, a Prussian blue band at the top of the sky (bokashi), bold outlines, light paper fibre
  ukiyoe:{u:o=>({uP:[o.levels??4,o.w??1.8,o.grain??0.05,0],uQ:[...(o.sky||[0.1,0.2,0.42]),0],uR:[...(o.paper||[0.95,0.92,0.84]),0]}), src:`vec3 fx(vec2 uv){ vec3 c=tex(uv); float l=luma(c), d=depth(uv);
  float lv=floor(l*uP.x+.5)/uP.x; vec3 hue=clamp(c/max(l,.05),0.,2.2); vec3 col=clamp(mix(vec3(.1,.12,.2),uR.xyz,clamp(lv*1.1,0.,1.))*mix(vec3(1.),hue,.8),0.,1.);
  if(d>1e5) col=mix(mix(uR.xyz,vec3(.96,.75,.55),smoothstep(.2,0.,abs(uv.y-.5))*.5),uQ.xyz,smoothstep(.68,.86,uv.y));
  vec2 px=uP.y/uRes; float e=0., ce=0.; for(int k=0;k<8;k++){ float an=float(k)*.785; vec2 o2=vec2(cos(an),sin(an))*px; e=max(e,(depth(uv+o2)-d)/min(d,1e4)); ce=max(ce,length(tex(uv+o2)-c)); }
  col=mix(col,vec3(.1,.08,.1),max(smoothstep(.03,.06,e),smoothstep(.25,.4,ce))); return col*(1.+uP.z*(noise(uv*vec2(5.,260.))-.5)); }`},
  // blueprint: white lines (silhouettes, creases, color edges) and a grid on blue paper; grid px, bg [r,g,b]
  blueprint:{u:o=>({uP:[o.grid??32,o.w??1.2,o.fill??0.25,0],uQ:[...(o.bg||[0.06,0.2,0.46]),0]}), src:`vec3 fx(vec2 uv){ vec3 c=tex(uv); vec2 px=uP.y/uRes; float dc=depth(uv); float e=0., ce=0.;
  for(int k=0;k<8;k++){ float an=float(k)*.785; vec2 d=vec2(cos(an),sin(an))*px; e=max(e,abs(depth(uv+d)-dc)/min(dc,1e4)); ce+=length(tex(uv+d)-c); }
  float line=max(smoothstep(.02,.05,e),smoothstep(.25,.6,ce*.25)); vec2 g=abs(fract(uv*uRes/uP.x)-.5)*uP.x, G=abs(fract(uv*uRes/(uP.x*4.))-.5)*uP.x*4.;
  float grid=smoothstep(1.,0.,min(g.x,g.y))*.12+smoothstep(1.2,0.,min(G.x,G.y))*.2;
  vec3 bg=uQ.xyz*(1.+uP.z*(luma(c)-.4)*(dc<1e5?1.:0.)); return bg+vec3(.92,.96,1.)*clamp(line*.95+grid,0.,1.); }`},
  // synthwave: neon duotone (magenta / cyan), sunset sky with bands, glowing edges; k mix
  synthwave:{u:o=>({uP:[o.k??0.7,o.edge??0.8,0,0]}), src:`vec3 fx(vec2 uv){ vec3 c=tex(uv); float l=luma(c); float d=depth(uv);
  vec3 duo=mix(vec3(.08,.02,.18),mix(vec3(.95,.15,.6),vec3(.25,.95,1.),smoothstep(.45,.9,l)),smoothstep(0.,.5,l)); vec3 col=mix(c,duo,uP.x);
  if(d>1e5){ col=mix(vec3(1.,.55,.25),vec3(.22,.03,.32),smoothstep(.35,.95,uv.y)); col*=.85+.15*step(.5,fract(uv.y*uRes.y/6.)); }
  vec2 px=1.5/uRes; float e=0.; for(int k=0;k<4;k++){ vec2 o2=k==0?vec2(px.x,0):k==1?vec2(-px.x,0):k==2?vec2(0,px.y):vec2(0,-px.y); e=max(e,abs(depth(uv+o2)-d)/min(d,1e4)); }
  return col+vec3(.25,.9,1.)*smoothstep(.02,.06,e)*uP.y; }`},
};
function compile(gl,vs,fs){
  const mk=(t,s)=>{const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh)+'\n'+s.split('\n').map((l,i)=>(i+1)+': '+l).join('\n'));return sh;};
  const p=gl.createProgram(); gl.attachShader(p,mk(gl.VERTEX_SHADER,vs)); gl.attachShader(p,mk(gl.FRAGMENT_SHADER,fs)); gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const U={}; const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){const info=gl.getActiveUniform(p,i); U[info.name]=gl.getUniformLocation(p,info.name);} p.U=U; return p;
}
function setU(gl,p,name,v){ const l=p.U[name]; if(l===undefined||l===null) return;
  if(typeof v==='number') gl.uniform1f(l,v); else if(v.length===2) gl.uniform2fv(l,v); else if(v.length===3) gl.uniform3fv(l,v); else if(v.length===4) gl.uniform4fv(l,v); else if(v.length===16) gl.uniformMatrix4fv(l,false,v); }
function setA(gl,p,name,v,n){ const l=p.U[name+'[0]']; if(l===undefined||l===null) return; if(n===4) gl.uniform4fv(l,v); else gl.uniform3fv(l,v); }

function render(S, P, canvas){
  // P: render parameters (defaults below); presets: P.preset (LIGHT_PRESETS), P.time (daylight), P.look (LOOKS)
  const U0=P, PRE=LIGHT_PRESETS[U0.preset]||{}; if(U0.preset&&!LIGHT_PRESETS[U0.preset]) console.warn(`preset '${U0.preset}' unknown (${Object.keys(LIGHT_PRESETS).join(' ')})`);
  const TIME=U0.time||PRE.time; const DL=TIME?daylight(TIME,{...PRE,...U0}):null;
  P=Object.assign({sun:[-0.4,0.7,0.5],sunCol:[1.2,1.15,1.05],sky:[0.2,0.24,0.3],gnd:[0.12,0.14,0.16],atmo:[0.38,0.62,1],fogCol:[0,0,0],fog:0},
    DL?{sun:DL.sun,sunCol:DL.sunCol,sky:DL.sky,gnd:DL.gnd,fogCol:DL.fogCol,bg:{mode:'atmo'}}:{},PRE,U0);
  P=applyLook(S,P);
  const ST=styleDefaults(P.style), REAL=!!ST.real, G=P.grade||{}, T=P.t||0;
  const W=canvas.width, Hh=canvas.height;
  const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false});
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
  let progMain=null; const progSh=compile(gl,VS_SH,FS_SH), progShZ=compile(gl,VS_SH,FS_SHZ), progSky=compile(gl,VS_FS,FS_SKY), progPost=compile(gl,VS_FS,FS_POST), progBright=compile(gl,VS_FS,FS_BRIGHT), progBlur=compile(gl,VS_FS,FS_BLUR);
  const unit=(prog,name,u,tex)=>{ gl.activeTexture(gl.TEXTURE0+u); gl.bindTexture(gl.TEXTURE_2D,tex); if(prog.U[name]!==undefined&&prog.U[name]!==null) gl.uniform1i(prog.U[name],u); };
  // buffers (indexed)
  const bufs={};
  for(const name of S.order){ const b=S.batches[name]; if(!b.ni) continue;
    const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const vb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vb);
    gl.bufferData(gl.ARRAY_BUFFER,b.v.subarray(0,b.nv*VF),gl.STATIC_DRAW); const st=VF*4;
    [[0,3,0],[1,3,12],[2,3,24],[3,2,36],[4,2,44],[5,3,52],[6,2,64]].forEach(([loc,n,off])=>{ gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,n,gl.FLOAT,false,st,off); });
    const ib=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,b.i.subarray(0,b.ni),gl.STATIC_DRAW);
    bufs[name]={vao,count:b.ni,mode:b.mode,opts:b.opts}; }
  gl.bindVertexArray(null);
  const draw=b=>{ gl.bindVertexArray(b.vao); gl.drawElements(gl.TRIANGLES,b.count,gl.UNSIGNED_INT,0); };
  const casts=b=>b.mode==='opaque'&&!b.opts.noShadow;
  const fsq=gl.createVertexArray(); gl.bindVertexArray(fsq); const fb_=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,fb_);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const quad=()=>{ gl.bindVertexArray(fsq); gl.drawArrays(gl.TRIANGLES,0,6); };
  const mkTex=(fmt,w,h,lv=1)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,lv,fmt,w,h);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,lv>1?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;};
  const mkFB=t=>{ const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); return f; };
  // depth maps compared in the shader (sampler2DShadow); a 1x1 one stands for a map not used
  const mkDepthMap=(w,h)=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,w,h);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0); gl.viewport(0,0,w,h); gl.clear(gl.DEPTH_BUFFER_BIT); return {t,f}; };
  const dummyDepth=mkDepthMap(1,1).t, blackTex=mkTex(gl.RGBA8,1,1);
  // user textures (S.texture): slots 0-3
  const texs=[0,1,2,3].map(i=>{ const d=S.textures[i]; if(!d||!d.src) return blackTex; const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    try{ gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,d.src); }catch(e){ console.warn(`texture '${d.name}': ${e.message}`); return blackTex; }
    gl.generateMipmap(gl.TEXTURE_2D); const wr=d.repeat?gl.REPEAT:gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wr); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wr);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,d.nearest?gl.NEAREST:gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,d.nearest?gl.NEAREST:gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); return t; });
  const bindT=(prog,u0)=>texs.forEach((t,i)=>unit(prog,'uT'+i,u0+i,t));

  // camera (P.jitter: sub-pixel offset for the accumulated frames)
  const cam=P.cam; if(!cam||!cam.pos||!cam.target) throw new Error('render: P.cam needs pos and target');
  if(![...cam.pos,...cam.target].every(Number.isFinite)||len(sub(cam.pos,cam.target))<1e-9) throw new Error('render: the camera pos and target must be two different finite points');
  if(len(cross(norm(sub(cam.target,cam.pos)),cam.up||[0,1,0]))<1e-6){ console.warn('render: camera looking along its up vector, up set to [0,0,-1]'); cam.up=[0,0,-1]; }
  if(!(P.sun.every(Number.isFinite)&&len(P.sun)>1e-9)){ console.warn('render: P.sun is not a direction, the default sun is used'); P.sun=[-0.4,0.7,0.5]; }
  const near=cam.near||(cam.ortho?0.1:0.05), far=cam.far||(cam.ortho?2000:9000);
  const proj=cam.ortho? M4.ortho(-cam.ortho*W/Hh,cam.ortho*W/Hh,-cam.ortho,cam.ortho,near,far) : M4.persp(cam.fov*Math.PI/180,W/Hh,near,far);
  if(P.jitter){ const jx=P.jitter[0]*2/W, jy=P.jitter[1]*2/Hh; if(cam.ortho){ proj[12]+=jx; proj[13]+=jy; } else { proj[8]+=jx; proj[9]+=jy; } }
  const view=M4.lookAt(cam.pos,cam.target,cam.up||[0,1,0]); const VP=M4.mul(proj,view);
  const invVP=invert4(VP);
  const project=(p)=>{ const c=M4.xp(VP,p); const w=VP[3]*p[0]+VP[7]*p[1]+VP[11]*p[2]+VP[15]; return [(c[0]/w*0.5+0.5)*W,(1-(c[1]/w*0.5+0.5))*Hh,w]; };
  const camR=[view[0],view[4],view[8]], camU=[view[1],view[5],view[9]];
  const sun=norm(P.sun); const skySun=DL&&!U0.sun?DL.skySun:sun;
  // sun shadow (+ a sharper near cascade: P.shadow.near = radius, around P.shadow.nearC or the camera target)
  const SB=P.shadow||{c:[0,0,0],r:40};
  const sunVP=(c,r)=>{ const lv=M4.lookAt(add(c,mul(sun,r*3)),c,Math.abs(sun[1])>0.95?[1,0,0]:[0,1,0]); return M4.mul(M4.ortho(-r,r,-r,r,0.1,r*6),lv); };
  const LVP=sunVP(SB.c,SB.r);
  // the scissor keeps a tile of the atlas to itself: the viewport alone let big triangles (a coarse ground under a point light) spill into the next tiles
  const shadowPass=(VPm,fb,vp,fragZ=0)=>{ gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.viewport(...vp); gl.enable(gl.SCISSOR_TEST); gl.scissor(...vp); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    const pr=fragZ?progShZ:progSh; gl.useProgram(pr); setU(gl,pr,'uVP',VPm); setU(gl,pr,'uVPr',vp); bindT(pr,3); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5,3.0);
    for(const name in bufs){ const b=bufs[name]; if(casts(b)) draw(b); } gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.SCISSOR_TEST); };
  const SM=mkDepthMap(4096,4096); shadowPass(LVP,SM.f,[0,0,4096,4096]);
  let LVP2=LVP, sm2Tex=dummyDepth; const CAS=SB.near?{c:SB.nearC||cam.target,r:SB.near}:null;
  if(CAS){ LVP2=sunVP(CAS.c,CAS.r); const m=mkDepthMap(2048,2048); shadowPass(LVP2,m.f,[0,0,2048,2048]); sm2Tex=m.t; }
  // lights: the strongest ones; flicker from P.t; spot / point shadow maps in a 4x4 atlas of 512 tiles
  const okL=l=>[...l.p,...l.c,l.r].every(Number.isFinite); if(S.lights.some(l=>!okL(l))) console.warn('render: lights with a NaN position / color / radius skipped');
  const LS=S.lights.filter(okL).map(l=>{ if(!l.flicker) return l; const id=l.id||0; const f=1-l.flicker*0.45*(0.5+0.5*Math.sin(T*13.1+id*7.3)*Math.sin(T*7.7+id*3.1+1.3));
    return {...l,c:l.c.map(v=>v*f)}; }).map(l=>({...l,_w:l.power*l.r*l.r/(l.r*l.r+Math.pow(len(sub(l.p,cam.pos)),2))})).sort((a,b)=>b._w-a._w); const Ls=LS.slice(0,NL);
  const lp=new Float32Array(NL*4), lc=new Float32Array(NL*3), ld=new Float32Array(NL*4), lx=new Float32Array(NL*4), svp=new Float32Array(16*16);
  let tile=0; const tiles=[];
  Ls.forEach((l,i)=>{ lp.set([...l.p,l.r],i*4); lc.set(l.c,i*3);
    const spot=l.dir&&l.cone>0&&l.cone<179; const co=spot?Math.cos(l.cone*Math.PI/360):-2, ci=spot?Math.cos(l.cone*Math.PI/360*(1-Math.min(Math.max(l.soft,0.02),1))):1;
    let t0=-1; const need=spot?1:6;
    if(l.shadow&&tile+need<=16){ t0=tile; tile+=need; const nr=Math.max(0.05,l.r*0.005);
      if(spot){ const up=Math.abs(l.dir[1])>0.95?[1,0,0]:[0,1,0]; tiles.push(M4.mul(M4.persp(Math.min(l.cone*1.08,170)*Math.PI/180,1,nr,l.r),M4.lookAt(l.p,add(l.p,l.dir),up))); }
      else for(const [ax,up] of [[[1,0,0],[0,1,0]],[[-1,0,0],[0,1,0]],[[0,1,0],[0,0,1]],[[0,-1,0],[0,0,1]],[[0,0,1],[0,1,0]],[[0,0,-1],[0,1,0]]])
        tiles.push(M4.mul(M4.persp(Math.PI/2,1,nr,l.r),M4.lookAt(l.p,add(l.p,ax),up))); }
    ld.set([...(l.dir||[0,-1,0]),co],i*4); lx.set([ci,l.size||0,t0,spot?0:1],i*4); });
  tiles.forEach((m,k)=>svp.set(m,k*16));
  let atlasTex=dummyDepth;
  if(tiles.length){ const A=mkDepthMap(2048,2048); atlasTex=A.t; tiles.forEach((m,k)=>shadowPass(m,A.f,[(k%4)*512+4,Math.floor(k/4)*512+4,504,504],1)); }

  // sky settings (also used for the environment map)
  const E=P.earth||{R:0,alt:0}; const EC=E.R?[0,-(E.R+E.alt),0]:[0,-1e7,0]; const BG=P.bg||{mode:'space'};
  const CL=P.clouds||null, GX=P.galaxy||null; const HD=P.hdri||null;
  const skyMode=HD?4:BG.mode==='atmo'?3:BG.mode==='sky'?1:BG.mode==='solid'?2:0;
  let hdrTex=blackTex;
  if(HD){ hdrTex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,hdrTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,!HD.data);
    if(HD.data){ const n=HD.w*HD.h, d4=new Float32Array(n*4); for(let i=0;i<n;i++){ d4[i*4]=HD.data[i*3]; d4[i*4+1]=HD.data[i*3+1]; d4[i*4+2]=HD.data[i*3+2]; d4[i*4+3]=1; }
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,HD.w,HD.h,0,gl.RGBA,gl.FLOAT,d4); }
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,HD.img||HD);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); }
  const skyU=(eq)=>{ const p=progSky; gl.useProgram(p);
    setU(gl,p,'uInvVP',invVP); const cy=Math.max(cam.pos[1],1); setU(gl,p,'uCam',eq?[0,cy,0]:[cam.pos[0],cy,cam.pos[2]]); // the sky seen from above the ground (below it: NaN) setU(gl,p,'uEarthC',EC); setU(gl,p,'uR',E.R);
    setU(gl,p,'uH',P.atmoH||14); setU(gl,p,'uAtmo',P.atmo); setU(gl,p,'uSpace',BG.mode==='solid'?(BG.color||[0.05,0.05,0.06]):(P.space||[0.01,0.012,0.03])); setU(gl,p,'uSun',skySun);
    setU(gl,p,'uStars',P.stars===undefined?(BG.mode==='space'||!BG.mode?1:0):P.stars); setU(gl,p,'uMode',skyMode);
    setU(gl,p,'uZen',BG.zenith||[0.18,0.42,0.85]); setU(gl,p,'uHor',BG.horizon||[0.75,0.85,0.95]); setU(gl,p,'uBelow',BG.below||[0.45,0.5,0.55]); setU(gl,p,'uSunSize',BG.sunSize===undefined?1:BG.sunSize);
    setU(gl,p,'uSunDisc',P.sunDisc===undefined?1:P.sunDisc);
    setU(gl,p,'uGalK',GX?(GX.k===undefined?1:GX.k):0); setU(gl,p,'uGalN',norm(GX&&GX.n||[0.25,1,0.15])); setU(gl,p,'uGalCore',norm(GX&&GX.core||[1,0.1,0.2]));
    setU(gl,p,'uGalW',GX&&GX.w||0.16); setU(gl,p,'uGalCol',GX&&GX.col||[0.42,0.34,0.26]); setU(gl,p,'uGalDust',GX&&GX.dust||[0.2,0.1,0.06]); setU(gl,p,'uGalaxies',GX?(GX.galaxies===undefined?1:GX.galaxies):0);
    setU(gl,p,'uCloudCov',CL?(CL.cov===undefined?0.5:CL.cov):0); setU(gl,p,'uCloudH',CL&&CL.h||1500); setU(gl,p,'uCloudT',CL&&CL.t||900); setU(gl,p,'uCloudDen',CL&&CL.den||1);
    setU(gl,p,'uTime',T); setU(gl,p,'uEquirect',eq?1:0); setU(gl,p,'uSkyK',P.skyK||1); setU(gl,p,'uSeed',P.seed||0); setU(gl,p,'uHdrK',HD&&HD.k||1); setU(gl,p,'uHdrRot',(HD&&HD.rot||0)*Math.PI/180);
    setU(gl,p,'uMoonK',DL?DL.moonK:0); setU(gl,p,'uFogC',P.fogCol||[0,0,0]); setU(gl,p,'uWind',P.wind||[1,0.3]); setU(gl,p,'uSunC',DL?DL.sunC:P.sunCol); setU(gl,p,'uSkyA',DL?DL.skyA:P.sky); setU(gl,p,'uGndC',DL?DL.gndC:P.gnd); setU(gl,p,'uMoon',DL?DL.moon:[0,1,0]);
    unit(p,'uHdr',0,hdrTex); };
  // environment map (image-based lighting): the sky rendered once as a 256x128 panorama with mipmaps
  const IBL=P.ibl===undefined?(skyMode>=3):!!P.ibl; let envTex=blackTex; const ENVL=9;
  if(IBL){ envTex=mkTex(gl.RGBA16F,256,128,ENVL); const f=mkFB(envTex); gl.viewport(0,0,256,128); gl.disable(gl.DEPTH_TEST); skyU(true); quad(); gl.bindTexture(gl.TEXTURE_2D,envTex); gl.generateMipmap(gl.TEXTURE_2D); }

  // main MSAA pass
  const SAMPLES=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
  const msFB=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,msFB);
  const rbC=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,rbC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,SAMPLES,gl.RGBA16F,W,Hh);
  const rbD=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,rbD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,SAMPLES,gl.DEPTH_COMPONENT32F,W,Hh);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,rbC); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rbD);
  gl.viewport(0,0,W,Hh); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  // sky
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
  if(P.skyOn!==false){ skyU(false); quad(); }
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  // depth prepass (real): the costly surface shader then runs once per pixel (not with P.clip: the depth shader does not cut)
  if(REAL&&!P.clip){ gl.colorMask(false,false,false,false); gl.useProgram(progSh); setU(gl,progSh,'uVP',VP); bindT(progSh,3);
    for(const name in bufs){ const b=bufs[name]; if(b.mode==='opaque') draw(b); }
    gl.colorMask(true,true,true,true); gl.depthFunc(gl.LEQUAL); }
  // water level of the sea (underwater light, caustics)
  const SEA=Object.values(bufs).find(b=>b.mode==='water'&&b.opts.sea!==false&&b.opts.y!==undefined); const WY=SEA?SEA.opts.y:-1e9;
  const WABS=SEA&&SEA.opts.abs||[0.38,0.09,0.05], WDEEP=SEA&&SEA.opts.deep||[0.05,0.35,0.45];
  // objects: the main shader compiled with only the features this frame uses (software GL compiles and runs it much faster)
  const FT=new Set(); for(const name of S.order){ const bt=S.batches[name]; if(!bt.ni) continue; if(bt.opts.earth) FT.add('EARTH'); const v=bt.v;
    for(let i=0;i<bt.nv;i++){ const sx=v[i*VF+17]; if(v[i*VF+16]>0) FT.add('WEAR'); if(sx>0.5&&sx<1.5) FT.add('TRI'); else if(sx>1.5&&sx<2.5) FT.add('SHIELD'); else if(sx>15.5) FT.add('TEX'); } }
  if(REAL) FT.add('REAL'); if(CAS) FT.add('CAS'); if(tiles.length) FT.add('ATLAS'); if(Ls.some(l=>l.dir&&l.cone>0&&l.cone<179)) FT.add('SPOT'); if(IBL) FT.add('ENV');
  if(WY>-1e8) FT.add('WATER'); if(CL&&P.cloudShadows!==false) FT.add('CLOUD'); if(P.wet||P.snow) FT.add('WEATHER'); if(P.clay) FT.add('CLAY'); if(P.affine) FT.add('AFFINE'); if(P.clip) FT.add('CLIP');
  const FDEF=[...FT].map(f=>'#define F_'+f+'\n').join('');
  progMain=compile(gl,VS_MAIN,FS_MAIN.replace('#version 300 es\n','#version 300 es\n'+FDEF));
  gl.useProgram(progMain);
  const common=(p)=>{ setU(gl,p,'uVP',VP); setU(gl,p,'uSun',sun); setU(gl,p,'uSunCol',P.sunCol); setU(gl,p,'uSky',P.sky); setU(gl,p,'uGnd',P.gnd);
    setU(gl,p,'uCam',cam.pos); setU(gl,p,'uFogCol',P.fogCol||[0,0,0]); setU(gl,p,'uFog',P.fog||0); setU(gl,p,'uLVP',LVP); setU(gl,p,'uFogH',P.fogH||0); setU(gl,p,'uFogSun',P.fogSun===undefined?1:P.fogSun);
    setU(gl,p,'uTime',T); setU(gl,p,'uSeed',P.seed||0); setU(gl,p,'uRes',[W,Hh]); setU(gl,p,'uEnvOn',IBL?1:0); setU(gl,p,'uEnvK',P.iblK||1); setU(gl,p,'uEnvMax',ENVL-2); setU(gl,p,'uEmisK',P.emisK||2.5);
    setU(gl,p,'uNL',Ls.length); setA(gl,p,'uLP',lp,4); setA(gl,p,'uLC',lc,3); setU(gl,p,'uNear',near); setU(gl,p,'uFar',far); setU(gl,p,'uOrtho',cam.ortho?1:0); };
  common(progMain); setU(gl,progMain,'uAtmo',P.atmo); setU(gl,progMain,'uEarthC',EC); setU(gl,progMain,'uR',E.R); setU(gl,progMain,'uToon',ST.toon); setU(gl,progMain,'uAnime',P.anime?1:0);
  setU(gl,progMain,'uRim',P.rim!==undefined?P.rim:ST.toon?0.0:REAL?0.12:0.25);
  setU(gl,progMain,'uReal',REAL?1:0); setU(gl,progMain,'uSoft',P.shadowSoft||2.2); setU(gl,progMain,'uBump',P.bump===undefined?1:P.bump);
  const GR=P.greeble||{}; setU(gl,progMain,'uGLK',GR.k===undefined?1.2:GR.k); setU(gl,progMain,'uGLD',GR.density===undefined?1:GR.density);
  setU(gl,progMain,'uGL1',linCol(GR.c1||'#ffb25a')); setU(gl,progMain,'uGL2',linCol(GR.c2||'#bfe6ff'));
  if(progMain.U['uLD[0]']) gl.uniform4fv(progMain.U['uLD[0]'],ld); if(progMain.U['uLX[0]']) gl.uniform4fv(progMain.U['uLX[0]'],lx); if(progMain.U['uSVP[0]']) gl.uniformMatrix4fv(progMain.U['uSVP[0]'],false,svp);
  setU(gl,progMain,'uLVP2',LVP2); setU(gl,progMain,'uCas',CAS?1:0);
  setU(gl,progMain,'uWaterY',WY); setU(gl,progMain,'uWaterAbs',WABS); setU(gl,progMain,'uCaus',P.caustics===undefined?(SEA?1:0):P.caustics);
  setU(gl,progMain,'uWet',P.wet||0); setU(gl,progMain,'uSnow',P.snow||0); setU(gl,progMain,'uCloudCov',CL&&P.cloudShadows!==false?(CL.cov===undefined?0.5:CL.cov):0); setU(gl,progMain,'uCloudH',CL&&CL.h||1500);
  setU(gl,progMain,'uWind',P.wind||[1,0.3]); setU(gl,progMain,'uClay',P.clay||0); setU(gl,progMain,'uAffine',P.affine?1:0);
  setU(gl,progMain,'uSnap',P.snap?[P.snap[0]*W/Hh/(P.snap[0]/P.snap[1]),P.snap[1]]:[0,0]); setU(gl,progMain,'uClip',P.clip||[0,0]);
  unit(progMain,'uShadow',0,SM.t); unit(progMain,'uShadow2',1,sm2Tex); unit(progMain,'uLShadow',2,atlasTex); bindT(progMain,3); unit(progMain,'uEnv',7,envTex);
  const drawB=(b,opaque)=>{ setU(gl,progMain,'uEarth',b.opts.earth?1:0); setU(gl,progMain,'uShadowOn',b.opts.noShadow?0:1); setU(gl,progMain,'uOpaque',opaque?1:0); draw(b); };
  gl.bindFramebuffer(gl.FRAMEBUFFER,msFB); gl.viewport(0,0,W,Hh);
  for(const name in bufs){ const b=bufs[name]; if(b.mode==='opaque') drawB(b,true); }
  gl.depthFunc(gl.LESS);
  // decals
  if(S.decals.length){ const progDec=compile(gl,VS_DEC,FS_DEC); gl.useProgram(progDec); common(progDec); unit(progDec,'uShadow',0,SM.t);
    const dvao=gl.createVertexArray(); gl.bindVertexArray(dvao); const dvb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,dvb);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);
    gl.enable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1,-4);
    for(const d of S.decals){
      const t=gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,d.canvas); gl.generateMipmap(gl.TEXTURE_2D); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.uniform1i(progDec.U.uTex,1);
      const c=d.c; const n=norm(cross(sub(c[1],c[0]),sub(c[2],c[0])));
      setU(gl,progDec,'uN',n); setU(gl,progDec,'uE',d.e); setU(gl,progDec,'uA',d.a);
      if(d.add) gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ZERO,gl.ONE); else gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
      const arr=[...c[0],0,0,...c[1],1,0,...c[2],1,1,...c[0],0,0,...c[2],1,1,...c[3],0,1];
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES,0,6); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); }

  // MSAA resolve (mid-frame copies feed the water / glass refraction and the soft particles)
  const colTex=mkTex(gl.RGBA16F,W,Hh), depTex=mkTex(gl.DEPTH_COMPONENT32F,W,Hh);
  gl.bindTexture(gl.TEXTURE_2D,depTex); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  const rFB=gl.createFramebuffer(); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,rFB);
  gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,colTex,0); gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depTex,0); gl.bindFramebuffer(gl.FRAMEBUFFER,msFB);
  const resolve=()=>{ gl.bindFramebuffer(gl.READ_FRAMEBUFFER,msFB); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,rFB);
    gl.blitFramebuffer(0,0,W,Hh,0,0,W,Hh,gl.COLOR_BUFFER_BIT,gl.NEAREST); gl.blitFramebuffer(0,0,W,Hh,0,0,W,Hh,gl.DEPTH_BUFFER_BIT,gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null); gl.bindFramebuffer(gl.FRAMEBUFFER,msFB); gl.viewport(0,0,W,Hh); };
  const waters=Object.values(bufs).filter(b=>b.mode==='water'), glasses=Object.values(bufs).filter(b=>b.mode==='glass');
  const scr=(p)=>{ setU(gl,p,'uVP',VP); setU(gl,p,'uInvVP',invVP); setU(gl,p,'uLVP',LVP); setU(gl,p,'uRes',[W,Hh]); setU(gl,p,'uSun',sun); setU(gl,p,'uSunCol',P.sunCol);
    setU(gl,p,'uSky',P.sky); setU(gl,p,'uGnd',P.gnd); setU(gl,p,'uCam',cam.pos); setU(gl,p,'uFogCol',P.fogCol||[0,0,0]); setU(gl,p,'uFog',P.fog||0); setU(gl,p,'uFogH',P.fogH||0);
    setU(gl,p,'uFogSun',P.fogSun===undefined?1:P.fogSun); setU(gl,p,'uEnvOn',IBL?1:0); setU(gl,p,'uEnvK',P.iblK||1); setU(gl,p,'uEnvMax',ENVL-2); setU(gl,p,'uSeed',P.seed||0); setU(gl,p,'uTime',T);
    setU(gl,p,'uEmisK',P.emisK||2.5); setU(gl,p,'uOrtho',cam.ortho?1:0); setU(gl,p,'uNear',near); setU(gl,p,'uFar',far);
    unit(p,'uCol0',0,colTex); unit(p,'uDep0',1,depTex); unit(p,'uEnv',2,envTex); unit(p,'uShadow',3,SM.t); };
  // water: Gerstner waves, refraction of what is under it, reflections, foam
  if(waters.length){ resolve(); const pw=compile(gl,VS_WATER,FS_WATER); gl.useProgram(pw); scr(pw);
    for(const b of waters){ const o=b.opts, wv=o.waves||[]; const a=new Float32Array(32); wv.slice(0,8).forEach((w,i)=>a.set(w,i*4));
      if(pw.U['uWv[0]']) gl.uniform4fv(pw.U['uWv[0]'],a); setU(gl,pw,'uNW',Math.min(wv.length,8)); setU(gl,pw,'uQ',o.q===undefined?0.6:o.q); setU(gl,pw,'uAmpV',1);
      setU(gl,pw,'uAbs',o.abs||WABS); setU(gl,pw,'uDeep',o.deep||WDEEP); setU(gl,pw,'uFoamCol',o.foamCol||[0.92,0.95,0.97]); setU(gl,pw,'uFoamK',o.foam===undefined?1:o.foam);
      setU(gl,pw,'uStorm',o.storm||0); setU(gl,pw,'uSunVis',CL?Math.min(Math.max(1-(CL.cov===undefined?0.5:CL.cov)*Math.min(CL.den||1,1.5)*0.65,0.05),1):1); setU(gl,pw,'uRipple',o.ripple===undefined?1:o.ripple); setU(gl,pw,'uFlow',o.flow||[0,0]); setU(gl,pw,'uClarity',o.clarity===undefined?1:1/o.clarity); draw(b); } }
  // glass and liquids: refraction, reflection, tint
  if(glasses.length){ resolve(); const pg=compile(gl,VS_MAIN,FS_GLASS); gl.useProgram(pg); scr(pg); setU(gl,pg,'uSnap',[0,0]); for(const b of glasses){ if(b!==glasses[0]) resolve(); draw(b); } }   // one copy per batch: a liquid batch drawn first shows through the glass batch after it
  // transparent objects (the alpha channel of the target keeps the SSAO / reflection weight)
  gl.useProgram(progMain); unit(progMain,'uShadow',0,SM.t); unit(progMain,'uShadow2',1,sm2Tex); unit(progMain,'uLShadow',2,atlasTex); bindT(progMain,3); unit(progMain,'uEnv',7,envTex);
  gl.enable(gl.BLEND); gl.depthMask(false);
  for(const name in bufs){ const b=bufs[name]; if(b.mode==='alpha'){ gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); drawB(b,false);} }
  for(const name in bufs){ const b=bufs[name]; if(b.mode==='add'){ gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ZERO,gl.ONE); drawB(b,false);} }
  // particles: camera-facing quads sorted back to front, premultiplied (alpha and additive in one pass), soft against the scene
  const PS=S.parts.filter(q=>q.p.every(Number.isFinite));
  if(PS.length){ resolve(); gl.enable(gl.BLEND); gl.depthMask(false);
    const fwd=norm(sub(cam.target,cam.pos)); PS.forEach(q=>q._z=dot(sub(q.p,cam.pos),fwd)); PS.sort((a,b)=>b._z-a._z);
    const F=17, vb=new Float32Array(PS.length*6*F); let n=0;
    const put=(p,u,v,q)=>{ vb.set([p[0],p[1],p[2],u,v,q.c[0],q.c[1],q.c[2],q.a,q.k,q.sd,q.add,q.lit,q.soft,q.temp,q.life,0],n*F); n++; };
    for(const q of PS){ let ax, ay; const s=q.s;
      if(q.n){ const nn=norm(q.n); ax=mul(norm(cross(Math.abs(nn[1])<0.95?[0,1,0]:[1,0,0],nn)),s); ay=mul(cross(nn,norm(ax)),s); }
      else if(q.vel&&(q.k===2||q.k===5)){ const v=q.vel, L=len(v)||1, toC=norm(sub(cam.pos,q.p)); ay=mul(v,0.5*(q.stretch||1)*Math.max(L,s*2)/L); ax=mul(norm(cross(v,toC)),s); }
      else { const r=(q.rot||0), c=Math.cos(r), si=Math.sin(r); ax=add(mul(camR,c*s),mul(camU,si*s)); ay=add(mul(camR,-si*s),mul(camU,c*s)); }
      const A=sub(sub(q.p,ax),ay), B=sub(add(q.p,ax),ay), C=add(add(q.p,ax),ay), D=add(sub(q.p,ax),ay);
      put(A,0,0,q); put(B,1,0,q); put(C,1,1,q); put(A,0,0,q); put(C,1,1,q); put(D,0,1,q); }
    const pp=compile(gl,VS_PART,FS_PART); gl.useProgram(pp);
    const pvao=gl.createVertexArray(); gl.bindVertexArray(pvao); const pvb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,pvb); gl.bufferData(gl.ARRAY_BUFFER,vb,gl.STATIC_DRAW);
    [[0,3,0],[1,2,12],[2,4,20],[3,4,36],[4,4,52]].forEach(([loc,k,off])=>{ gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,k,gl.FLOAT,false,F*4,off); });
    setU(gl,pp,'uVP',VP); setU(gl,pp,'uLVP',LVP); setU(gl,pp,'uRes',[W,Hh]); setU(gl,pp,'uNear',near); setU(gl,pp,'uFar',far); setU(gl,pp,'uOrtho',cam.ortho?1:0); setU(gl,pp,'uTime',T);
    setU(gl,pp,'uFog',P.fog||0); setU(gl,pp,'uSun',sun); setU(gl,pp,'uSunCol',P.sunCol); setU(gl,pp,'uSky',P.sky); setU(gl,pp,'uGnd',P.gnd); setU(gl,pp,'uCam',cam.pos); setU(gl,pp,'uFogCol',P.fogCol||[0,0,0]);
    setU(gl,pp,'uCR',camR); setU(gl,pp,'uCU',camU); setU(gl,pp,'uNL',Ls.length); setA(gl,pp,'uLP',lp,4); setA(gl,pp,'uLC',lc,3); setU(gl,pp,'uEmisK',P.emisK||2.5);
    unit(pp,'uDep0',0,depTex); unit(pp,'uShadow',1,SM.t);
    gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); gl.drawArrays(gl.TRIANGLES,0,n); }
  gl.depthMask(true); gl.disable(gl.BLEND);
  resolve(); gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.disable(gl.DEPTH_TEST);
  const blur=(tex,tmp,fbA,fbB,w,h,steps)=>{ gl.useProgram(progBlur); gl.viewport(0,0,w,h); let src=0; const Tx=[tex,tmp], F=[fbA,fbB];
    for(const [dx,dy] of steps){ gl.bindFramebuffer(gl.FRAMEBUFFER,F[1-src]); unit(progBlur,'uTex',0,Tx[src]);
      setU(gl,progBlur,'uDir',[dx/w,dy/h]); quad(); src=1-src; } return Tx[src]; };

  // composition: SSAO, screen-space reflections, contact shadows, bounce light, underwater, sun god rays, light cones in the fog
  let srcTex=colTex;
  const AO=P.ao===false?null:(P.ao||(REAL?{}:null)); const VL=LS.filter(l=>l.vol>0&&!(l.dir&&l.cone>0&&l.cone<179)).slice(0,8);
  const VS2=Ls.map((l,i)=>({l,i})).filter(({l})=>l.vol>0&&l.dir&&l.cone>0&&l.cone<179).slice(0,4);
  const SSR=P.ssr===undefined?REAL:!!P.ssr, CONTACT=P.contact===undefined?(REAL?0.6:0):+P.contact, GIK=P.gi===undefined?0:(P.gi===true?1:+P.gi);
  const UNDER=cam.pos[1]<WY, VSUN=P.volSun||0;
  if(AO||VL.length||VS2.length||SSR||CONTACT||GIK||UNDER||VSUN){
    let aoTex=blackTex;
    if(AO){ const progAO=compile(gl,VS_FS,FS_AO); const hq=!!AO.hq; const AW=hq?W:Math.max(1,W>>1), AH=hq?Hh:Math.max(1,Hh>>1);
      const a0=mkTex(gl.RGBA16F,AW,AH), a1=mkTex(gl.RGBA16F,AW,AH), f0=mkFB(a0), f1=mkFB(a1);
      gl.bindFramebuffer(gl.FRAMEBUFFER,f0); gl.viewport(0,0,AW,AH); gl.useProgram(progAO); unit(progAO,'uDepth',0,depTex);
      setU(gl,progAO,'uInvP',invert4(proj)); setU(gl,progAO,'uP',proj); setU(gl,progAO,'uR',AO.r||0.35); setU(gl,progAO,'uRK',AO.rk===undefined?0.012:AO.rk);
      setU(gl,progAO,'uPow',AO.pow||1.4); setU(gl,progAO,'uPx',[2/W,2/Hh]); setU(gl,progAO,'uN',hq?24:12); setU(gl,progAO,'uSeed',P.seed||0); quad();
      aoTex=blur(a0,a1,f0,f1,AW,AH,hq?[[1,0],[0,1]]:[[1,0],[0,1],[1.8,0],[0,1.8]]); }
    let giTex=blackTex;
    if(GIK){ const GW=Math.max(1,W>>4), GH=Math.max(1,Hh>>4); const gT=[mkTex(gl.RGBA16F,GW,GH),mkTex(gl.RGBA16F,GW,GH)]; const gF=gT.map(mkFB);
      gl.viewport(0,0,GW,GH); gl.bindFramebuffer(gl.FRAMEBUFFER,gF[0]); gl.useProgram(progBright); unit(progBright,'uCol',0,colTex); setU(gl,progBright,'uTexel',[8/W,8/Hh]); setU(gl,progBright,'uTh',0); quad();
      giTex=blur(gT[0],gT[1],gF[0],gF[1],GW,GH,[[1,0],[0,1],[2,0],[0,2]]); }
    const progComp=compile(gl,VS_FS,FS_COMP); const comTex=mkTex(gl.RGBA16F,W,Hh), cF=mkFB(comTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER,cF); gl.viewport(0,0,W,Hh); gl.useProgram(progComp);
    unit(progComp,'uCol',0,colTex); unit(progComp,'uAO',1,aoTex); unit(progComp,'uDepth',2,depTex); unit(progComp,'uGI',3,giTex); unit(progComp,'uShadow',4,SM.t); unit(progComp,'uLShadow',5,atlasTex);
    setU(gl,progComp,'uAOon',AO?1:0); setU(gl,progComp,'uAOk',AO&&AO.k!==undefined?AO.k:0.85); setU(gl,progComp,'uInvVP',invVP); setU(gl,progComp,'uVP',VP); setU(gl,progComp,'uLVP',LVP);
    setU(gl,progComp,'uNV',VL.length); setU(gl,progComp,'uSkyT',P.volSky||far*0.5); setU(gl,progComp,'uRes',[W,Hh]); setU(gl,progComp,'uCam',cam.pos); setU(gl,progComp,'uSun',sun);
    setU(gl,progComp,'uSunCol',P.sunCol); setU(gl,progComp,'uSky',P.sky); setU(gl,progComp,'uFogCol',P.fogCol||[0,0,0]); setU(gl,progComp,'uSeed',P.seed||0); setU(gl,progComp,'uTime',T);
    setU(gl,progComp,'uSSR',SSR?1:0); setU(gl,progComp,'uContact',CONTACT); setU(gl,progComp,'uGIk',GIK); setU(gl,progComp,'uUnder',UNDER?1:0); setU(gl,progComp,'uWaterY',WY);
    setU(gl,progComp,'uWaterAbs',WABS); setU(gl,progComp,'uDeep',WDEEP); setU(gl,progComp,'uCaus',P.caustics===undefined?1:P.caustics); setU(gl,progComp,'uVolSun',VSUN); setU(gl,progComp,'uVolSunD',P.volSunD||120);
    const vp=new Float32Array(32), vc=new Float32Array(24); const VK=P.vol===undefined?1:P.vol;
    VL.forEach((l,i)=>{ vp.set([...l.p,Math.max(l.r*0.015,0.02)],i*4); vc.set(l.c.map(v=>v*l.vol*VK*0.08),i*3); });
    setA(gl,progComp,'uVLP',vp,4); setA(gl,progComp,'uVLC',vc,3);
    const sp4=new Float32Array(16), sd4=new Float32Array(16), sx4=new Float32Array(16), sc3=new Float32Array(12);
    VS2.forEach(({l,i},k)=>{ sp4.set([...l.p,l.r],k*4); sd4.set(ld.subarray(i*4,i*4+4),k*4); sx4.set(lx.subarray(i*4,i*4+4),k*4); sc3.set(l.c.map(v=>v*l.vol*VK*0.05),k*3); });
    setU(gl,progComp,'uNS',VS2.length); setA(gl,progComp,'uSP',sp4,4); setA(gl,progComp,'uSD',sd4,4); setA(gl,progComp,'uSX',sx4,4); setA(gl,progComp,'uSC',sc3,3);
    if(progComp.U['uSVP[0]']) gl.uniformMatrix4fv(progComp.U['uSVP[0]'],false,svp);
    quad(); srcTex=comTex; }

  // bloom (1/4 resolution, separable gaussian blur) + wide bloom (1/16)
  const BW=Math.max(1,Math.floor(W/4)), BH=Math.max(1,Math.floor(Hh/4)); const bT=[mkTex(gl.RGBA16F,BW,BH),mkTex(gl.RGBA16F,BW,BH)]; const bF=bT.map(mkFB);
  gl.viewport(0,0,BW,BH); gl.bindFramebuffer(gl.FRAMEBUFFER,bF[0]); gl.useProgram(progBright);
  unit(progBright,'uCol',0,srcTex); setU(gl,progBright,'uTexel',[1/W,1/Hh]); setU(gl,progBright,'uTh',G.bloomTh||1.0);
  quad();
  const bloomTex=blur(bT[0],bT[1],bF[0],bF[1],BW,BH,[[1,0],[0,1],[2.2,0],[0,2.2],[4,0],[0,4]]);
  const bloomWide=G.bloomWide===undefined?(REAL?0.45:0):G.bloomWide; let bloom2Tex=blackTex;
  if(bloomWide>0){ const QW=Math.max(1,BW>>2), QH=Math.max(1,BH>>2); const qT=[mkTex(gl.RGBA16F,QW,QH),mkTex(gl.RGBA16F,QW,QH)]; const qF=qT.map(mkFB);
    gl.viewport(0,0,QW,QH); gl.bindFramebuffer(gl.FRAMEBUFFER,qF[0]); gl.useProgram(progBright); unit(progBright,'uCol',0,bloomTex);
    setU(gl,progBright,'uTexel',[1/BW,1/BH]); setU(gl,progBright,'uTh',0); quad();
    bloom2Tex=blur(qT[0],qT[1],qF[0],qF[1],QW,QH,[[1,0],[0,1],[2,0],[0,2],[3.5,0],[0,3.5]]); }
  // light shafts: P.shafts (one or a list) + the lights with o.shafts, 2 sources at most
  const SHL=[...[].concat(P.shafts||[]),...LS.filter(l=>l.shafts>0).map(l=>({pos:l.p,k:l.shafts,col:mul(l.c,1/Math.max(...l.c,1e-6)),th:0.6}))].slice(0,2);
  const shafts=SHL.map(SH=>{ const sp=project(SH.pos); if(!(sp[2]>0)) return null; const progShaft=compile(gl,VS_FS,FS_SHAFT);
    const sT=[mkTex(gl.RGBA16F,BW,BH),mkTex(gl.RGBA16F,BW,BH)]; const sF=sT.map(mkFB);
    gl.viewport(0,0,BW,BH); gl.bindFramebuffer(gl.FRAMEBUFFER,sF[0]); gl.useProgram(progShaft); unit(progShaft,'uCol',0,srcTex);
    setU(gl,progShaft,'uL',[sp[0]/W,1-sp[1]/Hh]); setU(gl,progShaft,'uTh',SH.th===undefined?0.8:SH.th); setU(gl,progShaft,'uDecay',SH.decay||0.97); setU(gl,progShaft,'uDen',SH.len||0.85); quad();
    return {t:blur(sT[0],sT[1],sF[0],sF[1],BW,BH,[[1,0],[0,1]]),k:SH.k===undefined?0.6:SH.k,col:SH.col||[1,0.92,0.82]}; }).filter(Boolean);
  // lens flares: the sun (P.lens) and the lights with o.lens, 4 at most; heat haze regions (S.heat), 8 at most
  const FLS=[...(P.lens?[{p:add(cam.pos,mul(skySun,far*0.4)),k:P.lens,c:P.sunCol}]:[]),...LS.filter(l=>l.lens>0).map(l=>({p:l.p,k:l.lens,c:mul(l.c,1/Math.max(...l.c,1e-6))}))].slice(0,4);
  const fl=new Float32Array(16), flc=new Float32Array(12); let nfl=0;
  for(const f of FLS){ const c=M4.xp(VP,f.p); const w=VP[3]*f.p[0]+VP[7]*f.p[1]+VP[11]*f.p[2]+VP[15]; if(w<=0) continue;
    fl.set([c[0]/w*0.5+0.5,c[1]/w*0.5+0.5,c[2]/w*0.5+0.5,f.k],nfl*4); flc.set(f.c,nfl*3); nfl++; }
  const ht=new Float32Array(32); let nht=0;
  for(const h of S.heats){ if(nht>=8) break; const c=M4.xp(VP,h.p); const w=VP[3]*h.p[0]+VP[7]*h.p[1]+VP[11]*h.p[2]+VP[15]; if(w<=0) continue;
    const r=cam.ortho?h.r/cam.ortho*0.5:h.r/(w*Math.tan(cam.fov*Math.PI/360))*0.5; ht.set([c[0]/w*0.5+0.5,c[1]/w*0.5+0.5,r,h.k],nht*4); nht++; }
  // post (into a texture when post passes follow)
  const POSTS=(P.post||[]).map(x=>typeof x==='string'?{fx:x}:x).filter(x=>{ if(x&&(x.glsl||POST_FX[x.fx])) return true;
    console.warn(`post: unknown pass ${JSON.stringify(x&&x.fx)} skipped (${Object.keys(POST_FX).join(' ')}, or {glsl})`); return false; });
  const pT=POSTS.length?[mkTex(gl.RGBA8,W,Hh),mkTex(gl.RGBA8,W,Hh)]:null, pF=pT?pT.map(mkFB):null;
  gl.bindFramebuffer(gl.FRAMEBUFFER,pF?pF[0]:null); gl.viewport(0,0,W,Hh);
  gl.useProgram(progPost);
  [[srcTex,'uCol'],[depTex,'uDepth'],[bloomTex,'uBloomT'],[bloom2Tex,'uBloom2T'],[shafts[0]?shafts[0].t:blackTex,'uShaftT'],[shafts[1]?shafts[1].t:blackTex,'uShaftT2']].forEach(([t,u],i)=>unit(progPost,u,i,t));
  const fd=len(sub(cam.target,cam.pos)), D=P.dof||(ST.pixel||P.cam.ortho?{max:0,sky:0}:{focus:fd,range:Math.max(20,fd*1.5),max:4});
  const pp={uRes:[W,Hh],uNear:near,uFar:far,uFocus:D.focus||10,uRange:D.range||20,uMaxCoC:D.max===undefined?6:D.max,uNearSharp:D.nearSharp||1.6,uSkyCoC:D.sky===undefined?1.2:D.sky,
    uOrtho:cam.ortho?1:0,uPixel:G.pixel===undefined?ST.pixel:G.pixel,uPoster:G.poster===undefined?ST.poster:G.poster,uOutline:G.outline===undefined?ST.outline:G.outline,uOutTh:G.outlineTh||0.04,uOutCol:G.outlineCol||[0.06,0.06,0.08],uTint:G.tint||[1,1,1],uLift:G.lift||[0,0,0],uSat:G.sat||1,uCon:G.con||1,
    uVig:G.vig===undefined?(ST.pixel?0:REAL?0.32:0.35):G.vig,uExpo:G.expo||0.92,uFrost:G.frost||0,uHeat:G.heat||0,uBlurAll:G.blurAll||0,uBloom:G.bloom===undefined?(ST.pixel?0:REAL?0.7:0.8):G.bloom,uBloomWide:bloomWide,
    uShaftK:shafts[0]?shafts[0].k:0,uShaftCol:shafts[0]?shafts[0].col:[1,1,1],uShaftK2:shafts[1]?shafts[1].k:0,uShaftCol2:shafts[1]?shafts[1].col:[1,1,1],
    uCA:G.ca===undefined?(REAL?1.4:0):G.ca,uGrain:G.grain===undefined?0.02:G.grain,uTime:1.7+T,uNF:nfl,uNH:nht,uAlphaOut:P.alpha?1:0};
  for(const k in pp) setU(gl,progPost,k,pp[k]);
  setA(gl,progPost,'uFl',fl,4); setA(gl,progPost,'uFlC',flc,3); setA(gl,progPost,'uHt',ht,4);
  quad();
  POSTS.forEach((x,i)=>{ const def=x.glsl?{src:x.glsl}:POST_FX[x.fx]; const prog=compile(gl,VS_FS,POST_HEAD+def.src+POST_MAIN);
    gl.bindFramebuffer(gl.FRAMEBUFFER,i===POSTS.length-1?null:pF[(i+1)%2]); gl.useProgram(prog);
    [[pT[i%2],'uTex'],[depTex,'uDepth'],[bloomTex,'uBloomT']].forEach(([t,u],k)=>unit(prog,u,k,t));
    const Uv={uRes:[W,Hh],uTime:1.7+T,uNear:near,uFar:far,uOrtho:cam.ortho?1:0,uAlphaOut:P.alpha?1:0,uP:x.p||[0,0,0,0],uQ:x.q||[0,0,0,0],uR:x.r||[0,0,0,0],uS:[0,0,0,0],uT:[0,0,0,0],...(def.u?def.u(x):{}),...(x.u||{})};
    for(const k in Uv) setU(gl,prog,k,Uv[k]); quad(); });
  gl.finish();
  return {VP, project, P};
}

// styles: flat (matte low-poly), toon (flat colors + outlines), pixel (big pixels + fewer colors), real (PBR, patterns, SSAO, volumetrics)
function styleDefaults(st){ st=st||'flat';
  if(st==='toon') return {toon:1,outline:1.6,pixel:0,poster:0};
  if(st==='pixel') return {toon:1,outline:0,pixel:4,poster:12};
  if(st==='real') return {toon:0,outline:0,pixel:0,poster:0,real:1};
  return {toon:0,outline:0,pixel:0,poster:0}; }

function invert4(m){
  const inv=new Float32Array(16);
  inv[0]=m[5]*m[10]*m[15]-m[5]*m[11]*m[14]-m[9]*m[6]*m[15]+m[9]*m[7]*m[14]+m[13]*m[6]*m[11]-m[13]*m[7]*m[10];
  inv[4]=-m[4]*m[10]*m[15]+m[4]*m[11]*m[14]+m[8]*m[6]*m[15]-m[8]*m[7]*m[14]-m[12]*m[6]*m[11]+m[12]*m[7]*m[10];
  inv[8]=m[4]*m[9]*m[15]-m[4]*m[11]*m[13]-m[8]*m[5]*m[15]+m[8]*m[7]*m[13]+m[12]*m[5]*m[11]-m[12]*m[7]*m[9];
  inv[12]=-m[4]*m[9]*m[14]+m[4]*m[10]*m[13]+m[8]*m[5]*m[14]-m[8]*m[6]*m[13]-m[12]*m[5]*m[10]+m[12]*m[6]*m[9];
  inv[1]=-m[1]*m[10]*m[15]+m[1]*m[11]*m[14]+m[9]*m[2]*m[15]-m[9]*m[3]*m[14]-m[13]*m[2]*m[11]+m[13]*m[3]*m[10];
  inv[5]=m[0]*m[10]*m[15]-m[0]*m[11]*m[14]-m[8]*m[2]*m[15]+m[8]*m[3]*m[14]+m[12]*m[2]*m[11]-m[12]*m[3]*m[10];
  inv[9]=-m[0]*m[9]*m[15]+m[0]*m[11]*m[13]+m[8]*m[1]*m[15]-m[8]*m[3]*m[13]-m[12]*m[1]*m[11]+m[12]*m[3]*m[9];
  inv[13]=m[0]*m[9]*m[14]-m[0]*m[10]*m[13]-m[8]*m[1]*m[14]+m[8]*m[2]*m[13]+m[12]*m[1]*m[10]-m[12]*m[2]*m[9];
  inv[2]=m[1]*m[6]*m[15]-m[1]*m[7]*m[14]-m[5]*m[2]*m[15]+m[5]*m[3]*m[14]+m[13]*m[2]*m[7]-m[13]*m[3]*m[6];
  inv[6]=-m[0]*m[6]*m[15]+m[0]*m[7]*m[14]+m[4]*m[2]*m[15]-m[4]*m[3]*m[14]-m[12]*m[2]*m[7]+m[12]*m[3]*m[6];
  inv[10]=m[0]*m[5]*m[15]-m[0]*m[7]*m[13]-m[4]*m[1]*m[15]+m[4]*m[3]*m[13]+m[12]*m[1]*m[7]-m[12]*m[3]*m[5];
  inv[14]=-m[0]*m[5]*m[14]+m[0]*m[6]*m[13]+m[4]*m[1]*m[14]-m[4]*m[2]*m[13]-m[12]*m[1]*m[6]+m[12]*m[2]*m[5];
  inv[3]=-m[1]*m[6]*m[11]+m[1]*m[7]*m[10]+m[5]*m[2]*m[11]-m[5]*m[3]*m[10]-m[9]*m[2]*m[7]+m[9]*m[3]*m[6];
  inv[7]=m[0]*m[6]*m[11]-m[0]*m[7]*m[10]-m[4]*m[2]*m[11]+m[4]*m[3]*m[10]+m[8]*m[2]*m[7]-m[8]*m[3]*m[6];
  inv[11]=-m[0]*m[5]*m[11]+m[0]*m[7]*m[9]+m[4]*m[1]*m[11]-m[4]*m[3]*m[9]-m[8]*m[1]*m[7]+m[8]*m[3]*m[5];
  inv[15]=m[0]*m[5]*m[10]-m[0]*m[6]*m[9]-m[4]*m[1]*m[10]+m[4]*m[2]*m[9]+m[8]*m[1]*m[6]-m[8]*m[2]*m[5];
  let det=m[0]*inv[0]+m[1]*inv[4]+m[2]*inv[8]+m[3]*inv[12]; det=1/det; for(let i=0;i<16;i++) inv[i]*=det; return inv;
}

// camera: returns a "camera frame" matrix to place objects in first-person view
function camFrame(cam){
  const f=norm(sub(cam.target,cam.pos)); const r=norm(cross(f,cam.up||[0,1,0])); const u=cross(r,f);
  // x=right, y=up, z=back (-f)
  return M4.basis(r,u,mul(f,-1),cam.pos);
}
// camera frame point -> world
function camToWorld(cam,p){ return M4.xp(camFrame(cam),p); }

function makeCanvas(w,h,draw){ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h); return c; }
