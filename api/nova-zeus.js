import {createHash,createHmac,randomBytes} from 'node:crypto';
import {isIP} from 'node:net';
import {pipeline} from 'node:stream/promises';
import {betaIdentity,json,readBody,sameSecret,strong} from '../server/zeus-beta-common.js';

const cookieName='__Host-nextyou_zeus';
const ttl=8*60*60;
const cookie=(value,maxAge)=>cookieName+'='+value+'; Path=/; Max-Age='+maxAge+'; HttpOnly; Secure; SameSite=Strict';
const digest=value=>createHash('sha256').update(value).digest('hex');
const sign=(key,user,expiry)=>createHmac('sha256',key).update('session:'+user+':'+expiry).digest('hex');

function settings(env){
  if(env.NEXTYOU_ZEUS_BETA!=='enabled'||env.VERCEL_ENV!=='production'||!strong(env.ZEUS_GATEWAY_TOKEN)||!strong(env.ZEUS_BETA_COOKIE_KEY)||
     sameSecret(env.ZEUS_GATEWAY_TOKEN,env.ZEUS_BETA_COOKIE_KEY))throw Error('Beta desactivada.');
  const site=new URL(env.NEXTYOU_PRODUCTION_ORIGIN),gateway=new URL(env.ZEUS_GATEWAY_ORIGIN);
  if(site.protocol!=='https:'||site.port||env.NEXTYOU_PRODUCTION_ORIGIN!==site.origin||!site.hostname.includes('.')||isIP(site.hostname)||gateway.protocol!=='https:'||
     env.ZEUS_GATEWAY_ORIGIN!==gateway.origin||gateway.port||
     !/^[a-z0-9-]+\.(?:ngrok-free\.(?:app|dev)|ngrok\.(?:app|dev))$/.test(gateway.hostname))
    throw Error('Orígenes inválidos.');
  return {site,gateway};
}

export function createBetaHandler(env=process.env,fetchGateway=fetch,now=Date.now){
  return async function beta(req,res){
    const fail=(status,error,extra)=>json(res,status,{error,...extra});
    let config;
    try{config=settings(env);}catch{return fail(503,'ZEUS remoto está desactivado o falta configurar Production.');}
    const {site,gateway}=config;
    if(!['GET','POST'].includes(req.method))return fail(405,'Método no permitido.');
    if(req.headers.host!==site.host||(req.headers.origin&&req.headers.origin!==site.origin)||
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
