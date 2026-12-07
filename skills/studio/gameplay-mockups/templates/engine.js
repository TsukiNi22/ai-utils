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
//   L: tiny greeble lights on/off (on by default with p:'greeble')}  - r, m, p, g, s, L are used by the 'real' style only
const PATS={none:0,panels:1,greeble:2,grate:3,fabric:4,suit:4,rust:5,skin:6,rock:7,hex:8,stripes:9,hair:10};
function hex(h){ h=h.replace('#',''); return [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255]; }
function MAT(x){
  if(typeof x==='string') return {c:hex(x),e:0,a:1,j:0,r:0.65,m:0,p:0,g:0,s:1,L:0};
  if(Array.isArray(x)) return {c:x,e:0,a:1,j:0,r:0.65,m:0,p:0,g:0,s:1,L:0};
  const c = typeof x.c==='string'?hex(x.c):x.c;
  const p = typeof x.p==='string'?(PATS[x.p]||0):(x.p||0);
  return {c, e:x.e||0, a:(x.a===undefined?1:x.a), j:x.j||0, r:(x.r===undefined?0.65:x.r), m:x.m||0, p, g:x.g||0, s:x.s||1,
    L:(x.L===undefined?(p===2?1:0):(x.L?1:0))};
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

// ---------- geometry batch (indexed, 16 floats per vertex) ----------
// vertex: pos3 nrm3 col3 emissive alpha uv2 rough metal pattern
const VF=16;
class Batch{
  constructor(mode,opts){ this.mode=mode; this.opts=opts; this.v=new Float32Array(VF*4096); this.nv=0; this.i=new Uint32Array(4096*3); this.ni=0; }
  get data(){ return {length:this.ni*11}; } // old API: data.length/33 = triangles
  vert(p,n,c,e,a,u,v,r,m,pt){
    if((this.nv+1)*VF>this.v.length){ const nb=new Float32Array(this.v.length*2); nb.set(this.v); this.v=nb; }
    const o=this.nv*VF, V=this.v; V[o]=p[0];V[o+1]=p[1];V[o+2]=p[2];V[o+3]=n[0];V[o+4]=n[1];V[o+5]=n[2];V[o+6]=c[0];V[o+7]=c[1];V[o+8]=c[2];
    V[o+9]=e;V[o+10]=a;V[o+11]=u;V[o+12]=v;V[o+13]=r;V[o+14]=m;V[o+15]=pt; return this.nv++;
  }
  tri(a,b,c){ if(this.ni+3>this.i.length){ const nb=new Uint32Array(this.i.length*2); nb.set(this.i); this.i=nb; } this.i[this.ni++]=a; this.i[this.ni++]=b; this.i[this.ni++]=c; }
}

// planar uv of a point from the dominant axis of a normal
function planarUV(p,n){ const ax=Math.abs(n[0]),ay=Math.abs(n[1]),az=Math.abs(n[2]);
  if(ax>=ay&&ax>=az) return [p[2]*Math.sign(n[0]||1),p[1]]; if(ay>=az) return [p[0],p[2]*Math.sign(n[1]||1)]; return [-p[0]*Math.sign(n[2]||1),p[1]]; }

// ---------- scene builder ----------
class Builder{
  constructor(){ this.batches={}; this.order=[]; this.stack=[M4.I()]; this.decals=[]; this.lights=[]; this.use('main'); }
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
    const i0=B.nv; [a,b,c].forEach((p,i)=>B.vert(p,n,col,m.e||0,al?al[i]:(m.a===undefined?1:m.a),uvs[i][0],uvs[i][1],r,mt,pt));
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
    const base=B.nv;
    for(let k=0;k<NU*NV;k++){ const n=flip?mul(N[k],-1):N[k]; B.vert(W[k],n,col,m.e||0,al,U[k],V[k],m.r===undefined?0.65:m.r,m.m||0,pt); }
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
  light(pos,col,power=1,range=10,o={}){ const p=this.wp(pos); const c=linCol(col).map(v=>v*power);
    this.lights.push({p,c,r:range,vol:o.vol||0,power}); if(o.flare&&o.eye){ const prev=this.cur; this.use('fx','add',{noShadow:1}); this.flare(pos,o.flare,col,o.eye); this.cur=prev; }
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
function terrain(S,w,d,n,hFn,cFn){
  const P=(i,k)=>{ const x=-w/2+w*i/n, z=-d/2+d*k/n; return [x,hFn(x,z),z]; };
  for(let i=0;i<n;i++)for(let k=0;k<n;k++){ const a=P(i,k),b=P(i+1,k),c=P(i+1,k+1),e=P(i,k+1);
    for(const t of ((i+k)%2?[[a,b,c],[a,c,e]]:[[a,b,e],[b,c,e]])){ const ce=mul(add(add(t[0],t[1]),t[2]),1/3);
      const nn=norm(cross(sub(t[1],t[0]),sub(t[2],t[0]))); const sl=1-Math.abs(nn[1]); let c=cFn(ce[0],ce[1],ce[2],sl); if(typeof c==='string') c=hex(c);
      S.tri(t[0],t[1],t[2],{c,j:0.03}); } }
}
// simple noise for terrains: relief(x,z,scale,amplitude)
function relief(x,z,sc=0.05,amp=3){ return (fbm(x*sc+50,0.5,z*sc+50,4)-0.5)*2*amp; }

// =====================================================================
//  Rendering
// =====================================================================
const NL=16; // point lights shaded per scene (the strongest ones)
const VS_MAIN=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec3 aCol; layout(location=3) in vec2 aEA;
layout(location=4) in vec2 aUV; layout(location=5) in vec3 aRMP;
uniform mat4 uVP; out vec3 vPos; out vec3 vNrm; out vec3 vCol; out vec2 vEA; out vec2 vUV; out vec3 vRMP;
void main(){ vPos=aPos; vNrm=aNrm; vCol=pow(aCol,vec3(2.2)); vEA=aEA; vUV=aUV; vRMP=aRMP; gl_Position=uVP*vec4(aPos,1.); }`;
const FS_MAIN=`#version 300 es
precision highp float;
in vec3 vPos; in vec3 vNrm; in vec3 vCol; in vec2 vEA; in vec2 vUV; in vec3 vRMP; out vec4 o;
uniform vec3 uSun, uSunCol, uSky, uGnd, uCam, uFogCol, uAtmo, uEarthC; uniform float uFog, uEarth, uR, uShadowOn, uEmisK, uToon, uRim;
uniform float uReal, uOpaque, uSoft, uBump, uGLK, uGLD; uniform vec3 uGL1, uGL2;
uniform vec4 uLP[${NL}]; uniform vec3 uLC[${NL}]; uniform float uNL;
uniform mat4 uLVP; uniform highp sampler2DShadow uShadow;
float shadow(vec3 p, vec3 n){
  vec3 nl = dot(n,uSun)>0.? n : -n;
  vec4 ls = uLVP*vec4(p + nl*0.04, 1.); vec3 q = ls.xyz/ls.w*0.5+0.5;
  if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.;
  float s=0.; vec2 ts=1./vec2(textureSize(uShadow,0));
  for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++) s+=texture(uShadow, vec3(q.xy+vec2(i,j)*ts*1.2, q.z-0.0006));
  return s/25.;
}
float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec3 fin(vec3 c){ return (any(isnan(c))||any(isinf(c)))?vec3(0.):clamp(c,0.,6e4); } // one NaN pixel would spread through the DOF and the bloom
const vec2 PD[16]=vec2[](vec2(-.94,-.4),vec2(.95,-.77),vec2(-.09,-.93),vec2(.34,.29),vec2(-.92,.46),vec2(-.82,-.14),vec2(-.38,.28),vec2(-.19,.96),
  vec2(.44,-.18),vec2(.54,.85),vec2(-.24,-.33),vec2(.8,.37),vec2(.28,-.62),vec2(-.6,-.78),vec2(.07,.63),vec2(-.62,.8));
float shadowSoft(vec3 p, vec3 n){
  vec3 nl = dot(n,uSun)>0.? n : -n;
  vec4 ls = uLVP*vec4(p + nl*0.04, 1.); vec3 q = ls.xyz/ls.w*0.5+0.5;
  if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.;
  vec2 ts=uSoft/vec2(textureSize(uShadow,0)); float a=h12(gl_FragCoord.xy)*6.2832; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
  float s=0.; for(int i=0;i<16;i++) s+=texture(uShadow, vec3(q.xy+R*PD[i]*ts, q.z-0.0006));
  return s/16.;
}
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
vec3 brdf(vec3 n, vec3 v, vec3 l, vec3 dc, vec3 f0, float a, float wrap){
  float nl0=dot(n,l); float nlw=clamp((nl0+wrap)/(1.+wrap),0.,1.); float nl=max(nl0,0.);
  vec3 h=normalize(l+v); float nh=max(dot(n,h),0.), vh=max(dot(v,h),0.), nv=max(dot(n,v),1e-3);
  float a2=a*a; float d=nh*nh*(a2-1.)+1.; float D=a2/(3.14159*d*d);
  float k=a*.5; float V=.25/((nv*(1.-k)+k)*(nl*(1.-k)+k)+1e-4);
  vec3 F=f0+(1.-f0)*pow(1.-vh,5.);
  return dc*nlw*(1.-F)+min(D*V,40.)*F*nl*3.14159;
}
void main(){
  vec3 n=normalize(vNrm); if(!gl_FrontFacing) n=-n;
  vec3 v=normalize(uCam-vPos);
  vec3 base=vCol;
  if(uReal<0.5 || uEarth>0.5){
    float ndl=dot(n,uSun);
    float sh = (uShadowOn>0.5 && uEarth<0.5) ? shadow(vPos,n) : 1.;
    float diff=max(ndl,0.)*sh;
    if(uToon>0.5){ float t=ndl*sh; diff=0.45*smoothstep(0.0,0.06,t)+0.55*smoothstep(0.42,0.48,t); }
    vec3 up = uEarth>0.5 ? normalize(vPos-uEarthC) : vec3(0,1,0);
    float hemi = dot(n,up)*0.5+0.5;
    vec3 amb = mix(uGnd,uSky,hemi);
    float rim = pow(1.-max(dot(n,v),0.),4.);
    vec3 col = base*(amb + uSunCol*diff) + rim*uSky*uRim*base;
    for(int i=0;i<${NL};i++){ if(float(i)>=uNL) break; vec3 ld=uLP[i].xyz-vPos; float d=length(ld); ld/=d;
      float fall=clamp(1.-pow(d/uLP[i].w,4.),0.,1.); fall=fall*fall/(1.+d*d); col+=base*uLC[i]*max(dot(n,ld),0.)*fall; }
    if(uEarth>0.5){
      float fr = pow(1.-max(dot(up,v),0.),2.5);
      float lit = clamp(dot(up,uSun)*2.+0.3,0.,1.);
      col = mix(col, uAtmo*(0.25+0.6*lit), clamp(fr*0.6,0.,1.));
    }
    col = mix(col, base*uEmisK, vEA.x);
    float d=length(uCam-vPos); float f=(1.-exp(-d*uFog))*(1.-vEA.x*0.7)*(uEarth>0.5?0.35:1.);
    col=mix(col,uFogCol,f);
    o=vec4(fin(col), uOpaque>0.5&&uReal>0.5 ? 0. : vEA.y);
    return;
  }
  // ----- real: PBR + procedural surface -----
  float rough=vRMP.x, metal=vRMP.y; vec3 emis=vec3(0.); float wrap=0.;
  if(vRMP.z>0.){ Pt p=pattern(vRMP.z,vUV,base,rough); base=p.alb; rough=p.rough; metal=clamp(metal+p.metal,0.,1.); emis=p.emis;
    if(int(floor(vRMP.z+1e-3))==6) wrap=.35;
    float tw=length(dFdx(vPos))/max(length(dFdx(vUV)),1e-6); n=bump(vPos,n,p.h*tw*uBump*.06); }
  float a=max(rough*rough,.01); vec3 f0=mix(vec3(.04),base,metal); vec3 dc=base*(1.-metal);
  float sh=uShadowOn>0.5?shadowSoft(vPos,n):1.;
  vec3 Lo=brdf(n,v,uSun,dc,f0,a,wrap)*uSunCol*sh;
  if(wrap>0.){ float nl=dot(n,uSun); Lo+=dc*uSunCol*vec3(1.,.32,.18)*.3*clamp(1.-abs(nl-.1)*1.6,0.,1.)*mix(.35,1.,sh); } // subsurface: red light bleeding past the terminator
  for(int i=0;i<${NL};i++){ if(float(i)>=uNL) break; vec3 ld=uLP[i].xyz-vPos; float d=length(ld); ld/=d;
    float fall=clamp(1.-pow(d/uLP[i].w,4.),0.,1.); fall=fall*fall/(1.+d*d); Lo+=brdf(n,v,ld,dc,f0,a,wrap)*uLC[i]*fall; }
  float hemi=dot(n,vec3(0,1,0))*.5+.5; vec3 amb=mix(uGnd,uSky,hemi);
  vec3 rf=reflect(-v,n); vec3 env=mix(uGnd,uSky,clamp(rf.y*.5+.5,0.,1.))*(1.3-rough*.6);
  float nv=max(dot(n,v),1e-3); vec3 F=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.);
  vec3 ambC=dc*amb+env*F;
  vec3 col=Lo+ambC+pow(1.-nv,4.)*uSky*uRim*base;
  col=mix(col,base*uEmisK,vEA.x)+emis*uEmisK;
  float d=length(uCam-vPos); float f=(1.-exp(-d*uFog))*(1.-vEA.x*0.7);
  col=mix(col,uFogCol,f);
  // alpha of an opaque surface = how much of it is ambient light (the SSAO darkens that part only)
  float aoW=clamp(dot(ambC,vec3(.3,.6,.1))/max(dot(col,vec3(.3,.6,.1)),1e-4)*1.3+.2,0.,1.)*(1.-vEA.x)*(1.-f);
  o=vec4(fin(col), uOpaque>0.5 ? aoW : clamp(vEA.y,0.,1.));
}`;
const VS_SH=`#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP; void main(){ gl_Position=uVP*vec4(aPos,1.); }`;
const FS_SH=`#version 300 es
precision highp float; out vec4 o; void main(){ o=vec4(1.); }`;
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
void main(){
  vec4 p0=uInvVP*vec4(vUV*2.-1.,-1.,1.), p1=uInvVP*vec4(vUV*2.-1.,1.,1.); vec3 d=normalize(p1.xyz/p1.w-p0.xyz/p0.w);
  float sd=max(dot(d,uSun),0.);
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
uniform sampler2D uCol, uDepth, uBloomT, uBloom2T, uShaftT; uniform vec2 uRes; uniform float uNear,uFar,uFocus,uRange,uMaxCoC,uNearSharp,uSkyCoC;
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
  o=vec4(clamp(col,0.,1.),1.);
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
// screen-space ambient occlusion (half resolution)
const FS_AO=`#version 300 es
precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uDepth; uniform mat4 uInvP, uP; uniform float uR, uRK, uPow; uniform vec2 uPx;
float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec3 vp(vec2 uv){ float z=texture(uDepth,uv).r; vec4 p=uInvP*vec4(uv*2.-1.,z*2.-1.,1.); return p.xyz/p.w; }
void main(){
  float z=texture(uDepth,vUV).r; if(z>=.99999){ o=vec4(1.); return; }
  vec3 p=vp(vUV);
  vec3 r1=vp(vUV+vec2(uPx.x,0.))-p, l1=p-vp(vUV-vec2(uPx.x,0.)), u1=vp(vUV+vec2(0.,uPx.y))-p, d1=p-vp(vUV-vec2(0.,uPx.y));
  vec3 dx=abs(r1.z)<abs(l1.z)?r1:l1, dy=abs(u1.z)<abs(d1.z)?u1:d1;
  vec3 n=normalize(cross(dx,dy)); if(dot(n,-p)<0.) n=-n;
  float R=uR+(-p.z)*uRK; float a0=h12(gl_FragCoord.xy)*6.2832;
  vec3 t=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))); vec3 b=cross(n,t);
  float occ=0.;
  for(int i=0;i<12;i++){ float fi=(float(i)+.5)/12.; float an=a0+float(i)*2.39996; float st=sqrt(fi), ct=sqrt(1.-fi);
    vec3 dir=t*cos(an)*st+b*sin(an)*st+n*ct; float sc=mix(.15,1.,fi*fi);
    vec3 sp=p+dir*R*sc; vec4 q=uP*vec4(sp,1.); vec2 su=q.xy/q.w*.5+.5;
    if(su.x<0.||su.x>1.||su.y<0.||su.y>1.) continue;
    float sz=vp(su).z; float rc=smoothstep(0.,1.,R/max(abs(p.z-sz),1e-4));
    occ+=(sz>=sp.z+R*.03?1.:0.)*rc; }
  o=vec4(vec3(pow(clamp(1.-occ/12.,0.,1.),uPow)),1.);
}`;
// composition: SSAO + volumetric in-scatter of the point lights (analytic, through the depth)
const FS_COMP=`#version 300 es
precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uCol, uAO, uDepth; uniform float uAOk, uAOon, uNV, uSkyT; uniform mat4 uInvVP;
uniform vec4 uVLP[8]; uniform vec3 uVLC[8];
void main(){ vec4 c=texture(uCol,vUV); vec3 col=c.rgb;
  if(uAOon>.5){ float ao=texture(uAO,vUV).r; col*=mix(1.,ao,clamp(c.a,0.,1.)*uAOk); }
  if(uNV>0.){ float z=texture(uDepth,vUV).r; vec4 w0=uInvVP*vec4(vUV*2.-1.,-1.,1.); w0/=w0.w; vec4 w1=uInvVP*vec4(vUV*2.-1.,z*2.-1.,1.); w1/=w1.w;
    vec3 ro=w0.xyz, rd=normalize(w1.xyz-ro); float T=z>=.99999?uSkyT:length(w1.xyz-ro);
    for(int i=0;i<8;i++){ if(float(i)>=uNV) break; vec3 L=uVLP[i].xyz; float t0=dot(L-ro,rd); float hh=max(length(ro+rd*t0-L),uVLP[i].w);
      col+=uVLC[i]*(atan((T-t0)/hh)-atan(-t0/hh))/hh; } }
  if(!(col.r<1e4&&col.g<1e4&&col.b<1e4&&col.r>-1.&&col.g>-1.&&col.b>-1.)) col=vec3(0.); o=vec4(col,1.); }`;
// light shafts: radial blur of the bright parts towards the light on screen
const FS_SHAFT=`#version 300 es
precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uCol; uniform vec2 uL; uniform float uTh, uDecay, uDen;
void main(){ vec2 d=(uL-vUV)*uDen/48.; vec2 p=vUV; float il=1.; vec3 acc=vec3(0.);
  for(int i=0;i<48;i++){ p+=d; vec3 c=texture(uCol,p).rgb; if(!(c.r<6e4&&c.g<6e4&&c.b<6e4&&c.r>-1.&&c.g>-1.&&c.b>-1.)) c=vec3(0.); float l=max(c.r,max(c.g,c.b)); acc+=c*(max(l-uTh,0.)/max(l,1e-4))*il; il*=uDecay; }
  o=vec4(acc/48.,1.); }`;
// ---------- post passes (P.post): presets and custom GLSL, chained on the final image (sRGB 0..1) ----------
// a pass is the code of `vec3 fx(vec2 uv)`; uniforms given to every pass: uTex (image so far), uDepth (raw depth), uBloomT (HDR bloom),
// uRes (pixels), uTime, uNear, uFar, uOrtho, uP uQ uR uS uT (vec4 params); helpers: tex(uv), depth(uv) (linear, sky = 1e6), luma, hash, noise, fbm
const POST_HEAD=`#version 300 es
precision highp float; in vec2 vUV; out vec4 o;
uniform sampler2D uTex, uDepth, uBloomT; uniform vec2 uRes; uniform float uTime, uNear, uFar, uOrtho; uniform vec4 uP, uQ, uR, uS, uT;
vec3 tex(vec2 uv){ return texture(uTex,uv).rgb; }
float depth(vec2 uv){ float z=texture(uDepth,uv).r; if(z>=.99999) return 1e6; if(uOrtho>.5) return uNear+z*(uFar-uNear); z=z*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
float luma(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
float hash(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+17.1; a*=.5; } return s/.96875; }
`;
const POST_MAIN=`
void main(){ vec3 c=fx(vUV); if(any(isnan(c))||any(isinf(c))) c=vec3(0.); o=vec4(clamp(c,0.,1.),1.); }`;
const GRADE_LOOKS={ // P.post [{fx:'grade', look}] (any field below can be given too)
  tealOrange:{shadows:[0.2,0.55,0.62],shadowsK:0.28,highs:[0.85,0.58,0.32],highsK:0.22,sat:1.1,con:1.05},
  bleach:{sat:0.55,con:1.25}, noir:{sat:0,con:1.35,gamma:[0.9,0.9,0.9]}, sepia:{sat:0,shadows:[0.45,0.32,0.2],shadowsK:0.35,highs:[0.9,0.78,0.58],highsK:0.3},
  warm:{temp:0.6}, cool:{temp:-0.6}, faded:{lift:[0.08,0.08,0.1],con:0.9,sat:0.8},
  vintage:{lift:[0.05,0.04,0],highs:[0.92,0.8,0.6],highsK:0.2,sat:0.8,con:0.95}, night:{gain:[0.6,0.75,1.1],sat:0.7,lift:[0,0.01,0.03]}
};
const POST_FX={
  // zoom blur from a center: c [x,y] (0..1), k length
  radialBlur:{u:o=>({uP:[...(o.c||[0.5,0.5]),o.k??0.12,0]}), src:`vec3 fx(vec2 uv){ vec2 d=(uv-uP.xy)*uP.z/24.; vec3 s=vec3(0.); for(int i=0;i<24;i++) s+=tex(uv-d*float(i)); return s/24.; }`},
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
  // P: render parameters (defaults below)
  P=Object.assign({sun:[-0.4,0.7,0.5],sunCol:[1.2,1.15,1.05],sky:[0.2,0.24,0.3],gnd:[0.12,0.14,0.16],atmo:[0.38,0.62,1],fogCol:[0,0,0],fog:0},P);
  const ST=styleDefaults(P.style), REAL=!!ST.real, G=P.grade||{};
  const W=canvas.width, Hh=canvas.height;
  const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true});
  gl.getExtension('EXT_color_buffer_float');
  const progSh=compile(gl,VS_SH,FS_SH), progMain=compile(gl,VS_MAIN,FS_MAIN), progSky=compile(gl,VS_FS,FS_SKY), progPost=compile(gl,VS_FS,FS_POST), progDec=compile(gl,VS_DEC,FS_DEC), progBright=compile(gl,VS_FS,FS_BRIGHT), progBlur=compile(gl,VS_FS,FS_BLUR);
  // buffers (indexed)
  const bufs={};
  for(const name of S.order){ const b=S.batches[name]; if(!b.ni) continue;
    const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const vb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vb);
    gl.bufferData(gl.ARRAY_BUFFER,b.v.subarray(0,b.nv*VF),gl.STATIC_DRAW); const st=VF*4;
    [[0,3,0],[1,3,12],[2,3,24],[3,2,36],[4,2,44],[5,3,52]].forEach(([loc,n,off])=>{ gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,n,gl.FLOAT,false,st,off); });
    const ib=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,b.i.subarray(0,b.ni),gl.STATIC_DRAW);
    bufs[name]={vao,count:b.ni,mode:b.mode,opts:b.opts}; }
  gl.bindVertexArray(null);
  const draw=b=>{ gl.bindVertexArray(b.vao); gl.drawElements(gl.TRIANGLES,b.count,gl.UNSIGNED_INT,0); };
  const fsq=gl.createVertexArray(); gl.bindVertexArray(fsq); const fb_=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,fb_);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const quad=()=>{ gl.bindVertexArray(fsq); gl.drawArrays(gl.TRIANGLES,0,6); };

  // camera
  const cam=P.cam; if(!cam||!cam.pos||!cam.target) throw new Error('render: P.cam needs pos and target');
  if(![...cam.pos,...cam.target].every(Number.isFinite)||len(sub(cam.pos,cam.target))<1e-9) throw new Error('render: the camera pos and target must be two different finite points');
  if(len(cross(norm(sub(cam.target,cam.pos)),cam.up||[0,1,0]))<1e-6){ console.warn('render: camera looking along its up vector, up set to [0,0,-1]'); cam.up=[0,0,-1]; }
  if(!(P.sun.every(Number.isFinite)&&len(P.sun)>1e-9)){ console.warn('render: P.sun is not a direction, the default sun is used'); P.sun=[-0.4,0.7,0.5]; }
  const near=cam.near||(cam.ortho?0.1:0.05), far=cam.far||(cam.ortho?2000:9000);
  const proj=cam.ortho? M4.ortho(-cam.ortho*W/Hh,cam.ortho*W/Hh,-cam.ortho,cam.ortho,near,far) : M4.persp(cam.fov*Math.PI/180,W/Hh,near,far);
  const view=M4.lookAt(cam.pos,cam.target,cam.up||[0,1,0]); const VP=M4.mul(proj,view);
  const invVP=invert4(VP);
  const project=(p)=>{ const c=M4.xp(VP,p); const w=VP[3]*p[0]+VP[7]*p[1]+VP[11]*p[2]+VP[15]; return [(c[0]/w*0.5+0.5)*W,(1-(c[1]/w*0.5+0.5))*Hh,w]; };
  // shadow
  const sun=norm(P.sun); const SB=P.shadow||{c:[0,0,0],r:40};
  const lview=M4.lookAt(add(SB.c,mul(sun,SB.r*3)),SB.c,Math.abs(sun[1])>0.95?[1,0,0]:[0,1,0]);
  const lproj=M4.ortho(-SB.r,SB.r,-SB.r,SB.r,0.1,SB.r*6); const LVP=M4.mul(lproj,lview);
  const SMS=4096; const smTex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,smTex);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SMS,SMS);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const smFB=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,smFB); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,smTex,0);
  gl.viewport(0,0,SMS,SMS); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
  gl.bindTexture(gl.TEXTURE_2D,null); gl.useProgram(progSh); setU(gl,progSh,'uVP',LVP);
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5,3.0);
  for(const name in bufs){ const b=bufs[name]; if(b.mode!=='opaque'||b.opts.noShadow) continue; draw(b); }
  gl.disable(gl.POLYGON_OFFSET_FILL);

  // main MSAA pass
  const SAMPLES=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
  const msFB=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,msFB);
  const rbC=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,rbC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,SAMPLES,gl.RGBA16F,W,Hh);
  const rbD=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,rbD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,SAMPLES,gl.DEPTH_COMPONENT32F,W,Hh);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,rbC); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rbD);
  gl.viewport(0,0,W,Hh); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const E=P.earth||{R:0,alt:0}; const EC=E.R?[0,-(E.R+E.alt),0]:[0,-1e7,0]; const BG=P.bg||{mode:'space'};
  // sky
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.useProgram(progSky);
  const GX=P.galaxy||null;
  setU(gl,progSky,'uInvVP',invVP); setU(gl,progSky,'uCam',cam.pos); setU(gl,progSky,'uEarthC',EC); setU(gl,progSky,'uR',E.R);
  setU(gl,progSky,'uH',P.atmoH||14); setU(gl,progSky,'uAtmo',P.atmo); setU(gl,progSky,'uSpace',P.space||[0.01,0.012,0.03]); setU(gl,progSky,'uSun',sun); setU(gl,progSky,'uStars',P.stars===undefined?(BG.mode==='space'?1:0):P.stars); setU(gl,progSky,'uMode',BG.mode==='sky'?1:BG.mode==='solid'?2:0);
  setU(gl,progSky,'uZen',BG.zenith||[0.18,0.42,0.85]); setU(gl,progSky,'uHor',BG.horizon||[0.75,0.85,0.95]); setU(gl,progSky,'uBelow',BG.below||[0.45,0.5,0.55]); setU(gl,progSky,'uSunSize',BG.sunSize===undefined?1:BG.sunSize); if(BG.mode==='solid') setU(gl,progSky,'uSpace',BG.color||[0.05,0.05,0.06]);
  setU(gl,progSky,'uSunDisc',P.sunDisc===undefined?1:P.sunDisc);
  setU(gl,progSky,'uGalK',GX?(GX.k===undefined?1:GX.k):0); setU(gl,progSky,'uGalN',norm(GX&&GX.n||[0.25,1,0.15])); setU(gl,progSky,'uGalCore',norm(GX&&GX.core||[1,0.1,0.2]));
  setU(gl,progSky,'uGalW',GX&&GX.w||0.16); setU(gl,progSky,'uGalCol',GX&&GX.col||[0.42,0.34,0.26]); setU(gl,progSky,'uGalDust',GX&&GX.dust||[0.2,0.1,0.06]); setU(gl,progSky,'uGalaxies',GX?(GX.galaxies===undefined?1:GX.galaxies):0);
  quad();
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  // depth prepass (real): the costly surface shader then runs once per pixel
  if(REAL){ gl.colorMask(false,false,false,false); gl.useProgram(progSh); setU(gl,progSh,'uVP',VP);
    for(const name in bufs){ const b=bufs[name]; if(b.mode==='opaque') draw(b); }
    gl.colorMask(true,true,true,true); gl.depthFunc(gl.LEQUAL); }
  // lights: the strongest ones
  const okL=l=>[...l.p,...l.c,l.r].every(Number.isFinite); if(S.lights.some(l=>!okL(l))) console.warn('render: lights with a NaN position / color / radius skipped');
  const LS=S.lights.filter(okL).sort((a,b)=>b.power-a.power); const Ls=LS.slice(0,NL);
  const lp=new Float32Array(NL*4), lc=new Float32Array(NL*3); Ls.forEach((l,i)=>{ lp.set([...l.p,l.r],i*4); lc.set(l.c,i*3); });
  // objects
  gl.useProgram(progMain);
  const common=(p)=>{ setU(gl,p,'uVP',VP); setU(gl,p,'uSun',sun); setU(gl,p,'uSunCol',P.sunCol); setU(gl,p,'uSky',P.sky); setU(gl,p,'uGnd',P.gnd);
    setU(gl,p,'uCam',cam.pos); setU(gl,p,'uFogCol',P.fogCol||[0,0,0]); setU(gl,p,'uFog',P.fog||0); setU(gl,p,'uLVP',LVP); };
  common(progMain); setU(gl,progMain,'uAtmo',P.atmo); setU(gl,progMain,'uEarthC',EC); setU(gl,progMain,'uR',E.R); setU(gl,progMain,'uEmisK',P.emisK||2.5); setU(gl,progMain,'uToon',ST.toon);
  setU(gl,progMain,'uRim',P.rim!==undefined?P.rim:ST.toon?0.0:REAL?0.12:0.25);
  setU(gl,progMain,'uReal',REAL?1:0); setU(gl,progMain,'uSoft',P.shadowSoft||2.2); setU(gl,progMain,'uBump',P.bump===undefined?1:P.bump);
  const GR=P.greeble||{}; setU(gl,progMain,'uGLK',GR.k===undefined?1.2:GR.k); setU(gl,progMain,'uGLD',GR.density===undefined?1:GR.density);
  setU(gl,progMain,'uGL1',linCol(GR.c1||'#ffb25a')); setU(gl,progMain,'uGL2',linCol(GR.c2||'#bfe6ff'));
  setU(gl,progMain,'uNL',Ls.length); setA(gl,progMain,'uLP',lp,4); setA(gl,progMain,'uLC',lc,3);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,smTex); gl.uniform1i(progMain.U.uShadow,0);
  const drawB=(b,opaque)=>{ setU(gl,progMain,'uEarth',b.opts.earth?1:0); setU(gl,progMain,'uShadowOn',b.opts.noShadow?0:1); setU(gl,progMain,'uOpaque',opaque?1:0); draw(b); };
  for(const name in bufs){ const b=bufs[name]; if(b.mode==='opaque') drawB(b,true); }
  gl.depthFunc(gl.LESS);
  // decals
  if(S.decals.length){ gl.useProgram(progDec); common(progDec); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,smTex); gl.uniform1i(progDec.U.uShadow,0);
    const dvao=gl.createVertexArray(); gl.bindVertexArray(dvao); const dvb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,dvb);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);
    gl.enable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1,-4);
    for(const d of S.decals){
      const t=gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,d.canvas); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.uniform1i(progDec.U.uTex,1);
      const c=d.c; const n=norm(cross(sub(c[1],c[0]),sub(c[2],c[0])));
      setU(gl,progDec,'uN',n); setU(gl,progDec,'uE',d.e); setU(gl,progDec,'uA',d.a);
      if(d.add) gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ZERO,gl.ONE); else gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
      const arr=[...c[0],0,0,...c[1],1,0,...c[2],1,1,...c[0],0,0,...c[2],1,1,...c[3],0,1];
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES,0,6); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.useProgram(progMain); gl.activeTexture(gl.TEXTURE0); }
  // transparent objects (the alpha channel of the target keeps the SSAO weight)
  gl.enable(gl.BLEND); gl.depthMask(false);
  for(const name in bufs){ const b=bufs[name]; if(b.mode==='alpha'){ gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); drawB(b,false);} }
  for(const name in bufs){ const b=bufs[name]; if(b.mode==='add'){ gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ZERO,gl.ONE); drawB(b,false);} }
  gl.depthMask(true); gl.disable(gl.BLEND);

  // MSAA resolve
  const mkTex=(fmt,w,h)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,fmt,w,h);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;};
  const mkFB=t=>{ const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); return f; };
  const colTex=mkTex(gl.RGBA16F,W,Hh), depTex=mkTex(gl.DEPTH_COMPONENT32F,W,Hh);
  gl.bindTexture(gl.TEXTURE_2D,depTex); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  const rFB=gl.createFramebuffer(); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,rFB);
  gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,colTex,0); gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depTex,0);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,msFB);
  gl.blitFramebuffer(0,0,W,Hh,0,0,W,Hh,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  gl.blitFramebuffer(0,0,W,Hh,0,0,W,Hh,gl.DEPTH_BUFFER_BIT,gl.NEAREST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
  gl.disable(gl.DEPTH_TEST);
  const blackTex=mkTex(gl.RGBA8,1,1);
  const blur=(tex,tmp,fbA,fbB,w,h,steps)=>{ gl.useProgram(progBlur); gl.viewport(0,0,w,h); let src=0; const T=[tex,tmp], F=[fbA,fbB];
    for(const [dx,dy] of steps){ gl.bindFramebuffer(gl.FRAMEBUFFER,F[1-src]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,T[src]); gl.uniform1i(progBlur.U.uTex,0);
      setU(gl,progBlur,'uDir',[dx/w,dy/h]); quad(); src=1-src; } return T[src]; };

  // SSAO + volumetric in-scatter (composition)
  let srcTex=colTex;
  const AO=P.ao===false?null:(P.ao||(REAL?{}:null)); const VL=LS.filter(l=>l.vol>0).slice(0,8);
  if(AO||VL.length){
    let aoTex=blackTex;
    if(AO){ const progAO=compile(gl,VS_FS,FS_AO); const AW=Math.max(1,W>>1), AH=Math.max(1,Hh>>1);
      const a0=mkTex(gl.RGBA16F,AW,AH), a1=mkTex(gl.RGBA16F,AW,AH), f0=mkFB(a0), f1=mkFB(a1);
      gl.bindFramebuffer(gl.FRAMEBUFFER,f0); gl.viewport(0,0,AW,AH); gl.useProgram(progAO);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,depTex); gl.uniform1i(progAO.U.uDepth,0);
      setU(gl,progAO,'uInvP',invert4(proj)); setU(gl,progAO,'uP',proj); setU(gl,progAO,'uR',AO.r||0.35); setU(gl,progAO,'uRK',AO.rk===undefined?0.012:AO.rk);
      setU(gl,progAO,'uPow',AO.pow||1.4); setU(gl,progAO,'uPx',[2/W,2/Hh]); quad();
      aoTex=blur(a0,a1,f0,f1,AW,AH,[[1,0],[0,1],[1.8,0],[0,1.8]]); }
    const progComp=compile(gl,VS_FS,FS_COMP); const comTex=mkTex(gl.RGBA16F,W,Hh), cF=mkFB(comTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER,cF); gl.viewport(0,0,W,Hh); gl.useProgram(progComp);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,colTex); gl.uniform1i(progComp.U.uCol,0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,aoTex); gl.uniform1i(progComp.U.uAO,1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,depTex); gl.uniform1i(progComp.U.uDepth,2);
    setU(gl,progComp,'uAOon',AO?1:0); setU(gl,progComp,'uAOk',AO&&AO.k!==undefined?AO.k:0.85); setU(gl,progComp,'uInvVP',invVP);
    setU(gl,progComp,'uNV',VL.length); setU(gl,progComp,'uSkyT',P.volSky||far*0.5);
    const vp=new Float32Array(32), vc=new Float32Array(24); const VK=P.vol===undefined?1:P.vol;
    VL.forEach((l,i)=>{ vp.set([...l.p,Math.max(l.r*0.015,0.02)],i*4); vc.set(l.c.map(v=>v*l.vol*VK*0.08),i*3); });
    setA(gl,progComp,'uVLP',vp,4); setA(gl,progComp,'uVLC',vc,3); quad();
    srcTex=comTex; }

  // bloom (1/4 resolution, separable gaussian blur) + wide bloom (1/16)
  const BW=Math.max(1,Math.floor(W/4)), BH=Math.max(1,Math.floor(Hh/4)); const bT=[mkTex(gl.RGBA16F,BW,BH),mkTex(gl.RGBA16F,BW,BH)]; const bF=bT.map(mkFB);
  gl.viewport(0,0,BW,BH); gl.bindFramebuffer(gl.FRAMEBUFFER,bF[0]); gl.useProgram(progBright);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,srcTex); gl.uniform1i(progBright.U.uCol,0); setU(gl,progBright,'uTexel',[1/W,1/Hh]); setU(gl,progBright,'uTh',G.bloomTh||1.0);
  quad();
  const bloomTex=blur(bT[0],bT[1],bF[0],bF[1],BW,BH,[[1,0],[0,1],[2.2,0],[0,2.2],[4,0],[0,4]]);
  const bloomWide=G.bloomWide===undefined?(REAL?0.45:0):G.bloomWide; let bloom2Tex=blackTex;
  if(bloomWide>0){ const QW=Math.max(1,BW>>2), QH=Math.max(1,BH>>2); const qT=[mkTex(gl.RGBA16F,QW,QH),mkTex(gl.RGBA16F,QW,QH)]; const qF=qT.map(mkFB);
    gl.viewport(0,0,QW,QH); gl.bindFramebuffer(gl.FRAMEBUFFER,qF[0]); gl.useProgram(progBright); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,bloomTex);
    setU(gl,progBright,'uTexel',[1/BW,1/BH]); setU(gl,progBright,'uTh',0); quad();
    bloom2Tex=blur(qT[0],qT[1],qF[0],qF[1],QW,QH,[[1,0],[0,1],[2,0],[0,2],[3.5,0],[0,3.5]]); }
  // light shafts
  let shaftTex=blackTex; const SH=P.shafts||null; let shaftK=0;
  if(SH){ const sp=project(SH.pos); if(sp[2]>0){ shaftK=SH.k===undefined?0.6:SH.k; const progShaft=compile(gl,VS_FS,FS_SHAFT);
    const sT=[mkTex(gl.RGBA16F,BW,BH),mkTex(gl.RGBA16F,BW,BH)]; const sF=sT.map(mkFB);
    gl.viewport(0,0,BW,BH); gl.bindFramebuffer(gl.FRAMEBUFFER,sF[0]); gl.useProgram(progShaft); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,srcTex); gl.uniform1i(progShaft.U.uCol,0);
    setU(gl,progShaft,'uL',[sp[0]/W,1-sp[1]/Hh]); setU(gl,progShaft,'uTh',SH.th===undefined?0.8:SH.th); setU(gl,progShaft,'uDecay',SH.decay||0.97); setU(gl,progShaft,'uDen',SH.len||0.85); quad();
    shaftTex=blur(sT[0],sT[1],sF[0],sF[1],BW,BH,[[1,0],[0,1]]); } }
  // post (into a texture when post passes follow)
  const POSTS=(P.post||[]).map(x=>typeof x==='string'?{fx:x}:x).filter(x=>{ if(x&&(x.glsl||POST_FX[x.fx])) return true;
    console.warn(`post: unknown pass ${JSON.stringify(x&&x.fx)} skipped (${Object.keys(POST_FX).join(' ')}, or {glsl})`); return false; });
  const pT=POSTS.length?[mkTex(gl.RGBA8,W,Hh),mkTex(gl.RGBA8,W,Hh)]:null, pF=pT?pT.map(mkFB):null;
  gl.bindFramebuffer(gl.FRAMEBUFFER,pF?pF[0]:null); gl.viewport(0,0,W,Hh);
  gl.useProgram(progPost);
  [[srcTex,'uCol'],[depTex,'uDepth'],[bloomTex,'uBloomT'],[bloom2Tex,'uBloom2T'],[shaftTex,'uShaftT']].forEach(([t,u],i)=>{ gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,t); if(progPost.U[u]) gl.uniform1i(progPost.U[u],i); });
  const D=P.dof||(ST.pixel||P.cam.ortho?{max:0,sky:0}:{});
  const pp={uRes:[W,Hh],uNear:near,uFar:far,uFocus:D.focus||10,uRange:D.range||20,uMaxCoC:D.max===undefined?6:D.max,uNearSharp:D.nearSharp||1.6,uSkyCoC:D.sky===undefined?1.2:D.sky,
    uOrtho:cam.ortho?1:0,uPixel:G.pixel===undefined?ST.pixel:G.pixel,uPoster:G.poster===undefined?ST.poster:G.poster,uOutline:G.outline===undefined?ST.outline:G.outline,uOutTh:G.outlineTh||0.04,uOutCol:G.outlineCol||[0.06,0.06,0.08],uTint:G.tint||[1,1,1],uLift:G.lift||[0,0,0],uSat:G.sat||1,uCon:G.con||1,
    uVig:G.vig===undefined?(ST.pixel?0:REAL?0.32:0.35):G.vig,uExpo:G.expo||0.92,uFrost:G.frost||0,uHeat:G.heat||0,uBlurAll:G.blurAll||0,uBloom:G.bloom===undefined?(ST.pixel?0:REAL?0.7:0.8):G.bloom,uBloomWide:bloomWide,
    uShaftK:shaftK,uShaftCol:SH&&SH.col||[1,0.92,0.82],uCA:G.ca===undefined?(REAL?1.4:0):G.ca,uGrain:G.grain===undefined?0.02:G.grain,uTime:1.7};
  for(const k in pp) setU(gl,progPost,k,pp[k]);
  quad();
  POSTS.forEach((x,i)=>{ const def=x.glsl?{src:x.glsl}:POST_FX[x.fx]; const prog=compile(gl,VS_FS,POST_HEAD+def.src+POST_MAIN);
    gl.bindFramebuffer(gl.FRAMEBUFFER,i===POSTS.length-1?null:pF[(i+1)%2]); gl.useProgram(prog);
    [[pT[i%2],'uTex'],[depTex,'uDepth'],[bloomTex,'uBloomT']].forEach(([t,u],k)=>{ gl.activeTexture(gl.TEXTURE0+k); gl.bindTexture(gl.TEXTURE_2D,t); if(prog.U[u]) gl.uniform1i(prog.U[u],k); });
    const U={uRes:[W,Hh],uTime:1.7,uNear:near,uFar:far,uOrtho:cam.ortho?1:0,uP:x.p||[0,0,0,0],uQ:x.q||[0,0,0,0],uR:x.r||[0,0,0,0],uS:[0,0,0,0],uT:[0,0,0,0],...(def.u?def.u(x):{}),...(x.u||{})};
    for(const k in U) setU(gl,prog,k,U[k]); quad(); });
  gl.finish();
  return {VP, project};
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
