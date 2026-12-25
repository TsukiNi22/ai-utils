'use strict';
// =====================================================================
//  materials.js - named materials for text, models and scenes (loaded
//  after engine.js and noise.js). MATERIALS.<name> = {mat, tex, look}
//  - mat: parameters of an engine material ({c, r, m, p, g, s, e, a})
//  - tex(u, v, seed) -> [r, g, b] 0..255, u v in metres (or cap heights)
//  - look: how text.js lights it on flat letters (bevel, reflections…)
// =====================================================================
// any CSS colour (#rgb, #rrggbb, #rrggbbaa, rgb(), hsl(), names) -> [r, g, b 0..255, a 0..1]; `where` names the option in the error
function color(v, where='colour'){
    if(Array.isArray(v)) return v;
    let c=color.seen.get(v); if(c) return c;
    if(typeof v!=='string'||!CSS.supports('color', v)) throw new Error(`${where}: '${v}' is not a colour: write '#hex' (or rgb(), a CSS name)`);
    color.probe=color.probe||Object.assign(document.createElement('canvas'), {width:1, height:1}).getContext('2d', {willReadFrequently:true});
    const g=color.probe; g.clearRect(0, 0, 1, 1); g.fillStyle=v; g.fillRect(0, 0, 1, 1);
    const d=g.getImageData(0, 0, 1, 1).data; c=[d[0], d[1], d[2], d[3]/255]; color.seen.set(v, c); return c;
}
color.seen=new Map();
// the '#rrggbb' of any colour: what the engine reads
const colorHex=(v, where)=>'#'+color(v, where).slice(0, 3).map(n=>n.toString(16).padStart(2,'0')).join('');

const MATERIALS=(()=>{
  const rgb=h=>hex(h).map(v=>v*255);
  // colours along 0..1: ramp('#000', '#888', '#fff') -> t => [r, g, b]
  const ramp=(...cols)=>{ const C=cols.map(rgb); return t=>{ const x=(t<0?0:t>1?1:t)*(C.length-1), i=Math.min(C.length-2, x|0), k=x-i; return C[i].map((v,j)=>v+(C[i+1][j]-v)*k); }; };
  const grain=(c,amp,scale)=>{ const C=rgb(c); return (u,v,seed)=>{ const k=1+(fbm(u*scale, v*scale, seed*7.13+0.5, 3)-0.5)*amp; return [C[0]*k, C[1]*k, C[2]*k]; }; };
  // look: {bevel: width in cap heights, profile: round|chisel|flat, depth, env: reflection ramp, spec, gloss, alpha, rim, neon,
  // edge: {w: cap heights, c: [r, g, b]} line along the outline, gain: brighter pattern, glass: see-through face}
  const metal=(c,env,r,o={})=>({mat:{c, m:1, r}, tex:grain(c, 0.12, 14),
    look:{bevel:0.085, profile:'round', depth:1.4, env:ramp(...env), spec:0.9, gloss:38, brush:0.16, ...o}});
  // the surfaces themselves are the seamless patterns of noise.js (wood marble bricks...): here only how each takes the light
  const surface=(pat,look={},mat={},tex={})=>({mat:{c:PATTERNS[pat].colors[0], r:0.8, ...mat}, tex:patternTex(pat, tex), look:{bevel:0.07, profile:'round', depth:1, spec:0.15, gloss:16, ...look}});
  const M={
    metal: metal('#8d97a3', ['#eef4fb', '#8d99a8', '#2e3540', '#b9b2a4', '#f4efe6'], 0.24),
    chrome:metal('#cfd8e2', ['#ffffff', '#7fa8d8', '#10151f', '#c99b6a', '#fff6e4'], 0.06, {gloss:90, brush:0, depth:1.9}),
    gold:  metal('#d9962a', ['#fff6c8', '#e9b843', '#6e430b', '#e3a92f', '#ffeaa0'], 0.18),
    bronze:metal('#c07a42', ['#f6cfa0', '#b0743c', '#3f2311', '#a8672f', '#e9b37c'], 0.25),
    copper:metal('#a8522c', ['#ffd9c4', '#c8714a', '#4a1a0c', '#b4603a', '#f0a888'], 0.24),
    iron:  metal('#5b5f66', ['#b8bec6', '#666c74', '#22252a', '#6a665f', '#a9a59c'], 0.42, {gloss:14, brush:0.3}),
    glass: {mat:{c:'#cfe8f2', r:0.04, a:0.35}, tex:grain('#d8eef6', 0.06, 2), look:{bevel:0.1, profile:'round', depth:1.6, spec:1, gloss:70, alpha:0.16, glass:true}},
    plastic:{mat:{c:'#e5484d', r:0.3}, tex:()=>rgb('#e5484d'), look:{bevel:0.11, profile:'round', depth:1.2, spec:0.7, gloss:60}},
    lacquer:{mat:{c:'#7a0a12', r:0.5, coat:1}, tex:()=>rgb('#8e1018'), look:{bevel:0.11, profile:'round', depth:1.3, spec:1, gloss:110}},
    velvet:{mat:{c:'#35104f', r:0.95, sheen:1}, tex:grain('#4a1668', 0.3, 30), look:{bevel:0.13, profile:'round', depth:0.7, spec:0.12, gloss:5}},
    neon:  {mat:{c:'#4ff2ff', e:1}, tex:()=>rgb('#4ff2ff'), look:{neon:0.05, alpha:1}},
    ice:   surface('ice', {bevel:0.1, profile:'chisel', depth:1.3, spec:0.9, gloss:44, alpha:0.92, rim:0.35}, {r:0.12, a:0.85}),
    stone: surface('concrete', {profile:'chisel', depth:1.5, spec:0.08, gloss:8, bump:0.5, edge:{w:0.035, c:[226,216,196]}}, {c:'#5f574c', r:0.92}, {scale:0.5, colors:['#5a5349','#878072','#b9ae9b']}),
    marble:surface('marble', {bevel:0.06, depth:0.9, spec:0.55, gloss:50}, {c:'#e9e6df', r:0.2}, {scale:0.2, colors:['#6f7688','#eceae4','#fffdf8']}),
    wood:  surface('wood', {bevel:0.06, spec:0.18, gloss:18}, {r:0.7}),
    fabric:surface('fabric', {bevel:0.12, depth:0.8, spec:0, stitch:true}, {r:0.95}),
    paper: surface('paper', {bevel:0, spec:0, ragged:0.012}, {r:0.9}),
    rust:  surface('rust', {depth:1.1, spec:0.25, gloss:16, bump:0.3, gain:1.3, edge:{w:0.035, c:[247,176,108]}}, {m:0.5, r:0.7}),
    lava:  surface('lava', {bevel:0.08, spec:0.1, emit:true, edge:{w:0.04, c:[255,190,70]}}, {e:0.85}),
    hexes: surface('hexes', {edge:{w:0.035, c:[208,226,244]}}),
  };
  // in 3D a metal tints what it mirrors: a lighter, yellower gold than the painted one, or it reads amber
  M.gold.mat.c='#e6b13a';
  // every other pattern (bricks, leather, camo...) is a material too
  for(const n in PATTERNS) M[n]=M[n]||surface(n);
  return M;
})();
// metals, lacquer and glass need something to mirror: P = {...studio(), cam} of a scene: an environment of the engine
// (studio dark warm room day sunset city forest; 'light' = studio), over = more fields of P.
// style 'real' goes with it: in the default style 'flat' a metal mirrors nothing and reads as painted plastic
function studio(mood, over={}){
    const env=!mood||mood==='light'?'studio':mood;
    // the studio's own fill is dim for metal letters: a key sun and a sky, the other moods bring theirs
    const key=env==='studio'?{sun:[-0.5,0.75,0.6], sunCol:[1.7,1.55,1.35], sky:[0.42,0.5,0.62], gnd:[0.2,0.18,0.16]}:null;
    return {style:'real', env, ...key, ...over};
}

// a material by its name, for an engine call: S.box(1, 1, 1, matOf('gold', {r:0.2}))
function matOf(name, over={}){
    const m=MATERIALS[name]; if(!m) throw new Error(`no material '${name}': write one of ${Object.keys(MATERIALS).join(' ')}`);
    const q={...m.mat, ...over}; if(typeof q.c==='string') q.c=colorHex(q.c, `matOf('${name}') c`); return q;
}
