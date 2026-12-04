import assert from 'node:assert/strict';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {setTimeout as wait} from 'node:timers/promises';
import {createGateway} from '../server/zeus-gateway.js';
import {createBetaHandler} from '../api/nova-zeus.js';
import {readZeusStream} from '../src/orientador/zeusStream.ts';

const secret=n=>randomBytes(n).toString('hex');
const codes=[secret(24),secret(24)];
const env={
 ZEUS_GATEWAY_TOKEN:secret(32),ZEUS_API_KEY:process.env.ZEUS_BETA_TEST_REAL==='1'?process.env.ZEUS_API_KEY:secret(32),
 ZEUS_BETA_COOKIE_KEY:secret(32),NEXTYOU_ZEUS_BETA:'enabled',NEXTYOU_BETA_ORIGIN:'https://nextyou-beta.example',
 ZEUS_GATEWAY_ORIGIN:'https://zeus-beta.ngrok-free.dev',
 ZEUS_BETA_INVITE_HASHES:JSON.stringify(Object.fromEntries(codes.map((code,i)=>['beta0'+(i+1),createHash('sha256').update(code).digest('hex')])))
};
const live=process.env.ZEUS_BETA_TEST_REAL==='1';
let now=Date.now(),hold=false,release,block;
const history=new Map(),scopes=[];
const fake=async(url,options)=>{
 assert.equal(options.headers.Authorization,'Bearer '+env.ZEUS_API_KEY);
 if(url.pathname==='/v1/status')return Response.json({ready:true,busy:hold,model:'gguf:Qwen3-4B-Instruct-2507-Q4_K_M',nextyou_catalog_ready:true});
 if(options.method==='DELETE'){
  assert.match(url.pathname,/^\/v1\/sessions\/[a-f0-9]{64}$/);
  history.delete(url.pathname.split('/').at(-1));return Response.json({deleted:true});
 }
 const body=JSON.parse(options.body);
 if(body.mode==='nextyou_recommend'){
  const options=[
   {id:'C01',nombre:'Ingeniería de Sistemas',razon:'1|Desarrollo de software'},
   {id:'C27',nombre:'Desarrollo de Software',razon:'1|Programación'},
   {id:'C30',nombre:'Diseño y Desarrollo Web',razon:'1|Maquetación'}
  ];
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({opciones:options})}}]});
 }
 assert.ok(['general','nextyou_interview'].includes(body.mode));
 assert.equal(body.knowledge,undefined);
 scopes.push(body.session_id);
 const content=history.get(body.session_id)??body.messages[0].content;
 history.set(body.session_id,content);
 const end='data: {"choices":[{"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n';
 const encoder=new TextEncoder();
 return new Response(new ReadableStream({async start(stream){
  stream.enqueue(encoder.encode('data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n\n'));
  if(hold){await block;}
  stream.enqueue(encoder.encode(end));stream.close();
 }}),{headers:{'Content-Type':'text/event-stream'}});
};
const listen=async server=>{await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});return 'http://127.0.0.1:'+server.address().port;};
const gateway=createGateway(env,live?fetch:fake,()=>now);
const gatewayUrl=await listen(gateway);
const handler=createBetaHandler(env,(url,options)=>{
 assert.equal(url.href,env.ZEUS_GATEWAY_ORIGIN+'/beta/nova');
 return fetch(gatewayUrl+url.pathname,options);
},()=>now);
const proxy=createServer((req,res)=>{
 req.headers.host=req.headers['x-test-host']??'nextyou-beta.example';
 delete req.headers['x-test-host'];
 return handler(req,res);
});
const proxyUrl=await listen(proxy);
const raw=async(base,path,method='GET',body,headers={},signal)=>fetch(base+path,{
 method,headers:{...(body?{'Content-Type':'application/json'}:{}),...headers},
 body:body?JSON.stringify(body):undefined,signal,redirect:'manual'
});
const publicHeaders={Origin:env.NEXTYOU_BETA_ORIGIN};
const serviceHeaders={Authorization:'Bearer '+env.ZEUS_GATEWAY_TOKEN,'X-NextYou-Beta-User':'beta01'};
const call=(body,cookie,headers={},signal)=>raw(proxyUrl,'/api/nova-zeus',body?'POST':'GET',body,{...publicHeaders,...(cookie?{Cookie:cookie}:{}),...headers},signal);
async function login(i){
 const result=await call({action:'login',invitation:codes[i]});
 assert.equal(result.status,200);
 const set=result.headers.get('set-cookie');
 for(const flag of ['HttpOnly','Secure','SameSite=Strict'])assert.ok(set.includes(flag));
 return set.split(';')[0];
}
async function text(response){
 assert.equal(response.status,200,await (response.ok?Promise.resolve(''):response.text()));
 let content='';
 const finish=await readZeusStream(response.body,chunk=>content+=chunk);
 assert.equal(finish,'stop');
 return content;
}
try{
 assert.equal((await raw(gatewayUrl,'/')).status,404);
 for(const path of ['/api/platform','/api/knowledge','/v1/status','/v1/chat/completions','/beta/nova?admin=true','/beta/nova/']){
  assert.equal((await raw(gatewayUrl,path,'GET',undefined,serviceHeaders)).status,404);
 }
 assert.equal((await raw(gatewayUrl,'/beta/nova')).status,401);
 assert.equal((await raw(gatewayUrl,'/beta/nova','GET',undefined,{...serviceHeaders,'X-NextYou-Beta-User':'beta11'})).status,403);
 assert.equal((await raw(gatewayUrl,'/beta/nova','GET',undefined,{...serviceHeaders,Origin:'https://another.example'})).status,403);
 assert.equal((await call()).status,401);
 assert.equal((await call(undefined,undefined,{'X-Test-Host':'other.example'})).status,403);
 assert.equal((await call({action:'login',invitation:codes[0]},undefined,{Origin:'https://another.example'})).status,403);
 assert.equal((await call({action:'login',invitation:secret(24)})).status,401);
 const a=await login(0),b=await login(1);
 assert.equal((await call(undefined,a.slice(0,-1)+(a.endsWith('a')?'b':'a'))).status,401);
 const statusA=await call(undefined,a),statusB=await call(undefined,b);
 assert.equal(statusA.status,200);
 assert.notEqual((await statusA.json()).betaSession,(await statusB.json()).betaSession);
 const session=randomUUID(),turn={mode:'nextyou_interview',session,text:'Mi cuaderno ficticio se llama Faro Granate. Repite su nombre.'};
 assert.equal((await call({...turn,knowledge:true},a)).status,400);
 assert.equal((await call({...turn,mode:'nextyou_semantic'},a)).status,400);
 assert.equal((await call({...turn,text:'a'.repeat(9000)},a)).status,413);
 const first=await text(await call(turn,a));
 assert.match(first,/Faro Granate/i);
 const ask={...turn,text:'¿Cómo se llama mi cuaderno? Si no lo mencioné, responde desconocido.'};
 assert.equal((await call({action:'delete',session},b)).status,200);
 assert.match(await text(await call(ask,a)),/Faro Granate/i);
 assert.doesNotMatch(await text(await call(ask,b)),/Faro Granate/i);
 assert.equal((await call({action:'delete',session},a)).status,200);
 assert.doesNotMatch(await text(await call(ask,a)),/Faro Granate/i);
 await call({action:'delete',session},b);
 const recommended=await call({mode:'nextyou_recommend',profile:[{category:'Intereses',value:'tecnología, programar y videojuegos'},{category:'Habilidades',value:'lógica y paciencia'}]},b);
 const recommendations=await recommended.json();
 assert.equal(recommended.status,200,recommendations.error);
 assert.equal(new Set(recommendations.options.map(row=>row.id)).size,3);
 await call({action:'delete',session},a);
 if(!live){
  assert.notEqual(scopes[0],session);
  assert.notEqual(scopes[0],scopes[2]);
  hold=true;block=new Promise(resolve=>{release=resolve;});
  now+=60000;
  const opened=await call({...turn,session:randomUUID()},a);
  assert.equal(opened.status,200);
  const parallel=await call({...turn,session:randomUUID()},b);
  assert.equal(parallel.status,429);
  hold=false;release();
  await text(opened);
  for(let i=0;i<2;i++)await text(await call({...turn,session:randomUUID()},a));
  assert.equal((await call({...turn,session:randomUUID()},a)).status,429);
  for(let i=0;i<8;i++)await call({mode:'forbidden'},a);
  assert.equal((await call({mode:'forbidden'},a)).status,429);
 }
 now+=9*60*60*1000;
 assert.equal((await call(undefined,a)).status,401);
 console.log(live?'ZEUS real: autenticación, SSE y borrado aislado desde ambas capas locales.':
  'Transporte de prueba: rutas privadas, origen, invitaciones, sesión, SSE, concurrencia, cuota y caducidad comprobados.');
}finally{
 if(hold){hold=false;release();}
 proxy.closeAllConnections();gateway.closeAllConnections();
 await Promise.all([new Promise(resolve=>proxy.close(resolve)),new Promise(resolve=>gateway.close(resolve))]);
}
