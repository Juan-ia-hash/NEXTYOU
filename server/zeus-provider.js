import {createHmac,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {datasets} from './nova-profile.js';

export const model='gguf:Qwen3-4B-Instruct-2507-Q4_K_M';
export const categories=['Intereses','Gustos','Habilidades','Experiencias','Valores','Aspiraciones','Preferencias','Actividades','Dificultades','Estudios'];
const catalog=new Map(JSON.parse(await readFile(new URL('./zeus-catalog.json',import.meta.url),'utf8'))
  .carreras.map(c=>[c.id_nextyou,c]));
const skills=new Map((await datasets()).careers.map(c=>[c.id,c.cursos_relacionados]));
const guidance='Eres Nova, el orientador de NextYou. Responde con calidez y naturalidad en español peruano. Haz como máximo una pregunta a la vez. Acepta omisiones y correcciones. Evita pedir nombres completos, direcciones, documentos, datos médicos o familiares sensibles. Usa únicamente lo que la persona haya declarado.';
const loopback=new Set(['127.0.0.1','::1','::ffff:127.0.0.1']);
function playerSession(req,res,key,clientId,create=true){
  const cookie=req.headers.cookie?.split(';').map(part=>part.trim()).find(part=>part.startsWith('nextyou_zeus_owner='));
  let owner=cookie?.slice('nextyou_zeus_owner='.length);
  if(!owner||!/^[a-f0-9]{64}$/.test(owner)){
    if(!create)return null;
    owner=randomBytes(32).toString('hex');
    res.setHeader('Set-Cookie','nextyou_zeus_owner='+owner+'; HttpOnly; SameSite=Strict; Path=/api/nova-zeus');
  }
  return createHmac('sha256',key).update('nextyou-session-v1:'+owner+':'+clientId).digest('hex');
}
const validSession=id=>typeof id==='string'&&/^[0-9a-f-]{36}$/.test(id);
const problems={
  401:'ZEUS rechazó la clave configurada en el backend.',
  404:'La API de ZEUS no está habilitada.',
  429:'ZEUS está ocupado o alcanzó el límite de sesiones. Intenta de nuevo más tarde.',
  422:'Nova no pudo validar tres opciones con evidencia del catálogo y tu perfil.',
  503:'ZEUS, el modelo o el catálogo no están disponibles.',
  504:'ZEUS tardó demasiado en responder.'
};

export function recommendationPrompt(facts){
  return 'Datos confirmados: '+facts.map((fact,index)=>(index+1)+'. '+JSON.stringify(fact)).join('; ')+
    '. Responde con un arreglo JSON plano, sin Markdown, con exactamente tres objetos. Cada objeto lleva las claves id y razon. '+
    'Usa IDs reales distintos. En cada razon escribe el número del dato, una barra vertical y una salida laboral copiada de descripcion. '+
    'Formato: [{"id":"ID","razon":"1|Actividad literal"},{"id":"ID","razon":"1|Actividad literal"},{"id":"ID","razon":"2|Actividad literal"}].';
}

export function validateOptions(content,facts){
  const {opciones}=JSON.parse(content);
  if(!Array.isArray(opciones)||opciones.length!==3||new Set(opciones.map(row=>row?.id)).size!==3)throw Error('Opciones inválidas');
  return opciones.map(row=>{
    const career=catalog.get(row.id);
    const [,index,activity]=/^(\d+)\|([^|]+)$/.exec(row.razon?.trim())??[];
    const fact=facts[Number(index)-1];
    if(!career||career.nombre!==row.nombre||!fact||![career.descripcion,...career.descripcion.split('; ')].includes(activity?.trim()))throw Error('Evidencia inválida');
    return {id:row.id,name:career.nombre,description:career.descripcion,fact,activity:activity.trim(),subjects:skills.get(row.id)??[]};
  });
}

export async function handleZeus(req,res,env=process.env,fetchZeus=fetch,verifiedBetaOwner){
  const json=(status,value)=>{
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
    res.end(JSON.stringify(value));
  };
  const fail=(status,message=problems[status]??'ZEUS no pudo procesar la solicitud.')=>json(status,{error:message});
  const {host='',origin,'sec-fetch-site':site}=req.headers;
  const validHost=/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host);
  if(!verifiedBetaOwner&&(!loopback.has(req.socket.remoteAddress)||!loopback.has(req.socket.localAddress)||!validHost||
     (origin&&origin!=='http://'+host)||(site&&site!=='same-origin')))return fail(403,'ZEUS solo está disponible desde NextYou en esta computadora.');
  if(req.method!=='GET'&&req.method!=='POST')return fail(405);
  if(!verifiedBetaOwner&&req.method==='POST'&&origin!=='http://'+host)return fail(403);
  if(!env.ZEUS_API_KEY?.trim())return fail(503,'Configura ZEUS_API_KEY en el entorno local del backend.');
  const scope=(id,create)=>verifiedBetaOwner?
    createHmac('sha256',env.ZEUS_API_KEY).update('nextyou-beta-v1:'+verifiedBetaOwner+':'+id).digest('hex'):
    playerSession(req,res,env.ZEUS_API_KEY,id,create);
  let base;
  try{
    base=new URL(env.ZEUS_API_URL||'http://127.0.0.1:8789');
    if(base.protocol!=='http:'||!['127.0.0.1','[::1]'].includes(base.hostname)||base.username||base.password)
      throw Error('URL no local');
  }catch{return fail(503,'ZEUS_API_URL debe ser una URL HTTP de loopback.');}

  const client=new AbortController();
  const timeout=AbortSignal.timeout(req.method==='GET'?5000:90000);
  const close=()=>client.abort();
  res.once('close',close);
  try{
    const headers={Authorization:'Bearer '+env.ZEUS_API_KEY,'Content-Type':'application/json'};
    const signal=AbortSignal.any([client.signal,timeout]);
    const configuredModel=env.ZEUS_MODEL||model;
    const upstream=(path,options)=>fetchZeus(new URL(path,base),{headers,signal,redirect:'error',...options});
    if(req.method==='GET'){
      const response=await upstream('/v1/status');
      if(!response.ok)return fail(response.status);
      const status=await response.json();
      return json(200,{ready:status.ready===true&&status.model===configuredModel,busy:status.busy===true,
        catalogReady:status.nextyou_catalog_ready===true,model:status.model});
    }
    if(req.headers['content-type']?.split(';')[0]!=='application/json')return fail(415);
    let size=0;
    const chunks=[];
    for await(const chunk of req){
      size+=chunk.length;
      if(size>24000){fail(413);return;}
      chunks.push(chunk);
    }
    let input;
    try{input=JSON.parse(Buffer.concat(chunks));}catch{return fail(400,'Solicitud inválida.');}
    const {mode,session,text,context,profile}=input??{};
    if(verifiedBetaOwner&&(!input||Array.isArray(input)||Object.keys(input).some(key=>!['action','mode','session','text','context','profile'].includes(key))))return fail(400,'Solicitud fuera del contrato de beta.');
    if(input?.action==='delete'){
      if(!validSession(session))return fail(400,'Sesión inválida.');
      const scoped=scope(session,false);
      if(!scoped)return fail(409,'Falta la sesión de propietario en este navegador.');
      const response=await upstream('/v1/sessions/'+scoped,{method:'DELETE'});
      if(!response.ok)return fail(response.status,'ZEUS no pudo borrar la sesión.');
      return json(200,{deleted:true});
    }
    if(!['general','nextyou_interview','nextyou_recommend'].includes(mode))return fail(400);
    const recommend=mode==='nextyou_recommend';
    let facts=[],content,sessionId;
    if(recommend){
      if(!Array.isArray(profile)||profile.length>categories.length||!profile.every(
        row=>categories.includes(row?.category)&&typeof row.value==='string'&&row.value.trim()&&row.value.length<=100
      )||new Set(profile.map(row=>row.category)).size!==profile.length)return fail(400);
      facts=profile.map(({category,value})=>category+': '+value.trim());
      if(facts.length<2)return fail(422,'Confirma al menos dos datos antes de pedir recomendaciones.');
      // A fresh request excludes superseded or skipped answers from ZEUS's interview memory.
      content=recommendationPrompt(facts);
    }else{
      if(!validSession(session)||typeof text!=='string'||!text.trim()||text.length>600||
         (context!==undefined&&(typeof context!=='string'||context.length>1300)))return fail(400,'Mensaje o sesión inválidos.');
      sessionId=scope(session);
      content=(context===undefined?'':guidance+'\nDatos confirmados: '+context+'\n')+text.trim();
    }
    const response=await upstream('/v1/chat/completions',{method:'POST',body:JSON.stringify({
      model:configuredModel,mode,session_id:sessionId,stream:!recommend,max_tokens:recommend?384:192,
      temperature:recommend?0:0.5,messages:[{role:'user',content}]
    })});
    if(!response.ok){
      const body=await response.json().catch(()=>null);
      const detail=body?.error?.message??'';
      if(response.status===503&&/RAM|VRAM|memoria/i.test(detail))return fail(503,'ZEUS no tiene suficiente RAM o VRAM para esta respuesta.');
      if(response.status===400&&/contexto/i.test(detail))return fail(400,'El mensaje excede el contexto de ZEUS. Prueba con un mensaje más corto.');
      return fail(response.status);
    }
    if(recommend){
      let options;
      try{
        const choice=(await response.json()).choices[0];
        if(choice.finish_reason!=='stop')throw Error('Salida incompleta');
        options=validateOptions(choice.message.content,facts);
      }catch{return fail(422);}
      return json(200,{options});
    }
    if(!response.body||!response.headers.get('Content-Type')?.includes('text/event-stream'))return fail(502);
    res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-store'});
    const {pipeline}=await import('node:stream/promises');
    await pipeline(response.body,res,{signal});
  }catch{
    if(!res.headersSent&&!client.signal.aborted){
      if(timeout.aborted)return fail(504);
      return fail(503,'No se pudo conectar con ZEUS en esta computadora.');
    }
    if(!res.writableEnded)res.end();
  }finally{res.off('close',close);}
}
