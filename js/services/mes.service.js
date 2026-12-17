import {fechaCorte,sumar} from './tablero.service.js';
import {formato,pesos} from './corte.service.js';
import {esRecuperacion} from './juridico.service.js';
export function mesCorte(base,fecha){
 const hoy=fechaCorte(fecha),mes=formato('FECHA',hoy).slice(0,7);
 const delMes=(v)=>Number.isFinite(v)&&Math.floor(v)<=hoy&&formato('FECHA',v).slice(0,7)===mes;
 const casos=base.CARTERA_JURIDICO.map(({datos:r})=>({origen:r.ORIGEN,fecha_envio:r.FECHA_INGRESO?formato('FECHA',r.FECHA_INGRESO):null,cliente:r.CLIENTE}));
 const enviados=base.CARTERA_JURIDICO.filter(({datos:d})=>d.ORIGEN!=='MANUAL'&&delMes(d.FECHA_INGRESO)&&formato('FECHA',d.FECHA_INGRESO)>='2026-10-01');
 const recuperacion=[],ordinarios=[];
 for(const f of base.DESGLOCE){
  const d=f.datos;
  if(!delMes(d.FECHA))continue;
  if(esRecuperacion({tipo:d.TIPO,ejecutivo:d.EJECUTIVO,cliente:d.CLIENTE,fecha:formato('FECHA',d.FECHA),pago:d.PAGO},casos))recuperacion.push(f);
  else if(d.TIPO!=='JURIDICO'&&d.EJECUTIVO!=='JURIDICO')ordinarios.push(f);
 }
 const recuperado=sumar(recuperacion,'PAGO'),enviado=enviados.every(f=>f.datos.CAPITAL_AL_ENVIO>0)?sumar(enviados,'CAPITAL_AL_ENVIO'):null;
 const multas=ordinarios.filter(f=>f.datos.TIPO==='MULTA'),intereses=ordinarios.filter(f=>!['MULTA','MINIMO','APERTURA','CAPITALIZACION_CAP'].includes(f.datos.TIPO));
 const colocados=base.CARTERA.filter(({datos:d})=>delMes(d.SURTIMIENTO)&&d.EJECUTIVO!=='JURIDICO');
 return [
 ['Colocado en cartera',pesos(sumar(colocados,'CAPITAL')),mes+' · Por surtimiento, solo filas de Cartera','CARTERA',colocados],
 ['Intereses del mes',pesos(sumar(intereses,'INTERES')),'Sin multas, aperturas, mínimos ni recuperación jurídica','DESGLOCE',intereses],
 ['Multas del mes',pesos(sumar(multas,'INTERES')),multas.length+' registros','DESGLOCE',multas],
 ['Recuperado jurídico',pesos(recuperado),mes+' · '+recuperacion.length+' movimientos','DESGLOCE',recuperacion],
 ['Enviado a jurídico',enviado===null?'Revisar capital':pesos(enviado),enviados.length+' envíos sin altas manuales · Neto '+(enviado===null?'pendiente':pesos(recuperado-enviado)),'CARTERA_JURIDICO',enviados]
 ];
}
