import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {setTimeout as wait} from 'node:timers/promises';

const port=5184;
const site='http://127.0.0.1:'+port;
const server=await createServer({server:{host:'127.0.0.1',port,strictPort:true,watch:null}});
const playerA={},playerB={};
const session=crypto.randomUUID();
const marker='Faro Cobalto';
const question='¿Cómo se llama mi cuaderno ficticio? Si no te he dicho el nombre, responde «desconocido».';
async function call(player,body){
  const r=await fetch(site+'/api/nova-zeus',{method:'POST',headers:{Origin:site,'Content-Type':'application/json',
    ...(player.cookie?{Cookie:player.cookie}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(90000)});
  player.cookie??=r.headers.get('Set-Cookie')?.split(';')[0];
  return r;
}
const stream=async(player,text,sessionId=session)=>call(player,{mode:'nextyou_interview',session:sessionId,text,context:''});
async function consume(response){
  assert.equal(response.status,200);
  const frames=(await response.text()).split('\n').filter(x=>x.startsWith('data: ')&&x!=='data: [DONE]').map(x=>JSON.parse(x.slice(6)));
  const error=frames.find(f=>f.error)?.error;
  if(error)throw Error(error.message);
  return frames.map(x=>x.choices?.[0]?.delta?.content??'').join('');
}
const erase=player=>call(player,{action:'delete',session});
const mentions=text=>text.toLowerCase().includes(marker.toLowerCase());
try{
  await server.listen();
  assert.equal((await erase({})).status,409);
  assert.ok(mentions(await consume(await stream(playerA,'El nombre de mi cuaderno ficticio es '+marker+'. Repítelo.'))));
  await consume(await stream(playerB,'Hola, hagamos una entrevista ficticia.',crypto.randomUUID()));
  assert.equal((await erase(playerB)).status,200);
  assert.ok(mentions(await consume(await stream(playerA,question))));
  const pending=await stream(playerA,'Enumera 50 actividades que podría hacer con mi cuaderno ficticio.');
  assert.equal(pending.status,200);
  const first=pending.body.getReader();
  const initial=await first.read();
  assert.equal(initial.done,false);
  assert.equal((await erase(playerA)).status,200);
  let wire=new TextDecoder().decode(initial.value);
  for(;;){
    const chunk=await first.read();
    if(chunk.done)break;
    wire+=new TextDecoder().decode(chunk.value);
  }
  assert.match(wire,/"code": 409/);
  let available=false;
  for(let i=0;i<50;i++){
    const r=await fetch(site+'/api/nova-zeus');
    if((await r.json()).busy===false){available=true;break;}
    await wait(100);
  }
  assert.ok(available);
  const after=await consume(await stream(playerA,question));
  assert.ok(!mentions(after));
  assert.equal((await erase(playerA)).status,200);
  assert.equal((await erase(playerA)).status,200);
  console.log(JSON.stringify({ownership:true,idempotent:true,cancelledWith409:true,released:true,markerRecoveredAfterDelete:false,after}));
}finally{await server.close();}
