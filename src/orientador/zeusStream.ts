export async function readZeusStream(body:ReadableStream<Uint8Array>,onText:(part:string)=>void){
  const reader=body.getReader();
  const decoder=new TextDecoder();
  let buffer='',finish:string|undefined;
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)throw Error('La transmisión de ZEUS se interrumpió.');
      buffer+=decoder.decode(value,{stream:true});
      let separator:RegExpExecArray|null;
      while((separator=/\r?\n\r?\n/.exec(buffer))){
        const data=buffer.slice(0,separator.index).split(/\r?\n/).filter(line=>line.startsWith('data:'))
          .map(line=>line.slice(5).replace(/^ /,'')).join('\n');
        buffer=buffer.slice(separator.index+separator[0].length);
        if(!data)continue;
        if(data==='[DONE]'){
          if(!finish)throw Error('ZEUS cerró la respuesta sin indicar el motivo.');
          return finish;
        }
        const event=JSON.parse(data);
        if(event.error){
          const detail=String(event.error.message??'');
          throw Error(/RAM|VRAM|memoria/i.test(detail)?'ZEUS se quedó sin memoria disponible.':
            /contexto/i.test(detail)?'El mensaje excede el contexto de ZEUS.':'ZEUS interrumpió la generación.');
        }
        const choice=event.choices?.[0];
        if(typeof choice?.delta?.content==='string')onText(choice.delta.content);
        if(choice?.finish_reason)finish=choice.finish_reason;
      }
      if(buffer.length>24000)throw Error('Evento de ZEUS demasiado grande.');
    }
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
