import {db} from '../lib/supabase.js';
import {el,money} from '../lib/dom.js';
import {fechaLocal} from '../services/pronto.service.js';
import {indicadores,simularEquipo,simularRenta,resumenMes,suma} from '../services/inicio.service.js';
import {planAbono} from '../services/juridico.service.js';
import {abonarJuridico} from '../repositories/juridico.repo.js';
import {construirCalendario} from '../services/calendario.service.js';
import {leerDatos,esc} from './inicio.view.js';
import {abrirExtra} from './piloto.view.js';
import {abrirFicha} from './clientes.view.js';
import {abrirTuberia} from './tuberia.view.js';
import {abrirAutorizaciones} from './autorizaciones.view.js';
const mx=v=>v.toLocaleString('es-MX',{style:'currency',currency:'MXN'});
export const nuevos=['monitor','refi','pj','judicial','pros','citas','herr','arr','recibo','sol','nomina','editor','visor','metricas','anual','cal'];
export async function abrirModulo(id,titulo,perfil,actualizar){
 const ov=el('<section class="overlay"><div class="ohead"><button class="back">←</button><div class="ot">'+titulo+'</div></div><div class="ocontent"></div></section>');
 document.body.append(ov);
 const zona=ov.lastChild,inputs=el('<div class="form27"></div>'),out=el('<div aria-live="polite"></div>');
 zona.append(inputs,out);
 ov.querySelector('.back').onclick=()=>ov.remove();
 const d=await leerDatos(),hoy=fechaLocal(),mes=hoy.slice(0,7),tabla=async t=>(await db.from(t).select('*')).data;
 function campo(t,val,type='text'){
 const label=el('<label>'+esc(t)+'</label>');
 const s=Array.isArray(val)?document.createElement('select'):document.createElement('input');s.className='inp';
 if(Array.isArray(val))val.forEach(x=>s.add(new Option(x,x)));
 else{s.type=type;s.value=val;if(type==='number'){s.step='0.01';s.min='0'}}
 label.append(s);inputs.append(label);return s;
 }
 function boton(nombre,fn,parent=inputs){
 const b=el('<button class="accion27">'+esc(nombre)+'</button>');parent.append(b);
 b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){alert(e.message)}finally{b.disabled=false}};return b
 }
 const pintar=fn=>{const run=()=>{out.replaceChildren();try{fn()}catch(e){card('Revisar',e.message)}};inputs.oninput=run;run()};
 const card=(t,s='')=>{const c=el('<div class="detalle27"><b>'+esc(t)+'</b><div class="mt">'+esc(s)+'</div></div>');out.append(c);return c};
 const fila=(a,b)=>out.append(el('<div class="linea27">'+esc(a)+'<b>'+esc(b)+'</b></div>'));
 if(id==='pj'){
 const casos=d.cartera_juridico.filter(c=>c.saldo_mc>0);
 if(!casos.length)return card('Sin saldos jurídicos');
 const cl=campo('Cliente jurídico',casos.map(c=>c.cliente)),banco=campo('Banco',(await tabla('bancos')).filter(x=>x.activo).map(x=>x.cuenta)),metodo=campo('Forma de pago',['Depósito','Transferencia','Efectivo']),monto=campo('Monto',0,'number');
 pintar(()=>{const c=casos[cl.selectedIndex];card(c.cliente,'Saldo '+money(c.saldo_mc));if(!+monto.value)return;
 if(+monto.value>c.saldo_mc||!Number.isInteger(+monto.value))throw Error('Captura pesos enteros hasta el saldo pendiente.');
 const p=planAbono(c,+monto.value,false);fila('Recuperación',money(p.monto));fila('Saldo al conciliar',money(p.nuevoSaldo));
 boton('Enviar a Conciliación',async()=>{if(!confirm(metodo.value+' · '+banco.value+' · '+money(p.monto)+' · '+c.cliente))return;
 await abonarJuridico(c,{monto:p.monto,cuenta:banco.value,forma:metodo.value},perfil);ov.remove();actualizar()},out)});
 }else if(id==='monitor'){
 const {mora}=indicadores(d);boton('Promesas de pago',()=>abrirExtra('promesas',perfil));
 for(const e of mora.ejecutivos){card(e.ejecutivo,money(e.totalVencido));for(const c of e.clientes)boton(c.nombre+' · '+money(c.vencido)+' · '+(c.esPreventivo?'Preventivo':c.dias+' días'),()=>abrirFicha(c.nombre,perfil),out)}
 if(!mora.ejecutivos.length)card('Sin atrasos ni vencimientos próximos');
 }else if(id==='herr'||id==='arr'){
 const arr=id==='arr';campo(arr?'Artículo a arrendar':'Artículo a financiar','Equipo demo');
 const v=campo(arr?'Valor sin IVA':'Valor del artículo',12000,'number'),eng=arr?campo('Enganche mínimo 10%',1200,'number'):null;
 const f=campo('Frecuencia',arr?['MENSUAL','QUINCENAL']:['SEMANAL','QUINCENAL']),n=campo(arr?'Número de rentas':'Número de pagos',arr?6:12,'number');
 pintar(()=>{if(arr){const r=simularRenta(+v.value,+eng.value,f.value,+n.value);
 card('Renta con IVA · '+mx(r.tabla[0].pago),'Enganche con IVA '+mx(r.eng)+' · Pago final '+mx(r.final));
 r.tabla.forEach((x,i)=>fila('Renta '+(i+1)+' · '+mx(x.pago),x.liquidar===null?'Sin liquidación':'Liquidar '+mx(x.liquidar)))}
 else{const r=simularEquipo(+v.value,f.value,+n.value);card('Pago puntual · '+money(r.pago),'Sin comisión de apertura');fila('Pago impuntual',money(r.tarde));fila('Intereses',mx(r.interes));fila('Total puntual',mx(r.total))}});
 }else if(['cal','refi','editor'].includes(id)){
 const esCal=id==='cal',ref=id==='refi',car=d.cartera.filter(x=>x.saldo>0&&x.frecuencia!=='AMERICANO'&&x.ejecutivo!=='JURIDICO');
 const cliente=esCal?null:campo('Cliente',car.map(c=>c.nombre)),v=campo(esCal?'Capital':ref?'Monto total nuevo':'Total del nuevo plan',15000,'number'),f=campo('Frecuencia',['QUINCENAL','SEMANAL','MENSUAL']),n=campo('Número de pagos',10,'number'),inicio=campo('Fecha inicial',hoy,'date'),pago=esCal?campo('Pago puntual',1800,'number'):null;
 pintar(()=>{const c=esCal?null:car[cliente.selectedIndex];if(c)card(c.nombre+' · '+c.ejecutivo,'Saldo '+money(c.saldo)+' · Capital '+money(c.saldo_capital)+' · Interés '+money(c.saldo_interes));
 const capital=esCal?+v.value:+c.saldo_capital,abono=esCal?+pago.value:+v.value/+n.value;
 if(!inicio.value||!Number.isInteger(+n.value)||!(+n.value>=1&&+n.value<=120&&capital>0&&abono*n.value>=capital)||ref&&+v.value<c.saldo)throw Error('Revisa saldo, fecha y número de pagos.');
 const r=construirCalendario({monto:capital,plazo:+n.value,frecuencia:f.value,fechaSurtido:inicio.value,abonoPuntual:abono,abonoImpuntual:abono});
 card('Vista previa · '+r.filas.length+' pagos','Sin modificar el crédito. Interés estimado '+money(r.interesTotal));r.filas.forEach(x=>fila('#'+x.nPago+' · '+x.fecha,money(x.montoPuntual)))});
 }else if(id==='pros'||id==='citas'){
 const p=await tabla('prospectos');
 if(id==='pros'){const q=campo('Buscar prospecto','','search');boton('Abrir Tubería',()=>abrirTuberia(perfil));
 pintar(()=>{card('Recibidos este mes · '+p.filter(x=>x.fecha_creacion?.startsWith(mes)).length,'Surtidos '+p.filter(x=>x.enviado_cartera).length+' · Rechazados '+p.filter(x=>x.status==='Rechazado').length);
 p.filter(x=>x.nombre.toUpperCase().includes(q.value.toUpperCase())).forEach(x=>fila(x.nombre,x.status))})}
 else{const q=campo('Prospecto',p.map(x=>x.nombre)),f=campo('Fecha',hoy,'date'),hora=campo('Hora','10:30','time');
 const list=async()=>{out.replaceChildren();for(const x of (await tabla('agenda')).filter(x=>x.tipo==='CITA').sort((a,b)=>a.fecha.localeCompare(b.fecha)))fila(x.titulo,x.fecha+' '+x.hora)};
 boton('Agendar cita',async()=>{if(!q.value||!f.value||!hora.value)throw Error('Completa la cita');await db.from('agenda').insert({titulo:q.value,fecha:f.value,hora:hora.value,tipo:'CITA',estatus:'PENDIENTE'});await list()});await list()}
 }else if(id==='sol'){
 const items=[...await tabla('solicitudes_multa'),...await tabla('autorizaciones')].filter(x=>x.estatus==='PENDIENTE');card('Solicitudes pendientes · '+items.length);items.forEach(x=>fila(x.cliente||x.referencia,x.tipo||'Multa'));boton('Revisar autorizaciones',()=>abrirAutorizaciones(perfil,actualizar));
 }else if(id==='nomina'){
 const m=campo('Mes',mes,'month'),persona=campo('Colaborador','Persona demo'),dia=campo('Día de pago',['4','19']),cantidad=campo('Monto',0,'number');
 const list=async()=>{const rows=(await tabla('nomina')).filter(x=>x.mes===m.value);out.replaceChildren();card('Total del mes · '+money(suma(rows,'monto')));for(const k of ['4','19'])fila('Pago día '+k,money(suma(rows.filter(x=>x.dia===k),'monto')));rows.forEach(x=>fila(x.persona+' · día '+x.dia,money(x.monto)))};
 boton('Agregar a simulación',async()=>{if(!persona.value.trim()||!(+cantidad.value>0)||!m.value)throw Error('Completa los datos');await db.from('nomina').insert({persona:persona.value,mes:m.value,dia:dia.value,monto:+cantidad.value});await list()});m.onchange=list;await list();
 }else if(id==='metricas'||id==='anual'){
 if(id==='anual'){const y=campo('Año',+hoy.slice(0,4),'number');pintar(()=>{const meses=Array.from({length:12},(_,i)=>resumenMes(d,y.value+'-'+String(i+1).padStart(2,'0')).balance);
 const total=suma(meses,'ganancia');card('Resultado anual · '+money(total),'Promedio mensual '+money(total/(+y.value===+hoy.slice(0,4)?+mes.slice(5):12)));meses.forEach(x=>fila(x.etiqueta,money(x.ganancia)))})}
 else{const [a,m]=mes.split('-').map(Number),ma=campo('Mes A',mes,'month'),mb=campo('Mes B',new Date(Date.UTC(a,m-2,1)).toISOString().slice(0,7),'month'),f=campo('Cartera',['Todas','C1','C2']);
 pintar(()=>{const cuentas=d.cartera.filter(c=>f.value==='Todas'||(c.cartera||'C1')===f.value);
 const pagos=d.desglose.filter(p=>f.value==='Todas'||(p.cartera||d.cartera.find(c=>c.nombre===p.cliente)?.cartera||'C1')===f.value);
 for(const periodo of [ma.value,mb.value]){if(!periodo)continue;const r=resumenMes({...d,cartera:cuentas,desglose:pagos},periodo);card(r.balance.etiqueta+' · '+money(r.balance.ingresos),'Ingresos · Colocado '+money(r.colocado));Object.entries(r.k).forEach(([k,v])=>fila(k,money(v)));fila('Capital recuperado',money(suma(r.pagos,'capital')))}})}
 }else if(id==='judicial'||id==='visor'){
 const judicial=id==='judicial',q=campo(judicial?'Nombre del demandado':'Nombre del cliente o archivo','','search');
 const rows=judicial?d.cartera_juridico.map(x=>[x.cliente,x.estatus]):d.cartera.map(x=>[x.nombre+' · Calendario',x.nombre]);
 card('Solo datos simulados',judicial?'Sin conexión a boletines externos. Consulta los casos de prueba.':'Busca un calendario por nombre del cliente.');
 boton('Buscar',()=>{out.replaceChildren();const matches=rows.filter(x=>x[0].toUpperCase().includes(q.value.trim().toUpperCase()));if(!matches.length)card('Sin coincidencias en los datos ficticios');for(const [name,v] of matches)if(judicial)fila(name,v);else boton(name,()=>abrirFicha(v,perfil),out)});
 }else if(id==='recibo'){
 const cliente=campo('Cliente',d.cartera.filter(x=>x.ejecutivo===perfil.ejecutivo).map(x=>x.nombre)),fecha=campo('Fecha',hoy,'date'),v=campo('Monto recibido',0,'number'),concepto=campo('Concepto',['Abono a cuenta','Abono a liquidación','Liquidación','Pago']);
 boton('Generar vista previa',()=>{out.replaceChildren();if(!cliente.value||!fecha.value||!(+v.value>0))throw Error('Completa los datos');card('SIMULACIÓN · SIN VALIDEZ',cliente.value+' · '+fecha.value+' · '+concepto.value+' · '+mx(+v.value))});
 }
}
