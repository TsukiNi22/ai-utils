// =====================================================================
//  Output kinds: banner, picture, icon, key art, poster, wallpaper, asset (reference/formats.md; logo: scripts/logo.py).
//  Each format has its exact size, its safe zones and its composition: the camera is reframed from the subject and focal
//  data of the scene, and the lockup of window.BRAND (brand.js of logo.py, in game.js) is written where room was left.
// =====================================================================

// layout: at = where the focal point goes (fractions), fill = diameter of the subject / shorter side, zoom = [min, max]
// of the field of view against the one of the scene, title = {box, lockup, align, scrim: side the picture is darkened on}
const SIDE={at:[0.76,0.52], fill:0.82, zoom:[0.62,1.3], title:{box:[0.05,0.2,0.4,0.6], lockup:'stacked', align:'left', scrim:'left'}};
const STRIP={at:[0.72,0.52], fill:0.9, zoom:[0.55,1.35], title:{box:[0.05,0.2,0.46,0.6], lockup:'horizontal', align:'left', scrim:'left'}};
const WIDE={at:[0.62,0.54], fill:0.62, zoom:[0.85,1.2]};
const CENTRE={at:[0.5,0.5], fill:0.72, zoom:[0.7,1.35]};
const COVER={at:[0.5,0.6], fill:0.86, zoom:[0.6,1.3], title:{box:[0.05,0.04,0.9,0.3], lockup:'stacked', align:'centre', scrim:'top'}};
const CAPSULE={at:[0.5,0.56], fill:0.88, zoom:[0.6,1.3], title:{box:[0.08,0.035,0.84,0.27], lockup:'wordmark', align:'centre', scrim:'top', glow:'255,184,112'}};
const TITLED={at:[0.6,0.5], fill:0.7, zoom:[0.7,1.25], title:{box:[0.05,0.56,0.42,0.38], lockup:'stacked', align:'left', scrim:'left'}};

// centred zone of w x h pixels on a frame of W x H, as fractions
const zone=(name,w,h,W,H)=>({name, x:(1-w/W)/2, y:(1-h/H)/2, w:w/W, h:h/H});
const inset=(name,m)=>({name, x:m, y:m, w:1-2*m, h:1-2*m});

// name: [width, height, layout, safe zones, extra]
const KINDS={
    banner_github:[1280,640,SIDE,[inset('border',0.0625)]],
    banner_readme:[1280,320,STRIP,[inset('margin',0.05)]],
    banner_discord:[960,540,SIDE,[inset('margin',0.06)]],
    banner_youtube:[2560,1440,{...WIDE, at:[0.5,0.83], fill:0.34, title:{box:[0.1985,0.3533,0.603,0.2934], lockup:'horizontal', align:'centre', scrim:null}},
    [zone('text_all_devices',1235,338,2048,1152)]],
    banner_x:[1500,500,{...STRIP, at:[0.5,0.86], fill:0.34, title:{box:[0.23,0.12,0.74,0.64], lockup:'horizontal', align:'centre', scrim:null}},
    [{name:'uncropped',x:0,y:0.12,w:1,h:0.76},{name:'avatar_covers',x:0,y:0.66,w:0.22,h:0.34}]],
    banner_steam_header:[920,430,{...TITLED, at:[0.72,0.5], title:{box:[0.04,0.22,0.44,0.56], lockup:'stacked', align:'left', scrim:'left'}},[inset('margin',0.04)]],
    banner_steam_small:[462,174,{...STRIP, at:[0.5,0.82], fill:0.42, title:{box:[0.03,0.06,0.94,0.58], lockup:'name', align:'centre', scrim:'top'}},[inset('margin',0.03)]],
    banner_steam_main:[1232,706,{...TITLED, at:[0.72,0.46], title:{...TITLED.title, box:[0.04,0.43,0.43,0.53]}},[inset('margin',0.04)]],
    banner_steam_vertical:[748,896,CAPSULE,[inset('margin',0.05)]],
    banner_steam_capsule:[600,900,CAPSULE,[inset('margin',0.05)]],
    banner_steam_hero:[3840,1240,{...WIDE, at:[0.5,0.5]},[zone('safe_area',860,380,3840,1240)]],
    banner_itch:[630,500,{...COVER, at:[0.5,0.65], title:{...COVER.title, box:[0.15,0.06,0.7,0.24], lockup:'horizontal'}},[inset('margin',0.05)]],
    picture:[1920,1080,WIDE,[]],
    picture_square:[2048,2048,CENTRE,[]],
    picture_tall:[1440,2560,{...CENTRE, at:[0.5,0.55], fill:0.9},[]],
    icon_app:[1024,1024,{at:[0.5,0.5], fill:0.92, zoom:[0.12,2], aim:'subject'},[{name:'maskable_circle_box',x:0.1,y:0.1,w:0.8,h:0.8}]],
    icon_play:[512,512,{at:[0.5,0.5], fill:0.92, zoom:[0.12,2], aim:'subject'},[inset('margin',0.1)]],
    keyart:[3840,2160,TITLED,[inset('action',0.05)]],
    keyart_cover:[1600,2400,COVER,[inset('margin',0.05)]],
    poster:[2400,3600,COVER,[inset('print_margin',0.04)]],
    poster_a3:[3508,4961,COVER,[inset('print_margin',0.034)]],
    wallpaper_desktop:[2560,1440,WIDE,[{name:'taskbar_free',x:0,y:0,w:1,h:0.95}]],
    wallpaper_4k:[3840,2160,WIDE,[{name:'taskbar_free',x:0,y:0,w:1,h:0.95}]],
    wallpaper_ultrawide:[3440,1440,{...WIDE, fill:0.7},[zone('16x9',2560,1440,3440,1440)]],
    wallpaper_phone:[1290,2796,{at:[0.5,0.6], fill:0.92, zoom:[0.7,1.5]},[{name:'free_of_clock_and_dock',x:0,y:0.24,w:1,h:0.62}]],
    asset:[1024,1024,{at:[0.5,0.5], fill:0.9, zoom:[0.1,2.5], aim:'subject'},[inset('margin',0.05)],{transparent:true}],
};

// ---------- composition: the position of the camera is kept (no wall crossed), it zooms and turns towards the focal point ----------
function composeCamera(cam, sc, lay, w, h){
    const sub=sc.subject||sc.focal; if(!sub||!cam||cam.ortho) return cam;
    const foc=sc.focal||sub, aim=lay.aim==='subject'?sub.at:lay.aim==='focal'?foc.at:sub.at.map((v,i)=>v*0.4+foc.at[i]*0.6);
    const radius=lay.aim==='focal'?Math.max(foc.r*1.6,sub.r*0.45):sub.r;
    const minus=(a,b)=>a.map((v,i)=>v-b[i]), dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], unit=a=>{ const l=Math.hypot(...a)||1; return a.map(v=>v/l); };
    const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
    const fwd=unit(minus(cam.target,cam.pos)), right=unit(cross3(fwd,[0,1,0])), up=cross3(right,fwd), to=minus(aim,cam.pos), dist=Math.hypot(...to);
    const aspect=w/h, fov0=cam.fov||50, rad=Math.PI/180;
    let fov=2*Math.atan(radius/(dist*lay.fill*Math.min(aspect,1)))/rad;
    fov=Math.min(Math.max(fov,fov0*lay.zoom[0]),Math.min(fov0*lay.zoom[1],100));
    const ty=Math.tan(fov*rad/2), tx=ty*aspect, z=dot3(to,fwd), nx=2*lay.at[0]-1, ny=1-2*lay.at[1];
    return {...cam, fov, target:aim.map((v,i)=>v-right[i]*nx*z*tx-up[i]*ny*z*ty)}; }

// ---------- title: a soft shade behind it, then the lockup of window.BRAND in the biggest size its box takes ----------
function drawScrim(g, side, box, w, h, light){
    const [x,y,bw,bh]=box, c=light?'247,239,226':'10,8,14';
    const ends={left:[0,0,Math.min((x+bw)*1.35,1)*w,0], top:[0,0,0,Math.min((y+bh)*1.45,1)*h], bottom:[0,h,0,Math.max(y-bh*0.6,0)*h]}[side];
    if(!ends) return;
    const gr=g.createLinearGradient(...ends); [[0,0.78],[0.35,0.62],[0.65,0.34],[0.85,0.12],[1,0]].forEach(([s,a])=>gr.addColorStop(s,`rgba(${c},${a})`));
    g.fillStyle=gr; g.fillRect(0,0,w,h); }

function drawLockup(g, brand, name, pal, box, align, glow){
    let L=brand.lockups&&brand.lockups[name], art=BRAND_ART[`${name}_${pal}`];
    const [x,y,w,h]=box, size=art?[art.width,art.height]:L&&[L.w,L.h];
    if(size&&tagShare(brand,name)*size[1]*Math.min(w/size[0], h/size[1])<MIN_TAG&&tagShare(brand,name)){
    if(art) art=BARE[`${name}_${pal}`]||(BARE[`${name}_${pal}`]=noTagline(art,name));
    else L={...L, layers:L.layers.filter(l=>l[0]!=='s')}; }
    if(art){ const soft=!glow&&pal==='dark'&&art.dim; if(soft) glow=WARM; const k=Math.min(w/art.width, h/art.height); g.imageSmoothingQuality='high';
    const to=[align==='centre'?x+(w-art.width*k)/2:x, y+(h-art.height*k)/2, art.width*k, art.height*k];
    if(glow) drawGlow(g, to, glow, soft);
    g.save(); if(glow){ g.filter='brightness(1.4) saturate(1.15)'; g.shadowColor=`rgba(${glow},0.95)`; g.shadowBlur=Math.max(2,w*0.025); g.drawImage(art,...to);
    g.shadowColor='rgba(8,6,12,0.9)'; g.shadowBlur=Math.max(2,w*0.012); }
    g.drawImage(art,...to); g.restore(); return; }
    if(!L){ g.textAlign=align==='centre'?'center':'left'; g.textBaseline='middle'; g.fillStyle='#f7efe2';
    let s=h*0.55; g.font=`800 ${s}px Anton, Montserrat, sans-serif`; const m=g.measureText(brand.name||'').width; if(m>w){ s*=w/m; g.font=`800 ${s}px Anton, Montserrat, sans-serif`; }
    g.fillText(brand.name||'', align==='centre'?x+w/2:x, y+h/2); return; }
    const k=Math.min(w/L.w,h/L.h), colors=(brand.colors||{})[pal]||{};
    g.save(); g.translate(align==='centre'?x+(w-L.w*k)/2:x, y+(h-L.h*k)/2); g.scale(k,k);
    if(brand.shadow!==false&&!brand.panel){ g.shadowColor=pal==='dark'?'rgba(0,0,0,0.45)':'rgba(255,255,255,0.35)';
    g.shadowBlur=Math.max(2,h*0.04); g.shadowOffsetY=Math.max(1,h*0.012); }
    for(const [role,d] of L.layers){ g.fillStyle=colors[role]||'#fff'; g.fill(new Path2D(d)); }
    g.restore(); }

// glow 'r,g,b': a soft light behind the lockup and brighter letters. Set by title.glow, and by default for a rendered
// logo with dim letters (forged) on a dark background
const WARM='255,184,112', DIM=0.38;
function drawGlow(g, box, rgb, soft){
    const [x,y,w,h]=box;
    g.save(); g.translate(x+w/2,y+h/2); g.scale(w*(soft?0.58:0.72),h*(soft?0.72:0.95));
    const gr=g.createRadialGradient(0,0,0,0,0,1); [[0,0.6],[0.45,0.36],[1,0]].forEach(([s,a])=>gr.addColorStop(s,`rgba(${rgb},${soft?a/2:a})`));
    g.fillStyle=gr; g.fillRect(-1,-1,2,2); g.restore(); }

// BRAND.panel = a colour: a flat paper block behind the title instead of the soft shade (print media: linocut, riso...)
function drawPanel(g, side, box, w, h, color){
    const [x,y,bw,bh]=box, m=Math.min(w,h)*0.025;
    const r={left:[0,0,(x+bw)*w+m,h], top:[0,0,w,(y+bh)*h+m], bottom:[0,y*h-m,w,h-y*h+m]}[side];
    if(!r) return;
    g.fillStyle=color; g.fillRect(...r);
    g.fillStyle=(window.BRAND.colors||{}).light?.text||'#1c1720'; const t=Math.max(2,m*0.18);
    if(side==='left') g.fillRect(r[2]-t,0,t,h); else g.fillRect(0,side==='top'?r[3]-t:r[1],w,t); }

// the pixels of a picture, and whether its opaque ones are dim
function pixels(img){
    const c=document.createElement('canvas'); c.width=img.width; c.height=img.height;
    const x=c.getContext('2d', {willReadFrequently:true}); x.drawImage(img,0,0);
    return {c, data:x.getImageData(0,0,c.width,c.height).data}; }
function isDim(data){
    let sum=0, n=0;
    for(let i=0;i<data.length;i+=4*37) if(data[i+3]>200){ sum+=0.2126*data[i]+0.7152*data[i+1]+0.0722*data[i+2]; n++; }
    return n>0 && sum/n/255<DIM; }

// the 'name' lockup: the wordmark without its tagline (the last block of rows, when it is a small one), cut to its ink
function nameOnly(img){
    const {c, data}=pixels(img), W=c.width, H=c.height, blocks=[];
    for(let y=0;y<H;y++){ let ink=false; for(let x=0;x<W&&!ink;x++) ink=data[(y*W+x)*4+3]>200;
    if(ink){ const b=blocks[blocks.length-1]; if(b&&b[1]===y-1) b[1]=y; else blocks.push([y,y]); } }
    const tall=Math.max(...blocks.map(b=>b[1]-b[0]));
    if(blocks.length>1){ const last=blocks[blocks.length-1]; if(last[1]-last[0]<tall*0.45) blocks.pop(); }
    const y0=blocks[0][0], y1=blocks[blocks.length-1][1]+1; let x0=W, x1=0;
    for(let y=y0;y<y1;y++) for(let x=0;x<W;x++) if(data[(y*W+x)*4+3]>200){ x0=Math.min(x0,x); x1=Math.max(x1,x+1); }
    const out=document.createElement('canvas'); out.width=x1-x0; out.height=y1-y0;
    out.getContext('2d').drawImage(c,x0,y0,out.width,out.height,0,0,out.width,out.height);
    out.dim=img.dim; return out; }

// the flat wordmark without its tagline, as a picture
function flatName(brand, pal){
    const L=brand.lockups&&brand.lockups.wordmark; if(!L) return null;
    const c=document.createElement('canvas'), k=1600/L.w; c.width=1600; c.height=Math.ceil(L.h*k);
    const g=c.getContext('2d'), colors=(brand.colors||{})[pal]||{}; g.scale(k,k);
    for(const [role,d] of L.layers) if(role!=='s'){ g.fillStyle=colors[role]||'#fff'; g.fill(new Path2D(d)); }
    return nameOnly(c); }

// a tagline whose letters would be under MIN_TAG pixels is dropped, on any format
const MIN_TAG=10, TAGS={}, BARE={};
// height of the tagline against the height of its lockup, read on the flat paths
function tagShare(brand, name){
    if(name in TAGS) return TAGS[name];
    const L=brand.lockups&&brand.lockups[name]; if(!L||!L.layers.some(l=>l[0]==='s')) return TAGS[name]=0;
    const c=document.createElement('canvas'); c.width=Math.ceil(L.w); c.height=Math.ceil(L.h);
    const g=c.getContext('2d'); for(const [role,d] of L.layers) if(role==='s') g.fill(new Path2D(d));
    const data=g.getImageData(0,0,c.width,c.height).data; let rows=0;
    for(let y=0;y<c.height;y++) for(let x=0;x<c.width;x++) if(data[(y*c.width+x)*4+3]>127){ rows++; break; }
    return TAGS[name]=rows/L.h; }

// a rendered lockup without its tagline: the last row block of the text, which the horizontal one holds beside the emblem
function noTagline(img, name){
    const {c, data}=pixels(img), W=c.width, H=c.height, ink=(x,y)=>data[(y*W+x)*4+3]>200;
    let left=0;
    if(name==='horizontal'){ const col=x=>{ for(let y=0;y<H;y++) if(ink(x,y)) return true; return false; };
    let x=0; while(x<W&&!col(x)) x++; while(x<W&&col(x)) x++; left=x; }
    const blocks=[];
    for(let y=0;y<H;y++){ let any=false; for(let x=left;x<W&&!any;x++) any=ink(x,y);
    if(any){ const b=blocks[blocks.length-1]; if(b&&b[1]===y-1) b[1]=y; else blocks.push([y,y]); } }
    if(blocks.length<2) return img;
    const [a,b]=blocks.slice(-2), from=Math.floor((a[1]+b[0])/2);
    c.getContext('2d').clearRect(left,from,W-left,H-from);
    c.dim=img.dim; return c; }

// a rendered logo (forged, 3d, painted, drawn) comes as pictures in BRAND.art: decoded before the overlay draws them
const BRAND_ART={};
async function loadBrandArt(){
    const brand=window.BRAND; if(!brand) return;
    for(const [key,url] of Object.entries(brand.art||{})){
    if(!BRAND_ART[key]){ const img=new Image(); img.src=url; await img.decode(); img.dim=isDim(pixels(img).data); BRAND_ART[key]=img; } }
    for(const pal of ['dark','light']){ const key=`name_${pal}`; if(BRAND_ART[key]) continue;
    const word=BRAND_ART[`wordmark_${pal}`], art=word?nameOnly(word):flatName(brand, pal);
    if(art) BRAND_ART[key]=art; } }

for(const [name,[w,h,layout,safe,extra]] of Object.entries(KINDS)){
    registerFormat(name,{w, h, hud:false, safe, ...(extra||{}),
    // a scene may override its composition: sc.compose = {[format]: {at, fill, zoom, title}}
    async setup({P, sc, w:W, h:H}){ await loadBrandArt(); const lay={...layout, ...((sc.compose||{})[name]||{})}; return {...P, cam:composeCamera(P.cam, sc, lay, W, H)}; },
    overlay(g, info){ const brand=window.BRAND, lay={...layout, ...((info.sc.compose||{})[name]||{})}, t=lay.title;
      if(!brand||!t) return;
      const box=[t.box[0]*info.w, t.box[1]*info.h, t.box[2]*info.w, t.box[3]*info.h], light=brand.theme==='light';
      if(brand.panel) drawPanel(g, t.scrim, t.box, info.w, info.h, brand.panel);
      else drawScrim(g, t.scrim, t.box, info.w, info.h, light);
      drawLockup(g, brand, t.lockup, light?'light':'dark', box, t.align, t.glow); }});
}

// ---------- a model alone, for the asset kind: SCENES.lantern = assetScene(S => ..., {at, r}) ----------
function assetScene(build, subject, view={}){
    return ()=>{ const S=new Builder(), at=subject.at, d=subject.r*5.2, a=(view.yaw===undefined?30:view.yaw)*Math.PI/180;
    const cam={pos:[at[0]+Math.sin(a)*d, at[1]+d*(view.pitch===undefined?0.3:view.pitch), at[2]+Math.cos(a)*d], target:at, fov:26}; S.eye=cam.pos;
    build(S);
    return {S, P:{...LIGHT_PRESETS.studio, style:'real', cam, alpha:true, skyOn:false}, name:view.name||'asset', subject, focal:subject}; }; }
