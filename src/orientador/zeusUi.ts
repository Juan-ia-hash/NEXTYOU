import {readZeusStream} from './zeusStream.ts';
import {button,el,group} from './components.ts';
import {portrait} from './art.ts';

type Fact={category:string;value:string};
type Entry=Fact&{state:'confirmed'|'corrected'|'skipped'};
type OptionRow={id:string;name:string;description:string;fact:string;activity:string;subjects:string[]};
export type ZeusMemory={profile:Entry[];interview?:string;interviewScoped?:boolean;general?:string;touched?:number};
const categories=['Intereses','Gustos','Habilidades','Experiencias','Valores','Aspiraciones','Preferencias','Actividades','Dificultades','Estudios'];

export function mountZeus(page:HTMLElement,localMemory:ZeusMemory,launch:(id:string)=>void,save:()=>void){
  let memory=localMemory,betaStorage:string|undefined,accessChecked=false;
  const panel=el('section','','vq-panel next-nova');
  const status=el('p'),connection=el('p'),reply=el('p'),history=el('ol','','nova-history'),results=el('section');
  status.setAttribute('role','status');connection.setAttribute('role','status');
  reply.style.whiteSpace='pre-wrap';reply.style.overflowWrap='anywhere';
  const mode=el('select');
  mode.add(new Option('Entrevista vocacional','nextyou_interview'));
  mode.add(new Option('Conversación general','general'));
  const category=el('select');
  for(const name of categories)category.add(new Option(name,name));
  const message=el('textarea');message.rows=3;message.maxLength=600;
  const confirmFact=el('input');confirmFact.type='checkbox';confirmFact.style.width='1.25rem';
  const label=(caption:string,control:HTMLElement)=>{
    const field=el('label',caption,'vq-field');field.append(control);return field;
  };
  const profile=el('ul');
  const profileDetails=el('details');profileDetails.append(el('summary','Ver datos del perfil'),profile);
  const fields=el('div');
  fields.append(label('Tema del perfil',category),label('Guardar este aporte como dato confirmado (hasta 100 caracteres)',confirmFact),profileDetails);
  const lifecycle=new AbortController();
  const access=el('form');
  const logout=button('Cerrar acceso a ZEUS',()=>void closeAccess());
  logout.hidden=true;
  function store(){
    if(!betaStorage){save();return;}
    try{sessionStorage.setItem(betaStorage,JSON.stringify(memory));}catch{/* La beta puede continuar en memoria. */}
  }
  async function closeAccess(){
    if(active)return;
    try{
      const response=await fetch('/api/nova-zeus',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'logout'}),signal:lifecycle.signal});
      if(!response.ok)throw Error('No se pudo cerrar el acceso.');
      if(betaStorage)sessionStorage.removeItem(betaStorage);
      ready=false;memory={profile:[]};betaStorage=undefined;
      history.replaceChildren();results.replaceChildren();reply.replaceChildren();message.value='';
      await check();
    }catch(error){if(!lifecycle.signal.aborted)status.textContent=(error as Error).message;}
  }
  const invite=el('input');invite.type='password';invite.autocomplete='off';invite.maxLength=48;
  const accessSubmit=el('button','Acceder a la beta','primary');accessSubmit.type='submit';
  access.append(label('Invitación privada de ZEUS',invite),accessSubmit);access.hidden=true;
  access.addEventListener('submit',async event=>{
    event.preventDefault();accessSubmit.disabled=true;
    try{
      const response=await fetch('/api/nova-zeus',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'login',invitation:invite.value.trim()}),signal:lifecycle.signal});
      const data=await response.json();
      if(!response.ok)throw Error(data.error);
      invite.value='';await check();
    }catch(error){if(!lifecycle.signal.aborted)status.textContent=(error as Error).message;}
    finally{accessSubmit.disabled=false;}
  });
  let active:AbortController|undefined,ready=false,catalogReady=false;
  const confirmed=()=>memory.profile.filter(row=>row.state!=='skipped').map(({category,value})=>({category,value}));
  function update(){
    const interview=mode.value==='nextyou_interview';
    logout.disabled=!!active;
    fields.hidden=!interview||!accessChecked;skip.hidden=!interview;recommend.hidden=!interview;results.hidden=!interview||!accessChecked;
    history.hidden=!accessChecked;reply.hidden=!accessChecked;
    for(const control of [mode,category,message,confirmFact,reset])control.disabled=!!active;
    send.disabled=!ready||!!active;
    skip.disabled=!ready||!!active;
    recommend.disabled=!ready||!catalogReady||!!active||confirmed().length<2;
    stop.disabled=!active;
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
      access.hidden=state.inviteRequired!==true;
      if(!response.ok)throw Error(state.error);
      if(typeof state.betaSession==='string'&&/^[a-f0-9]{32}$/.test(state.betaSession)){
        const key='nextyou-zeus-beta:'+state.betaSession;
        if(betaStorage!==key){
          if(betaStorage){try{sessionStorage.removeItem(betaStorage);}catch{/* Almacenamiento opcional. */}}
          memory={profile:[]};
          try{const stored=JSON.parse(sessionStorage.getItem(key)??'null');if(Array.isArray(stored?.profile))memory=stored;}catch{/* Almacenamiento opcional. */}
          history.replaceChildren();results.replaceChildren();reply.replaceChildren();message.value='';
          betaStorage=key;
        }
      }
      accessChecked=true;logout.hidden=!betaStorage;
      ready=state.ready;catalogReady=state.catalogReady;
      connection.textContent=!ready?'Modelo ZEUS no disponible.':state.busy?'ZEUS está ocupado.':
        catalogReady?'ZEUS conectado. Catálogo disponible.':'ZEUS conectado. Catálogo de recomendaciones pendiente.';
    }catch(error){
      if(lifecycle.signal.aborted)return;
      accessChecked=false;logout.hidden=true;ready=false;catalogReady=false;connection.textContent=error instanceof SyntaxError?'El puente local de ZEUS no está disponible.':(error as Error).message;
    }
    update();
  }
  async function run(action:'send'|'skip'|'recommend'){
    if(active||!ready)return;
    const raw=message.value.trim();
    const text=action==='skip'?'Prefiero omitir este tema: '+category.value+'. Continúa con otro tema.':raw;
    const interview=mode.value==='nextyou_interview';
    const saving=action==='skip'||(interview&&confirmFact.checked);
    if(action==='send'&&(!text||(saving&&text.length>100))){
      status.textContent=text?'Resume el dato confirmado en hasta 100 caracteres.':'Escribe un mensaje para Nova.';return;
    }
    const recommendAction=action==='recommend';
    if(recommendAction&&(!catalogReady||confirmed().length<2))return;
    active=new AbortController();
    const controller=active;
    const key=interview?'interview':'general';
    const expired=interview&&memory.touched!==undefined&&Date.now()-memory.touched>=30*60*1000;
    const existing=expired||(interview&&!memory.interviewScoped)?undefined:memory[key];
    const session=existing??crypto.randomUUID();
    const previous=memory.profile.find(row=>row.category===category.value);
    const next:Entry={category:category.value,value:action==='skip'?'':raw,state:action==='skip'?'skipped':previous?.value?'corrected':'confirmed'};
    const context=existing?undefined:interview?confirmed().filter(f=>!saving||f.category!==category.value)
      .map(f=>f.category+': '+f.value.replace(/\s+/g,' ')).join('\n'):'Sin datos del perfil para este modo.';
    const body=recommendAction?{mode:'nextyou_recommend',profile:confirmed()}:
      {mode:mode.value,session,context,text:saving&&previous?.value&&action==='send'?'Corrijo mi dato de '+category.value+': '+text:text};
    status.textContent=expired&&!recommendAction?'La sesión expiró. Nova continúa con tus datos confirmados.':'Nova está generando…';
    if(recommendAction)results.replaceChildren();
    reply.textContent='';update();
    try{
      const response=await fetch('/api/nova-zeus',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal});
      if(!response.ok){const error=await response.json();if(error.inviteRequired)void check();throw Error(error.error);}
      if(recommendAction){
        const {options}=await response.json() as {options:OptionRow[]};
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
        if(!response.body)throw Error('ZEUS no devolvió una transmisión.');
        const finish=await readZeusStream(response.body,part=>reply.append(part));
        memory[key]=session;
        if(interview){memory.touched=Date.now();memory.interviewScoped=true;}
        if(saving){
          memory.profile=memory.profile.filter(row=>row.category!==next.category).concat(next);
          results.replaceChildren();
        }
        store();message.value='';confirmFact.checked=false;
        const turn=el('li');turn.append(el('p',text),el('p','Nova · '+reply.textContent));history.append(turn);
        if(history.children.length>24)history.firstElementChild?.remove();
        reply.textContent='';
        if(finish==='length'){status.textContent='Nova alcanzó el límite de respuesta.';return;}
      }
      status.textContent='Respuesta completa.';
    }catch(error){
      if(!recommendAction&&!lifecycle.signal.aborted){
        delete memory[key];store();
      }
      if(!lifecycle.signal.aborted)status.textContent=controller.signal.aborted?
        'Respuesta detenida. ZEUS puede tardar unos instantes en quedar libre.':(error as Error).message;
    }finally{active=undefined;if(!lifecycle.signal.aborted)update();}
  }
  const send=button('Enviar a Nova',()=>void run('send'),'primary');
  const skip=button('Omitir tema',()=>void run('skip'));
  const recommend=button('Pedir recomendaciones',()=>void run('recommend'));
  const stop=button('Detener respuesta',()=>active?.abort());
  const reset=button('Reiniciar entrevista',()=>void resetInterview());
  async function resetInterview(){
    if(active||!window.confirm('¿Borrar el perfil confirmado y empezar una entrevista nueva?'))return;
    const session=memory.interview;
    const scoped=memory.interviewScoped;
    memory.profile=[];delete memory.interview;delete memory.interviewScoped;delete memory.touched;store();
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
  panel.append(portrait('nova','smile'),connection,access,logout,label('Modo de Nova',mode),
    el('p','Cuéntame qué te gusta hacer o qué te gustaría probar. Puedes omitir temas y corregir tus respuestas.'),history,reply,status,
    label('Mensaje para Nova',message),fields,group(send,skip,recommend,stop,reset,button('Comprobar conexión',()=>void check())),results);
  page.append(panel);update();void check();
  return ()=>{lifecycle.abort();active?.abort();};
}
