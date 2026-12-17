import {registrarPagoPendiente} from './pagos.service.js';
import {planAbono} from './juridico.service.js';
import {planAplicarPago} from './conciliacion.service.js';
import {cent,agrupar} from './tablero.service.js';
export const normal=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim().replace(/\s+/g,' ');
const exigir=(ok,msg)=>{if(!ok)throw Error(msg)};
export function laboratorio(base,nombres){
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
  const a=rows.map(({fila,datos:x})=>({id:fila,n_pago:x.N_PAGO,pagado:x.PAGADO??0,estatus:x.ESTATUS,monto_puntual:x.MONTO_PUNTUAL,capital:x.CAPITAL,interes:x.INTERES,fecha:x.FECHA})).sort((a,b)=>a.n_pago-b.n_pago);
  exigir(new Set(a.map(p=>p.n_pago)).size===a.length&&a.every(p=>p.n_pago>0&&['PENDIENTE','PAGADO'].includes(p.estatus)),'Revisa el número o estado de las cuotas.');
  return a;
 }
 function calcular(c,valor){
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
  const monto=pg.monto_puntual-pg.pagado;
  exigir(monto>0&&monto<=c.saldo,'El importe pendiente requiere revisión.');
  if(am){
   const interes=Math.round(cap*(tasa>1?tasa/100:tasa));
   exigir(tasa>0&&pg.capital===0&&pg.interes===interes&&pg.monto_puntual===interes&&a.filter(p=>p.estatus==='PENDIENTE').every(p=>p.interes===interes&&!p.pagado),'Revisa la tasa, abonos o pago final del americano.');
  }else exigir(['QUINCENAL','SEMANAL','MENSUAL'].includes(c.tipo)&&pct>0&&pct<=100&&d['% INT']>=0&&d['% INT']<=100&&cent(cap)+cent(d['SALDO INTERES'])===cent(c.saldo),'Revisa la frecuencia y el desglose del crédito.');
  // Escenario puntual. Aislar el reparto porcentual de la fecha del dispositivo.
  const cartera={saldo:c.saldo,saldo_capital:cap,pct_cap:pct,pct_int:d['% INT'],tasa,frecuencia:c.tipo};
  const record=am?{tipo:'AM_INTERES',n_pago:pg.n_pago,monto,capital:0,interes:pg.interes}:
   registrarPagoPendiente(cartera,a.map(x=>({...x,fecha:null,monto_impuntual:x.monto_puntual})),[],{tipo:'NORMAL',cliente:c.id,monto},{rol:'ADMIN'}).record;
  const r=planAplicarPago(cartera,a,record);
  exigir(cent(c.saldo)-cent(r.saldo)===cent(r.bancoIngreso)&&r.calUpdates.length===1&&r.calUpdates[0].id===pg.id&&r.calUpdates[0].estatus==='PAGADO','El saldo y el calendario no coinciden.');
  return {...r,fecha:pg.fecha,cuota:pg.n_pago};
 }
 function enviar(c,banco,valor){
  exigir(bancos.has(banco),'Selecciona la cuenta.');
  exigir(!historial.some(h=>h.c===c&&h.estado==='Pendiente'),'Ya hay un pago pendiente en el ensayo.');
  const plan=calcular(c,valor);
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
   c.d['SALDO CAPITAL']=r.saldo_capital;c.d['SALDO INTERES']=r.saldo_interes;
  }
  h.bancoAntes=b.saldo;b.saldo=h.bancoDespues=(cent(b.saldo)+cent(r.bancoIngreso))/100;
  c.saldo=r.saldo;h.estado='Conciliado';
 }
 return {bancos,historial,calcular,enviar,resolver,buscar:q=>lista.filter(c=>c.saldo>0&&normal(q).split(' ').every(t=>c.busca.includes(t)))};
}
