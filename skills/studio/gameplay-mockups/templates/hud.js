'use strict';
// =====================================================================
//  HUD kit (HTML over the render). Themes: flat | scifi | cartoon | fantasy | pixel
//  Each scene returns an HTML string; positions in px on 1920×1080.
// =====================================================================
const HUD_THEMES={
  flat:   {bg:'rgba(14,16,20,.62)', fg:'#f2f4f6', mute:'#9aa3ad', acc:'#f2f4f6', warn:'#ffb35a', ok:'#7fe3a2', rad:'8px', bd:'none', font:"Inter,'Segoe UI','DejaVu Sans',sans-serif", disp:"'Archivo Black','Arial Black',Impact,sans-serif", up:'uppercase'},
  scifi:  {bg:'rgba(6,18,28,.55)', fg:'#d9f6ff', mute:'#6fb6c9', acc:'#5fe1ff', warn:'#ff8a5a', ok:'#7fffb0', rad:'2px', bd:'1px solid rgba(95,225,255,.55)', font:"Inter,'Segoe UI','DejaVu Sans',sans-serif", disp:"'Archivo Black','Arial Black',sans-serif", up:'uppercase'},
  cartoon:{bg:'rgba(255,255,255,.92)', fg:'#23262b', mute:'#6b7280', acc:'#ff7a2f', warn:'#e5484d', ok:'#2fa84f', rad:'16px', bd:'4px solid #23262b', font:"'Archivo Black','Arial Black',Inter,sans-serif", disp:"'Archivo Black','Arial Black',Impact,sans-serif", up:'none'},
  fantasy:{bg:'linear-gradient(#e9d8b4,#d6bf8f)', fg:'#3b2a17', mute:'#7a6141', acc:'#8a2f1f', warn:'#a3321f', ok:'#3f6b2a', rad:'6px', bd:'3px solid #6b4a2a', font:"Georgia,'DejaVu Serif',serif", disp:"Georgia,'DejaVu Serif',serif", up:'none'},
  pixel:  {bg:'rgba(20,16,30,.85)', fg:'#f4f0e8', mute:'#a99fc0', acc:'#ffd23f', warn:'#ff5a5a', ok:'#5aff8a', rad:'0', bd:'4px solid #f4f0e8', font:"'DejaVu Sans Mono','Anonymous Pro',Consolas,monospace", disp:"'DejaVu Sans Mono',Consolas,monospace", up:'uppercase'},
};
let HT=HUD_THEMES.flat;
function hudTheme(name,over={}){ HT=Object.assign({},HUD_THEMES[name]||HUD_THEMES.flat,over); return `<style>
#hud{font-family:${HT.font};color:${HT.fg}}
.p{position:absolute;background:${HT.bg};border-radius:${HT.rad};border:${HT.bd};padding:12px 16px;box-shadow:0 2px 10px rgba(0,0,0,.25)}
.lab{font-size:12px;letter-spacing:.14em;text-transform:${HT.up};color:${HT.mute};font-weight:700}
.val{font-size:26px;font-weight:700;font-variant-numeric:tabular-nums}
.sm{font-size:14px;color:${HT.mute}}
.row{display:flex;align-items:center;gap:10px}
.bar{height:10px;border-radius:${HT.rad==='0'?'0':'5px'};background:rgba(127,127,127,.28);overflow:hidden;position:relative}
.bar>i{position:absolute;left:0;top:0;bottom:0;border-radius:inherit;background:${HT.acc}}
.dot{width:10px;height:10px;border-radius:3px;display:inline-block}
.key{display:inline-block;min-width:22px;padding:2px 6px;border-radius:5px;background:${HT.fg};color:#15171a;font-weight:800;font-size:13px;text-align:center}
.slot{width:74px;height:74px;border-radius:${HT.rad};border:${HT.bd};background:${HT.bg};display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;color:${HT.fg}}
.slot.sel{outline:3px solid ${HT.acc};outline-offset:2px}
.slot .n{position:absolute;left:7px;top:5px;font-size:11px;font-weight:800;opacity:.7}
.slot .t{font-size:10.5px;font-weight:700;margin-top:2px}
.slot .q{position:absolute;right:6px;bottom:4px;font-size:12px;font-weight:800}
.slot.lock{opacity:.45}
.warn{color:${HT.warn}} .ok{color:${HT.ok}} .acc{color:${HT.acc}}
.tag{position:absolute;transform:translate(-50%,-100%);background:${HT.bg};border:${HT.bd};border-radius:6px;padding:5px 9px;font-size:13px;white-space:nowrap}
.big{position:absolute;font-family:${HT.disp};font-size:54px;color:#fff;-webkit-text-stroke:3px #16181b;paint-order:stroke fill;transform:translate(-50%,-50%) rotate(-8deg)}
.feed div{background:${HT.bg};border-radius:6px;padding:5px 10px;margin-bottom:6px;display:inline-block;clear:both;float:left;font-size:15px;font-weight:600}
</style>`; }
const ICON={
  hammer:'<path d="M15 10h4v21h-4z" transform="rotate(35 17 20)"/><path d="M6 4h20v9H6z" transform="rotate(35 17 9)"/>',
  sword:'<path d="M17 2l3 18h-6z"/><path d="M10 20h14v3H10z"/><path d="M15.5 23h3v7h-3z"/>',
  shield:'<path d="M17 3l11 4v9c0 8-6 13-11 15C12 29 6 24 6 16V7z"/>',
  heart:'<path d="M17 30S4 21 4 12a7 7 0 0 1 13-3 7 7 0 0 1 13 3c0 9-13 18-13 18z"/>',
  coin:'<circle cx="17" cy="17" r="12"/><path d="M15 9h4v16h-4z" fill="#0003"/>',
  gem:'<path d="M17 3l11 10-11 18L6 13z"/>',
  gear:'<circle cx="17" cy="17" r="7"/><path d="M15 3h4v6h-4zM15 25h4v6h-4zM3 15h6v4H3zM25 15h6v4h-6z"/>',
  box:'<path d="M5 10l12-6 12 6v14l-12 6-12-6z"/>',
  bolt:'<path d="M19 2L7 19h8l-2 13 13-18h-8z"/>',
  star:'<path d="M17 3l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z"/>',
  lock:'<path d="M9 15h16v14H9z"/><path d="M12 15v-4a5 5 0 0 1 10 0v4" fill="none" stroke="currentColor" stroke-width="3"/>',
  pickaxe:'<path d="M15 12h4v20h-4z"/><path d="M4 11Q17 1 30 11l-2 2Q17 6 6 13z"/>',
  wrench:'<path d="M22 3a7 7 0 0 0-6 10L5 24l4 4 11-11a7 7 0 0 0 10-6l-4 3-4-1-1-4z"/>',
  potion:'<path d="M14 3h6v7l7 12a5 5 0 0 1-4 8H11a5 5 0 0 1-4-8l7-12z"/>',
  map:'<path d="M3 7l9-3 10 3 9-3v23l-9 3-10-3-9 3z"/>',
  user:'<circle cx="17" cy="11" r="6"/><path d="M5 31c0-7 5-11 12-11s12 4 12 11z"/>',
  build:'<path d="M5 17h24v12H5z"/><path d="M10 8h14v8H10z" opacity=".6"/>',
  vacuum:'<path d="M4 13h14v9H4z"/><path d="M18 13l11-6v21l-11-6z"/>',
};
function icon(n,size=34){ return `<svg width="${size}" height="${size}" viewBox="0 0 34 34" fill="currentColor">${ICON[n]||ICON.box}</svg>`; }
// ----- components -----
function hudPanel(style,html){ return `<div class="p" style="${style}">${html}</div>`; }
function hudBar(label,val,max,o={}){ const pct=Math.max(0,Math.min(1,val/max))*100; return `<div style="margin-top:${o.mt||0}px"><div class="row" style="justify-content:space-between"><span class="lab">${label}</span><span style="font-weight:700;font-variant-numeric:tabular-nums">${o.txt||Math.round(val)+(o.unit||'')}</span></div><div class="bar" style="margin-top:6px;${o.h?`height:${o.h}px`:''}"><i style="width:${pct}%;${o.col?`background:${o.col}`:''}"></i></div></div>`; }
function hudStat(label,value,unit=''){ return `<div class="lab">${label}</div><div class="val">${value}<span class="sm"> ${unit}</span></div>`; }
function hudHearts(n,max,col='#e5484d'){ return Array.from({length:max},(_,i)=>`<span style="color:${i<n?col:'rgba(127,127,127,.5)'}">${icon('heart',30)}</span>`).join(''); }
function hudHotbar(items,sel,o={}){ // items: [[icon,'Name',quantity?,locked?]…]
  return `<div style="position:absolute;left:50%;bottom:${o.bottom||28}px;transform:translateX(-50%);display:flex;gap:8px">${items.map((t,i)=>`<div class="slot ${i===sel?'sel':''} ${t[3]?'lock':''}"><span class="n">${i+1}</span>${icon(t[0])}<span class="t">${t[1]}</span>${t[2]!=null?`<span class="q">${t[2]}</span>`:''}</div>`).join('')}</div>`; }
function hudCross(x=960,y=540){ return `<div style="position:absolute;left:${x-11}px;top:${y-11}px;width:18px;height:18px;border:2px solid rgba(255,255,255,.85);border-radius:50%"></div><div style="position:absolute;left:${x-2}px;top:${y-2}px;width:4px;height:4px;background:#fff;border-radius:50%"></div>`; }
function hudTarget(x,y,title,sub,hits,max){ return `<div class="p" style="left:${x}px;top:${y}px;padding:8px 12px"><div style="font-size:14px;font-weight:800">${title}</div><div class="sm" style="font-size:13px;margin-top:2px">${sub}</div>${max?`<div class="row" style="gap:4px;margin-top:7px">${Array.from({length:max},(_,i)=>`<span style="width:22px;height:6px;border-radius:3px;background:${i<hits?HT.acc:'rgba(127,127,127,.35)'}"></span>`).join('')}</div>`:''}</div>`; }
function hudFeed(x,y,lines){ return `<div class="feed" style="position:absolute;left:${x}px;top:${y}px">${lines.map(l=>`<div>${l}</div>`).join('')}</div>`; }
function hudPrompt(x,y,key,txt,sub){ return `<div class="p" style="left:${x}px;top:${y}px;transform:translateX(-50%);padding:10px 16px;text-align:center"><div class="row" style="justify-content:center"><span class="key">${key}</span><span style="font-weight:700;font-size:16px">${txt}</span></div>${sub?`<div class="sm" style="margin-top:4px">${sub}</div>`:''}</div>`; }
function hudTag(p,txt){ return p&&p[2]>0?`<div class="tag" style="left:${p[0]}px;top:${p[1]-14}px">${txt}</div>`:''; }
function hudBig(p,txt,o={}){ return `<div class="big" style="left:${p[0]+(o.dx||0)}px;top:${p[1]+(o.dy||0)}px;${o.size?`font-size:${o.size}px`:''}">${txt}</div>`; }
function hudBanner(title,sub,o={}){ return `<div class="p" style="left:50%;top:${o.top||26}px;transform:translateX(-50%);padding:10px 22px;text-align:center;${o.border?`border:1.5px solid ${o.border}`:''}"><div style="font-weight:800;letter-spacing:.12em;font-size:16px;${o.col?`color:${o.col}`:''}">${title}</div>${sub?`<div class="sm" style="margin-top:3px">${sub}</div>`:''}</div>`; }
function hudObjective(x,y,title,items,label='Objective'){ return `<div class="p" style="left:${x}px;top:${y}px;width:330px"><div class="lab">${label}</div><div style="font-weight:800;font-size:17px;margin-top:3px">${title}</div>${items.map(([t,done])=>`<div class="row" style="margin-top:7px;font-size:14px"><span class="${done?'ok':''}">${done?'✓':'○'}</span><span style="${done?'opacity:.6;text-decoration:line-through':''}">${t}</span></div>`).join('')}</div>`; }
function hudMinimap(x,y,size,dots){ // dots: [[fx,fy,color,size]] with fx,fy in [0,1]
  return `<div class="p" style="left:${x}px;top:${y}px;width:${size}px;height:${size}px;padding:0;border-radius:50%;overflow:hidden">${dots.map(d=>`<span style="position:absolute;left:${d[0]*size-(d[3]||8)/2}px;top:${d[1]*size-(d[3]||8)/2}px;width:${d[3]||8}px;height:${d[3]||8}px;border-radius:50%;background:${d[2]}"></span>`).join('')}<span style="position:absolute;left:${size/2-7}px;top:${size/2-9}px;width:0;height:0;border:7px solid transparent;border-bottom:16px solid ${HT.fg};border-top:0"></span></div>`; }
function hudDialog(name,text,choices=[]){ return `<div class="p" style="left:50%;bottom:40px;transform:translateX(-50%);width:1000px;padding:18px 24px"><div class="acc" style="font-weight:800;font-size:17px">${name}</div><div style="font-size:19px;margin-top:6px;line-height:1.4">${text}</div>${choices.map((c,i)=>`<div class="row" style="margin-top:9px;font-size:16px"><span class="key">${i+1}</span>${c}</div>`).join('')}</div>`; }
function hudCards(x,y,w,cols,cards){ // menu cards: [[icon,title,desc,price,state('own'|'lock'|'sel'|'')]]
  return `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;display:grid;grid-template-columns:repeat(${cols},1fr);gap:12px">${cards.map(([ic,n,d,p,st])=>`<div class="p" style="position:relative;padding:14px;${st==='sel'?`outline:3px solid ${HT.acc};`:''}${st==='lock'?'opacity:.5;':''}"><div class="row" style="justify-content:space-between">${icon(ic,40)}<span style="font-size:12px;font-weight:800">${st==='own'?'<span class="ok">POSSÉDÉ</span>':(st==='lock'?'🔒 ':'')+p}</span></div><div style="font-weight:800;font-size:15.5px;margin-top:8px">${n}</div><div class="sm" style="font-size:12.5px;margin-top:4px;line-height:1.35">${d}</div></div>`).join('')}</div>`; }
function hudDim(a=0.35){ return `<div style="position:absolute;inset:0;background:rgba(8,9,11,${a})"></div>`; }
