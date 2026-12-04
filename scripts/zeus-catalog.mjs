import {writeFile} from 'node:fs/promises';
import {datasets} from '../server/nova-profile.js';
import {missionRegistry} from '../src/orientador/missionRegistry.ts';

const {careers}=await datasets();
if(careers.length!==40||Object.keys(missionRegistry).length!==40||
   new Set(careers.map(c=>c.id)).size!==40)throw Error('Se requieren 40 carreras únicas y 40 misiones.');
const carreras=careers.map(c=>{
  const descripcion=c.salidas_laborales.join('; ');
  if(!Object.hasOwn(missionRegistry,c.id)||!descripcion||descripcion.length>140||!c.nombre||c.nombre.length>96)
    throw Error('Ficha no compatible: '+c.id);
  return {id_nextyou:c.id,nombre:c.nombre,descripcion};
});
await writeFile(new URL('../server/zeus-catalog.json',import.meta.url),
  JSON.stringify({estado:'autorizado',carreras},null,2)+'\n');
