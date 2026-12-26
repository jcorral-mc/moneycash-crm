import {turno} from '../services/turno.js'
import {pesos,formato} from '../services/corte.service.js'
function el(tag,t=''){const x=document.createElement(tag);x.textContent=t;return x}
function boton(t,f){const b=el('button',t);b.type='button';b.onclick=f;return b}

export function verTurno(root,perfil,rpc,volver){
 const t=turno(perfil.corte,rpc)
 const direccion=perfil.perfil==='direccion'
 const zona=el('div'), aviso=el('p')
 aviso.setAttribute('role','status')
 root.replaceChildren(el('small',direccion?'DIRECCIÓN · VISTA DEL TURNO':'OPERACIONES · PILOTO'),
  el('h1','Conciliación'),el('p','Revisión individual de la copia. Se guarda en Supabase sin modificar bancos, créditos ni el corte original.'),aviso,zona)
 if(direccion)root.append(boton('Salir de la vista del turno',volver))
 if(!perfil.facultades.includes('conciliacion')){
  aviso.textContent='La cuenta no tiene permiso para conciliar.'
  return
 }
 async function actualizar(id=null,d=null){
  if(t.estado().ocupado)return
  zona.replaceChildren()
  aviso.textContent=id===null?'Comprobando pendientes…':'Guardando revisión…'
  try{
   if(id===null)await t.leer()
   else await t.decidir(id,d)
  }catch{
   aviso.textContent='Turno bloqueado. No pudimos confirmar los pendientes. Actualiza antes de continuar.'
   zona.append(boton('Volver a consultar',()=>actualizar()))
   return
  }
  const {datos,bloqueo}=t.estado()
  const {pendientes,revisados}=datos
  aviso.textContent=bloqueo?'Inicio bloqueado hasta revisar los pagos pendientes.':'Inicio de Operaciones · Sin pendientes'
  const suma=pendientes.reduce((a,x)=>a+Math.round(x.monto*100),0)/100
  zona.append(el('h2',pendientes.length+' por revisar · '+pesos(suma)))
  for(const x of pendientes){
   const card=el('article'),acciones=el('div')
   card.append(el('small','FILA '+x.fila+' · '+formato('FECHA',x.fecha)),el('h2',pesos(x.monto)),
    el('p',[x.tipo,x.cuenta].filter(Boolean).join(' · ')),acciones)
   function opciones(){
    acciones.replaceChildren(...['validado','rechazado'].map(d=>boton(d==='validado'?'Validar':'Rechazar',()=>{
     acciones.replaceChildren(el('p','¿Marcar como '+d+' en esta prueba? La decisión queda registrada para este corte.'),
      boton('Confirmar '+(d==='validado'?'validación':'rechazo'),()=>actualizar(x.fila,d)),boton('Cancelar',opciones))
    })))
   }
   opciones()
   zona.append(card)
  }
  zona.append(boton('Actualizar pendientes',()=>actualizar()))
  if(revisados.length){
   zona.append(el('h2','Revisados · '+revisados.length))
   for(const x of revisados){
    const cuando=new Date(x.momento).toLocaleString('es-MX',{timeZone:'America/Mexico_City'})
    zona.append(el('p','Fila '+x.fila+' · '+pesos(x.monto)+' · '+x.decision+' · '+cuando))
   }
  }
 }
 return actualizar()
}
export function verPerfil(root,p,abrir){
 root.replaceChildren(el('h1','Mi perfil y permisos'),el('p','Permisos de la sesión en Supabase. Solo consulta.'))
 const ficha=el('article')
 ficha.append(el('small',p.perfil==='direccion'?'DIRECCIÓN':'OPERACIONES'),el('h2','Corte '+p.corte))
 for(const [k,nombre] of Object.entries({corte:'Consulta del corte completo',directorio:'Nombres del directorio',gestion:'Gestión y rutas',conciliacion:'Revisión de pendientes'})){
  ficha.append(el('p',(p.facultades.includes(k)?'Habilitado · ':'Sin acceso · ')+nombre))
 }
 root.append(ficha)
 if(p.facultades.includes('conciliacion'))root.append(boton('Abrir turno de conciliación',abrir))
}
