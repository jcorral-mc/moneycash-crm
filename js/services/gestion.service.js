import {bandeja,abierta} from './revision.service.js?v=16'
import {calcularEtapa,accionEtapa} from './tuberia_etapas.service.js'
import {cotizar,TIPOS_CREDITO,FRECUENCIAS} from './cotizador.service.js'
import {simularEquipo,simularRenta} from './inicio.service.js'
import {pesos} from './corte.service.js'
export const ejecutivos=['César','Eduardo','Hugo','Paco']
const r=x=>Math.round(x*100)/100
export function consultar(base,react){
 const fin=new Map(),repetidos=new Set(),clientes=new Set()
 for(const {datos:d} of base.CARTERA){
  if(clientes.has(d.NOMBRE))repetidos.add(d.NOMBRE)
  clientes.add(d.NOMBRE)
 }
 for(const {datos:d} of base.CALENDARIOS){
  const k=d.CLIENTE,a=fin.get(k)
  if(!d.ID_CREDITO||!Number.isFinite(d.FECHA)||a&&a.id!==d.ID_CREDITO)repetidos.add(k)
  else fin.set(k,{id:d.ID_CREDITO,fecha:Math.max(a?.fecha||0,d.FECHA)})
 }
 return base.CARTERA.map(x=>x.datos).filter(d=>d.NOMBRE&&Number.isFinite(d.SALDO)&&(react?d.SALDO<=0:d.SALDO>0))
 .map(d=>({...d,ultima:repetidos.has(d.NOMBRE)?null:fin.get(d.NOMBRE)?.fecha??null}))
}
export function propuesta(d){
 const {tipo,monto,via,frecuencia,plazo,seguro=0,adeudo=0,comisionValor=via==='Nuevo'?5:3}=d
 if(!Number.isFinite(monto)||monto<=0||!['Nuevo','Renovación','Reactivación'].includes(via))throw Error('Revisa el monto y el trámite.')
 if(!Number.isFinite(adeudo)||(via==='Renovación'?adeudo<=0:adeudo!==0))throw Error('Revisa el saldo anterior.')
 if(!TIPOS_CREDITO.includes(tipo)&&via!=='Nuevo')throw Error('Selecciona un crédito para esta solicitud.')
 if(tipo==='YADEA'){
  const cap=r(monto+seguro),i=cap*.085,total=r(cap+i*12),pago=r(total/12)
  if(!Number.isFinite(seguro)||seguro<0||cap<10000||cap>50000)throw Error('Moto y seguro deben sumar entre $10,000 y $50,000.')
  const tabla=Array.from({length:12},(_,j)=>({
   pago:j===11?r(total-11*pago):pago,liquidar:j>=3&&j<11?r(r(cap-cap*j/12)+r(i)):null,ahorro:j>=3&&j<11?r(i*(11-j)):null
  }))
  return {tipo,monto,plazo:12,frecuencia:'MENSUAL',pago,total,tabla,eng:4000,capital:cap,seguro}
 }
 if(tipo==='EQUIPO')return {tipo,monto,plazo,frecuencia,...simularEquipo(monto,frecuencia,plazo)}
 if(tipo==='RENTA'){
  const q=simularRenta(monto,d.enganche,frecuencia,plazo)
  return {tipo,monto,plazo,frecuencia,...q,pago:q.tabla[0].pago,total:r(q.tabla.reduce((s,x)=>s+x.pago,q.eng+q.final))}
 }
 if(!TIPOS_CREDITO.includes(tipo)||!FRECUENCIAS.includes(frecuencia)||!Number.isInteger(plazo)||plazo<1||
 !Number.isFinite(comisionValor)||comisionValor<0||comisionValor>(d.comisionTipo==='FIJO'?monto:100))throw Error('Revisa plazo y comisión.')
 if(tipo==='AMERICANO'&&(monto<50000||monto>500000||plazo!==6||frecuencia!=='MENSUAL'))throw Error('Americano de $50,000 a $500,000 en seis meses.')
 const q=cotizar({...d,comisionValor})
 if(q.recibe<=0)throw Error('El depósito debe cubrir el saldo y dejar un neto positivo.')
 return {...q,total:q.totalPuntual,pago:q.abonoPuntual,tarde:q.abonoImpuntual}
}
export function estado(p){
 const s=p.solicitud
 if(s?.estatus==='PENDIENTE')return s.vistos.length?'Revisa Lorena':'Revisa Hugo'
 if(s?.estatus==='RECHAZADA')return 'Rechazada'
 return calcularEtapa(p)
}
export function gestion(){
 const panel=bandeja(),filas=[]
 function crear(d){
  const q=propuesta(d)
  if(!ejecutivos.includes(d.ejecutivo))throw Error('Revisa el ejecutivo.')
  const p={folio:'G-'+String(filas.length+1).padStart(3,'0'),via:d.via,ejecutivo:d.ejecutivo,q,cotizacion_json:{},historial:[]}
  if(d.via!=='Nuevo')p.solicitud=panel.solicitar(d.via.toUpperCase(),[p.folio,p.ejecutivo,q.tipo,pesos(q.monto),q.plazo+' '+q.frecuencia,'Saldo '+pesos(q.adeudo),'Recibe '+pesos(q.recibe)].join(' · '))
  else if(!abierta(panel.cfg.modo))throw Error('Recepción pausada. Abre Tubería en el Panel de pruebas.')
  filas.unshift(p)
  return p
 }
 function avanzar(p,rol,etapa,decision='Avanzar'){
  if(!filas.includes(p)||estado(p)!==etapa||p.solicitud&&p.solicitud.estatus!=='APROBADA'||!accionEtapa(p).rol.includes(rol))throw Error('Revisa la etapa y el perfil.')
  const c=p.cotizacion_json
  if(decision!=='Avanzar'&&!(etapa==='Validación Jurídica'&&['Corregir','Rechazar'].includes(decision)||etapa==='Visita Domiciliaria'&&decision==='Rechazar'))throw Error('Acción inválida.')
  switch(etapa){
   case 'Información':c.proceso={iniciado:true};break
   case 'Evaluación':c.evaluacion={completa:true};break
   case 'Expediente':delete c.validacion;c.expediente={completo:true};break
   case 'Documentación':c.documentos={solicitadosFecha:true,items:[{solicitado:true}]};break
   case 'Esperando documentos':c.documentos.items[0].archivo=true;break
   case 'Validación Jurídica':c.validacion={decision:decision==='Corregir'?'CORRECCIONES':decision==='Rechazar'?'RECHAZADO':'APROBADO',modulo:'Expediente'};break
   case 'Visita Domiciliaria':c.visita={resultado:decision==='Rechazar'?'RECHAZADA':'APROBADA'};break
   case 'Listo para Surtir':p.enviado_cartera=true;break
   default:throw Error('Caso cerrado.')
  }
  p.historial.push([rol,etapa,decision,estado(p)].join(' · '))
 }
 return {panel,filas,crear,avanzar}
}
