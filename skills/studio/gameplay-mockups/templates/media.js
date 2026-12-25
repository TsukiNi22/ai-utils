'use strict';
// =====================================================================
//  Natural media: the core shared by every medium (MC) and the paints - acrylic, oil, gouache, watercolor, ink wash.
//  The picture is not filtered, it is painted again: a plan of the scene (values, colours, form, objects, focal area), then layers
//  of strokes placed on it, each one a gesture with its own load of paint. A layer sees what the layers under it left and only
//  corrects what is wrong, as a painter does.
//  Loaded after engine.js, before media_draw.js and media_print.js; contract: reference/engine_contract.md.
//  API of the core: reference/media.md; settings of the paints: reference/media_paint.md.
// =====================================================================
const MC=(()=>{
const clamp=(v,a,b)=>v<a?a:v>b?b:v, c01=v=>v<0?0:v>1?1:v, lerp=(a,b,t)=>a+(b-a)*t;
const sm=(a,b,x)=>{ const t=c01((x-a)/(b-a)); return t*t*(3-2*t); };
const rgbOf=v=>typeof v==='string'?hex(v):v;

// ---------- colour: sRGB <-> Oklab (differences the eye sees) ----------
const toLin=v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4, toS=v=>v<=0.0031308?12.92*Math.max(v,0):1.055*v**(1/2.4)-0.055;
function labOf(r,g,b){ r=toLin(r); g=toLin(g); b=toLin(b); const l=Math.cbrt(0.4122214708*r+0.5363325363*g+0.0514459929*b), m=Math.cbrt(0.2119034982*r+0.6806995451*g+0.1073969566*b), s=Math.cbrt(0.0883024619*r+0.2817188376*g+0.6299787005*b);
  return [0.2104542553*l+0.7936177850*m-0.0040720468*s,1.9779984951*l-2.4285922050*m+0.4505937099*s,0.0259040371*l+0.7827717662*m-0.8086757660*s]; }
function rgbLab(L,a,b){ const l=(L+0.3963377774*a+0.2158037573*b)**3, m=(L-0.1055613458*a-0.0638541728*b)**3, s=(L-0.0894841775*a-1.2914855480*b)**3;
  return [c01(toS(4.0767416621*l-3.3077115913*m+0.2309699292*s)),c01(toS(-1.2684380046*l+2.6097574011*m-0.3413193965*s)),c01(toS(-0.0041960863*l-0.7034186147*m+1.7076147010*s))]; }

// ---------- pigments: reflectance curves mixed as absorption and scattering (Kubelka-Munk), so blue and yellow give a green ----------
// The curves are ours: edges (a rise at a wavelength: yellow, orange, red) and bumps (blue, green), 380 to 720 nm in 18 bands.
const NB=18, WL=Array.from({length:NB},(_,i)=>380+i*20);
const rise=(w0,k)=>w=>1/(1+Math.exp(-(w-w0)/k)), bump=(w0,a,b)=>w=>Math.exp(-(((w-w0)/(w<w0?a:b))**2));
// name: [tinting strength, reflectance of the pure paint]
const PIGMENTS={
  white:[1,()=>0.96], black:[1.7,w=>0.022+0.004*bump(450,60,60)(w)],
  lemon:[0.9,w=>0.05+0.86*rise(500,9)(w)], yellow:[1,w=>0.05+0.85*rise(525,9)(w)], ochre:[0.9,w=>0.06+0.47*rise(555,20)(w)],
  orange:[1.1,w=>0.04+0.80*rise(575,9)(w)], red:[1.3,w=>0.035+0.74*rise(605,8)(w)], crimson:[1.5,w=>0.03+0.52*rise(628,11)(w)+0.05*bump(430,30,30)(w)],
  sienna:[1.1,w=>0.035+0.26*rise(595,20)(w)], umber:[1.2,w=>0.03+0.10*rise(580,38)(w)], violet:[1.6,w=>0.03+0.18*bump(430,45,42)(w)+0.16*rise(665,14)(w)],
  ultramarine:[1.5,w=>0.03+0.48*bump(448,48,40)(w)+0.10*rise(705,9)(w)], cobalt:[1,w=>0.04+0.60*bump(462,55,44)(w)+0.10*rise(700,12)(w)],
  cerulean:[0.9,w=>0.05+0.58*bump(480,60,46)(w)], turquoise:[1.6,w=>0.03+0.42*bump(500,48,36)(w)], viridian:[1.4,w=>0.03+0.36*bump(518,38,36)(w)], sap:[1.2,w=>0.03+0.17*bump(552,36,46)(w)+0.05*rise(690,12)(w)],
};
const PALETTES={
  full:['white','lemon','yellow','ochre','orange','red','crimson','sienna','umber','violet','ultramarine','cobalt','cerulean','turquoise','viridian','sap','black'],
  studio:['white','yellow','ochre','red','crimson','sienna','ultramarine','cerulean','viridian','umber'], limited:['white','ochre','red','sienna','ultramarine'],
  zorn:['white','ochre','red','black'], primary:['white','yellow','crimson','ultramarine'], earth:['white','ochre','sienna','umber','cobalt'],
  box:['white','lemon','yellow','ochre','red','crimson','sienna','umber','ultramarine','cerulean','viridian','sap'],
  cool:['white','ultramarine','cerulean','viridian','violet','ochre'], sepia:['white','sienna','umber'], ink:['white','black'],
};
// colour matching curves (Gaussian fits), then to linear sRGB, white = 1
const G1=(x,m,a,b)=>Math.exp(-0.5*((x-m)*(x<m?a:b))**2);
const CMF=WL.map(w=>{ const X=0.362*G1(w,442,0.0624,0.0374)+1.056*G1(w,599.8,0.0264,0.0323)-0.065*G1(w,501.1,0.0490,0.0382), Y=0.821*G1(w,568.8,0.0213,0.0247)+0.286*G1(w,530.9,0.0613,0.0322), Z=1.217*G1(w,437,0.0845,0.0278)+0.681*G1(w,459,0.0385,0.0725);
  return [3.2406*X-1.5372*Y-0.4986*Z,-0.9689*X+1.8758*Y+0.0415*Z,0.0557*X-0.2040*Y+1.0570*Z]; });
const CMW=CMF.reduce((s,c)=>[s[0]+c[0],s[1]+c[1],s[2]+c[2]],[0,0,0]);
const reflToRgb=R=>{ const o=[0,0,0]; for(let i=0;i<NB;i++) for(let k=0;k<3;k++) o[k]+=R[i]*CMF[i][k]/CMW[k]; return o.map(v=>c01(toS(v))); };
const KS=r=>(1-r)*(1-r)/(2*r), unKS=q=>1+q-Math.sqrt(q*q+2*q);
// a pigment name, or any colour ('#rrggbb'): its curve is then built from three smooth bands
function pigment(n){ if(PIGMENTS[n]){ const [s,f]=PIGMENTS[n]; return {s,q:WL.map(w=>KS(f(w)))}; }
  const [r,g,b]=rgbOf(n).map(v=>clamp(toLin(v),0.02,0.97)), hi=rise(585,12), lo=rise(495,12); return {s:1,q:WL.map(w=>KS(b*(1-lo(w))+g*(lo(w)-hi(w))+r*hi(w)))}; }
function mixPigments(parts){ let W=0; const q=new Float64Array(NB); for(const [p,w] of parts){ const o=typeof p==='string'?pigment(p):p, k=w*o.s; W+=k; for(let i=0;i<NB;i++) q[i]+=k*o.q[i]; } return reflToRgb(Array.from(q,v=>unKS(v/W))); }
// every mix of one or two pigments of the palette with white (or water): the colours this palette can make; {near(lab) -> lab}
const PALCACHE=new Map();
const WATER=32768; // added to the id of an object where it is water (same number in GL_REGION)
function paletteOf(v,colors=0){ const list=Array.isArray(v)?v:PALETTES[v]||String(v).split('+'), key=list.join()+colors; if(PALCACHE.has(key)) return PALCACHE.get(key);
  const P=list.map(n=>[n,pigment(n)]), wh=(P.find(p=>p[0]==='white')||['white',pigment('white')])[1], col=P.filter(p=>p[0]!=='white').map(p=>p[1]), T=[], put=parts=>T.push(labOf(...mixPigments(parts)));
  const whites=[0,0.12,0.3,0.55,0.9,1.5,2.6,4.6,9,20]; put([[wh,1]]);
  for(let i=0;i<col.length;i++){ for(const w of whites) put([[col[i],1],[wh,w]]); for(let j=i+1;j<col.length;j++) for(const k of [0.12,0.3,0.5,0.7,0.88]) for(const w of whites) put([[col[i],1-k],[col[j],k],[wh,w]]); }
  const n=T.length, A=new Float32Array(n*3); T.forEach((t,i)=>A.set(t,i*3));
  const o={n,list,near:(L,a,b)=>{ let bd=1e9, bi=0; for(let i=0;i<n*3;i+=3){ const x=A[i]-L, y=A[i+1]-a, z=A[i+2]-b, d=x*x+1.6*(y*y+z*z); if(d<bd){ bd=d; bi=i; } } return [A[bi],A[bi+1],A[bi+2]]; }};
  PALCACHE.set(key,o); return o; }

// ---------- supports: tooth (the height of the surface) and colour of the bare sheet ----------
// name: [kind of the shader, colour, strength of the tooth]
const SUPPORTS={smooth:[0,'#f6f3ec',0.25],cold:[1,'#f3efe5',0.8],rough:[2,'#f1ecdf',1],laid:[3,'#f0e8d4',0.7],kraft:[4,'#b38d62',0.6],toned:[5,'#a99f92',0.7],
  canvas:[6,'#ebe5d6',0.8],linen:[7,'#b59f7d',0.9],panel:[8,'#efeae0',0.45],rice:[9,'#f4eedf',0.5],newsprint:[5,'#d9d2c0',0.45],concrete:[2,'#aaa7a0',1]};
const GL_TOOTH=`
float weave(vec2 p,float n){ vec2 q=p/n, i=floor(q), f=fract(q)-.5; float o=mod(i.x+i.y,2.), th=.82+.36*noise(vec2(i.x*.37,i.y)*1.3), tv=.82+.36*noise(vec2(i.x,i.y*.37)*1.3+40.);
  float a=(1.-pow(abs(f.y*2.)/th,2.))*(.62+.38*cos(f.x*3.1416)), b=(1.-pow(abs(f.x*2.)/tv,2.))*(.62+.38*cos(f.y*3.1416)); return clamp(max(o>.5?a:a*.45,o>.5?b*.45:b),0.,1.); }
// p: pixels of a 1080 px picture; 0..1, .5 = mean level
float tooth(vec2 p,float kind){
  if(kind<.5) return .5+(noise(p*.9)-.5)*.5;
  if(kind<1.5) return clamp((fbm(p*.21)-.5)*1.35+.5+(noise(p*.75)-.5)*.22,0.,1.);
  if(kind<2.5) return clamp((fbm(p*.19+3.)-.5)*1.7+.5+(noise(p*.8)-.5)*.30,0.,1.);
  if(kind<3.5) return fbm(p*.3)*.55+.45*(.5+.5*sin(p.y*1.55))*(.7+.3*sin(p.x*.11));
  if(kind<4.5) return fbm(p*vec2(.10,.5))*.5+fbm(p*.55)*.5;
  if(kind<5.5) return clamp((fbm(p*.30+7.)-.5)*1.2+.5,0.,1.);
  if(kind<6.5) return clamp(weave(p,4.6)*.85+(fbm(p*.05)-.5)*.3,0.,1.);
  if(kind<7.5) return clamp(weave(p+vec2(noise(p*.03),noise(p*.03+9.))*5.,4.4)*(.65+.6*noise(p*vec2(.02,.24)))+(noise(p*.5)-.5)*.2,0.,1.);
  if(kind<8.5) return clamp(.5+(noise(p*vec2(.012,.32))-.5)*.5+(noise(p*.8)-.5)*.3,0.,1.);
  return clamp((fbm(p*.13)-.5)*.9+.5+.16*smoothstep(.70,.86,noise(p*vec2(.02,.30)+vec2(0.,noise(p*.012)*14.))),0.,1.); }
vec3 sheet(vec2 p,float kind,vec3 col,float t){ vec3 c=col*(1.+(fbm(p*.006+3.)-.5)*.06)*(.965+.07*t);
  if(kind>3.5&&kind<4.5) c*=1.-.15*smoothstep(.72,.82,noise(p*vec2(.07,.45)+9.));
  if(kind>4.5&&kind<5.5) c*=1.+.06*(noise(p*.6+2.)-.5);
  if(kind>6.5&&kind<7.5) c*=.80+.34*t;
  if(kind>8.5) c*=1.-.035*smoothstep(.76,.90,noise(p*vec2(.02,.30)+vec2(0.,noise(p*.012)*14.)));
  return c; }
`;
// 'support': rgb = the bare sheet (sRGB), a = its tooth
function support(c,name,color){ const S=SUPPORTS[name]||(console.warn(`support '${name}' unknown (${Object.keys(SUPPORTS).join(' ')})`),SUPPORTS.cold), col=rgbOf(color||S[1]);
  const t=c.target('support'); c.pass(`uniform vec3 uCol; uniform float uKind;${GL_TOOTH} vec4 fx(vec2 uv){ vec2 p=uv*uRes/uPx; float t=tooth(p,uKind); return vec4(sheet(p,uKind,uCol,t),t); }`,{to:t,u:{uCol:col,uKind:S[0]}});
  return {t,col,k:S[2],kind:S[0],lum:labOf(...col)[0]}; }

// ---------- arrays on the working grid ----------
function blur(a,w,h,r,n=2){ // n box passes, in place: about a Gaussian of radius r
  r=Math.round(r); if(r<1) return a; const t=new Float32Array(w*h), d=2*r+1;
  for(let k=0;k<n;k++){ for(let y=0;y<h;y++){ const o=y*w; let s=0; for(let i=-r;i<=r;i++) s+=a[o+clamp(i,0,w-1)]; for(let x=0;x<w;x++){ t[o+x]=s/d; s+=a[o+Math.min(x+r+1,w-1)]-a[o+Math.max(x-r,0)]; } }
    for(let x=0;x<w;x++){ let s=0; for(let i=-r;i<=r;i++) s+=t[clamp(i,0,h-1)*w+x]; for(let y=0;y<h;y++){ a[y*w+x]=s/d; s+=t[Math.min(y+r+1,h-1)*w+x]-t[Math.max(y-r,0)*w+x]; } } }
  return a; }
const blurred=(p,r)=>['L','A','B'].map(k=>blur(Float32Array.from(p[k]),p.w,p.h,r));
const vnoise2=(seed=0)=>{ const h=(x,y)=>{ let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(seed|0,1274126177); n=Math.imul(n^n>>>13,1274126177); return ((n^n>>>16)>>>0)/4294967296; };
  return (x,y)=>{ const i=Math.floor(x), j=Math.floor(y); let u=x-i, v=y-j; u=u*u*(3-2*u); v=v*v*(3-2*v); return lerp(lerp(h(i,j),h(i+1,j),u),lerp(h(i,j+1),h(i+1,j+1),u),v); }; };

// ---------- the plan: what the painter sees before the first stroke ----------
// grid of w x h cells (cell of s pixels), row 0 = top: L A B (Oklab of the picture), nx ny nz (normal seen from the camera, y down), id, reg (merged objects),
// dep, sun, cov, ang (direction of the form, radians, y down), coh (0..1 how sure), F (0..1 focal weight), D (0..1 local detail)
// Kept for the next medium of the same scene: LAB (the picture in Oklab) and GEO (the G-buffers on the grid, the ground outdoors), one of each, the last one. The key is the content of the
// buffers (two 32-bit sums of their bits) and the camera: a scene, variant, frame, size or setup() that changes one pixel makes a new one. A plan gets copies: a medium may write in its own
let LAB={}, GEO={};
const sumOf=d=>{ const u=new Uint32Array(d.buffer,d.byteOffset,d.length); let a=2166136261, b=1540483477; for(let i=0;i<u.length;i++){ a=Math.imul(a^u[i],16777619); a^=a>>>13; b=Math.imul(b^u[i],1597334677); b^=b>>>15; } return (a>>>0)+'.'+(b>>>0); };
const GRID=['aL','aA','aB','nx','ny','nz','id','dep','sun','wat'];
function labs(d,n,key){ if(LAB.key===key) return LAB; LAB={}; const L=new Float32Array(n), A=new Float32Array(n), B=new Float32Array(n);
  for(let i=0,k=0;i<n;i++,k+=4){ const q=labOf(c01(d[k]),c01(d[k+1]),c01(d[k+2])); L[i]=q[0]; A[i]=q[1]; B[i]=q[2]; } return LAB={key,L,A,B}; }
function grid(c,w,h){ const v=c.view, n=w*h, [no,de,al,li]=['normal','depth','albedo','light'].map(k=>c.read(k,{w,h}).data), key=JSON.stringify([w,h,c.W,c.H,!!c.transparent,!!c.cam.ortho,[...v],[...c.VP],[...c.invVP]])+[no,de,al,li].map(sumOf).join(); if(GEO.key===key) return GEO; GEO={};
  const F32=()=>new Float32Array(n), p={c,w,h,n,aL:F32(),aA:F32(),aB:F32(),nx:F32(),ny:F32(),nz:F32(),id:new Int32Array(n),dep:F32(),sun:F32(),wat:new Uint8Array(n)};
  for(let i=0,k=0;i<n;i++,k+=4){ const a=labOf(toS(al[k]),toS(al[k+1]),toS(al[k+2])); p.aL[i]=a[0]; p.aA[i]=a[1]; p.aB[i]=a[2]; const x=no[k], y=no[k+1], z=no[k+2];
    p.nx[i]=v[0]*x+v[4]*y+v[8]*z; p.ny[i]=-(v[1]*x+v[5]*y+v[9]*z); p.nz[i]=v[2]*x+v[6]*y+v[10]*z; p.id[i]=Math.round(de[k+1]); p.dep[i]=de[k]; p.sun[i]=li[k+1]; p.wat[i]=p.id[i]&&li[k]>0.99&&Math.abs(li[k+2]-li[k+1]-0.4)<0.004&&v[4]*p.nx[i]-v[5]*p.ny[i]+v[6]*p.nz[i]>0.7?1:0; } // the water surface has a light of its own
  // water often shares its id with the land (a whole valley = one object): it gets one of its own; lone cells are chance, not water
  const wa=p.wat, on=Uint8Array.from(wa,(q,i)=>{ if(!q||i<w||i>=n-w) return q; let s=0; for(let b=-1;b<=1;b++) for(let a=-1;a<=1;a++) s+=wa[i+b*w+a]||0; return s>=5?1:0; }); if(!c.transparent) pools(p,on); let wt=0; for(const q of on) wt+=q;
  for(let i=0;i<n;i++){ wa[i]=wt>n*0.002?on[i]:0; if(wa[i]) p.id[i]+=WATER; } return GEO={key,wt,...Object.fromEntries(GRID.map(k=>[k,p[k]]))}; }
// o: {cells: on the short side, calm, planes: 1 = far planes also in p.reg, edge: 1 = edge of a painted sheet, only: 'ground' = p.out p.level p.bg p.ridges p.way and what they need, no direction of the form nor detail (outdoors), nothing more indoors}
function plan(c,o={}){ const m=c.m, W=c.W, H=c.H, s=Math.max(1,Math.min(W,H)/(o.cells||480)), w=Math.max(8,Math.round(W/s)), h=Math.max(8,Math.round(H/s)), n=w*h, im=c.read('image',{w,h}).data;
  const lab=labs(im,n,w+'x'+h+' '+sumOf(im)), geo=grid(c,w,h), wt=geo.wt, p={c,m,w,h,n,s:W/w,L:lab.L.slice(),A:lab.A.slice(),B:lab.B.slice(),cov:new Float32Array(n).fill(1),rng:c.rng,noise:vnoise2(Math.floor(c.seed*977)+13),geo}; for(const k of GRID) p[k]=geo[k].slice();
  if(c.transparent) for(let i=0;i<n;i++) p.cov[i]=im[i*4+3];
  p.at=(x,y)=>clamp(Math.floor(y/p.s),0,h-1)*w+clamp(Math.floor(x/p.s),0,w-1); // cell under a pixel
  p.calm=c01(+o.calm||0); focus(p); if(c.transparent) specks(p); if(wt>p.n*0.002) glare(p); tone(p); outdoors(p); if(o.only&&!p.out) return p; regions(p); if(p.out) planes(p,o.planes); if(o.only) ways(p); else flow(p);
  p.keep=o.edge?paintedEdge(p):finishMask(p); return p; }

// cut out: small things alone in the empty sky (a spark, a star) are left out, unless the focus is on them
// water keeps to one level: a small patch (under 0.3 % of the picture) that does not lie at the height of a large one is ground whose light looks like water along a line (cracks on a road)
function pools(p,on){ const {w,h,n,c,dep}=p, M=c.invVP, V=c.VP, seen=new Uint8Array(n), S=[]; const high=i=>{ const a=((i%w)+0.5)/w*2-1, b=1-((i/w|0)+0.5)/h*2, at=z=>{ const q=[0,1,2,3].map(k=>M[k]*a+M[4+k]*b+M[8+k]*z+M[12+k]); return [q[0]/q[3],q[1]/q[3],q[2]/q[3]]; }, A=at(-1), B=at(0.5), wz=P=>V[3]*P[0]+V[7]*P[1]+V[11]*P[2]+V[15], d=wz(B)-wz(A); if(!(Math.abs(d)>1e-9)) return 0; return A[1]+(B[1]-A[1])*(dep[i]-wz(A))/d; };
  for(let s=0;s<n;s++){ if(!on[s]||seen[s]) continue; const Q=[s]; seen[s]=1; for(let q=0;q<Q.length;q++){ const i=Q[q], x=i%w; for(const j of [x?i-1:-1,x<w-1?i+1:-1,i-w,i+w]) if(j>=0&&j<n&&on[j]&&!seen[j]){ seen[j]=1; Q.push(j); } } S.push(Q); }
  const mid=Q=>{ const H=[]; for(let k=0;k<Q.length;k+=Math.max(1,Q.length>>5)) H.push(high(Q[k])); return H.sort((a,b)=>a-b)[H.length>>1]; }, big=S.filter(Q=>Q.length>=n*0.003).map(mid); for(const Q of S){ if(Q.length>=n*0.003) continue; const y=mid(Q); if(!big.some(v=>Math.abs(v-y)<0.05+0.006*dep[Q[0]])) for(const i of Q) on[i]=0; } }
function specks(p){ const {w,h,n,cov,F}=p, seen=new Uint8Array(n); for(let s=0;s<n;s++){ if(seen[s]||cov[s]<0.5) continue; const Q=[s]; seen[s]=1; let f=0;
    for(let k=0;k<Q.length;k++){ const i=Q[k], x=i%w, y=i/w|0; f=Math.max(f,F[i]); for(const j of [x>0?i-1:-1,x<w-1?i+1:-1,y>0?i-w:-1,y<h-1?i+w:-1]) if(j>=0&&!seen[j]&&cov[j]>=0.5){ seen[j]=1; Q.push(j); } }
    if(Q.length<n*0.0006&&f<0.65) for(const i of Q){ const x=i%w, y=i/w|0; for(let b=Math.max(0,y-3);b<=Math.min(h-1,y+3);b++) for(let a=Math.max(0,x-3);a<=Math.min(w-1,x+3);a++) if(cov[b*w+a]<0.5||(a===x&&b===y)) cov[b*w+a]=0; } } }

// water at the left and right sides of the picture: the reflection of what stands outside is missing there (bare sky); it takes the colour of the water further in
function glare(p){ const {w,h,wat}=p, e=Math.round(w*0.12), f=Math.round(w*0.30), G=[p.L,p.A,p.B]; for(const sg of [1,-1]){ const at=(x,y)=>y*w+(sg>0?x:w-1-x), M=[];
    for(let y=0;y<h;y++){ const q=[0,0,0,0]; for(let x=e;x<f;x++){ const i=at(x,y); if(wat[i]){ G.forEach((g,k)=>{ q[k]+=g[i]; }); q[3]++; } } M.push(q); }
    for(let y=0;y<h;y++){ const q=[0,0,0,0]; for(let b=Math.max(0,y-6);b<=Math.min(h-1,y+6);b++) M[b].forEach((v,k)=>{ q[k]+=v; }); if(q[3]<20) continue;
      for(let x=0;x<e;x++){ const i=at(x,y), k=wat[i]?0.9*sm(0.05,0.13,p.L[i]-q[0]/q[3])*(1-sm(0.7,1,x/e)):0; if(k>0) G.forEach((g,j)=>{ g[i]=lerp(g[i],q[j]/q[3],k); }); } } } }

// the values set for the medium: the range opened (key), contrast, warm lights and cool shadows, saturation
function tone(p){ const m=p.m, H=new Uint32Array(1024), cov=p.cov; let N=0; for(let i=0;i<p.n;i++) if(cov[i]>0.5){ H[Math.min(1023,p.L[i]*1023|0)]++; N++; }
  const q=f=>{ let s=0; for(let i=0;i<1024;i++){ s+=H[i]; if(s>=N*f) return i/1023; } return 1; }, lo=q(0.01), hi=Math.max(q(0.99),lo+0.05), mid=clamp(q(0.5),lo+0.02,hi-0.02);
  const key=m.key===undefined?0.6:m.key, con=m.contrast===undefined?1:m.contrast, sat=m.sat===undefined?1.1:m.sat, tmp=m.split===undefined?0.6:m.split, l0=lerp(lo,0.17,key), l1=lerp(hi,0.96,key), g=clamp(Math.log((0.5-0.17)/0.79)/Math.log((mid-lo)/(hi-lo)),0.55,1.3), G=lerp(1,g,key*0.75);
  for(let i=0;i<p.n;i++){ let t=c01((p.L[i]-lo)/(hi-lo))**G; t=c01(0.5+(t-0.5)*con); const L=l0+(l1-l0)*t, k=sat*(p.L[i]>0.02?clamp(L/p.L[i],0.8,1.5)**0.6:1); p.L[i]=L; p.A[i]=p.A[i]*k+0.012*tmp*(t-0.5); p.B[i]=p.B[i]*k+0.045*tmp*(t-0.42); } }

// focal weight: setting focal = [x, y, r] (fractions; r of the short side), else P.focal / P.subject ({at, r} in metres), else the target of the camera
function focus(p){ const c=p.c, m=p.m, W=c.W, H=c.H, mn=Math.min(W,H), v=c.view, F=p.F=new Float32Array(p.n), P=c.P;
  const disc=f=>{ if(!f||!f.at) return null; const a=c.project(f.at), b=c.project([f.at[0]+v[0]*f.r,f.at[1]+v[4]*f.r,f.at[2]+v[8]*f.r]); return a.every(isFinite)?[a[0],a[1],clamp(Math.hypot(b[0]-a[0],b[1]-a[1]),mn*0.06,mn*0.9)]:null; };
  let f=null; const fx=typeof m.focal==='string'?m.focal.split('x').map(Number):m.focal; if(Array.isArray(fx)) f=[fx[0]*W,fx[1]*H,(fx[2]||0.16)*mn];
  const sub=disc(P.subject); f=f||disc(P.focal); if(!f){ const t=c.project(c.cam.target); f=[clamp(t[0]||W/2,W*0.2,W*0.8),clamp(t[1]||H/2,H*0.2,H*0.8),mn*0.2]; }
  p.focus=f; p.subject=sub||[f[0],f[1],f[2]*2.2]; const q=P.subject||P.focal, z=q&&q.at?c.project(q.at)[2]:0; p.far=q&&isFinite(z)&&z>0?z+1.1*(q.r||0.5):0;
  for(let y=0,i=0;y<p.h;y++) for(let x=0;x<p.w;x++,i++){ const X=(x+0.5)*p.s, Y=(y+0.5)*p.s, d=Math.hypot(X-f[0],Y-f[1])/f[2], e=Math.hypot(X-p.subject[0],Y-p.subject[1])/p.subject[2];
    F[i]=Math.max(Math.exp(-d*d*0.45),0.6*Math.exp(-(Math.max(0,e-0.55)**2)*4.5)); } }

// objects merged into the shapes a painter would see: slivers join their neighbour, touching parts of one colour become one
function regions(p){ const {w,h,n,id,L,A,B,dep}=p, S=new Map(), par=new Map(), find=a=>{ while(par.get(a)!==a){ par.set(a,par.get(par.get(a))); a=par.get(a); } return a; };
  for(let i=0;i<n;i++){ let s=S.get(id[i]); if(!s){ S.set(id[i],s={n:0,L:0,A:0,B:0,z:0}); par.set(id[i],id[i]); } s.n++; s.L+=L[i]; s.A+=A[i]; s.B+=B[i]; s.z+=Math.log(Math.min(dep[i],1e5)+0.01); }
  const wn=new Map(), wet=new Set(); for(let i=0;i<n;i++) if(p.wat[i]) wn.set(id[i],(wn.get(id[i])||0)+1); for(const [k,q] of wn) if(q>S.get(k).n*0.6) wet.add(k); for(let i=0;i<n;i++) p.wat[i]=wet.has(id[i])?1:0;
  const T=new Map(), link=(a,b)=>{ if(a===b) return; const k=a<b?a*65536+b:b*65536+a; T.set(k,(T.get(k)||0)+1); };
  for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i++){ if(x+1<w) link(id[i],id[i+1]); if(y+1<h) link(id[i],id[i+w]); }
  const E=[...T].sort((a,b)=>b[1]-a[1]), dif=(a,b)=>Math.hypot(a.L/a.n-b.L/b.n,a.A/a.n-b.A/b.n,a.B/a.n-b.B/b.n);
  for(const min of [n*0.00015,n*0.0008]) for(const [k] of E){ const a=find(Math.floor(k/65536)), b=find(k%65536); if(a===b||a===0||b===0||wet.has(a)!==wet.has(b)) continue; const x=S.get(a), y=S.get(b), small=Math.min(x.n,y.n)<min, e=dif(x,y), dz=Math.abs(x.z/x.n-y.z/y.n);
    if(dz<0.12&&e<(small?0.16:0.035)){ const [g,s]=x.n>=y.n?[a,b]:[b,a]; par.set(s,g); const u=S.get(g), t=S.get(s); for(const q in u) u[q]+=t[q]; } }
  const reg=p.reg=new Int32Array(n), lut=p.lut=new Map(); for(const k of S.keys()) lut.set(k,find(k)); for(let i=0;i<n;i++) reg[i]=lut.get(id[i]); p.regs=S;
  // plane of a cell: 0 sky, 1 land and things, 2 water; rim = near a border between two of them (ridge, shore): these edges are kept
  const pl=p.plane=Uint8Array.from(reg,(k,i)=>k===0?0:p.wat[i]?2:1), rim=p.rim=new Float32Array(n); for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i++) if((x+1<w&&pl[i]!==pl[i+1])||(y+1<h&&pl[i]!==pl[i+w])) rim[i]=1; const rr=Math.max(1,Math.round(h*0.008)); blur(rim,w,h,rr); for(let i=0;i<n;i++) rim[i]=c01(rim[i]*rr*2);
  // room of a cell: widest stroke (in cells) that suits it: a third of the run of its plane, up and down or sideways; far = 0..1 land in the distance
  const room=p.room=new Float32Array(n).fill(1e9), far=p.far01=new Float32Array(n), run=(i0,st,len)=>{ for(let a=0;a<len;){ let b=a; const q=pl[i0+a*st]; while(b<len&&pl[i0+b*st]===q) b++; if(q&&b-a<len*0.6) for(let k=a;k<b;k++) room[i0+k*st]=Math.min(room[i0+k*st],(b-a)*0.36); a=b; } };
  for(let x=0;x<w;x++) run(x,w,h); for(let y=0;y<h;y++) run(y*w,1,w); for(let i=0;i<n;i++) if(pl[i]===1) far[i]=sm(12,45,dep[i]); }

// ---------- outdoors: the ground without its scratches, the background in whole planes, one line for each ridge and for the horizon ----------
// p.out: sky, and ground, water or far land under it (else none of this runs: a sitter before a plain backdrop, a room). p.level: 1 on level ground. Thin pale or dark lines on it, of low contrast and few (cracks, scratches), are painted out; a texture that is everywhere (grass) stays
function outdoors(p){ const {w,h,n}=p, up=p.c.view; let s=0, a=0; for(let i=0;i<n;i++) if(p.cov[i]>0.5){ a++; if(!p.id[i]) s++; } const G=new Uint8Array(n); let g=0, o=0;
  for(let i=0;i<n;i++) if(p.id[i]){ if(!p.wat[i]&&up[4]*p.nx[i]-up[5]*p.ny[i]+up[6]*p.nz[i]>0.86) G[i]=1, g++; if(G[i]||p.wat[i]||p.dep[i]>Math.max(30,4*p.far)) o++; } p.out=!p.c.transparent&&s>a*0.04&&o>a*0.06; if(!p.out) return; p.level=G; const K=p.geo.ground&&p.geo.ground.far===p.far?p.geo.ground:p.geo.ground={far:p.far}; if(g<n*0.02) return; const R=Math.max(2,Math.round(h*0.006));
  const far=(X,sg)=>{ let S=X; for(const st of [1,w]){ const Q=Float32Array.from(S); for(let i=0;i<n;i++){ if(!G[i]) continue; const e=st===1?i%w:i/w|0, m=st===1?w:h; let v=S[i]*sg; for(let k=-R;k<=R;k++) if(e+k>=0&&e+k<m&&G[i+k*st]) v=Math.max(v,S[i+k*st]*sg); Q[i]=v*sg; } S=Q; } return S; }; // the lightest (sg 1) or darkest (-1) level cell around
  for(const [L,A,B] of [[p.L,p.A,p.B],[p.aL,p.aA,p.aB]]){ if(L===p.aL&&K.lab){ [L,A,B].forEach((v,k)=>v.set(K.lab[k])); break; } const lo=far(far(L,-1),1), hi=far(far(L,1),-1), T=new Float32Array(n), M=Float32Array.from(G); for(let i=0;i<n;i++) if(G[i]) T[i]=L[i]-lo[i]+hi[i]-L[i];
    const r=Math.round(h*0.04), mt=blur(Float32Array.from(T),w,h,r), mm=blur(M,w,h,r), W=blur(Float32Array.from(G),w,h,R), a2=blur(A.map((v,i)=>v*G[i]),w,h,R), b2=blur(B.map((v,i)=>v*G[i]),w,h,R);
    for(let i=0;i<n;i++){ if(!G[i]) continue; const few=1-sm(0.035,0.06,mt[i]/Math.max(mm[i],1e-3)), u=L[i]-lo[i], d=hi[i]-L[i], ku=few*(1-sm(0.12,0.20,u)), kd=few*(1-sm(0.12,0.20,d)), k=Math.max(ku*u,kd*d); L[i]+=kd*d-ku*u; const q=c01(k/0.02); A[i]=lerp(A[i],a2[i]/Math.max(W[i],1e-3),q); B[i]=lerp(B[i],b2[i]/Math.max(W[i],1e-3),q); } if(L===p.aL) K.lab=[L,A,B].map(v=>v.slice()); } }

// p.bg: 0 near things, 1 sky, 2 water far away, 3.. one number for each plane of far land (split: also in p.reg). Crumbs and thin strips far away join the plane beside them. A plane keeps a value of its own against what
// stands behind it. p.ridges: [{P (pixels), kind: 'ridge' | 'horizon' (sky over water) | 'shore' (far land over water), bg}], one clean line each, cut only by near things
function planes(p,split){ const {w,h,n,id,wat,dep}=p, Z=Math.max(30,4*p.far), bg=p.bg=new Uint8Array(n), C=new Int32Array(n), S=[null,null,null]; for(let i=0;i<n;i++) bg[i]=!id[i]?1:dep[i]<Z?0:wat[i]?2:255;
  for(let s=0;s<n;s++){ if(bg[s]!==255||C[s]) continue; const Q=[s], k=S.length; C[s]=k; let x0=w, x1=0; for(let q=0;q<Q.length;q++){ const i=Q[q], x=i%w; x0=Math.min(x0,x); x1=Math.max(x1,x); for(const j of [x?i-1:-1,x<w-1?i+1:-1,i-w,i+w]) if(j>=0&&j<n&&bg[j]===255&&!C[j]&&Math.abs(dep[i]-dep[j])<0.16*Math.min(dep[i],dep[j])){ C[j]=k; Q.push(j); } } S.push({k,Q,n:Q.length,tall:Q.length/(x1-x0+1)}); }
  for(let i=0;i<n;i++) if(bg[i]<3) C[i]=bg[i];
  // crumbs: filled from the plane they touch most, cell after cell
  const V=[p.L,p.A,p.B,p.aL,p.aA,p.aB,p.nx,p.ny,p.nz,p.id,p.reg,p.dep,p.sun,p.wat,p.plane,C], crumb=s=>s.n<n*0.0005||s.tall<h*0.011;
  for(const s of S.slice(3).sort((a,b)=>a.n-b.n)){ if(!crumb(s)) continue; const T=new Map(); for(const i of s.Q) for(const j of [i%w?i-1:-1,i%w<w-1?i+1:-1,i-w,i+w]) if(j>=0&&j<n&&C[j]!==s.k&&C[j]) T.set(C[j],(T.get(C[j])||0)+(S[C[j]]&&crumb(S[C[j]])?0.1:1)); if(!T.size) continue; const to=[...T].sort((a,b)=>b[1]-a[1])[0][0];
    let F=s.Q.filter(i=>[i%w?i-1:-1,i%w<w-1?i+1:-1,i-w,i+w].some(j=>j>=0&&j<n&&C[j]===to)); while(F.length){ const N=[]; for(const i of F){ if(C[i]!==s.k) continue; const j=[i-w,i+w,i%w?i-1:-1,i%w<w-1?i+1:-1].find(e=>e>=0&&e<n&&C[e]===to); if(j===undefined) continue; for(const v of V) v[i]=v[j]; } for(const i of F) for(const j of [i%w?i-1:-1,i%w<w-1?i+1:-1,i-w,i+w]) if(j>=0&&j<n&&C[j]===s.k) N.push(j); F=[...new Set(N)]; }
    if(S[to]) S[to].n+=s.n; s.n=0; }
  // the largest get a number each, the rest share the last one
  const big=S.slice(3).filter(s=>s.n).sort((a,b)=>b.n-a.n), num=new Map(big.map((s,k)=>[s.k,Math.min(3+k,250)])); for(let i=0;i<n;i++) bg[i]=C[i]<3?C[i]:num.get(C[i])||0;
  const zs=big.map(s=>{ let z=0; for(const i of s.Q) z+=dep[i]; return z/s.Q.length; }), depth=k=>k===1?1e9:k===2?-1:zs[k-3];
  // its value: the band under the ridge against the band above it
  const lab=big.map((s,k)=>k+3).filter(k=>big[k-3].n>n*0.004).sort((a,b)=>depth(b)-depth(a)), D=Math.round(h*0.05), add=new Float32Array(256);
  for(const k of lab){ let a=0, na=0, b=0, nb=0; for(let x=0;x<w;x++) for(let y=1;y<h;y++){ const i=y*w+x, o=bg[i-w]; if(bg[i]!==k||o===k||!o||depth(o)<depth(k)) continue; for(let e=0;e<D;e++){ if(y+e<h&&bg[i+e*w]===k){ a+=p.L[i+e*w]; na++; } if(y-1-e>=0&&bg[i-(1+e)*w]===o){ b+=p.L[i-(1+e)*w]+add[o]; nb++; } } } if(!na||!nb) continue; const d=a/na-b/nb, m=0.07; if(Math.abs(d)<m) add[k]=d>0.035&&a/na+m-d<0.84?m-d:-m-d; }
  for(let i=0;i<n;i++) if(add[bg[i]]) p.L[i]=c01(p.L[i]+add[bg[i]]);
  // the lines
  const out=p.ridges=[], line=(k,hit,kind)=>{ const flat=kind!=='ridge'; const T=new Float32Array(w).fill(-1); for(let x=0;x<w;x++) for(let y=1;y<h;y++) if(hit(y*w+x)){ T[x]=y; break; } let a=0; while(a<w){ if(T[a]<0){ a++; continue; } let b=a, g=0; while(b+g+1<w&&g<4){ if(T[b+g+1]>=0&&Math.abs(T[b+g+1]-T[b])<h*0.05*(g+1)){ b+=g+1; g=0; } else g++; } if(b-a>w*0.03){ let Y=[], X=[]; for(let x=a;x<=b;x++) if(T[x]>=0){ X.push(x); Y.push(T[x]); }
        const N=Y.length; Y=Y.map((v,i)=>[-3,-2,-1,0,1,2,3].map(q=>Y[clamp(i+q,0,N-1)]).sort((u,v2)=>u-v2)[3]); if(flat){ let mx=0, my=0, xy=0, xx=0; X.forEach((x,i)=>{ mx+=x/N; my+=Y[i]/N; }); X.forEach((x,i)=>{ xy+=(x-mx)*(Y[i]-my); xx+=(x-mx)**2; }); const m=xy/(xx||1), dv=Y.reduce((q,y,i)=>q+Math.abs(y-my-m*(X[i]-mx)),0)/N; if(dv<h*0.006) Y=X.map(x=>my+m*(x-mx)); }
        for(let q=0;q<6;q++) Y=Y.map((v,i)=>(Y[Math.max(0,i-1)]+2*v+Y[Math.min(N-1,i+1)])/4); const P=[]; for(let i=0;i<N;i+=3) P.push((X[i]+0.5)*p.s,Y[i]*p.s); if((N-1)%3) P.push((X[N-1]+0.5)*p.s,Y[N-1]*p.s); if(P.length>=6) out.push({P,kind,bg:k}); } a=b+1; } };
  for(const k of lab) line(k,i=>bg[i]===k&&bg[i-w]&&bg[i-w]!==k&&depth(bg[i-w])>depth(k),'ridge'); line(2,i=>bg[i]===2&&bg[i-w]===1,'horizon'); line(2,i=>bg[i]===2&&bg[i-w]>2,'shore');
  if(split) for(let i=0;i<n;i++) if(bg[i]>2) p.reg[i]=70000+bg[i]; if(split) for(const k of lab){ const q={n:0,L:0,A:0,B:0,z:0}; for(let i=0;i<n;i++) if(bg[i]===k){ q.n++; q.L+=p.L[i]; q.A+=p.A[i]; q.B+=p.B[i]; q.z+=Math.log(Math.min(dep[i],1e5)+0.01); } p.regs.set(70000+k,q); } }

// p.way: the direction a hand gives to each plane outdoors (radians, y down; NaN: no advice). Level ground: along the lines drawn on it (a road, furrows) in perspective, else level; sky and water: level; far land: down its slopes. p.wayK: 0..1 how clear the lines on the ground are
function ways(p){ const {n,level:G,bg}=p, way=p.way=new Float32Array(n).fill(NaN), Q=p.geo.ground, [X]=smooth(p,[p.nx],14); if(!Q.way) Object.assign(Q,road(p)); p.wayK=Q.K;
  for(let i=0;i<n;i++){ if(!p.id[i]||p.wat[i]) way[i]=0; else if(G[i]) way[i]=Q.way[i]; else if(bg&&bg[i]>2){ const sl=X[i]; way[i]=Math.abs(sl)<0.04?0.25:Math.atan2(1,sl*2.2); } } }
// the direction of the lines on level ground, for each of its cells, and how clear they are
function road(p){ const {w,h,n,level:G,aL,s}=p, c=p.c, M=c.invVP, way=new Float32Array(n); const un=(X,Y,z)=>{ const a=X/c.W*2-1, b=1-Y/c.H*2, q=[0,1,2,3].map(k=>M[k]*a+M[4+k]*b+M[8+k]*z+M[12+k]); return [q[0]/q[3],q[1]/q[3],q[2]/q[3]]; };
  const on=(X,Y)=>{ const a=un(X,Y,-1), b=un(X,Y,0.5), t=-1/((b[1]-a[1])||-1e-9); return [a[0]*0+(b[0]-a[0])*t,(b[2]-a[2])*t]; }, jac=i=>{ const X=(i%w+0.5)*s, Y=((i/w|0)+0.5)*s, o=on(X,Y), a=on(X+s,Y), b=on(X,Y+s); return [a[0]-o[0],b[0]-o[0],a[1]-o[1],b[1]-o[1]]; }; // place on a level plane one unit under the eye, and how it moves with the cell
  let C=0, S=0, N=0; if(!c.cam.ortho) for(let y=2;y<h-2;y+=2) for(let x=2;x<w-2;x+=2){ const i=y*w+x; if(!G[i]||!G[i-2]||!G[i+2]||!G[i-2*w]||!G[i+2*w]) continue; const gx=aL[i+1]-aL[i-1], gy=aL[i+w]-aL[i-w]; if(gx*gx+gy*gy<4e-4) continue; const [a,b,d,e]=jac(i), det=a*e-b*d; if(!(Math.abs(det)>1e-12)) continue; const u=(e*gx-d*gy)/det, v=(-b*gx+a*gy)/det, k=Math.min(1,Math.hypot(u,v)*Math.hypot(a,d)/0.08), t=2*Math.atan2(v,u); C+=k*Math.cos(t); S+=k*Math.sin(t); N+=k; }
  const R=N>n*0.0005?Math.hypot(C,S)/N:0, th=Math.atan2(S,C)/2+Math.PI/2, tx=Math.cos(th), ty=Math.sin(th), K=sm(0.30,0.55,R);
  if(K>0) for(let i=0;i<n;i++){ if(!p.id[i]||p.wat[i]||!G[i]) continue; const [a,b,d,e]=jac(i), det=a*e-b*d; if(Math.abs(det)>1e-12){ const q=Math.atan2((-d*tx+a*ty)/det,(e*tx-b*ty)/det), v=Math.atan2(Math.sin(2*q),Math.cos(2*q))/2; way[i]=v*K; } } return {way,K}; }

// direction of the form: the one along which value and surface change the least (along a limb, a branch, a fold, an edge), smoothed;
// flat areas take a direction of their own: level for the ground, falling for a wall, a slow drift for the sky
function flow(p){ const {w,h,n,L,A,B,nx,ny,nz,id,m}=p, F32=()=>new Float32Array(n), xx=F32(), xy=F32(), yy=F32(), D=p.D=F32(), up=p.c.view;
  for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i++){ const nb=j=>p.reg[j]!==p.reg[i]&&p.dep[i]>p.dep[j]?i:j, l=nb(x?i-1:i), r=nb(x<w-1?i+1:i), t=nb(y?i-w:i), b=nb(y<h-1?i+w:i); let a=0, d=0, e=0, q=0;
    const add=(f,k)=>{ const gx=(f[r]-f[l])*k, gy=(f[b]-f[t])*k; a+=gx*gx; d+=gx*gy; e+=gy*gy; }; add(L,1); add(A,1.2); add(B,1.2); q=a+e; add(nx,0.5); add(ny,0.5); add(nz,0.3); xx[i]=a; xy[i]=d; yy[i]=e;
    D[i]=Math.sqrt(q+0.12*(a+e-q))*(id[l]!==id[r]||id[t]!==id[b]?1.5:1); }
  const near=smooth(p,[xx,xy,yy],8), big=smooth(p,near,70); near.forEach((f,k)=>[xx,xy,yy][k].set(f)); blur(D,w,h,Math.max(1,h*0.006)); if(p.out) ways(p); const wk=p.wayK||0; let mx=0; for(let i=0;i<n;i+=7) mx=Math.max(mx,D[i]); for(let i=0;i<n;i++) D[i]=c01(D[i]/(mx*0.45+1e-6));
  const ang=p.ang=F32(), coh=p.coh=F32(), rn=new Map(); const ro=k=>{ let v=rn.get(k); if(v===undefined) rn.set(k,v=p.rng('dir'+k)()); return v; };
  for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i++){ const lv=wk&&p.level[i]&&p.id[i]&&!p.wat[i], f=p.wat[i]?0:p.reg[i]===0?0.12:lv?1-0.9*wk:1; let a=f*(xx[i]+0.55*big[0][i]), d=f*(xy[i]+0.55*big[1][i]), e=f*(yy[i]+0.55*big[2][i]); const k=p.noise(x/w*2.6+9,y/w*2.6), R=p.reg[i];
    let t=R===0?0.18+(k-0.5)*1.5:(ro(R)-0.5)*0.9+(k-0.5)*0.9+0.5; if(R!==0){ const Y=up[4]*nx[i]-up[5]*ny[i]+up[6]*nz[i]; if(p.wat[i]) t=(k-0.5)*0.12; else if(lv) t=p.way[i]+(k-0.5)*lerp(0.5,0.16,wk); else if(Y>0.8) t=(k-0.5)*0.5; } // the ground lies level
    const c0=Math.sqrt((a-e)*(a-e)+4*d*d), g=1.2e-5, sx=-Math.sin(t), sy=Math.cos(t); coh[i]=c0/(a+e+4*g); a+=g*sx*sx; d+=g*sx*sy; e+=g*sy*sy; ang[i]=0.5*Math.atan2(2*d,a-e)+Math.PI/2; if(R===0&&p.calm){ const q=Math.atan2(Math.sin(ang[i]),Math.cos(ang[i])), z=q>Math.PI/2?q-Math.PI:q<-Math.PI/2?q+Math.PI:q; ang[i]=z*lerp(1,0.12+0.10*Math.cos(z)**2,p.calm); } }
  return p; }

// unfinished edges: keep(x, y, k) false = left bare; k 0 (first washes, go far) .. 1 (last details, stay near the subject)
function finishMask(p){ let e=c01(+p.m.unfinished||0); e=Math.min(1,e+0.35*Math.max(0,e-0.4)); if(!e) return ()=>true; const W=p.c.W, H=p.c.H, N=p.noise, [sx,sy,sr]=p.subject, mn=Math.min(W,H);
  return (x,y,k=0.5)=>{ const b=Math.min(x,y,W-x,H-y)/mn, d=Math.max(0,Math.hypot((x-sx)*0.8,y-sy)-sr*0.8)/mn, j=Math.round(k*20)*3.7, q=(N(x/mn*2.6+j,y/mn*2.6-j)-0.5)*0.38+(N(x/mn*11+5+j,y/mn*11)-0.5)*0.12;
    return b+q*0.75*Math.min(1,0.3+d*5)>e*(0.02+0.17*k)*Math.min(1,0.3+d*5)&&d+q*1.2<lerp(1.6,0.10+0.24*(1-k),e); }; }

// the same with the edge of a painted sheet (plan option edge: 1): nearly straight sides where strokes end a little early or late, each layer a little further in; no round patch: outdoors a plane is painted whole,
// only the finest work (k) leaves the sky, indoors it thins out away from the subject
function paintedEdge(p){ const e=c01(+p.m.unfinished||0); if(!e) return ()=>true; const W=p.c.W, H=p.c.H, N=p.noise, [sx,sy,sr]=p.subject, mn=Math.min(W,H), st=(v,j)=>{ const u=v/mn*15, a=Math.floor(u), f=sm(0.72,1,u-a); return lerp(N(a*3.7+j,j*5.1),N(a*3.7+3.7+j,j*5.1),f)-0.5; };
  return (x,y,k=0.5)=>{ const j=Math.round(k*4)*2.9+1.3, side=Math.min(x+mn*0.045*st(y,j),W-x+mn*0.045*st(y,j+40)), flat=Math.min(y+mn*0.014*(N(x/mn*3+j,2.2)-0.5),H-y+mn*0.014*(N(x/mn*3+j,8.8)-0.5)), b=(Math.min(side,flat)+mn*0.006*(N(x/mn*26,y/mn*26+j)-0.5))/mn; if(b<e*(0.020+0.085*k)) return false;
    const i=p.at(x,y); if(p.out) return p.id[i]>0||k<1.25-0.9*e; return Math.max(0,Math.hypot((x-sx)*0.8,y-sy)-sr*0.8)/mn+(N(x/mn*9+j,y/mn*9)-0.5)*0.12<lerp(1.6,0.10+0.24*(1-k),e); }; }

// ---------- a stroke: a line traced along the form ----------
// from a cell, both ways; stops at the edge of the shape (unless the edge is lost) or when the colour changes too much
function trace(p,x0,y0,o){ const {w,h,ang,reg}=p, st=o.step||1, half=Math.ceil(o.len/2/st), i0=(y0|0)*w+(x0|0), R=reg[i0], ref=o.ref||[p.L,p.A,p.B], C=[ref[0][i0],ref[1][i0],ref[2][i0]], tol=o.tol||0.1, lost=o.lost, over=o.over===undefined?1e9:o.over/st, out=[[],[]];
  const a0=ang[i0]+(o.turn||0), bend=o.bend||0, fol=o.follow===undefined?1:o.follow;
  for(const sg of [1,-1]){ let x=x0, y=y0, dx=Math.cos(a0)*sg, dy=Math.sin(a0)*sg, away=0; const L=out[sg>0?0:1];
    for(let k=0;k<half;k++){ x+=dx*st; y+=dy*st; if(x<0||y<0||x>=w||y>=h){ const q=(o.over||0)*1.5; for(let z=0;z<=q;z+=st) L.push(x+dx*z,y+dy*z); break; } const i=(y|0)*w+(x|0); if(reg[i]!==R&&(!lost||p.plane[i]!==p.plane[i0]||++away>over)) break;
      const e=Math.abs(ref[0][i]-C[0])*1.2+Math.abs(ref[1][i]-C[1])+Math.abs(ref[2][i]-C[2]); if(e>tol*(lost?1.8:1)) break; L.push(x,y);
      let a=ang[i]+(o.turn||0)+bend*sg*(k+1)/half, vx=Math.cos(a), vy=Math.sin(a); if(vx*dx+vy*dy<0){ vx=-vx; vy=-vy; } const f=0.45*fol; dx=lerp(dx,vx,f); dy=lerp(dy,vy,f); const q=Math.hypot(dx,dy)||1; dx/=q; dy/=q; } }
  const P=[], b=out[1]; for(let i=b.length-2;i>=0;i-=2) P.push(b[i],b[i+1]); P.push(x0,y0,...out[0]); return P; }
const lenOf=P=>{ let l=0; for(let i=2;i<P.length;i+=2) l+=Math.hypot(P[i]-P[i-2],P[i+1]-P[i-1]); return l; };

// one layer of strokes over what is already there (sim: what the canvas shows so far, on the grid; the layer updates it)
// o: {w: width at 1080 px, len: length / width, step: spacing / width, thr: smallest error corrected (0: covers everything), tol, turn: jitter of the angle, cross: share of crossed strokes,
//     lost: share of lost edges, load, body, pick(i) -> bool, colour(L, a, b, i, r) -> lab, finish: 0..1 (see keep), focusW: width at the focus, full: dry ends and sides count as bare, cap: an error above it is always corrected, away from the focus too}
function layer(p,sim,o){ const {w,h,c}=p, r=c.rng('layer'+(o.key||o.w)), px=c.px, K=(p.m.size||1)*px/p.s, W0=o.w*K, step=Math.max(1,W0*(o.step||0.6)), ref=o.ref||(o.w*K>5?blurred(p,W0*0.16):[p.L,p.A,p.B]), loose=p.m.looseness===undefined?0.5:p.m.looseness, S=[], cand=[], det=p.m.detail===undefined?1:p.m.detail;
  const err=i=>1.3*Math.abs(sim.L[i]-ref[0][i])+Math.abs(sim.A[i]-ref[1][i])+Math.abs(sim.B[i]-ref[2][i])+(sim.on[i]?0:0.25+(side0(i)?0.4:0.9*p.rim[i]));
  const rimw=Math.max(2,h*0.014), side0=q=>{ const X=q%w, Y=q/w|0; return Math.min(X,w-1-X,Y,h-1-Y)<rimw; };
  const need=i=>Math.min(o.cap||9,o.thr*(0.5+0.9*(1-p.F[i])+2.2*(1-p.F[i])**3)/Math.max(det,0.05)*(0.75+0.5*loose)*(1+1.4*c01(1-p.D[i]*2.5)*c01(1.1-o.w/60))*(1-0.6*p.rim[i])*(1-0.45*p.far01[i]));
  for(let gy=0;gy<h;gy+=step) for(let gx=0;gx<w;gx+=step){ let x=gx+r()*step, y=gy+r()*step; const z=r(), k=r(); if(x>=w||y>=h) continue;
    if(o.thr){ let bi=-1, be=0, se=0, sn=0; const q=Math.max(1,step/3); for(let yy=gy;yy<Math.min(h,gy+step);yy+=q) for(let xx=gx;xx<Math.min(w,gx+step);xx+=q){ const j=(yy|0)*w+(xx|0), e=err(j); se+=e; sn++; if(e>be){ be=e; bi=j; } }
      if(bi<0||se/sn*0.5+be*0.5<need(bi)) continue; x=bi%w+0.5; y=(bi/w|0)+0.5; }
    const i=(y|0)*w+(x|0); if(p.cov[i]<0.5||(o.pick&&!o.pick(i))||!p.keep(x*p.s,y*p.s,o.thr&&!sim.on[i]?0:o.finish||0)) continue; cand.push([x,y,-Math.log(Math.min(p.dep[i],1e4)+0.02)+(z-0.5)*(o.mix||0.12),k]);
    const fine=Math.min(1-0.5*p.far01[i],p.room[i]/W0); if(!o.thr&&fine<0.8) for(let q=Math.min(8,Math.round(1/Math.max(fine,0.3)**2)-1);q>0;q--){ const X=Math.min(w-1,gx+r()*step), Y=Math.min(h-1,gy+r()*step), j=(Y|0)*w+(X|0); if(p.cov[j]>=0.5&&(!o.pick||o.pick(j))&&p.keep(X*p.s,Y*p.s,o.finish||0)) cand.push([X,Y,-Math.log(Math.min(p.dep[j],1e4)+0.02)+(r()-0.5)*(o.mix||0.12),r()]); } }
  cand.sort((a,b)=>a[2]-b[2]);
  for(let [x,y,,k] of cand){ let i=(y|0)*w+(x|0); if(o.thr&&err(i)<need(i)*0.8) continue; const F=p.F[i], sky=p.reg[i]===0?0.3:1, lev=p.wat[i]?0.12:1; let ww=W0*lerp(1.12,o.focusW||0.8,F)*(0.72+0.56*r()); ww=Math.max(Math.min(ww*(o.w>12?1-0.5*p.far01[i]:1),p.room[i]),Math.min(ww,W0*0.25)); // small and distant places take a smaller brush
    const turn=(r()<(o.cross||0)*(p.reg[i]===0?0.08*(1-p.calm):1)*(lev<1?0:1)?1.2+0.5*r():0)+lev*(r()-0.5)*(o.turn===undefined?0.5:o.turn)*(0.4+0.6*sky)*(0.5+loose)*(1.3-p.coh[i]*0.8), lost=r()<(o.lost===undefined?0.3:o.lost)*loose*(1.2-F);
    const a=p.ang[i]+turn, ex=-Math.sin(a), ey=Math.cos(a), side=q=>{ const X=x+ex*ww*q, Y=y+ey*ww*q; return X<0||Y<0||X>=w||Y>=h||p.reg[(Y|0)*w+(X|0)]===p.reg[i]; };
    if(!lost){ const l=side(-0.46), q=side(0.46); if(l!==q){ const d=(l?-1:1)*ww*0.26; const X=x+ex*d, Y=y+ey*d; if(X>=0&&Y>=0&&X<w&&Y<h){ x=X; y=Y; } if(!(l?side(0.40):side(-0.40))) ww*=0.72; } else if(!l) ww*=0.62; }
    if(p.rim[i]>0||ww>4){ const at=q=>{ const X=x+ex*ww*q, Y=y+ey*ww*q; return X<0||Y<0||X>=w||Y>=h||p.plane[(Y|0)*w+(X|0)]===p.plane[(clamp(y,0,h-1)|0)*w+(clamp(x,0,w-1)|0)]; }; for(let k=0;k<5&&!(at(-0.5)&&at(0.5));k++) ww*=0.72; }
    i=(y|0)*w+(x|0); let P=trace(p,x,y,{len:ww*(o.len||4)*(0.55+0.9*r()),step:Math.max(0.8,ww*0.4),tol:o.tol||0.12,turn,lost,over:ww*0.8,ref,bend:(r()-0.5)*0.5*loose,follow:o.follow}), l=lenOf(P);
    if(l<ww*0.9){ const q=ww*(0.55+0.3*r()); P=[x-Math.cos(a)*q,y-Math.sin(a)*q,x,y,x+Math.cos(a)*q,y+Math.sin(a)*q]; } if(r()<0.5){ const Q=[]; for(let j=P.length-2;j>=0;j-=2) Q.push(P[j],P[j+1]); P=Q; }
    let L=0, A=0, B=0, n=0; for(let j=0;j<P.length;j+=2){ const X=P[j], Y=P[j+1]; if(X<0||Y<0||X>=w||Y>=h) continue; const q=(Y|0)*w+(X|0); if(n&&p.reg[q]!==p.reg[i]) continue; L+=ref[0][q]; A+=ref[1][q]; B+=ref[2][q]; n++; } if(!n) continue; L/=n; A/=n; B/=n;
    let C=[L,A,B]; if(o.colour) C=o.colour(L,A,B,i,r); const C2=o.second?o.second(C,i,r):C;
    const rr=ww*0.44, R2=rr*rr; for(let j=0;j<P.length;j+=2) for(let yy=Math.max(0,Math.ceil(P[j+1]-rr));yy<=Math.min(h-1,P[j+1]+rr);yy++) for(let xx=Math.max(0,Math.ceil(P[j]-rr));xx<=Math.min(w-1,P[j]+rr);xx++){ const dx=xx-P[j], dy=yy-P[j+1]; if(dx*dx+dy*dy>R2) continue;
      const q=yy*w+xx, rag=(p.rim[q]>0.2||side0(q))&&(dx*dx+dy*dy>R2*0.5||j<2||j>P.length-3)||(o.full&&(dx*dx+dy*dy>R2*0.6||j<2||j>P.length-3)); if(rag&&1.3*Math.abs(C[0]-ref[0][q])+Math.abs(C[1]-ref[1][q])+Math.abs(C[2]-ref[2][q])<0.12) continue; // ragged sides and dry ends do not cover a ridge or the side of the picture (a wrong colour there is seen, and corrected)
      const f=o.cover===undefined?0.92:o.cover; sim.L[q]=lerp(sim.L[q],C[0],f); sim.A[q]=lerp(sim.A[q],C[1],f); sim.B[q]=lerp(sim.B[q],C[2],f); if(!rag) sim.on[q]=1; }
    S.push({P:P.map(v=>v*p.s),w:ww*p.s,c:rgbLab(...C),c2:rgbLab(...C2),seed:r()*97,load:(o.load||1)*(0.75+0.5*r()),body:(o.body===undefined?1:o.body)*(0.16+1.05*sm(0.30,0.92,C[0])),id:p.id[i],key:k*0.5+0.5*c01(Math.hypot(x*p.s-p.focus[0],y*p.s-p.focus[1])/Math.max(c.W,c.H)*1.2),L:C[0]}); }
  return S; }
const canvasSim=(p,lab)=>({L:new Float32Array(p.n).fill(lab[0]),A:new Float32Array(p.n).fill(lab[1]),B:new Float32Array(p.n).fill(lab[2]),on:new Uint8Array(p.n)});
// part of a list drawn at a progress g (0..1) of its stage: nothing before, the strokes near the focus first
const partOf=(S,g)=>g>=1?S:g<=0?[]:S.filter(s=>s.key<g*1.05);
const stage=(g,a,b)=>c01((g-a)/(b-a));

// ---------- contours: the lines someone would draw ----------
// polylines in pixels [{P, k: strength 0..1 (outline 1, crease, change of colour), id, dark: 0..1 (shadow side), len}], longest first
function contours(p,o={}){ if(p.lines&&!o.min) return p.lines; const {w,h,n,id,dep,nx,ny,nz,aL,aA,aB,L}=p, E=new Float32Array(n), own=new Int32Array(n), kc=o.crease===undefined?1:o.crease, kl=o.colour===undefined?1:o.colour, kt=o.tone===undefined?0.6:o.tone;
  const cmp=(i,j)=>{ const d=Math.abs(dep[i]-dep[j])/Math.min(dep[i],dep[j]), dn=1-(nx[i]*nx[j]+ny[i]*ny[j]+nz[i]*nz[j]), da=Math.hypot(aL[i]-aL[j],aA[i]-aA[j],aB[i]-aB[j]), dl=Math.abs(L[i]-L[j]); let e=0;
    if(p.reg[i]!==p.reg[j]) e=Math.max(e,d>0.02?1:dn>0.05||da>0.06?0.75:0); else if(id[i]!==id[j]&&d>0.03) e=0.6; else if(d>0.09) e=0.8; if(p.id[i]&&p.id[j]) e=Math.max(e,kc*sm(0.10,0.6,dn)*0.7,kl*sm(0.05,0.22,da)*0.7); return Math.max(e,kt*sm(0.10,0.30,dl)*0.5); };
  for(let y=1,i;y<h-1;y++) for(let x=1;x<w-1;x++){ i=y*w+x; for(const j of [i+1,i+w]){ if(p.bg&&p.bg[i]&&p.bg[j]) continue; const e=cmp(i,j); if(e>0.12){ const a=dep[i]<=dep[j]?i:j; if(e>E[a]){ E[a]=e; own[a]=id[a]; } } } }
  // thinned to one cell (Zhang-Suen), then linked
  const M=new Uint8Array(n); for(let i=0;i<n;i++) M[i]=E[i]>0?1:0; const N=[-w,-w+1,1,w+1,w,w-1,-1,-w-1]; let ch=true;
  for(let it=0;it<12&&ch;it++){ ch=false; for(const f of [0,1]){ const del=[]; for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++){ const i=y*w+x; if(!M[i]) continue; let b=0, a=0; for(let k=0;k<8;k++){ b+=M[i+N[k]]; if(!M[i+N[k]]&&M[i+N[(k+1)%8]]) a++; }
        if(b<2||b>6||a!==1) continue; const u=M[i+N[0]], r=M[i+N[2]], d=M[i+N[4]], l=M[i+N[6]]; if(f===0?(u*r*d||r*d*l):(u*r*l||u*d*l)) continue; del.push(i); } del.forEach(i=>{ M[i]=0; }); if(del.length) ch=true; } }
  const cnt=i=>{ let b=0; for(const k of N) b+=M[i+k]; return b; }, seen=new Uint8Array(n), out=[];
  const walk=s=>{ const Q=[s]; seen[s]=1; let i=s, px=0, py=0; for(;;){ let best=-1, bs=-9; for(let k=0;k<8;k++){ const j=i+N[k]; if(!M[j]||seen[j]) continue; const dx=j%w-i%w, dy=(j/w|0)-(i/w|0), q=(dx*px+dy*py)/Math.hypot(dx,dy)-(k%2)*0.05; if(q>bs){ bs=q; best=j; } } if(best<0||(Q.length>4&&bs<0.05)) break;
      i=best; seen[i]=1; Q.push(i); const t=Q[Math.max(0,Q.length-6)]; px=i%w-t%w; py=(i/w|0)-(t/w|0); const q=Math.hypot(px,py)||1; px/=q; py/=q; } return Q; };
  const starts=[]; for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++){ const i=y*w+x; if(M[i]&&cnt(i)===1) starts.push(i); } for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++){ const i=y*w+x; if(M[i]) starts.push(i); }
  const min=(o.min||0.012)*h; for(const s of starts){ if(seen[s]) continue; const Q=walk(s); if(Q.length<min) continue; let X=Q.map(i=>i%w+0.5), Y=Q.map(i=>(i/w|0)+0.5); for(let k=0;k<4;k++){ const x2=X.slice(), y2=Y.slice(); for(let i=1;i<X.length-1;i++){ x2[i]=(X[i-1]+2*X[i]+X[i+1])/4; y2[i]=(Y[i-1]+2*Y[i]+Y[i+1])/4; } X=x2; Y=y2; }
    const P=[], K=[]; let dk=0, ks=0; for(let i=0;i<X.length;i+=3){ const j=Math.min(i,X.length-1); P.push(X[j]*p.s,Y[j]*p.s); K.push(E[Q[j]]); ks+=E[Q[j]]; dk+=1-L[Q[j]]; } const e=X.length-1; if((X.length-1)%3){ P.push(X[e]*p.s,Y[e]*p.s); K.push(E[Q[e]]); ks+=E[Q[e]]; dk+=1-L[Q[e]]; }
    if(P.length<4) continue; out.push({P,K,k:ks/K.length,dark:dk/K.length,id:own[Q[Q.length>>1]],reg:p.reg[Q[Q.length>>1]],len:lenOf(P)}); }
  for(const q of p.ridges||[]){ const P=q.P, m=P.length/2, at=k=>clamp(P[k*2+1]/p.s+2|0,0,h-1)*w+clamp(P[k*2]/p.s|0,0,w-1), i=at(m>>1); let dk=0; for(let k=0;k<m;k++) dk+=1-L[at(k)]; out.push({P,K:new Array(m).fill(q.kind==='shore'?0.5:0.9),k:q.kind==='shore'?0.5:0.9,dark:dk/m,id:id[i],reg:p.reg[i],len:lenOf(P),far:q.kind}); }
  out.sort((a,b)=>b.len-a.len); if(!o.min) p.lines=out; return out; }

// contours as a hand draws them: cut in gestures, a little off, overshooting, sometimes said twice; returns strokes for ribbons
// o: {w: width at 1080 px, gesture: length at 1080, wander, over: overshoot, twice: share restated, min: weakest contour kept, c, al, finish, key}
function drawnLines(p,o={}){ const c=p.c, px=c.px, r=c.rng('lines'+(o.key||'')), S=[], g=(o.gesture||150)*px, wan=(o.wander===undefined?1.6:o.wander)*px, over=(o.over===undefined?8:o.over)*px;
  for(const l of contours(p)){ if(l.k<(o.min===undefined?0.25:o.min)) continue; const P=l.P, m=P.length/2; let a=0;
    while(a<m-1){ let b=a+1, d=0, lim=g*(0.5+r()), a0=Math.atan2(P[a*2+3]-P[a*2+1],P[a*2+2]-P[a*2]); while(b<m-1){ d+=Math.hypot(P[b*2]-P[b*2-2],P[b*2+1]-P[b*2-1]); const t=Math.atan2(P[b*2+3]-P[b*2+1],P[b*2+2]-P[b*2]), q=Math.abs(Math.atan2(Math.sin(t-a0),Math.cos(t-a0))); if(d>lim||(q>1.1&&d>g*0.12)) break; a0+=Math.atan2(Math.sin(t-a0),Math.cos(t-a0))*0.4; b++; }
      const i=p.at(P[(a+b>>1)*2],P[(a+b>>1)*2+1]), F=p.F[i]; if(p.cov[i]>0.3&&p.keep(P[(a+b>>1)*2],P[(a+b>>1)*2+1],o.finish||0)){ const reps=r()<(o.twice||0)?2:1;
        for(let k=0;k<reps;k++){ const Q=[], sx=r()*90, off=k*(1.5+r()*2)*px*(r()<0.5?1:-1); for(let j=a;j<=b;j++){ const x=P[j*2], y=P[j*2+1]; Q.push(x+(p.noise(sx+j*0.13,3.1+k)-0.5)*2*wan+off,y+(p.noise(7.7+k,sx+j*0.13)-0.5)*2*wan+off*0.6); }
          const n=Q.length, e=(q0,q1,q)=>{ const x=Q[q0]-Q[q1], y=Q[q0+1]-Q[q1+1], z=Math.hypot(x,y)||1; return [Q[q0]+x/z*q,Q[q0+1]+y/z*q]; }; const s0=e(0,2,over*r()), s1=e(n-2,n-4,over*r()); Q.unshift(...s0); Q.push(...s1); const N=Q.length/2;
          S.push({P:Q,w:(o.w||2)*px*(0.7+0.6*r()),pr:Array.from({length:N},(_,j)=>c01((0.35+0.65*Math.sin(Math.PI*c01(j/(N-1)*0.86+0.09)))*(0.55+0.6*l.dark)*(0.65+0.45*l.k)*(0.85+0.3*p.noise(sx+j*0.35,1.7)))),c:o.c||[0.1,0.1,0.1],al:(o.al===undefined?1:o.al)*(k?0.6:1)*(0.72+0.4*F),seed:r()*97,id:l.id,k:l.k,F,key:r()*0.6+0.4*(1-F)}); } }
      a=b; } }
  return S; }

// hatching: patches of parallel strokes a hand lays in one go, turned with the form, only where the tone asks for it; returns strokes for ribbons
// o: {dark(i) -> 0..1 tone wanted, thr: tone from which this set appears, gap, len: length of the strokes at 1080 px, w, turn: angle to the form (radians, 0 = across it), angle: fixed angle instead, arc, c, al, finish, key}
function hatch(p,o){ const c=p.c, px=c.px, r=c.rng('hatch'+(o.key||0)), S=[], gap=(o.gap||6)*px, len=(o.len||70)*px, R=len*0.62, W=c.W, H=c.H, dark=o.dark||(i=>1-p.L[i]);
  for(let gy=-R*0.4;gy<H+R*0.4;gy+=R*0.86) for(let gx=-R*0.4;gx<W+R*0.4;gx+=R*0.86){ const cx=clamp(gx+(r()-0.5)*R*0.7,0,W-1), cy=clamp(gy+(r()-0.5)*R*0.7,0,H-1), i0=p.at(cx,cy), reg=p.reg[i0], al=(o.al||1)*(0.85+0.3*r());
    const z=sm(0.45,0.9,p.coh[i0])*sm(0.02,0.10,p.D[i0])*(p.reg[i0]?1:0.25), hand=(o.hand===undefined?-0.95:o.hand)+(o.turn||0), f=p.ang[i0]+Math.PI/2+(o.turn||0); // on a form: across it; on a flat area: the natural slant of the hand
    const wy=p.way&&o.angle===undefined?p.way[i0]:NaN, a=o.angle!==undefined?o.angle+(r()-0.5)*0.12:wy===wy?wy+(o.turn||0)*0.35+(r()-0.5)*0.10:hand+Math.atan2(Math.sin(2*(f-hand)),Math.cos(2*(f-hand)))/2*z+(r()-0.5)*0.20, ux=Math.cos(a), uy=Math.sin(a), arc=(o.arc===undefined?0.12:o.arc)*(r()<0.5?-1:1)*(0.5+r()), n=Math.ceil(R*0.62/gap);
    for(let k=-n;k<=n;k++){ const kj=(r()-0.5)*1.1, off=k*gap+(r()-0.5)*gap*0.5, L=len*(0.55+0.35*r())*(1-0.35*Math.abs(k/n)), x0=cx-uy*off+ux*(r()-0.5)*gap*3, y0=cy+ux*off+uy*(r()-0.5)*gap*3; let Q=[], pr=[]; const m=10, flush=()=>{ if(Q.length>=6&&lenOf(Q)>gap*1.6){ const N=Q.length/2; S.push({P:Q,w:(o.w||2)*px*(0.75+0.5*r()),pr:pr.map((v,j)=>v*(0.35+0.65*Math.min(1,(N-1-j)/(N*0.45)))*(0.7+0.3*Math.min(1,j/1.5))),c:o.c||[0.1,0.1,0.1],al,seed:r()*97,id:p.id[i0],key:r()}); } Q=[]; pr=[]; };
      for(let j=0;j<=m;j++){ const t=j/m-0.5, q=arc*L*(t*t-0.08), x=x0+ux*t*L-uy*q, y=y0+uy*t*L+ux*q; if(x<0||y<0||x>=W||y>=H){ flush(); continue; } const i=p.at(x,y), d=p.cov[i]>0.5?dark(i):0; if(p.reg[i]!==reg||(p.bg&&p.bg[i]!==p.bg[i0])||d<(o.thr||0.3)+(r()-0.5)*0.05||!p.keep(x,y,(o.finish===undefined?0.6:o.finish)+kj)){ flush(); continue; } Q.push(x,y); pr.push(c01(0.45+(d-(o.thr||0.3))*1.6)); } flush(); } }
  return S; }

// ---------- ribbons: the strokes on the page ----------
// what a brush function can read: S.s along (px), S.t across (-1..1), S.L length, S.hw half width (px), S.pr pressure, S.c S.c2 colours, S.al, S.seed, S.load, S.body, S.id, S.dir (unit, uv axes), S.p pixel (y down)
const GL_STROKE=`struct Stroke{ float s,t,L,hw,pr,al,seed,load,body,id,soft,thin; vec3 c,c2; vec2 dir,p; };`;
const VS_RIB=`#version 300 es
precision highp float; precision highp sampler2D; layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; uniform sampler2D uSt; uniform vec2 uRes;
out vec4 vA; out vec2 vP; out vec2 vD; flat out vec4 vC; flat out vec4 vE; flat out vec4 vG;
void main(){ int i=int(aB.x); ivec2 q=ivec2((i%512)*3,i/512); vC=texelFetch(uSt,q,0); vE=texelFetch(uSt,q+ivec2(1,0),0); vG=texelFetch(uSt,q+ivec2(2,0),0);
  vA=vec4(aA.z,aA.w,aB.y,aB.z); vP=aA.xy; float d=aB.w; vD=vec2(cos(d),-sin(d)); gl_Position=vec4(aA.x/uRes.x*2.-1.,1.-aA.y/uRes.y*2.,0.,1.); }`;
const GL_HEAD=()=>`#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uImage, uSup, uUnder; uniform vec2 uRes; uniform float uPx, uSeed, uAlphaOut; uniform vec3 uCam, uSun;
${GBUF_GLSL}
float luma(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
float hash(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+17.1; a*=.5; } return s/.9375; }
`;
const packC=c=>{ const b=c.map(v=>Math.round(c01(v)*255)); return b[0]*65536+b[1]*256+b[2]; };
// list: [{P: [x, y, ...] pixels, w: width, wf: [width factor by point], pr: [pressure by point], c, c2, al, seed, load, body, id, soft, thin}] drawn in order
// o: {to: target, to2: second target written at once by `aux`, blend: 'over' | 'add' | 'max', clear, u, tex, brush: GLSL `void brush(Stroke S, out vec4 col, out vec4 aux)`: straight colours}
function ribbons(c,list,o){ if(o.clear){ c.begin({to:o.to,clear:true}); if(o.to2) c.begin({to:o.to2,clear:true}); } if(!list.length) return 0; const gl=c.gl, MAXV=400000; let i0=0, tot=0;
  const p=c.program(VS_RIB,GL_HEAD()+GL_STROKE+`in vec4 vA; in vec2 vP; in vec2 vD; flat in vec4 vC; flat in vec4 vE; flat in vec4 vG; layout(location=0) out vec4 o1; ${o.to2?'layout(location=1) out vec4 o2;':''}
vec3 unC(float v){ return vec3(floor(v/65536.),floor(mod(v,65536.)/256.),mod(v,256.))/255.; }
${o.brush}
void main(){ Stroke S; S.s=vA.x; S.t=vA.y; S.hw=vA.z; S.pr=vA.w; S.L=vE.x; S.seed=vE.y; S.load=vE.z; S.body=vE.w; S.c=unC(vC.x); S.c2=unC(vC.y); S.al=vC.z; S.id=vC.w; S.soft=vG.x; S.thin=vG.y; S.dir=normalize(vD); S.p=vP;
  vec4 col=vec4(0.), aux=vec4(0.); brush(S,col,aux); if(!(col.a>.002)) discard; col.a=min(col.a,${o.blend==='add'?'8.':'1.'}); o1=${o.blend==='add'?'col':'vec4(col.rgb*col.a,col.a)'}; ${o.to2?'o2=vec4(aux.rgb*col.a,col.a);':''} }`);
  const T=t=>typeof t==='string'?c.target(t):t, t1=T(o.to), t2=o.to2?T(o.to2):null; let fb=null;
  if(t2){ fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t1.t,0); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,t2.t,0); }
  while(i0<list.length){ let nv=0, i1=i0; while(i1<list.length&&(nv+list[i1].P.length<=MAXV||i1===i0)) nv+=list[i1++].P.length; const N=i1-i0, V=new Float32Array(nv*8), I=new Uint32Array(nv+N), rows=Math.ceil(N/512), D=new Float32Array(rows*512*12); let v=0, q=0;
    for(let k=0;k<N;k++){ const s=list[i0+k], P=s.P, m=P.length/2, hw=s.w/2, L=lenOf(P); D.set([packC(s.c),packC(s.c2||s.c),s.al===undefined?1:s.al,s.id||0,L,s.seed||0,s.load===undefined?1:s.load,s.body===undefined?1:s.body,s.soft||0,s.thin||0,0,0],k*12); let d=0;
      for(let j=0;j<m;j++){ const a=Math.max(0,j-1), b=Math.min(m-1,j+1); let tx=P[b*2]-P[a*2], ty=P[b*2+1]-P[a*2+1]; const z=Math.hypot(tx,ty)||1; tx/=z; ty/=z; if(j) d+=Math.hypot(P[j*2]-P[j*2-2],P[j*2+1]-P[j*2-1]); const H=Math.max(hw*(s.wf?s.wf[j]:1),0.01), G=H+0.8, pr=s.pr?s.pr[j]:1, an=Math.atan2(ty,tx);
        for(const e of [-1,1]){ I[q++]=v; V.set([P[j*2]-ty*G*e,P[j*2+1]+tx*G*e,d,e*G/H,k,H,pr,an],v*8); v++; } } I[q++]=0xffffffff; }
    c.begin({to:t1,blend:o.blend==='max'?'add':o.blend||'over'}); if(fb){ gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]); } if(o.blend==='max') gl.blendEquation(gl.MAX);
    const st=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,st); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,1536,rows,0,gl.RGBA,gl.FLOAT,D); for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,f,gl.NEAREST);
    c.bind(p,o.u||{},{uSt:st,uSup:'support',...(o.tex||{})}); const va=gl.createVertexArray(), vb=gl.createBuffer(), ib=gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,V.subarray(0,v*8),gl.STREAM_DRAW);
    for(const k of [0,1]){ gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k,4,gl.FLOAT,false,32,k*16); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I.subarray(0,q),gl.STREAM_DRAW); gl.drawElements(gl.TRIANGLE_STRIP,q,gl.UNSIGNED_INT,0);
    gl.bindVertexArray(null); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); gl.deleteVertexArray(va); gl.deleteBuffer(vb); gl.deleteBuffer(ib); gl.deleteTexture(st); i0=i1; tot+=N; }
  if(fb) gl.deleteFramebuffer(fb); return tot; }

// a face in three values (light, half-tone, shadow) with soft borders. The light is read again as a function of the direction of the skin, then on its normals smoothed over a quarter of the mouth: planes, not patches; cast shadows count for little.
// The small darks (brows, lids, nostrils, lips) are put back on top. T: tone of each cell, changed in place; o: {v: the three tones, raw: the tone before smoothing}. Needs p.lip (the mouth, found by MC.faceTones of media_draw.js); a face in flat light is left as it is
function faceValues(p,T,o){ const {w,h,n,lip:q}=p, a=q.mid[0], b=q.mid[q.mid.length-1], x=(a[0]+b[0])/2, y=(a[1]+b[1])/2, l=Math.hypot(b[0]-a[0],b[1]-a[1])||1, C=(b[0]-a[0])/l, S=(b[1]-a[1])/l, wd=q.wd, r=Math.max(2,Math.round(wd*0.25)), Z=new Float32Array(n), on=new Float32Array(n), raw=o.raw||T;
  for(let i=0;i<n;i++) if(p.reg[i]===q.reg&&p.cov[i]>0.5){ const X=i%w-x, Y=(i/w|0)-y, e=Math.hypot((X*C+Y*S)/(2*wd),(Y*C-X*S+1.05*wd)/(2.05*wd)); Z[i]=1-sm(0.82,1.08,e); on[i]=e<1.4?1:0; }
  const W=blur(Float32Array.from(on),w,h,r), mean=A=>{ const Q=blur(Float32Array.from(A,(v,i)=>v*on[i]),w,h,r); for(let i=0;i<n;i++) Q[i]=on[i]?Q[i]/Math.max(W[i],1e-3):0; return Q; }, G=[p.nx,p.ny,p.nz].map(mean), aL=mean(p.aL), I=[]; for(let i=0;i<n;i++) if(Z[i]>0.5) I.push(i); if(I.length<60) return;
  // least squares: value of the skin = k0 + k . normal
  const M=Array.from({length:4},(_,j)=>Float64Array.from({length:5},(__,k)=>j===k?1e-3*I.length:0)); for(const i of I){ if(Math.abs(p.aL[i]-aL[i])>0.03) continue; const f=[1,p.nx[i],p.ny[i],p.nz[i],p.L[i]]; for(let j=0;j<4;j++) for(let k=0;k<5;k++) M[j][k]+=f[j]*f[k]; }
  for(let j=0;j<4;j++) for(let k=0;k<4;k++) if(k!==j){ const f=M[k][j]/M[j][j]; for(let e=j;e<5;e++) M[k][e]-=f*M[j][e]; } const K=M.map((v,j)=>v[4]/v[j]), V=new Float32Array(n); for(let i=0;i<n;i++) if(on[i]){ const e=Math.hypot(G[0][i],G[1][i],G[2][i])||1; V[i]=K[0]+(K[1]*G[0][i]+K[2]*G[1][i]+K[3]*G[2][i])/e; }
  const s=I.map(i=>V[i]).sort((u,v)=>u-v), at=f=>s[Math.floor((s.length-1)*f)], R=at(0.95)-at(0.05), e=R*0.09, lo=at(0.24), hi=at(0.54), [t0,t1,t2]=o.v; if(R<0.05) return; const Tb=mean(raw);
  for(let i=0;i<n;i++) if(Z[i]>0){ const t=lerp(lerp(t2,t1,sm(lo-e,lo+e,V[i])),t0,sm(hi-e,hi+e,V[i])), k=1.3*Math.max(0,aL[i]-p.aL[i]-0.015)+0.6*Math.max(0,raw[i]-Tb[i]-0.06); T[i]=lerp(T[i],c01(t+k),Z[i]); } }

// arrays smoothed inside each object only (its = passes): the colours of two shapes never mix
function smooth(p,arrs,its){ const {w,h,n,reg}=p, M=new Uint8Array(n), E=[]; // M: the sides on which a cell has a neighbour of its shape; E: the cells that miss one
  for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i++){ const R=reg[i]; M[i]=(x&&reg[i-1]===R?1:0)|(x<w-1&&reg[i+1]===R?2:0)|(y&&reg[i-w]===R?4:0)|(y<h-1&&reg[i+w]===R?8:0); if(M[i]!==15) E.push(i); } const edge=Int32Array.from(E), m=edge.length;
  return arrs.map(a0=>{ let a=Float32Array.from(a0), b=new Float32Array(n); for(let k=0;k<its;k++){ let i=0; for(let e=0;e<=m;e++){ const z=e<m?edge[e]:n; for(;i<z;i++) b[i]=(a[i]*2+a[i-1]+a[i+1]+a[i-w]+a[i+w])/6; if(e===m) break;
        const q=M[i]; let s=a[i]*2, t=2; if(q&1){ s+=a[i-1]; t++; } if(q&2){ s+=a[i+1]; t++; } if(q&4){ s+=a[i-w]; t++; } if(q&8){ s+=a[i+w]; t++; } b[i]=s/t; i++; } const t=a; a=b; b=t; } return a; }); }

// merged objects in a shader, sharp at any size: `float region(vec2 uv)` of GL_REGION, texture uReg = regionTex(c, p)
const GL_REGION=`uniform highp sampler2D uReg; float region(vec2 uv){ int i=int(gId(uv)+.5); vec3 l=gLight(uv); if(i>0&&i<32768&&texelFetch(uReg,ivec2(clamp(uv,0.,.999)*256.)+ivec2(0,256),0).r>.5&&l.r>.99&&abs(l.b-l.g-.4)<.004&&gNormal(uv).y>.7) i+=32768; return texelFetch(uReg,ivec2(i&255,i>>8),0).r; }`;
function regionTex(c,p){ const gl=c.gl, D=new Float32Array(65536*4); for(let i=0;i<65536;i++) D[i*4]=i; for(const [k,v] of p.lut) D[k*4]=v; const t=c.target('regions',{w:256,h:512,fmt:'rgba32f',nearest:1});
  gl.bindTexture(gl.TEXTURE_2D,t.t); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,256,256,gl.RGBA,gl.FLOAT,D);
  const M=new Float32Array(65536*4); for(let i=0;i<p.n;i++) if(p.wat[i]){ const X=Math.min(255,(i%p.w+0.5)/p.w*256|0), Y=255-Math.min(255,((i/p.w|0)+0.5)/p.h*256|0); for(let b=Math.max(0,Y-1);b<=Math.min(255,Y+1);b++) for(let a=Math.max(0,X-1);a<=Math.min(255,X+1);a++) M[(b*256+a)*4]=1; } gl.texSubImage2D(gl.TEXTURE_2D,0,0,256,256,256,gl.RGBA,gl.FLOAT,M); return t; } // the upper half: where the plan found water

// a grid array (or several, up to 4) as a texture, smooth when enlarged; upright like the targets
// cut out (transparent output): GLSL cutout(uv, over) = share of a pixel kept, texture uCut = cutTex(c,p); over 1: paint a few pixels beyond the contour, unevenly
const GL_CUT=`uniform sampler2D uCut;
float cutout(vec2 uv,float over){ vec2 d=.35/uRes, k=texture(uCut,uv).rg; float g=(gCover(uv+d)+gCover(uv-d)+gCover(uv+vec2(d.x,-d.y))+gCover(uv+vec2(-d.x,d.y)))*.25;
  return max(g*step(.02,k.g),smoothstep(mix(.44,.30,over),mix(.56,.42,over),k.r+(fbm(uv*uRes/uPx*.07)-.5)*.45*over)); }`;
function cutTex(c,p){ const B=r=>blur(Float32Array.from(p.cov),p.w,p.h,Math.max(1,Math.round(r))); return gridTex(c,p,'cut',c.transparent?[B(4*c.px/p.s),B(1)]:[p.cov,p.cov]); }
function gridTex(c,p,name,arrs){ const {w,h,n}=p, gl=c.gl, D=new Float32Array(n*4); for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const i=y*w+x, j=((h-1-y)*w+x)*4; for(let k=0;k<4;k++) D[j+k]=arrs[k]?arrs[k][i]:0; }
  const t=c.target(name,{w,h,fmt:'rgba32f'}); gl.bindTexture(gl.TEXTURE_2D,t.t); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.FLOAT,D); return t; }

return {clamp,c01,lerp,sm,rgbOf,labOf,rgbLab,PIGMENTS,PALETTES,SUPPORTS,pigment,mixPigments,paletteOf,GL_TOOTH,support,blur,blurred,vnoise2,plan,trace,lenOf,layer,canvasSim,partOf,stage,contours,drawnLines,hatch,ribbons,smooth,faceValues,GL_REGION,regionTex,gridTex,GL_CUT,cutTex};
})();

// =====================================================================
//  Paints
// =====================================================================
(()=>{
const {c01,lerp,sm,rgbOf,labOf,rgbLab}=MC;

// ---------- opaque paints (acrylic, oil, gouache): layers of strokes, thick or thin, lit from the side ----------
const GL_BRUSH=`uniform float uBr, uWob, uRag, uFade, uDry, uTooth, uRidge, uWet, uStreak;
void brush(Stroke S, out vec4 col, out vec4 aux){ float hw=S.hw/uPx, sx=S.s/uPx, nb=clamp(hw*uBr,2.5,44.), u=S.s/S.L; vec2 q=vec2(S.t*nb+S.seed*37.,sx/(hw*5.+16.)+S.seed*11.);
  float b1=noise(q), b2=noise(q*vec2(2.7,2.2)+19.), pt=smoothstep(.30,.75,noise(vec2(S.t*1.6+S.seed*3.,sx/(hw*2.5+30.)+S.seed*9.))*.75+u*.45), br=mix(.5,b1*.6+b2*.4,.25+.75*pt), aa=1.1/S.hw;                                      // hairs of the brush
  float e=abs(S.t)+(noise(vec2(sx/(hw*1.6+4.),S.seed*53.+sign(S.t)*7.))-.5)*uWob+uWob*.35;
  float r1=noise(vec2(S.t*nb*.35+S.seed*71.,3.3)), r2=mix(noise(vec2(S.t*1.8+S.seed*13.,5.7)),noise(vec2(S.t*nb*.6+S.seed*29.,9.1)),.25+.5*noise(vec2(S.t*2.3+S.seed*43.,1.9))), st=S.s-S.hw*(.05+.7*r1*uRag+.35*S.t*S.t), en=S.L-S.s-S.hw*(.05+1.7*r2*r2*uRag+.3*S.t*S.t);
  float a=(1.-smoothstep(1.-aa*1.5-S.soft*.85,1.+aa*.5,e))*smoothstep(0.,1.5+S.hw*S.soft*1.4,st)*smoothstep(0.,1.5+S.hw*(.25*uRag+S.soft*2.),en);
  vec2 uv=gl_FragCoord.xy/uRes; float th=texture(uSup,uv).a, load=S.load*(1.-uFade*u*u), need=(1.-br)*.6+(1.-th)*.4*uTooth; float film=smoothstep(-.10,.12,load-need*uDry); a*=film*mix(1.,.30+.70*smoothstep(.30,.75,1.-th),S.thin); // the paint runs out: the hollows stay bare; thin paint: the weave shows
  vec3 c=mix(S.c,S.c2,smoothstep(.35,.75,noise(vec2(S.t*nb*.3+S.seed*5.,sx/(hw*14.+24.)+S.seed)))*.85); c*=1.+(b2-.5)*uStreak*(.3+.7*pt);
  if(uWet>0.){ vec4 un=texture(uUnder,uv-S.dir*S.hw*(1.1+S.soft*1.2+b1*.8)/uRes); if(un.a>.05) c=mix(c,un.rgb/un.a,min(1.,uWet*(.25+.75*b1)*smoothstep(-.15,.6,u))); }                                            // wet into wet: the brush drags what is under it
  float ridge=smoothstep(.50,.84,e)*(1.-smoothstep(.90,1.,e)), pile=smoothstep(S.hw*1.1,0.,en)*step(0.,en);
  float h=S.body*(.34+.34*mix(br,noise(vec2(S.t*nb*.42+S.seed*17.,sx/(hw*9.+30.))),.6)+uRidge*(ridge*.42+pile*.50))*min(1.,.22+hw/20.); col=vec4(c,a*S.al); aux=vec4(h*film,S.body,0.,0.); }`;
const GL_LINE=`void brush(Stroke S, out vec4 col, out vec4 aux){ float th=texture(uSup,gl_FragCoord.xy/uRes).a, n=noise(vec2(S.s/uPx*.22,S.t*1.5+S.seed)), e=abs(S.t); float a=(1.-smoothstep(.55,1.05,e+(n-.5)*.5))*smoothstep(-.25,.35,S.pr*1.15+th*.5-.75+(n-.5)*.4);
  col=vec4(S.c,a*S.al*smoothstep(0.,S.hw*2.,S.s)*smoothstep(0.,S.hw*3.,S.L-S.s)); aux=vec4(.05,0.,0.,0.); }`;
const FINISH=`uniform sampler2D uPaint, uRel, uSup; ${MC.GL_CUT} uniform float uRelief, uGloss, uSupK, uLit, uVar;
float H(vec2 uv){ vec4 r=texture(uRel,uv); return r.r*uRelief+texture(uSup,uv).a*uSupK*(1.-.72*clamp(r.r*1.5,0.,1.)*r.a); }
vec3 lin(vec3 c){ return pow(max(c,0.),vec3(2.2)); }
vec4 fx(vec2 uv){ vec4 p=texture(uPaint,uv), s=texture(uSup,uv); if(uAlphaOut>.5) p*=cutout(uv,1.); vec2 q=1./uRes; float e=max(1.,1.2*uPx); q*=e; float hx=(H(uv+vec2(q.x,0))-H(uv-vec2(q.x,0)))*.5/e, hy=(H(uv+vec2(0,q.y))-H(uv-vec2(0,q.y)))*.5/e;
  vec3 n=normalize(vec3(-hx,-hy,1.)), l=normalize(vec3(-.55,.62,.62)); float d=clamp(dot(n,l)/l.z,.35,1.75);
  vec3 c=lin(uAlphaOut>.5?p.rgb/max(p.a,1e-4):p.rgb+s.rgb*(1.-p.a)); c*=mix(1.,d,uLit);
  float sp=pow(max(dot(n,normalize(l+vec3(.12,.1,1.))),0.),46.); c+=uGloss*sp*(.35+.65*p.a)*(.25+luma(c)); c*=1.+(fbm(uv*uRes/uPx*.004)-.5)*uVar; return vec4(pow(max(c,0.),vec3(1./2.2)),uAlphaOut>.5?p.a:1.); }`;

// flat shapes: colours evened inside each object, values cut in n steps (their borders stay a little soft); the sky keeps its gradation and never goes to bare white
function flatten(p,n,m){ const [l,a,b]=MC.smooth(p,[p.L,p.A,p.B],Math.round(14*(m.size||1)/Math.max(m.detail||1,0.3))), [a2,b2]=MC.smooth(p,[a,b],60); for(let i=0;i<p.n;i++){ const k=n+2*p.F[i], v=l[i]*k, f=Math.floor(v), q=(f+sm(0.38,0.62,v-f))/k; p.L[i]=p.reg[i]?lerp(q,p.L[i],0.30*p.F[i]):Math.min(lerp(q,l[i],0.65),0.86+0.35*Math.max(0,l[i]-0.86)); p.A[i]=lerp(a[i],a2[i],0.7); p.B[i]=lerp(b[i],b2[i],0.7); } }

function paintOpaque(c,K){ const m=c.m, g=c.progress, px=c.px, sup=MC.support(c,m.support,m.paper), p=MC.plan(c,{cells:560,calm:K.calm,planes:1}), pal=m.palette&&m.palette!=='free'?MC.paletteOf(m.palette):null, gr=labOf(...rgbOf(m.ground));
  const pk=m.paletteK===undefined?0.85:m.paletteK, loose=m.looseness, steps=Math.round(+m.colors||0); if(K.flat) flatten(p,K.flat,m); const snap=steps>1?reduce(p,steps):null;
  const quiet=i=>p.reg[i]===0?1-0.65*p.calm:1; // a calm sky: neighbour strokes stay close in colour
  const mixed=(L,A,B,t=1)=>{ if(snap) [L,A,B]=snap(L,A,B); const a=A, b=B; if(pal){ const q=pal.near(L,A,B), k=pk*t; L=lerp(L,q[0],k*0.7); A=lerp(A,q[1],k); B=lerp(B,q[2],k); }
    if(K.flat&&L>0.93){ const k=0.6*sm(0.93,0.98,L); L=0.93+0.4*(L-0.93); A=lerp(A,a,k); B=lerp(B,b,k); } return [c01(L),A,B]; }; // flat paint: the lights keep a tint, no bare white
  let sn=0, sl=0; for(let i=0;i<p.n;i++) if(p.reg[i]===0&&p.cov[i]>0.5){ sn++; sl+=p.L[i]; } const day=K.dark?sm(0.12,0.25,sn/p.n)*sm(0.45,0.65,sl/Math.max(sn,1)):0, dark=(K.dark||0)*(m.dark===undefined?1:m.dark)*(1-0.9*day); // outdoors in daylight the darks stay open
  const colour=(lv,jit,up=0)=>(L,A,B,i,r)=>{ L=c01(L-Math.max(0,0.42-L)*dark+0.30*day*L*(1-L)+up); const v=lv?lerp(L,(Math.floor(L*lv)+0.5)/lv,0.65):L, t=quiet(i), j=jit*(0.4+loose)*t, h=(r()-0.5)*0.05*j; return mixed(v+(r()-0.5)*0.055*j,A+h+(r()-0.5)*0.03*j,B-h*0.6+(v-0.5)*0.012+(r()-0.5)*0.03*j,t); };
  const second=(C,i,r)=>{ const t=quiet(i), k=(0.5+loose)*t; return mixed(C[0]+(r()-0.5)*0.10*k,C[1]+(r()-0.5)*0.05*k,C[2]+(r()-0.5)*0.05*k,t); };
  c.target('paint'); c.target('relief'); c.target('under');
  const G=MC.gridTex(c,p,'keep',[Float32Array.from({length:p.n},(_,i)=>p.keep((i%p.w+0.5)*p.s,((i/p.w|0)+0.5)*p.s,0)?1:0)]);
  // the toned ground: a thin wash scrubbed over the support
  c.pass(`uniform sampler2D uSup, uKeep; uniform vec3 uCol; uniform float uK; vec4 fx(vec2 uv){ vec2 p=uv*uRes/uPx; float n=noise(p*vec2(.012,.10)+fbm(p*.01)*3.), t=texture(uSup,uv).a; float a=(.62+.36*n+.25*(.5-t))*uK*smoothstep(.35,.65,texture(uKeep,uv).r+(n-.5)*.5);
    a=clamp(a,0.,1.); return vec4(uCol*(.94+.12*n)*a,a); }`,{to:'paint',u:{uCol:rgbOf(m.ground),uK:c01(g/0.06)*(m.groundK===undefined?1:m.groundK)},tex:{uSup:sup.t,uKeep:G}});
  const lines=m.sketch>0?MC.drawnLines(p,{w:3.2,gesture:190,twice:0.25,min:0.4,c:rgbOf(m.sketchColor||'#3a2418'),al:c01(m.sketch),finish:0.05,key:'sketch'}):[];
  MC.ribbons(c,MC.partOf(lines,MC.stage(g,0.05,0.2)),{to:'paint',to2:'relief',brush:GL_LINE});
  if(K.melt){ const e=Math.max(1,Math.round(p.h*0.004)), Q=[p.L,p.A,p.B].map(a=>MC.blur(Float32Array.from(a),p.w,p.h,e)); for(let i=0;i<p.n;i++){ const k=p.id[i]&&!(p.bg&&p.bg[i])&&!(p.level&&p.level[i])?K.melt*sm(0.45,0.9,p.D[i])*(1-sm(0.55,0.9,p.F[i])):0; if(k) [p.L,p.A,p.B].forEach((a,j)=>{ a[i]=lerp(a[i],Q[j][i],k); }); } }
  const sim=MC.canvasSim(p,gr), n=K.layers.length, mean=K.layers.some(o=>o.lights)?MC.smooth(p,[p.L],220)[0]:null, // inside each shape: a light beside a dark object is no highlight
     u={uBr:K.br,uWob:K.wob,uRag:K.rag,uFade:K.fade,uDry:K.dry*(m.dry===undefined?1:m.dry),uTooth:sup.k,uRidge:K.ridge,uStreak:K.streak}; let tot=0;
  K.layers.forEach((o,k)=>{ const a=0.16+0.80*(1-(1-k/n)**1.25), b=0.16+0.84*(1-(1-(k+1)/n)**1.25), q=MC.stage(g,a,b); if(q<=0) return;
    const all=MC.layer(p,sim,{...o,key:'l'+k,pick:o.lights?i=>p.L[i]>0.55&&p.L[i]-mean[i]>0.06&&p.F[i]>0.3:o.plain?i=>p.out&&p.id[i]>0&&!p.wat[i]&&!p.bg[i]&&p.D[i]<0.30:undefined,colour:colour(o.values,o.jit===undefined?1:o.jit,o.lights?0.03:0),second}), rb=c.rng('body'+k);
    for(const s of all){ const thick=rb()<(o.heavy||0), dk=1-sm(0.20,0.55,s.L); s.body*=(o.lights?1:1-0.4*p.F[p.at(s.P[0],s.P[1])])*(thick?o.hi||1.3:o.lo===undefined?0.2:o.lo)*(m.body===undefined?1:m.body); s.soft=(o.soft||0)*(0.4+1.2*rb()); s.thin=(K.thin||0)*dk; s.al=(o.al||1)*(1-0.45*s.thin); if(thick) s.load*=1.25; }
    if(K.cutin&&k===1) all.unshift(...cutin(p,K.cutin*px,rb));
    const S=MC.partOf(all,q);
    if(K.wet) c.pass('uniform sampler2D uSrc; vec4 fx(vec2 uv){ return texture(uSrc,uv); }',{to:'under',tex:{uSrc:'paint'}});
    tot+=MC.ribbons(c,S,{to:'paint',to2:'relief',brush:GL_BRUSH,u:{...u,uWet:(o.wet||K.wet||0)*(m.wet===undefined?1:m.wet)*(k?1:0.4)},tex:{uUnder:'under'}}); });
  c.pass(FINISH,{u:{uRelief:K.relief*(m.relief===undefined?1:m.relief)*px,uGloss:K.gloss*(m.gloss===undefined?1:m.gloss),uSupK:sup.k*1.5*px*(K.weave||1),uLit:K.lit,uVar:0.05},tex:{uPaint:'paint',uRel:'relief',uSup:sup.t,uCut:MC.cutTex(c,p)}}); return tot; }

// what stands behind a ridge is brought up to its line before the smaller strokes: no bare ground left along it
function cutin(p,w,r){ const S=[]; for(const q of p.ridges||[]) for(let a=0;a<q.P.length/2-3;a+=9){ const P=[], C=[0,0,0]; let n=0; for(let j=a;j<Math.min(a+12,q.P.length/2);j++){ const x=q.P[j*2], y=q.P[j*2+1]-w*0.36; P.push(x,y); const i=p.at(x,Math.max(0,y-w*0.15)); if(p.bg[i]&&p.bg[i]!==q.bg){ C[0]+=p.L[i]; C[1]+=p.A[i]; C[2]+=p.B[i]; n++; } } if(!n||P.length<6) continue;
    const c=rgbLab(...C.map(v=>v/n)); S.push({P,w:w*(0.85+0.3*r()),c,c2:c,seed:r()*97,load:1.6,body:0.12,id:0,key:0.6,L:C[0]/n,soft:0.3,thin:0,al:1}); } return S; }

// at most n colours mixed on the palette before starting: the picture in n groups (k-means), strokes pulled towards theirs
function reduce(p,n){ const r=p.rng('colors'), P=[], C=[]; for(let i=0;i<3000;i++){ const j=Math.floor(r()*p.n); if(p.cov[j]>0.5) P.push([p.L[j],p.A[j],p.B[j]]); } if(!P.length) return null; for(let i=0;i<n;i++) C.push(P[Math.floor(r()*P.length)].slice());
  const near=(L,A,B)=>{ let b=0, d=1e9; C.forEach((c,i)=>{ const e=(c[0]-L)**2+2*(c[1]-A)**2+2*(c[2]-B)**2; if(e<d){ d=e; b=i; } }); return b; };
  for(let k=0;k<12;k++){ const S=C.map(()=>[0,0,0,0]); P.forEach(q=>{ const s=S[near(...q)]; s[0]+=q[0]; s[1]+=q[1]; s[2]+=q[2]; s[3]++; }); S.forEach((s,i)=>{ if(s[3]) C[i]=[s[0]/s[3],s[1]/s[3],s[2]/s[3]]; }); }
  return (L,A,B)=>{ const q=C[near(L,A,B)]; return [lerp(L,q[0],0.8),lerp(A,q[1],0.9),lerp(B,q[2],0.9)]; }; }

const COMMON={size:1,looseness:0.5,detail:1,unfinished:0,contrast:1,sat:1.1,colors:0};
registerMedium('acrylic',{params:{...COMMON,support:'canvas',palette:'studio',ground:'#a8683c',sketch:0.8,relief:1,dry:1},
  draw(c){ paintOpaque(c,{br:0.85,wob:0.16,rag:1.15,fade:0.80,dry:1.12,ridge:0.9,streak:0.10,relief:4.2,gloss:0.05,lit:0.60,wet:0.06,weave:0.65,layers:[
    {w:128,len:2.8,step:0.46,tol:0.30,cross:0.30,turn:0.9,values:5,finish:0,load:1.2,lost:0.6,mix:0.3,lo:0.22,heavy:0.10}, {w:66,len:3.2,step:0.5,thr:0.085,cap:0.17,tol:0.18,cross:0.2,turn:0.7,values:6,finish:0.3,load:1.15,lost:0.7,lo:0.22,heavy:0.14},
    {w:33,len:3.5,step:0.6,thr:0.075,cap:0.17,tol:0.13,turn:0.5,cross:0.1,values:11,finish:0.55,load:1.15,lost:0.7,lo:0.20,heavy:0.18}, {w:15,len:4.0,step:0.7,thr:0.070,cap:0.24,tol:0.10,turn:0.35,finish:0.8,load:1.2,jit:0.8,focusW:0.75,lost:0.5,lo:0.18,heavy:0.20}, {w:7.5,len:7,step:0.65,thr:0.060,tol:0.13,turn:0.25,finish:1,load:1.3,jit:0.6,focusW:0.65,lo:0.2,heavy:0.3}]}); }});
registerMedium('oil',{params:{...COMMON,support:'linen',palette:'studio',ground:'#7a4a2a',sketch:0.4,relief:1,gloss:1,wet:1,looseness:0.6,contrast:1.12,key:0.7},
  draw(c){ paintOpaque(c,{br:0.6,wob:0.20,rag:0.7,fade:0.30,dry:0.62,ridge:0.40,streak:0.10,relief:6.5,gloss:0.20,lit:0.72,wet:0.62,thin:0.55,weave:0.40,dark:0.55,melt:0.8,cutin:15,layers:[
    {w:130,len:3.6,step:0.44,tol:0.30,cross:0.25,turn:0.9,values:5,finish:0,load:1.2,lost:0.8,mix:0.3,soft:0.35,lo:0.06}, {w:66,len:5.5,step:0.48,thr:0.08,tol:0.20,cross:0.12,turn:0.7,finish:0.3,load:1.25,lost:0.8,soft:0.35,lo:0.12,heavy:0.12,hi:0.55},
    {w:34,len:6.5,step:0.56,thr:0.060,tol:0.15,turn:0.45,finish:0.55,load:1.3,lost:0.8,soft:0.30,lo:0.14,heavy:0.20,hi:0.65}, {w:42,len:4.5,step:0.9,tol:0.6,turn:0.6,finish:0.4,load:1.4,lost:2.2,soft:1,wet:1.7,al:0.50,cover:0,lo:0},
    {w:17,len:6.5,step:0.62,thr:0.050,tol:0.12,turn:0.3,finish:0.8,load:1.35,focusW:0.75,jit:0.7,soft:0.40,lo:0.12,heavy:0.12,hi:0.7}, {w:26,len:4.5,step:0.8,tol:0.3,turn:0.4,finish:0.8,load:1.4,lost:0.8,soft:1,wet:1.6,al:0.55,cover:0.35,lo:0,focusW:0.75},
    {w:24,len:7,step:1.05,tol:0.09,turn:0.16,finish:0.8,load:1.35,lost:0,jit:1.5,soft:0.12,wet:0.35,al:0.85,cover:0.3,plain:1,lo:0.30,heavy:0.45,hi:0.85},
    {w:8.5,len:8,step:0.7,thr:0.058,tol:0.12,turn:0.18,finish:1,load:1.4,jit:0.4,focusW:0.65,soft:0.32,lo:0.16,heavy:0.10,hi:0.7},
    {w:14,len:5,step:2.0,tol:0.12,turn:0.15,finish:0.9,load:1.6,focusW:0.7,lost:0,jit:0.3,wet:0.7,soft:0.45,cover:0,lights:1,heavy:1,hi:0.95}]}); }});
registerMedium('gouache',{params:{...COMMON,support:'cold',palette:'box',ground:'#d9b98a',sketch:0.6,looseness:0.35,relief:1,key:0.8,sat:1.15},
  draw(c){ paintOpaque(c,{flat:5,calm:1,br:0.35,wob:0.06,rag:0.55,fade:0.62,dry:0.95,ridge:0.15,streak:0.05,relief:0.7,gloss:0,lit:0.55,wet:0.05,layers:[
    {w:120,full:1,len:3.4,step:0.42,tol:0.20,cross:0.1,turn:0.35,finish:0,load:1.3,lost:0.1,jit:0.35,lo:0.3}, {w:60,full:1,len:4.2,step:0.46,thr:0.06,tol:0.09,turn:0.3,finish:0.3,load:1.3,lost:0.1,jit:0.30,lo:0.3},
    {w:28,len:5.0,step:0.52,thr:0.05,tol:0.07,turn:0.2,finish:0.55,load:1.35,lost:0.05,jit:0.25,lo:0.3}, {w:13,len:6.0,step:0.6,thr:0.045,tol:0.06,turn:0.12,finish:0.8,load:1.45,lost:0,jit:0.2,focusW:0.8,lo:0.3},
    {w:6.5,len:7,step:0.75,thr:0.045,tol:0.06,turn:0.1,finish:1,load:1.5,lost:0,jit:0.2,focusW:0.7,lo:0.3}]}); }});

// ---------- transparent paints (watercolor, ink wash): washes laid one over the other, the light is the paper ----------
// a wash = the shapes darker than its value, its own hand (it never falls exactly on the one below), pigment gathered at its dry edge, grain, blooms
const GL_WARP=`uniform float uI, uLoose; vec2 warp(vec2 uv){ vec2 p=uv*uRes/uPx, w=(vec2(fbm(p*.011+uI*7.3),fbm(p*.011+uI*7.3+50.))-.5)*30.*uLoose+(vec2(noise(p*.07+uI*3.),noise(p*.07+uI*3.+20.))-.5)*4.*uLoose; return clamp(uv+w*uPx/uRes,0.,1.); }`;
const WASHMASK=`uniform sampler2D uTone, uKeep; uniform float uT, uSoft; ${MC.GL_CUT} ${MC.GL_REGION}${GL_WARP}
vec4 fx(vec2 uv){ vec2 p=uv*uRes/uPx, q=warp(uv); float sf=texture(uKeep,q).g;
  float wet=max(smoothstep(.38,.68,fbm(p*.0045+uI*5.+uSeed)),sf*.92), t=texture(uTone,q).a-uT+(fbm(p*.016+uI*11.)-.5)*.09*uLoose+(noise(p*.10+uI)-.5)*.02, s=mix(.010,.10+.10*sf,wet*uSoft);
  float kw=.06+.13*min(uI-1.,2.), sb=sf*step(1.5,uI); vec4 kp=texture(uKeep,uv); float k=smoothstep(.5-kw-.35*sb,.5+kw+.35*sb,mix(kp.r,kp.b,sb)+(fbm(p*.03+uI)-.5)*.5); if(uAlphaOut>.5) k*=cutout(uv,0.); return vec4(smoothstep(-s,s,t)*k,region(q),t,wet); }`;
const WASH=`uniform sampler2D uMask, uTone, uSup, uKeep; ${GL_WARP} uniform float uGrad, uAmt, uEdge, uGran, uLost, uTooth, uBleed; uniform vec4 uBloom[10];
float same(float a,float b){ return abs(a-b)<.5?1.:step(hash(vec2(min(a,b),max(a,b))+uI*.37),uLost); }
vec4 fx(vec2 uv){ vec4 m=texelFetch(uMask,ivec2(uv*uRes),0); vec2 p=uv*uRes/uPx; float a1=0., a2=0., n1=0., n2=0.; vec2 q=uPx/uRes; float j=hash(p)*6.28;
  for(int i=0;i<12;i++){ float a=float(i)*2.39996+j, r=sqrt((float(i)+.5)/12.); vec2 d=vec2(cos(a),sin(a))*r; vec4 k=texture(uMask,uv+d*3.6*q); a1+=k.r*same(k.g,m.g); k=texture(uMask,uv+d*15.*q); float e=same(k.g,m.g); a2+=k.r*e; n2+=e; }
  float full=a2/max(n2,1.); a1/=12.; a2/=12.; float th=texture(uSup,uv).a, M=m.r, sf=texture(uKeep,uv).g;
  if(uBleed>0.){ float f=mix(fbm(p*.09+uI)*.6+noise(p*.3)*.4,fbm(p*.012+uI),sf); M=mix(M,smoothstep(.12+f*.55,.5+f*.55,full),uBleed*m.a); a2=mix(a2,full,uBleed); }   // full: the wet wash runs up to the border of its own shape, no pale rim along it
  float dry=(1.-m.a*.8), ring=M*(1.-a1)*1.5*dry+M*(1.-a2)*.55*dry-.10*dry*M; float v=.80+.42*(fbm(p*.0065+uI*4.+uSeed)-.5)*2.+.16*(fbm(p*.03+uI)-.5), g=(1.-th)*2.-1.;
  for(int i=0;i<10;i++){ vec4 b=uBloom[i]; if(b.w<=0.||abs(b.w-uI)>.5) continue; float d=length(uv*uRes-b.xy)/b.z+(fbm(p*.035+float(i)*9.)-.5)*.7; v*=1.-.38*smoothstep(1.,.45,d); v+=.42*smoothstep(.86,.98,d)*smoothstep(1.07,.99,d); }
  float skip=smoothstep(-.10,.10,M-.15-uTooth*.55*th*(1.-a2)); skip=mix(skip,1.,sf); v*=mix(1.,clamp(.50+m.b*3.6,.45,1.7),uGrad);                                     // a fast brush leaves the hollows of a rough paper white at the edge
  float amt=uAmt*M*skip*max(v+uEdge*ring,0.)*(1.+uGran*g*(.6+.5*noise(p*.45)))*(1.+uGran*.35*(noise(p*1.1)-.5)); vec3 D=texture(uTone,warp(uv)).rgb; return vec4(D*amt,amt); }`;
const GL_WET=`uniform float uEdge, uGran; void brush(Stroke S, out vec4 col, out vec4 aux){ float th=texture(uSup,gl_FragCoord.xy/uRes).a, sx=S.s/uPx, hw=S.hw/uPx, e=abs(S.t)+(noise(vec2(sx/(hw+3.),S.seed*31.+sign(S.t)*5.))-.5)*.35, u=S.s/S.L;
  float a=(1.-smoothstep(.80,1.,e))*smoothstep(0.,S.hw*.8,S.s-S.hw*.4*S.t*S.t)*smoothstep(0.,S.hw*.9,S.L-S.s-S.hw*.5*S.t*S.t), ring=smoothstep(.35,.85,e); a*=smoothstep(-.15,.12,S.load*(1.-.35*u)-(1.-th)*.45*S.body);
  vec3 D=-log(max(pow(S.c2,vec3(2.2)),vec3(.015))); col=vec4(D*a*S.al*S.pr*(.72+uEdge*.5*ring)*(1.+uGran*(.5-th)),a*S.al); }`;
// a loaded brush: full where it lands, S.body = how dry it gets towards the end and where the hand is light (bristles, hollows of the paper left white)
const GL_INK=`void brush(Stroke S, out vec4 col, out vec4 aux){ float th=texture(uSup,gl_FragCoord.xy/uRes).a, sx=S.s/uPx, hw=S.hw/uPx, u=S.s/S.L, e=abs(S.t)+(noise(vec2(sx*.13,S.seed*31.+sign(S.t)*5.))-.5)*.30;
  float a=(1.-smoothstep(.72,1.,e))*smoothstep(0.,S.hw*.7+.5,S.s-S.hw*.4*S.t*S.t), b=noise(vec2(sx*.030+S.seed,S.t*max(hw,1.6)*.9+S.seed*13.))*.62+th*.38, dry=S.body*(smoothstep(.30,1.,u)*.75+(1.-S.pr)*.45+(noise(vec2(sx*.02,S.seed*7.))-.5)*.6);
  a*=mix(1.,smoothstep(dry-.16,dry+.10,b),smoothstep(.02,.12,dry)); vec3 D=-log(max(pow(S.c2,vec3(2.2)),vec3(.015))); col=vec4(D*a*S.al*(.70+.40*S.pr),a*S.al); }`;
const GL_PENCIL=`void brush(Stroke S, out vec4 col, out vec4 aux){ float th=texture(uSup,gl_FragCoord.xy/uRes).a, n=noise(vec2(S.s/uPx*.6,S.t*2.+S.seed)); float a=(1.-smoothstep(.4,1.,abs(S.t)))*smoothstep(-.18,.30,S.pr*.8+th*.7-.75+(n-.5)*.3); col=vec4(vec3(1.),a*S.al); }`;
const WASHEND=`uniform sampler2D uSup, uWash, uLead; ${MC.GL_CUT} uniform vec3 uLeadC; uniform float uSupK;
vec4 fx(vec2 uv){ vec4 s=texture(uSup,uv), w=texture(uWash,uv); vec2 q=1./uRes; float dx=texture(uSup,uv+vec2(q.x,0.)).a-texture(uSup,uv-vec2(q.x,0.)).a, dy=texture(uSup,uv+vec2(0.,q.y)).a-texture(uSup,uv-vec2(0.,q.y)).a;
  vec3 c=pow(s.rgb,vec3(2.2))*exp(-w.rgb); c=mix(c,uLeadC*uLeadC,texture(uLead,uv).a*(1.-.25*min(w.a,1.))); c*=1.+(dx-dy)*uSupK; float a=1.; if(uAlphaOut>.5) a=cutout(uv,0.)*clamp(.55+w.a*2.,0.,1.); return vec4(pow(max(c,0.),vec3(1./2.2)),a); }`;

function paintWash(c,K){ const m=c.m, g=c.progress, px=c.px, sup=MC.support(c,m.support,m.paper), p=MC.plan(c,{cells:560,planes:1,edge:K.ink}), r=c.rng('wash'), ink=K.ink?rgbOf(m.ink):null, pal=!ink&&m.palette&&m.palette!=='free'?MC.paletteOf(m.palette):null, dens=t=>-3*Math.log(1-Math.min(t,0.93)); if(!p.out&&MC.faceTones) MC.faceTones(p); if(ink) inkSubject(p);
  // colours simplified inside each shape, then mixed on the palette, turned into the density of a transparent layer
  // what lies behind the subject becomes one or two wet washes: its values melted, its edges soft
  const zf=p.far?Math.log(p.far+0.01):Math.log(p.dep[p.at(p.focus[0],p.focus[1])]+0.01)+0.25, back=new Set([...p.regs].filter(([k,q])=>k===0||(q.n>p.n*0.06&&q.z/q.n>zf)).map(q=>q[0])), sky=back.has(0)&&(p.regs.get(0)||{n:0}).n>p.n*0.06, soft=Float32Array.from(p.reg,k=>back.has(k)?(k===0||!sky?1:0.4):0); // outdoors the planes of the land keep their borders
  if(ink&&p.out) for(let i=0;i<p.n;i++) if(p.level[i]&&!p.bg[i]&&!soft[i]) soft[i]=0.85*(1-sm(0.15,0.40,p.D[i]));
  if(ink&&p.out){ const lo=[], hi=[]; for(let i=0;i<p.n;i++) if(p.bg[i]>2){ const k=p.bg[i], y=i/p.w|0; if(lo[k]===undefined) lo[k]=y; hi[k]=y; } for(let i=0;i<p.n;i++) if(p.bg[i]>2){ const k=p.bg[i]; soft[i]=Math.max(soft[i],0.8*sm(0.3,0.75,((i/p.w|0)-lo[k])/Math.max(hi[k]-lo[k],1))); } }
  for(const R of back){ const br=p.h*(R===0||!sky?0.05:0.02), I=Float32Array.from(p.reg,k=>k===R?1:0), W=MC.blur(Float32Array.from(I),p.w,p.h,br); for(const k of ['L','A','B']){ const Q=MC.blur(Float32Array.from(p[k],(v,i)=>v*I[i]),p.w,p.h,br); for(let i=0;i<p.n;i++) if(I[i]) p[k][i]=lerp(p[k][i],Q[i]/Math.max(W[i],1e-3),0.9); } }
  const its=Math.round(26*(m.size||1)), [L,A,B]=MC.smooth(p,[p.L,p.A,p.B],its), [A2,B2,L2]=MC.smooth(p,[A,B,L],60), [sx,sy,sr]=p.subject, T=new Float32Array(p.n), D=[0,1,2].map(()=>new Float32Array(p.n)), pl=sup.lum, cache=new Map(), pw=rgbOf(sup.col).map(v=>v**2.2);
  for(let i=0;i<p.n;i++){ const t0=c01(1-L[i]/pl), t=t0*(1-(K.air||0)*(1-0.65*sm(0.55,0.80,t0))*sm(0.6,2.6,Math.hypot((i%p.w+0.5)*p.s-sx,((i/p.w|0)+0.5)*p.s-sy)/sr))*(1-sm(0.09,0.17,p.L[i]-L2[i])*sm(0.55,0.75,p.L[i])), a=lerp(A[i],A2[i],0.6)*1.12, b=lerp(B[i],B2[i],0.6)*1.12, k=(Math.round(L[i]*40)*64+Math.round(a*120)+32)*128+Math.round(b*120)+64; T[i]=t; let d=cache.get(k);
    if(!d){ if(ink) d=ink.map(v=>-Math.log(Math.max(v**2.2,0.01))); else { let q=[Math.min(L[i],pl*0.93),a,b]; const c0=q; if(pal){ const n=pal.near(...q); q=[q[0],lerp(q[1],n[1],0.6),lerp(q[2],n[2],0.6)]; } let w=rgbLab(...q); if(Math.min(...w)<0.004) w=rgbLab(q[0]*0.9+0.08,q[1]*0.9,q[2]*0.9); d=w.map((v,j)=>Math.max(-Math.log(Math.max(v**2.2,0.004)/pw[j]),0.012)); if(!c0) d=[1,1,1]; }
      const s=0.3*d[0]+0.59*d[1]+0.11*d[2], z=c01(0.35+s*2.2); d=d.map(v=>lerp(1,v/s,z)); cache.set(k,d); } for(let j=0;j<3;j++) D[j][i]=d[j]; }
  if(ink){ inkTones(p,T); inkSpace(p,T,soft,K.levels); }
  if(p.lip) MC.faceValues(p,T,{v:K.face,raw:Float32Array.from(p.L,v=>c01(1-v/pl))});
  const tone=MC.gridTex(c,p,'tone',[...D,T]), keep=[0,0.35,0.7].map((k,j)=>{ const a=Float32Array.from({length:p.n},(_,i)=>p.keep((i%p.w+0.5)*p.s,((i/p.w|0)+0.5)*p.s,k)?1:0); return MC.gridTex(c,p,'keep'+j,[MC.blur(Float32Array.from(a),p.w,p.h,2+j*3),soft,MC.blur(a,p.w,p.h,j?p.h*0.07:2)]); }), reg=MC.regionTex(c,p), cut=MC.cutTex(c,p);
  c.target('wash'); c.target('lead'); c.target('mask',{nearest:1});
  const lines=m.sketch>0?MC.drawnLines(p,{w:K.lineW||1.9,gesture:170,twice:0.2,min:0.38,al:0.75*c01(m.sketch),wander:2,finish:0.1,key:'sketch'}):[]; MC.ribbons(c,MC.partOf(lines,MC.stage(g,0,0.22)),{to:'lead',brush:GL_PENCIL,blend:'max'});
  const th=K.levels, mid=th.map((t,k)=>k<th.length-1?lerp(t,th[k+1],0.55):Math.min(t+0.14,0.92)), n=th.length, loose=m.looseness, hand=0.35+loose*(ink?0.6:1.1), bl=new Float32Array(40); bl.stride=4;
  for(let i=0;i<10;i++){ if(r()<K.blooms*(m.blooms===undefined?1:m.blooms)) { const q=[r()*c.W,r()*c.H,(40+90*r())*px,1+Math.floor(r()*2)]; const X=q[0], Y=c.H-q[1]; if(ink) q[2]*=0.65; if(p.out?!p.id[p.at(X,Y)]:ink||Math.hypot(X-sx,Y-sy)>sr+0.6*q[2]) bl.set(q,i*4); } else r(); } // backruns: in the sky, indoors beside the subject
  for(let k=0;k<n;k++){ const q=MC.stage(g,0.15+0.62*k/n,0.15+0.62*(k+1)/n); if(q<=0) break; const amt=(dens(mid[k])-(k?dens(mid[k-1]):0))*(m.strength===undefined?1:m.strength)*K.str;
    c.pass(WASHMASK,{to:'mask',u:{uT:lerp(0.95,th[k],q),uI:k+1,uLoose:hand,uSoft:m.wet===undefined?1:m.wet},tex:{uTone:tone,uKeep:keep[Math.min(k,2)],uReg:reg,uCut:cut}});
    c.pass(WASH,{to:'wash',blend:'add',u:{uAmt:amt,uI:k+1,uLoose:hand,uEdge:K.edge*(m.pool===undefined?1:m.pool),uGran:K.gran*(m.grain===undefined?1:m.grain),uLost:0.10+0.45*loose,uTooth:sup.k,uBleed:K.bleed||0,uGrad:K.grad||0,uBloom:bl},tex:{uMask:'mask',uTone:tone,uSup:sup.t,uKeep:keep[0]}}); }
  // what the washes left unsaid: small wet strokes, only darker, near the subject
  const S=MC.stage(g,0.75,1); if(S>0){ const sim=MC.canvasSim(p,[0,0,0]); for(let i=0;i<p.n;i++){ let k=-1; while(k<n-1&&T[i]>th[k+1]) k++; const l=pl*(k<0?1:1-mid[k]); sim.L[i]=l; if(K.air&&p.L[i]<0.999) p.L[i]=pl*(1-T[i]); sim.A[i]=A[i]; sim.B[i]=B[i]; sim.on[i]=1; } let all=[];
    const was=Float32Array.from(sim.L); for(const [w,thr,fin] of K.strokes){ all=all.concat(MC.layer(p,sim,{w,len:5,step:0.8,thr,tol:0.10,turn:0.2,finish:fin,lost:0.1,focusW:0.7,key:'w'+w,pick:i=>p.L[i]<sim.L[i]-0.03&&!(ink&&(p.bg&&p.bg[i]||p.calmed[i]||w<8&&p.F[i]<0.75)),colour:(l,a,b)=>{ if(ink) return [l,0,0]; const t=pal?pal.near(l,a*1.1,b*1.1):[l,a,b]; return [Math.max(l,0.16),lerp(a,t[1],0.8),lerp(b,t[2],0.8)]; },
        second:(C,i)=>{ const d=Math.max(0,sim.L[i]-C[0]), k=Math.min(1,0.5+d*2.5); return ink?labOf(...ink):[c01(1-d*1.15-0.03),C[1]*k,C[2]*k]; }})); }
    if(ink) all.forEach(s=>{ let d=0; for(let j=0;j<s.P.length;j+=2){ const i=p.at(s.P[j],s.P[j+1]); d+=Math.max(0,was[i]-p.L[i]); } s.al=0.55*c01(d/(s.P.length/2)/0.26); }); MC.ribbons(c,MC.partOf(all,S).map(s=>({...s,wf:taper(s.P.length/2)})),{to:'wash',blend:'add',brush:GL_WET,u:{uEdge:K.edge,uGran:K.gran}}); }
  if(K.contour&&m.line>0) MC.ribbons(c,MC.partOf(inkLines(p,{w:K.contour*m.line,n:m.detail||1,c:ink,T}),MC.stage(g,0.55,0.95)),{to:'wash',blend:'add',brush:GL_INK});
  c.pass(WASHEND,{u:{uLeadC:rgbOf(m.sketchColor||'#4a4744'),uSupK:0.12*sup.k},tex:{uSup:sup.t,uWash:'wash',uLead:'lead',uCut:cut}}); }
// the tones of an ink picture: no thin lights (glints, spokes) except at the focus; far land = a pale wash each, darker when nearer, that fades to its foot; the ground stands back when it is as dark as the subject
function inkTones(p,T){ const {w,h,n,F,bg}=p, R=Math.max(2,Math.round(h*0.010)), ext=(X,sg)=>{ let S=X; for(const st of [1,w]){ const Q=new Float32Array(n); for(let i=0;i<n;i++){ const e=st===1?i%w:i/w|0, m=st===1?w:h; let v=S[i]*sg; for(let k=Math.max(-R,-e);k<=Math.min(R,m-1-e);k++) if(p.reg[i]&&p.id[i+k*st]) v=Math.max(v,S[i+k*st]*sg); Q[i]=v*sg; } S=Q; } return S; };
  const C=ext(ext(T,1),-1); for(let i=0;i<n;i++) if(p.id[i]&&!(bg&&bg[i])) T[i]=lerp(T[i],C[i],0.9*(1-sm(0.72,0.83,F[i])));
  if(!p.out) return; const G=p.level; let a=0, na=0, b=0, nb=0; for(let i=0;i<n;i++){ if(!p.id[i]||bg[i]||F[i]<0.3) continue; if(G[i]){ a+=T[i]; na++; } else { b+=T[i]; nb++; } }
  if(na>n*0.01&&nb>n*0.01){ const g=a/na, s=b/nb, f=s>0.35?MC.clamp((s-0.22)/g,0.40,1):1; if(f<1) for(let i=0;i<n;i++) if(G[i]&&!bg[i]) T[i]*=lerp(1,f,0.25+0.75*c01(p.sun[i])); }
  const M=new Map(); for(let i=0;i<n;i++) if(bg[i]>2){ let q=M.get(bg[i]); if(!q) M.set(bg[i],q={n:0,z:0,a:h,b:0}); const y=i/w|0; q.n++; q.z+=Math.log(p.dep[i]); q.a=Math.min(q.a,y); q.b=Math.max(q.b,y); } const Z=[...M.values()].filter(q=>q.n>n*0.004).map(q=>q.z/q.n), z0=Math.min(...Z), z1=Math.max(...Z,z0+0.3);
  for(let i=0;i<n;i++) if(bg[i]>2){ const q=M.get(bg[i]), near=c01((z1-q.z/q.n)/(z1-z0)), v=((i/w|0)-q.a)/Math.max(q.b-q.a,1); T[i]=(lerp(0.19,0.40,near)*0.75+0.25*Math.min(T[i],0.5))*lerp(1.08,0.62,sm(0.25,1,v)); } }
// how crowded the lines are around a line (leaves, grass): a brush does not follow those
function crowd(p,L){ const M=new Float32Array(p.n); for(const l of L) if(!l.far) for(let j=0;j<l.P.length;j+=2) M[p.at(l.P[j],l.P[j+1])]=1; MC.blur(M,p.w,p.h,Math.round(p.h*0.035)); return P=>{ let s=0, m=0; for(let j=0;j<P.length;j+=2){ s+=M[p.at(P[j],P[j+1])]; m++; } return s/m; }; }
// what an ink picture is about: p.M = 1 on the subject (joined to the focus without a jump in depth, not the ground, water or far land); crumbs elsewhere join the shape they touch most, so that a wash runs over them, as do the parts of a room of about one value
function inkSubject(p){ const {w,h,n,id,dep,reg}=p, M=p.M=new Uint8Array(n), [fx,fy,fr]=p.focus, [sx,sy,sr]=p.subject, zf=p.far||dep[p.at(fx,fy)]*1.3, I=new Map(), X=i=>(i%w+0.5)*p.s, Y=i=>((i/w|0)+0.5)*p.s;
  for(let i=0;i<n;i++){ let q=I.get(id[i]); if(!q) I.set(id[i],q={n:0,g:0,m:0}); q.n++; if(p.level&&p.level[i]) q.g++; } const off=i=>{ const q=I.get(id[i]); return !id[i]||p.wat[i]||p.bg&&p.bg[i]||dep[i]>zf||q.g>q.n*0.55&&q.n>n*0.02||Math.hypot(X(i)-sx,Y(i)-sy)>2.4*sr; };
  const Q=[]; for(let i=0;i<n;i++) if(Math.hypot(X(i)-fx,Y(i)-fy)<0.6*fr&&!off(i)){ M[i]=1; Q.push(i); } for(let q=0;q<Q.length;q++){ const i=Q[q], x=i%w; for(const j of [x?i-1:-1,x<w-1?i+1:-1,i-w,i+w]) if(j>=0&&j<n&&!M[j]&&!off(j)&&Math.abs(dep[i]-dep[j])<0.05*Math.min(dep[i],dep[j])){ M[j]=1; Q.push(j); } }
  for(let i=0;i<n;i++) if(M[i]) I.get(id[i]).m++; for(let i=0;i<n;i++) if(!M[i]&&!off(i)){ const q=I.get(id[i]); if(q.m>q.n*0.25) M[i]=1; }
  const N=new Map(), T=new Map(); for(let i=0;i<n;i++){ let q=N.get(reg[i]); if(!q) N.set(reg[i],q={n:0,m:0,z:0,L:0,b:0}); q.n++; q.m+=M[i]; q.z+=Math.min(dep[i],1e4); q.L+=p.L[i]; for(const j of [i%w<w-1?i+1:-1,i+w]) if(j>=0&&j<n&&reg[j]!==reg[i]){ q.b++; for(const [a,b] of [[reg[i],reg[j]],[reg[j],reg[i]]]){ if(!T.has(a)) T.set(a,new Map()); T.get(a).set(b,(T.get(a).get(b)||0)+1); } } }
  const to=new Map(), end=k=>{ for(let e=0;to.has(k)&&e<50;e++) k=to.get(k); return k; }; for(const [k,q] of [...N].sort((a,b)=>a[1].n-b[1].n)){ const rag=p.out&&q.n<n*0.12&&q.b>q.n*0.12&&q.z/q.n>zf; if(!k||q.m||q.n>n*0.006&&!rag) continue; const b=[...(T.get(k)||[])].filter(([e])=>e&&end(e)!==k&&!N.get(e).m).sort((a,c)=>c[1]-a[1])[0]; if(b) to.set(k,b[0]); }
  if(!p.out) for(const [a,B] of T) for(const b of B.keys()){ const A=end(a), C=end(b), u=N.get(A), v=N.get(C); if(!A||!C||A===C||u.m||v.m||Math.abs(u.L/u.n-v.L/v.n)>0.14) continue; const [k,g]=u.n<v.n?[A,C]:[C,A]; to.set(k,g); }
  // a subject that fills the picture before a room: all that lies behind it is one shape
  if(!p.out){ let s=0, back=0, big=-1, at=-1; const B=k=>{ const q=N.get(k); return q&&q.m<q.n*0.05&&q.z/q.n>dep[p.at(fx,fy)]*1.08; }; for(let i=0;i<n;i++){ s+=M[i]; if(!M[i]&&B(reg[i])) back++; } if(s>n*0.16&&back>(n-s)*0.85){ for(const [k,q] of N) if(B(k)&&k&&q.n>big&&!to.has(k)){ big=q.n; at=k; } if(at>=0){ for(const k of N.keys()) if(k!==at&&B(k)) to.set(k,at); p.plain=Uint8Array.from(reg,(k,i)=>!M[i]&&B(k)?1:0); } } }
  for(let i=0;i<n;i++) reg[i]=end(reg[i]); for(const [k,v] of p.lut) p.lut.set(k,end(v)); for(const [k] of to){ const a=p.regs.get(k), b=p.regs.get(end(k)); if(a&&b&&a!==b){ for(const e in b) b[e]+=a[e]; p.regs.delete(k); } } }
// the ground in two washes when it has two colours (a road and its verge, a path in the grass, a shore): p.two = 1 | 2, S = one calm value each, on the two sides of a wash level so that their edge is a step
function inkGround(p,C,T,S,th){ const {w,h,n}=p, on=Float32Array.from(C), W=MC.blur(Float32Array.from(on),w,h,h*0.008), Q=[p.aL,p.aA,p.aB].map(a=>{ const b=MC.blur(Float32Array.from(a,(v,i)=>v*on[i]),w,h,h*0.008); return b.map((v,i)=>v/Math.max(W[i],1e-3)); }), I=[]; for(let i=0;i<n;i+=2) if(C[i]) I.push(i); if(I.length<n*0.02) return null;
  const V=I.map(i=>Q[0][i]).sort((a,b)=>a-b), near=v=>{ let b=I[0]; for(const i of I) if(Math.abs(Q[0][i]-v)<Math.abs(Q[0][b]-v)) b=i; return Q.map(q=>q[b]); }, d=(i,m)=>(Q[0][i]-m[0])**2+(Q[1][i]-m[1])**2+(Q[2][i]-m[2])**2; let m=[near(V[V.length*0.1|0]),near(V[V.length*0.9|0])], N=[0,0];
  for(let e=0;e<12;e++){ const s=[[0,0,0],[0,0,0]]; N=[0,0]; for(const i of I){ const k=d(i,m[0])<=d(i,m[1])?0:1; N[k]++; for(let j=0;j<3;j++) s[k][j]+=Q[j][i]; } if(!N[0]||!N[1]) return null; m=s.map((v,k)=>v.map(x=>x/N[k])); }
  if(Math.hypot(...m[0].map((v,j)=>v-m[1][j]))<0.08||Math.min(...N)<I.length*0.06) return null; const B=MC.blur(Float32Array.from(C,(v,i)=>v&&d(i,m[1])<d(i,m[0])?1:0),w,h,h*0.008), G=p.two=Uint8Array.from(C,(v,i)=>v?(B[i]>0.5*W[i]?2:1):0), t=[0,0], c=[0,0]; for(let i=0;i<n;i++) if(G[i]){ t[G[i]-1]+=S[i]; c[G[i]-1]++; } if(!c[0]||!c[1]) return null;
  t[0]/=c[0]; t[1]/=c[1]; const a=t.slice(), k=m[0][0]<=m[1][0]?0:1, mid=(t[0]+t[1])/2, l=th.slice(0,3).sort((x,y)=>Math.abs(x-mid)-Math.abs(y-mid))[0]; t[k]=Math.max(t[k],l+0.09); t[1-k]=Math.min(t[1-k],l-0.08); for(let i=0;i<n;i++) if(G[i]) S[i]=t[G[i]-1]+0.25*(S[i]-a[G[i]-1]); return G; }
// the shadow the subject casts on the ground, darkest where they touch: it sets the subject down
function inkShade(p,C,sh){ const {w,h,n,M,sun}=p, V=[], by=MC.blur(Float32Array.from(M),w,h,h*0.09), R=Math.max(2,Math.round(h*0.014)); for(let i=0;i<n;i+=3) if(C[i]) V.push(sun[i]); if(V.length<30) return; V.sort((a,b)=>a-b); const top=V[V.length*0.8|0]; if(top>0.15) for(let i=0;i<n;i++) if(C[i]) sh[i]=0.85*sm(0.25,0.65,1-sun[i]/top)*sm(0.01,0.06,by[i]);
  MC.blur(sh,w,h,h*0.004); for(let i=0;i<n;i++) if(C[i]&&sh[i]>0.2) for(let k=1;k<=R;k++) if(i-k*w>=0&&M[i-k*w]){ sh[i]=Math.min(1.35,sh[i]+0.5*(1-(k-1)/R)); break; } }
// where the paper stays bare: at the foot of the picture, in a pale sky; how the washes meet the subject; the ground = one calm wash, no pale specks far away; the subject keeps the full range from paper to ink
function inkSpace(p,T,soft,th){ const {w,h,n,M}=p, hal=MC.blur(Float32Array.from(M),w,h,h*0.075), sh=new Float32Array(n), C=p.calmed=new Uint8Array(n), mean=(on,r)=>{ const a=MC.blur(Float32Array.from(T,(v,i)=>on[i]*v),w,h,r), b=MC.blur(Float32Array.from(on),w,h,r); return i=>a[i]/Math.max(b[i],1e-3); };
  if(p.out&&p.level){ const lv=MC.blur(Float32Array.from(p.level),w,h,h*0.02); for(let i=0;i<n;i++) if(!M[i]&&!p.wat[i]&&p.id[i]&&!(p.bg&&p.bg[i])&&lv[i]>0.45) C[i]=1; const K=new Map(); for(let i=0;i<n;i++) if(C[i]){ const q=K.get(p.reg[i])||{n:0,t:0}; q.n++; q.t+=T[i]; K.set(p.reg[i],q); }
    const S=Float32Array.from(T), one=[...K].filter(([,q])=>q.n>n*0.01).slice(0,6); for(const [k,q] of one){ const on=Uint8Array.from(C,(v,i)=>v&&p.reg[i]===k?1:0), g=mean(on,h*0.05); for(let i=0;i<n;i++) if(on[i]) S[i]=lerp(q.t/q.n,lerp(T[i],g(i),0.9),0.5); }
    const G=inkGround(p,C,T,S,th), E=G&&MC.blur(Float32Array.from(G,v=>v===2?1:0),w,h,h*0.006), O=G&&MC.blur(Float32Array.from(G,v=>v?1:0),w,h,h*0.006); inkShade(p,C,sh);
    for(let i=0;i<n;i++) if(C[i]){ const e=G?E[i]/Math.max(O[i],1e-3):0, y=(i/w|0)/h; T[i]=c01(S[i]*lerp(1,0.62,sm(0.78,1,y))+0.34*sh[i]); soft[i]=lerp(Math.max(soft[i],0.95),0.25,Math.max(sm(0.02,0.25,Math.min(e,1-e)),sm(0.15,0.5,sh[i]))); }
    const R=Float32Array.from(M,(v,i)=>!v&&p.id[i]&&!p.wat[i]&&!C[i]?1:0), f=mean(R,h*0.03); for(let i=0;i<n;i++) if(R[i]) T[i]=Math.max(T[i],f(i)-0.03); }
  const V=[]; for(let i=0;i<n;i+=3) if(M[i]) V.push(T[i]); if(V.length>30){ V.sort((a,b)=>a-b); const lo=V[V.length*0.12|0], hi=Math.max(V[V.length*0.90|0],lo+0.12); for(let i=0;i<n;i++) if(M[i]) T[i]=lerp(T[i],0.05+0.70*c01((T[i]-lo)/(hi-lo)),0.6); }
  // the backdrop of a portrait: one wash, laid on its dark side, that fades out before the edges of the paper
  if(p.plain){ const g=mean(p.plain,h*0.17); for(let i=0;i<n;i++) if(p.plain[i]){ const x=i%w, y=i/w|0, e=Math.min(x,w-1-x,y*1.3,(h-1-y)*1.6)/h, z=(p.noise(x/h*3.1+7,y/h*3.1)-0.5)*0.30+(p.noise(x/h*9,y/h*9+5)-0.5)*0.08; T[i]=0.52*sm(0.10,0.62,g(i)+z*0.5)*sm(0.02,0.30,e+z); soft[i]=1; } }
  else if(p.out){ let b=0, q=0; for(let i=0;i<n;i++) if(!M[i]&&(!p.id[i]||p.wat[i])){ b+=T[i]; q++; } const f=q>n*0.05?MC.clamp(0.23*q/Math.max(b,1e-3),0.6,1):1; if(f<1) for(let i=0;i<n;i++) if(!M[i]&&(!p.id[i]||p.wat[i])) T[i]*=f*lerp(0.70,1.30,sm(0.25,0.75,p.noise(i%w/w*4+3,(i/w|0)/h*2.6))); }
  // the edge of the subject is made by the washes: darker behind its lights, paler behind its darks, over a wide and uneven band (a narrow one is a halo)
  const own=mean(M,h*0.03); for(let i=0;i<n;i++) if(!M[i]&&hal[i]>0.004){ const x=i%w/h, y=(i/w|0)/h, k=sm(0.02,0.40,hal[i])*sm(0.25,0.60,p.noise(x*4+3,y*4))*(1-sm(0.1,0.4,sh[i]))*(C[i]?0.6:1), s=own(i); T[i]+=k*(0.9*Math.max(0,s+0.20-T[i])*(1-sm(0.18,0.34,s))-0.5*Math.max(0,T[i]-Math.max(s-0.26,0.10))*sm(0.36,0.52,s)); } }
// the few brush lines of an ink picture: only where a shape ends (another thing, a jump in depth), never on a limit of shade nor where the washes show one value; joined end to end, smoothed, the ones that say most kept: the subject first, then two or three of its place, pale
// each is one gesture: it lands, swells, runs dry; it goes light or lifts where the washes already make the edge, presses on the dark side of the form
function inkLines(p,o){ const c=p.c, T=o.T, px=c.px, r=c.rng('brush'), {w,h,n,M,dep,id}=p, J=22*px, sr=p.subject[2], L0=MC.contours(p), busy=crowd(p,L0), L=[], out=[];
  const at=(x,y)=>{ const i=p.at(x,y); let a=1e9, b=0, m=0, lo=9, hi=0, two=0; for(let v=-2;v<=2;v++) for(let u=-2;u<=2;u++){ const j=i+v*w+u; if(j<0||j>=n||Math.abs(j%w-i%w)>2) continue; if(M[j]) m=1; if(p.two) two|=p.two[j]; lo=Math.min(lo,T[j]); hi=Math.max(hi,T[j]); if(!id[j]){ b=1e9; continue; } a=Math.min(a,dep[j]); b=Math.max(b,dep[j]); } return [(b-a)/a,m,hi-lo,p.level?p.level[i]:0,two===3]; };
  for(const l of L0){ if(l.far){ if(l.far!=='shore') L.push({P:l.P.slice(),far:l.far,id:l.id,k:l.k,sil:1}); continue; } const m=l.P.length/2, V=[]; for(let j=0;j<m;j++){ const [d,s,t,g,e]=at(l.P[j*2],l.P[j*2+1]); V.push([s?d>0.06||(l.K[j]>=0.72||d>0.03)&&t>0.15:p.out&&l.K[j]>=0.72&&(d>0.08||g&&p.wayK>0.4)||e,s,d>0.06,e&&!s]); }
    for(let a=0;a<m;){ if(!V[a][0]){ a++; continue; } let b=a, g=0; while(b+g+1<m&&g<2){ if(V[b+g+1][0]){ b+=g+1; g=0; } else g++; } if(b-a>=3){ let s=0, d=0, e=0; for(let j=a;j<=b;j++){ s+=V[j][1]; d+=V[j][2]; e+=V[j][3]; } const N=b-a+1, P=l.P.slice(a*2,b*2+2), sub=s>N*0.6, sil=d/N, z=busy(P); if(z<(sub?sil>0.6?0.5:0.24:e>N*0.6?0.25:0.08)) L.push({P,sub,sil,id:l.id,k:l.k}); } a=b+1; } }
  const end=(P,e)=>{ const m=P.length, q=Math.min(m-2,12); return e?[P[m-2],P[m-1],P[m-2]-P[m-2-q],P[m-1]-P[m-1-q]]:[P[0],P[1],P[0]-P[q],P[1]-P[q+1]]; }, cos=(a,b,x,y)=>(a*x+b*y)/((Math.hypot(a,b)*Math.hypot(x,y))||1), flip=P=>{ const Q=[]; for(let j=P.length-2;j>=0;j-=2) Q.push(P[j],P[j+1]); return Q; };
  L.sort((a,b)=>b.P.length-a.P.length); for(const l of L){ if(l.used) continue; l.used=1; if(!l.far) for(let go=0;go<40;go++){ let best=null; for(const e of [1,0]){ const [x,y,dx,dy]=end(l.P,e); for(const q of L){ if(q.used||q.far||!q.sub!==!l.sub) continue; for(const g of [0,1]){ const [X,Y,DX,DY]=end(q.P,g), d=Math.hypot(X-x,Y-y); if(d>J||cos(dx,dy,-DX,-DY)<0.72||(d>6*px&&cos(dx,dy,X-x,Y-y)<0.6)||d>0.35*Math.min(MC.lenOf(q.P),MC.lenOf(l.P))) continue; if(!best||d<best.d) best={d,e,g,q}; } } } if(!best) break; const {e,g,q}=best; q.used=1; if(!e) l.P=flip(l.P); l.P=l.P.concat(g?flip(q.P):q.P); }
    // cut at the corners, smoothed, a nearly straight one made straight
    const X=[], Y=[]; for(let j=0;j<l.P.length;j+=2){ X.push(l.P[j]); Y.push(l.P[j+1]); } const st=l.sub&&sr<200*px?3:5, cuts=[0]; for(let j=st;j<X.length-st;j++) if(cos(X[j]-X[j-st],Y[j]-Y[j-st],X[j+st]-X[j],Y[j+st]-Y[j])<0.45&&j-cuts[cuts.length-1]>st) cuts.push(j); cuts.push(X.length-1);
    for(let e=0;e<cuts.length-1;e++){ let x=X.slice(cuts[e],cuts[e+1]+1), y=Y.slice(cuts[e],cuts[e+1]+1); const m=x.length; if(m<4) continue; for(let k=0;k<(l.far?5:l.sub?6:12);k++){ x=x.map((v,j)=>j&&j<m-1?(x[j-1]+2*v+x[j+1])/4:v); y=y.map((v,j)=>j&&j<m-1?(y[j-1]+2*v+y[j+1])/4:v); }
      const dx=x[m-1]-x[0], dy=y[m-1]-y[0], q=Math.hypot(dx,dy)||1, off=x.map((v,j)=>((v-x[0])*dy-(y[j]-y[0])*dx)/q); if(!l.far&&Math.max(...off.map(Math.abs))<Math.max((l.sub?0.012:0.03)*q,2*px)){ x=x.map((v,j)=>v-0.8*off[j]*dy/q); y=y.map((v,j)=>v+0.8*off[j]*dx/q); }
      const P=[]; let f=0; x.forEach((v,j)=>{ P.push(v,y[j]); f+=p.F[p.at(v,y[j])]/m; }); const len=MC.lenOf(P); if(len<(l.far?0.16*c.W:l.sub?Math.max(18*px,0.12*sr):0.12*c.W)||!l.far&&curl(P)<(l.sub?0.35:0.8)) continue;
      out.push({P,F:l.far?0.3:f,len,far:l.far,sub:l.sub,sil:l.sil,id:l.id,v:Math.min(len,1.2*sr)*(l.sub?(0.4+f)*(0.6+l.sil):1)}); } }
  out.sort((a,b)=>b.v-a.v); const S=single(apart(out.filter(s=>s.sub),Math.min(20*px,0.10*sr),c),Math.min(58*px,0.24*sr),Math.max(18*px,0.12*sr)).slice(0,Math.round(12*o.n)); S.push(...apart(out.filter(s=>!s.sub&&!s.far),20*px,c).slice(0,Math.round(2*o.n)),...apart(out.filter(s=>s.far),20*px,c).slice(0,Math.round(4*o.n)));
  return S.map(s=>{ const lift=s.P[s.P.length-1]<s.P[1]-Math.abs(s.P[s.P.length-2]-s.P[0])||s.P[s.P.length-2]<s.P[0]&&Math.abs(s.P[s.P.length-1]-s.P[1])<Math.abs(s.P[s.P.length-2]-s.P[0]), P=lift!==(r()<0.15)?flip(s.P):s.P, m=P.length/2, sd=r()*90, sw=lerp(0.18,0.45,r()), pr=Array.from({length:m},(_,j)=>{ const u=j/(m-1); return c01((u<sw?lerp(0.55,1,sm(0,sw,u)):lerp(1,0.10,((u-sw)/(1-sw))**1.35))*(0.72+0.56*p.noise(sd+j*0.11,4.4))); }); if(s.sub) press(p,T,P,pr,sd,s.len/px);
    const W=s.sub?Math.min(o.w*px*(0.70+0.55*s.sil),Math.max(s.len*0.085,2.6*px)):o.w*px*(s.far?0.55:0.7); return {P,w:W,wf:pr.map(v=>s.sub?1.25*v*Math.min(1,v*6):0.12+1.05*v),pr,c:o.c,al:s.sub?0.95:s.far==='horizon'?0.10:s.far?0.20:0.30,seed:sd,id:s.id,load:1,body:s.sub?0.55:0.9,F:s.F,key:0.3+0.6*(1-s.F)}; }); }
// the pressure of a line of the subject, changed in place: P = its points, pr = 0..1, len in px of 1080
function press(p,T,P,pr,sd,len){ const {w,h,n,M}=p, m=pr.length, R=Math.max(3,Math.round(h*0.012)), Q=pr.map((_,j)=>{ const i=p.at(P[j*2],P[j*2+1]), x=i%w, y=i/w|0; let a=0, na=0, b=0, nb=0; for(let v=-R;v<=R;v++) for(let u=-R;u<=R;u++){ const X=x+u, Y=y+v; if(X<0||Y<0||X>=w||Y>=h) continue; const e=Y*w+X; if(M[e]){ a+=T[e]; na++; } else { b+=T[e]; nb++; } }
    const s=na?a/na:0, d=na>R&&nb>R?Math.abs(s-b/nb):0, gap=len>150?sm(0.30,0.42,p.noise(sd*3+j*0.075,9.1)):1; return (1-0.95*sm(0.13,0.27,d))*lerp(0.45,1.15,sm(0.10,0.50,s))*gap; }); for(let j=0;j<m;j++){ let s=0, k=0; for(let e=Math.max(0,j-3);e<=Math.min(m-1,j+3);e++){ s+=Q[e]; k++; } pr[j]=c01(pr[j]*s/k); } }
// never two lines side by side: S sorted by what they say; the part of a line that runs along one already kept (closer than d, same way) is left out, its longest free part stays when it is longer than min
function single(S,d,min){ const K=[]; return S.filter(s=>{ const P=s.P, m=P.length/2, dir=j=>{ const a=Math.max(0,j-2)*2, b=Math.min(m-1,j+2)*2, x=P[b]-P[a], y=P[b+1]-P[a+1], l=Math.hypot(x,y)||1; return [x/l,y/l]; }, V=Array.from({length:m},(_,j)=>dir(j)); let a=0, b=-1, st=-1; for(let j=0;j<=m;j++){ const ok=j<m&&!K.some(([x,y,u,v])=>Math.hypot(P[j*2]-x,P[j*2+1]-y)<d&&Math.abs(V[j][0]*u+V[j][1]*v)>0.75); if(ok&&st<0) st=j; if(!ok&&st>=0){ if(j-1-st>b-a) [a,b]=[st,j-1]; st=-1; } }
    if(b-a<4) return false; const Q=P.slice(a*2,b*2+2), l=MC.lenOf(Q); if(l<min) return false; s.P=Q; s.len=l; for(let j=a;j<=b;j++) K.push([P[j*2],P[j*2+1],...V[j]]); return true; }); }
// lines kept apart: the longest first, one that mostly runs where others are is left out; away from the focus they stand wider apart and curls are dropped
function apart(S,d,c){ const w=Math.ceil(c.W/d)+1, M=new Uint8Array(w*(Math.ceil(c.H/d)+1)); return S.filter(s=>{ const I=new Set(); for(let j=0;j<s.P.length;j+=2) I.add(MC.clamp(s.P[j+1]/d|0,0,c.H/d|0)*w+MC.clamp(s.P[j]/d|0,0,w-1)); let k=0; for(const i of I) k+=M[i]; if(k>I.size*0.4||I.size<3||curl(s.P)<0.75-0.45*s.F) return false; const far=s.F<0.45; for(const i of I){ M[i]=1; if(far) for(const o of [-1,1,-w,w]) if(i+o>=0&&i+o<M.length) M[i+o]=1; } return true; }); }
// 1 for a straight line, near 0 for one that turns back on itself (leaves, tufts)
function curl(P){ let l=0; const n=P.length; for(let j=2;j<n;j+=2) l+=Math.hypot(P[j]-P[j-2],P[j+1]-P[j-1]); return Math.hypot(P[n-2]-P[0],P[n-1]-P[1])/Math.max(l,1e-3); }
const taper=n=>Array.from({length:n},(_,j)=>0.35+0.65*Math.sin(Math.PI*c01(0.12+0.8*j/Math.max(n-1,1))));

registerMedium('watercolor',{params:{...COMMON,support:'cold',palette:'box',split:0.35,sketch:0.7,wet:1,grain:1,pool:1,blooms:1,strength:1,sat:1.25,key:0.85,unfinished:0.3},
  draw(c){ paintWash(c,{air:0.42,face:[0.10,0.27,0.45],levels:[0.055,0.19,0.34,0.52,0.69],edge:1,gran:0.22,blooms:0.45,str:0.9,strokes:[[16,0.10,0.5],[7,0.085,0.8],[3.6,0.08,1]]}); }});
registerMedium('inkwash',{params:{...COMMON,support:'rice',ink:'#1b1d24',sketch:0,line:1,wet:1,grain:1,pool:0.6,blooms:1,strength:1,sat:0,split:0,key:0.9,contrast:1.1,looseness:0.7,unfinished:0.4},
  draw(c){ paintWash(c,{ink:1,air:0.5,face:[0.05,0.20,0.40],levels:[0.11,0.30,0.50,0.70],edge:0.45,gran:0.16,blooms:0.5,str:1.05,bleed:0.8,grad:0.8,contour:10,strokes:[[26,0.17,0.5],[12,0.16,0.8],[5,0.13,1]]}); }});
})();
