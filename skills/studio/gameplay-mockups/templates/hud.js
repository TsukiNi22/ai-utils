'use strict';
// =====================================================================
//  HUD kit (HTML over the render). Themes: flat | scifi | cartoon | fantasy | pixel |
//  minimal | glass | neon | military | paper | cozy. Whole interfaces in one call: ui.js
//  Each scene returns an HTML string; positions in px on 1920×1080.
// =====================================================================
const HUD_THEMES={
  flat:   {bg:'rgba(14,16,20,.62)', fg:'#f2f4f6', mute:'#9aa3ad', acc:'#f2f4f6', warn:'#ffb35a', ok:'#7fe3a2', rad:'8px', bd:'none', font:"Inter,'Segoe UI','DejaVu Sans',sans-serif", disp:"'Archivo Black','Arial Black',Impact,sans-serif", up:'uppercase'},
  scifi:  {bg:'rgba(6,18,28,.55)', fg:'#d9f6ff', mute:'#6fb6c9', acc:'#5fe1ff', warn:'#ff8a5a', ok:'#7fffb0', rad:'2px', bd:'1px solid rgba(95,225,255,.55)', font:"Inter,'Segoe UI','DejaVu Sans',sans-serif", disp:"'Archivo Black','Arial Black',sans-serif", up:'uppercase'},
  cartoon:{bg:'rgba(255,255,255,.92)', fg:'#23262b', mute:'#6b7280', acc:'#ff7a2f', warn:'#e5484d', ok:'#1f7a38', rad:'16px', bd:'4px solid #23262b', font:"'Archivo Black','Arial Black',Inter,sans-serif", disp:"'Archivo Black','Arial Black',Impact,sans-serif", up:'none'},
  fantasy:{bg:'linear-gradient(#e9d8b4,#d6bf8f)', fg:'#3b2a17', mute:'#7a6141', acc:'#8a2f1f', warn:'#a3321f', ok:'#3f6b2a', rad:'6px', bd:'3px solid #6b4a2a', font:"Georgia,'DejaVu Serif',serif", disp:"Georgia,'DejaVu Serif',serif", up:'none'},
  pixel:  {bg:'rgba(20,16,30,.85)', fg:'#f4f0e8', mute:'#a99fc0', acc:'#ffd23f', warn:'#ff5a5a', ok:'#5aff8a', rad:'0', bd:'4px solid #f4f0e8', font:"'DejaVu Sans Mono','Anonymous Pro',Consolas,monospace", disp:"'DejaVu Sans Mono',Consolas,monospace", up:'uppercase'},
  minimal:{bg:'rgba(0,0,0,.001)', fg:'#f7f8fa', mute:'#d3d8de', acc:'#ffffff', warn:'#ffc27a', ok:'#a5f0c0', rad:'2px', bd:'none', font:"Inter,'Segoe UI','DejaVu Sans',sans-serif", disp:"Inter,'Segoe UI','DejaVu Sans',sans-serif", up:'uppercase', css:'.p{box-shadow:none;text-shadow:0 1px 3px rgba(0,0,0,.8),0 0 14px rgba(0,0,0,.5)}'},
  glass:  {bg:'rgba(60,72,92,.36)', fg:'#ffffff', mute:'#dfe6ee', acc:'#ffe08a', warn:'#ffb98a', ok:'#a8f5c4', rad:'18px', bd:'1px solid rgba(255,255,255,.4)', font:"Inter,'Segoe UI','DejaVu Sans',sans-serif", disp:"Inter,'Segoe UI','DejaVu Sans',sans-serif", up:'none', css:'.p,.slot,.tag{backdrop-filter:blur(16px) saturate(1.5) brightness(.75)}'},
  neon:   {bg:'rgba(16,6,30,.82)', fg:'#fbeeff', mute:'#8fe3ff', acc:'#ff5fc4', warn:'#ffb04a', ok:'#6dffb8', rad:'10px', bd:'2px solid #ff5fc4', font:"Inter,'Segoe UI','DejaVu Sans',sans-serif", disp:"Montserrat,'Arial Black','DejaVu Sans',sans-serif", up:'uppercase', css:'.p,.slot,.tag{box-shadow:0 0 16px rgba(255,95,196,.45),inset 0 0 16px rgba(255,95,196,.25)}.val{text-shadow:0 0 12px #ff5fc4}'},
  military:{bg:'rgba(28,32,20,.8)', fg:'#eef0e2', mute:'#b4bb9c', acc:'#f0c541', warn:'#ff9a52', ok:'#a4d65e', rad:'0', bd:'1px solid rgba(238,240,226,.4)', font:"'Noto Sans','Arial Narrow',sans-serif", disp:"'Noto Sans','Arial Narrow',sans-serif", up:'uppercase', css:'#hud{font-stretch:75%;letter-spacing:.03em}.p{border-left:4px solid #f0c541}'},
  paper:  {bg:'#f7f3e8', fg:'#2b2e42', mute:'#6a6c7e', acc:'#c23b2a', warn:'#c23b2a', ok:'#2f7a45', rad:'12px 5px 14px 6px', bd:'2.5px solid #2b2e42', font:"'Patrick Hand','Comic Neue','Segoe Print',Montserrat,sans-serif", disp:"'Patrick Hand','Comic Neue',Montserrat,sans-serif", up:'none', css:'.p{box-shadow:4px 5px 0 rgba(20,20,40,.25)}'},
  cozy:   {bg:'#fbf0dc', fg:'#5a3a26', mute:'#8b6a4e', acc:'#cf6a3f', warn:'#c4572f', ok:'#4f8a4a', rad:'20px', bd:'3px solid #b98b62', font:"'Baloo 2',Nunito,Montserrat,'DejaVu Sans',sans-serif", disp:"'Baloo 2',Nunito,Montserrat,'DejaVu Sans',sans-serif", up:'none'},
};
let HT=HUD_THEMES.flat;
// the ink of a key cap, whose plate is the text colour of the theme: dark on a light plate, white on a dark one
function hudKeyInk(fg){ const h=/^#([0-9a-f]{6})$/i.exec(fg); if(!h) return '#15171a';
    const [r,g,b]=[0,2,4].map(i=>(parseInt(h[1].slice(i,i+2),16)/255)**2.2); return 0.2126*r+0.7152*g+0.0722*b>0.18?'#15171a':'#ffffff'; }
function hudTheme(name,over={}){ if(!HUD_THEMES[name]&&typeof lint==='function') lint('hud-theme',`no HUD theme '${name}', 'flat' is drawn`,`theme:'${Object.keys(HUD_THEMES).join("' | '")}'`); HT=Object.assign({name:HUD_THEMES[name]?name:'flat'},HUD_THEMES[name]||HUD_THEMES.flat,over); return `<style>
#hud{font-family:${HT.font};color:${HT.fg}}
.p{position:absolute;background:${HT.bg};border-radius:${HT.rad};border:${HT.bd};padding:12px 16px;box-shadow:0 2px 10px rgba(0,0,0,.25)}
.lab{font-size:12px;letter-spacing:.14em;text-transform:${HT.up};color:${HT.mute};font-weight:700}
.val{font-size:26px;font-weight:700;font-variant-numeric:tabular-nums}
.sm{font-size:14px;color:${HT.mute}}
.row{display:flex;align-items:center;gap:10px}
.bar{height:10px;border-radius:${HT.rad==='0'?'0':'5px'};background:rgba(127,127,127,.28);overflow:hidden;position:relative}
.bar>i{position:absolute;left:0;top:0;bottom:0;border-radius:inherit;background:${HT.acc}}
.dot{width:10px;height:10px;border-radius:3px;display:inline-block}
.key{display:inline-block;min-width:22px;padding:2px 6px;border-radius:5px;background:${HT.fg};color:${hudKeyInk(HT.fg)};font-weight:800;font-size:13px;text-align:center}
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
${HT.css||''}</style>`; }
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
  // ----- ui.js -----
  axe:'<path d="M20 4l4 2-13 26-4-2z"/><path d="M17 5c5-3 11-1 13 6-5-1-8 1-9 6L14 13z"/>',
  bow:'<g transform="rotate(-45 17 17)" fill="none" stroke="currentColor"><path d="M10 2.5c1 5 13.5 5.5 13.5 14.5S11 26.5 10 31.5" stroke-width="3.6" stroke-linecap="round"/><path d="M10 2.5L5 17l5 14.5" stroke-width="1.3"/><path d="M2 17h27" stroke-width="2.2"/><path d="M1 13.5l4 3.5-4 3.5M4.5 13.5l4 3.5-4 3.5" stroke-width="1.4"/><path d="M34.5 17l-8-4.5v9z" fill="currentColor" stroke="none"/></g>',
  skull:'<path d="M17 3C9 3 4 8 4 15c0 5 2 7 5 9v6h16v-6c3-2 5-4 5-9 0-7-5-12-13-12zM11.500 13a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7zm11 0a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7zM17 20l2.500 4h-5z" fill-rule="evenodd"/>',
  clock:'<path d="M17 3a14 14 0 1 1 0 28 14 14 0 0 1 0-28zm-1.800 5v10l7.500 5 1.800-2.800-6-4V8z" fill-rule="evenodd"/>',
  bag:'<path d="M12 11V9a5 5 0 0 1 10 0v2" fill="none" stroke="currentColor" stroke-width="3"/><path d="M6 11h22l2 19H4z"/>',
  fire:'<path d="M18 2c1 6 9 9 9 18a10 11 0 0 1-20 1c-1-5 2-8 4-11 1 3 2 4 4 4 2-4 1-8 3-12zM17 18c-3 3-4 5-4 7a4 4 0 0 0 8 0c0-3-3-4-4-7z" fill-rule="evenodd"/>',
  snow:'<path d="M17 2v30M4 9.500l26 15M30 9.500l-26 15M12 5l5 4 5-4M12 29l5-4 5 4M4 15l6-2V6M30 15l-6-2V6M4 19l6 2v7M30 19l-6 2v7" fill="none" stroke="currentColor" stroke-width="2.800"/>',
  leaf:'<path d="M30 4C12 3 4 11 6 24c3-8 9-12 15-14C14 14 8 20 5 31l3 1c1-3 2-5 3-6 14 2 20-6 19-22z"/>',
  drop:'<path d="M17 2c6 9 10 13 10 19a10 10 0 0 1-20 0c0-6 4-10 10-19z"/>',
  food:'<path d="M20 4c6 0 10 4 10 9 0 6-5 10-11 10-2 0-3 0-4-1l-6 6c1 2 0 4-2 4s-2-1-2-2c-1 0-2-1-2-2 0-2 2-3 4-2l6-6c-1-1-1-3-1-4 0-7 3-12 8-12z"/>',
  bread:'<path d="M4 14c0-5 6-8 13-8s13 3 13 8c0 2-1 3-2 4v9H6v-9c-1-1-2-2-2-4zm8-3l-2 5 2 1 2-5zm6 0l-2 5 2 1 2-5zm6 0l-2 5 2 1 2-5z" fill-rule="evenodd"/>',
  fish:'<path d="M3 17c5-8 14-10 20-3l8-6-2 9 2 9-8-6c-6 7-15 5-20-3zm6-2.500a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600z" fill-rule="evenodd"/>',
  wood:'<path d="M9 9l17-4a6 6 0 0 1 2 11L11 21z"/><path d="M8 9a6 6 0 1 1 0 12A6 6 0 0 1 8 9zm0 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fill-rule="evenodd"/><path d="M13 23l15-4a5 5 0 0 1 1 9l-15 3z" opacity=".65"/>',
  stone:'<path d="M3 24l5-12 9-6 10 4 5 12-4 7H7z"/><path d="M8 12l8 5 11-7M16 17l-3 12" fill="none" stroke="#0004" stroke-width="2"/>',
  ammo:'<path d="M8 14c0-6 2-9 3-11 1 2 3 5 3 11zM7 15h8v15H7zM20 14c0-6 2-9 3-11 1 2 3 5 3 11zM19 15h8v15h-8z"/>',
  helmet:'<path d="M17 3C9 3 5 9 5 16v12l8 3v-9l-4-2v-3h16v3l-4 2v9l8-3V16C29 9 25 3 17 3z"/>',
  armor:'<path d="M11 4c2 3 10 3 12 0l8 5-3 8-4-1v14H10V16l-4 1-3-8z"/>',
  gloves:'<path d="M9 31V19L5 14l3-3 3 3V5h3v8h1V3h3v10h1V4h3v10h1V7h3v14l-3 5v5z"/>',
  boots:'<path d="M9 3h11v15l9 5c2 1 2 3 2 7H9z"/><path d="M9 26h22" stroke="#0004" stroke-width="2"/>',
  ring:'<path d="M17 12a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12z" fill-rule="evenodd"/><path d="M12 3h10l3 4-8 7-8-7z"/>',
  scroll:'<path d="M8 4h19a4 4 0 0 1 0 8h-1v14a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5h6zm4 7v2h9v-2zm0 5v2h9v-2zm0 5v2h6v-2z" fill-rule="evenodd"/>',
  book:'<path d="M3 6c5-2 10-1 13 2v23c-3-3-8-4-13-2zM31 6c-5-2-10-1-13 2v23c3-3 8-4 13-2z"/>',
  key:'<path d="M10 9a8 8 0 0 1 7.700 6H32v5h-3v5h-5v-5h-6.300A8 8 0 1 1 10 9zm0 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fill-rule="evenodd"/>',
  crown:'<path d="M3 9l7 7 7-12 7 12 7-7-3 17H6zM6 28h22v3H6z"/>',
  flag:'<path d="M7 3h3v29H7z"/><path d="M11 4c7-3 11 4 19 1v14c-8 3-12-4-19-1z"/>',
  eye:'<path d="M2 17C8 8 26 8 32 17 26 26 8 26 2 17zm15-6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm0 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6z" fill-rule="evenodd"/>',
  sun:'<circle cx="17" cy="17" r="7"/><path d="M17 1v6M17 27v6M1 17h6M27 17h6M5.700 5.700l4.200 4.200M24.100 24.100l4.200 4.200M28.300 5.700l-4.200 4.200M9.900 24.100l-4.200 4.200" stroke="currentColor" stroke-width="3"/>',
  moon:'<path d="M20 3a14 14 0 1 0 11 19A12 12 0 0 1 20 3z"/>',
  home:'<path d="M17 3L2 16l2 2.500L6 17v14h8v-9h6v9h8V17l2 1.500L32 16z"/>',
  cart:'<path d="M2 5h5l1 4h23l-4 13H11L6 8H2z"/><circle cx="13" cy="28" r="3"/><circle cx="25" cy="28" r="3"/>',
  bell:'<path d="M17 3c6 0 9 5 9 11 0 7 2 9 4 11H4c2-2 4-4 4-11 0-6 3-11 9-11zM13 27h8a4 4 0 0 1-8 0z"/>',
  trophy:'<path d="M9 3h16v3h6c0 7-3 11-8 12-1 2-3 3-4 3v5h5v5H10v-5h5v-5c-1 0-3-1-4-3-5-1-8-5-8-12h6zM6 9c0 3 2 5 4 6L9 9zm22 0h-3l-1 6c2-1 4-3 4-6z" fill-rule="evenodd"/>',
  chat:'<path d="M4 5h26v18H17l-8 8v-8H4zm6 6v2h14v-2zm0 5v2h9v-2z" fill-rule="evenodd"/>',
  mail:'<path d="M3 7h28v3L17 19 3 10zM3 13l14 9 14-9v14H3z"/>',
  search:'<path d="M14 3a11 11 0 0 1 9 17l9 9-3 3-9-9A11 11 0 1 1 14 3zm0 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z" fill-rule="evenodd"/>',
  menu:'<path d="M4 7h26v4H4zM4 15h26v4H4zM4 23h26v4H4z"/>',
  close:'<path d="M8 4l9 9 9-9 4 4-9 9 9 9-4 4-9-9-9 9-4-4 9-9-9-9z"/>',
  check:'<path d="M3 18l4-4 7 7L27 6l4 4-17 20z"/>',
  play:'<path d="M8 4l21 13L8 30z"/>',
  left:'<path d="M23 4l4 4-9 9 9 9-4 4L10 17z"/>', right:'<path d="M11 4L7 8l9 9-9 9 4 4 13-13z"/>', up:'<path d="M4 23l4 4 9-9 9 9 4-4L17 10z"/>', down:'<path d="M4 11l4-4 9 9 9-9 4 4-13 13z"/>',
  chart:'<path d="M4 19h6v11H4zM14 11h6v19h-6zM24 4h6v26h-6z"/>',
  wifi:'<path d="M17 24a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM8 19a13 13 0 0 1 18 0l-3 3a9 9 0 0 0-12 0zM2 12a22 22 0 0 1 30 0l-3 3a18 18 0 0 0-24 0z"/>',
  body:'<circle cx="17" cy="5" r="3.200"/><path d="M12 9.500h10l3.500 9-2 .800-3-6V33h-3v-9h-1v9h-3V13.300l-3 6-2-.800z"/>',
};
function icon(n,size=34){ if(!ICON[n]&&typeof TEXT!=='undefined'){ if(TEXT.icons.includes(n)) return TEXT.iconSVG(n,size); if(/:/.test(n)&&window.UIKIT) return UIKIT.painted(n,size); } // the icons of text.js, 'star:gold' = in a material
  if(!ICON[n]&&typeof lint==='function') lint('icon',`no icon '${n}', a box is drawn`,`one of: ${Object.keys(ICON).join(' ')}`); return `<svg width="${size}" height="${size}" viewBox="0 0 34 34" fill="currentColor">${ICON[n]||ICON.box}</svg>`; }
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
