import {verTurno,verPerfil} from './views/turno.view.js'
import {sincronizar} from './services/reglas25.js';
import {gestion} from './services/gestion.service.js?v=17';
import {verGestion} from './views/gestion.view.js?v=17';
import {montarFinanzas} from './views/finanzas-corte.view.js?v=17';
import {legal} from './views/legal.view.js';
import {areas,etiquetas,opciones,camposFicha} from './services/areas.service.js?v=19';
import {fechaCorte} from './services/tablero.service.js?v=12';
import {panelPrueba} from './views/panel.view.js?v=17';
import {traducirCalendario} from './services/tablero.service.js?v=12';
import {montar} from './views/ensayo.view.js?v=17';
import {normal} from './services/ensayo.service.js';
import {mesCorte} from './services/mes.service.js';
import {recuperacion} from './services/recuperacion.js?v=9';
import {tablero} from './views/tablero.view.js?v=18';
import {formato,pesos,diferencia,leerBloque} from './services/corte.service.js';
import {planAbono} from './services/juridico.service.js';
const host='https://proyecto-piloto.supabase.co', apikey='PUBLICABLE_PILOTO';
const $=s=>document.querySelector(s),entrada=$('#entrada'),hoja=$('#hoja'),panel=$('#panel');
const nodo=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e};
let token='',reloj,info,datos=[],pagina=0,carga=0;
async function post(path,body,bearer=''){
 const headers={'Content-Type':'application/json',apikey};
 if(bearer)headers.Authorization='Bearer '+bearer;
 const res=await fetch(host+path,{method:'POST',headers,body:JSON.stringify(body),credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(45000)});
 if(!res.ok)throw Error('Acceso no disponible');
 return res.status===204?null:res.json();
}
let casos=null,seleccionar=null,vista=null,base={},nombres=new Map();
$('#cerrar').onclick=()=>$('#detalle').close();
let origen='Inicio',cobro=false,filtroFila=()=>null;
function mostrar(id){
 for(const k of ['turno','inicio','modulos','consulta','pagos','autorizaciones','finanzas','gestion'])$('#'+k).hidden=k!==id;
 $('#volver').onclick=()=>seccion(origen);$('#volver').hidden=!id||['inicio','modulos'].includes(id);
 $('#volver').textContent='‹ Volver a '+origen;
 if(['pagos','autorizaciones'].includes(id))$('#'+id).open=true;
 window.scrollTo(0,0);
}
let financiero=null,desgloseListo=null;
const destinosFin={'fin-col':'Colocación',finanzas:'Resultados','fin-bancos':'Bancos','fin-cruce':'Cruce de gastos','fin-acreedores':'Acreedores','fin-ensayo':'Ensayar movimiento'};
let destinoFin='Resultados';
async function abrirFinanzas(destino){
 destinoFin=destino;
 const root=$('#finanzas'),actual=base,version=info,clave=token;
 mostrar('finanzas');carga++;$('#estado').textContent='';
 const vigente=()=>clave===token&&actual===base;
 if(financiero){const seleccionarFin=await financiero;if(seleccionarFin&&vigente())seleccionarFin(destinoFin);return}
 const estado=nodo('p','Verificando movimientos y saldos…');root.replaceChildren(estado);
 financiero=(async()=>{
  const partes=['LIBRO_BANCOS','MOVIMIENTOS','ACREEDORES'];
  async function cargarParte(k){
   if(actual[k])return;
   const filas=await leerBloque(version,k,(b,i)=>{
    if(!vigente())throw Error();
    if(k==='LIBRO_BANCOS')estado.textContent='Leyendo libro bancario · '+Math.min(i,version.conteos[k])+' de '+version.conteos[k];
    return consultar(b,i);
   });
   if(vigente())actual[k]=filas;
  }
  await Promise.all([...partes.map(cargarParte),Promise.resolve(desgloseListo).then(()=>cargarParte('DESGLOCE'))]);
  if(vigente())return montarFinanzas(root,actual,version,nombres,destinoFin);
 })().catch(()=>{
  if(!vigente())return;
  financiero=null;const b=nodo('button','Volver a intentar');b.onclick=()=>abrirFinanzas(destinoFin);
  root.replaceChildren(nodo('p','No se pudo verificar la carga completa de Finanzas. Se ocultaron los totales.'),b);
 });
}
let grupo=null;
let perfilActual=null
function rpcTurno(corte,fila,decision,clave){
 return post('/rest/v1/rpc/mc_turno_piloto',{p_corte:corte,p_fila:fila,p_decision:decision},clave)
}
function mostrarTurno(){
 const clave=token,p=perfilActual
 carga++;mostrar('turno')
 $('#volver').hidden=true;$('#areas').hidden=true
 const rpc=(fila,d)=>{
  if(!clave||token!==clave)throw Error()
  return rpcTurno(p.corte,fila,d,clave)
 }
 verTurno($('#turno'),p,rpc,()=>{
  if(token!==clave||p.perfil!=='direccion')return
  $('#areas').hidden=false;seccion(origen)
 })
}
function ruta(dest,rol='Hugo'){
 if(dest==='turno'){mostrarTurno();return}
 if(dest==='perfil'){carga++;mostrar('turno');verPerfil($('#turno'),perfilActual,mostrarTurno);return}
 if(String(dest).startsWith('g-')){
  carga++;$('#estado').textContent='';mostrar('gestion');
  verGestion($('#gestion'),grupo,base,nombres,dest,ruta);return
 }
 if(dest==='autorizaciones')panelPrueba($('#autorizaciones'),grupo.panel,rol,()=>{seccion('Gestión');ruta('g-tuberia')});

 if(Object.hasOwn(destinosFin,dest)){abrirFinanzas(destinosFin[dest]);return}
 if(typeof dest==='number'){$('#cifras').children[dest].click();return}
 if(['pagos','autorizaciones'].includes(dest)){carga++;$('#estado').textContent='';mostrar(dest);return}
 if(dest==='tablas'){abrir('CARTERA');$('#tecnico').open=true;return}
 abrir(dest);
}
function seccion(k){
 carga++;origen=k;$('#estado').textContent='';vista?.marcar(null);
 for(const b of $('#areas').children)b.setAttribute('aria-pressed',String(b.textContent===k));
 mostrar(k==='Inicio'?'inicio':'modulos');
 $('#area').textContent=k;$('#opciones').replaceChildren();
 for(const [nombre,dest] of areas[k]){
  const b=nodo('button',nombre);b.append(nodo('span','›'));b.onclick=()=>ruta(dest);$('#opciones').append(b);
 }
}
function navegar(){
 $('#areas').replaceChildren();
 for(const k of Object.keys(areas)){const b=nodo('button',k);b.onclick=()=>seccion(k);$('#areas').append(b)}
 $('#areas').hidden=false;seccion('Inicio');
}
$('#volver').onclick=()=>seccion(origen);
$('#clientes').onclick=()=>ruta(0);$('#aplicar').onclick=()=>ruta('pagos');
for(const [id,area,dest] of [['historico','Gestión','g-hist'],['rutas','Cobranza','g-ruta'],['cotizar','Gestión','g-cot'],['colocacion','Finanzas','fin-col']]){
 $('#'+id).onclick=()=>{if(grupo){seccion(area);ruta(dest)}}
}
function salir(){
 perfilActual=null;$('#turno').replaceChildren();
 $('#guardado').textContent='';grupo=null;$('#gestion').replaceChildren();
 financiero=null;desgloseListo=null;$('#finanzas').replaceChildren();
 mostrar(null);$('#areas').hidden=true;$('#lista').replaceChildren();$('#filtro').replaceChildren();$('#opciones').replaceChildren();filtroFila=()=>null;

 $('#detalle').close();$('#ficha').replaceChildren();$('#titulo').textContent='';
 casos=null;seleccionar=null;$('#gruposLegal').replaceChildren();vista=null;base={};$('#autorizaciones').replaceChildren();$('#autorizaciones').open=false;nombres.clear();$('#pagos').replaceChildren();$('#pagos').open=false;$('#mensual').textContent='';
 const old=token;token='';carga++;clearTimeout(reloj);datos=[];info=null;entrada.reset();
 for(const s of ['#cifras','table','#resultado','#caso','#cuenta','#fecha','#hoja','#estado','#aviso'])$(s).replaceChildren();
 $('#buscar').value='';$('#monto').value='';$('#monto').oninput=null;
 $('#cambiar').hidden=$('#ensayo').hidden=panel.hidden=$('#salir').hidden=true;entrada.hidden=false;
 if(old)post('/auth/v1/logout?scope=local',{},old).catch(()=>{});
}
$('#salir').onclick=salir;
window.addEventListener('pagehide',salir);
function consultar(p_bloque,p_desde=0){
 return post('/rest/v1/rpc/mc_corte_lectura',{p_bloque,p_desde},token);
}
const recuperar=apikey==='PUBLICABLE'+'_PILOTO'?{ocupado:()=>true}:recuperacion(host,apikey);
if(apikey==='PUBLICABLE'+'_PILOTO'){document.querySelector('#recuperar').disabled=true;document.querySelector('#estado').textContent='Acceso habilitado únicamente en el sitio privado.'}
$('#cambiar').onclick=()=>{
 if(!token||recuperar.ocupado())return;
 const sesion=token;
 token='';salir();recuperar.cambiar(sesion);
};
entrada.onsubmit=async e=>{
 if(recuperar.ocupado()){e.preventDefault();return}
 e.preventDefault();
 const [email,pass,btn]=entrada.elements;
 btn.disabled=true;$('#estado').textContent='Consultando el piloto…';
 try{
 const pending=post('/auth/v1/token?grant_type=password',{email:email.value.trim(),password:pass.value});pass.value='';
 const auth=await pending;token=auth.access_token;
 if(!token)throw Error();
 const vigente=token
 const perfil=await rpcTurno(null,null,null,vigente)
 if(token!==vigente)return
 if(!['direccion','operaciones'].includes(perfil?.perfil)||!Array.isArray(perfil.facultades))throw Error()
 perfilActual=perfil
 if(perfil.perfil==='operaciones'){
  reloj=setTimeout(salir,Math.min(900000,(auth.expires_in||900)*1000))
  recuperar.limpiar();entrada.hidden=true;panel.hidden=$('#salir').hidden=false
  $('#estado').textContent='';$('#fecha').textContent='Corte '+perfil.corte
  mostrarTurno();return
 }
 info=await consultar('RESUMEN');
 if(info.corte!==perfil.corte)throw Error();
 if(!token)return;
 reloj=setTimeout(salir,Math.min(900000,(auth.expires_in||900)*1000));
 recuperar.limpiar();entrada.hidden=true;$('#cambiar').hidden=panel.hidden=$('#salir').hidden=false;
 $('#fecha').textContent='Copia del '+new Date(info.fecha).toLocaleString('es-MX',{timeZone:'America/Mexico_City'});
 for(const k of Object.keys(info.conteos).sort())hoja.add(new Option((etiquetas[k]||k.replaceAll('_',' '))+' · '+info.conteos[k],k));
 hoja.disabled=true;$('#estado').textContent='Comprobando saldos y calendarios…';
 const seq=++carga;
 const bloques=['CARTERA','BANCOS','CARTERA_JURIDICO','PAGOS_PENDIENTES','CALENDARIOS'];
 const tmp={},snapshot=info,sesion=token;
 const directorio=post('/rest/v1/rpc/mc_directorio_corte',{},token).catch(()=>null);
 async function cargarParte(){
 while(bloques.length&&seq===carga){
 const k=bloques.shift();tmp[k]=await leerBloque(info,k,(b,i)=>{if(seq!==carga)throw Error();return consultar(b,i)});
 }}
 try{
 await Promise.all([cargarParte(),cargarParte(),cargarParte()]);
 if(seq!==carga)return;
 const dir=await directorio;
 if(seq!==carga)return;
 nombres=new Map(dir?.corte===snapshot.corte?dir.lista:[]);
 tmp.CALENDARIOS=traducirCalendario(tmp.CALENDARIOS,snapshot);
 const clave=token,corte=info.corte
 const remoto=(p_revision,p_datos)=>post('/rest/v1/rpc/mc_ensayo_gestion',{p_corte:corte,p_revision,p_datos},clave)
 const [guardado,historia]=await Promise.all([remoto(null,null).catch(()=>null),post('/rest/v1/rpc/mc_gestion_lectura',{},clave).catch(()=>null)])
 tmp.historia=historia
 if(seq!==carga||token!==clave)return
 const aviso=t=>{if(token===clave)$('#guardado').textContent=t}
 if(guardado){
  grupo=gestion(guardado.datos,sincronizar(guardado.rev,remoto,aviso))
  aviso('Gestión y rutas · Ensayo privado en Supabase · v'+guardado.rev)
 }else{
  grupo=gestion()
  aviso('Sin conexión al guardado de Gestión. Solo ensayo temporal hasta volver a entrar.')
 }
 base=tmp;vista=tablero(base,info,ver,abrir,nombres);montar($('#pagos'),base,nombres,fn=>seleccionar=fn);
 casos=legal(base,info,nombres,f=>{ruta('pagos');seleccionar(f.fila,f.datos.CLIENTE,true)},ver);
 casos.barra($('#gruposLegal'));navegar();
 if(!nombres.size)$('#estado').textContent='Directorio no disponible. Se muestran códigos.';
 const vistaActual=vista;
 $('#mensual').textContent='Calculando indicadores del mes…';
 desgloseListo=leerBloque(snapshot,'DESGLOCE',(b,i)=>{if(sesion!==token)throw Error();return consultar(b,i)}).then(rows=>{
 if(vista!==vistaActual)return;
 tmp.DESGLOCE=rows;casos.refrescar();vista.agregar(mesCorte(tmp,snapshot.fecha));$('#mensual').textContent='Indicadores del mes calendario hasta la fecha del corte.';
 }).catch(()=>{if(vista===vistaActual)$('#mensual').textContent='Indicadores mensuales pendientes de verificar.'});
 }catch{if(seq!==carga)return;$('#cifras').replaceChildren();hoja.value='CARTERA';await cargar();$('#tecnico').open=true;$('#volver').hidden=true;$('#estado').textContent='Resumen incompleto. Consulta cada sección por separado.'}
 finally{hoja.disabled=false}
 }catch{salir();$('#estado').textContent='No se pudo acceder. Revisa la cuenta autorizada y la conexión al piloto.'}
 finally{btn.disabled=false}
};
function ensayo(f){
 const d=f.datos,box=$('#ensayo'),input=$('#monto');
 box.hidden=false;$('#caso').textContent=(nombres.get(d.CLIENTE)||d.CLIENTE)+' · Saldo MC '+pesos(d.SALDO_MC)+' · Demanda '+(d.SALDO_DEMANDA==null?'sin captura':pesos(d.SALDO_DEMANDA));
 input.value='';$('#resultado').textContent='Solo simulación. No se envía a conciliación.';
 input.oninput=()=>{
 try{const r=planAbono({saldo_mc:d.SALDO_MC},input.value);$('#resultado').textContent='Saldo al conciliar '+pesos(r.nuevoSaldo)+' · Recuperación '+pesos(r.monto)+' · Demanda sin cambios.'}
 catch{$('#resultado').textContent='Captura un importe entre $1 y el saldo MC.'}};
 box.scrollIntoView({block:'center'});input.focus();
}
function preparar(k,rows,esCobro=false){
 $('#gruposLegal').hidden=true;
 cobro=esCobro;
 const f=opciones(rows,k,fechaCorte(info.fecha),cobro);filtroFila=f.valor;
 $('#etFiltro').hidden=!f.items.length;$('#tipoFiltro').textContent=cobro?'Días desde el vencimiento':k==='CARTERA'?'Frecuencia':'Estado';
 $('#filtro').replaceChildren(new Option('Todos',''),...f.items.map(x=>new Option(x,x)));
 $('#tecnico').open=!camposFicha(k,'');
}
function ver(k,rows,nombre){
 mostrar('consulta');preparar(k,rows,k==='CALENDARIOS');
 carga++;hoja.value=k;datos=rows;pagina=0;$('#buscar').value='';$('#estado').textContent='';$('#ensayo').hidden=true;
 $('#titulo').textContent=nombre;
 if(nombre==='Jurídico'&&casos){$('#gruposLegal').hidden=false;casos.barra($('#gruposLegal'))}
 if(nombre==='Abonos jurídicos por revisar'){$('#volver').textContent='‹ Volver a Jurídico';$('#volver').onclick=()=>ruta(4)}
 $('#aviso').textContent=({
 CARTERA:'Abre la ficha para contrastar el saldo, el capital y los intereses con el calendario.',
 CALENDARIOS:'Cuotas con estatus pendiente y fecha anterior al corte. Esta lista no descuenta días de gracia ni determina multas.',
 BANCOS:'Selecciona Movimientos para consultar el libro de cada cuenta.',
 PAGOS_PENDIENTES:'Solo pagos pendientes. La aprobación está deshabilitada.',
 CARTERA_JURIDICO:'Los casos terminados con saldo requieren revisión.'
 })[k]||'Detalle del indicador seleccionado.';
 if(nombre==='Abonos jurídicos por revisar')$('#aviso').textContent='Pagos del desglose que no se pudieron vincular al historial. No se modificó el saldo ni se reasignaron movimientos.';
 pintar();$('#visor').scrollTop=0;
}
function abrir(k,filtro){
 hoja.value=k;cargar(filtro);
}
function pintar(){
 const q=$('#buscar').value.trim().toUpperCase();
 const filtradas=datos.filter(f=>!$('#filtro').value||filtroFila(f.datos)===$('#filtro').value).filter(f=>!q||normal(nombres.get(f.datos.NOMBRE||f.datos.CLIENTE||f.datos.CLIENTE_ACTUAL)).includes(normal(q))||String(f.fila)===q||(/^[CB]\d{6,}$/.test(q)?[f.datos.CLIENTE,f.datos.CUENTA,f.datos.NOMBRE,f.datos.CLIENTE_ACTUAL].includes(q):Object.entries(f.datos).some(([k,v])=>formato(k,v).toUpperCase().includes(q))));
 const ini=pagina*40,lista=filtradas.slice(ini,ini+40),t=$('table'),jur=hoja.value==='CARTERA_JURIDICO',car=hoja.value==='CARTERA';
 const keys=[...new Set(datos.flatMap(f=>Object.keys(f.datos)))];
 const top=car?['NOMBRE','FRECUENCIA','SALDO','SALDO CAPITAL','SALDO INTERES']:jur?['CLIENTE','SALDO_MC','SALDO_DEMANDA','ORIGEN']:[];
 const accion=vista&&['CARTERA','CALENDARIOS','BANCOS'].includes(hoja.value);
 const cols=[...top,...keys.filter(k=>!top.includes(k))];
 t.replaceChildren();const head=t.createTHead().insertRow();
 for(const k of ['Fila',...accion?['Consulta']:[],...jur?['Ensayo']:car?['Diferencia']:[],...cols])head.append(nodo('th',k.replaceAll('_',' ')));
 const body=t.createTBody(),tarjetas=$('#lista'),kActual=hoja.value;
 tarjetas.replaceChildren();
 const campos=camposFicha(kActual,$('#titulo').textContent);
 for(const f of lista){
  if(campos){
   const [key,importe,tipo,leyenda]=campos,d=f.datos,id=d[key],etiqueta=nombres.get(id)||id||'Registro '+f.fila;
   const item=nodo('div','');item.className='registro';
   const desc=nodo('div','');desc.append(nodo('b',etiqueta));
   const meta=[d[tipo],(d.FECHA||d.FECHA_PROMESA||d.SURTIMIENTO)&&formato('FECHA',d.FECHA||d.FECHA_PROMESA||d.SURTIMIENTO),kActual==='CALENDARIOS'?'Cuota '+d.N_PAGO:'',cobro?(fechaCorte(info.fecha)-Math.floor(d.FECHA))+' días':'',cobro?'Pendiente sin multa':leyenda].filter(Boolean);
   if(jur&&d.PROX_DILIGENCIA)meta.push('Diligencia '+formato('FECHA',d.PROX_DILIGENCIA));
   if(f.motivo)meta.push(f.motivo,'Fila '+f.fila);
   desc.append(nodo('span',meta.join(' · ')));item.append(desc);
   const monto=cobro?d.MONTO_PUNTUAL-(d.PAGADO||0):leyenda==='Capital vigente'&&d.FRECUENCIA==='AMERICANO'?(d['SALDO CAPITAL']??d.CAPITAL):d[importe];
   if(importe)item.append(nodo('b',Number.isFinite(monto)?pesos(monto):'—'));
   if((car||jur)&&vista&&d[importe]>0&&id&&d.ESTATUS!=='TERMINADO'&&['Clientes activos','Clientes','Jurídico'].includes($('#titulo').textContent)){
    const pagar=nodo('button',jur?'Abonar':'Pagar');pagar.onclick=()=>{
     ruta('pagos');seleccionar(f.fila,id,jur);
    };item.append(pagar)
   }
   if(accion){const btn=nodo('button',kActual==='BANCOS'?'Movimientos':'Ficha');btn.onclick=()=>vista.ficha(f,kActual);item.append(btn)}
   if(jur&&casos){const btn=nodo('button','Ver caso');btn.onclick=()=>casos.ficha(f);item.append(btn)}
   tarjetas.append(item);
  }
  const tr=body.insertRow();tr.insertCell().textContent=f.fila;
  if(accion){const k=hoja.value,b=nodo('button',k==='BANCOS'?'Movimientos':'Ficha');b.onclick=()=>vista.ficha(f,k);tr.insertCell().append(b)}
  if(car)tr.insertCell().textContent=diferencia(f.datos);
  if(jur){const td=tr.insertCell();if(f.datos.SALDO_MC>0&&f.datos.ESTATUS!=='TERMINADO'){const b=nodo('button','Probar abono');b.onclick=()=>ensayo(f);td.append(b)}}
  for(const k of cols){
   const v=f.datos[k],nombre=['CLIENTE','NOMBRE','CLIENTE_ACTUAL'].includes(k)&&nombres.get(v);
   tr.insertCell().textContent=nombre?nombre+' · '+v:formato(k,v);
  }
 }
 $('#cuenta').textContent=lista.length?(ini+1)+'–'+(ini+lista.length)+' de '+filtradas.length+' registros · MXN':'Sin registros';
 $('#prev').disabled=!pagina;$('#next').disabled=ini+40>=filtradas.length;
}
async function cargar(filtro=''){
 mostrar('consulta');preparar(hoja.value,[]);vista?.marcar(null);$('#titulo').textContent=etiquetas[hoja.value]||hoja.value.replaceAll('_',' ');
 const id=++carga,k=hoja.value;
 datos=[];pagina=0;$('#buscar').value='';$('#ensayo').hidden=true;pintar();
 $('#aviso').textContent=({
 CARTERA:'Diferencia = saldo menos capital e interés pendientes. Revisa los americanos antes de ajustar cifras.',
 CARTERA_JURIDICO:'El ensayo calcula el saldo después de conciliar. La copia permanece intacta.',
 CONVENIOS_JURIDICO:'En revisión. La posición de los campos difiere de los encabezados. No usar para validar convenios.',
 BANCOS:'Saldos registrados. Revisa el detalle por separado en Libro Bancos.',
 PAGOS_PENDIENTES:'Historial completo. Filtra por PENDIENTE para ver lo que falta conciliar.'
 })[k]||'Corte para revisión. Se omiten notas y campos no validados. Los códigos T representan categorías pendientes de homologar.';
 $('#estado').textContent='Leyendo '+k.replaceAll('_',' ')+'…';
 try{const rows=base[k]||await leerBloque(info,k,(b,i)=>{if(id!==carga)throw Error();return consultar(b,i)});if(carga!==id)return;datos=rows;preparar(k,rows);if(origen==='Admin'||!vista)$('#tecnico').open=true;$('#buscar').value=filtro||'';$('#visor').scrollTop=0;$('#estado').textContent='';pintar()}
 catch{if(carga===id)$('#estado').textContent='No fue posible verificar el bloque completo. Cambia de sección para volver a intentar.'}
}
hoja.onchange=()=>cargar();$('#buscar').oninput=()=>{pagina=0;pintar()};
$('#prev').onclick=()=>{pagina--;pintar();$('#visor').scrollTop=0};
$('#next').onclick=()=>{pagina++;pintar();$('#visor').scrollTop=0};
$('#filtro').onchange=$('#buscar').oninput;
$('#todas').onclick=()=>cargar();
