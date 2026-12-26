import {pesos,formato} from '../services/corte.service.js';
import {modelo,analizar,sumar,cent} from '../services/tablero.service.js?v=18';
const n=(tag,t='')=>{const a=document.createElement(tag);a.textContent=t;return a};
const boton=(t,fn)=>{const b=n('button',t);b.onclick=fn;return b};
const $=s=>document.querySelector(s);
const monto=v=>Number.isFinite(v)?pesos(v):'Sin dato';
const dia=x=>formato('FECHA',x);
export function tablero(base,info,ver,abrir,nombres=new Map()){
 const m=modelo(base,info.fecha),raiz=$('#cifras');
 const vigentes=m.activos.filter(f=>f.datos.EJECUTIVO!=='JURIDICO');
 const faltantes=vigentes.filter(({datos:d})=>!((d.FRECUENCIA==='AMERICANO'?d['SALDO CAPITAL']??d.CAPITAL:d.CAPITAL)>0));
 const capital=vigentes.reduce((s,{datos:d})=>s+cent(d.FRECUENCIA==='AMERICANO'?d['SALDO CAPITAL']??d.CAPITAL:d.CAPITAL),0)/100;
 const cards=[
 ['Clientes activos',m.activos.length,'Saldo '+pesos(sumar(m.activos,'SALDO')),'CARTERA',m.activos],
 [faltantes.length?'Capital vigente parcial':'Capital inicial vigente',pesos(capital),faltantes.length?faltantes.length+' sin capital positivo · Ver casos':'Americanos a capital pendiente','CARTERA',faltantes.length?faltantes:vigentes],
 ['Cobranza',m.cobro.length,'Cuotas pendientes con fecha anterior al corte','CALENDARIOS',m.cobro],
 ['Bancos',pesos(sumar(m.bancos,'SALDO SISTEMA')),m.bancos.length+' cuentas · saldo sistema','BANCOS',m.bancos],
 ['Jurídico',pesos(sumar(m.juridico,'SALDO_MC')),m.juridico.length+' casos con saldo MC','CARTERA_JURIDICO',m.juridico],
 ['Conciliación',m.pendientes.length,'Por revisar · '+pesos(sumar(m.pendientes,'MONTO')),'PAGOS_PENDIENTES',m.pendientes],
 ['Revisar saldos',m.revision.length,'Diferencias o desglose incompleto','CARTERA',m.revision],
 ['Calendarios por revisar',m.sinVinculo.length,'Sin vínculo único · Excluidos de cobro por fecha','CARTERA',m.sinVinculo]
 ];
 if(info.activos!==m.activos.length||info.pendientes!==m.pendientes.length||cent(info.saldo)!==cent(sumar(m.activos,'SALDO'))||cent(info.legal)!==cent(sumar(m.juridico,'SALDO_MC')))throw Error('Resumen distinto');
 raiz.replaceChildren();
 function agregar(grupo){for(const [nombre,valor,pie,k,rows] of grupo){
 const b=boton(nombre,()=>{marcar(b);ver(k,rows,nombre)});b.append(n('strong',valor),n('span',pie));raiz.append(b);
 }
 }
 agregar(cards);
 function marcar(b){for(const c of raiz.children)c.setAttribute('aria-pressed',String(c===b))}
 const dialog=$('#detalle'),contenido=$('#ficha');
 function ficha(r,k){
 let c=r.datos;
 if(k==='BANCOS'){abrir('LIBRO_BANCOS',c.CUENTA);return}
 if(k==='CALENDARIOS'){
 const coincidencias=m.clientes.get(c.CLIENTE);
 if(coincidencias?.length!==1){abrir('CARTERA',c.CLIENTE);return}
 r=coincidencias[0];c=r.datos;
 }
 const cal=m.calendario.get(c.NOMBRE)||[],a=analizar(c,cal);
 contenido.replaceChildren(n('small','CARTERA · FILA '+r.fila),n('h2',(nombres.get(c.NOMBRE)||c.NOMBRE)+' · '+c.FRECUENCIA));
 const linea=(lab,v)=>{const p=n('p',lab+' ');p.append(n('b',v));contenido.append(p)};
 linea('Saldo registrado',monto(c.SALDO));linea('Capital pendiente',monto(c['SALDO CAPITAL']));linea('Interés registrado',monto(c['SALDO INTERES']));linea('Diferencia',monto(a.dif));
 if(!a.seguro||m.clientes.get(c.NOMBRE)?.length!==1){
 contenido.append(n('p','No se identificó un único crédito activo y calendario. Revisa las filas de origen.'));
 }else{
 linea('Interés de cuotas pendientes',monto(a.int));
 if(a.dif&&a.coincide)contenido.append(n('p','El capital pendiente más el interés del calendario coincide con el saldo registrado. Verifica el desglose antes de hacer ajustes.'));
 if(a.faltan)linea('Diferencia en cuotas marcadas pagadas',pesos(a.faltan));
 contenido.append(n('h3','Calendario · '+cal.length+' filas'));
 for(const {fila,datos:p} of [...cal].sort((a,b)=>a.datos.FECHA-b.datos.FECHA)){
 const d=n('div');d.className='cuota';d.append(n('b',dia(p.FECHA)+' · '+p.ESTATUS),n('span','Fila '+fila+' · Cuota '+p.N_PAGO),n('span','Puntual '+monto(p.MONTO_PUNTUAL)+' · Pagado '+monto(p.PAGADO)),n('span','Capital '+monto(p.CAPITAL)+' · Interés '+monto(p.INTERES)));
 if(a.parciales.some(x=>x.fila===fila))d.classList.add('revisar');contenido.append(d)}
 }
 for(const [texto,seccion] of [['Ver desglose','DESGLOCE'],['Historial de conciliación','PAGOS_PENDIENTES']])contenido.append(boton(texto,()=>{dialog.close();abrir(seccion,c.NOMBRE)}));
 dialog.showModal();dialog.scrollTop=0;
 }

 return {ficha,marcar,agregar};
}
