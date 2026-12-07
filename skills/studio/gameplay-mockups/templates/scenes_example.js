'use strict';
const SCENES={};
SCENES.espace=()=>{ seed(3); const S=new Builder();
  buildPlanet(S,{R:3000,alt:260,detail:7,capY:0.88});
  const cam={pos:[0,0,0],target:[0.1,-0.5,-5],fov:64};
  S.pushM(camFrame(cam)); S.at([-1.2,-0.6,-6.5],[0,-40,10],1,()=>probe(S)); S.pop();
  for(let i=0;i<40;i++) S.at([rnd(-15,15),rnd(-5,5),rnd(-25,-8)],[rnd(0,360),rnd(0,360),0],1,()=>S.rock(rnd(0.08,0.3),8,{c:'#8a9099',j:0.06},[1,0.5,1]));
  fpArm(S,cam,{tool:'hammer'});
  const P={cam,earth:{R:3000,alt:260},bg:{mode:'space'},sun:[-0.45,0.6,0.5],sunCol:[1.2,1.15,1.08],sky:[0.17,0.2,0.27],gnd:[0.1,0.16,0.25],atmo:[0.38,0.62,1],atmoH:16,fogCol:[0.04,0.06,0.11],fog:0.0015,
    shadow:{c:camToWorld(cam,[0,0,-5]),r:9},dof:{focus:6,range:12,max:5},grade:{tint:[0.9,0.97,1.1]}};
  return {S,P,theme:'flat',hud:r=>hudPanel('left:28px;top:26px;width:260px',hudStat('Altitude','260','km')+hudBar('Fuel',72,100,{unit:' %',mt:12}))+hudCross()+hudHotbar([['hammer','Hammer'],['vacuum','Vacuum'],['build','Build']],0)};
};
SCENES.foret=()=>{ seed(5); const S=new Builder();
  const h=(x,z)=>relief(x,z,0.04,2.2)+ (Math.hypot(x,z)>40?(Math.hypot(x,z)-40)*0.3:0);
  terrain(S,140,140,56,h,(x,y,z,sl)=>sl>0.35?'#8a8578':y>2.5?'#7fa652':'#6e9e4a');
  for(let i=0;i<45;i++){ const x=rnd(-60,60), z=rnd(-60,10); if(Math.hypot(x,z+4)<9) continue; S.at([x,h(x,z),z],[0,rnd(0,360),0],rnd(0.8,1.3),()=>i%3?pineTree(S,rnd(5,8)):roundTree(S,rnd(4,6))); }
  for(let i=0;i<12;i++){ const x=rnd(-30,30), z=rnd(-30,8); if(Math.hypot(x,z)<4) continue; S.at([x,h(x,z),z],[0,0,0],1,()=>i%2?bush(S):rockPile(S,rnd(0.6,1.2))); }
  S.at([9,h(9,-14),-14],[0,-30,0],1,()=>house(S,7,5,3.2));
  const sword=S=>{ S.at([0,0,-0.02],[0,0,0],1,()=>S.box(0.05,0.05,0.2,'#5a3a22')); S.at([0,0,0.1],[0,0,0],1,()=>S.box(0.3,0.06,0.06,'#c9a24a'));
    S.at([0,0,0.62],[0,0,0],1,()=>S.box(0.09,0.025,1.0,{c:'#eef3f8',e:0.2})); S.at([0,0,1.12],[0,0,0],1,()=>S.hull([[-0.045,-0.012,0],[0.045,-0.012,0],[-0.045,0.012,0],[0.045,0.012,0],[0,0,0.12]],{c:'#eef3f8',e:0.2})); };
  S.at([0,h(0,0),0],[0,180,0],1,()=>humanoid(S,{body:'#3d6fb5',legs:'#2b3a55',accent:'#5a3a22',armR:[-60,-10],armL:[10,15],legL:12,legR:-12,toolR:sword}));
  S.at([-2,h(-2,-8),-8],[0,20,0],1,()=>humanoid(S,{body:'#7a3a3a',legs:'#3a2a2a',skin:'#8fbf6a',armL:[-40,20],armR:[-70,-20]}));
  for(let i=0;i<5;i++){ const x=-4+i*1.3, z=-4; S.at([x,h(x,z)+0.6,z],[0,i*40,0],1,()=>coin(S)); }
  for(const [x,y,z,r] of [[-28,15,-75,6],[22,18,-85,8],[2,21,-100,7]]) S.at([x,y,z],[0,0,0],1,()=>cloudPuff(S,r));
  const cam={pos:[2.5,4.2,7.5],target:[-0.5,1.4,-6],fov:58};
  const P={cam,bg:{mode:'sky',zenith:[0.25,0.5,0.9],horizon:[0.78,0.88,0.96]},sun:[-0.5,0.75,0.3],sunCol:[1.25,1.15,1.0],sky:[0.35,0.42,0.55],gnd:[0.25,0.28,0.2],fogCol:[0.78,0.86,0.94],fog:0.006,
    shadow:{c:[0,0,-6],r:22},style:'toon',dof:{focus:9,range:40,max:3},grade:{sat:1.12},post:[{fx:'grade',look:'warm'}]};
  return {S,P,theme:'cartoon',hud:r=>`<div style="position:absolute;left:28px;top:24px">${hudHearts(4,5)}</div>`+hudMinimap(1700,24,190,[[0.3,0.4,'#e5484d'],[0.7,0.2,'#f2c14e'],[0.6,0.7,'#2fa84f']])+
    hudHotbar([['sword','Sword'],['shield','Shield'],['potion','Potion',3],['map','Map']],0)+hudTag(r.project([-2,h(-2,-8)+2.4,-8]),'Goblin · lv. 3')+hudObjective(28,90,'The Mist Forest',[['Talk to the woodcutter',true],['Pick up 5 coins',false]])};
};
SCENES.iso=()=>{ seed(9); const S=new Builder();
  terrain(S,120,120,40,(x,z)=>0,(x,y,z)=>((Math.floor(x/2)+Math.floor(z/2))%2?'#7cba5a':'#74b154'));
  S.at([8,0.02,6],[0,0,0],1,()=>water(S,14,10,8,'#3a8fc0',0.8,{rim:'#d8c48f',round:3}));
  for(const [x,z,r] of [[-6,-4,0],[0,-8,90],[-10,4,0]]) S.at([x,0,z],[0,r,0],1,()=>house(S,5,4,2.6,{roof:'#c0573f'}));
  for(let i=0;i<10;i++) S.at([rnd(-20,20),0,rnd(-20,-10)],[0,0,0],1,()=>roundTree(S,rnd(3,4.5)));
  for(let i=0;i<6;i++) S.at([2+i*1.1,0,0],[0,rnd(-10,10),0],1,()=>crate(S,0.9));
  for(const [x,z,c] of [[-3,1,'#d9a640'],[0.5,4,'#5a8ad6'],[-1.5,6.5,'#c94a3a'],[3.5,2.5,'#7a4ab0']]) S.at([x,0,z],[0,rnd(0,360),0],1.35,()=>humanoid(S,{body:c,armR:[-30,0],pack:x>0}));
  const cam={pos:[30,30,30],target:[0,0,0],ortho:14,near:1,far:300};
  const P={cam,bg:{mode:'solid',color:[0.09,0.1,0.14]},sun:[-0.4,0.8,0.25],sunCol:[1.2,1.12,1.0],sky:[0.4,0.45,0.55],gnd:[0.3,0.3,0.25],shadow:{c:[0,0,0],r:30},style:'pixel'};
  return {S,P,theme:'pixel',hud:r=>hudPanel('left:24px;top:20px',`<div class="row" style="gap:26px;font-size:20px">${icon('box',26)} 124 ${icon('coin',26)} 860 ${icon('user',26)} 12</div>`)+
    hudHotbar([['build','House'],['box','Warehouse'],['wrench','Workshop'],['gear','Mill',null,true]],0)};
};
SCENES.real=()=>{ seed(7); const S=new Builder();
  // realistic style: physically based materials with small patterns (world units), smooth shapes, a greebled hall, fog and shafts
  const wall=GREEBLE('#3a3f47',{s:1.2}), plate=METAL('#4a5059',{s:0.8}), floor={c:'#2a2e34',r:0.5,m:0.6,p:'grate',s:0.4};
  S.at([0,-0.1,-24],[0,0,0],1,()=>S.box(16,0.2,64,floor));
  for(const x of [-7,7]) S.at([x,8,-24],[0,0,0],1,()=>S.sbox(2,16,64,wall,0.03,8));
  S.at([0,16.5,-24],[0,0,0],1,()=>S.box(16,1,64,wall));
  for(let z=-2;z>-52;z-=6) for(const s of [-1,1]){
    S.at([s*5.4,4,z],[0,0,0],1,()=>S.sbox(0.9,8,0.9,plate,0.12,12));                          // pillar
    S.at([s*5.2,0.9,z-3],[0,0,0],1,()=>greebleBlock(S,1.2,1.8,2.2,{lights:0.5}));             // machine block
    S.at([s*5.4,7.2,z+0.5],[0,0,0],1,()=>S.ssphere(0.09,{c:'#ffb25a',e:1},8)); S.light([s*5.2,7,z+0.5],'#ffb25a',1.4,9); }
  cable(S,[-5.4,7.6,-8],[5.4,7.6,-14],1.6,0.05,plate);                     // a hanging cable
  // bright opening at the end: a framed door with a hazy glow and the silhouettes of the beams beyond, not a flat white wall
  S.at([0,7,-56],[0,0,0],1,()=>{ S.box(6,9,0.2,{c:'#9fb6d8',e:0.38}); for(const x of [-3.3,3.3]) S.at([x,0,0.3],[0,0,0],1,()=>S.sbox(0.6,9.4,0.6,plate,0.1,10));
    S.at([0,4.8,0.3],[0,0,0],1,()=>S.sbox(7.2,0.6,0.6,plate,0.1,10)); for(const y of [-2.5,0.5,3]) S.at([0,y,-0.2],[0,0,0],1,()=>S.box(6,0.18,0.1,{c:'#30353c',r:0.6,m:0.6}));
    S.at([1.2,-1.5,-0.2],[0,0,0],1,()=>S.box(0.25,6,0.1,{c:'#30353c',r:0.6,m:0.6})); });
  S.at([0,0,-5],[0,165,0],1,()=>figure(S,{build:'f',accent:'#62cfe2',led:'#45dcff',slots:['#45dcff','#45dcff'],
    armL:{fwd:-18,abd:8,el:20},armR:{fwd:22,abd:8,el:30},legL:{fwd:16,knee:10},legR:{fwd:-14,knee:22}}));
  const cam={pos:[1.3,1.75,-0.6],target:[-0.2,1.5,-12],fov:52};
  const P={style:'real',cam,bg:{mode:'solid',color:[0.03,0.033,0.04]},sun:[-0.3,0.8,0.3],sunCol:[0.45,0.45,0.5],
    sky:[0.08,0.09,0.11],gnd:[0.05,0.045,0.04],emisK:2.6,fog:0.016,fogCol:[0.05,0.055,0.065],ao:{r:0.45,k:0.9},
    greeble:{k:1,density:1,c1:'#ffb25a',c2:'#cfe6ff'},shafts:{pos:[0,6,-56],k:0.6,th:0.6},shadow:{c:[0,0,-6],r:8},dof:{focus:4.6,range:8,max:3},
    grade:{expo:1.0,bloom:0.8,bloomTh:0.85,vig:0.45,con:1.1,sat:0.92,grain:0.03},post:[{fx:'grade',look:'tealOrange'},{fx:'lensDirt',k:0.25}]};
  return {S,P,theme:'scifi',hud:r=>{ const p=r.project([-5.2,2,-8]); return hudPrompt(p[0]+20,p[1]-20,'E','Open','maintenance block'); }};
};
SCENES.concept=()=>{ seed(11); const S=new Builder();
  // concept art / model sheet: a cast of several body types and ages, studio light, no HUD and no labels
  S.at([0,-0.05,-2],[0,0,0],1,()=>S.box(40,0.1,30,{c:'#2b2e34',r:0.75}));
  const relaxed={abd:8,el:12,grip:0.35}, cast=[
    {x:-2.6,ry:18,o:{build:'f',body:'average',skin:SKIN(SKIN_TONES[1]),hair:'#3b2a20',hairStyle:'tail',glove:false,suit:CLOTH('#2c3442'),jacket:CLOTH('#7a4a32',{r:0.55,s:0.5}),belt:{c:'#2a2018',r:0.5},backpack:false,iris:'#4a6a3a'}},
    {x:-1.3,ry:8,o:{build:'m',body:'heavy',skin:SKIN(SKIN_TONES[3]),hair:'#1c1714',hairStyle:'buzz',beard:'#1c1714',glove:false,suit:CLOTH('#4b5a3a'),belt:{c:'#1e1a16',r:0.5},backpack:false}},
    {x:0,ry:0,o:{build:'f',age:'elder',body:'slim',skin:SKIN(SKIN_TONES[0]),hairStyle:'bun',glove:false,suit:CLOTH('#3a3440'),jacket:CLOTH('#6b6f7a',{s:0.5}),backpack:false,iris:'#5a7a96'}},
    {x:1.3,ry:-8,o:{build:'m',age:'teen',body:'athletic',skin:SKIN(SKIN_TONES[4]),hair:'#141110',hairStyle:'curly',glove:false,suit:CLOTH('#8a3a3a'),backpack:false}},
    {x:2.5,ry:-18,o:{build:'f',age:'child',skin:SKIN(SKIN_TONES[2]),hair:'#5a3620',hairStyle:'long',glove:false,suit:CLOTH('#3d6fb5'),backpack:false}},
  ];
  for(const c of cast) S.at([c.x,0,0],[0,c.ry,0],1,()=>figure(S,{...c.o,armL:relaxed,armR:relaxed}));
  const cam={pos:[0,1.2,8],target:[0,0.95,0],fov:24};
  const P=merge(env('studio'),{cam,shadow:{c:[0,0.8,0],r:4.5},fog:0.035,fogCol:[0.055,0.06,0.07],post:[{fx:'sharpen',k:0.4}]});
  return {S,P,name:'cast'};
};
SCENES.turn=()=>{ seed(12); const S=new Builder();
  // turnaround of one character: front, three-quarter, side, back
  S.at([0,-0.05,-2],[0,0,0],1,()=>S.box(40,0.1,30,{c:'#2b2e34',r:0.75}));
  const o={build:'f',body:'athletic',skin:SKIN(SKIN_TONES[2]),hair:'#2b2420',hairStyle:'short',suit:CLOTH('#26324d'),plates:true,accent:'#62cfe2',led:'#45dcff',
    slots:['#45dcff','#45dcff'],armL:{abd:10,el:8,grip:0.4},armR:{abd:10,el:8,grip:0.4}};
  [0,45,90,180].forEach((ry,i)=>S.at([(i-1.5)*1.35,0,0],[0,ry,0],1,()=>figure(S,o)));
  const cam={pos:[0,1.2,9],target:[0,0.92,0],fov:22};
  const P=merge(env('studio'),{cam,shadow:{c:[0,0.8,0],r:3.5},fog:0.035,fogCol:[0.055,0.06,0.07]});
  return {S,P,name:'turnaround'};
};
SCENES.side=()=>{ seed(13); const S=new Builder();
  // 2D side view: an orthographic camera looking along -Z, the play plane at z=0, parallax layers further back
  for(let x=-24;x<=24;x+=2){ if(x===6||x===8) continue; S.at([x,-1.2,0],[0,0,0],1,()=>S.box(2,2.4,3,'#8a5a36')); S.at([x,0.1,0],[0,0,0],1,()=>S.box(2.02,0.3,3.04,'#6cbf4a')); }
  for(const [x,y,w] of [[4,2.6,4],[-6,3.8,3],[12,4.2,3]]) S.at([x,y,0],[0,0,0],1,()=>{ S.box(w,0.5,2,'#a8784a'); S.at([0,0.3,0],[0,0,0],1,()=>S.box(w+0.04,0.12,2.04,'#6cbf4a')); });
  for(let i=0;i<5;i++) S.at([2.6+i*0.8,3.6,0],[0,i*25,0],0.9,()=>coin(S));
  S.at([-2,0.25,0],[0,90,0],1,()=>humanoid(S,{body:'#3d6fb5',legs:'#2b3a55',accent:'#5a3a22',armR:[-50,0],armL:[30,0],legL:25,legR:-25}));
  S.at([12,4.45,0],[0,-90,0],1,()=>humanoid(S,{body:'#7a3a3a',legs:'#3a2a2a',skin:'#8fbf6a',armL:[-40,0],armR:[-70,0]}));
  for(let i=0;i<9;i++) S.at([-24+i*6+rnd(-1,1),0.2,-6],[0,0,0],1,()=>roundTree(S,rnd(3,4.5)));
  for(let i=0;i<6;i++) S.at([-30+i*12,-2,-18],[0,0,0],1,()=>S.ssphere([rnd(7,9),rnd(5,7),3],{c:'#8cc49a'},14));
  for(let i=0;i<5;i++) S.at([-32+i*16,-3,-30],[0,0,0],1,()=>S.ssphere([rnd(10,13),rnd(8,10),3],{c:'#b2d3d4'},14));
  for(const [x,y] of [[-10,9],[8,10.5]]) S.at([x,y,-25],[0,0,0],1,()=>cloudPuff(S,2.5));
  const cam={pos:[2,4,40],target:[2,4,0],ortho:7,near:1,far:200};
  const P={cam,bg:{mode:'solid',color:[0.56,0.76,0.95]},sun:[-0.4,0.7,0.6],sunCol:[1.2,1.15,1.05],sky:[0.42,0.47,0.56],gnd:[0.3,0.3,0.25],
    shadow:{c:[2,2,0],r:16},style:'toon'};
  return {S,P,name:'side-view',theme:'cartoon',hud:r=>`<div style="position:absolute;left:28px;top:24px">${hudHearts(3,3)}</div>`+
    hudPanel('right:28px;top:24px',`<div class="row" style="gap:14px;font-size:26px">${icon('coin',30)} 42</div>`)};
};
SCENES.top=()=>{ seed(14); const S=new Builder();
  // top-down: an orthographic camera nearly straight down, flat style, outlines and a custom 'light radius' pass from P.post
  terrain(S,60,60,30,()=>0,(x,y,z)=>((Math.floor(x/2)+Math.floor(z/2))%2?'#5f6b4a':'#59654a'));
  for(const [x,z,w,d] of [[0,-9,18,1],[0,9,18,1],[-9,0,1,18],[9,-5,1,8],[9,5.5,1,7]]) S.at([x,1,z],[0,0,0],1,()=>S.box(w,2,d,'#8a8578',0.05));
  S.at([0,0,0],[0,0,0],1,()=>{ for(let i=0;i<8;i++) S.at([Math.cos(i*0.785)*0.7,0.12,Math.sin(i*0.785)*0.7],[0,i*45,0],1,()=>S.box(0.35,0.25,0.3,'#7f868f',0.05));
    const p=S.cur; S.use('fx','add',{noShadow:1}); S.at([0,0.4,0],[0,0,0],1,()=>S.cyl(0,0.4,0.8,6,{c:'#ffb347',e:1,a:0.85},false)); S.cur=p; S.light([0,1,0],'#ffb347',2,8); });
  for(const [x,z] of [[5,-6],[6,-6],[5.5,-4.8]]) S.at([x,0,z],[0,rnd(-15,15),0],1,()=>crate(S,0.9));
  for(const [x,z] of [[-6,6],[-6.8,5.2]]) S.at([x,0,z],[0,0,0],1,()=>barrel(S));
  S.at([2,0,1.5],[0,-120,0],1,()=>humanoid(S,{body:'#3d6fb5',legs:'#2b3a55',armR:[-40,0]}));
  for(const [x,z,r] of [[-4,-5,40],[-5.5,-3,-10]]) S.at([x,0,z],[0,r,0],1,()=>humanoid(S,{body:'#7a3a3a',legs:'#3a2a2a',skin:'#8fbf6a',armL:[-60,10],armR:[-60,-10]}));
  for(let i=0;i<14;i++){ const a=i/14*Math.PI*2, r=rnd(12,15); S.at([Math.cos(a)*r,0,Math.sin(a)*r],[0,0,0],1,()=>i%2?pineTree(S,rnd(4,6)):bush(S,rnd(0.8,1.2))); }
  const cam={pos:[0,40,10],target:[0,0,0],ortho:9.5,near:1,far:200};
  const light={glsl:`vec3 fx(vec2 uv){ vec3 c=tex(uv); float d=length((uv-uP.xy)*vec2(uRes.x/uRes.y,1.)); return c*mix(1.,uP.w,smoothstep(uP.z,uP.z+.3,d)); }`,p:[0.5,0.5,0.32,0.35]};
  const P={cam,bg:{mode:'solid',color:[0.08,0.09,0.08]},sun:[-0.35,0.85,0.3],sunCol:[1.05,1.0,0.92],sky:[0.36,0.4,0.46],gnd:[0.28,0.27,0.22],shadow:{c:[0,0,0],r:16},style:'flat',
    post:[{fx:'outline',w:1.4},light,{fx:'grade',look:'vintage'}]};
  return {S,P,name:'top-down',theme:'fantasy',hud:r=>hudPanel('left:24px;top:20px',hudBar('Health',70,100)+hudBar('Torch',40,100,{mt:10}))+
    hudPrompt(r.project([5.5,1,-5.5])[0],r.project([5.5,1,-5.5])[1]-40,'E','Search','supply crates')};
};
