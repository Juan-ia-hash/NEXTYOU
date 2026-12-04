import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {ask,headers} from './zeus-alpha.evaluate.mjs';
const base='http://127.0.0.1:8789';
const marker='Prisma Ceniza';
const document=Buffer.from('Manual ficticio de la estación Prisma Ceniza. El código de confirmación de Prisma Ceniza es FARO-761.').toString('base64');
const api=async(route,body)=>{
 const response=await fetch(base+route,body===undefined?{headers,signal:AbortSignal.timeout(10000)}:
   {headers:{'Content-Type':'application/json'},method:'POST',body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 assert.ok(response.ok,route+' HTTP '+response.status);
 return response.json();
};
const live=await api('/v1/status');
const {session:webSession}=await api('/api/session',{});
const {library,id}=await (async()=>{
 const {id:library}=await api('/api/knowledge',{session:webSession,action:'create_library',name:'ZEUS QA Fase 14 '+randomUUID()});
 const id=randomUUID().replaceAll('-','');
 try{await api('/api/knowledge',{session:webSession,action:'put',library,id,filename:'prisma-qa.txt',content:document});}
 catch(error){console.log(JSON.stringify({fixtureCleanup:library}));throw error;}
 return {library,id};
})();
const interview=randomUUID();
const benchmark=['¿Qué país europeo colonizó el territorio del actual Perú y en qué siglo comenzó la conquista?','¿Por qué flota el hielo en agua líquida?','¿Cuánto es tres quintos de 45?'];
try{
 for(let n=0;n<30;n++){
  const mode=['general','interview','knowledge'][n%3];
  const answer=mode==='general'?await ask(benchmark[Math.floor(n/3)%3]):
   mode==='interview'?await ask(['Me gusta reparar relojes. Haz una pregunta breve.','Prefiero construir piezas. Haz una pregunta breve.'][n%2],
      {mode:'nextyou_interview',session_id:interview}):
   await ask('¿Cuál es el código de confirmación de la estación ficticia Prisma Ceniza?',{knowledge:true,library});
  console.log(JSON.stringify({index:n+1,mode,...answer}));
  assert.equal(answer.http,200,answer.error);
  assert.ok(answer.answer?.trim());
  if(mode==='knowledge')assert.ok(/FARO-761/i.test(answer.answer)&&answer.citations?.length);
 }
}finally{
 const deleted=await fetch(base+'/v1/sessions/'+interview,{method:'DELETE',headers,signal:AbortSignal.timeout(5000)});
 assert.ok(deleted.ok);
 await api('/api/knowledge',{session:webSession,action:'delete',library,id});
 await api('/api/end',{session:webSession});
 const after=await api('/v1/status');
 console.log(JSON.stringify({fixtureCleanup:library,sessionCountBefore:live.sessions,sessionCountAfter:after.sessions,busy:after.busy}));
}
