// world.js - procedural worlds and effects for the mockup engine (loaded after engine.js and models.js)
// noise (simplex, worley, fbm, ridged, domain warp), heightfields with erosion, terrain with biome rules, scatter by density,
// landscapes in a few lines, clouds, weather, VFX (fire, smoke, explosions, muzzle flashes, lightning, lasers, shields, magic),
// cities (buildings, street blocks, rooms), vehicles, creatures, crowds and prop kits. Everything goes through the Builder:
// same lights, shadows, fog, bloom, DOF, post passes and styles as the rest of the scene.

// ========== noise ==========
// seeded 2D simplex noise (-1..1); noiseSeed(s) changes the permutation for every helper below, a variant moves it (vseed)
let _PERM=null;
function noiseSeed(s=1){ const r=mulberry32(typeof vseed==='function'?vseed(s):s), p=[...Array(256).keys()];
  for(let i=255;i>0;i--){ const j=Math.floor(r()*(i+1)); [p[i],p[j]]=[p[j],p[i]]; } _PERM=new Uint8Array(512); for(let i=0;i<512;i++) _PERM[i]=p[i&255]; }
function simplex2(x,y){ if(!_PERM) noiseSeed(1); const F=0.366025404, G=0.211324865, P=_PERM;
  const s=(x+y)*F, i=Math.floor(x+s), j=Math.floor(y+s), t=(i+j)*G, x0=x-i+t, y0=y-j+t; const i1=x0>y0?1:0, j1=1-i1;
  const x1=x0-i1+G, y1=y0-j1+G, x2=x0-1+2*G, y2=y0-1+2*G, ii=i&255, jj=j&255;
  const gr=(h,a,b)=>{ const g=h&7; const u=g<4?a:b, v=g<4?b:a; return ((g&1)?-u:u)+((g&2)?-2*v:2*v); };
  let n=0, q=0.5-x0*x0-y0*y0; if(q>0){ q*=q; n+=q*q*gr(P[ii+P[jj]],x0,y0); }
  q=0.5-x1*x1-y1*y1; if(q>0){ q*=q; n+=q*q*gr(P[ii+i1+P[jj+j1]],x1,y1); }
  q=0.5-x2*x2-y2*y2; if(q>0){ q*=q; n+=q*q*gr(P[ii+1+P[jj+1]],x2,y2); }
  return 35*n; }
// fractal sum (0..1 around 0.5): oct octaves, lac lacunarity, gain
function fbm2(x,y,oct=5,lac=2.03,gain=0.5){ let s=0, a=0.5, t=0; for(let i=0;i<oct;i++){ s+=a*simplex2(x,y); t+=a; x=x*lac+17.3; y=y*lac-9.1; a*=gain; } return s/t*0.5+0.5; }
// ridged fractal (0..1): sharp crests, mountain ranges
function ridged2(x,y,oct=5,lac=2.1,gain=0.5){ let s=0, a=0.5, t=0, w=1; for(let i=0;i<oct;i++){ let v=1-Math.abs(simplex2(x,y)); v*=v*w; w=Math.min(Math.max(v*1.6,0),1); s+=a*v; t+=a; x=x*lac+5.7; y=y*lac+3.3; a*=gain; } return s/t; }
// worley / cellular (F1 distance 0..~1, and the cell id 0..1): rock fields, cracks, cells, city lots
function worley2(x,y){ const ix=Math.floor(x), iy=Math.floor(y); let d=9, id=0;
  for(let j=-1;j<=1;j++) for(let i=-1;i<=1;i++){ const cx=ix+i, cy=iy+j; const h=Math.sin(cx*127.1+cy*311.7)*43758.5453, h2=Math.sin(cx*269.5+cy*183.3)*43758.5453;
    const px=cx+(h-Math.floor(h)), py=cy+(h2-Math.floor(h2)), dd=Math.hypot(px-x,py-y); if(dd<d){ d=dd; id=h2-Math.floor(h2); } }
  return {d,id}; }
// domain warp: f evaluated at (x, y) pushed by noise (k strength, sc scale) - swirled coastlines, folded mountains
function warp2(f,x,y,k=1,sc=1){ const wx=fbm2(x*sc+3.1,y*sc+7.7,3)-0.5, wy=fbm2(x*sc-5.2,y*sc+1.3,3)-0.5; return f(x+wx*k*4,y+wy*k*4); }
const smooth01=(a,b,x)=>{ const t=Math.min(Math.max((x-a)/(b-a),0),1); return t*t*(3-2*t); };

// ========== heightfields ==========
// heightfield over a square: fn(x, z) -> height (m); o: {size 400, res 192, c: center [x, z]}; returns
// {size, res, c, g (Float32Array heights), h(x, z) bilinear height, n(x, z) normal, slope(x, z) 0 flat .. 1 vertical, moist (optional map)}
function heightfield(fn,o={}){ const size=o.size||400, res=o.res||192, c=o.c||[0,0], g=new Float32Array((res+1)*(res+1)), st=size/res;
  for(let j=0;j<=res;j++) for(let i=0;i<=res;i++) g[j*(res+1)+i]=fn(c[0]-size/2+i*st,c[1]-size/2+j*st);
  const hf={size,res,c,g,st};
  hf.h=(x,z)=>{ const fx=Math.min(Math.max((x-c[0]+size/2)/st,0),res-1e-4), fz=Math.min(Math.max((z-c[1]+size/2)/st,0),res-1e-4); const i=Math.floor(fx), j=Math.floor(fz), u=fx-i, v=fz-j, R=res+1;
    return (g[j*R+i]*(1-u)+g[j*R+i+1]*u)*(1-v)+(g[(j+1)*R+i]*(1-u)+g[(j+1)*R+i+1]*u)*v; };
  hf.n=(x,z)=>{ const e=st; return norm([hf.h(x-e,z)-hf.h(x+e,z),2*e,hf.h(x,z-e)-hf.h(x,z+e)]); };
  hf.slope=(x,z)=>1-hf.n(x,z)[1];
  return hf; }
// hydraulic erosion (droplets carry and drop sediment): carves valleys and gullies, smooths the foothills; o: {drops 30000, seed, k strength 1}
function erode(hf,o={}){ const {g,res}=hf, R=res+1, r=mulberry32(o.seed||3), N=o.drops||30000, K=o.k||1, st=hf.st;
  const H=(x,y)=>{ const i=Math.floor(x), j=Math.floor(y), u=x-i, v=y-j; const a=g[j*R+i], b=g[j*R+i+1], c=g[(j+1)*R+i], d=g[(j+1)*R+i+1];
    return {h:(a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v, gx:(b-a)*(1-v)+(d-c)*v, gy:(c-a)*(1-u)+(d-b)*u}; };
  const dep=(x,y,amt)=>{ const i=Math.floor(x), j=Math.floor(y), u=x-i, v=y-j; g[j*R+i]+=amt*(1-u)*(1-v); g[j*R+i+1]+=amt*u*(1-v); g[(j+1)*R+i]+=amt*(1-u)*v; g[(j+1)*R+i+1]+=amt*u*v; };
  // erosion takes from a small round brush (radius 2 cells): no needles left between the gullies
  const BR=[]; let bw=0; for(let j=-2;j<=2;j++) for(let i=-2;i<=2;i++){ const w=Math.max(0,2.2-Math.hypot(i,j)); if(w>0){ BR.push([i,j,w]); bw+=w; } } BR.forEach(b=>b[2]/=bw);
  const take=(x,y,amt)=>{ const i0=Math.round(x), j0=Math.round(y); for(const [i,j,w] of BR){ const ii=i0+i, jj=j0+j; if(ii>=0&&jj>=0&&ii<R&&jj<R) g[jj*R+ii]-=amt*w; } };
  for(let n=0;n<N;n++){ let x=2+r()*(res-4), y=2+r()*(res-4), dx=0, dy=0, sp=1, w=1, sed=0;
    for(let s=0;s<48;s++){ const P=H(x,y); dx=dx*0.05-P.gx*0.95; dy=dy*0.05-P.gy*0.95; const L=Math.hypot(dx,dy); if(L<1e-9) break; dx/=L; dy/=L;
      const nx=x+dx, ny=y+dy; if(nx<2||ny<2||nx>res-3||ny>res-3) break; const dh=H(nx,ny).h-P.h;
      const cap=Math.max(-dh,0.01*st)*sp*w*4;
      if(sed>cap||dh>0){ const a=dh>0?Math.min(dh,sed):(sed-cap)*0.3; sed-=a; dep(x,y,a); }
      else { const a=Math.min((cap-sed)*0.3*K,-dh); sed+=a; take(x,y,a); }
      sp=Math.sqrt(Math.max(sp*sp-dh*4/st,0.01)); w*=0.985; x=nx; y=ny; } }
  return hf; }

// relax the field (n passes, k 0..1 towards the mean of the 4 neighbours): removes needles and pits, keeps the shapes
function smoothField(hf,o={}){ const {g,res}=hf, R=res+1, k=o.k===undefined?0.5:o.k, t=new Float32Array(g.length);
  for(let n=0;n<(o.n||1);n++){ t.set(g); for(let j=1;j<res;j++) for(let i=1;i<res;i++){ const q=j*R+i; g[q]=t[q]*(1-k)+(t[q-1]+t[q+1]+t[q-R]+t[q+R])*0.25*k; } }
  return hf; }

// ========== terrain ==========
// default biome rules (first match wins, blended at the edges): alt in m above o.water, slope 0..1, moist 0..1
const BIOMES=[
  {name:'snow', c:'#eef2f6', alt:[0.78,2], slope:[0,0.75], rough:0.55},
  {name:'rock', c:'#7c7770', slope:[0.42,9], rough:0.85},
  {name:'sand', c:'#cdbb92', alt:[-1,0.005], rough:0.9},
  {name:'scree',c:'#8e8a80', alt:[0.62,2], rough:0.85},
  {name:'forest',c:'#3a5a2c', moist:[0.55,1], rough:0.9},
  {name:'meadow',c:'#6f8f3e', moist:[0,1], rough:0.9},
];
// terrain mesh from a heightfield, coloured by biome rules; o: {res (mesh grid, default the field's), eye (denser near the eye: LOD), water: y of the sea / lakes,
//   top: altitude used as 1 for the rules (default the field's max), moist(x, z) 0..1 (default noise), biomes, jitter 0.06 (colour variation), name 'terrain', skirt}
// returns {hf, top, biomeAt(x, z)}
function terrainMesh(S,hf,o={}){ const res=o.res||Math.min(hf.res,220), size=hf.size, c=hf.c, wy=o.water===undefined?-1e9:o.water, B=o.biomes||BIOMES;
  let top=o.top; if(top===undefined){ top=-1e9; for(const v of hf.g) top=Math.max(top,v); } const base=wy>-1e8?wy:Float32Array.from(hf.g).sort()[Math.floor(hf.g.length*0.05)]; // the low ground (5th percentile)
  const moist=o.moist||((x,z)=>fbm2(x*0.004+11,z*0.004-4,3)*1.2-0.1+(1-smooth01(0,0.5,(hf.h(x,z)-base)/(top-base)))*0.25);
  const rule=(r,k,v)=>!r[k]||(v>=r[k][0]&&v<=r[k][1]);
  const biomeAt=(x,z)=>{ const h=hf.h(x,z), alt=(h-base)/Math.max(top-base,1), sl=hf.slope(x,z)*2.2, m=moist(x,z);
    for(const b of B) if(rule(b,'alt',alt)&&rule(b,'slope',sl)&&rule(b,'moist',m)) return {b,alt,slope:sl,moist:m,h}; return {b:B[B.length-1],alt,slope:sl,moist:m,h}; };
  const jit=o.jitter===undefined?0.06:o.jitter, tri=S.special({tri:o.tri||0.5});
  S.use(o.name||'terrain'); const Bt=S.cur, b0=Bt.nv; const ey=o.eye||S.eye;
  // grid denser around the eye (or the center): the near ground keeps its detail, the far ground stays cheap
  const fc=ey?[Math.min(Math.max(ey[0],c[0]-size/2),c[0]+size/2),Math.min(Math.max(ey[2],c[1]-size/2),c[1]+size/2)]:c;
  const gx=(u,f0,lo)=>{ const v=u*2-1, w=Math.sign(v)*Math.pow(Math.abs(v),ey?1.6:1); const a=lo, b=lo+size; const m=f0; return w<0?m+(m-a)*w:m+(b-m)*w; };
  for(let j=0;j<=res;j++) for(let i=0;i<=res;i++){ const x=gx(i/res,fc[0],c[0]-size/2), z=gx(j/res,fc[1],c[1]-size/2), h=hf.h(x,z), n=hf.n(x,z), bi=biomeAt(x,z);
    const v=1+(fbm2(x*0.08,z*0.08,2)-0.5)*jit*4; let col=hex(bi.b.c).map(q=>Math.pow(q,1)*v);
    const nb=B.find(b=>b!==bi.b&&rule(b,'alt',bi.alt+0.04)&&rule(b,'slope',bi.slope+0.06)&&rule(b,'moist',bi.moist+0.05)); if(nb) col=lerp3(col,hex(nb.c),0.25);
    Bt.vert([x,h,z],n,col,0,1,x*0.25,z*0.25,bi.b.rough||0.85,0,PATS.rock+0.2,0,tri); }
  for(let j=0;j<res;j++) for(let i=0;i<res;i++){ const a=b0+j*(res+1)+i; Bt.tri(a,a+res+1,a+1); Bt.tri(a+1,a+res+1,a+res+2); }
  S.use('main'); return {hf,top,base,biomeAt}; }

// ========== scatter ==========
// place copies over a heightfield by density and biome rules; o: {proto (name made with S.proto) or fn(S, info), n (tries, 2000), area [x0, z0, x1, z1] (the field),
//   density(x, z, info) 0..1 (default 1), biomes: ['forest', ...] (needs o.ter = the terrainMesh() result), alt [a, b] m, slope [0, s], water (y: stays above it + 0.3),
//   scale [a, b], tilt 0..1 (follows the slope), sink (m into the ground), minDist (m), seed, clump (noise scale of the clumps, 0 = none)}; returns the placed points
function scatter(S,hf,o={}){ const r=mulberry32(o.seed||9), N=o.n||2000, A=o.area||[hf.c[0]-hf.size/2,hf.c[1]-hf.size/2,hf.c[0]+hf.size/2,hf.c[1]+hf.size/2];
  const md=o.minDist||0, cell=md>0?md:1, grid=new Map(), out=[], sc=o.scale||[0.8,1.2];
  const near=(x,z)=>{ if(!md) return false; const gx=Math.floor(x/cell), gz=Math.floor(z/cell); for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){ const L=grid.get((gx+i)+','+(gz+j)); if(L) for(const q of L) if(Math.hypot(q[0]-x,q[2]-z)<md) return true; } return false; };
  for(let t=0;t<N;t++){ const x=A[0]+r()*(A[2]-A[0]), z=A[1]+r()*(A[3]-A[1]), h=hf.h(x,z), sl=hf.slope(x,z)*2.2;
    if(o.water!==undefined&&h<o.water+0.3) continue; if(o.alt&&(h<o.alt[0]||h>o.alt[1])) continue; if(o.slope&&(sl<o.slope[0]||sl>o.slope[1])) continue;
    const info={h,slope:sl,n:hf.n(x,z),b:o.ter?o.ter.biomeAt(x,z):null};
    if(o.biomes&&info.b&&!o.biomes.includes(info.b.b.name)) continue;
    let d=o.density?o.density(x,z,info):1; if(o.clump) d*=smooth01(0.42,0.62,fbm2(x/o.clump,z/o.clump,3)); if(r()>d) continue; if(near(x,z)) continue;
    const s=sc[0]+(sc[1]-sc[0])*r(), yaw=r()*360, p=[x,h-(o.sink||0)*s,z]; const n=info.n, k=o.tilt||0;
    const rot=[Math.atan2(n[2],n[1])*180/Math.PI*k,yaw,-Math.atan2(n[0],n[1])*180/Math.PI*k];
    if(o.proto) S.inst(o.proto,p,rot,s); else if(o.fn) S.at(p,rot,s,()=>o.fn(S,info));
    out.push(p); if(md){ const key=Math.floor(x/cell)+','+Math.floor(z/cell); if(!grid.has(key)) grid.set(key,[]); grid.get(key).push(p); } }
  return out; }

// ========== forests, rocks, clouds ==========
// tree prototypes with LOD and impostor-like far versions: 'pine', 'broadleaf', 'birch', 'deadTree', 'rockA', 'bushA'; o: {leaf, trunk, seed, far (m), impostor (m)}
function forestKit(S,o={}){ const far=o.far||70, imp=o.impostor||180, leaf=o.leaf||'#355d33', trunk=o.trunk||'#5b4330', bark={c:trunk,r:0.9,p:'rock',s:0.3};
  const leafM=(k=1,c=leaf)=>({c:shade(c,k).c,r:0.85,p:'fabric',s:0.35,j:0.08});
  const pine=(T,d)=>{ T.at([0,1.1,0],[0,0,0],1,()=>T.cyl(0.09,0.15,2.2,d?8:5,bark)); const L=d?6:3;
    for(let i=0;i<L;i++){ const t=i/(L-1), r=1.7*(1-t*0.78), y=1.5+t*6.2; T.at([0,y,0],[rnd(-4,4),rnd(0,90),rnd(-4,4)],1,()=>T.cyl(0,r,2.6-t*0.8,d?11:6,leafM(0.85+t*0.3))); } };
  const broad=(T,d)=>{ T.at([0,1.6,0],[0,0,0],1,()=>T.cyl(0.14,0.24,3.2,d?8:5,bark)); const L=d?7:3;
    for(let i=0;i<L;i++){ const a=i/L*6.283, rr=i?1.4:0; T.at([Math.cos(a)*rr,4.2+(i?rnd(-0.4,0.6):1),Math.sin(a)*rr],[0,rnd(0,90),0],1,()=>d?T.ellipsoid([2.1,1.7,2.1].map(v=>v*rnd(0.75,1.05)),leafM(rnd(0.85,1.15),o.broadleaf||'#4c7a34'),10):T.sphere(1.9,0,leafM(1,o.broadleaf||'#4c7a34'))); } };
  const birch=(T,d)=>{ T.at([0,2.5,0],[0,0,0],1,()=>T.cyl(0.08,0.12,5,d?8:5,{c:'#d9d4c8',r:0.7,p:'stripes',s:0.15})); for(let i=0;i<(d?5:2);i++) T.at([rnd(-0.7,0.7),4.6+i*0.6,rnd(-0.7,0.7)],[0,0,0],1,()=>d?T.ellipsoid([1.2,1.5,1.2],leafM(1.05,'#8aa64a'),10):T.sphere(1.3,0,leafM(1,'#8aa64a'))); };
  const dead=(T)=>{ T.limb([0,0,0],[0.2,4.5,0],0.22,0.07,bark,8); T.limb([0.1,2.6,0],[1.4,4.1,0.4],0.08,0.03,bark,6); T.limb([0.15,3.3,0],[-1.1,4.6,-0.5],0.07,0.03,bark,6); };
  // far: one cone / blob; impostor: crossed cards cheap as a quad pair (opaque silhouettes)
  const card=(T,h,w,c)=>{ for(const a of[0,90]) T.at([0,h/2,0],[0,a,0],1,()=>T.poly([[-w/2,-h/2,0],[w/2,-h/2,0],[w*0.08,h/2,0],[-w*0.08,h/2,0]],{c:shade(c,0.9).c,r:0.9})); };
  S.proto('pine',T=>pine(T,1),{lod:[[far,T=>pine(T,0)],[imp,T=>card(T,8.5,3.2,leaf)]]});
  S.proto('broadleaf',T=>broad(T,1),{lod:[[far,T=>broad(T,0)],[imp,T=>card(T,7,4.4,o.broadleaf||'#4c7a34')]]});
  S.proto('birch',T=>birch(T,1),{lod:[[far,T=>birch(T,0)]]}); S.proto('deadTree',T=>dead(T));
  S.proto('rockA',T=>T.rock(1,2,{c:o.rock||'#7d786f',r:0.85,p:'rock',s:0.6,g:0.3},[1.2,0.7,1],0.35),{seed:4});
  S.proto('bushA',T=>T.at([0,0.35,0],[0,0,0],1,()=>T.ellipsoid([0.8,0.55,0.8],leafM(0.95),8)),{seed:5});
  return S; }
// cloud bank: big lit soft particles (they take the sun colour and the scene fog): o: {c center [x, y, z], size [w, h, d], n 60, s puff size, col, a, seed}
function cloudBank(S,o={}){ const r=mulberry32(o.seed||21), c=o.c||[0,120,0], sz=o.size||[200,30,120], N=o.n||60;
  for(let i=0;i<N;i++){ const u=r(), v=r(), w=r(); const x=c[0]+(u-0.5)*sz[0], z=c[2]+(w-0.5)*sz[2]; const k=1-Math.hypot((u-0.5)*2,(w-0.5)*2)*0.6;
    const y=c[1]+v*sz[1]*k*0.7; const s=(o.s||sz[1]*0.6)*(0.6+r()*0.6)*Math.max(k,0.4);
    S.part([x,y,z],{kind:'smoke',s,c:o.col||'#ffffff',a:(o.a||0.75)*(0.6+0.4*k),lit:1,soft:s*0.8,seed:r()*99,life:0.2}); }
  return S; }

// ========== landscapes in a few lines ==========
// o: {size 900, seed, peaks (m, 160), water (y of the sea / lake or undefined), erosion (drops, 25000; 0 = off), river: true (a river carved through the valley),
//   forest 0..1 (density, 0.7; tree counts follow the area), rocks 0..1, snow: altitude ratio (0.6), clouds: count of cloud puffs (0), eye (camera: LOD of the terrain and the trees), res,
//   scale (noise frequency of the ranges, default from peaks), far (coarse ring of the same land out to far x size, 4; 0 = none), ocean (S.ocean() options)}
// returns {hf, ter, river: path | null}
function landscape(S,o={}){ const size=o.size||900, seed=o.seed||7, peaks=o.peaks||160; noiseSeed(seed);
  const valley=(x,z)=>{ const q=x/size*2; return 1-Math.exp(-Math.pow((z/size*2-Math.sin(q*2.2+seed)*0.18)*2.4,2)); };
  // octaves limited to what the grid can hold (finer noise would alias into needles)
  // the width of the ranges follows their height (tall peaks are wide), so slopes stay 25-45 degrees at any o.peaks
  const fq=o.scale||0.0024*Math.min(1,170/peaks), res=o.res||200, st=size/res, oct=Math.max(2,Math.min(6,Math.floor(1+Math.log((1/fq)/(4*st))/Math.log(2.1))));
  // ranges: a broad mask (where the mountains stand) times warped ridges (their crests), rolling hills elsewhere
  const hfn=(x,z)=>{ const cont=fbm2(x*fq*0.45+5.3,z*fq*0.45-2.1,3), mk=smooth01(0.4,0.68,cont);
    const rg=warp2((a,b)=>ridged2(a*fq,b*fq,oct),x,z,1.1,fq*0.6), low=fbm2(x*fq*2.2,z*fq*2.2,Math.min(oct,4));
    return (mk*(0.25+0.75*Math.pow(rg,1.3))*peaks+low*peaks*0.1+mk*low*peaks*0.12)*(o.river===false?1:0.3+0.7*valley(x,z))-peaks*0.05; };
  const hf=heightfield(hfn,{size,res,c:o.c});
  if(o.erosion!==0) erode(hf,{drops:o.erosion||25000,seed}); smoothField(hf,{n:2,k:0.5});
  let river=null; if(o.river!==false){ river=[]; const n=48; for(let i=0;i<=n;i++){ const x=(i/n-0.5)*size*0.98; const z=Math.sin(x/size*2*2.2+seed)*0.18*size/2; river.push([x,0,z]); }
    // carve the bed: lower the field along the path, the water a little under the banks
    const R=hf.res+1; for(let j=0;j<R;j++) for(let i=0;i<R;i++){ const x=hf.c[0]-size/2+i*hf.st, z=hf.c[1]-size/2+j*hf.st; const zc=Math.sin(x/size*2*2.2+seed)*0.18*size/2; const d=Math.abs(z-zc);
      const bed=smooth01(18,4,d); if(bed>0) hf.g[j*R+i]=hf.g[j*R+i]*(1-bed)+(Math.min(hf.g[j*R+i],2)-1.8)*bed; }
    river=river.map(p=>[p[0],hf.h(p[0],p[2])+1.2,p[2]]).map((p,i,a)=>[p[0],Math.min(...a.slice(0,i+1).map(q=>q[1])),p[2]]); }
  const snow=o.snow||0.6; const B=BIOMES.map(b=>b.name==='snow'?{...b,alt:[snow,2]}:b).filter(b=>b.name!=='sand'||o.water!==undefined||o.ocean); // beaches only by a sea or a lake
  const ter=terrainMesh(S,hf,{eye:o.eye,water:o.water,biomes:B,res:o.res||200});
  // far ring: the same land, coarse, out to o.far x the size (4), sunk a little under the detailed square so they never fight
  if(o.far!==0){ const fs=size*(o.far||4), c0=hf.c, hs=size/2*0.98;
    const ffn=(x,z)=>{ const e=Math.max(Math.abs(x-c0[0]),Math.abs(z-c0[1])); return hfn(x,z)-smooth01(hs+st*2,hs-st*2,e)*peaks*0.3-0.5; };
    terrainMesh(S,heightfield(ffn,{size:fs,res:110,c:c0}),{eye:o.eye,water:o.water,biomes:B,top:ter.top,name:'terrainFar'}); }
  if(river) S.river(river,[14,22],{flow:1.4});
  forestKit(S,o.trees||{});
  // tree counts follow the area (capped at 4x)
  const fd=o.forest===undefined?0.7:o.forest, ak=Math.min(Math.pow(size/900,2),4); const wy=o.water===undefined?(river?0.5:-1e9):o.water+0.5;
  if(fd>0){ scatter(S,hf,{proto:'pine',n:Math.floor(9000*fd*ak),ter,biomes:['forest','meadow'],density:(x,z,i)=>(i.b.b.name==='forest'?0.9:0.18)*fd,water:wy,slope:[0,0.75],clump:60,scale:[0.7,1.4],sink:0.2,seed});
    scatter(S,hf,{proto:'broadleaf',n:Math.floor(2500*fd*ak),ter,biomes:['meadow','forest'],density:()=>0.25*fd,water:wy,slope:[0,0.5],clump:45,scale:[0.8,1.3],seed:seed+1}); }
  const rk=o.rocks===undefined?0.5:o.rocks; if(rk>0) scatter(S,hf,{proto:'rockA',n:Math.floor(1800*rk),ter,biomes:['rock','scree','meadow','sand'],density:(x,z,i)=>i.b.b.name==='meadow'?0.08:0.6,scale:[0.5,3],tilt:0.8,sink:0.3,seed:seed+2});
  if(o.ocean) S.ocean({y:o.water||0,size:size*3,...o.ocean});
  if(o.clouds) cloudBank(S,{c:[hf.c[0],peaks*1.3,hf.c[1]-size*0.2],size:[size*1.4,peaks*0.4,size*0.8],n:o.clouds,seed});
  return {hf,ter,river}; }

// ========== weather particles ==========
// rain streaks around the eye (needs S.eye or o.c, the centre) and splashes on the ground (y), o: {n 1500, r 25, rmin 0, y 0, wind [x, z], speed 9, splash 300, c, col, s width 0.012, a alpha 0.35}
function rain(S,o={}){ const r=mulberry32(o.seed||31), c=o.c||S.eye||[0,0,0], R=o.r||25, w=o.wind||[1,0], sp=o.speed||9, y0=o.y||0;
  for(let i=0;i<(o.n||1500);i++){ const a=r()*6.283, d=(o.rmin||0)+Math.sqrt(r())*(R-(o.rmin||0)); const p=[c[0]+Math.cos(a)*d,y0+r()*R*0.7,c[2]+Math.sin(a)*d];
    S.part(p,{kind:'rain',s:o.s||0.012,c:o.col||'#cfd8e0',a:(o.a||0.35)+r()*0.3,vel:[w[0]*2,-sp,w[1]*2],stretch:0.09,seed:r()*99}); }
  for(let i=0;i<(o.splash===undefined?300:o.splash);i++){ const a=r()*6.283, d=Math.sqrt(r())*R*0.7; const x=c[0]+Math.cos(a)*d, z=c[2]+Math.sin(a)*d, y=(o.ground?o.ground(x,z):y0)+0.02;
    S.part([x,y,z],{kind:'ring',s:0.05+r()*0.08,c:'#dfe8ee',a:0.5,n:[0,1,0],add:1,seed:r()*99});
    if(r()<0.4) S.part([x,y+0.05,z],{kind:'rain',s:0.01,c:'#e8eef2',a:0.6,vel:[(r()-0.5),1.5,(r()-0.5)],stretch:0.05,seed:r()*99}); }
  return S; }
// snowfall around the eye, o: {n 1200, r 25, y 0, wind, c (centre), col}
function snowfall(S,o={}){ const r=mulberry32(o.seed||33), c=o.c||S.eye||[0,0,0], R=o.r||25;
  for(let i=0;i<(o.n||1200);i++){ const a=r()*6.283, d=Math.sqrt(r())*R; S.part([c[0]+Math.cos(a)*d,(o.y||0)+r()*R*0.6,c[2]+Math.sin(a)*d],{kind:'smoke',s:0.025+r()*0.03,c:o.col||'#ffffff',a:0.9,lit:0.6,soft:0.05,seed:r()*99}); }
  return S; }
// dust kicked up at pos (local): o: {r 1, n 30, c, h}
function dust(S,pos,o={}){ const p=S.wp(pos); S.emit({shape:'ring',r:o.r||1,dir:[0,1,0],n:o.n||30,speed:[0.4,1.4],gravity:0.3,drag:1.5,life:[1.5,3],kind:'smoke',
  size:[(o.r||1)*0.3,(o.r||1)*1.1],alpha:[0.55,0.3,0],color:o.c||'#a8957a',lit:1,seed:o.seed}); return p; }

// ========== VFX ==========
// fire at pos (local, the base): o: {h 1.2 height, r 0.4, n 28, smoke: true, embers 18, light: true (power, range), flicker 0.4, heat: true, shadow (light shadows), seed}
function fire(S,pos,o={}){ const h=o.h||1.2, r=o.r||0.4, sd=o.seed||rnd(1,999);
  S.push(pos); S.emit({shape:'sphere',r:r,n:o.n||28,dir:[0,1,0],speed:[h*0.35,h*0.8],gravity:h*0.9,drag:1.2,life:[0.6,1.2],kind:'fire',size:[r*1.25,r*0.9,r*0.35],alpha:[1,0.9,0],temp:[1.15,0.85,0.4],seed:sd});
  S.at([0,h*0.25,0],[0,0,0],1,()=>S.part([0,0,0],{kind:'glow',s:r*2.4,c:'#ff7a2a',a:0.28}));
  if(o.embers!==0) S.emit({shape:'sphere',r:r,n:o.embers||18,dir:[0,1,0],speed:[h*0.8,h*2.4],gravity:-0.2,drag:0.4,wind:[0.3,0,0.1],life:[1,2.4],kind:'spark',size:0.012,color:['#ffd27a','#ff6a1a'],alpha:[1,0.9,0],stretch:0.08,seed:sd+1});
  if(o.smoke!==false) S.at([0,h*0.9,0],[0,0,0],1,()=>S.emit({shape:'sphere',r:r*0.6,n:o.smokeN||16,dir:[0,1,0],speed:[0.5,1],gravity:0.7,drag:0.4,wind:[0.25,0,0],life:[3,6],kind:'smoke',size:[r*0.8,r*3.5],alpha:[0,0.5,0],color:['#3a3532','#5c5754'],seed:sd+2}));
  if(o.light!==false) S.light([0,h*0.45,0],o.col||'#ff9a48',o.power||3.2*h,o.range||8*h,{flicker:o.flicker===undefined?0.4:o.flicker,shadow:!!o.shadow,size:r*0.6,vol:o.vol||0});
  if(o.heat!==false) S.heat([0,h*1.1,0],h*0.9,0.5);
  S.pop(); return S; }
// smoke column at pos (local): o: {h 8, r 1, n 40, c (dark), a 0.7, wind [x, y, z], seed}
function smoke(S,pos,o={}){ const h=o.h||8, r=o.r||1; S.push(pos);
  S.emit({shape:'sphere',r,n:o.n||40,dir:[0,1,0],speed:[h*0.15,h*0.3],gravity:h*0.06,drag:0.25,wind:o.wind||[h*0.05,0,0],life:[3,7],kind:'smoke',size:[r*0.8,r*2.2,r*3.6],alpha:[0,o.a||0.7,0.5,0],color:o.c||['#2a2725','#4a4643','#6e6b68'],seed:o.seed});
  S.pop(); return S; }
// explosion at pos (local, on the ground): o: {r 3 (fireball radius), t 0.25 (phase 0 flash .. 1 smoke), debris 40, sparks 60, ring: true, scorch: true, smoke: true, light, seed}
function explosion(S,pos,o={}){ const R=o.r||3, t=o.t===undefined?0.25:o.t, sd=o.seed||rnd(1,999), k=Math.max(0,1-t*1.4), hot=o.hot??1;
  S.push(pos);
  // fireball: hot core expanding then cooling, its billows turning to smoke
  S.emit({shape:'sphere',r:R*(0.3+t*0.7),n:o.n||45,speed:[R*0.2,R*0.6],dir:null,time:0.15+t,life:[1.2,2],drag:2.5,gravity:R*0.4,kind:'fire',
    size:[R*0.5,R*0.7,R*0.6],alpha:[0.9,0.8,0.2],temp:[(0.95*k+0.3)*hot,(0.7*k+0.2)*hot,0.25*hot],seed:sd});
  S.at([0,R*0.6,0],[0,0,0],1,()=>S.part([0,0,0],{kind:'glow',s:R*(1.9-t*0.8),c:'#ffb060',a:(0.35*k+0.05)*hot}));
  // shockwave ring on the ground and in the air, sparks, debris
  if(o.ring!==false&&t<0.7){ S.part([0,0.15,0],{kind:'ring',s:R*(1.2+t*5),c:'#ffd8a8',a:(0.8-t)*1.1,n:[0,1,0]}); }
  if(o.sparks!==0) S.emit({shape:'sphere',r:R*0.3,n:o.sparks||60,dir:null,speed:[R*3,R*9],time:0.05+t*0.6,life:[0.5,1.4],gravity:-9.8,drag:0.6,kind:'spark',size:0.03,color:['#fff2c0','#ff7a20'],alpha:[1,0.8,0],stretch:0.06,seed:sd+1});
  if(o.debris!==0) S.emit({shape:'cone',angle:65,r:R*0.2,dir:[0,1,0],n:o.debris||40,speed:[R*2,R*6],time:0.1+t*0.9,life:[1.5,3],gravity:-9.8,kind:'debris',size:[R*0.06,R*0.04],color:'#2a2622',alpha:1,lit:1,seed:sd+2});
  // smoke: a rising column from the fireball and a low dust skirt pushed out along the ground
  if(o.smoke!==false){ S.at([0,R*0.3,0],[0,0,0],1,()=>S.emit({shape:'cone',angle:28,r:R*0.6,n:o.smokeN||40,dir:[0,1,0],speed:[R*0.35,R*1.2],time:0.4+t*2.5,life:[4,8],gravity:R*0.35,drag:0.8,
      kind:'smoke',size:[R*0.55,R*1.1,R*1.8],alpha:[0.75,0.6,0],color:['#3a302a','#45403c','#6a6662'],seed:sd+3}));
    S.emit({shape:'ring',r:R*0.7,dir:[0,1,0],n:18,speed:[R*0.8,R*1.6],time:0.2+t*2,life:[3,5],drag:2,kind:'smoke',size:[R*0.4,R*1.1],alpha:[0.55,0.4,0],color:'#6a5e52',seed:sd+4}); }
  // debris arcs: chunks thrown out on ballistic paths, each trailing smoke that thickens behind it
  for(let a=0,r=mulberry32(sd+5);a<(o.arcs||0);a++){ const az=r()*6.283, el=0.7+r()*0.5, v=R*(2+r()*1.6), T=0.5+r()*0.5;
    const p=u=>{ const tt=u*T; return [Math.cos(az)*Math.cos(el)*v*tt, R*0.4+Math.sin(el)*v*tt-4.9*tt*tt, Math.sin(az)*Math.cos(el)*v*tt]; };
    for(let i=1;i<=16;i++){ const u=i/16; S.part(p(u),{kind:'smoke',s:R*(0.05+0.2*(1-u)),c:'#7a7068',a:0.6*u,lit:1,life:0.6}); }
    S.part(p(1),{kind:'debris',s:R*0.05,c:'#2a2622',lit:1}); S.part(p(1),{kind:'fire',s:R*0.18,temp:0.9,life:0.2}); }
  if(o.light!==false) S.light([0,R*0.8,0],'#ffa050',(o.power||12)*(0.15+k),R*12,{size:R*0.5,vol:0.012*k,shafts:o.shafts||0,lens:o.lens||0});
  S.heat([0,R,0],R*2.2,0.6*k+0.15);
  if(o.scorch!==false) S.at([0,0.02,0],[-90,0,0],1,()=>S.decal(R*3.2,R*3.2,scorchCanvas(sd),{a:0.92}));
  S.pop(); return S; }
// scorch / burn mark texture (radial, ragged) for S.decal
function scorchCanvas(seed=1){ const N=128, cv=document.createElement('canvas'); cv.width=cv.height=N; const x=cv.getContext('2d'), im=x.createImageData(N,N); const r=mulberry32(seed);
  const off=r()*99; for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const u=i/N*2-1, v=j/N*2-1, d=Math.hypot(u,v), a=Math.atan2(v,u); const rag=0.75+0.25*Math.sin(a*7+off)*Math.sin(a*3-off);
    const k=smooth01(rag,rag*0.3,d)*(0.75+0.25*fbm2(u*4+off,v*4,3)); const o=(j*N+i)*4; im.data[o]=18; im.data[o+1]=14; im.data[o+2]=12; im.data[o+3]=Math.round(k*235); }
  x.putImageData(im,0,0); return cv; }
// muzzle flash at pos (local), along dir: o: {s 0.4 size, eye (needed for the star), col, light, smoke}
function muzzleFlash(S,pos,dir,o={}){ const s=o.s||0.4, d=norm(dir); S.push(pos);
  S.emit({shape:'cone',dir:d,angle:14,n:14,speed:[s*8,s*22],time:0.03,life:0.12,drag:6,kind:'fire',size:[s*0.5,s*0.25],alpha:[1,0.6],temp:[1.5,1.2],seed:o.seed});
  S.part([0,0,0],{kind:'glow',s:s*2.2,c:o.col||'#ffc070',a:0.9});
  S.part(mul(d,s*0.8),{kind:'spark',s:s*0.35,c:'#fff0c0',a:1,vel:mul(d,1),stretch:s*3.5});
  S.emit({shape:'cone',dir:d,angle:30,n:12,speed:[3,9],time:0.05,life:0.3,kind:'spark',size:0.012,color:'#ffd890',alpha:[1,0],stretch:0.03,seed:(o.seed||1)+1});
  if(o.smoke!==false) S.emit({shape:'cone',dir:d,angle:25,n:8,speed:[0.5,1.5],time:0.25,life:1.5,drag:2,kind:'smoke',size:[s*0.3,s*1.2],alpha:[0.4,0],color:'#8a8580',seed:(o.seed||1)+2});
  if(o.light!==false) S.light([0,0,0],o.col||'#ffb060',o.power||4,o.range||7,{size:s*0.2});
  S.pop(); return S; }
// lightning bolt from a to b (local): jagged, branched, glowing; o: {eye (camera, needed), w 0.25, col, branches 4, light: true, seed}
function lightning(S,a,b,o={}){ const r=mulberry32(o.seed||41), eye=o.eye||S.eye, col=o.col||'#cfe0ff'; if(!eye) throw new Error('lightning: needs o.eye or S.eye');
  const bolt=(A,B,w,depth)=>{ let pts=[S.wp(A),S.wp(B)]; const L=len(sub(pts[1],pts[0]));
    for(let it=0;it<7;it++){ const np=[pts[0]]; for(let i=1;i<pts.length;i++){ const p=pts[i-1], q=pts[i], m=lerp3(p,q,0.5), dd=len(sub(q,p))*0.32;
        np.push(add(m,[(r()-0.5)*dd,(r()-0.5)*dd*0.5,(r()-0.5)*dd]),q); } pts=np; }
    const prev=S.cur; S.use('bolt','add',{noShadow:1});
    for(let i=1;i<pts.length;i++){ S.stack.push(M4.I()); S.beam(pts[i-1],pts[i],w*4,w*4,col,eye,{n:1,a0:0.25,a1:0.25}); S.beam(pts[i-1],pts[i],w,w,'#ffffff',eye,{n:1,a0:1,a1:1}); S.stack.pop(); }
    S.cur=prev; for(let i=0;i<pts.length;i+=6) S.part(pts[i],{kind:'glow',s:w*5,c:col,a:0.12,world:true});
    if(depth<2) for(let k=0;k<(depth?1:(o.branches||4));k++){ const i=Math.floor(r()*pts.length*0.7)+1, p=pts[Math.min(i,pts.length-1)];
      const dir=norm(add(sub(pts[pts.length-1],pts[0]),[(r()-0.5)*L,(r()-0.5)*L*0.2,(r()-0.5)*L])); S.stack.push(M4.I()); bolt(p,add(p,mul(dir,L*(0.15+r()*0.2))),w*0.5,depth+1); S.stack.pop(); }
    return pts; };
  const w=o.w||0.25, pts=bolt(a,b,w,0); const end=pts[pts.length-1];
  if(o.light!==false){ S.stack.push(M4.I()); S.light(lerp3(pts[0],end,0.7),col,o.power||40,o.range||len(sub(end,pts[0]))*1.5,{size:2}); S.part(end,{kind:'glow',s:w*10,c:col,a:0.45,world:true}); S.stack.pop(); }
  return S; }
// laser / energy beam from a to b (local): o: {eye, w 0.12, col '#ff3b3b', core '#ffffff', impact: true, light: true}
function laser(S,a,b,o={}){ const eye=o.eye||S.eye, col=o.col||'#ff3b3b', w=o.w||0.12; if(!eye) throw new Error('laser: needs o.eye or S.eye');
  const prev=S.cur; S.use('beams','add',{noShadow:1}); S.beam(a,b,w*5,w*5,col,eye,{n:8,a0:0.22,a1:0.22}); S.beam(a,b,w*1.6,w*1.6,col,eye,{n:8,a0:0.9,a1:0.9}); S.beam(a,b,w*0.5,w*0.5,o.core||'#ffffff',eye,{n:8,a0:1,a1:1}); S.cur=prev;
  S.part(a,{kind:'glow',s:w*4,c:col,a:0.7}); if(o.impact!==false){ S.part(b,{kind:'glow',s:w*12,c:col,a:1});
    S.push(b); S.emit({shape:'point',n:30,speed:[2,7],time:0.12,life:0.5,gravity:-9.8,kind:'spark',size:0.015,color:['#ffffff',col],alpha:[1,0],stretch:0.04,seed:o.seed}); S.pop(); }
  if(o.light!==false){ S.light(b,col,o.power||3,o.range||6); S.light(lerp3(a,b,0.5),col,(o.power||3)*0.5,len(sub(b,a))*0.6); }
  return S; }
// energy shield dome / bubble at pos (local): fresnel hex surface + rim glow + impact ripples; o: {r 3, col, hits: [[x, y, z] local points], half: true (a dome)}
function shield(S,pos,o={}){ const r=o.r||3, col=o.col||'#5fc8ff'; S.push(pos); const prev=S.cur; S.use('shield','add',{noShadow:1});
  if(o.half!==false) S.surf(32,12,(i,j)=>{ const u=i*6.283, v=j*Math.PI/2; return [Math.cos(u)*Math.cos(v)*r,Math.sin(v)*r,Math.sin(u)*Math.cos(v)*r]; },{c:col,e:0.5,a:0.9,shield:1},{closeU:true,out:true});
  else S.ssphere(r,{c:col,e:0.5,a:0.9,shield:1},32);
  S.cur=prev; for(const h of (o.hits||[])){ const n=norm(h); S.part(mul(n,r),{kind:'ring',s:r*0.35,c:col,a:0.9,n}); S.part(mul(n,r),{kind:'glow',s:r*0.3,c:'#ffffff',a:0.8}); S.light(mul(n,r*1.05),col,2,r*2); }
  S.light([0,r*0.4,0],col,o.power||1.2,r*2.5); S.pop(); return S; }
// magic: rune circle on the ground + rising motes + a spiral trail + light; o: {r 1.5, col '#9a6bff', motes 60, trail: true, eye}
function magicCircle(S,pos,o={}){ const r=o.r||1.5, col=o.col||'#9a6bff', sd=o.seed||rnd(1,999); S.push(pos);
  S.part([0,0.03,0],{kind:'rune',s:r,c:col,a:1,n:[0,1,0],rot:o.rot||0,seed:sd}); S.part([0,0.05,0],{kind:'rune',s:r*0.55,c:o.col2||'#ffd27a',a:0.8,n:[0,1,0],rot:1.3,seed:sd+3});
  S.part([0,0.1,0],{kind:'glow',s:r*2,c:col,a:0.35,n:[0,1,0]});
  S.emit({shape:'ring',r:r*0.85,dir:[0,1,0],n:o.motes||60,speed:[0.2,0.6],gravity:0.6,life:[1.5,3],kind:'glow',size:[0.06,0.035,0],color:[col,'#ffffff'],alpha:[0,1,0],seed:sd+1});
  if(o.trail!==false){ const P=[]; for(let i=0;i<=60;i++){ const t=i/60, a=t*12.566; P.push([Math.cos(a)*r*(0.9-t*0.5),0.1+t*r*1.6,Math.sin(a)*r*(0.9-t*0.5)]); }
    trail(S,P,{col,w:0.06,eye:o.eye}); }
  S.light([0,0.5,0],col,o.power||2.5,r*5,{flicker:0.15}); S.pop(); return S; }
// glowing trail / ribbon along a path (local points): o: {col, w 0.08, eye (a ribbon facing the eye; else glow particles only), fade: true (thin and faint at the start)}
function trail(S,path,o={}){ const col=o.col||'#7fd8ff', w=o.w||0.08, eye=o.eye||S.eye;
  if(eye){ const prev=S.cur; S.use('trails','add',{noShadow:1}); for(let i=1;i<path.length;i++){ const t0=(i-1)/(path.length-1), t1=i/(path.length-1); const f=o.fade===false?[1,1]:[t0,t1];
      S.beam(path[i-1],path[i],w*2.5*f[0],w*2.5*f[1],col,eye,{n:1,a0:0.3*f[0],a1:0.3*f[1]}); S.beam(path[i-1],path[i],w*0.6*f[0],w*0.6*f[1],'#ffffff',eye,{n:1,a0:f[0],a1:f[1]}); } S.cur=prev; }
  for(let i=0;i<path.length;i+=3) S.part(path[i],{kind:'glow',s:w*4*(o.fade===false?1:i/path.length),c:col,a:0.5});
  return S; }

// ========== cities ==========
// building at the origin (footprint w x d, ground at y=0): o: {floors 6, fh 3.2, wall, glass, frame, style: 'modern'|'brick'|'glass'|'old', lit 0..1 (night: share of lit windows),
//   shop: true (shop fronts, signs and awnings on the ground floor), balconies 0..1 (share of windows with one), roof: true (roof units), seed}
// each style has its own wall palette, window shape, ledges and trims; lit windows vary in colour, strength and blinds, whole floors light up together
function building(S,o={}){ const r=mulberry32(o.seed||51), w=o.w||14, d=o.d||12, F=o.floors||6, fh=o.fh||3.2, H=F*fh, st=o.style||'modern', pick=a=>a[Math.floor(r()*a.length)];
  const wall=o.wall||pick({brick:['#8a4b38','#7a3f30','#9a5a42','#6e4a3c'],old:['#c9b48f','#d8c7a4','#b89a78','#c2a48a','#a9a08f'],glass:['#3a4650','#2f3b45','#45505a'],modern:['#b9b6b0','#9fa4a8','#cfc8bc','#8d8a84','#c4b7a6']}[st]||['#b9b6b0']);
  // object space patterns: the triplanar ones cost about a third of a whole city render
  const wallM={c:wall,r:0.8,p:st==='brick'?'panels':'rock',s:st==='brick'?0.35:1.2,g:0.25}, glassM={c:o.glass||'#1d2a33',r:0.08,m:0.6};
  const frameM={c:o.frame||pick(['#3a3c40','#2b2a28','#d8d4cc','#4a3a2c']),r:0.5,m:0.3}, trimM={...shade(wall,st==='glass'?1.6:st==='brick'?1.45:0.82),r:0.7};
  S.at([0,H/2,0],[0,0,0],1,()=>S.box(w,H,d,wallM));
  const lit=o.lit||0, warm=['#ffd9a0','#ffe8c0','#ffcf8a','#fff1d6','#ffc070','#cfe6ff','#9fc4ff'], neon=['#ff4f6a','#4fd8ff','#ffd24f','#b46bff','#5dff8a','#ff8a3d'];
  const bal=o.balconies===undefined?({brick:0.3,old:0.35,modern:0.12}[st]||0):o.balconies, shop=o.shop!==false;
  const side=L=>{ const nc=Math.max(1,Math.floor(L/(st==='glass'?2:st==='old'?2.6:3))), cw=L/nc, ww=cw*(st==='glass'?0.94:st==='old'?0.42:0.62), wh=fh*(st==='glass'?0.92:st==='old'?0.62:0.5);
    for(let f=shop?1:0;f<F;f++){ const fl=r()<0.3?Math.min(1,lit*2):lit*0.6;   // floors lit together (an office, a party)
      for(let c=0;c<nc;c++){ const x=-L/2+(c+0.5)*cw, y=f*fh+fh*0.55, on=r()<fl;
        S.at([x,y,0.02],[0,0,0],1,()=>{ S.quad(ww,wh,on?{c:pick(warm),e:0.06+r()*0.3,r:0.3}:glassM);
          if(on&&r()<0.4){ const bh=wh*(0.15+r()*0.55); S.at([0,wh/2-bh/2,0.01],[0,0,0],1,()=>S.quad(ww,bh,{c:pick(['#e8dcc4','#c9d3dc','#d9c2a0']),e:0.04,r:0.8})); }   // blinds
          if(st!=='glass') S.at([0,-wh/2-0.06,0.08],[0,0,0],1,()=>S.box(ww+0.2,0.1,0.16,frameM));
          if(st==='old') S.at([0,wh/2+0.14,0.07],[0,0,0],1,()=>S.box(ww+0.36,0.24,0.14,trimM));   // a stone lintel
          if(bal>0&&f>1&&r()<bal) S.at([0,-wh/2-0.12,0.55],[0,0,0],1,()=>{ S.box(ww+0.7,0.12,1.1,trimM);
            S.at([0,0.32,0.52],[0,0,0],1,()=>S.box(ww+0.7,0.5,0.03,{...frameM,p:'grate',s:0.12})); for(const sx of [-1,1]) S.at([sx*(ww/2+0.34),0.32,0],[0,0,0],1,()=>S.box(0.03,0.5,1.05,frameM)); });
          else if(st==='modern'&&!on&&r()<0.1) S.at([0,-wh/2-0.45,0.25],[0,0,0],1,()=>S.box(0.8,0.5,0.45,{c:'#a7aaad',r:0.5,m:0.4,p:'grate',s:0.2}));   // an air conditioner
        }); } }
    // ledges: a band per floor (modern), every two floors in stone (brick), a cornice over the shops (old); mullions on glass
    if(st==='glass') for(let c=0;c<=nc;c++) S.at([-L/2+c*cw,H/2+fh/2,0.05],[0,0,0],1,()=>S.box(0.1,H-fh,0.1,frameM));
    else for(let f=1;f<F;f++) if(st==='modern'||(st==='brick'&&f%2===0)||(st==='old'&&f===1)) S.at([0,f*fh,0.12],[0,0,0],1,()=>S.box(L,st==='old'?0.36:0.2,st==='old'?0.34:0.24,trimM));
    if(st==='old') for(const sx of [-1,1]) S.at([sx*(L/2-0.25),H/2,0.08],[0,0,0],1,()=>S.box(0.5,H,0.16,trimM));   // corner pilasters
    if(shop){ const ns=Math.max(1,Math.round(L/7)), sw=L/ns;
      for(let k=0;k<ns;k++) S.at([-L/2+(k+0.5)*sw,0,0],[0,0,0],1,()=>{ const sc=pick(neon), dr=r()<0.5?-1:1;
        S.at([0,fh*0.42,0.03],[0,0,0],1,()=>S.quad(sw*0.84,fh*0.66,lit?{c:pick(warm),e:0.08+r()*0.12,r:0.2}:glassM));
        S.at([dr*sw*0.3,fh*0.36,0.04],[0,0,0],1,()=>S.quad(1.1,fh*0.66,{c:'#1a1c1f',r:0.4}));   // the door
        S.at([0,fh*0.86,0.7],[-14,0,0],1,()=>S.box(sw*0.86,0.08,1.4,{c:o.awning||pick(['#a83a32','#2f5d8a','#3c6e47','#c99a2e','#5a3a6e','#d9d6cf']),r:0.85,p:'stripes',s:0.5}));
        S.at([0,fh*1.02,0.14],[0,0,0],1,()=>S.box(sw*(0.4+r()*0.35),0.42,0.1,{c:sc,e:lit?0.55:0.1,r:0.4})); });   // the sign
      S.at([0,fh*1.18,0.12],[0,0,0],1,()=>S.box(L,0.2,0.22,trimM)); } };
  for(const [a,L,dz] of [[0,w,d/2],[180,w,d/2],[90,d,w/2],[270,d,w/2]]) S.at([0,0,0],[0,a,0],1,()=>S.at([0,0,dz],[0,0,0],1,()=>side(L)));
  S.at([0,H+0.3,0],[0,0,0],1,()=>S.box(w+0.3,0.6,d+0.3,st==='old'?trimM:frameM));
  if(o.roof!==false){ for(let i=0;i<3;i++) S.at([(r()-0.5)*w*0.6,H+0.9,(r()-0.5)*d*0.6],[0,0,0],1,()=>S.box(1.6,1.2,1.2,{c:'#8c8f93',r:0.5,m:0.5,p:'grate',s:0.4}));
    if(r()<0.5) S.at([w*0.25,H+2,-d*0.2],[0,0,0],1,()=>{ S.cyl(1,1,2.2,12,{c:'#6b5a48',r:0.8}); S.at([0,-1.6,0],[0,0,0],1,()=>S.cyl(0.1,0.1,1,4,frameM)); }); }
  return {h:H}; }
// traffic light at the origin, facing +Z: o: {h 3.6, on 0 red | 1 amber | 2 green}
function trafficLight(S,o={}){ const h=o.h||3.6, on=o.on===undefined?2:o.on, m={c:'#2a2c2f',r:0.5,m:0.5};
  S.at([0,h/2,0],[0,0,0],1,()=>S.cyl(0.07,0.08,h,8,m)); S.at([0,h-0.45,0.12],[0,0,0],1,()=>{ S.box(0.34,0.95,0.24,m);
    ['#ff3b2f','#ffb02e','#3dff7a'].forEach((c,i)=>S.at([0,0.3-i*0.3,0.13],[0,0,0],1,()=>S.quad(0.18,0.18,i===on?{c,e:0.9}:{c:shade(c,0.25).c,r:0.3}))); }); }
// a city block grid: roads, sidewalks, lamps, buildings (taller towards the center), crossings, traffic lights, street furniture, cars, trees;
//   o: {nx 3, nz 3, block 44, street 14, seed, night: 0..1, cars 20 (driving), parked (0.8 x cars), props 6 (per block), people: count (uses crowd), eye, ground: colour of the land around (false: none)}
function cityBlock(S,o={}){ const r=mulberry32(o.seed||61), nx=o.nx||3, nz=o.nz||3, B=o.block||44, Wd=o.street||14, T=B+Wd, X0=-nx*T/2, Z0=-nz*T/2, night=o.night||0;
  const asphalt={c:'#2b2d30',r:0.75,p:'rock',s:3,g:0.2}, walk={c:'#8d8a84',r:0.85,p:'panels',s:1.5};
  S.at([0,-0.05,0],[0,0,0],1,()=>S.box(nx*T+Wd,0.1,nz*T+Wd,asphalt));
  if(o.ground!==false) S.at([0,-0.09,0],[0,0,0],1,()=>S.box((nx*T+Wd)*8,0.06,(nz*T+Wd)*8,{c:o.ground||'#3a3a36',r:0.9,p:'rock',s:6}));
  const dash={c:'#d8d4c4',r:0.7};
  for(let i=0;i<=nx;i++) for(let k=0;k<nz*T/6;k++) S.at([X0+i*T,0.01,Z0+k*6],[-90,0,0],1,()=>S.quad(0.15,2.6,dash));
  for(let j=0;j<=nz;j++) for(let k=0;k<nx*T/6;k++) S.at([X0+k*6,0.01,Z0+j*T],[-90,90,0],1,()=>S.quad(0.15,2.6,dash));
  const lots=[];
  for(let i=0;i<nx;i++) for(let j=0;j<nz;j++){ const cx=X0+i*T+Wd/2+B/2, cz=Z0+j*T+Wd/2+B/2;
    S.at([cx,0.1,cz],[0,0,0],1,()=>S.box(B,0.2,B,walk));
    const center=1-Math.hypot(cx,cz)/(Math.max(nx,nz)*T*0.7);
    const cuts=r()<0.5?[[-B/4,-B/4,B/2-2],[B/4,-B/4,B/2-2],[-B/4,B/4,B/2-2],[B/4,B/4,B/2-2]]:[[0,-B/4,B-4,B/2-2],[0,B/4,B-4,B/2-2]].map(q=>[q[0],q[1],q[2],q[3]]);
    for(const q of cuts){ const w=q[2], d=q[3]||q[2], fl=Math.max(2,Math.round((3+r()*6)*(0.6+Math.max(center,0)*2.2)));
      const st=fl>14?'glass':['modern','brick','old'][Math.floor(r()*3)];
      S.at([cx+q[0],0.2,cz+q[1]],[0,[0,90,180,270][Math.floor(r()*4)],0],1,()=>building(S,{w:w-1,d:d-1,floors:fl,style:st,lit:night*(0.25+r()*0.4),seed:Math.floor(r()*1e5)})); lots.push([cx+q[0],cz+q[1]]); }
    for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]]){ const lx=cx+sx*(B/2-0.8), lz=cz+sz*(B/2-0.8);
      S.at([lx,0.2,lz],[0,0,0],1,()=>{ lampPost(S,5); if(night>0.2){ S.light([0,4.6,0],'#ffcf8a',2.2*night,14,{size:0.2});
        // the pool of light on the ground and the glow of the bulb: visible even past the shaded lights (NL)
        S.part([0,0.06,0],{kind:'glow',s:5.5,c:'#ffb866',a:0.3*night,n:[0,1,0]}); S.part([0,4.55,0],{kind:'glow',s:0.6,c:'#ffd9a0',a:0.8*night}); } }); }
    for(let t=0;t<4;t++){ const a=r()*6.283; S.at([cx+Math.cos(a)*(B/2-1.6),0.2,cz+Math.sin(a)*(B/2-1.6)],[0,r()*360,0],0.55,()=>roundTree(S,5)); }
    // street furniture on the sidewalk, facing the road: benches, bins, hydrants
    for(let k=0;k<(o.props===undefined?6:o.props);k++){ const t=(r()-0.5)*(B-10), e=B/2-1.1, [px,pz,ry]=[[t,-e,180],[t,e,0],[-e,t,270],[e,t,90]][Math.floor(r()*4)];
      S.at([cx+px,0.2,cz+pz],[0,ry,0],1,()=>[()=>bench(S),()=>trashBin(S),()=>hydrant(S)][k%3]()); } }
  // crossings and traffic lights at the intersections (none on the outer side of the border roads)
  const zebra={c:'#e2ded2',r:0.7};
  for(let i=0;i<=nx;i++) for(let j=0;j<=nz;j++){ const ix=X0+i*T, iz=Z0+j*T, e=Wd/2+1.6;
    for(const [dx,dz] of [[e,0],[-e,0],[0,e],[0,-e]]){ if((i===0&&dx<0)||(i===nx&&dx>0)||(j===0&&dz<0)||(j===nz&&dz>0)) continue; const ax=dx!==0;
      for(let k=-3;k<=3;k++) S.at([ix+dx+(ax?0:k*1.7),0.012,iz+dz+(ax?k*1.7:0)],[-90,ax?90:0,0],1,()=>S.quad(0.8,2.4,zebra)); }
    for(const [sx,sz] of [[1,1],[-1,-1]]){ const x=ix+sx*(Wd/2+0.5), z=iz+sz*(Wd/2+0.5); if(Math.abs(x)<nx*T/2&&Math.abs(z)<nz*T/2) S.at([x,0.2,z],[0,sx>0?0:180,0],1,()=>trafficLight(S,{on:r()<0.5?0:2})); } }
  const cols=['#b3362d','#2e5f9a','#d9d6cf','#202326','#6c7a85','#d1a23a'];
  // a car that would stand in another one is left out (its random draws are still taken: the others do not move)
  const taken=[], car1=(p,yaw,alongX)=>{ const body=cols[Math.floor(r()*cols.length)], w=alongX?4.6:2.1, d=alongX?2.1:4.6;
    if(taken.some(t=>Math.abs(t[0]-p[0])<(t[2]+w)/2&&Math.abs(t[1]-p[2])<(t[3]+d)/2)) return;
    taken.push([p[0],p[2],w,d]); S.at(p,[0,yaw,0],1,()=>car(S,{body})); };
  for(let c=0;c<(o.cars===undefined?20:o.cars);c++){ const alongX=r()<0.5, lane=(r()<0.5?-1:1)*Wd*0.22; const i=Math.floor(r()*(alongX?nz+1:nx+1));
    const p=alongX?[X0+r()*nx*T,0,Z0+i*T+lane]:[X0+i*T+lane,0,Z0+r()*nz*T];
    car1(p,alongX?(lane>0?90:-90):(lane>0?180:0),alongX); }
  // cars parked along the curbs, out of the crossings
  for(let c=0;c<(o.parked===undefined?Math.floor((o.cars===undefined?20:o.cars)*0.8):o.parked);c++){ const alongX=r()<0.5, lane=(r()<0.5?-1:1)*(Wd/2-1.2), i=Math.floor(r()*(alongX?nz+1:nx+1)), u=Wd/2+4+r()*(B-8);
    const k=Math.floor(r()*(alongX?nx:nz)), p=alongX?[X0+k*T+u,0,Z0+i*T+lane]:[X0+i*T+lane,0,Z0+k*T+u];
    car1(p,alongX?90:0,alongX); }
  if(o.people) crowd(S,{area:[X0,Z0,X0+nx*T,Z0+nz*T],n:o.people,y:0.2,eye:o.eye,seed:(o.seed||61)+5,keep:(x,z)=>lots.every(l=>Math.abs(l[0]-x)>B/2-3||Math.abs(l[1]-z)>B/2-3)});
  return {lots}; }
// interior room (open towards +Z for the camera): o: {w 6, d 5, h 2.8, wall, floor, window: true (light from it), furniture: true, lamp: true, night}
function room(S,o={}){ const w=o.w||6, d=o.d||5, h=o.h||2.8, wall={c:o.wall||'#d8d0c4',r:0.85}, floor={c:o.floor||'#8a6646',r:0.55,p:'stripes',s:0.25};
  S.at([0,-0.05,0],[0,0,0],1,()=>S.box(w,0.1,d,floor)); S.at([0,h+0.05,0],[0,0,0],1,()=>S.box(w,0.1,d,wall));
  S.at([-w/2-0.05,h/2,0],[0,0,0],1,()=>S.box(0.1,h,d,wall));
  // back wall with a window
  if(o.window!==false){ const ww=w*0.4, wh=h*0.5; S.at([0,h/2,-d/2-0.05],[0,0,0],1,()=>{ S.at([-(w+ww)/4,0,0],[0,0,0],1,()=>S.box((w-ww)/2,h,0.1,wall)); S.at([(w+ww)/4,0,0],[0,0,0],1,()=>S.box((w-ww)/2,h,0.1,wall));
      S.at([0,(h+wh)/4+wh/4,0],[0,0,0],1,()=>S.box(ww,(h-wh)/2,0.1,wall)); S.at([0,-(h+wh)/4-wh/4,0],[0,0,0],1,()=>S.box(ww,(h-wh)/2,0.1,wall)); });
    S.at([0,h/2,-d/2-0.3],[0,0,0],1,()=>S.areaLight(ww,wh,o.night?'#7f9cff':'#fff3dc',o.night?1:5,d*2.5)); }
  else S.at([0,h/2,-d/2-0.05],[0,0,0],1,()=>S.box(w,h,0.1,wall));
  S.at([w/2+0.05,h/2,0],[0,0,0],1,()=>S.box(0.1,h,d,wall));
  if(o.furniture!==false){ S.at([0,0,0],[0,0,0],1,()=>table(S)); S.at([-0.9,0,0.3],[0,60,0],1,()=>chair(S)); S.at([0.9,0,-0.2],[0,-110,0],1,()=>chair(S));
    S.at([-w/2+0.25,0,-d/4],[0,90,0],1,()=>shelf(S)); }
  if(o.lamp!==false) S.at([0,h-0.4,0],[0,0,0],1,()=>{ S.cyl(0.02,0.02,0.8,4,{c:'#222'}); S.at([0,-0.45,0],[0,0,0],1,()=>S.cyl(0.08,0.25,0.22,14,{c:'#f0e6d0',e:0.4})); S.light([0,-0.6,0],'#ffd7a0',o.night?2.5:0.8,6,{size:0.1}); });
  return S; }

// ========== props ==========
function table(S,w=1.4,d=0.8,h=0.75,col='#7a5536'){ const m={c:col,r:0.55,p:'stripes',s:0.2}; S.at([0,h,0],[0,0,0],1,()=>S.box(w,0.05,d,m));
  for(const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1]]) S.at([x*(w/2-0.06),h/2,z*(d/2-0.06)],[0,0,0],1,()=>S.box(0.05,h,0.05,m)); }
function chair(S,col='#6b4a33'){ const m={c:col,r:0.6}; S.at([0,0.45,0],[0,0,0],1,()=>S.box(0.45,0.05,0.45,m)); S.at([0,0.75,-0.2],[0,0,0],1,()=>S.box(0.45,0.55,0.04,m));
  for(const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1]]) S.at([x*0.19,0.225,z*0.19],[0,0,0],1,()=>S.box(0.04,0.45,0.04,m)); }
function shelf(S,w=1.2,h=1.8,col='#5b4330'){ const m={c:col,r:0.6}; S.at([0,h/2,0],[0,0,0],1,()=>{ S.at([-w/2,0,0],[0,0,0],1,()=>S.box(0.03,h,0.35,m)); S.at([w/2,0,0],[0,0,0],1,()=>S.box(0.03,h,0.35,m)); });
  for(let i=0;i<5;i++){ S.at([0,0.05+i*h/4.5,0],[0,0,0],1,()=>S.box(w,0.03,0.35,m)); if(i<4) for(let b=0;b<7;b++) S.at([-w/2+0.1+b*0.14,0.2+i*h/4.5,0],[0,0,rnd(-6,6)],1,()=>S.box(0.1,0.28,0.24,{c:['#7a2f2a','#2f4a6e','#c9a35a','#3c5a3a'][b%4],r:0.7})); } }
// true within w/2 of the line through pts [[x,z]..]: the colour of a path in a terrain
function onPath(x,z,pts,w){ return pts.slice(1).some(([bx,bz],i)=>{ const [ax,az]=pts[i], dx=bx-ax, dz=bz-az, t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    return Math.hypot(x-ax-dx*t,z-az-dz*t)<w/2; }); }
// small things that break a flat ground: tufts, flowers and pebbles (own random draws: the scene around does not move)
// o: {area [x0,z0,x1,z1], n 200, y (x,z)=>height, keep (x,z)=>bool, seed, scale 1, flowers true}
function groundDetail(S,o={}){ const r=mulberry32(o.seed||7), [x0,z0,x1,z1]=o.area||[-20,-20,20,20], k=o.scale||1;
  for(let i=0,t=0;i<(o.n||200)&&t<(o.n||200)*5;t++){ const x=x0+r()*(x1-x0), z=z0+r()*(z1-z0); if(o.keep&&!o.keep(x,z)) continue; i++; const kind=r(), y=o.y?o.y(x,z):0;
    S.at([x,y,z],[0,r()*360,0],k,()=>{ if(kind<0.62) for(const [dx,a] of [[-0.09,18],[0,0],[0.09,-18]]) S.at([dx,0.11,0],[0,0,a],1,()=>S.cyl(0,0.05,0.26,4,{c:'#4f8a38',r:0.9}));
      else if(kind<0.82&&o.flowers!==false) S.at([0,0.1,0],[0,0,0],1,()=>S.ssphere(0.09,{c:['#f4e9a0','#f2f2f2','#e5807a'][i%3],r:0.8},6));
      else S.at([0,0.04,0],[0,0,0],1,()=>S.ssphere([0.17,0.08,0.13],{c:'#9a968c',r:0.95},8)); }); } }
function bench(S,col='#6b4a33'){ const m={c:col,r:0.65,p:'stripes',s:0.2}, iron={c:'#2a2c2f',r:0.4,m:0.7}; S.at([0,0.45,0],[0,0,0],1,()=>S.box(1.6,0.06,0.45,m)); S.at([0,0.75,-0.2],[-12,0,0],1,()=>S.box(1.6,0.3,0.05,m));
  for(const x of [-0.7,0.7]){ S.at([x,0.22,0],[0,0,0],1,()=>S.box(0.06,0.45,0.42,iron));
    S.at([x,0.66,-0.21],[-12,0,0],1,()=>S.box(0.05,0.42,0.04,iron)); } }   // the irons that hold the back
function trashBin(S){ S.at([0,0.45,0],[0,0,0],1,()=>S.cyl(0.25,0.22,0.9,12,{c:'#3b4a3a',r:0.5,m:0.4,p:'grate',s:0.3})); }
function hydrant(S){ const m={c:'#b8322a',r:0.45,m:0.3}; S.at([0,0.3,0],[0,0,0],1,()=>S.cyl(0.11,0.13,0.6,10,m)); S.at([0,0.65,0],[0,0,0],1,()=>S.ssphere(0.12,m,10));
  S.at([0,0.4,0],[0,0,90],1,()=>S.cyl(0.05,0.05,0.4,8,m)); }
function crateStack(S,n=5,s=0.9){ for(let i=0;i<n;i++){ const lvl=i<3?0:i<5?1:2, x=lvl===0?(i-1)*s*1.05:lvl===1?(i-3.5)*s*1.05:0; S.at([x,lvl*s,rnd(-0.08,0.08)],[0,rnd(-8,8),0],1,()=>crate(S,s)); } }
function signPost(S,text='EXIT',col='#2f6e3a'){ S.at([0,1.2,0],[0,0,0],1,()=>S.cyl(0.04,0.04,2.4,6,{c:'#777',m:0.7,r:0.4})); S.at([0,2.2,0.05],[0,0,0],1,()=>{ S.box(1.2,0.45,0.04,{c:col,r:0.5}); S.at([0,0,0.024],[0,0,0],1,()=>S.blockText(text,Math.min(0.045,1.05/(text.length*6-1)),0.01,{c:'#ffffff',e:0.2})); }); }

// ========== vehicles ==========
// boat / small ship hull (bow towards +Z, waterline at y=0): o: {L 8, beam 2.6, hull, deck, cabin: true, mast: false}
function boat(S,o={}){ const L=o.L||8, bm=o.beam||2.6, hull={c:o.hull||'#e8e4da',r:0.45,p:'panels',s:0.8,g:0.2}, deck={c:o.deck||'#9a7552',r:0.7,p:'stripes',s:0.15};
  const rings=[]; for(let i=0;i<=12;i++){ const t=i/12, z=-L/2+t*L, w=bm/2*Math.pow(Math.sin(Math.min(t*1.15,1)*Math.PI*0.5+0.0001),0.55)*(t>0.85?(1-(t-0.85)/0.15*0.9):1), dp=1*(0.7+0.3*Math.sin(t*Math.PI));
    rings.push([[-w,0.8,z],[-w*0.95,0,z],[-w*0.6,-dp*0.7,z],[0,-dp,z],[w*0.6,-dp*0.7,z],[w*0.95,0,z],[w,0.8,z]]); }
  S.loft(rings,hull); S.at([0,0.75,-0.2],[0,0,0],1,()=>S.box(bm*0.85,0.08,L*0.8,deck));
  if(o.cabin!==false) S.at([0,1.45,-L*0.12],[0,0,0],1,()=>{ S.sbox(bm*0.62,1.3,L*0.3,{c:'#f2f0ea',r:0.4},0.1); S.at([0,0.2,L*0.15+0.01],[0,0,0],1,()=>S.quad(bm*0.5,0.5,{c:'#1d2a33',r:0.08,m:0.6})); });
  if(o.mast) S.at([0,4,L*0.1],[0,0,0],1,()=>S.cyl(0.07,0.09,7,6,{c:'#c9c3b5',r:0.5}));
  S.at([0,0.95,L*0.32],[0,0,0],1,()=>S.box(0.1,0.3,0.1,{c:'#333'})); return S; }
// small plane (nose +Z): o: {body, wing, span 9}
function plane(S,o={}){ const b={c:o.body||'#e7e3db',r:0.35,m:0.3,p:'panels',s:0.6}, w=o.span||9, wg={c:o.wing||'#c9433a',r:0.4,m:0.2};
  S.at([0,0,0],[90,0,0],1,()=>S.lathe([[0,-3.8],[0.2,-3.6],[0.5,-2.4],[0.6,-0.5],[0.55,1.5],[0.35,3.3],[0,3.6]],b));
  S.at([0,-0.1,0.4],[0,0,0],1,()=>S.box(w,0.1,1.3,wg)); S.at([0,0.1,-3.2],[0,0,0],1,()=>S.box(3,0.06,0.7,wg)); S.at([0,0.7,-3.2],[0,0,0],1,()=>S.box(0.06,1.1,0.9,wg));
  S.at([0,0.45,1.2],[0,0,0],1,()=>S.ellipsoid([0.42,0.3,0.7],{c:'#1d2a33',r:0.05,m:0.6},12)); S.at([0,0,3.85],[0,0,0],1,()=>S.box(2,0.08,0.08,{c:'#222'})); return S; }
// truck (front +Z): o: {cab, box}
function truck(S,o={}){ const cab={c:o.cab||'#2f5d8a',r:0.4,m:0.4,p:'panels',s:0.6}, bx={c:o.box||'#dedad2',r:0.6,p:'panels',s:1}, dark='#1e2023';
  S.at([0,1.5,1.9],[0,0,0],1,()=>S.sbox(2.3,2,1.6,cab,0.12)); S.at([0,1.9,2.71],[0,0,0],1,()=>S.quad(2,0.8,{c:'#1d2a33',r:0.05,m:0.6}));
  S.at([0,1.8,-1.4],[0,0,0],1,()=>S.box(2.4,2.6,5,bx)); S.at([0,0.55,0],[0,0,0],1,()=>S.box(2.1,0.3,7.4,{c:dark}));
  for(const z of [2,-0.8,-3]) for(const x of [-1.05,1.05]) S.at([x,0.5,z],[0,0,90],1,()=>S.cyl(0.5,0.5,0.35,14,{c:dark,r:0.8}));
  for(const x of [-0.85,0.85]) S.at([x,1,2.71],[0,0,0],1,()=>S.quad(0.3,0.18,{c:'#fff6d8',e:1})); return S; }

// ========== creatures ==========
// quadruped (head towards +Z, feet on y=0): o: {kind: 'dog'|'wolf'|'horse'|'deer'|'cat', col, belly, walk 0..1 (leg phase), s (scale)}
function quadruped(S,o={}){ const K={dog:[0.75,0.5,0.32,0.28,0.5],wolf:[0.9,0.55,0.34,0.3,0.6],horse:[1.4,1.25,0.6,0.55,0.95],deer:[1.1,1.0,0.42,0.38,0.8],cat:[0.42,0.22,0.17,0.15,0.4]}[o.kind||'dog'];
  const [L,leg,bw,bh,neck]=K, col=o.col||'#8a6a4a', fur={c:col,r:0.9,p:'fabric',s:0.25}, ph=(o.walk||0)*6.283, y0=leg;
  S.at([0,y0+bh*0.35,0],[0,0,0],1,()=>S.ellipsoid([bw*0.55,bh*0.7,L*0.55],fur,16));
  for(const [x,z,p] of [[-1,1,0],[1,1,Math.PI],[-1,-1,Math.PI],[1,-1,0]]){ const sw=Math.sin(ph+p)*0.25*(o.walk?1:0);
    S.limb([x*bw*0.32,y0+bh*0.1,z*L*0.36],[x*bw*0.34,leg*0.45,z*L*0.36+sw*leg*0.5],bw*0.17,bw*0.11,fur,10);
    S.limb([x*bw*0.34,leg*0.45,z*L*0.36+sw*leg*0.5],[x*bw*0.34,0.03,z*L*0.36+sw*leg*0.8],bw*0.11,bw*0.08,fur,8); }
  const nb=[0,y0+bh*0.6,L*0.45], hd=[0,y0+bh*0.6+neck*0.6,L*0.45+neck*0.45]; S.limb(nb,hd,bw*0.28,bw*0.2,fur,10);
  S.at(hd,[15,0,0],1,()=>{ S.ellipsoid([bw*0.26,bw*0.26,bw*0.36],fur,12); S.at([0,-bw*0.05,bw*0.38],[0,0,0],1,()=>S.ellipsoid([bw*0.14,bw*0.13,bw*0.22],fur,10));
    for(const x of [-1,1]){ S.at([x*bw*0.15,bw*0.25,-bw*0.05],[0,0,x*15],1,()=>S.cyl(0,bw*0.08,bw*0.25,6,fur)); S.at([x*bw*0.13,bw*0.07,bw*0.26],[0,0,0],1,()=>S.ssphere(bw*0.035,{c:'#111',r:0.1},8)); }
    if(o.kind==='deer') for(const x of [-1,1]) S.limb([x*bw*0.1,bw*0.25,0],[x*bw*0.4,bw*1.1,-bw*0.2],bw*0.04,bw*0.02,{c:'#d9cbb0'},6); });
  S.limb([0,y0+bh*0.5,-L*0.5],[0,y0+bh*(o.kind==='horse'?-0.2:0.4),-L*0.5-neck*0.6],bw*0.1,bw*0.04,fur,8); return S; }
// bird with spread wings (head +Z): o: {span 1, col, flap 0..1}
function bird(S,o={}){ const sp=o.span||1, c={c:o.col||'#f2f2ef',r:0.8,p:'fabric',s:0.1}, f=((o.flap||0.3)-0.5)*50;
  S.ellipsoid([sp*0.08,sp*0.08,sp*0.22],c,10); S.at([0,sp*0.04,sp*0.22],[0,0,0],1,()=>{ S.ssphere(sp*0.06,c,10); S.at([0,0,sp*0.07],[90,0,0],1,()=>S.cyl(0,sp*0.02,sp*0.08,6,{c:'#e0a030'})); });
  for(const x of [-1,1]) S.at([x*sp*0.05,0,0],[0,0,x*f],1,()=>S.poly([[0,0,sp*0.1],[x*sp*0.5,0,-sp*0.02],[x*sp*0.48,0,-sp*0.12],[0,0,-sp*0.08]],c));
  return S; }
// fish (head +Z): o: {L 0.4, col}
function fish(S,o={}){ const L=o.L||0.4, c={c:o.col||'#8fa9b8',r:0.3,m:0.5,p:'hex',s:0.05}; S.ellipsoid([L*0.12,L*0.22,L*0.5],c,12);
  S.poly([[0,0,-L*0.45],[0,L*0.2,-L*0.75],[0,-L*0.2,-L*0.75]],c); return S; }

// ========== crowds ==========
// people over an area (cheap humanoids far away, posed figures close to the eye): o: {area [x0, z0, x1, z1], n 40, y 0, eye, near 25 (m), seed, keep(x, z) filter, poses ['walk', 'idle', ...]}
function crowd(S,o={}){ const r=mulberry32(o.seed||71), A=o.area||[-10,-10,10,10], N=o.n||40, near=o.near||25, eye=o.eye||S.eye;
  const shirts=['#a33b2f','#2e5f9a','#d9d6cf','#3c6e47','#c9a35a','#5a4a7a','#202326','#d07a3a'], pants=['#2a2f3a','#3d3a35','#55606e','#1b1d22'];
  const ps=o.poses||['walk','idle','walk','talk'];
  const spots=[];   // nobody stands in somebody else
  for(let i=0,t=0;i<N&&t<N*20;t++){ const x=A[0]+r()*(A[2]-A[0]), z=A[1]+r()*(A[3]-A[1]); if(o.keep&&!o.keep(x,z)) continue;
    if(spots.some(([a,b])=>Math.hypot(a-x,b-z)<0.7)) continue; spots.push([x,z]); i++;
    const y=o.ground?o.ground(x,z):(o.y||0), sh=shirts[Math.floor(r()*shirts.length)], pa=pants[Math.floor(r()*pants.length)], yaw=r()*360;
    const close=eye&&Math.hypot(eye[0]-x,eye[2]-z)<near;
    if(close&&typeof figure==='function'){ const P=pose(ps[Math.floor(r()*ps.length)],{phase:r()});
      S.at([x,y,z],[0,yaw,0],1,()=>figure(S,{...P,build:r()<0.5?'f':'m',suit:CLOTH(sh),jacket:null,backpack:false,plates:false,accent:null,hair:['#2a1d14','#6b4a2a','#c9a36a','#111'][Math.floor(r()*4)],hairStyle:['short','long','tail','bun','curly'][Math.floor(r()*5)],skin:SKIN(SKIN_TONES[Math.floor(r()*6)]),h:1.6+r()*0.25}));
    } else S.at([x,y,z],[0,yaw,0],0.9+r()*0.2,()=>humanoid(S,{body:sh,legs:pa})); }
  return S; }
