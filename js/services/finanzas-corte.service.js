import {cent,sumar} from './tablero.service.js?v=12';
import {formato} from './corte.service.js';
import {esRecuperacion,esJuridico} from './juridico.service.js';
const gastosTipo={NOMINA:'Nómina',INTERESES:'Intereses a inversionistas','GASTOS FIJOS':'Gastos fijos','GASTOS VARIOS':'Gastos varios',JURIDICO:'Diligencias',DILIGENCIAS:'Diligencias'};
export const mesDe=x=>Number.isFinite(x)&&x>=20000&&x<100000?formato('FECHA',x).slice(0,7):'';
export function cuentas(base){
 return base.BANCOS.map(({fila,datos:d})=>{
 const valores=['SALDO INICIAL','INGRESOS','EGRESOS','SALDO SISTEMA'].map(k=>d[k]);
 const [inicio,entradas,salidas,saldo]=valores;
 return {fila,cuenta:d.CUENTA,inicio,entradas,salidas,saldo,diferencia:valores.every(Number.isFinite)?(cent(inicio)+cent(entradas)-cent(salidas)-cent(saldo))/100:null};
 });
}
export function acreedores(base){
 const activos=base.ACREEDORES.filter(f=>[true,'SI','ACTIVO'].includes(f.datos.ACTIVO)&&f.datos.NOMBRE)
 .sort((a,b)=>(a.datos.PROX_PAGO||Infinity)-(b.datos.PROX_PAGO||Infinity));
 const revisar=base.ACREEDORES.filter(f=>!activos.includes(f)&&f.datos.SALDO>0);
 return {activos,revisar,saldo:sumar(activos,'SALDO'),inicial:sumar(activos,'MONTO_DEBO')};
}
function cruce(gastos,libro){
 const idx=new Map(),faltan=[];
 const clave=d=>JSON.stringify([Math.floor(d.FECHA),d.CUENTA,cent(d.MONTO)]);
 for(const f of libro){const k=clave(f.datos);if(!idx.has(k))idx.set(k,[]);idx.get(k).push(f)}
 for(const f of gastos){
  if(!f.datos.CUENTA||!idx.get(clave(f.datos))?.pop())faltan.push({...f,fuente:'Movimientos'});
 }
 return [...faltan,...Array.from(idx.values()).flat().map(f=>({...f,fuente:'Bancos'}))];
}
export function reporte(base,mes,hoy,cuenta=''){
 const delMes=({datos:d})=>mesDe(d.FECHA)===mes&&Math.floor(d.FECHA)<=hoy;
 const banco=base.LIBRO_BANCOS.filter(delMes),operaciones=base.MOVIMIENTOS.filter(delMes);
 const casos=base.CARTERA_JURIDICO.map(({datos:d})=>({cliente:d.CLIENTE,origen:d.ORIGEN,fecha_envio:mesDe(d.FECHA_INGRESO)?formato('FECHA',d.FECHA_INGRESO):null}));
 const ingreso=new Map(),gasto=new Map(),sinClasificar=[],egresos=[];
 const agregar=(map,nombre,f,k)=>{if(!map.has(nombre))map.set(nombre,[]);map.get(nombre).push({...f,valor:f.datos[k]})};
 for(const f of base.DESGLOCE.filter(delMes)){
  const d=f.datos,p={tipo:d.TIPO,cliente:d.CLIENTE,ejecutivo:d.EJECUTIVO,pago:d.PAGO,fecha:formato('FECHA',d.FECHA)};
  if(esJuridico(p)||esRecuperacion(p,casos)||d.TIPO==='CAPITALIZACION_CAP'||!d.INTERES)continue;
  agregar(ingreso,({APERTURA:'Aperturas',MULTA:'Multas',MINIMO:'Mínimos'})[d.TIPO]||'Intereses',f,'INTERES');
 }
 for(const f of operaciones){
  const t=f.datos.TIPO;
  if(!Number.isFinite(f.datos.MONTO)){sinClasificar.push(f);continue}
  if(Object.hasOwn(gastosTipo,t)){agregar(gasto,gastosTipo[t],f,'MONTO');egresos.push(f)}
  else if(t==='ENTRADAS EXTRAORDINARIAS')agregar(ingreso,'Entradas extraordinarias',f,'MONTO');
  else if(!['TRANSFERENCIA','SALIDA DE CAPITAL'].includes(t))sinClasificar.push(f);
 }
 const total=map=>Array.from(map.values()).flat().reduce((s,f)=>s+cent(f.valor),0);
 const filas=banco.filter(f=>!cuenta||f.datos.CUENTA===cuenta).sort((a,b)=>b.datos.FECHA-a.datos.FECHA||b.fila-a.fila);
 const externos=filas.filter(f=>f.datos.ORIGEN!=='TRANSFERENCIA');
 const tr=banco.filter(f=>f.datos.ORIGEN==='TRANSFERENCIA');
 const suma=(arr,t)=>arr.reduce((s,f)=>s+(f.datos.TIPO===t?cent(f.datos.MONTO):0),0);
 const ent=suma(externos,'INGRESO'),sal=suma(externos,'EGRESO');
 const registrados=banco.filter(f=>f.datos.ORIGEN==='MOVIMIENTO'&&f.datos.TIPO==='EGRESO');
 return {filas,ingreso,gasto,sinClasificar,ingresos:total(ingreso)/100,gastos:total(gasto)/100,resultado:(total(ingreso)-total(gasto))/100,
 entradas:ent/100,salidas:sal/100,neto:(ent-sal)/100,traspasos:suma(tr,'EGRESO')/100,deltaTr:(suma(tr,'INGRESO')-suma(tr,'EGRESO'))/100,
 revisar:cruce(egresos,registrados),diferencia:(total(gasto)-suma(registrados,'EGRESO'))/100};
}
export function ensayos(base){
 const saldos=new Map(cuentas(base).filter(x=>Number.isFinite(x.saldo)).map(x=>[x.fila,cent(x.saldo)]));
 const deudas=new Map(acreedores(base).activos.filter(x=>x.datos.SALDO>0).map(x=>[x.fila,cent(x.datos.SALDO)])),historial=[];
 function aplicar(tipo,origen,destino,valor){
  if(!['ENTRADA','SALIDA','TRASPASO','CAPITAL'].includes(tipo)||!saldos.has(origen))throw Error('Revisa el movimiento y la cuenta.');
  if(!/^\d{1,10}(\.\d{1,2})?$/.test(String(valor))||!(Number(valor)>0))throw Error('Usa un importe positivo con hasta dos decimales.');
  const monto=cent(Number(valor)),antes=saldos.get(origen),despues=antes+(tipo==='ENTRADA'?monto:-monto);
  if(tipo!=='ENTRADA'&&despues<0)throw Error('El saldo de ensayo es insuficiente.');
  if(tipo==='TRASPASO'&&(!saldos.has(destino)||destino===origen))throw Error('Selecciona otra cuenta de destino.');
  if(tipo==='CAPITAL'&&(!deudas.has(destino)||deudas.get(destino)<monto))throw Error('El importe excede la deuda disponible.');
  const segundo=tipo==='TRASPASO'?saldos:tipo==='CAPITAL'?deudas:null;
  const previo=segundo?.get(destino),final=segundo?previo+(tipo==='TRASPASO'?monto:-monto):null;
  saldos.set(origen,despues);if(segundo)segundo.set(destino,final);
  historial.unshift({tipo,origen,destino,monto,antes,despues,previo,final});
 }
 return {saldos,deudas,historial,aplicar};
}
