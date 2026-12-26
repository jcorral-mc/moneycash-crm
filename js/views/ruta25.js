import {turno,operar} from '../services/ruta25.js'
import {hoy} from '../services/reglas25.js'
const n=(t,s='')=>{const x=document.createElement(t);x.textContent=s;return x}
export function rutaCampo(root,g){
 const l=n('div'),out=n('div'),error=n('p');l.className='gLine';root.append(n('p','Práctica semanal · Solo tareas ficticias. Se simulan foto y ubicación sin activar cámara ni GPS.'),l,error,out)
 function control(t,v,opts){
  const a=n('label',t),x=n(Array.isArray(opts)?'select':'input')
  if(Array.isArray(opts))for(const o of opts)x.add(new Option(o,o))
  else x.type=opts
  x.value=v;x.onchange=render;a.append(x);l.append(a);return x
 }
 const dia=control('Día',hoy(),'date'),hora=control('Hora local de prueba','09:01','time'),rol=control('Perfil','Hugo',['Hugo','Paco','Eduardo','Jorge'])
 function render(){
  out.replaceChildren();error.textContent=''
  let t
  try{t=turno(dia.value,hora.value)}catch(e){error.textContent=e.message;return}
  const r=g.campo[dia.value]||{tareas:[],log:[]},hechas=r.tareas.filter(x=>x.hecha).length
  const semana=Object.entries(g.campo).filter(([d])=>turno(d,'09:00').lunes===t.lunes).sort(([a],[b])=>a.localeCompare(b))
  const suma=semana.reduce((s,[,v])=>s+v.tareas.filter(x=>x.hecha).length,0)
  out.append(n('h3','Semana del '+t.lunes+' · '+suma+' de 55'),n('p','Hoy · '+hechas+' terminadas · '+r.tareas.length+' asignadas de '+t.cupo+' · '+(r.cerrada?'Cerrada':r.fin?'Pendiente de Hugo':r.inicio?'En campo':t.abierta?'Disponible':'Fuera de horario')))
  function boton(p,a,datos={},texto=a){
   const b=n('button',texto);b.type='button';b.onclick=()=>{try{operar(g.campo,dia.value,rol.value,a,{hora:hora.value,...datos});g.cambio();render()}catch(e){error.textContent=e.message}};p.append(b)
  }
  const acciones=n('div');acciones.className='gLine';out.append(acciones)
  if(!r.inicio&&t.cupo){
   if(rol.value==='Hugo'&&r.tareas.length<t.cupo)for(const tipo of ['Cobranza','Verificación','Mensajería'])boton(acciones,'Asignar',{tipo},'+ '+tipo)
   if(['Hugo','Paco'].includes(rol.value)){
    if(!r.faltantes&&r.tareas.length&&r.tareas.length<t.cupo)boton(acciones,'Autorizar faltantes')
    if(t.tarde&&!r.demora)boton(acciones,'Autorizar demora')
   }
   if(rol.value==='Eduardo')boton(acciones,'Iniciar')
  }
  r.tareas.forEach((x,i)=>{
   const row=n('div',(i+1)+' · '+x.tipo+' · '+(x.hecha?'Completada':'Pendiente'));row.className='gRow'
   if(!x.hecha&&r.inicio&&rol.value==='Eduardo')boton(row,'Visitar',{i,foto:true,gps:true},'Simular foto y ubicación')
   out.append(row)
  })
  if(r.inicio&&!r.fin&&rol.value==='Eduardo')boton(acciones,'Finalizar')
  if(r.fin&&!r.cerrada&&rol.value==='Hugo')boton(acciones,'Cerrar')
  for(const [d,v] of semana){const det=n('details');det.append(n('summary',d+' · '+(v.cerrada?'Cerrada':'En seguimiento')));for(const h of v.log)det.append(n('p',h));out.append(det)}
 }
 render()
}
