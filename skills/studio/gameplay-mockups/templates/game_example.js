'use strict';
// Palette, light presets, materials and models of the test game (copy this file as game.js and change it)
const PAL={g1:'#383c43',g2:'#575d66',g3:'#7f868f',g4:'#a9aeb5',g5:'#cdd1d6',blue:'#2f63c2',blueD:'#1a2a4a',
  m1:'#22262c',m2:'#30353c',m3:'#434951',m4:'#5e656f',paint:'#8a6a34',warm:'#ffb25a',cold:'#cfe6ff',led:'#45dcff'};

// ---------- light presets of the realistic style: const P=merge(env('hall'),{cam,...}) ----------
// outside: day sky, sun, haze / hall: dark interior, fog, lamps and emissive panels / studio: neutral key light for
// concept art and model sheets / space: stars, galaxy band, hard sun
function env(zone){
  const R={style:'real',greeble:{k:1,density:1,c1:PAL.warm,c2:PAL.cold}};
  if(zone==='outside') return {...R,bg:{mode:'sky',zenith:[0.22,0.42,0.78],horizon:[0.74,0.82,0.9]},sun:[-0.5,0.55,0.4],sunCol:[1.9,1.75,1.55],
    sky:[0.32,0.4,0.52],gnd:[0.2,0.18,0.15],fog:0.004,fogCol:[0.72,0.8,0.88],ao:{r:0.6,k:0.8},
    grade:{expo:1.0,bloom:0.45,bloomTh:0.95,vig:0.28,con:1.05,sat:1.02,grain:0.015}};
  if(zone==='hall') return {...R,bg:{mode:'solid',color:[0.03,0.033,0.04]},sun:[-0.35,0.8,0.3],sunCol:[0.5,0.5,0.52],
    sky:[0.085,0.095,0.115],gnd:[0.05,0.045,0.04],emisK:2.6,fog:0.014,fogCol:[0.04,0.045,0.052],ao:{r:0.45,k:0.9},
    grade:{expo:1.0,bloom:0.8,bloomTh:0.85,vig:0.45,con:1.1,sat:0.92,grain:0.03}};
  if(zone==='studio') return {...R,bg:{mode:'solid',color:[0.055,0.06,0.07]},sun:[-0.45,0.7,0.55],sunCol:[1.7,1.62,1.5],
    sky:[0.2,0.22,0.26],gnd:[0.07,0.07,0.08],ao:{r:0.12,k:0.8},rim:0.4,
    grade:{expo:1.0,bloom:0.5,vig:0.3,con:1.04,sat:0.97,grain:0.012,ca:0.6}};
  if(zone==='space') return {...R,bg:{mode:'space'},stars:1,space:[0.003,0.0035,0.007],sunDisc:0,
    galaxy:{k:1,n:[0.1,1,0.14],core:[0.85,0.05,-0.5],w:0.12,col:[0.55,0.47,0.38],dust:[0.16,0.1,0.07],galaxies:1},
    sun:[-0.45,0.35,0.85],sunCol:[1.6,1.5,1.4],sky:[0.05,0.055,0.07],gnd:[0.05,0.04,0.03],ao:{r:0.5,k:0.8},
    grade:{expo:1.0,bloom:0.75,bloomTh:0.95,bloomWide:0.35,vig:0.38,con:1.05,grain:0.02,ca:1.2}};
  return R;
}
// a preset then the scene's own settings: the nested objects (grade, greeble, galaxy, ao, bg) are merged key by key
const merge=(a,b)=>{ const o=Object.assign({},a,b); for(const k of ['grade','greeble','galaxy','ao','bg']) if(a[k]&&b[k]) o[k]=Object.assign({},a[k],b[k]); return o; };

// ---------- materials of the game (realistic style; s: pattern size in m, g: grime) ----------
const HULL=(c=PAL.m3,s=0.25,o={})=>GREEBLE(c,{s,g:0.4,...o});            // structure: greeble, rust, tiny lights
const PLATE=(c=PAL.m3,s=1.4,o={})=>METAL(c,{s,g:0.35,r:0.48,m:0.7,...o});  // seamed metal plates
const WORN=(c=PAL.paint,s=0.7,o={})=>PAINT(c,{s,g:0.55,...o});            // old paint of machines and vehicles
const GRATE=(c=PAL.m2,s=0.25)=>({c,r:0.5,m:0.7,p:'grate',s});              // floor grating
const EMI=(c,e=1,a)=>(a===undefined?{c,e}:{c,e,a});                         // light source (a: alpha, for an 'alpha' batch)

// ---------- models ----------
function probe(S){ S.box(1.6,1.8,1.6,PAL.g4,0.07); for(const s of[-1,1]) S.at([s*2.6,0,0],[-15,0,0],1,()=>panelGrid(S,3.4,1.4,6,3,PAL.blue,PAL.blueD)); S.tube([0.8,0,0],[1,0,0],0.04,5,PAL.g5); S.tube([-0.8,0,0],[-1,0,0],0.04,5,PAL.g5); S.at([0,1.1,0],[-25,0,0],1,()=>S.dish(0.8,0.3,12,3,PAL.g5)); }
