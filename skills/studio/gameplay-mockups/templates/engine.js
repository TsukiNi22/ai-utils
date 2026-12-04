'use strict';
// =====================================================================
//  Mini WebGL2 engine for fake game screenshots (low-poly / toon / pixel)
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
function hex(h){ h=h.replace('#',''); return [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255]; }
function MAT(x){
  if(typeof x==='string') return {c:hex(x),e:0,a:1};
  if(Array.isArray(x)) return {c:x,e:0,a:1};
  const c = typeof x.c==='string'?hex(x.c):x.c;
  return {c, e:x.e||0, a:(x.a===undefined?1:x.a), j:x.j||0};
}
const shade=(m,k)=>{ m=MAT(m); return {c:m.c.map(v=>Math.min(1,v*k)),e:m.e,a:m.a,j:m.j}; };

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
 '7':['11111','00001','00010','00100','01000','01000','01000'],'#':['01010','11111','01010','01010','11111','01010','00000']
};

// ---------- scene builder ----------
class Builder{
  constructor(){ this.batches={}; this.order=[]; this.stack=[M4.I()]; this.decals=[]; this.use('main'); }
  use(name,mode='opaque',opts={}){ if(!this.batches[name]){ this.batches[name]={mode,data:[],opts}; this.order.push(name);} this.cur=this.batches[name]; return this; }
  get M(){ return this.stack[this.stack.length-1]; }
  push(pos,rot,scl){ this.stack.push(M4.mul(this.M,xform(pos,rot,scl))); return this; }
  pushM(m){ this.stack.push(M4.mul(this.M,m)); return this; }
  pop(){ this.stack.pop(); return this; }
  at(pos,rot,scl,fn){ this.push(pos,rot,scl); fn(); this.pop(); return this; }
  wp(p){ return M4.xp(this.M,p); }
  triW(a,b,c,m,al){
    if(this.ovr) m=this.ovr;
    let n=cross(sub(b,a),sub(c,a)); const l=len(n); if(!(l>1e-14)) return; n=mul(n,1/l);
    let col=m.c; if(m.j){ const k=1+rnd(-m.j,m.j); col=col.map(v=>v*k); }
    const d=this.cur.data; [a,b,c].forEach((p,i)=>d.push(p[0],p[1],p[2],n[0],n[1],n[2],col[0],col[1],col[2],m.e,al?al[i]:m.a));
  }
  tri(a,b,c,m){ m=MAT(m); this.triW(this.wp(a),this.wp(b),this.wp(c),m); }
  poly(pts,m){ m=MAT(m); const W=pts.map(p=>this.wp(p)); let col=null;
    if(m.j){ const k=1+rnd(-m.j,m.j); m={...m,c:m.c.map(v=>v*k),j:0}; }
    for(let i=1;i<W.length-1;i++) this.triW(W[0],W[i],W[i+1],m); }
  hull(pts,m){ m=MAT(m); for(const f of hull3(pts)) this.poly(f,m); return this; }
  box(w,h,d,m,ch=0){
    const x=w/2,y=h/2,z=d/2; const P=[];
    if(ch<=0){ for(const sx of[-1,1])for(const sy of[-1,1])for(const sz of[-1,1])P.push([sx*x,sy*y,sz*z]); }
    else { ch=Math.min(ch,x*0.49,y*0.49,z*0.49);
      for(const sx of[-1,1])for(const sy of[-1,1])for(const sz of[-1,1]){ P.push([sx*x,sy*(y-ch),sz*(z-ch)],[sx*(x-ch),sy*y,sz*(z-ch)],[sx*(x-ch),sy*(y-ch),sz*z]); } }
    return this.hull(P,m);
  }
  // cylinder along Y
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
  tube(a,b,r,seg,m,caps=true){
    const d=sub(b,a), L=len(d); if(L<1e-6) return this; const y=mul(d,1/L);
    let x=Math.abs(y[1])<0.9?norm(cross(y,[0,1,0])):norm(cross(y,[1,0,0])); const z=cross(x,y);
    this.pushM(M4.basis(x,y,z,lerp3(a,b,0.5))); this.cyl(r,r,L,seg,m,caps); this.pop(); return this;
  }
  boxBetween(a,b,w,h,m,ch=0){
    const d=sub(b,a), L=len(d); if(L<1e-6) return this; const y=mul(d,1/L);
    let x=Math.abs(y[1])<0.9?norm(cross(y,[0,1,0])):norm(cross(y,[1,0,0])); const z=cross(x,y);
    this.pushM(M4.basis(x,y,z,lerp3(a,b,0.5))); this.box(w,L,h,m,ch); this.pop(); return this;
  }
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
  // block text (XY plane, depth along Z), centered
  blockText(str,cell,depth,m,gap=1,ch=0){
    const chars=[...str]; const W=chars.length*(5+gap)-gap; let x0=-W*cell/2;
    chars.forEach((c,ci)=>{ const g=FONT[c]||FONT[' ']; for(let r=0;r<7;r++)for(let k=0;k<5;k++) if(g[r][k]==='1'){
      this.at([x0+(ci*(5+gap)+k+0.5)*cell,(3-r)*cell,0],[0,0,0],1,()=>this.box(cell*0.98,cell*0.98,depth,m,ch)); } });
    return this;
  }
  // icosphere (to add to a given batch)
  sphere(r,detail,m,jit=0){ for(const t of icoTris(detail)){ this.tri(...t.map(p=>mul(p,r*(1+jit*(hash3(Math.round(p[0]*1e4),Math.round(p[1]*1e4),Math.round(p[2]*1e4))-0.5)))),m); } return this; }
  // camera-facing streak (world coordinates), alpha fading head -> tail
  streak(head,tail,w,col,eye,ah=1,at=0){
    const m=MAT(col); const d=norm(sub(tail,head)); const v=norm(sub(eye,head)); const s=mul(norm(cross(d,v)),w/2); const s2=mul(s,0.15);
    const A=add(head,s),B=sub(head,s),C=sub(tail,s2),D=add(tail,s2);
    this.triW(A,B,C,m,[ah,ah,at]); this.triW(A,C,D,m,[ah,at,at]); return this; }
  decal(w,h,canvas,opts={}){ const c=[[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0]].map(p=>this.wp(p)); this.decals.push({c,canvas,e:opts.e||0,a:opts.a===undefined?1:opts.a,add:!!opts.add}); return this; }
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
const VS_MAIN=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec3 aCol; layout(location=3) in vec2 aEA;
uniform mat4 uVP; out vec3 vPos; out vec3 vNrm; out vec3 vCol; out vec2 vEA;
void main(){ vPos=aPos; vNrm=aNrm; vCol=pow(aCol,vec3(2.2)); vEA=aEA; gl_Position=uVP*vec4(aPos,1.); }`;
const FS_MAIN=`#version 300 es
precision highp float;
in vec3 vPos; in vec3 vNrm; in vec3 vCol; in vec2 vEA; out vec4 o;
uniform vec3 uSun, uSunCol, uSky, uGnd, uCam, uFogCol, uAtmo, uEarthC; uniform float uFog, uEarth, uR, uShadowOn, uEmisK, uToon, uRim;
uniform mat4 uLVP; uniform highp sampler2DShadow uShadow;
float shadow(vec3 p, vec3 n){
  vec3 nl = dot(n,uSun)>0.? n : -n;
  vec4 ls = uLVP*vec4(p + nl*0.04, 1.); vec3 q = ls.xyz/ls.w*0.5+0.5;
  if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.;
  float s=0.; vec2 ts=1./vec2(textureSize(uShadow,0));
  for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++) s+=texture(uShadow, vec3(q.xy+vec2(i,j)*ts*1.2, q.z-0.0006));
  return s/25.;
}
void main(){
  vec3 n=normalize(vNrm); if(!gl_FrontFacing) n=-n;
  vec3 v=normalize(uCam-vPos);
  float ndl=dot(n,uSun);
  float sh = (uShadowOn>0.5 && uEarth<0.5) ? shadow(vPos,n) : 1.;
  float diff=max(ndl,0.)*sh;
  if(uToon>0.5){ float t=ndl*sh; diff=0.45*smoothstep(0.0,0.06,t)+0.55*smoothstep(0.42,0.48,t); }
  vec3 up = uEarth>0.5 ? normalize(vPos-uEarthC) : vec3(0,1,0);
  float hemi = dot(n,up)*0.5+0.5;
  vec3 amb = mix(uGnd,uSky,hemi);
  float rim = pow(1.-max(dot(n,v),0.),4.);
  vec3 base=vCol;
  vec3 col = base*(amb + uSunCol*diff) + rim*uSky*uRim*base;
  if(uEarth>0.5){
    float fr = pow(1.-max(dot(up,v),0.),2.5);
    float lit = clamp(dot(up,uSun)*2.+0.3,0.,1.);
    col = mix(col, uAtmo*(0.25+0.6*lit), clamp(fr*0.6,0.,1.));
  }
  col = mix(col, base*uEmisK, vEA.x);
  float d=length(uCam-vPos); float f=(1.-exp(-d*uFog))*(1.-vEA.x*0.7)*(uEarth>0.5?0.35:1.);
  col=mix(col,uFogCol,f);
  o=vec4(col, vEA.y);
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
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float stars(vec3 d, float sc, float th){
  vec2 uv=vec2(atan(d.z,d.x), asin(clamp(d.y,-1.,1.)))*sc; vec2 c=floor(uv); vec2 f=fract(uv);
  float s=0.; for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){ vec2 cc=c+vec2(i,j); float h=h21(cc); if(h>th){ vec2 sp=vec2(h21(cc+7.1),h21(cc+3.7))*.8+.1; float dd=length(f-vec2(i,j)-sp); s+=smoothstep(.09,0.,dd)*(h-th)/(1.-th)*2.; } }
  return s;
}
void main(){
  vec4 p0=uInvVP*vec4(vUV*2.-1.,-1.,1.), p1=uInvVP*vec4(vUV*2.-1.,1.,1.); vec3 d=normalize(p1.xyz/p1.w-p0.xyz/p0.w);
  float sd=max(dot(d,uSun),0.);
  if(uMode>1.5){ o=vec4(uSpace,1.); return; }
  if(uMode>0.5){ float y=d.y; vec3 c = y>0. ? mix(uHor,uZen,pow(clamp(y,0.,1.),0.55)) : mix(uHor,uBelow,clamp(-y*6.,0.,1.));
    c += vec3(1.,.93,.78)*(smoothstep(1.-uSunSize*0.0004,1.-uSunSize*0.0002,sd)*6.+pow(sd,24.)*.35+pow(sd,4.)*.08);
    c += stars(d,140.,.99)*uStars*clamp(y*3.,0.,1.); o=vec4(c,1.); return; }
  vec3 oc=uCam-uEarthC; float b=dot(oc,d); float c=dot(oc,oc)-uR*uR; float disc=b*b-c;
  float tca=-b; vec3 cp=uCam+d*max(tca,0.); float dist=length(cp-uEarthC);
  float h=max(dist-uR,0.);
  float glow=exp(-h/uH);
  float g2=exp(-h/(uH*4.));
  vec3 col=uSpace*(0.6+0.4*(1.-abs(d.y)));
  col += stars(d,180.,.985)*vec3(.9,.95,1.)*uStars + stars(d,90.,.992)*vec3(1.,.95,.9)*uStars*1.2;
  float side = 1.;
  float sunside = clamp(dot(normalize(cp-uEarthC),uSun)*1.5+0.6,0.15,1.);
  if(uR>0.){ col = mix(col, uAtmo*1.6*sunside, clamp(glow*side,0.,1.));
  col += uAtmo*0.35*g2*side*sunside; }
  col+=vec3(1.,.95,.85)*(pow(sd,2000.)*30.+pow(sd,60.)*.15);
  o=vec4(col,1.);
}`;
const FS_POST=`#version 300 es
precision highp float; in vec2 vUV; out vec4 o;
uniform sampler2D uCol, uDepth, uBloomT; uniform vec2 uRes; uniform float uNear,uFar,uFocus,uRange,uMaxCoC,uNearSharp,uSkyCoC;
uniform vec3 uTint, uLift, uOutCol; uniform float uSat, uCon, uVig, uExpo, uFrost, uHeat, uBlurAll, uBloom, uGrain, uTime, uOrtho, uPixel, uPoster, uOutline, uOutTh;
float lin(float z){ if(z>=0.99999) return 1e6; if(uOrtho>0.5) return uNear+z*(uFar-uNear); z=z*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
float coc(float d){ if(d>1e5) return uSkyCoC+uBlurAll; if(d<uNearSharp) return uBlurAll; return clamp(abs(d-uFocus)/uRange,0.,1.)*uMaxCoC+uBlurAll; }
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p*=2.1; a*=.5;} return s; }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  vec2 uv=vUV;
  if(uPixel>1.){ uv=(floor(uv*uRes/uPixel)+.5)*uPixel/uRes; }
  float edge = max(abs(uv.x-.5)*2.*1.0, abs(uv.y-.5)*2.);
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
    acc+=texture(uCol,su).rgb*w; wsum+=w;
  }
  vec3 col=acc/wsum;
  // bloom
  if(uBloom>0.){ col+=texture(uBloomT,vUV).rgb*uBloom; }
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
void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++)for(int j=0;j<4;j++){ vec2 off=vec2(float(i)-1.5,float(j)-1.5)*uTexel; c+=texture(uCol,vUV+off).rgb; } c/=16.;
  float l=max(c.r,max(c.g,c.b)); float k=max(l-uTh,0.)/max(l,1e-4); o=vec4(c*k,1.); }`;
const FS_BLUR=`#version 300 es
precision highp float; in vec2 vUV; out vec4 o; uniform sampler2D uTex; uniform vec2 uDir;
void main(){ float w[5]=float[](0.227027,0.1945946,0.1216216,0.054054,0.016216); vec3 c=texture(uTex,vUV).rgb*w[0];
  for(int i=1;i<5;i++){ c+=texture(uTex,vUV+uDir*float(i)).rgb*w[i]; c+=texture(uTex,vUV-uDir*float(i)).rgb*w[i]; } o=vec4(c,1.); }`;
function compile(gl,vs,fs){
  const mk=(t,s)=>{const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh)+'\n'+s.split('\n').map((l,i)=>(i+1)+': '+l).join('\n'));return sh;};
  const p=gl.createProgram(); gl.attachShader(p,mk(gl.VERTEX_SHADER,vs)); gl.attachShader(p,mk(gl.FRAGMENT_SHADER,fs)); gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const U={}; const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){const info=gl.getActiveUniform(p,i); U[info.name]=gl.getUniformLocation(p,info.name);} p.U=U; return p;
}
function setU(gl,p,name,v){ const l=p.U[name]; if(l===undefined||l===null) return;
  if(typeof v==='number') gl.uniform1f(l,v); else if(v.length===2) gl.uniform2fv(l,v); else if(v.length===3) gl.uniform3fv(l,v); else if(v.length===16) gl.uniformMatrix4fv(l,false,v); }

function render(S, P, canvas){
  // P: render parameters (defaults below)
  P=Object.assign({sun:[-0.4,0.7,0.5],sunCol:[1.2,1.15,1.05],sky:[0.2,0.24,0.3],gnd:[0.12,0.14,0.16],atmo:[0.38,0.62,1],fogCol:[0,0,0],fog:0},P);
  const W=canvas.width, Hh=canvas.height;
  const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true});
  gl.getExtension('EXT_color_buffer_float');
  const progSh=compile(gl,VS_SH,FS_SH), progMain=compile(gl,VS_MAIN,FS_MAIN), progSky=compile(gl,VS_FS,FS_SKY), progPost=compile(gl,VS_FS,FS_POST), progDec=compile(gl,VS_DEC,FS_DEC), progBright=compile(gl,VS_FS,FS_BRIGHT), progBlur=compile(gl,VS_FS,FS_BLUR);
  // buffers
  const bufs={};
  for(const name of S.order){ const b=S.batches[name]; if(!b.data.length) continue;
    const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const vb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vb);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(b.data),gl.STATIC_DRAW); const st=11*4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,st,0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,st,12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,3,gl.FLOAT,false,st,24);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3,2,gl.FLOAT,false,st,36);
    bufs[name]={vao,count:b.data.length/11,mode:b.mode,opts:b.opts}; }
  const fsq=gl.createVertexArray(); gl.bindVertexArray(fsq); const fb_=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,fb_);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);

  // camera
  const cam=P.cam; const proj=cam.ortho? M4.ortho(-cam.ortho*W/Hh,cam.ortho*W/Hh,-cam.ortho,cam.ortho,cam.near||0.1,cam.far||2000) : M4.persp(cam.fov*Math.PI/180,W/Hh,cam.near||0.05,cam.far||9000);
  const view=M4.lookAt(cam.pos,cam.target,cam.up||[0,1,0]); const VP=M4.mul(proj,view);
  const invVP=invert4(VP);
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
  for(const name in bufs){ const b=bufs[name]; if(b.mode!=='opaque'||b.opts.noShadow) continue; gl.bindVertexArray(b.vao); gl.drawArrays(gl.TRIANGLES,0,b.count); }
  gl.disable(gl.POLYGON_OFFSET_FILL);

  // main MSAA pass
  const SAMPLES=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
  const msFB=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,msFB);
  const rbC=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,rbC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,SAMPLES,gl.RGBA16F,W,Hh);
  const rbD=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,rbD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,SAMPLES,gl.DEPTH_COMPONENT32F,W,Hh);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,rbC); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rbD);
  gl.viewport(0,0,W,Hh); gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const E=P.earth||{R:0,alt:0}; const EC=E.R?[0,-(E.R+E.alt),0]:[0,-1e7,0]; const BG=P.bg||{mode:'space'}; const ST=styleDefaults(P.style);
  // sky
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.useProgram(progSky);
  setU(gl,progSky,'uInvVP',invVP); setU(gl,progSky,'uCam',cam.pos); setU(gl,progSky,'uEarthC',EC); setU(gl,progSky,'uR',E.R);
  setU(gl,progSky,'uH',P.atmoH||14); setU(gl,progSky,'uAtmo',P.atmo); setU(gl,progSky,'uSpace',P.space||[0.01,0.012,0.03]); setU(gl,progSky,'uSun',sun); setU(gl,progSky,'uStars',P.stars===undefined?(BG.mode==='space'?1:0):P.stars); setU(gl,progSky,'uMode',BG.mode==='sky'?1:BG.mode==='solid'?2:0);
  setU(gl,progSky,'uZen',BG.zenith||[0.18,0.42,0.85]); setU(gl,progSky,'uHor',BG.horizon||[0.75,0.85,0.95]); setU(gl,progSky,'uBelow',BG.below||[0.45,0.5,0.55]); setU(gl,progSky,'uSunSize',BG.sunSize===undefined?1:BG.sunSize); if(BG.mode==='solid') setU(gl,progSky,'uSpace',BG.color||[0.05,0.05,0.06]);
  gl.bindVertexArray(fsq); gl.drawArrays(gl.TRIANGLES,0,6);
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  // objects
  gl.useProgram(progMain);
  const common=(p)=>{ setU(gl,p,'uVP',VP); setU(gl,p,'uSun',sun); setU(gl,p,'uSunCol',P.sunCol); setU(gl,p,'uSky',P.sky); setU(gl,p,'uGnd',P.gnd);
    setU(gl,p,'uCam',cam.pos); setU(gl,p,'uFogCol',P.fogCol||[0,0,0]); setU(gl,p,'uFog',P.fog||0); setU(gl,p,'uLVP',LVP); };
  common(progMain); setU(gl,progMain,'uAtmo',P.atmo); setU(gl,progMain,'uEarthC',EC); setU(gl,progMain,'uR',E.R); setU(gl,progMain,'uEmisK',P.emisK||2.5); setU(gl,progMain,'uToon',ST.toon); setU(gl,progMain,'uRim',ST.toon?0.0:0.25);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,smTex); gl.uniform1i(progMain.U.uShadow,0);
  const drawB=(b)=>{ setU(gl,progMain,'uEarth',b.opts.earth?1:0); setU(gl,progMain,'uShadowOn',b.opts.noShadow?0:1); gl.bindVertexArray(b.vao); gl.drawArrays(gl.TRIANGLES,0,b.count); };
  for(const name in bufs){ const b=bufs[name]; if(b.mode==='opaque') drawB(b); }
  // decals
  const decTex=[];
  if(S.decals.length){ gl.useProgram(progDec); common(progDec); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,smTex); gl.uniform1i(progDec.U.uShadow,0);
    const dvao=gl.createVertexArray(); gl.bindVertexArray(dvao); const dvb=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,dvb);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1,-4);
    for(const d of S.decals){
      const t=gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,d.canvas); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.uniform1i(progDec.U.uTex,1);
      const c=d.c; const n=norm(cross(sub(c[1],c[0]),sub(c[2],c[0])));
      setU(gl,progDec,'uN',n); setU(gl,progDec,'uE',d.e); setU(gl,progDec,'uA',d.a);
      if(d.add) gl.blendFunc(gl.SRC_ALPHA,gl.ONE); else gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      const arr=[...c[0],0,0,...c[1],1,0,...c[2],1,1,...c[0],0,0,...c[2],1,1,...c[3],0,1];
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES,0,6); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.useProgram(progMain); gl.activeTexture(gl.TEXTURE0); }
  // transparent objects
  gl.enable(gl.BLEND); gl.depthMask(false);
  for(const name in bufs){ const b=bufs[name]; if(b.mode==='alpha'){ gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA); drawB(b);} }
  for(const name in bufs){ const b=bufs[name]; if(b.mode==='add'){ gl.blendFunc(gl.SRC_ALPHA,gl.ONE); drawB(b);} }
  gl.depthMask(true); gl.disable(gl.BLEND);

  // MSAA resolve
  const mkTex=(fmt,w,h)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,fmt,w,h);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;};
  const colTex=mkTex(gl.RGBA16F,W,Hh), depTex=mkTex(gl.DEPTH_COMPONENT32F,W,Hh);
  gl.bindTexture(gl.TEXTURE_2D,depTex); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  const rFB=gl.createFramebuffer(); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,rFB);
  gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,colTex,0); gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depTex,0);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,msFB);
  gl.blitFramebuffer(0,0,W,Hh,0,0,W,Hh,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  gl.blitFramebuffer(0,0,W,Hh,0,0,W,Hh,gl.DEPTH_BUFFER_BIT,gl.NEAREST);
  // bloom (1/4 resolution, separable gaussian blur)
  gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(fsq);
  const BW=Math.floor(W/4), BH=Math.floor(Hh/4); const bT=[mkTex(gl.RGBA16F,BW,BH),mkTex(gl.RGBA16F,BW,BH)];
  const bF=bT.map(t=>{ const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); return f; });
  gl.viewport(0,0,BW,BH); gl.bindFramebuffer(gl.FRAMEBUFFER,bF[0]); gl.useProgram(progBright);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,colTex); gl.uniform1i(progBright.U.uCol,0); setU(gl,progBright,'uTexel',[1/W,1/Hh]); setU(gl,progBright,'uTh',(P.grade&&P.grade.bloomTh)||1.0);
  gl.drawArrays(gl.TRIANGLES,0,6);
  gl.useProgram(progBlur); let src=0;
  for(const [dx,dy] of [[1,0],[0,1],[2.2,0],[0,2.2],[4,0],[0,4]]){ gl.bindFramebuffer(gl.FRAMEBUFFER,bF[1-src]); gl.bindTexture(gl.TEXTURE_2D,bT[src]); gl.uniform1i(progBlur.U.uTex,0);
    setU(gl,progBlur,'uDir',[dx/BW,dy/BH]); gl.drawArrays(gl.TRIANGLES,0,6); src=1-src; }
  // post
  gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,W,Hh); gl.disable(gl.DEPTH_TEST);
  gl.useProgram(progPost);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,colTex); gl.uniform1i(progPost.U.uCol,0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,depTex); gl.uniform1i(progPost.U.uDepth,1);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,bT[src]); gl.uniform1i(progPost.U.uBloomT,2);
  const D=P.dof||(ST.pixel?{max:0,sky:0}:{}); const G=P.grade||{};
  const pp={uRes:[W,Hh],uNear:cam.near||0.05,uFar:cam.far||9000,uFocus:D.focus||10,uRange:D.range||20,uMaxCoC:D.max===undefined?6:D.max,uNearSharp:D.nearSharp||1.6,uSkyCoC:D.sky===undefined?1.2:D.sky,
    uOrtho:cam.ortho?1:0,uPixel:G.pixel===undefined?ST.pixel:G.pixel,uPoster:G.poster===undefined?ST.poster:G.poster,uOutline:G.outline===undefined?ST.outline:G.outline,uOutTh:G.outlineTh||0.04,uOutCol:G.outlineCol||[0.06,0.06,0.08],uTint:G.tint||[1,1,1],uLift:G.lift||[0,0,0],uSat:G.sat||1,uCon:G.con||1,uVig:G.vig===undefined?(ST.pixel?0:0.35):G.vig,uExpo:G.expo||0.92,uFrost:G.frost||0,uHeat:G.heat||0,uBlurAll:G.blurAll||0,uBloom:G.bloom===undefined?(ST.pixel?0:0.8):G.bloom,uGrain:G.grain===undefined?0.02:G.grain,uTime:1.7};
  for(const k in pp) setU(gl,progPost,k,pp[k]);
  gl.bindVertexArray(fsq); gl.drawArrays(gl.TRIANGLES,0,6);
  gl.finish();
  return {VP, project:(p)=>{ const c=M4.xp(VP,p); const w=VP[3]*p[0]+VP[7]*p[1]+VP[11]*p[2]+VP[15]; return [(c[0]/w*0.5+0.5)*W,(1-(c[1]/w*0.5+0.5))*Hh,w]; }};
}

// styles: flat (matte low-poly), toon (flat colors + outlines), pixel (big pixels + fewer colors)
function styleDefaults(st){ st=st||'flat';
  if(st==='toon') return {toon:1,outline:1.6,pixel:0,poster:0};
  if(st==='pixel') return {toon:1,outline:0,pixel:4,poster:12};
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
