import {laboratorio} from '../services/ensayo.service.js?v=17';
import {formato,pesos} from '../services/corte.service.js';
function n(tag,t=''){const a=document.createElement(tag);a.textContent=t;return a}
function boton(t,f){const b=n('button',t);b.type='button';b.onclick=f;return b}
export function montar(root,base,nombres,vincular=()=>{}){
 const lab=laboratorio(base,nombres),busca=n('input'),lista=n('div'),ficha=n('div'),cola=n('div'),error=n('p');
 busca.placeholder='Buscar por nombre, código o tipo';busca.autocomplete='off';
 busca.setAttribute('aria-label','Buscar cliente para aplicar pago');error.setAttribute('role','alert');
 function seguro(f){error.textContent='';try{f()}catch(e){error.textContent=e.message}}
 function elegir(c){
  ficha.replaceChildren(n('h3',c.etiqueta),n('p','Saldo de ensayo '+pesos(c.saldo)));
  lista.replaceChildren();
  const banco=n('select'),importe=n('input'),previa=n('p');
  banco.setAttribute('aria-label','Cuenta de prueba');banco.add(new Option('Selecciona una cuenta',''));
  for(const [id,b] of lab.bancos)banco.add(new Option(b.codigo+' · '+pesos(b.saldo),id));
  const modo=n('select');modo.setAttribute('aria-label','Tipo de pago');
  const am=c.tipo==='AMERICANO';
  modo.add(new Option(am?'Interés del periodo':'Pago puntual','NORMAL'));
  modo.add(new Option(am?'Parcial de interés':'Pago parcial','PARCIAL'));
  if(c.tipo==='QUINCENAL')modo.add(new Option('Pronto pago · fin de mes','PRONTO'));
  if(!am)modo.add(new Option('Mínimo · recorrer cuota','MINIMO'));
  if(!c.legal)ficha.append(modo);
  importe.type='number';importe.min='1';importe.max=c.saldo;importe.placeholder=c.legal?'Abono jurídico en pesos':'Importe parcial en pesos';
  importe.setAttribute('aria-label',importe.placeholder);
  const actualizar=()=>{
   importe.hidden=!c.legal&&modo.value!=='PARCIAL';previa.textContent='';error.textContent='';
   if(!importe.hidden&&!importe.value)return;
   seguro(()=>{
    const p=lab.calcular(c,importe.value,modo.value);
    previa.textContent=(c.legal?p.detalle:'Cuota '+p.cuota+' · '+formato('FECHA',p.fecha))+' · Recibir '+pesos(p.bancoIngreso)+' · Saldo previsto '+pesos(p.saldo);
    if(p.descuento)previa.textContent+=' · Descuento en interés '+pesos(p.descuento)+' · Se cubre la cuota completa';
    if(p.modo==='FINAL'){
     modo.options[0].textContent='Pago final americano';modo.options[1].disabled=true;
     previa.textContent+=' · Capital '+pesos(p.desglose[0].capital)+' · Interés '+pesos(p.desglose[0].interes);
    }
    if(p.extra)previa.textContent+=' · Nueva cuota '+p.extra.datos.N_PAGO+' para '+formato('FECHA',p.extra.datos.FECHA);
    if(p.ajuste)previa.textContent+=' · Diferencia al recalcular desde calendario '+pesos(p.ajuste)+'. Revisa la ficha.';
   });
  };
  modo.onchange=()=>{importe.value='';actualizar()};importe.oninput=actualizar;actualizar();
  ficha.append(importe,previa,banco,boton('Enviar a conciliación de prueba',()=>seguro(()=>{
   lab.enviar(c,+banco.value,importe.value,modo.value);busca.value='';buscar();pintar();
  })));
 }
 function buscar(){
  lista.replaceChildren();ficha.replaceChildren();error.textContent='';
  if(!busca.value.trim())return;
  const res=lab.buscar(busca.value);
  lista.append(n('p',res.length+' coincidencias'+(res.length>12?' · Mostrando 12, escribe más letras':'')));
  for(const c of res.slice(0,12))lista.append(boton(c.etiqueta+' · '+pesos(c.saldo),()=>seguro(()=>elegir(c))));
 }
 function pintar(){
  cola.replaceChildren(n('h3','Conciliación de prueba · '+lab.historial.filter(h=>h.estado==='Pendiente').length+' pendientes'));
  for(const h of lab.historial){
   const p=h.plan,el=n('div');el.className='cuota';
   el.append(n('b',h.estado+' · '+h.c.etiqueta),n('span',lab.bancos.get(h.banco).codigo+' · '+pesos(p.bancoIngreso)));
   if(h.estado==='Pendiente')for(const ok of [true,false])el.append(boton(ok?'Conciliar':'Rechazar',()=>seguro(()=>{lab.resolver(h,ok);buscar();pintar()})));
   if(h.estado==='Conciliado'){
    el.append(n('span','Banco '+pesos(h.bancoAntes)+' → '+pesos(h.bancoDespues)),n('span','Saldo '+pesos(h.antes)+' → '+pesos(p.saldo)),n('span',h.c.legal?p.detalle:'Cuota '+p.cuota+(p.modo==='PARCIAL'?' con abono parcial':p.extra?' recorrida a '+p.extra.datos.N_PAGO:' pagada')));
    for(const d of p.desglose)el.append(n('span',h.c.legal?'Recuperación '+pesos(d.pago):'Capital '+pesos(d.capital)+' · Interés '+pesos(d.interes)));
   }
   cola.append(el);
  }
  if(lab.historial.length)cola.append(boton('Borrar ensayos de esta sesión',()=>montar(root,base,nombres,vincular)));
 }
 const revision=n('details'),pendientes=[];
 for(const c of lab.buscar('')){
  if(c.legal)continue;
  try{lab.calcular(c)}catch(e){pendientes.push([c,e.message])}
 }
 revision.append(n('summary','Créditos por revisar antes de probar · '+pendientes.length));
 for(const [c,motivo] of pendientes){
  const el=n('div');el.className='cuota';
  el.append(n('b',c.etiqueta),n('span',motivo));revision.append(el);
 }
 vincular((fila,id,legal)=>{
  busca.value=id;buscar();
  const c=lab.buscar(id).find(x=>x.id===id&&x.legal===legal&&x.fila===fila);
  if(!c){lista.replaceChildren();error.textContent='Sin saldo disponible para este registro en la sesión.';return}
  seguro(()=>elegir(c));if(legal)ficha.querySelector('input')?.focus();
 });
 busca.oninput=buscar;
 root.replaceChildren(n('summary','Aplicar pago y conciliar · Ensayo'),n('p','Ensayos sin multa. Prueba una cuota, un parcial, el mínimo, interés americano o un abono jurídico. El corte original se conserva. Al cerrar sesión se borran los ensayos.'),busca,lista,ficha,error,cola,revision);
 pintar();
}
