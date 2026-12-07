// assets.js - outside files for the mockup engine (loaded after engine.js): images, OBJ + MTL, glTF / glb models, Radiance .hdr skies.
// Every loader is async: a scene that uses one is an async function (SCENES.x=async()=>{ ... await loadGLTF('a.glb') ... }),
// render.html waits for it. Paths are relative to render.html (the game folder); keep the files in <game>/assets/.
// Licences: write the source and licence of every file in the brief (CC0 by default, CC-BY only with its credit line).

// ========== raw files ==========
// file:// pages cannot fetch(): XHR works with --allow-file-access-from-files (shoot.py passes it)
function loadFile(url, type='text'){
  return new Promise((ok, ko)=>{ const x=new XMLHttpRequest(); x.open('GET', url); x.responseType=type;
    x.onload=()=>(x.status===0||x.status===200)&&x.response!==null?ok(x.response):ko(new Error(`${url}: HTTP ${x.status}`));
    x.onerror=()=>ko(new Error(`${url}: cannot read (missing file, or no --allow-file-access-from-files)`)); x.send(); });
}
// an image (png / jpg / webp / svg) for S.texture(): texQuad (posters, a backdrop far behind the scene), textured materials, P.hdri {img} (equirect)
function loadImage(url){
  return new Promise((ok, ko)=>{ const im=new Image(); im.onload=()=>ok(im); im.onerror=()=>ko(new Error(`${url}: not an image or missing`)); im.src=url; });
}
const dirOf=url=>url.slice(0, url.lastIndexOf('/')+1);
const srgbOf=c=>c.slice(0, 3).map(v=>Math.pow(Math.max(v, 0), 1/2.2)); // glTF factors are linear, MAT colours are sRGB

// ========== models ==========
// A model = {parts:[{pos Float32Array, nrm (or null), uv (or null), idx Uint32Array, mat {c,e,a,r,m,tex}}], images:{name: Image}, box:[min,max]}

// Wavefront OBJ (+ its MTL): v / vt / vn / f (polygons fanned, negative indices), usemtl, mtllib; Kd Ke d Tr Ns Pm Pr map_Kd
async function loadOBJ(url){
  const text=await loadFile(url), base=dirOf(url), mats={}, images={};
  const lib=text.match(/^mtllib\s+(.+)$/m);
  if(lib){ try{ Object.assign(mats, parseMTL(await loadFile(base+lib[1].trim()))); }catch(e){ console.warn(`OBJ ${url}: ${e.message}, grey material`); } }
  for(const m of Object.values(mats)) if(m.map){ try{ images[m.map]=await loadImage(base+m.map); m.tex=m.map; }catch(e){ console.warn(e.message); } }
  return parseOBJ(text, mats, images);
}
function parseMTL(text){
  const mats={}; let m=null;
  for(const raw of text.split('\n')){ const t=raw.trim().split(/\s+/), k=t[0], v=t.slice(1).map(Number);
    if(k==='newmtl'){ m=mats[t[1]]={c:[0.8, 0.8, 0.8], e:0, a:1, r:0.65, m:0}; continue; }
    if(!m) continue;
    if(k==='Kd') m.c=v.slice(0, 3);
    else if(k==='Ke') m.e=Math.min(Math.max(...v.slice(0, 3)), 1);
    else if(k==='d') m.a=v[0];
    else if(k==='Tr') m.a=1-v[0];
    else if(k==='Ns') m.r=Math.min(Math.max(1-Math.sqrt(v[0]/1000), 0.05), 1);
    else if(k==='Pr') m.r=v[0];
    else if(k==='Pm') m.m=v[0];
    else if(k==='map_Kd') m.map=t[t.length-1]; }
  return mats;
}
function parseOBJ(text, mats={}, images={}){
  const P=[], T=[], N=[], parts={}; let cur='default';
  const part=()=>parts[cur]||(parts[cur]={pos:[], nrm:[], uv:[], idx:[], map:new Map(), mat:mats[cur]||{c:[0.8, 0.8, 0.8]}});
  for(const raw of text.split('\n')){ const t=raw.trim().split(/\s+/), k=t[0];
    if(k==='v') P.push(t.slice(1, 4).map(Number));
    else if(k==='vt') T.push(t.slice(1, 3).map(Number));
    else if(k==='vn') N.push(t.slice(1, 4).map(Number));
    else if(k==='usemtl') cur=t[1];
    else if(k==='f'){ const G=part(), ids=t.slice(1).map(s=>{ let id=G.map.get(s); if(id!==undefined) return id;
        const [a, b, c]=s.split('/').map(x=>x?+x:0), fix=(i, L)=>i<0?L.length+i:i-1;
        id=G.pos.length/3; G.pos.push(...P[fix(a, P)]); G.uv.push(...(b?T[fix(b, T)]:[0, 0])); G.nrm.push(...(c?N[fix(c, N)]:[0, 0, 0])); G.hasN=G.hasN||!!c; G.hasT=G.hasT||!!b;
        G.map.set(s, id); return id; });
      for(let i=1;i+1<ids.length;i++) G.idx.push(ids[0], ids[i], ids[i+1]); } }
  return finishModel(Object.values(parts).filter(g=>g.idx.length).map(g=>({pos:new Float32Array(g.pos), nrm:g.hasN?new Float32Array(g.nrm):null,
    uv:g.hasT?new Float32Array(g.uv):null, idx:new Uint32Array(g.idx), mat:g.mat})), images);
}

// glTF 2.0 (.gltf with its .bin / data URIs, or .glb): the scene graph with node transforms, triangles, POSITION NORMAL TEXCOORD_0,
// pbrMetallicRoughness factors, emissive, alpha, baseColorTexture. Skins, morph targets and animations are not read (static pose).
async function loadGLTF(url){
  let json, bin=null;
  if(/\.glb$/i.test(url)){ const buf=await loadFile(url, 'arraybuffer'), dv=new DataView(buf); if(dv.getUint32(0, true)!==0x46546C67) throw new Error(`${url}: not a glb`);
    let o=12; while(o<buf.byteLength){ const n=dv.getUint32(o, true), ty=dv.getUint32(o+4, true);
      if(ty===0x4E4F534A) json=JSON.parse(new TextDecoder().decode(new Uint8Array(buf, o+8, n))); else if(ty===0x004E4942) bin=buf.slice(o+8, o+8+n); o+=8+n; } }
  else json=JSON.parse(await loadFile(url));
  const base=dirOf(url);
  const buffers=await Promise.all((json.buffers||[]).map((b, i)=>!b.uri?bin:b.uri.startsWith('data:')?fetch(b.uri).then(r=>r.arrayBuffer()):loadFile(base+b.uri, 'arraybuffer')));
  const view=i=>{ const v=json.bufferViews[i]; return {buf:buffers[v.buffer], off:v.byteOffset||0, len:v.byteLength, stride:v.byteStride||0}; };
  const SIZE={SCALAR:1, VEC2:2, VEC3:3, VEC4:4, MAT4:16}, TYPED={5120:Int8Array, 5121:Uint8Array, 5122:Int16Array, 5123:Uint16Array, 5125:Uint32Array, 5126:Float32Array};
  const NORM={5120:127, 5121:255, 5122:32767, 5123:65535};
  const acc=i=>{ const a=json.accessors[i], n=SIZE[a.type], T=TYPED[a.componentType], out=new Float32Array(a.count*n); if(a.bufferView===undefined) return out;
    const v=view(a.bufferView), bpe=T.BYTES_PER_ELEMENT, st=v.stride||n*bpe, dv=new DataView(v.buf, v.off+(a.byteOffset||0)), k=a.normalized?NORM[a.componentType]:1;
    const get={5120:(o)=>dv.getInt8(o), 5121:(o)=>dv.getUint8(o), 5122:(o)=>dv.getInt16(o, true), 5123:(o)=>dv.getUint16(o, true), 5125:(o)=>dv.getUint32(o, true), 5126:(o)=>dv.getFloat32(o, true)}[a.componentType];
    for(let e=0;e<a.count;e++) for(let c=0;c<n;c++) out[e*n+c]=get(e*st+c*bpe)/k; return out; };
  // images: the base colour textures only (the engine has 4 texture slots, the first 4 used ones win)
  const images={}, texName=ti=>{ const t=json.textures&&json.textures[ti]; return t&&t.source!==undefined?`img${t.source}`:null; };
  const used=new Set(); for(const m of json.materials||[]){ const b=m.pbrMetallicRoughness&&m.pbrMetallicRoughness.baseColorTexture; const n=b&&texName(b.index); if(n) used.add(n); }
  for(const n of used){ const im=json.images[+n.slice(3)]; let src=im.uri?(im.uri.startsWith('data:')?im.uri:base+im.uri):null;
    if(!src&&im.bufferView!==undefined){ const v=view(im.bufferView); src=URL.createObjectURL(new Blob([new Uint8Array(v.buf, v.off, v.len)], {type:im.mimeType||'image/png'})); }
    try{ images[n]=await loadImage(src); }catch(e){ console.warn(`glTF ${url}: ${e.message}`); } }
  const mat=mi=>{ const m=(json.materials||[])[mi]||{}, b=m.pbrMetallicRoughness||{}, f=b.baseColorFactor||[1, 1, 1, 1], em=m.emissiveFactor||[0, 0, 0];
    const tex=b.baseColorTexture&&texName(b.baseColorTexture.index);
    return {c:srgbOf(f), a:m.alphaMode==='BLEND'?f[3]:1, r:b.roughnessFactor===undefined?1:b.roughnessFactor, m:b.metallicFactor===undefined?1:b.metallicFactor,
      e:Math.min(Math.max(...em)*(m.extensions&&m.extensions.KHR_materials_emissive_strength?m.extensions.KHR_materials_emissive_strength.emissiveStrength:1), 1),
      tex:tex&&images[tex]?tex:null, glass:!!(m.extensions&&m.extensions.KHR_materials_transmission)}; };
  const local=n=>{ if(n.matrix) return Float32Array.from(n.matrix); const t=n.translation||[0, 0, 0], q=n.rotation||[0, 0, 0, 1], s=n.scale||[1, 1, 1];
    const [x, y, z, w]=q, R=[1-2*(y*y+z*z), 2*(x*y+z*w), 2*(x*z-y*w), 0, 2*(x*y-z*w), 1-2*(x*x+z*z), 2*(y*z+x*w), 0, 2*(x*z+y*w), 2*(y*z-x*w), 1-2*(x*x+y*y), 0];
    const m=M4.I(); for(let c=0;c<3;c++) for(let r=0;r<3;r++) m[c*4+r]=R[c*4+r]*s[c]; m[12]=t[0]; m[13]=t[1]; m[14]=t[2]; return m; };
  const parts=[];
  const walk=(ni, parent)=>{ const n=json.nodes[ni], M=M4.mul(parent, local(n));
    if(n.mesh!==undefined) for(const pr of json.meshes[n.mesh].primitives){ if((pr.mode===undefined?4:pr.mode)!==4||pr.attributes.POSITION===undefined) continue;
      const p0=acc(pr.attributes.POSITION), n0=pr.attributes.NORMAL!==undefined?acc(pr.attributes.NORMAL):null, t0=pr.attributes.TEXCOORD_0!==undefined?acc(pr.attributes.TEXCOORD_0):null;
      const cnt=p0.length/3, pos=new Float32Array(cnt*3), nrm=n0?new Float32Array(cnt*3):null;
      for(let i=0;i<cnt;i++){ const p=M4.xp(M, [p0[i*3], p0[i*3+1], p0[i*3+2]]); pos.set(p, i*3); if(nrm) nrm.set(norm(M4.xv(M, [n0[i*3], n0[i*3+1], n0[i*3+2]])), i*3); }
      const uv=t0?t0.map((v, i)=>i%2?1-v:v):null; // glTF v goes down the image, the engine uploads it flipped
      const idx=pr.indices!==undefined?Uint32Array.from(acc(pr.indices)):Uint32Array.from({length:cnt}, (_, i)=>i);
      if(M4det(M)<0) for(let i=0;i<idx.length;i+=3){ const t=idx[i+1]; idx[i+1]=idx[i+2]; idx[i+2]=t; } // mirrored node: keep the faces outward
      parts.push({pos, nrm, uv, idx, mat:mat(pr.material)}); }
    for(const c of n.children||[]) walk(c, M); };
  const sc=json.scenes?json.scenes[json.scene||0]:{nodes:json.nodes.map((_, i)=>i)};
  for(const r of sc.nodes) walk(r, M4.I());
  return finishModel(parts, images);
}
function M4det(m){ return m[0]*(m[5]*m[10]-m[6]*m[9])-m[4]*(m[1]*m[10]-m[2]*m[9])+m[8]*(m[1]*m[6]-m[2]*m[5]); }
function finishModel(parts, images){
  const lo=[Infinity, Infinity, Infinity], hi=[-Infinity, -Infinity, -Infinity];
  for(const g of parts) for(let i=0;i<g.pos.length;i++){ const k=i%3; if(g.pos[i]<lo[k]) lo[k]=g.pos[i]; if(g.pos[i]>hi[k]) hi[k]=g.pos[i]; }
  return {parts, images, box:[lo, hi], tris:parts.reduce((s, g)=>s+g.idx.length/3, 0)};
}

// Draws a loaded model at the current transform. o: {fit: size of the largest side in m, ground: bottom on y=0 (true with fit),
// center: x/z centred (true with fit), mat: a MAT() for every part (a clay / toon look), tint: colour multiplier, flat: faceted normals,
// smooth: crease angle in degrees for models without normals (60)}. The textures go to S.texture() slots (4 at most).
Builder.prototype.model=function(A, o={}){
  const [lo, hi]=A.box, ext=hi.map((v, i)=>v-lo[i]), k=o.fit?o.fit/Math.max(...ext, 1e-6):(o.scale||1);
  const ctr=[o.center===false||!o.fit&&!o.center?0:(lo[0]+hi[0])/2, (o.ground===false||!o.fit&&!o.ground)?0:lo[1], o.center===false||!o.fit&&!o.center?0:(lo[2]+hi[2])/2];
  for(const [n, im] of Object.entries(A.images)) if(!this.textures.some(t=>t.name===n)) this.texture(n, im);
  this.push([0, 0, 0], [0, 0, 0], k); this.push(ctr.map(v=>-v));
  const M=this.M, sx=Math.hypot(M[0], M[1], M[2]), sy=Math.hypot(M[4], M[5], M[6]), sz=Math.hypot(M[8], M[9], M[10]), B=this.cur;
  for(const g0 of A.parts){ const g=!o.flat&&!g0.nrm?smoothParts(g0, o.smooth||60):g0, m=MAT(o.mat||{...g.mat, c:o.tint?g.mat.c.map((v, i)=>v*(typeof o.tint==='string'?hex(o.tint):o.tint)[i]):g.mat.c});
    if(o.mat&&g0.mat.tex&&o.keepTex) m.tex=g0.mat.tex; const sp=this.special(m), pt=patCode(m), col=m.c;
    const nrm=o.flat?null:g.nrm;
    const W=[]; for(let i=0;i<g.pos.length;i+=3) W.push(M4.xp(M, [g.pos[i], g.pos[i+1], g.pos[i+2]]));
    if(!nrm){ for(let i=0;i<g.idx.length;i+=3){ const [a, b, c]=[g.idx[i], g.idx[i+1], g.idx[i+2]];
        this.triW(W[a], W[b], W[c], m, null, g.uv?[a, b, c].map(j=>[g.uv[j*2], g.uv[j*2+1]]):null); } continue; }
    const base=B.nv;
    for(let i=0, j=0;i<W.length;i++, j+=3){ const n=[nrm[j], nrm[j+1], nrm[j+2]];
      B.vert(W[i], norm(M4.xv(M, [n[0]/sx/sx, n[1]/sy/sy, n[2]/sz/sz])), col, m.e||0, m.a===undefined?1:m.a, g.uv?g.uv[i*2]:0, g.uv?g.uv[i*2+1]:0,
        m.r===undefined?0.65:m.r, m.m||0, pt, m.w||0, sp); }
    for(let i=0;i+2<g.idx.length;i+=3) B.tri(base+g.idx[i], base+g.idx[i+1], base+g.idx[i+2]); }
  this.pop(); this.pop(); return this;
};
// models without normals: every face corner gets its own vertex, normal = the area-weighted mean of the faces around the same position
// that are within the crease angle of this face (hard edges stay hard, curved surfaces are smooth)
function smoothParts(g, crease){
  const cs=Math.cos(crease*Math.PI/180), P=j=>[g.pos[j*3], g.pos[j*3+1], g.pos[j*3+2]], key=j=>P(j).map(v=>v.toFixed(5)).join(',');
  const nf=g.idx.length/3, fn=[], byPos=new Map();
  for(let f=0;f<nf;f++){ const [a, b, c]=[g.idx[f*3], g.idx[f*3+1], g.idx[f*3+2]]; fn.push(cross(sub(P(b), P(a)), sub(P(c), P(a))));
    for(const v of [a, b, c]){ const k=key(v); if(!byPos.has(k)) byPos.set(k, []); byPos.get(k).push(f); } }
  const pos=new Float32Array(nf*9), nrm=new Float32Array(nf*9), uv=g.uv?new Float32Array(nf*6):null;
  for(let f=0;f<nf;f++){ const own=norm(fn[f]);
    for(let c=0;c<3;c++){ const v=g.idx[f*3+c], o=f*3+c; let s=[0, 0, 0];
      for(const k of byPos.get(key(v))) if(dot(norm(fn[k]), own)>=cs) s=add(s, fn[k]);
      pos.set(P(v), o*3); nrm.set(norm(s), o*3); if(uv) uv.set([g.uv[v*2], g.uv[v*2+1]], o*2); } }
  return {pos, nrm, uv, idx:Uint32Array.from({length:nf*3}, (_, i)=>i), mat:g.mat};
}

// ========== skies ==========
// Radiance .hdr (RGBE, flat or RLE): {data Float32Array RGB, w, h} for P.hdri (+ P.hdriRot, P.hdriK); CC0 skies: polyhaven.com
async function loadHDR(url){ return parseHDR(await loadFile(url, 'arraybuffer')); }
function parseHDR(buf){
  const u=new Uint8Array(buf); let o=0, line='';
  const next=()=>{ line=''; while(o<u.length&&u[o]!==10) line+=String.fromCharCode(u[o++]); o++; return line; };
  if(!next().startsWith('#?')) throw new Error('not a Radiance .hdr');
  while(next()!==''){ /* header lines until the empty one */ }
  const sz=next().match(/-Y\s+(\d+)\s+\+X\s+(\d+)/); if(!sz) throw new Error(`.hdr: unsupported orientation '${line}'`);
  const h=+sz[1], w=+sz[2], rgbe=new Uint8Array(w*h*4), sl=new Uint8Array(w*4);
  for(let y=0;y<h;y++){
    if(w>=8&&w<32768&&u[o]===2&&u[o+1]===2&&!(u[o+2]&128)){ o+=4; // new RLE: 4 channels one after the other
      for(let c=0;c<4;c++){ let x=0; while(x<w){ let n=u[o++]; if(n>128){ n-=128; const v=u[o++]; while(n--) sl[(x++)*4+c]=v; } else while(n--) sl[(x++)*4+c]=u[o++]; } }
      rgbe.set(sl, (h-1-y)*w*4); }
    else { rgbe.set(u.subarray(o, o+w*4), (h-1-y)*w*4); o+=w*4; } } // rows stored bottom-up: the sky at v=1 as in the sky shader
  const data=new Float32Array(w*h*3);
  for(let i=0;i<w*h;i++){ const e=rgbe[i*4+3]; if(!e) continue; const f=Math.pow(2, e-136); data[i*3]=rgbe[i*4]*f; data[i*3+1]=rgbe[i*4+1]*f; data[i*3+2]=rgbe[i*4+2]*f; }
  return {data, w, h};
}
