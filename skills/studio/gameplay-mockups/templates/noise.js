'use strict';
//  noise.js: seeded noises, seamless textures, material patterns and seeded variants of a scene (reference/noise.md).
//  Loaded after engine.js; every function here is pure (the seed is an argument, no global state).
//  world.js keeps simplex2 / fbm2 / ridged2 / worley2 / warp2 for terrains; these add what tiles, flows or varies.

// ---------- hash and gradient noise (px, py: period in lattice cells, 0 = not periodic) ----------
function nHash(x,y,seed=0){ let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(seed|0,1442695041))|0;
  h=Math.imul(h^(h>>>13),1274126177); h=Math.imul(h^(h>>>16),2246822519); return ((h^(h>>>13))>>>0)/4294967296; }
const nWrap=(i,p)=>p?((i%p)+p)%p:i;
const nFade=t=>t*t*t*(t*(t*6-15)+10), nMix=(a,b,t)=>a+(b-a)*t, nClamp=(x,a=0,b=1)=>x<a?a:x>b?b:x;
const nStep=(a,b,x)=>{ const t=nClamp((x-a)/(b-a)); return t*t*(3-2*t); };
// value noise (0..1)
function valueNoise(x,y,seed=0,px=0,py=px){ const i=Math.floor(x), j=Math.floor(y), a=nFade(x-i), b=nFade(y-j), h=(p,q)=>nHash(nWrap(i+p,px),nWrap(j+q,py),seed);
  return nMix(nMix(h(0,0),h(1,0),a),nMix(h(0,1),h(1,1),a),b); }
// Perlin gradient noise (0..1, mean 0.5)
function perlin(x,y,seed=0,px=0,py=px){ const i=Math.floor(x), j=Math.floor(y), fx=x-i, fy=y-j;
  const g=(p,q)=>{ const a=nHash(nWrap(i+p,px),nWrap(j+q,py),seed)*6.28318530718; return Math.cos(a)*(fx-p)+Math.sin(a)*(fy-q); };
  const a=nFade(fx), b=nFade(fy); return nClamp(0.5+0.7071*nMix(nMix(g(0,0),g(1,0),a),nMix(g(0,1),g(1,1),a),b)); }
// seeded 3D gradient noise (-1..1)
function perlin3(x,y,z,seed=0){ const i=Math.floor(x), j=Math.floor(y), k=Math.floor(z), fx=x-i, fy=y-j, fz=z-k;
  const g=(p,q,r)=>{ const h=(nHash(i+p+Math.imul(k+r,57),j+q+Math.imul(k+r,131),seed)*12)|0, dx=fx-p, dy=fy-q, dz=fz-r;
    const u=h<8?dx:dy, v=h<4?dy:h<8?dz:dx; return ((h&1)?-u:u)+((h&2)?-v:v); };
  const a=nFade(fx), b=nFade(fy), c=nFade(fz), l=r=>nMix(nMix(g(0,0,r),g(1,0,r),a),nMix(g(0,1,r),g(1,1,r),a),b); return nMix(l(0),l(1),c); }

// ---------- fractals ----------
// o: {type 'fbm' | 'ridged' | 'turbulence' | 'billow', oct 5, gain 0.5, seed 0, px, py (period: the lacunarity is 2 so it stays periodic)} -> 0..1
function fractal(x,y,o={}){ const oct=o.oct||5, gain=o.gain===undefined?0.5:o.gain, t=o.type||'fbm', seed=o.seed||0, px=o.px||0, py=o.py===undefined?px:o.py;
  let s=0, a=1, sum=0, w=1, f=1;
  for(let i=0;i<oct;i++){ let v=perlin(x*f,y*f,seed+i*101,px*f,py*f);
    if(t==='ridged'){ v=1-Math.abs(v*2-1); v*=v*w; w=nClamp(v*2); } else if(t==='turbulence') v=Math.abs(v*2-1); else if(t==='billow') v=Math.abs(v*2-1)**0.6;
    s+=a*v; sum+=a; a*=gain; f*=2; }
  return s/sum; }
// cellular noise: o: {seed, px, py, jitter 1, metric 'euclid' | 'manhattan' | 'chebyshev'} -> {f1, f2, edge (f2 - f1: 0 on a border), id 0..1, cx, cy (the point)}
function worley(x,y,o={}){ const seed=o.seed||0, px=o.px||0, py=o.py===undefined?px:o.py, k=o.jitter===undefined?1:o.jitter, i=Math.floor(x), j=Math.floor(y), m=o.metric;
  let f1=9, f2=9, id=0, cx=0, cy=0;
  for(let q=-2;q<=2;q++) for(let p=-2;p<=2;p++){ const a=nWrap(i+p,px), b=nWrap(j+q,py), X=i+p+0.5+(nHash(a,b,seed)-0.5)*k, Y=j+q+0.5+(nHash(a,b,seed+7)-0.5)*k, dx=Math.abs(X-x), dy=Math.abs(Y-y);
    const d=m==='manhattan'?dx+dy:m==='chebyshev'?Math.max(dx,dy):Math.sqrt(dx*dx+dy*dy);
    if(d<f1){ f2=f1; f1=d; id=nHash(a,b,seed+13); cx=X; cy=Y; } else if(d<f2) f2=d; }
  return {f1,f2,edge:f2-f1,id,cx,cy}; }
// domain warp: the point (x, y) pushed by noise; o: {k 1 (strength, lattice cells), seed, px, py, oct 3} -> [x, y]
function warpAt(x,y,o={}){ const k=o.k===undefined?1:o.k, f={oct:o.oct||3,px:o.px,py:o.py}, s=o.seed||0;
  return [x+(fractal(x,y,{...f,seed:s+31})-0.5)*2*k, y+(fractal(x,y,{...f,seed:s+67})-0.5)*2*k]; }
// curl of a noise field: a swirling flow without sources or sinks (smoke, particles, hair, strokes); o: {seed, oct 3, px, py}
function curl2(x,y,o={}){ const f={oct:o.oct||3,seed:o.seed||0,px:o.px,py:o.py}, e=0.001, p=(a,b)=>fractal(a,b,f);
  return [(p(x,y+e)-p(x,y-e))/(2*e), -(p(x+e,y)-p(x-e,y))/(2*e)]; }
function curl3(x,y,z,seed=0){ const e=0.001, P=(n,a,b,c)=>perlin3(a,b,c,seed+n*977);
  const d=(n,ax)=>{ const v=[x,y,z], w=[x,y,z]; v[ax]+=e; w[ax]-=e; return (P(n,...v)-P(n,...w))/(2*e); };
  return [d(2,1)-d(1,2), d(0,2)-d(2,0), d(1,0)-d(0,1)]; }

// ---------- blue noise ----------
// points at least r apart, evenly spread (Bridson); o.wrap: the set tiles. For scatter, stars, freckles, rain on a glass
function poissonDisk(w,h,r,seed=1,o={}){ const rand=mulberry32(seed), wrap=!!o.wrap, cell=r/Math.SQRT2, gw=Math.max(1,Math.floor(w/cell)), gh=Math.max(1,Math.floor(h/cell));
  const grid=new Array(gw*gh), out=[], active=[];
  const at=p=>[Math.min(gw-1,p[0]/w*gw|0),Math.min(gh-1,p[1]/h*gh|0)];
  const free=p=>{ const [i,j]=at(p); for(let b=-3;b<=3;b++) for(let a=-3;a<=3;a++){ let x=i+a, y=j+b; if(wrap){ x=nWrap(x,gw); y=nWrap(y,gh); } else if(x<0||y<0||x>=gw||y>=gh) continue;
        for(const q of grid[y*gw+x]||[]){ let dx=Math.abs(q[0]-p[0]), dy=Math.abs(q[1]-p[1]); if(wrap){ dx=Math.min(dx,w-dx); dy=Math.min(dy,h-dy); } if(dx*dx+dy*dy<r*r) return false; } }
    return true; };
  const add=p=>{ const [i,j]=at(p); (grid[j*gw+i]||(grid[j*gw+i]=[])).push(p); out.push(p); active.push(p); };
  add([rand()*w,rand()*h]);
  while(active.length){ const n=rand()*active.length|0, p=active[n]; let found=false;
    for(let k=0;k<24&&!found;k++){ const a=rand()*6.283185, d=r*(1+rand()); let q=[p[0]+Math.cos(a)*d,p[1]+Math.sin(a)*d];
      if(wrap) q=[nWrap(q[0],w),nWrap(q[1],h)]; else if(q[0]<0||q[1]<0||q[0]>=w||q[1]>=h) continue;
      if(free(q)){ add(q); found=true; } }
    if(!found){ active[n]=active[active.length-1]; active.pop(); } }
  return out; }
// blue-noise threshold mask n x n (0..1, tiles): dithering without the clumps of rnd() (void and cluster)
const _blue=new Map();
function blueMask(n=64,seed=1){ const key=n+'/'+seed; if(_blue.has(key)) return _blue.get(key);
  const N=n*n, E=new Float64Array(N), on=new Uint8Array(N), rank=new Float32Array(N), R=6, G=[];
  for(let y=-R;y<=R;y++) for(let x=-R;x<=R;x++) G.push([x,y,Math.exp(-(x*x+y*y)/4.5)]);
  const put=(p,s)=>{ on[p]=s>0?1:0; const px=p%n, py=p/n|0; for(const [x,y,v] of G) E[((py+y+n)%n)*n+(px+x+n)%n]+=s*v; };
  const best=(state,sign)=>{ let b=-1, v=-Infinity; for(let p=0;p<N;p++) if(on[p]===state&&sign*E[p]>v){ v=sign*E[p]; b=p; } return b; };
  const rand=mulberry32(seed), first=Math.max(1,N/10|0); for(let c=0;c<first;){ const p=rand()*N|0; if(!on[p]){ put(p,1); c++; } }
  for(let i=0;i<N;i++){ const c=best(1,1); put(c,-1); const v=best(0,-1); put(v,1); if(v===c) break; }   // spread the first points
  const keep=on.slice(), Ek=E.slice();
  for(let c=first-1;c>=0;c--){ const p=best(1,1); put(p,-1); rank[p]=c/N; }
  on.set(keep); E.set(Ek); for(let c=first;c<N;c++){ const p=best(0,-1); put(p,1); rank[p]=c/N; }
  _blue.set(key,rank); return rank; }

// ---------- patterns: PATTERNS.<name>(u, v, seed, o) -> [r, g, b] 0..1, seamless over u, v in [0, 1) ----------
// o: {colors: ['#..', ...] (replaces the palette of the pattern, same order)}
const nHex=h=>{ h=h.replace('#',''); return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255); };
const nLerp=(a,b,t)=>{ t=nClamp(t); return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]; };
const nShade=(c,k)=>[nClamp(c[0]*k),nClamp(c[1]*k),nClamp(c[2]*k)];
function nRamp(colors,t){ const n=colors.length-1, x=nClamp(t)*n, i=Math.min(n-1,x|0); return nLerp(colors[i],colors[i+1],x-i); }
const PATTERNS={};
const nPattern=(name,defaults,fn)=>{ const d=defaults.map(nHex); PATTERNS[name]=(u,v,seed=0,o)=>fn(u-Math.floor(u),v-Math.floor(v),seed|0,o&&o.colors?o.colors.map(nHex):d); PATTERNS[name].colors=defaults; };
// periodic fractal over the tile, f cells across (fy down)
const nF=(u,v,f,seed,oct=4,type='fbm',fy=f)=>fractal(u*f,v*fy,{seed,oct,type,px:f,py:fy});
// wood and planks take raw u, v: called with metres (patternTex) knots and tones never repeat; on a canvas they repeat every `span` tiles
const nRaw=(name,defaults,fn)=>{ const d=defaults.map(nHex); PATTERNS[name]=(u,v,seed=0,o)=>fn(u,v,seed|0,o&&o.colors?o.colors.map(nHex):d,(o&&o.span)|0); PATTERNS[name].colors=defaults; };
nRaw('wood',['#3e2412','#8a5a30','#c4955c'],(u,v,s,c,span)=>{ let knot=0, dark=0;
  if(span!==1){ const k=worley(u*2.3,v*2.3,{seed:s+4,px:span*23/10|0}), has=k.id>0.72; if(has){ const q=(1-nStep(0,0.2+k.id*0.25,k.f1))**2; knot=k.id*37%1<0.5?q:-0.8*q; dark=q*q; } }
  const bend=(nF(u,v,2,s,3)-0.5)*1.5+(nF(u,v,6,s+1,2)-0.5)*0.22+knot*1.5, y=v*11+bend, ring=y-Math.floor(y), t=nStep(0,0.8,ring)*(1-nStep(0.86,1,ring));
  return nShade(nRamp(c,0.82-t*0.52-dark*0.55+(nF(u,v,3,s+2,3,'fbm',96)-0.5)*1.1+(nF(u,v,2,s+6,3)-0.5)*0.5),1); });
nRaw('planks',['#4a2f1a','#8d6238','#b98d5a'],(u,v,s,c,span)=>{ const rows=5, r=Math.floor(v*rows), R=nWrap(r,span*rows), x=u*2+nHash(R,1,s), b=Math.floor(x), B=nWrap(b,span*2), id=nHash(B,R,s+3);
  const gap=Math.min((v*rows-r)*(1/rows),(x-b)*0.5), g=(nF(u,v,3,s+nWrap(B,7)*5+nWrap(R,11)*17,4,'fbm',64)-0.5)*1.3+(nF(u,v,4,s+9,2)-0.5)*0.5;
  return nShade(nRamp(c,0.25+id*0.55+g*0.55),0.25+0.75*nStep(0.001,0.008,gap)); });
nPattern('marble',['#6b6f78','#cfcdc8','#f1efea'],(u,v,s,c)=>{ const [x,y]=warpAt(u*4,v*4,{seed:s,k:1.6,px:4,py:4,oct:5}), a=1-Math.abs(fractal(x,y,{seed:s+2,oct:4,px:4})*2-1), b=1-Math.abs(fractal(x*2,y*2,{seed:s+5,oct:3,px:8})*2-1);
  const vein=Math.max(nStep(0.88,1,a),nStep(0.93,1,b)*0.6); return nLerp(nLerp(c[1],c[2],nF(u,v,6,s+8)),c[0],vein); });
nPattern('granite',['#3b3a3c','#8d8784','#c9bfb6'],(u,v,s,c)=>{ const a=worley(u*40,v*40,{seed:s,px:40}), b=worley(u*90,v*90,{seed:s+4,px:90});
  return nShade(nLerp(nRamp(c,a.id*1.1),b.id>0.8?c[0]:c[2],b.id>0.55&&b.f1<0.45?0.7:0),0.9+0.2*nF(u,v,5,s+9)); });
nPattern('cobble',['#2f2b27','#6f685e','#a59c8d'],(u,v,s,c)=>{ const [x,y]=warpAt(u*7,v*7,{seed:s,k:0.18,px:7,py:7}), w=worley(x,y,{seed:s+1,px:7,jitter:0.8}), dome=nStep(0.02,0.35,w.edge);
  return nLerp(c[0],nShade(nRamp(c,0.45+w.id*0.55),0.75+0.35*dome+(nF(u,v,24,s+3)-0.5)*0.5),nStep(0.03,0.11,w.edge)); });
nPattern('bricks',['#b7ac9c','#8e3b28','#b8603c'],(u,v,s,c)=>{ const rows=8, cols=4, r=Math.floor(v*rows), x=u*cols+(r&1)*0.5, b=Math.floor(x), id=nHash(nWrap(b,cols),r,s);
  const rough=(nF(u,v,32,s+1,3)-0.5)*0.012, ex=Math.min(x-b,1-(x-b))/cols+rough, ey=Math.min(v*rows-r,1-(v*rows-r))/rows+rough, m=nStep(0.004,0.009,Math.min(ex,ey));
  return nLerp(nShade(c[0],0.85+0.3*nF(u,v,48,s+2,2)),nShade(nLerp(c[1],c[2],id),0.72+0.56*nF(u,v,14,s+3+nWrap(b,cols),4)),m); });
nPattern('tiles',['#9a958c','#e4ded2','#2f6f7e'],(u,v,s,c)=>{ const n=6, i=Math.floor(u*n), j=Math.floor(v*n), e=Math.min(u*n-i,1-(u*n-i),v*n-j,1-(v*n-j)), base=(i+j)%2?c[2]:c[1];
  return nLerp(c[0],nShade(base,0.9+0.2*nHash(i,j,s)+(nF(u,v,9,s+1)-0.5)*0.18),nStep(0.015,0.04,e)); });
nPattern('hexes',['#1c1f26','#3d4a5c','#7b93a8'],(u,v,s,c)=>{ const nx=8, ny=10, x=u*nx, y=v*ny; let best=9, second=9, id=0;
  for(let q=-1;q<=2;q++) for(let p=-1;p<=2;p++){ const j=Math.floor(y)+q, i=Math.floor(x)+p, X=i+(j&1)*0.5, d=Math.hypot(X-x,(j-y)*0.866); if(d<best){ second=best; best=d; id=nHash(nWrap(i,nx),nWrap(j,ny),s); } else if(d<second) second=d; }
  return nLerp(c[0],nShade(nLerp(c[1],c[2],id*id),1.1-best*0.35),nStep(0.03,0.09,second-best)); });
nPattern('metal',['#6e737a','#a9aeb4','#d8dbde'],(u,v,s,c)=>nRamp(c,0.5+(nF(u,v,2,s,4,'fbm',128)-0.5)*1.1+(nF(u,v,6,s+1,2,'fbm',256)-0.5)*0.7+(nF(u,v,3,s+2,3)-0.5)*0.35));
nPattern('rust',['#4a4f55','#8c4a22','#c8782f'],(u,v,s,c)=>{ const [x,y]=warpAt(u*5,v*5,{seed:s,k:0.9,px:5,py:5}), m=fractal(x,y,{seed:s+1,oct:6,px:5}), r=nStep(0.48,0.56,m), g=nF(u,v,28,s+2,4);
  return nLerp(nShade(c[0],0.85+0.3*nF(u,v,3,s+3,3,'fbm',96)),nShade(nLerp(c[1],c[2],nStep(0.35,0.65,g)),0.65+0.7*nF(u,v,48,s+4,3)),r); });
nPattern('fabric',['#1f3550','#3a5f8a','#7fa0c4'],(u,v,s,c)=>{ const n=48, x=u*n, y=v*n, over=((Math.floor(x)+Math.floor(y))&1)===1, t=over?x%1:y%1, th=over?nHash(Math.floor(x),3,s):nHash(Math.floor(y),5,s);
  return nShade(nRamp(c,(over?0.62:0.28)+(th-0.5)*0.35+(nF(u,v,4,s+1,4)-0.5)*0.5),0.55+0.55*Math.sin(Math.PI*t)); });
nPattern('leather',['#2b160c','#6a3b22','#9a6038'],(u,v,s,c)=>{ const [x,y]=warpAt(u*22,v*22,{seed:s,k:0.35,px:22,py:22}), w=worley(x,y,{seed:s+1,px:22});
  return nShade(nRamp(c,0.35+0.5*nStep(0,0.3,w.edge)+(nF(u,v,3,s+2,4)-0.5)*0.7),0.92+0.16*w.id); });
nPattern('paper',['#d9cfb8','#efe7d3','#f9f4e6'],(u,v,s,c)=>{ let t=0.55+(nF(u,v,6,s,4)-0.5)*0.55+(nF(u,v,96,s+1,3)-0.5)*0.55; const f=nF(u,v,40,s+2,2,'ridged',8), g=nF(u,v,8,s+3,2,'ridged',40);
  t-=(nStep(0.86,1,f)+nStep(0.86,1,g))*0.22; return nRamp(c,t); });
nPattern('concrete',['#77756f','#9c998f','#b9b5a9'],(u,v,s,c)=>{ const w=worley(u*30,v*30,{seed:s,px:30}), pit=w.id>0.82?1-nStep(0.08,0.2,w.f1):0;
  return nShade(nRamp(c,0.5+(nF(u,v,3,s+1,6)-0.5)*1.4+(nF(u,v,80,s+2,2)-0.5)*0.4),1-0.35*pit); });
nPattern('sand',['#b08a55','#d8b57c','#efd6a4'],(u,v,s,c)=>{ const w=(nF(u,v,3,s,3)-0.5)*1.5, ripple=Math.sin((v*9+w)*6.283185)*0.5+0.5;
  return nRamp(c,0.3+0.45*ripple**2+(nF(u,v,128,s+1,2)-0.5)*0.9+(nF(u,v,5,s+2,3)-0.5)*0.4); });
nPattern('grass',['#2c4a1c','#52782a','#9bb04a'],(u,v,s,c)=>{ const [x,y]=warpAt(u*40,v*14,{seed:s,k:0.8,px:40,py:14});
  return nShade(nRamp(c,0.5+(fractal(x,y,{seed:s+1,oct:3,px:40,py:14})-0.5)*1.9+(nF(u,v,4,s+2,4)-0.5)*1.2),0.9+0.25*nF(u,v,64,s+3,2)); });
nPattern('water',['#0f3a5a','#1f7090','#bfe8ee'],(u,v,s,c)=>{ const [x,y]=warpAt(u*5,v*5,{seed:s,k:0.5,px:5,py:5}), w=worley(x,y,{seed:s+1,px:5});
  return nLerp(nLerp(c[0],c[1],nF(u,v,3,s+2,4)*1.6-0.3),c[2],(1-nStep(0.0,0.22,w.edge))**2*0.85); });
nPattern('ice',['#5d93b8','#a9d3e6','#f2fbff'],(u,v,s,c)=>{ const [x,y]=warpAt(u*5,v*5,{seed:s,k:0.25,px:5,py:5}), w=worley(x,y,{seed:s+1,px:5}), crack=1-nStep(0.0,0.035,w.edge);
  return nLerp(nRamp(c,0.25+w.id*0.3+(nF(u,v,4,s+2,5)-0.5)*1.1),c[2],crack*0.9); });
nPattern('lava',['#1a0d0a','#d8420a','#ffd23a'],(u,v,s,c)=>{ const [x,y]=warpAt(u*5,v*5,{seed:s,k:0.6,px:5,py:5}), w=worley(x,y,{seed:s+1,px:5}), hot=1-nStep(0.02,0.3,w.edge);
  return hot>0.02?nRamp(c,hot*(0.6+0.8*nF(u,v,8,s+2,4))):nShade(c[0],0.7+1.2*nF(u,v,20,s+3,4)); });
nPattern('clouds',['#6f9ed6','#b9d3ee','#ffffff'],(u,v,s,c)=>{ const [x,y]=warpAt(u*3,v*3,{seed:s,k:0.6,px:3,py:3,oct:4}); return nRamp(c,nStep(0.42,0.72,fractal(x,y,{seed:s+1,oct:6,px:3}))); });
nPattern('camo',['#2f3320','#57603a','#8a8355','#b4a67a'],(u,v,s,c)=>{ let r=c[0]; for(let k=1;k<c.length;k++){ const [x,y]=warpAt(u*4,v*4,{seed:s+k*7,k:0.8,px:4,py:4});
    if(fractal(x,y,{seed:s+k*19,oct:3,px:4})>0.54) r=c[k]; } return r; });
nPattern('scales',['#123028','#2f7a5e','#b8d890'],(u,v,s,c)=>{ const nx=10, ny=16, y=v*ny; let out=c[0];
  for(let j=Math.floor(y)-1;j<=Math.floor(y)+2;j++){ const x=u*nx-(j&1)*0.5, i=Math.round(x), dx=x-i, dy=(y-j)*0.62, d=Math.hypot(dx,dy);
    if(d<0.62) out=nShade(nRamp(c,0.25+0.6*nClamp(d*1.4)+(nHash(nWrap(i,nx),nWrap(j,ny),s)-0.5)*0.35),1-0.5*nStep(0.5,0.62,d)); }
  return out; });

function nFind(pat){ const fn=typeof pat==='function'?pat:PATTERNS[pat];
  if(!fn) throw new Error(`no pattern '${pat}': write one of ${Object.keys(PATTERNS).join(' ')}, or a function (u, v, seed) -> [r, g, b] 0..1`); return fn; }
// the tex function of a MATERIALS entry (materials.js: 0..255, u v in metres); o: {scale: tiles per metre 1, colors, seed (added)}
function patternTex(pat,o={}){ const fn=nFind(pat), k=o.scale||1; return (u,v,seed=0)=>fn(u*k,v*k,seed+(o.seed||0),o).map(x=>x*255); }
// a seamless texture canvas of a pattern (name or function (u, v, seed)) for S.texture(name, canvas); o: {size 256, seed, colors, k (brightness 1)}
// The size follows the quality of the render (globalThis.QUALITY_LEVEL or ?quality=): draft 256 at most, standard 512, high and final as asked.
// The pixels of a named pattern are computed once a page for (name, options, size)
const PATTERN_DONE=new Map(), PATTERN_CAP={draft:256, standard:512, normal:512};
function patternCanvas(pat,o={}){ const fn=nFind(pat), span=o.span||1, q={...o,span};
  const level=globalThis.QUALITY_LEVEL||(typeof location!=='undefined'&&new URLSearchParams(location.search).get('quality'));
  const N=Math.min(o.size||Math.min(1024,256*span), PATTERN_CAP[level]||Infinity), cv=document.createElement('canvas'); cv.width=cv.height=N; const x=cv.getContext('2d'), im=x.createImageData(N,N), k=(o.k||1)*255;
  const key=typeof pat==='string'&&JSON.stringify([pat,N,q]), done=key&&PATTERN_DONE.get(key);
  if(done) im.data.set(done);   // a new canvas every time: the caller may paint over it
  else { for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const c=fn(i*span/N,j*span/N,o.seed||0,q), p=(j*N+i)*4; im.data[p]=c[0]*k; im.data[p+1]=c[1]*k; im.data[p+2]=c[2]*k; im.data[p+3]=255; }
    if(key) PATTERN_DONE.set(key,im.data.slice()); }
  x.putImageData(im,0,0); return cv; }

// ---------- seeded variants of a scene ----------
// the moods of the variants: [light preset or 'HH:MM', weather]; variant 1 takes the first one (variant 0 is the scene as written)
const VARIANT_MOODS=[['07:40','mist'],['sunset','clear'],['bluehour','clear'],['night','clear'],['overcast','snow'],['noon','cloudy'],['overcast','rain'],['10:00','clear']];
// the engine's variant (shoot.py --variants N, --variant K; 0 = the scene as written, pixel for pixel): seed() already moves with it.
// In a scene: const V=variantOf(); const roof=V.cycle(['#a8463a','#3f5f8a'],'#a8463a'); ... V.lit (windows on) ... V.light(S,P)
function variantOf(moods=VARIANT_MOODS){ const n=Math.abs(Math.trunc(+(typeof VARIANT!=='undefined'?VARIANT:globalThis.SEED||0))), on=n>0; let calls=0;
  const rand=mulberry32((Math.imul(n+1,2654435761))>>>0), [preset,sky]=on?moods[(n-1)%moods.length]:['',''];
  return {on,n,preset,sky,
    lit:/^(sunset|bluehour|night)$/.test(preset), dark:/^(bluehour|night)$/.test(preset), snow:sky==='snow',
    cycle:(list,def)=>{ const k=calls++; if(!on) return def; const L=list.length, step=[1,1,3,5,7][k%5]; return list[(n*(L%step?step:1)+k*2)%L]; },  // neighbour variants never share it
    rnd:(a,b,def)=>{ const v=a+(b-a)*rand(); return on?v:def===undefined?(a+b)/2:def; },
    // the light and weather of this variant on a finished scene; o: {keepSun (keep P.sun), expo (more exposure, for a dark scene), cover (false: no snow of the engine), ground, r, n, splash}
    light(S,P,o={}){ if(!on) return P; let L=/^\d/.test(preset)?{time:preset}:LIGHT_PRESETS[preset];
      if(preset==='sunset') L={...L,time:'19:10'};   // the sun still up: orange light, not the olive dusk
      if(!L) throw new Error(`no light preset '${preset}': write 'HH:MM' or one of ${Object.keys(LIGHT_PRESETS).join(' ')}`);
      delete P.preset; if(!o.keepSun){ delete P.sun; delete P.sunAz; } const fog=P.fog||0.001;
      Object.assign(P,JSON.parse(JSON.stringify(L))); P.fog=fog; const expo=({night:1.6,bluehour:1.3,sunset:1.35}[preset]||1)*(o.expo||1);
      if(expo!==1) P.grade={...P.grade,expo:((P.grade||{}).expo||1)*expo};
      if(preset==='sunset') P.grade={...P.grade,tint:[1.16,0.93,0.82]};   // apart from the golden hour
      return weather(S,P,sky,o); } }; }
// weather on a finished scene: 'clear' 'cloudy' 'overcast' 'mist' 'rain' 'snow' ('' / undefined: unchanged); o: {ground y, r radius of the particles, n}
function weather(S,P,kind,o={}){ if(!kind) return P;
  const fog=P.fog||0.001, set=(cov,den,f)=>{ P.clouds={...(P.clouds||{}),cov,den}; P.fog=f; };
  if(kind==='clear') set(0.12,0.5,fog*0.8);
  else if(kind==='cloudy') set(0.55,1,fog);
  else if(kind==='overcast'){ set(0.93,1.4,fog*1.8); }
  else if(kind==='mist'){ set(0.35,0.8,Math.max(fog*2.5,0.004)); P.fogH=0.07; }
  else if(kind==='rain'){ set(0.95,1.8,Math.max(fog*1.6,0.0025)); P.wet=0.9; rain(S,{r:o.r||30,y:o.ground||0,n:o.n||2600,splash:o.splash===undefined?350:o.splash,a:0.3}); }
  else if(kind==='snow'){ set(0.8,1.2,Math.max(fog*2.5,0.003)); if(o.cover!==false) P.snow=0.85; snowfall(S,{r:o.r||30,y:o.ground||0,n:o.n||2600}); }
  else throw new Error(`no weather '${kind}': write one of clear cloudy overcast mist rain snow`);
  return P; }
