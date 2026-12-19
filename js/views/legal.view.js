import {abonosCaso,resumenLegal,auditoriaLegal} from '../services/legal.service.js';
import {formato,pesos} from '../services/corte.service.js';
import {fechaCorte} from '../services/tablero.service.js?v=12';
const n=(tag,s='')=>{const e=document.createElement(tag);e.textContent=s;return e};
const importe=x=>Number.isFinite(x)?pesos(x):'Sin captura';
const fecha=x=>Number.isFinite(x)&&x>=20000&&x<100000?formato('FECHA',x):'Sin fecha';
function boton(s,fn){const b=n('button',s);b.type='button';b.onclick=fn;return b}
export function legal(base,info,nombres,irPago,ver){
 const hoy=fechaCorte(info.fecha),todos=base.CARTERA_JURIDICO;
 const r=resumenLegal(todos,hoy),dialog=document.querySelector('#detalle'),contenido=document.querySelector('#ficha');
 let refrescar=()=>{},actualizarControl=()=>{};
 const grupos=[['Con saldo',r.activos],['Diligencias',r.agenda],['Fecha anterior al corte',r.anteriores],['Sin monto de demanda',r.sinDemanda],['Terminados con saldo',r.alertas],['Todos',todos]];
 function barra(root){
  root.replaceChildren();
  for(const [titulo,filas] of grupos){
   if(!filas.length)continue;
   const b=boton(titulo+' · '+filas.length,()=>{ver('CARTERA_JURIDICO',filas,'Jurídico');marcar(Array.from(root.children).find(x=>x.textContent===b.textContent))});
   root.append(b);
  }
  function marcar(b){for(const x of root.children)x.setAttribute('aria-pressed',String(x===b))}
  marcar(root.firstElementChild);
  const control=boton('Cargando abonos…',()=>ver('DESGLOCE',auditoriaLegal(base,hoy),'Abonos jurídicos por revisar'));
  actualizarControl=()=>{
   const p=auditoriaLegal(base,hoy);control.disabled=!p?.length;
   control.textContent=p?'Abonos por revisar · '+p.length:'Historial pendiente';
  };
  root.append(control);actualizarControl();
 }
 function ficha(f){
  const d=f.datos;
  contenido.replaceChildren(n('small','JURÍDICO · FILA '+f.fila),n('h2',nombres.get(d.CLIENTE)||d.CLIENTE||'Caso sin identificar'));
  const estado=n('p',d.ESTATUS||'Sin estado');contenido.append(estado);
  const grid=n('div');grid.className='valoresCaso';
  for(const [s,v] of [['Saldo Money Cash',importe(d.SALDO_MC)],['Demanda',importe(d.SALDO_DEMANDA)],['Fecha de ingreso',fecha(d.FECHA_INGRESO)],['Próxima diligencia',fecha(d.PROX_DILIGENCIA)],['Capital al envío',importe(d.CAPITAL_AL_ENVIO)],['Saldo al envío',importe(d.SALDO_AL_ENVIO)]]){
   const item=n('div');item.append(n('span',s),n('b',v));grid.append(item);
  }
  contenido.append(grid);
  if(d.ORIGEN==='MANUAL')contenido.append(n('p','Alta manual. Se excluye del capital enviado del mes.'));
  if(d.ESTATUS==='TERMINADO'&&d.SALDO_MC>0)contenido.append(n('p','Caso terminado con saldo positivo. Requiere revisión antes de abonar.'));
  else if(d.SALDO_MC>0&&d.CLIENTE)contenido.append(boton('Ensayar abono',()=>{dialog.close();irPago(f)}));
  const historial=n('section');contenido.append(historial);
  refrescar=()=>{
   if(!historial.isConnected)return;
   const abonos=abonosCaso(f,base,hoy);historial.replaceChildren(n('h3','Abonos jurídicos del corte'));
   if(abonos.estado!=='listo'){
    historial.append(n('p',abonos.estado==='ambiguo'?'Falta una fecha de ingreso o una identificación única.':'Historial pendiente de verificación.'));return;
   }
   historial.append(n('p','Solo pagos positivos etiquetados como jurídicos desde el ingreso. El saldo mostrado arriba proviene del corte.'));
   if(!abonos.filas.length){historial.append(n('p','Sin coincidencias con esos criterios.'));return}
   historial.append(n('strong',importe(abonos.total)+' · '+abonos.filas.length+' registros'));
   for(const {fila,datos:p} of abonos.filas){
    const row=n('div');row.className='cuota';row.append(n('b',fecha(p.FECHA)+' · '+importe(p.PAGO)),n('span',(p.BANCO||'Sin cuenta')+' · Desglose '+fila));historial.append(row);
   }
  };
  refrescar();dialog.showModal();dialog.scrollTop=0;
 }
 return {barra,ficha,refrescar:()=>{refrescar();actualizarControl()}};
}
