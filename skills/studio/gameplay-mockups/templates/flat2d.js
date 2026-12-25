'use strict';
//  2D scenes: real pixels at a whole scale (no blur, no half pixel), sprites, tiles that join by themselves, parallax, light (reference/build.md)
//  Loaded after build.js. A scene is one call: SCENES.x = () => flat2d(F => { F.view('forest'); F.tiles(rows); F.put(sprite(art), 40); });

const {flat2d,sprite,spriteOf,ramp2d}=(()=>{
const lim=(v,a,b)=>v<a?a:v>b?b:v, opts=(call,o,d)=>takeOpts('flat2d '+call,o,d), name=(call,what,k,L)=>takeName('flat2d '+call,what,k,L);
const rgb=c=>typeof c==='string'?hex(c):c, css=c=>typeof c==='string'?c:`rgb(${c.map(v=>Math.round(lim(v,0,1)*255)).join()})`, mix=(a,b,t)=>rgb(a).map((v,j)=>v+(rgb(b)[j]-v)*t);
const canvasOf=(w,h)=>{ const c=document.createElement('canvas'); c.width=Math.max(1,w); c.height=Math.max(1,h); return c; };
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5], bayer=(x,y)=>(BAYER[(y&3)*4+(x&3)]+0.5)/16, n1=(x,s=0)=>vnoise(x,s*7.31,s*1.7), n2=(x,y,s=0)=>vnoise(x,y,s*1.7+0.5), rnd2=(x,y,s=0)=>{ const v=hash3(x|0,y|0,s|0); return v-Math.floor(v); };
// n colours from dark to light around c: the darks turn to blue violet, the lights to warm yellow
function ramp2d(c,n=5){ const b=rgb(c); return Array.from({length:n},(_,i)=>{ const t=n>1?i/(n-1)*2-1:0; return t<0?mix(b.map(v=>v*(1+t*0.72)),[0.13,0.07,0.24],-t*0.42):mix(b.map(v=>v+(1-v)*t*0.34),[1,0.93,0.68],t*0.3); }); }

// ---------- sprites ----------
const LETTERS={k:'#1a1423',K:'#3a3147',w:'#f6f1e4',W:'#c9c6cf',g:'#7d7a8c',G:'#4f4d61',r:'#c9343c',R:'#7d1f33',o:'#e07a30',O:'#a34a20',y:'#f5cf4b',Y:'#c8902c',n:'#4f9d46',N:'#2a6143',b:'#3e78c4',B:'#274a86',c:'#6fd0d8',C:'#2f8c9c',p:'#8a4fae',P:'#52307a',m:'#e58aa6',s:'#f0bd92',S:'#c98662',t:'#8a5a34',T:'#573522'};
// rows of letters, '.' or space = empty; pal adds or changes letters {x: '#rrggbb'}; o.outline: colour of a line around it. Also sprite(w, h, g => { canvas 2D })
function sprite(art,pal={},o={}){ if(typeof art==='number'){ const c=canvasOf(art,pal); o(c.getContext('2d')); return c; }
  const L=(typeof art==='string'?art.split('\n'):art).filter((r,i,a)=>r.trim()||(i>0&&i<a.length-1)), P={...LETTERS,...pal}, w=Math.max(...L.map(r=>r.length)), c=canvasOf(w,L.length), g=c.getContext('2d'); o=opts('sprite',o,{outline:null});
  L.forEach((r,y)=>[...r].forEach((k,x)=>{ if(k==='.'||k===' ') return; if(!P[k]) throw new Error(`sprite: no colour for the letter '${k}' in row ${y} (give it: sprite(art, {${k}: '#rrggbb'}), or write one of: ${Object.keys(P).join('')} and . for empty)`); g.fillStyle=css(P[k]); g.fillRect(x,y,1,1); })); return lines(c,o.outline); }
// outline: a colour, 'auto', or a list from the inside to the outside (['auto', '#ffd9a8']: read on any background)
const lines=(c,o)=>(o?[].concat(o):[]).reduce((q,k)=>outlined(q,k),c);
// a line of one pixel around a sprite; col 'auto': the colour of the neighbour, darker
function outlined(c,col='auto'){ const w=c.width+2, h=c.height+2, r=canvasOf(w,h), g=r.getContext('2d'); g.drawImage(c,1,1); const I=g.getImageData(0,0,w,h), D=I.data, S=D.slice(), k=col==='auto'?null:rgb(col).map(v=>v*255);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const o=(y*w+x)*4; if(S[o+3]>127) continue; for(const [a,b] of [[0,-1],[-1,0],[1,0],[0,1]]){ const X=x+a, Y=y+b, q=(Y*w+X)*4; if(X<0||Y<0||X>=w||Y>=h||S[q+3]<128) continue; const v=k||[S[q]*0.28+12,S[q+1]*0.24+6,S[q+2]*0.3+18]; D[o]=v[0]; D[o+1]=v[1]; D[o+2]=v[2]; D[o+3]=255; break; } }
  g.putImageData(I,0,0); return r; }
// a 3D model as a pixel sprite, made once per model and options (a model that changes: write it in the call, S => {...}). q: a mesh, or S => { drawn with the builder }; h: height in pixels, view: [turn, height] in degrees, levels: tones per colour
const DONE=new WeakMap();
function spriteOf(q,o={}){ const key=JSON.stringify(o), had=DONE.get(q)||new Map(); if(!had.has(key)){ had.set(key,drawModel(q,o)); DONE.set(q,had); } return had.get(key); }
function drawModel(q,o){ o=opts('spriteOf',o,{h:32,view:[-24,12],levels:4,outline:'auto',light:[-0.55,0.75,0.5],m:null}); const Q=typeof q==='function'?meshOf(q):q.g.every(g=>g.m)?q:meshOf(S=>S.mesh(q,o.m||'#b8b2a6'));
  const M=xform([0,0,0],[0,o.view[0],0],1), V=xform([0,0,0],[o.view[1],0,0],1), T=Q.by(M4.mul(V,M)), B=T.bounds, k=(o.h-(o.outline?[].concat(o.outline).length*2:0))/B.size[1], w=Math.ceil(B.size[0]*k), h=Math.ceil(B.size[1]*k), Z=new Float32Array(w*h).fill(-1/0), H=new Float32Array(w*h), C=new Float32Array(w*h*3), {p,n,c,i}=T, sun=norm(o.light), half=norm(add(sun,[0,0,1]));
  for(const g of T.g){ const [e,,rough,metal]=(g.m&&g.m.raw)||[0,1,0.6,0]; for(let j=g.start;j<g.start+g.count;j+=3){ const I=[i[j]*3,i[j+1]*3,i[j+2]*3], X=I.map(a=>(p[a]-B.min[0])*k), Y=I.map(a=>(B.max[1]-p[a+1])*k), A=(X[1]-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(Y[1]-Y[0]); if(Math.abs(A)<1e-9) continue;
      const x0=Math.max(0,Math.floor(Math.min(...X)-0.5)), x1=Math.min(w-1,Math.ceil(Math.max(...X))), y0=Math.max(0,Math.floor(Math.min(...Y)-0.5)), y1=Math.min(h-1,Math.ceil(Math.max(...Y)));
      for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){ const u=x+0.5, v=y+0.5, b=((u-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(v-Y[0]))/A, d=((X[1]-X[0])*(v-Y[0])-(u-X[0])*(Y[1]-Y[0]))/A, a=1-b-d; if(a<-1e-6||b<-1e-6||d<-1e-6) continue; const f=[a,b,d], at=(L,q2)=>f[0]*L[I[0]+q2]+f[1]*L[I[1]+q2]+f[2]*L[I[2]+q2], z=at(p,2), s=y*w+x; if(z<=Z[s]) continue; Z[s]=z;
        let N=norm([at(n,0),at(n,1),at(n,2)]); if(N[2]<0) N=mul(N,-1); const dif=Math.max(dot(N,sun),0), sp=Math.pow(Math.max(dot(N,half),0),metal>0.5?14:40)*(1-rough); H[s]=e>0.2?0.72+0.2*N[2]:0.16+0.24*(N[1]*0.5+0.5)+0.62*dif+sp*0.9; for(let q2=0;q2<3;q2++) C[s*3+q2]=c?at(c,q2):0.7; } } }
  const r=canvasOf(w,h), g=r.getContext('2d'), I=g.createImageData(w,h), R=new Map(), N=o.levels+1; for(let s=0;s<w*h;s++) if(Z[s]>-1/0){ const b=[0,1,2].map(j=>Math.round(lim(C[s*3+j],0,1)*12)/12), key=b.join(); let L=R.get(key); if(!L) R.set(key,L=ramp2d(b,N)); const v=lim(Math.floor(H[s]*o.levels+(bayer(s%w,s/w|0)-0.5)*0.22),0,N-1), q2=L[v]; for(let j=0;j<3;j++) I.data[s*4+j]=lim(q2[j],0,1)*255; I.data[s*4+3]=255; }
  g.putImageData(I,0,0); return lines(r,o.outline); }

// ---------- hours: sky from top to horizon, haze of the far layers (air: the one of the green layers, a green in a pink haze turns grey), light on the near ones ----------
const TIMES={
  day:{sky:['#3a78c8','#6fb0e4','#b9e2ee'],haze:'#a9d3e4',tint:null,sun:{c:'#fff6cf',x:0.78,y:0.2,r:11}},
  dawn:{sky:['#4a5a9c','#c98aa6','#ffd9a0'],haze:'#e6b7a8',tint:['#ffd9b8',0.10],sun:{c:'#fff0c0',x:0.7,y:0.52,r:13},air:'#8f8fc4'},
  dusk:{sky:['#2a2258','#8b3f7c','#f08a55','#ffcf7a'],haze:'#c96a72',tint:['#5a2a6a',0.20],sun:{c:'#ffe9a8',x:0.68,y:0.56,r:16},air:'#5a3f94'},
  night:{sky:['#0b1030','#1b2a5a','#36538a'],haze:'#2f4a7c',tint:['#16225a',0.42],sun:{c:'#eef2ff',x:0.76,y:0.2,r:12,moon:true},stars:true},
};
// ---------- far layers: each one drawn column by column, s: options {depth 0 near .. 1 far, h: height of the top (0..1 of the view, from the ground), col, seed} ----------
// colour of a far thing at a row: the sky behind it (the darkest of its dither) with a little of its own colour, k of the light of that sky: under 1 it is never lighter than the sky, at any hour
const light2d=c=>c[0]*0.2126+c[1]*0.7152+c[2]*0.0722;
const under=(F,y,col,k)=>{ const S=F.hour.sky.map(rgb), i=lim(Math.floor(y/(F.h*0.78)*14-0.45)/14,0,1)*(S.length-1), a=Math.min(i|0,S.length-2), b=mix(S[a],S[a+1],i-a), q=mix(b,col,0.3), m=light2d(b)*k/light2d(q); return q.map(v=>v*m); };
const BACK={
  sky(F){ const {g,w,h}=F, S=F.hour.sky.map(rgb), n=14; for(let y=0;y<h;y++) for(let x=0;x<4;x++){ const t=lim(y/(h*0.78),0,1)*n, i=lim(Math.floor(t+(bayer(x,y)-0.5)*0.9)/n,0,1)*(S.length-1), a=Math.min(i|0,S.length-2); g.fillStyle=css(mix(S[a],S[a+1],i-a)); if(x<w) g.fillRect(x,y,1,1); } for(let x=4;x<w;x*=2) g.drawImage(g.canvas,0,0,x,h,x,0,x,h); },
  stars(F){ const {w,h}=F; for(let i=0;i<w*h/520;i++){ const x=rnd2(i,3)*w|0, y=(rnd2(i,5)**1.4)*h*0.62|0, b=rnd2(i,9); F.px(x,y,1,1,mix(F.hour.sky[0],'#ffffff',0.35+b*0.6)); if(b>0.94){ F.px(x-1,y,3,1,'#cfdcff'); F.px(x,y-1,1,3,'#cfdcff'); } } },
  sun(F){ const s=F.hour.sun, X=s.x*F.w|0, Y=s.y*F.h|0, r=s.r; F.glow(X,Y,r*4.6,s.c,0.34); for(let y=-r;y<=r;y++) for(let x=-r;x<=r;x++) if(x*x+y*y<=r*r+r*0.6){ const m=s.moon&&[[-4,-3,3],[3,2,4],[-2,6,2],[5,-5,2]].some(([a,b,q])=>(x-a)**2+(y-b)**2<=q*q); F.px(X+x,Y+y,1,1,m?mix(s.c,F.hour.sky[1],0.22):s.c); } },
  clouds(F,s){ const {w,h}=F, x0=F.at(s.depth), c=ramp2d(mix('#ffffff',F.hour.haze,s.depth*0.55),5), base=h*(1-s.h); const go=rnd2(s.seed,11,5)*400; for(let k=0;k<7;k++){ const L=44+rnd2(k,s.seed)**1.5*120, cx=((k*97+go+rnd2(k,s.seed,2)*80-x0)%(w+240)+w+240)%(w+240)-120, y0=base-rnd2(k,s.seed,4)*Math.min(h*0.34,base-h*0.13)|0; for(let x=-L/2|0;x<L/2;x++){ const u=1-Math.abs(x)/(L/2), H=(Math.sqrt(u)*L*0.16*(0.45+n1((x+k*50)/9,s.seed)*0.95))|0, X=(cx+x)|0; for(let y=0;y<H;y++) F.px(X,y0-y,1,1,c[lim(Math.floor(1+(y/Math.max(H,5))*3.2+(bayer(X,y0-y)-0.5)*0.9),1,4)]); } } },
  mountains(F,s){ const r=ramp2d(s.col,5), c=[r[1],mix(r[1],r[2],0.55),r[2],mix(r[2],r[3],0.7)]; F.ridge(s,x=>{ let a=0, k=1, q=0; for(let o=0;o<4;o++){ a+=(1-Math.abs(n1(x/70*(1<<o),s.seed+o)*2-1))*k; q+=k; k*=0.46; } return a/q; },(x,y,d,top)=>{ const v=n1((x-d*0.72)/11,s.seed+9)-n1((x+d*0.72)/13,s.seed+5)+0.1, snow=s.snow&&d<(top-0.42)*46*(0.6+n1(x/5,3)); const i=v>0.02?3:v>-0.22?2:1; return snow?mix(i>2?'#ffffff':'#b9c6e4',F.hour.haze,s.depth*0.45):c[i]; }); },
  hills(F,s){ const c=ramp2d(s.col,5); F.ridge(s,x=>0.45+0.55*fbm(x/95,s.seed*3.1,0.5,2),(x,y,d)=>c[d<1?4:d<3+n1(x/4,s.seed)*3?3:lim(2-(n2(x/6,y/3,s.seed)>0.66?1:0)-(d>26+n1(x/9,s.seed+6)*12?1:0),0,4)]); },
  dunes(F,s){ const c=ramp2d(s.col,9); F.ridge(s,x=>0.4+0.6*Math.pow(1-Math.abs(((x/140+n1(x/90,s.seed)*0.7)%1+1)%1*2-1),1.35),(x,y,d)=>c[lim(4+(Math.sin(y*1.5+n1(x/16,s.seed)*22)>0.8?1:0)+(d<2?2:0)-(n1((x+d*1.6)/60,s.seed+2)>0.55?1:0),0,8)]); },
  // conifers standing in rows
  pines(F,s){ const c=ramp2d(s.col,5), x0=F.at(s.depth), y0=F.h*(1-s.h*0.45)|0, H=F.h*s.h*0.8, step=Math.max(5,H*0.21); for(let i=Math.floor((x0-H)/step);i<(x0+F.w+H)/step;i++){ const X=(i*step+rnd2(i,s.seed)*step*0.9-x0)|0, T=(H*(0.5+rnd2(i,s.seed,7)*0.5))|0, G=y0+(n1((X+x0)/40,s.seed)*8|0); for(let y=0;y<T;y++){ const t=y/T, tier=(t*7)%1, W=Math.max(0,(t*0.72+0.28*tier*t+0.05)*T*0.23)|0; for(let x=-W;x<=W;x++) if(Math.abs(x)<W||rnd2(X+x,y,s.seed)>0.4) F.px(X+x,G-T+y,1,1,c[tier>0.86&&x>-W*0.6?1:x<-W*0.25&&tier<0.5?3:x>W*0.4?1:2]); } F.px(X-(T>40?1:0),G-1,T>40?3:1,5,c[0]); } F.px(0,y0+4,F.w,F.h-y0,c[1]); for(let x=0;x<F.w;x++) F.px(x,y0+4-(n1((x+x0)/6,s.seed+4)*6|0),1,8,c[1]); },
  // big trunks going out of the view, leaves at the top
  trunks(F,s){ const c=ramp2d(s.col,5), l=ramp2d(s.leaf||F.near('#3a7d3c',s.depth*0.5),5), x0=F.at(s.depth), step=78; for(let i=Math.floor(x0/step)-1;i<(x0+F.w)/step+1;i++){ const X=(i*step+rnd2(i,s.seed)*46-x0)|0, W=7+rnd2(i,s.seed,3)*8|0; for(let y=0;y<F.h;y++){ const f=Math.max(0,y-F.h*0.6)**2/F.h*0.1, a=X-W/2-f+(n1(y/23,i+s.seed)*3)|0, b=X+W/2+f+(n1(y/23,i+s.seed)*3)|0; for(let x=a;x<=b;x++){ const u=(x-a)/(b-a), v=n2(x/1.7,y/9,i)*0.9; F.px(x,y,1,1,c[u<0.09||u>0.9?0:lim(Math.floor(3.3-u*2.2-(v>0.6?1:0)),0,4)]); } } }
    for(let x=0;x<F.w;x++){ const H=(F.h*0.13+n1((x+x0)/19,s.seed)*F.h*0.15+n1((x+x0)/4,s.seed+3)*7)|0; for(let y=0;y<H;y++){ const X=x+x0, v=n2(X/6+n2(X/3,y/3,s.seed)*0.9,y/4.5,s.seed)+(n2(X/1.6,y/1.6,s.seed+2)-0.5)*0.45; F.px(x,y,1,1,l[H-y<2?0:v>0.66?3:v>0.44?2:v>0.26?1:0]); } } },
  // blocks in a row, a far one (depth over 0.9) small and faint; roofs: flat with a mast, two steps, slope, water tank
  city(F,s){ const x0=F.at(s.depth), far=s.depth>0.9, c=far?[0.6,0.68,0.8,0.93]:ramp2d(s.col,5), st=far?17:26, lit=mix('#ffdf8a',far?s.col:F.hour.haze,far?0.5:s.depth*0.35), put=far?(x,y,w,h,k)=>{ for(let v=y;v<y+h;v++) F.px(x,v,w,1,typeof k==='number'?under(F,v,s.col,k):k); }:(x,y,w,h,k)=>F.px(x,y,w,h,k); let i=Math.floor(x0/st)-1; for(;i*st<x0+F.w+st;i++){ const X=(i*st-x0)|0, W=far?11+rnd2(i,s.seed)*11|0:20+rnd2(i,s.seed)*14|0, H=F.h*s.h*(0.45+rnd2(i,s.seed,5)*0.55)|0, y0=F.h-H, e=far?1:2, box=(x,y,w,h)=>{ put(x,y,w,h,c[2]); put(x,y,e,h,c[3]); put(x+w-e-1,y,e+1,h,c[1]); put(x,y,w,1,c[3]); };
    const roof=rnd2(i,s.seed,12), m=W>>1; box(X,y0,W,H);
    if(roof<0.24){ const a=W*0.17|0, h1=far?4:6; box(X+a,y0-h1,W-a*2,h1); box(X+a*2,y0-h1*2+1,W-a*4,h1); put(X+m,y0-h1*3,1,h1+1,c[2]); }
    else if(roof<0.44){ const up=rnd2(i,s.seed,13)>0.5; for(let x=0;x<W;x++){ const q=(up?x:W-1-x)*0.5|0; put(X+x,y0-q,1,q+1,c[x>=W-e-1?1:x<e?3:2]); put(X+x,y0-q,1,1,c[3]); } }
    else if(roof<0.62&&!far){ const x=X+4+rnd2(i,s.seed,14)*(W-18)|0; put(x+1,y0-4,1,4,c[1]); put(x+7,y0-4,1,4,c[1]); put(x,y0-11,9,7,c[2]); put(x,y0-11,2,7,c[3]); put(x+7,y0-11,2,7,c[1]); put(x,y0-8,9,1,c[1]); put(x+1,y0-12,7,1,c[3]); put(x+3,y0-13,3,1,c[3]); }
    else if(rnd2(i,s.seed,8)>0.5) put(X+m,y0-8,1,8,c[2]);
    const dx=far?3:5, dy=far?5:6; for(let y=y0+(far?4:5);y<F.h-4;y+=dy) for(let x=X+(far?3:4);x<X+W-(far?3:5);x+=dx) put(x,y,far?1:2,far?2:3,rnd2(x+x0,y,s.seed+i)>(F.hour.stars||F.time==='dusk'?0.52:0.9)?lit:c[1]); } },
  sea(F,s){ const y0=F.h*(1-s.h)|0, c=ramp2d(s.col,5), sun=F.hour.sun; for(let y=y0;y<F.h;y++){ const t=(y-y0)/(F.h-y0+1); F.px(0,y,F.w,1,mix(c[3],c[1],Math.floor(t*6)/6)); for(let i=0;i<F.w/18;i++){ const X=rnd2(i,y,s.seed)*F.w|0, L=2+t*14*rnd2(i,y,3)|0; F.px(X,y,L,1,rnd2(i,y,8)>0.5?c[4]:c[2]); } const W=(sun.r*(0.5+t*1.6)*rnd2(1,y>>1,6))|0; if((y&1)===0) F.px((sun.x*F.w|0)-W+(rnd2(2,y)*6|0)-3,y,W*2,1,mix(sun.c,c[3],0.25)); } },
  // dark leaves and grass close to the eye, at the edges of the view: after the tiles
  leaves(F,s){ const {w,h}=F, x0=F.at(s.depth), c=ramp2d(s.col,5); for(let i=0;i<w*0.9;i++){ const x=((rnd2(i,3,s.seed)*w-x0)%(w+48)+w+48)%(w+48)-24, e=Math.min(Math.abs(x/w*2-1),1), top=i%3===0&&e>0.45, H=(top?0.16*lim((e-0.45)*8,0.1,1):0.1+0.12*e**3)*h*(0.5+rnd2(i,4,s.seed)*0.7)*(s.h*2), lean=(rnd2(i,5,s.seed)-0.5)*(top?0.7:0.8), W=top?6:2.6; for(let j=0;j<H;j++){ const t=j/H, X=(x+lean*j+(t*t*H*0.35*(lean<0?-1:1)))|0, q=Math.max(1,Math.round(W*Math.sin(Math.PI*Math.min(1,t*0.85+0.15)))); F.px(X,top?j*0.8:h-j,q,1,c[t>0.75?1:0]); } } },
  haze(F,s){ const {w,h}=F, y0=h*(1-s.h), c=css(F.hour.haze); for(let y=Math.max(y0,0)|0;y<h;y++) for(let x=0;x<w;x++){ F.g.globalAlpha=Math.floor((y-y0)/(h-y0)*9+bayer(x,y))/9*0.62*s.a; F.px(x,y,1,1,c); } F.g.globalAlpha=1; },
};
const DEFS={clouds:{depth:0.92,h:0.55,col:'#ffffff'},mountains:{depth:0.85,h:0.62,col:'#6a7396',snow:true,fade:38},hills:{depth:0.6,h:0.42,col:'#5d8a4c'},dunes:{depth:0.6,h:0.42,col:'#dca75c'},pines:{depth:0.5,h:0.5,col:'#2f6a55'},trunks:{depth:0.25,h:1,col:'#5a4638'},city:{depth:0.7,h:0.6,col:'#4a5578'},sea:{depth:0.35,h:0.34,col:'#2f7fc0'},haze:{depth:0,h:0.45},leaves:{depth:-0.4,h:0.5,col:'#1c2a30'},sky:{},stars:{},sun:{}};
const VIEWS={
  forest:[['mountains',{h:0.7}],['pines',{depth:0.8,h:0.5}],['haze',{h:0.55,a:0.7}],['pines',{depth:0.55,h:0.42,seed:5}],['trunks',{depth:0.3}]],
  mountains:[['clouds',{}],['mountains',{h:0.78}],['mountains',{depth:0.7,h:0.5,snow:false,seed:6,col:'#5f7387'}],['pines',{depth:0.55,h:0.4}]],
  plains:[['clouds',{}],['mountains',{h:0.5}],['hills',{depth:0.7,h:0.42}],['hills',{depth:0.45,h:0.3,seed:4,col:'#6fa04a'}]],
  desert:[['clouds',{h:0.66}],['mountains',{h:0.46,snow:false,col:'#b0704e'}],['dunes',{depth:0.7,h:0.38}],['dunes',{depth:0.4,h:0.26,seed:5,col:'#e6b565'}]],
  city:[['clouds',{}],['city',{depth:0.96,h:0.8,seed:9,col:'#5a6a94'}],['city',{depth:0.86,h:0.72}],['haze',{h:0.6,a:0.6}],['city',{depth:0.62,h:0.5,seed:4,col:'#3b4468'}]],
  sea:[['clouds',{h:0.62}],['mountains',{h:0.44,depth:0.9}],['sea',{}]],
};

// ---------- tiles ----------
// body(x, y, seed) -> tone 0..4 at a pixel of the world; cap: colour and depth of what grows on top; soft: no dark line under it
const wall=(bw,bh,off,rough)=>(x,y,s)=>{ const r=Math.floor(y/bh), X=x+(r&1)*off+(rough?rnd2(r,7,s)*5|0:0), a=((X%bw)+bw)%bw, b=((y%bh)+bh)%bh, id=rnd2(Math.floor(X/bw),r,s); if(a===0||b===0) return 0; if(rough&&((a===1&&b===1)||(a===bw-1&&b===bh-1))) return 1; return a===1||b===1?3:a===bw-1||b===bh-1?1:id>0.8?1.4+(id>0.92?1:0):2; };
const MATS={
  grass:{col:'#8b5a3c',cap:'#5fae3e',capH:5,body:(x,y,s)=>{ const v=n2(x/3.6,y/2.4,s); return v>0.72?1:v>0.6?1.5:v<0.24?2.5:2; }},
  dirt:{col:'#8b5a3c',body:(x,y,s)=>{ const v=n2(x/3.6,y/2.4,s); return v>0.72?1:v>0.6?1.5:v<0.24?2.5:2; }},
  sand:{col:'#dfb76a',cap:'#f0d48c',capH:3,soft:true,body:(x,y,s)=>Math.sin(y*0.9+n1(x/11,s)*8)>0.86?1.5:rnd2(x,y,s)>0.96?2.5:2},
  snow:{col:'#6d7793',cap:'#eef6ff',capH:6,body:wall(13,8,6,true)},
  stone:{col:'#8d8a96',body:wall(13,8,6,true)},
  brick:{col:'#a8523f',body:wall(8,4,4,false)},
  wood:{col:'#9a6a3c',body:(x,y,s)=>{ const b=((y%5)+5)%5, r=Math.floor(y/5); return b===0?0:((x+r*11)%24+24)%24===0?0:b===1?3:n2(x/7,y*1.7,s)>0.66?1.5:2; }},
  metal:{col:'#6f7f92',body:(x,y)=>{ const a=((x%16)+16)%16, b=((y%16)+16)%16; return a===0||b===0?0:a===1||b===1?3:a===15||b===15?1:(a===3||a===13)&&(b===3||b===13)?4:2; }},
  crystal:{col:'#5a7fd0',cap:'#a8e8f8',capH:2,body:(x,y,s)=>lim(Math.floor(n2((x+y)/6,(x-y)/9,s)*5),0,4)},
};
// back walls: a material in the dark, behind a pit, a cave or a room; nobody stands on it
const WALLS={dug:'dirt',vault:'stone',cellar:'brick'};
// letters of a map: a material (joined to its neighbours), a back wall, or a thing drawn alone
const LEGEND={'#':'grass',D:'dirt',A:'sand',I:'snow',S:'stone',B:'brick',W:'wood',M:'metal',X:'crystal','=':'plank','~':'water',L:'lava','^':'spikes',H:'ladder',C:'crate',o:'coin','*':'flowers',T:'torch',d:'dug',s:'vault',b:'cellar'};
const THINGS={
  plank(F,x,y,t,q){ const c=ramp2d('#a8743f',5); F.px(x,y,t,4,c[2]); F.px(x,y,t,1,c[4]); F.px(x,y+4,t,1,c[0]); F.px(x+(q.x&1?5:10),y,1,4,c[1]); F.px(x+3,y+2,4,1,c[1]); if(!q.l) F.px(x,y,1,5,c[0]); if(!q.r) F.px(x+t-1,y,1,5,c[0]); if((q.x&3)===0){ F.px(x+2,y+5,2,t-5,c[0]); F.px(x+2,y+5,1,t-5,c[1]); } },
  water(F,x,y,t,q){ F.pool(x,y,t,q,'#3f8fc4','#d8f6ff',0.72); }, lava(F,x,y,t,q){ F.pool(x,y,t,q,'#e0561c','#ffe27a',1); if(!q.t) F.light(x+t/2,y+2,t*2.6,'#ff8a3a',0.28); },
  spikes(F,x,y,t){ const c=ramp2d('#aab4c4',5), n=t/8|0; for(let i=0;i<n;i++) for(let j=0;j<10;j++){ const W=j*0.4|0, X=x+i*8+3; F.px(X-W,y+t-10+j,W*2+2,1,c[2]); F.px(X-W,y+t-10+j,1,1,c[4]); F.px(X+W+1,y+t-10+j,1,1,c[0]); } },
  ladder(F,x,y,t){ const c=ramp2d('#a8743f',5); for(let j=2;j<t;j+=5){ F.px(x+2,y+j,t-4,2,c[3]); F.px(x+2,y+j+1,t-4,1,c[1]); } for(const a of [2,t-4]){ F.px(x+a,y,2,t,c[2]); F.px(x+a+1,y,1,t,c[0]); } },
  crate(F,x,y,t){ const c=ramp2d('#b57f45',5); F.px(x,y,t,t,c[0]); F.px(x+1,y+1,t-2,t-2,c[3]); F.px(x+3,y+3,t-6,t-6,c[1]); for(let i=3;i<t-3;i++) F.px(x+i,y+i,2,1,c[3]); F.px(x+1,y+1,t-2,1,c[4]); for(const [a,b] of [[1,1],[t-3,1],[1,t-3],[t-3,t-3]]) F.px(x+a,y+b,2,2,c[1]); },
  coin(F,x,y,t){ const X=x+t/2|0, Y=y+t/2|0, c=ramp2d('#f0b830',5), R=[2,3,4,4,4,4,4,4,3,2]; R.forEach((r,j)=>{ F.px(X-r-1,Y-6+j,r*2+2,1,c[0]); }); R.slice(1,-1).forEach((r,j)=>{ F.px(X-r,Y-5+j,r*2,1,c[3]); F.px(X+r-1,Y-5+j,1,1,c[1]); }); F.px(X-1,Y-3,2,5,c[1]); F.px(X-3,Y-4,1,3,'#fffbe0'); F.glow(X,Y-1,11,'#ffd95a',0.16); },
  flowers(F,x,y,t){ for(let i=0;i<t;i+=3){ const r=rnd2(x+i,y,2), H=3+r*6|0; F.px(x+i,y+t-H,1,H,r>0.5?'#3f8a35':'#62b045'); if(r>0.45){ const c=['#f6f1e4','#f5cf4b','#e58aa6','#a98af0'][(r*97|0)%4]; F.px(x+i-1,y+t-H-1,3,1,c); F.px(x+i,y+t-H-2,1,3,c); F.px(x+i,y+t-H-1,1,1,'#c8902c'); } } },
  torch(F,x,y,t){ const X=x+t/2|0; F.px(X-1,y+7,3,t-7,'#573522'); F.px(X-1,y+7,1,t-7,'#8a5a34'); F.px(X-2,y+6,5,2,'#4f4d61'); [[0,3,'#e0561c'],[1,3,'#f08a30'],[2,2,'#ffd05a'],[3,1,'#fff3c0']].forEach(([j,w,c])=>{ F.px(X-w+(w>1?1:0),y+5-j*2,Math.max(1,w*2-1),2,c); }); F.light(X,y+2,46,'#ffb050',0.42); },
};

// ---------- the view ----------
class Flat{
  constructor(w,h,o){ this.w=w; this.h=h; this.o=o; this.c=canvasOf(w,h); this.g=this.c.getContext('2d',{willReadFrequently:true}); this.g.imageSmoothingEnabled=false; this.time=o.time; this.hour=name('flat2d','time',o.time,TIMES); this.cam={x:o.cam,y:0}; this.ground=h; this.lamps=[]; this.maps=[]; }
  // one rectangle of real pixels
  px(x,y,w,h,c){ this.g.fillStyle=css(c); this.g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h)); return this; }
  // x of the view in a layer: the far ones move less
  at(depth){ return Math.round(this.cam.x*(1-depth)); }
  // camera on a place of the world, kept inside [left, right] of the map when the view is narrower: one scene for every format. Before view()
  follow(x,span=null){ let c=x-this.w/2; if(span) c=span[1]-span[0]<=this.w?(span[0]+span[1]-this.w)/2:lim(c,span[0],span[1]-this.w); this.cam.x=Math.round(c); return this; }
  // x of the view of a place of the world (tiles are in world pixels, put / draw / light / text in pixels of the view)
  x(x){ return x-this.cam.x; }
  // colour of a layer: the farther, the closer to the haze; then the hour
  near(c,depth=0){ const T=this.hour.tint, q=rgb(c), k=mix(q,this.hour.air&&q[1]>q[0]&&q[1]>q[2]?this.hour.air:this.hour.haze,Math.max(depth,0)*0.78); return T?mix(k,mix(k.map((v,j)=>v*rgb(T[0])[j]*1.5),T[0],0.25),T[1]):k; }
  ridge(s,f,col){ const x0=this.at(s.depth), H=this.h*s.h; for(let x=0;x<this.w;x++){ const t=f(x+x0), y0=Math.round(this.h-H*(0.3+0.7*t)); for(let y=y0;y<this.h;y++) this.px(x,y,1,1,col(x+x0,y,y-y0,t)); } }
  // one far layer; back('mountains', {depth, h, col, seed})
  back(kind,o={}){ const f=name('back','layer',kind,BACK), s=opts(`back '${kind}'`,o,{depth:0.5,h:0.5,col:'#6a7396',seed:1,snow:false,leaf:null,fade:40,a:1,...DEFS[kind]}); s.seed+=this.o.seed; s.col=this.near(s.col,s.depth); f(this,s); return this; }
  // a whole background: forest mountains plains desert city sea
  view(kind){ const L=name('view','background',kind,VIEWS); this.back('sky'); if(this.hour.stars) this.back('stars'); this.back('sun'); const own=Object.keys(VIEWS).indexOf(kind)*17+Object.keys(TIMES).indexOf(this.o.time)*5+3; for(const [k,o] of L) this.back(k,k==='clouds'?{seed:own,...o}:{...o}); return this; }
  // a map in letters (LEGEND), standing on the bottom of the view; its first column at x (world pixels). legend: {letter: material or thing}
  tiles(rows,o={}){ rows=(typeof rows==='string'?rows.split('\n'):rows).filter((r,i,a)=>r.trim()||(i>0&&i<a.length-1)); o=opts('tiles',o,{size:16,x:0,y:null,legend:{},seed:1}); const t=o.size, Lg={...LEGEND,...o.legend}, X0=o.x-this.cam.x|0, Y0=o.y===null?this.h-rows.length*t:o.y, kind=(x,y)=>{ const r=rows[y<0?0:y>=rows.length?rows.length-1:y], k=y<0?'.':r&&r[lim(x,0,r.length-1)]; return k===undefined||k==='.'||k===' '?null:Lg[k]; };
    rows.forEach((r,y)=>[...r].forEach((k,x)=>{ if(k!=='.'&&k!==' '&&!MATS[Lg[k]]&&!THINGS[Lg[k]]&&!WALLS[Lg[k]]) throw new Error(`tiles: no letter '${k}' in row ${y} (write one of: ${Object.keys(Lg).map(q=>q+' '+Lg[q]).join(', ')}; . = empty; or legend: {'${k}': one of ${[...Object.keys(MATS),...Object.keys(WALLS),...Object.keys(THINGS)].join(' ')}})`); }));
    const M={rows,t,X0,Y0,solid:(x,y)=>{ const k=kind(x,y); return !!MATS[k]||k==='crate'||k==='plank'; }}; this.maps.push(M); const full=(x,y)=>!!MATS[kind(x,y)], later=[];
    // a thing beside or under a back wall has it behind too, a plank also from below, a liquid down to its bottom
    const cell=(x,y)=>y<0||y>=rows.length||x<0||x>=rows[y].length?null:kind(x,y), B=new Map(), behind=(x,y)=>{ const id=x+','+y; if(B.has(id)) return B.get(id); B.set(id,null); const k=cell(x,y); let v=null; if(WALLS[k]) v=k; else if(THINGS[k]){ const wet=k==='water'||k==='lava'; for(const [a,b] of [[0,-1],[-1,0],[1,0],...(k==='plank'?[[0,1]]:[])]){ const q=cell(x+a,y+b); if(WALLS[q]) v=v||q; else if(q===k&&(wet||k==='plank')) v=v||behind(x+a,y+b); } } B.set(id,v); return v; };
    rows.forEach((r,y)=>[...r].forEach((_,x)=>{ const px=X0+x*t, py=Y0+y*t, v=px>-t&&px<this.w&&py<this.h?behind(x,y):null; if(v) this.wall(MATS[WALLS[v]],x,y,px,py,t,full,(a,b)=>!!behind(a,b),o.seed); }));
    rows.forEach((r,y)=>[...r].forEach((_,x)=>{ const k=kind(x,y), px=X0+x*t, py=Y0+y*t; if(!k||WALLS[k]||px<=-t||px>=this.w||py>=this.h) return; if(THINGS[k]){ later.push([k,px,py,{x,y,l:kind(x-1,y)===k,r:kind(x+1,y)===k,t:kind(x,y-1)===k}]); return; } this.tile(MATS[k],x,y,px,py,t,full,o.seed); }));
    for(const [k,x,y,q] of later) THINGS[k](this,x,y,t,q); return this; }
  // back wall: the same material, dark and flat, in the shadow of the solid tiles around it, darker with the depth
  wall(m,tx,ty,px,py,t,full,back,seed){ const c=ramp2d(mix(this.near(m.col),'#120b22',0.6),9); let up=0; while(up<4&&back(tx,ty-up-1)) up++; const L=full(tx-1,ty), R=full(tx+1,ty), U=full(tx,ty-1);
    for(let y=0;y<t;y++) for(let x=0;x<t;x++){ const wx=tx*t+x, wy=ty*t+y, e=Math.min(L?x:99,R?t-1-x:99,U?y:99), v=3.6+(m.body(wx,wy,seed+7)-2)*0.8-(up+y/t)*0.42-(e<6?(6-e)*0.3:0)+(bayer(wx,wy)-0.5)*0.7; this.px(px+x,py+y,1,1,c[lim(Math.round(v),0,8)]); } }
  tile(m,tx,ty,px,py,t,full,seed){ const col=ramp2d(this.near(m.col),9), cap=m.cap&&ramp2d(this.near(m.cap),5), U=!full(tx,ty-1), D=!full(tx,ty+1), L=!full(tx-1,ty), R=!full(tx+1,ty), cor=[!U&&!L&&!full(tx-1,ty-1),!U&&!R&&!full(tx+1,ty-1)]; const open=[]; for(let a=-2;a<=2;a++) for(let b=-2;b<=2;b++) if((a||b)&&!full(tx+a,ty+b)) open.push([a*t,b*t]);
    for(let y=0;y<t;y++) for(let x=0;x<t;x++){ const wx=tx*t+x, wy=ty*t+y, dl=L?x:99, dr=R?t-1-x:99, dt=U?y:99, db=D?t-1-y:99; if((dt+dl<2)||(dt+dr<2)||(db+dl<2)||(db+dr<2)) continue; const e=Math.min(dl,dr,db,dt);
      let i=m.body(wx,wy,seed); if(i>0){ let far=t*2; for(const [a,b] of open) far=Math.min(far,Math.hypot(Math.max(a-x,x-a-t+1,0),Math.max(b-y,y-b-t+1,0))); const v=far/t+(n2(wx/9,wy/9,seed+3)-0.5)*0.6+(bayer(wx,wy)-0.5)*0.25; i-=v>1.75?1:v>1.2?0.5:0; } if(e===0) i=0; else if(dl===1||(!cap&&dt===1)) i=Math.max(i,1)+1; else if(dr===1||db===1) i-=1; if((cor[0]&&x<2&&y<2)||(cor[1]&&x>t-3&&y<2)) i=0;
      let c=col[lim(Math.round(i*2),0,8)]; if(cap&&U){ const H=m.capH+Math.round((n1(wx/2.3,seed+4)-0.4)*5); c=y===0?cap[4]:y<H-2?cap[n1(wx/2.6,y/2+9)>0.62?3:2]:m.soft?(y<H?cap[2]:y<H+1?col[3]:c):y<H?cap[1]:y<H+2?col[0]:c; if(e===0&&y>0&&(dl===0||dr===0)&&y<H) c=cap[0]; } this.px(px+x,py+y,1,1,c); }
    if(cap&&U&&m.capH===5) for(let x=1;x<t-1;x++){ const r=rnd2(tx*t+x,ty,seed); if(r>0.55) this.px(px+x,py-(r>0.85?3:r>0.7?2:1),1,r>0.85?3:2,cap[r>0.78?3:2]); } }
  // liquid with a bright moving line; what stands above is seen in it
  pool(x,y,t,q,c,top,a){ const g=this.g, C=ramp2d(this.near(c),5); g.globalAlpha=a; this.px(x,q.t?y:y+4,t,q.t?t:t-4,q.t?C[1]:C[2]); g.globalAlpha=1; for(let i=0;i<3;i++){ const r=rnd2(q.x,q.y*3+i,4); this.px(x+r*(t-6),(q.t?y+1:y+7)+i*4,3+r*4,1,C[3]); } if(!q.t) for(let i=0;i<t;i++){ const u=Math.round(Math.sin((q.x*t+i)/4.2)*1.1); this.px(x+i,y+3+u,1,1,top); this.px(x+i,y+4+u,1,1,C[4]); } }
  // y of the first solid tile from the top at a column of the view (x: pixels), the bottom without one
  floor(x,from=0){ let r=this.h; for(const m of this.maps){ const c=Math.floor((x-m.X0)/m.t); if(c<0||c>=Math.max(...m.rows.map(q=>q.length))) continue; for(let y=0;y<m.rows.length;y++) if(m.Y0+y*m.t>=from&&m.solid(c,y)){ r=Math.min(r,m.Y0+y*m.t); break; } } return r; }
  // sprite standing on the ground at x (its middle, pixels of the view); from: ignores the platforms above that y
  put(s,x,o={}){ const {from=0,...q}=o; return this.draw(s,x,this.floor(x,from)+(o.y||0),{...q,y:undefined}); }
  // sprite with its feet (anchor foot | mid | top) at x, y; k: whole scale, flip, alpha, flash (white, 0..1), shadow under the feet
  draw(s,x,y,o={}){ if(!s||!s.width) throw new Error('flat2d draw: no sprite (write sprite(rows), spriteOf(model) or a canvas)'); o=opts('draw',o,{k:1,flip:false,alpha:1,anchor:'foot',flash:0,shadow:false,y:0}); if(o.k!==Math.round(o.k)||o.k<1){ if(typeof lint==='function') lint('sprite-scale',`k ${o.k} mixes pixel sizes`,`flat2d draw {k: ${Math.max(1,Math.round(o.k))}}`); o.k=Math.max(1,Math.round(o.k)); }
    const g=this.g, w=s.width*o.k, h=s.height*o.k, X=Math.round(x-w/2), Y=Math.round(y-(name('draw','anchor',o.anchor,{foot:1,mid:0.5,top:0}))*h); if((X>=this.w||X+w<=0||Y>=this.h||Y+h<=0)&&typeof lint==='function') lint('sprite-out',`sprite ${s.width}x${s.height} at ${Math.round(x)}, ${Math.round(y)} is out of the ${this.w}x${this.h} view`,`flat2d put(sprite, x) with x in 0..${this.w}`);
    if(o.shadow){ g.globalAlpha=0.35; this.px(X+w*0.12,Y+h,w*0.76,1,'#0c0818'); this.px(X+w*0.24,Y+h+1,w*0.52,1,'#0c0818'); } g.save(); g.globalAlpha=o.alpha; g.translate(o.flip?X+w:X,Y); g.scale(o.flip?-1:1,1); g.drawImage(s,0,0,w,h); g.restore();
    if(o.flash){ const m=canvasOf(s.width,s.height), q=m.getContext('2d'); q.drawImage(s,0,0); q.globalCompositeOperation='source-in'; q.fillStyle='#fff'; q.fillRect(0,0,m.width,m.height); g.globalAlpha=o.flash; g.drawImage(m,X,Y,w,h); } g.globalAlpha=1; return this; }
  // light in rings of pixels, added to the picture
  glow(x,y,r,col='#ffd27a',a=0.4){ const n=Math.ceil(r), c=canvasOf(n*2,n*2), g=c.getContext('2d'), I=g.createImageData(n*2,n*2), k=rgb(col), X=Math.round(x)-n, Y=Math.round(y)-n; for(let j=0;j<n*2;j++) for(let i=0;i<n*2;i++){ const d=Math.hypot(i-n+0.5,j-n+0.5)/r; if(d>=1) continue; const v=lim(Math.floor((1-d)*5+(bayer(i+X,j+Y)-0.5)*0.9+0.5)/5,0,1), o=(j*n*2+i)*4; I.data[o]=k[0]*255; I.data[o+1]=k[1]*255; I.data[o+2]=k[2]*255; I.data[o+3]=v*v*a*255; } g.putImageData(I,0,0); this.g.globalCompositeOperation='lighter'; this.g.drawImage(c,X,Y); this.g.globalCompositeOperation='source-over'; return this; }
  // a lamp: glows, and is kept clear by dark()
  light(x,y,r=40,col='#ffd27a',a=0.4){ this.lamps.push([x,y,r]); return this.glow(x,y,r,col,a); }
  // darkness over what is drawn so far, open around the lamps
  dark(a=0.5,col='#0b0d2a'){ const {w,h}=this, I=this.g.getImageData(0,0,w,h), D=I.data, k=rgb(col); for(let y=0;y<h;y++) for(let x=0;x<w;x++){ let v=0; for(const [X,Y,r] of this.lamps) v=Math.max(v,1-Math.hypot(x-X,y-Y)/(r*1.15)); const t=a*(1-lim(Math.floor(lim(v*1.7,0,1)*5+(bayer(x,y)-0.5)*0.9+0.5)/5,0,1)), o=(y*w+x)*4; for(let j=0;j<3;j++) D[o+j]=D[o+j]*(1-t)+D[o+j]*k[j]*t*0.9+k[j]*t*40; } this.g.putImageData(I,0,0); return this; }
  // small motes: dust, fireflies, snow, rain, leaves, sparks
  motes(kind='dust',n=40){ const K=name('motes','kind',kind,{dust:['#fff2cf',1,1],fireflies:['#e8ff8a',1,1],snow:['#ffffff',1,1],rain:['#a9c8ee',1,5],leaves:['#e07a30',2,1],sparks:['#ffb04a',1,1]}); for(let i=0;i<n;i++){ const x=((rnd2(i,11,this.o.seed)*this.w-this.cam.x)%this.w+this.w)%this.w|0, y=rnd2(i,13,this.o.seed)*this.h|0; if(kind==='fireflies') this.glow(x,y,6,'#c8ff6a',0.35); this.g.globalAlpha=kind==='dust'?0.45:kind==='rain'?0.5:1; this.px(x,y,K[1],K[2],K[0]); if(kind==='snow'&&i%4===0) this.px(x,y,2,2,K[0]); } this.g.globalAlpha=1; return this; }
  // text in the 5x7 letters of the engine; align: left center right; k: whole scale
  text(str,x,y,o={}){ o=opts('text',o,{col:'#fff6dc',shadow:'#1a1423',k:1,align:'left'}); const T=[...String(str).toUpperCase()], W=(T.length*6-1)*o.k, X=Math.round(x-(name('text','align',o.align,{left:0,center:0.5,right:1}))*W); if((X<0||X+W>this.w||y<0||y+7*o.k>this.h)&&typeof lint==='function') lint('text-cut',`text '${str}' leaves the ${this.w}x${this.h} view`,'flat2d text(str, x, y, {align, k: 1})');
    for(const [d,c] of o.shadow?[[1,o.shadow],[0,o.col]]:[[0,o.col]]) T.forEach((ch,i)=>{ const G=FONT[ch]||FONT[' ']; G.forEach((r,j)=>{ for(let b=0;b<5;b++) if(typeof r==='string'?r[b]!==' '&&r[b]!=='.'&&r[b]!=='0'&&r[b]!==undefined:r>>(4-b)&1) this.px(X+(i*6+b+d)*o.k,y+(j+d)*o.k,o.k,o.k,c); }); }); return this; }
}
// the picture is drawn at the size of the output: h pixels high at least, each one a whole number of screen pixels
registerMedium('flat2d',{params:{},setup:P=>({...P,style:'flat',dof:null,fog:0}),draw(c){ const o=c.P._flat, k=Math.max(1,Math.floor(c.H/o.h)), w=Math.ceil(c.W/k), h=Math.ceil(c.H/k), F=new Flat(w,h,o); if(c.H<o.h&&typeof lint==='function') lint('flat2d-size',`the picture is ${c.H} px high, the scene ${o.h}`,`flat2d(paint, {h: ${c.H}})`);
  if(!c.transparent){ F.px(0,0,w,h,F.hour.sky[0]); } o.paint(F); c.pass('uniform sampler2D uT; uniform float uK; vec4 fx(vec2 uv){ ivec2 s=textureSize(uT,0), q=ivec2(floor(vec2(uv.x,1.-uv.y)*uRes/uK)); vec4 v=texelFetch(uT,ivec2(q.x,s.y-1-q.y),0); return vec4(v.a>0.?v.rgb/v.a:v.rgb,v.a); }',{u:{uK:k},tex:{uT:c.upload(F.c)}}); }});
// a 2D scene: paint(F) draws in real pixels. o: {h: pixels from top to bottom, time: day dawn dusk night, cam: x of the camera, seed, name, hud, P}
function flat2d(paint,o={}){ if(typeof paint!=='function') throw new Error("flat2d: write flat2d(F => { F.view('forest'); F.tiles(rows); }, {h: 180})"); o=opts('scene',o,{h:180,time:'day',cam:0,seed:0,name:null,hud:null,P:{}}); name('scene','time',o.time,TIMES); const S=new Builder(); S.box(0.01,0.01,0.01,'#000000');
  return {S,name:o.name,...(o.hud?{hud:o.hud}:{}),P:{style:'flat',cam:{pos:[0,0,10],target:[0,0,0],fov:30},bg:{mode:'solid',color:[0,0,0]},...o.P,medium:'flat2d',_flat:{...o,paint}}}; }
return {flat2d,sprite,spriteOf,ramp2d}; })();
