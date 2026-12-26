import {caducada,encuesta,documentos} from './expediente25.js'
import {moto,periodo,banco,decision,calendario} from './reglas25.js'
import {bandeja,abierta} from './revision.service.js?v=17'
import {calcularEtapa,accionEtapa} from './tuberia_etapas.service.js?v=17'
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
  if(seguro)throw Error('YADEA V7 no recibe seguro adicional.')
  return moto(monto,plazo)
 }
 if(tipo==='EQUIPO')return {tipo,monto,plazo,frecuencia,...simularEquipo(monto,frecuencia,plazo)}
 if(tipo==='RENTA'){
  const q=simularRenta(monto,d.enganche,frecuencia,plazo)
  return {tipo,monto,plazo,frecuencia,...q,pago:q.tabla[0].pago,total:r(q.tabla.reduce((s,x)=>s+x.pago,q.eng+q.final))}
 }
 if(!TIPOS_CREDITO.includes(tipo)||!FRECUENCIAS.includes(frecuencia)||!Number.isInteger(plazo)||plazo<1||plazo>600||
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
 const etapa=calcularEtapa(p)
 return caducada({inicio:s?.aprobadaEn??p.inicio},etapa)?'Rechazado por Vigencia':etapa
}
export function gestion(prev,guardar=()=>{}){
 const panel=bandeja(prev?.panel,cambio),filas=(prev?.filas||[]).map(({solicitudId,...p})=>{
  if(solicitudId){
   p.solicitud=panel.buscar(solicitudId)
   if(!p.solicitud)throw Error('Falta solicitud.')
  }
  return p
 })
 const campo=prev?.campo||{}
 function exportar(){return {version:1,panel:panel.exportar(),campo,filas:filas.map(({solicitud,...p})=>({...p,solicitudId:solicitud?.id}))}}
 function cambio(){guardar(exportar())}
 function crear(d){
  const q=propuesta(d)
  if(!ejecutivos.includes(d.ejecutivo))throw Error('Revisa el ejecutivo.')
  const p={inicio:Date.now(),folio:'G-'+String(filas.length+1).padStart(3,'0'),via:d.via,ejecutivo:d.ejecutivo,q,cotizacion_json:{},historial:[]}
  if(d.via==='Renovación'){
   if(!periodo(d.ultima))throw Error('Revisa la última cuota del calendario y el mes permitido.')
   p.ultima=d.ultima
  }
  if(d.via!=='Nuevo')p.solicitud=panel.solicitar(d.via.toUpperCase(),[p.folio,p.ejecutivo,q.tipo,p.ultima?'Última cuota '+p.ultima:'Saldo cero',pesos(q.monto),q.plazo+' '+q.frecuencia,'Saldo '+pesos(q.adeudo),'Recibe '+pesos(q.recibe)].join(' · '))
  else if(!abierta(panel.cfg.modo))throw Error('Recepción pausada. Abre Tubería en el Panel de pruebas.')
  filas.unshift(p);cambio()
  return p
 }
 function avanzar(p,rol,etapa,decisionEtapa='Avanzar',op={}){
  const decision=decisionEtapa
  if(!filas.includes(p)||estado(p)!==etapa||etapa==='Rechazado por Vigencia'||p.solicitud&&p.solicitud.estatus!=='APROBADA'||!accionEtapa(p).rol.includes(rol))throw Error('Revisa la etapa y el perfil.')
  const c=p.cotizacion_json
  if(decision!=='Avanzar'&&!(etapa==='Validación Jurídica'&&['Corregir','Rechazar'].includes(decision)||etapa==='Visita Domiciliaria'&&decision==='Rechazar'))throw Error('Acción inválida.')
  switch(etapa){
   case 'Información':c.proceso={iniciado:true};break
   case 'Evaluación':c.evaluacion={completa:true,respuestas:encuesta(op.respuestas)};break
   case 'Expediente':delete c.validacion;c.expediente={completo:true};break
   case 'Documentación':{
    const lista=op.documentos??documentos.slice(0,2)
    if(!lista.length||lista.some(x=>!documentos.includes(x)))throw Error('Selecciona al menos un documento.')
    c.documentos={solicitadosFecha:true,items:lista.map(nombre=>({nombre,solicitado:true}))};break
   }
   case 'Esperando documentos':for(const item of c.documentos.items)item.archivo=true;break
   case 'Validación Jurídica':c.validacion={decision:decision==='Corregir'?'CORRECCIONES':decision==='Rechazar'?'RECHAZADO':'APROBADO',modulo:'Expediente'};break
   case 'Visita Domiciliaria':c.visita={resultado:decision==='Rechazar'?'RECHAZADA':'APROBADA'};break
   case 'Integración de expediente':{
    const cuenta=op.destino==='CLABE'?'000000000000000000':op.destino==='Cuenta'?'000000':''
    banco({banco:op.banco?'Banco de prueba':'',titular:op.titular?'Titular de prueba':'',cuenta:op.destino==='Cuenta'?cuenta:'',clabe:op.destino==='CLABE'?cuenta:''})
    c.integrado={destino:op.destino};break
   }
   case 'Listo para Surtir':{
    if(!abierta(panel.cfg.modo))throw Error('Recepción pausada en el ensayo.')
    const plan=preparar(p,op.saldo)
    if(plan.cambio&&!op.confirmado)throw Error('Confirma el cambio de saldo antes de continuar.')
    if(!['PDF','JPG','PNG','WEBP'].includes(op.comprobante))throw Error('Falta comprobante de prueba.')
    const cuotas=calendario(p.q)
    p.surtido={...plan,comprobante:op.comprobante,cuotas};p.enviado_cartera=true;break
   }
   default:throw Error('Caso cerrado.')
  }
  p.historial.push([rol,etapa,decision,estado(p)].join(' · '));cambio()
 }
 function preparar(p,saldo){
  const plan=decision(p.via,p.q.adeudo||0,p.via==='Nuevo'?0:saldo)
  const neto=(p.q.deposito??p.q.monto)-plan.adeudo
  if(neto<=0)throw Error('El adeudo supera el depósito.')
  return {...plan,neto:Math.round(neto*100)/100}
 }
 return {panel,filas,crear,avanzar,preparar,exportar,campo,cambio}
}
