import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dailyBudget} from './zeus-daily-budget.js';
import {handleZeus} from './zeus-provider.js';
import {betaIdentity,json,readBody,sameSecret,strong} from './zeus-beta-common.js';

export function createGateway(env=process.env,fetchZeus=fetch,now=Date.now,budget=dailyBudget(env.ZEUS_DAILY_GENERATION_LIMIT,now)){
  if(!strong(env.ZEUS_GATEWAY_TOKEN)||!env.ZEUS_API_KEY||sameSecret(env.ZEUS_GATEWAY_TOKEN,env.ZEUS_API_KEY))
    throw Error('Configura ZEUS_GATEWAY_TOKEN independiente y ZEUS_API_KEY en el entorno local.');
  const counters=new Map(),leases=new Map();
  let inFlight=null,reading=0;
  const window=()=>Math.floor(now()/60000);
  function allowed(key,max){
    const minute=window(),slot=counters.get(key);
    if(!slot||slot.minute!==minute){counters.set(key,{minute,count:1});return true;}
    return ++slot.count<=max;
  }
  const reject=(res,status,error)=>json(res,status,{error},status===429?{'Retry-After':'5'}:{});
  async function dispatch(req,res){
    if(req.url!=='/beta/nova')return reject(res,404,'Ruta no disponible.');
    if(!['GET','POST'].includes(req.method))return reject(res,405,'Método no permitido.');
    if(req.headers.origin||req.headers.cookie)return reject(res,403,'Solo se acepta conexión entre servidores.');
    if(!sameSecret(req.headers.authorization,'Bearer '+env.ZEUS_GATEWAY_TOKEN))return reject(res,401,'Acceso no autorizado.');
    const owner=req.headers['x-nextyou-beta-user'], network=req.headers['x-nextyou-beta-network'];
    if(!betaIdentity(owner)||!betaIdentity(network))return reject(res,403,'Sesión o red no autorizada.');
    const minute=window(),post=req.method==='POST';
    for(const [key,value] of counters){if(value.minute!==minute)counters.delete(key);}
    if(!allowed('global:'+req.method,post?30:100)||
       !allowed('network:'+network+':'+req.method,post?16:35)||
       !allowed('owner:'+owner+':'+req.method,post?8:20))
      return reject(res,429,'Límite de solicitudes de ZEUS.');
    if(req.method==='GET')return handleZeus(req,res,env,fetchZeus,owner);
    if(reading>=4)return reject(res,429,'ZEUS está ocupado.');
    let raw;
    reading++;
    try{raw=await readBody(req,8192);}finally{reading--;}
    let body;
    try{body=JSON.parse(raw);}catch{return reject(res,400,'Solicitud inválida.');}
    if(!body||typeof body!=='object'||Array.isArray(body))return reject(res,400,'Solicitud inválida.');
    const generating=body.action!=='delete';
    if(generating&&!['general','nextyou_interview','nextyou_recommend'].includes(body.mode))
      return reject(res,400,'Modo no disponible.');
    if(generating&&inFlight)return reject(res,429,'Solo se admite una generación de ZEUS a la vez.');
    const scoped=(!generating||['general','nextyou_interview'].includes(body.mode))&&
      typeof body.session==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(body.session);
    if((!generating||['general','nextyou_interview'].includes(body.mode))&&!scoped)return reject(res,400,'Sesión inválida.');
    for(const [key,sessions] of leases){
      for(const [id,expires] of sessions){if(expires<=now())sessions.delete(id);}
      if(!sessions.size&&inFlight?.owner!==key)leases.delete(key);
    }
    const owned=leases.get(owner)??new Map();
    leases.set(owner,owned);
    if(scoped&&generating&&!owned.has(body.session)&&owned.size>=3){
      const [oldest]=[...owned].reduce((earliest,lease)=>lease[1]<earliest[1]?lease:earliest);
      return json(res,429,{error:'Alcanzaste el máximo de tres sesiones activas.',
        code:'SESSION_LIMIT',oldestSession:oldest},{'Retry-After':'5'});
    }
    if(generating){
      const retry=budget.reserve();
      if(retry)return json(res,429,{error:'Se agotó el límite diario de ZEUS.',retryAfter:retry},{'Retry-After':String(retry)});
    }
    const turn=generating?{owner,session:body.session,deleted:false}:null;
    if(turn)inFlight=turn;
    const request=Object.assign(Readable.from([Buffer.from(raw)]),{headers:req.headers,method:req.method,socket:req.socket});
    try{await handleZeus(request,res,env,fetchZeus,owner);}
    finally{
      if(turn)inFlight=null;
      if(scoped&&res.headersSent&&res.statusCode===200){
        if(turn&&!turn.deleted)owned.set(body.session,now()+30*60*1000);
        if(!generating){
          owned.delete(body.session);
          if(inFlight?.owner===owner&&inFlight.session===body.session)inFlight.deleted=true;
        }
      }
    }
  }
  return createServer({headersTimeout:5000,requestTimeout:10000,connectionsCheckingInterval:2000,keepAliveTimeout:2000},(req,res)=>{
    dispatch(req,res).catch(error=>{
      if(!res.headersSent&&!res.destroyed)reject(res,error.status??503,error.status?error.message:'Puerta de enlace no disponible.');
      else if(!res.writableEnded)res.end();
    });
  });
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const dailyFile=fileURLToPath(new URL('../.zeus-beta/daily-usage.json',import.meta.url));
  const server=createGateway(process.env,fetch,Date.now,dailyBudget(process.env.ZEUS_DAILY_GENERATION_LIMIT,Date.now,dailyFile));
  server.listen(8790,'127.0.0.1',()=>console.log('ZEUS Beta · http://127.0.0.1:8790'));
}
