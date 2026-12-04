import {randomBytes} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {parseEnv} from 'node:util';
const directory=new URL('../.zeus-beta/',import.meta.url);
const file=new URL('access.json',directory);
const local=new URL('../.env.local',import.meta.url);
const secret=()=>randomBytes(32).toString('hex');
const env=parseEnv(await readFile(local,'utf8').catch(error=>{if(error.code==='ENOENT')return '';throw error;}));
const gateway=env.ZEUS_GATEWAY_TOKEN||secret();
if(!/^[a-f0-9]{64}$/.test(gateway))throw Error('La credencial local de la puerta tiene un formato inválido.');
await mkdir(directory,{recursive:true});
try{
 await writeFile(file,JSON.stringify({ZEUS_GATEWAY_TOKEN:gateway,ZEUS_BETA_COOKIE_KEY:secret()},null,2)+'\n',{flag:'wx',mode:0o600});
}catch(error){if(error.code==='EEXIST'){console.error('Se conservó la configuración privada existente.');process.exit(2);}throw error;}
console.log('Material privado preparado en .zeus-beta/access.json.');
