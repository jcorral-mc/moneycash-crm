// Modelo de comparación. No otorga permisos ni modifica solicitudes.
export const tiposPanel=Object.freeze(['DESCUENTO','MULTA','MULTA_NEG','CAPITALIZACION','COMBINACION','EXTRAORDINARIO','TRANSFERENCIA','INGRESO DIRECTO','SALIDA DIRECTA','CAPITAL ACREEDOR','AJUSTE DE CUENTA','REFINANCIAMIENTO']);
export function pendientesPara(items,asignaciones,usuario){
 if(!usuario)return [];
 return items.filter(x=>x.raw?.estatus==='PENDIENTE'&&tiposPanel.includes(x.tipo)
 &&Array.isArray(asignaciones?.[x.tipo])&&asignaciones[x.tipo].includes(usuario));
}
// Solo para solicitudes que Script identifica como dobles. No decide la elegibilidad.
export function siguienteRevision(s,orden){
 if(!s.doble||s.estatus!=='PENDIENTE')return null;
 if(!Array.isArray(orden)||orden.length!==2||!orden.every(x=>typeof x==='string'&&x.trim())||orden[0]===orden[1])throw Error('Revisores inválidos');
 const vistos=s.vistos??[];
 if(!Array.isArray(vistos)||vistos.length>2||vistos.some((id,i)=>id!==orden[i]))throw Error('Secuencia inconsistente');
 return orden[vistos.length]??null;
}
export function registrarVisto(s,orden,actor){
 if(!actor||siguienteRevision(s,orden)!==actor)throw Error('Fuera de turno');
 return {...s,vistos:[...(s.vistos??[]),actor]};
}

export const roles=['Hugo','Paco','Lorena'];
const orden=['Hugo','Lorena'];
export const abierta=(modo,t=Date.now())=>modo==='ABIERTA'||modo==='AUTO'&&t>=Date.parse('2027-01-02T00:00:00-06:00');
export const motivos=['Falta documentación','Saldo incorrecto','Calendario por revisar','Datos incompletos']
export function bandeja(prev,guardar=()=>{}){
 const cfg={modo:'AUTO',rev:0},log=[],reglas={DESCUENTO:'Hugo'};
 const filas=[...tiposPanel,'RENOVACIÓN','REACTIVACIÓN'].map((tipo,i)=>({id:i+1,tipo,doble:tipo==='RENOVACIÓN',estatus:'PENDIENTE',vistos:[]}));
 if(prev){Object.assign(cfg,prev.cfg);Object.assign(reglas,prev.reglas);log.push(...prev.log);filas.splice(0,filas.length,...prev.filas)}
 function asignar(tipo,u){
  if(!tiposPanel.includes(tipo)||tipo==='DESCUENTO'||(u&&!roles.includes(u)))throw Error('Asignación no permitida.');
  reglas[tipo]=u;log.unshift(tipo+' · '+(u||'Compartida'));guardar();
 }
 function modo(m,rev){
  if(rev!==cfg.rev||!['ABIERTA','PAUSADA','AUTO'].includes(m))throw Error('Actualiza el estado de recepción.');
  if(m!==cfg.modo){cfg.modo=m;cfg.rev++;log.unshift('Tubería · '+m);guardar()}
 }
 function listar(u){
  if(!roles.includes(u))return [];
  return filas.filter(f=>f.estatus==='PENDIENTE'&&(f.tipo==='REACTIVACIÓN'?u==='Hugo':f.doble?siguienteRevision(f,orden)===u:!reglas[f.tipo]||reglas[f.tipo]===u))
   .map(f=>({...f,aprobar:f.tipo==='REACTIVACIÓN'?abierta(cfg.modo):!f.doble||!f.vistos.length||abierta(cfg.modo)}));
 }
 function resolver(u,id,si,motivo){
  const f=listar(u).find(x=>x.id===id);
  if(!f||typeof si!=='boolean'||si&&!f.aprobar)throw Error('Acción fuera de turno o recepción pausada.');
  const item=filas.find(x=>x.id===id);
  if(!si&&(f.doble||f.tipo==='REACTIVACIÓN')){
   if(!motivos.includes(motivo))throw Error('Indica el motivo del rechazo.')
   item.motivo=motivo
  }
  if(si&&f.tipo==='REACTIVACIÓN')item.vistos=[u]
  if(si&&f.doble)item.vistos=registrarVisto(f,orden,u).vistos;
  const sigue=si&&f.doble&&siguienteRevision(item,orden);
  if(si&&!sigue)item.aprobadaEn=Date.now();
  item.estatus=sigue?'PENDIENTE':si?'APROBADA':'RECHAZADA';
  log.unshift(u+' · '+f.tipo+' · '+id+' · '+(sigue?'Primer visto bueno, pasa a Lorena':item.estatus));guardar();
 }
 function solicitar(tipo,resumen){
  if(!["RENOVACIÓN","REACTIVACIÓN"].includes(tipo))throw Error("Tipo inválido");
  const f={tipo,resumen,id:filas.length+1,doble:tipo==='RENOVACIÓN',estatus:"PENDIENTE",vistos:[]};
  filas.push(f);return f;
 }
 return {cfg,log,reglas,exportar:()=>({filas,cfg,log,reglas}),buscar:id=>filas.find(f=>f.id===id),asignar,modo,listar,resolver,solicitar};
}
