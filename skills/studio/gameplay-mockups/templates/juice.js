'use strict';
// =====================================================================
//  Juice kit: game feel frozen at its best moment, drawn over the render (under the HUD text).
//  In a scene: hud: r => { juice.use(r); juice.hit({at:[0,1,0], r:0.6}, {intensity:0.8}); return ''; }
//  Every call returns '' (it can be concatenated with HUD html). Targets: [x,y] or r.project(p) | {at:[x,y,z], r:m} |
//  {x,y,w,h} box | {obj:'name', r:m} (S.newObj name). Units of the screen: the 1920 wide page of the HUD.
// =====================================================================
const juice=(()=>{
  const J={r:null, W:1920, H:1080, I:0.6, pal:null, flat:false, src:null, ops:[], wait:false};
  // media that print flat inks: no glow, no soft gradient, a heavier outline; a few have their own inks
  const PRINT={comic:{ink:'#131014'}, linocut:{ink:'#17140f',light:'#f0e8d8',accent:'#17140f',hot:'#17140f',gold:'#f0e8d8',cool:'#f0e8d8'},
    stencil:{ink:'#1a171a',light:'#efe8da',accent:'#c23b2a',hot:'#c23b2a',gold:'#efe8da',cool:'#efe8da'},
    riso:{ink:'#1d3f73',light:'#f4f0e6',accent:'#ff48b0',hot:'#ff48b0',gold:'#ffd800',cool:'#0078bf'},
    screenprint:{}, storybook:{ink:'#3a2b33'}, speedpaint:{}};
  // a frame or an icon on a dark panel: a medium whose accent is its ink takes the light one
  const edge=()=>J.pal.accent===J.pal.ink?J.pal.light:J.pal.accent;
  const RARITY={common:'#e8ecf0', uncommon:'#5be36a', rare:'#4aa8ff', epic:'#b56bff', legendary:'#ffb627'};

  const fail=m=>{ throw new Error('juice: '+m); };
  const warn=(code,what,fix)=>{ if(typeof lint==='function') lint(code,what,fix); else console.warn(`lint: ${code}: ${what} -> ${fix}`); };
  const hsl=(h,s,l)=>`hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`;

  // the colours of the picture: its most vivid hue as accent, a dark and a light tinted by its mean
  function sample(src){
    const k=document.createElement('canvas'); k.width=64; k.height=36; const g=k.getContext('2d',{willReadFrequently:true}); g.drawImage(src,0,0,64,36);
    const d=g.getImageData(0,0,64,36).data, bins=new Array(24).fill(0), sum=[0,0,0];
    const hueOf=(r,gr,b)=>{ const mx=Math.max(r,gr,b), c=mx-Math.min(r,gr,b); if(!c) return 0; return ((mx===r?(gr-b)/c:mx===gr?(b-r)/c+2:(r-gr)/c+4)*60+360)%360; };
    for(let i=0;i<d.length;i+=4){ const r=d[i],gr=d[i+1],b=d[i+2], mx=Math.max(r,gr,b), c=mx-Math.min(r,gr,b); sum[0]+=r; sum[1]+=gr; sum[2]+=b;
      if(c>40) bins[hueOf(r,gr,b)/15|0]+=(c/255)**2*(mx/255); }
    let best=0; for(let i=1;i<24;i++) if(bins[i]>bins[best]) best=i;
    const mean=hueOf(sum[0]/2304,sum[1]/2304,sum[2]/2304), acc=bins[best]>0.5?best*15+7:(mean+180)%360;
    J.lum=(x,y)=>{ const i=(Math.min(35,Math.max(0,y/J.H*36|0))*64+Math.min(63,Math.max(0,x/J.W*64|0)))*4; return (0.3*d[i]+0.59*d[i+1]+0.11*d[i+2])/255; };
    return {accent:hsl(acc,95,57), ink:hsl(mean,35,9), light:hsl(acc,100,95), hot:'#ff4436', gold:acc>25&&acc<60?hsl(acc,100,58):'#ffc62e', cool:'#8fd8ff'};
  }

  function use(r,o={}){
    if(!r||!r.project) fail('use(r) takes the argument of the hud function');
    const hud=document.getElementById('hud'); J.r=r; J.src=hud.previousElementSibling; J.H=parseFloat(hud.style.height)||1080; J.I=o.intensity??0.6; if(!J.wait) J.ops=[]; // ui.js calls use once per panel before the flush
    const med=(r.P&&(r.P.medium||(r.P.look&&typeof lookOf==='function'&&(lookOf(r.P.look)||{}).medium)))||''; const own=PRINT[med];
    J.flat=!!own; J.pal={...sample(J.src), ...(own||{}), ...(o.palette||{})}; return '';
  }

  function resolve(t,name){
    if(!J.r) fail('call juice.use(r) first, in the hud function of the scene');
    const at=(p,r)=>{ const a=J.r.project(p); if(!(a[2]>0)) warn('juice-behind',`${name}: target behind the camera`,'move the target in front of the camera');
      const b=J.r.project([p[0],p[1]+(r||0.5),p[2]]); return {x:a[0], y:a[1], R:Math.max(20,Math.hypot(b[0]-a[0],b[1]-a[1]))}; };
    let o;
    if(t===undefined||t===null) o={x:J.W/2, y:J.H/2, R:J.H*0.28, none:true};
    else if(Array.isArray(t)) o={x:t[0], y:t[1], R:110};
    else if(t.at) o=at(t.at,t.r);
    else if(t.w!==undefined) o={x:t.x+t.w/2, y:t.y+t.h/2, R:Math.max(t.w,t.h)/2, box:t};
    else if(t.obj){ const l=(J.r.objects||[]).filter(q=>q.name), q=l.find(q=>q.name===t.obj); if(!q) fail(`no object '${t.obj}' (${l.map(q=>q.name).join(' ')||'name them with S.newObj'})`); o=at(q.p,t.r); }
    else fail(`${name}: target is [x,y], {at:[x,y,z],r}, {x,y,w,h} or {obj:'name',r}`);
    if(o.x<0||o.y<0||o.x>J.W||o.y>J.H) warn('juice-out',`${name}: target outside the frame (${o.x|0},${o.y|0})`,'aim inside 1920x'+(J.H|0));
    return o;
  }

  // ---------- drawing helpers ----------
  const rng=s=>mulberry32((s*2654435761)>>>0);
  const path=(g,P,close=true)=>{ g.beginPath(); P.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); if(close) g.closePath(); };
  const bright=(x,y)=>J.lum(x,y)>0.5;
  // a print medium on a black area: the shape is cut in the light ink
  const cut=(t,col)=>J.flat&&J.lum(t.x,t.y)<0.4?J.pal.light:col;
  // a shape readable on any background: an ink rim, then the fill
  function solid(g,P,fill,line=4){ path(g,P); g.lineJoin='round'; if(line){ g.strokeStyle=J.pal.ink; g.lineWidth=line*(J.flat?2.4:1.6); g.stroke(); } g.fillStyle=fill; g.fill(); }
  function glow(g,x,y,r,col,a=1){ if(J.flat||r<=0||bright(x,y)) return; g.save(); const f=g.createRadialGradient(x,y,0,x,y,r); f.addColorStop(0,col); f.addColorStop(1,'transparent');
    g.globalCompositeOperation='screen'; g.globalAlpha=a; g.fillStyle=f; g.fillRect(x-r,y-r,2*r,2*r); g.restore(); }
  const burst=(x,y,r0,r1,n,r,rot=0)=>Array.from({length:n*2},(_,i)=>{ const a=rot+i*Math.PI/n+(r()-0.5)*0.2, d=i%2?r0*(0.8+0.4*r()):r1*(0.55+0.75*r()); return [x+Math.cos(a)*d, y+Math.sin(a)*d]; });
  // a needle from (x0,y0) wide w to a point at (x1,y1)
  const needle=(x0,y0,x1,y1,w)=>{ const d=Math.hypot(x1-x0,y1-y0)||1, nx=-(y1-y0)/d*w/2, ny=(x1-x0)/d*w/2; return [[x0+nx,y0+ny],[x1,y1],[x0-nx,y0-ny]]; };
  function ring(g,x,y,rx,ry,col,w){ for(const [c,k] of [[J.pal.ink,J.flat?2.2:1.7],[col,1]]){ g.strokeStyle=c; g.lineWidth=w*k; g.beginPath(); g.ellipse(x,y,rx,ry,0,0,7); g.stroke(); } }
  // text with a thick rim and a hard drop, kept inside the frame
  function text(g,str,x,y,size,fill,o={}){
    g.save(); const font=(typeof HT!=='undefined'&&HT.disp)||'sans-serif'; g.font=`900 ${size}px ${font}`; g.textAlign='center'; g.textBaseline='middle';
    let w=g.measureText(str).width; const max=J.W-80; if(w>max){ size*=max/w; g.font=`900 ${size}px ${font}`; w=max; }
    const X=Math.min(J.W-24-w/2,Math.max(24+w/2,x)), Y=Math.min(J.H-24-size/2,Math.max(24+size/2,y));
    if(Math.hypot(X-x,Y-y)>size) warn('juice-text',`'${str}' moved inside the frame`,'aim the target further from the edge');
    g.translate(X,Y); g.rotate(o.rot||0); g.transform(1,0,o.skew??-0.12,1,0,0); g.lineJoin='round'; g.strokeStyle=J.pal.ink; g.lineWidth=size*0.22;
    g.strokeText(str,size*0.05,size*0.08); g.fillStyle=J.pal.ink; g.fillText(str,size*0.05,size*0.08); g.strokeText(str,0,0); g.fillStyle=fill; g.fillText(str,0,0); g.restore();
  }
  const pic=(g,dx=0,dy=0)=>g.drawImage(J.src,dx,dy,J.W,J.H);
  // a sheet of the same size and units as g, put back on g once composed
  const layer=g=>{ const c=document.createElement('canvas'); c.width=g.canvas.width; c.height=g.canvas.height; const h=c.getContext('2d'); h.setTransform(g.getTransform());
    return {g:h, put:()=>g.drawImage(c,0,0,J.W,J.H)}; };
  // a soft ellipse: solid to the part 'core' of its radii, gone at the rim
  function oval(g,x,y,rx,ry,core){ g.save(); g.translate(x,y); g.scale(rx,ry); const f=g.createRadialGradient(0,0,core,0,0,1); f.addColorStop(0,'#000'); f.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=f; g.fillRect(-1,-1,2,2); g.restore(); }
  const dirOf=(d,def=0)=>(d===undefined?def:d)*Math.PI/180;

  // ---------- impact frame ----------
  // box mean of radius r, in place
  function mean(f,w,h,r){ const line=new Float32Array(Math.max(w,h));
    for(const [n,m,step,gap] of [[w,h,1,w],[h,w,w,1]]) for(let j=0;j<m;j++){ const o=j*gap; for(let i=0;i<n;i++) line[i]=f[o+i*step];
      let s=0; for(let i=-r;i<=r;i++) s+=line[Math.max(0,Math.min(n-1,i))];
      for(let i=0;i<n;i++){ f[o+i*step]=s/(2*r+1); s+=line[Math.min(n-1,i+r+1)]-line[Math.max(0,i-r)]; } }
    return f; }
  // what is darker than its surroundings, as clean shapes of one ink: fine patterns are blurred away, crumbs dropped, the core of the blast (t, r) left clear
  function silhouettes(col,t,r){
    const w=480, h=Math.round(w*J.H/J.W), k=J.W/w, c=document.createElement('canvas'); c.width=w; c.height=h; const a=c.getContext('2d',{willReadFrequently:true});
    a.fillStyle=col; a.fillRect(0,0,1,1); const rgb=a.getImageData(0,0,1,1).data.slice(0,3);
    a.filter='blur(2.2px)'; a.drawImage(J.src,0,0,w,h); const d=a.getImageData(0,0,w,h).data, n=w*h, v=new Float32Array(n);
    for(let i=0;i<n;i++) v[i]=Math.sqrt((0.3*d[4*i]+0.59*d[4*i+1]+0.11*d[4*i+2])/255);
    const around=mean(mean(Float32Array.from(v),w,h,20),w,h,20), low=Float32Array.from(v.filter((_,i)=>i%9===0)).sort()[n/9*0.12|0];
    const m=new Uint8Array(n); for(let i=0;i<n;i++) m[i]=(v[i]<around[i]*0.82-0.015||v[i]<low*0.8)&&Math.hypot((i%w)*k-t.x,(i/w|0)*k-t.y)>r?1:0;
    const seen=new Uint8Array(n), stack=[];
    for(let s=0;s<n;s++){ if(seen[s]||!m[s]) continue; const comp=[]; stack.push(s); seen[s]=1;
      while(stack.length){ const i=stack.pop(), x=i%w; comp.push(i); for(const j of [x>0?i-1:-1,x<w-1?i+1:-1,i-w,i+w]) if(j>=0&&j<n&&!seen[j]&&m[j]){ seen[j]=1; stack.push(j); } }
      if(comp.length<90) for(const i of comp) m[i]=0; }
    const soft=mean(Float32Array.from(m),w,h,1), W=Math.min(1280,J.src.width), H=Math.round(W*J.H/J.W);
    const out=document.createElement('canvas'); out.width=W; out.height=H; const o=out.getContext('2d'), D=o.createImageData(W,H), P=D.data;
    for(let y=0;y<H;y++){ const fy=Math.max(0,Math.min(h-1.001,(y+0.5)*h/H-0.5)), j=fy|0, q=fy-j;
      for(let x=0;x<W;x++){ const fx=Math.max(0,Math.min(w-1.001,(x+0.5)*w/W-0.5)), i=fx|0, u=fx-i, p=j*w+i;
        const s=(soft[p]*(1-u)+soft[p+1]*u)*(1-q)+(soft[p+w]*(1-u)+soft[p+w+1]*u)*q, al=(s-0.5)*5+0.5; if(al<=0) continue;
        const z=4*(y*W+x); P[z]=rgb[0]; P[z+1]=rgb[1]; P[z+2]=rgb[2]; P[z+3]=al*255; } }
    o.putImageData(D,0,0); return out;
  }

  // ---------- ice ----------
  // value noise 0..1 and the two nearest points of a jittered grid (ui wraps every n cells)
  const hash=(x,y,k)=>{ let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(k|0,1274126177); h=Math.imul(h^(h>>>13),1103515245); return ((h^(h>>>16))>>>0)/4294967296; };
  const noise=(x,y,k)=>{ const i=Math.floor(x), j=Math.floor(y), u=x-i, v=y-j, a=u*u*(3-2*u), b=v*v*(3-2*v);
    return (hash(i,j,k)*(1-a)+hash(i+1,j,k)*a)*(1-b)+(hash(i,j+1,k)*(1-a)+hash(i+1,j+1,k)*a)*b; };
  function cells(x,y,k,n){ const i=Math.floor(x), j=Math.floor(y); let f1=9, f2=9, id=0, du=0, dv=0;
    for(let b=j-1;b<=j+1;b++) for(let a=i-1;a<=i+1;a++){ const w=n?((a%n)+n)%n:a, px=a+hash(w,b,k)-x, py=b+hash(w,b,k+1)-y, d=Math.hypot(px,py);
      if(d<f1){ f2=f1; f1=d; id=w*7919+b; du=px; dv=py; } else if(d<f2) f2=d; }
    return {edge:f2-f1, id, du, dv}; }
  // rime grown from the edges, denser in the corners: crystals pointing inwards over the picture blurred and bent by them
  function rime(col,I,r){
    const w=Math.min(1280,J.src.width), hh=Math.round(w*J.H/J.W), s=J.W/w, seed=r()*1e6|0;
    const src=document.createElement('canvas'); src.width=w; src.height=hh; const a=src.getContext('2d',{willReadFrequently:true});
    a.fillStyle=col; a.fillRect(0,0,1,1); const ice=a.getImageData(0,0,1,1).data.slice(0,3);
    a.filter=`blur(${6/s}px)`; a.drawImage(J.src,0,0,w,hh); const S=a.getImageData(0,0,w,hh).data;
    const out=document.createElement('canvas'); out.width=w; out.height=hh; const o=out.getContext('2d'), D=o.createImageData(w,hh), P=D.data;
    const base=45+150*I, N=170;
    for(let y=0;y<hh;y++) for(let x=0;x<w;x++){
      const X=x*s, Y=y*s, d=Math.min(X,J.W-X,Y,J.H-Y), cx=Math.abs(X/J.W*2-1), cy=Math.abs(Y/J.H*2-1), corner=(cx*cy)**2.2;
      const reach=base*(0.5+2.4*corner); if(d>reach*2.2) continue;
      // crystals: long cells along the rays to the centre, their sides bent a little
      const ang=Math.atan2((Y-J.H/2)*J.W/J.H,X-J.W/2), rad=Math.hypot(X-J.W/2,Y-J.H/2), bend=noise(X/55,Y/55,seed+3)-0.5;
      const c=cells((ang/6.2832+0.5)*N+bend*0.9, rad/120+bend*0.5, seed, N), f=cells(X/17,Y/17,seed+7);
      const h=hash(c.id,1,seed), grow=reach*(0.45+1.1*noise(X/130,Y/130,seed+5))*(0.45+1.15*h*h);
      // the tip of a crystal narrows to a point
      const al=1-d/grow-Math.abs(c.du)*0.5*Math.min(1,d/grow); if(al<=0) continue;
      const vein=Math.abs(c.du)<0.07?1:0, barb=Math.abs(((rad/19+Math.abs(c.du)*3.2)%1)-0.5)<0.13?1:0, seam=c.edge<0.09?1:0, tip=al<0.09?1:0;
      let white=0.1+0.8*al**1.7+(hash(c.id,2,seed)-0.5)*0.26+vein*0.3+barb*0.17*(1-al*0.6)+seam*0.14+tip*0.3+(f.edge<0.12?0.1:0)+(hash(f.id,3,seed)-0.5)*0.14;
      white=Math.max(0,Math.min(0.97,white));
      const q=4*(y*w+x);
      if(J.flat){ if(white<0.42&&al<0.3) continue; P[q]=ice[0]; P[q+1]=ice[1]; P[q+2]=ice[2]; P[q+3]=255; continue; }
      const sx=Math.max(0,Math.min(w-1,Math.round(x+((h-0.5)*26+(hash(f.id,4,seed)-0.5)*9)/s))), sy=Math.max(0,Math.min(hh-1,Math.round(y+((hash(c.id,5,seed)-0.5)*26+(hash(f.id,6,seed)-0.5)*9)/s))), p=4*(sy*w+sx);
      for(let k=0;k<3;k++) P[q+k]=S[p+k]*(1-white)+ice[k]*white;
      P[q+3]=255*Math.min(1,al*7);
    }
    o.putImageData(D,0,0); return out;
  }

  // ---------- effects: name -> [options besides intensity / color / seed, draw(g, target, o, I, r)] ----------
  const FX={
    // ---- impact ----
    // the star sits beside what is hit (up and to the right, to the left at the frame edge): the target stays visible
    hit:[['center'],(g,t,o,I,r)=>{ const R=t.R*(0.5+0.7*I), side=t.x+t.R*1.1+R*1.6>J.W?-1:1, x=o.center?t.x:t.x+side*(t.R*0.6+R*0.6), y=o.center?t.y:t.y-t.R*0.5-R*0.5, col=o.color||cut(t,J.flat?J.pal.accent:J.pal.gold);
      glow(g,x,y,R*2.2,col,0.9*I+0.1);
      solid(g,burst(x,y,R*0.38,R*1.15,9,r,r()*6),col,5); solid(g,burst(x,y,R*0.16,R*0.6,8,r,r()*6),J.pal.light,0);
      for(let i=0;i<6+8*I;i++){ const a=r()*6.283, d=R*(1.3+r()*0.6), e=d+R*(0.3+r()*0.6); if(!o.center&&Math.hypot(x+Math.cos(a)*d-t.x,y+Math.sin(a)*d-t.y)<t.R) continue;
        solid(g,needle(x+Math.cos(a)*d,y+Math.sin(a)*d,x+Math.cos(a)*e,y+Math.sin(a)*e,6+10*I),J.pal.light,3); } }],
    impact:[[],(g,t,o,I,r)=>{ const col=o.color||J.pal.accent, R=Math.max(t.R*1.5,230)*(0.7+0.5*I);
      // the frame in flat tones: a deep field, the blast as one jagged shape with its core, what stands in front cut in ink
      if(I>0.3){ const star=(k,n,flat,rot)=>Array.from({length:n*2},(_,i)=>{ const a=rot+(i+(r()-0.5)*0.7)*Math.PI/n, d=R*k*(i%2?0.62+0.22*r():0.9+0.75*r()*r()); return [t.x+Math.cos(a)*d, t.y+Math.sin(a)*d*flat]; });
        g.fillStyle=col; g.fillRect(0,0,J.W,J.H); g.globalAlpha=0.58; g.fillStyle=J.pal.ink; g.fillRect(0,0,J.W,J.H); g.globalAlpha=1;
        solid(g,star(1.12,15,0.72,r()),col,5); solid(g,star(0.74,11,0.7,r()),J.pal.gold,0); solid(g,star(0.38,8,0.72,r()),J.pal.light,0);
        g.drawImage(silhouettes(J.pal.ink,t,R*0.3),0,0,J.W,J.H); }
      // speed lines in bunches, each of its own width, length and gap; none reaches the subject
      const far=Math.hypot(J.W,J.H), bunches=13+10*I|0; for(let b=0;b<bunches;b++){ const a0=(b+0.9*r())/bunches*6.283, m=1+(r()*r()*7|0), ink=r()<0.72;
        for(let i=0;i<m;i++){ const a=a0+(r()-0.5)*0.17, k=r(), w=4+95*k*k*k*(0.5+I), d=R*(1.25+1.7*r()*r())/(0.75+0.35*I);
          solid(g,needle(t.x+Math.cos(a)*far,t.y+Math.sin(a)*far,t.x+Math.cos(a)*d*1.2,t.y+Math.sin(a)*d*0.85,w),ink?J.pal.ink:J.pal.light,0); } } }],
    sparks:[['dir','spread'],(g,t,o,I,r)=>{ const col=o.color||J.pal.gold, a0=dirOf(o.dir,-90), sp=dirOf(o.spread,o.dir===undefined?360:80), R=t.R*(0.8+I);
      glow(g,t.x,t.y,R*1.4,col,0.8);
      for(let i=0;i<14+44*I;i++){ const a=a0+(r()-0.5)*sp, d0=R*(0.15+r()*0.9), len=R*(0.2+r()*0.8), fall=R*0.35*r();
        const x0=t.x+Math.cos(a)*(d0+len), y0=t.y+Math.sin(a)*(d0+len)+fall; solid(g,needle(x0,y0,t.x+Math.cos(a)*d0,t.y+Math.sin(a)*d0,4+8*I*r()),i%3?col:J.pal.light,2); }
      solid(g,burst(t.x,t.y,R*0.1,R*0.38,6,r),J.pal.light,3); }],
    speed:[['dir'],(g,t,o,I,r)=>{
      if(o.dir===undefined){ const col=o.color||J.pal.light, far=Math.hypot(J.W,J.H)*0.62; for(let i=0;i<30+80*I;i++){ const a=r()*6.283, d=far*(0.52+0.3*r()-0.1*I);
          solid(g,needle(t.x+Math.cos(a)*far*1.5,t.y+Math.sin(a)*far*1.5,t.x+Math.cos(a)*d,t.y+Math.sin(a)*d,5+16*I*r()),col,J.flat?2:0); } return; }
      const a=dirOf(o.dir), ux=Math.cos(a), uy=Math.sin(a), col=o.color||(J.lum(t.x-ux*t.R*2,t.y-uy*t.R*2)>0.55?J.pal.accent:J.pal.light); g.globalAlpha=J.flat?1:0.85;
      for(let i=0;i<7+12*I;i++){ const s=(r()-0.5)*2*t.R, back=t.R*(0.7+r()*1.1), len=t.R*(0.7+r()*2)*(0.5+I);
        const x=t.x-ux*back-uy*s, y=t.y-uy*back+ux*s; solid(g,needle(x,y,x-ux*len,y-uy*len,9+14*I*r()),col,0); } }],
    // a small offset seen at the edges only: what is aimed at (the middle without a target) stays sharp
    shake:[['dir'],(g,t,o,I)=>{ const a=dirOf(o.dir,12), amp=10+34*I, L=layer(g), h=L.g;
      for(const [k,al] of [[1,0.5],[-0.7,0.35]]){ h.save(); h.globalAlpha=al*(0.5+0.5*I); pic(h,Math.cos(a)*amp*k,Math.sin(a)*amp*k); h.restore(); }
      h.globalCompositeOperation='destination-out'; oval(h,t.none?J.W/2:t.x,t.none?J.H/2:t.y,J.W*0.48,J.H*0.52,0.55); L.put(); }],
    // a moving thing drawn out behind itself (squash and stretch of the picture); for the model itself: juice.squash
    smear:[['dir'],(g,t,o,I)=>{ const a=dirOf(o.dir), ux=Math.cos(a), uy=Math.sin(a), R=t.R, len=R*(0.8+2*I), n=12;
      for(let i=n;i>=1;i--){ const d=len*i/n; g.save(); g.globalAlpha=0.85*(1-i/(n+1)); g.beginPath(); g.ellipse(t.x-ux*d,t.y-uy*d,R*0.9,R*0.9*(1-0.45*i/n),a,0,7); g.clip(); pic(g,-ux*d,-uy*d); g.restore(); }
      g.save(); g.beginPath(); g.arc(t.x,t.y,R*0.8,0,7); g.clip(); pic(g); g.restore(); }],
    trail:[['width'],(g,pts,o,I)=>{ const col=o.color||J.pal.accent, w=(o.width||46)*(0.4+I), L=[], Rr=[], n=40;
      const at=u=>{ const s=u*(pts.length-1), i=Math.min(pts.length-2,s|0), f=s-i, p=k=>pts[Math.max(0,Math.min(pts.length-1,k))];
        return [0,1].map(j=>{ const a=p(i-1)[j], b=p(i)[j], c=p(i+1)[j], d=p(i+2)[j]; return 0.5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f); }); };
      for(let i=0;i<=n;i++){ const u=i/n, p=at(u), q=at(Math.min(1,u+0.01)), m=at(Math.max(0,u-0.01)), d=Math.hypot(q[0]-m[0],q[1]-m[1])||1, h=w/2*u**1.4*(u>0.96?(1-u)*18+0.28:1);
        const nx=-(q[1]-m[1])/d*h, ny=(q[0]-m[0])/d*h; L.push([p[0]+nx,p[1]+ny]); Rr.unshift([p[0]-nx,p[1]-ny]); }
      const e=pts[pts.length-1]; glow(g,e[0],e[1],w*2.4,col,0.8);
      solid(g,L.concat(Rr),col,4); g.save(); path(g,L.concat(Rr)); g.clip(); g.strokeStyle=J.pal.light; g.lineWidth=w*0.3; path(g,Array.from({length:n+1},(_,i)=>at(i/n)).slice(n*0.35|0),false); g.stroke(); g.restore(); }],
    // ---- reward and feedback ----
    damage:[['value','crit','heal'],(g,t,o,I,r)=>{ const L=[].concat(o.value??128), col=o.color||(o.heal?'#59e07a':o.crit?J.pal.gold:J.pal.light), size=(52+56*I)*(o.crit?1.35:1);
      if(o.crit){ glow(g,t.x,t.y-t.R*0.6,size*2.4,J.pal.gold,0.7); solid(g,burst(t.x,t.y-t.R*0.6,size*0.6,size*1.25,11,r),cut({x:t.x,y:t.y-t.R*0.6},J.pal.hot),5); }
      L.forEach((v,i)=>{ const x=t.x+(i?(i%2?1:-1)*size*(1.25+0.45*i):0), y=t.y-t.R*0.6+(i?(i%2?-0.75:0.55)*size:0);
        text(g,(o.heal?'+':'')+v+(o.crit&&!i?'!':''),x,y,size*(i?0.68:1),col,{rot:(r()-0.5)*0.22}); }); }],
    combo:[['n','label'],(g,t,o,I)=>{ const n=o.n??12, col=o.color||J.pal.gold, size=90+80*I;
      glow(g,t.x,t.y,size*1.8,col,0.6*I);
      text(g,'×'+n,t.x,t.y,size,col,{rot:-0.1}); text(g,o.label??'COMBO',t.x+size*0.15,t.y+size*0.66,size*0.36,J.pal.light,{rot:-0.1});
      const w=size*1.7, y=t.y+size*0.98, f=0.35+0.6*((n%10)/10); solid(g,[[t.x-w/2,y+8],[t.x+w/2,y-10],[t.x+w/2,y+4],[t.x-w/2,y+22]],J.pal.ink,3);
      solid(g,[[t.x-w/2,y+8],[t.x-w/2+w*f,y+8-18*f],[t.x-w/2+w*f,y+22-18*f],[t.x-w/2,y+22]],col,0); }],
    loot:[['rarity','label'],(g,t,o,I,r)=>{ const q=o.rarity||'legendary'; if(!RARITY[q]) fail(`loot rarity '${q}' (${Object.keys(RARITY).join(' ')})`);
      const col=o.color||RARITY[q], R=t.R, k=Object.keys(RARITY).indexOf(q), h=R*(2.5+1.2*k)*(0.6+I*0.6);
      const lit=!J.flat&&bright(t.x,t.y), rim=lit?0:2;
      const beam=(w,c,a)=>{ const f=g.createLinearGradient(0,t.y,0,t.y-h); f.addColorStop(0,c); f.addColorStop(0.55,c); f.addColorStop(1,'rgba(255,255,255,0)'); g.save(); g.globalAlpha=J.flat?1:lit?Math.min(1,a+0.2):a; g.fillStyle=J.flat?c:f;
        path(g,J.flat?[[t.x-w,t.y],[t.x+w,t.y],[t.x,t.y-h]]:[[t.x-w,t.y],[t.x+w,t.y],[t.x+w*0.6,t.y-h],[t.x-w*0.6,t.y-h]]); g.fill(); g.restore(); };
      glow(g,t.x,t.y,R*2.6,col,0.8); beam(R*0.55,col,0.75); beam(R*0.18,J.pal.light,0.95);
      for(let i=0;i<5+2*k;i++){ const a=-Math.PI*(0.08+0.84*(i+r()*0.6)/(5+2*k)); solid(g,needle(t.x+Math.cos(a)*R*0.5,t.y+Math.sin(a)*R*0.3,t.x+Math.cos(a)*R*(1.6+r()),t.y+Math.sin(a)*R*(1.2+r()*0.7),8+10*I),col,rim); }
      ring(g,t.x,t.y,R*1.1,R*0.34,col,4+4*I); ring(g,t.x,t.y,R*0.65,R*0.2,J.pal.light,3);
      for(let i=0;i<8+26*I;i++){ const x=t.x+(r()-0.5)*R*2, y=t.y-r()*h*0.8, s=4+r()*11*(0.5+I); solid(g,burst(x,y,s*0.28,s,4,()=>0.5),i%2?col:J.pal.light,rim); }
      if(o.label) text(g,o.label,t.x,t.y-h-26,34+14*I,col,{skew:0}); }],
    levelUp:[['level','label'],(g,t,o,I,r)=>{ const col=o.color||J.pal.gold, R=t.R*(0.8+0.6*I), size=70+60*I, rx=t.R*0.85, ry=t.R*1.25;
      // the light of the burst is drawn aside and opened around the target: it stands in front of it, never over it
      const L=layer(g), h=L.g; h.save(); const fade=h.createRadialGradient(t.x,t.y,R*0.3,t.x,t.y,R*3); fade.addColorStop(0,col); fade.addColorStop(1,'rgba(255,255,255,0)'); h.globalAlpha=J.flat?1:0.75;
      for(let i=0;i<30;i++){ const a=i/30*6.283+0.1, far=R*(i%2?1.9:3), half=i%2?0.012:0.022, P=[[t.x,t.y],[t.x+Math.cos(a-half)*far,t.y+Math.sin(a-half)*far],[t.x+Math.cos(a+half)*far,t.y+Math.sin(a+half)*far]];
        if(J.flat) solid(h,needle(t.x+Math.cos(a)*R*1.5,t.y+Math.sin(a)*R*1.5,t.x+Math.cos(a)*far,t.y+Math.sin(a)*far,9),col,2); else { path(h,P); h.fillStyle=fade; h.fill(); } }
      h.restore(); glow(h,t.x,t.y,R*2.2,col,0.8); h.globalCompositeOperation='destination-out'; oval(h,t.x,t.y,rx,ry,0.55); L.put();
      // and the target takes that light: its own picture brightened, with a warm side
      if(!J.flat){ const M=layer(g), m=M.g; m.filter='brightness(2.6) saturate(1.2)'; pic(m); m.filter='none'; m.globalCompositeOperation='destination-in'; oval(m,t.x,t.y,rx*1.1,ry*1.1,0.4);
        g.save(); g.globalCompositeOperation='screen'; g.globalAlpha=0.5+0.4*I; M.put(); g.restore(); }
      glow(g,t.x,t.y,R*2.2,col,0.8); ring(g,t.x,t.y+t.R,R*1.2,R*0.36,col,6);
      for(const s of [-1,1]) for(let i=0;i<3;i++){ const x=t.x+s*R*1.25, y=t.y+R*0.6-i*R*0.55, w=R*0.26*(1-i*0.18); solid(g,[[x-w,y],[x,y-w],[x+w,y],[x+w,y+w*0.5],[x,y-w*0.45],[x-w,y+w*0.5]],col,3); }
      text(g,o.label??'LEVEL UP',t.x,t.y-t.R-size*0.75,size,col); if(o.level!==undefined) text(g,'LV '+o.level,t.x,t.y-t.R-size*0.02,size*0.5,J.pal.light); }],
    notify:[['title','text','corner','index'],(g,t,o,I)=>{ const col=o.color||'#ffc62e', w=440, h=96, c=o.corner||'tr'; if(!/^[tb][lr]$/.test(c)) fail(`notify corner '${c}' (tl tr bl br)`);
      const b=t.box||{x:c[1]==='r'?J.W-w-32:32, y:c[0]==='t'?32+(o.index||0)*(h+14):J.H-h-32-(o.index||0)*(h+14), w, h}, side=b.x+b.w/2>J.W/2?1:-1;
      for(let i=0;i<5;i++){ const y=b.y+10+i*(b.h-20)/4, x=side>0?b.x:b.x+b.w; solid(g,needle(x-side*8,y,x-side*(60+120*I*(i%2?0.6:1)),y,7),col,2); }
      const P=[[b.x+14,b.y],[b.x+b.w,b.y],[b.x+b.w-14,b.y+b.h],[b.x,b.y+b.h]]; solid(g,P,'#14161c',0); g.strokeStyle=col; g.lineWidth=4; path(g,P); g.stroke();
      solid(g,burst(b.x+54,b.y+b.h/2,13,30,5,()=>0.6,-1.57),col,0);
      g.textBaseline='middle'; g.textAlign='left'; const font=(typeof HT!=='undefined'&&HT.disp)||'sans-serif', fit=(s,px,y,c2)=>{ for(;;){ g.font=`800 ${px}px ${font}`; if(g.measureText(s).width<=b.w-126||px<13) break; px-=1; } g.fillStyle=c2; g.fillText(s,b.x+100,y); };
      fit(o.title??'Notification',26,b.y+b.h*(o.text?0.34:0.5),'#ffffff'); if(o.text) fit(o.text,19,b.y+b.h*0.69,'#c6ccd6'); }],
    // motion only, around a panel that is already drawn (ui.js calls it on its toast)
    pop:[[],(g,t,o,I)=>{ const b=t.box||fail('pop takes a box {x,y,w,h}'), col=o.color||edge(), side=b.x+b.w/2>J.W/2?1:-1, x=side>0?b.x:b.x+b.w;
      for(let i=0;i<5;i++){ const y=b.y+10+i*(b.h-20)/4; solid(g,needle(x-side*8,y,x-side*(60+120*I*(i%2?0.6:1)),y,7),col,2); } }],
    // button states: the target is the box of the button
    // hover and press stay on the border of the box: the text inside and the neighbours are not covered
    hover:[[],(g,t,o,I)=>{ const b=t.box||fail('hover takes a box {x,y,w,h}'), col=o.color||edge(), m=4+4*I, L=Math.min(22,b.h*0.45);
      if(!J.flat){ g.save(); g.beginPath(); g.rect(b.x-40,b.y-40,b.w+80,b.h+80); g.rect(b.x,b.y,b.w,b.h); g.clip('evenodd');
        g.strokeStyle=col; g.lineWidth=4; g.shadowColor=col; g.shadowBlur=8+14*I; g.strokeRect(b.x-1,b.y-1,b.w+2,b.h+2); g.restore(); }
      g.lineCap='square';
      for(const [c,w] of [[J.pal.ink,8],[col,4]]){ g.strokeStyle=c; g.lineWidth=w; for(const [x,y,sx,sy] of [[b.x-m,b.y-m,1,1],[b.x+b.w+m,b.y-m,-1,1],[b.x-m,b.y+b.h+m,1,-1],[b.x+b.w+m,b.y+b.h+m,-1,-1]]){ path(g,[[x,y+sy*L],[x,y],[x+sx*L,y]],false); g.stroke(); } } }],
    press:[[],(g,t,o,I)=>{ const b=t.box||fail('press takes a box {x,y,w,h}'), col=o.color||edge();
      if(!J.flat){ g.save(); g.globalAlpha=0.18+0.14*I; g.fillStyle=col; g.fillRect(b.x,b.y,b.w,b.h); g.restore(); }
      for(const [c,k,w] of [[J.pal.ink,3,6],[col,3,3],[J.pal.light,-4,2]]){ g.strokeStyle=c; g.lineWidth=w; g.strokeRect(b.x-k,b.y-k,b.w+2*k,b.h+2*k); } }],
    // ---- edges of the screen ----
    hurt:[['from'],(g,t,o,I,r)=>{ const col=o.color||J.pal.hot;
      if(J.flat){ for(let i=0;i<60+120*I;i++){ const s=r()*4|0, u=r(), len=(30+170*I)*(0.3+r()); const [x,y,nx,ny]=s<2?[u*J.W,s?J.H:0,0,s?-1:1]:[s>2?J.W:0,u*J.H,s>2?-1:1,0]; solid(g,needle(x,y,x+nx*len,y+ny*len,30+40*r()),col,0); } }
      else { g.save(); g.translate(J.W/2,J.H/2); g.scale(J.W/2,J.H/2); const f=g.createRadialGradient(0,0,0.55-0.25*I,0,0,1.42); f.addColorStop(0,'transparent'); f.addColorStop(1,col); g.globalAlpha=0.55+0.45*I; g.fillStyle=f; g.fillRect(-1,-1,2,2); g.restore(); }
      if(o.from){ const q=resolve(o.from,'hurt from'), a=Math.atan2((q.y-J.H/2)/J.H,(q.x-J.W/2)/J.W), n=24, span=0.62;
        const arc=(out,thick,fill,blur)=>{ const P=[], Q=[]; for(let i=0;i<=n;i++){ const b=a-span+i*2*span/n, w=Math.sin(i/n*3.1416)*thick; P.push([J.W/2+Math.cos(b)*(J.W*out+w/2),J.H/2+Math.sin(b)*(J.H*out+w/2)]); Q.unshift([J.W/2+Math.cos(b)*(J.W*out-w/2),J.H/2+Math.sin(b)*(J.H*out-w/2)]); }
          g.save(); if(blur) g.filter=`blur(${blur*g.getTransform().a}px)`; solid(g,P.concat(Q),fill,J.flat?4:0); g.restore(); };
        arc(0.42,90+60*I,col,J.flat?0:16); if(!J.flat) arc(0.43,26+20*I,'#ffc2b8',7); } }],
    frost:[[],(g,t,o,I,r)=>{ const col=o.color||'#eaf7ff';
      if(!J.flat){ g.save(); g.translate(J.W/2,J.H/2); g.scale(J.W/2,J.H/2); const f=g.createRadialGradient(0,0,0.75-0.25*I,0,0,1.42); f.addColorStop(0,'transparent'); f.addColorStop(1,'#bfe4ff'); g.globalAlpha=0.5+0.4*I; g.fillStyle=f; g.fillRect(-1,-1,2,2); g.restore(); }
      g.drawImage(rime(col,I,r),0,0,J.W,J.H); }],
  };

  function flush(){
    J.wait=false; const hud=document.getElementById('hud'), k=J.src.width/J.W;
    for(const over of [false,true]){ const L=J.ops.filter(q=>q.over===over); if(!L.length) continue;
      const c=document.createElement('canvas'); c.className='juice'; c.width=J.src.width; c.height=Math.round(J.H*k); c.style.width=J.W+'px'; c.style.height=J.H+'px'; c.style.pointerEvents='none';
      if(over) hud.append(c); else hud.prepend(c);
      const g=c.getContext('2d'); g.scale(k,k); for(const q of L){ g.save(); q.draw(g); g.restore(); } }
  }
  const OVER=['notify','pop','press','hover','damage','combo','levelUp']; // above the HUD panels; the rest lies under them

  function add(name,target,opts={}){
    const [extra,draw]=FX[name], valid=['intensity','color','seed','over',...extra];
    for(const k in opts) if(!valid.includes(k)) fail(`${name}: no option '${k}' (${valid.join(' ')})`);
    if(!J.r) fail('call juice.use(r) first, in the hud function of the scene');
    const I=Math.min(1,Math.max(0,opts.intensity??J.I));
    const t=name==='trail'?(Array.isArray(target)&&target.length>1?target.map(p=>{ const q=resolve(p,name); return [q.x,q.y]; }):fail('trail takes a list of 2 targets or more')):resolve(target,name);
    const r=rng((opts.seed??7)+name.length);
    // ui.js owns the look of a notification (UIKIT.notify); the drawing here is the fallback without it
    if(name==='notify'&&typeof UIKIT!=='undefined'&&UIKIT.notify&&!t.box) return UIKIT.notify(J.r,{title:opts.title, text:opts.text, icon:'star', corner:opts.corner, index:opts.index, intensity:I, ...(opts.color?{accent:opts.color}:{})});
    J.ops.push({over:opts.over??OVER.includes(name), draw:g=>draw(g,t,opts,I,r)});
    if(!J.wait){ J.wait=true; queueMicrotask(flush); } // after the html of the hud is set
    if(name==='press'&&J.flat) return `<div style="position:absolute;left:${t.box.x}px;top:${t.box.y}px;width:${t.box.w}px;height:${t.box.h}px;background:${J.pal.light};mix-blend-mode:difference"></div>`;
    return '';
  }

  // the model itself squashed (k < 0) or stretched (k > 0), same volume, around its foot: juice.squash(S,[x,0,z],0.3,()=>{ ...parts around 0... })
  function squash(S,at,k,fn){ const y=1+k*0.8, x=1/Math.sqrt(y); S.push(at,[0,0,0],[x,y,x]); fn(); return S.pop(); }

  const known=(name,o,valid)=>{ for(const k in o) if(!valid.includes(k)) fail(`${name}: no option '${k}' (${valid.join(' ')})`); };
  // build time, juice.hit(S,()=>hero(S)): the struck model flashes flat white for this frame
  function flash(S,fn,o={}){
    known('hit(S,fn)',o,['intensity','color']);
    if(typeof fn!=='function') fail('hit(S,fn): it needs the function that draws the target');
    return S.flash({c:o.color||'#ffffff', k:Math.min(1,0.4+0.75*(o.intensity??0.6))},fn);
  }

  // build time, juice.speed(P,{at,r}): the engine blur around the target, the target itself stays sharp
  function sharp(P,t,o={}){
    known('speed(P,target)',o,['intensity','dir','mask']);
    if(!P.cam||!t||!t.at) fail('speed(P,target): P needs a cam and the target is {at:[x,y,z], r}');
    const c=P.cam, I=o.intensity??0.6, f=norm(sub(c.target,c.pos)), right=norm(cross(f,c.up||[0,1,0])), up=cross(right,f), d=sub(t.at,c.pos);
    const half=c.ortho||dot(d,f)*Math.tan((c.fov||40)*Math.PI/360); // half height of the picture at the depth of the target
    const at=[0.5+dot(d,right)/half/2*H/W, 0.5+dot(d,up)/half/2], mask=o.mask===false?undefined:{c:at, r:(t.r||1)/half/2*1.2};
    const a=(o.dir||0)*Math.PI/180, len=(20+70*I)*H/1080;
    const pass=o.dir===undefined?{fx:'radialBlur', c:at, k:0.06+0.22*I}:{fx:'motionBlur', dir:[Math.cos(a)*len,-Math.sin(a)*len]};
    P.post=[...(P.post||[]), {...pass, ...(mask?{mask}:{})}];
    return P;
  }

  const api={use,squash,list:()=>Object.keys(FX)};
  for(const n in FX) api[n]=(target,opts)=>add(n,target,opts);
  api.hit=(a,b,o)=>a&&typeof a.flash==='function'?flash(a,b,o):add('hit',a,b);
  api.speed=(a,b,o)=>a&&a.cam?sharp(a,b,o):add('speed',a,b);
  return new Proxy(api,{get:(o,k)=>k in o||typeof k!=='string'?o[k]:fail(`no '${k}' (${Object.keys(o).join(' ')})`)});
})();
