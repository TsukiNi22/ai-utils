'use strict';
// =====================================================================
//  text.js - real fonts in the mockups (loaded after hud.js): the user's
//  font file, the contours of any font or logo image as shapes.
//  Shape: {pts:[[x,y]…], holes:[[[x,y]…]…]}, y up, outer ring counter-
//  clockwise, holes clockwise; a glyph or a logo = a list of shapes.
//  Glyphs are drawn by the browser (kerning, accents, ttf / otf / woff2),
//  then traced: no font parser, nothing copied into the skill.
// =====================================================================
const TEXT=(()=>{
  const CAP=360, cache=new Map(), loaded=new Set(); let told=false, probe=null;
  const canvas=(w,h)=>{ const c=document.createElement('canvas'); c.width=Math.max(1, Math.ceil(w)); c.height=Math.max(1, Math.ceil(h)); return c; };
  const ctxOf=c=>c.getContext('2d', {willReadFrequently:true});

  // ---------- fonts ----------
  // a font file of the game folder (ttf, otf, woff, woff2): read from the disk of the user, kept in the page only
  async function font(name, url, o={}){
    known(o, ['weight', 'style'], 'TEXT font');
    if(loaded.has(name)) return name;
    const f=new FontFace(name, await loadFile(url, 'arraybuffer'), {weight:o.weight?String(o.weight):'100 900', style:o.style||'normal'});
    await f.load().catch(e=>{ throw new Error(`${url}: not a font the browser reads (${e.message})`); });
    document.fonts.add(f); loaded.add(name); cache.clear();
    if(!told){ told=true; console.warn(`font '${url}': yours to check - its licence must allow this use (mockup, public pictures); it is not copied anywhere`); }
    return name;
  }
  const family=n=>/[,"']/.test(n)?n:`"${n}"`;
  const fontCss=(o,px)=>`${o.style||'normal'} ${o.weight||400} ${px}px ${family(o.font||'sans-serif')}`;
  // a family the browser does not have is replaced without a word: said once
  function present(name){
    if(loaded.has(name)||/,|^(serif|sans-serif|monospace|cursive|system-ui)$/.test(name)||cache.has('has:'+name)) return;
    probe=probe||ctxOf(canvas(1, 1));
    const w=f=>{ probe.font=`40px ${f}`; return probe.measureText('mmwwlliiAVg09').width; };
    if(['monospace', 'serif'].every(b=>w(`${family(name)},${b}`)===w(b))) console.warn(`font '${name}': not installed and not loaded with TEXT.font(), a system font is drawn`);
    cache.set('has:'+name, true);
  }

  // ---------- tracing: alpha mask -> rings ----------
  // marching squares on the values (0..255), the crossing of each edge interpolated: sub pixel outlines
  function contours(v, W, H, iso){
    const at=(x,y)=>(x<0||y<0||x>=W||y>=H)?0:v[y*W+x], S=W+2, pts=new Map(), adj=new Map();
    const edge=(x,y,vert)=>{ const id=2*((y+1)*S+x+1)+vert;
      if(!pts.has(id)){ const a=at(x,y), b=vert?at(x,y+1):at(x+1,y), t=(iso-a)/(b-a||1); pts.set(id, vert?[x, y+t]:[x+t, y]); } return id; };
    const link=(a,b)=>{ (adj.get(a)||adj.set(a,[]).get(a)).push(b); (adj.get(b)||adj.set(b,[]).get(b)).push(a); };
    for(let y=-1;y<H;y++) for(let x=-1;x<W;x++){
      const a=at(x,y), b=at(x+1,y), c=at(x+1,y+1), d=at(x,y+1), k=(a>iso?1:0)|(b>iso?2:0)|(c>iso?4:0)|(d>iso?8:0); if(!k||k===15) continue;
      const T=()=>edge(x,y,0), R=()=>edge(x+1,y,1), B=()=>edge(x,y+1,0), L=()=>edge(x,y,1);
      if(k===5||k===10){ const mid=(a+b+c+d)/4>iso; if((k===5)===mid){ link(T(),R()); link(B(),L()); } else { link(T(),L()); link(R(),B()); } continue; }
      const cut=[]; if((a>iso)!==(b>iso)) cut.push(T()); if((b>iso)!==(c>iso)) cut.push(R()); if((c>iso)!==(d>iso)) cut.push(B()); if((d>iso)!==(a>iso)) cut.push(L());
      link(cut[0], cut[1]);
    }
    const seen=new Set(), rings=[];
    for(const start of adj.keys()){ if(seen.has(start)) continue; const ring=[]; let prev=-1, cur=start;
      while(!seen.has(cur)){ seen.add(cur); ring.push(pts.get(cur)); const n=adj.get(cur), next=n[0]!==prev?n[0]:n[1]; prev=cur; cur=next; }
      if(ring.length>2) rings.push(ring); }
    return rings;
  }
  // Douglas-Peucker on a closed ring, split at its farthest point
  function simplify(ring, eps){
    const n=ring.length; if(n<8) return ring;
    const d2=(p,a,b)=>{ const x=b[0]-a[0], y=b[1]-a[1], l=x*x+y*y, t=l?Math.max(0, Math.min(1, ((p[0]-a[0])*x+(p[1]-a[1])*y)/l)):0; return (p[0]-a[0]-t*x)**2+(p[1]-a[1]-t*y)**2; };
    let far=0, best=0; ring.forEach((p,i)=>{ const d=(p[0]-ring[0][0])**2+(p[1]-ring[0][1])**2; if(d>best){ best=d; far=i; } });
    const keep=new Uint8Array(n); keep[0]=keep[far]=1; const todo=[[0,far],[far,n]];
    while(todo.length){ const [i,j]=todo.pop(); let m=-1, md=eps*eps;
      for(let k=i+1;k<j;k++){ const d=d2(ring[k], ring[i], ring[j%n]); if(d>md){ md=d; m=k; } }
      if(m>0){ keep[m]=1; todo.push([i,m],[m,j]); } }
    return ring.filter((p,i)=>keep[i]);
  }
  const area=r=>{ let a=0; for(let i=0,j=r.length-1;i<r.length;j=i++) a+=r[j][0]*r[i][1]-r[i][0]*r[j][1]; return a/2; };
  const inside=(p,r)=>{ let c=false; for(let i=0,j=r.length-1;i<r.length;j=i++) if((r[i][1]>p[1])!==(r[j][1]>p[1])&&p[0]<(r[j][0]-r[i][0])*(p[1]-r[i][1])/(r[j][1]-r[i][1])+r[i][0]) c=!c; return c; };
  // rings (y up) -> shapes: a ring inside an odd number of rings is a hole of the smallest one around it
  function nest(rings){
    const R=rings.map(r=>({r, a:Math.abs(area(r)), in:[]})).filter(q=>q.a>0).sort((p,q)=>q.a-p.a);
    R.forEach((q,i)=>{ for(let j=0;j<i;j++) if(inside(q.r[0], R[j].r)) q.in.push(j); });
    const turn=(r,ccw)=>(area(r)>0)===ccw?r:r.slice().reverse(), shapes=[];
    for(const q of R){ if(q.in.length%2===0){ q.shape={pts:turn(q.r, true), holes:[]}; shapes.push(q.shape); }
      else { const parent=R[q.in[q.in.length-1]]; if(parent.shape) parent.shape.holes.push(turn(q.r, false)); } }
    return shapes;
  }
  // canvas -> shapes in pixels, y up from the line `base`; `values` replaces the alpha channel
  function trace(c, o={}){
    const W=c.width, H=c.height, base=o.base===undefined?H:o.base; let v=o.values;
    if(!v){ const d=ctxOf(c).getImageData(0, 0, W, H).data; v=new Uint8Array(W*H); for(let i=0;i<v.length;i++) v[i]=d[i*4+3]; }
    return nest(contours(v, W, H, o.iso===undefined?127.5:o.iso).map(r=>simplify(r, o.eps===undefined?0.45:o.eps).map(p=>[p[0]+0.5, base-p[1]-0.5])));
  }
  const mapShape=(s,f)=>({pts:s.pts.map(f), holes:s.holes.map(h=>h.map(f))});
  const map=(shapes,f)=>shapes.map(s=>mapShape(s, f));
  function bounds(shapes){ let x0=1e9, y0=1e9, x1=-1e9, y1=-1e9;
    for(const s of shapes) for(const [x,y] of s.pts){ if(x<x0) x0=x; if(x>x1) x1=x; if(y<y0) y0=y; if(y>y1) y1=y; }
    return x1<x0?{x0:0, y0:0, x1:0, y1:0, w:0, h:0}:{x0, y0, x1, y1, w:x1-x0, h:y1-y0}; }

  // ---------- glyphs and lines ----------
  // shapes of a character (or a whole string), capitals of height 1, origin on the baseline at its pen position
  function glyph(ch, o){
    const key=[o.font, o.weight, o.style, ch].join('|'); let g=cache.get(key); if(g) return g;
    const m=ctxOf(canvas(1, 1)); m.font=fontCss(o, 100); const ratio=(m.measureText('H').actualBoundingBoxAscent||70)/100, px=CAP/ratio;
    m.font=fontCss(o, px); const t=m.measureText(ch), pad=4, L=Math.ceil(t.actualBoundingBoxLeft)+pad, A=Math.ceil(t.actualBoundingBoxAscent)+pad;
    const c=canvas(L+t.actualBoundingBoxRight+pad, A+t.actualBoundingBoxDescent+pad), x=ctxOf(c); x.font=m.font; x.fontKerning='normal'; x.fillStyle='#fff'; x.fillText(ch, L, A);
    g=map(trace(c, {base:A}), p=>[(p[0]-L)/CAP, p[1]/CAP]); c.width=0; cache.set(key, g); return g;
  }
  // scripts whose letters join or reorder are traced a whole line at a time
  const JOINED=/[\u0590-\u08ff\u0900-\u109f\ufb1d-\ufdff\ufe70-\ufefc]/;
  // layout(text, {font, weight, style, size: cap height, track: in cap heights, line: spacing in cap heights, align: left|center|right, whole})
  // -> {glyphs:[{ch, i, line, x, y, w, shapes}], shapes, w, h, size}; the block is centred on the origin (or starts / ends on x=0)
  function layout(str, o={}){
    const size=o.size||o.px||1, track=o.track||0, gap=o.line||1.6, lines=String(str).normalize('NFC').split('\n'); present(o.font||'sans-serif');
    const m=ctxOf(canvas(1, 1)); m.font=fontCss(o, 100); const ratio=(m.measureText('H').actualBoundingBoxAscent||70)/100; m.font=fontCss(o, CAP/ratio); m.fontKerning='normal';
    const wide=s=>m.measureText(s).width/CAP, seg=new Intl.Segmenter(), glyphs=[], rows=[]; let i=0;
    lines.forEach((text, l)=>{
      const parts=o.whole||JOINED.test(text)?[text]:[...seg.segment(text)].map(s=>s.segment), row=[]; let done='', n=0, end=0;
      for(const ch of parts){ done+=ch; const w=wide(ch), x=wide(done)-w+n*track; // the width of the start of the line holds the kerning
        if(ch.trim()){ row.push({ch, i:i++, line:l, x, w, shapes:glyph(ch, o)}); } end=x+w; n++; }
      rows.push(row); row.width=end;
    });
    const W=Math.max(...rows.map(r=>r.width), 0), H=1+gap*(lines.length-1), align=o.align||'center';
    rows.forEach((row, l)=>{ const dx=align==='left'?0:align==='right'?-row.width:-row.width/2, y=(H/2-1-gap*l);
      for(const g of row){ const x=(g.x+dx)*size, yy=y*size; glyphs.push({ch:g.ch, i:g.i, line:g.line, x, y:yy, w:g.w*size, shapes:map(g.shapes, p=>[x+p[0]*size, yy+p[1]*size])}); } });
    if(String(str).trim()&&!glyphs.some(g=>g.shapes.length)) warn('text-empty', `'${str}' gave no outline`, 'check that the font has these letters');
    return {glyphs, shapes:glyphs.flatMap(g=>g.shapes), w:W*size, h:H*size, size};
  }
  const shapes=(str, o)=>layout(str, o).shapes;

  // ---------- logo of the user: an image file -> shapes ----------
  // PNG / SVG / JPG / WEBP: the alpha, or (opaque picture) what differs from the colour of its corner
  // o: {height (1), threshold (0.5), invert} -> {shapes (centred), w, h, img (the picture), box (its used part, pixels)}
  async function image(url, o={}){
    known(o, ['height', 'threshold', 'invert'], 'TEXT image');
    const blob=await loadFile(url, 'blob'), src=URL.createObjectURL(blob), im=await loadImage(src).catch(()=>{ throw new Error(`${url}: not an image`); });
    const iw=im.naturalWidth||1000, ih=im.naturalHeight||1000, k=1400/Math.max(iw, ih), c=canvas(iw*k+8, ih*k+8), x=ctxOf(c); x.drawImage(im, 4, 4, iw*k, ih*k); URL.revokeObjectURL(src);
    const d=x.getImageData(0, 0, c.width, c.height).data, v=new Uint8Array(c.width*c.height), q=(c.width*5+5)*4;
    let solid=true; for(let y=6;y<c.height-6&&solid;y+=3) for(let px=6;px<c.width-6;px+=3) if(d[(y*c.width+px)*4+3]<250){ solid=false; break; }
    for(let i=0;i<v.length;i++){ const p=i*4; let a=d[p+3];
      if(solid&&a) a=Math.min(255, Math.hypot(d[p]-d[q], d[p+1]-d[q+1], d[p+2]-d[q+2])*1.4);
      v[i]=o.invert?(d[p+3]?255-a:0):a; }
    let S=trace(c, {values:v, iso:(o.threshold===undefined?0.5:o.threshold)*255, eps:0.7}).filter(s=>Math.abs(area(s.pts))>12);
    if(!S.length) throw new Error(`${url}: no shape found (threshold, invert?)`);
    const b=bounds(S), h=o.height||1, f=h/b.h; S=map(S, p=>[(p[0]-b.x0-b.w/2)*f, (p[1]-b.y0-b.h/2)*f]);
    return {shapes:S, w:b.w*f, h, img:im, box:{x:(b.x0-4)/k, y:(c.height-b.y1-4)/k, w:b.w/k, h:b.h/k}};
  }

  // ---------- words that say what is wrong ----------
  const warn=(code, what, fix)=>{ if(typeof lint==='function') lint(code, what, fix); else console.warn(`${code}: ${what} -> ${fix}`); };
  // an unknown option is said (with the nearest name) and left aside, the picture is still drawn
  const known=(o, keys, where)=>{ for(const k in o) if(!keys.includes(k)){ const n=typeof nearName==='function'?nearName(k, keys):null; warn('option', `${where}: no option '${k}'`, n?`write '${n}'`:`write one of ${keys.join(' ')}`); } };
  // `size` is read as `px`, the sub options are checked too
  const styleOf=st=>{ if(st.size!==undefined){ const {size, ...rest}=st; st={px:size, ...rest}; }
    known(st, STYLE, 'TEXT style');
    for(const [k, keys] of Object.entries(SUB)) if(st[k]&&typeof st[k]==='object'&&!Array.isArray(st[k])) known(st[k], keys, `TEXT ${k}`);
    return st; };

  // ---------- shapes of a whole text: arch, curve, perspective, wave, one variation per letter ----------
  // long edges cut before a bend, or they stay straight
  const fine=(ring, step)=>ring.flatMap((a,i)=>{ const b=ring[(i+1)%ring.length], n=Math.max(1, Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1])/step)); return Array.from({length:n}, (_,k)=>[a[0]+(b[0]-a[0])*k/n, a[1]+(b[1]-a[1])*k/n]); });
  // warp(layout, {arch: degrees (letters bent), curve: degrees (letters upright on the arc), perspective: width of the top / bottom,
  //   wave: cap heights | {amp, len, phase}, vary: 0..1 | {seed, turn, size, rise}}) -> new layout
  function warp(L, o={}){
    known(o, ['arch', 'curve', 'perspective', 'wave', 'vary'], 'TEXT warp');
    const s=L.size, b=bounds(L.shapes), mid=(b.y0+b.y1)/2, cx=(b.x0+b.x1)/2;
    let glyphs=L.glyphs.map(g=>({...g}));
    const was=glyphs.map(g=>bounds(g.shapes));
    if(o.vary&&typeof o.vary==='object') known(o.vary, ['seed', 'turn', 'size', 'rise'], 'TEXT warp.vary');
    if(o.wave&&typeof o.wave==='object') known(o.wave, ['amp', 'len', 'phase'], 'TEXT warp.wave');
    if(o.vary){ const v=typeof o.vary==='number'?{turn:14*o.vary, size:0.3*o.vary, rise:0.22*o.vary}:{seed:1, turn:8, size:0.16, rise:0.12, ...o.vary}, seedN=v.seed===undefined?1:v.seed;
      glyphs.forEach(g=>{ const r=k=>hash3(seedN*31+1, g.i+7, k*13)*2-1, q=bounds(g.shapes), px=(q.x0+q.x1)/2, py=g.y, a=r(1)*v.turn*Math.PI/180, f=1+r(2)*v.size, dy=r(3)*v.rise*s;
        g.shapes=map(g.shapes, ([x,y])=>{ const X=(x-px)*f, Y=(y-py)*f; return [px+X*Math.cos(a)-Y*Math.sin(a), py+dy+X*Math.sin(a)+Y*Math.cos(a)]; }); });
      // a turned or grown letter keeps the space it had with its neighbour (word spaces too): no letter runs into the next
      const lines={}; let prev=null;
      glyphs.forEach((g,i)=>{ if(!g.shapes.length) return; if(!lines[g.line]){ lines[g.line]={ids:[], grown:0}; prev=null; }
        const q=bounds(g.shapes), d=prev?prev.x1+Math.max(was[i].x0-was[prev.i].x1, 0.03*s)-q.x0:0; if(d) g.shapes=map(g.shapes, ([x,y])=>[x+d, y]);
        prev={i, x1:q.x1+d}; lines[g.line].ids.push(i); lines[g.line].grown=prev.x1-was[i].x1; });
      for(const l of Object.values(lines)) for(const i of l.ids) glyphs[i].shapes=map(glyphs[i].shapes, ([x,y])=>[x-l.grown/2, y]); }
    const bend=o.arch||o.curve, deform=(f)=>{ for(const g of glyphs) g.shapes=g.shapes.map(q=>mapShape({pts:fine(q.pts, 0.05*s), holes:q.holes.map(h=>fine(h, 0.05*s))}, f)); };
    if(bend){ const A=bend*Math.PI/180, R=Math.max(b.w, 1e-3)/A, at=(x,y)=>{ const a=(x-cx)/R; return [cx+(R+y-mid)*Math.sin(a), mid-R+(R+y-mid)*Math.cos(a)]; };
      if(o.arch) deform(([x,y])=>at(x, y));
      else for(const g of glyphs){ const q=bounds(g.shapes), px=(q.x0+q.x1)/2, a=(px-cx)/R, P=at(px, mid);
        g.shapes=map(g.shapes, ([x,y])=>{ const X=x-px, Y=y-mid; return [P[0]+X*Math.cos(a)+Y*Math.sin(a), P[1]-X*Math.sin(a)+Y*Math.cos(a)]; }); } }
    if(o.perspective){ const f=o.perspective; deform(([x,y])=>{ const t=(y-b.y0)/(b.h||1), k=1+(f-1)*t; return [cx+(x-cx)*k, y]; }); }
    if(o.wave){ const w=typeof o.wave==='number'?{amp:o.wave}:o.wave, amp=(w.amp===undefined?0.18:w.amp)*s, len=(w.len||4)*s; deform(([x,y])=>[x, y+amp*Math.sin((x-b.x0)/len*2*Math.PI+(w.phase||0))]); }
    return {...L, glyphs, shapes:glyphs.flatMap(g=>g.shapes)};
  }

  // ---------- icons drawn by code (100 x 100, y down, even-odd) ----------
  const gear=()=>{ let d=''; for(let i=0;i<8;i++) for(const [a,r] of [[-15,36],[-9,48],[9,48],[15,36]]){ const t=(i*45+a)*Math.PI/180; d+=`${d?'L':'M'}${(50+r*Math.cos(t)).toFixed(1)} ${(50+r*Math.sin(t)).toFixed(1)}`; } return d+'ZM66 50A16 16 0 1 0 34 50A16 16 0 1 0 66 50Z'; };
  const ICONS={
    coin:'M96 50A46 46 0 1 0 4 50A46 46 0 1 0 96 50ZM84 50A34 34 0 1 0 16 50A34 34 0 1 0 84 50ZM50 24L58 50L50 76L42 50Z',
    heart:'M50 92C20 70 4 52 4 33C4 18 15 8 28 8C38 8 46 14 50 23C54 14 62 8 72 8C85 8 96 18 96 33C96 52 80 70 50 92Z',
    sword:'M80 4L96 4L96 20L48 68L58 78L50 86L37 73L22 88C24 96 14 100 8 94C2 88 6 78 14 80L29 65L16 52L24 44L34 54Z',
    shield:'M50 3L92 18V48C92 72 74 88 50 97C26 88 8 72 8 48V18ZM50 16L20 27V48C20 65 33 76 50 84Z',
    gear:gear(),
    lock:'M24 42V30C24 14 35 4 50 4S76 14 76 30V42H84V96H16V42ZM36 42H64V30C64 21 58 16 50 16S36 21 36 30ZM50 57A9 9 0 0 0 45 73L43 83H57L55 73A9 9 0 0 0 50 57Z',
    star:'M50 3L62 36L97 37L69 59L79 93L50 73L21 93L31 59L3 37L38 36Z',
    bag:'M34 26L28 8H72L66 26C84 36 94 58 94 74C94 90 80 96 50 96S6 90 6 74C6 58 16 36 34 26ZM34 34H66V42H34Z',
    map:'M4 18L34 6L66 18L96 6V82L66 94L34 82L4 94ZM31 18L13 25V80L31 73ZM69 27V82L87 75V20Z',
    arrow:'M6 38H54V16L96 50L54 84V62H6Z',
    gem:'M26 12H74L96 36L50 94L4 36ZM30 22L18 34H36ZM45 22L40 34H60L55 22ZM70 22L64 34H82Z',
    potion:'M38 4H62V14H58V32L84 74C92 88 84 96 70 96H30C16 96 8 88 16 74L42 32V14H38ZM34 62L24 78C21 84 24 86 30 86H70C76 86 79 84 76 78L66 62Z',
    bolt:'M58 2L16 58H44L34 98L86 38H54Z',
    key:'M32 30A26 26 0 1 0 32.1 30ZM32 45A11 11 0 1 1 31.9 45ZM52 49H96V63H90V76H78V63H72V72H60V63H52Z',
    check:'M6 52L20 38L40 58L80 16L94 30L40 86Z',
    cross:'M20 6L50 36L80 6L94 20L64 50L94 80L80 94L50 64L20 94L6 80L36 50L6 20Z',
    play:'M18 6L92 50L18 94Z',
    pause:'M18 8H40V92H18ZM60 8H82V92H60Z',
    home:'M50 6L96 48H84V94H60V66H40V94H16V48H4Z',
    user:'M72 28A22 22 0 1 0 28 28A22 22 0 1 0 72 28ZM8 96C8 68 26 56 50 56S92 68 92 96Z',
    bell:'M50 4C55 4 58 7 58 12C73 16 80 30 80 46C80 66 86 72 92 76V82H8V76C14 72 20 66 20 46C20 30 27 16 42 12C42 7 45 4 50 4ZM39 87H61C59 99 41 99 39 87Z',
    flame:'M52 3C55 24 82 36 82 65C82 84 68 96 50 96S18 84 18 65C18 52 25 44 32 37C33 48 38 53 44 54C39 36 42 18 52 3ZM50 90C60 90 66 83 66 74C66 64 56 58 54 48C50 62 36 64 36 76C36 84 41 90 50 90Z',
  };
  // icon(name, size) -> shapes centred on the origin, height `size`: any use a letter has (paint, box, extrude)
  function icon(name, size=1){
    const d=ICONS[name]; if(!d) throw new Error(`no icon '${name}': write one of ${Object.keys(ICONS).join(' ')}`);
    let g=cache.get('icon:'+name);
    if(!g){ const c=canvas(408, 408), x=ctxOf(c); x.translate(4, 4); x.scale(4, 4); x.fillStyle='#fff'; x.fill(new Path2D(d), 'evenodd'); g=map(trace(c), ([a,b])=>[(a-204)/400, (b-204)/400]); cache.set('icon:'+name, g); }
    return map(g, p=>[p[0]*size, p[1]*size]);
  }
  const iconSVG=(name, size=34)=>{ if(!ICONS[name]) icon(name); return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="currentColor"><path fill-rule="evenodd" d="${ICONS[name]}"/></svg>`; };

  // ---------- painting flat letters: distance field, then one pass over the pixels ----------
  // squared distance to the nearest zero of f, one line (lower envelope of parabolas)
  function edt1(f, n, d, v, z){ let k=0; v[0]=0; z[0]=-1e20; z[1]=1e20;
    for(let q=1;q<n;q++){ let s=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*q-2*v[k]); while(s<=z[k]){ k--; s=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*q-2*v[k]); } k++; v[k]=q; z[k]=s; z[k+1]=1e20; }
    k=0; for(let q=0;q<n;q++){ while(z[k+1]<q) k++; d[q]=(q-v[k])*(q-v[k])+f[v[k]]; } }
  // distance in pixels from each pixel to the shape (out=true) or to its outside (out=false); the alpha of the edge places it between pixels
  function distance(A, W, H, out){
    const g=new Float32Array(W*H), n=Math.max(W, H), f=new Float64Array(n), d=new Float64Array(n), v=new Int32Array(n), z=new Float64Array(n+1);
    for(let i=0;i<g.length;i++){ const a=out?A[i]/255:1-A[i]/255; g[i]=a>=1?0:a<=0?1e12:Math.max(0, 0.5-a)**2; }
    for(let x=0;x<W;x++){ for(let y=0;y<H;y++) f[y]=g[y*W+x]; edt1(f, H, d, v, z); for(let y=0;y<H;y++) g[y*W+x]=d[y]; }
    for(let y=0;y<H;y++){ for(let x=0;x<W;x++) f[x]=g[y*W+x]; edt1(f, W, d, v, z); for(let x=0;x<W;x++) g[y*W+x]=Math.sqrt(d[x]); }
    return g;
  }
  const smooth=(a,b,x)=>{ const t=Math.max(0, Math.min(1, (x-a)/(b-a))); return t*t*(3-2*t); };
  const STYLE=['font','weight','style','track','align','line','whole','warp','px','fill','material','outline','glow','inner','shadow','bevel','wear','seed','scale','opacity','wrap','valign','fit','size'];
  const SUB={fill:['image','noise','scale'], outline:['w','color'], glow:['r','color','a'], inner:['r','color','a'], shadow:['x','y','blur','color','a'], bevel:['w','depth','profile']};

  // paint(layout | shapes, style) -> {canvas, ox, oy, k}: the unit point (x, y) is the pixel (ox+x*k, oy-y*k)
  // style: {px: cap height in pixels (160), fill: '#hex' | ['#top', …, '#bottom'] | {image} | {noise: ['#a', '#b'], scale} | material name,
  //   material: name, bevel: cap heights | {w, depth, profile: round|chisel}, outline: {w, color}, glow: {r, color, a}, inner: {r, color},
  //   shadow: {x, y, blur, color, a}, wear: 0..1, seed, scale (of the texture), opacity}
  function paint(src, st={}){
    st=styleOf(st);
    const shapesIn=Array.isArray(src)?src:src.shapes, unit=Array.isArray(src)?1:src.size, b=bounds(shapesIn), k=(st.px||160)/unit, px=st.px||160, seedN=st.seed===undefined?1:st.seed;
    let fill=st.fill, name=st.material;
    if(typeof fill==='string'&&(MATERIALS[fill]||!CSS.supports('color', fill))){
      if(!MATERIALS[fill]) throw new Error(`TEXT fill: '${fill}' is not a colour or a material: write '#hex' or one of ${Object.keys(MATERIALS).join(' ')}`);
      name=fill; fill=undefined; }
    const M=name?MATERIALS[name]:null; if(name&&!M) throw new Error(`no material '${name}': write one of ${Object.keys(MATERIALS).join(' ')}`);
    const look=M?M.look:{}, neon=look.neon?look.neon*px:0;
    const ol=st.outline?{w:0.05, color:'#111111', ...st.outline}:null, gl=st.glow||neon?{r:neon?0.2:0.25, a:neon?0.5:0.85, color:neon?(Array.isArray(fill)?fill[0]:fill||'#4ff2ff'):'#ffd27a', ...st.glow}:null;
    const inner=st.inner?{r:0.1, color:'#ffffff', a:0.8, ...st.inner}:null, sh=st.shadow?{x:0.04, y:0.07, blur:0.08, color:'#000000', a:0.55, ...st.shadow}:null;
    const bev=st.bevel===undefined?(look.bevel?{w:look.bevel, depth:look.depth, profile:look.profile}:null):st.bevel?{w:0.08, depth:1.3, profile:'round', ...(typeof st.bevel==='number'?{w:st.bevel}:st.bevel)}:null;
    const pad=Math.ceil(px*Math.max(ol?ol.w:0, gl?gl.r*1.3:0, sh?sh.blur+Math.max(Math.abs(sh.x), Math.abs(sh.y)):0, 0.02))+4;
    const W=Math.ceil(b.w*k)+pad*2, H=Math.ceil(b.h*k)+pad*2, ox=pad-b.x0*k, oy=pad+b.y1*k;
    if(!(W>0&&H>0)||W*H>2.4e7) throw new Error(`TEXT paint: ${W} x ${H} pixels: give a smaller px`);
    const c=canvas(W, H), x=ctxOf(c); x.fillStyle='#fff'; x.beginPath();
    for(const s of shapesIn) for(const r of [s.pts, ...s.holes]){ r.forEach((p,i)=>x[i?'lineTo':'moveTo'](ox+p[0]*k, oy-p[1]*k)); x.closePath(); }
    x.fill('nonzero');
    const img=x.getImageData(0, 0, W, H), D=img.data, A=new Uint8Array(W*H); for(let i=0;i<A.length;i++) A[i]=D[i*4+3];
    const needIn=bev||inner||st.wear||look.rim!==undefined||neon||look.stitch||look.ragged||look.edge||look.glass, din=needIn?distance(A, W, H, false):null, dout=ol||gl||sh?distance(A, W, H, true):null;
    // the colour of the face: an image / noise drawn once, or a function of the pixel
    let tex=null, face=null; const tile=(st.scale||1)/px;
    if(fill&&fill.image){ const im=fill.image, t=canvas(W, H), g=ctxOf(t), iw=im.naturalWidth||im.width, ih=im.naturalHeight||im.height, bw=b.w*k, bh=b.h*k, f=Math.max(bw/iw, bh/ih)*(st.scale||1);
      g.drawImage(im, pad+(bw-iw*f)/2, pad+(bh-ih*f)/2, iw*f, ih*f); tex=g.getImageData(0, 0, W, H).data; t.width=0; }
    else if(fill&&fill.noise){ const C=fill.noise.map(c=>color(c, 'TEXT fill.noise')), f=(fill.scale||2.5)/px; face=(X,Y)=>{ const t=Math.max(0, Math.min(1, (fbm(X*f, Y*f, seedN*3.7, 4)-0.5)*2.6+0.5))*(C.length-1), i=Math.min(C.length-2, t|0), u=t-i; return [0,1,2,3].map(j=>C[i][j]+(C[i+1][j]-C[i][j])*u); }; }
    else if(Array.isArray(fill)){ const C=fill.map(c=>color(c, 'TEXT fill')); face=(X,Y)=>{ const t=Math.max(0, Math.min(1, (Y-pad)/(H-pad*2)))*(C.length-1), i=Math.min(C.length-2, t|0), u=t-i; return [0,1,2,3].map(j=>C[i][j]+(C[i+1][j]-C[i][j])*u); }; }
    else if(typeof fill==='string'&&!neon){ const C=color(fill, 'TEXT fill'); face=()=>C; }
    else if(M){ face=(X,Y)=>M.tex((X-ox)*tile, (oy-Y)*tile, seedN); }
    else { const C=color('#f2ede3'); face=()=>C; }
    // heights of the bevel, smoothed: the raw distance makes facets
    let hgt=null; const bw=bev?Math.max(2, bev.w*px):0;
    if(bev){ hgt=new Float32Array(W*H); const tmp=new Float32Array(W*H), chisel=bev.profile==='chisel', r=Math.max(1, Math.round(bw*(chisel?0.06:0.14)));
      for(let i=0;i<hgt.length;i++){ if(!A[i]) continue; const t=Math.min(1, din[i]/bw); hgt[i]=(chisel?t:Math.sqrt(1-(1-t)*(1-t)))*bw; }
      const blur=(s,d,n,m,step,line)=>{ for(let j=0;j<m;j++){ const o0=j*line; let sum=0; for(let i=-r;i<=r;i++) sum+=s[o0+Math.max(0, i)*step]; for(let i=0;i<n;i++){ d[o0+i*step]=sum/(2*r+1); sum+=s[o0+Math.min(n-1, i+r+1)*step]-s[o0+Math.max(0, i-r)*step]; } } };
      blur(hgt, tmp, W, H, 1, W); blur(tmp, hgt, H, W, W, 1); }
    const env=look.env, emit=look.emit, spec=look.spec===undefined?(bev?0.5:0):look.spec, gloss=look.gloss||30, depth=bev?(bev.depth||1.3):0;
    const CO=ol?color(ol.color, 'TEXT outline.color'):null, CG=gl?color(gl.color, 'TEXT glow.color'):null, CI=inner?color(inner.color, 'TEXT inner.color'):null, CS=sh?color(sh.color, 'TEXT shadow.color'):null, out=new Uint8ClampedArray(W*H*4);
    const L=[-0.45, 0.62, 0.64], Hl=Math.hypot(L[0], L[1], L[2]+1), Hv=[L[0]/Hl, L[1]/Hl, (L[2]+1)/Hl], wearF=14/px;
    for(let y=0;y<H;y++) for(let X=0;X<W;X++){
      const i=y*W+X; let r=0, g=0, bl=0, a=0;
      const over=(C,al)=>{ if(al<=0) return; const q=al+a*(1-al); r=(C[0]*al+r*a*(1-al))/q; g=(C[1]*al+g*a*(1-al))/q; bl=(C[2]*al+bl*a*(1-al))/q; a=q; };
      if(sh){ const sx=X-Math.round(sh.x*px), sy=y-Math.round(sh.y*px), d=sx>=0&&sy>=0&&sx<W&&sy<H?dout[sy*W+sx]:1e9, sb=sh.blur*px+1; over(CS, CS[3]*sh.a*(1-smooth(-sb, sb, d-(ol?ol.w*px:0)))); }
      if(gl){ const d=Math.max(0, dout[i]-(ol?ol.w*px:0)), t=d/(gl.r*px); if(t<1.3) over(CG, CG[3]*gl.a*Math.exp(-t*t*3.2)); }
      if(ol) over(CO, CO[3]*Math.max(0, Math.min(1, ol.w*px+0.5-dout[i])));
      let cover=A[i]/255;
      if(cover>0&&(st.wear||look.ragged)){ const Xu=(X-ox)*wearF, Yu=(y-oy)*wearF;
        if(st.wear){ const n=fbm(Xu*0.55, Yu*0.55, seedN*9.1, 4), edge=1-Math.min(1, din[i]/(px*0.09)), hole=fbm(Xu*1.9, Yu*1.9, seedN*5.3, 3); cover*=1-smooth(0.66-st.wear*0.3, 0.7-st.wear*0.3, n*0.55+edge*0.34); cover*=1-smooth(0.8-st.wear*0.16, 0.83-st.wear*0.16, hole); }
        if(look.ragged) cover*=Math.max(0, Math.min(1, din[i]-fbm(Xu*4, Yu*4, seedN, 3)*look.ragged*px*2+1)); }
      if(cover>0){
        let col, fa=1, al=look.alpha===undefined?1:look.alpha;
        if(neon){ // a glass tube along the outline: white core, colour around, the inside barely lit
          const d=din[i], core=Math.exp(-(((d-neon*1.1)/(neon*0.45))**2)), halo=Math.exp(-(((d-neon*1.1)/(neon*1.3))**2));
          col=[0,1,2].map(j=>CG[j]+(255-CG[j])*core*0.92); al=Math.max(0.1, Math.min(1, halo+core)); }
        else {
          col=tex?[tex[i*4], tex[i*4+1], tex[i*4+2]]:face(X, y); if(col.length>3) fa=col[3];
          if(look.gain&&!st.fill) col=[col[0]*look.gain, col[1]*look.gain, col[2]*look.gain];
          let nx=0, ny=0, nz=1;
          if(hgt){ const l=X>0?hgt[i-1]:0, rr=X<W-1?hgt[i+1]:0, u=y>0?hgt[i-W]:0, dn=y<H-1?hgt[i+W]:0; nx=(l-rr)*0.5*depth; ny=(dn-u)*0.5*depth; }
          if(look.bump){ const f=26/px, h0=fbm(X*f, y*f, seedN, 3); nx+=(h0-fbm((X+2)*f, y*f, seedN, 3))*look.bump*9; ny+=(fbm(X*f, (y+2)*f, seedN, 3)-h0)*look.bump*9; }
          if(nx||ny){ const n=Math.hypot(nx, ny, 1); nx/=n; ny/=n; nz=1/n; }
          const dif=nx*L[0]+ny*L[1]+nz*L[2], sp=spec?Math.pow(Math.max(0, nx*Hv[0]+ny*Hv[1]+nz*Hv[2]), gloss)*spec*(nx||ny?1:0.15):0;
          if(env&&look.alpha===undefined){ // metal: it shows what is around it, the sky above, the dark horizon, the warm floor
            const v=(y-pad)/(H-pad*2), e=env(0.08+v*0.5-ny*0.55+nx*0.18+(look.brush?(vnoise(X*0.9/px*3, y/px*150, seedN)-0.5)*look.brush:0)+(vnoise(X/px*1.6, y/px*1.6, seedN+3)-0.5)*0.22);
            const grime=0.86+0.28*col[0]/255, lit=(0.72+0.45*Math.max(0, dif))*(st.fill?1:grime);
            col=st.fill?[0,1,2].map(j=>col[j]*e[j]/255*1.35*lit+sp*255):[e[0]*lit+sp*255, e[1]*lit+sp*245, e[2]*lit+sp*225]; }
          else if(bev||look.bump){ const lit=emit?1:0.42+0.9*Math.max(0, dif); col=[col[0]*lit+sp*255, col[1]*lit+sp*255, col[2]*lit+sp*255]; }
          if(look.rim!==undefined){ const rim=Math.max(0, 1-din[i]/(px*0.09)); al=Math.min(1, al+rim*rim*look.rim+sp);
            col=col.map(v=>v+rim*rim*70); }
          if(look.glass){ // glass: the background through the face, a tinted thickness, two slanted glints, a bright outline
            const thick=Math.max(0, 1-din[i]/(px*0.11))**2, u=((X+y*0.8)/(px*1.3))%1, glint=Math.max(Math.exp(-(((u-0.3)/0.07)**2)), 0.6*Math.exp(-(((u-0.5)/0.025)**2))), line=Math.max(0, Math.min(1, px*0.024+0.5-din[i]));
            const white=Math.min(1, glint*0.85+line+sp); col=col.map((v,j)=>{ const tint=v+([92,180,214][j]-v)*thick; return tint+(255-tint)*white; });
            al=Math.min(1, al+thick*0.5+glint*0.4+line*0.8+sp); }
          if(look.edge){ const q=Math.max(0, Math.min(1, look.edge.w*px+0.5-din[i])); col=col.map((v,j)=>v+(look.edge.c[j]-v)*q); }
          if(look.stitch){ const d=Math.abs(din[i]-px*0.055); if(d<px*0.011&&Math.sin((X+y)*40/px)+Math.sin((X-y)*40/px)>-0.3) col=[236,224,190]; }
          if(inner){ const t=Math.max(0, 1-din[i]/(inner.r*px)), q=t*t*inner.a*CI[3]; col=[0,1,2].map(j=>col[j]+(CI[j]-col[j])*q); }
        }
        over(col, al*cover*(neon?CG[3]:fa));
      }
      out[i*4]=r; out[i*4+1]=g; out[i*4+2]=bl; out[i*4+3]=a*255*(st.opacity===undefined?1:st.opacity);
    }
    x.putImageData(new ImageData(out, W, H), 0, 0);
    return {canvas:c, ox, oy, k};
  }

  // draw(g, str | layout | shapes, x, y, style): painted, its middle on (x, y) of a 2D canvas
  function draw(g, src, x, y, st={}){
    st=styleOf(st);
    let L=typeof src==='string'?layout(src, pick(st)):src; if(st.warp) L=warp(L, st.warp);
    const b=bounds(Array.isArray(L)?L:L.shapes), p=paint(L, st), at=[x-p.ox-(b.x0+b.x1)/2*p.k, y-p.oy+(b.y0+b.y1)/2*p.k];
    g.drawImage(p.canvas, at[0], at[1]); p.canvas.width=0; return {w:b.w*p.k, h:b.h*p.k};
  }
  const pick=st=>({font:st.font, weight:st.weight, style:st.style, track:st.track, align:st.align, line:st.line, whole:st.whole});
  // the text fitted in a box of a 2D canvas: the one call of titles and UI.
  // box(g, str, x, y, w, h, style) (+ {align, valign: top|middle|bottom, wrap: max lines, px: largest cap height}) -> {x, y, w, h, size}
  function box(g, str, x, y, w, h, st={}){
    st=styleOf(st);
    const align=st.align||'center', words=String(str).split(/\s+/).filter(Boolean); let best=null;
    if(!words.length) return {x, y, w:0, h:0, size:0};
    const tries=[String(str)];
    for(let n=2;n<=Math.min(st.wrap||1, words.length);n++){ const target=words.join(' ').length/n, lines=['']; // lines of about the same length
      for(const word of words){ const last=lines[lines.length-1]; if(last&&lines.length<n&&(last.length+1+word.length/2)>target) lines.push(word); else lines[lines.length-1]=last?last+' '+word:word; }
      tries.push(lines.join('\n')); }
    for(const t of tries){ let L=layout(t, pick(st)); if(st.warp) L=warp(L, st.warp); const b=bounds(L.shapes), k=Math.min(w/b.w, h/b.h, st.px||1e9); if(!best||k>best.k*1.05) best={L, b, k}; }
    const {L, b, k}=best, W=b.w*k, H=b.h*k, X=align==='left'?x:align==='right'?x+w-W:x+(w-W)/2, Y=st.valign==='top'?y:st.valign==='bottom'?y+h-H:y+(h-H)/2;
    if(k<10) warn('text-small', `'${str}' has capitals of ${k.toFixed(1)} px in ${w|0} x ${h|0}`, 'give a larger box, shorter words or wrap:2');
    const p=paint(L, {...st, px:k*L.size, warp:undefined}); g.drawImage(p.canvas, X-p.ox-b.x0*p.k, Y-p.oy+b.y1*p.k); p.canvas.width=0;
    return {x:X, y:Y, w:W, h:H, size:k};
  }

  // ---------- in the scene: 3D letters, logo relief, flat decal ----------
  // the picture of a material as a texture of the builder (4 slots), one tile per unit
  function skin(S, name, seedN){
    const id=`mat-${name}-${seedN}`; if(S.textures.some(t=>t.name===id)) return id; if(S.textures.length>=4){ warn('texture-slots', `no free slot for '${name}'`, 'use textured:false or fewer materials'); return null; }
    const n=256, c=canvas(n, n), x=ctxOf(c), img=x.createImageData(n, n), f=MATERIALS[name].tex;
    for(let y=0;y<n;y++) for(let X=0;X<n;X++){ const q=f(X/n, 1-y/n, seedN), i=(y*n+X)*4; img.data[i]=q[0]; img.data[i+1]=q[1]; img.data[i+2]=q[2]; img.data[i+3]=255; }
    x.putImageData(img, 0, 0); S.texture(id, c); return id;
  }
  const SOLID=['font','weight','style','track','align','line','whole','warp','h','depth','bevel','bevelH','profile','steps','grow','material','side','back','textured','seed'];
  // solid(S, str | layout | shapes, o) -> the layout: letters with depth at the current place of the builder, face towards +Z, centred
  // o: {h: cap height in m (1), depth (0.25 h), bevel (0.035 h), profile: round|chamfer|cove|step, material: name | engine material (gold),
  //   side: another one for the walls, textured (the picture of the material on it), back: true|'flat'|false}
  function solid(S, src, o={}){
    known(o, SOLID, 'TEXT solid');
    if(!S.extrude) throw new Error('3D letters need build.js beside render.html');
    for(const k of ['material','side']) if(typeof o[k]==='string'&&o[k][0]!=='#'&&!MATERIALS[o[k]]) o={...o, [k]:colorHex(o[k], `TEXT solid ${k}`)};
    const h=o.h||1, seedN=o.seed===undefined?1:o.seed;
    let L=typeof src==='string'?layout(src, {...pick(o), size:h}):Array.isArray(src)?{glyphs:[{shapes:src}], shapes:src, size:h}:src;
    if(o.warp) L=warp(L, o.warp);
    const mat=m=>{ if(typeof m!=='string') return m; if(!MATERIALS[m]) return colorHex(m, 'TEXT solid material'); const q=matOf(m); return o.textured&&MATERIALS[m].tex?{...q, c:'#ffffff', p:0, tex:skin(S, m, seedN)||undefined}:q; };
    const face=mat(o.material||'gold'), side=o.side?mat(o.side):face, m={front:face, bevel:face, side, back:side};
    // metals keep a flat face and a narrow round edge (read at a glance on heavy letters too), lacquer and glass a wider one;
    // profile 'chamfer' chisels the letter: cut by build.js to each stroke up to a ridge (serif fonts)
    const metal=typeof face==='object'&&face.m>0.3, gloss=o.material==='glass'||(typeof face==='object'&&!!face.coat);
    const profile=o.profile||'round', chisel=profile==='chamfer';
    const E={depth:o.depth===undefined?0.25*h:o.depth, bevel:o.bevel===undefined?(chisel?0.5:metal?0.06:gloss?0.09:0.035)*h:o.bevel,
      bevelH:o.bevelH===undefined?(chisel?0.14*h:undefined):o.bevelH, profile, bevelSteps:o.steps||(metal||gloss?6:3),
      grow:o.grow===undefined?(chisel||metal?0:0.35):o.grow, back:o.back===undefined?'flat':o.back};
    const glass=o.material==='glass'&&S.use; if(glass) S.use('text-glass', 'glass', {ior:1.5, thick:0.8, frost:0.08});
    for(const g of L.glyphs){ if(!g.shapes.length) continue;
      if(g.ch===undefined||o.warp){ S.extrude(g.shapes, m, E); continue; } // bent letters are all different
      const key=['mesh', o.font, o.weight, o.style, g.ch, h, E.depth, E.bevel, E.profile, E.bevelSteps, E.grow, E.back].join('|'); let q=cache.get(key);
      if(!q){ q=extrudeShape(map(g.shapes, p=>[p[0]-g.x, p[1]-g.y]), E); cache.set(key, q); }
      S.at([g.x, g.y, 0], [0, 0, 0], 1, ()=>S.mesh(q, m)); }
    if(glass) S.use('main');
    return L;
  }
  // decal(S, str | layout | shapes | image() result, o): painted flat on a surface facing +Z (wall, sign, screen, paint on a model)
  // o: the style of paint() + {h: height in m of a capital (text) or of the whole logo (1), own: true keeps the colours of the picture, e: emissive}
  function decal(S, src, o={}){
    const {h=1, own, e=0, ...rest}=o, st=styleOf(rest), px=st.px||220;
    if(src&&src.img&&own){ const q=src.box, k=src.img.naturalWidth?src.img.naturalWidth/(src.img.width||src.img.naturalWidth):1, c=canvas(q.w*k, q.h*k), g=ctxOf(c); g.drawImage(src.img, q.x*k, q.y*k, q.w*k, q.h*k, 0, 0, c.width, c.height);
      // an opaque picture keeps its background: cut along the traced outlines (y up, the box of the picture = src.w x src.h)
      const b=bounds(src.shapes), sx=c.width/b.w, sy=c.height/b.h, cut=new Path2D();
      for(const sh of src.shapes) for(const ring of [sh.pts, ...sh.holes]){ ring.forEach(([x,y],i)=>cut[i?'lineTo':'moveTo']((x-b.x0)*sx, c.height-(y-b.y0)*sy)); cut.closePath(); }
      g.globalCompositeOperation='destination-in'; g.fill(cut, 'evenodd');
      S.decal(src.w*h/src.h, h, c, {e, a:st.opacity}); return src; }
    let L=typeof src==='string'?layout(src, pick(st)):src&&src.img?{shapes:src.shapes, size:src.h}:src; if(st.warp) L=warp(L, st.warp);
    const unit=Array.isArray(L)?1:L.size, p=paint(L, {...st, warp:undefined, px}), m=h/unit/p.k; // metres per pixel
    // the middle of the canvas is not the origin of the shapes: moved by their difference
    const u=h/unit;
    S.pushM(M4.T((p.canvas.width/2-p.ox)/p.k*u, (p.oy-p.canvas.height/2)/p.k*u, 0)); S.decal(p.canvas.width*m, p.canvas.height*m, p.canvas, {e}); S.pop();
    return L;
  }

  return {font, layout, shapes, warp, icon, iconSVG, icons:Object.keys(ICONS), paint, draw, box, solid, decal, image, trace, bounds, map, area};
})();
