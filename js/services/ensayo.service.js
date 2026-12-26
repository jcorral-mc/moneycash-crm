import {pronto,fechaLocal} from './pronto.service.js';
import {registrarPagoPendiente} from './pagos.service.js';
import {planAbono} from './juridico.service.js';
import {planAplicarPago} from './conciliacion.service.js';
import {cent,agrupar,estadoCuota} from './tablero.service.js?v=12';
export const normal=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim().replace(/\s+/g,' ');
const exigir=(ok,msg)=>{if(!ok)throw Error(msg)};
export function laboratorio(base,nombres,reloj=fechaLocal){
 const lista=[],historial=[],bancos=new Map(),cal=agrupar(base.CALENDARIOS,'CLIENTE');
 for(const {fila,datos:d} of base.BANCOS)if(d.CUENTA&&Number.isFinite(d['SALDO SISTEMA']))bancos.set(fila,{codigo:d.CUENTA,saldo:d['SALDO SISTEMA']});
 for(const legal of [false,true]){
  for(const {fila,datos:d} of base[legal?'CARTERA_JURIDICO':'CARTERA']){
   const saldo=legal?d.SALDO_MC:d.SALDO,id=legal?d.CLIENTE:d.NOMBRE,tipo=legal?'JURÍDICO':d.FRECUENCIA;
   if(!id||!(saldo>0)||legal&&d.ESTATUS==='TERMINADO')continue;
   const etiqueta=(nombres.get(id)||id)+' ('+tipo+') · Fila '+fila;
   lista.push({fila,id,legal,tipo,saldo,etiqueta,busca:normal(etiqueta+' '+id),d:{...d}});
  }
 }
 function cuotas(c){
  exigir(lista.filter(x=>x.id===c.id&&!x.legal).length===1,'Hay más de un crédito vigente con este nombre.');
  const rows=cal.get(c.id)||[];
  exigir(rows[0]?.datos.ID_CREDITO&&new Set(rows.map(x=>x.datos.ID_CREDITO)).size===1,'No se identificó un calendario único.');
  const a=rows.map(({fila,datos:x})=>({id:fila,id_credito:x.ID_CREDITO,n_pago:x.N_PAGO,pagado:x.PAGADO??0,estatus:x.ESTATUS==='PAGADO (PRONTO)'?'PAGADO':estadoCuota(x.ESTATUS),monto_impuntual:x.MONTO_IMPUNTUAL,monto_puntual:x.MONTO_PUNTUAL,capital:x.CAPITAL,interes:x.INTERES,fecha:x.FECHA})).sort((a,b)=>a.n_pago-b.n_pago);
  exigir(new Set(a.map(p=>p.n_pago)).size===a.length&&a.every(p=>p.n_pago>0&&['PENDIENTE','PAGADO'].includes(p.estatus)),'Revisa el número o estado de las cuotas.');
  return a;
 }
 function calcular(c,valor,modo='NORMAL'){
  const parcial=modo==='PARCIAL',minimo=modo==='MINIMO';
  exigir(modo==='NORMAL'||(!c.legal&&(parcial||modo==='PRONTO'&&c.tipo==='QUINCENAL'||minimo&&c.tipo!=='AMERICANO')),'Modalidad no disponible.');
  exigir(lista.includes(c)&&c.saldo>0,'Elige un crédito con saldo.');
  exigir(!base.PAGOS_PENDIENTES?.some(({datos:d})=>d.CLIENTE===c.id&&d.ESTATUS==='PENDIENTE'),'Hay un cobro por conciliar en el corte. Revisa el historial.');
  if(c.legal){
   exigir(Number.isSafeInteger(+valor),'Usa pesos enteros.');
   const r=planAbono({saldo_mc:c.saldo},valor);
   return {saldo:r.nuevoSaldo,bancoIngreso:r.monto,desglose:[{tipo:'JURIDICO',pago:r.monto,capital:0,interes:r.monto}],detalle:'Recuperación jurídica · demanda sin cambios'};
  }
  const a=cuotas(c),pg=a.find(x=>x.estatus==='PENDIENTE'),am=c.tipo==='AMERICANO',d=c.d;
  exigir(pg&&Number.isSafeInteger(pg.pagado)&&pg.pagado>=0&&Number.isSafeInteger(pg.monto_puntual)&&pg.monto_puntual>0,'Sin cuota pendiente completa en pesos enteros.');
  const cap=d['SALDO CAPITAL'],pct=d['% CAP'],tasa=d.TASA;
  exigir(Number.isFinite(cap)&&cap>=0&&cap<=c.saldo,'Revisa el capital pendiente.');
  const falta=pg.monto_puntual-pg.pagado;
  if(parcial)exigir(Number.isSafeInteger(+valor)&&+valor>0&&+valor<falta,'Usa pesos enteros menores al remanente de la cuota.');
  const monto=parcial?+valor:minimo?pg.interes:falta;
  exigir(monto>0&&monto<=c.saldo,'El importe pendiente requiere revisión.');
  if(am){
   const interes=Math.round(cap*(tasa>1?tasa/100:tasa));
   if(pg.n_pago===a.length){
    exigir(!parcial&&!pg.pagado,'Última cuota americana con parcial. Revisa el interés antes de cobrar.');
    exigir(pg===a.at(-1)&&cap>0&&tasa>0&&pg.capital===cap&&pg.interes===interes&&pg.monto_puntual===interes&&cent(c.saldo)===cent(cap)+cent(interes),'Pago final americano sin correspondencia entre cuota, tasa, capital y saldo.');
    return {saldo:0,saldo_capital:0,saldo_interes:0,fecha:pg.fecha,cuota:pg.n_pago,modo:'FINAL',bancoIngreso:cap+interes,
     calUpdates:[{id:pg.id,pagado:pg.monto_puntual,estatus:'PAGADO'}],desglose:[{tipo:'AM_FINAL',pago:cap+interes,capital:cap,interes}]};
   }
   exigir(tasa>0&&pg.capital===0&&pg.interes===interes&&pg.monto_puntual===interes&&cent(c.saldo)-cent(cap)>=cent(monto),'Revisa la tasa, abonos o pago final del americano.');
   const saldo=(cent(c.saldo)-cent(monto))/100;
   return {saldo,saldo_capital:cap,saldo_interes:(cent(saldo)-cent(cap))/100,fecha:pg.fecha,cuota:pg.n_pago,
    bancoIngreso:monto,modo,calUpdates:[{id:pg.id,pagado:pg.pagado+monto,estatus:parcial?'PENDIENTE':'PAGADO'}],
    desglose:[{tipo:parcial?'AM_PARCIAL':'AM_INTERES',pago:monto,capital:0,interes:monto}]};
  }else exigir(['QUINCENAL','SEMANAL','MENSUAL'].includes(c.tipo)&&pct>0&&pct<=100&&d['% INT']>=0&&d['% INT']<=100&&cent(cap)+cent(d['SALDO INTERES'])===cent(c.saldo),'Revisa la frecuencia y el desglose del crédito.');
  // Escenario puntual. Aislar el reparto porcentual de la fecha del dispositivo.
  const cartera={saldo:c.saldo,saldo_capital:cap,pct_cap:pct,pct_int:d['% INT'],tasa,frecuencia:c.tipo};
  if(modo==='PRONTO'){
   const fecha=reloj(),filas=a.map(x=>({...x,fecha:Number.isFinite(x.fecha)?new Date((Math.floor(x.fecha)-25569)*86400000).toISOString().slice(0,10):null}))
   const o=pronto(cartera,filas,[],fecha)
   exigir(o&&o.pago.id===pg.id,'El calendario o la fecha no permiten pronto pago.')
   const r=planAplicarPago(cartera,filas,{tipo:modo,fecha,monto:o.monto,n_pago:pg.n_pago})
   return {...r,modo,fecha:pg.fecha,cuota:pg.n_pago,descuento:(cent(o.cuota)-cent(o.monto))/100}
  }
  if(minimo)exigir(!pg.pagado&&Number.isSafeInteger(pg.interes)&&Number.isFinite(pg.monto_impuntual)&&pg.monto_impuntual>=pg.monto_puntual&&a.every(x=>Number.isFinite(x.fecha)),'Verifica abonos, fechas e importe impuntual antes del mínimo.');
  const record=registrarPagoPendiente(cartera,a.map(x=>({...x,fecha:null,monto_impuntual:x.monto_puntual})),[],{tipo:parcial?'OTRO':modo,cliente:c.id,monto},{rol:'ADMIN'}).record;
  const r=planAplicarPago(cartera,a.map(x=>({...x,fecha:x.fecha?new Date((Math.floor(x.fecha)-25569)*86400000).toISOString().slice(0,10):null})),record);
  exigir(r.calUpdates.length===1&&r.calUpdates[0].id===pg.id&&r.bancoIngreso===monto,'El saldo y el calendario no coinciden.');
  const u=r.calUpdates[0];u.estatus=parcial?'PENDIENTE':u.estatus;
  let extra=null;
  if(minimo){
   const last=a.at(-1),delta=a.length>1?Math.round(last.fecha-a.at(-2).fecha):0;
   const fecha=new Date((Math.floor(last.fecha)-25569)*86400000);
   if(a.length>1)fecha.setUTCDate(fecha.getUTCDate()+(delta>0?delta:30));else fecha.setUTCMonth(fecha.getUTCMonth()+1);
   const x=r.calInserts[0];
   extra={fila:-x.n_pago,datos:{CLIENTE:c.id,ID_CREDITO:cal.get(c.id)[0].datos.ID_CREDITO,N_PAGO:x.n_pago,FECHA:fecha.getTime()/86400000+25569,MONTO_PUNTUAL:x.monto_puntual,MONTO_IMPUNTUAL:x.monto_impuntual,CAPITAL:x.capital,INTERES:x.interes,PAGADO:0,ESTATUS:'PENDIENTE'}};
  }
  const pendientes=a.filter(x=>x.estatus==='PENDIENTE'&&(x.id!==pg.id||parcial));
  exigir(pendientes.every(x=>[x.capital,x.interes,x.pagado].every(Number.isFinite)),'Desglose de calendario incompleto.');
  const nuevo=Math.round(pendientes.reduce((s,x)=>s+Math.max(0,x.capital+x.interes-(x.id===pg.id?u.pagado:x.pagado)),extra?extra.datos.CAPITAL+extra.datos.INTERES:0));
  const ajuste=(cent(nuevo)-cent(r.saldo))/100;
  exigir(Math.abs(ajuste)<=1,'Saldo y calendario difieren por más de un peso. Revisar antes de conciliar.');
  return {...r,modo,extra,ajuste,saldo:nuevo,saldo_capital:Math.round(nuevo*(pct>1?pct/100:pct)),saldo_interes:nuevo-Math.round(nuevo*(pct>1?pct/100:pct)),fecha:pg.fecha,cuota:pg.n_pago};
 }
 function enviar(c,banco,valor,modo='NORMAL'){
  exigir(bancos.has(banco),'Selecciona la cuenta.');
  exigir(!historial.some(h=>h.c===c&&h.estado==='Pendiente'),'Ya hay un pago pendiente en el ensayo.');
  const plan=calcular(c,valor,modo);
  const h={c,banco,plan,antes:c.saldo,estado:'Pendiente'};
  historial.unshift(h);return h;
 }
 function resolver(h,acepta){
  exigir(historial.includes(h)&&h.estado==='Pendiente','Este pago ya se revisó.');
  if(!acepta){h.estado='Rechazado';return}
  const {c,plan:r}=h,b=bancos.get(h.banco);
  exigir(h.antes===c.saldo&&r.desglose.reduce((s,p)=>s+cent(p.pago),0)===cent(r.bancoIngreso),'Revisa los importes.');
  if(!c.legal){
   const u=r.calUpdates[0];
   cal.set(c.id,cal.get(c.id).map(x=>x.fila===u.id?{...x,datos:{...x.datos,ESTATUS:u.estatus,PAGADO:u.pagado}}:x));
   if(r.extra)cal.get(c.id).push(r.extra);
   c.d['SALDO CAPITAL']=r.saldo_capital;c.d['SALDO INTERES']=r.saldo_interes;
  }
  h.bancoAntes=b.saldo;b.saldo=h.bancoDespues=(cent(b.saldo)+cent(r.bancoIngreso))/100;
  c.saldo=r.saldo;h.estado='Conciliado';
 }
 return {bancos,historial,calcular,enviar,resolver,buscar:q=>lista.filter(c=>c.saldo>0&&normal(q).split(' ').every(t=>c.busca.includes(t)))};
}
