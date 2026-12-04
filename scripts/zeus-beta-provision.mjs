import {randomBytes,createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
const directory=new URL('../.zeus-beta/',import.meta.url);
const file=new URL('provision.json',directory);
const secret=bytes=>randomBytes(bytes).toString('hex');
const invitations=Object.fromEntries(Array.from({length:10},(_,i)=>['beta'+String(i+1).padStart(2,'0'),secret(24)]));
const hashes=Object.fromEntries(Object.entries(invitations).map(([id,invite])=>[id,createHash('sha256').update(invite).digest('hex')]));
const bundle={ZEUS_GATEWAY_TOKEN:secret(32),ZEUS_BETA_COOKIE_KEY:secret(32),ZEUS_BETA_INVITE_HASHES:hashes,invitations};
await mkdir(directory,{recursive:true});
try{await writeFile(file,JSON.stringify(bundle,null,2)+'\n',{flag:'wx',mode:0o600});}
catch(error){if(error.code==='EEXIST'){console.error('Existe un paquete local. Se conservó el archivo existente.');process.exit(2);}throw error;}
console.log('Se guardaron 10 invitaciones y las variables privadas en .zeus-beta/provision.json.');
