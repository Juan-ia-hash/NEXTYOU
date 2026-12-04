import {createHash,createHmac} from 'node:crypto';
import {pipeline} from 'node:stream/promises';
import {betaId,json,readBody,sameSecret,strong} from '../server/zeus-beta-common.js';

const cookieName='__Host-nextyou_zeus';
const ttl=8*60*60;
const cookie=(value,maxAge)=>cookieName+'='+value+'; Path=/; Max-Age='+maxAge+'; HttpOnly; Secure; SameSite=Strict';
const digest=value=>createHash('sha256').update(value).digest('hex');
const sign=(key,user,expiry,invitation)=>createHmac('sha256',key).update(user+':'+expiry+':'+invitation).digest('hex');

function settings(env){
  if(env.NEXTYOU_ZEUS_BETA!=='enabled'||!strong(env.ZEUS_GATEWAY_TOKEN)||!strong(env.ZEUS_BETA_COOKIE_KEY)||
     sameSecret(env.ZEUS_GATEWAY_TOKEN,env.ZEUS_BETA_COOKIE_KEY))throw Error('Beta desactivada.');
  const site=new URL(env.NEXTYOU_BETA_ORIGIN),gateway=new URL(env.ZEUS_GATEWAY_ORIGIN);
  if(site.protocol!=='https:'||env.NEXTYOU_BETA_ORIGIN!==site.origin||gateway.protocol!=='https:'||
     env.ZEUS_GATEWAY_ORIGIN!==gateway.origin||gateway.port||
     !/^[a-z0-9-]+\.(?:ngrok-free\.(?:app|dev)|ngrok\.(?:app|dev))$/.test(gateway.hostname))
    throw Error('Orígenes inválidos.');
  const invitations=JSON.parse(env.ZEUS_BETA_INVITE_HASHES);
  const slots=Object.entries(invitations);
  if(!slots.length||slots.length>10||!slots.every(([id,hash])=>betaId(id)&&strong(hash))||
     new Set(slots.map(([,hash])=>hash)).size!==slots.length)throw Error('Invitaciones inválidas.');
  return {site,gateway,invitations,slots};
}

export function createBetaHandler(env=process.env,fetchGateway=fetch,now=Date.now){
  return async function beta(req,res){
    const fail=(status,error,extra)=>json(res,status,{error,...extra});
    let config;
    try{config=settings(env);}catch{return fail(503,'La beta privada de ZEUS está desactivada o falta configurarla.');}
    const {site,gateway,invitations,slots}=config;
    if(!['GET','POST'].includes(req.method))return fail(405,'Método no permitido.');
    if(req.headers.host!==site.host||(req.headers.origin&&req.headers.origin!==site.origin)||
       (req.headers['sec-fetch-site']&&!['same-origin','none'].includes(req.headers['sec-fetch-site']))||
       (req.method==='POST'&&req.headers.origin!==site.origin))return fail(403,'Origen no autorizado.');
    let raw,body;
    if(req.method==='POST'){
      try{raw=await readBody(req,8192);body=JSON.parse(raw);}
      catch(e){return fail(e.status??400,e.status?e.message:'Solicitud inválida.');}
      if(!body||typeof body!=='object'||Array.isArray(body))return fail(400,'Solicitud inválida.');
      if(body.action==='login'){
        const token=body.invitation;
        const hash=typeof token==='string'&&/^[a-f0-9]{48}$/.test(token)?digest(token):'';
        const slot=slots.find(([,stored])=>sameSecret(hash,stored));
        if(!slot)return fail(401,'Invitación inválida.',{inviteRequired:true});
        const [id,invitation]=slot,expiry=Math.floor(now()/1000)+ttl;
        const signed=id+'.'+expiry+'.'+sign(env.ZEUS_BETA_COOKIE_KEY,id,expiry,invitation);
        return json(res,200,{authorized:true},{'Set-Cookie':cookie(signed,ttl)});
      }
      if(body.action==='logout')return json(res,200,{authorized:false},{'Set-Cookie':cookie('',0)});
    }
    const value=req.headers.cookie?.split(';').map(part=>part.trim()).find(part=>part.startsWith(cookieName+'='));
    const [id,expiry,signature]=value?.slice(cookieName.length+1).split('.')??[];
    if(!betaId(id)||!invitations[id]||!/^\d{10}$/.test(expiry)||Number(expiry)<=Math.floor(now()/1000)||
       !sameSecret(signature,sign(env.ZEUS_BETA_COOKIE_KEY,id,expiry,invitations[id])))
      return fail(401,'Ingresa tu invitación para usar ZEUS.',{inviteRequired:true});
    const controller=new AbortController();
    const close=()=>controller.abort();
    const timeout=AbortSignal.timeout(req.method==='GET'?5000:95000);
    const signal=AbortSignal.any([controller.signal,timeout]);
    res.once('close',close);
    try{
      const response=await fetchGateway(new URL('/beta/nova',gateway),{
        method:req.method,body:raw,signal,redirect:'error',headers:{
          Authorization:'Bearer '+env.ZEUS_GATEWAY_TOKEN,'X-NextYou-Beta-User':id,'Content-Type':'application/json',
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
        return json(res,response.status,result,response.status===429?{'Retry-After':'5'}:{});
      }else return fail(502,'La puerta de enlace de ZEUS no está disponible.');
    }catch{
      if(!res.headersSent&&!controller.signal.aborted)return fail(timeout.aborted?504:502,timeout.aborted?'ZEUS tardó demasiado en responder.':'No se pudo conectar con ZEUS.');
      if(!res.writableEnded)res.end();
    }finally{res.off('close',close);}
  };
}

export default createBetaHandler();
