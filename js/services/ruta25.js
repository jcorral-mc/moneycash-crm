export function turno(dia,hora){
 if(!/^\d{4}-\d\d-\d\d$/.test(dia)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora))throw Error('Revisa fecha y hora.')
 const d=new Date(dia+'T12:00:00Z')
 if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==dia)throw Error('Fecha inválida.')
 const n=d.getUTCDay(),abierta=n!==0&&hora>='09:00'&&(n!==6||hora<'14:00')
 d.setUTCDate(d.getUTCDate()-((n+6)%7))
 return {cupo:n===6?5:n?10:0,abierta,tarde:abierta&&hora>'09:05',lunes:d.toISOString().slice(0,10)}
}
export function operar(campo,dia,rol,accion,d={}){
 const t=turno(dia,d.hora??'09:01'),r=campo[dia]??{tareas:[],log:[]}
 const exigir=(ok,msg='Acción fuera de turno.')=>{if(!ok)throw Error(msg)}
 exigir(!r.cerrada&&t.cupo,'Ruta cerrada o domingo.')
 const sup=['Hugo','Paco'].includes(rol),campoRol=rol==='Eduardo'
 switch(accion){
  case 'Asignar':
   exigir(rol==='Hugo'&&!r.inicio&&r.tareas.length<t.cupo&&['Cobranza','Verificación','Mensajería'].includes(d.tipo))
   r.tareas.push({tipo:d.tipo});delete r.faltantes;break
  case 'Autorizar faltantes':
   exigir(sup&&!r.inicio&&r.tareas.length>0&&r.tareas.length<t.cupo);r.faltantes=rol;break
  case 'Autorizar demora':exigir(sup&&!r.inicio&&t.tarde);r.demora=rol;break
  case 'Iniciar':
   exigir(campoRol&&!r.inicio&&t.abierta&&r.tareas.length)
   exigir(r.tareas.length===t.cupo||r.faltantes,'Se necesita autorizar la ruta incompleta.')
   exigir(!t.tarde||r.demora,'A partir de las 09:06 requiere autorización de demora.')
   exigir(!Object.keys(campo).some(k=>k<dia&&campo[k].inicio&&!campo[k].cerrada),'Hugo debe cerrar la ruta anterior.')
   r.inicio=d.hora??'09:01';break
  case 'Visitar':
   exigir(campoRol&&r.inicio&&!r.fin&&r.tareas[d.i]&&!r.tareas[d.i].hecha)
   exigir(d.foto&&d.gps,'Falta foto o ubicación de prueba.')
   r.tareas[d.i].hecha=true;break
  case 'Finalizar':exigir(campoRol&&r.inicio&&!r.fin&&r.tareas.every(x=>x.hecha),'Faltan tareas o evidencias.');r.fin=true;break
  case 'Cerrar':exigir(rol==='Hugo'&&r.fin);r.cerrada=true;break
  default:throw Error('Acción desconocida.')
 }
 r.log.push(rol+' · '+accion+(accion==='Visitar'?' · '+(d.i+1):''));campo[dia]=r
}
