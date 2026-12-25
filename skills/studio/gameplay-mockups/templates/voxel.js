'use strict';
// =====================================================================
//  voxel.js - voxel models, sprites, lands and any mesh turned into voxels
//  A Vox is a grid of coloured cells (whole numbers, y up, cell 0 0 0 goes from 0 to 1) that draws itself in a Builder: hidden faces left out,
//  equal faces merged, corners darkened (AO per voxel). Colours: '#hex', a name of the palette ('grass', 'roof'), 'name:1.2' (lighter),
//  {c, e, r, m, a, j} (as a material; j = variation from cell to cell) or a function (x, y, z) -> colour.
//  For a whole scene restyled in cubes, look 'voxel' (S.voxelize) is enough; this file is for things made of voxels.
// =====================================================================

// ---------- palettes: the same names everywhere, so a model changes season by its palette ----------
const VOX_BASE={grass:{c:'#6fa83f',j:0.07}, grass2:{c:'#8abb4a',j:0.07}, dirt:{c:'#8a5f3c',j:0.08}, sand:{c:'#e3cd93',j:0.04}, snow:{c:'#eef3f7',j:0.02}, stone:{c:'#8d9196',j:0.07}, stone2:{c:'#6c7178',j:0.07},
    wood:{c:'#8b5a32',j:0.05}, wood2:{c:'#5d3a22',j:0.05}, plank:{c:'#b98350',j:0.06}, leaf:{c:'#4f8f3a',j:0.10}, leaf2:{c:'#74ab43',j:0.10}, pine:{c:'#2f6b46',j:0.09}, flower:{c:'#f2c23e',j:0.05}, flower2:{c:'#e2607a',j:0.05},
    water:{c:'#3f9fc8',a:0.62,r:0.08}, wall:{c:'#efe2c6',j:0.03}, roof:{c:'#c2503a',j:0.07}, cloth:'#3667b0', cloth2:'#c23b3b', skin:'#f0bd92', hair:'#5b3523', dark:'#26282e', white:'#f4f3ee',
    metal:{c:'#b9c2cc',r:0.28,m:0.85}, gold:{c:'#f0b93c',r:0.3,m:0.8}, light:{c:'#ffd27a',e:1}, fire:{c:'#ff8a2e',e:1}, magic:{c:'#59e0ff',e:0.9}, gem:{c:'#46c6e8',r:0.12,j:0.12}, slime:{c:'#79cf5a',r:0.2}, cloud:{c:'#f4f8ff',e:0.3}};
const VOX_PALETTES={meadow:{},
    autumn:{grass:{c:'#a89a45',j:0.08}, grass2:{c:'#c0a548',j:0.08}, leaf:{c:'#d0692b',j:0.12}, leaf2:{c:'#e8a13a',j:0.12}, pine:{c:'#4f6b3c',j:0.09}, roof:{c:'#7d4a3a',j:0.07}, flower:{c:'#e8d9a8'}, water:{c:'#4b8ea6',a:0.62,r:0.08}},
    winter:{grass:{c:'#e9f0f6',j:0.025}, grass2:{c:'#f7fafc',j:0.02}, dirt:{c:'#76706e',j:0.07}, sand:{c:'#cfdbe6',j:0.03}, leaf:{c:'#dbe7ef',j:0.05}, leaf2:{c:'#f4f8fb',j:0.03}, pine:{c:'#44706a',j:0.09}, flower:{c:'#c9e4f2'}, flower2:{c:'#d65a5a'}, roof:{c:'#5c6f8f',j:0.05}, water:{c:'#9fd3e6',a:0.8,r:0.12}},
    desert:{grass:{c:'#dcb873',j:0.05}, grass2:{c:'#e8c886',j:0.05}, dirt:{c:'#c08a50',j:0.07}, stone:{c:'#c39468',j:0.07}, stone2:{c:'#a4714a',j:0.07}, leaf:{c:'#7d9a4a',j:0.09}, leaf2:{c:'#9db25a',j:0.09}, pine:{c:'#6b8a4c',j:0.09}, wall:{c:'#e9cf9f',j:0.04}, roof:{c:'#4f9aa0',j:0.06}, water:{c:'#37b3b0',a:0.6,r:0.08}},
    candy:{grass:{c:'#f7a8c9',j:0.05}, grass2:{c:'#fbc3da',j:0.05}, dirt:{c:'#8a4f45',j:0.06}, sand:{c:'#fff0d8',j:0.02}, stone:{c:'#c9b6f2',j:0.05}, stone2:{c:'#a58fe0',j:0.05}, wood:{c:'#f5efe6',j:0.03}, wood2:{c:'#e8697d',j:0.04}, leaf:{c:'#7fdcc4',j:0.07}, leaf2:{c:'#b4f0dd',j:0.06}, pine:{c:'#6fb8e8',j:0.07}, wall:{c:'#fff3e2',j:0.02}, roof:{c:'#e8528a',j:0.05}, water:{c:'#7fd0f5',a:0.65,r:0.08}},
    night:{grass:{c:'#2f5560',j:0.08}, grass2:{c:'#3b6b70',j:0.08}, dirt:{c:'#3d3548',j:0.08}, sand:{c:'#6f7390',j:0.04}, stone:{c:'#59607a',j:0.07}, stone2:{c:'#434a63',j:0.07}, leaf:{c:'#2f6a6e',j:0.10}, leaf2:{c:'#46898a',j:0.10}, pine:{c:'#244f5e',j:0.09}, wall:{c:'#a9a8bd',j:0.03}, roof:{c:'#6a4a86',j:0.06}, water:{c:'#2f6f9e',a:0.7,r:0.06}},
    dungeon:{grass:{c:'#5b6168',j:0.08}, grass2:{c:'#6a7078',j:0.08}, dirt:{c:'#44403f',j:0.08}, stone:{c:'#6d7076',j:0.09}, stone2:{c:'#4e5158',j:0.08}, leaf:{c:'#5a7a4a',j:0.09}, wall:{c:'#7b766e',j:0.06}, roof:{c:'#5a3b3b',j:0.06}, water:{c:'#4fae5a',a:0.75,r:0.1}}};
// letters of a drawing in text (voxSprite, V.layers): capitals are darker; '.' and a space = empty
const VOX_KEYS={k:'#24262c',w:'#f4f3ee',a:'#9aa0a8',r:'#d8413c',o:'#ee8a34',y:'#f6cf47',g:'#5fae46',c:'#4fc3d9',b:'#3a6fc4',p:'#8a55c0',m:'#e573a8',n:'#8b5a32',s:'#f0bd92'};

// ---------- options and errors: an unknown name says which ones exist ----------
function voxFail(fn,what,ok){ throw new Error(`${fn}: ${what}${ok?`, use one of: ${ok.join(' ')}`:''}`); }
function voxOpt(fn,o,D){ for(const k in o) if(!(k in D)) voxFail(fn,`no option '${k}'`,Object.keys(D)); return {...D,...o}; }
function voxPal(p){ if(typeof p!=='string') return {...VOX_BASE,...p}; if(!VOX_PALETTES[p]) voxFail('palette',`no palette '${p}'`,Object.keys(VOX_PALETTES)); return {...VOX_BASE,...VOX_PALETTES[p]}; }

// ---------- the grid: chunks of 32 cells a side, one number per cell (its colour) ----------
const VC=32, VP=34, VOX_KEY=(x,y,z)=>((x+512)*1024+(y+512))*1024+(z+512);
class Vox{
    constructor(palette='meadow'){ this.pal=voxPal(palette); this.chunks=new Map(); this.cols=[null]; this.ids=new Map(); this.rev=0; this.size=0.1; }
    // number of a colour in this grid
    id(c){ if(!c) return 0; if(typeof c==='number') return c; const k=typeof c==='string'?c:JSON.stringify(c); let i=this.ids.get(k); if(i) return i;
        i=this.cols.length; this.cols.push({k:typeof c==='string'&&c[0]!=='#'?c:null,m:this.mat(c)}); this.ids.set(k,i); return i; }
    mat(c){ let f=1; if(typeof c==='string'&&c[0]!=='#'){ const [n,g]=c.split(':'); if(!this.pal[n]) voxFail('Vox',`no colour '${n}' in the palette`,Object.keys(this.pal)); c=this.pal[n]; f=g?+g:1; }
        const m=MAT(c); return {c:m.c.map(v=>Math.min(v*f,1)),e:m.e,a:m.a,r:c.r===undefined?0.82:m.r,m:m.m,j:m.j}; }
    // the same model in another palette (a name or {name: colour}): the named colours change, the '#hex' ones stay
    recolor(palette){ this.pal=typeof palette==='string'?voxPal(palette):{...this.pal,...palette}; for(const q of this.cols) if(q&&q.k) q.m=this.mat(q.k); this.rev++; return this; }
    get(x,y,z){ const c=this.chunks.get(VOX_KEY(x>>5,y>>5,z>>5)); return c?c.v[(x&31)|(z&31)<<5|(y&31)<<10]:0; }
    set(x,y,z,c){ x=Math.floor(x); y=Math.floor(y); z=Math.floor(z); if(typeof c==='function') c=c(x,y,z); if(c===undefined) return this; const i=this.id(c), k=VOX_KEY(x>>5,y>>5,z>>5); let q=this.chunks.get(k);
        if(!q){ if(!i) return this; if(Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>16000) voxFail('Vox',`cell ${x} ${y} ${z} is out of the grid (16000 at most)`); this.chunks.set(k,q={x:x>>5,y:y>>5,z:z>>5,v:new Uint16Array(VC*VC*VC)}); }
        q.v[(x&31)|(z&31)<<5|(y&31)<<10]=i; this.rev++; return this; }
    // every filled cell: fn(x, y, z, number)
    each(fn){ for(const q of [...this.chunks.values()]) for(let i=0;i<q.v.length;i++) if(q.v[i]) fn(q.x*VC+(i&31),q.y*VC+(i>>10),q.z*VC+(i>>5&31),q.v[i]); return this; }
    // {min, max (last cell), size, n}
    bounds(){ const a=[1e9,1e9,1e9], b=[-1e9,-1e9,-1e9]; let n=0; this.each((x,y,z)=>{ n++; if(x<a[0]) a[0]=x; if(y<a[1]) a[1]=y; if(z<a[2]) a[2]=z; if(x>b[0]) b[0]=x; if(y>b[1]) b[1]=y; if(z>b[2]) b[2]=z; });
        return n?{min:a,max:b,size:b.map((v,i)=>v-a[i]+1),n}:{min:[0,0,0],max:[0,0,0],size:[0,0,0],n}; }
    // the y of the highest filled cell of a column (-1 = none): V.top(x, z)+1 is where a thing stands
    top(x,z){ let y=-1; for(const q of this.chunks.values()) if(q.x===x>>5&&q.z===z>>5) for(let j=VC-1;j>=0&&q.y*VC+j>y;j--) if(q.v[(x&31)|(z&31)<<5|j<<10]) y=q.y*VC+j; return y; }

    // ----- shapes: corners are cells, both included; colour null = carve -----
    // fn(x, y, z) -> colour (undefined = leave the cell) over a box
    fill(a,b,fn){ const lo=a.map((v,i)=>Math.floor(Math.min(v,b[i]))), hi=a.map((v,i)=>Math.floor(Math.max(v,b[i]))); for(let y=lo[1];y<=hi[1];y++) for(let z=lo[2];z<=hi[2];z++) for(let x=lo[0];x<=hi[0];x++) this.set(x,y,z,fn(x,y,z)); return this; }
    box(a,b,c){ return this.fill(a,b,typeof c==='function'?c:()=>c); }
    ball(p,r,c){ const R=Array.isArray(r)?r:[r,r,r], f=typeof c==='function'?c:()=>c; return this.fill(p.map((v,i)=>v-R[i]-1),p.map((v,i)=>v+R[i]+1),(x,y,z)=>((x-p[0])/(R[0]+0.3))**2+((y-p[1])/(R[1]+0.3))**2+((z-p[2])/(R[2]+0.3))**2<=1?f(x,y,z):undefined); }
    // upright cylinder or cone from the cell p, h cells high, radius r (bottom) to r2 (top)
    cyl(p,r,h,c,r2=r){ const f=typeof c==='function'?c:()=>c, R=Math.max(r,r2)+1; return this.fill([p[0]-R,p[1],p[2]-R],[p[0]+R,p[1]+h-1,p[2]+R],(x,y,z)=>{ const q=r+(r2-r)*(h>1?(y-p[1])/(h-1):0)+0.3; return (x-p[0])**2+(z-p[2])**2<=q*q?f(x,y,z):undefined; }); }
    // a bar between two cells, radius r
    line(a,b,c,r=0){ const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])*1.5)); for(let i=0;i<=n;i++){ const p=a.map((v,k)=>Math.round(v+(b[k]-v)*i/n)); if(r) this.ball(p,r,c); else this.set(p[0],p[1],p[2],c); } return this; }
    // horizontal layers from the bottom, each a text drawing (rows go towards +z), centred on x and z; keys: {letter: colour} over VOX_KEYS
    layers(L,keys={},p=[0,0,0]){ L.forEach((rows,y)=>{ rows=typeof rows==='string'?rows.trim().split(/\s*[\n|]\s*/):rows; rows.forEach((row,z)=>[...row].forEach((ch,x)=>{ const c=voxKey(ch,keys); if(c) this.set(p[0]+x-(row.length>>1),p[1]+y,p[2]+z-(rows.length>>1),c); })); }); return this; }
    // block letters standing on p, centred on x
    text(str,p,c,depth=1){ const T=[...String(str).toUpperCase()]; let x=p[0]-Math.floor((T.length*6-1)/2); for(const ch of T){ const g=FONT[ch]||FONT[' ']; g.forEach((row,j)=>[...row].forEach((q,i)=>{ if(q==='1') this.box([x+i,p[1]+6-j,p[2]],[x+i,p[1]+6-j,p[2]+depth-1],c); })); x+=6; } return this; }
    // new colour of the filled cells: fn(x, y, z, number) -> colour, undefined = the same
    paint(fn){ return this.each((x,y,z,i)=>{ const c=fn(x,y,z,i); if(c!==undefined) this.set(x,y,z,c); }); }
    // the half x >= 0 copied on the other side (or z >= 0 with 'z')
    mirror(axis='x'){ if(axis!=='x'&&axis!=='z') voxFail('mirror',`no axis '${axis}'`,['x','z']); return this.each((x,y,z,i)=>{ if(axis==='x'?x>=0:z>=0) this.set(axis==='x'?-1-x:x,y,axis==='x'?z:-1-z,i); }); }
    // another grid put at p, turned by quarter turns around y; under: only where the cells are empty
    add(V,p=[0,0,0],o={}){ o=voxOpt('add',o,{turn:0,under:false}); const M=V.cols.map(q=>{ if(!q) return 0; const k=(q.k||'')+JSON.stringify(q.m); let i=this.ids.get(k); if(!i){ i=this.cols.length; this.cols.push({k:q.k,m:q.m}); this.ids.set(k,i); } return i; }), t=((o.turn%4)+4)%4;
        V.each((x,y,z,i)=>{ for(let k=0;k<t;k++) [x,z]=[z,-1-x]; x+=p[0]; y+=p[1]; z+=p[2]; if(o.under&&this.get(x,y,z)) return; this.set(x,y,z,M[i]); }); return this; }
    // a thing (a grid, or the name of a ready model) standing at x z: {turn (quarter turns), sink (cells in the ground), ...options of the model}
    put(what,x,z,o={}){ const {turn=0,sink=0,...q}=o, V=what instanceof Vox?what:voxModel(what,{palette:this.pal,...q}); return this.add(V,[x,this.stand(x,z)-sink,z],{turn}); }
    // the y where a thing stands at x z: on the ground of a land (voxLand), else on the highest cell
    stand(x,z){ const g=this.ground&&this.ground.get(x*4096+z); return (g===undefined?this.top(x,z):g)+1; }
    copy(){ const V=new Vox(this.pal); V.cols=this.cols.slice(); V.ids=new Map(this.ids); V.size=this.size; V.ground=this.ground; for(const [k,q] of this.chunks) V.chunks.set(k,{...q,v:q.v.slice()}); return V; }
    // draws the model; size of a cell in m, at / turn (degrees) / center (false: cell 0 0 0 at the point; true: middle of the footprint), ao 0..1, vary 0..2 (variation of the colours),
    //   bevel 0..0.3 (every cube with cut edges, for things seen near: 10 times the triangles), lights: lamps made from the shining cells, name
    draw(S,o={}){ o=voxOpt('draw',o,{size:this.size,at:[0,0,0],turn:0,center:false,ao:0.5,vary:1,bevel:0,lights:1,power:1.4,name:'voxel'}); const root=S.stack.length===1&&!S.grp, go=()=>{ S.push(o.at,[0,o.turn,0],1); let d=[0,0,0]; if(o.center){ const b=this.bounds(); d=[-(b.min[0]+b.max[0]+1)/2,-b.min[1],-(b.min[2]+b.max[2]+1)/2]; } S.pushM(M4.mul(M4.S(o.size,o.size,o.size),M4.T(d[0],d[1],d[2])));
            const n=o.bevel>0?voxBevel(S,this,o):voxFaces(S,this,o); if(o.lights) voxLights(S,this,o); S.pop(); S.pop(); if(n>1.5e6&&typeof lint==='function') lint('voxel-heavy',`${o.name}: ${(n/1e6).toFixed(1)} M triangles`,o.bevel?'bevel:0 or fewer cells':'vary:0, or a bigger cell'); };
        if(root){ S.id(o.name,go); S.use('main'); } else { const b=S.cur; go(); S.cur=b; } return this; }
}
const voxKey=(ch,keys)=>{ if(ch==='.'||ch===' ') return null; if(keys[ch]) return keys[ch]; const l=ch.toLowerCase(), c=VOX_KEYS[l]; if(!c) voxFail('drawing',`no colour for the letter '${ch}' (give it in keys)`,Object.keys(VOX_KEYS)); return ch===l?c:hex(c).map(v=>v*0.68); };

// ---------- meshing ----------
// the cells of a chunk with one more all around (the neighbours)
function voxPad(V,q,P){ P.fill(0); const X=q.x*VC, Y=q.y*VC, Z=q.z*VC; for(let y=0;y<VC;y++) for(let z=0;z<VC;z++) P.set(q.v.subarray(z<<5|y<<10,(z<<5|y<<10)+VC),1+(z+1)*VP+(y+1)*VP*VP);
    for(let y=-1;y<=VC;y++) for(let z=-1;z<=VC;z++){ const edge=y<0||z<0||y===VC||z===VC; for(let x=-1;x<=VC;x+=edge?1:VC+1) P[(x+1)+(z+1)*VP+(y+1)*VP*VP]=V.get(X+x,Y+y,Z+z); } return P; }
const VOX_ST=[1,VP*VP,VP];                       // step of x, y, z in the padded chunk
// how open a corner is (0..3) from the two sides and the diagonal
const voxOpen=(a,b,c)=>a&&b?0:3-a-b-c;
// what a face needs: 1 = seen (empty behind, or glass behind a solid one)
const voxSeen=(a,b,T)=>a&&(!b||(T[b]&&!T[a]));
// merged faces, kept until the grid changes: 7 numbers each: axis*2+side, plane, u, v, width, height, colour, ao and shade in one
function voxMesh2(V,vary){ const key=V.rev+':'+(vary>0); if(V._q&&V._q.key===key) return V._q; const Q=[], P=new Uint16Array(VP*VP*VP), T=V.cols.map(q=>!!q&&q.m.a<1), E=V.cols.map(q=>q&&q.m.e>0?1:0), J=V.cols.map(q=>vary>0&&q&&q.m.j>0), K=new Float64Array(VC*VC), solid=V.cols.map((q,i)=>i&&!T[i]?1:0);
    for(const q of V.chunks.values()){ voxPad(V,q,P); const O=[q.x*VC,q.y*VC,q.z*VC], at=[0,0,0];
        for(let d=0;d<3;d++){ const u=(d+1)%3, v=(d+2)%3, sd=VOX_ST[d], su=VOX_ST[u], sv=VOX_ST[v];
            for(let s=-1;s<=1;s+=2) for(let i=0;i<VC;i++){ let any=false;
                for(let b=0;b<VC;b++) for(let a=0;a<VC;a++){ const p=(i+1)*sd+(a+1)*su+(b+1)*sv, c=P[p], n=p+s*sd; let k=0;
                    if(voxSeen(c,P[n],T)){ any=true; let ao=255; if(!E[c]){ const l=solid[P[n-su]], r=solid[P[n+su]], f=solid[P[n-sv]], g=solid[P[n+sv]]; ao=voxOpen(l,f,solid[P[n-su-sv]])|voxOpen(r,f,solid[P[n+su-sv]])<<2|voxOpen(r,g,solid[P[n+su+sv]])<<4|voxOpen(l,g,solid[P[n-su+sv]])<<6; }
                        at[d]=O[d]+i; at[u]=O[u]+a; at[v]=O[v]+b; k=(c*4+(J[c]?hash3(at[0],at[1],at[2])*3.999|0:0))*256+ao; } K[a+b*VC]=k; }
                if(!any) continue;
                for(let b=0;b<VC;b++) for(let a=0;a<VC;){ const k=K[a+b*VC]; if(!k){ a++; continue; } const ao=k%256, c0=ao&3, c1=ao>>2&3, c2=ao>>4&3, c3=ao>>6; let w=1, h=1;
                    if(c0===c1&&c3===c2) while(a+w<VC&&K[a+w+b*VC]===k) w++;
                    if(c0===c3&&c1===c2) grow: while(b+h<VC){ for(let j=0;j<w;j++) if(K[a+j+(b+h)*VC]!==k) break grow; h++; }
                    for(let y=0;y<h;y++) for(let x=0;x<w;x++) K[a+x+(b+y)*VC]=0;
                    Q.push(d*2+(s>0?1:0),O[d]+i+(s>0?1:0),O[u]+a,O[v]+b,w,h,k); a+=w; } } } }
    return V._q={key,Q,T}; }
// frame of the current transform: origin and the three axes, normals of unit length
function voxFrame(S){ const M=S.M, A=[0,1,2].map(i=>[M[i*4],M[i*4+1],M[i*4+2]]); return {o:[M[12],M[13],M[14]],A,N:A.map(norm)}; }
const voxTone=(o,l)=>1-o.ao*(1-l/3)**1.25;
function voxBatch(S,m){ if(m.a<1) S.use('voxglass','glass'); else S.use('voxel'); return S.cur; }
function voxFaces(S,V,o){ const {Q,T}=voxMesh2(V,o.vary), F=voxFrame(S), e=0.0015, uv=[[0,0],[1,0],[1,1],[0,1]]; let n=0;
    for(let i=0;i<Q.length;i+=7){ const d=Q[i]>>1, s=Q[i]&1, u=(d+1)%3, v=(d+2)%3, k=Q[i+6], ao=k%256, id=Math.floor(k/1024), sh=Math.floor(k/256)&3, m=V.cols[id].m, B=voxBatch(S,m), g=m.j?1+m.j*o.vary*(sh/1.5-1):1, N=s?F.N[d]:mul(F.N[d],-1), id4=[], op=[];
        for(let c=0;c<4;c++){ const U=Q[i+2]-e+uv[c][0]*(Q[i+4]+2*e), W=Q[i+3]-e+uv[c][1]*(Q[i+5]+2*e), l=ao>>c*2&3, t=g*voxTone(o,l), D=Q[i+1]; op.push(l);
            const p=[0,1,2].map(x=>F.o[x]+F.A[d][x]*D+F.A[u][x]*U+F.A[v][x]*W); id4.push(B.vert(p,N,m.c.map(q=>q*t),m.e,m.a,U,W,m.r,T[id]?0.5:m.m,0)); }
        const [a,b,c,f]=s?id4:[id4[0],id4[3],id4[2],id4[1]]; if(op[0]+op[2]>=op[1]+op[3]){ B.tri(a,b,c); B.tri(a,c,f); } else { B.tri(b,c,f); B.tri(b,f,a); } n+=2; }
    return n; }
// each seen cube with cut edges (o.bevel = part of the cell)
function voxBevel(S,V,o){ const F=voxFrame(S), P=new Uint16Array(VP*VP*VP), T=V.cols.map(q=>!!q&&q.m.a<1), solid=V.cols.map((q,i)=>i&&!T[i]?1:0), b=Math.min(o.bevel,0.3)/1; let n=0;
    const W=(x,y,z)=>[0,1,2].map(k=>F.o[k]+F.A[0][k]*x+F.A[1][k]*y+F.A[2][k]*z), NW=(x,y,z)=>norm([0,1,2].map(k=>F.N[0][k]*x+F.N[1][k]*y+F.N[2][k]*z));
    for(const q of V.chunks.values()){ voxPad(V,q,P); for(let y=0;y<VC;y++) for(let z=0;z<VC;z++) for(let x=0;x<VC;x++){ const p=(x+1)+(z+1)*VP+(y+1)*VP*VP, c=P[p]; if(!c) continue; const see=[]; let any=false; for(let d=0;d<3;d++) for(const s of [-1,1]){ const f=voxSeen(c,P[p+s*VOX_ST[d]],T); see.push(f); any=any||f; } if(!any) continue;
            const m=V.cols[c].m, B=voxBatch(S,m), X=[q.x*VC+x,q.y*VC+y,q.z*VC+z], g=m.j?1+m.j*o.vary*((hash3(X[0],X[1],X[2])*3.999|0)/1.5-1):1, L=new Array(8).fill(3);
            if(!m.e) for(let k=0;k<8;k++) for(let d=0;d<3;d++){ const s=[k&1,k>>1&1,k>>2&1].map(v=>v?1:-1); if(!see[d*2+(s[d]>0?1:0)]) continue; const u=(d+1)%3, v=(d+2)%3, r=p+s[d]*VOX_ST[d], su=s[u]*VOX_ST[u], sv=s[v]*VOX_ST[v]; L[k]=Math.min(L[k],voxOpen(solid[P[r+su]],solid[P[r+sv]],solid[P[r+su+sv]])); }
            // corner k of the cube seen from the axis d: on the face of d, set back by the cut on the two others
            const inner=(d,s,a,t)=>see[d*2+s]&&!see[a*2+t]&&solid[P[p+(s?1:-1)*VOX_ST[d]+(t?1:-1)*VOX_ST[a]]], pt=(k,d)=>{ const w=[0,1,2].map(a=>{ const s=k>>a&1; return X[a]+(a===d||d>5&&a!==d-6||d<3&&inner(d,k>>d&1,a,s)?s:s?1-b:b); }); return W(w[0],w[1],w[2]); }, put=(list,N)=>{ const I=list.map(([k,d])=>B.vert(pt(k,d),N,m.c.map(v=>v*g*voxTone(o,L[k])),m.e,m.a,0,0,m.r,T[c]?0.5:m.m,0)), A=list.map(([k,d])=>pt(k,d)), up=dot(cross(sub(A[1],A[0]),sub(A[2],A[0])),N)>0; for(let j=1;j+1<I.length;j++){ if(up) B.tri(I[0],I[j],I[j+1]); else B.tri(I[0],I[j+1],I[j]); n++; } };
            for(let d=0;d<3;d++){ const u=(d+1)%3, v=(d+2)%3; for(const s of [0,1]) if(see[d*2+s]){ const N=[0,0,0]; N[d]=s?1:-1; put([[0,0],[1,0],[1,1],[0,1]].map(([a,e])=>[s<<d|a<<u|e<<v,d]),NW(N[0],N[1],N[2])); }
                for(const s of [0,1]) for(const t of [0,1]) if((see[u*2+s]||see[v*2+t])&&!inner(u,s,v,t)&&!inner(v,t,u,s)){ const N=[0,0,0]; N[u]=s?1:-1; N[v]=t?1:-1; const k=s<<u|t<<v; put([[k,u],[k|1<<d,u],[k|1<<d,v],[k,v]],NW(N[0],N[1],N[2])); } }
            for(let k=0;k<8;k++){ const s=[k&1,k>>1&1,k>>2&1]; if(see[s[0]]||see[2+s[1]]||see[4+s[2]]) put([[k,0],[k,1],[k,2]],NW(s[0]?1:-1,s[1]?1:-1,s[2]?1:-1)); for(let d=0;d<3;d++){ const u=(d+1)%3, v=(d+2)%3; if(see[d*2+s[d]]&&!see[u*2+s[u]]&&!see[v*2+s[v]]){ const N=[0,0,0]; N[d]=s[d]?1:-1; put([[k,u],[k,v],[k,d+6]],NW(N[0],N[1],N[2])); } } } } }
    return n; }
// lamps where the shining cells are: the biggest groups first
function voxLights(S,V,o){ const E=V.cols.map(q=>q&&q.m.e>0.4), G=new Map(); if(!E.some(Boolean)) return; V.each((x,y,z,i)=>{ if(!E[i]) return; const k=VOX_KEY(x>>3,y>>3,z>>3); let g=G.get(k); if(!g) G.set(k,g={n:0,p:[0,0,0],c:V.cols[i].m.c}); g.n++; g.p=add(g.p,[x+0.5,y+0.5,z+0.5]); });
    const r=o.size*S.mscale()/o.size; [...G.values()].sort((a,b)=>b.n-a.n).slice(0,o.lights).forEach(g=>{ if(S.lights.length<15) S.light(mul(g.p,1/g.n),g.c,o.power*Math.min(1,0.45+g.n/16),r*34); }); }

// ---------- ready models: V = the grid, R = its random numbers, o = the options ----------
// one scale for all (the hero is 19 cells tall, 1.9 m at size 0.1), standing on y = 0, centred on 0 0, front towards +z
const voxMix=(a,b,k)=>(x,y,z)=>hash3(x,y,z)<k?a:b;
// ragged ball, lighter on top: leaves, clouds, rocks
const voxPuff=(V,p,r,lo,hi,rag=0.3)=>V.ball(p,Array.isArray(r)?r.map(v=>v+1):r+1,(x,y,z)=>{ const R=Array.isArray(r)?r:[r,r,r], q=[(x-p[0])/R[0],(y-p[1])/R[1],(z-p[2])/R[2]], l=Math.hypot(...q), h=hash3(x,y,z); return l>1+rag*(vnoise(x*0.42,y*0.42,z*0.42)-0.55)+rag*0.35*(h-0.5)?undefined:q[1]+0.35*q[0]+(h-0.5)*0.5>0.38?hi:lo; });
// crystal, spike: a bar that ends in a point, from a towards b
const voxSpike=(V,a,b,r,c)=>{ const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])*1.4); for(let i=0;i<=n;i++){ const t=i/n, q=t<0.62?r:r*(1-t)/0.38, p=a.map((v,k)=>v+(b[k]-v)*t); V.fill(p.map(v=>v-q-1),p.map(v=>v+q+1),(x,y,z)=>Math.abs(x-p[0])+Math.abs(z-p[2])<=q+0.35&&Math.abs(y-p[1])<0.8?(typeof c==='function'?c(x,y,z,t):c):undefined); } };
const VOXELS={
    tree(V,R,o){ const h=o.h||13+(R()*5|0), k=h/14; V.cyl([0,0,0],2,h,voxMix('wood2','wood',0.3),1.2); for(const [x,z] of [[3,0],[-3,1],[0,3],[1,-3]]) V.set(x,0,z,'wood').set(x>0?2:x<0?-2:0,1,z>0?2:z<0?-2:0,'wood'); V.line([0,h-5,0],[5*k,h,2*k],'wood').line([0,h-4,0],[-5*k,h+1,-2*k],'wood');
        voxPuff(V,[0,h+5*k,0],[8*k,6.5*k,8*k],'leaf','leaf2'); for(let i=0;i<4;i++){ const a=i*1.57+R()*0.9; voxPuff(V,[Math.cos(a)*6*k,h+(1+R()*4)*k,Math.sin(a)*6*k],(4+R()*1.6)*k,'leaf','leaf2'); } },
    pine(V,R,o){ const h=o.h||30+(R()*8|0); V.cyl([0,0,0],1,h*0.4|0,voxMix('wood2','wood',0.4)); const n=Math.round(h/7); for(let i=0;i<n;i++){ const y=5+i*(h-9)/n, r=(1-i/n)*h*0.25+2.2; V.fill([-r-1,y,-r-1],[r+1,y+(h-5)/n+3,r+1],(x,j,z)=>{ const t=(j-Math.floor(y))/((h-5)/n+3), q=r*(1-t)+0.4, a=Math.hypot(x,z)+hash3(x,j,z)*0.9-0.3; return a<=q?(a>q-1.1&&t<0.35?'pine:1.3':'pine'):undefined; }); } V.set(0,h+1,0,'pine:1.3'); },
    palm(V,R,o){ const h=o.h||24, b=[5,0,1]; for(let y=0;y<=h;y++){ const t=y/h, x=Math.round(b[0]*t*t), z=Math.round(b[2]*t*t); V.box([x-(t<0.2),y,z],[x+1,y,z+1],y%3?'wood':'wood2'); } const c=[5,h+1,1]; for(let i=0;i<8;i++){ const a=i*0.785+0.3, L=10+(i%2)*2; for(let t=0;t<=1;t+=0.05){ const x=c[0]+Math.cos(a)*L*t, z=c[2]+Math.sin(a)*L*t, y=c[1]+3*Math.sin(t*2.6)-6*t*t; V.box([x,y,z],[x+(t<0.75),y,z+(t<0.75)],i%2?'leaf':'leaf2'); } } V.ball([4,h-1,2],1,'wood2').ball([6,h-1,0],1,'wood2'); },
    bush(V,R){ voxPuff(V,[0,2,0],[5,4,4.5],'leaf','leaf2'); voxPuff(V,[4,2,1],3,'leaf','leaf2'); voxPuff(V,[-4,1.5,-1],3,'leaf','leaf2'); V.each((x,y,z)=>{ if(y<0) V.set(x,y,z,null); else if(y>2&&!V.get(x,y+1,z)&&hash3(x,y,z)<0.13) V.set(x,y+1,z,hash3(z,x,y)<0.5?'flower2':'white'); }); },
    flowers(V,R){ for(let i=0;i<9;i++){ const x=R()*14-7|0, z=R()*14-7|0, h=2+(R()*3|0), c=['flower','flower2','white'][R()*3|0]; V.box([x,0,z],[x,h-1,z],'leaf2').set(x,h+1,z,c).set(x,h,z,'flower:0.8'); for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]) V.set(x+a,h,z+b,c); } },
    rock(V,R,o){ const r=o.r||6; voxPuff(V,[0,r*0.35,0],[r,r*0.75,r*0.85],'stone2','stone',0.5); voxPuff(V,[r*0.8,r*0.1,r*0.4],r*0.5,'stone2','stone',0.5); V.each((x,y,z)=>{ if(y<0) V.set(x,y,z,null); else if(o.moss!==false&&!V.get(x,y+1,z)&&vnoise(x*0.3,3,z*0.3)>0.52) V.set(x,y,z,'grass'); }); },
    crystal(V,R){ for(let i=0;i<7;i++){ const a=i*2.4+R(), l=i?7+R()*8:19, t=i?0.35+R()*0.3:0.06; voxSpike(V,[Math.cos(a)*(i?2.5:0),0,Math.sin(a)*(i?2.5:0)],[Math.cos(a)*(l*t+2),l,Math.sin(a)*(l*t+2)],i?1.4+R()*0.8:2.6,(x,y,z,q)=>q>0.7&&hash3(x,y,z)<0.8?'magic':hash3(x,y,z)<0.25?'gem:1.35':'gem'); } V.each((x,y,z)=>{ if(y<0) V.set(x,y,z,null); }); V.fill([-7,0,-7],[7,1,7],(x,y,z)=>x*x+z*z<(y?18:46)+20*(hash3(x,1,z)-0.5)&&!V.get(x,y,z)?voxMix('stone2','stone',0.4)(x,y,z):undefined); },
    mushroom(V,R,o){ const k=(o.h||16)/16, y=Math.round(9*k); V.cyl([0,0,0],2.6*k,y+1,'white:0.96',1.8*k); V.fill([-9*k,y-1,-9*k],[9*k,y+7*k,9*k],(x,j,z)=>{ const q=Math.hypot(x/(8.4*k),z/(8.4*k),(j-y)/(6.4*k)); if(q>1||(j<y&&Math.hypot(x,z)<6.6*k)) return undefined; if(j===y&&Math.hypot(x,z)<7*k) return 'wall:0.9'; const a=Math.floor((Math.atan2(z,x)+3.2)*(j>y+4*k?1:1.6)); return q>0.75&&(Math.abs(j-y-3*k)<=k&&hash3(a,3,1)>0.25&&Math.abs(((Math.atan2(z,x)+3.2)*(1.6)%1)-0.5)<0.28||j>y+5*k&&Math.hypot(x,z)<2)?'white':'cloth2'; }); },
    cloud(V,R){ for(const [x,y,z,r] of [[0,4,0,7],[8,3,1,5],[-8,3,-1,5.4],[3,6,-2,5],[-3,3,4,5],[14,2,0,3],[-14,2,0,3]]) voxPuff(V,[x+R()*2-1,y,z],[r,r*0.8,r*0.9],'cloud','cloud',0.12); V.each((x,y,z)=>{ if(y<0) V.set(x,y,z,null); }); },
    fence(V,R,o){ const w=o.w||24; for(let x=-w/2;x<=w/2;x+=6) V.box([x,0,0],[x+1,8+((x/6)&1),1],'wood').set(x,9,0,'wood'); V.box([-w/2,3,0],[w/2,4,0],'plank').box([-w/2,6,0],[w/2,7,0],'plank'); },
    barrel(V){ for(let y=0;y<12;y++){ const r=4+1.2*Math.sin((y+0.5)/12*Math.PI), g=y===2||y===9; V.cyl([0,y,0],r,1,(x,j,z)=>g&&Math.hypot(x,z)>r-1?'metal:0.75':(Math.floor((Math.atan2(z,x)+3.2)*3)%2?'plank':'plank:0.85')); } V.cyl([0,11,0],3.2,1,'wood2'); },
    chest(V,R,o){ const lid=(y,z)=>{ for(let j=0;j<4;j++) V.box([-7,y+j,z-(j>2?3:4)],[6,y+j,z+(j>2?2:3)],'plank').box([-6,y+j,z-(j>2?3:4)],[-5,y+j,z+(j>2?2:3)],'metal').box([4,y+j,z-(j>2?3:4)],[5,y+j,z+(j>2?2:3)],'metal'); };
        V.box([-7,0,-4],[6,5,3],(x,y)=>y%3===2?'plank:0.82':'plank').box([-7,0,-4],[6,0,3],'wood2').box([-6,0,-4],[-5,5,3],'metal').box([4,0,-4],[5,5,3],'metal'); if(!o.open){ lid(6,0); V.box([-1,4,4],[0,7,4],'gold').set(-1,5,4,'dark').set(0,5,4,'dark'); return; }
        V.box([-6,3,-3],[5,5,2],null).fill([-6,2,-3],[5,7,2],(x,y,z)=>y<4+2.6*(1-Math.hypot((x+0.5)/8,(z+0.5)/5))+hash3(x,2,z)?hash3(x,y,z)<0.05?'gem':voxMix('gold','gold:1.2',0.6)(x,y,z):undefined).box([-7,6,-6],[6,13,-5],(x,y)=>y%3?'plank':'plank:0.82').box([-7,6,-4],[6,13,-4],'wood2').box([-7,13,-4],[6,13,-3],'plank').box([-6,6,-6],[-5,13,-5],'metal').box([4,6,-6],[5,13,-5],'metal').box([-1,3,4],[0,5,4],'gold'); },
    lamp(V,R,o){ const h=o.h||24; V.box([-2,0,-2],[1,1,1],'stone2').box([-1,2,-1],[0,h,0],'dark').box([-3,h+1,-3],[2,h+1,2],'dark').box([-2,h+2,-2],[1,h+6,1],'light').box([-3,h+7,-3],[2,h+7,2],'dark').box([-2,h+8,-2],[1,h+8,1],'dark').box([-1,h+9,-1],[0,h+9,0],'gold'); for(const x of [-3,2]) for(const z of [-3,2]) V.box([x,h+2,z],[x,h+6,z],'dark'); V.box([-2,h-3,-2],[1,h-3,1],'dark'); },
    sword(V){ V.box([-1,0,-1],[0,1,0],'gold').box([-1,2,-1],[0,6,0],(x,y)=>y%2?'wood2':'wood').box([-4,7,-1],[3,8,0],'gold').box([-1,7,-1],[0,8,0],'gem').box([-2,9,-1],[1,24,0],(x)=>x===-2||x===1?'metal:1.25':'metal:0.8').box([-1,25,-1],[0,26,0],'metal:1.25'); },
    well(V){ V.cyl([0,0,0],6,6,voxMix('stone2','stone',0.35)).cyl([0,1,0],4.4,5,null).cyl([0,1,0],4.4,3,'water').box([-7,0,0],[-6,17,1],'wood').box([6,0,0],[7,17,1],'wood').box([-6,14,0],[6,14,1],'wood2').box([0,8,0],[0,14,0],'white:0.8').cyl([0,6,0],1.6,3,'plank'); for(let i=0;i<6;i++) V.box([-9,16+i,-6+i],[9,17+i,-6+i],i%2?'roof':'roof:0.86').box([-9,16+i,7-i],[9,17+i,7-i],i%2?'roof':'roof:0.86'); },
    house(V,R,o){ const w=(o.w||28)>>1, d=(o.d||22)>>1, h=(o.floors||1)*13+2, beam=(x,z)=>(x===-w||x===w-1)&&(z===-d||z===d-1); V.box([-w-1,0,-d-1],[w,1,d],voxMix('stone2','stone',0.35)).box([-w,2,-d],[w-1,h,d-1],(x,y,z)=>beam(x,z)||y===h||(y-2)%13===12?'wood2':'wall');
        const win=(x,y,z,ax)=>{ const at=(i,j,k,c)=>ax?V.set(z+k*ax,y+j,x+i,c):V.set(x+i,y+j,z+k,c); for(let i=-3;i<=2;i++) for(let j=-1;j<=5;j++) at(i,j,0,i===-3||i===2||j<0||j>4?'wood2':(j===2?'wood2':'light')); for(let i=-3;i<=2;i++){ at(i,-1,1,'wood'); at(i,0,1,hash3(i,y,x)<0.6?'leaf2':'flower2'); } };
        for(let f=0;f*13+2<h;f++) for(const s of [-1,1]){ if(f) win(0,f*13+6,d-1,0); win(s*(w*0.6|0),f*13+6,d-1,0); win(0,f*13+6,s>0?w-1:-w,s); win(s*(w*0.5|0),f*13+6,-d,0); }
        V.box([-4,2,d-1],[3,11,d-1],'wood2').box([-3,2,d-1],[2,10,d-1],(x)=>x%2?'plank':'plank:0.86').set(1,6,d,'gold').box([-4,0,d],[3,0,d+3],'stone').box([-4,1,d],[3,1,d+1],'stone').box([-5,12,d],[4,12,d+2],'roof').box([-5,13,d],[4,13,d+1],'roof:0.86');
        for(let i=0;i<=d+2;i++){ const y=h+i-1, z=d+2-i, c=(x)=>(x+i*2)%5===0?'roof:0.8':i%2?'roof':'roof:0.9'; if(z<d) V.box([-w,y,-z],[w-1,y,z-1],(x)=>x===-w||x===w-1?'wall':'wood2'); V.box([-w-2,y,z-1],[w+1,y+1,z],c).box([-w-2,y,-z-1],[w+1,y+1,-z],c); for(const x of [-w-2,w+1]) V.box([x,y,z-1],[x,y+1,z],'wood').box([x,y,-z-1],[x,y+1,-z],'wood'); }
        const x=w*0.5|0, t=h+d+5; V.box([x,h,-6],[x+4,t,-2],voxMix('stone2','stone',0.35)).box([x-1,t+1,-7],[x+5,t+1,-1],'stone2').box([x+1,t+1,-5],[x+3,t+1,-3],'dark'); for(const s of [w-1,-w]) V.box([s,h+4,-2],[s,h+6,1],'light').box([s,h+3,-2],[s,h+3,1],'wood2'); },
    tower(V,R,o){ const h=o.h||44, st=voxMix('stone2','stone',0.28); V.cyl([0,0,0],10,3,'stone2').cyl([0,3,0],8.6,h-3,st).cyl([0,h-3,0],9.6,1,'stone2').cyl([0,h-2,0],10.6,4,st); for(let y=8;y<h-6;y+=12) V.cyl([0,y,0],8.9,1,'stone2');
        for(const [a,y] of [[0,14],[1,20],[2,26],[3,17],[0,32],[2,12]]) for(let i=-1;i<=1;i++) for(let j=0;j<6;j++){ const c=i||!j||j===5?'wood2':'light', q=a%2?[i,8]:[i,8], s=a<2?1:-1; if(a%2) V.set(q[1]*s,y+j,q[0],c); else V.set(q[0],y+j,q[1]*s,c); }
        V.box([-3,0,8],[3,11,10],'stone2').box([-2,0,9],[2,9,11],null).box([-2,0,9],[2,9,9],(x)=>x%2?'plank':'plank:0.84').set(1,5,10,'gold'); if(o.roof===false) V.cyl([0,h+2,0],10.6,3,(x,y,z)=>Math.hypot(x,z)>8.6&&(y===h+2||Math.floor((Math.atan2(z,x)+3.2)*2.55)%2)?st(x,y,z):undefined); else for(let y=0;y<20;y++) V.cyl([0,h+2+y,0],Math.max(12*(1-y/20)**1.15,0.2),1,y%3?'roof':'roof:0.84');
        const t=h+(o.roof===false?0:20); V.box([0,t,0],[0,t+10,0],'gold').fill([1,t+5,0],[9,t+9,0],(x,y)=>Math.abs(y-t-7)<=2-(x>6?x-7:0)+0.2?'cloth2':undefined); },
    // humans and creatures: colours by the options colors {skin, hair, cloth, cloth2}, hold: sword lamp none
    hero(V,R,o){ V.box([1,0,-2],[2,1,1],'wood2').box([1,0,2],[2,0,2],'wood2').box([1,2,-1],[2,4,0],'wood').box([0,5,-2],[3,10,1],'cloth').box([0,5,-2],[3,5,1],'wood2').box([0,4,-2],[3,4,1],'cloth:0.8').box([4,7,-1],[5,10,0],'cloth:0.85').box([4,5,-1],[5,6,0],'skin').box([0,10,-2],[1,10,1],'skin:0.9')
        .box([0,11,-3],[4,17,3],'skin').box([0,16,-4],[4,19,3],'hair').box([0,12,-4],[4,16,-3],'hair').box([5,14,-3],[5,18,1],'hair').box([4,13,-3],[4,18,0],'hair').box([0,18,3],[2,18,3],'hair').box([2,16,3],[4,16,4],'hair').box([4,17,4],[0,18,4],'hair:1.12').box([0,20,-3],[2,20,1],'hair:1.12').box([2,13,3],[2,14,3],'dark').set(3,12,3,'skin:0.88').box([0,2,-3],[3,10,-3],'cloth2').box([0,1,-4],[4,3,-4],'cloth2:0.85').box([0,10,-3],[4,10,-2],'cloth2:1.1').mirror(); V.box([-1,5,2],[0,5,2],'gold').box([-1,12,3],[0,12,3],'skin:0.72');
        const s=o.hold===undefined?'sword':o.hold; if(s==='sword') V.box([-6,5,1],[-5,6,1],'skin').box([-6,3,2],[-5,6,2],'wood2').box([-8,7,2],[-3,7,2],'gold').fill([-6,8,2],[-5,20,7],(x,y,z)=>z===2+((y-8)>>2)||z===2+((y-7)>>2)?(y===20&&x===-5?undefined:x===-6?'metal:1.25':'metal:0.9'):undefined); else if(s==='lamp') V.box([4,7,1],[5,8,4],'cloth:0.85').box([4,7,5],[5,8,5],'skin').box([4,5,5],[5,6,5],'dark').box([4,2,4],[6,4,6],'light').box([4,1,4],[6,1,6],'dark').box([4,5,4],[6,5,6],'dark'); else if(s!=='none') voxFail('hero',`hold '${s}' unknown`,['sword','lamp','none']); },
    slime(V,R,o){ const r=o.r||8; V.fill([-r-1,0,-r-1],[r,r*1.5,r],(x,y,z)=>{ const q=Math.hypot((x+0.5)/r,(y-r*0.42)/(r*0.92),(z+0.5)/r), w=y===0?0.93:1; return q<=w?(y>r*0.95&&hash3(x,y,z)<0.5||y>r*1.15?'slime:1.25':y<2?'slime:0.8':'slime'):undefined; }); const face=(x,y,c)=>{ for(let z=r;z>0;z--) if(V.get(x,y,z)){ V.set(x,y,z,c); return; } }, e=Math.round(r*0.45), y=Math.round(r*0.55); for(const s of [-1,1]) for(let i=0;i<2;i++) for(let j=0;j<3;j++) face(s>0?e-1+i:-e-1+i,y+j,j===2&&i===0?'white':'dark'); for(let x=-2;x<=1;x++) face(x,y-1,'dark'); face(-1,y-2,'cloth2'); face(0,y-2,'cloth2'); }
};
const VOX_OPT={tree:'h',pine:'h',palm:'h',rock:'r moss',mushroom:'h',fence:'w',chest:'open',lamp:'h',house:'w d floors',tower:'h roof',hero:'hold',slime:'r'};
// a ready model: voxModel('house', {seed, palette: 'autumn', colors: {roof: '#345'}, ...its own options (VOX_OPT)})
function voxModel(name,o={}){ if(!VOXELS[name]) voxFail('voxModel',`no model '${name}'`,Object.keys(VOXELS)); const own=(VOX_OPT[name]||'').split(' ').filter(Boolean); voxOpt(`voxModel ${name}`,o,Object.fromEntries(['seed','palette','colors',...own].map(k=>[k,undefined])));
    const V=new Vox(o.palette===undefined?'meadow':o.palette); if(o.colors){ for(const k in o.colors) if(!(k in V.pal)) voxFail('colors',`no colour '${k}'`,Object.keys(V.pal)); Object.assign(V.pal,o.colors); } VOXELS[name](V,mulberry32((o.seed===undefined?1:o.seed)*7919+name.length),o); return V; }

// ---------- pixel art -> voxels ----------
// src: a text drawing (rows from the top, letters of VOX_KEYS or of keys) or a canvas / image; w = cells wide (canvas), depth in cells, puff 0..1 = thicker in the middle (a figure in the round, not a plate),
//   back = colour of the back, colors = steps per channel kept from an image. Standing on y = 0, centred on x and z
function voxSprite(src,o={}){ o=voxOpt('voxSprite',o,{w:0,depth:2,puff:0,keys:{},back:null,colors:12,palette:'meadow'}); const V=new Vox(o.palette); let W, H, C;
    if(typeof src==='string'||Array.isArray(src)){ const L=typeof src==='string'?src.replace(/^\s*\n|\n\s*$/g,'').split(/[\n|]/):src, ind=typeof src==='string'?Math.min(...L.filter(l=>l.trim()).map(l=>l.search(/\S/))):0; const G=L.map(l=>[...l.slice(ind).trimEnd()].map(ch=>voxKey(ch,o.keys))); H=G.length; W=Math.max(...G.map(r=>r.length)); C=(x,y)=>G[y][x]||null; }
    else { if(!src||!src.width) voxFail('voxSprite','the source is a text drawing, a canvas or a loaded image'); W=o.w||Math.min(src.width,32); H=Math.max(1,Math.round(W*src.height/src.width)); let c=src; while(c.width>W*2){ const h=document.createElement('canvas'); h.width=Math.max(W,c.width>>1); h.height=Math.max(H,c.height>>1); h.getContext('2d').drawImage(c,0,0,h.width,h.height); c=h; } const q=document.createElement('canvas'); q.width=W; q.height=H; const g=q.getContext('2d'); g.imageSmoothingEnabled=src.width>W; g.drawImage(c,0,0,W,H); const D=g.getImageData(0,0,W,H).data, n=o.colors-1; C=(x,y)=>{ const i=(y*W+x)*4; return D[i+3]>127?[0,1,2].map(k=>Math.round(D[i+k]/255*n)/n):null; }; }
    const on=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&!!C(x,y), far=Math.max(W,H); for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const c=C(x,y); if(!c) continue; let e=o.depth;
        if(o.puff){ let m=far; for(let j=-8;j<=8;j++) for(let i=-8;i<=8;i++) if(!on(x+i,y+j)) m=Math.min(m,Math.hypot(i,j)); m=Math.min(m,9); e=Math.max(o.depth,Math.round(o.depth+o.puff*2*Math.sqrt(m*(18-m))-o.puff*2)); }
        const z=-Math.ceil(e/2); V.box([x-(W>>1),H-1-y,z],[x-(W>>1),H-1-y,z+e-1],c); if(o.back) V.set(x-(W>>1),H-1-y,z,o.back); } return V; }

// ---------- any mesh -> voxels ----------
// what: a function S => {...} that draws the thing, or a Builder. res = cells along the longest side (or cell = size of a cell in m), colors = number of colours kept. V.draw(S) puts it back in place, same size
function voxMesh(what,o={}){ o=voxOpt('voxMesh',o,{res:36,cell:0,colors:14,palette:'meadow',fill:true}); let S=what; if(typeof what==='function'){ S=new Builder(); S.use('main'); what(S); } else if(!S||!S.batches) voxFail('voxMesh','give a function S => {...} or a Builder');
    const Ts=[], lo=[1e9,1e9,1e9], hi=[-1e9,-1e9,-1e9]; for(const n of S.order){ const B=S.batches[n]; if(B.mode!=='opaque'||B.opts.earth) continue; for(let t=0;t<B.ni;t+=3) for(let k=0;k<3;k++){ const p=B.i[t+k]*VF; for(let a=0;a<3;a++){ lo[a]=Math.min(lo[a],B.v[p+a]); hi[a]=Math.max(hi[a],B.v[p+a]); } } if(B.ni) Ts.push(B); }
    if(!Ts.length) voxFail('voxMesh','the mesh has no opaque triangle'); const cs=o.cell||Math.max(...hi.map((v,a)=>v-lo[a]))/o.res, bins=new Map();
    // points of a triangle, a little inside the surface: fn(cell x, y, z, colour, share of the area)
    const scan=fn=>{ const c=[0,0,0,0,0,0]; for(const B of Ts) for(let t=0;t<B.ni;t+=3){ const v=B.v, i=B.i[t]*VF, j=B.i[t+1]*VF, k=B.i[t+2]*VF, a=[v[i],v[i+1],v[i+2]], b=[v[j],v[j+1],v[j+2]], d=[v[k],v[k+1],v[k+2]], ab=sub(b,a), ad=sub(d,a), x=cross(ab,ad), ar=len(x)/2; if(ar<1e-12) continue; const N=norm(x), sg=N[0]*v[i+3]+N[1]*v[i+4]+N[2]*v[i+5]<0?1:-1, L=Math.max(len(ab),len(ad),len(sub(d,b))), n=Math.min(400,Math.ceil(L/cs*1.7)+1), w=ar/((n+1)*(n+2)/2);
        for(let p=0;p<=n;p++) for(let q=0;q<=n-p;q++){ const s=p/n*0.98+0.0067, r=q/n*0.98+0.0067, u=1-s-r; for(let e=0;e<6;e++){ const f=[6,7,8,9,12,13][e]; c[e]=v[i+f]*u+v[j+f]*s+v[k+f]*r; } fn(Math.floor((a[0]+ab[0]*s+ad[0]*r+N[0]*sg*cs*0.3)/cs),Math.floor((a[1]+ab[1]*s+ad[1]*r+N[1]*sg*cs*0.3)/cs),Math.floor((a[2]+ab[2]*s+ad[2]*r+N[2]*sg*cs*0.3)/cs),c,w); } } };
    const bin=c=>((c[0]*23.99|0)*24+(c[1]*23.99|0))*24*24+(c[2]*23.99|0)*24+Math.min(c[3]*7.99|0,7); scan((x,y,z,c,w)=>{ const k=bin(c); let b=bins.get(k); if(!b) bins.set(k,b={w:0,s:[0,0,0,0,0,0],g:0}); b.w+=w; for(let e=0;e<6;e++) b.s[e]+=c[e]*w; });
    // colours: start from the most common, then the ones far from all the others, then means
    const H=[...bins.values()].sort((a,b)=>b.w-a.w), tot=H.reduce((s,b)=>s+b.w,0); for(const b of H) b.c=b.s.map(v=>v/b.w); const D=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2*1.6+(a[2]-b[2])**2*0.8+(a[3]-b[3])**2, C=[H[0].c.slice()];
    while(C.length<Math.min(o.colors,H.length)){ let best=0, m=null; for(const b of H){ const d=Math.min(...C.map(c=>D(b.c,c)))*Math.sqrt(b.w/tot+1e-4); if(d>best){ best=d; m=b; } } if(!m||best<1e-6) break; C.push(m.c.slice()); }
    const near=()=>{ for(const b of H){ let d=1e9; C.forEach((c,i)=>{ const e=D(b.c,c); if(e<d){ d=e; b.g=i; } }); } }; for(let it=0;it<8;it++){ near(); C.forEach((c,i)=>{ let w=0; const s=[0,0,0,0,0,0]; for(const b of H) if(b.g===i){ w+=b.w; for(let e=0;e<6;e++) s[e]+=b.s[e]; } if(w) C[i]=s.map(v=>v/w); }); } near();
    const V=new Vox(o.palette), M=C.map(c=>V.id({c:c.slice(0,3),e:c[3]>0.08?c[3]:0,r:c[4],m:c[5]})), votes=new Map(); V.size=cs; scan((x,y,z,c,w)=>{ const k=VOX_KEY(x,y,z); let q=votes.get(k); if(!q) votes.set(k,q={x,y,z,n:new Float32Array(C.length)}); q.n[bins.get(bin(c)).g]+=w*(1+4*c[3]); });
    for(const q of votes.values()){ let m=0; q.n.forEach((v,i)=>{ if(v>q.n[m]) m=i; }); V.set(q.x,q.y,q.z,M[m]); } if(o.fill) voxFill(V); return V; }
// closes the inside of a shell (what cannot be reached from outside), so that no inner face is drawn
function voxFill(V){ const b=V.bounds(); if(!b.n) return V; const s=b.size.map(v=>v+2), o=b.min.map(v=>v-1), F=new Uint8Array(s[0]*s[1]*s[2]), I=(x,y,z)=>x+s[0]*(z+s[2]*y); if(F.length>3e7) return V; V.each((x,y,z)=>{ F[I(x-o[0],y-o[1],z-o[2])]=1; }); const st=[0]; F[0]=2; const X=s[0], XZ=s[0]*s[2];
    while(st.length){ const i=st.pop(), x=i%X, z=((i/X)|0)%s[2], y=(i/XZ)|0; if(x&&!F[i-1]){ F[i-1]=2; st.push(i-1); } if(x<X-1&&!F[i+1]){ F[i+1]=2; st.push(i+1); } if(z&&!F[i-X]){ F[i-X]=2; st.push(i-X); } if(z<s[2]-1&&!F[i+X]){ F[i+X]=2; st.push(i+X); } if(y&&!F[i-XZ]){ F[i-XZ]=2; st.push(i-XZ); } if(y<s[1]-1&&!F[i+XZ]){ F[i+XZ]=2; st.push(i+XZ); } }
    for(let i=0;i<F.length;i++) if(!F[i]) V.set(i%X+o[0],((i/XZ)|0)+o[1],((i/X)|0)%s[2]+o[2],'stone2'); return V; }

// ---------- land and camera ----------
const VOX_LANDS=['island','coast','hills','mountain','flat'];
// a piece of land, cut like a model on a table (island: floating in the air). w d = cells, h = relief in cells, water = level of the water (cells above 0, false = none), path [[x, z], ...] of dirt, flat [[x, z, r], ...] places levelled for buildings,
//   things [['house', x, z, {turn, ...}], ...] stand on it (the ground is levelled under the big ones), trees / pines / rocks / flowers = how many, never on a path or on / in front of a thing; the trees leave the front (+z) open. V.put('chest', x, z) adds one later
function voxLand(o={}){ o=voxOpt('voxLand',o,{w:72,d:72,h:12,shape:'hills',seed:1,palette:'meadow',water:undefined,path:null,flat:[],trees:0,pines:0,rocks:0,flowers:0,things:[],base:7}); if(!VOX_LANDS.includes(o.shape)) voxFail('voxLand',`no shape '${o.shape}'`,VOX_LANDS);
    const V=new Vox(o.palette), R=mulberry32(o.seed*977+5), sx=o.seed*17.3, W=o.w>>1, D=o.d>>1, isl=o.shape==='island', wl=o.water===undefined?(o.shape==='coast'?3:false):o.water;
    V.ground=new Map(); const n2=(x,z,f,k=4)=>fbm(x*f+sx,sx*0.7,z*f-sx,k), rr=(x,z)=>Math.hypot(x/W,z/D)*(0.86+0.34*n2(x,z,0.06,3));
    const raw=(x,z)=>{ const n=n2(x,z,0.045); if(o.shape==='flat') return 1+n*o.h*0.15; if(o.shape==='mountain'){ const q=Math.max(0,1-Math.hypot(x/W,z/D)*0.95); return n*o.h*0.35+q*o.h*(0.35+0.9*(1-Math.abs(n2(x+40,z,0.05,5)*2-1)))*1.1; } if(o.shape==='coast') return (n-0.5)*o.h*0.9+(0.62-(x/W*0.5+z/D*0.75))*o.h*0.62; if(isl) return n*o.h*(1.15-0.8*Math.min(rr(x,z),1)**2); return n*n*o.h*1.7; };
    const pd=(x,z)=>{ let m=1e9; const P=o.path||[]; for(let i=0;i+1<P.length;i++){ const [a,b]=P[i], [c,e]=P[i+1], t=Math.min(1,Math.max(0,((x-a)*(c-a)+(z-b)*(e-b))/((c-a)**2+(e-b)**2||1))); m=Math.min(m,Math.hypot(x-a-(c-a)*t,z-b-(e-b)*t)); } return m; };
    const TH=o.things.map(([n,x,z,q={}])=>{ const {turn=0,sink=0,...m}=q, M=n instanceof Vox?n:voxModel(n,{palette:V.pal,...m}), s=M.bounds().size; return {M,x,z,turn,sink,r:Math.max(s[0],s[2])/2}; }), keep=[...o.flat]; for(const t of TH) keep.push([t.x,t.z,t.r+3],...(t.r>8?[[t.x,t.z+t.r*1.3,t.r+3]]:[]));
    const F=[...o.flat,...TH.filter(t=>t.r>8).map(t=>[t.x,t.z,t.r+1])].map(([x,z,r])=>[x,z,r,Math.max(raw(x,z),wl===false?0:wl+1)]), hgt=(x,z)=>{ let y=raw(x,z); for(const [a,b,r,q] of F){ const t=Math.min(1,Math.max(0,(Math.hypot(x-a,z-b)-r)/7)); y=q+(y-q)*t*t*(3-2*t); } return Math.floor(y); };
    const free=[]; for(let z=-D;z<D;z++) for(let x=-W;x<W;x++){ const e=isl?rr(x,z):0; if(e>1) continue; const y=hgt(x,z), sl=Math.max(Math.abs(hgt(x+1,z)-hgt(x-1,z)),Math.abs(hgt(x,z+1)-hgt(x,z-1))), p=o.path?pd(x,z)+hash3(x,5,z)*1.2:9, wet=wl!==false&&y<=wl, low=isl?-Math.floor(Math.pow(Math.max(1-e,0),0.75)*o.w*0.42*(0.55+0.9*n2(x+90,z,0.13,3))+1.5):-o.base, snow=o.shape==='mountain'&&y>o.h*(0.72+0.2*n2(x,z,0.2,2));
        V.ground.set(x*4096+z,y); const top=p<3?(hash3(x,8,z)<0.25?'stone':'dirt'):wet||(wl!==false&&y<=wl+1&&n2(x,z,0.1,2)>0.35)?'sand':snow?'snow':sl>=3||(o.shape==='mountain'&&y>o.h*0.5+3*hash3(x,4,z))?'stone':n2(x+7,z,0.12,2)>0.56?'grass2':'grass';
        for(let j=low;j<=y;j++) V.set(x,j,z,j===y?top:top==='stone'||top==='snow'&&j<y-1?(hash3(x>>1,j>>1,z>>1)<0.3?'stone2':'stone'):j>y-3-(hash3(x,1,z)*2|0)?(top==='sand'?'sand':'dirt'):hash3(x>>1,j,z>>1)<0.35?'stone2':'stone'); if(wet) for(let j=y+1;j<=wl;j++) V.set(x,j,z,'water');
        else if(p>4.5&&sl<3&&!snow&&(!isl||e<0.86)&&Math.abs(x)<W-5&&Math.abs(z)<D-5&&!keep.some(([a,b,r])=>Math.hypot(x-a,z-b)<r+1)) free.push([x,z,y,top]); }
    for(const t of TH) V.put(t.M,t.x,t.z,{turn:t.turn,sink:t.sink});
    const used=[], spot=(gap,tall)=>{ for(let k=0;k<60;k++){ const q=free[R()*free.length|0]; if(q&&!(tall&&k<50&&q[1]>o.d*0.02&&Math.abs(q[0])<o.w*0.36)&&!used.some(u=>Math.hypot(u[0]-q[0],u[1]-q[1])<gap+u[2])){ used.push([q[0],q[1],gap]); return q; } } return null; }, many=(n,gap,f,tall)=>{ for(let i=0;i<n;i++){ const q=spot(gap,tall); if(q) f(q,i); } };
    many(o.trees,6,(q,i)=>V.put('tree',q[0],q[1],{seed:o.seed*31+i,turn:i%4}),1); many(o.pines,5,(q,i)=>V.put('pine',q[0],q[1],{seed:o.seed*37+i,h:20+(R()*16|0)}),1); many(o.rocks,4,(q,i)=>V.put('rock',q[0],q[1],{seed:o.seed*41+i,r:2+R()*3,turn:i%4,sink:1}));
    many(o.flowers,0.7,q=>{ const c=['flower','flower2','white','leaf2'][R()*4|0], y=V.top(q[0],q[1])+1; if(y===q[2]+1) V.set(q[0],y,q[1],'leaf2').set(q[0],y+1,q[1],c); }); return V; }
// a camera and a light for what is in S: P of the scene. yaw 0 = from the front (+z), pitch = from above, fov (small = like a model), zoom, light = a preset of the engine, tilt = blur of a miniature 0..1, ortho = isometric,
//   sun = its direction seen from the camera in degrees (-55: from the left), bg = '#hex' behind instead of the sky
function voxView(S,o={}){ o=voxOpt('voxView',o,{yaw:35,pitch:28,fov:22,zoom:1,light:'morning',time:null,tilt:0,ortho:false,aspect:16/9,aim:null,sun:-55,bg:null}); const T=Math.PI/180, d=[Math.sin(o.yaw*T)*Math.cos(o.pitch*T),Math.sin(o.pitch*T),Math.cos(o.yaw*T)*Math.cos(o.pitch*T)], rx=norm(cross([0,1,0],d)), up=cross(d,rx), Q=[]; let n=0; for(const b of S.order) n+=S.batches[b].nv; const st=Math.max(1,n/6000|0);
    for(const b of S.order){ const B=S.batches[b]; for(let i=0;i<B.nv;i+=st) Q.push([B.v[i*VF],B.v[i*VF+1],B.v[i*VF+2]]); } if(!Q.length) voxFail('voxView','S is empty: draw the models first'); const lo=[0,1,2].map(k=>Q.reduce((m,p)=>Math.min(m,p[k]),1e9)), hi=[0,1,2].map(k=>Q.reduce((m,p)=>Math.max(m,p[k]),-1e9));
    let c=mul(add(lo,hi),0.5), dist=1; const r=len(sub(hi,lo))/2, ty=Math.tan(o.fov*T/2)*0.9, tx=ty*o.aspect; for(let it=0;it<6;it++){ let L=-1e9, Rr=-1e9, U=-1e9, Dn=-1e9; for(const p of Q){ const q=sub(p,c), x=dot(q,rx), y=dot(q,up), z=dot(q,d); if(o.ortho){ L=Math.max(L,-x/o.aspect); Rr=Math.max(Rr,x/o.aspect); U=Math.max(U,y); Dn=Math.max(Dn,-y); } else { L=Math.max(L,-x/tx+z); Rr=Math.max(Rr,x/tx+z); U=Math.max(U,y/ty+z); Dn=Math.max(Dn,-y/ty+z); } }
        dist=Math.max((L+Rr)/2,(U+Dn)/2); if(!o.aim) c=add(c,add(mul(rx,(Rr-L)/2*(o.ortho?o.aspect:tx)),mul(up,(U-Dn)/2*(o.ortho?1:ty)))); } if(o.aim) c=o.aim;
    const far=o.ortho?r*3:dist/o.zoom, P={cam:{pos:add(c,mul(d,far)),target:c,...(o.ortho?{ortho:dist*1.08/o.zoom}:{fov:o.fov})},style:'real',preset:o.light,ao:{hq:1,k:1},shadow:{c,r:r*1.05},grade:{sat:1.04,con:1.05}}; const pre=LIGHT_PRESETS[o.light]; if(!pre) voxFail('voxView',`no light '${o.light}'`,Object.keys(LIGHT_PRESETS)); const time=o.time||pre.time, sy=norm((time?daylight(time,pre):pre).sun||[-0.4,0.7,0.5])[1], e=Math.max(sy,0.42), h=Math.sqrt(1-e*e), a=(o.yaw+o.sun)*T; P.sun=[Math.sin(a)*h,e,Math.cos(a)*h]; if(o.bg) P.bg={mode:'solid',color:hex(o.bg)}; if(o.time) P.time=o.time; if(o.tilt) P.post=[{fx:'tiltShift',y:0.5,w:0.2-0.1*o.tilt,blur:12*o.tilt,sat:1.1}]; return P; }
