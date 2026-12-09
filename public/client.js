const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const roomId=location.pathname.split('/').pop(),socket=io();
const tok=localStorage['tok_'+roomId]||(localStorage['tok_'+roomId]=Math.random().toString(36).slice(2)+Date.now());
const cv=$('c'),ctx=cv.getContext('2d'),W=720,CN=84,CW=(W-2*CN)/9;cv.width=cv.height=W;
let B,G,YOU,first=true,lastMoveSeq=0,lastRoll=0,lastCard=0,rollUntil=0,lastEv=0,lastTurn=-1;const shown={},walk={};
// ---- Sprites opcionales: si el PNG existe en /public/img se usa, si no se dibuja un reemplazo ----
const IMG={};const img=n=>IMG[n]||(IMG[n]=(()=>{const o={ok:false,im:new Image()};o.im.onload=()=>o.ok=true;o.im.src='/img/'+n+'.png';return o})());
// board.png (720x720 fondo) · sq_<0-39>.png (icono casilla) · token_<0-7>.png (ficha) · dice.png (6 cuadros en fila)
const rect=i=>i===0?[0,0,CN,CN]:i<10?[CN+(i-1)*CW,0,CW,CN]:i===10?[W-CN,0,CN,CN]:i<20?[W-CN,CN+(i-11)*CW,CN,CW]:i===20?[W-CN,W-CN,CN,CN]:i<30?[W-CN-(i-20)*CW,W-CN,CW,CN]:i===30?[0,W-CN,CN,CN]:[0,W-CN-(i-30)*CW,CN,CW];
const strip=i=>{const[x,y,w,h]=rect(i),T=14;return i<10?[x,y+h-T,w,T]:i<20?[x,y,T,h]:i<30?[x,y,w,T]:[x+w-T,y,T,h]};
const ICON={start:'▶',treasure:'🎁',surprise:'❓',airport:'✈️',utility:'⚡',tax:'💸',prison:'⛓️',vacation:'🏝️',gotojail:'🚔'};
function wrap(t,x,y,maxW,lh){const ws=t.split(' ');let l='',ls=[];for(const w of ws){if(ctx.measureText(l+' '+w).width>maxW&&l){ls.push(l);l=w}else l=l?l+' '+w:w}ls.push(l);ls.forEach((s,k)=>ctx.fillText(s,x,y+k*lh));return ls.length}
function drawSquare(i){const s=B.squares[i],[x,y,w,h]=rect(i);ctx.fillStyle='#211d36';ctx.fillRect(x+1,y+1,w-2,h-2);const ic=img('sq_'+i);if(ic.ok)ctx.drawImage(ic.im,x+2,y+2,w-4,h-4);
 const pr=G&&G.props[i];if(s.type==='property'){const[a,b,c,d]=strip(i);ctx.fillStyle=B.groups[s.group];ctx.fillRect(a,b,c,d);
  if(pr&&pr.houses){ctx.fillStyle=pr.houses===5?'#c00':'#3c3';const n=pr.houses===5?1:pr.houses,sz=pr.houses===5?18:8;for(let k=0;k<n;k++)ctx.fillRect(a+c/2-n*sz/2-(n-1)*1+k*(sz+2),b+d/2-4,sz,8)}}
 ctx.fillStyle='#eee';ctx.textAlign='center';ctx.font='bold 10px system-ui';const cx=x+w/2,top=y+(s.type==='property'&&i>20&&i<30?18:6);
 if(ICON[s.type]&&!ic.ok){ctx.font='18px system-ui';ctx.fillText(ICON[s.type],cx,y+h/2-4);ctx.font='bold 10px system-ui'}
 const lines=wrap(s.name,cx,top+(ICON[s.type]?h/2+8-6:8),w-6,11);
 const price=s.price?'$'+s.price:s.percent?s.percent+'%':s.amount?'$'+s.amount:'';ctx.font='10px system-ui';ctx.fillStyle='#aaa';if(price)ctx.fillText(price,cx,y+h-(i>0&&i<10?20:6));
 if(pr&&pr.owner){const o=G.players.find(p=>p.id===pr.owner);ctx.strokeStyle=o.color;ctx.lineWidth=3;ctx.strokeRect(x+2,y+2,w-4,h-4);if(pr.mortgaged){ctx.fillStyle='#000a';ctx.fillRect(x+1,y+1,w-2,h-2);ctx.fillStyle='#fff';ctx.fillText('HIPOTECA',cx,y+h/2)}}}
function pips(v,x,y,s){ctx.fillStyle='#fff';ctx.beginPath();ctx.roundRect(x,y,s,s,10);ctx.fill();ctx.fillStyle='#222';const P={1:[[1,1]],2:[[0,0],[2,2]],3:[[0,0],[1,1],[2,2]],4:[[0,0],[2,0],[0,2],[2,2]],5:[[0,0],[2,0],[1,1],[0,2],[2,2]],6:[[0,0],[2,0],[0,1],[2,1],[0,2],[2,2]]};
 for(const[a,b]of P[v]){ctx.beginPath();ctx.arc(x+s*(.2+.3*a),y+s*(.2+.3*b),s*.07,0,7);ctx.fill()}}
function drawDie(v,x,y,s){const d=img('dice');if(d.ok)ctx.drawImage(d.im,(v-1)*d.im.height,0,d.im.height,d.im.height,x,y,s,s);else pips(v,x,y,s)}
function frame(){ctx.clearRect(0,0,W,W);const bg=img('board');if(bg.ok)ctx.drawImage(bg.im,0,0,W,W);else{ctx.fillStyle='#14121f';ctx.fillRect(0,0,W,W)}
 if(B){for(let i=0;i<40;i++)drawSquare(i);
  if(G&&G.phase!=='lobby'){const r=performance.now()<rollUntil,d=r?[1+(performance.now()/90|0)%6,1+(performance.now()/70|0)%6]:G.dice;drawDie(d[0],W/2-85,CN+40,70);drawDie(d[1],W/2+15,CN+40,70)}
  if(G)G.players.forEach((p,n)=>{if(p.bankrupt)return;const[x,y,w,h]=rect(shown[p.id]??p.pos),same=G.players.filter(q=>!q.bankrupt&&(shown[q.id]??q.pos)===(shown[p.id]??p.pos)),k=same.indexOf(p);
   const px=x+w/2+(k%3-1)*14,py=y+h/2+(Math.floor(k/3)-.3)*16+6,t=img('token_'+n);if(G.players[G.turn].id===p.id&&G.phase==='play'){ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(px,py,12,0,7);ctx.stroke()}
   if(t.ok)ctx.drawImage(t.im,px-14,py-14,28,28);else{ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(px,py,9,0,7);ctx.fill();ctx.strokeStyle='#000';ctx.lineWidth=1;ctx.stroke()}})}
 requestAnimationFrame(frame)}
setInterval(()=>{for(const id in walk)if(walk[id]>0){shown[id]=(shown[id]+1)%40;walk[id]--;snd('step')}},170);
function toast(m){const t=$('toast');t.textContent=m;t.style.opacity=1;clearTimeout(t._t);t._t=setTimeout(()=>t.style.opacity=0,2600)}
const act=a=>socket.emit('action',a,r=>r&&r.error&&toast(r.error));
socket.on('state',g=>{G=g;
 if(g.lastMove&&g.lastMove.seq!==lastMoveSeq){lastMoveSeq=g.lastMove.seq;if(!first){const m=g.lastMove;if(m.steps>0){shown[m.pid]=m.from;walk[m.pid]=m.steps}else{shown[m.pid]=m.to;walk[m.pid]=0}}}
 if(g.rollSeq!==lastRoll){lastRoll=g.rollSeq;if(!first){rollUntil=performance.now()+700;snd('dice')}}
 if(g.lastCard&&g.lastCard.seq!==lastCard){lastCard=g.lastCard.seq;if(!first){toast('🃏 '+g.lastCard.text);snd('card')}}
 if(g.lastEvent&&g.lastEvent.seq!==lastEv){lastEv=g.lastEvent.seq;if(!first)snd(g.lastEvent.type)}
 if(!first&&g.phase==='play'&&g.turn!==lastTurn&&g.players[g.turn].id===YOU)snd('turn');lastTurn=g.turn;
 g.players.forEach(p=>{if(!walk[p.id])shown[p.id]=p.pos});first=false;ui()});
function ui(){const g=G,me=g.players.find(p=>p.id===YOU),mt=g.phase==='play'&&g.players[g.turn].id===YOU;
 $('invite').innerHTML=`Invita con este link:<br><input readonly style="width:100%" value="${location.href}" onclick="this.select()">`;
 $('players').innerHTML=g.players.map((p,i)=>`<div class="pl ${g.phase==='play'&&g.turn===i?'turn':''} ${p.bankrupt?'out':''}"><i class=dot style="background:${p.color}"></i>${esc(p.name)}${p.id===YOU?' (tú)':''}${p.inJail?' ⛓️':''}${p.connected?'':' 💤'}<b>$${p.cash}</b></div>`).join('');
 let h='';const bt=(t,a,c='',d=false)=>`<button class="${c}" ${d?'disabled':''} onclick='act(${JSON.stringify(a)})'>${t}</button>`;
 if(g.phase==='lobby')h=YOU==='p0'?bt('▶ Iniciar partida',{type:'start'},'',g.players.length<2):'Esperando al anfitrión…';
 else if(g.phase==='ended')h=`🏆 Ganador: <b>${esc(g.players.find(p=>p.id===g.winner).name)}</b>`;
 else{const pb=g.pendingBuy&&g.pendingBuy.pid===YOU,db=g.debt&&g.debt.pid===YOU;
  if(mt&&g.canRoll&&!g.pendingBuy&&!g.debt){h+=bt(me.inJail?'🎲 Intentar dobles':'🎲 Tirar dados',{type:'roll'});if(me.inJail)h+=bt('Pagar $50',{type:'payJail'})}
  if(pb){const s=B.squares[g.pendingBuy.idx];h+=bt(`Comprar ${esc(s.name)} ($${s.price})`,{type:'buy'})+bt('No comprar',{type:'decline'},'red')}
  if(db)h+=bt(`Pagar deuda $${g.debt.amount}`,{type:'payDebt'},'',me.cash<g.debt.amount);
  if(mt&&!g.canRoll&&!g.pendingBuy&&!g.debt)h+=bt('Terminar turno',{type:'endTurn'});
    if(!mt&&!pb&&!db)h=`Turno de ${esc(g.players[g.turn].name)}… `+h}
 $('actions').innerHTML=h;$('bk').style.display=g.phase==='play'&&me&&!me.bankrupt?'block':'none';
 $('mine').innerHTML=g.phase==='lobby'?'':'<b>Mis propiedades</b>'+Object.keys(g.props).filter(i=>g.props[i].owner===YOU).map(i=>{const s=B.squares[i],p=g.props[i];
  return`<div class=r><span>${esc(s.name)} ${p.houses?(p.houses===5?'🏨':'🏠'.repeat(p.houses)):''}${p.mortgaged?' (hip.)':''}</span>${s.type==='property'?bt('+',{type:'build',idx:+i},'sm')+bt('−',{type:'sellHouse',idx:+i},'sm'):''}${bt(p.mortgaged?'Deship.':'Hip.',{type:p.mortgaged?'unmortgage':'mortgage',idx:+i},'sm')}</div>`}).join('')||'<br>Aún no tienes propiedades';
 $('log').innerHTML=g.log.map(esc).join('<br>');$('log').scrollTop=1e5}
cv.onclick=e=>{const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*W/r.height;
 for(let i=0;i<40;i++){const[a,b,w,h]=rect(i);if(x>=a&&x<a+w&&y>=b&&y<b+h){const s=B.squares[i],p=G&&G.props[i];let t=`<b>${esc(s.name)}</b>`;
  if(s.type==='property')t+=`<br>Precio $${s.price} · Casa $${s.houseCost}<br>Renta: ${s.rent.map((v,k)=>(k?['1 casa','2 casas','3 casas','4 casas','Hotel'][k-1]:'Base')+' $'+v).join(' · ')}<br>Hipoteca $${s.price/2}`;
  else if(s.price)t+=`<br>Precio $${s.price}<br>${s.type==='airport'?'Renta: $25 / $50 / $100 / $200 según cuántos aeropuertos tengas':'Renta: 4× o 10× los dados (1 o 2 servicios)'}`;
  if(p&&p.owner)t+=`<br>Dueño: ${esc(G.players.find(q=>q.id===p.owner).name)}`;$('info').innerHTML=t;break}}};
function join(name){socket.emit('join',{roomId,name,token:tok},r=>{if(r.error){alert(r.error);location.href='/';return}YOU=r.you;$('ov').style.display='none'})}
socket.on('connect',()=>{const n=localStorage.name;if(n&&B)join(n)});
$('go').onclick=()=>{const n=$('nm').value.trim()||'Jugador';localStorage.name=n;join(n)};
fetch('/board.json').then(r=>r.json()).then(b=>{B=b;if(localStorage.name&&socket.connected)join(localStorage.name);if(localStorage.name)$('ov').style.display='none'});
// ---- Sonidos: public/sounds/<pack>/<nombre>.wav|mp3|ogg · los packs se listan en public/sounds/packs.json ----
const NAMES=['dice','step','buy','rent','tax','salary','build','jail','card','bankrupt','win','turn'],EXT=['wav','mp3','ogg'];
let SND={},PACKS=[],pack=localStorage.pack||'deltarune',muted=localStorage.muted==='1',vol=(localStorage.vol??60)/100;
function loadPack(id){pack=id;localStorage.pack=id;SND={};NAMES.forEach(n=>{const o=SND[n]={ok:false,a:new Audio()};let k=0;o.a.addEventListener('canplaythrough',()=>o.ok=true);o.a.onerror=()=>{if(++k<EXT.length)o.a.src=`/sounds/${id}/${n}.${EXT[k]}`};o.a.src=`/sounds/${id}/${n}.${EXT[0]}`})}
function snd(n){const s=SND[n];if(muted||!s||!s.ok)return;const a=s.a.cloneNode();a.volume=vol;a.play().catch(()=>{})}
fetch('/sounds/packs.json').then(r=>r.json()).then(p=>{PACKS=p;if(!p.some(x=>x.id===pack))pack=p[0].id;loadPack(pack)}).catch(()=>loadPack(pack));
function openMenu(){$('pk').innerHTML=PACKS.map(p=>`<option value="${esc(p.id)}" ${p.id===pack?'selected':''}>${esc(p.name)}</option>`).join('');$('vol').value=vol*100;$('mut').checked=muted;$('menu').style.display='grid'}
function closeMenu(){$('menu').style.display='none'}
$('vol').oninput=e=>{vol=e.target.value/100;localStorage.vol=e.target.value};$('vol').onchange=()=>snd('buy');
$('mut').onchange=e=>{muted=e.target.checked;localStorage.muted=muted?'1':'0'};
$('pk').onchange=e=>{loadPack(e.target.value);setTimeout(()=>snd('buy'),500)};
frame();
