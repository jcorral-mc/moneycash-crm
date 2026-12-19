import {roles,tiposPanel,bandeja,abierta} from '../services/revision.service.js?v=16';
function n(t,s=''){const a=document.createElement(t);a.textContent=s;return a}
function btn(s,f){const a=n('button',s);a.type='button';a.onclick=f;return a}
function selector(s,opciones,v,fn){
 const l=n('label',s),a=n('select');for(const x of opciones)a.add(new Option(x.replaceAll('_',' '),x));
 a.value=v;a.onchange=()=>fn(a.value);l.append(a);return l;
}
export function panelPrueba(root,m=bandeja(),rol='Hugo',volver){
 const body=n('div'),hist=n('div'),msg=n('p');
 msg.setAttribute('role','status');
 const tabs=n('div');tabs.className='roles';
 function accion(fn){try{fn();msg.textContent=m.log[0]||''}catch(e){msg.textContent=e.message}render()}
 function render(){
  tabs.replaceChildren();body.replaceChildren();hist.replaceChildren();
  for(const u of ['Panel',...roles]){
   const b=btn(u,()=>{rol=u;msg.textContent='';render()});b.setAttribute('aria-pressed',String(rol===u));tabs.append(b);
  }
  const abiertaHoy=abierta(m.cfg.modo);
  body.append(n('b','Tubería '+(abiertaHoy?'abierta':'pausada')+' · '+m.cfg.modo));
  if(rol==='Panel'){
   const rev=m.cfg.rev;
   body.append(selector('Recepción de prospectos',['AUTO','ABIERTA','PAUSADA'],m.cfg.modo,v=>accion(()=>m.modo(v,rev))),
    n('p','En automático se abre el 2 de enero de 2027 a las 00:00 de Guadalajara. La pausa permite la primera revisión.'),
    n('h3','Responsables de prueba'),n('p','Descuento para liquidar · Hugo (fijo). Las demás categorías arrancan compartidas en este ejemplo.'));
   const grid=n('div');grid.className='asignaciones';
   for(const t of tiposPanel.slice(1))grid.append(selector(t.replaceAll('_',' '),['Compartida',...roles],m.reglas[t]||'Compartida',v=>accion(()=>m.asignar(t,v==='Compartida'?'':v))));
   body.append(grid);
  }else{
   const lista=m.listar(rol);body.append(n('h3',lista.length+' solicitudes de ejemplo'));
   for(const f of lista.sort((x,y)=>Number(!!y.resumen)-Number(!!x.resumen)||Number(y.doble)-Number(x.doble))){
    const row=n('div');row.className='cuota';
    const yes=btn(f.doble&&!f.vistos.length?'Dar visto bueno':'Aprobar',()=>accion(()=>m.resolver(rol,f.id,true)));yes.disabled=!f.aprobar;
    row.append(n('b',f.tipo.replaceAll('_',' ')+' · '+f.id),n('span',f.doble?(f.vistos.length?'Paso 2 de 2 · Revisó Hugo':'Paso 1 de 2 · Después revisa Lorena'):'Revisión simple'));
    if(f.resumen)row.append(n('span',f.resumen));
    if(!f.aprobar)row.append(n('span','La aprobación final requiere abrir Tubería.'));
    const a=n('div');a.append(yes,btn('Rechazar',()=>accion(()=>m.resolver(rol,f.id,false))));row.append(a);body.append(row);
   }
  }
  if(m.log.length){hist.append(n('h3','Historial de esta prueba'));for(const l of m.log)hist.append(n('p',l))}
 }
 root.replaceChildren(n('summary','Panel y autorizaciones · Prueba por perfil'),n('p','Escenarios ficticios. Cambia de perfil para probar la secuencia. Las decisiones y ajustes se borran al salir. No se envían avisos ni se modifica la recepción real.'),...(volver?[btn('Ver seguimiento en Gestión',volver)]:[]),tabs,msg,body,hist,...(volver?[]:[btn('Reiniciar ejemplos',()=>panelPrueba(root))]));render();
}
