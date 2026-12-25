'use strict';
// =====================================================================
//  Print and graphic media: risograph, linocut, screen print, stencil, comic, storybook, speedpaint.
//  The picture is not filtered: it is redrawn. First an abstraction (smoothing that respects the objects, few values, grouped
//  masses, simplified contours, form directions), then each process rebuilds it with its own tools and its own faults.
//  Loaded after engine.js (and media.js when present); contract: reference/engine_contract.md, settings: reference/media_print.md.
// =====================================================================
(()=>{
const clamp=(v,a,b)=>v<a?a:v>b?b:v, c01=v=>v<0?0:v>1?1:v, lerp=(a,b,t)=>a+(b-a)*t;
const sm=(a,b,x)=>{ const t=c01((x-a)/(b-a)); return t*t*(3-2*t); };
const rgbOf=v=>typeof v==='string'?hex(v):v;
const luma3=c=>0.299*c[0]+0.587*c[1]+0.114*c[2];
const mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const sat3=(c,s)=>{ const l=luma3(c); return [c01(l+(c[0]-l)*s),c01(l+(c[1]-l)*s),c01(l+(c[2]-l)*s)]; };
const css=c=>`rgb(${c.map(v=>Math.round(c01(v)*255)).join(',')})`;

// ---------- supports: name -> [shader kind, default paper colour] ----------
// tooth of each support for PAPER below; the shade of the sheet is the one of MC.SUPPORTS (media.js)
const SUPPORTS={smooth:0,cold:1,rough:2,laid:3,kraft:4,toned:5,newsprint:6,canvas:7,linen:7,panel:0,rice:1,concrete:8};
const shade=name=>MC.SUPPORTS[name]?.[1]||MC.SUPPORTS.cold[1];
// p: position in units of a 1080 px picture; returns the tooth (0..1, 0.5 flat); paper(): the colour of the bare sheet
const PAPER=`uniform vec3 uPaper; uniform float uKind;
float tooth(vec2 p){
  if(uKind<.5) return .5+(noise(p*.9)-.5)*.35;
  if(uKind<1.5) return fbm(p*.34);
  if(uKind<2.5) return clamp((fbm(p*.19)-.5)*1.7+.5,0.,1.);
  if(uKind<3.5) return fbm(p*.3)*.6+.4*(.5+.5*sin(p.y*1.55))*(.7+.3*sin(p.x*.11));
  if(uKind<4.5) return fbm(p*vec2(.12,.55))*.55+fbm(p*.5)*.45;
  if(uKind<6.5) return fbm(p*.42);
  if(uKind<7.5) return .5+.25*(sin(p.x*1.25)*sin(p.y*1.25))+(noise(p*.6)-.5)*.3;
  return clamp(fbm(p*.045)*.6+fbm(p*.5)*.6-.1,0.,1.); }
vec3 paper(vec2 p){ float t=tooth(p); vec3 c=uPaper*(.95+.1*t);
  c*=1.+(fbm(p*.006+3.)-.5)*.07;
  if(uKind>3.5&&uKind<4.5) c*=1.-.16*smoothstep(.72,.8,noise(p*vec2(.07,.5)+9.));
  if(uKind>5.5&&uKind<6.5) c*=1.-.1*smoothstep(.75,.85,noise(p*.33+4.));
  if(uKind>7.5) c*=1.-.2*smoothstep(.7,.82,noise(p*.23+2.))+.14*(noise(p*.012)-.5);
  return c; }
`;
// unfinished edges: the work stops around the focal area, ragged
const FINISH=`uniform vec4 uFocus;   // x, y (pixels, y down), radius, amount of unfinished border
float finished(vec2 uv){ if(uFocus.w<=0.) return 1.; vec2 p=vec2(uv.x,1.-uv.y)*uRes; float s=min(uRes.x,uRes.y);
  vec2 q=(uv-.5)*2.; float edge=max(abs(q.x),abs(q.y))*.75+length(q)*.25, far=length(p-uFocus.xy)/s;
  float d=mix(edge,far*1.5,.35)+(fbm(p/uPx*.009)-.5)*.55+(noise(p/uPx*vec2(.02,.11))-.5)*.16;
  return 1.-smoothstep(1.15-uFocus.w*.85,1.19-uFocus.w*.85,d); }
`;

// ---------- shared settings, named as in the core (media.js) ----------
const COMMON={size:1,detail:1,looseness:0.5,unfinished:0,contrast:1,sat:1,split:0,key:0.6,colors:0,palette:'free',progress:1};
const isInks=v=>Array.isArray(v)&&v.every(q=>q[0]==='#');
// a colour brought to the palette of the settings: a list of inks (literal), or a pigment palette of the core
function snap(palette,q){ if(!palette||palette==='free') return q;
  if(isInks(palette)) return palette.map(rgbOf).reduce((a,b)=>{ const d=x=>x.reduce((t,v,i)=>t+(v-q[i])**2,0); return d(b)<d(a)?b:a; });
  return MC.rgbLab(...MC.paletteOf(palette).near(...MC.labOf(...q))); }

// ---------- the abstraction: working grid, smoothed picture, G-buffers, focal area ----------
const KUWAHARA=`uniform sampler2D uSrc; uniform float uR; uniform vec2 uStep;
vec4 fx(vec2 uv){ vec3 m[8]; vec3 q[8]; float w[8]; for(int k=0;k<8;k++){ m[k]=vec3(0.); q[k]=vec3(0.); w[k]=0.; }
  float id0=gId(uv); vec4 here=texture(uSrc,uv);
  for(int y=-7;y<=7;y++) for(int x=-7;x<=7;x++){ vec2 o=vec2(x,y)/7.; float r2=dot(o,o); if(r2>1.) continue;
    vec2 s=uv+o*uR*uStep; vec3 c=texture(uSrc,s).rgb; float g=exp(-2.*r2)*(abs(gId(s)-id0)<.5?1.:.04);
    float a=atan(o.y,o.x)/6.2831853*8.+8.; int k=int(mod(floor(a),8.)), j=int(mod(float(k+1),8.)); float f=fract(a);
    if(x==0&&y==0){ for(int i=0;i<8;i++){ m[i]+=c*g*.125; q[i]+=c*c*g*.125; w[i]+=g*.125; } continue; }
    m[k]+=c*g*(1.-f); q[k]+=c*c*g*(1.-f); w[k]+=g*(1.-f); m[j]+=c*g*f; q[j]+=c*c*g*f; w[j]+=g*f; }
  vec3 sum=vec3(0.); float tot=0.; for(int k=0;k<8;k++){ if(w[k]<=0.) continue; vec3 a=m[k]/w[k], v=abs(q[k]/w[k]-a*a);
    float k2=1./(1.+pow(sqrt(v.r+v.g+v.b)*14.,6.)); sum+=a*k2; tot+=k2; }
  return vec4(tot>0.?sum/tot:here.rgb,here.a); }`;

function box(a,w,h,r){ // box blur of a Float32Array, in place
  if(r<1) return a; const t=new Float32Array(w*h), n=2*r+1;
  for(let y=0;y<h;y++){ const o=y*w; let s=0; for(let x=-r;x<=r;x++) s+=a[o+clamp(x,0,w-1)];
    for(let x=0;x<w;x++){ t[o+x]=s/n; s+=a[o+Math.min(x+r+1,w-1)]-a[o+Math.max(x-r,0)]; } }
  for(let x=0;x<w;x++){ let s=0; for(let y=-r;y<=r;y++) s+=t[clamp(y,0,h-1)*w+x];
    for(let y=0;y<h;y++){ a[y*w+x]=s/n; s+=t[Math.min(y+r+1,h-1)*w+x]-t[Math.max(y-r,0)*w+x]; } }
  return a; }

function study(c,o={}){ // the reading of the scene: everything a process needs, on a working grid
  const long=Math.min(o.long||1200, Math.max(c.W,c.H)), k=long/Math.max(c.W,c.H), w=Math.max(8,Math.round(c.W*k)), h=Math.max(8,Math.round(c.H*k)), n=w*h;
  const u=Math.min(w,h)/1080, loose=c01(c.m.looseness??0.5), con=c.m.contrast??1, split=c.m.split??0;
  const A=c.target('pa',{w,h,fmt:'rgba8'}), B=c.target('pb',{w,h,fmt:'rgba8'}), r=(o.smooth??1)*(3+loose*7)*u+1.2;
  c.pass(KUWAHARA,{to:A,u:{uR:r,uStep:[1/w,1/h]},tex:{uSrc:'image'}}); c.pass(KUWAHARA,{to:B,u:{uR:r*0.7,uStep:[1/w,1/h]},tex:{uSrc:A}});
  const img=c.read(B,{w,h}).data, raw=c.read('image',{w,h}).data, N=c.read('normal',{w,h}).data, D=c.read('depth',{w,h}).data,
    Al=c.read('albedo',{w,h}).data, Li=c.read('light',{w,h}).data;
  const S={w,h,n,u,k,loose,key:c01((c.m.key??0.6)/0.6),detail:clamp(c.m.detail??1,0.3,2),rgb:new Float32Array(n*3),raw,alb:new Float32Array(n*3),L:new Float32Array(n),cover:new Uint8Array(n),solid:new Uint8Array(n),
    id:new Int32Array(n),depth:new Float32Array(n),nx:new Float32Array(n),ny:new Float32Array(n),nz:new Float32Array(n),up:new Float32Array(n),sun:new Float32Array(n),
    focal:new Float32Array(n),emis:new Float32Array(n)};
  const v=c.view;
  for(let i=0;i<n;i++){ const j=i*4, x=N[j], y=N[j+1], z=N[j+2];
    for(let q=0;q<3;q++){ S.rgb[i*3+q]=img[j+q]; S.alb[i*3+q]=Math.pow(c01(Al[j+q]),1/2.2); }
    const l0=0.299*img[j]+0.587*img[j+1]+0.114*img[j+2], l1=c01(0.5+(l0-0.5)*con), warm=split*0.09*(l1-0.45);
    for(let q=0;q<3;q++) S.rgb[i*3+q]=c01(S.rgb[i*3+q]+l1-l0+(q===0?warm:q===2?-warm:0));
    S.L[i]=l1; S.cover[i]=N[j+3]>0.5?1:0; S.solid[i]=c.transparent?(raw[j+3]>0.5?1:0):1;
    S.id[i]=S.cover[i]?Math.round(D[j+1])+1:0; S.depth[i]=D[j]; S.up[i]=y; S.sun[i]=Li[j]; S.emis[i]=Al[j+3];
    S.nx[i]=v[0]*x+v[4]*y+v[8]*z; S.ny[i]=v[1]*x+v[5]*y+v[9]*z; S.nz[i]=v[2]*x+v[6]*y+v[10]*z; }
  // focal area: setting `focal` [x, y, r] (fractions of the picture, of its short side for r), else the scene's, else the middle of the subject
  let f=typeof c.m.focal==='string'?c.m.focal.split('x').map(Number):c.m.focal; const at=c.P.focal||c.P.subject;
  if(f) f=[f[0]*w,f[1]*h,(f[2]??0.2)*Math.min(w,h)];
  else if(at&&at.at){ const a=c.project(at.at), b=c.project([at.at[0],at.at[1]+(at.r||0.3),at.at[2]]); f=[a[0]*k,a[1]*k,Math.max(Math.hypot(b[0]-a[0],b[1]-a[1])*k*1.6,0.12*Math.min(w,h))]; }
  else { let sx=0,sy=0,t=0; for(let y=0;y<h;y+=3) for(let x=0;x<w;x+=3){ const i=y*w+x; if(!S.cover[i]) continue;
        const q=Math.exp(-(((x/w-0.5)/0.28)**2)-(((y/h-0.5)/0.3)**2))*(0.3+Math.abs(S.L[i]-0.45)); sx+=x*q; sy+=y*q; t+=q; }
    f=[t?sx/t:w/2, t?sy/t:h/2, 0.26*Math.min(w,h)]; }
  S.f=f; for(let y=0;y<h;y++) for(let x=0;x<w;x++) S.focal[y*w+x]=Math.exp(-((x-f[0])**2+(y-f[1])**2)/(f[2]*f[2]));
  S.focus=[f[0]/k,f[1]/k,f[2]/k,c01(c.m.unfinished??0)];
  return S; }

// outdoors, the shared plan of the picture on the working grid: S.bg (0 near, 1 sky, 2 far water, 3.. planes of far land), S.level, S.way, S.ridges; anywhere else S is left as it is
function shared(c,S){ const p=MC.plan(c,{cells:560,only:'ground'}); if(!p.out||!p.bg) return S; const {w,h,n}=S, bg=S.bg=new Uint8Array(n), lv=S.level=new Uint8Array(n), way=S.way=new Float32Array(n).fill(NaN);
  for(let i=0;i<n;i++){ const j=p.at(((i%w)+0.5)/S.k,((i/w|0)+0.5)/S.k); bg[i]=S.cover[i]?p.bg[j]:1; if(S.cover[i]&&p.level&&p.level[j]){ lv[i]=1; if(p.way) way[i]=p.way[j]; } }
  S.ridges=p.ridges||[]; return S; }
// the things that stand out in front: neither far away nor the ground
function subjectOf(S,focal=0){ const m=new Uint8Array(S.n); for(let i=0;i<S.n;i++) m[i]=S.cover[i]&&!S.bg[i]&&!S.level[i]&&S.focal[i]>=focal?1:0; return m; }
function ringOf(S,mask,r){ const b=box(Float32Array.from(mask),S.w,S.h,r), out=new Uint8Array(S.n); for(let i=0;i<S.n;i++) out[i]=!mask[i]&&b[i]>0.04?1:0; return out; }

function tones(S,o={}){ // values spread over the whole range, plus local contrast so that neighbouring masses stay apart
  const {w,h,n,L}=S, hist=new Float64Array(256); let tot=0;
  for(let i=0;i<n;i++) if(S.solid[i]){ hist[clamp(L[i]*255|0,0,255)]++; tot++; }
  const pct=p=>{ let s=0; for(let v=0;v<256;v++){ s+=hist[v]; if(s>=p*tot) return v/255; } return 1; };
  const lo=pct(0.015), hi=Math.max(pct(0.985),lo+0.15), mid=pct(0.5), g=clamp(Math.log(o.mid??0.46)/Math.log(clamp((mid-lo)/(hi-lo),0.04,0.96)),0.55,1.7);
  const out=new Float32Array(n), big=box(Float32Array.from(L),w,h,Math.round(38*S.u)+1);
  for(let i=0;i<n;i++){ const l=c01((L[i]-lo)/(hi-lo)); out[i]=lerp(L[i],c01(Math.pow(l,g)+(L[i]-big[i])*(o.local??0.45)/(hi-lo)*0.6),S.key); }
  return out; }

function lab(r,g,b){ const l=Math.cbrt(0.4122214708*r*r+0.5363325363*g*g+0.0514459929*b*b), m=Math.cbrt(0.2119034982*r*r+0.6806995451*g*g+0.1073969566*b*b),
  s=Math.cbrt(0.0883024619*r*r+0.2817188376*g*g+0.6299787005*b*b); // sRGB squared as a cheap linearisation
  return [0.2104542553*l+0.793617785*m-0.0040720468*s,1.9779984951*l-2.428592205*m+0.4505937099*s,0.0259040371*l+0.7827717662*m-0.808675766*s]; }

// few colours: k-means in a perceptual space, the focal area and the saturated accents weigh more; labels ordered light -> dark
function cluster(S,rgb,K,rng,{lw=1.25,keep=null}={}){
  const n=S.n, X=new Float32Array(n*3);
  for(let i=0;i<n;i++){ const p=lab(rgb[i*3],rgb[i*3+1],rgb[i*3+2]); X[i*3]=p[0]*lw; X[i*3+1]=p[1]*2.3; X[i*3+2]=p[2]*2.3; }
  const sample=[], W=[]; for(let i=0;i<n;i+=7){ if(!S.solid[i]||(keep&&!keep(i))) continue; sample.push(i); W.push(1+2.5*S.focal[i]+4*Math.hypot(X[i*3+1],X[i*3+2])); }
  if(!sample.length){ sample.push(0); W.push(1); }
  const C=[], d2=(i,c)=>(X[i*3]-c[0])**2+(X[i*3+1]-c[1])**2+(X[i*3+2]-c[2])**2, at=i=>[X[i*3],X[i*3+1],X[i*3+2]];
  C.push(at(sample[rng()*sample.length|0])); const best=new Float32Array(sample.length).fill(1e9);
  while(C.length<K){ let t=0; sample.forEach((i,s)=>{ best[s]=Math.min(best[s],d2(i,C[C.length-1])); t+=best[s]*W[s]; });
    let r=rng()*t, s=0; while(s<sample.length-1&&(r-=best[s]*W[s])>0) s++; C.push(at(sample[s])); }
  for(let it=0;it<12;it++){ const A=C.map(()=>[0,0,0,0]); sample.forEach((i,s)=>{ let b=0, bd=1e9; C.forEach((c,q)=>{ const d=d2(i,c); if(d<bd){ bd=d; b=q; } });
      const a=A[b]; a[0]+=X[i*3]*W[s]; a[1]+=X[i*3+1]*W[s]; a[2]+=X[i*3+2]*W[s]; a[3]+=W[s]; });
    A.forEach((a,q)=>{ if(a[3]) C[q]=[a[0]/a[3],a[1]/a[3],a[2]/a[3]]; }); }
  C.sort((a,b)=>b[0]-a[0]);
  const lbl=new Uint8Array(n); for(let i=0;i<n;i++){ let b=0, bd=1e9; for(let q=0;q<K;q++){ const d=d2(i,C[q]); if(d<bd){ bd=d; b=q; } } lbl[i]=b; }
  return lbl; }

function means(S,lbl,K,rgb){ const A=Array.from({length:K},()=>[0,0,0,0]);
  for(let i=0;i<S.n;i++){ const a=A[lbl[i]], q=1+S.focal[i]; a[0]+=rgb[i*3]*q; a[1]+=rgb[i*3+1]*q; a[2]+=rgb[i*3+2]*q; a[3]+=q; }
  return A.map(a=>a[3]?[a[0]/a[3],a[1]/a[3],a[2]/a[3]]:[0.5,0.5,0.5]); }

// grouped masses: a smooth majority vote, then the small islands are given to their main neighbour (smaller ones kept in the focus)
function mass(S,lbl,K,{r=3,area=90}={}){
  const {w,h,n}=S, best=new Float32Array(n), out=new Uint8Array(n), R=Math.max(1,Math.round(r*S.u*(0.5+S.loose)));
  for(let q=0;q<K;q++){ const a=new Float32Array(n); for(let i=0;i<n;i++) a[i]=lbl[i]===q?1:0; box(a,w,h,R);
    const s=Float32Array.from(a); for(let i=0;i<n;i++) if(S.focal[i]>0.35) s[i]=lbl[i]===q?1:a[i]*0.9;
    for(let i=0;i<n;i++) if(s[i]>best[i]){ best[i]=s[i]; out[i]=q; } }
  const seen=new Uint8Array(n), stack=new Int32Array(n), comp=new Int32Array(n), min=area*S.u*S.u*(0.3+1.7*S.loose)/(S.detail*S.detail);
  for(let start=0;start<n;start++){ if(seen[start]) continue; const q=out[start]; let sp=0, m=0, foc=0; stack[sp++]=start; seen[start]=1; const near=new Uint32Array(K);
    while(sp){ const i=stack[--sp]; comp[m++]=i; foc+=S.focal[i]; const x=i%w, y=i/w|0;
      for(const j of [x>0?i-1:-1,x<w-1?i+1:-1,y>0?i-w:-1,y<h-1?i+w:-1]){ if(j<0) continue; if(out[j]!==q){ near[out[j]]++; continue; } if(!seen[j]){ seen[j]=1; stack[sp++]=j; } } }
    if(m<min*(1-0.85*foc/m)){ let b=q, bn=0; near.forEach((v,t)=>{ if(v>bn){ bn=v; b=t; } }); for(let t=0;t<m;t++) out[comp[t]]=b; } }
  return out; }

// ---------- shapes: the outline of a mask as vector paths, simplified like a hand would cut them ----------
function contours(field,w,h,iso=0.5){ // marching squares; the picture is extended by 2 px then closed: shapes leave the frame
  const P=3, W=w+2*P, H=h+2*P, v=new Float32Array(W*H);
  for(let y=1;y<H-1;y++) for(let x=1;x<W-1;x++) v[y*W+x]=field[clamp(y-P,0,h-1)*w+clamp(x-P,0,w-1)];
  const pts=new Map(), next=new Map(), E=(x,y,d)=>(y*W+x)*2+d;
  const point=(e)=>{ if(pts.has(e)) return; const i=e>>1, d=e&1, j=d?i+W:i+1, t=c01((iso-v[i])/(v[j]-v[i]||1e-6)); pts.set(e,[(i%W)+(d?0:t)-P+0.5, (i/W|0)+(d?t:0)-P+0.5]); };
  const seg=(a,b)=>{ point(a); point(b); next.set(a,b); };
  for(let y=0;y<H-1;y++) for(let x=0;x<W-1;x++){ const i=y*W+x, a=v[i]>iso?1:0, b=v[i+1]>iso?1:0, d=v[i+W]>iso?1:0, c=v[i+W+1]>iso?1:0, k=a|b<<1|c<<2|d<<3;
    if(!k||k===15) continue; const T=E(x,y,0), B=E(x,y+1,0), L=E(x,y,1), R=E(x+1,y,1);
    switch(k){ case 1: seg(L,T); break; case 2: seg(T,R); break; case 3: seg(L,R); break; case 4: seg(R,B); break; case 5: seg(L,T); seg(R,B); break;
      case 6: seg(T,B); break; case 7: seg(L,B); break; case 8: seg(B,L); break; case 9: seg(B,T); break; case 10: seg(T,R); seg(B,L); break;
      case 11: seg(B,R); break; case 12: seg(R,L); break; case 13: seg(R,T); break; case 14: seg(T,L); break; } }
  const loops=[]; for(const s of [...next.keys()]){ if(!next.has(s)) continue; const L=[]; let e=s; while(next.has(e)){ L.push(pts.get(e)); const t=next.get(e); next.delete(e); e=t; }
    if(L.length>3) loops.push(L); }
  return loops; }

function simplify(p,eps){ // Ramer-Douglas-Peucker on a closed loop
  if(p.length<8) return p; let far=0, fd=0; p.forEach((q,i)=>{ const d=(q[0]-p[0][0])**2+(q[1]-p[0][1])**2; if(d>fd){ fd=d; far=i; } });
  const keep=new Uint8Array(p.length+1), all=[...p,p[0]], stack=[[0,far],[far,p.length]]; keep[0]=keep[far]=1;
  while(stack.length){ const [a,b]=stack.pop(), A=all[a], B=all[b], dx=B[0]-A[0], dy=B[1]-A[1], l=Math.hypot(dx,dy)||1; let m=-1, md=eps;
    for(let i=a+1;i<b;i++){ const d=Math.abs((all[i][0]-A[0])*dy-(all[i][1]-A[1])*dx)/l; if(d>md){ md=d; m=i; } }
    if(m>=0){ keep[m]=1; stack.push([a,m],[m,b]); } }
  return p.filter((_,i)=>keep[i]); }

function pathOf(loops,s,{eps=1,round=true,wob=0,rng=null}={}){
  const path=new Path2D();
  for(const L of loops){ const p=simplify(L,eps).map(q=>wob?[(q[0]+(rng()-0.5)*wob)*s,(q[1]+(rng()-0.5)*wob)*s]:[q[0]*s,q[1]*s]), n=p.length; if(n<3) continue;
    if(!round){ path.moveTo(...p[0]); for(let i=1;i<n;i++) path.lineTo(...p[i]); path.closePath(); continue; }
    const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
    path.moveTo(...mid(p[n-1],p[0]));
    for(let i=0;i<n;i++){ const a=p[(i+n-1)%n], b=p[i], d=p[(i+1)%n], e=mid(b,d), u=[b[0]-a[0],b[1]-a[1]], v=[d[0]-b[0],d[1]-b[1]];
      const cos=(u[0]*v[0]+u[1]*v[1])/((Math.hypot(...u)*Math.hypot(...v))||1);
      if(cos<0.3){ path.lineTo(...b); path.lineTo(...e); } else path.quadraticCurveTo(b[0],b[1],e[0],e[1]); }
    path.closePath(); }
  return path; }

function shapeOf(S,mask,{blur=2,eps=1.2,round=true,wob=0,rng=null}={}){
  const f=Float32Array.from(mask); box(f,S.w,S.h,Math.round(blur*S.u*(0.4+1.2*S.loose)));
  if(blur) for(let i=0;i<S.n;i++) if(S.focal[i]>0.4) f[i]=lerp(f[i],mask[i],0.6);
  return pathOf(contours(f,S.w,S.h),1/S.k,{eps:eps*S.u*(0.3+1.6*S.loose)+0.35,round,wob,rng}); }

function sheetTex(c,draw){ const cv=c.canvas(), g=cv.getContext('2d'); g.fillStyle=g.strokeStyle='#fff'; draw(g,cv); return c.upload(cv); }
const shapeTex=(c,path)=>sheetTex(c,g=>g.fill(path,'evenodd'));
function dataTex(c,w,h,fill){ const cv=c.canvas(w,h), g=cv.getContext('2d'), im=g.createImageData(w,h), d=im.data;
  for(let i=0;i<w*h;i++){ fill(i,d,i*4); d[i*4+3]=255; } g.putImageData(im,0,0); return c.upload(cv); }
const cutOf=(c,S)=>MC.cutTex(c,{w:S.w,h:S.h,n:S.n,s:1/S.k,cov:Float32Array.from(S.solid)});

// ---------- form field: a direction per pixel that goes around the volumes (double angle, so that it can be averaged) ----------
function formField(S,{smooth=7,sky=0}={}){
  const {w,h,n}=S, C=new Float32Array(n), D=new Float32Array(n);
  for(let i=0;i<n;i++){ const x=i%w, y=i/w|0; let a;
    if(!S.cover[i]) a=sky+0.10*Math.sin(x/(130*S.u)+2.2*Math.sin(y/(170*S.u)));
    else if(S.up[i]>0.92) a=0.03;
    else { const m=Math.hypot(S.nx[i],S.ny[i]);
      if(m>0.16) a=Math.atan2(-S.ny[i],S.nx[i])+Math.PI/2; else a=(Math.abs(S.up[i])<0.3?1.45:0.55)+0.35*Math.sin(S.id[i]*2.4); }
    C[i]=Math.cos(2*a); D[i]=Math.sin(2*a); }
  const R=Math.round(smooth*S.u)+1; box(C,w,h,R); box(D,w,h,R); box(C,w,h,R); box(D,w,h,R);
  return {C,D,at:(x,y)=>{ const i=clamp(y|0,0,h-1)*w+clamp(x|0,0,w-1); return Math.atan2(D[i],C[i])/2; }}; }

// evenly spaced streamlines of the field (Jobard-Lefer, simplified): spacing(i) in grid pixels, never across two objects
function streamlines(S,F,spacing,rng){
  const {w,h}=S, cell=2, gw=Math.ceil(w/cell)+1, G=new Map(), lines=[];
  const near=(x,y,d,self)=>{ const r=Math.ceil(d/cell), cx=x/cell|0, cy=y/cell|0; for(let j=-r;j<=r;j++) for(let i=-r;i<=r;i++){ const L=G.get((cy+j)*gw+cx+i); if(!L) continue;
        for(const p of L) if(p[2]!==self&&(p[0]-x)**2+(p[1]-y)**2<d*d) return true; } return false; };
  const put=p=>{ const k=(p[1]/cell|0)*gw+(p[0]/cell|0); let L=G.get(k); if(!L) G.set(k,L=[]); L.push(p); };
  const seeds=[]; const step0=Math.max(3,Math.round(5*S.u)); for(let y=step0/2;y<h;y+=step0) for(let x=step0/2;x<w;x+=step0) seeds.push([x+(rng()-0.5)*step0,y+(rng()-0.5)*step0,rng()]);
  seeds.sort((a,b)=>a[2]-b[2]);
  const step=Math.max(1.4,2.2*S.u);
  for(const [sx,sy] of seeds){ if(sx<0||sy<0||sx>=w||sy>=h) continue; const i0=(sy|0)*w+(sx|0), d0=spacing(i0); if(!(d0>0)||near(sx,sy,d0*0.85,-1)) continue;
    const self=lines.length, id=S.id[i0], half=[[],[]];
    for(const [s,out] of [[1,half[0]],[-1,half[1]]]){ let x=sx, y=sy, a=F.at(x,y), dx=Math.cos(a)*s, dy=Math.sin(a)*s;
      for(let k=0;k<400;k++){ x+=dx*step; y+=dy*step; if(x<-4||y<-4||x>=w+4||y>=h+4) break; const i=clamp(y|0,0,h-1)*w+clamp(x|0,0,w-1), d=spacing(i);
        if(S.id[i]!==id||!(d>0)||near(x,y,d*0.6,self)) break;
        let t=F.at(x,y), ex=Math.cos(t), ey=Math.sin(t); if(ex*dx+ey*dy<0){ ex=-ex; ey=-ey; } if(ex*dx+ey*dy<0.8) break; dx=ex; dy=ey; out.push([x,y]); } }
    const line=[...half[1].reverse(),[sx,sy],...half[0]]; if(line.length<3) continue;
    for(const p of line) put([p[0],p[1],self]); lines.push(line); }
  return lines; }

// a line of varying width, tapered at both ends, as a filled polygon (picture pixels)
function ribbon(g,p,width,{taper=6,rng=null,rough=0}={}){
  const n=p.length; if(n<2) return; const L=[], R=[];
  for(let i=0;i<n;i++){ const a=p[Math.max(i-1,0)], b=p[Math.min(i+1,n-1)], dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy)||1;
    const end=Math.min(1,(i+0.35)/taper,(n-1-i+0.35)/taper), q=Math.max(0,width(i))*Math.sqrt(end)/2*(rng?1+(rng()-0.5)*rough:1);
    L.push([p[i][0]-dy/l*q,p[i][1]+dx/l*q]); R.push([p[i][0]+dy/l*q,p[i][1]-dx/l*q]); }
  g.beginPath(); g.moveTo(...L[0]); for(let i=1;i<n;i++) g.lineTo(...L[i]); for(let i=n-1;i>=0;i--) g.lineTo(...R[i]); g.closePath(); g.fill(); }

// drawing lines: object borders, depth jumps, creases and strong changes of value, thinned and chained into polylines
function edges(S,T,{tone=0.2,crease=0.75,min=9}={}){
  const {w,h,n}=S, E=new Float32Array(n), kind=new Uint8Array(n);
  const G=box(Float32Array.from(T),w,h,Math.max(1,Math.round(1.4*S.u))), mag=new Float32Array(n), dir=new Uint8Array(n);
  for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++){ const i=y*w+x, gx=G[i+1-w]+2*G[i+1]+G[i+1+w]-G[i-1-w]-2*G[i-1]-G[i-1+w], gy=G[i+w-1]+2*G[i+w]+G[i+w+1]-G[i-w-1]-2*G[i-w]-G[i-w+1];
    mag[i]=Math.hypot(gx,gy)/4; const a=Math.abs(gx), b=Math.abs(gy); dir[i]=b<a*0.414?0:a<b*0.414?2:(gx*gy>0?1:3); }
  const step=[1,w+1,w,w-1];
  for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++){ const i=y*w+x;
    for(const j of [i+1,i+w,i-1,i-w]){ const jump=(S.depth[j]-S.depth[i])/Math.max(S.depth[i],0.01);
      if(S.bg&&S.bg[i]&&S.bg[j]) continue;
      if(S.cover[i]&&S.id[i]!==S.id[j]&&(S.depth[j]>=S.depth[i])){ E[i]=Math.max(E[i],jump>0.04?1:0.7); kind[i]=jump>0.04?3:2; }
      else if(S.cover[i]&&jump>0.035+0.05*Math.hypot(S.nx[i],S.ny[i])**4){ E[i]=Math.max(E[i],0.9); kind[i]=3; }
      else if(S.cover[i]&&S.cover[j]&&S.nx[i]*S.nx[j]+S.ny[i]*S.ny[j]+S.nz[i]*S.nz[j]<crease&&(j>i)){ E[i]=Math.max(E[i],0.45); kind[i]=kind[i]||1; } }
    const d=step[dir[i]], th=tone*(1-0.45*S.focal[i]); if(!E[i]&&!(S.bg&&S.bg[i])&&mag[i]>th&&mag[i]>=mag[i-d]&&mag[i]>mag[i+d]){ E[i]=c01(mag[i]*1.6)*0.6; kind[i]=1; } }
  const used=new Uint8Array(n), lines=[], nb=[1,-1,w,-w,w+1,w-1,-w+1,-w-1];
  const walk=(i)=>{ const out=[]; let px=0, py=0; for(;;){ let best=-1, bs=-1; for(const d of nb){ const j=i+d; if(j<0||j>=n||used[j]||!E[j]) continue;
          const dx=(j%w)-(i%w), dy=(j/w|0)-(i/w|0); if(Math.abs(dx)>1) continue; const s=E[j]+0.6*(dx*px+dy*py)/Math.hypot(dx,dy); if(s>bs){ bs=s; best=j; } }
      if(best<0) return out; px=px*0.6+((best%w)-(i%w))*0.4; py=py*0.6+((best/w|0)-(i/w|0))*0.4; i=best; used[i]=1;
      for(const d of nb){ const j=i+d; if(j>=0&&j<n&&E[j]&&E[j]<=E[i]&&Math.abs(d)!==1&&Math.abs(d)!==w) used[j]||(used[j]=2); }
      out.push(i); } };
  const order=[]; for(let i=0;i<n;i++) if(E[i]) order.push(i); order.sort((a,b)=>E[b]-E[a]);
  for(const s of order){ if(used[s]) continue; used[s]=1; const a=walk(s), b=walk(s), idx=[...b.reverse(),s,...a];
    let e=0, k=0, f=0; for(const i of idx){ e+=E[i]; k=Math.max(k,kind[i]); f+=S.focal[i]; } e/=idx.length; f/=idx.length;
    if(idx.length<min*S.u*(1.6-f)*(k>1?0.7:1.5)/S.detail) continue;
    let pts=idx.map(i=>[(i%w)+0.5,(i/w|0)+0.5]);
    for(let it=0;it<3;it++) pts=pts.map((p,i)=>i&&i<pts.length-1?[(pts[i-1][0]+2*p[0]+pts[i+1][0])/4,(pts[i-1][1]+2*p[1]+pts[i+1][1])/4]:p);
    lines.push({p:pts.map(p=>[p[0]/S.k,p[1]/S.k]),idx,e,k,f}); }
  // far away: the ridges of the plan only; a flat horizon only where the sky and the water differ in value
  for(const q of S.ridges||[]){ if(q.kind==='shore') continue; const pts=[], idx=[]; let d=0, f=0;
    for(let j=0;j<q.P.length;j+=2){ const x=clamp(q.P[j]*S.k|0,0,w-1), y=clamp(q.P[j+1]*S.k|0,0,h-1), a=clamp(y-Math.round(7*S.u),0,h-1)*w+x, b=clamp(y+Math.round(7*S.u),0,h-1)*w+x, i=y*w+x;
      pts.push([q.P[j],q.P[j+1]]); idx.push(i); d+=Math.abs(G[a]-G[b]); f+=S.focal[i]; }
    if(!idx.length||(q.kind==='horizon'&&d/idx.length<0.14)) continue; lines.push({p:pts,idx,e:0.6,k:2,f:f/idx.length,ridge:true}); }
  return lines; }

const paperU=(c,m,support)=>{ const n=m.support in SUPPORTS?m.support:support; return {uPaper:rgbOf(m.paper||shade(n)),uKind:SUPPORTS[n]}; };
// the last pass: paper, the printed layer (premultiplied target), margin, cut-out on a transparent background
function press(c,S,art,{support,margin=0,mode=0,emboss=0.5,edge=1}){
  const m=c.m, cov=c.transparent&&S?cutOf(c,S):null;
  c.pass(PAPER+`uniform sampler2D uArt; ${MC.GL_CUT} uniform float uMargin, uMode, uEmb, uEdge;
  vec4 fx(vec2 uv){ vec2 p=uv*uRes/uPx; vec3 base=paper(p); vec2 px=uv*uRes; float t=tooth(p), t2=tooth(p+vec2(.9,-.9));
    float mg=uMargin*min(uRes.x,uRes.y), ed=min(min(px.x,uRes.x-px.x),min(px.y,uRes.y-px.y))+(noise(p*.11)-.5)*3.*uPx*uEdge;
    float in_=uMargin>0.?smoothstep(mg-1.,mg+1.,ed):1.;
    vec4 a=texture(uArt,uv)*in_; vec3 col=uMode<.5? base*(1.-a.a)+a.rgb*(1.+(t-.5)*.1) : mix(base,base*a.rgb/max(a.a,1e-4)/max(uPaper,vec3(.01))*uPaper*1.04,a.a);
    col*=1.+(t-t2)*uEmb*.22;
    if(uAlphaOut>.5) return vec4(col,cutout(uv,0.)); return vec4(col,1.); }`,
    {u:{...paperU(c,m,support),uMargin:c.transparent?0:(m.margin??margin),uMode:mode,uEmb:emboss,uEdge:edge},tex:{uArt:art,uCut:cov||art}}); }

// =====================================================================
//  Risograph: 2 or 3 spot inks, one drum after the other: grain or dot screen, overprint, misregistration, uneven ink.
// =====================================================================
const RISO={ // palettes: inks in the order of the drums (lightest first)
  process:['#ffd800','#ff48b0','#0078bf'], sunset:['#ffd23f','#ff4f9a','#1d5fb4'], garden:['#ffe14d','#00a06a','#f15060'], sea:['#ffb511','#00838a','#3d4a8a'],
  duo:['#ff4f9a','#2548a0'], night:['#ff6c2f','#6b3fa0','#20356b'], mono:['#2a2a33']};
function separation(inks,paper){ // for any colour, the coverage of each ink that reproduces it best once overprinted
  const G=13, L=inks.length, steps=L<3?21:11, cand=[];
  for(let k=0;k<steps**L;k++){ const d=[]; let t=k, col=[...paper]; for(let i=0;i<L;i++){ const v=(t%steps)/(steps-1); t=t/steps|0; d.push(v); for(let q=0;q<3;q++) col[q]*=1-v*(1-inks[i][q]); }
    cand.push([d,col,luma3(col),d.reduce((a,b)=>a+b,0)]); }
  const lut=new Float32Array(G*G*G*L);
  for(let r=0;r<G;r++) for(let g=0;g<G;g++) for(let b=0;b<G;b++){ const t=[r/(G-1),g/(G-1),b/(G-1)], l=luma3(t); let best=cand[0], bd=1e9;
    for(const c of cand){ const d=(c[1][0]-t[0])**2*0.5+(c[1][1]-t[1])**2*0.8+(c[1][2]-t[2])**2*0.4+(c[2]-l)**2*2.4+c[3]*0.012; if(d<bd){ bd=d; best=c; } }
    lut.set(best[0],((r*G+g)*G+b)*L); }
  return (r,g,b,out)=>{ const x=c01(r)*(G-1), y=c01(g)*(G-1), z=c01(b)*(G-1), i=Math.min(x|0,G-2), j=Math.min(y|0,G-2), k=Math.min(z|0,G-2), u=x-i, v=y-j, s=z-k;
    for(let q=0;q<L;q++) out[q]=0;
    for(let a=0;a<8;a++){ const di=a&1, dj=a>>1&1, dk=a>>2, f=(di?u:1-u)*(dj?v:1-v)*(dk?s:1-s), o=(((i+di)*G+j+dj)*G+k+dk)*L; for(let q=0;q<L;q++) out[q]+=lut[o+q]*f; } return out; }; }

registerMedium('riso',{
  params:{...COMMON,inks:'process',support:'cold',screen:'dots',regions:10,registration:1,density:1,margin:0.045,looseness:0.45},
  setup(P){ return {...P,dof:null,grade:{...(P.grade||{}),vig:0,grain:0}}; },
  look:{},
  draw(c){ const m=c.m, S=shared(c,study(c,{smooth:1.3})), {w,h,n}=S, r=c.rng('riso');
    const set=m.palette&&m.palette!=='free'?m.palette:m.inks; let inks=(Array.isArray(set)?set:RISO[set]||RISO.process).map(rgbOf); inks=inks.slice(-clamp(Math.round(+m.colors)||3,1,Math.min(3,inks.length)));
    const paper=rgbOf(m.paper||shade(m.support)), sep=separation(inks,paper), T=tones(S,{mid:0.56,local:0.55}), L=inks.length;
    // flat regions; the sky is one shape (two when it is most of the picture)
    const rgb=calm(S,flatsOf(S,T),0.35), K=clamp(Math.round(m.regions),4,24); const lbl=mass(S,cluster(S,rgb,K,r,{keep:i=>S.cover[i]}),K,{r:3,area:150});
    let sky=0; for(let i=0;i<n;i++) if(!S.cover[i]&&S.solid[i]){ lbl[i]=K; sky++; }
    const mean=means(S,lbl,K+1,rgb), out=[0,0,0];
    for(let i=0;i<n;i++) if(S.solid[i]&&isSkin(S,i)) lbl[i]=K+(T[i]>0.74?1:T[i]>0.4?2:3);
    const dens=mean.map((q,k)=>{ const l=luma3(q), col=sat3(q.map(v=>v*0.9+0.08),(k===K?1.2:1.6)*m.sat); sep(col[0],col[1],col[2],out);
      const bare=l>0.86&&Math.max(...q)-Math.min(...q)<0.2;
      return [0,1,2].map(o=>o<L?(bare?0:Math.round(out[o]*3)/3):0); });
    // skin: yellow and a light pink screen, never the full red (that stays for the hair)
    for(const [y,p] of [[0.33,0],[0.33,0.33],[0.67,0.5]]) dens.push([y,L>1?p:0,0]);
    if(S.bg){ // level ground takes two inks at most; each far plane is one shape that keeps some ink; a light rim round a dark subject
      for(let k=0;k<K;k++){ let a=0, t=0; for(let i=0;i<n;i++) if(lbl[i]===k){ t++; a+=S.level[i]; } const d=dens[k];
        if(a>t*0.5&&d[0]&&d[1]&&d[2]) d[d.indexOf(Math.min(...d))]=0; }
      let under=dens[K][L-1];
      for(let b=2;b<64;b++){ const q=[0,0,0]; let t=0; for(let i=0;i<n;i++) if(S.bg[i]===b){ t++; for(let j=0;j<3;j++) q[j]+=rgb[i*3+j]; } if(!t) continue;
        const col=sat3(q.map(v=>v/t*0.9+0.08),1.2*m.sat); sep(col[0],col[1],col[2],out); const d=[0,1,2].map(o=>o<L?Math.round(out[o]*3)/3:0);
        d[L-1]=Math.min(1,Math.max(d[L-1],under+0.33)); if(b===2) under=d[L-1]; if(d[0]&&d[1]&&d[2]) d[d.indexOf(Math.min(...d))]=0;
        for(let i=0;i<n;i++) if(S.bg[i]===b) lbl[i]=dens.length; dens.push(d); } }
    const masks=[]; for(let k=0;k<dens.length;k++){ const mask=new Float32Array(n); let cnt=0; for(let i=0;i<n;i++) if(S.solid[i]&&lbl[i]===k){ mask[i]=1; cnt++; }
      if(!cnt) continue; box(mask,w,h,Math.round(1.5*S.u)+1); for(let i=0;i<n;i++) mask[i]=mask[i]>0.3&&S.solid[i]?1:0; masks.push({k,cnt,path:shapeOf(S,mask,{blur:2,eps:1.4,wob:1.2*S.u,rng:r})}); }
    masks.sort((a,b)=>b.cnt-a.cnt);
    const tex=sheetTex(c,g=>{ g.fillStyle='#000'; g.fillRect(0,0,c.W,c.H); for(const s of masks){ g.fillStyle=css(dens[s.k]); g.fill(s.path,'evenodd'); } });
    const art=c.target('art',{fmt:'rgba8'}); c.pass('vec4 fx(vec2 uv){ return vec4(1.); }',{to:art});
    const done=Math.ceil(c.progress*L-1e-6);
    for(let q=0;q<done;q++){ const a=r()*6.283, off=(2+2.2*r())*c.px*m.registration*(q===L-1?0.4:1), rot=(r()-0.5)*0.004*m.registration;
      c.pass(FINISH+PAPER+`uniform sampler2D uDen; uniform vec3 uInk, uChan; uniform vec2 uOff; uniform float uRot, uDots, uCell, uAng, uK, uAmt;
      vec4 fx(vec2 uv){ vec2 px=uv*uRes, c=uRes*.5, d=px-c; px=c+mat2(cos(uRot),sin(uRot),-sin(uRot),cos(uRot))*d+uOff; vec2 p=px/uPx;
        float v=dot(texture(uDen,px/uRes+(vec2(noise(p*.21+uK),noise(p*.21-uK))-.5)*2.4*uPx/uRes).rgb,uChan)*uAmt;
        float band=(noise(vec2(p.x*.004+uK*7.,p.y*.045))-.5)*.13+(noise(vec2(p.x*.011,uK*3.))-.5)*.09, blot=(fbm(p*.011+uK*11.)-.5)*.22, t=tooth(p);
        float cov;
        if(uDots<.5){ vec2 g=p/(1.45*uCell); float n=hash(floor(g)+uK*31.)*.55+noise(g*1.7+uK*5.)*.45; n=smoothstep(.12,.88,n);
          cov=smoothstep(n-.3,n+.3,v*1.08-.03); cov=mix(cov,v,.45)*smoothstep(.02,.09,v); }
        else { float cl=7.5*uCell; vec2 g=mat2(cos(uAng),sin(uAng),-sin(uAng),cos(uAng))*p/cl; vec2 f=fract(g)-.5; float rad=sqrt(clamp(v,0.,1.))*.74;
          cov=1.-smoothstep(rad-1.2/(cl*uPx),rad+1.2/(cl*uPx),length(f)+(noise(p*.6)-.5)*.14); cov=mix(cov,1.,smoothstep(.88,.97,v)); cov*=step(.05,v); }
        cov*=clamp(.93+band+blot,0.,1.); cov*=1.-.75*smoothstep(.64,.82,t)*smoothstep(.45,.75,noise(p*.09+uK*2.)); cov*=1.-.4*step(.985,hash(floor(p*.8)+uK));
        cov*=finished(uv); vec3 ink=mix(vec3(1.),uInk,.94); return vec4(mix(vec3(1.),ink,clamp(cov,0.,1.)),1.); }`,
        {to:art,blend:'multiply',u:{uInk:inks[q],uChan:[q===0?1:0,q===1?1:0,q===2?1:0],uOff:[Math.cos(a)*off,Math.sin(a)*off],uRot:rot,uDots:m.screen==='dots'?1:0,
          uCell:1.15*m.size,uAng:[0.26,1.31,0.79][q],uK:q+1.37+c.seed%17,uAmt:m.density,uFocus:S.focus,...paperU(c,m,'cold')},tex:{uDen:tex}}); }
    // inked paper: the art target is a multiplier of the sheet
    const cov=c.transparent?cutOf(c,S):art;
    c.pass(PAPER+`uniform sampler2D uArt; ${MC.GL_CUT} uniform float uMargin;
    vec4 fx(vec2 uv){ vec2 px=uv*uRes, p=px/uPx; float mg=uMargin*min(uRes.x,uRes.y), ed=min(min(px.x,uRes.x-px.x),min(px.y,uRes.y-px.y))+(noise(p*.11)-.5)*4.*uPx;
      float in_=uMargin>0.?smoothstep(mg-1.,mg+1.,ed):1.; vec3 col=paper(p)*mix(vec3(1.),texture(uArt,uv).rgb,in_);
      return vec4(col,uAlphaOut>.5?cutout(uv,0.):1.); }`,{u:{...paperU(c,m,'cold'),uMargin:c.transparent?0:m.margin},tex:{uArt:art,uCut:cov}}); }
});

// =====================================================================
//  Linocut: black ink on the block, the light is carved: cuts that go around the forms, chatter in the cleared areas.
// =====================================================================
registerMedium('linocut',{
  params:{...COMMON,ink:'#17140f',second:'',support:'laid',chatter:0.6,margin:0.055,looseness:0.45},
  setup(P){ return {...P,dof:null,grade:{...(P.grade||{}),vig:0,grain:0}}; },
  look:{},
  draw(c){ const m=c.m, S=shared(c,study(c,{smooth:0.75})), {w,h,n}=S, r=c.rng('cuts'), s=1/S.k;
    const T0=tones(S,{mid:0.46,local:0.8}), T=new Float32Array(n);
    for(let i=0;i<n;i++) T[i]=c01((T0[i]-0.5)*1.18+0.5+0.06*S.focal[i]*(T0[i]-0.5));
    const soft=box(Float32Array.from(T),w,h,Math.round(2*S.u)+1), F=formField(S,{smooth:9});
    const zs=[]; for(let i=0;i<n;i+=13) if(S.cover[i]&&S.focal[i]>0.3) zs.push(S.depth[i]); zs.sort((a,b)=>a-b); const z0=zs[zs.length>>1]||1;
    const far=new Float32Array(n), grass=new Uint8Array(n), wide=box(Float32Array.from(T),w,h,Math.round(7*S.u)+1);
    for(let i=0;i<n;i++){ if(!S.cover[i]) continue; far[i]=c01((S.depth[i]/z0-1.6)/4); soft[i]=lerp(soft[i],wide[i],far[i]);
      grass[i]=S.up[i]>0.75&&S.alb[i*3+1]>S.alb[i*3]*1.08&&S.alb[i*3+1]>S.alb[i*3+2]*1.15?1:0; }
    for(let i=0;i<n;i++) if(S.cover[i]&&isSkin(S,i)) soft[i]=soft[i]>0.45?0.92:0.2+soft[i]*0.6; // a face: lit side clear, the shade cut
    if(S.bg){ const sum=[], num=[]; for(let i=0;i<n;i++){ const b=S.bg[i]; if(b){ sum[b]=(sum[b]||0)+soft[i]; num[b]=(num[b]||0)+1; } }
      // a day sky is cleared whole; each plane of far land is one carved shape of one value
      for(let i=0;i<n;i++){ const b=S.bg[i]; if(!b) continue; const v=sum[b]/num[b]; if(b===1){ if(v>0.4) soft[i]=0.93; } else soft[i]=b===2?lerp(soft[i],0.55,0.9):0.005; grass[i]=0; } }
    const tree=new Uint8Array(n); for(let i=0;i<n;i++) if(S.bg&&!S.bg[i]&&isLeaf(S,i)&&far[i]<0.3){ tree[i]=1; if(!S.level[i]){ soft[i]=soft[i]>0.8?0.3:0.01; grass[i]=0; } else soft[i]=Math.min(soft[i],0.3); }
    const F1={at:(x,y)=>{ const i=clamp(y|0,0,h-1)*w+clamp(x|0,0,w-1); if(S.cover[i]&&isSkin(S,i)) return 0.9; if(S.bg&&S.bg[i]) return 0.02; const a=S.way?S.way[i]:NaN; return a===a?a:F.at(x,y); }}; // cuts on the ground follow its plane, straight ones on a face
    const gap=i=>9*m.size/Math.sqrt(S.detail)*S.u*(1.25-0.55*S.focal[i])*(S.cover[i]?1+1.3*far[i]:1.35);
    // light areas are cleared first (a smooth shape), then the cuts draw the half tones
    const white=new Uint8Array(n); for(let i=0;i<n;i++) white[i]=S.solid[i]&&soft[i]>(S.cover[i]?0.82:0.66)?1:0;
    const lines=streamlines(S,F1,i=>!S.solid[i]||grass[i]||soft[i]>=(S.cover[i]?0.86:0.66)?0:soft[i]>0.13?gap(i):S.cover[i]&&soft[i]>0.02?gap(i)*2.1:0,r); // sparse folds in the darks of the subject
    lines.sort((a,b)=>{ const q=l=>S.focal[(l[l.length>>1][1]|0)*w+(l[l.length>>1][0]|0)]||0; return q(a)-q(b); });
    const lines2=edges(S,T,{tone:0.17,crease:0.6,min:11});
    // near dark vegetation (green, away from the subject): no small bright detail survives in it
    const plant=new Uint8Array(n); if(S.bg){ const lum=new Float32Array(n), veg=new Float32Array(n); for(let i=0;i<n;i++){ const R=S.alb[i*3], G=S.alb[i*3+1], B=S.alb[i*3+2]; veg[i]=S.cover[i]&&!S.bg[i]&&far[i]<0.3&&G>R*1.05?1:0; lum[i]=0.299*R+0.587*G+0.114*B; }
      const wv=box(Float32Array.from(veg),w,h,Math.round(8*S.u)+1); for(let i=0;i<n;i++) plant[i]=S.cover[i]&&!S.bg[i]&&!isWater(S,i)&&far[i]<0.3&&S.focal[i]<0.35&&wv[i]>0.55&&lum[i]<0.55?1:0; }
    const block=sheetTex(c,g=>{ g.clearRect(0,0,c.W,c.H);
      const farCuts=()=>{ if(!S.bg) return; const land=new Uint8Array(n), top=new Float32Array(w).fill(-1);
        for(let x=0;x<w;x++) for(let y=0;y<h;y++){ const i=y*w+x; if(S.bg[i]>=3){ land[i]=1; if(top[x]<0) top[x]=y; } }
        g.globalCompositeOperation='destination-out'; g.fill(shapeOf(S,land,{blur:2,eps:1.3}),'evenodd'); g.globalCompositeOperation='source-over';
        const span=Math.round(14*S.u)+1, crest=x=>{ let t=0, k=0; for(let d=-span;d<=span;d+=3){ const v=top[clamp(x+d,0,w-1)]; if(v>=0){ t+=v; k++; } } return k?t/k:-1; };
        for(const [off,wd] of [[7,4.2],[24,3],[46,2.2],[74,1.5]]) for(let x=-r()*40*S.u;x<w;){ const len=(30+80*r())*S.u, P=[]; for(let j=0;j<=14;j++){ const X=x+len*j/14|0; if(X<0||X>=w) continue; const t=crest(X), Y=t+off*S.u; if(t<0||!land[clamp(Y|0,0,h-1)*w+X]){ if(P.length) break; continue; } P.push([X*s,Y*s]); }
            if(P.length>3) ribbon(g,P,()=>wd*S.u*s,{taper:5,rng:r,rough:0.3}); x+=len+(8+34*r())*S.u; } };
      const nearPlants=()=>{ if(!S.bg) return; g.globalCompositeOperation='destination-out'; g.fill(shapeOf(S,plant,{blur:2,eps:1.1,wob:1.2*S.u,rng:r}),'evenodd'); g.globalCompositeOperation='source-over';
        // the lit edge (sun from the side its pixels are brighter on), then a few grouped gouges
        let l=0, rr=0, nl=0, nr=0; for(let i=0;i<n;i++){ if(!plant[i]||!plant[i]) continue; if(!plant[i-1]){ l+=S.sun[i+3]||0; nl++; } if(!plant[i+1]){ rr+=S.sun[i-3]||0; nr++; } }
        const side=l/(nl||1)>rr/(nr||1)?-1:1, step=Math.round(13*S.u)+1;
        for(let y=step;y<h-step;y+=step) for(let x=step;x<w-step;x++){ const i=y*w+x; if(!plant[i]||plant[i+side]||plant[i+side*5]) continue;
          const len=(12+18*r())*S.u, P=[0,1,2,3,4].map(j=>{ const t=j/4; return [(x-side*(3*S.u+len*t))*s,(y-len*0.45*t+6*S.u*t*t)*s]; }); ribbon(g,P,j=>5.5*S.u*s*(1-j/5),{taper:2}); }
        for(let y=0;y<h;y+=54*S.u) for(let x=0;x<w;x+=80*S.u){ const X=x+r()*50*S.u, Y=y+r()*30*S.u, i=(Y|0)*w+(X|0); if(!plant[i]||!S.level[i]||r()>0.6) continue;
          for(let b=-2;b<=2;b++){ const len=(20+14*r())*S.u*(1-0.15*Math.abs(b)), lean=b*0.32, P=[0,1,2,3,4].map(j=>{ const t=j/4; return [(X+b*6*S.u+lean*len*t*t)*s,(Y-len*t)*s]; }); ribbon(g,P,j=>4.2*S.u*s*(1-j/5),{taper:2}); } } };
      g.fill(shapeOf(S,white,{blur:2,eps:1.3,wob:1.4*S.u,rng:r}),'evenodd');
      const at=(p)=>clamp(p[1]|0,0,h-1)*w+clamp(p[0]|0,0,w-1);
      const count=Math.round(lines.length*c.progress);
      for(let k=0;k<count;k++){ const l=lines[k], base=r()*0.3+0.85, P=l.map(p=>[p[0]*s,p[1]*s]);
        const cut=j=>{ const i=at(l[j]), v=sm(0.1,0.86,soft[i]); return gap(i)*s*Math.max(Math.pow(v,1.1)*1.08,S.cover[i]?0.17:0)*base; };
        if(S.cover[at(l[l.length>>1])]){ ribbon(g,P,cut,{taper:7,rng:r,rough:0.22}); continue; }
        // the ground: separate gouge strokes, a sharp start and a long tail
        for(let a=r()*20|0;a<P.length-3;){ const len=8+(r()*34|0), part=P.slice(a,a+len), o=a, tilt=(r()-0.5)*5*S.u*s;
          ribbon(g,part.map((p,j)=>[p[0],p[1]+tilt*(j/len-0.5)]),j=>cut(o+j)*(0.65+0.7*Math.pow(1-j/part.length,0.7)),{taper:3,rng:r,rough:0.3}); a+=len+1+(r()*6|0); } }
      // (run last, below) far land: solid black, gouges parallel to its crest
      // a day sky: long thin ridges left by the gouge, closer together at the top
      if(S.bg){ g.globalCompositeOperation='destination-out';
        for(let y=10*S.u;y<h*0.5;y+=(26+90*y/h)*S.u){ for(let x=-r()*200*S.u;x<w;){ const len=(90+260*r())*S.u, P=[]; for(let j=0;j<=20;j++){ const X=x+len*j/20, Y=y+Math.sin(X/(150*S.u)+y)*2*S.u; if(X<0||X>=w) continue; const i=(Y|0)*w+(X|0); if(S.bg[i]!==1||soft[i]<0.8){ if(P.length) break; continue; } P.push([X*s,Y*s]); }
              if(P.length>3) ribbon(g,P,()=>Math.max(0.8,2.8*(1-y/(h*0.5)))*S.u*s,{taper:6,rng:r,rough:0.3}); x+=len+(20+90*r())*S.u; } }
        g.globalCompositeOperation='source-over'; }
      // grass: tufts, a few blades that leave one point, smaller with the distance
      for(let y=0;y<h;y+=17*S.u) for(let x=0;x<w;x+=21*S.u){ const X=x+(r()-0.5)*16*S.u, Y=y+(r()-0.5)*12*S.u, i=at([X,Y]); if(!grass[i]||!S.solid[i]||soft[i]<0.45||r()>c.progress*(1-0.5*far[i])) continue;
        const v=sm(0.05,0.8,soft[i]), H=(9+15*r())*S.u*(1.3-0.8*far[i]);
        for(let b=-2;b<=2;b++){ const lean=b*0.3+(r()-0.5)*0.25, len=H*(1-0.18*Math.abs(b)), P=[0,1,2,3,4].map(j=>{ const t=j/4; return [(X+b*2*S.u+lean*len*t*t)*s,(Y-len*t)*s]; });
          ribbon(g,P,j=>(1+4.5*v)*S.u*s*(1-j/5),{taper:2}); } }
      // a white contour keeps the subject off its ground
      g.strokeStyle='#fff'; g.lineJoin='round'; g.lineWidth=6.5*S.u*s; const cov=new Uint8Array(n); for(let i=0;i<n;i++) cov[i]=S.cover[i]&&S.solid[i]?1:0;
      if(S.bg) cov.set(subjectOf(S)); // outdoors the light rim goes round the things in front only
      if(c.progress>0.7) g.stroke(shapeOf(S,cov,{blur:2,eps:1,wob:1.6*S.u,rng:r}));
      // chatter: the gouge touches the ridges left in the cleared areas
      g.globalCompositeOperation='destination-out';
      const marks=Math.round(n/(150*S.u*S.u)*m.chatter*c.progress);
      for(let k=0;k<marks;k++){ const x=r()*w, y=r()*h, i=(y|0)*w+(x|0); if(!white[i]||!S.cover[i]||far[i]>0.3||S.focal[i]<0.2) continue; if(fbm(x/(60*S.u),y/(60*S.u),3.7,3)<0.56) continue;
        const a=F.at(x,y)+(r()-0.5)*0.25, L=(8+22*r())*S.u, P=[]; for(let j=0;j<=6;j++){ const t=j/6-0.5; P.push([(x+Math.cos(a)*L*t)*s,(y+Math.sin(a)*L*t)*s]); }
        ribbon(g,P,()=>(0.7+1.8*r())*S.u*s,{taper:4,rng:r,rough:0.6}); }
      // borders of the objects: a white cut between two darks, a black key line on the light
      for(const l of lines2){ if(l.ridge){ let t=0; for(const i of l.idx) t+=soft[i]; g.globalCompositeOperation=t/l.idx.length<0.42?'source-over':'destination-out';
          ribbon(g,l.p,()=>3.4*S.u*s,{taper:8,rng:r,rough:0.3}); continue; }
        if(l.k<2&&l.f<0.3) continue; { let q=0; for(const i of l.idx) q+=tree[i]; if(q>l.idx.length*0.4) continue; } if(far[l.idx[0]]>0.3&&l.idx.length<60*S.u) continue; let t=0; for(const i of l.idx) t+=soft[i]; t/=l.idx.length;
        g.globalCompositeOperation=t<0.42?'source-over':'destination-out'; if(t>0.42&&t<0.6&&l.k<3) continue;
        ribbon(g,l.p,()=>(l.k===3?6.5:2.8)*S.u*s*(0.7+0.5*l.e),{taper:8,rng:r,rough:0.3}); }
      g.globalCompositeOperation='source-over';
      farCuts(); nearPlants();
      // the focal point is carved on purpose: from the sharp picture, small lights cut out and small darks kept as key shapes
      if(c.progress>0.85){ const raw=new Float32Array(n); for(let i=0;i<n;i++) raw[i]=S.raw[i*4]*0.299+S.raw[i*4+1]*0.587+S.raw[i*4+2]*0.114;
        const wide=box(Float32Array.from(raw),w,h,Math.round(9*S.u)+1), lit=new Uint8Array(n), dk=new Uint8Array(n);
        for(let i=0;i<n;i++){ if(S.focal[i]<0.3||!S.cover[i]||tree[i]) continue; const d=raw[i]-wide[i]; lit[i]=d>0.085?1:0; dk[i]=d<-0.085?1:0; }
        g.fill(shapeOf(S,lit,{blur:1,eps:0.6}),'evenodd'); g.globalCompositeOperation='destination-out'; g.fill(shapeOf(S,dk,{blur:1,eps:0.6}),'evenodd'); g.globalCompositeOperation='source-over'; } });
    let tint=null; if(m.second){ const mid=new Uint8Array(n), big=box(Float32Array.from(T),w,h,Math.round(9*S.u)+1); for(let i=0;i<n;i++) mid[i]=S.solid[i]&&big[i]<0.72&&S.cover[i]?1:0;
      tint=shapeTex(c,shapeOf(S,mid,{blur:5,eps:3,wob:3*S.u,rng:r})); }
    const art=c.target('art');
    c.pass(PAPER+FINISH+`uniform sampler2D uCut, uTint; uniform vec3 uInk, uSecond; uniform float uHas;
    vec4 fx(vec2 uv){ vec2 p=uv*uRes/uPx; vec2 wob=(vec2(noise(p*.16),noise(p*.16+31.))-.5)*2.6+(vec2(noise(p*.7+7.),noise(p*.7+19.))-.5)*1.1;
      float cut=texture(uCut,uv+wob*uPx/uRes).a; float t=tooth(p);
      float ink=(1.-cut)*(.975-.09*smoothstep(.66,.82,t));
      ink*=1.-.55*step(.992,hash(floor(p*.55)))*step(.4,noise(p*.05)); ink*=finished(uv);
      vec4 a=vec4(uInk,1.)*ink;
      if(uHas>.5){ float s=texture(uTint,uv+vec2(3.,-2.)*uPx/uRes).a*finished(uv)*(.82+.18*fbm(p*.02)); a=a+vec4(uSecond,1.)*s*(1.-ink); }
      return a; }`,{to:art,u:{uInk:rgbOf(m.ink),uSecond:rgbOf(m.second||'#000000'),uHas:tint?1:0,uFocus:S.focus,...paperU(c,m,'laid')},tex:{uCut:block,uTint:tint||block}});
    press(c,S,art,{support:'laid',margin:0.055,emboss:0.9}); }
});

// =====================================================================
//  Screen print: a few opaque flat inks, one screen each, cut edges, a slight offset. Stencil: spray through cut sheets
//  that must hold together (bridges).
// =====================================================================
const flatsOf=(S,T)=>{ const o=new Float32Array(S.n*3); for(let i=0;i<S.n;i++){ const g=(T[i]*0.9+0.05)/Math.max(S.L[i],0.02), j=i*3;
    for(let q=0;q<3;q++) o[j+q]=c01(S.rgb[j+q]*Math.min(g,3)); } return o; };

// shadows of an illustrator: below a floor tied to the local colour, a darker and saturated version of it, never black
function colourShadows(S,rgb){ for(let i=0;i<S.n;i++){ if(!S.solid[i]) continue; const j=i*3, q=[rgb[j],rgb[j+1],rgb[j+2]], a=[S.alb[j],S.alb[j+1],S.alb[j+2]];
  // a neutral dark (tyre, iron) stays a neutral dark: no violet, a lower floor
  const c=c01((Math.max(...a)-Math.min(...a)-0.05)*6), want=clamp(luma3(a)*0.62,0.19+0.08*c,0.46), l=luma3(q); if(l>=want) continue;
  let b=sat3(mix3(a,[0.34,0.26,0.62],0.22*c),1+0.45*c); const g=want/Math.max(luma3(b),0.05); b=b.map(v=>c01(v*g));
  const o=mix3(q,b,c01((want-l)/want*1.8)); for(let k=0;k<3;k++) rgb[j+k]=o[k]; } return rgb; }

// the sky of a landscape is one flat colour: its glow would otherwise be cut into a hard wedge (a moon or a cloud that stands out stays)
function flatSky(S,rgb,open=airOf(S).open){ if(!open) return; const q=[0,0,0]; let t=0; for(let i=0;i<S.n;i++) if(!S.cover[i]){ for(let o=0;o<3;o++) q[o]+=rgb[i*3+o]; t++; }
  for(let i=0;i<S.n;i++) if(!S.cover[i]&&Math.abs(luma3([rgb[i*3],rgb[i*3+1],rgb[i*3+2]])-luma3(q)/t)<0.3) for(let o=0;o<3;o++) rgb[i*3+o]=q[o]/t; }

// one colour per wall face (same object, same direction, same local colour): the local colour, darker in shade
function flatFaces(S,rgb,T){ const A=new Map(), at=new Array(S.n);
  for(let i=0;i<S.n;i++){ if(!S.cover[i]||Math.abs(S.up[i])>0.25) continue; const j=i*3, a=[S.alb[j],S.alb[j+1],S.alb[j+2]];
    const key=[S.id[i],Math.round(S.nx[i]*4),Math.round(S.nz[i]*4),...a.map(v=>Math.round(v*6))].join(); let f=A.get(key); if(!f) A.set(key,f=[0,0,0,0,0,0]);
    f[0]+=a[0]; f[1]+=a[1]; f[2]+=a[2]; f[3]+=S.L[i]; f[4]+=T[i]; f[5]++; at[i]=f; }
  for(let i=0;i<S.n;i++){ const f=at[i]; if(!f||f[5]<S.n*0.004) continue; const a=[f[0]/f[5],f[1]/f[5],f[2]/f[5]];
    const g=clamp(f[3]/f[5]/Math.max(luma3(a),0.05),0.62,1.12); for(let k=0;k<3;k++) rgb[i*3+k]=c01(a[k]*g); T[i]=f[4]/f[5]; }
  return rgb; }

// the ids of the wide vertical surfaces behind the subject (walls): no spot black there, a faint shadow would read as a stain
function backdrops(S){ const A=new Map(); for(let i=0;i<S.n;i++){ if(!S.cover[i]) continue; let a=A.get(S.id[i]); if(!a) A.set(S.id[i],a=[0,0,0,0]);
    const x=i%S.w, y=i/S.w|0; a[0]++; a[1]+=S.focal[i]; a[2]+=S.up[i]; if(!x||!y||x===S.w-1||y===S.h-1) a[3]++; }
  return new Set([...A].filter(([,a])=>a[0]>S.n*0.08&&a[1]/a[0]<0.35&&a[2]/a[0]<0.5&&a[3]>(S.w+S.h)*0.12).map(([id])=>id)); }

// drops the small isolated shadow areas of a light surface away from the focal point (soft folds would be hard spots)
function dropSpots(S,mask){ const {w,n}=S, seen=new Uint8Array(n), stack=[];
  for(let s=0;s<n;s++){ if(!mask[s]||seen[s]) continue; const area=[]; let light=0, foc=0; seen[s]=1; stack.push(s);
    while(stack.length){ const i=stack.pop(); area.push(i); light+=luma3([S.alb[i*3],S.alb[i*3+1],S.alb[i*3+2]]); foc+=S.focal[i];
      for(const j of [i%w?i-1:-1,i%w<w-1?i+1:-1,i-w,i+w]) if(j>=0&&j<n&&mask[j]&&!seen[j]){ seen[j]=1; stack.push(j); } }
    if(area.length<n*0.012&&light/area.length>0.65&&foc/area.length<0.25) for(const i of area) mask[i]=0; }
  return mask; }

// a wide level surface at the far end of a landscape, lit by the sky: water
function isWater(S,i){ return S.cover[i]&&Math.abs(S.up[i])>0.97&&S.alb[i*3+2]>S.alb[i*3]*1.15&&S.alb[i*3+2]>=S.alb[i*3+1]*0.92; }

// bare skin of a face or a hand near the focal point, told by its local colour
const isSkin=(S,i)=>{ const r=S.alb[i*3], g=S.alb[i*3+1], b=S.alb[i*3+2];
  return S.cover[i]&&S.focal[i]>0.15&&r>0.55&&g>0.38&&r-g>0.1&&r-g<0.38&&g-b>0.03&&g-b<0.2; };

// an open landscape (sky plus far ground): how far each pixel is, to step the values by depth
function airOf(S){ const zs=[]; for(let i=0;i<S.n;i+=13) if(S.cover[i]&&S.focal[i]>0.3) zs.push(S.depth[i]); zs.sort((a,b)=>a-b);
  const z0=zs[zs.length>>1]||1, far=new Float32Array(S.n); let sky=0, deep=0;
  for(let i=0;i<S.n;i++){ if(!S.cover[i]){ sky++; continue; } far[i]=c01((S.depth[i]/z0-1.6)/4); if(far[i]>0.3) deep++; }
  return {far, open:sky>S.n*0.12&&deep>S.n*0.035}; }
const isLeaf=(S,i)=>S.cover[i]&&S.alb[i*3+1]>S.alb[i*3]*1.06&&S.alb[i*3+1]>S.alb[i*3+2]*1.08;
const isSnow=(S,i)=>{ const r=S.alb[i*3], g=S.alb[i*3+1], b=S.alb[i*3+2]; return S.cover[i]&&Math.min(r,g,b)>0.68&&Math.max(r,g,b)-Math.min(r,g,b)<0.16; };
// darker near woods, hazed distance, snow kept white, a light sky
function steps(S,T,rgb,{sky,skyK=0.5,haze=[0.66,0.76,0.86],hazeK=0.5,pine=[0.09,0.21,0.17],pineK=0.75}){ const A=airOf(S); if(!A.open) return A;
  let lum=0, ns=0; for(let i=0;i<S.n;i++) if(!S.cover[i]){ lum+=S.L[i]; ns++; }
  if(lum<ns*0.52) return {far:A.far,open:false}; // a night or a dusk keeps its sky and its own values
  for(let i=0;i<S.n;i++){ const j=i*3, mixIn=(c,k)=>{ for(let q=0;q<3;q++) rgb[j+q]=lerp(rgb[j+q],c[q],k); };
    if(!S.cover[i]){ mixIn(sky,skyK); continue; }
    if(isSnow(S,i)){ if(T[i]>0.5) mixIn([0.97,0.96,0.92],0.7); continue; }
    if(isLeaf(S,i)&&T[i]<0.5) mixIn(pine,pineK*(1-0.6*A.far[i]));
    mixIn(haze,hazeK*A.far[i]); }
  return A; }

// a wide quiet backdrop (wall, table cloth far from the eye) is one flat colour, not blotches that follow a faint gradient
function calm(S,rgb,lift=0){ const A=new Map();
  for(let i=0;i<S.n;i++){ let a=A.get(S.id[i]); if(!a) A.set(S.id[i],a=[0,0,0,0,0,0,0,0,0]); a[8]+=S.cover[i]?S.up[i]:0; const l=S.L[i], x=i%S.w, y=i/S.w|0; if(!x||!y||x===S.w-1||y===S.h-1) a[7]++; a[0]+=rgb[i*3]; a[1]+=rgb[i*3+1]; a[2]+=rgb[i*3+2]; a[3]++; a[4]+=l; a[5]+=l*l; a[6]+=S.focal[i]; }
  const flat=new Map(); for(const [id,a] of A) if(a[7]>(S.w+S.h)*0.12&&a[3]>S.n*0.08&&a[6]/a[3]<0.35&&a[8]/a[3]<0.5&&Math.sqrt(Math.max(0,a[5]/a[3]-(a[4]/a[3])**2))<0.1) { const q=[a[0]/a[3],a[1]/a[3],a[2]/a[3]]; flat.set(id,luma3(q)<0.42?q.map(v=>lerp(v,0.82,lift)):q); }
  for(let i=0;i<S.n;i++){ const q=flat.get(S.id[i]); if(!q) continue; const k=0.85*(1-S.focal[i]); for(let j=0;j<3;j++) rgb[i*3+j]=lerp(rgb[i*3+j],q[j],k); }
  return rgb; }

registerMedium('screenprint',{
  params:{...COMMON,support:'smooth',registration:1,margin:0.05,sat:1.3},
  setup(P){ return {...P,dof:null,grade:{...(P.grade||{}),vig:0,grain:0}}; },
  look:{},
  draw(c){ const m=c.m, S=study(c,{smooth:1.1}), r=c.rng('screen'), T=tones(S,{mid:0.5,local:0.6}), rgb=calm(S,flatsOf(S,T));
    // a dark subject on a dark sky: the sky is printed lighter
    let ls=0, ns=0, lc=0, nc=0; for(let i=0;i<S.n;i++){ if(S.cover[i]){ lc+=T[i]; nc++; } else { ls+=T[i]; ns++; } }
    if(ns&&nc&&Math.abs(ls/ns-lc/nc)<0.28) for(let i=0;i<S.n;i++) if(!S.cover[i]) for(let q=0;q<3;q++) rgb[i*3+q]=lerp(rgb[i*3+q],[0.86,0.80,0.68][q],0.55);
    { const A=new Map(); for(let i=0;i<S.n;i++){ if(!S.cover[i]) continue; let a=A.get(S.id[i]); if(!a) A.set(S.id[i],a=[0,0,0,0,0]); for(let q=0;q<3;q++) a[q]+=rgb[i*3+q]; a[3]++; a[4]+=S.focal[i]; }
      for(let i=0;i<S.n;i++){ const a=A.get(S.id[i]); if(a&&a[4]/a[3]>0.35) for(let q=0;q<3;q++) rgb[i*3+q]=lerp(rgb[i*3+q],a[q]/a[3],0.3*S.focal[i]); } }
    const air=steps(S,T,rgb,{sky:[0.80,0.90,0.90]}), K=clamp(isInks(m.palette)?m.palette.length:Math.round(+m.colors)||(air.open?11:8),2,12);
    const lbl=mass(S,cluster(S,rgb,K,r),K,air.open?{r:4,area:260}:{r:3,area:130});
    const inks=isInks(m.palette)?m.palette.map(rgbOf).sort((a,b)=>luma3(b)-luma3(a)):means(S,lbl,K,rgb).map(q=>snap(m.palette,sat3(q,m.sat)));
    if(!isInks(m.palette)) [0.2,0.36].forEach((top,j)=>{ const k=K-1-j, l=luma3(inks[k]); if(k>0&&l>top) inks[k]=inks[k].map(v=>v*top/l); });
    if(!isInks(m.palette)){ for(let i=0;i<S.n;i++) if(S.solid[i]&&isSkin(S,i)) lbl[i]=K+(T[i]>0.45?0:1);
      inks.push(snap(m.palette,[0.96,0.80,0.66]),snap(m.palette,[0.84,0.57,0.47])); }
    const N=inks.length, art=c.target('art',{fmt:'rgba8'}), done=Math.ceil(c.progress*N-1e-6);
    for(let k=0;k<done;k++){ if(!lbl.some(v=>v>=k)) break; const mask=new Uint8Array(S.n); for(let i=0;i<S.n;i++) mask[i]=S.solid[i]&&lbl[i]>=k?1:0;
      const tex=shapeTex(c,shapeOf(S,mask,{blur:2.4,eps:1.5,wob:0.8*S.u,rng:r})), a=r()*6.283, off=(2+2.6*r())*c.px*m.registration*(k?1:0);
      c.pass(FINISH+`uniform sampler2D uM; uniform vec3 uInk; uniform vec2 uOff; uniform float uK;
      vec4 fx(vec2 uv){ vec2 q=uv+uOff/uRes, p=q*uRes/uPx; q+=(vec2(noise(p*.42+uK),noise(p*.42-uK))-.5)*1.3*uPx/uRes;
        float a=texture(uM,q).a; vec3 ink=uInk*(1.+(fbm(p*.014+uK)-.5)*.09+(noise(p*.55)-.5)*.06+(noise(vec2(p.x*.006,p.y*.09)+uK)-.5)*.05);
        a*=1.-.7*step(.993,hash(floor(p*.75)+uK)); a*=finished(uv)*(uK>1.5?.93:1.); return vec4(ink,1.)*a; }`,
        {to:art,blend:'over',u:{uInk:inks[k],uOff:[Math.cos(a)*off,Math.sin(a)*off],uK:k*3.1+1,uFocus:S.focus},tex:{uM:tex}}); }
    press(c,S,art,{support:'smooth',margin:0.05,emboss:0.35,edge:0}); }
});

function bridges(S,mask,rng,width){ // every island left inside the ink (a piece of the stencil sheet) is tied to the rest
  const {w,h,n}=S, seen=new Uint8Array(n), stack=[], min=260*S.u*S.u, cuts=[];
  for(let start=0;start<n;start++){ if(seen[start]||mask[start]) continue; const comp=[]; let border=false; stack.push(start); seen[start]=1;
    while(stack.length){ const i=stack.pop(), x=i%w, y=i/w|0; comp.push(i); if(x===0||y===0||x===w-1||y===h-1) border=true;
      for(const j of [x>0?i-1:-1,x<w-1?i+1:-1,y>0?i-w:-1,y<h-1?i+w:-1]) if(j>=0&&!seen[j]&&!mask[j]){ seen[j]=1; stack.push(j); } }
    if(border) continue; if(comp.length<min){ for(const i of comp) mask[i]=1; continue; }
    const inside=new Set(comp), found=[];
    for(let t=0;t<comp.length;t+=Math.max(1,comp.length/160|0)){ const x0=comp[t]%w, y0=comp[t]/w|0;
      for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0],[0.7,-0.7],[-0.7,-0.7]]){ let x=x0, y=y0, d=0, ink=0, from=null;
        for(;d<220*S.u;d++){ x+=dx; y+=dy; const i=(y|0)*w+(x|0); if(x<0||y<0||x>=w||y>=h) break; if(mask[i]){ if(!ink) from=[x-dx*2,y-dy*2]; ink++; } else if(ink){ if(!inside.has(i)) break; ink=0; from=null; } }
        if(ink&&from&&ink<46*S.u) found.push({from,to:[x+dx*2,y+dy*2],len:ink,a:Math.atan2(dy,dx)}); } }
    found.sort((a,b)=>a.len-b.len); if(!found.length) continue; const first=found[0]; cuts.push(first);
    const second=found.find(f=>Math.cos(f.a-first.a)<-0.3&&f.len<first.len*3+20); if(second) cuts.push(second); }
  for(const b of cuts){ const L=Math.hypot(b.to[0]-b.from[0],b.to[1]-b.from[1]), R=Math.max(1.5,width*S.u/2);
    for(let t=0;t<=L;t++){ const cx=lerp(b.from[0],b.to[0],t/L), cy=lerp(b.from[1],b.to[1],t/L);
      for(let y=Math.floor(cy-R);y<=cy+R;y++) for(let x=Math.floor(cx-R);x<=cx+R;x++) if(x>=0&&y>=0&&x<w&&y<h&&(x-cx)**2+(y-cy)**2<=R*R) mask[y*w+x]=0; } }
  return mask; }

// a cut sheet has no crumbs: what is smaller than 'min' pixels of the working grid is dropped, in the focus too
function crumbs(S,mask,min){ const {w,h,n}=S, seen=new Uint8Array(n), stack=[];
  for(let start=0;start<n;start++){ if(seen[start]||!mask[start]) continue; const comp=[]; stack.push(start); seen[start]=1;
    while(stack.length){ const i=stack.pop(), x=i%w, y=i/w|0; comp.push(i);
      for(const j of [x>0?i-1:-1,x<w-1?i+1:-1,y>0?i-w:-1,y<h-1?i+w:-1]) if(j>=0&&!seen[j]&&mask[j]){ seen[j]=1; stack.push(j); } }
    if(comp.length<min) for(const i of comp) mask[i]=0; }
  return mask; }

// water is cut open in level bars, wider apart towards the viewer, with a bare line under the horizon: neither the sky nor the ground
function ripples(S,mask,water,rng){ const {w,h}=S, a=rng()*6.283;
  for(let x=0;x<w;x++){ let top=-1; for(let y=0;y<h;y++){ const i=y*w+x; if(!water(i)) continue; if(top<0) top=y;
      // one flat shape with a few long reflections: many short strokes read as dashes or snow
      const d=(y-top)/S.u, step=38+d*0.45, band=d/step+0.12*Math.sin(x/(120*S.u)+a+d*0.02), k=Math.floor(band);
      if(d<3.5||(k>0&&band-k<0.12&&Math.sin(x/(150*S.u)+k*2.4+a)>0.25)) mask[i]=0; } }
  return mask; }

// a subject on light ground floats in two tones: the ground along its lowest points takes the dark sheet
function contact(S,mask){ const {w,h}=S, sub=subjectOf(S,0.05), low=new Map();
  for(let x=0;x<w;x++) for(let y=h-1;y>=0;y--) if(sub[y*w+x]){ low.set(x,y); break; }
  if(low.size<w*0.08||[...low.values()].some(y=>y>h*0.95)) return;
  const hull=[]; for(const p of low){ while(hull.length>1){ const [a,b]=hull.slice(-2); if((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])<0) break; hull.pop(); } hull.push(p); }
  for(let k=1;k<hull.length;k++){ const [a,b]=hull.slice(k-1,k+1); for(let x=a[0];x<=b[0];x++){ const t=(x-a[0])/(b[0]-a[0]||1), base=a[1]+(b[1]-a[1])*t;
      for(let y=Math.max(0,Math.round(base-30*S.u));y<Math.min(h,base+9*S.u);y++){ const i=y*w+x; if(!sub[i]&&S.level[i]&&y>=(low.get(x)??0)-4*S.u) mask[i]=1; } } } }

registerMedium('stencil',{
  params:{...COMMON,ink:'#1a171a',mid:'#c23b2a',light:'#efe8da',support:'kraft',bridge:7,overspray:0.6,drips:0.35,looseness:0.55},
  setup(P){ return {...P,dof:null,grade:{...(P.grade||{}),vig:0,grain:0}}; },
  look:{},
  draw(c){ const m=c.m, S=shared(c,study(c,{smooth:1.25})), r=c.rng('stencil'), T=tones(S,{mid:0.47,local:0.9});
    const soft=box(Float32Array.from(T),S.w,S.h,Math.round(2*S.u)+1), L=clamp(Math.round(+m.colors)||3,1,3), light=c.transparent||luma3(rgbOf(m.paper||shade(m.support in SUPPORTS?m.support:'kraft')))<0.82;
    // tones of each sheet: the light one (highlights), the middle one, the key (darkest, sprayed last)
    const bg=new Uint8Array(S.n); for(let i=0;i<S.n;i++) bg[i]=S.cover[i]&&S.solid[i]?1:0;
    let fill=0; for(let i=0;i<S.n;i++) fill+=bg[i]; const full=fill>S.n*0.92; // an interior fills the frame: tones alone separate
    const halo=new Uint8Array(S.n), R=Math.max(4,Math.round(16*S.u*m.size));
    for(let y=R;y<S.h-R;y++) for(let x=R;x<S.w-R;x++){ const i=y*S.w+x; if(soft[i]>0.38) continue;
      for(let a=0;a<16;a++){ const d=a<8?R:R>>1, j=i+Math.round(Math.sin(a*0.7854)*d)*S.w+Math.round(Math.cos(a*0.7854)*d);
        if(S.focal[j]>0.05&&S.depth[j]<S.depth[i]*0.96&&soft[j]<0.45){ halo[i]=1; break; } } }
    // outdoors: a day sky is sprayed light, far land is one shape of the middle sheet, far water stays light; a light rim round a dark subject
    let day=false; if(S.bg){ let t=0, k=0; for(let i=0;i<S.n;i++) if(S.bg[i]===1){ t+=soft[i]; k++; } day=k>0&&t/k>0.4&&light;
      const ring=ringOf(S,subjectOf(S,0.3),Math.round(14*S.u*m.size)+1); for(let i=0;i<S.n;i++) if(ring[i]&&soft[i]<0.45) halo[i]=1; }
    const sky=i=>day&&S.bg[i]===1, land=i=>S.bg&&S.bg[i]>=3&&L>1;
    const water=i=>day&&(S.bg[i]===2||(!S.bg[i]&&isWater(S,i))), ground=i=>day&&!S.bg[i]&&!water(i)&&(S.level[i]||(S.up[i]>0.75&&isLeaf(S,i)));
    // a road or a paved square: one wide grey level patch, sprayed light so that it stands apart from the ground beside it
    const paved=new Uint8Array(S.n); if(day){ for(let i=0;i<S.n;i++){ const R=S.alb[i*3], G=S.alb[i*3+1], B=S.alb[i*3+2];
        paved[i]=!S.bg[i]&&S.level[i]&&!water(i)&&Math.max(R,G,B)-Math.min(R,G,B)<0.1&&0.299*R+0.587*G+0.114*B<0.42?1:0; }
      crumbs(S,paved,S.n*0.03); }
    const foliage=i=>day&&!S.bg[i]&&!ground(i)&&isLeaf(S,i);
    const hair=i=>{ if(S.bg||!S.cover[i]||S.focal[i]<0.12) return false; const R=S.alb[i*3], G=S.alb[i*3+1], B=S.alb[i*3+2]; return R>G*1.3&&R>B*1.3&&0.299*R+0.587*G+0.114*B<0.45&&R-G>0.08&&!isSkin(S,i); };
    const sheets=[];
    if(L>2&&light) sheets.push({col:rgbOf(m.light),test:i=>water(i)||paved[i]||sky(i)||(!land(i)&&!ground(i)&&!foliage(i)&&(!(S.bg&&S.bg[i]===2)&&soft[i]>0.66&&(bg[i]||full)))});
    if(L>1) sheets.push({col:rgbOf(m.mid),test:i=>land(i)||(!paved[i]&&!sky(i)&&!hair(i)&&!water(i)&&!ground(i)&&!foliage(i)&&!(S.bg&&S.bg[i]===2)&&soft[i]<0.56&&(bg[i]||soft[i]<0.4))});
    sheets.push({col:rgbOf(m.ink),test:i=>paved[i]?soft[i]<0.12&&!halo[i]:!land(i)&&!sky(i)&&(hair(i)?soft[i]<0.85:foliage(i)?soft[i]<0.8:!water(i)&&soft[i]<(S.level&&(S.level[i]||ground(i))?0.19:0.3)+(L===1?0.18:0)&&!(L>1&&halo[i]))});
    const art=c.target('art',{fmt:'rgba8'}), done=Math.ceil(c.progress*sheets.length-1e-6);
    for(let k=0;k<done;k++){ const sh=sheets[k]; let mask=new Uint8Array(S.n); for(let i=0;i<S.n;i++) mask[i]=S.solid[i]&&sh.test(i)?1:0;
      mask=mass(S,mask,2,{r:3.5,area:sh.col[0]>0.8?1100:520}); mask=bridges(S,crumbs(S,mask,170*S.u*S.u*m.size),r,m.bridge*m.size);
      if(day&&sh.col[0]>0.8) ripples(S,mask,water,r);
      if(day&&k===done-1) contact(S,mask);
      const tex=shapeTex(c,shapeOf(S,mask,{blur:1.6,eps:1.6,round:S.loose<0.3,rng:r})), off=[(r()-0.5)*7*c.px,(r()-0.5)*7*c.px];
      c.pass(FINISH+PAPER+`uniform sampler2D uM; uniform vec3 uInk; uniform vec2 uOff; uniform float uK, uSpray, uDrip;
      vec4 fx(vec2 uv){ vec2 q=uv+uOff/uRes, p=q*uRes/uPx; float a=texture(uM,q).a;
        float halo=textureLod(uM,q+(vec2(hash(floor(p*.7)),hash(floor(p*.7)+9.))-.5)*14.*uPx/uRes,log2(max(uPx*5.,1.))).a;
        float speck=step(1.-halo*.55*uSpray,hash(floor(p*.62)+uK))*(1.-a);
        float wide=textureLod(uM,q,log2(max(uPx*34.,1.))).a, dens=.9+.1*wide+(fbm(p*.008+uK)-.5)*.3;
        float t=tooth(p); float ink=a*clamp(dens-.34*smoothstep(.6,.8,t)-.2*step(.8,hash(floor(p*.9)+uK*3.))*(1.-wide),0.,1.)+speck*.7;
        // drips: each hangs from the first paint edge above it, its own place, width and length, a bead at the end
        float col=floor(p.x/17.), pick=step(1.-.2*uDrip,hash(vec2(col,uK)));
        if(pick>0.){ float h1=hash(vec2(uK,col)), wd=1.1+2.9*pow(hash(vec2(col,uK+3.)),2.), len=(16.+200.*h1*h1)*uDrip*(.6+.18*wd);
          float dx=abs(p.x-(col*17.+4.5+8.*hash(vec2(col,uK+7.))));
          if(dx<wd*1.5){ float x=q.x, d=-1.;
            for(int i=1;i<=48;i++){ float e=len*float(i)/48.; vec2 up=vec2(x,q.y+e*uPx/uRes.y); if(texture(uM,up).a>.5){ if(textureLod(uM,up,log2(max(uPx*9.,1.))).a>.42) d=e; break; } }
            if(d>0.){ float k=d/len, half_=wd*(1.-.4*smoothstep(0.,.55,k)+.6*smoothstep(.72,.9,k)*(1.-smoothstep(.93,1.,k)));
              ink=max(ink,.93*(1.-smoothstep(half_-.6,half_+.6,dx))); } } }
        ink*=finished(uv); return vec4(uInk*(1.+(t-.5)*.16),1.)*clamp(ink,0.,1.); }`,
        {to:art,blend:'over',u:{uInk:sh.col,uOff:off,uK:k*5.7+2,uSpray:m.overspray,uDrip:m.drips,uFocus:S.focus,...paperU(c,m,'kraft')},tex:{uM:tex}}); }
    press(c,S,art,{support:'kraft',emboss:0.25}); }
});

// =====================================================================
//  Comic: flat local colours, one cel shadow, spotted blacks, a controlled dot screen, an ink line of varying weight.
// =====================================================================
registerMedium('comic',{
  params:{...COMMON,support:'newsprint',paper:'#f3eddc',line:1,blacks:0.13,dots:0.7,margin:0.028,sat:1.3,looseness:0.35},
  setup(P){ return {...P,dof:null,fog:(P.fog||0)*0.5,grade:{...(P.grade||{}),vig:0,grain:0}}; },
  look:{},
  draw(c){ const m=c.m, S=shared(c,study(c,{smooth:1})), {w,h,n}=S, r=c.rng('comic'), s=1/S.k, T=tones(S,{mid:0.5,local:0.55});
    // local colour: the colour of the object without its light; the sky keeps the one of the picture
    const loc=new Float32Array(n*3); for(let i=0;i<n;i++){ const j=i*3; for(let q=0;q<3;q++) loc[j+q]=S.cover[i]?S.alb[j+q]*0.82+S.rgb[j+q]*0.18:S.rgb[j+q]; }
    flatSky(S,loc);
    const K=clamp(Math.round(+m.colors)||12,3,20), lbl=mass(S,cluster(S,loc,K,r,{lw:1}),K,{r:2.5,area:110});
    // colour of each region: its local colour, tinted by the light of the scene (what keeps a mood), then lifted and saturated
    const mean=means(S,lbl,K,loc), lit=means(S,lbl,K,S.rgb);
    const flat=mean.map((q,k)=>{ const l=luma3(q), t=lit[k], tl=Math.max(luma3(t),0.04), tint=t.map(v=>v/tl*l); return snap(m.palette,sat3(mix3(q,tint,0.4).map(v=>0.08+v*0.95),m.sat)); });
    const rel=new Float32Array(n), base=lbl.reduce((a,k,i)=>{ a[k]+=T[i]; a[K+k]++; return a; },new Float64Array(2*K));
    for(let i=0;i<n;i++) rel[i]=T[i]-base[lbl[i]]/Math.max(base[K+lbl[i]],1);
    const soft=box(Float32Array.from(T),w,h,Math.round(2*S.u)+1), relS=box(rel,w,h,Math.round(4*S.u)+1);
    // cel shadow: what is darker than its own region, or out of the sun and dark
    const sorted=Float32Array.from(soft.filter((_,i)=>i%11===0)).sort(), pct=p=>sorted[clamp(p*sorted.length|0,0,sorted.length-1)];
    const walls=backdrops(S), tb=pct(m.blacks), ts=pct(0.46), shade=new Uint8Array(n), black=new Uint8Array(n), hi=new Uint8Array(n), dot=new Float32Array(n);
    for(let i=0;i<n;i++){ if(!S.solid[i]) continue; const cov=S.cover[i];
      shade[i]=cov&&(relS[i]<-0.075||(S.sun[i]<0.35&&soft[i]<ts))?1:0;
      black[i]=cov&&!walls.has(S.id[i])&&soft[i]<Math.min(tb,0.26)*(1-0.3*S.focal[i])?1:0;
      hi[i]=cov&&relS[i]>0.14&&soft[i]>0.7?1:0;
      dot[i]=shade[i]?sm(ts,tb,soft[i]):0; }
    const clean=(q,a)=>mass(S,q,2,{r:3,area:a});
    const sh=dropSpots(S,clean(shade,140)), bk=clean(black,90), hl=clean(hi,60);
    const lines=edges(S,T,{tone:0.2,crease:0.55,min:10});
    const flats=sheetTex(c,(g,cv)=>{ g.lineJoin='round'; for(let k=0;k<K;k++){ const mask=new Uint8Array(n); let any=0; for(let i=0;i<n;i++){ mask[i]=S.solid[i]&&lbl[i]===k?1:0; any+=mask[i]; }
        if(!any) continue; const p=shapeOf(S,mask,{blur:1.6,eps:0.9}); g.fillStyle=g.strokeStyle=css(flat[k]); g.lineWidth=2.6*s*S.u+1; g.fill(p,'evenodd'); g.stroke(p); } });
    const shadow=shapeTex(c,shapeOf(S,sh,{blur:2.5,eps:1.3})), blacks=sheetTex(c,g=>{ g.fill(shapeOf(S,bk,{blur:2,eps:1.3}),'evenodd'); });
    const light=shapeTex(c,shapeOf(S,hl,{blur:2,eps:1.1}));
    const dots=dataTex(c,w,h,(i,d,j)=>{ d[j]=d[j+1]=d[j+2]=dot[i]*255; });
    const ink=sheetTex(c,g=>{ const count=c.progress<0.5?Math.round(lines.length*c.progress*2):lines.length, sun=c.light.sun, v=c.view;
      const sx=v[0]*sun[0]+v[4]*sun[1]+v[8]*sun[2], sy=-(v[1]*sun[0]+v[5]*sun[1]+v[9]*sun[2]), sl=Math.hypot(sx,sy)||1;
      for(let k=0;k<count;k++){ const l=lines[k], a=l.idx[0], b=l.idx[l.idx.length-1], mid=l.idx[l.idx.length>>1];
        // thicker on the silhouette and on the side turned away from the light
        const nx=(b/w|0)-(a/w|0), ny=(a%w)-(b%w), away=Math.abs(nx*sx+ny*sy)/((Math.hypot(nx,ny)||1)*sl), dark=1-soft[mid];
        const base=(l.k===3?4.6:l.k===2?2.7:1.7)*m.line*(0.7+0.3*away+0.45*dark)*(1+0.2*l.f)*(S.cover[mid]?1:0.6);
        if(l.k===1&&l.f<0.15&&l.idx.length<30*S.u) continue;
        ribbon(g,l.p,()=>base*S.u*s,{taper:Math.min(14,l.p.length/3+1),rng:r,rough:0.18}); } });
    const art=c.target('art');
    c.pass(FINISH+`uniform sampler2D uFlat, uSh, uBk, uHi, uDot, uInkT; uniform vec3 uPaperC; uniform float uDots, uCell, uStage;
    vec4 fx(vec2 uv){ vec2 p=uv*uRes/uPx; vec2 reg=vec2(1.6,-1.1)*uPx/uRes;
      vec4 f=texture(uFlat,uv+reg); vec3 col=uPaperC; float a=0.;
      if(uStage>.5){ col=f.rgb/max(f.a,1e-4)*(uPaperC*.3+.72); col*=1.+(fbm(p*.02)-.5)*.05; a=f.a;
        float s=texture(uSh,uv).a; col=mix(col,col*vec3(.62,.56,.74),s);
        float hl=texture(uHi,uv).a; col=mix(col,mix(col,uPaperC,.55),hl);
        vec2 g=mat2(.707,.707,-.707,.707)*p/uCell; vec2 q=fract(g)-.5; float d=texture(uDot,uv).r*uDots;
        float rad=sqrt(clamp(d,0.,1.))*.6, aa=1./(uCell*uPx); col=mix(col,col*vec3(.42,.36,.55),(1.-smoothstep(rad-aa,rad+aa,length(q)))*step(.06,d)*s); }
      vec3 black=vec3(.07,.06,.09);
      if(uStage>1.5){ float b=texture(uBk,uv).a; col=mix(col,black,b); a=max(a,b); }
      float line=texture(uInkT,uv+(vec2(noise(p*.3),noise(p*.3+9.))-.5)*1.1*uPx/uRes).a; col=mix(col,black,line*(.97-.1*smoothstep(.6,.8,noise(p*.5)))); a=max(a,line);
      if(uStage<.5){ col=mix(uPaperC,vec3(.25,.42,.75),line*.6); }
      float fin=finished(uv); if(fin<1.){ col=mix(mix(uPaperC,vec3(.3,.45,.75),line*.55),col,fin); }
      a=max(a,line); return vec4(col*a,a); }`,{to:art,u:{uPaperC:rgbOf(m.paper),uDots:m.dots,uCell:8*m.size,uStage:c.progress<0.5?0:c.progress<0.75?1:c.progress<0.999?1.6:2,uFocus:S.focus},
        tex:{uFlat:flats,uSh:shadow,uBk:blacks,uHi:light,uDot:dots,uInkT:ink}});
    const cov=c.transparent?cutOf(c,S):art;
    c.pass(PAPER+`uniform sampler2D uArt; ${MC.GL_CUT} uniform float uMargin;
    vec4 fx(vec2 uv){ vec2 px=uv*uRes, p=px/uPx; vec3 base=paper(p); vec4 a=texture(uArt,uv); vec3 col=a.rgb+base*(1.-a.a); col*=mix(vec3(1.),base/uPaper,.8);
      if(uMargin>0.){ float mg=uMargin*min(uRes.x,uRes.y), ed=min(min(px.x,uRes.x-px.x),min(px.y,uRes.y-px.y))-mg+(noise(p*.05)-.5)*1.5*uPx, bw=3.2*uPx;
        col=mix(base,col,smoothstep(-.8,.8,ed)); col=mix(col,vec3(.07,.06,.09),1.-smoothstep(bw-.8,bw+.8,abs(ed))); }
      return vec4(col,uAlphaOut>.5?max(cutout(uv,0.),a.a):1.); }`,{u:{...paperU(c,m,'newsprint'),uMargin:c.transparent?0:m.margin},tex:{uArt:art,uCut:cov}}); }
});

// =====================================================================
//  Storybook illustration: textured gouache shapes with soft edges, a limited warm palette, coloured pencil accents.
// =====================================================================
const PENCIL=`void brush(Stroke S, out vec4 col, out vec4 aux){ float th=texture(uSup,gl_FragCoord.xy/uRes).a, n=noise(vec2(S.s/uPx*.5,S.t*2.+S.seed));
  float a=(1.-smoothstep(.45,1.,abs(S.t)))*smoothstep(-.2,.3,S.pr*.8+th*.8+(n-.5)*.7-.6); col=vec4(S.c,a*S.al*.9); }`;
registerMedium('storybook',{
  params:{...COMMON,support:'cold',warmth:0.5,texture:1,line:1,margin:0.04},
  setup(P){ return {...P,dof:null,grade:{...(P.grade||{}),vig:0,grain:0},sky:(P.sky||[0.4,0.45,0.55]).map(v=>v*1.25)}; },
  look:{},
  draw(c){ const m=c.m, S=study(c,{smooth:1.6}), {w,h,n}=S, r=c.rng('story'), T=tones(S,{mid:0.55,local:0.4}), rgb=calm(S,flatsOf(S,T));
    steps(S,T,rgb,{sky:[0.99,0.91,0.76],skyK:0.7,haze:[0.70,0.78,0.90],hazeK:0.6,pine:[0.10,0.28,0.24],pineK:0.65});
    { const A=airOf(S); if(A.open){ const leaf=new Float32Array(n), q=[0,0,0]; let t=0; for(let i=0;i<n;i++) if(isLeaf(S,i)){ leaf[i]=1; if(S.up[i]<=0.75&&A.far[i]<0.3){ t++; for(let o=0;o<3;o++) q[o]+=rgb[i*3+o]; } }
        for(let i=0;i<n;i++) if(leaf[i]&&T[i]>=0.5&&S.up[i]>0.75&&A.far[i]<0.2){ rgb[i*3]=c01(rgb[i*3]*1.1+0.03); rgb[i*3+1]=c01(rgb[i*3+1]*1.1+0.04); }
        const near=box(Float32Array.from(leaf),w,h,Math.round(30*S.u)+1); if(t) for(let i=0;i<n;i++){ const R=S.alb[i*3], G=S.alb[i*3+1], B=S.alb[i*3+2]; if(!leaf[i]&&S.cover[i]&&near[i]>0.03&&S.focal[i]<0.15&&R>G*1.15&&G>=B&&R<0.55) for(let o=0;o<3;o++) rgb[i*3+o]=q[o]/t; }
        const around=box(Float32Array.from(leaf),w,h,Math.round(16*S.u)+1); if(t) for(let i=0;i<n;i++) if(!leaf[i]&&S.cover[i]&&around[i]>0.2&&T[i]<0.55) for(let o=0;o<3;o++) rgb[i*3+o]=q[o]/t; } }
    // outdoors (any wide sky, also above a village where walls hide the distance): flat wall faces and a flat sky
    const outdoor=S.cover.reduce((t,v)=>t+(v?0:1),0)>n*0.12; if(outdoor) flatFaces(S,rgb,T);
    colourShadows(S,rgb); flatSky(S,rgb,outdoor);
    // water is a step darker and greener than the far mountains behind it
    for(let i=0;i<n;i++) if(isWater(S,i)){ rgb[i*3]*=0.7; rgb[i*3+1]*=0.86; rgb[i*3+2]*=0.9; }
    const K0=clamp(Math.round(+m.colors)||11,4,20), lbl=mass(S,cluster(S,rgb,K0,r,{lw:1.1,keep:i=>!isSkin(S,i)}),K0,{r:4,area:170}), K=K0+3;
    const form=box(Float32Array.from(T),w,h,Math.round(9*S.u)+1); let lo=0, hi=0; { const v=[]; for(let i=0;i<n;i+=3) if(S.solid[i]&&isSkin(S,i)) v.push(form[i]); v.sort((a,b)=>a-b); lo=v[v.length*0.1|0]||0; hi=v[v.length*0.42|0]||0; }
    for(let i=0;i<n;i++) if(S.solid[i]&&isSkin(S,i)) lbl[i]=K0+(form[i]>hi?0:form[i]>lo?1:2);
    const warm=m.warmth, grade=q=>{ const l=luma3(q), sh=Math.max(...q)-Math.min(...q)<0.09?[0.20,0.19,0.20]:[0.20,0.17,0.34], hi=[1,0.93,0.76];
      let o=mix3(q,l<0.45?sh:hi,(l<0.45?(0.45-l)*0.5:(l-0.45)*0.5)*warm*1.4); return sat3(o.map(v=>0.07+v*0.9),1.18*m.sat); };
    const pal=means(S,lbl,K,rgb).map(q=>snap(m.palette,grade(q)));
    for(const [j,t] of [[1,0.3],[2,0.52]]) pal[K0+j]=mix3(pal[K0],snap(m.palette,[0.70,0.36,0.36]),t); // warm rose shades of the lit skin, never brown
    // one flat shape per colour, painted from the biggest to the smallest, each with its own soft edge
    const area=new Float64Array(K); for(let i=0;i<n;i++) if(S.solid[i]) area[lbl[i]]++;
    const order=[...Array(K).keys()].filter(k=>area[k]).sort((a,b)=>area[b]-area[a]);
    const fine=box(Float32Array.from(T),w,h,Math.round(7*S.u)+1), sum=new Float64Array(2*K);
    for(let i=0;i<n;i++){ sum[lbl[i]]+=fine[i]; sum[K+lbl[i]]++; }
    const mod=dataTex(c,w,h,(i,d,j)=>{ const v=lbl[i]>=K0?0.5:c01(0.5+(fine[i]-sum[lbl[i]]/Math.max(sum[K+lbl[i]],1))*0.9); d[j]=d[j+1]=d[j+2]=v*255; });
    const art=c.target('art',{fmt:'rgba8'}), done=Math.ceil(c.progress*order.length-1e-6);
    for(let t=0;t<done;t++){ const k=order[t], mask=new Uint8Array(n); for(let i=0;i<n;i++) mask[i]=S.solid[i]&&lbl[i]===k?1:0;
      // grown by a few pixels: the next shapes paint over, no gap between two neighbours
      const grown=Float32Array.from(mask); box(grown,w,h,Math.round(3*S.u)+1); for(let i=0;i<n;i++) grown[i]=grown[i]>(t<3?0.04:0.18)?1:0;
      let foc=0, cnt=0; for(let i=0;i<n;i++) if(mask[i]){ foc+=S.focal[i]; cnt++; } foc/=cnt||1;
      const tex=shapeTex(c,shapeOf(S,grown,{blur:k>=K0?6:2+3*(1-foc),eps:1.4+1.4*(1-foc),wob:1.6*S.u*(1-foc),rng:r}));
      c.pass(FINISH+PAPER+`uniform sampler2D uM, uMod; uniform vec3 uCol; uniform float uK, uTex, uFoc;
      vec4 fx(vec2 uv){ vec2 p=uv*uRes/uPx; vec2 d=(vec2(fbm(p*.045+uK),fbm(p*.045-uK))-.5)*(11.-7.*uFoc)+(vec2(noise(p*.3),noise(p*.3+7.))-.5)*3.;
        vec2 q=uv+d*uPx/uRes; float soft=textureLod(uM,q,log2(max(uPx*(2.2-1.6*uFoc),1.))).a; float t=tooth(p);
        float a=smoothstep(.12,.88,soft+(t-.5)*.55*uTex);
        vec2 dir=vec2(cos(uK),sin(uK)); vec2 g=vec2(dot(p,dir),dot(p,vec2(-dir.y,dir.x)));
        float brush=fbm(g*vec2(.012,.11)+fbm(p*.008)*3.)-.5, sponge=fbm(p*.07+uK*3.)-.5;
        vec3 col=uCol*(1.+(brush*.2+sponge*.13+(t-.5)*.2)*uTex);
        col*=1.+max((texture(uMod,uv).r-.5)*1.05,-.16);
        float rim=a*(1.-textureLod(uM,q,log2(max(uPx*14.,1.))).a); col=mix(col,max(col*col*1.1,col*.74),rim*.55);
        a*=.97-.2*uTex*smoothstep(.62,.8,fbm(p*.16+uK))*rim; a*=finished(uv); return vec4(clamp(col,0.,1.),1.)*a; }`,
        {to:art,blend:'over',u:{uCol:pal[k],uK:(k+1)*1.713+c.seed%13,uTex:m.texture,uFoc:foc,uFocus:S.focus,...paperU(c,m,'cold')},tex:{uM:tex,uMod:mod}}); }
    // accents: coloured pencil gestures of the core, a darker tone of what is underneath, mostly in the focal area
    if(c.progress>0.85){ const p=MC.plan(c,{cells:520}); MC.support(c,m.support,m.paper);
      const lines=MC.drawnLines(p,{w:3.4*m.line,gesture:140,twice:0.2,min:0.5,wander:2,key:'story'}).filter(q=>q.F>0.22||q.k>0.8).filter(q=>{ const j=q.P.length>>2<<1, i=clamp(q.P[j+1]*S.k|0,0,h-1)*w+clamp(q.P[j]*S.k|0,0,w-1); return !(isWater(S,i)&&S.focal[i]<0.2)&&!(isSkin(S,i)&&q.k<=0.8&&q.P.length>60); }); // no pencil scribble on far water
      for(const q of lines){ const j=q.P.length>>2<<1, i=p.at(q.P[j],q.P[j+1]); q.c=MC.rgbLab(Math.max(p.L[i]*0.5,0.38),p.A[i]*1.1+0.012,p.B[i]*1.1-0.012); }
      MC.ribbons(c,lines,{to:art,brush:PENCIL}); }
    press(c,S,art,{support:'cold',margin:0.04,emboss:0.7}); }
});

// =====================================================================
//  Speedpaint: big confident brush shapes that follow the forms, hard and soft edges, detail only at the focal point.
// =====================================================================
const FLAT=`void brush(Stroke S, out vec4 col, out vec4 aux){ float hw=S.hw/uPx, sx=S.s/uPx, u=S.s/max(S.L,1.), nb=clamp(hw*.35,3.,26.);
  float br=noise(vec2(S.t*nb+S.seed*37.,sx/(hw*7.+20.)+S.seed))*.6+noise(vec2(S.t*nb*2.6+S.seed*11.,sx/(hw*3.+8.)))*.4, aa=1.2/S.hw;
  float e=abs(S.t)+(br-.5)*.16, a=1.-smoothstep(1.-aa-.03,1.+aa,e);
  a*=smoothstep(0.,1.5,S.s-S.hw*.35*br)*smoothstep(0.,1.5,S.L-S.s-S.hw*1.1*noise(vec2(S.t*nb*.7+S.seed*29.,9.)));   // square start, ragged end
  a*=mix(1.,smoothstep(.1,.4,br+(1.-u)*.75-.2),smoothstep(.45,.95,u));                                              // the paint runs out
  a*=1.-.5*smoothstep(.55,.95,u)*smoothstep(.45,.7,1.-texture(uSup,gl_FragCoord.xy/uRes).a);
  vec3 c=mix(S.c,S.c2,smoothstep(.4,.7,noise(vec2(S.t*1.5+S.seed*5.,sx/(hw*20.+30.))))*.8)*(.96+.09*br); col=vec4(c,a*S.al); aux=vec4(0.); }`;
registerMedium('speedpaint',{
  params:{...COMMON,ground:'#6e5a4c',support:'canvas',sat:1.12,contrast:1.05,split:0.6,key:0.6,looseness:0.55,margin:0,unfinished:0.1},
  setup(P){ return {...P,dof:null,grade:{...(P.grade||{}),vig:0,grain:0}}; },
  look:{},
  draw(c){ const m=c.m, p=MC.plan(c,{cells:520}); MC.support(c,m.support,m.paper); const sim=MC.canvasSim(p,MC.labOf(...rgbOf(m.ground)));
    c.target('paint');
    // ground: a wash of the toned support, the big values scrubbed in
    const small=c.target('wash',{w:Math.ceil(c.W/40),h:Math.ceil(c.H/40),fmt:'rgba8'}); c.pass('vec4 fx(vec2 uv){ return image(uv); }',{to:small});
    const keep=MC.gridTex(c,p,'keep',[Float32Array.from({length:p.n},(_,i)=>p.keep((i%p.w+0.5)*p.s,((i/p.w|0)+0.5)*p.s,0)?1:0)]);
    c.pass(`uniform sampler2D uW, uKeep; uniform vec3 uG; uniform float uP; vec4 fx(vec2 uv){ vec2 p=uv*uRes/uPx; vec2 d=(vec2(fbm(p*.012),fbm(p*.012+9.))-.5)*60.*uPx/uRes;
      float streak=fbm(vec2(p.x*.004+p.y*.001,p.y*.05)); vec3 col=mix(uG,texture(uW,uv+d).rgb,smoothstep(0.,.1,uP)*.7)*(.9+.2*streak);
      float a=smoothstep(.3,.7,texture(uKeep,uv+d*.4).r+(streak-.5)*.6); if(uAlphaOut>.5) a*=step(.5,gCover(uv)); return vec4(col,1.)*a; }`,
      {to:'paint',u:{uG:rgbOf(m.ground),uP:c.progress},tex:{uW:small,uKeep:keep}});
    // big shapes first; the small brushes only work where the eye goes
    const d=clamp(m.detail,0.3,2), layers=[
      {w:140,len:2.8,step:0.45,tol:0.30,cross:0.2,turn:0.6,finish:0,lost:0.4,mix:0.18},
      {w:70,len:3.0,step:0.5,thr:0.08,tol:0.18,cross:0.12,turn:0.45,finish:0.3,lost:0.3},
      {w:34,len:3.2,step:0.55,thr:0.06,tol:0.12,turn:0.35,finish:0.55},
      {w:15,len:3.4,step:0.65,thr:0.07,tol:0.10,turn:0.25,finish:0.8,lost:0.15,focusW:0.8,pick:i=>p.F[i]*d>0.14},
      {w:7,len:3.6,step:0.75,thr:0.055,tol:0.08,turn:0.2,finish:1,lost:0.05,focusW:0.7,pick:i=>p.F[i]*d>0.55}];
    const tint=(L,A,B)=>m.palette&&m.palette!=='free'?MC.labOf(...snap(m.palette,MC.rgbLab(L,A,B))):[L,A,B];
    const colour=(L,A,B,i,r)=>tint(c01(L+(r()-0.5)*0.06),A+(r()-0.5)*0.022,B+(r()-0.5)*0.022);
    const second=(C,i,r)=>[c01(C[0]+(r()-0.5)*0.11),C[1]+(r()-0.5)*0.05,C[2]+(r()-0.5)*0.05];
    const forms=()=>{ const S=study(c,{smooth:1.2}); const T=tones(S,{mid:0.5,local:0.7}), rgb=flatsOf(S,T), r=c.rng('forms');
      const A=steps(S,T,rgb,{sky:[0.72,0.82,0.88],skyK:0.35,hazeK:0.65,pineK:0.8}); if(!A.open) return;
      const K=12, lbl=mass(S,cluster(S,rgb,K,r),K,{r:3,area:220}), col=means(S,lbl,K,rgb), s=1/S.k;
      const tex=sheetTex(c,g=>{ for(let k=0;k<K;k++){ const mask=new Uint8Array(S.n); let any=0; for(let i=0;i<S.n;i++){ mask[i]=S.cover[i]&&S.solid[i]&&lbl[i]===k?1:0; any+=mask[i]; }
            if(!any) continue; g.fillStyle=css(sat3(col[k],m.sat)); g.fill(shapeOf(S,mask,{blur:1.5,eps:2.2,wob:2*S.u,rng:r}),'evenodd'); }
          // light accents: flat dabs on the snow, long glints on the water
          const dab=(kind,count,colour,len,wid)=>{ g.fillStyle=colour; for(let t=0,done=0;t<count*60&&done<count;t++){ const x=r()*S.w|0, y=r()*S.h|0, i=y*S.w+x;
              if(!(kind===0?isSnow(S,i)&&T[i]>0.6:S.cover[i]&&S.up[i]>0.97&&!isLeaf(S,i)&&T[i]>0.55)) continue; done++;
              const L=len*S.u*(0.5+r()), a=kind?0:-0.6+0.3*r(), P=[0,1,2,3].map(j=>[(x+Math.cos(a)*L*(j/3-0.5))*s,(y+Math.sin(a)*L*(j/3-0.5))*s]);
              ribbon(g,P,()=>wid*S.u*s,{taper:2,rng:r,rough:0.4}); } };
          dab(0,110,'#fbf6ea',26,7); dab(1,70,'#e6f1f2',60,3.5); });
      const to=c.target('forms',{fmt:'rgba8'});
      c.pass(`uniform sampler2D uA, uF; vec4 fx(vec2 uv){ vec2 p=uv*uRes/uPx; vec2 d=(vec2(noise(p*vec2(.03,.09)),noise(p*vec2(.03,.09)+7.))-.5)*16.*uPx/uRes;
        vec4 a=texture(uA,uv), f=texture(uF,uv+d); float br=noise(vec2(p.x*.02+p.y*.006,p.y*.16));
        vec3 col=f.rgb/max(f.a,1e-4)*(.9+.2*br); return vec4(mix(a.rgb,col*max(a.a,f.a),f.a*(.8+.15*br)),max(a.a,f.a*.9)); }`,{to,tex:{uA:'paint',uF:tex}});
      c.pass('uniform sampler2D uA; vec4 fx(vec2 uv){ return texture(uA,uv); }',{to:'paint',tex:{uA:to}}); };
    layers.forEach((o,k)=>{ if(k===3&&c.progress>0.55) forms(); const q=MC.stage(c.progress,0.05+0.19*k,0.24+0.19*k); if(q<=0) return;
      MC.ribbons(c,MC.partOf(MC.layer(p,sim,{...o,key:'speed'+k,colour,second}),q),{to:'paint',brush:FLAT}); });
    // thick strokes catch a little light
    const out=c.target('art',{fmt:'rgba8'});
    c.pass(`uniform sampler2D uA; vec4 fx(vec2 uv){ vec4 a=texture(uA,uv); vec2 d=1.2*uPx/uRes; float e=dot(texture(uA,uv+vec2(-d.x,d.y)).rgb-texture(uA,uv+vec2(d.x,-d.y)).rgb,vec3(.333));
      a.rgb+=clamp(e,-.12,.12)*.28*a.a; return a; }`,{to:out,tex:{uA:'paint'}});
    press(c,c.transparent?study(c,{long:600,smooth:0.5}):null,out,{support:'canvas',emboss:0.8}); }
});
})();
