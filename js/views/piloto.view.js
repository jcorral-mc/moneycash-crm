import {db} from '../lib/supabase.js';
import {el,money} from '../lib/dom.js';
import {fechaLocal} from '../services/pronto.service.js';
import {cotizarMoto,colocacion,modelos} from '../services/piloto.service.js';
export const extras=[
 ['colocacion','Colocación','finanzas',['ADMIN','GERENTE','AUX_ADMIN']],
 ['yadea','Cotizador Yadea','cotizador',['ADMIN','GERENTE','EJECUTIVO','AUX_ADMIN']],
 ['directorio','Directorio','equipo',['ADMIN','GERENTE','AUX_ADMIN','EJECUTIVO']],
 ['rutas','Rutas de cobranza','visitas',['ADMIN','GERENTE','VISITAS','AUX_ADMIN']],
 ['promesas','Promesas de pago','agenda',['ADMIN','GERENTE','EJECUTIVO']],
 ['consejo','Juntas de consejo','cuentas',['ADMIN']]
];
export async function abrirExtra(k,perfil){
 const def=extras.find(x=>x[0]===k);
 if(!def?.[3].includes(perfil.rol))return;
 const ov=el('<div class="overlay"><div class="ohead"><button class="back">←</button><div class="ot">'+def[1]+'</div></div><div class="ocontent tv"></div></div>');
 document.body.append(ov);ov.querySelector('button').onclick=()=>ov.remove();
 const content=ov.querySelector('.ocontent'),form=el('<form></form>'),result=el('<div aria-live="polite"></div>');
 content.append(form,result);
 const hoy=fechaLocal(),all=async n=>(await db.from(n).select('*')).data;
 const clientes=(await all('cartera')).filter(c=>perfil.rol!=='EJECUTIVO'||c.ejecutivo===perfil.ejecutivo);
 const campo=(texto,tipo='text',valor='')=>{
 const label=document.createElement('label');label.textContent=texto;label.style.display='block';label.style.marginBottom='12px';
 const input=document.createElement(tipo==='select'?'select':'input');input.className='inp';input.required=true;if(tipo==='number') input.min='0';
 if(tipo==='select')clientes.forEach(c=>input.add(new Option(c.nombre,c.nombre)));
 else {input.type=tipo;input.value=valor;if(tipo==='number'){input.min=0;input.step='0.01'}}
 label.append(input);form.append(label);return input};
 const card=(titulo,detalle)=>{
 const box=el('<section class="fcard" style="margin:12px 0;padding:16px;line-height:1.6;overflow-wrap:anywhere"><b></b><div></div></section>');
 box.firstChild.textContent=titulo;box.lastChild.textContent=detalle;result.append(box);return box};
 const submit=(label,fn)=>{const btn=el('<button class="p-sec" style="width:100%"></button>');btn.textContent=label;form.append(btn);form.onsubmit=async e=>{e.preventDefault();btn.disabled=true;try{await fn()}catch(err){alert(err.message)}finally{btn.disabled=false}}};
 if(k==='colocacion'){
 const mes=campo('Mes de colocación','month',hoy.slice(0,7));
 const filtro=campo('Cartera','select');filtro.replaceChildren(new Option('Todas',''),new Option('C1','C1'),new Option('C2','C2'));
 const [comisiones,desglose]=await Promise.all([all('comisiones'),all('desglose')]);
 const pintar=()=>{result.replaceChildren();const r=colocacion(clientes,mes.value,comisiones,desglose,filtro.value);
 card(money(r.capital)+' de capital',r.filas.length+' créditos · '+money(r.comision)+' de apertura');
 r.filas.forEach(c=>card(c.nombre+' · '+money(c.capital),[c.ejecutivo,c.surtimiento,c.frecuencia,c.pagos+' pagos',c.estado==='Registrada'?'Comisión '+money(c.comision_apertura)+' · '+(c.responsable||'Sin asignar'):c.estado].join(' · ')))};
 filtro.onchange=mes.onchange=pintar;pintar();return;
 }
 if(k==='directorio'){
 const q=campo('Buscar por nombre o ejecutivo','search');q.required=false;
 const pintar=()=>{result.replaceChildren();const rows=clientes.filter(c=>(c.nombre+' '+c.ejecutivo).toUpperCase().includes(q.value.toUpperCase()));
 for(const c of rows)card(c.nombre,[c.ejecutivo,c.telefono||'Sin teléfono',c.saldo>0?'Activo':'Liquidado'].join(' · '));
 if(!rows.length)card('Sin coincidencias','Prueba con otro nombre.')};
 q.oninput=pintar;pintar();return;
 }
 if(k==='yadea'){
 const modelo=campo('Modelo · referencia del catálogo 2027','select');modelo.replaceChildren(...Object.entries(modelos).map(([k,v])=>new Option(k+' · '+money(v),k)));const precio=campo('Precio de venta','number',modelos[modelo.value]),enganche=campo('Enganche adicional','number',0),placas=campo('Placas','number',0),seguro=campo('Seguro anual','number',0);
 modelo.onchange=()=>{precio.value=modelos[modelo.value];pintar()};
 const mx=n=>n.toLocaleString('es-MX',{style:'currency',currency:'MXN'});
 const calcular=()=>cotizarMoto({precio:precio.valueAsNumber,enganche:enganche.valueAsNumber,placas:placas.valueAsNumber,seguro:seguro.valueAsNumber});
 const pintar=async()=>{result.replaceChildren();try{
 const r=calcular();card('12 meses al 8.5% mensual · YADEA-V1','Pago inicial de placas y seguro '+mx(r.inicial)+' · Enganche separado '+mx(r.enganche));
 card(mx(r.mensualidad)+' al mes','11 mensualidades y un último pago de '+mx(r.ultimo));
 card('Capital '+mx(r.capital),'Interés '+mx(r.interes)+' · Total del crédito '+mx(r.total));
 const box=card('Liquidación al inicio de cada mes','Disponible desde el cuarto mes. Importes en pesos.');
 const table=el('<table style="width:100%;font-size:12px;text-align:right"><thead><tr><th>Mes</th><th>Pago</th><th>Liquidar</th><th>Condonado</th></tr></thead><tbody></tbody></table>');
 for(const x of r.tabla){
   const tr=table.tBodies[0].insertRow();
   for(const v of [x.mes,mx(x.pago),x.liquidacion===null?'—':mx(x.liquidacion),x.condonado===null?'—':mx(x.condonado)])tr.insertCell().textContent=v;
 }
 box.style.overflowX='auto';box.append(table);
 }catch(e){card('Revisa los datos',e.message)}
 for(const r of await all('motos'))card(r.modelo+' · '+money(r.total),'Cotización de prueba guardada · '+r.fecha)};
 form.oninput=pintar;submit('Guardar simulación',async()=>{await db.from('motos').insert({...calcular(),modelo:modelo.value,fecha:hoy});await pintar()});await pintar();return;
 }
 const ruta=k==='rutas',junta=k==='consejo',tabla=ruta?'visitas':k;
 const nombre=campo(junta?'Compromiso':'Cliente',junta?'text':'select'),fecha=campo(junta?'Fecha límite':ruta?'Fecha de visita':'Fecha prometida','date',hoy);
 const encargado=campo('Responsable','text',perfil.ejecutivo||perfil.nombre);
 const pintar=async()=>{result.replaceChildren();const rows=(await all(tabla)).filter(x=>(!ruta||x.tipo==='COBRANZA')&&(perfil.rol!=='EJECUTIVO'||clientes.some(c=>c.nombre===x.cliente)));
 if(ruta){
 const lunes=new Date(fecha.value+'T12:00:00Z');
 if(!Number.isFinite(+lunes))return;
 lunes.setUTCDate(lunes.getUTCDate()-(lunes.getUTCDay()+6)%7);
 const inicio=lunes.toISOString().slice(0,10);lunes.setUTCDate(lunes.getUTCDate()+6);const fin=lunes.toISOString().slice(0,10);
 const semana=rows.filter(r=>r.fecha>=inicio&&r.fecha<=fin);
 card('Semana del '+inicio+' al '+fin,semana.length+' visitas programadas · Meta de 55 · '+semana.filter(r=>r.estatus==='REALIZADA').length+' realizadas');
 }
 if(!rows.length)card('Sin registros','Los registros de prueba se conservan hasta recargar.');
 for(const r of rows.sort((a,b)=>a.fecha.localeCompare(b.fecha))){
 const b=card(r.cliente+' · '+r.estatus,[r.fecha,r.encargado||r.asigna].join(' · '));
 if(!ruta&&r.estatus==='PENDIENTE'){
 const btn=el('<button class="p-sec">Marcar cumplido</button>');b.append(btn);btn.onclick=async()=>{await db.from(tabla).update({estatus:'CUMPLIDO'}).eq('id',r.id);await pintar()};
 }}
 };
 if(ruta)fecha.onchange=pintar;
 if(ruta&&perfil.rol!=='GERENTE'){nombre.parentNode.remove();encargado.parentNode.remove();form.onsubmit=e=>e.preventDefault()}
 else submit(junta?'Guardar compromiso':ruta?'Programar visita':'Guardar promesa',async()=>{
 await db.from(tabla).insert({cliente:nombre.value,encargado:encargado.value,fecha:fecha.value,estatus:'PENDIENTE',tipo:ruta?'COBRANZA':k,asigna:perfil.nombre});await pintar()});
 await pintar();
}
