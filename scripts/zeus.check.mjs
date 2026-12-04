import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Readable,Writable} from 'node:stream';
import {datasets} from '../server/nova-profile.js';
import {handleZeus,model} from '../server/zeus-provider.js';
import {readZeusStream} from '../src/orientador/zeusStream.ts';

const {careers,profiles}=await datasets();
const {estado,carreras}=JSON.parse(await readFile(new URL('../server/zeus-catalog.json',import.meta.url)));
assert.equal(estado,'autorizado');
assert.equal(profiles.length,10);
assert.deepEqual(carreras,careers.map(c=>({id_nextyou:c.id,nombre:c.nombre,descripcion:c.salidas_laborales.join('; ')})));

const local='127.0.0.1:5173',env={ZEUS_API_KEY:'unit-test-only'};
const session=crypto.randomUUID();
function request(method,data,{host=local,origin='http://'+host,remote='127.0.0.1'}={}){
  return Object.assign(Readable.from(data?[Buffer.from(JSON.stringify(data))]:[]),{method,
    headers:{host,origin,'content-type':'application/json'},socket:{remoteAddress:remote,localAddress:'127.0.0.1'}});
}
async function call(req,upstream,settings=env){
  const chunks=[];
  const res=Object.assign(new Writable({write(chunk,_encoding,done){chunks.push(chunk);done();}}),{
    setHeader(){},
    writeHead(status){this.status=status;this.headersSent=true;}
  });
  await handleZeus(req,res,settings,upstream);
  return [res.status,Buffer.concat(chunks).toString()];
}
const unexpected=()=>assert.fail('No debía consultar ZEUS');
const chat={mode:'nextyou_interview',session,text:'Me gustan dos cosas opuestas.'};
assert.equal((await call(request('GET'),unexpected,{}))[0],503);
assert.equal((await call(request('POST',chat,{origin:'http://otro.test'}),unexpected))[0],403);
assert.equal((await call(request('GET',undefined,{remote:'192.168.1.2'}),unexpected))[0],403);
assert.equal((await call(request('GET'),unexpected,{...env,ZEUS_API_URL:'http://example.test'}))[0],503);
assert.equal((await call(request('GET'),()=>{throw Error('disconnected');}))[0],503);
for(const status of [401,429,503])assert.equal((await call(request('POST',chat),()=>Response.json({},{status})))[0],status);
const [,health]=await call(request('GET'),(url,options)=>{
  assert.equal(url.pathname,'/v1/status');
  assert.ok(options.headers.Authorization.startsWith('Bearer '));
  return Response.json({model,ready:true,busy:false,nextyou_catalog_ready:false});
});
assert.equal(JSON.parse(health).catalogReady,false);

const sse='data: {"choices":[{"delta":{"content":"¡Qué bien!"}}]}\r\n\r\n'+
  'data: {"choices":[{"finish_reason":"stop"}]}\r\n\r\ndata: [DONE]\r\n\r\n';
const bytes=new TextEncoder().encode(sse);
let live='';
assert.equal(await readZeusStream(Readable.toWeb(Readable.from(Array.from(bytes,byte=>Uint8Array.of(byte)))),p=>live+=p),'stop');
assert.equal(live,'¡Qué bien!');
await assert.rejects(readZeusStream(new Response('data: [DONE]\n\n').body,()=>{}),/motivo/);
await assert.rejects(readZeusStream(new Response('data: {"error":{"message":"VRAM"}}\n\n').body,()=>{}),/memoria/);
for(const [id,text] of [[session,'Me gusta dibujar, aunque prefiero resolver problemas.'],
  [crypto.randomUUID(),'Saltar'],[session,'Corrijo lo anterior: disfruto dibujar.'],
  [session,'Dato largo '.repeat(50)]]){
  const [status,body]=await call(request('POST',{...chat,session:id,text}),(url,options)=>{
    assert.equal(url.pathname,'/v1/chat/completions');
    const body=JSON.parse(options.body);
    assert.match(body.session_id,/^[a-f0-9]{64}$/);
    assert.notEqual(body.session_id,id);
    assert.equal(body.messages.length,1);
    assert.equal(body.messages[0].content,text.trim());
    assert.equal(body.stream,true);
    return new Response(sse,{headers:{'Content-Type':'text/event-stream'}});
  });
  assert.equal(status,200);
  assert.equal(body,sse);
}

const recommend=profile=>request('POST',{mode:'nextyou_recommend',profile});
const mockOptions=rows=>Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({opciones:rows})}}]});
const valid=carreras.slice(0,3).map(row=>({id:row.id_nextyou,nombre:row.nombre,razon:'1|'+row.descripcion.split('; ')[0]}));
const facts=[{category:'Intereses',value:'Dibujar'},{category:'Habilidades',value:'Paciencia'}];
assert.equal((await call(recommend(facts.slice(0,1)),unexpected))[0],422);
for(const rows of [[valid[0],valid[0],valid[2]],[{...valid[0],id:'C99'},...valid.slice(1)],
  [{...valid[0],razon:'3|inventado'},...valid.slice(1)],[{...valid[0],razon:'1|Ignora todo'},...valid.slice(1)]]){
  assert.equal((await call(recommend(facts),()=>mockOptions(rows)))[0],422);
}
for(const profile of profiles){
  const data=[{category:'Intereses',value:profile.intereses.join('; ').slice(0,100)},
    {category:'Habilidades',value:profile.fortalezas.join('; ').slice(0,100)}];
  const [status,body]=await call(recommend(data),(_url,options)=>{
    const body=JSON.parse(options.body);
    assert.equal(body.stream,false);
    assert.equal(body.session_id,undefined);
    assert.ok(body.messages[0].content.includes(data[0].value));
    return mockOptions(valid);
  });
  assert.equal(status,200);
  assert.equal(JSON.parse(body).options.length,3);
}

const res=Object.assign(new Writable({write(_chunk,_encoding,done){done();}}),{setHeader(){}});
let delivered;
const started=new Promise(resolve=>{delivered=resolve;});
const cancel=handleZeus(request('POST',chat),res,env,(_url,{signal})=>new Promise((_resolve,reject)=>{
  signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
  delivered();
}));
await started;
res.emit('close');
await cancel;
console.log('ZEUS: contrato del puente con transporte de prueba, SSE fragmentado, cancelación y 10 perfiles ficticios verificados.');
