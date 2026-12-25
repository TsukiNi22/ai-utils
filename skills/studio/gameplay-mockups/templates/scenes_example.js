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
  const way=[[1,9],[0,0],[-1,-6],[3,-11],[8,-12]];
  terrain(S,140,140,140,h,(x,y,z,sl)=>sl>0.35?'#8a8578':onPath(x,z,way,1.8)?'#b99b68':y>2.5?'#7fa652':fbm2(x*0.12,z*0.12)>0.56?'#82ae52':fbm2(x*0.2+5,z*0.2)>0.55?'#5f8f42':'#6e9e4a');
  groundDetail(S,{area:[-18,-24,18,6],n:320,seed:5,y:h,keep:(x,z)=>!onPath(x,z,way,2.4)&&!(x>4&&x<14&&z<-9&&z>-19)});
  for(let i=0;i<45;i++){ const x=rnd(-60,60), z=rnd(-60,10); if(Math.hypot(x,z+4)<9) continue; S.at([x,h(x,z),z],[0,rnd(0,360),0],rnd(0.8,1.3),()=>i%3?pineTree(S,rnd(5,8)):roundTree(S,rnd(4,6))); }
  for(let i=0;i<12;i++){ const x=rnd(-30,30), z=rnd(-30,8); if(Math.hypot(x,z)<4) continue; S.at([x,h(x,z),z],[0,0,0],1,()=>i%2?bush(S):rockPile(S,rnd(0.6,1.2))); }
  S.at([9,h(9,-14),-14],[0,-30,0],1,()=>house(S,7,5,3.2));
  const sword=S=>{ S.at([0,0,-0.02],[0,0,0],1,()=>S.box(0.05,0.05,0.2,'#5a3a22')); S.at([0,0,0.1],[0,0,0],1,()=>S.box(0.3,0.06,0.06,'#c9a24a'));
    S.at([0,0,0.62],[0,0,0],1,()=>S.box(0.09,0.025,1.0,{c:'#eef3f8',e:0.2})); S.at([0,0,1.12],[0,0,0],1,()=>S.hull([[-0.045,-0.012,0],[0.045,-0.012,0],[-0.045,0.012,0],[0.045,0.012,0],[0,0,0.12]],{c:'#eef3f8',e:0.2})); };
  S.at([0,h(0,0),0],[0,180,0],1,()=>humanoid(S,{body:'#3d6fb5',legs:'#2b3a55',accent:'#5a3a22',armR:[-60,-10],armL:[10,15],legL:12,legR:-12,toolR:sword}));
  S.at([-2,h(-2,-8),-8],[0,20,0],1,()=>humanoid(S,{body:'#7a3a3a',legs:'#3a2a2a',skin:'#8fbf6a',armL:[-40,20],armR:[-70,-20]}));
  for(let i=0;i<5;i++){ const x=-4+i*1.3, z=-4; S.at([x,h(x,z)+0.6,z],[0,i*40,0],1,()=>coin(S)); }
  for(const [x,y,z,r] of [[-28,15,-75,6],[22,18,-85,8],[2,21,-100,7]]) S.at([x,y,z],[0,0,0],1,()=>cloudPuff(S,r));
  const cam={pos:[2.2,3.6,6.4],target:[-0.5,1.4,-6],fov:52};
  const P={cam,bg:{mode:'sky',zenith:[0.16,0.38,0.85],horizon:[0.62,0.78,0.95]},sun:[-0.5,0.75,0.3],sunCol:[1.45,1.3,1.08],sky:[0.3,0.36,0.5],gnd:[0.22,0.25,0.16],fogCol:[0.66,0.78,0.92],fog:0.0035,
    shadow:{c:[0,0,-6],r:22},style:'toon',dof:{focus:9,range:40,max:3},grade:{sat:1.22,con:1.16,expo:0.93,vig:0.25},post:[{fx:'grade',look:'warm'}]};
  return {S,P,theme:'cartoon',hud:r=>`<div style="position:absolute;left:28px;top:24px">${hudHearts(4,5)}</div>`+hudMinimap(1700,24,190,[[0.3,0.4,'#e5484d'],[0.7,0.2,'#f2c14e'],[0.6,0.7,'#2fa84f']])+
    hudHotbar([['sword','Sword'],['shield','Shield'],['potion','Potion',3],['map','Map']],0)+hudTag(r.project([-2,h(-2,-8)+2.4,-8]),'Goblin · lv. 3')+hudObjective(28,90,'The Mist Forest',[['Talk to the woodcutter',true],['Pick up 5 coins',false]])};
};
SCENES.iso=()=>{ seed(9); const S=new Builder();
  const trail=[[-12,2],[-5,0],[0,-3],[0,-6]], lane=[[-5,0],[-1,4],[3,5]];
  terrain(S,60,60,120,(x,z)=>0,(x,y,z)=>onPath(x,z,trail,1.8)||onPath(x,z,lane,1.4)?'#c7a96c':fbm2(x*0.13,z*0.13)>0.56?'#89c25c':fbm2(x*0.2+9,z*0.2)>0.55?'#69a54c':'#76b355',0.02);
  groundDetail(S,{area:[-18,-14,18,14],n:260,seed:9,keep:(x,z)=>!onPath(x,z,trail,2.4)&&!onPath(x,z,lane,2)&&!(x>0&&x<16&&z>-2&&z<13)&&!(z<-1&&z>-11&&x>-13&&x<4)});
  for(const [x,z] of [[-9,4],[-8,5.4],[6,-5],[7,-5.8]]) S.at([x,0,z],[0,0,0],1,()=>barrel(S));
  S.at([8,0.02,6],[0,0,0],1,()=>water(S,14,10,8,'#3a8fc0',0.95,{rim:'#d8c48f',round:3}));
  for(const [x,z,r] of [[-6,-4,0],[0,-8,90],[-10,4,0]]) S.at([x,0,z],[0,r,0],1,()=>house(S,5,4,2.6,{roof:'#c0573f'}));
  for(let i=0;i<10;i++) S.at([rnd(-20,20),0,rnd(-20,-10)],[0,0,0],1,()=>roundTree(S,rnd(3,4.5)));
  for(let i=0;i<6;i++) S.at([2+i*1.1,0,0],[0,rnd(-10,10),0],1,()=>crate(S,0.9));
  for(const [x,z,c] of [[-3,1,'#d9a640'],[0.5,4,'#5a8ad6'],[-1.5,6.5,'#c94a3a'],[3.5,2.5,'#7a4ab0']]) S.at([x,0,z],[0,rnd(0,360),0],1.35,()=>humanoid(S,{body:c,armR:[-30,0],pack:x>0}));
  const cam={pos:[30,30,30],target:[-1,0,0],ortho:9.5,near:1,far:300};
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
  S.at([0,4.5,-56],[0,0,0],1,()=>{ S.box(6,9,0.2,{c:'#9fb6d8',e:0.5}); S.part([0,0,1.5],{kind:'glow',s:7,c:'#a9c4e8',a:0.16}); // the haze lit by the opening
    for(const x of [-3.3,3.3]) S.at([x,0,0.3],[0,0,0],1,()=>S.sbox(0.6,9.4,0.6,plate,0.1,10));
    S.at([0,4.8,0.3],[0,0,0],1,()=>S.sbox(7.2,0.6,0.6,plate,0.1,10)); for(const y of [-2.5,0.5,3]) S.at([0,y,-0.2],[0,0,0],1,()=>S.box(6,0.18,0.1,{c:'#30353c',r:0.6,m:0.6}));
    S.at([1.2,-1.5,-0.2],[0,0,0],1,()=>S.box(0.25,6,0.1,{c:'#30353c',r:0.6,m:0.6})); });
  S.at([0,0,-5],[0,165,0],1,()=>figure(S,{build:'f',accent:'#62cfe2',led:'#45dcff',slots:['#45dcff','#45dcff'],
    armL:{fwd:-18,abd:8,el:20},armR:{fwd:22,abd:8,el:30},legL:{fwd:16,knee:10},legR:{fwd:-14,knee:22}}));
  const cam={pos:[1.3,1.75,-0.6],target:[-0.2,1.5,-12],fov:52};
  const P={style:'real',cam,bg:{mode:'solid',color:[0.03,0.033,0.04]},sun:[-0.3,0.8,0.3],sunCol:[0.45,0.45,0.5],
    sky:[0.08,0.09,0.11],gnd:[0.05,0.045,0.04],emisK:2.6,fog:0.016,fogCol:[0.05,0.055,0.065],ao:{r:0.45,k:0.9},
    greeble:{k:1,density:1,c1:'#ffb25a',c2:'#cfe6ff'},shafts:{pos:[0,6,-56],k:0.8,th:0.5},shadow:{c:[0,0,-6],r:8},dof:{focus:4.6,range:8,max:3},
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
  S.at([12,4.57,0],[0,-90,0],1,()=>humanoid(S,{body:'#7a3a3a',legs:'#3a2a2a',skin:'#8fbf6a',armL:[-40,0],armR:[-70,0]}));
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
  const way=[[16,0.5],[9,0.5],[4,0.3],[1,0]];
  terrain(S,60,60,120,()=>0,(x,y,z)=>{ const inside=Math.abs(x)<9&&Math.abs(z)<9;
    if(onPath(x,z,way,2)) return '#8d8369';
    if(inside) return ['#66705a','#5c6650','#707862','#626a52'][Math.floor(Math.abs(Math.sin(Math.floor(x/1.5)*12.9898+Math.floor(z/1.5)*78.233)*43758.5453)%1*4)];
    return fbm2(x*0.18,z*0.18)>0.55?'#4c6038':'#435433'; },0);
  groundDetail(S,{area:[-16,-12,16,12],n:260,seed:14,flowers:false,keep:(x,z)=>(Math.abs(x)>9.8||Math.abs(z)>9.8)&&!onPath(x,z,way,2.6)});
  S.at([-3,0.02,3],[0,20,0],1,()=>S.box(4.2,0.04,3,{c:'#7a3a34',r:0.95})); S.at([-3,0.03,3],[0,20,0],1,()=>S.box(3.4,0.04,2.2,{c:'#a8763e',r:0.95}));
  for(const [x,z] of [[-7.4,-7.2],[-6.2,-7.5],[7.3,7],[6.1,7.4],[7.6,-1.8]]) S.at([x,0,z],[0,0,0],1,()=>barrel(S));
  for(const [x,z] of [[-7.2,0],[1.6,-7.3],[3.5,-7.1],[-1,7.3]]) S.at([x,0,z],[0,x*11,0],1,()=>crate(S,1.1));
  for(const [x,z] of [[-8.1,-3],[-8.1,4],[1,8.1],[-3,-8.1]]) S.at([x,0.3,z],[0,x*31,0],1,()=>rockPile(S,0.7));
  for(const [x,z,w,d] of [[0,-9,18,1],[0,9,18,1],[-9,0,1,18],[9,-5,1,8],[9,5.5,1,7]]) S.at([x,1,z],[0,0,0],1,()=>S.box(w,2,d,'#8a8578',0.05));
  S.at([0,0,0],[0,0,0],1,()=>{ for(let i=0;i<8;i++) S.at([Math.cos(i*0.785)*0.7,0.12,Math.sin(i*0.785)*0.7],[0,i*45,0],1,()=>S.box(0.35,0.25,0.3,'#7f868f',0.05));
    const p=S.cur; S.use('fx','add',{noShadow:1}); S.at([0,0.4,0],[0,0,0],1,()=>S.cyl(0,0.4,0.8,6,{c:'#ffb347',e:1,a:0.85},false)); S.cur=p; S.light([0,1,0],'#ffb347',2,8); });
  for(const [x,z] of [[4.7,-6],[6.3,-6],[5.5,-4.6]]) S.at([x,0,z],[0,rnd(-15,15),0],1,()=>crate(S,0.9));
  for(const [x,z] of [[-6,6],[-6.8,5.2]]) S.at([x,0,z],[0,0,0],1,()=>barrel(S));
  S.at([2,0,1.5],[0,-120,0],1.45,()=>humanoid(S,{body:'#3d6fb5',legs:'#2b3a55',armR:[-40,0]}));
  for(const [x,z,r] of [[-4,-5,40],[-5.5,-3,-10]]) S.at([x,0,z],[0,r,0],1.45,()=>humanoid(S,{body:'#7a3a3a',legs:'#3a2a2a',skin:'#8fbf6a',armL:[-60,10],armR:[-60,-10]}));
  for(let i=0;i<14;i++){ const a=i/14*Math.PI*2, r=rnd(12,15); S.at([Math.cos(a)*r,0,Math.sin(a)*r],[0,0,0],1,()=>i%2?pineTree(S,rnd(4,6)):bush(S,rnd(0.8,1.2))); }
  const cam={pos:[0,40,10],target:[0,0,0],ortho:8.6,near:1,far:200};
  const light={glsl:`vec3 fx(vec2 uv){ vec3 c=tex(uv); float d=length((uv-uP.xy)*vec2(uRes.x/uRes.y,1.)); return c*mix(1.,uP.w,smoothstep(uP.z,uP.z+.3,d)); }`,p:[0.5,0.5,0.32,0.35]};
  const P={cam,bg:{mode:'solid',color:[0.08,0.09,0.08]},sun:[-0.35,0.85,0.3],sunCol:[1.05,1.0,0.92],sky:[0.36,0.4,0.46],gnd:[0.28,0.27,0.22],shadow:{c:[0,0,0],r:16},style:'flat',
    post:[{fx:'outline',w:1.4},light,{fx:'grade',look:'vintage'}]};
  return {S,P,name:'top-down',theme:'fantasy',hud:r=>hudPanel('left:24px;top:20px',hudBar('Health',70,100)+hudBar('Torch',40,100,{mt:10}))+
    hudPrompt(r.project([5.5,1,-5.5])[0],r.project([5.5,1,-5.5])[1]-40,'E','Search','supply crates')};
};

// ========== showcase: one scene per family of features (each one also renders with any --look) ==========
// storm sea: a dark storm, big waves with whitecaps, foam streaks and wind spray, a fishing boat riding the swell with its lamps lit,
//   heavy rain and a close lightning bolt that lights the sea
SCENES.storm=()=>{ seed(21); const S=new Builder(); const cam={pos:[0,5,20],target:[0,3,-10],fov:55}; S.eye=cam.pos;
  S.ocean({y:0,storm:1,wind:[0.3,1],spray:1600,foam:1.6,c:[0,-5]});
  S.floatOn(-1,2,()=>{ boat(S,{L:13}); S.light([0,3.2,1.5],'#ffb35c',5,14,{size:0.2}); S.light([0,2.4,-4.5],'#ffd08a',3,10); },{yaw:35,k:0.85,L:13});
  lightning(S,[-60,190,-200],[-45,0,-150],{eye:cam.pos,w:1.4,branches:6,power:9000,range:500});
  S.light([-20,70,-60],'#bcd2ff',2600,320,{size:30});   // the flash on the sea and the boat
  rain(S,{n:2600,r:24,rmin:5,wind:[1.4,0.5],speed:16,splash:0,col:'#c3ccd4',s:0.014,a:0.25});
  return {S,P:{style:'real',cam,preset:'storm',time:'18:10',clouds:{cov:1,den:3,h:700},fog:0.012,fogCol:[0.16,0.19,0.23],grade:{expo:0.78,con:1.22,sat:0.85}},name:'storm sea'};
};
// underwater: the camera below a calm surface, tilted up to the bright Snell window - caustics on the smooth sand, sun shafts through the waves,
//   light absorbed with the depth, marine snow, kelp, rocks, fish
SCENES.under=()=>{ seed(22); const S=new Builder(); const cam={pos:[0,-9,10],target:[0,-2,-10],fov:66}; S.eye=cam.pos;
  S.ocean({y:0,h:0.12,ripple:0.25,wind:[0.4,1],deep:[0.05,0.24,0.3],abs:[0.2,0.045,0.03]});   // a calm surface: waves seen from below turn into stripes
  noiseSeed(22); S.at([0,-12,-10],[0,0,0],1,()=>terrain(S,160,160,140,(x,z)=>fbm2(x*0.05,z*0.05)*2.5+Math.sin(x*0.9+z*0.3)*0.08,(x,y,z)=>y>1.6?'#b3a88f':'#d6c49d',0));
  for(let i=0;i<14;i++) S.at([rnd(-18,18),-11.6,rnd(-40,4)],[rnd(-10,10),rnd(0,360),0],1,()=>S.rock(rnd(1.2,3),40,{c:'#8a8478',r:0.9,p:'rock',s:1},[1,rnd(0.5,0.9),1]));
  // weeds: kelp of several heights and greens with blades along the stem, and low tufts between them
  const greens=['#4f7a3a','#6f8f34','#3c6b4a','#8a7a30'], weed=c=>({c,r:0.7,sss:0.6});
  for(let i=0;i<26;i++){ const x=rnd(-16,16), z=rnd(-36,2), h=rnd(3,10), ph=rnd(0,6), m=weed(greens[i%4]), thick=rnd(0.07,0.13), wide=rnd(0.16,0.32);
    let a=[x,-11.8,z]; for(let k=1;k<=8;k++){ const b=[x+Math.sin(ph+k*0.6)*0.5,-11.8+h*k/8,z+Math.cos(ph+k*0.4)*0.3]; S.capsule(a,b,thick,thick*0.8,m,6); a=b;
      for(const s of [-1,1]){ const L=rnd(0.35,0.8)*(1.1-k/16); S.at(b,[0,ph*57+k*47+s*90,rnd(15,55)],1,()=>S.at([L,0,0],[rnd(-30,30),0,0],1,()=>S.ssphere([L,0.025,wide],m,8))); } } }
  for(let i=0;i<30;i++){ const x=rnd(-14,14), z=rnd(-26,3), m=weed(greens[(i+1)%4]);
    for(let k=0;k<6;k++) S.capsule([x,-11.6,z],[x+rnd(-0.6,0.6),-11.6+rnd(0.5,1.4),z+rnd(-0.6,0.6)],0.06,0.01,m,5); }
  for(let i=0;i<40;i++) S.at([rnd(-5,5)+3,rnd(-7.5,-4.5),rnd(-9,-3)],[0,rnd(60,100),0],1,()=>fish(S,{L:rnd(0.45,0.7),col:'#b8c9d2'}));
  snowfall(S,{n:900,r:16,y:-12,col:'#dfeae4'});   // marine snow
  S.smoothNormals(60);   // smooth sand (and rounder rocks)
  return {S,P:{style:'real',cam,time:'12:40',volSun:1,caustics:2},name:'underwater'};
};
// eroded valley at sunset: eroded terrain, a river carved through it, an instanced forest that follows the slopes and the altitude
SCENES.valley=()=>{ seed(23); const S=new Builder(); const size=1100, zc=x=>Math.sin(x/size*4.4+23)*0.09*size;   // the river line of landscape()
  const cam={pos:[500,55,zc(500)+20],target:[-150,18,zc(-150)],fov:50}; S.eye=cam.pos;
  landscape(S,{size,seed:23,peaks:240,forest:2.6,rocks:0.6,eye:cam.pos,trees:{broadleaf:'#3a5a26',leaf:'#2f5530'}});
  // a low sun behind the far ridge (sunAz turns it into the view): warm haze, long shadows and rim light; no depth of field (sharp foreground)
  return {S,P:{style:'real',cam,time:'19:30',sunAz:180,fog:0.0011,fogH:0.015,fogSun:2.5,fogCol:[0.72,0.36,0.16],dof:{max:0,sky:0},
    bg:{mode:'sky',zenith:[0.08,0.1,0.3],horizon:[1.3,0.42,0.1],below:[0.3,0.2,0.15],sunSize:3},
    grade:{tint:[1.08,0.97,0.9],sat:1.18,con:1.15,expo:1.0,vig:0.28}},name:'valley at sunset'};
};
// wide procedural landscape: mountains with snow, forests, a river and cloud banks, a whole region from a few lines
SCENES.vista=()=>{ seed(24); const S=new Builder(); const cam={pos:[150,430,1150],target:[0,120,0],fov:50}; S.eye=cam.pos;
  landscape(S,{size:2400,res:240,seed:4,peaks:380,river:true,eye:cam.pos});
  cloudBank(S,{c:[-300,520,-500],size:[900,60,400],n:70,s:110,seed:5});
  return {S,P:{style:'real',cam,time:'16:30',fog:0.00015,clouds:{cov:0.35}},name:'procedural vista'};
};
// city block at the blue hour: buildings with lit windows, streets, lamps, cars and people, the land around
SCENES.city=()=>{ seed(25); const S=new Builder(); const cam={pos:[36,16,118],target:[22,9,-40],fov:55}; S.eye=cam.pos;
  cityBlock(S,{nx:3,nz:3,night:0.8,cars:25,people:40,eye:cam.pos});
  return {S,P:{style:'real',cam,preset:'bluehour',fog:0.0035,fogCol:[0.1,0.12,0.2],grade:{bloom:0.9,con:1.08}},name:'city block'};
};
// a fused style: a look made of a projection x a rendering x post passes, saved as a named preset of LOOKS (usable with --look storybook)
LOOKS.storybook={proj:'hd2d',render:'toon',grade:{bloom:0.8,vig:0.35,sat:1.1},post:[{fx:'wash',levels:8},{fx:'paper',k:0.4}]};
SCENES.preset=()=>{ seed(26); const S=new Builder(); const cam={pos:[0,7.5,18],target:[0,0.8,0],fov:40}; S.eye=cam.pos;
  const bowl=(x,z)=>Math.max(0,Math.hypot(x,z+2)*0.06-0.9), way=[[0.5,12],[0,4],[-1,-1],[3,-2]];
  terrain(S,60,60,120,bowl,(x,y,z)=>onPath(x,z,way,1.6)?'#c9b080':fbm2(x*0.15,z*0.15)>0.56?'#92b264':'#7fa35a',0);
  groundDetail(S,{area:[-12,-8,12,12],n:220,seed:26,y:bowl,keep:(x,z)=>!onPath(x,z,way,2.2)&&!(x>-11&&x<-1&&z>1&&z<7.5)&&!(Math.hypot(x+4,z+3)<3.5||Math.hypot(x-3,z+4)<3.5||Math.hypot(x-6,z-2)<3.5)});
  for(const [x,z] of [[1.6,0.5],[2.5,0.9]]) S.at([x,0,z],[0,0,0],1,()=>barrel(S)); S.at([-2.2,0,0.4],[0,25,0],1,()=>bench(S));   // a smooth bowl: no jitter (the ink edges would draw every facet)
  S.at([-6,0.05,4],[0,0,0],1,()=>water(S,8,5,20,'#5aa6c9',0.8));
  for(const [x,z,r,c] of [[-4,-3,15,'#d9b38c'],[3,-4,-20,'#c98f6a'],[6,2,40,'#e0c9a0']]) S.at([x,0,z],[0,r,0],1,()=>house(S,4,3.5,2.6,{wall:c}));
  for(let i=0;i<18;i++){ const a=rnd(0,6.283), d=rnd(10,18), x=Math.cos(a)*d, z=Math.sin(a)*d-2; if(x>-12&&x<0&&z>0&&z<9) continue;   // not in the pond
    S.at([x,0,z],[0,rnd(0,360),0],1,()=>i%3?roundTree(S,rnd(3,5)):pineTree(S,rnd(4,6))); }
  S.at([0.5,-0.074,5.5],[0,200,0],1.3,()=>figure(S,{...pose('walk',{phase:0.2}),build:'f'}));
  return {S,P:{style:'real',cam,time:'10:30',look:'storybook'},name:'storybook preset'};
};
// product shot: a glass bottle with its liquid on a podium, a seamless backdrop, two soft area lights and a rim light
SCENES.product=()=>{ seed(27); const S=new Builder(); const cam={pos:[0,1.6,6.5],target:[0,1.05,0],fov:30}; S.eye=cam.pos;
  const sweep={c:'#b4aca2',r:0.7};   // seamless backdrop: floor, a quarter circle, wall
  S.at([0,-0.01,2.5],[0,0,0],1,()=>S.box(16,0.02,7,sweep)); S.at([0,5.25,-3.51],[0,0,0],1,()=>S.box(16,5.5,0.02,sweep));   // wall face at z=-3.5, where the curve ends
  S.surf(1,24,(u,v)=>{ const a=v*Math.PI/2; return [(u-0.5)*16,2.5-Math.cos(a)*2.5,-1-Math.sin(a)*2.5]; },sweep);
  S.at([0,0.3,0],[0,0,0],1,()=>S.cyl(0.9,0.9,0.6,96,{c:'#2b2b2f',r:0.25,m:0.1}));
  const prof=[[0,0],[0.42,0],[0.46,0.06],[0.46,0.95],[0.3,1.12],[0.13,1.2],[0.13,1.3]];
  // the liquid in its own glass batch, created first: the bottle drawn after it refracts it
  S.at([0,0.6,0],[0,0,0],1,()=>{ S.use('liquid','glass'); S.lathe([[0,0.05],[0.41,0.05],[0.41,0.72],[0,0.72]],{c:'#e07a1f',r:0.05,m:0.8},{seg:64});
    S.use('glass','glass'); S.lathe(prof,{c:'#eef4f5',r:0.03,m:0.35},{seg:64}); S.use('main');
    S.at([0,1.42,0],[0,0,0],1,()=>S.cyl(0.18,0.18,0.24,32,{c:'#8c5e1c',r:0.22,m:1})); });
  // the label: a paper band round the bottle, each letter turned to follow the curve
  S.at([0,1.1,0],[0,0,0],1,()=>S.cyl(0.468,0.468,0.42,96,{c:'#f1e6d0',r:0.7}));
  for(const [word,y,cell] of [['SOLA',1.17,0.019],['PRESSED CIDER',0.99,0.0056]]) [...word].forEach((c,i)=>{ const a=(i-(word.length-1)/2)*cell*6/0.47;
    S.at([Math.sin(a)*0.472,y,Math.cos(a)*0.472],[0,a*180/Math.PI,0],1,()=>S.blockText(c,cell,0.006,{c:'#4a1f12',r:0.6})); });
  S.at([-3,3.2,2.6],[-30,-130,0],1,()=>S.areaLight(2.4,1.6,'#fff1e0',6,14));
  S.at([3.4,2.4,1.5],[-20,115,0],1,()=>S.areaLight(1.6,1.2,'#e6f0ff',3,12));
  S.light([0.6,2.4,-2],'#ffffff',4,6);
  return {S,P:{...LIGHT_PRESETS.studio,env:'studio',style:'real',cam,dof:{focus:6.5,range:3,max:1.5},grade:{expo:0.62}},name:'product shot'};
};
// battle VFX: an explosion with debris, sparks and a scorch mark, muzzle flashes, lasers, an energy shield, smoke and fires at dusk
SCENES.battle=()=>{ seed(28); const S=new Builder(); const cam={pos:[5.5,1.8,10],target:[-1,1.6,-6],fov:50}; S.eye=cam.pos;
  noiseSeed(28); terrain(S,220,220,90,(x,z)=>Math.max(0,Math.hypot(x,z+10)-28)*0.12*(0.6+fbm2(x*0.03,z*0.03)),(x,y)=>y>3?'#5d5348':'#4a4440');   // a flat battlefield, ridges far away
  for(let i=0;i<9;i++) S.at([rnd(-14,14),0,rnd(-20,-4)],[0,rnd(0,360),0],1,()=>i%3===0?crateStack(S,5,1):S.rock(rnd(0.8,1.8),40,{c:'#6b655d',r:0.9,p:'rock',s:1},[1.4,0.6,1]));
  for(const [x,z,w,h] of [[-7,-11,6,3.2],[-3.5,-12,2,1.6],[8,-15,5,4]]) S.at([x,h/2,z],[0,rnd(-15,15),0],1,()=>S.box(w,h,0.6,{c:'#8a8174',r:0.85,p:'rock',s:0.5,w:0.6}));   // ruined walls
  explosion(S,[-2,0,-9],{r:3,t:0.3,power:4,hot:0.7,arcs:8});   // a cooler core: the flame shapes read instead of a white blob; debris arcs give depth
  fire(S,[-7.5,0,-5],{h:1.4,shadow:1}); smoke(S,[-7.5,1.4,-5],{}); fire(S,[9,0,-9],{h:1,light:0.6});
  smoke(S,[-14,0,-24],{h:16,r:2.5,a:0.55}); smoke(S,[5,0,-20],{h:10,r:1.6,a:0.5}); smoke(S,[-5,0,1],{h:3,r:1.2,a:0.25,wind:[0.6,0,0]});   // smoke layers far, mid and near
  for(const [x,z,r] of [[2.6,4.6,215],[0.2,5.8,160]]) S.at([x,0,z],[0,r,0],1,()=>{ figure(S,{...pose('aim',{side:'R'}),build:'m',suit:'#4d5a3c',accent:'#3b3f33'}); muzzleFlash(S,[0.25,1.45,1],[0,0,1],{eye:cam.pos,s:0.2,power:2}); });   // their backs to the camera, firing
  laser(S,[-12,1.6,-16],[-1.2,0.3,-1.5],{col:'#ff4040',eye:cam.pos}); laser(S,[12,1.8,-18],[6,1.4,-12.5],{col:'#40b0ff',eye:cam.pos});
  shield(S,[6,0,-12],{r:2.6,hits:[[0,0.5,1]]});
  S.light([6,3,13],'#a9bde0',34,25,{size:2});   // a cool fill from behind the camera: the fighters read as figures, not black cut-outs
  S.light([0.5,2.2,1.5],'#ff9c55',10,8,{size:0.6});   // the explosion's warm rim on their fronts and sides
  return {S,P:{style:'real',cam,time:'19:50',fog:0.006,dof:{focus:6,range:14,max:2},grade:{expo:1.02,bloom:0.3,con:1.08}},name:'battle vfx'};
};
// fire-lit night: a campfire lighting the faces and casting moving shadows, embers, a tent, a forest edge, a starry sky
SCENES.campfire=()=>{ seed(29); const S=new Builder(); const cam={pos:[1,1.3,4.6],target:[-0.2,0.7,-0.4],fov:52}; S.eye=cam.pos;
  S.at([0,0,0],[0,0,0],1,()=>terrain(S,80,80,60,(x,z)=>Math.max(0,Math.hypot(x,z)-6)*0.05*fbm2(x*0.1,z*0.1),()=>'#3e4a30'));
  for(let i=0;i<9;i++){ const a=i/9*6.283; S.at([Math.cos(a)*0.55,0.08,Math.sin(a)*0.55],[0,-a*57.3,0],1,()=>S.rock(0.16,24,{c:'#77716a',r:0.9},[1,0.7,1])); }
  // a teepee of logs with charred tips on a bed of glowing embers, the flames kept small so they read as tongues, not a bloom blob
  for(let i=0;i<6;i++){ const a=i/6*6.283+0.3; S.tube([Math.cos(a)*0.46,0.02,Math.sin(a)*0.46],[Math.cos(a)*0.05,0.6,Math.sin(a)*0.05],0.045,7,{c:'#5a3f2a',r:0.9,p:'rock',s:0.2}); }
  for(let i=0;i<16;i++){ const a=rnd(0,6.283), d=rnd(0,0.34); S.at([Math.cos(a)*d,0.03,Math.sin(a)*d],[rnd(0,360),rnd(0,360),0],1,()=>S.rock(rnd(0.035,0.07),10,{c:'#ff5a14',e:rnd(0.4,0.9),r:0.9},[1,0.6,1])); }
  fire(S,[0,0.06,0],{h:1,r:0.2,n:52,embers:40,shadow:1,flicker:0.5,power:3.4,range:11});
  S.light([-3,6,-9],'#8ea8ff',16,30,{size:2});   // moonlight from behind: a cool rim on the figures and the trees
  for(const [x,z,r,b] of [[-1.6,0.4,95,'m'],[1.5,-0.6,-110,'f'],[0.2,-1.9,0,'m']]) S.at([x,0,z],[0,r,0],1,()=>{ const p=pose('sit'); S.at([0,p.y||0,0],[0,0,0],1,()=>figure(S,{...p,build:b})); S.capsule([-0.7,0.22,-0.12],[0.7,0.22,-0.12],0.2,0.2,{c:'#5a4030',r:0.9,p:'stripes',s:0.15},12); });   // each on a log
  S.at([-3.5,0,-3],[0,30,0],1,()=>S.lathe([[1.6,0],[0,1.7]],{c:'#a65b2e',r:0.8,p:'fabric',s:0.2},{seg:4}));
  for(let i=0;i<40;i++){ const a=rnd(0,6.283), d=rnd(9,22); S.at([Math.cos(a)*d,0,Math.sin(a)*d],[0,rnd(0,360),0],1,()=>pineTree(S,rnd(6,10),'#24402c')); }
  return {S,P:{style:'real',cam,time:'23:40',fog:0.012,fogCol:[0.01,0.016,0.036],grade:{expo:1.15,con:1.1,bloom:0.35,lift:[0.008,0.01,0.02]}},name:'campfire night'};
};
// magic effect: a mage casting a rune circle with rising motes, a spiral trail and its light, in a ring of standing stones at the blue hour
SCENES.magic=()=>{ seed(30); const S=new Builder(); const cam={pos:[0,2.4,9],target:[0,1.3,0],fov:48}; S.eye=cam.pos;
  S.at([0,-0.05,0],[0,0,0],1,()=>S.box(80,0.1,80,{c:'#4d5a42',r:0.95,p:'rock',s:3}));
  for(let i=0;i<9;i++){ const a=i/9*6.283+0.3; if(Math.sin(a)>0.6) continue;   // no stone between the camera and the mage
    S.at([Math.cos(a)*6,1.15,Math.sin(a)*6-2],[0,-a*57.3,rnd(-5,5)],1,()=>S.rock(1,30,{c:'#8a867e',r:0.9,p:'rock',s:0.8},[0.6,1.6,0.4])); }
  magicCircle(S,[0,0,0],{r:1.8,eye:cam.pos});
  const path=[]; for(let i=0;i<60;i++){ const t=i/59; path.push([Math.cos(t*12)*(1.4-t*0.8),0.2+t*3.2,Math.sin(t*12)*(1.4-t*0.8)]); }
  trail(S,path,{col:'#b88cff',w:0.06,eye:cam.pos});
  S.at([0,0,-0.6],[0,0,0],1,()=>figure(S,{...pose('cheer'),build:'f'}));
  return {S,P:{style:'real',cam,preset:'bluehour'},name:'magic circle'};
};
