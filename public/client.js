const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const roomId=location.pathname.split('/').pop(),socket=io();
const tok=localStorage['tok_'+roomId]||(localStorage['tok_'+roomId]=Math.random().toString(36).slice(2)+Date.now());
const cv=$('c'),ctx=cv.getContext('2d'),W=720,CN=84,CW=(W-2*CN)/9;cv.width=cv.height=W;
let B,G,YOU,first=true,lastRoll=0,lastCard=0,lastEv=0,lastTurn=-1,animating=false,rolling=0,diceVal=null,tk={},ANIMS={},fancy=localStorage.fancy!=='0';
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),ease=t=>t*t*(3-2*t);
const tween=(ms,fn)=>new Promise(r=>{const t0=performance.now();(function f(){const u=Math.min(1,(performance.now()-t0)/ms);fn(u);u<1?requestAnimationFrame(f):r()})()});
// ---- Sprites opcionales (si el PNG existe se usa, si no se dibuja un reemplazo) ----
const IMG={};const img=n=>IMG[n]||(IMG[n]=(()=>{const o={ok:false,im:new Image()};o.im.onload=()=>o.ok=true;o.im.src='/img/'+n+'.png';return o})());
// board.png · sq_<0-39>.png · token_<0-7>.png · dice.png (6 cuadros en fila) · anims/roll_<1-10>.png (spritesheets, ver anims.json)
const rect=i=>i===0?[0,0,CN,CN]:i<10?[CN+(i-1)*CW,0,CW,CN]:i===10?[W-CN,0,CN,CN]:i<20?[W-CN,CN+(i-11)*CW,CN,CW]:i===20?[W-CN,W-CN,CN,CN]:i<30?[W-CN-(i-20)*CW,W-CN,CW,CN]:i===30?[0,W-CN,CN,CN]:[0,W-CN-(i-30)*CW,CN,CW];
const strip=i=>{const[x,y,w,h]=rect(i),T=14;return i<10?[x,y+h-T,w,T]:i<20?[x,y,T,h]:i<30?[x,y,w,T]:[x+w-T,y,T,h]};
const ICON={start:'▶',treasure:'🎁',surprise:'❓',airport:'✈️',utility:'⚡',tax:'💸',prison:'⛓️',vacation:'🏝️',gotojail:'🚔'};
function wrap(t,x,y,maxW,lh){const ws=t.split(' ');let l='',ls=[];for(const w of ws){if(ctx.measureText(l+' '+w).width>maxW&&l){ls.push(l);l=w}else l=l?l+' '+w:w}ls.push(l);ls.forEach((s,k)=>ctx.fillText(s,x,y+k*lh));return ls.length}
function drawSquare(i){const s=B.squares[i],[x,y,w,h]=rect(i);ctx.fillStyle='#211d36';ctx.fillRect(x+1,y+1,w-2,h-2);const ic=img('sq_'+i);if(ic.ok)ctx.drawImage(ic.im,x+2,y+2,w-4,h-4);
 const pr=G&&G.props[i];if(s.type==='property'){const[a,b,c,d]=strip(i);ctx.fillStyle=B.groups[s.group];ctx.fillRect(a,b,c,d);
  if(pr&&pr.houses){ctx.fillStyle=pr.houses===5?'#c00':'#3c3';const n=pr.houses===5?1:pr.houses,sz=pr.houses===5?18:8;for(let k=0;k<n;k++)ctx.fillRect(a+c/2-n*sz/2-(n-1)*1+k*(sz+2),b+d/2-4,sz,8)}}
 ctx.fillStyle='#eee';ctx.textAlign='center';ctx.font='bold 10px system-ui';const cx=x+w/2,top=y+(s.type==='property'&&i>20&&i<30?18:6);
 if(ICON[s.type]&&!ic.ok){ctx.font='18px system-ui';ctx.fillText(ICON[s.type],cx,y+h/2-4);ctx.font='bold 10px system-ui'}
 wrap(s.name,cx,top+(ICON[s.type]?h/2+8-6:8),w-6,11);
 const price=s.price?'$'+s.price:s.percent?s.percent+'%':s.amount?'$'+s.amount:'';ctx.font='10px system-ui';ctx.fillStyle='#aaa';if(price)ctx.fillText(price,cx,y+h-(i>0&&i<10?20:6));
 if(pr&&pr.owner){const o=G.players.find(p=>p.id===pr.owner);ctx.strokeStyle=o.color;ctx.lineWidth=3;ctx.strokeRect(x+2,y+2,w-4,h-4);if(pr.mortgaged){ctx.fillStyle='#000a';ctx.fillRect(x+1,y+1,w-2,h-2);ctx.fillStyle='#fff';ctx.fillText('HIPOTECA',cx,y+h/2)}}}
function pips(v,x,y,s){ctx.fillStyle='#fff';ctx.beginPath();ctx.roundRect(x,y,s,s,10);ctx.fill();ctx.fillStyle='#222';const P={1:[[1,1]],2:[[0,0],[2,2]],3:[[0,0],[1,1],[2,2]],4:[[0,0],[2,0],[0,2],[2,2]],5:[[0,0],[2,0],[1,1],[0,2],[2,2]],6:[[0,0],[2,0],[0,1],[2,1],[0,2],[2,2]]};
 for(const[a,b]of P[v]){ctx.beginPath();ctx.arc(x+s*(.2+.3*a),y+s*(.2+.3*b),s*.07,0,7);ctx.fill()}}
function drawDie(v,x,y,s){const d=img('dice');if(d.ok)ctx.drawImage(d.im,(v-1)*d.im.height,0,d.im.height,d.im.height,x,y,s,s);else pips(v,x,y,s)}
function frame(){ctx.clearRect(0,0,W,W);const bg=img('board');if(bg.ok)ctx.drawImage(bg.im,0,0,W,W);else{ctx.fillStyle='#14121f';ctx.fillRect(0,0,W,W)}
 if(B){for(let i=0;i<40;i++)drawSquare(i);
  if(G&&G.phase!=='lobby'&&rolling!==2){const t=performance.now(),d=rolling===1?[1+(t/90|0)%6,1+(t/70|0)%6]:(diceVal||G.dice);drawDie(d[0],W/2-85,CN+40,70);drawDie(d[1],W/2+15,CN+40,70)}
  if(G)G.players.forEach((p,n)=>{if(p.bankrupt)return;let px,py;
   if(tk[p.id]){px=tk[p.id].x;py=tk[p.id].y}else{const[x,y,w,h]=rect(p.pos),k=G.players.filter(q=>!q.bankrupt&&q.pos===p.pos&&!tk[q.id]).indexOf(p);px=x+w/2+(k%3-1)*14;py=y+h/2+(Math.floor(k/3)-.3)*16+6}
   const t=img('token_'+n);if(G.players[G.turn].id===p.id&&G.phase==='play'){ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(px,py,12,0,7);ctx.stroke()}
   if(t.ok)ctx.drawImage(t.im,px-14,py-14,28,28);else{ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(px,py,9,0,7);ctx.fill();ctx.strokeStyle='#000';ctx.lineWidth=1;ctx.stroke()}})}
 requestAnimationFrame(frame)}
// ---- Movimiento: deslizamiento rápido (0.25s) siguiendo el camino del tablero ----
const cc=i=>{const[x,y,w,h]=rect(((i%40)+40)%40);return[x+w/2,y+h/2]};
function posAt(m,u){const e=ease(u);if(m.steps){const f=m.from+m.steps*e,i0=Math.floor(f),fr=f-i0,a=cc(i0),b=cc(i0+1);return{x:a[0]+(b[0]-a[0])*fr,y:a[1]+(b[1]-a[1])*fr}}
 const a=cc(m.from),b=cc(m.to);return{x:a[0]+(b[0]-a[0])*e,y:a[1]+(b[1]-a[1])*e}}
// ---- Animación de manos sobre toda la pantalla (10 variantes, el servidor elige cuál para que todos vean la misma) ----
// Si existe public/img/anims/roll_N.png y su entrada en public/anims.json, se usa tu spritesheet; si no, un reemplazo con emojis.
const fx=$('fx'),fc=fx.getContext('2d');
const PH=[['🤲','🤲',[-.2,.6],[1.2,.6],[.43,.5],[.57,.5],'🎲'],['🔫','🤚',[-.2,.5],[1.2,.55],[.38,.5],[.6,.55],'💥'],['👊','👊',[-.2,.5],[1.2,.5],[.43,.5],[.57,.5],'💥'],['🤚','🤚',[-.2,.3],[1.2,.7],[.46,.5],[.54,.5],'✨'],['👇','👇',[.4,-.2],[.6,-.2],[.42,.42],[.58,.42],'💥'],
 ['🤞','🤞',[.4,1.2],[.6,1.2],[.43,.58],[.57,.58],'🎲'],['🙌','🙌',[.3,1.2],[.7,1.2],[.4,.3],[.6,.3],'✨'],['🤏','🤏',[-.2,-.2],[1.2,1.2],[.46,.46],[.54,.54],'✨'],['✋','🤚',[.45,1.2],[.55,-.2],[.45,.56],[.55,.44],'🎲'],['🖐️','✋',[1.2,-.2],[-.2,1.2],[.56,.44],[.44,.56],'🌟']];
function placeholder(P,u){const w=fx.width,h=fx.height;fc.clearRect(0,0,w,h);fc.textAlign='center';fc.textBaseline='middle';fc.font=`${Math.min(w,h)*.22}px serif`;
 const e=u<.4?ease(u/.4):u<.75?1:1-ease((u-.75)/.25),sh=u>=.4&&u<.75?Math.sin(u*90)*.012:0;
 [[P[0],P[2],P[4]],[P[1],P[3],P[5]]].forEach(([em,s,m],k)=>{fc.save();fc.translate((s[0]+(m[0]-s[0])*e)*w,(s[1]+(m[1]-s[1])*e+sh*(k?-1:1))*h);if(s[0]>.5)fc.scale(-1,1);fc.fillText(em,0,0);fc.restore()});
 if(u>.45&&u<.8){fc.font=`${Math.min(w,h)*.2*(1+Math.sin((u-.45)*9)*.3)}px serif`;fc.fillText(P[6],w/2,h*.5)}}
async function playFx(id){const cfg=ANIMS['roll_'+id],im=img('anims/roll_'+id);fx.width=innerWidth;fx.height=innerHeight;fx.style.display='block';
 if(cfg&&im.ok){const cols=cfg.cols||cfg.frames,rows=Math.ceil(cfg.frames/cols),fw=im.im.width/cols,fh=im.im.height/rows,sc=Math.min(fx.width/fw,fx.height/fh),dw=fw*sc,dh=fh*sc;
  await tween(cfg.frames/cfg.fps*1000,u=>{const f=Math.min(cfg.frames-1,Math.floor(u*cfg.frames));fc.clearRect(0,0,fx.width,fx.height);fc.drawImage(im.im,(f%cols)*fw,Math.floor(f/cols)*fh,fw,fh,(fx.width-dw)/2,(fx.height-dh)/2,dw,dh)})}
 else await tween(1500,u=>placeholder(PH[(id-1)%10],u));
 fc.clearRect(0,0,fx.width,fx.height);fx.style.display='none'}
fetch('/anims.json').then(r=>r.json()).then(a=>{ANIMS=a;Object.keys(a).forEach(k=>img('anims/'+k))}).catch(()=>{});
// ---- Cola de presentación: tirada → dados → deslizamientos → se aplica el estado nuevo ----
const queue=[];let pumping=false;
async function pump(){if(pumping)return;pumping=true;while(queue.length)await present(queue.shift());pumping=false}
async function present(g){
 if(!first&&G&&g.rollSeq!==lastRoll){lastRoll=g.rollSeq;animating=true;ui();snd('dice');
  if(fancy){rolling=2;await playFx(g.rollAnim)}else{rolling=1;await sleep(650)}
  rolling=0;diceVal=g.dice;const mv=g.moves||[];
  for(let k=0;k<mv.length;k++){snd('step');await tween(250,u=>tk[mv[k].pid]=posAt(mv[k],u));if(k<mv.length-1)await sleep(250)}
  animating=false}
 lastRoll=g.rollSeq;apply(g);tk={};diceVal=null}
function apply(g){G=g;const T=g.players[g.turn];
 (g.events||[]).forEach(e=>{if(e.seq>lastEv){lastEv=e.seq;if(!first)snd(e.type)}});
 if(g.lastCard&&g.lastCard.seq!==lastCard){lastCard=g.lastCard.seq;if(!first){toast('🃏 '+g.lastCard.text);snd('card')}}
 if(!first&&g.phase==='play'&&g.turn!==lastTurn&&T.id===YOU)snd('turn');lastTurn=g.turn;first=false;ui()}
function toast(m){const t=$('toast');t.textContent=m;t.style.opacity=1;clearTimeout(t._t);t._t=setTimeout(()=>t.style.opacity=0,2600)}
const act=(a,cb)=>socket.emit('action',a,r=>{if(r&&r.error)toast(r.error);cb&&cb(r)});
socket.on('state',g=>{queue.push(g);pump()});
function desc(x){return[...x.props.map(i=>B.squares[i].name),x.cash?'$'+x.cash:''].filter(Boolean).join(', ')||'nada'}
function ui(){const g=G,me=g.players.find(p=>p.id===YOU),mt=g.phase==='play'&&g.players[g.turn].id===YOU;
 $('invite').innerHTML=`Invita con este link:<br><input readonly style="width:100%" value="${location.href}" onclick="this.select()">`;
 $('players').innerHTML=g.players.map((p,i)=>`<div class="pl ${g.phase==='play'&&g.turn===i?'turn':''} ${p.bankrupt?'out':''}"><i class=dot style="background:${p.color}"></i>${esc(p.name)}${p.id===YOU?' (tú)':''}${p.inJail?' ⛓️':''}${p.connected?'':' 💤'}${g.phase==='play'&&p.id!==YOU&&!p.bankrupt?` <button class=sm title="Proponer trato" onclick="openTrade('${p.id}')">🤝</button>`:''}<b>$${p.cash}</b></div>`).join('');
 let h='';const bt=(t,a,c='',d=false)=>`<button class="${c}" ${d?'disabled':''} onclick='act(${JSON.stringify(a)})'>${t}</button>`;
 if(g.phase==='lobby')h=YOU==='p0'?bt('▶ Iniciar partida',{type:'start'},'',g.players.length<2):'Esperando al anfitrión…';
 else if(g.phase==='ended')h=`🏆 Ganador: <b>${esc(g.players.find(p=>p.id===g.winner).name)}</b>`;
 else{const pb=g.pendingBuy&&g.pendingBuy.pid===YOU,db=g.debt&&g.debt.pid===YOU;
  if(mt&&g.canRoll&&!g.pendingBuy&&!g.debt){h+=bt(me.inJail?'🎲 Intentar dobles':'🎲 Tirar dados',{type:'roll'});if(me.inJail)h+=bt('Pagar $50',{type:'payJail'})}
  if(pb){const s=B.squares[g.pendingBuy.idx];h+=bt(`Comprar ${esc(s.name)} ($${s.price})`,{type:'buy'})+bt('No comprar',{type:'decline'},'red')}
  if(db)h+=bt(`Pagar deuda $${g.debt.amount}`,{type:'payDebt'},'',me.cash<g.debt.amount);
  if(mt&&!g.canRoll&&!g.pendingBuy&&!g.debt)h+=bt('Terminar turno',{type:'endTurn'});
  if(!mt&&!pb&&!db)h=`Turno de ${esc(g.players[g.turn].name)}… `+h}
 $('actions').innerHTML=animating?'':h;$('bk').style.display=g.phase==='play'&&me&&!me.bankrupt?'block':'none';
 $('trades').innerHTML=(g.trades||[]).filter(t=>t.to===YOU||t.from===YOU).map(t=>{const nm=id=>esc(g.players.find(p=>p.id===id).name);
  return t.to===YOU?`<div class=card><b>${nm(t.from)}</b> te ofrece: ${esc(desc(t.give))}<br>a cambio de: ${esc(desc(t.get))}<br>${bt('Aceptar',{type:'tradeAccept',id:t.id})} ${bt('Rechazar',{type:'tradeReject',id:t.id},'red')}</div>`
  :`<div class=card>Oferta a <b>${nm(t.to)}</b>: das ${esc(desc(t.give))} · recibes ${esc(desc(t.get))}<br>${bt('Cancelar',{type:'tradeReject',id:t.id},'red')}</div>`}).join('');
 $('mine').innerHTML=g.phase==='lobby'?'':'<b>Mis propiedades</b>'+Object.keys(g.props).filter(i=>g.props[i].owner===YOU).map(i=>{const s=B.squares[i],p=g.props[i];
  return`<div class=r><span>${esc(s.name)} ${p.houses?(p.houses===5?'🏨':'🏠'.repeat(p.houses)):''}${p.mortgaged?' (hip.)':''}</span>${s.type==='property'?bt('+',{type:'build',idx:+i},'sm')+bt('−',{type:'sellHouse',idx:+i},'sm'):''}${bt(p.mortgaged?'Deship.':'Hip.',{type:p.mortgaged?'unmortgage':'mortgage',idx:+i},'sm')}</div>`}).join('')||'<br>Aún no tienes propiedades';
 $('log').innerHTML=g.log.map(esc).join('<br>');$('log').scrollTop=1e5}
// ---- Tratos ----
function openTrade(to){const o=G.players.find(p=>p.id===to);
 const list=pid=>Object.keys(G.props).filter(i=>G.props[i].owner===pid).map(i=>{const s=B.squares[i],bl=s.group&&B.squares.some(q=>q.group===s.group&&G.props[q.i].houses>0);
  return`<label class=tp><input type=checkbox data-i=${i} ${bl?'disabled':''}> ${esc(s.name)}${G.props[i].mortgaged?' (hip.)':''}${bl?' 🏠':''}</label>`}).join('')||'<i>Sin propiedades</i>';
 $('tm').innerHTML=`<div class=mbox style="width:min(94vw,560px)"><h3>Trato con ${esc(o.name)}</h3><div class=cols><div id=tg><b>Tú das</b>${list(YOU)}<label>Dinero $<input id=gc type=number min=0 value=0></label></div><div id=tr><b>Tú recibes</b>${list(to)}<label>Dinero $<input id=rc type=number min=0 value=0></label></div></div><small>🏠 = tiene casas en su grupo; véndelas antes de tradear.</small><div><button onclick="sendTrade('${to}')">Enviar oferta</button> <button class=red onclick="$('tm').style.display='none'">Cancelar</button></div></div>`;$('tm').style.display='grid'}
function sendTrade(to){const pick=id=>[...document.querySelectorAll('#'+id+' input[type=checkbox]:checked')].map(c=>+c.dataset.i);
 act({type:'tradeOffer',to,give:{cash:+$('gc').value,props:pick('tg')},get:{cash:+$('rc').value,props:pick('tr')}},r=>{if(r&&r.ok)$('tm').style.display='none'})}
cv.onclick=e=>{const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*W/r.height;
 for(let i=0;i<40;i++){const[a,b,w,h]=rect(i);if(x>=a&&x<a+w&&y>=b&&y<b+h){const s=B.squares[i],p=G&&G.props[i];let t=`<b>${esc(s.name)}</b>`;
  if(s.type==='property')t+=`<br>Precio $${s.price} · Casa $${s.houseCost}<br>Renta: ${s.rent.map((v,k)=>(k?['1 casa','2 casas','3 casas','4 casas','Hotel'][k-1]:'Base')+' $'+v).join(' · ')}<br>Hipoteca $${s.price/2}`;
  else if(s.price)t+=`<br>Precio $${s.price}<br>${s.type==='airport'?'Renta: $25 / $50 / $100 / $200 según cuántos aeropuertos tengas':'Renta: 4× o 10× los dados (1 o 2 servicios)'}`;
  if(p&&p.owner)t+=`<br>Dueño: ${esc(G.players.find(q=>q.id===p.owner).name)}`;$('info').innerHTML=t;break}}};
function join(name){socket.emit('join',{roomId,name,token:tok},r=>{if(r.error){alert(r.error);location.href='/';return}YOU=r.you;$('ov').style.display='none'})}
socket.on('connect',()=>{const n=localStorage.name;if(n&&B)join(n)});
$('go').onclick=()=>{const n=$('nm').value.trim()||'Jugador';localStorage.name=n;join(n)};
fetch('/board.json').then(r=>r.json()).then(b=>{B=b;if(localStorage.name&&socket.connected)join(localStorage.name);if(localStorage.name)$('ov').style.display='none'});
// ---- Sonidos: public/sounds/<pack>/<nombre>.wav|mp3|ogg · packs listados en public/sounds/packs.json ----
const NAMES=['dice','step','buy','rent','tax','salary','build','jail','card','bankrupt','win','turn','trade'],EXT=['wav','mp3','ogg'];
let SND={},PACKS=[],pack=localStorage.pack||'deltarune',muted=localStorage.muted==='1',vol=(localStorage.vol??60)/100;
function loadPack(id){pack=id;localStorage.pack=id;SND={};NAMES.forEach(n=>{const o=SND[n]={ok:false,a:new Audio()};let k=0;o.a.addEventListener('canplaythrough',()=>o.ok=true);o.a.onerror=()=>{if(++k<EXT.length)o.a.src=`/sounds/${id}/${n}.${EXT[k]}`};o.a.src=`/sounds/${id}/${n}.${EXT[0]}`})}
function snd(n){const s=SND[n];if(muted||!s||!s.ok)return;const a=s.a.cloneNode();a.volume=vol;a.play().catch(()=>{})}
fetch('/sounds/packs.json').then(r=>r.json()).then(p=>{PACKS=p;if(!p.some(x=>x.id===pack))pack=p[0].id;loadPack(pack)}).catch(()=>loadPack(pack));
function openMenu(){$('pk').innerHTML=PACKS.map(p=>`<option value="${esc(p.id)}" ${p.id===pack?'selected':''}>${esc(p.name)}</option>`).join('');$('vol').value=vol*100;$('mut').checked=muted;$('fancy').checked=fancy;$('menu').style.display='grid'}
function closeMenu(){$('menu').style.display='none'}
$('vol').oninput=e=>{vol=e.target.value/100;localStorage.vol=e.target.value};$('vol').onchange=()=>snd('buy');
$('mut').onchange=e=>{muted=e.target.checked;localStorage.muted=muted?'1':'0'};
$('fancy').onchange=e=>{fancy=e.target.checked;localStorage.fancy=fancy?'1':'0'};
$('pk').onchange=e=>{loadPack(e.target.value);setTimeout(()=>snd('buy'),500)};
frame();
