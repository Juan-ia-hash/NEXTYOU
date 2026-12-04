import {datasets} from '../server/nova-profile.js';
import {recommendationPrompt,validateOptions} from '../server/zeus-provider.js';
import {interpret,retrieve,reasoningRequest,validateReasoning} from '../server/zeus-reasoning.js';
import os from 'node:os';

const stage=process.argv[2];
const key=process.env.ZEUS_API_KEY;
if(!key)throw Error('Falta ZEUS_API_KEY');
const base='http://127.0.0.1:8789';
const headers={Authorization:'Bearer '+key,'Content-Type':'application/json'};
const status=await fetch(base+'/v1/status',{headers,signal:AbortSignal.timeout(5000)});
const info=await status.json();
if(!status.ok||!info.ready||info.busy||!info.nextyou_catalog_ready)throw Error('ZEUS debe estar libre y tener catálogo.');

const holdout=[
 ['H01',['salud comunitaria','atender pacientes'],['escuchar','ciencia'],'universidad',['C11','C12','C34']],
 ['H02',['ilustración','diseño de marca'],['dibujo'], 'programa técnico',['C25','C26','C30']],
 ['H03',['comunidad','programas sociales'],['comunicación'],'universidad',['C24','C23','C13']],
 ['H04',['circuitos','telecomunicaciones'],['armar cosas'],'',['C05','C28','C33']],
 ['H05',['contabilidad','costos','análisis de negocios'],['cálculo'],'',['C17','C18','C37']],
 ['H06',['enseñar','tutoría'],['comunicación'],'universidad',['C23','C13']],
 ['H07',['gestión ambiental','trabajo de campo'],['observación'],'',['C09','C07','C10']],
 ['H08',['diagnóstico automotriz','máquinas'],['reparar equipos'],'programa técnico',['C32','C08','C31']],
 ['H09',['recetas','preparación de alimentos'],['cocinar'],'programa técnico',['C35','C15']],
 ['H10',['atender personas','hoteles','viajar'],['idiomas'],'',['C40','C20']],
 ['H11',['obras','construcción'],['diseño'],'universidad',['C07','C25']],
 ['H12',['cuidado dental','prevención'],['trabajo manual'],'universidad',['C14','C12']],
 ['H13',['redes sociales','creación de contenido'],['comunicación visual'],'',['C39','C19','C22','C26']],
 ['H14',['logística','almacén'],['orden'],'programa técnico',['C38','C06','C20']],
 ['H15',['reparar equipos','soporte técnico'],['diagnóstico'],'programa técnico',['C29','C32','C28']],
 ['H16',['periodismo','producción audiovisual'],['redacción'],'',['C22','C39','C26']],
 ['H17',['energía','instalaciones eléctricas'],['armar cosas'],'programa técnico',['C33','C05','C08']],
 ['H18',['programar','crear aplicaciones'],['lógica'],'',['C03','C27','C30','C01']],
 ['H19',['todavía no sé'],['curiosidad'],'',['ask']],
 ['H20',['me gustan muchas cosas'],['organización'],'estudiar cerca de casa',['ask']]
].map(([id,intereses,fortalezas,preferencia,expected])=>({id,intereses,fortalezas,preferencia,expected}));

const general=[
 ['Tesla','¿Quién fue Nikola Tesla y con qué sistema eléctrico se asocia?'],
 ['Historia','¿En qué año se proclamó la independencia del Perú y quién la proclamó?'],
 ['Ciencia','¿Por qué el cielo claro se ve azul?'],
 ['Filosofía','Distingue ética y moral en una frase, sin presentarlo como la única definición posible.'],
 ['Matemáticas','Resuelve 3x + 5 = 20 con un paso intermedio.'],
 ['Programación','Muestra una expresión de Python para obtener el mayor elemento de [2, 7, 4].'],
 ['Conversación libre','Estoy organizando un picnic ficticio para mañana. Dame dos ideas sencillas para el menú.']
];
async function invoke(body){
 if(body.messages.at(-1).content.length>3000)return {http:null,error:'mensaje supera 3000 caracteres'};
 const free=Math.round(os.freemem()/1048576),start=performance.now();
 const r=await fetch(base+'/v1/chat/completions',{method:'POST',headers,signal:AbortSignal.timeout(95000),body:JSON.stringify(body)});
 const data=await r.json();
 return {http:r.status,ms:Math.round(performance.now()-start),free,metrics:data.zeus?.metrics,
  finish:data.choices?.[0]?.finish_reason,text:data.choices?.[0]?.message?.content,error:data.error?.message};
}
const emit=row=>{
 console.log(JSON.stringify(row));
 if(/RAM|VRAM|memoria/i.test(row.error??'')){process.exitCode=4;return false;}
 return true;
};
if(stage==='general'){
 for(const [id,content] of general){
  const result=await invoke({mode:'general',messages:[{role:'user',content}],stream:false,max_tokens:128,temperature:0});
  if(!emit({id,...result}))break;
 }
}else if(stage==='baseline-prompt'||stage==='development'||stage==='refined'||stage==='holdout'){
 const profiles=stage!=='holdout'?(await datasets()).profiles:holdout;
 for(const p of profiles){
  const profile=interpret(p),facts=['Intereses: '+p.intereses.join('; '),'Habilidades: '+p.fortalezas.join('; '),'Preferencias: '+p.preferencia];
  if(stage==='baseline-prompt'){
   const content=recommendationPrompt(facts)+' Prioriza intereses concretos y habilidades específicas. No uses creatividad, curiosidad, organización u otras habilidades genéricas como evidencia única. La preferencia educativa solo matiza el orden; no demuestra un interés ni oferta. Verifica que cada salida laboral provenga del mismo ID. Evita software salvo que haya un vínculo explícito.';
   const result=await invoke({mode:'nextyou_recommend',messages:[{role:'user',content}],stream:false,max_tokens:384,temperature:0});
   let options,invalid;
   if(result.http===200)try{options=validateOptions(result.text,facts);}catch(e){invalid=e.message;}
   if(!emit({id:p.id,variant:'B',...result,options,invalid}))break;
   continue;
  }
  let previous={};
  for(const size of stage==='development'?[6,8,10]:[Number(process.argv[3])]){
   const candidates=retrieve(profile,size),ids=candidates.map(({career})=>career.id);
   const key=ids.join(',');
   if(previous.key===key){console.log(JSON.stringify({id:p.id,variant:'C'+size,sameAs:previous.size}));continue;}
   previous={key,size};
   if(ids.length<3){emit({id:p.id,variant:'C'+size,ids,ask:'¿Qué actividad concreta te gustaría probar primero?',expected:p.expected});continue;}
   const result=await invoke(reasoningRequest(profile,candidates));
   let options,invalid;
   if(result.http===200)try{
    if(result.finish!=='stop')throw Error('Salida truncada');
    options=validateReasoning(result.text,profile,candidates);
   }catch(e){invalid=e.message;}
   if(!emit({id:p.id,variant:'C'+size,ids,...result,options,invalid,expected:p.expected}))break;
  }
  if(process.exitCode)break;
 }
}else throw Error('Usa baseline-prompt, development, refined <tamaño>, holdout <tamaño> o general.');
