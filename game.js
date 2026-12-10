// Motor del juego: TODAS las reglas viven aquí (el servidor es la única fuente de verdad).
const B=require('./board.json'),CARDS=require('./cards'),S=B.settings,SQ=B.squares;
const COL=['#e74c3c','#3498db','#2ecc71','#f1c40f','#9b59b6','#e67e22','#1abc9c','#ff6fb5'];
const rnd=n=>Math.floor(Math.random()*n),err=error=>({error}),ok={ok:true};
const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
function create(){const props={};SQ.forEach(s=>{if(['property','airport','utility'].includes(s.type))props[s.i]={owner:null,houses:0,mortgaged:false}});
 return{phase:'lobby',players:[],turn:0,dice:[1,1],rollSeq:0,canRoll:false,doubles:0,props,pendingBuy:null,debt:null,winner:null,log:[],lastMove:null,lastCard:null,moveSeq:0,cardSeq:0,moves:[],events:[],rollAnim:1,trades:[],tradeSeq:0,_decks:null}}
const log=(g,m)=>{g.log.push(m);if(g.log.length>60)g.log.shift()};
const ev=(g,type,pid)=>{g.evSeq=(g.evSeq||0)+1;g.events.push({seq:g.evSeq,type,pid});if(g.events.length>12)g.events.shift()};
const pl=(g,id)=>g.players.find(p=>p.id===id),cur=g=>g.players[g.turn];
const myTurn=(g,id)=>g.phase==='play'&&cur(g).id===id;
const grp=i=>SQ.filter(s=>s.group&&s.group===SQ[i].group);
const owns=(g,o,i)=>grp(i).every(s=>g.props[s.i].owner===o);
const count=(g,o,t)=>SQ.filter(s=>s.type===t&&g.props[s.i].owner===o).length;
function rentOf(g,i){const s=SQ[i],pr=g.props[i],o=pr.owner;
 if(s.type==='airport')return S.airportRent[count(g,o,'airport')-1];
 if(s.type==='utility')return (g.dice[0]+g.dice[1])*S.utilityMult[count(g,o,'utility')-1];
 let r=s.rent[pr.houses];if(pr.houses===0&&owns(g,o,i))r*=2;return r}
function charge(g,p,amt,to){ // paga o genera deuda
 if(g.debt&&g.debt.pid===p.id){g.debt.amount+=amt;return}
 if(p.cash>=amt){p.cash-=amt;if(to)pl(g,to).cash+=amt}
 else{g.debt={pid:p.id,amount:amt,to};log(g,`⚠️ ${p.name} debe $${amt}. Debe vender/hipotecar o declararse en bancarrota`)}}
function jail(g,p){g.moves.push({pid:p.id,from:p.pos,to:S.jailPos,steps:0});p.pos=S.jailPos;p.inJail=true;p.jailTurns=0;g.canRoll=false;g.doubles=0;ev(g,'jail',p.id);log(g,`🚔 ${p.name} va a prisión`)}
function move(g,p,steps){const from=p.pos,to=(from+steps+40)%40;
 if(steps>0&&to<from){p.cash+=S.salary;log(g,`💰 ${p.name} cobra $${S.salary} por pasar por START`);ev(g,'salary',p.id)}
 p.pos=to;g.moves.push({pid:p.id,from,to,steps});land(g,p)}
const goTo=(g,p,t)=>{const s=(t-p.pos+40)%40;if(s)move(g,p,s)};
function land(g,p){const s=SQ[p.pos];log(g,`${p.name} cae en ${s.name}`);
 if(['property','airport','utility'].includes(s.type)){const pr=g.props[p.pos];
  if(!pr.owner){if(p.cash>=s.price)g.pendingBuy={pid:p.id,idx:p.pos};else log(g,`${p.name} no tiene dinero para comprarla`)}
  else if(pr.owner!==p.id&&!pr.mortgaged){const r=rentOf(g,p.pos);log(g,`${p.name} paga $${r} de renta a ${pl(g,pr.owner).name}`);ev(g,'rent',p.id);charge(g,p,r,pr.owner)}}
 else if(s.type==='tax'){const a=s.percent?Math.floor(p.cash*s.percent/100):s.amount;log(g,`${p.name} paga $${a} de impuesto`);ev(g,'tax',p.id);charge(g,p,a,null)}
 else if(s.type==='treasure'||s.type==='surprise')draw(g,p,s.type);
 else if(s.type==='gotojail')jail(g,p)}
function draw(g,p,kind){const d=g._decks[kind],c=d.l[d.i++%d.l.length];log(g,`🃏 ${c.t}`);g.lastCard={seq:++g.cardSeq,pid:p.id,kind,text:c.t};
 const oth=g.players.filter(x=>x!==p&&!x.bankrupt);
 if(c.k==='money'){c.v>0?p.cash+=c.v:charge(g,p,-c.v,null)}
 else if(c.k==='to')goTo(g,p,c.v);else if(c.k==='back')move(g,p,-c.v);
 else if(c.k==='airport')goTo(g,p,[5,15,25,35].find(x=>x>p.pos)??5);
 else if(c.k==='jail')jail(g,p);
 else if(c.k==='collect')oth.forEach(o=>{const a=Math.min(o.cash,c.v);o.cash-=a;p.cash+=a});
 else if(c.k==='pay')oth.forEach(o=>{const a=Math.min(p.cash,c.v);p.cash-=a;o.cash+=a})}
function nextTurn(g){g.doubles=0;do{g.turn=(g.turn+1)%g.players.length}while(cur(g).bankrupt);g.canRoll=true;log(g,`— Turno de ${cur(g).name} —`)}
function addPlayer(g,name,token){if(g.phase!=='lobby')return err('La partida ya empezó');if(g.players.length>=8)return err('Sala llena');
 const n=g.players.length,player={id:'p'+n,token,name:(name||'Jugador').slice(0,14),color:COL[n],cash:S.startCash,pos:0,inJail:false,jailTurns:0,bankrupt:false,connected:true};
 g.players.push(player);return{player}}
const owned=(g,pid,a)=>{const pr=g.props[a.idx];return pr&&pr.owner===pid?pr:null};
function tradeErr(g,t){const a=pl(g,t.from),b=pl(g,t.to);if(!a||!b||a.bankrupt||b.bankrupt)return'Jugador no disponible';
 if(!t.give.cash&&!t.get.cash&&!t.give.props.length&&!t.get.props.length)return'La oferta está vacía';
 if(a.cash<t.give.cash)return`${a.name} no tiene $${t.give.cash}`;if(b.cash<t.get.cash)return`${b.name} no tiene $${t.get.cash}`;
 for(const[o,l]of[[t.from,t.give.props],[t.to,t.get.props]])for(const i of l){const pr=g.props[i];if(!pr||pr.owner!==o)return'Propiedad inválida';
  if(SQ[i].group&&grp(i).some(s=>g.props[s.i].houses>0))return`Vende las casas de ${SQ[i].name} antes de tradearla`}
 return null}
const A={
 start(g,pid){if(g.phase!=='lobby'||pid!=='p0')return err('Solo el anfitrión puede iniciar');if(g.players.length<2)return err('Mínimo 2 jugadores');
  g._decks={treasure:{l:shuf(CARDS.treasure),i:0},surprise:{l:shuf(CARDS.surprise),i:0}};g.phase='play';g.turn=0;g.canRoll=true;log(g,`🎲 ¡Comienza la partida! Turno de ${cur(g).name}`);return ok},
 roll(g,pid){if(!myTurn(g,pid))return err('No es tu turno');if(!g.canRoll)return err('Ya tiraste');if(g.debt||g.pendingBuy)return err('Resuelve lo pendiente');
  const p=cur(g),d=[1+rnd(6),1+rnd(6)],dbl=d[0]===d[1],sum=d[0]+d[1];g.dice=d;g.rollSeq++;g.moves=[];g.rollAnim=1+rnd(10);
  if(p.inJail){
   if(dbl){p.inJail=false;p.jailTurns=0;g.canRoll=false;log(g,`${p.name} sale de prisión con dobles`);move(g,p,sum)}
   else if(++p.jailTurns>=S.maxJailTurns){p.inJail=false;p.jailTurns=0;g.canRoll=false;log(g,`${p.name} paga $${S.jailFine} y sale`);charge(g,p,S.jailFine,null);move(g,p,sum)}
   else{g.canRoll=false;log(g,`${p.name} no sacó dobles (${p.jailTurns}/${S.maxJailTurns})`)}
   return ok}
  if(dbl&&++g.doubles>=3){log(g,`${p.name} sacó 3 dobles seguidos`);jail(g,p);return ok}
  g.canRoll=dbl;if(dbl)log(g,`${p.name} sacó dobles`);move(g,p,sum);return ok},
 buy(g,pid){const b=g.pendingBuy,p=pl(g,pid);if(!b||b.pid!==pid)return err('Nada que comprar');const s=SQ[b.idx];if(p.cash<s.price)return err('Dinero insuficiente');
  p.cash-=s.price;g.props[b.idx].owner=pid;g.pendingBuy=null;log(g,`🏠 ${p.name} compra ${s.name} por $${s.price}`);ev(g,'buy',pid);return ok},
 decline(g,pid){if(!g.pendingBuy||g.pendingBuy.pid!==pid)return err('Nada que rechazar');g.pendingBuy=null;return ok},
 payJail(g,pid){const p=pl(g,pid);if(!myTurn(g,pid)||!p.inJail||!g.canRoll)return err('No puedes');if(p.cash<S.jailFine)return err('Dinero insuficiente');
  p.cash-=S.jailFine;p.inJail=false;p.jailTurns=0;log(g,`${p.name} paga $${S.jailFine} para salir`);return ok},
 endTurn(g,pid){if(!myTurn(g,pid))return err('No es tu turno');if(g.canRoll)return err('Aún debes tirar');if(g.pendingBuy||g.debt)return err('Resuelve lo pendiente');nextTurn(g);return ok},
 payDebt(g,pid){const d=g.debt,p=pl(g,pid);if(!d||d.pid!==pid)return err('No tienes deudas');if(p.cash<d.amount)return err('Aún no te alcanza: vende o hipoteca');
  p.cash-=d.amount;if(d.to)pl(g,d.to).cash+=d.amount;g.debt=null;return ok},
 bankrupt(g,pid){const p=pl(g,pid);if(!p||p.bankrupt)return err('No puedes');const cr=g.debt&&g.debt.pid===pid?g.debt.to:null;
  for(const i in g.props){const pr=g.props[i];if(pr.owner!==pid)continue;pr.houses=0;if(cr)pr.owner=cr;else{pr.owner=null;pr.mortgaged=false}}
  if(cr)pl(g,cr).cash+=p.cash;p.cash=0;p.bankrupt=true;g.trades=g.trades.filter(t=>t.from!==pid&&t.to!==pid);if(g.debt&&g.debt.pid===pid)g.debt=null;if(g.pendingBuy&&g.pendingBuy.pid===pid)g.pendingBuy=null;
  log(g,`💀 ${p.name} se declara en bancarrota`);ev(g,'bankrupt',pid);const alive=g.players.filter(x=>!x.bankrupt);
  if(alive.length===1){g.phase='ended';g.winner=alive[0].id;ev(g,'win',alive[0].id);log(g,`🏆 ¡${alive[0].name} gana!`)}else if(cur(g).id===pid)nextTurn(g);return ok},
 build(g,pid,a){const pr=owned(g,pid,a),s=SQ[a.idx],p=pl(g,pid);if(!pr||s.type!=='property')return err('No puedes construir ahí');const G=grp(a.idx);
  if(!owns(g,pid,a.idx))return err('Necesitas todo el grupo de color');if(G.some(x=>g.props[x.i].mortgaged))return err('Hay una propiedad hipotecada en el grupo');
  if(pr.houses>=5)return err('Máximo nivel');if(pr.houses>Math.min(...G.map(x=>g.props[x.i].houses)))return err('Construye parejo en el grupo');
  if(p.cash<s.houseCost)return err('Dinero insuficiente');p.cash-=s.houseCost;pr.houses++;log(g,`🔨 ${p.name} construye en ${s.name} (nivel ${pr.houses})`);ev(g,'build',pid);return ok},
 sellHouse(g,pid,a){const pr=owned(g,pid,a),s=SQ[a.idx];if(!pr||!pr.houses)return err('No hay casas');
  if(pr.houses<Math.max(...grp(a.idx).map(x=>g.props[x.i].houses)))return err('Vende parejo en el grupo');pl(g,pid).cash+=s.houseCost/2;pr.houses--;return ok},
 mortgage(g,pid,a){const pr=owned(g,pid,a),s=SQ[a.idx];if(!pr||pr.mortgaged)return err('No puedes');
  if(s.group&&grp(a.idx).some(x=>g.props[x.i].houses>0))return err('Vende primero las casas del grupo');pl(g,pid).cash+=s.price/2;pr.mortgaged=true;return ok},
 unmortgage(g,pid,a){const pr=owned(g,pid,a),s=SQ[a.idx],p=pl(g,pid);if(!pr||!pr.mortgaged)return err('No está hipotecada');
  const c=Math.ceil(s.price/2*1.1);if(p.cash<c)return err(`Necesitas $${c}`);p.cash-=c;pr.mortgaged=false;return ok},
 tradeOffer(g,pid,a){const me=pl(g,pid),to=pl(g,a.to);if(!to||to.bankrupt||a.to===pid)return err('Jugador inválido');
  const cl=x=>({cash:Math.max(0,Math.floor(+(x&&x.cash)||0)),props:[...new Set(((x&&x.props)||[]).map(Number))].slice(0,30)});
  const t={id:++g.tradeSeq,from:pid,to:a.to,give:cl(a.give),get:cl(a.get)},e=tradeErr(g,t);if(e)return err(e);
  if(g.trades.filter(x=>x.from===pid).length>=3)return err('Ya tienes 3 ofertas pendientes');
  g.trades.push(t);log(g,`🤝 ${me.name} le propone un trato a ${to.name}`);ev(g,'trade',pid);return ok},
 tradeAccept(g,pid,a){const t=g.trades.find(x=>x.id===a.id);if(!t||t.to!==pid)return err('Oferta inválida');const e=tradeErr(g,t);if(e)return err(e);
  const x=pl(g,t.from),y=pl(g,t.to);x.cash+=t.get.cash-t.give.cash;y.cash+=t.give.cash-t.get.cash;
  t.give.props.forEach(i=>g.props[i].owner=t.to);t.get.props.forEach(i=>g.props[i].owner=t.from);
  g.trades=g.trades.filter(q=>q!==t);log(g,`🤝 ${y.name} acepta el trato de ${x.name}`);ev(g,'trade',pid);return ok},
 tradeReject(g,pid,a){const t=g.trades.find(x=>x.id===a.id);if(!t||(t.to!==pid&&t.from!==pid))return err('Oferta inválida');
  g.trades=g.trades.filter(q=>q!==t);log(g,t.to===pid?`${pl(g,pid).name} rechaza el trato de ${pl(g,t.from).name}`:`${pl(g,pid).name} cancela su oferta`);return ok}};
function act(g,pid,a){const f=A[a&&a.type];if(!f||!Object.hasOwn(A,a.type))return err('Acción inválida');if(a.type!=='start'&&g.phase!=='play')return err('La partida no está en curso');return f(g,pid,a)}
const view=g=>{const{_decks,...r}=g;return{...r,players:g.players.map(({token,...p})=>p)}};
module.exports={create,addPlayer,act,view};
