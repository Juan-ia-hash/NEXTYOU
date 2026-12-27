import {readZeusStream} from './zeusStream.ts';
import {button,el,group} from './components.ts';
import {portrait} from './art.ts';

type Fact={category:string;value:string};
type Entry=Fact&{state:'confirmed'|'corrected'|'skipped'};
type OptionRow={id:string;name:string;description:string;fact:string;activity:string;subjects:string[]};
export type ZeusMemory={profile:Entry[];interview?:string;interviewScoped?:boolean;general?:string;touched?:number;turns?:{answer:string;question:string}[];sufficient?:boolean;attempts?:Record<string,number>};
const categories=['Intereses','Gustos','Habilidades','Experiencias','Valores','Aspiraciones','Preferencias','Actividades','Dificultades','Estudios'];

type GuidedInterview={id:string;complete:(options:OptionRow[])=>void;explore:()=>void};
const topics=['Intereses','Habilidades','Aspiraciones','Preferencias','Actividades','Valores'];
const questions:Record<string,string>={
  Intereses:'¿Qué temas o actividades despiertan tu curiosidad?',
  Habilidades:'¿Qué se te da bien o qué habilidades disfrutas utilizar?',
  Aspiraciones:'¿Qué te gustaría lograr con tu futuro trabajo?',
  Preferencias:'¿Cómo te imaginas un día de trabajo que disfrutarías?',
  Actividades:'¿Qué actividad concreta te gustaría probar?',
  Valores:'¿Qué es lo más importante para ti al elegir una profesión?'
};
const vague=(text:string)=>/^(?:no se|no lo se|ni idea|no tengo idea|no estoy seguro(?:a)?|si|no|quizas|tal vez|depende|ok|bien|nada|todo|no se que decir)[.!?¿¡\s]*$/.test(text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim());
export function mountZeus(page:HTMLElement,localMemory:ZeusMemory,launch:(id:string)=>void,save:()=>void,guided?:GuidedInterview){
  let memory=localMemory,betaStorage:string|undefined,accessChecked=false;
  const panel=el('section','','vq-panel next-nova'+(guided?' nova-chat':''));
  const status=el('p'),connection=el('p'),reply=el('p'),history=el('ol','','nova-history'),results=el('section');
  status.setAttribute('role','status');connection.setAttribute('role','status');
  reply.style.whiteSpace='pre-wrap';reply.style.overflowWrap='anywhere';
  const mode=el('select');
  mode.add(new Option('Entrevista vocacional','nextyou_interview'));
  mode.add(new Option('Conversación general','general'));
  const category=el('select');
  for(const name of categories)category.add(new Option(name,name));
  const message=el('textarea');message.rows=3;message.maxLength=guided?160:600;
  const confirmFact=el('input');confirmFact.type='checkbox';confirmFact.style.width='1.25rem';
  const label=(caption:string,control:HTMLElement)=>{
    const field=el('label',caption,'vq-field');field.append(control);return field;
  };
  const profile=el('ul');
  const profileDetails=el('details');profileDetails.append(el('summary','Ver datos del perfil'),profile);
  const fields=el('div');
  fields.append(label('Tema del perfil',category),label('Guardar este aporte como dato confirmado (hasta 100 caracteres)',confirmFact),profileDetails);
  const search=el('div','','nova-search'); search.hidden=true; search.setAttribute('role','status'); search.append(el('span','','nova-search-orbit'),el('strong','Encontrando tus carreras…'),el('p','Nova está analizando las profesiones del catálogo.')); const lifecycle=new AbortController();
  function store(){
    if(!betaStorage){save();return;}
    try{sessionStorage.setItem(betaStorage,JSON.stringify(memory));}catch{/* La beta puede continuar en memoria. */}
  }
  let active:AbortController|undefined,ready=false,catalogReady=false;
  let blockedSession:string|undefined;
  const confirmed=()=>memory.profile.filter(row=>row.state!=='skipped').map(({category,value})=>({category,value}));
  const sufficientFacts=(facts:Fact[])=>facts.length>=3 && facts.some(f=>f.category==='Intereses') && facts.some(f=>f.category==='Habilidades') && facts.some(f=>f.category==='Aspiraciones'||f.category==='Preferencias'); const enough=()=>sufficientFacts(confirmed());
  const pendingTopic=()=>topics.find(t=>!memory.profile.some(f=>f.category===t));
  function update(){
    const interview=mode.value==='nextyou_interview';
    fields.hidden=!!guided||!interview||!accessChecked;skip.hidden=!interview;recommend.hidden=!interview;results.hidden=!interview||!accessChecked;
    history.hidden=!guided&&!accessChecked;reply.hidden=!accessChecked;
    for(const control of [mode,category,message,confirmFact,reset])control.disabled=!!active;
    send.disabled=!ready||!!active;
    skip.disabled=!ready||!!active;
    recommend.disabled=!ready||!catalogReady||!!active||confirmed().length<2;
    if(guided){
      category.value=pendingTopic()??topics[0];
      const finished=(!!memory.sufficient&&enough())||!pendingTopic();
      send.disabled||=finished;
      skip.disabled||=finished;
      message.disabled||=finished;
      message.placeholder=finished?(enough()?'Tu perfil está listo.':'Puedes reiniciar o explorar todas las simulaciones.'):'Escribe tu respuesta…';
    }
    stop.disabled=!active;
    if(guided){stop.hidden=!active;send.hidden=!!active;retry.hidden=ready;recommend.hidden=!memory.sufficient||!enough();skip.hidden=!ready||!!memory.sufficient||!pendingTopic();}
        profile.replaceChildren(...categories.map(name=>{
      const fact=memory.profile.find(row=>row.category===name);
      const value=fact?.state==='skipped'?'Omitido':fact?.value??'Sin confirmar';
      return el('li',name+' · '+value+(fact?.state==='corrected'?' (corregido)':''));
    }));
  }
  async function check(){
    connection.textContent='Consultando ZEUS…';
    try{
      const response=await fetch('/api/nova-zeus',{signal:lifecycle.signal,headers:{Accept:'application/json'}});
      const state=await response.json();
      if(!response.ok)throw Error(state.error);
      if(typeof state.betaSession==='string'&&/^[a-f0-9]{32}$/.test(state.betaSession)){
        const key='nextyou-zeus-beta:'+state.betaSession+(guided?':'+guided.id:'');
        if(betaStorage!==key){
          if(betaStorage){try{sessionStorage.removeItem(betaStorage);}catch{/* Almacenamiento opcional. */}}
          memory={profile:[]};
          try{const stored=JSON.parse(sessionStorage.getItem(key)??'null');if(Array.isArray(stored?.profile))memory=stored;}catch{/* Almacenamiento opcional. */}
          history.replaceChildren();results.replaceChildren();reply.replaceChildren();message.value='';
          betaStorage=key;
          if(guided){memory.sufficient=enough();restoreHistory();}
        }
      }
      accessChecked=true;
      ready=state.ready;catalogReady=state.catalogReady;
      connection.textContent=!ready?'Modelo ZEUS no disponible.':state.busy?'ZEUS está ocupado.':
        catalogReady?'ZEUS conectado. Catálogo disponible.':'ZEUS conectado. Catálogo de recomendaciones pendiente.';
    }catch(error){
      if(lifecycle.signal.aborted)return;
      accessChecked=false;ready=false;catalogReady=false;connection.textContent=error instanceof SyntaxError?'El puente local de ZEUS no está disponible.':(error as Error).message;
    }
    update();
  }
  async function run(action:'send'|'skip'|'recommend'){
    if(active||!ready)return;
    const raw=message.value.trim();
    const text=action==='skip'?'Prefiero omitir este tema: '+category.value+'. Continúa con otro tema.':raw;
    const interview=mode.value==='nextyou_interview';
    if(guided&&action!=='recommend'&&((memory.sufficient&&enough())||!pendingTopic()))return;
    const saving=action==='skip'||(interview&&(!!guided||confirmFact.checked));
    if(action==='send'&&(!text||(saving&&text.length>(guided?160:100)))){
      status.textContent=text?'Resume tu respuesta para Nova.':'Escribe un mensaje para Nova.';return;
    }
    const recommendAction=action==='recommend';
    if(recommendAction&&(!catalogReady||confirmed().length<2))return;
    active=new AbortController();
    const controller=active; let automatic=false;
    const key=interview?'interview':'general';
    const expired=interview&&memory.touched!==undefined&&Date.now()-memory.touched>=30*60*1000;
    const existing=expired||(interview&&!memory.interviewScoped)?undefined:memory[key];
    const session=existing??crypto.randomUUID();
    const previous=memory.profile.find(row=>row.category===category.value);
    const next:Entry={category:category.value,value:action==='skip'?'':raw,state:action==='skip'?'skipped':previous?.value?'corrected':'confirmed'};
    const context=existing?undefined:interview?confirmed().filter(f=>!saving||f.category!==category.value)
      .map(f=>f.category+': '+f.value.replace(/\s+/g,' ')).join('\n'):'Sin datos del perfil para este modo.';

    const attempts=(memory.attempts?.[category.value]??0)+1; const hasDetail=action==='send'&&!vague(raw)&&/[\p{L}\p{N}]/u.test(raw); const conversationalText=guided&&!recommendAction
      ? 'Entrevista vocacional. Área actual: '+category.value+'. Respuesta literal del jugador: '+JSON.stringify(text)+'. Reconoce lo que dijo en una frase natural de máximo 18 palabras. No hagas preguntas, no sugieras carreras, no atribuyas habilidades no declaradas. Finaliza con [CONTINUAR] si aporta información concreta o [ACLARAR] si es ambigua.'
            : saving&&previous?.value&&action==='send'?'Corrijo mi dato de '+category.value+': '+text:text;
    const body=recommendAction?{mode:'nextyou_recommend',profile:confirmed()}:
      {mode:mode.value,session,context,text:conversationalText};
    status.textContent=expired&&!recommendAction?'La sesión expiró. Nova continúa con tus datos confirmados.':'Nova está generando…';
    if(recommendAction){results.replaceChildren();if(guided)search.hidden=false;}
    blockedSession=undefined;releaseSession.hidden=true;reply.textContent='';update();
    try{
      const response=await fetch('/api/nova-zeus',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal});
      if(!response.ok){
        const error=await response.json();
        if(response.status===401)void check();
        if(response.status===429&&error.code==='SESSION_LIMIT'&&typeof error.oldestSession==='string'){
          blockedSession=error.oldestSession;
          releaseSession.hidden=false;
        }
        throw Error(error.error);
      }
      if(recommendAction){
        const {options}=await response.json() as {options:OptionRow[]};
        if(guided){guided.complete(options);return;}
        results.append(el('h2','Profesiones para explorar'));
        for(const row of options){
          const card=el('article','','vq-card');
          card.append(el('h3',row.name),el('p',row.description),
            el('p','Podrías explorar '+row.activity+' a partir de lo que compartiste sobre '+row.fact+'.'),
            el('p','Habilidades que puedes explorar: '+row.subjects.join(', ')+'.'),
            button('Explorar profesión',()=>launch(row.id),'primary'));
          results.append(card);
        }
      }else{
        memory[key]=session;
        if(interview){memory.touched=Date.now();memory.interviewScoped=true;}
        store();
        if(!response.body)throw Error('ZEUS no devolvió una transmisión.');
        let output='';
        const finish=await readZeusStream(response.body,part=>{
          output+=part;
          if(!guided)reply.textContent=output;
        });
        const verdict=guided&&finish==='stop'?output.match(/\[(ACLARAR|CONTINUAR|LISTO)\]\s*$/)?.[1]:undefined;
        const accepted=guided&&hasDetail&&verdict!=='ACLARAR';
        const moveOn=!!guided&&(accepted||action==='skip'||attempts>=3);
        if(guided){
          (memory.attempts??={})[category.value]=attempts;
          if(moveOn&&!accepted){next.state='skipped';next.value='';}
        }
        if(saving&&(!guided||moveOn)){
          memory.profile=memory.profile.filter(row=>row.category!==next.category).concat(next);
          results.replaceChildren();
        }
        if(guided){memory.sufficient=enough();automatic=memory.sufficient&&catalogReady; const brief=output.replace(/\[(?:ACLARAR|CONTINUAR|LISTO)\]/g,'').trim().split(/(?<=[.!?])\s+/)[0]; const acknowledgement=brief&&!/[¿?]/.test(brief)&&brief.split(/\s+/).length<=24?brief:''; const question=memory.sufficient?'Ya tengo suficiente información para buscar tus carreras.':moveOn?(pendingTopic()?questions[pendingTopic()!]:'Aún faltan datos para recomendar carreras. Puedes reiniciar la entrevista o explorar todas las simulaciones.'):'¿Puedes contarme un ejemplo concreto sobre '+category.value.toLowerCase()+'?'; reply.textContent=[acknowledgement,question].filter(Boolean).join('\n\n');}
        store();message.value='';confirmFact.checked=false;
        const turn=el('li');turn.append(el('p',text),el('p',guided?reply.textContent??'':'Nova · '+reply.textContent));history.append(turn);
        if(guided){(memory.turns??=[]).push({answer:text,question:reply.textContent??''});store();}
        if(history.children.length>24)history.firstElementChild?.remove();
        reply.textContent='';
        if(finish==='length'&&!guided){status.textContent='Nova alcanzó el límite de respuesta.';return;}
      }
      status.textContent=guided?(memory.sufficient?'Perfil listo.':''):'Respuesta completa.';
    }catch(error){
      if(!lifecycle.signal.aborted)status.textContent=controller.signal.aborted?
        'Respuesta detenida. ZEUS puede tardar unos instantes en quedar libre.':(error as Error).message;
    }finally{active=undefined;search.hidden=true;if(!lifecycle.signal.aborted){update();if(automatic)void run('recommend');}}
  }
  const send=button(guided?'↑':'Enviar a Nova',()=>void run('send'),'primary'); send.setAttribute('aria-label','Enviar a Nova');
  const skip=button('Omitir tema',()=>void run('skip'));
  const recommend=button(guided?'Ver mis simulaciones':'Pedir recomendaciones',()=>void run('recommend'));
  const stop=button(guided?'■':'Detener respuesta',()=>active?.abort()); stop.setAttribute('aria-label','Detener respuesta'); const retry=button('Reconectar',()=>void check(),'quiet');
  const releaseSession=button('Cerrar la sesión más antigua',()=>void releaseOldest());
  releaseSession.hidden=true;
  async function releaseOldest(){
    const session=blockedSession;
    if(active||!session||!window.confirm('¿Cerrar la conversación más antigua de este navegador? Se borrará su historial en ZEUS.'))return;
    active=new AbortController();
    releaseSession.disabled=true;update();
    try{
      const response=await fetch('/api/nova-zeus',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'delete',session}),signal:AbortSignal.any([active.signal,AbortSignal.timeout(5000)])});
      if(!response.ok)throw Error((await response.json()).error);
      if(memory.general===session)delete memory.general;
      if(memory.interview===session){delete memory.interview;delete memory.interviewScoped;delete memory.touched;}
      store();
      blockedSession=undefined;releaseSession.hidden=true;
      status.textContent='Sesión cerrada. Puedes volver a enviar tu mensaje.';
    }catch(error){
      if(!lifecycle.signal.aborted)status.textContent=(error as Error).message;
    }finally{
      active=undefined;releaseSession.disabled=false;
      if(!lifecycle.signal.aborted)update();
    }
  }
  const reset=button('Reiniciar entrevista',()=>void resetInterview());
  async function resetInterview(){
    if(active||!window.confirm('¿Borrar el perfil confirmado y empezar una entrevista nueva?'))return;
    const session=memory.interview;
    const scoped=memory.interviewScoped;
    memory.profile=[];delete memory.sufficient;delete memory.attempts;delete memory.turns;delete memory.interview;delete memory.interviewScoped;delete memory.touched;store();
    results.replaceChildren();history.replaceChildren();reply.textContent='';message.value='';confirmFact.checked=false;
    if(!session){status.textContent='Entrevista reiniciada.';update();return;}
    if(!scoped){status.textContent='Perfil local borrado. La sesión anterior caduca en ZEUS.';update();return;}
    active=new AbortController();
    status.textContent='Borrando la sesión en ZEUS…';update();
    try{
      const response=await fetch('/api/nova-zeus',{method:'POST',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'delete',session}),
        signal:AbortSignal.any([active.signal,AbortSignal.timeout(5000)])});
      if(!response.ok)throw Error('Borrado remoto fallido');
      status.textContent='Entrevista reiniciada. Se eliminó la sesión de ZEUS.';
    }catch{
      if(!lifecycle.signal.aborted)status.textContent='Perfil local borrado. No se pudo confirmar el borrado de la sesión en ZEUS.';
    }finally{
      active=undefined;
      if(!lifecycle.signal.aborted)update();
    }
  }
  mode.addEventListener('change',()=>{history.replaceChildren();reply.textContent='';message.value='';confirmFact.checked=false;update();});
  function restoreHistory(){
    history.replaceChildren();
    for(const turn of memory.turns??[]){
      const item=el('li');item.append(el('p',turn.answer),el('p',guided?turn.question:'Nova · '+turn.question));history.append(item);
    }
    if(guided&&memory.turns?.length&&!memory.attempts&&pendingTopic()){
      const item=el('li');
      item.append(el('p',''),el('p',questions[pendingTopic()!]));
      history.append(item);
    }
  }
  message.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();void run('send');}});
  history.setAttribute('aria-live','polite');
  reply.setAttribute('aria-live','polite');
  if(guided){
    const header=el('div','','nova-chat-header');
    const identity=el('div','','nova-chat-identity');
    identity.append(portrait('nova','smile'),el('strong','Nova'));
    const menu=el('details','','nova-chat-menu');
    const summary=el('summary','⋯');
    summary.setAttribute('aria-label','Opciones de conversación');
    menu.append(summary,skip,reset,button('Explorar todas las simulaciones',guided.explore,'quiet'));
    header.append(identity,menu);
    const greeting=el('p','¿Qué te gusta hacer en tu tiempo libre o qué temas te interesan?','nova-chat-greeting');
    const thread=el('div','','nova-chat-thread');
    thread.append(greeting,history,reply);
    const composer=el('div','','nova-chat-composer');
    message.placeholder='Escribe tu respuesta…';
    message.setAttribute('aria-label','Mensaje para Nova');
    message.rows=2;
    composer.append(message,send,stop);
    const footer=el('div','','nova-chat-footer');
    footer.append(status,connection,retry,releaseSession,recommend,composer);
    panel.append(header,thread,search,footer);
    memory.sufficient=enough();restoreHistory();
    const observer=new MutationObserver(()=>{thread.scrollTop=thread.scrollHeight;});
    observer.observe(thread,{childList:true,subtree:true,characterData:true});
    lifecycle.signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
  }else{
    panel.append(portrait('nova','smile'),connection,label('Modo de Nova',mode),el('p','Cuéntame qué te gusta hacer o qué te gustaría probar. Puedes omitir temas y corregir tus respuestas.'));
    panel.append(history,reply,status,label('Mensaje para Nova',message),fields,
      group(send,skip,recommend,stop,reset,releaseSession,button('Comprobar conexión',()=>void check())),results);
  }
  page.append(panel);update();void check();
  return ()=>{lifecycle.abort();active?.abort();};
}
