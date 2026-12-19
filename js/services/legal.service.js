import {sumar} from './tablero.service.js?v=12';
const dia=n=>Number.isFinite(n)&&n>=20000&&n<100000?Math.floor(n):null;
export function resumenLegal(filas,hoy){
 const activos=filas.filter(f=>f.datos.SALDO_MC>0);
 const alertas=activos.filter(f=>f.datos.ESTATUS==='TERMINADO');
 const sinDemanda=activos.filter(f=>!Number.isFinite(f.datos.SALDO_DEMANDA));
 const agenda=activos.filter(f=>f.datos.ESTATUS!=='TERMINADO'&&dia(f.datos.PROX_DILIGENCIA)!==null)
 .sort((a,b)=>a.datos.PROX_DILIGENCIA-b.datos.PROX_DILIGENCIA);
 const anteriores=agenda.filter(f=>dia(f.datos.PROX_DILIGENCIA)<hoy);
 return {activos,alertas,sinDemanda,agenda,anteriores,saldo:sumar(activos,'SALDO_MC')};
}
export function abonosCaso(caso,base,hoy){
 const id=caso.datos.CLIENTE,inicio=dia(caso.datos.FECHA_INGRESO);
 if(!id||inicio===null||base.CARTERA_JURIDICO.filter(f=>f.datos.CLIENTE===id).length!==1)return {estado:'ambiguo'};
 if(!base.DESGLOCE)return {estado:'pendiente'};
 const filas=base.DESGLOCE.filter(({datos:d})=>d.CLIENTE===id&&d.TIPO==='JURIDICO'&&Number.isFinite(d.PAGO)&&d.PAGO>0&&dia(d.FECHA)>=inicio&&dia(d.FECHA)<=hoy)
 .sort((a,b)=>b.datos.FECHA-a.datos.FECHA||b.fila-a.fila);
 return {estado:'listo',filas,total:sumar(filas,'PAGO')};
}
export function auditoriaLegal(base,hoy){
 if(!base.DESGLOCE)return null;
 const pendientes=[];
 for(const f of base.DESGLOCE){
  const d=f.datos;if(d.TIPO!=='JURIDICO')continue;
  const casos=base.CARTERA_JURIDICO.filter(c=>d.CLIENTE&&c.datos.CLIENTE===d.CLIENTE);
  const inicio=dia(casos[0]?.datos.FECHA_INGRESO),fecha=dia(d.FECHA);
  const motivo=!casos.length?'Sin caso en la copia':casos.length>1?'Varios casos':inicio===null||fecha===null?'Fecha incompleta':fecha<inicio?'Anterior al ingreso':fecha>hoy?'Posterior al corte':!Number.isFinite(d.PAGO)||d.PAGO<=0?'Importe por revisar':null;
  if(motivo)pendientes.push({...f,motivo});
 }
 return pendientes;
}
