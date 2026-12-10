const express=require('express'),http=require('http'),path=require('path'),{Server}=require('socket.io'),game=require('./game');
const app=express(),server=http.createServer(app),io=new Server(server),rooms=new Map(),PORT=process.env.PORT||3000;
app.use(express.static(path.join(__dirname,'public')));
app.get('/board.json',(q,r)=>r.sendFile(path.join(__dirname,'board.json')));
app.get('/sala/:id',(q,r)=>r.sendFile(path.join(__dirname,'public','game.html')));
app.get('/api/crear',(q,r)=>{let id;do id=Math.random().toString(36).slice(2,7);while(rooms.has(id));rooms.set(id,game.create());r.json({id})});
const push=id=>io.to(id).emit('state',game.view(rooms.get(id)));
io.on('connection',s=>{let room=null,pid=null;
 s.on('join',({roomId,name,token},cb)=>{const g=rooms.get(roomId);if(!g)return cb({error:'La sala no existe'});
  let p=g.players.find(x=>x.token===token);if(!p){const r=game.addPlayer(g,name,token);if(r.error)return cb(r);p=r.player}
  p.connected=true;room=roomId;pid=p.id;s.join(roomId);cb({ok:true,you:p.id});push(roomId)});
 s.on('action',(a,cb)=>{const g=rooms.get(room);if(!g||!pid)return;const r=game.act(g,pid,a);if(r&&r.error)return cb&&cb(r);push(room);cb&&cb({ok:true})});
 s.on('disconnect',()=>{const g=rooms.get(room);if(!g)return;const p=g.players.find(x=>x.id===pid);if(p){p.connected=false;push(room)}})});
server.listen(PORT,()=>console.log(`Juego en http://localhost:${PORT}`));
