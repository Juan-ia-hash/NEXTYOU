import {createHash,createHmac,randomBytes} from 'node:crypto';
import {isIP} from 'node:net';
import {pipeline} from 'node:stream/promises';
import {betaIdentity,json,readBody,sameSecret,strong} from '../server/zeus-beta-common.js';

const cookieName='__Host-nextyou_zeus';
const ttl=8*60*60;
const cookie=(value,maxAge)=>cookieName+'='+value+'; Path=/; Max-Age='+maxAge+'; HttpOnly; Secure; SameSite=Strict';
const digest=value=>createHash('sha256').update(value).digest('hex');
const sign=(key,user,expiry)=>createHmac('sha256',key).update('session:'+user+':'+expiry).digest('hex');

function inspectOrigin(value,key,issues,acceptHost){
  if(!value){issues.push(key+'_MISSING');return;}
  let address;
  try{address=new URL(value);}catch{issues.push(key+'_INVALID_URL');return;}
  if(address.protocol!=='https:'||address.port||value!==address.origin){
    issues.push(key+'_NOT_EXACT_HTTPS_ORIGIN');return;
  }
  if(!acceptHost(address.hostname)){issues.push(key+'_HOST_NOT_ALLOWED');return;}
  return address;
}

function settings(env){
  const issues=[];
  if(env.NEXTYOU_ZEUS_BETA!=='enabled')
    issues.push(!env.NEXTYOU_ZEUS_BETA||env.NEXTYOU_ZEUS_BETA==='disabled'?'REMOTE_DISABLED':'ENABLE_FLAG_INVALID');
  if(env.VERCEL_ENV!=='production')
    issues.push(env.VERCEL_ENV?'VERCEL_ENV_NOT_PRODUCTION':'VERCEL_ENV_MISSING');
  for(const key of ['ZEUS_GATEWAY_TOKEN','ZEUS_BETA_COOKIE_KEY']){
    if(!strong(env[key]))issues.push(key+(env[key]?'_INVALID_FORMAT':'_MISSING'));
  }
  if(strong(env.ZEUS_GATEWAY_TOKEN)&&sameSecret(env.ZEUS_GATEWAY_TOKEN,env.ZEUS_BETA_COOKIE_KEY))
    issues.push('SHARED_GATEWAY_AND_COOKIE_KEY');
  const site=inspectOrigin(env.NEXTYOU_PRODUCTION_ORIGIN,'NEXTYOU_PRODUCTION_ORIGIN',issues,
    host=>host.includes('.')&&!isIP(host)&&/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host));
  const gateway=inspectOrigin(env.ZEUS_GATEWAY_ORIGIN,'ZEUS_GATEWAY_ORIGIN',issues,
    host=>/^[a-z0-9-]+\.(?:ngrok-free\.(?:app|dev)|ngrok\.(?:app|dev))$/.test(host));
  return {site,gateway,issues};
}

export function createBetaHandler(env=process.env,fetchGateway=fetch,now=Date.now,logger=console.warn){
  const logged=new Set();
  function report(event,codes){
    const stamp=event+':'+codes.join(',');
    if(logged.has(stamp))return;
    logged.add(stamp);
    logger(JSON.stringify({component:'nextyou-zeus',event,codes}));
  }
  return async function beta(req,res){
    const fail=(status,error,extra)=>json(res,status,{error,...extra});
    const {site,gateway,issues}=settings(env);
    if(issues.length){
      if(req.method==='GET')report('configuration',site&&req.headers.host!==site.host?[...issues,'REQUEST_HOST_MISMATCH']:issues);
      return fail(503,'ZEUS remoto está desactivado o falta configurar Production.');
    }
    if(!['GET','POST'].includes(req.method))return fail(405,'Método no permitido.');
    if(req.headers.host!==site.host){
      if(req.method==='GET')report('access',['REQUEST_HOST_MISMATCH']);
      return fail(403,'Origen no autorizado.');
    }
    if((req.headers.origin&&req.headers.origin!==site.origin)||
       (req.headers['sec-fetch-site']&&!['same-origin','none'].includes(req.headers['sec-fetch-site']))||
       (req.method==='POST'&&req.headers.origin!==site.origin))return fail(403,'Origen no autorizado.');
    let raw,body;
    if(req.method==='POST'){
      try{raw=await readBody(req,8192);body=JSON.parse(raw);}
      catch(e){return fail(e.status??400,e.status?e.message:'Solicitud inválida.');}
      if(!body||typeof body!=='object'||Array.isArray(body))return fail(400,'Solicitud inválida.');
      if(body.action!==undefined&&body.action!=='delete')return fail(400,'Acción no disponible.');
    }
    const ip=req.headers['x-vercel-forwarded-for'];
    if(typeof ip!=='string'||!isIP(ip))return fail(403,'No se pudo verificar la conexión de Vercel.');
    const network=createHmac('sha256',env.ZEUS_BETA_COOKIE_KEY).update('network:'+ip).digest('hex').slice(0,32);
    const value=req.headers.cookie?.split(';').map(part=>part.trim()).find(part=>part.startsWith(cookieName+'='));
    let [id,expiry,signature]=value?.slice(cookieName.length+1).split('.')??[];
    const valid=betaIdentity(id)&&/^\d{10}$/.test(expiry)&&Number(expiry)>Math.floor(now()/1000)&&
      sameSecret(signature,sign(env.ZEUS_BETA_COOKIE_KEY,id,expiry));
    let setCookie;
    if(!valid){
      if(req.method!=='GET')return fail(401,'Comprueba la conexión para renovar la sesión de ZEUS.');
      id=randomBytes(16).toString('hex');expiry=Math.floor(now()/1000)+ttl;
      signature=sign(env.ZEUS_BETA_COOKIE_KEY,id,expiry);
      setCookie=cookie(id+'.'+expiry+'.'+signature,ttl);
    }
    const controller=new AbortController();
    const close=()=>controller.abort();
    const timeout=AbortSignal.timeout(req.method==='GET'?5000:95000);
    const signal=AbortSignal.any([controller.signal,timeout]);
    res.once('close',close);
    try{
      const response=await fetchGateway(new URL('/beta/nova',gateway),{
        method:req.method,body:raw,signal,redirect:'error',headers:{
          Authorization:'Bearer '+env.ZEUS_GATEWAY_TOKEN,'X-NextYou-Beta-User':id,'X-NextYou-Beta-Network':network,'Content-Type':'application/json',
          'ngrok-skip-browser-warning':'true'
        }
      });
      const type=response.headers.get('Content-Type')??'';
      if(response.ok&&response.body&&type.startsWith('text/event-stream')){
        res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-store, no-transform','X-Content-Type-Options':'nosniff'});
        res.flushHeaders?.();
        await pipeline(response.body,res,{signal});
      }else if(type.startsWith('application/json')){
        const result=await response.json();
        if(req.method==='GET'&&response.ok)result.betaSession=digest(signature).slice(0,32);
        return json(res,response.status,result,{...(setCookie&&response.ok?{'Set-Cookie':setCookie}:{}),...(response.status===429?{'Retry-After':String(Number.isSafeInteger(result.retryAfter)&&result.retryAfter>0?result.retryAfter:5)}:{})});
      }else return fail(502,'La puerta de enlace de ZEUS no está disponible.');
    }catch{
      if(!res.headersSent&&!controller.signal.aborted)return fail(timeout.aborted?504:502,timeout.aborted?'ZEUS tardó demasiado en responder.':'No se pudo conectar con ZEUS.');
      if(!res.writableEnded)res.end();
    }finally{res.off('close',close);}
  };
}

export default createBetaHandler();
