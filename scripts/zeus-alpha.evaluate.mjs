import {readFileSync} from 'node:fs';
import os from 'node:os';
const fixtures=JSON.parse(readFileSync(new URL('./zeus-alpha-general.json',import.meta.url),'utf8').replace(/^\uFEFF/,''));
const base='http://127.0.0.1:8789',key=process.env.ZEUS_API_KEY;
if(!key)throw Error('Falta ZEUS_API_KEY');
export const headers={'Content-Type':'application/json',Authorization:'Bearer '+key};
export async function ask(content,options={}){
 const start=performance.now();
 const r=await fetch(base+'/v1/chat/completions',{headers,method:'POST',body:JSON.stringify({mode:'general',messages:[{role:'user',content}],max_tokens:192,temperature:0,...options}),signal:AbortSignal.timeout(90000)});
 const b=await r.json();
 return {http:r.status,ms:Math.round(performance.now()-start),freeMiB:Math.round(os.freemem()/1048576),answer:b.choices?.[0]?.message?.content,finish:b.choices?.[0]?.finish_reason,citations:b.zeus?.cited_references,metrics:b.zeus?.metrics,error:b.error?.message};
}
if(process.argv[2]==='general'){
 for(const [group,cases] of Object.entries(fixtures.grupos)){
  for(const [i,[content,expected]] of cases.entries()){
   const result=await ask(content);
   console.log(JSON.stringify({group,i:i+1,content,expected,...result}));
   if(!result.answer&&result.http!==200){process.exit(4);}
  }
 }
}
