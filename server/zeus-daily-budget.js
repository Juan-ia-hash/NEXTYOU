import {mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';

export function dailyBudget(rawLimit='120',now=Date.now,file){
  if(!/^[1-9]\d{0,2}$/.test(rawLimit)||Number(rawLimit)>500)throw Error('El límite diario de ZEUS debe estar entre 1 y 500.');
  const limit=Number(rawLimit);
  let record;
  if(file)mkdirSync(dirname(file),{recursive:true});
  return {
    reserve(){
      const timestamp=now();
      const day=Math.floor(timestamp/86400000);
      if(file){
        try{record=JSON.parse(readFileSync(file,'utf8'));}
        catch(error){if(error.code!=='ENOENT')throw error;record=undefined;}
      }
      if(record!==undefined&&(!record||!Number.isSafeInteger(record.day)||record.day>day||!Number.isSafeInteger(record.used)||record.used<0))
        throw Error('Contador diario inválido.');
      const used=record?.day===day?record.used:0;
      if(used>=limit)return Math.max(1,Math.ceil(((day+1)*86400000-timestamp)/1000));
      const next={day,used:used+1};
      if(file){
        const temporary=file+'.tmp';
        writeFileSync(temporary,JSON.stringify(next)+'\n',{mode:0o600,flush:true});
        renameSync(temporary,file);
      }
      record=next;
      return 0;
    }
  };
}
