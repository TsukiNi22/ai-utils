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
  for(let i=0;i<12;i++){ const x=rnd(-30,30), z=rnd(-30,8); S.at([x,h(x,z),z],[0,0,0],1,()=>i%2?bush(S):rockPile(S,rnd(0.6,1.2))); }
  S.at([9,h(9,-14),-14],[0,-30,0],1,()=>house(S,7,5,3.2));
  S.at([0,h(0,0),0],[0,180,0],1,()=>humanoid(S,{body:'#3d6fb5',legs:'#2b3a55',accent:'#5a3a22',armR:[-60,-10],armL:[10,15],legL:12,legR:-12}));
  S.at([0.45,h(0,0)+0.9,-0.6],[-60,180,-10],1,()=>{ S.box(0.06,1.1,0.015,'#dfe4ea'); S.at([0,-0.6,0],[0,0,0],1,()=>S.box(0.25,0.04,0.05,'#c9a24a')); });
  S.at([-2,h(-2,-8),-8],[0,20,0],1,()=>humanoid(S,{body:'#7a3a3a',legs:'#3a2a2a',skin:'#8fbf6a',armL:[-40,20],armR:[-70,-20]}));
  for(let i=0;i<5;i++){ const x=-4+i*1.3, z=-4; S.at([x,h(x,z)+0.6,z],[0,i*40,0],1,()=>coin(S)); }
  S.at([-30,25,-80],[0,0,0],1,()=>cloudPuff(S,6)); S.at([30,30,-90],[0,0,0],1,()=>cloudPuff(S,8));
  const cam={pos:[2.5,4.2,7.5],target:[-0.5,1.4,-6],fov:58};
  const P={cam,bg:{mode:'sky',zenith:[0.25,0.5,0.9],horizon:[0.78,0.88,0.96]},sun:[-0.5,0.75,0.3],sunCol:[1.25,1.15,1.0],sky:[0.35,0.42,0.55],gnd:[0.25,0.28,0.2],fogCol:[0.78,0.86,0.94],fog:0.006,
    shadow:{c:[0,0,-6],r:22},style:'toon',dof:{focus:9,range:40,max:3},grade:{sat:1.12}};
  return {S,P,theme:'cartoon',hud:r=>`<div style="position:absolute;left:28px;top:24px">${hudHearts(4,5)}</div>`+hudMinimap(1700,24,190,[[0.3,0.4,'#e5484d'],[0.7,0.2,'#f2c14e'],[0.6,0.7,'#2fa84f']])+
    hudHotbar([['sword','Sword'],['shield','Shield'],['potion','Potion',3],['map','Map']],0)+hudTag(r.project([-2,h(-2,-8)+2.4,-8]),'Goblin · lv. 3')+hudObjective(28,90,'The Mist Forest',[['Talk to the woodcutter',true],['Pick up 5 coins',false]])};
};
SCENES.iso=()=>{ seed(9); const S=new Builder();
  terrain(S,120,120,40,(x,z)=>0,(x,y,z)=>((Math.floor(x/2)+Math.floor(z/2))%2?'#7cba5a':'#74b154'));
  S.at([8,0.02,6],[0,0,0],1,()=>water(S,14,10,8));
  for(const [x,z,r] of [[-6,-4,0],[0,-8,90],[-10,4,0]]) S.at([x,0,z],[0,r,0],1,()=>house(S,5,4,2.6,{roof:'#c0573f'}));
  for(let i=0;i<10;i++) S.at([rnd(-20,20),0,rnd(-20,-10)],[0,0,0],1,()=>roundTree(S,rnd(3,4.5)));
  for(let i=0;i<6;i++) S.at([2+i*1.1,0,0],[0,rnd(-10,10),0],1,()=>crate(S,0.9));
  for(let i=0;i<4;i++) S.at([rnd(-4,4),0,rnd(0,6)],[0,rnd(0,360),0],0.8,()=>humanoid(S,{body:pick(['#d9a640','#5a8ad6','#c94a3a']),armR:[-30,0]}));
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
  S.at([0,7,-55.9],[0,0,0],1,()=>S.box(6,9,0.2,{c:'#cfe0ff',e:0.7}));                          // bright opening at the end
  S.at([0,0,-5],[0,165,0],1,()=>figure(S,{build:'f',accent:'#62cfe2',led:'#45dcff',slots:['#45dcff','#45dcff'],
    armL:{fwd:-18,abd:8,el:20},armR:{fwd:22,abd:8,el:30},legL:{fwd:16,knee:10},legR:{fwd:-14,knee:22}}));
  const cam={pos:[1.3,1.75,-0.6],target:[-0.2,1.5,-12],fov:52};
  const P={style:'real',cam,bg:{mode:'solid',color:[0.03,0.033,0.04]},sun:[-0.3,0.8,0.3],sunCol:[0.45,0.45,0.5],
    sky:[0.08,0.09,0.11],gnd:[0.05,0.045,0.04],emisK:2.6,fog:0.016,fogCol:[0.05,0.055,0.065],ao:{r:0.45,k:0.9},
    greeble:{k:1,density:1,c1:'#ffb25a',c2:'#cfe6ff'},shafts:{pos:[0,6,-56],k:0.6,th:0.6},shadow:{c:[0,0,-6],r:8},dof:{focus:4.6,range:8,max:3},
    grade:{expo:1.0,bloom:0.8,bloomTh:0.85,vig:0.45,con:1.1,sat:0.92,grain:0.03}};
  return {S,P,theme:'scifi',hud:r=>{ const p=r.project([-5.2,2,-8]); return hudPrompt(p[0]+20,p[1]-20,'E','Open','maintenance block'); }};
};
