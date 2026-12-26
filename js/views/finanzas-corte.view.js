import {colocacion} from '../services/piloto.service.js';
import {acreedores,cuentas,ensayos,mesDe,reporte} from '../services/finanzas-corte.service.js';
import {fechaCorte} from '../services/tablero.service.js?v=12';
import {formato,pesos} from '../services/corte.service.js';
const n=(tag,t='')=>{const a=document.createElement(tag);a.textContent=t;return a};
const btn=(s,f)=>{const a=n('button',s);a.type='button';a.onclick=f;return a};
const dinero=v=>Number.isFinite(v)?pesos(v):'Sin dato';
const fecha=v=>mesDe(v)?formato('FECHA',v):'Sin fecha';
function selector(t,opciones,actual,fn){
 const l=n('label',t),s=n('select');
 for(const [id,label] of opciones)s.add(new Option(label,String(id)));
 if(actual!=null)s.value=actual;
 s.onchange=()=>fn(s.value);l.append(s);return l;
}
function linea(p,t,v,nota=''){
 const row=n('div'),d=n('div',t);row.className='filaFin';
 if(nota)d.append(n('span',nota));row.append(d,n('b',v));p.append(row);
}
function tarjetas(p,items){
 const el=n('div');el.className='kpiFin';
 for(const [k,v] of items){const d=n('div',k);d.append(n('strong',dinero(v)));el.append(d)}
 p.append(el);
}
export function montarFinanzas(root,base,info,nombres,inicial='Resultados'){
 const hoy=fechaCorte(info.fecha),mesActual=mesDe(hoy);
 const meses=[...new Set([mesActual,...[...base.LIBRO_BANCOS,...base.MOVIMIENTOS,...base.DESGLOCE].map(f=>mesDe(f.datos.FECHA)).filter(x=>x&&x<=mesActual)])].sort().reverse();
 const bancos=cuentas(base),ac=acreedores(base),tabs=n('div'),contenido=n('div');
 let mes=mesActual,seccion=inicial,cuenta='',limite=30,lab=ensayos(base);
 const lista=['Resultados','Bancos','Cruce de gastos','Acreedores','Ensayar movimiento','Colocación'];
 tabs.className='tabsFin';
 function detalles(map){
  for(const [tipo,items] of map){
   const d=n('details');d.append(n('summary',tipo+' · '+pesos(items.reduce((s,x)=>s+Math.round(x.valor*100),0)/100)+' · '+items.length+' registros'));
   for(const {fila,datos:x,valor} of items)linea(d,fecha(x.FECHA)+' · '+(nombres.get(x.CLIENTE)||x.CLIENTE||x.CUENTA||'Sin referencia'),pesos(valor),'Fila '+fila);
   contenido.append(d);
  }
  if(!map.size)contenido.append(n('p','Sin registros clasificados.'));
 }
 function vista(){
  tabs.replaceChildren();contenido.replaceChildren();
  for(const s of lista){const b=btn(s,()=>{seccion=s;limite=30;vista()});b.setAttribute('aria-pressed',String(s===seccion));tabs.append(b)}
  const r=reporte(base,mes,hoy,cuenta);
  if(lista.indexOf(seccion)<3||seccion==='Colocación'){
   const barra=n('div');barra.className='barra';
   barra.append(selector('Mes calendario',meses.map(m=>[m,m]),mes,v=>{mes=v;limite=30;vista()}));
   if(seccion==='Bancos')barra.append(selector('Cuenta del libro',[['','Todas'],...bancos.map(b=>[b.cuenta,b.cuenta])],cuenta,v=>{cuenta=v;limite=30;vista()}));
   contenido.append(barra,n('p',mes===mesActual?'Parcial hasta el '+fecha(hoy)+' · MXN':'Registros disponibles de '+mes+' · MXN'));
  }
  if(seccion==='Colocación'){
   const cartera=(base.CARTERA||[]).filter(x=>x.datos.SURTIMIENTO<=hoy).map(({datos:d})=>({nombre:d.NOMBRE,capital:d.CAPITAL,surtimiento:fecha(d.SURTIMIENTO),ejecutivo:d.EJECUTIVO}))
   const desglose=base.DESGLOCE.filter(x=>x.datos.FECHA<=hoy).map(({datos:d})=>({fecha:fecha(d.FECHA),tipo:d.TIPO,cliente:d.CLIENTE,ejecutivo:d.EJECUTIVO,pago:d.PAGO,banco:d.BANCO}))
   const c=colocacion(cartera,mes,[],desglose)
   const resumen=new Map()
   for(const x of c.filas){
    const k=x.responsable||x.ejecutivo||'Sin responsable'
    resumen.set(k,(resumen.get(k)||0)+Math.round(x.capital*100))
   }
   tarjetas(contenido,[['Capital colocado',c.capital],['Aperturas identificadas',c.comision]])
   contenido.append(n('p',c.filas.length+(c.filas.length===1?' crédito · ':' créditos · ')+c.filas.filter(x=>x.comision_apertura==null).length+' sin comisión confirmada. Se cruza cliente y fecha con el desglose. Si falta responsable se muestra el ejecutivo de cartera.'))
   for(const [k,v] of resumen)linea(contenido,k,pesos(v/100))
   contenido.append(n('h3','Detalle de colocación'))
   for(const x of c.filas)linea(contenido,nombres.get(x.nombre)||x.nombre,pesos(x.capital),[x.surtimiento,x.responsable||x.ejecutivo,x.comision_apertura==null?x.estado:'Comisión '+pesos(x.comision_apertura)].filter(Boolean).join(' · '))
   return
  }
  if(seccion==='Resultados'){
   tarjetas(contenido,[['Ingresos',r.ingresos],['Gastos',r.gastos],['Resultado preliminar',r.resultado]]);
   contenido.append(n('p','Ingresos del desglose y entradas extraordinarias clasificadas. Se excluyen capital recuperado, cobros jurídicos y traspasos. Los gastos provienen de Movimientos.'));
   if(r.sinClasificar.length)contenido.append(n('p',r.sinClasificar.length+' movimientos sin clasificar fuera del cálculo.'));
   if(r.revisar.length)contenido.append(btn('Revisar cruce · '+r.revisar.length+' filas',()=>{seccion='Cruce de gastos';vista()}));
   contenido.append(n('h3','Ingresos por concepto'));detalles(r.ingreso);contenido.append(n('h3','Gastos por concepto'));detalles(r.gasto);
  }else if(seccion==='Cruce de gastos'){
   contenido.append(n('h3','Movimientos menos egresos bancarios'),n('strong',pesos(r.diferencia)),n('p','Se compara cada gasto una sola vez por fecha, cuenta e importe con salidas de origen Movimiento. Una diferencia requiere revisar el soporte. No prueba un faltante.'));
   if(!r.revisar.length)contenido.append(n('p','Todos los gastos clasificados tienen coincidencia.'));
   for(const {datos:d,fila,fuente} of r.revisar)linea(contenido,fuente+' · Fila '+fila,dinero(d.MONTO),fecha(d.FECHA)+' · '+d.CUENTA+' · '+d.TIPO);
  }else if(seccion==='Bancos'){
   tarjetas(contenido,[['Entradas externas',r.entradas],['Salidas externas',r.salidas],['Flujo neto externo',r.neto]]);
   contenido.append(n('p','Traspasos entre todas las cuentas · '+pesos(r.traspasos)+' enviados. Diferencia entre entradas y salidas internas · '+pesos(r.deltaTr)+'. Se excluyen del flujo externo.'));
   const d=n('details');d.append(n('summary','Saldos de la copia del '+fecha(hoy)+' · '+bancos.length+' cuentas'));
   for(const x of bancos)linea(d,x.cuenta,dinero(x.saldo),'Inicial '+dinero(x.inicio)+' · Entradas '+dinero(x.entradas)+' · Salidas '+dinero(x.salidas)+' · Diferencia '+dinero(x.diferencia));
   contenido.append(d,n('h3','Libro bancario · '+r.filas.length+' registros'));
   for(const {fila,datos:x} of r.filas.slice(0,limite))linea(contenido,x.CUENTA+' · '+x.TIPO,dinero(x.MONTO),fecha(x.FECHA)+' · '+(x.ORIGEN||'Sin origen')+' · Fila '+fila);
   if(limite<r.filas.length)contenido.append(btn('Ver 30 más',()=>{limite+=30;vista()}));
  }else if(seccion==='Acreedores'){
   contenido.append(n('p','Saldos al '+fecha(hoy)+' · Identificadores privados de la copia.'));
   tarjetas(contenido,[['Capital inicial activo',ac.inicial],['Saldo activo',ac.saldo]]);
   for(const [titulo,items] of [['Activos por próxima fecha',ac.activos],['Con saldo sin marca activa · fuera del total',ac.revisar]]){
    contenido.append(n('h3',titulo+' · '+items.length));
    for(const {fila,datos:x} of items)linea(contenido,x.NOMBRE||'Fila '+fila,dinero(x.SALDO),'Capital inicial '+dinero(x.MONTO_DEBO)+' · Próximo pago '+fecha(x.PROX_PAGO)+' · Fila '+fila);
   }
  }else simulacion();
 }
 function simulacion(){
  contenido.append(n('p','Prueba aislada en esta pestaña. Los importes cambian solo en este ensayo. Los indicadores, pagos y registros del corte se conservan.'));
  const caja=n('div'),error=n('p'),accion=n('div'),monto=n('input'),destino=n('div');
  let tipo='TRASPASO',origen=null,otro=null;
  const nombresOp={TRASPASO:'Traspaso',ENTRADA:'Entrada directa',SALIDA:'Salida directa',CAPITAL:'Salida de capital'};
  const opciones=bancos.filter(x=>lab.saldos.has(x.fila)).map(x=>[x.fila,x.cuenta+' · '+pesos(lab.saldos.get(x.fila)/100)]);
  const elegir=(label,items,fn)=>selector(label,[['','Selecciona'],...items],null,v=>{fn(Number(v));confirmar()});
  function confirmar(){error.textContent='';accion.replaceChildren(btn('Revisar movimiento',previa))}
  function cambiar(t){
   tipo=t;otro=null;destino.replaceChildren();confirmar();
   if(t==='TRASPASO')destino.append(elegir('Cuenta destino',opciones,v=>otro=v));
   if(t==='CAPITAL')destino.append(elegir('Acreedor activo',ac.activos.filter(x=>lab.deudas.get(x.fila)>0).map(x=>[x.fila,x.datos.NOMBRE+' · '+pesos(lab.deudas.get(x.fila)/100)]),v=>otro=v));
  }
  const nombre=(k,id)=>k==='CAPITAL'?ac.activos.find(x=>x.fila===id)?.datos.NOMBRE:bancos.find(x=>x.fila===id)?.cuenta;
  function resumen(p,h){
   linea(p,nombresOp[h.tipo]+' · '+nombre('',h.origen),pesos(h.monto/100),pesos(h.antes/100)+' → '+pesos(h.despues/100));
   if(h.final!==null)linea(p,nombre(h.tipo,h.destino),pesos(h.final/100),(h.tipo==='CAPITAL'?'Deuda':'Destino')+' · Antes '+pesos(h.previo/100));
  }
  function previa(){
   try{
    const prueba=ensayos(base);
    for(const h of [...lab.historial].reverse())prueba.aplicar(h.tipo,h.origen,h.destino,(h.monto/100).toFixed(2));
    prueba.aplicar(tipo,origen,otro,monto.value);accion.replaceChildren();resumen(accion,prueba.historial[0]);
    const confirmarBtn=btn('Confirmar solo en ensayo',()=>{if(confirmarBtn.disabled)return;confirmarBtn.disabled=true;lab.aplicar(tipo,origen,otro,monto.value);vista()});
    accion.append(confirmarBtn);
   }catch(e){error.textContent=e.message}
  }
  caja.className='simFin';monto.type='number';monto.min='0.01';monto.step='0.01';monto.inputMode='decimal';monto.oninput=confirmar;
  const l=n('label','Importe en pesos');l.append(monto);error.setAttribute('role','alert');
  caja.append(selector('Movimiento',Object.entries(nombresOp),tipo,cambiar),elegir('Cuenta bancaria',opciones,v=>origen=v),destino,l,error,accion);
  cambiar(tipo);contenido.append(caja);
  if(lab.historial.length){
   contenido.append(n('h3','Historial de ensayo'));
   for(const h of lab.historial)resumen(contenido,h);
   contenido.append(btn('Reiniciar movimientos de prueba',()=>{lab=ensayos(base);vista()}));
  }
 }
 root.replaceChildren(n('h1','Finanzas'),tabs,contenido);vista();
 return nombre=>{if(lista.includes(nombre)){seccion=nombre;limite=30;vista()}};
}
