import fs from 'node:fs';
import os from 'node:os';
import {rank,semanticRequest,semanticOptions,combinedLexical} from '../server/zeus-semantic.js';
import {recommendationPrompt,validateOptions} from '../server/zeus-provider.js';
const rows=JSON.parse(fs.readFileSync(new URL('./zeus-semantic-cases.json',import.meta.url),'utf8').replace(/^\uFEFF/,''));
const stage=process.argv[2];
const vectors=process.env.ZEUS_EMBEDDING_RESULTS?JSON.parse(fs.readFileSync(process.env.ZEUS_EMBEDDING_RESULTS,'utf8')):null;
const endpoint='http://127.0.0.1:8789/v1/chat/completions';
async function invoke(body){
  const start=performance.now(),ram=Math.round(os.freemem()/1048576);
  const response=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+process.env.ZEUS_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify(body),signal:AbortSignal.timeout(95000)});
  const b=await response.json();
  return {http:response.status,ms:Math.round(performance.now()-start),ram,text:b.choices?.[0]?.message?.content,finish:b.choices?.[0]?.finish_reason,
    error:b.error?.message,metrics:b.zeus?.metrics};
}
const output=row=>{console.log(JSON.stringify(row));return !/RAM|VRAM|memoria/i.test(row.error??'');};
for(const [id,interests,expected] of (stage==='combined'?rows.reserva.filter(([id])=>['S01','S02','S06','S08','S12','S13','S18','S20'].includes(id)):stage==='probe'?rows.desarrollo.slice(0,2):stage==='retrieval'?[...rows.desarrollo,...rows.reserva]:rows.reserva)){
  const profile={interests,strengths:[],preference:''};
  const {methods,evidence,latency}=rank(profile,vectors?.queries[id]?.ids);
  if(stage==='retrieval'){
    output({id,expected,methods,latency,embeddingMs:vectors?.queries[id]?.ms});continue;
  }
  if(!process.env.ZEUS_API_KEY)throw Error('Configura ZEUS_API_KEY en el entorno local');
  if(stage==='current'){
    const facts=interests.map(value=>'Interés: '+value);
    if(facts.length<2){output({id,stage,ask:true});continue;}
    const result=await invoke({mode:'nextyou_recommend',messages:[{role:'user',content:recommendationPrompt(facts)}],stream:false,max_tokens:384,temperature:0});
    let options,invalid;
    if(result.http===200)try{options=validateOptions(result.text,facts);}catch(e){invalid=e.message;}
    if(!output({id,stage,expected,...result,options,invalid})){process.exitCode=4;break;}
    continue;
  }
  for(const style of stage==='probe'?['gbnf','schema']:['schema']){
    const candidates=stage==='combined'?combinedLexical(profile):evidence;
    const request=semanticRequest(profile,candidates,style);
    if(!request.body){output({id,stage,style,expected,ask:request.question});continue;}
    const result=await invoke(request.body);
    let options,invalid;
    if(result.http===200)try{
      if(result.finish!=='stop')throw Error('Salida truncada');
      options=semanticOptions(result.text,request);
    }catch(e){invalid=e.message;}
    if(!output({id,stage,style,expected,candidateIds:candidates.slice(0,8).map(row=>row.id),ask:request.question,...result,options,invalid})){process.exitCode=4;break;}
  }
  if(process.exitCode)break;
}
