import {esRecuperacion,capitalCaso,bonoLegal,esJuridico} from './juridico.service.js';
import {construirBalanceMes} from './balance.service.js';
import {construirCobranza} from './cobranza.service.js';
import {agruparCalendario} from './clientes.service.js';
import {fechaLocal} from './pronto.service.js';
export const secciones=[
 ['Cobranza',[
 ['cartera','Clientes'],['pago','Pago regular'],['americano','Pago americano'],['pj','Pago jurídico'],['cobranza','Cobranza'],['rutas','Rutas de cobranza'],['directorio','Directorio'],['monitor','Monitor'],['reactiv','Reactivaciones'],['reno','Renovaciones'],['refi','Refinanciamientos']]],
 ['Finanzas y Gestión',[
 ['bancos','Bancos'],['movs','Movimientos'],['desglose','Desglose'],['colocacion','Colocación'],['acre','Acreedores'],['judicial','Consulta judicial'],['conc','Conciliación'],['finanzas','Estado de resultados'],['balance','Balance'],['pros','Prospectos'],['citas','Agenda de prospectos'],['agenda','Agenda'],['tuberia','Tubería'],['mistuberia','Mi Tubería'],['cotizador','Cotizador'],['herr','Cotizador de equipo'],['arr','Cotizador de arrendamiento'],['recibo','Comprobantes'],['juridico','Jurídico'],['visitas','Visitas'],['sol','Solicitudes'],['missol','Mis solicitudes'],['autoriz','Autorizaciones'],['yadea','Cotizador Yadea']]],
 ['Admin',[
 ['alta','Alta manual'],['consejo','Juntas'],['nomina','Nómina'],['equipo','Usuarios'],['compen','Compensaciones'],['avisos','Avisos'],['editor','Editor de clientes'],['visor','Visor'],['metricas','Métricas'],['anual','Vista anual'],['cal','Creador de calendarios']]]
];
const permisos={
 ADMIN:secciones.flatMap(s=>s[1].map(x=>x[0])).filter(k=>!['agenda','missol','recibo'].includes(k)),
 GERENTE:'cartera pago americano cobranza rutas directorio monitor reno refi conc visitas sol autoriz compen mistuberia editor visor metricas'.split(' '),
 EJECUTIVO:'cartera pago americano cobranza reactiv missol cotizador compen mistuberia recibo yadea'.split(' '),
 AUX_ADMIN:'cartera bancos movs conc colocacion tuberia cotizador yadea alta directorio visitas'.split(' '),
 JURIDICO:['autoriz','pj','juridico','visitas','agenda'],VISITAS:['rutas','visitas']
};
export function menu(rol){
 return secciones.map(([nombre,items])=>[nombre,items.filter(([id])=>permisos[rol]?.includes(id))]).filter(g=>g[1].length)
}
export const suma=(rows,k)=>rows.reduce((s,r)=>s+(Number(r[k])||0),0);
export function resumenMes(datos,mes,dia=31){
 const filtrar=(rows,k='fecha')=>(rows||[]).filter(x=>x[k]?.slice(0,7)===mes&&+x[k].slice(8,10)<=dia);
 const todos=datos.cartera_juridico||[],movs=filtrar(datos.desglose),gastos=filtrar(datos.movimientos);
 const legal=movs.filter(p=>esRecuperacion(p,todos)),recuperado=suma(legal,'pago');
 const pagos=movs.filter(p=>!esJuridico(p)&&!legal.includes(p));
 const [year,m]=mes.split('-').map(Number);
 const balance=construirBalanceMes({desglose:pagos,movimientos:gastos},m-1,year);
 const casos=filtrar(todos,'fecha_envio').filter(c=>c.origen!=='MANUAL'&&c.fecha_envio>='2026-10-01');
 const enviado=casos.reduce((a,x)=>a+capitalCaso(x),0);
 const egresos=gastos.filter(g=>g.tipo!=='INGRESO'&&['JURIDICO','DILIGENCIAS'].includes(g.origen));
 const incentivo=bonoLegal(Math.round(recuperado-enviado),mes);
 const k={Interés:0,Multas:0,Mínimos:0,Comisiones:0};
 for(const p of pagos)k[({APERTURA:'Comisiones',MULTA:'Multas',MINIMO:'Mínimos'})[p.tipo]||'Interés']+=Number(p.interes)||0;
 const colocados=filtrar([...(datos.cartera||[]),...(datos.liquidados||[])],'surtimiento').filter(r=>r.ejecutivo!=='JURIDICO');
 const colocado=suma(colocados,'capital'),capitalizado=suma(filtrar(datos.capitalizaciones),'monto'),liquidado=suma(filtrar(datos.liquidados).filter(c=>c.tipo!=='JURIDICO'),'capital');
 const salida=suma(filtrar(datos.liquidados).filter(l=>l.tipo==='JURIDICO'),'capital');
 return {egresos,incentivo,k,balance,pagos,recuperado,enviado,legal,casos,colocados,colocado,capitalizado,liquidado,salida,neto:colocado+capitalizado-liquidado-salida};
}
export function indicadores(d,hoy=fechaLocal()){
 const activos=d.cartera.filter(c=>c.saldo>0&&c.ejecutivo!=='JURIDICO');
 const vigente=c=>Number(c.frecuencia==='AMERICANO'?c.saldo_capital??c.capital:c.capital)||0;
 const capital=activos.reduce((s,c)=>s+vigente(c),0);
 const actual=resumenMes(d,hoy.slice(0,7),+hoy.slice(8));
 const [a,m,dia]=hoy.split('-').map(Number);
 const anterior=resumenMes(d,new Date(Date.UTC(a,m-2,1)).toISOString().slice(0,7),dia);
 const mora=construirCobranza(activos,agruparCalendario(d.calendarios),'GERENTE','');
 return {activos,vigente,capital,actual,anterior,mora};
}
const r2=n=>Math.round(n*100)/100;
export function simularEquipo(valor,f,n){
 const max={SEMANAL:36,QUINCENAL:18}[f];
 if(!(valor>0&&valor<=35000&&Math.round(valor)>0&&Number.isInteger(n)&&n>=1&&n<=max))throw Error('Revisa el monto y el plazo. Máximo 36 semanas o 18 quincenas.');
 const v=Math.round(valor),meses=n/(f==='SEMANAL'?4:2),total=v*(1+meses*.095);
 return {total:r2(total),interes:r2(total-v),pago:Math.round(total/n),tarde:Math.round(v*(1+meses*.15)/n)};
}
export function simularRenta(v,e,f,n){
 const factor={MENSUAL:1,QUINCENAL:2}[f];
 if(!(v>=1000&&v<=35000&&Number.isInteger(n/factor)&&n/factor>=2&&n/factor<=11&&e>=0))throw Error('Usa un valor de $1,000 a $35,000 y de 2 a 11 meses completos.');
 const final=r2(v*.1),eng=Math.max(final,r2(e)),cap=r2(v-eng-final);
 if(cap<1)throw Error('El enganche deja menos de un peso para rentas.');
 const interes=r2((v-eng)*.08*n/factor);
 const parts=[cap,interes,r2(cap*.16),r2(interes*.16)],cuotas=parts.slice(0,2).map(x=>r2(x/n));cuotas.push(...cuotas.map(x=>r2(.16*x)));
 const tabla=Array.from({length:n},(_,i)=>{
 const saldo=i===n-1?0:r2(cap-(i+1)*cuotas[0]);
 return {pago:r2(cuotas.reduce((s,c,j)=>s+(i===n-1?parts[j]-i*c:c),0)),liquidar:i+1<2*factor?null:r2((saldo+final)*1.16)};
 });
 return {tabla,eng:r2(eng*1.16),final:r2(final*1.16),interes};
}
