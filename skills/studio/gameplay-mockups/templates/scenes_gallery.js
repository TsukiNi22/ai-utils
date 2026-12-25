'use strict';
// =====================================================================
//  Scenes of the online gallery (scripts/gallery.py): a neutral debug scene, one scene per game genre, a VFX stage, the fused
//  presets and the variants (light, mood, HUD theme, post pass, camera) that illustrate each question of the questionnaire.
//  Appended after scenes_example.js and game_example.js (it uses their scenes, env(), merge() and LOOKS.storybook).
// =====================================================================

// ---------- the base renderings as looks, so that any scene renders in any of them with --look ----------
for(const r of ['real','flat','toon','pixel','voxel']) LOOKS[r]=LOOKS[r]||{render:r};

// ---------- fused presets: a projection x a rendering x post passes saved under one name ----------
LOOKS.arcade={proj:'iso',render:'pixel',post:[{fx:'crt',curve:0.04,scan:0.3,mask:0.2,vig:0.5}]};
LOOKS.diorama={render:'clay',post:[{fx:'tiltShift',y:0.27,w:0.13,blur:6,sat:1.2}]};
LOOKS.retroprint={render:'flat',grade:{outline:1},post:[{fx:'dither',levels:4,size:2},{fx:'grade',look:'sepia'},{fx:'paper',k:0.5}]};

// a scene of the gallery derived from another one: mut(sc) changes its P, HUD or name
function sceneFrom(name,base,mut){ SCENES[name]=async()=>{ const sc=await SCENES[base](); mut(sc); sc.name=sc.name||name; return sc; }; }

// ---------- debug: a neutral test bench (primitives, colour checker, figures, plants, water, metal, glass light) ----------
SCENES.debug=()=>{ seed(41); const S=new Builder(); const cam={pos:[6.5,4.4,10.5],target:[0,1,-1.5],fov:45}; S.eye=cam.pos;
  terrain(S,60,60,60,()=>0,(x,y,z)=>((Math.floor(x)+Math.floor(z))&1?'#8b8e93':'#7b7e83'),0);
  const row=[[-4.6,()=>S.sbox(1.4,1.4,1.4,{c:'#d9d9d9',r:0.6},0.06,6)],[-2.4,()=>S.ssphere(0.75,{c:'#c94a3a',r:0.45},28)],
    [-0.3,()=>S.scyl(0.7,0.7,1.5,{c:'#3c8a4a',r:0.55},28)],[1.8,()=>S.cyl(0,0.75,1.5,28,{c:'#2f63c2',r:0.5})],
    [4,()=>S.ssphere(0.75,{c:'#c8ccd0',r:0.12,m:1},28)]];
  for(const [x,fn] of row) S.at([x,x===-4.6?0.7:0.75,0],[0,0,0],1,fn);   // the 1.4 cube is lower
  S.at([0,0.2,-3.2],[0,0,0],1,()=>S.box(7.6,0.4,1.2,'#5e656f',0.04));
  ['#d23a32','#e8892a','#efc93a','#4fa64a','#2f6fd0','#7a4ab0'].forEach((c,i)=>S.at([-3.1+i*1.24,0.8,-3.2],[0,0,0],1,()=>S.box(0.8,0.8,0.8,c,0.03)));
  S.at([0.5,0,-8.5],[0,-10,0],1,()=>house(S,5,4,3));
  S.at([-7.5,0,-6],[0,0,0],1,()=>roundTree(S,5)); S.at([7.5,0,-7],[0,0,0],1,()=>pineTree(S,6.5));
  S.at([-6,0,-1.5],[0,0,0],1,()=>bush(S,0.8)); S.at([6.2,0,-2.6],[0,0,0],1,()=>rockPile(S,1));
  S.at([-1.6,0,2.6],[0,15,0],1,()=>figure(S,{...pose('idle'),build:'f'}));
  S.at([1.4,0,2.8],[0,-20,0],1.1,()=>humanoid(S,{body:'#3d6fb5',legs:'#2b3a55',armR:[-30,0]}));
  S.at([5.6,0.02,2.6],[0,0,0],1,()=>water(S,3.2,2.4,10,'#3a8fc0',0.85,{rim:'#b9b1a2'}));
  S.at([-4.4,0,3],[0,30,0],1,()=>crate(S,0.9)); S.at([-3.4,0,3.6],[0,0,0],1,()=>barrel(S));
  S.at([3.2,0,-4.8],[0,0,0],1,()=>lampPost(S,3.6));
  return {S,P:{style:'real',cam,time:'11:00',shadow:{c:[0,0,-2],r:13},grade:{con:1.04}},name:'debug'};
};

// ---------- RPG village: third person, a plaza with a well and a market, villagers, a quest giver ----------
// snow on the top of a ridge roof (ridge along x): eaves half depth D at height y, ridge H higher; the roof colour stays at the edges
function snowRoof(S,y,X,D,H){ const t=0.42, d=D*(1-t), y0=H*t+0.1;
  S.at([0,y,0],[0,0,0],1,()=>S.hull([[-X,y0,-d],[X,y0,-d],[-X,y0,d],[X,y0,d],[-X,H+0.09,0],[X,H+0.09,0]],{c:'#e9eef6',r:0.8})); }
function villageScene(o={}){ const V=typeof variantOf==='function'?variantOf():null; seed(42); const S=new Builder();
  const pick=(list,def)=>V?V.cycle(list,def):def;
  const cam=o.fp?{pos:[0.4,1.65,-1.2],target:[-0.4,1.3,-14],fov:64}:{pos:[1.6,3.3,4.6],target:[0,1.2,-12],fov:55}; S.eye=cam.pos;
  const h=(x,z)=>relief(x,z,0.04,0.5), path=(x,z)=>(Math.abs(x+Math.sin(z*0.15)*1.2)<1.5&&z>-12)||Math.hypot(x,z+13)<6.5;
  const snow=!!(V&&V.snow), lit=!!(V&&V.lit), WHITE={c:'#e9eef6',r:0.8};
  terrain(S,140,140,70,h,()=>snow?'#dfe6ef':'#78a84e',0.02);
  const ground=(x,z)=>{ const u=(x+70)/2, w=(z+70)/2, i=Math.floor(u), k=Math.floor(w), a=u-i, b=w-k, y=(p,q)=>h(-70+2*(i+p),-70+2*(k+q));   // height on the facets of terrain()
    if((i+k)%2) return a>b?y(0,0)+(y(1,0)-y(0,0))*a+(y(1,1)-y(1,0))*b:y(0,0)+(y(1,1)-y(0,1))*a+(y(0,1)-y(0,0))*b;
    return a+b<1?y(0,0)+(y(1,0)-y(0,0))*a+(y(0,1)-y(0,0))*b:y(1,1)+(y(0,1)-y(1,1))*(1-a)+(y(1,0)-y(1,1))*(1-b); };
  const dirtC=snow?'#b9ab99':'#b99b68', dirt=hex(dirtC), lay=(nu,nv,up,at)=>paintSurf(S,nu,nv,(u,v)=>{ const [x,z]=at(u,v); return [x,ground(x,z)+up,z]; },()=>dirt,{c:dirtC},{});
  lay(12,188,0.015,(u,v)=>{ const z=35-47*v; return [(u-0.5)*3-Math.sin(z*0.15)*1.2,z]; });
  lay(96,26,0.02,(u,v)=>[Math.cos(u*2*Math.PI)*6.5*v,-13+Math.sin(u*2*Math.PI)*6.5*v]);
  const put=(x,z,ry,sc,fn)=>S.at([x,h(x,z),z],[0,ry,0],sc,fn);
  if(!snow) groundDetail(S,{area:[-14,-22,14,4],n:240,seed:42,y:ground,keep:(x,z)=>!path(x,z)&&Math.abs(x+Math.sin(z*0.15)*1.2)>2.2});
  // variants: roof and awning colours of the village
  const [roofs,awning]=pick([[null,'#c0473a'],[['#3f5f8a','#4a6a7a','#35507a','#5a5a6a','#2f6a6a','#44607a'],'#3f6fb0'],[['#5f7a3a','#7a6a2a','#4a6a3a','#6a5a3a','#8a7a3a','#556a30'],'#4a8a4a'],
    [['#b0653a','#c07a3a','#9a4a2a','#a85a3a','#8a4a30','#b86a2a'],'#d98a2a'],[['#6a4a7a','#54487a','#7a4a6a','#4a4a6a','#6a3a5a','#5a5a8a'],'#7a4a8a']],[null,'#c0473a']);
  [[-10.5,-14,70,6,'#e3d4b4','#9c4a36'],[10,-15,-70,5.5,'#d8c2a0','#5a6a8a'],[-6,-23,10,5,'#e9dfc8','#a8463a'],
    [6.5,-25,-15,6,'#cfb592','#7a5a3a'],[15,-5,-80,5,'#e2d6c0','#4a6a3a'],[-14,-3,80,5,'#ddd0b8','#8a3a2a']].forEach(([x,z,r,w,c,rf],i)=>put(x,z,r,1,()=>{ house(S,w,4.5,3,{wall:c,roof:roofs?roofs[i]:rf,night:lit});
      if(snow) snowRoof(S,3,w/2+0.14,2.55,1.65);
      if(lit) S.light([0,1.7,3.3],'#ffb45a',V.dark?2.6:1.2,8); }));
  put(0,-13,0,1,()=>{ S.at([0,0.45,0],[0,0,0],1,()=>S.scyl(1.1,1.15,0.9,{c:'#8a8578',r:0.9,p:'rock',s:0.5},20));
    S.at([0,0.86,0],[0,0,0],1,()=>S.cyl(0.92,0.92,0.04,20,{c:'#1f3a4a',r:0.1}));
    for(const x of [-1,1]) S.at([x,1.4,0],[0,0,0],1,()=>S.box(0.15,1.9,0.15,'#6b4a33'));
    S.at([0,2.45,0],[0,0,0],1,()=>S.hull([[-1.4,0,-0.9],[1.4,0,-0.9],[-1.4,0,0.9],[1.4,0,0.9],[-1.4,0.7,0],[1.4,0.7,0]],{c:'#9c4a36'})); if(snow) snowRoof(S,2.45,1.33,0.9,0.7); });
  put(4.6,-8,-20,1,()=>{ S.at([0,0.45,0],[0,0,0],1,()=>S.box(2.6,0.9,1.2,'#7a5536',0.03)); for(const x of [-1.2,1.2]) S.at([x,1.2,-0.5],[0,0,0],1,()=>S.box(0.1,2.4,0.1,'#6b4a33'));
    S.at([0,2.4,0.1],[-18,0,0],1,()=>{ for(let i=0;i<6;i++) S.at([-1.25+i*0.5,0,0],[0,0,0],1,()=>S.box(0.5,0.06,1.8,i%2?'#e9e4d8':awning)); });
    for(let i=0;i<5;i++) S.at([-0.9+i*0.45,0.98,0.1],[0,0,0],1,()=>S.ssphere(0.14,{c:['#d9452e','#e8b03a','#7aa63a','#d9452e','#e8892a'][i]},10)); });
  put(-4,-6,10,1,()=>crate(S,0.8)); put(-4.7,-5.4,0,1,()=>barrel(S,0.32,0.9,'#7a5536'));
  for(let i=0;i<6;i++) put(-3.2,-1-i*1.6*0+i*-1.9,90,1,()=>fence(S,1.8));
  for(let i=0;i<5;i++) put(3.6,-1-i*1.9,90,1,()=>fence(S,1.8));
  if(snow){ for(const x of [-3.2,3.6]) for(let i=0;i<(x<0?6:5);i++) put(x,-1-i*1.9,90,1,()=>{ S.at([0,0.83,0],[0,0,0],1,()=>S.box(1.8,0.07,0.1,WHITE,0.02)); for(const q of [-0.9,0,0.9]) S.at([q,1.04,0],[0,0,0],1,()=>S.box(0.15,0.09,0.15,WHITE,0.03)); });
    put(-4,-6,10,1,()=>S.at([0,0.83,0],[0,0,0],1,()=>S.box(0.76,0.07,0.76,WHITE,0.02))); put(4.6,-8,-20,1,()=>S.at([0,2.47,0.1],[-18,0,0],1,()=>S.box(3.0,0.07,1.2,WHITE,0.02))); }
  if(lit) for(const [x,z] of [[-2.6,-7],[2.9,-12.5]]) put(x,z,0,1,()=>{ lampPost(S,2.6); S.light([0,2.3,0.3],'#ffc46a',V.dark?3:1.4,9); });
  for(let i=0;i<34;i++){ const a=rnd(0,6.283), d=rnd(20,42), x=Math.cos(a)*d, z=Math.sin(a)*d-14; if(z>2&&Math.abs(x)<14) continue; put(x,z,rnd(0,360),rnd(0.9,1.3),()=>{ if(i%3){ const th=rnd(4,6); roundTree(S,th,snow?'#8fae96':undefined); if(snow) S.at([0,th*0.93,0],[0,0,0],1,()=>S.ssphere([th*0.22,th*0.08,th*0.22],WHITE,14)); }
      else { const th=rnd(5,8); pineTree(S,th,snow?'#4f7a62':undefined); if(snow) for(let k=0;k<3;k++) S.at([0,th*(0.3+k*0.2)+th*0.12+th*0.11,0],[0,0,0],1,()=>S.cyl(0,th*(0.3-k*0.07)*0.42,th*0.15,7,WHITE)); } }); }
  for(let i=0;i<8;i++){ const x=rnd(-12,12), z=rnd(-20,-2); if(path(x,z)||Math.abs(x)<4) continue; put(x,z,0,1,()=>bush(S,rnd(0.5,0.8))); }
  put(-2.4,-11,40,1,()=>figure(S,{...pose('talk'),build:'f',age:'elder',hairStyle:'bun',suit:CLOTH('#5a4a7a'),jacket:CLOTH('#8a7a5a',{s:0.5}),backpack:false,glove:false}));
  put(2.6,-17,-160,1,()=>humanoid(S,{body:'#c9a35a',legs:'#3d3a35',armR:[-20,0]})); put(-5,-18,120,1,()=>humanoid(S,{body:'#3c6e47',legs:'#2a2f3a',armL:[-30,0]}));
  put(6.2,-9.5,-60,1,()=>humanoid(S,{body:'#a33b2f',legs:'#2a2f3a',armR:[-60,-10]}));
  put(2.2,-4.5,-120,1,()=>quadruped(S,{kind:'dog',col:'#9a7048'}));
  if(!o.fp) put(0.6,-2,180,1,()=>S.at([0,-0.026,0],[0,0,0],1,()=>figure(S,{...pose('walk',{phase:0.3}),build:'m',suit:CLOTH('#3d6fb5'),jacket:CLOTH('#6b4a33',{s:0.5}),backpack:true})));   // the walk pose lifts the soles
  else fpArm(S,cam,{tool:'sword',sleeve:CLOTH('#3d6fb5'),glove:{c:'#6b4a33',r:0.7}});
  if(!(V&&V.dark)) for(const [x,y,z,r] of [[-30,22,-80,6],[18,26,-95,8],[45,20,-70,5]]) S.at([x,y,z],[0,0,0],1,()=>cloudPuff(S,r));
  const P={style:'toon',cam,time:'16:30',fog:0.004,shadow:{c:[0,0,-10],r:24},grade:{sat:1.15,con:1.06}};
  const hud=r=>`<div style="position:absolute;left:28px;top:24px">${hudHearts(4,5)}</div>`+hudObjective(28,92,'The Old Well',[['Talk to Elder Mara',false],['Buy apples',true]])+
    hudMinimap(1700,24,190,[[0.5,0.55,'#2fa84f'],[0.42,0.4,'#f2c14e'],[0.6,0.3,'#e5484d']])+hudHotbar([['sword','Sword'],['shield','Shield'],['potion','Potion',3],['map','Map']],0)+
    (o.fp?'':hudTag(r.project([-2.4,h(-2.4,-11)+2.1,-11]),'Elder Mara · !'));
  if(V) V.light(S,P,{r:32,cover:false});
  return {S,P,theme:'fantasy',hud,name:o.fp?'village first person':'rpg village'};
}
SCENES.village=()=>villageScene();

// ---------- FPS: first person in a military compound at dusk, enemies behind cover, a rifle in hand ----------
SCENES.fps=()=>{ seed(43); const S=new Builder(); const cam={pos:[0,1.65,6],target:[-0.5,1.35,-20],fov:62}; S.eye=cam.pos;
  S.at([0,-0.05,-20],[0,0,0],1,()=>S.box(90,0.1,90,{c:'#6b6a66',r:0.9,p:'rock',s:2}));
  const conc={c:'#8d8a84',r:0.85,p:'panels',s:1.2}, cont=c=>METAL(c,{s:0.6,r:0.5,g:0.5});
  for(const [x,z,w,r] of [[-12,-30,26,0],[13,-28,20,0],[-20,-14,24,90],[21,-12,22,90]]) S.at([x,1.6,z],[0,r,0],1,()=>S.box(w,3.2,0.5,conc,0.03));
  for(const [x,z,r,c] of [[-8,-16,10,'#8a3a2a'],[8.5,-20,-8,'#2f5d8a'],[-11,-22,80,'#4b5a3a'],[9,-12,90,'#8a6a34']]) S.at([x,1.3,z],[0,r,0],1,()=>S.box(2.4,2.6,6,cont(c),0.03));
  S.at([8.5,3.9,-20],[0,-8,0],1,()=>S.box(2.4,2.6,6,cont('#7a7f86'),0.03));
  for(let i=0;i<7;i++) S.at([-2.2+i*0.7,0.2,-9],[0,rnd(-6,6),0],1,()=>S.capsule([-0.32,0,0],[0.32,0,0],0.17,0.17,{c:'#8a7a5a',r:0.95,p:'fabric',s:0.2},10));
  for(let i=0;i<6;i++) S.at([-2+i*0.7,0.5,-9],[0,rnd(-6,6),0],1,()=>S.capsule([-0.32,0,0],[0.32,0,0],0.16,0.16,{c:'#7f7052',r:0.95,p:'fabric',s:0.2},10));
  S.at([4,0,-6],[0,20,0],1,()=>crateStack(S,5,0.9)); S.at([-4.5,0,-4],[0,0,0],1,()=>barrel(S,0.35,1,'#4b5a3a')); S.at([-5.2,0,-4.6],[0,0,0],1,()=>barrel(S,0.35,1,'#8a3a2a'));
  S.at([-15,0,-26],[0,0,0],1,()=>{ for(const [x,z] of [[-1.5,-1.5],[1.5,-1.5],[-1.5,1.5],[1.5,1.5]]) S.at([x,3.5,z],[0,0,0],1,()=>S.box(0.25,7,0.25,'#5a4a3a'));
    S.at([0,7,0],[0,0,0],1,()=>S.box(4,0.3,4,'#6b5a45')); S.at([0,8.4,0],[0,0,0],1,()=>S.hull([[-2.3,0,-2.3],[2.3,0,-2.3],[-2.3,0,2.3],[2.3,0,2.3],[0,1.2,0]],'#4a4038')); });
  for(const [x,z,r,flash] of [[-2.2,-17,12,1],[5.5,-24,-25,0],[-9.5,-27,20,0]]) S.at([x,0,z],[0,r,0],1,()=>{ figure(S,{...pose('aim',{side:'R'}),build:'m',suit:CLOTH('#4d4a3c'),plate:PAINT('#3b3f33',{s:0.3})});
    if(flash) muzzleFlash(S,[0.25,1.45,1],[0,0,1],{eye:cam.pos,s:0.25,power:2}); });
  const rifle=S=>{ const g={c:'#2a2d31',r:0.45,m:0.6}, d={c:'#3b3f45',r:0.5,m:0.5};
    S.at([0,0.1,0.14],[0,0,0],1,()=>S.box(0.055,0.085,0.6,g,0.01)); S.at([0,0.1,0.55],[90,0,0],1,()=>S.cyl(0.016,0.016,0.28,10,d));
    S.at([0,0.02,0.18],[12,0,0],1,()=>S.box(0.04,0.16,0.07,d,0.01)); S.at([0,0.17,0.1],[90,0,0],1,()=>S.cyl(0.025,0.025,0.2,12,g));
    S.at([0,0.17,0.21],[0,0,0],1,()=>S.ssphere([0.022,0.022,0.004],EM('#ff5040',1.5),8)); S.at([0,0.06,-0.2],[0,0,0],1,()=>S.box(0.05,0.11,0.22,d,0.015)); };
  fpArm(S,cam,{tool:rifle,fist:[0.26,-0.31,-0.52],sleeve:CLOTH('#4d4a3c'),band:{c:'#3b3f33'}});
  const P={style:'real',cam,time:'17:50',fog:0.006,fogH:0.05,shadow:{c:[0,0,-14],r:24},dof:{focus:18,range:60,max:2},grade:{con:1.08,bloom:0.4}};
  const hud=r=>{ const t=r.project([-2.2,2.1,-17]); return hudCross()+hudTarget(t[0]+30,t[1]-60,'Hostile','42 m',2,3)+
    hudPanel('left:28px;bottom:28px;width:300px',hudBar('Health',78,100)+hudBar('Armor',40,100,{mt:10}))+
    hudPanel('right:28px;bottom:28px',hudStat('Ammo','24','/ 90'))+hudMinimap(28,24,180,[[0.5,0.6,'#7fe3a2'],[0.42,0.3,'#e5484d'],[0.62,0.22,'#e5484d']])+
    hudFeed(1500,30,['Kestrel ▸ Viper','Echo ▸ Raven']); };
  return {S,P,theme:'flat',hud,name:'fps compound'};
};

// ---------- strategy: an isometric RTS map, two bases, a gold mine, selected units ----------
SCENES.strategy=()=>{ seed(44); const S=new Builder(); const cam={pos:[30,30,30],target:[0,0,-1],ortho:11.5,near:1,far:300}; S.eye=cam.pos;
  noiseSeed(44); const road=[[-7,5],[-3,1],[3,-4],[8,-9]];
  groundDetail(S,{area:[-20,-20,20,20],n:240,seed:44,keep:(x,z)=>!onPath(x,z,road,3)&&Math.hypot(x+11,z-6)>7&&Math.hypot(x-11,z+11)>7&&Math.hypot(x-2,z-9)>9});
  terrain(S,100,100,160,()=>0,(x,y,z)=>onPath(x,z,road,2.2)?'#bb9d68':fbm2(x*0.05,z*0.05)>0.58?'#a98d5e':((Math.floor(x/3)+Math.floor(z/3))&1?'#6fa64e':'#69a04a'),0.02);
  S.at([2,0.03,9],[0,0,0],1,()=>water(S,16,7,10,'#3a8fc0',0.9,{rim:'#d8c48f',round:3}));
  const base=(x,z,c)=>S.at([x,0,z],[0,0,0],1,()=>{ S.at([0,1.6,0],[0,0,0],1,()=>S.box(4.5,3.2,4.5,'#cfc6b4',0.05));
    S.at([0,3.2,0],[0,0,0],1,()=>S.hull([[-2.6,0,-2.6],[2.6,0,-2.6],[-2.6,0,2.6],[2.6,0,2.6],[0,2.2,0]],c));
    for(const [tx,tz] of [[-4,3.5],[3.5,-4]]) S.at([tx,0,tz],[0,0,0],1,()=>{ S.at([0,1.8,0],[0,0,0],1,()=>S.scyl(0.8,0.9,3.6,'#b8b0a0',12)); S.at([0,4,0],[0,0,0],1,()=>S.cyl(0,1.1,1.4,12,c)); });
    S.at([4,0,3],[0,-90,0],1,()=>house(S,3.5,3,2.2,{roof:c})); S.at([0,4.6,2.4],[0,0,0],1,()=>S.box(0.06,2.4,0.06,'#383c43')); S.at([0.5,5.4,2.4],[0,0,0],1,()=>S.box(1,0.6,0.03,c)); });
  base(-11,6,'#2f63c2'); base(11,-11,'#c0473a');
  S.at([9,0,5],[0,0,0],1,()=>{ S.rock(1.8,30,{c:'#7f7a72',r:0.9,p:'rock',s:0.8},[1.2,0.7,1]); for(let i=0;i<6;i++) S.at([rnd(-1.3,1.3),rnd(0.6,1.2),rnd(-1,1)],[rnd(-30,30),0,rnd(-30,30)],1,()=>gem(S,rnd(0.25,0.4),'#f2c14e')); });
  for(let i=0;i<40;i++){ const x=rnd(-40,40), z=rnd(-40,40); if(Math.hypot(x+11,z-6)<9||Math.hypot(x-11,z+11)<9||Math.hypot(x-2,z-9)<9||Math.abs(x-z*0.4)<7) continue; S.at([x,0,z],[0,rnd(0,360),0],1,()=>i%2?pineTree(S,rnd(3,5)):roundTree(S,rnd(3,4))); }
  const ring=(c)=>{ for(let k=0;k<14;k++) S.at([Math.cos(k/14*6.283)*0.7,0.03,Math.sin(k/14*6.283)*0.7],[0,-k/14*360,0],1,()=>S.box(0.12,0.04,0.3,EM(c,1.2))); };
  for(let i=0;i<6;i++){ const x=-3+(i%3)*1.4, z=1+Math.floor(i/3)*1.4; S.at([x,0,z],[0,135,0],1.2,()=>{ humanoid(S,{body:'#2f63c2',legs:'#2a2f3a',armR:[-40,0]}); ring('#7fe3a2'); }); }
  for(let i=0;i<5;i++){ const x=4+(i%3)*1.3, z=-4-Math.floor(i/3)*1.4; S.at([x,0,z],[0,-45,0],1.2,()=>humanoid(S,{body:'#c0473a',legs:'#3a2a2a',armL:[-50,0],armR:[-70,0]})); }
  const P={style:'toon',cam,bg:{mode:'solid',color:[0.09,0.1,0.14]},sun:[-0.4,0.8,0.25],sunCol:[1.2,1.12,1.0],sky:[0.4,0.45,0.55],gnd:[0.3,0.3,0.25],shadow:{c:[0,0,0],r:30},grade:{sat:1.12}};
  const hud=r=>hudPanel('left:50%;top:18px;transform:translateX(-50%)',`<div class="row" style="gap:28px;font-size:20px">${icon('coin',26)} 1 240 ${icon('box',26)} 580 ${icon('user',26)} 18 / 40</div>`)+
    hudMinimap(24,850,200,[[0.25,0.6,'#2f63c2'],[0.75,0.25,'#c0473a'],[0.6,0.55,'#f2c14e']])+
    hudCards(260,890,220,4,[['sword','Squad','6 soldiers','',''],['shield','Guard','hold the line','',''],['build','Build','tower','150','sel'],['gear','Upgrade','armour II','300','lock']]);
  return {S,P,theme:'flat',hud,name:'strategy rts'};
};

// ---------- racing: a chase camera behind the player's car, a sunset straight, rivals ahead ----------
SCENES.racing=()=>{ seed(45); const S=new Builder(); const cam={pos:[2,2.5,5],target:[0.6,1,-24],fov:62}; S.eye=cam.pos;
  noiseSeed(45); terrain(S,420,420,90,(x,z)=>{ const d=Math.abs(x)-16; return d>0?d*0.35*(0.4+fbm2(x*0.01,z*0.01)):-0.05; },(x,y)=>y>18?'#8a8578':'#6f8f45');
  S.at([0,0.01,-120],[0,0,0],1,()=>S.box(12,0.04,280,{c:'#3a3c40',r:0.8,p:'rock',s:3}));
  for(let z=0;z>-260;z-=9) S.at([0,0.04,z],[0,0,0],1,()=>S.box(0.22,0.02,3.5,'#e8e4da'));
  for(const s of [-1,1]){ S.at([s*5.6,0.04,-120],[0,0,0],1,()=>S.box(0.2,0.02,280,'#e8e4da'));
    for(let z=2;z>-260;z-=2) S.at([s*6.5,0.08,z],[0,0,0],1,()=>S.box(1,0.12,2,(Math.round(z/2)&1)?'#d23a32':'#f2f2ef'));
    for(let z=-10;z>-260;z-=14) S.at([s*rnd(10,18),0,z],[0,rnd(0,360),0],rnd(0.8,1.2),()=>pineTree(S,rnd(6,9))); }
  S.at([0,0,-70],[0,0,0],1,()=>{ for(const s of [-1,1]) S.at([s*7.4,3.2,0],[0,0,0],1,()=>S.box(0.6,6.4,0.6,'#d9d9d9'));
    for(let i=0;i<16;i++) for(let j=0;j<2;j++) S.at([-7.5+i+0.5,6.2+j*0.6,0],[0,0,0],1,()=>S.box(1,0.6,0.3,(i+j)&1?'#1b1d22':'#f2f2ef')); });
  for(const [x,z,c] of [[1.8,-3,'#d23a32'],[-2.2,-15,'#2f63c2'],[2.6,-27,'#efc93a'],[-1.4,-42,'#3c8a4a'],[2,-58,'#f2f2ef']]) S.at([x,0,z],[0,180,0],1,()=>car(S,{body:c}));
  const P={style:'real',cam,time:'18:55',fog:0.0022,shadow:{c:[0,0,-14],r:26},dof:{focus:9,range:90,max:2},grade:{con:1.08,sat:1.08,bloom:0.45}};
  const hud=r=>hudPanel('right:36px;bottom:30px;text-align:right',`<div class="lab">km/h</div><div style="font-size:72px;font-weight:800;line-height:1">218</div><div class="sm">gear 5</div>`)+
    hudPanel('left:28px;top:24px',`<div class="row" style="gap:30px"><div>${hudStat('Pos','2','/ 8')}</div><div>${hudStat('Lap','2','/ 3')}</div><div>${hudStat('Time','1:42.6')}</div></div>`)+
    hudMinimap(1700,24,190,[[0.3,0.7,'#7fe3a2'],[0.35,0.62,'#e5484d'],[0.4,0.5,'#f2c14e']]);
  return {S,P,theme:'flat',hud,name:'racing sunset'};
};

// ---------- space shooter: a chase camera behind a starfighter, enemy fighters, lasers, asteroids, a planet ----------
function starfighter(S,col='#d8dde3',acc='#e5484d',glow='#7fd8ff'){ const hull=PAINT(col,{s:0.5}), dark={c:'#30353c',r:0.5,m:0.6};
  S.capsule([0,0,-2.2],[0,0,1.8],0.45,0.32,hull,14);
  S.at([0,0.32,-0.5],[0,0,0],1,()=>S.ssphere([0.3,0.22,0.7],{c:'#1d2a3a',r:0.08,m:0.3},14));
  for(const s of [-1,1]){ S.hull([[s*0.3,0.08,-1.1],[s*0.3,-0.08,-1.1],[s*0.3,0.08,1.3],[s*0.3,-0.08,1.3],[s*2.7,0.03,0.9],[s*2.7,-0.03,1.6]],hull);
    S.at([s*2.7,0,0.7],[0,0,0],1,()=>S.box(0.12,0.12,2.2,acc)); S.at([s*0.75,-0.1,1.75],[90,0,0],1,()=>S.cyl(0.24,0.3,0.6,12,dark));
    S.at([s*0.75,-0.1,2.06],[0,0,0],1,()=>S.ssphere([0.2,0.2,0.05],EM(glow,2),10)); S.part([s*0.75,-0.1,2.3],{kind:'glow',s:0.45,c:glow,a:0.4}); } }
SCENES.shooter=()=>{ seed(46); const S=new Builder(); const cam={pos:[0.4,2.1,8.5],target:[0,0.4,-12],fov:60}; S.eye=cam.pos;
  S.at([0,0,0],[0,0,-12],1,()=>starfighter(S));
  for(const [x,y,z,r] of [[-7,2.5,-30,160],[6,-1.5,-42,200],[13,4,-58,175]]) S.at([x,y,z],[0,r,rnd(-25,25)],1,()=>starfighter(S,'#5a5f66','#ff8a2a','#ff5a3a'));
  laser(S,[2.7,0,-1.5],[-6.6,2.4,-29],{col:'#7fd8ff',eye:cam.pos}); laser(S,[-2.7,0,-1.5],[-7.2,2.6,-29.5],{col:'#7fd8ff',eye:cam.pos});
  laser(S,[6,-1.5,-40],[1.5,0.2,-6],{col:'#ff4a3a',eye:cam.pos});
  explosion(S,[13,4,-58],{r:3,t:0.3,hot:0.8,arcs:6});
  for(let i=0;i<70;i++){ const p=[rnd(-60,60),rnd(-25,25),rnd(-140,-10)]; if(Math.abs(p[0])<6&&Math.abs(p[1])<4) continue; S.at(p,[rnd(0,360),rnd(0,360),0],1,()=>S.rock(rnd(0.4,2.4),12,{c:'#7a746c',r:0.9,p:'rock',s:1},[1,0.7,0.9])); }
  S.at([-430,170,-1000],[0,0,0],1,()=>S.ssphere(90,{c:'#c08a5a',r:0.85,p:'rock',s:30},48));
  const P=merge(env('space'),{cam,sun:[0.5,0.4,0.6],grade:{bloom:0.8,con:1.06}});
  const hud=r=>{ const t=r.project([-7,3.6,-30]); return hudCross()+hudTarget(t[0]+40,t[1]-40,'Raider','320 m',1,3)+
    hudPanel('left:28px;bottom:28px;width:300px',hudBar('Shield',64,100)+hudBar('Hull',88,100,{mt:10}))+hudPanel('right:28px;top:24px',hudStat('Score','48 250'))+
    hudPanel('right:28px;bottom:28px',hudStat('Missiles','4','/ 6')); };
  return {S,P,theme:'scifi',hud,name:'space shooter'};
};

// ---------- survival horror: a dark hospital corridor lit by a flashlight, a figure at the end ----------
SCENES.horror=()=>{ seed(47); const S=new Builder(); const cam={pos:[1.1,1.7,2.8],target:[-0.1,1.25,-12],fov:56}; S.eye=cam.pos;
  const wall={c:'#8a9388',r:0.8,p:'panels',s:1.2,g:0.8}, floor={c:'#5a5c55',r:0.6,p:'panels',s:0.6,g:0.7};
  S.at([0,-0.05,-12],[0,0,0],1,()=>S.box(4,0.1,34,floor)); S.at([0,3.05,-12],[0,0,0],1,()=>S.box(4,0.1,34,{c:'#6b6f68',r:0.9}));
  for(const s of [-1,1]) S.at([s*2.05,1.5,-12],[0,0,0],1,()=>S.box(0.1,3,34,wall));
  S.at([0,1.5,-28.5],[0,0,0],1,()=>S.box(4,3,0.1,wall));
  for(let i=0;i<6;i++){ const s=i&1?1:-1, z=-3-i*4.2; S.at([s*1.99,1.05,z],[0,0,0],1,()=>S.box(0.06,2.1,1.1,{c:'#4a3d30',r:0.6}));
    S.at([s*1.95,1.0,z+0.4],[0,0,0],1,()=>S.box(0.06,0.06,0.1,'#b8b0a0')); }
  S.at([-1.2,0,-9],[0,28,4],1,()=>{ S.at([0,0.8,0],[0,0,0],1,()=>S.box(0.75,0.12,1.9,{c:'#c8c8c0',r:0.6})); for(const [x,z] of [[-0.3,-0.85],[0.3,-0.85],[-0.3,0.85],[0.3,0.85]]) S.at([x,0.4,z],[0,0,0],1,()=>S.cyl(0.02,0.02,0.8,6,METAL('#9aa0a6'))); });
  for(let i=0;i<14;i++) S.at([rnd(-1.7,1.7),0.005,rnd(-20,0)],[0,rnd(0,360),0],1,()=>S.box(0.21,0.004,0.29,{c:'#e0ddd0',r:0.9}));
  S.at([1.5,0,-14],[0,-20,8],1,()=>S.box(0.5,1.4,0.5,'#5a6a5a',0.03));
  for(const z of [-6,-14,-22]) S.at([0,2.96,z],[0,0,0],1,()=>S.box(0.25,0.05,1.2,z===-14?EM('#cfe0ff',0.6):{c:'#9a9a90',r:0.5}));
  S.light([0,2.7,-14],'#cfe0ff',2.5,8);
  S.light([0,2.4,-27.5],'#ff3a30',2.5,9);
  S.at([0.1,0,-9.5],[0,-10,0],1.2,()=>humanoid(S,{body:'#6a6e66',legs:'#44483f',skin:'#c2c8b4',armL:[-10,10],armR:[-15,-10]}));   // the threat, near enough to be read
  S.light([-0.4,2.4,-11],'#ff3a30',5,6); S.light([-1.2,2.3,1.2],'#9fc4ff',3,4.5);   // red behind it, a cold rim on the hero
  S.at([0.55,0,0.6],[0,180,0],1,()=>figure(S,{...pose('walk',{phase:0.1}),build:'f',suit:CLOTH('#3a3f47'),jacket:CLOTH('#5a4a3a',{s:0.5}),backpack:false}));
  S.spot([0.95,1.35,0.1],[0,1.0,-10],'#fff1d8',110,40,30,{size:0.08});
  const P={style:'real',cam,bg:{mode:'solid',color:[0,0,0]},sun:[0.2,-1,0.1],sunCol:[0,0,0],sky:[0.15,0.18,0.2],gnd:[0.08,0.08,0.08],fog:0.03,fogCol:[0.05,0.065,0.075],
    ao:{r:0.5,k:1},grade:{expo:1.35,con:1.1,sat:0.85,vig:0.45,grain:0.05}};
  const hud=r=>hudPanel('left:28px;bottom:28px;width:260px',hudBar('Health',35,100)+hudBar('Battery',22,100,{mt:10}))+hudPanel('right:28px;bottom:28px',`<div class="row" style="gap:14px">${icon('potion',28)} 1 ${icon('box',28)} 6</div>`);
  return {S,P,theme:'flat',hud,name:'survival horror'};
};

// ---------- city builder: a high view over a town at noon, a build toolbar ----------
SCENES.citybuilder=()=>{ seed(48); const S=new Builder(); const cam={pos:[118,105,138],target:[0,0,0],fov:38}; S.eye=cam.pos;
  cityBlock(S,{nx:3,nz:3,night:0,cars:30,people:40,eye:cam.pos});
  const P={style:'real',cam,preset:'noon',fog:0.0003,shadow:{c:[0,0,0],r:120},grade:{con:1.05,sat:1.08}};
  const hud=r=>hudPanel('left:50%;top:18px;transform:translateX(-50%)',`<div class="row" style="gap:28px;font-size:20px">${icon('coin',26)} $ 84 300 ${icon('user',26)} 12 480 ${icon('star',26)} 82 %</div>`)+
    hudHotbar([['build','Road'],['box','Homes'],['coin','Shops'],['gear','Industry'],['star','Park']],1);
  return {S,P,theme:'flat',hud,name:'city builder'};
};

// ---------- VFX stage: one effect at a time in front of a dusk backdrop ----------
const VFX=['fire','smoke','explosion','muzzle','lightning','laser','shield','magic','trail','rain','snow','sparks','dust'];
function vfxStage(kind){ seed(49); const S=new Builder(); const cam={pos:[0,2.4,9],target:[0,1.3,0],fov:50}; S.eye=cam.pos;
  S.at([0,-0.05,0],[0,0,0],1,()=>S.box(80,0.1,80,{c:kind==='snow'?'#dfe4ea':'#4d4a46',r:0.9,p:'rock',s:2}));
  for(const [x,z] of [[-5,-4],[5.5,-5],[-7,-9],[8,-10]]) S.at([x,0,z],[0,rnd(0,360),0],1,()=>crateStack(S,3,1));
  for(let i=0;i<12;i++) S.at([rnd(-30,30),0,rnd(-40,-16)],[0,0,0],1,()=>pineTree(S,rnd(6,9),'#2f4a36'));
  const k={
    fire:()=>{ for(let i=0;i<5;i++){ const a=i/5*6.283; S.tube([Math.cos(a)*0.5,0.02,Math.sin(a)*0.5],[Math.cos(a)*0.05,0.5,Math.sin(a)*0.05],0.05,7,{c:'#5a3f2a',r:0.9}); } fire(S,[0,0.05,0],{h:1.6,shadow:1}); },
    smoke:()=>{ smoke(S,[0,0,-1],{h:9,r:1.4,a:0.7}); fire(S,[0,0,-1],{h:0.6}); },
    explosion:()=>explosion(S,[0,0,-2],{r:2.6,t:0.3,hot:0.8,arcs:6}),
    muzzle:()=>S.at([1,0,1],[0,-80,0],1,()=>{ figure(S,{...pose('aim',{side:'R'}),build:'m'}); muzzleFlash(S,[0.25,1.45,1],[0,0,1],{eye:cam.pos,s:0.35,power:3}); }),
    lightning:()=>lightning(S,[2,18,-14],[0.4,0,-3],{eye:cam.pos}),
    laser:()=>{ for(const s of [-1,1]) S.at([s*4,0,-1],[0,-s*90,0],1,()=>figure(S,{...pose('aim',{side:'R'}),build:s>0?'f':'m'})); laser(S,[-3.1,1.45,-1],[3.1,1.4,-1],{col:'#ff3b3b',eye:cam.pos}); laser(S,[3.1,1.5,-0.8],[-2.6,1.7,-0.6],{col:'#40b0ff',eye:cam.pos}); },
    shield:()=>{ S.at([0,0,-1],[0,0,0],1,()=>figure(S,{...pose('fight'),build:'f'})); shield(S,[0,0,-1],{r:2.2,hits:[[0.4,0.5,0.75]]}); },
    magic:()=>{ magicCircle(S,[0,0,0],{r:1.7,eye:cam.pos}); S.at([0,0,-0.4],[0,0,0],1,()=>figure(S,{...pose('cheer'),build:'f'})); },
    trail:()=>{ const p=[]; for(let i=0;i<70;i++){ const t=i/69; p.push([Math.cos(t*13)*(1.6-t),0.2+t*3.4,Math.sin(t*13)*(1.6-t)]); } trail(S,p,{col:'#7fd8ff',w:0.07,eye:cam.pos}); S.at([0,0,-0.3],[0,0,0],1,()=>figure(S,{...pose('wave'),build:'m'})); },
    rain:()=>{ rain(S,{c:cam.pos}); S.at([0,0,0],[0,20,0],1,()=>figure(S,{...pose('walk'),build:'f'})); },
    snow:()=>{ snowfall(S,{c:cam.pos}); S.at([0,0,0],[0,-20,0],1,()=>figure(S,{...pose('walk'),build:'m'})); },
    sparks:()=>{ S.at([0,0.5,-0.5],[0,0,0],1,()=>S.box(3,1,0.6,METAL('#5e656f'))); sparks(S,[0.3,1.05,-0.2],80,1.4); S.light([0.3,1.2,0],'#ffd27a',3,6); },
    dust:()=>{ dust(S,[0,0,0],{r:1.6,n:40}); S.at([0,0,-0.2],[0,0,0],1,()=>figure(S,{...pose('fight'),build:'m'})); },
  };
  k[kind]();
  const P={style:'real',cam,time:kind==='rain'?'15:30':kind==='snow'?'14:00':'20:15',fog:0.006,shadow:{c:[0,0,-1],r:10},grade:{con:1.06,bloom:0.45}};
  if(kind==='rain'){ P.wet=0.8; P.clouds={cov:1,den:2}; }
  if(kind==='snow') P.clouds={cov:0.9,den:1.2};
  return {S,P,name:`vfx ${kind}`};
}
for(const k of VFX) SCENES['vfx_'+k]=()=>vfxStage(k);
SCENES.platformer=()=>SCENES.side();

// ---------- variants: the camera, light, mood, HUD theme, post pass and fused presets of the questionnaire ----------
SCENES.cam_fp=()=>villageScene({fp:true});
for(const [n,proj] of [['iso','iso'],['side','side'],['top','top']]) sceneFrom('cam_'+n,'village',sc=>{ sc.P.look={proj,render:'toon'}; sc.hud=null; });
for(const proj of ['iso','side','top','2.5d','hd2d']) sceneFrom('proj_'+proj.replace('.','') ,'debug',sc=>{ sc.P.look={proj,render:'real'}; });
for(const k of Object.keys(LIGHT_PRESETS)) sceneFrom('light_'+k,'village',sc=>{ sc.P.style='real'; delete sc.P.time; sc.P.preset=k; sc.hud=null; });
const MOODS={bright:{expo:1.12,sat:1.35,con:1.05},pastel:{sat:0.7,lift:[0.08,0.07,0.09],con:0.9,expo:1.08},dark:{expo:0.78,con:1.35,vig:0.65,sat:1.05},
  desaturated:{sat:0.4,con:1.08}};
for(const [k,g] of Object.entries(MOODS)) sceneFrom('mood_'+k,'village',sc=>{ sc.P.grade={...sc.P.grade,...g}; sc.hud=null; });
for(const k of Object.keys(GRADE_LOOKS)) sceneFrom('grade_'+k,'village',sc=>{ sc.P.post=[{fx:'grade',look:k}]; sc.hud=null; });
for(const k of Object.keys(HUD_THEMES)) sceneFrom('hud_'+k,'village',sc=>{ sc.theme=k; });
for(const k of Object.keys(POST_FX).filter(k=>k!=='grade')) sceneFrom('post_'+k,'village',sc=>{ sc.P.post=[{fx:k}]; sc.hud=null; });
for(const k of ['arcade','diorama','retroprint']) sceneFrom('fused_'+k,'village',sc=>{ sc.P.look=k; sc.hud=null; if(k==='diorama') sc.P.dof={max:0,sky:0}; });

// ---------- built props: a workshop still life (build.js), the metals mirror a room (P.env) ----------
SCENES.curios=()=>{ seed(81); const S=new Builder(); const cam={pos:[0.35,1.85,2.55],target:[0,1.14,0],fov:36}; S.eye=cam.pos;
  S.texture('oak',patternCanvas('wood',{seed:5,size:512,span:2}));
  S.at([0,0.95,0],[0,0,0],1,()=>S.box(3.6,0.1,1.7,{c:'#b9a089',r:0.5,tex:'oak',s:1.6},0.015));   // top at y 1
  S.at([0,0.45,0],[0,0,0],1,()=>S.box(3.3,0.9,1.4,{c:'#3a281c',r:0.7,tex:'oak',s:1.6},0.02));   // the bench under it
  S.at([0,-0.1,0],[0,0,0],1,()=>S.box(9,0.2,7,{c:'#1c1917',r:0.9}));
  const brass={c:'#d9a94a',m:1,r:0.22}, steel={c:'#c9ced6',m:1,r:0.16}, copper={c:'#d07a52',m:1,r:0.28};
  S.mesh(turned(curve3([[0,0,0],[0.16,0,0],[0.25,0.12,0],[0.27,0.26,0],[0.2,0.42,0],[0.09,0.52,0],[0.08,0.6,0],[0.13,0.68,0],[0.09,0.67,0],[0,0.6,0]],6)).stand().at([-0.55,1,-0.2]),{c:'#2f6f8f',r:0.12});
  S.mesh(extrudeShape(SHAPE.gear(16,0.33,0.05,0.09),{depth:0.09,bevel:0.014}).stand().at([0.5,1,-0.42],[0,-14,0]),brass);   // stands on its teeth
  S.mesh(plaque(SHAPE.star(5,0.3,0.13),{w:0.66,h:0.66,form:'disc',depth:0.035,base:0.04,rim:0.035}).at([0,0,0],[-90,0,0]).stand().at([0.12,1,0.33]),brass);   // a medal lying flat
  S.at([0.66,1.03,0.3],[0,-18,0],1,()=>{ S.torus(0.11,0.028,0.028,copper,{seg:48,ss:14});   // a key lying flat: bow, shank, two teeth
    S.at([0.31,0,0],[0,0,90],1,()=>S.cyl(0.028,0.028,0.42,20,copper));
    for(const [x,d] of [[0.4,0.13],[0.49,0.1]]) S.at([x,0,d/2],[0,0,0],1,()=>S.box(0.05,0.035,d,copper,0.008)); });
  S.at([-0.95,1.13,0.3],[0,0,0],1,()=>S.ssphere(0.13,steel,40));
  S.spot([-1.4,3.1,1.6],[0,1,0],'#ffe2bd',14,9,42,{shadow:true,soft:1});
  const P={style:'real',cam,env:'warm',bg:{mode:'solid',color:[0.025,0.02,0.018]},sun:[0.5,0.7,0.6],sunCol:[0.5,0.45,0.4],ao:{r:0.3,k:1},grade:{vig:0.45}};
  return {S,P,name:'built props still life',focal:{at:[0.15,1.2,0],r:0.6}};
};

// ---------- voxel island at golden hour (voxel.js) ----------
SCENES.voxisle=()=>{ seed(82); const S=new Builder();
  voxLand({shape:'island',w:96,d:88,h:15,seed:11,trees:9,rocks:5,flowers:90,path:[[-18,6],[0,20],[24,0]],
    things:[['house',-18,-10],['tower',24,-16],['lamp',12,18]]}).draw(S,{lights:3});
  return {S,P:voxView(S,{light:'golden',tilt:0.3,bg:'#8cc4e8',yaw:32,zoom:0.98}),name:'voxel island'};
};

// ---------- a 2D platformer level at dusk (flat2d.js) ----------
SCENES.dusk2d=()=>flat2d(F=>{
  F.view('forest').tiles(`...........................
...........................
...........................
..............ooo..........
.............=====.........
.......o...................
......###.........T........
*....#DDD##...C..##########
####DDDDDDD~~~~##DDDDDDDDDD
DDDDDDDDDDD~~~~DDDDDDDDDDDD
DDDDDDDDDDDDDDDDDDDDDDDDDDD
DDDDDDDDDDDDDDDDDDDDDDDDDDD
DDDDDDDDDDDDDDDDDDDDDDDDDDD`,{size:18,y:36});
  const hero=spriteOf(S=>figure(S,{...pose('walk',{phase:0.2}),jacket:CLOTH('#c0473a')}),{h:40,view:[70,6],outline:['auto','#ffd9a8']});
  F.put(hero,36,{shadow:true}).light(36,128,34,'#ffd9a0');
  F.light(330,120,56,'#ffb45a').light(70,142,40,'#ffd9a0').dark(0.28).motes('fireflies',16).back('leaves');
},{h:216,time:'dusk'});

// ---------- an interface inside the scene: a hologram map over the table of a war room (ui.js uiScreen) ----------
SCENES.warroom=async()=>{ seed(84); const S=new Builder(); const cam={pos:[1.55,1.95,2.95],target:[0,1.22,0],fov:46}; S.eye=cam.pos;
  const hull={c:'#39414d',r:0.55,m:0.5,p:'panels',s:1.1,g:0.7};
  S.at([0,-0.05,0],[0,0,0],1,()=>S.box(9,0.1,9,{c:'#2a2e36',r:0.35,m:0.4,p:'panels',s:0.7,g:0.6}));
  S.at([0,1.8,-3],[0,0,0],1,()=>S.box(9,3.6,0.2,hull)); S.at([-3.6,1.8,0],[0,0,0],1,()=>S.box(0.2,3.6,9,hull));
  for(const x of [-2.4,2.4]) S.at([x,1.6,-2.88],[0,0,0],1,()=>S.box(0.08,2.4,0.04,EM('#3fd0ff',1.6)));
  S.at([0,0.39,0],[0,0,0],1,()=>S.scyl(0.35,0.5,0.78,{c:'#20242b',r:0.4,m:0.7},32));
  S.at([0,0.82,0],[0,0,0],1,()=>S.scyl(1.05,1.05,0.08,{c:'#4a5260',r:0.3,m:0.8},48));   // top at y 0.86
  await uiScreen(S,[0,1.36,0],[-48,24,0],{kind:'hologram',ui:'map',title:'Sector 7',w:1.5,h:0.95,foot:false,glow:1.1});   // tilted over the table
  S.at([0,0.875,0],[0,0,0],1,()=>S.scyl(0.3,0.34,0.03,EM('#3fd0ff',1.4),32));   // the projector on the table
  S.light([0,1.15,0],'#3fd0ff',2.2,4.5);
  for(const [x,z] of [[-0.72,0.05],[0.62,-0.45]]) S.light([x,1.42,z],'#3fd0ff',1.5,1.8);   // the map on the faces and chests
  for(const [x,z] of [[-1.9,-1.0],[1.5,-1.9]]) S.light([x,2.1,z],'#ff9a4a',2.4,2.6);      // warm rim from behind
  S.at([-1.22,0,-0.22],[0,78,0],1,()=>figure(S,{...pose('idle'),build:'f',hair:'#3a2418',hairStyle:'tail',jacket:CLOTH('#3f5f8a')}));
  S.at([0.95,0,-0.95],[0,-42,0],1,()=>figure(S,{...pose('idle'),hair:'#1e1a18',beard:'#1e1a18',jacket:CLOTH('#6a4a3a')}));
  S.spot([1.5,3.4,2],[-0.8,0.8,-0.6],'#ffe6c8',9,10,50,{shadow:true,soft:1});
  const P={style:'real',cam,bg:{mode:'solid',color:[0.01,0.012,0.018]},sun:[0.3,0.8,0.5],sunCol:[0.15,0.17,0.22],sky:[0.1,0.12,0.17],gnd:[0.05,0.05,0.07],ao:{r:0.4,k:1},grade:{vig:0.5,con:1.08}};
  return {S,P,name:'hologram war room'};
};

// ---------- a juice moment: the legendary drop of an opened chest (juice.js) ----------
SCENES.lootdrop=()=>{ seed(85); const S=new Builder(); const cam={pos:[1.1,2.7,5.6],target:[0,1.7,0],fov:44}; S.eye=cam.pos;
  S.texture('floor',patternCanvas('cobble',{seed:4,size:512})); S.texture('wall',patternCanvas('bricks',{seed:9,size:512}));
  S.at([0,-0.1,0],[0,0,0],1,()=>S.box(26,0.2,12,{c:'#8d8a92',r:0.8,tex:'floor',s:2.5}));
  S.at([0,4,-3],[0,0,0],1,()=>S.box(26,8,0.3,{c:'#6d6470',r:0.9,tex:'wall',s:2}));
  const wood={c:'#7a4a2a',r:0.6}, gold={c:'#f2c14e',m:1,r:0.25}, iron={c:'#4a4d55',m:0.8,r:0.35};
  S.at([0,0,0],[0,14,0],1,()=>{
    S.at([0,0.28,0],[0,0,0],1,()=>S.box(1.3,0.56,0.8,wood,0.03));
    for(const x of [-0.5,0,0.5]) S.at([x,0.28,0],[0,0,0],1,()=>S.box(0.09,0.59,0.83,iron,0.01));
    S.at([0,0.555,0],[0,0,0],1,()=>S.box(1.18,0.03,0.68,EM('#ffc04a',0.7)));
    S.at([0,0.56,-0.4],[-108,0,0],1,()=>S.at([0,0.06,0.4],[0,0,0],1,()=>S.box(1.3,0.12,0.8,wood,0.04))); for(const x of [-0.5,0,0.5]) S.at([0,0.56,-0.4],[-108,0,0],1,()=>S.at([x,0.06,0.4],[0,0,0],1,()=>S.box(0.09,0.15,0.83,iron,0.01)));   // the lid, hinged open
    S.at([0,0.4,0.425],[0,0,0],1,()=>S.box(0.18,0.2,0.04,gold,0.015));
    for(let i=0;i<22;i++) S.at([rnd(-0.5,0.5),0.585,rnd(-0.27,0.27)],[rnd(-18,18),rnd(0,180),rnd(-18,18)],1,()=>S.cyl(0.08,0.08,0.025,16,gold));
  });
  for(let i=0;i<40;i++){ const a=rnd(-0.3,3.4), d=rnd(0.85,1.9); S.at([Math.cos(a)*d,0.013+rnd(0,0.008),Math.sin(a)*d*0.8],[0,rnd(0,180),0],1,()=>S.cyl(0.08,0.08,0.025,16,gold)); }
  for(const x of [-2.6,2.6]){ S.at([x,0.7,-2.3],[0,0,0],1,()=>S.scyl(0.05,0.08,1.4,iron,12)); fire(S,[x,1.4,-2.3],{h:0.55,r:0.14,smoke:false,power:3,range:6}); }
  S.light([0,0.95,0],'#ffc04a',3.5,4.5);
  const P={style:'real',cam,env:'dark',bg:{mode:'solid',color:[0.01,0.008,0.015]},sun:[0.4,0.8,0.5],sunCol:[0.2,0.2,0.3],sky:[0.1,0.09,0.16],gnd:[0.05,0.04,0.05],ao:{r:0.4,k:1},grade:{vig:0.55}};
  // the found sword and its name, painted above the beam of the effect (a canvas of the page, 1920 wide)
  const prize=r=>{ const c=document.createElement('canvas'); c.width=1920; c.height=1080; const g=c.getContext('2d');
    const [x,y]=r.project([0,1.75,0]), k=(r.project([0,1.25,0])[1]-y)/0.5;   // k: pixels for one metre
    g.translate(x,y); g.scale(k,-k); g.lineJoin='round'; g.lineWidth=0.035; g.strokeStyle='#241204';
    const part=(pts,fill)=>{ g.beginPath(); pts.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b)); g.closePath(); g.stroke(); g.fillStyle=fill; g.fill(); };
    part([[-0.09,-0.28],[0.09,-0.28],[0.09,0.5],[0,0.7],[-0.09,0.5]],'#dfe8f2');                  // blade
    part([[-0.09,-0.28],[0,-0.28],[0,0.7],[-0.09,0.5]],'#8fa3bd');
    part([[-0.045,-0.66],[0.045,-0.66],[0.045,-0.34],[-0.045,-0.34]],'#7a3f22');                   // grip
    part([[-0.27,-0.2],[-0.2,-0.36],[0.2,-0.36],[0.27,-0.2],[0.12,-0.28],[-0.12,-0.28]],'#f2b834'); // guard
    part([[0,-0.62],[0.08,-0.71],[0,-0.8],[-0.08,-0.71]],'#f2b834');                              // pommel
    g.setTransform(1,0,0,1,0,0);
    TEXT.draw(g,'Sunblade',x,y-0.98*k,{font:'Playfair Display',weight:700,px:64,fill:['#ffe9a0','#ffb627'],outline:{w:0.1,color:'#241204'}});
    return `<img src="${c.toDataURL()}" style="position:absolute;left:0;top:0;width:1920px">`; };
  const hud=r=>{ juice.use(r,{intensity:0.4}); return juice.loot({at:[0,0.85,0],r:0.45},{rarity:'legendary'})+prize(r); };
  return {S,P,hud,name:'legendary loot'};
};

// ---------- a mood from noise: a rainy night street, cobble and bricks from the patterns (noise.js) ----------
SCENES.rainstreet=()=>{ seed(86); const S=new Builder(); const cam={pos:[0.9,1.7,6.5],target:[-0.2,1.7,-6],fov:52}; S.eye=cam.pos;
  S.texture('cobble',patternCanvas('cobble',{seed:2,size:512})); S.texture('brick',patternCanvas('bricks',{seed:6,size:512}));
  S.at([0,-0.1,-8],[0,0,0],1,()=>S.box(12,0.2,34,{c:'#77727c',r:0.35,tex:'cobble',s:2.2}));
  const brick={c:'#8a6a66',r:0.75,tex:'brick',s:2.4}, frame={c:'#2a2426',r:0.6};
  for(const s of [-1,1]) for(let i=0;i<5;i++){ const z=1-i*4.6, h=4.6+rnd(-0.6,1.4);
    S.at([s*4.4,h/2,z],[0,0,0],1,()=>S.box(1.6,h,4.5,brick));
    for(const y of [1.5,3.4]) for(const dz of [-1.1,1.1]){ const on=rnd(0,1)<0.4;
      S.at([s*3.57,y,z+dz],[0,0,0],1,()=>S.box(0.06,1.05,0.8,frame)); S.at([s*3.53,y,z+dz],[0,0,0],1,()=>S.box(0.04,0.9,0.66,on?EM('#ffb45a',1.3):{c:'#1b2436',r:0.1,m:0.6})); } }
  S.at([0,3.2,-22],[0,0,0],1,()=>S.box(12,6.4,0.6,brick));
  for(const [x,z] of [[-2.6,0.6],[2.6,-4.5],[-2.6,-10]]) S.at([x,0,z],[0,0,0],1,()=>lampPost(S,3.6));
  for(const [x,z] of [[-2.6,0.6],[2.6,-4.5],[-2.6,-10]]) S.light([x*0.9,3.2,z],'#ffc070',7,9);
  S.spot([1.6,3.4,2.5],[0,0.9,-2.6],'#bcd4ff',14,14,42,{shadow:true,soft:1});
  S.at([0.2,-0.039,-2.2],[0,180,0],1,()=>figure(S,{...pose('walk',{phase:0.15}),jacket:CLOTH('#a8352c')}));
  S.at([-2.9,0,-3.4],[0,20,0],1,()=>barrel(S)); S.at([3,0,0.2],[0,-12,0],1,()=>crate(S,0.8));
  const P={style:'real',cam,time:'night',fog:0.012,sun:[0.2,0.8,0.5],sunCol:[0.45,0.55,0.85],sky:[0.22,0.28,0.45],gnd:[0.08,0.07,0.09],ao:{r:0.5,k:1},grade:{con:1.08,vig:0.5,expo:1.25}};
  weather(S,P,'rain',{r:18,n:2200,splash:450});
  return {S,P,name:'rainy night street'};
};

// ---------- a game title in metal letters on a stone stage between two braziers (text.js TEXT.solid) ----------
// fonts: installed families here; a game gives its own file with TEXT.font('brand', 'assets/brand.woff2')
SCENES.titlestone=()=>{ seed(91); const S=new Builder(); const cam={pos:[0,1.7,6.2],target:[0,1.05,0],fov:40}; S.eye=cam.pos;
  S.texture('flag',patternCanvas('cobble',{seed:8,size:512})); S.texture('ashlar',patternCanvas('bricks',{seed:3,size:512}));
  const stone={c:'#8b8794',r:0.8,tex:'flag',s:2.4};
  S.at([0,-0.1,0],[0,0,0],1,()=>S.box(16,0.2,12,stone));
  S.at([0,0.2,0],[0,0,0],1,()=>S.box(6.4,0.4,1.6,stone,0.03));   // the step, top at y 0.4
  S.at([0,3,-3.2],[0,0,0],1,()=>S.box(16,6,0.3,{c:'#26263a',r:0.9,tex:'ashlar',s:2.6}));
  const o={material:'gold',side:'bronze',font:'Playfair Display',weight:700,depth:0.22};
  S.at([0,0.71,0],[0,0,0],1,()=>TEXT.solid(S,'EMBERVALE',{...o,h:0.62}));   // stands on the step
  S.at([0,0.2,0.81],[0,0,0],1,()=>TEXT.decal(S,'THE LAST FORGE',{font:o.font,weight:700,h:0.19,fill:'#ffe6ac',outline:{w:0.1,color:'#1c1208'},e:0.35}));   // painted on the front of the step
  for(const x of [-3.1,3.1]){ S.at([x,0.55,0.2],[0,0,0],1,()=>S.scyl(0.12,0.18,1.1,{c:'#2c2a30',r:0.4,m:0.8},16));
    S.at([x,1.2,0.2],[0,0,0],1,()=>S.scyl(0.34,0.18,0.24,{c:'#2c2a30',r:0.4,m:0.8},20)); fire(S,[x,1.3,0.2],{h:0.8,r:0.2,smoke:false,power:4,range:8}); }
  S.spot([0.5,3.2,4],[0,1.2,0],'#fff0d8',30,12,40,{shadow:true,soft:1});
  const P={style:'real',cam,env:'warm',bg:{mode:'solid',color:[0.012,0.01,0.018]},sun:[0.2,0.6,0.8],sunCol:[0.7,0.65,0.6],sky:[0.12,0.11,0.2],gnd:[0.06,0.045,0.05],ao:{r:0.4,k:1},grade:{vig:0.5}};
  return {S,P,name:'title in metal letters'};
};

// ---------- a neon sign over a shop front on a brick wall (text.js TEXT.decal, material neon) ----------
SCENES.neonsign=()=>{ seed(92); const S=new Builder(); const cam={pos:[1.5,1.8,6],target:[0,1.95,0],fov:44}; S.eye=cam.pos;
  S.texture('brick',patternCanvas('bricks',{seed:12,size:512})); S.texture('cobble',patternCanvas('cobble',{seed:6,size:512}));
  S.at([0,-0.1,1],[0,0,0],1,()=>S.box(14,0.2,8,{c:'#6a6670',r:0.25,tex:'cobble',s:2.2}));
  S.at([0,2.5,-0.5],[0,0,0],1,()=>S.box(14,5,0.4,{c:'#7a5a58',r:0.85,tex:'brick',s:2.4}));   // face at z -0.3
  const wood={c:'#3a2c30',r:0.5};
  S.at([0,0.95,-0.27],[0,0,0],1,()=>S.box(3.4,1.9,0.06,wood,0.01));
  S.at([0,1.15,-0.23],[0,0,0],1,()=>S.box(2.9,1.1,0.03,EM('#ffc47a',0.3)));   // the lit window
  for(const x of [-0.72,0,0.72]) S.at([x,1.15,-0.2],[0,0,0],1,()=>S.box(0.06,1.12,0.04,wood));
  for(let i=0;i<11;i++) S.at([-1.25+i*0.25,0.6,-0.12],[0,0,0],1,()=>{ const c=['#2f6a4a','#8a2f2a','#2f4a7a','#6a4a20'][i%4]; S.at([0,0.14,0],[0,0,0],1,()=>S.scyl(0.055,0.055,0.28,{c,r:0.15},14)); S.at([0,0.33,0],[0,0,0],1,()=>S.scyl(0.02,0.025,0.1,{c,r:0.15},10)); });
  S.at([0,0.55,-0.05],[0,0,0],1,()=>S.box(3.1,0.1,0.5,wood,0.02));   // the counter
  for(const x of [-0.9,0,0.9]){ S.at([x,0.22,0.55],[0,0,0],1,()=>S.scyl(0.05,0.14,0.44,{c:'#8c8f96',r:0.3,m:0.9},14)); S.at([x,0.48,0.55],[0,0,0],1,()=>S.scyl(0.22,0.22,0.08,{c:'#b03a3a',r:0.4},20)); }
  S.at([0,3.25,-0.28],[0,0,0],1,()=>TEXT.decal(S,'MOONLIT',{font:'Comfortaa',weight:700,h:0.52,material:'neon',fill:'#ff4f9a',e:1.6}));
  S.at([0,2.4,-0.28],[0,0,0],1,()=>TEXT.decal(S,'NOODLE BAR',{font:'Comfortaa',weight:700,h:0.3,material:'neon',fill:'#4fe0ff',e:1.5,track:0.1}));
  S.light([0,3.2,0.3],'#ff4f9a',3.5,5); S.light([0,2.3,0.35],'#4fe0ff',2.2,4); S.light([0,1.2,0.3],'#ffc47a',2.5,4);
  const P={style:'real',cam,env:'dark',bg:{mode:'solid',color:[0.015,0.012,0.03]},sun:[0.4,0.7,0.6],sunCol:[0.18,0.2,0.35],sky:[0.1,0.1,0.2],gnd:[0.05,0.04,0.06],ao:{r:0.35,k:1},grade:{vig:0.45}};
  return {S,P,name:'neon sign'};
};

// ---------- the materials side by side, under a warped title (materials.js matOf, text.js warp) ----------
SCENES.swatches=()=>{ seed(93); const S=new Builder(); const cam={pos:[0,3,7.2],target:[0,1.4,0],fov:40}; S.eye=cam.pos;
  S.at([0,-0.1,0],[0,0,0],1,()=>S.box(16,0.2,12,{c:'#33353d',r:0.35}));
  const names=['gold','chrome','copper','lacquer','glass','marble','wood','fabric','stone','ice'];
  // matOf gives how a surface takes the light; its drawing is a pattern of noise.js (or a function), bound here as a texture (4 a scene)
  const weave=(u,v)=>{ const x=u*14, y=v*14, over=(Math.floor(x)+Math.floor(y))&1, t=over?x%1:y%1, k=0.35+0.75*Math.sin(Math.PI*t);   // 14 crossed threads, over and under
    return (over?[0.36,0.54,0.76]:[0.2,0.32,0.52]).map(c=>c*k); };
  const skin={marble:['marble',{colors:['#4a5266','#e4e1da','#fffdf8']}],wood:['wood',{}],fabric:[weave,{}],stone:['granite',{}]};
  for(const n in skin) S.texture(n,patternCanvas(skin[n][0],{seed:7,size:512,...skin[n][1]}));
  names.forEach((n,i)=>{ const x=(i%5-2)*1.3, z=i<5?-0.8:0.9, top=i<5?1.15:0.25;
    S.at([x,top/2,z],[0,0,0],1,()=>S.scyl(0.46,0.46,top,{c:'#4a4d57',r:0.5},32));
    if(n==='glass') S.use('clear','glass',{ior:1.45,thick:0.8});   // bends what is behind it
    S.at([x,top+0.4,z],[0,0,0],1,()=>S.ssphere(0.4,matOf(n,skin[n]?{c:'#ffffff',tex:n,s:0.8}:n==='glass'?{c:'#eef6f8'}:{}),40));
    S.use('main');
    S.at([x,i<5?top-0.18:top/2,z+0.47],[0,0,0],1,()=>TEXT.decal(S,n.toUpperCase(),{font:'Montserrat',weight:800,h:0.085,fill:'#f2ede4'})); });
  S.at([0,1.9,-1.9],[0,0,0],1,()=>S.box(16,3.8,0.3,{c:'#2a2d3a',r:0.8}));   // face at z -1.75
  for(let i=0;i<9;i++) S.at([2.6+(i-4)*0.16,1.65,-1.73],[0,0,0],1,()=>S.box(0.08,1.3,0.02,i%2?{c:'#e8b04a',r:0.6}:{c:'#f2ede4',r:0.6}));   // stripes seen through the glass
  S.at([0,3.0,-1.74],[0,0,0],1,()=>TEXT.decal(S,'MATERIALS',{font:'Anton',h:0.5,fill:['#fff3b0','#e07a1f'],warp:{arch:30},e:0.5}));
  const P={style:'real',cam,env:'studio',bg:{mode:'solid',color:[0.05,0.055,0.075]},sun:[0.4,0.8,0.6],sunCol:[1.3,1.25,1.15],ao:{r:0.3,k:1},grade:{vig:0.35}};
  return {S,P,name:'materials showcase'};
};

// ---------- a painted inn board with a gilded emblem, hung from its bracket (text.js decal and icon) ----------
SCENES.innsign=()=>{ seed(94); const S=new Builder(); const cam={pos:[1.5,1.9,5.2],target:[0.1,1.75,0],fov:42}; S.eye=cam.pos;
  S.texture('oak',patternCanvas('wood',{seed:14,size:512,span:2})); S.texture('wall',patternCanvas('cobble',{seed:21,size:512}));
  S.at([0,-0.1,0],[0,0,0],1,()=>S.box(18,0.2,8,{c:'#8a7f72',r:0.85,tex:'wall',s:2}));
  S.at([-1.75,2.25,-0.2],[0,0,0],1,()=>S.box(0.9,4.5,1.6,{c:'#b3a48e',r:0.9,tex:'wall',s:2}));   // the pillar, face at x -1.3
  const iron={c:'#2b2a2e',r:0.35,m:0.85}, beam={c:'#4a2e1c',r:0.7,tex:'oak',s:1.5};
  // the inn front behind: plaster and timbers past every edge, a lit window
  S.at([0,3.5,-2.1],[0,0,0],1,()=>S.box(18,7,0.3,{c:'#c2b193',r:0.95}));   // face at z -1.95
  for(const x of [-4.2,-0.6,1.55,3.45,5.3]) S.at([x,3.5,-1.93],[0,0,0],1,()=>S.box(0.16,7,0.08,beam,0.01));
  for(const y of [0.12,2.85,4.6]) S.at([0,y,-1.92],[0,0,0],1,()=>S.box(18,0.18,0.1,beam,0.01));
  S.at([2.5,1.75,-1.92],[0,0,0],1,()=>{ S.box(1.3,1.45,0.08,beam,0.02); S.at([0,0,0.035],[0,0,0],1,()=>S.box(1.08,1.23,0.03,EM('#ffb64c',0.9)));
    S.at([0,0,0.06],[0,0,0],1,()=>{ S.box(0.06,1.23,0.03,beam); S.box(1.08,0.06,0.03,beam); }); });
  S.light([2.5,1.75,-1.5],'#ffb45a',2.5,3);
  S.at([0.33,3.05,0],[0,0,0],1,()=>S.box(3.28,0.09,0.09,iron,0.02));   // the arm, from the pillar
  S.at([1.82,2.58,0],[0,0,0],1,()=>{ S.at([0,0.34,0],[0,0,0],1,()=>S.box(0.03,0.3,0.03,iron));   // the lantern at its end
    S.box(0.18,0.28,0.18,EM('#ffc76a',2.2),0.03); for(const x of [-0.11,0.11]) for(const z of [-0.11,0.11]) S.at([x,0,z],[0,0,0],1,()=>S.box(0.025,0.34,0.025,iron));
    for(const y of [-0.18,0.18]) S.at([0,y,0],[0,0,0],1,()=>S.box(0.27,0.05,0.27,iron,0.015)); });
  S.light([1.62,2.55,0.3],'#ffb45a',2.2,3);
  S.mesh(sweep(0.03,[[-1.3,2.45,0],[-0.95,2.8,0],[-0.55,3.02,0]]),iron);
  for(const x of [-0.38,1.17]) S.at([x,2.88,0],[0,0,0],1,()=>S.box(0.035,0.3,0.035,iron));   // the two straps, board top at y 2.75
  S.at([0.4,2.05,0],[0,0,0],1,()=>S.box(2.1,1.4,0.12,{c:'#8a5a38',r:0.6,tex:'oak',s:1.5},0.04));
  const ink={font:'Playfair Display',weight:700,fill:'#ffe6ac',outline:{w:0.07,color:'#2a1408'},e:0.25};
  S.at([0.4,2.48,0.066],[0,0,0],1,()=>TEXT.decal(S,'THE SLEEPY',{...ink,h:0.17}));
  S.at([0.4,2.07,0.066],[0,0,0],1,()=>TEXT.decal(S,TEXT.icon('bell'),{h:0.4,material:'gold',e:0.5}));
  S.at([0.4,1.6,0.066],[0,0,0],1,()=>TEXT.decal(S,'OTTER',{...ink,h:0.27}));
  S.at([1.9,0,-0.9],[0,20,0],1,()=>{ barrel(S,0.45,1.1,'#7a5030');
    S.part('barrel hoops',()=>{ for(const [y,r] of [[0.14,0.43],[0.4,0.475],[0.72,0.475],[0.97,0.43]]) S.at([0,y,0],[0,0,0],1,()=>S.torus(r,0.02,0.035,iron,{seg:64,ss:8})); },{touch:['barrel']}); });   // hoops are on the barrel
  S.at([1.05,0,-1.25],[0,-15,0],1,()=>{ crate(S,0.8);
    for(const x of [-0.37,0.37]) S.at([x,0.4,0.41],[0,0,0],1,()=>S.box(0.07,0.8,0.03,beam,0.006));   // its frame and planks, on the front
    for(const y of [0.04,0.28,0.52,0.76]) S.at([0,y,0.41],[0,0,0],1,()=>S.box(0.8,0.05,0.025,beam,0.006)); });
  S.spot([2,4,3],[0,1.9,0],'#ffd9a0',26,11,44,{shadow:true,soft:1});
  const P={style:'real',cam,env:'warm',time:'golden',ao:{r:0.35,k:1},grade:{vig:0.4}};
  return {S,P,name:'inn sign'};
};
