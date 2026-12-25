'use strict';
// =====================================================================
//  Art scenes: subjects that show the natural media and the output kinds (picture, banner, poster, wallpaper...) at their best.
//  Appended after scenes_example.js (same SCENES object). No HUD; clear value groups and one focal area, framed to hold wide
//  (16:9), square and tall (9:16): the focal area stays in the central square.
//
//  Scene keys (fixed, used by the gallery and the other parts): portrait, stilllife, landscape, creature, interior, vehicle,
//  emblem.
//
//  Fields of an art scene, on top of {S, P, name}, read by the media and format passes (world space, metres):
//    subject: {at: [x, y, z], r}   the main subject and its radius: framing, cut-out, the zone painted with care
//    focal:   {at: [x, y, z], r}   the point the eye goes to (inside the subject): the finest strokes, the sharpest edges
//
//  Subject alone (cut-out, asset kind): every art scene also exists as SCENES.<key>_asset - same camera (landscape: moved in on the cabin) and lights, no floor,
//  backdrop or surroundings, transparent background (P.alpha; the file keeps its alpha with --transparent or a transparent format). artAsset(key) builds it; inside a scene, ART_ONLY is then true.
// =====================================================================

const NO_BLUR={focus:1,range:1e4,max:0,sky:0};   // the media read sharp buffers: no lens blur on any art scene
let ART_ONLY=false;                       // true while artAsset builds a scene: the surroundings are left out
function artAsset(id){ return ()=>{ ART_ONLY=true; try{ const sc=SCENES[id](); return {...sc, name:sc.name+' asset', P:{...sc.P, alpha:true, skyOn:false, fog:0, shafts:null, clouds:null}}; } finally{ ART_ONLY=false; } }; }

// a plaster wall: soft mottling painted on a flat sheet (the rock pattern draws stripes on large planes)
function artWall(S,at,w,h,col){ const c=hex(col);
  S.at(at,[0,0,0],1,()=>paintSurf(S,160,120,(u,v)=>[(u-0.5)*w,(v-0.5)*h,0],p=>{ const k=0.82+0.36*fbm(p[0]*3.2,p[1]*3.2,7.7,4); return c.map(q=>q*k); },{c:col,r:0.97},{})); }

// ---------- behind the portrait: a few large quiet shapes - dark drape and shelf on the lit side, a bright window on the shadow side ----------
function artRoom(S){
  const z=-0.85, box=(x,y,w,h,d,m,dz=0)=>S.at([x,y,z+dz],[0,0,0],1,()=>S.box(w,h,d,m,0.008));
  artWall(S,[0,1.5,z-0.08],4,2.6,'#4a453c');
  // window on the right: pale evening sky, frame and one crossbar
  S.at([0.50,1.60,z-0.02],[0,0,0],1,()=>paintSurf(S,30,30,(u,v)=>[(u-0.5)*0.62,(v-0.5)*0.92,0],p=>mixC(mixC([0.86,0.74,0.58],[0.55,0.70,0.80],ramp01(-0.3,0.3,p[1])),mixC([0.30,0.42,0.30],[0.52,0.60,0.40],ramp01(0.35,0.65,fbm(p[0]*16,p[1]*16,1.3,3))),ramp01(0.02,-0.06,p[1]+0.13+(fbm(p[0]*9,p[1]*9,4.2,4)-0.5)*0.55)),{c:'#cfd8dc',e:0.55},{}));
  const frame={c:'#d8cdb4',r:0.6}; for(const x of [0.19,0.50,0.81]) box(x,1.60,0.030,0.95,0.03,frame); for(const y of [1.135,1.68,2.065]) box(0.50,y,0.66,0.030,0.03,frame);
  // drape on the left: tall soft folds
  paintSurf(S,80,40,(u,v)=>{ const x=-0.92+0.44*u; return [x,0.95+1.2*v,z+0.03+0.045*Math.sin(u*27+1.3*Math.sin(u*7))*(1-0.4*v)]; },p=>mixC(hex('#5a2430'),hex('#35141f'),ramp01(1.6,1.0,p[1])),{c:'#5a2430',r:0.9,p:'fabric',s:0.04},{});
  // a shelf with a jar, two books and a trailing plant
  box(-0.34,1.66,0.34,0.025,0.14,{c:'#5c3b22',r:0.5},0.05);
  S.at([-0.40,1.673,z+0.05],[0,0,0],1,()=>S.lathe([[0.001,0],[0.045,0.002],[0.055,0.05],[0.040,0.10],[0.022,0.12],[0.028,0.14],[0.001,0.135]],{c:'#a4603c',r:0.35},{seg:48}));
  box(-0.285,1.733,0.028,0.12,0.09,{c:'#2f4a5e',r:0.7},0.05); box(-0.252,1.723,0.026,0.10,0.09,{c:'#8a7a4a',r:0.7},0.05);
  strand(S,s=>[-0.45+0.022*Math.sin(s*9),1.81-0.29*s,z+0.085],()=>[0,0,1],0.004,0.004,{c:'#3a4a26',r:0.85},{n:40,seg:8,taper:s=>1-0.6*s});
  for(let i=0;i<14;i++) leafBlade(S,[-0.45+rnd(-0.05,0.06),1.80-i*0.020+rnd(-0.02,0.02),z+0.07+rnd(0,0.05)],rnd(0.045,0.075),rnd(0,360),i%2?'#46683a':'#35522e');
}

// ---------- portrait: head and shoulders in three-quarter view, warm key from the left, cool rim light ----------
function artBust(S){
  const skin={c:'#c78d70',r:0.55};
  // neck and the top of the chest, running up inside the head
  paintSurf(S,96,48,(u,v)=>{ const t=u*Math.PI*2, T=[[0,0.120,0.064,-0.050],[0.18,0.094,0.058,-0.040],[0.34,0.068,0.054,-0.028],[0.52,0.054,0.050,-0.019],[0.76,0.050,0.052,-0.011],[1,0.049,0.053,0.000]];
    const [w,d,zc]=keyAt(T,v), sm=0.004*Math.exp(-((Math.sin(t)-0.0)**2)/0.02)*0; return [Math.sin(t)*w,-0.345+0.285*v,zc+Math.cos(t)*(d+sm)]; },
    p=>mixC(hex(skin.c),[0.55,0.33,0.27],0.45*ramp01(-0.125,-0.085,p[1])*ramp01(-0.02,0.01,p[2])),skin,{out:true});
  // coat: sloping shoulders, folds, an open V neckline
  const coat=hex('#2c8289'), coatD=hex('#1a5660');
  const top=t=>{ const f=Math.max(0,Math.cos(t)); return -0.168-0.115*f**6; };          // the neckline: low in front
  const COAT=[[0,0.235,0.125,-0.045],[0.22,0.232,0.115,-0.048],[0.45,0.215,0.100,-0.050],[0.68,0.160,0.082,-0.048],[0.86,0.096,0.068,-0.042],[1,0.060,0.058,-0.034]];
  const coatAt=(u,v)=>{ const t=(u*2-1)*Math.PI, y0=-0.52, y=y0+(top(t)-y0)*v, k=Math.min(1,Math.max(0,(y+0.40)/0.25));
    const [w,d,zc]=keyAt(COAT,k), crease=(q)=>1-2*Math.abs(Math.sin(q/2))**0.6, fold0=0.055*crease(t*7+y*38+2*Math.sin(t*3))*(1-k)+0.035*crease(t*13-y*55+Math.sin(t*5+y*9))*(1-k*0.7)-0.10*Math.exp(-(((Math.abs(t)-1.15-0.6*(-0.28-y))/0.10)**2))*(1-k*0.5), fold=1+fold0*(1-ramp01(0.82,0.97,v));
    return [Math.sign(Math.sin(t))*Math.abs(Math.sin(t))**0.85*w*fold*1.04,y,zc+Math.cos(t)*d*fold*1.06]; };
  paintSurf(S,200,70,coatAt,p=>mixC(coat,coatD,ramp01(-0.24,-0.45,p[1])*0.8),{c:coat,r:0.82,p:'fabric',s:0.05},{out:true});
  // collar: a thick turned-down band following the neckline
  for(const side of [-1,1]) strand(S,q=>{ const t=side*(-0.04+3.22*q), p=coatAt(t/(2*Math.PI)+0.5,0.985); return [p[0]*1.04,p[1]-0.004,p[2]+(Math.cos(t)>0?0.008:-0.004)]; },
    p=>norm([p[0],0.55,p[2]+0.04]),0.032,0.009,{c:'#1f646c',r:0.85,p:'fabric',s:0.05},{n:90,seg:20,taper:q=>0.75+0.25*Math.sin(Math.PI*q)});
  // scarf: a soft cowl wound twice round the neck, its folds running askew, and a falling end
  const silkA=hex('#d69030'), silkB=hex('#9c5418'), silk={c:silkA,r:0.6,p:'fabric',s:0.03};
  const COWL=[[0,0.108,0.092,-0.262],[1,0.116,0.106,-0.232],[2,0.098,0.095,-0.198],[3,0.094,0.091,-0.170],[4,0.074,0.075,-0.140],[5,0.063,0.064,-0.117],[6,0.050,0.054,-0.106],[7,0.042,0.046,-0.118]];
  const fold=(t,v)=>Math.sin(v*31+2.2*Math.sin(t+1.1)+t)*(0.6+0.4*Math.sin(t*3+v*5));
  paintSurf(S,200,110,(u,v)=>{ const t=(u*2-1)*Math.PI, [rx,rz,y]=keyAt(COWL,v*7), f=Math.max(0,Math.cos(t)), env=Math.sin(Math.PI*Math.min(1,v*0.9+0.05));
      const k=1+(0.085*fold(t,v)+0.045*Math.sin(t*7+v*13)*Math.sin(t*2))*env;
      return [Math.sin(t)*rx*k,y+0.012*ramp01(0.3,1,v)-0.038*f*f*(1-v*0.6)+0.006*Math.sin(t*2+v*9),-0.030+0.018*v+Math.cos(t)*rz*k]; },
    p=>{ const t=Math.atan2(p[0],p[2]+0.03); return mixC(silkA,silkB,ramp01(0.1,-0.9,Math.sin((p[1]+0.04*Math.max(0,Math.cos(t))**2)*190+2.2*Math.sin(t+1.1)+t))); },silk,{out:true});
  paintSurf(S,40,80,(u,v)=>{ const q=u*2-1, w=0.030+0.020*v, x=0.020+0.045*v+0.012*Math.sin(v*5)+q*w;
      return [x,-0.194-0.233*v,0.068+0.046*Math.min(1,v*2.2)+0.006*Math.sin(q*7+v*3)*(0.4+v)-0.008*q*q]; },
    p=>mixC(silkA,silkB,ramp01(0.2,0.9,Math.sin(p[0]*260+p[1]*40))*0.6),silk,{});
}
SCENES.portrait=()=>{ seed(61); const S=new Builder(); const at=[0,1.6,0];
  const cam={pos:[0.02,1.565,0.94],target:[0,1.54,0],fov:30}; S.eye=cam.pos;
  S.at(at,[0,0,0],1,()=>artBust(S));
  S.at(at,[5,-24,-8],1,()=>{ portraitHead(S,{skin:'#c78d70',lips:'#a2443f',blush:'#bd6250'}); portraitHair(S,{skin:'#c78d70'});
    // earrings: a small ring and a drop, the bright accent beside the face
    for(const sx of [-1,1]) S.at([sx*0.071,-0.040,-0.004],[0,sx*35,0],1,()=>{ S.torus(0.006,0.0022,0.0022,{c:'#e8b84a',r:0.25,m:0.95},{seg:24,ss:8,p:2});
      S.at([0,-0.016,0],[0,0,0],1,()=>S.ssphere([0.0055,0.009,0.0055],{c:'#2a9c94',r:0.12,m:0.3},20)); }); });
  if(!ART_ONLY) artRoom(S);
  S.light([0.55,1.40,-0.32],'#a8d4ff',0.9,1.6,{size:0.2}); S.light([-0.55,1.38,-0.30],'#ffc58a',0.45,1.5,{size:0.2});   // rims on the shoulders
  S.light([0.65,1.78,-0.45],'#8fc0ff',1.5,3,{size:0.15});
  S.light([0.9,1.35,0.6],'#c98a6a',0.18,4,{size:0.5});
  const P={style:'real',cam,dof:NO_BLUR,bg:{mode:'sky',zenith:[0.035,0.06,0.07],horizon:[0.30,0.27,0.22],below:[0.07,0.055,0.05],sunSize:0},
    sun:[-0.82,0.40,0.42],sunCol:[1.40,1.12,0.90],sky:[0.17,0.21,0.31],gnd:[0.15,0.10,0.08],sunDisc:0,shadowSoft:2.5,
    shadow:{c:[0,1.5,0],r:0.55},ao:{r:0.05,k:0.9},grade:{ca:0,grain:0,con:1.04,sat:1.04,vig:0.3}};
  return {S,P,name:'portrait',subject:{at:[0,1.52,0],r:0.26},focal:{at:[-0.035,1.60,0.075],r:0.07}};
};

// ---------- still life: fruit, bottle, glass of wine, jug and a draped cloth on a table, one window light ----------
const clothFold=(x,v)=>(fbm(x*5,v*6,3.1,2)-0.5)*0.024+0.014*Math.max(0,Math.sin((x*1.3+v*2.1)*7+Math.sin(x*5)))**2*ramp01(0.12,0.4,Math.abs(x))+0.004*Math.sin(x*11+v*4)*ramp01(0.4,0.62,v), clothEdge=x=>0.306+0.008*Math.sin(x*5.3);
const clothY=(x,z)=>{ const L=Math.min(0,z-clothEdge(x)); return 0.752+Math.max(0,clothFold(x,(L+0.55)/0.90))*ramp01(-0.02,-0.2,L); };   // height of the cloth on the table
function artCloth(S){ // the table top at y=0.75, the cloth covering it and falling over the front edge z=0.30
  const linen=hex('#d9d0bc'), stripe=hex('#35536e');
  S.at([0,0.70,-0.06],[0,0,0],1,()=>S.box(1.5,0.08,0.70,{c:'#4a2c18',r:0.45},0.008));
  const at=(u,v)=>{ const x=-0.56+1.12*u, edge=clothEdge(x), L=0.90*v-0.55;   // L: distance past the front edge
    if(L<0) return [x,clothY(x,edge+L),edge+L];
    const a=Math.min(L/0.035,1)*Math.PI/2, drop=L<0.055?0.035*(1-Math.cos(a)):0.035+L-0.055, ph=x*26+2.1*Math.sin(x*9+1)+Math.sin(x*4), fold=Math.cos(ph)*0.028*(0.6+0.8*vnoise(x*6,1,0))+0.008*Math.sin(x*11);
    const k=ramp01(0.0,0.2,L);
    return [x+0.008*Math.sin(x*23+2)*k,0.752-drop,edge+0.035*Math.sin(a)+fold*k]; };
  paintSurf(S,260,110,at,p=>{ const x=p[0], band=Math.max(ramp01(0.006,0.0045,Math.abs(x-0.33)),ramp01(0.0025,0.0015,Math.abs(x-0.352)),ramp01(0.006,0.0045,Math.abs(x+0.40)));
      return mixC(linen,stripe,band); },{c:linen,r:0.9,p:'fabric',s:0.04},{});
}
SCENES.stilllife=()=>{ seed(62); const S=new Builder(); const cam={pos:[0.04,1.17,1.28],target:[0.0,0.815,0.0],fov:28}; S.eye=cam.pos;
  if(!ART_ONLY){ artWall(S,[0,1.1,-0.75],5,3.4,'#3d332b');
  S.at([0,0.33,0],[0,0,0],1,()=>S.box(5,0.04,3,{c:'#1c1410',r:0.9}));
  artCloth(S); }
  // a triangle of overlapping masses: the jug leads, the bottle behind it, fruit and glass stepping down in front
  const bottle=[[0.001,0.004],[0.050,0.006],[0.055,0.02],[0.055,0.195],[0.050,0.222],[0.030,0.248],[0.017,0.272],[0.0155,0.330],[0.019,0.334],[0.019,0.348],[0.014,0.350]];
  S.at([-0.10,0.752,-0.17],[0,0,0],1,()=>{ S.lathe(bottle,{c:'#1f3a22',r:0.08,m:0.25},{seg:64});
    S.at([0,0.11,0],[0,0,0],1,()=>S.lathe([[0.0556,-0.045],[0.0558,0],[0.0556,0.045]],{c:'#d8c79a',r:0.75},{seg:64})); });
  const jug={c:'#2f6a78',r:0.22,m:0.1};
  S.at([0.025,0.752,-0.09],[0,-8,0],1.18,()=>{ S.lathe([[0.001,0],[0.052,0.002],[0.066,0.022],[0.086,0.072],[0.083,0.118],[0.060,0.160],[0.040,0.182],[0.038,0.212],[0.047,0.238],[0.050,0.246],[0.043,0.245],[0.034,0.212]],jug,{seg:64});
    strand(S,artPath([[0.074,0.070,0],[0.110,0.100,0],[0.120,0.160,0],[0.100,0.215,0],[0.062,0.232,0],[0.038,0.222,0]]),()=>[0,0,1],0.012,0.010,jug,{n:48,seg:16,taper:s=>1.2-0.35*Math.sin(Math.PI*s)}); });
  // the glass of wine: an opaque body of wine, the clear bowl round it, a bright rim
  S.at([0.205,0.752,0.060],[0,0,0],1,()=>{ S.lathe([[0.001,0.092],[0.020,0.094],[0.033,0.105],[0.040,0.124],[0.0395,0.136],[0.001,0.136]],{c:'#6c0818',r:0.04,m:0.2},{seg:48});
    S.use('glassware','glass'); S.lathe([[0.001,0.002],[0.036,0.003],[0.035,0.007],[0.006,0.012],[0.0045,0.045],[0.0045,0.080],[0.017,0.090],[0.036,0.102],[0.044,0.126],[0.042,0.158],[0.035,0.186]],
      {c:'#dcf0f4',a:0.14,r:0.02,m:0.02},{seg:64}); S.use('main');
    for(const [y,R] of [[0.186,0.035],[0.004,0.036]]) S.at([0,y,0],[0,0,0],1,()=>S.torus(R,0.0011,0.0011,{c:'#eaf6ff',r:0.05,m:0.6,e:0.25},{seg:96,ss:8})); });
  // fruit
  const put=(x,y,z,ry,rz,fn)=>S.at([x,y,z],[0,ry,rz],1,fn);
  put(-0.075,0.752,0.030,20,0,()=>fruit(S,'apple',0.048,{leaf:true}));
  put(0.010,0.752,0.050,80,-5,()=>fruit(S,'pear',0.044,{}));
  put(-0.155,0.752,-0.050,140,3,()=>fruit(S,'apple',0.040,{col:'#8d9e2a',col2:'#d8b23a'}));
  put(0.082,0.779,0.105,-18,-88,()=>S.at([0,-0.04,0],[0,0,0],1,()=>fruit(S,'lemon',0.031,{})));
  put(0.140,0.752,-0.045,40,0,()=>fruit(S,'orange',0.047,{}));
  put(0.025,0.752,0.155,10,0,()=>fruit(S,'plum',0.024,{}));
  put(0.135,0.752,0.150,200,0,()=>fruit(S,'fig',0.026,{}));
  // grapes: a bunch lying on the cloth, its stem and leaves, a few hanging over the edge
  const grape=()=>({c:shade('#6b2f55',rnd(0.75,1.3)).c,r:0.25,m:0.05}), berry=(x,y,z)=>S.at([x,y,z],[0,0,0],1,()=>S.ssphere([0.0150,0.0170,0.0150],grape(),20));
  for(const [layer,n] of [[0,34],[1,17],[2,6]]) for(let i=0;i<n;i++){ const s=(i+rnd(0.2,0.8))/n, w=0.050*(1-s*0.7)*(1-layer*0.28), x=-0.150+s*0.075+rnd(-w,w), z=0.075+s*0.135+rnd(-w,w)*0.7; berry(x,Math.max(0.766,clothY(x,z)+0.0165)+layer*0.021,z); }
  for(let i=0;i<30;i++){ const s=i/29; berry(-0.084+rnd(-0.036,0.036)*(1-s*0.75),0.762-0.078*s,0.346+rnd(0,0.012)); }
  for(let i=0;i<18;i++) berry(-0.085+rnd(-0.024,0.024),0.766+rnd(0,0.008),0.205+i*0.0083);
  strand(S,artPath([[-0.150,0.80,0.075],[-0.185,0.815,0.040],[-0.210,0.79,0.010]]),()=>[0,0,1],0.0045,0.0045,{c:'#5a4420',r:0.8},{n:20,seg:8,taper:s=>1-0.4*s});
  leafBlade(S,[-0.165,0.775,0.060],0.095,190,'#566b2a'); leafBlade(S,[-0.170,0.762,0.085],0.080,235,'#6a7a30');
  S.light([0.7,1.15,0.15],'#ffb46a',0.25,2.5,{size:0.1});
  const P={style:'real',cam,dof:NO_BLUR,bg:{mode:'solid',color:[0.03,0.025,0.022]},sun:[-0.72,0.55,0.42],sunCol:[1.75,1.52,1.24],sky:[0.20,0.23,0.30],gnd:[0.24,0.15,0.09],
    shadowSoft:2.2,shadow:{c:[0,0.85,0],r:0.6},ao:{r:0.06,k:1},grade:{ca:0,grain:0,con:1.06,sat:1.08,vig:0.4}};
  return {S,P,name:'still life',subject:{at:[0,0.85,0.05],r:0.34},focal:{at:[-0.05,0.82,0.10],r:0.09}};
};

// ---------- landscape: a mountain lake at evening; rocks, flowers and a pine in front, a lit cabin across the water, ridges behind ----------
function artGround(x,z){ // height of the valley (water at 0)
  const n=fbm(x*0.045,2.3,z*0.045,5)-0.5, shore=ramp01(-14,-4,z)*3.0;                        // the front bank
  const side=Math.max(0,Math.abs(x+4)-24)*0.26, point=4.6*gauss2(x,z,13,-40,12,8), back=ramp01(-62,-95,z)*9;
  return -2.2+shore+side+point+back+n*(2.4+side*0.5+back*0.4)+0.25*(fbm(x*0.3,1,z*0.3,4)-0.5); }
function artRidge(S,z,h,w,col,snow,ph,base=-4,soft=false){ // a mountain range: sharp crests, faces turned left and right, snow above
  const tri=q=>1-Math.abs(((q%2)+2)%2-1);                                              // 0..1 zigzag
  const top=x=>{ const a=tri(x/(h*1.9)+ph+1.4*fbm(x*0.006,ph,0.5,3)), b=tri(x/(h*0.62)+ph*3); return h*(0.34+0.62*a*a*(0.6+0.8*fbm(x*0.008+ph,1,ph,3))+0.14*b+0.10*(fbm(x*0.05,ph,2,4)-0.5)); };
  const rock=hex(col), white=hex('#fbf0e8'), dark=rock.map(v=>v*(soft?0.72:0.55)), shadowSnow=hex('#8e9cc4');
  const rib=(x,v)=>tri((x+h*1.3*(1-v)*(fbm(x*0.012,ph,3,3)-0.35))/(h*0.42)+ph)*0.75+0.25*tri((x-h*0.5*(1-v))/(h*0.15)+ph*2);
  const at=(u,v)=>{ const x=-w/2+w*u, t=top(x); return [x,base+(t-base)*v,z+(1-v)*h*0.9+(rib(x,v)-0.5)*h*(soft?0.12:0.42)*(1-v*v*v)+(fbm(x*0.05,v*9,ph,4)-0.5)*h*0.10]; };
  paintSurf(S,soft?240:720,soft?60:180,at,p=>{ const v=(p[1]-base)/(top(p[0])-base), lit=ramp01(0.05,-0.05,rib(p[0]+h*0.03,v)-rib(p[0]-h*0.03,v)), n=fbm(p[0]*0.07+ph,p[1]*0.12,ph,5);
      const white_=snow?ramp01(0.62,0.66,v+(n-0.5)*0.16+(rib(p[0],v)-0.5)*0.46):0;   // blended over a few cells of the mesh: a hard choice per vertex draws its grid as stair steps
      return mixC(mixC(dark,rock,lit),mixC(shadowSnow,white,lit),white_); },{c:col,r:0.95},{});
}
function artPine(S,h,col='#24432c',lo=false){ // a pine: trunk, drooping branches; near trees carry sprigs of needles, far ones solid boughs
  const c=hex(col), tint=f=>mixC(c,[c[0]*1.9,c[1]*1.65,c[2]*1.25],rnd(0,0.45)+f*0.25);
  strand(S,s=>[Math.sin(s*3)*h*0.008,s*h,0],()=>[0,0,1],h*0.028,h*0.028,{c:'#4b3222',r:0.9,p:'rock',s:0.3},{n:16,seg:10,taper:s=>1-0.9*s});
  const n=Math.round(h*(lo?16:21));
  for(let i=0;i<n;i++){ const f=i/n, y=h*(0.16+0.83*f), a=i*2.4+rnd(-0.3,0.3), L=h*0.27*(1-f)*rnd(0.7,1.2)+h*0.035, ca=Math.cos(a), sa=Math.sin(a);
    const at=s=>[ca*L*s,y-L*0.42*s+L*0.22*s*s*s,sa*L*s];
    if(lo){ strand(S,at,()=>[0,1,0],L*0.20,L*0.045,{c:tint(f),r:0.8},{n:6,seg:5,taper:s=>Math.max(0.05,Math.sin(Math.PI*Math.min(0.96,s*0.85+0.1))*(1+0.35*Math.sin(s*28)))}); continue; }
    strand(S,at,()=>[0,1,0],h*0.006,h*0.005,{c:'#3a2a1c',r:0.9},{n:6,seg:5,taper:s=>1-0.7*s});
    const m=Math.round(10+L*9);
    for(let k=0;k<m;k++){ const s=0.12+0.88*(k+rnd(0,1))/m, p=at(s), side=k%2?1:-1, l=L*(0.30*(1-s)+0.10)*rnd(0.7,1.2), dx=ca*0.55-sa*side*0.83, dz=sa*0.55+ca*side*0.83, col_=tint(f+s*0.3);
      strand(S,q=>[p[0]+dx*l*q,p[1]-l*0.35*q*q+rnd(0,0),p[2]+dz*l*q],()=>[0,1,0],l*0.17,l*0.05,{c:col_,r:0.85},{n:4,seg:4,taper:q=>Math.max(0.08,(1-q*0.9)*(1+0.5*Math.sin(q*19)))}); } }
}
// a log cabin, front towards +z: notched logs, plank gables, a thick overhanging roof, framed windows with panes, door, stone chimney
function artCabin(S){
  const w=4.6, d=3.6, h=2.3, log=0.23, frame={c:'#e6d8b8',r:0.7}, dark={c:'#4a2e1c',r:0.8}, glow={c:'#e8943a',e:0.55};
  const box=(x,y,z,bw,bh,bd,m,r=0.02)=>S.at([x,y,z],[0,0,0],1,()=>S.box(bw,bh,bd,m,r));
  box(0,h/2,0,w-0.2,h,d-0.2,dark);
  box(0,-0.35,0,w+0.5,0.70,d+0.5,{c:'#4a453f',r:0.95,p:'rock',s:0.4},0.06);   // the stone footing
  for(let i=0;i*log<h-0.05;i++){ const y=log*(i+0.5), m=()=>({c:shade('#8a5c38',rnd(0.82,1.14)).c,r:0.85});
    for(const z of [-d/2+0.06,d/2-0.06]) S.at([0,y,z],[0,0,90],1,()=>S.cyl(log*0.52,log*0.52,w+0.36,14,m()));
    for(const x of [-w/2+0.06,w/2-0.06]) S.at([x,y+log*0.5,0],[90,0,0],1,()=>S.cyl(log*0.52,log*0.52,d+0.36,14,m())); }
  const rise=1.35, run=d/2+0.45, len=Math.hypot(run,rise*run/(d/2)), ang=Math.atan2(rise,d/2)*57.2958;
  for(const x of [-w/2+0.08,w/2-0.08]) for(let k=0;k<8;k++){ const y=h+rise*(k+0.5)/8; box(x,y,0,0.14,rise/8-0.015,d*(1-(k+0.5)/8),{c:shade('#6e4a2e',k%2?1:0.86).c,r:0.85},0.005); }
  for(const sz of [-1,1]){ S.at([0,h+rise-len/2*Math.sin(ang/57.2958)+0.08,sz*len/2*Math.cos(ang/57.2958)],[sz*ang,0,0],1,()=>{ S.box(w+0.9,0.16,len,{c:'#5a241c',r:0.8},0.02);
      for(let i=0;i<12;i++) S.at([0,0.10,sz*(-len/2+len*(i+0.5)/12)],[sz*3,0,0],1,()=>S.box(w+0.94,0.035,len/12+0.03,{c:shade('#9a3a28',i%2?1:0.85).c,r:0.7},0.008));
      S.at([0,-0.10,sz*(len/2-0.04)],[0,0,0],1,()=>S.box(w+0.92,0.14,0.08,frame,0.01)); }); }
  S.at([0,h+rise+0.13,0],[0,0,90],1,()=>S.cyl(0.10,0.10,w+1.0,12,dark));
  // front: door in the middle, a window at each side
  const z=d/2+0.085, x1=w/2+0.075;   // the frames lie on the logs
  box(0,0.85,z,0.90,1.70,0.06,frame); box(0,0.80,z+0.04,0.72,1.56,0.05,{c:'#5c3420',r:0.6}); for(const x of [-0.18,0,0.18]) box(x,0.80,z+0.07,0.012,1.50,0.012,dark,0.002);
  S.at([0.25,0.82,z+0.09],[0,0,0],1,()=>S.ssphere(0.045,{c:'#d9b25a',r:0.3,m:0.9},12)); box(0,0.04,z+0.25,1.2,0.10,0.55,{c:'#6a625c',r:0.9});
  for(const x of [-1.45,1.45]){ box(x,1.30,z,1.02,0.96,0.06,frame); box(x,1.30,z+0.035,0.84,0.78,0.02,glow,0.002);
    box(x,1.30,z+0.06,0.05,0.80,0.02,frame,0.004); box(x,1.30,z+0.06,0.86,0.05,0.02,frame,0.004); box(x,0.78,z+0.07,1.14,0.07,0.18,frame,0.01);
    for(const sx of [-1,1]) box(x+sx*0.65,1.30,z,0.28,0.96,0.05,{c:'#2f5a46',r:0.7}); }
  // side window towards the lake
  box(x1,1.30,0,0.06,0.86,0.86,frame); box(x1+0.03,1.30,0,0.02,0.68,0.68,glow,0.002); box(x1+0.05,1.30,0,0.02,0.70,0.05,frame,0.004); box(x1+0.05,1.30,0,0.02,0.05,0.70,frame,0.004);
  // chimney of stacked stones
  for(let k=0;k<13;k++) box(-1.4+rnd(-0.02,0.02),h+0.35+k*0.17,-0.55,0.58+rnd(-0.04,0.04),0.165,0.58+rnd(-0.04,0.04),{c:shade('#6e4a3c',rnd(0.8,1.15)).c,r:0.95},0.035);
  box(-1.4,h+2.58,-0.55,0.70,0.08,0.70,{c:'#4a4440',r:0.9});
}
const gy0=()=>Math.max(0.35,artGround(9.5,-38))+2.2;   // the middle of the cabin, height
SCENES.landscape=()=>{ const V=typeof variantOf==='function'?variantOf():null, vn=V?V.n:0; seed(63); const S=new Builder(); const cam=ART_ONLY?{pos:[4,5,-12],target:[8.3,gy0(),-36],fov:32}:{pos:[0,5.6,14],target:[2.4,4.3,-30],fov:50}; S.eye=cam.pos;   // alone, the cabin fills the cut-out
  if(!ART_ONLY){
  // valley floor: one smooth surface, coloured by height and by noise
  const sand=hex('#a9936a'), grass=hex('#6d7a32'), meadow=hex('#a78f3c'), deep=hex('#33492a'), rock=hex('#77706a');
  paintSurf(S,300,300,(u,v)=>{ const x=-110+220*u, z=25-145*v; const h=artGround(x,z), k=ramp01(16,21,x)*ramp01(-45,-50,z)*(1-ramp01(-70,-76,z)); return [x,h+(Math.max(h,0.6)-h)*k,z]; },p=>{ const [x,y,z]=p, n=fbm(x*0.12,y*0.2,z*0.12,4), m=fbm(x*0.5,3,z*0.5,3);
      let c=mixC(grass,meadow,ramp01(0.45,0.62,n)); c=mixC(c,deep,ramp01(3,9,y)*0.8+ramp01(-26,-40,z)*0.5);
      c=mixC(c,sand,ramp01(0.55,0.1,y)); c=mixC(c,rock,ramp01(0.66,0.74,m)*0.8); return c.map(q=>q*(0.85+0.3*m)*(0.92+0.08*ramp01(-2,-16,z))); },{c:'#6d7a32',r:0.95},{});
  S.ocean({y:0,h:0.012,size:420,res:120,foam:0,ripple:0.28,deep:[0.025,0.085,0.095],abs:[0.55,0.20,0.14],clarity:0.8,c:[0,-40]});
  // ridges, far to near, cooler and lighter with the distance
  artRidge(S,-420,112,900,'#6f7ca6',true,1.7+vn*2.3); artRidge(S,-280,58,700,'#4c5a80',true,4.2+vn*3.1); artRidge(S,-170,23,460,'#2f454a',false,7.9+vn*1.7);
  }
  // the cabin across the water (the focal point): warm windows, smoke, a small jetty
  const gy=Math.max(0.35,artGround(9.5,-38));
  S.at([9.0,gy-0.1,-36],[0,-32,0],1.75,()=>artCabin(S));
  for(let i=0;i<7;i++) S.part([6.3-i*0.45+rnd(-0.2,0.2),gy+6.9+i*0.95,-37.4],{kind:'smoke',s:0.4+i*0.17,c:'#d9cfc8',a:0.34-i*0.035,lit:1,seed:i*7});
  S.light([9.3,gy+1.4,-35.6],'#ffb05a',3,9);
  // the jetty from the cabin toward the viewer, its lanterns a path of light to the house
  S.at([1.9,0.80,-30.2],[0,-67,0],1,()=>{ const n=ART_ONLY?11:34, zEnd=-6+(n-1)*0.36;   // alone, a short landing stage that stays in the frame
    for(let i=0;i<34;i++){ rnd(); if(i<n) S.at([0,0,-6+i*0.36],[0,0,0],1,()=>S.box(2.0,0.16,0.35,shade('#c8a070',rnd(0.94,1.06)).c,0.01)); }   // straight planks, one clear outline
    for(const x of [-0.92,0.92]) S.at([x,-0.15,(zEnd-6)/2],[0,0,0],1,()=>S.box(0.12,0.16,zEnd+6.2,'#4a3424',0.01));                          // the two beams under them
    for(const z of [-5.6,-2.8,0,2.8,5.6].filter(z=>z<=zEnd+0.4)) for(const x of [-1.06,1.06]) S.at([x,-0.40,z],[0,0,0],1,()=>S.cyl(0.13,0.14,1.6,10,'#3c2a1c'));   // posts into the water, their heads above the deck
    for(const z of [-3,1.2,5.6].filter(z=>z<=zEnd+0.4)) S.at([0.95,0,z],[0,0,0],1,()=>{ S.at([0,0.45,0],[0,0,0],1,()=>S.cyl(0.035,0.045,0.9,8,'#3a2a1c')); S.at([0,1.0,0],[0,0,0],1,()=>S.ssphere(0.13,{c:'#ffc26a',e:1},12)); }); });
  S.light([3.2,1.6,-29.6],'#ffb05a',2,7);
  if(!ART_ONLY){
  // forest of the far shore and of the sides
  S.proto('pineA',T=>artPine(T,5.2,'#24432c',true),{seed:5}); S.proto('pineB',T=>artPine(T,4.0,'#2f5232',true),{seed:9});
  for(let i=0,n=0;i<1500&&n<230;i++){ const x=rnd(-70,70), z=rnd(-92,-6), y=artGround(x,z);
    if(y<0.35||(Math.abs(x-9)<8&&z>-47&&z<-30)||(z>-22&&Math.abs(x)<19)) continue; n++; S.inst(n%3?'pineA':'pineB',[x,y-0.15,z],[0,rnd(0,360),0],rnd(0.6,1.25)); }
  // foreground: a tall pine on the left, rocks, grass tufts and flowers
  S.at([-7.4,artGround(-7.4,1.5)-0.2,1.5],[0,0,0],1,()=>artPine(S,9.5,'#1f3a26'));
  S.at([-9.6,artGround(-9.6,-2)-0.2,-2],[0,40,0],1,()=>artPine(S,7,'#24432c'));
  for(const [x,z,r] of [[4.6,3.0,1.45],[6.4,0.6,0.95],[3.1,1.9,0.6],[-3.8,-1.5,0.6],[7.8,-3.5,1.3],[1.6,-6.5,0.35]])
    S.at([x,artGround(x,z)+r*0.15,z],[0,rnd(0,360),0],1,()=>{ const c=hex('#5a544b'), ph=rnd(0,9);
      paintSurf(S,72,48,(u,v)=>{ const t=u*Math.PI*2, b=(v-0.5)*Math.PI, d=[Math.cos(b)*Math.cos(t),Math.sin(b),-Math.cos(b)*Math.sin(t)];
        const k=r*(0.78+0.55*(fbm(d[0]*1.6+ph,d[1]*1.6,d[2]*1.6,4)-0.5)*1.6+0.05*vnoise(d[0]*9,d[1]*9,d[2]*9)); return [d[0]*k*1.15,d[1]*k*0.72,d[2]*k]; },
        p=>mixC(c,hex('#5d6b34'),ramp01(0.3,0.55,p[1]/r+(fbm(p[0]*4,p[1]*4,p[2]*4,3)-0.5)*0.8)).map(q=>q*(0.85+0.3*fbm(p[0]*7,p[1]*7,p[2]*7,3))),{c,r:1,p:'rock',s:0.5},{out:true}); });
  const blade=['#8a9a3a','#a89a44','#6f8434','#b9a24e'], petal=['#e8d24a','#d9527a','#f2eee2','#7a6ad0'];
  for(let i=0;i<1500;i++){ const x=rnd(-10,10), z=rnd(-5,8), y=artGround(x,z); if(y<0.12) continue;
    for(let k=0;k<4;k++){ const a=rnd(0,6.28), L=rnd(0.22,0.55), lean=rnd(0.05,0.3);
      strand(S,s=>[x+Math.cos(a)*lean*s*s+rnd(0,0),y+L*s-L*0.15*s*s,z+Math.sin(a)*lean*s*s],()=>[Math.sin(a),0,-Math.cos(a)],0.016,0.004,{c:blade[(i+k)%4],r:0.85},{n:5,seg:4,taper:s=>1-0.93*s}); }
    if(i%9===0){ const h=rnd(0.3,0.55), col=petal[(i/9)%petal.length|0]; for(let k=0;k<5;k++){ const a=k/5*6.283;
        S.at([x+Math.cos(a)*0.045,y+h,z+Math.sin(a)*0.045],[0,-a*57.3,12],1,()=>S.ssphere([0.045,0.010,0.028],{c:col,r:0.7},8)); }
      S.at([x,y+h+0.008,z],[0,0,0],1,()=>S.ssphere(0.022,{c:'#8a5a1e',r:0.8},8)); } }
  }
  const P={style:'real',cam,dof:NO_BLUR,time:'18:55',fog:0.0009,fogH:0.012,shadow:{c:[0,0,-18],r:48,near:14,nearC:[0,1,0]},
    clouds:{cov:0.24,den:0.6},ao:{r:0.5,k:0.8},grade:{ca:0,grain:0,con:1.07,sat:1.1,bloom:0.35,vig:0.22}};
  if(V){ V.light(S,P,{r:45,n:3600,expo:V.dark?1.9:1});
    if(V.dark){ S.light([-3,6,5],'#8aa6e4',7,34); S.light([9,6,-2],'#8aa6e4',4,30); S.light([5,6,-20],'#7f9ad8',2.5,28); } }   // a moon fill: the foreground stays readable
  if(V&&V.preset==='night'){ const D=daylight(P.time); P.sky=D.sky.map(v=>v*3.2); P.gnd=D.gnd.map(v=>v*3.2); P.sunCol=D.sunCol.map(v=>v*2.6); P.rim=0.7; }   // grass and pine edges read
  if(V&&V.preset==='sunset'){ delete P.time; P.grade={...P.grade}; delete P.grade.tint;   // a painted sunset: low sun from the left, pink to orange sky
      Object.assign(P,{sun:norm([-0.86,0.17,-0.22]),sunCol:[2.7,1.15,0.5],sky:[0.27,0.19,0.3],gnd:[0.14,0.085,0.07],rim:0.5,fogCol:[0.6,0.27,0.24],
        bg:{mode:'sky',zenith:[0.09,0.1,0.3],horizon:[1.05,0.42,0.3],below:[0.3,0.14,0.16],sunSize:0}}); }
  return {S,P,name:'landscape',subject:{at:[9.5,gy+2,-38],r:7},focal:{at:[9.3,gy+1.5,-36],r:2.5}};
};

// ---------- shared: a skin swept along a path; rad(s) -> [half width, half height], colFn(point, s, across angle) ----------
function artSweep(S,path,rad,colFn,m,nu=72,nv=160){
  // frames carried along the path from one ring to the next: no twist where it turns vertical
  const tan=q=>{ const a=path(Math.max(0,q-0.004)), b=path(Math.min(1,q+0.004)); return norm([b[0]-a[0],b[1]-a[1],b[2]-a[2]]); };
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const frames=[]; let x0=null;
  for(let i=0;i<=nv;i++){ const t=tan(i/nv); if(!x0){ x0=norm(cross(Math.abs(t[1])>0.9?[0,0,1]:[0,1,0],t)); } else { const d=x0[0]*t[0]+x0[1]*t[1]+x0[2]*t[2]; x0=norm([x0[0]-t[0]*d,x0[1]-t[1]*d,x0[2]-t[2]*d]); }
    frames.push([x0,cross(t,x0)]); }
  const frame=q=>frames[Math.round(q*nv)];
  let n=0; const info=[];
  paintSurf(S,nu,nv,(u,v)=>{ const th=u*Math.PI*2, p=path(v), [x,y]=frame(v), [w,h]=rad(v), c=Math.cos(th)*w, q=Math.sin(th)*h;
      const out=[p[0]+x[0]*c+y[0]*q,p[1]+x[1]*c+y[1]*q,p[2]+x[2]*c+y[2]*q]; info.push([v,th]); return out; },
    p=>{ const [s,th]=info[n++]; return colFn(p,s,th); },m,{out:true});
}
const artPath=pts=>{ const T=pts.map((p,i)=>[i,...p]); return s=>keyAt(T,s*(pts.length-1)); };

// ---------- creature: a horned marsh drake curled on a mossy rock at dusk, the moon behind ----------
function artDrake(S){
  const back=hex('#1f6b62'), deep=hex('#123a44'), belly=hex('#e3b765'), horn=hex('#e9dcc0');
  const skin={c:back,r:0.5,p:'skin',s:0.02};
  const tone=(p,s,th)=>{ const q=Math.sin(th), cell=vnoise(p[0]*38,p[1]*38,p[2]*38), band=ramp01(0.45,0.8,Math.sin(s*46+2*Math.sin(th*2)));
    let c=mixC(back,deep,Math.max(band*ramp01(0.2,0.8,q),0.25*fbm(p[0]*7,p[1]*7,p[2]*7,3)));
    const under=ramp01(-0.35,-0.75,q); c=mixC(c,belly.map(v=>v*(0.85+0.15*ramp01(-0.2,0.6,Math.sin(s*150)))),under);
    return c.map(v=>v*(0.86+0.28*cell)); };
  // body: tail tip -> hips -> chest -> neck (one skin), the tail wrapping the rock
  const spine=artPath([[0.92,0.10,0.55],[1.12,0.14,0.10],[0.95,0.30,-0.40],[0.45,0.55,-0.52],[0.05,0.66,-0.30],[-0.18,0.70,0.02],[-0.30,0.88,0.20],[-0.30,1.18,0.24],[-0.22,1.40,0.32]]);
  const R=[[0,0.012],[1,0.045],[2,0.085],[3,0.165],[4,0.235],[5,0.250],[6,0.175],[7,0.105],[8,0.095]];
  const rad=s=>{ const r=keyAt(R,s*8)[0]; return [r*0.92,r*1.02]; };
  artSweep(S,spine,rad,tone,skin,96,260);
  // dorsal crest along the spine
  for(let i=3;i<=46;i++){ const s=i/48, a=spine(s-0.012), b=spine(s+0.012), r=rad(s)[1], h=0.035+0.085*Math.sin(Math.PI*Math.min(1,s*1.1)), p=spine(s), t=norm([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);
    const up=norm([-t[0]*t[1],1-t[1]*t[1],-t[2]*t[1]]);
    strand(S,q=>[0,1,2].map(k=>p[k]+up[k]*(r*0.9+h*q)-t[k]*h*0.7*q*q),()=>[up[2],0,-up[0]],h*0.26,h*0.09,{c:'#d9672c',r:0.45},{n:8,seg:8,taper:q=>1-0.96*q}); }
  // head: skull to snout as one skin, then jaw, eyes, horns, frills
  S.at([-0.22,1.47,0.36],[10,22,-4],1,()=>{
    const head=artPath([[0,-0.02,-0.11],[0,0.015,-0.02],[0,0.025,0.07],[0,-0.005,0.17],[0,-0.022,0.255],[0,-0.03,0.305]]);
    const HR=[[0,0.085,0.085],[1,0.142,0.118],[2,0.132,0.098],[3,0.078,0.060],[4,0.066,0.052],[5,0.004,0.004]];
    artSweep(S,head,s=>keyAt(HR,s*5),(p,s,th)=>{ let c=tone(p,s*0.3+0.7,th); return mixC(c,deep,0.5*ramp01(0.75,1,s)); },skin,96,90);
    artSweep(S,artPath([[0,-0.06,-0.05],[0,-0.092,0.05],[0,-0.082,0.16],[0,-0.070,0.255]]),s=>[0.078*(1-0.8*s)+0.012,0.032*(1-0.6*s)+0.006],()=>belly.map(v=>v*0.9),skin,48,40);
    for(const sx of [-1,1]){
      // eye: an amber ball with a slit pupil, a heavy brow over it
      S.at([sx*0.104,0.048,0.062],[-4,sx*48,0],1,()=>{ const R=0.043;
        paintSurf(S,64,64,(u,v)=>{ const a=u*Math.PI*2, b=v*Math.PI; return [R*Math.sin(b)*Math.cos(a),R*Math.sin(b)*Math.sin(a),R*Math.cos(b)]; },
          p=>{ const d=Math.hypot(p[0],p[1])/R, slit=Math.hypot(p[0]/(R*0.11),p[1]/(R*0.55)); if(p[2]<0) return deep;
            return slit<1?[0.02,0.015,0.01]:d<0.74?mixC([1,0.88,0.25],[0.86,0.36,0.04],ramp01(0.2,0.74,d)):[0.09,0.06,0.04]; },{c:'#e8a020',r:0.08,e:0.22},{out:true});
        S.at([-0.012,0.016,R*0.99],[0,0,0],1,()=>S.ssphere(0.0065,{c:'#ffffff',e:0.95},10)); });
      strand(S,s=>[sx*(0.075+0.070*Math.sin(Math.PI*s*0.8)),0.083+0.030*Math.sin(Math.PI*s),0.135-0.17*s],()=>[0,1,0],0.030,0.019,{c:deep,r:0.55,p:'skin',s:0.02},{n:24,seg:12,taper:s=>0.35+0.65*Math.sin(Math.PI*(s*0.85+0.1))});
      S.at([sx*0.038,0.012,0.262],[0,0,0],1,()=>S.ssphere([0.010,0.008,0.012],{c:'#06151a',r:0.6},10));          // nostril
      // swept horns, ringed
      strand(S,s=>[sx*(0.072+0.13*s),0.085+0.20*s-0.04*s*s,-0.015-0.25*s*s-0.03*s],()=>[1,0,0],0.034,0.034,{c:horn,r:0.4,p:'rock',s:0.02},{n:40,seg:14,taper:s=>(1-0.95*s)*(1+0.07*Math.sin(s*60))});
      strand(S,s=>[sx*(0.11+0.09*s),0.02+0.07*s,-0.04-0.13*s],()=>[1,0,0],0.018,0.018,{c:horn,r:0.4},{n:16,seg:10,taper:s=>1-0.95*s});
      // ear frill: rays with a membrane between
      const ray=(k,s)=>[sx*(0.12+(0.13-0.015*k)*s),-0.005-0.052*k*s+0.02*Math.sin(Math.PI*s),-0.045-(0.10-0.01*k)*s];
      paintSurf(S,30,16,(u,v)=>{ const k=u*2.999, i=Math.floor(k), f=k-i, a=ray(i,v*(1-0.22*Math.sin(Math.PI*f))), b=ray(i+1,v*(1-0.22*Math.sin(Math.PI*f))); return mixC(a,b,f); },
        p=>mixC(hex('#e8802c'),hex('#8c2f3a'),ramp01(0.12,0.24,Math.abs(p[0]))),{c:'#d9672c',r:0.55},{});
      for(let k=0;k<4;k++) strand(S,s=>ray(k,s),()=>[0,0,1],0.006,0.006,{c:horn,r:0.45},{n:12,seg:8,taper:s=>1-0.9*s}); }
    for(const sx of [-1,1]) for(let i=0;i<4;i++) S.at([sx*(0.058-0.006*i),-0.052,0.135+0.036*i],[180,0,0],1,()=>S.cyl(0.0005,0.0062,0.020,10,{c:'#f4eedc',r:0.35}));
  });
  // legs: thigh and shin as tapered sweeps, three claws each
  for(const [hip,knee,foot] of [[[-0.40,0.80,0.14],[-0.60,0.62,0.30],[-0.55,0.44,0.46]],[[-0.10,0.80,0.24],[0.02,0.60,0.44],[-0.10,0.45,0.56]],
      [[0.32,0.55,-0.30],[0.62,0.62,-0.06],[0.56,0.37,0.14]],[[0.20,0.60,-0.58],[0.30,0.55,-0.76],[0.28,0.34,-0.74]]]){
    artSweep(S,artPath([hip,knee,foot]),s=>{ const r=0.105*(1-s)+0.040*s+0.018*Math.sin(Math.PI*Math.min(1,s*1.9)); return [r,r]; },tone,skin,40,40);
    for(const k of [-1,0,1]){ const toe=[foot[0]+k*0.055,foot[1]-0.045,foot[2]+0.090-Math.abs(k)*0.02];
      artSweep(S,artPath([foot,[(foot[0]+toe[0])/2,foot[1]-0.005,(foot[2]+toe[2])/2],toe]),s=>[0.034-0.012*s,0.028-0.010*s],tone,skin,20,14);
      strand(S,s=>[toe[0]+k*0.012*s,toe[1]-0.035*s*s,toe[2]+0.045*s],()=>[1,0,0],0.011,0.012,{c:horn,r:0.3},{n:8,seg:8,taper:s=>1-0.93*s}); } }
  // wings: finger bones from a raised wrist, a scalloped membrane between them
  for(const sx of [-1,1]){
    const root=[-0.17+sx*0.13,0.92,0.02], wrist=[-0.20+sx*0.52,1.55,-0.20];
    const tips=sx<0?[[-1.30,1.86,-0.36],[-1.38,1.40,-0.42],[-1.10,1.00,-0.46],[-0.62,0.76,-0.34]]:[[0.95,1.92,-0.55],[1.12,1.45,-0.64],[0.92,1.02,-0.70],[0.42,0.80,-0.55]];
    const bone=(a,b,s,sag)=>[0,1,2].map(k=>a[k]+(b[k]-a[k])*s+(k===1?sag*Math.sin(Math.PI*s):0));
    artSweep(S,s=>bone(root,wrist,s,0.10),s=>[0.052-0.022*s,0.052-0.022*s],tone,skin,24,30);
    for(const tip of tips) strand(S,s=>bone(wrist,tip,s,0.09),()=>[0,0,1],0.022,0.022,{c:deep,r:0.5},{n:24,seg:10,taper:s=>1-0.9*s});
    strand(S,s=>[wrist[0]+sx*0.02*s,wrist[1]+0.11*s,wrist[2]+0.03*s*s],()=>[0,0,1],0.020,0.020,{c:horn,r:0.35},{n:10,seg:8,taper:s=>1-0.93*s});
    const ribs=[...tips,root];
    for(let i=0;i<ribs.length-1;i++){ const A=ribs[i], B=ribs[i+1];
      paintSurf(S,30,24,(u,v)=>{ const s=v*(1-0.20*Math.sin(Math.PI*u)*v*v), a=bone(wrist,A,s,0.09), b=i===ribs.length-2?bone(root,wrist,1-s,0.10):bone(wrist,B,s,0.09), p=mixC(a,b,u);
          p[2]-=0.07*Math.sin(Math.PI*u)*v; return p; },
        p=>{ const d=Math.hypot(p[0]-wrist[0],p[1]-wrist[1]); return mixC(hex('#e8843a'),hex('#6d2340'),ramp01(0.1,0.75,d+0.12*(fbm(p[0]*9,p[1]*9,1,3)-0.5))); },{c:'#c05a34',r:0.6,p:'skin',s:0.03},{}); }
  }
}
SCENES.creature=()=>{ seed(64); const S=new Builder(); const cam={pos:[-0.95,1.22,3.35],target:[-0.02,1.02,0],fov:36}; S.eye=cam.pos;
  artDrake(S);
  // the rock under it, mossy on top, and the marsh around
  if(!ART_ONLY){
  const stone=(x,y,z,rx,ry,rz,ph,moss=true)=>S.at([x,y,z],[0,ph*37,0],1,()=>paintSurf(S,120,80,(u,v)=>{ const t=u*Math.PI*2, b=(v-0.5)*Math.PI, d=[Math.cos(b)*Math.cos(t),Math.sin(b),-Math.cos(b)*Math.sin(t)];
      const k=0.82+0.55*(fbm(d[0]*2+ph,d[1]*2.6,d[2]*2,5)-0.5); return [d[0]*k*rx,d[1]*k*ry,d[2]*k*rz]; },
    p=>{ const g=fbm(p[0]*6,p[1]*14,p[2]*6,4); return mixC(mixC(hex('#4c4a55'),hex('#28262f'),g),hex('#56703a'),moss?ramp01(0.45,0.75,p[1]/ry+(fbm(p[0]*5,p[1]*5,p[2]*5,3)-0.5)*1.4):0); },{c:'#4c4a55',r:0.9},{out:true}));
  stone(0.1,0.05,-0.08,1.12,0.52,0.90,1.3); stone(-1.55,-0.02,-0.5,0.55,0.38,0.5,4.1); stone(1.75,0.0,-1.0,0.7,0.62,0.6,2.7); stone(-1.05,-0.05,1.0,0.36,0.20,0.3,5.5);
  for(let i=0;i<420;i++){ const a=rnd(0,6.28), d=rnd(0.95,4.2), x=Math.cos(a)*d, z=Math.sin(a)*d-0.4; if(z>1.6&&Math.abs(x)<1.3) continue; const L=rnd(0.18,0.62), lx=rnd(-0.18,0.18);
    strand(S,s=>[x+lx*s*s,-0.06+L*s,z+rnd(0,0)],()=>[0,0,1],0.011,0.003,{c:i%3?'#37523a':'#6d6a34',r:0.85},{n:6,seg:5,taper:s=>1-0.92*s}); }
  S.at([0,-0.05,0],[0,0,0],1,()=>water(S,500,500,80,'#1b3440',0.9,{rim:null}));
  artRidge(S,-55,3.4,170,'#14243a',false,3.3,-0.6,true); artRidge(S,-90,8,300,'#22385a',false,6.1,-1,true);
  for(let i=0;i<26;i++) S.at([rnd(-2.2,2.2),rnd(0.35,1.9),rnd(-1.4,1.1)],[0,0,0],1,()=>S.ssphere(rnd(0.004,0.010),{c:'#ffd878',e:1},8));
  // the moon, up and aside: a second, quieter light the eye finds after the head
  const moon=[5.1,3.3,-9]; S.at(moon,[0,0,0],1,()=>S.ssphere(0.75,{c:'#8c9cc0',e:0.34},96));
  }
  S.light([-1.6,2.1,1.5],'#ffc48a',2.2,7,{size:0.4}); S.light([0.9,1.9,-1.2],'#7fb0ff',3.0,5,{size:0.2}); S.light([-1.4,0.5,-0.9],'#3fd6c0',1.0,3);
  const P={style:'real',cam,dof:NO_BLUR,bg:{mode:'sky',zenith:[0.012,0.022,0.065],horizon:[0.13,0.20,0.30],below:[0.02,0.035,0.05],sunSize:0},
    sun:[-0.45,0.62,0.55],sunCol:[0.95,0.86,0.82],sky:[0.20,0.28,0.45],gnd:[0.10,0.09,0.08],fog:0.035,fogCol:[0.10,0.16,0.25],
    shadow:{c:[0,0.8,0],r:2.6},ao:{r:0.14,k:1},grade:{ca:0,grain:0,con:1.08,sat:1.08,bloom:0.6,vig:0.35}};
  return {S,P,name:'creature',subject:{at:[-0.1,1.1,0],r:0.85},focal:{at:[-0.21,1.5,0.45],r:0.18}};
};

// ---------- interior: a reading corner, the afternoon sun through a tall window ----------
SCENES.interior=()=>{ seed(65); const S=new Builder(); const cam={pos:[0.75,1.45,3.1],target:[-0.35,1.05,-0.2],fov:46}; S.eye=cam.pos;
  const wall={c:'#8fa393',r:0.95}, wood={c:'#6a4428',r:0.45}, white={c:'#e8e0cc',r:0.6};
  const box=(x,y,z,w,h,d,m,r=0.008)=>S.at([x,y,z],[0,0,0],1,()=>S.box(w,h,d,m,r));
  if(!ART_ONLY){
  // floor boards
  for(let i=0;i<26;i++){ const x=-2.5+i*0.2; for(let z=-1.6+rnd(-0.7,0);z<3.6;){ const L=rnd(0.8,1.6); box(x,-0.02,z+L/2,0.197,0.04,L-0.004,{c:shade('#8a5a32',rnd(0.82,1.16)).c,r:0.35},0.003); z+=L; } }
  // back wall, ceiling, right wall; the left wall around its window (x=-2.0, z -0.9..0.5, y 0.6..2.5)
  box(0,1.5,-1.25,5.2,3.0,0.12,wall); box(0,3.05,1.0,5.2,0.1,4.8,wall); box(2.55,1.5,1.0,0.12,3.0,4.8,wall);
  box(-2.0,0.30,0.9,0.14,0.6,4.6,wall); box(-2.0,2.75,0.9,0.14,0.5,4.6,wall); box(-2.0,1.55,-1.05,0.14,1.9,0.35,wall); box(-2.0,1.55,1.85,0.14,1.9,2.7,wall);
  for(const z of [-0.875,-0.2,0.475]) box(-1.96,1.55,z,0.07,1.9,0.055,white); for(const y of [0.6,1.2,1.85,2.5]) box(-1.96,y,-0.2,0.07,0.055,1.4,white);
  box(-1.90,0.575,-0.2,0.20,0.04,1.55,white); box(0,0.06,-1.17,5.0,0.12,0.03,white);   // sill
  // the view outside: a bright garden card
  S.use('view','opaque',{noShadow:1}); S.at([-2.9,1.6,-0.2],[0,90,0],1,()=>paintSurf(S,60,60,(u,v)=>[(u-0.5)*3.4,(v-0.5)*3.0,0],p=>{ const n=fbm(p[0]*3,p[1]*3,1,4), leaf=ramp01(0.1,-0.35,p[1]+(n-0.5)*1.2);
      return mixC([0.86,0.92,0.98],mixC([0.45,0.62,0.28],[0.75,0.8,0.42],ramp01(0.4,0.65,fbm(p[0]*9,p[1]*9,2,3))),leaf); },{c:'#cfe0ee',e:0.85},{})); S.use('main');
  // curtains: folded cloth at both sides of the window, in front of the sill, on a rod held by two brackets
  for(const z0 of [-0.94,0.66]) paintSurf(S,90,60,(u,v)=>{ const y=0.12+2.55*v, pinch=1-0.35*Math.exp(-(((y-1.15)/0.22)**2)), z=z0+(u-0.5)*0.42*pinch+(z0>0?0.04:-0.04)*(1-pinch)*3;
      return [-1.735+0.055*Math.sin(u*31+1.5*Math.sin(u*9))*(0.6+0.4*(1-v)),y,z]; },p=>mixC(hex('#b9552f'),hex('#8e3b22'),ramp01(0.4,0.6,vnoise(p[2]*40,p[1]*3,0))),{c:'#b9552f',r:0.85,p:'fabric',s:0.04},{});
  const brass={c:'#c49a4a',r:0.3,m:0.9}; S.at([-1.735,2.68,-0.13],[90,0,0],1,()=>S.cyl(0.022,0.022,2.08,16,brass)); for(const z of [-1.155,0.885]) box(-1.84,2.68,z,0.21,0.03,0.03,brass);
  // rug: flat layers (straight edges), border bands then the diamonds of the middle
  const flat=(pts,y,col)=>{ const m={c:col,r:0.98,p:'fabric',s:0.03}; for(let i=1;i+1<pts.length;i++) S.tri([pts[0][0],y,pts[0][1]],[pts[i+1][0],y,pts[i+1][1]],[pts[i][0],y,pts[i][1]],m); };
  const rect=(k,y,col)=>flat([[-1.25*k,0.2-0.95*k],[1.25*k,0.2-0.95*k],[1.25*k,0.2+0.95*k],[-1.25*k,0.2+0.95*k]],y,col);
  const diam=(k,y,col)=>flat([[0,0.2-0.95*k],[1.25*k,0.2],[0,0.2+0.95*k],[-1.25*k,0.2]],y,col);
  rect(1,0.008,'#8d2f2a'); rect(0.91,0.0095,'#2c3f55'); rect(0.86,0.011,'#d9b36a'); rect(0.80,0.0125,'#8d2f2a'); diam(0.64,0.014,'#d9b36a'); diam(0.53,0.0155,'#2c3f55'); diam(0.24,0.017,'#c9643a');
  }
  // armchair: rounded cushions on turned legs
  const velvet={c:'#2f5b73',r:0.8,p:'fabric',s:0.02};
  const soft=(x,y,z,w,h,d,rx=0)=>S.at([x,y,z],[rx,0,0],1,()=>S.sbox(w,h,d,velvet,0.3,64));
  S.at([-0.55,0,-0.42],[0,28,0],1,()=>{ soft(0,0.30,0,0.86,0.24,0.76); soft(0,0.47,0.05,0.62,0.17,0.66); soft(0,0.82,-0.33,0.66,0.78,0.22,-9);
    for(const sx of [-1,1]){ soft(sx*0.40,0.52,0.02,0.19,0.34,0.76); soft(sx*0.36,0.98,-0.32,0.16,0.42,0.22,-9);
      for(const sz of [-1,1]) box(sx*0.34,0.09,sz*0.29,0.06,0.18,0.06,wood,0.02); }
    S.at([0.04,0.70,-0.16],[-14,0,8],1,()=>S.sbox(0.40,0.36,0.14,{c:'#e0a634',r:0.85,p:'fabric',s:0.02},0.35,48));
    // a folded throw over the arm
    paintSurf(S,50,50,(u,v)=>{ const s=v*2-1, a=Math.abs(s), k=Math.min(1,a/0.4); return [0.40+Math.sign(s)*0.116*Math.sin(k*Math.PI/2),0.712-0.02*(1-Math.cos(k*Math.PI/2))-Math.max(0,a-0.4)*0.42+0.004*Math.sin(u*23+v*5)*a,-0.05+u*0.36]; },p=>mixC(hex('#e8dcc4'),hex('#b9552f'),ramp01(0.55,0.75,Math.sin(p[2]*70))),{c:'#e8dcc4',r:0.95,p:'fabric',s:0.03},{}); });
  // side table with books, a cup and steam
  S.at([0.30,0,-0.38],[0,0,0],1,()=>{ S.at([0,0.55,0],[0,0,0],1,()=>S.cyl(0.27,0.27,0.035,64,wood)); box(0,0.28,0,0.055,0.54,0.055,wood,0.02); S.at([0,0.02,0],[0,0,0],1,()=>S.cyl(0.16,0.18,0.035,48,wood));
    [['#8c2f2a',0.24,0.05,8],['#2f5a46',0.21,0.035,-12]].reduce((y,[c,w,h,a])=>{ S.at([-0.05,y+h/2,0.01],[0,a,0],1,()=>{ S.box(w,h,w*0.7,{c,r:0.6},0.008); S.at([0.006,0,0],[0,0,0],1,()=>S.box(w,h*0.66,w*0.72,{c:'#eee4cc',r:0.9},0.004)); }); return y+h; },0.568);
    S.at([0.13,0.568,0.05],[0,0,0],1,()=>{ S.lathe([[0.001,0],[0.038,0.002],[0.046,0.085],[0.040,0.086],[0.035,0.02],[0.001,0.015]],{c:'#e8e2d2',r:0.15},{seg:48}); S.torus(0.026,0.007,0.007,{c:'#e8e2d2',r:0.15},{seg:32,ss:10}); });
    for(let i=0;i<4;i++) S.part([0.43,0.69+i*0.07,-0.33],{kind:'smoke',s:0.035+i*0.015,c:'#ffffff',a:0.16-i*0.03,seed:i*3}); });
  if(!ART_ONLY){
  // shelves with books on the right
  S.at([1.25,0,-1.02],[0,0,0],1,()=>{ for(const sx of [-0.58,0.58]) box(sx,1.05,0,0.05,2.1,0.30,wood);
    for(let k=0;k<5;k++){ const y=0.10+k*0.48; box(0,y,0,1.2,0.04,0.30,wood); if(k===4) break;
      for(let x=-0.52;x<0.50;){ const w=rnd(0.03,0.07), h=rnd(0.24,0.38); if(rnd()<0.08){ x+=0.12; continue; }
        box(x+w/2,y+0.02+h/2,0.02+rnd(-0.02,0.02),w*0.93,h,0.22,{c:['#8c2f2a','#2f5a46','#d9b36a','#33506e','#e8dcc4','#6b3550'][rnd(0,6)|0],r:0.65},0.006); x+=w; } } });
  // plant in a terracotta pot
  S.at([1.15,0,0.05],[0,0,0],1,()=>{ S.lathe([[0.001,0],[0.13,0.004],[0.18,0.30],[0.20,0.31],[0.20,0.35],[0.165,0.35],[0.16,0.30]],{c:'#b7603c',r:0.8},{seg:64});
    for(let i=0;i<46;i++){ const a=i*2.4, y=0.34+rnd(0,0.55), d=rnd(0.02,0.16), p=[Math.cos(a)*d,y,Math.sin(a)*d];
      strand(S,s=>[p[0]*s,0.3+(p[1]-0.3)*s,p[2]*s],()=>[0,0,1],0.006,0.006,{c:'#4a6030',r:0.8},{n:8,seg:6,taper:()=>1});
      leafBlade(S,p,rnd(0.13,0.25),-a*57.3,['#3f6b32','#56803a','#2f5530'][i%3]); } });
  // floor lamp and a framed picture
  S.at([-1.35,0,-0.90],[0,0,0],1,()=>{ S.cyl(0.14,0.15,0.03,48,{c:'#2a2624',r:0.4,m:0.7}); box(0,0.75,0,0.025,1.5,0.025,{c:'#c49a4a',r:0.3,m:0.9},0.01);
    S.at([0,1.40,0],[0,0,0],1,()=>S.lathe([[0.21,0],[0.13,0.24],[0.122,0.24],[0.20,0.005]],{c:'#efd9ac',r:0.9,e:0.18},{seg:64})); });
  box(-0.35,1.82,-1.17,0.72,0.56,0.04,{c:'#c49a4a',r:0.3,m:0.85},0.015);
  S.at([-0.35,1.82,-1.145],[0,0,0],1,()=>paintSurf(S,90,70,(u,v)=>[(u-0.5)*0.62,(v-0.5)*0.46,0],p=>{ const h=-0.02+0.09*(fbm(p[0]*5,1,2,4)-0.5)*2, sun=Math.hypot(p[0]-0.13,p[1]-0.09);
      return p[1]<h-0.09?hex('#2f5a46'):p[1]<h?hex('#6d8f6a'):sun<0.055?hex('#f2c14e'):mixC(hex('#f0d9b0'),hex('#7fa6bd'),ramp01(h,0.22,p[1])); },{c:'#f0d9b0',r:0.8},{}));
  }
  S.light([-1.55,1.5,-0.2],'#ffdcae',1.6,5,{size:0.7,shadow:true});
  S.light([-2.5,2.75,-0.1],'#ffd9a0',9,7,{dir:[0.80,-0.58,-0.12],cone:36,soft:0.5,vol:ART_ONLY?0:0.045,shadow:true});   // the shaft from the window to the armchair
  S.light([1.6,2.3,2.2],'#bcd0ff',0.45,6,{size:0.6});
  const P={style:'real',cam,dof:NO_BLUR,bg:{mode:'solid',color:[0.04,0.035,0.03]},sun:[-0.80,0.52,0.28],sunCol:[2.6,2.15,1.55],sky:[0.42,0.45,0.52],gnd:[0.30,0.22,0.15],
    shadow:{c:[-0.4,0.8,0],r:3.2,near:1.5,nearC:[-0.5,0.5,-0.2]},shadowSoft:1.5,ao:{r:0.16,k:1},shafts:{pos:[-6,4.2,1.4],k:0.15,th:0.6},grade:{ca:0,grain:0,con:1.05,sat:1.06,bloom:0.5,vig:0.3}};
  return {S,P,name:'interior',subject:{at:[-0.4,0.75,-0.35],r:0.9},focal:{at:[-0.5,0.72,-0.35],r:0.3}};
};

// ---------- vehicle: an open two-seater with flowing fenders on a coast road at golden hour ----------
function artCar(S,col='#b01e1a'){ // length along x (nose towards +x), wheels on y=0
  const paint={c:col,r:0.16,m:0.45}, chrome={c:'#e8e6e0',r:0.12,m:1}, black={c:'#121214',r:0.75}, leather={c:'#8a5a32',r:0.55,p:'skin',s:0.02};
  // body: [x, half width, bottom, top]
  const BODY=[[-1.90,0.02,0.60,0.66],[-1.75,0.24,0.46,0.80],[-1.35,0.45,0.34,0.92],[-0.85,0.56,0.30,0.94],[-0.40,0.57,0.30,0.88],[0.10,0.56,0.30,0.90],[0.45,0.50,0.32,0.98],[1.00,0.38,0.36,0.95],[1.50,0.32,0.38,0.90],[1.70,0.28,0.42,0.85],[1.745,0.02,0.60,0.66]], X0=-1.90, XL=3.645;
  const prof=BODY.map((r,k)=>[k,...r]), bodyAt=x=>{ let i=0; while(i<BODY.length-2&&x>BODY[i+1][0]) i++; return keyAt(prof,i+(x-BODY[i][0])/(BODY[i+1][0]-BODY[i][0])); };
  paintSurf(S,96,220,(u,v)=>{ const x=X0+XL*v, [,w,lo,hi]=bodyAt(x), t=u*Math.PI*2, c=Math.cos(t), s=Math.sin(t), cy=(lo+hi)/2, h=(hi-lo)/2;
      let y=cy+Math.sign(s)*Math.abs(s)**0.6*h; const z=Math.sign(c)*Math.abs(c)**0.6*w;
      if(s>0) y-=0.20*Math.exp(-(((x+0.33)/0.30)**6))*ramp01(0.45,0.25,Math.abs(z)/0.57*0.6);      // the open cockpit
      return [x,y,z]; },
    p=>{ const [x,y,z]=p, cockpit=Math.exp(-(((x+0.33)/0.33)**6))*(Math.abs(z)<0.40&&y>0.60?1:0);
      if(cockpit>0.5) return hex('#2a1a10'); const stripe=Math.abs(Math.abs(z)-0.0)<0.055&&y>0.8; return stripe?hex('#efe4c8'):hex(paint.c); },paint,{out:true});
  // grille: a dark opening in the nose, its chrome frame, the bars cut to the opening and set back in it
  S.at([1.742,0.635,0],[0,0,0],1,()=>{ const a=0.215, b=0.175, P=(t,k=1)=>[Math.sign(Math.cos(t))*Math.abs(Math.cos(t))**0.6*a*k,Math.sign(Math.sin(t))*Math.abs(Math.sin(t))**0.6*b*k], ring=(k,x)=>Array.from({length:64},(_,i)=>{ const [z,y]=P(i/64*Math.PI*2,k); return [x,y,z]; });
    S.loft([ring(1,-0.06),ring(1,0.008)],black,{caps:true});
    S.loft([ring(1.13,-0.06),ring(1.13,0.012),ring(1.10,0.026),ring(1.04,0.030),ring(0.98,0.024),ring(0.96,0.004)],chrome);
    for(let i=-6;i<=6;i++){ const z=i*0.030, h=2*b*(1-(Math.abs(z)/a)**(1/0.3))**0.3; S.at([0.012,0,z],[0,0,0],1,()=>S.box(i?0.014:0.026,h,i?0.009:0.018,{c:'#b4b2aa',r:0.3,m:0.9},0.003)); } });
  // headlamps, fenders, wheels, seats: both sides
  for(const sz of [-1,1]){
    S.at([1.56,0.82,sz*0.45],[0,0,0],1,()=>{ S.ssphere([0.14,0.115,0.115],chrome,48); S.at([0.115,0,0],[0,0,0],1,()=>S.ssphere([0.045,0.088,0.088],{c:'#d8d2bc',r:0.08,m:0.5,e:0.08},40)); });
    // fenders: a wide ribbon arching over each wheel, running into the step board
    const arch=(cx,a0,a1,tail)=>{ const path=s=>{ if(s<=0.75){ const a=a0+(a1-a0)*s/0.75; return [cx+Math.cos(a)*0.46,0.37+Math.sin(a)*0.46,sz*0.66]; }
          const k=(s-0.75)/0.25, a=a1, p=[cx+Math.cos(a)*0.46,0.37+Math.sin(a)*0.46]; return [p[0]+tail[0]*k,p[1]+(tail[1]-p[1])*ramp01(0,1,k),sz*0.66]; };
      strand(S,path,p=>{ const a=Math.atan2(p[1]-0.37,p[0]-cx); const k=ramp01(0.48,0.30,p[1]); return norm([Math.cos(a)*(1-k),Math.sin(a)*(1-k)+k,0]); },0.185,0.045,paint,{n:90,seg:24,taper:s=>0.55+0.45*Math.sin(Math.PI*Math.min(1,s*0.9+0.08))}); };
    arch(1.20,0.15,2.75,[-0.30,0.27]); arch(-1.22,2.95,0.45,[0.30,0.27]);
    // the inner side of each fender: painted sheet from its edge into the flank of the body, so no wheel stands alone
    for(const [cx,a0,a1] of [[1.20,0.17,2.75],[-1.22,2.93,0.45]]) S.at([cx,0.37,0],[0,0,0],1,()=>S.surf(48,14,(u,v)=>{ const a=a0+(a1-a0)*u, x=Math.cos(a)*0.46, y=Math.sin(a)*0.46, [,w,lo,hi]=bodyAt(cx+x), cy=(lo+hi)/2, h=(hi-lo)/2, y1=Math.min(y+0.37,cy+h*0.8), z1=w*(1-Math.min(0.98,Math.abs(y1-cy)/h)**(1/0.3))**0.3-0.03;
      return [x,y+(y1-0.37-y)*v-0.035*Math.sin(Math.PI*v),sz*(0.60+(z1-0.60)*v)]; },paint,{out:true}));
    S.at([1.545,0.70,sz*0.45],[0,0,0],1,()=>S.cyl(0.022,0.034,0.16,20,chrome));   // the stalk of the headlamp
    S.at([0,0.25,sz*0.66],[0,0,0],1,()=>{ S.box(1.55,0.055,0.30,black,0.02); S.at([0,0.032,0],[0,0,0],1,()=>S.box(1.45,0.012,0.22,chrome,0.005)); });
    // wheels: tyre, white wall, spoked hub
    for(const cx of [-1.22,1.20]) S.at([cx,0.37,sz*0.66],[90,0,0],1,()=>{ S.torus(0.285,0.085,0.085,black,{seg:80,ss:28});
      S.at([0,sz*0.055,0],[0,0,0],1,()=>S.torus(0.245,0.030,0.030,{c:'#eae4d4',r:0.55},{seg:80,ss:12}));
      S.torus(0.205,0.022,0.022,chrome,{seg:64,ss:12}); S.at([0,sz*0.04,0],[0,0,0],1,()=>{ S.cyl(0.055,0.085,0.075,40,chrome); for(let k=0;k<14;k++) S.at([0,-0.015,0],[0,k*25.7,0],1,()=>S.at([0.13,0,0],[0,0,0],1,()=>S.box(0.17,0.012,0.012,chrome,0.005))); }); });
    // the wheel wells: dark backs that join each wheel and its fender to the body
    for(const cx of [-1.22,1.20]) S.at([cx,0.40,sz*0.49],[0,0,0],1,()=>S.ssphere([0.42,0.40,0.07],black,32));
    // seats, mirrors, exhaust
    S.at([-0.52,0.82,sz*0.21],[0,0,10],1,()=>S.box(0.14,0.34,0.32,leather,0.065));
    S.at([0.42,0.94,sz*0.505],[31*sz,0,0],1,()=>S.cyl(0.012,0.016,0.212,16,chrome));   // the stalk of the mirror
    S.at([0.42,1.03,sz*0.56],[0,0,0],1,()=>S.ssphere([0.045,0.045,0.065],chrome,24));
    S.at([-1.93,0.34,sz*0.30],[0,0,90],1,()=>S.cyl(0.035,0.035,0.25,24,chrome)); }
  for(const cx of [-1.22,1.20]) S.at([cx,0.37,0],[90,0,0],1,()=>S.cyl(0.05,0.05,1.3,16,black));
  // windscreen, steering wheel, spare wheel
  S.at([0.22,0.96,0],[0,0,24],1,()=>{ for(const z of [-0.47,0.47]) S.at([0,0.14,z],[0,0,0],1,()=>S.box(0.028,0.30,0.028,chrome,0.01)); S.at([0,0.29,0],[0,0,0],1,()=>S.box(0.028,0.028,0.97,chrome,0.01));
    S.use('windscreen','glass'); S.at([0,0.145,0],[0,0,0],1,()=>S.box(0.008,0.27,0.92,{c:'#cfe8ee',a:0.14,r:0.02,m:0.1},0.003)); S.use('main'); });
  S.at([0.02,0.92,0.21],[0,0,58],1,()=>S.torus(0.14,0.018,0.018,black,{seg:48,ss:12}));
  S.at([-1.90,0.70,0],[0,0,78],1,()=>{ S.torus(0.24,0.075,0.075,black,{seg:64,ss:20}); S.cyl(0.19,0.19,0.07,48,chrome); });
}
SCENES.vehicle=()=>{ const V=typeof variantOf==='function'?variantOf([['noon','cloudy'],['sunset','clear'],['overcast','rain'],['07:40','mist'],['17:15','clear'],['bluehour','clear']]):null; seed(66); const S=new Builder(); const cam={pos:[4.3,1.75,4.6],target:[0.05,0.68,0],fov:34}; S.eye=cam.pos;
  S.at([0,0,0],[0,6,0],1,()=>artCar(S,V?V.cycle(['#b01e1a','#1f4f8a','#1f6a4a','#d9a21a','#e8e2d0','#20242c','#c8561a'],'#b01e1a'):undefined));
  if(!ART_ONLY){
  // contact shadow: soft dark patches under the body and, tighter, under each tyre
  S.use('contact','alpha',{noShadow:1}); S.at([0,0,0],[0,6,0],1,()=>{ const blob=(x,z,rx,rz,a,y)=>{ const n=32, P=(i,k)=>[x+Math.cos(i/n*6.2832)*rx*k,y,z+Math.sin(i/n*6.2832)*rz*k];
      for(let i=0;i<n;i++){ S.tri([x,y,z],P(i+1,0.55),P(i,0.55),{c:'#08060a',a}); S.tri(P(i,0.55),P(i+1,0.55),P(i+1,1),{c:'#08060a',a:a*0.45}); S.tri(P(i,0.55),P(i+1,1),P(i,1),{c:'#08060a',a:a*0.2}); } };
    blob(0,0,2.3,1.05,0.62,0.004); for(const x of [-1.22,1.20]) for(const z of [-0.66,0.66]) blob(x,z,0.36,0.19,0.85,0.007); }); S.use('main');
  // the road, its edge, the verge falling to the sea
  paintSurf(S,400,40,(u,v)=>[-60+120*u,-0.012,-2.0+4.3*v],p=>{ const z=p[2], n=fbm(p[0]*3,1,z*3,4); if(Math.abs(z+1.75)<0.07||Math.abs(z-2.05)<0.07) return hex('#e8dfc4');
      return hex('#4b4643').map(c=>c*(0.85+0.3*n)); },{c:'#4b4643',r:0.85},{flip:true});
  const ground=(x,z)=>z>2.3?0.02*(z-2.3)+0.15*(fbm(x*0.4,2,z*0.4,4)-0.5):z<-2.0?-Math.max(0,-z-3.6)*0.75+0.10*(fbm(x,1,z,4)-0.5)*3*ramp01(-2.4,-4.5,z):-0.04;
  paintSurf(S,260,90,(u,v)=>{ const x=-40+80*u, z=-14+26*v; return [x,(z>-2.0&&z<2.3)?-0.05:ground(x,z),z]; },p=>{ const n=fbm(p[0]*0.8,p[1],p[2]*0.8,4);
      let c=mixC(hex('#7a7a34'),hex('#c09a48'),ramp01(0.4,0.65,n)); return mixC(c,hex('#8d6a52'),ramp01(-0.8,-2.2,p[1])); },{c:'#8a8438',r:0.97},{flip:true});
  for(let i=0;i<2600;i++){ const far=rnd()<0.6, x=rnd(-14,9), z=far?rnd(-4.2,-2.25):rnd(2.45,4.5), y=ground(x,z); if(Math.hypot(x-4.3,z-4.6)<2.0) continue; const L=rnd(0.08,0.28), a=rnd(0,6.28);
    strand(S,s=>[x+Math.cos(a)*0.09*s*s,y+L*s,z+Math.sin(a)*0.09*s*s],()=>[0,0,1],0.012,0.003,{c:['#8a8c38','#c8a84c','#6a7430'][i%3],r:0.9},{n:4,seg:4,taper:s=>1-0.92*s}); }
  // guard posts and rail on the sea side
  for(let x=-30;x<=24;x+=2.2){ S.at([x,0.26,-2.3],[0,0,0],1,()=>S.box(0.13,0.56,0.13,{c:'#e8e0cc',r:0.7},0.02)); S.at([x,0.50,-2.3],[0,0,0],1,()=>S.box(0.135,0.09,0.135,{c:'#b01e1a',r:0.5},0.02)); }
  S.ocean({y:-6,h:0.012,ripple:0,size:900,res:110,foam:0,deep:[0.02,0.10,0.14],abs:[0.45,0.18,0.12],c:[0,-200]});
  // headlands across the bay, far and hazy
  artRidge(S,-190,30,240,'#4e4a62',false,2.2,-7,true); artRidge(S,-330,55,700,'#7a6c88',false,5.3,-7,true);
  }
  S.light([-1.5,1.8,3.5],'#ffd9b0',0.8,9,{size:0.8});
  const P={style:'real',cam,dof:NO_BLUR,preset:'golden',sun:[-0.55,0.34,0.55],clouds:{cov:0.4,den:0.7},fog:0.0032,shadow:{c:[0,0.5,0],r:3.4},ao:{r:0.14,k:1},
    grade:{ca:0,grain:0,con:1.06,sat:1.08,bloom:0.4,vig:0.25}};
  if(V) V.light(S,P,{keepSun:!V.lit,r:22});
  if(V&&V.dark){ P.rim=0.6;   // dusk: headlights on (lenses + glow), the body rimmed by the sky
    S.at([0,0,0],[0,6,0],1,()=>{ for(const sz of [-1,1]){ S.at([1.695,0.82,sz*0.45],[0,0,0],1,()=>S.ssphere([0.03,0.084,0.084],{c:'#fff0c8',e:3.5},32));
 } }); }
  return {S,P,name:'vehicle',subject:{at:[0,0.65,0],r:1.9},focal:{at:[1.5,0.75,0.45],r:0.45}};
};

// ---------- emblem: a rising firebird inside a ring of rays, gold and enamel on a deep field ----------
function artFeather(S,root,ang,len_,w,col,z,bend=0){
  const c=hex(col), dx=Math.cos(ang), dy=Math.sin(ang);
  paintSurf(S,28,40,(u,v)=>{ const s=v, q=u*2-1, wd=w*Math.sin(Math.PI*Math.min(0.985,0.10+0.89*s))**0.75*(1-0.25*s), b=bend*s*s, x=root[0]+dx*len_*s-dy*(q*wd+b), y=root[1]+dy*len_*s+dx*(q*wd+b);
      return [x,y,z+w*0.55*(1-q*q)**0.5*(1-0.6*s)+(Math.abs(q)<0.07?w*0.12:0)]; },
    p=>{ const s=Math.hypot(p[0]-root[0],p[1]-root[1])/len_; return mixC(c,hex('#ffe9a8'),0.55*ramp01(0.5,1.0,s)); },{c,r:0.3,m:0.85},{});
}
SCENES.emblem=()=>{ seed(67); const S=new Builder(); const cam={pos:[0,0,6.9],target:[0,0,0],fov:26}; S.eye=cam.pos;
  const gold={c:'#e0a93a',r:0.26,m:0.95}, enamel={c:'#8c1622',r:0.12,m:0.25};
  // field: deep enamel disc with fine rings
  paintSurf(S,200,60,(u,v)=>{ const t=u*Math.PI*2, r=v*1.12; return [Math.cos(t)*r,Math.sin(t)*r,-0.10+0.07*Math.cos(v*Math.PI/2)]; },
    p=>{ const r=Math.hypot(p[0],p[1]), a=Math.atan2(p[1],p[0]); return mixC(mixC([0.10,0.16,0.30],[0.03,0.05,0.12],ramp01(0,1.1,r)),[0.16,0.24,0.42],ramp01(0.2,0.8,Math.sin(a*36))*ramp01(0.3,1.0,r)*0.55); },{c:'#14213f',r:0.22,m:0.3},{flip:true});
  // ring and rays
  for(const [R,t] of [[1.16,0.055],[1.05,0.014]]) S.at([0,0,0],[90,0,0],1,()=>S.torus(R,t,t,gold,{seg:220,ss:24}));
  // twelve places a quarter: a long flame on the axes, a middle one on the diagonals, short points and beads between
  for(let i=0;i<48;i++){ const a=i/48*6.283, k=i%12, x=Math.cos(a), y=Math.sin(a), out=(r,q=0)=>[x*r-y*q,y*r+x*q,0];
    const ray=(L,w,bend=0)=>strand(S,s=>out(1.20+L*s,bend*Math.sin(Math.PI*s)),()=>[0,0,1],w,w*0.8,gold,{n:14,seg:10,taper:s=>(0.55+0.9*Math.sin(Math.PI*Math.min(1,s*1.25))*(1-s))*(1-0.9*s*s)}),
      bead=(r,R)=>S.at(out(r),[0,0,0],1,()=>S.ssphere(R,gold,20));
    if(k===0){ ray(0.26,0.055); for(const sx of [-1,1]) strand(S,s=>out(1.20+0.15*s,sx*(0.03+0.07*s*s)),()=>[0,0,1],0.022,0.018,gold,{n:14,seg:8,taper:s=>1-0.9*s}); bead(1.215,0.038); }
    else if(k===6){ ray(0.18,0.045); bead(1.405,0.020); }
    else if(k===3||k===9) ray(0.11,0.032,k===3?0.025:-0.025);
    else if(k%2) bead(1.245,0.020);
    else ray(0.07,0.028); }
  // the bird: two raised wings, three rows of feathers each, body, head in profile and a fan tail
  for(const sx of [-1,1]){
    const arm=s=>[sx*(0.10+0.58*s),0.02+0.30*Math.sin(s*2.1),0.06];
    for(const [n,len0,len1,w,col,z,s0] of [[11,0.34,0.66,0.062,'#c8781e',0.02,1],[10,0.24,0.40,0.058,'#d9962a',0.07,0.96],[9,0.15,0.22,0.050,'#eab447',0.12,0.9]])
      for(let i=0;i<n;i++){ const f=i/(n-1), p=arm(f*s0), up=-1.25+2.65*f**1.3, a=sx>0?up:Math.PI-up; artFeather(S,[p[0],p[1]],a,len0+(len1-len0)*f,w,col,z+i*0.0015,sx*0.05*f); }
    strand(S,s=>{ const p=arm(s); return [p[0],p[1]+0.015,0.15]; },()=>[0,0,1],0.052,0.052,gold,{n:40,seg:16,taper:s=>1.1-0.75*s});
  }
  for(let i=-3;i<=3;i++){ const a=-Math.PI/2+i*0.17; artFeather(S,[i*0.022,-0.24],a,0.66-Math.abs(i)*0.06,0.060,i%2?'#d9962a':'#b52a1e',0.05+(3-Math.abs(i))*0.008,i*0.035); }
  artSweep(S,artPath([[0,-0.36,0.10],[0,-0.14,0.14],[0,0.08,0.15],[0.0,0.28,0.14],[0.035,0.44,0.14],[0.10,0.52,0.14]]),s=>{ const r=keyAt([[0,0.02],[1,0.13],[2,0.155],[3,0.070],[4,0.058],[5,0.070]],s*5)[0]; return [r,r*0.62]; },
    (p)=>{ const k=(p[1]*26+Math.abs(Math.sin(p[0]*42))*0.8)%1; return mixC(hex('#b52a1e'),hex('#e0a93a'),ramp01(0.7,0.95,Math.abs(k))*ramp01(0.3,0.1,p[1])); },enamel,64,120);
  S.at([0.11,0.53,0.14],[0,0,0],1,()=>{ S.ssphere([0.090,0.072,0.060],enamel,48);
    strand(S,s=>[0.060+0.17*s,-0.004-0.050*s*s,0],()=>[0,0,1],0.030,0.034,gold,{n:20,seg:14,taper:s=>1-0.95*s});
    S.at([0.028,0.016,0.060],[0,0,-14],1,()=>{ S.ssphere([0.027,0.0085,0.007],{c:'#ffc94a',r:0.1,e:0.35},24); S.at([0.006,0,0.006],[0,0,0],1,()=>S.ssphere([0.0045,0.0075,0.003],{c:'#120804',r:0.1},12));
      strand(S,s=>[-0.034+0.072*s,0.006+0.012*Math.sin(Math.PI*s),0.004],()=>[0,0,1],0.006,0.005,gold,{n:16,seg:8,taper:s=>0.3+0.7*Math.sin(Math.PI*s)}); });
    for(let i=0;i<3;i++) strand(S,s=>[-0.03-(0.17+i*0.03)*s,0.055-0.02*i+(0.12-0.05*i)*Math.sin(s*2.4),0],()=>[0,0,1],0.022,0.012,gold,{n:24,seg:10,taper:s=>1-0.9*s}); });
  S.light([-2.2,2.0,2.2],'#ffd8a0',6,10,{size:0.9}); S.light([2.4,-1.2,1.6],'#7fa8ff',3,8,{size:0.7});
  const P={style:'real',env:'studio',cam,dof:NO_BLUR,bg:{mode:'solid',color:[0.012,0.018,0.038]},sun:[-0.5,0.6,0.62],sunCol:[1.5,1.34,1.12],sky:[0.55,0.62,0.78],gnd:[0.42,0.30,0.18],
    shadow:{c:[0,0,0],r:1.7},ao:{r:0.07,k:1},grade:{ca:0,grain:0,con:1.07,sat:1.08,bloom:0.3,vig:0.25}};
  return {S,P,name:'emblem',subject:{at:[0,0,0.05],r:1.4},focal:{at:[0.11,0.53,0.14],r:0.2}};
};

for(const id of ['portrait','stilllife','landscape','creature','interior','vehicle','emblem']) SCENES[id+'_asset']=artAsset(id);
