import {timingSafeEqual} from 'node:crypto';

export function sameSecret(a,b){
  return typeof a==='string'&&typeof b==='string'&&a.length===b.length&&Buffer.byteLength(a)===Buffer.byteLength(b)&&
    timingSafeEqual(Buffer.from(a),Buffer.from(b));
}
export const strong=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export const betaIdentity=value=>typeof value==='string'&&/^[a-f0-9]{32}$/.test(value);

export function json(res,status,value,extra={}){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra});
  res.end(JSON.stringify(value));
}

export async function readBody(req,limit){
  const declared=req.headers['content-length'];
  if(declared!==undefined&&(!/^\d+$/.test(declared)||Number(declared)>limit))throw Object.assign(Error('Solicitud demasiado grande.'),{status:413});
  if(req.headers['content-type']?.split(';')[0]!=='application/json')throw Object.assign(Error('Se requiere JSON.'),{status:415});
  if(req.body!==undefined){
    const value=typeof req.body==='string'?req.body:JSON.stringify(req.body);
    if(Buffer.byteLength(value)>limit)throw Object.assign(Error('Solicitud demasiado grande.'),{status:413});
    return value;
  }
  const parts=[];let size=0;
  for await(const chunk of req.iterator({destroyOnReturn:false})){
    size+=chunk.length;
    if(size>limit)throw Object.assign(Error('Solicitud demasiado grande.'),{status:413});
    parts.push(chunk);
  }
  return Buffer.concat(parts).toString('utf8');
}
