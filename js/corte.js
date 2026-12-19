import {panelPrueba} from './views/panel.view.js?v=12';
import {traducirCalendario} from './services/tablero.service.js?v=12';
import {montar} from './views/ensayo.view.js?v=12';
import {normal} from './services/ensayo.service.js';
import {mesCorte} from './services/mes.service.js';
import {recuperacion} from './services/recuperacion.js?v=9';
import {tablero} from './views/tablero.view.js?v=12';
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
let vista=null,base={},nombres=new Map();
$('#cerrar').onclick=()=>$('#detalle').close();
function salir(){
 $('#detalle').close();$('#ficha').replaceChildren();$('#titulo').textContent='';
 vista=null;base={};$('#autorizaciones').replaceChildren();$('#autorizaciones').open=false;nombres.clear();$('#pagos').replaceChildren();$('#pagos').open=false;$('#mensual').textContent='';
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
 info=await consultar('RESUMEN');
 if(!token)return;
 reloj=setTimeout(salir,Math.min(900000,(auth.expires_in||900)*1000));
 recuperar.limpiar();entrada.hidden=true;$('#cambiar').hidden=panel.hidden=$('#salir').hidden=false;
 $('#fecha').textContent='SOLO LECTURA · Versión de Sheets del '+new Date(info.fecha).toLocaleString('es-MX',{timeZone:'America/Mexico_City'})+' · Guadalajara';
 for(const k of Object.keys(info.conteos).sort())hoja.add(new Option(k.replaceAll('_',' ')+' · '+info.conteos[k],k));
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
 panelPrueba($('#autorizaciones'));base=tmp;vista=tablero(base,info,ver,abrir,nombres);montar($('#pagos'),base,nombres);$('#cifras button').click();
 if(!nombres.size)$('#estado').textContent='Directorio no disponible. Se muestran códigos.';
 const vistaActual=vista;
 $('#mensual').textContent='Calculando indicadores del mes…';
 leerBloque(snapshot,'DESGLOCE',(b,i)=>{if(sesion!==token)throw Error();return consultar(b,i)}).then(rows=>{
 if(vista!==vistaActual)return;
 tmp.DESGLOCE=rows;vista.agregar(mesCorte(tmp,snapshot.fecha));$('#mensual').textContent='Indicadores del mes calendario hasta la fecha del corte.';
 }).catch(()=>{if(vista===vistaActual)$('#mensual').textContent='Indicadores mensuales pendientes de verificar.'});
 }catch{if(seq!==carga)return;$('#cifras').replaceChildren();hoja.value='CARTERA';await cargar();$('#estado').textContent='Resumen incompleto. Consulta cada sección por separado.'}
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
function ver(k,rows,nombre){
 carga++;hoja.value=k;datos=rows;pagina=0;$('#buscar').value='';$('#estado').textContent='';$('#ensayo').hidden=true;
 $('#titulo').textContent=nombre;
 $('#aviso').textContent=({
 CARTERA:'Abre la ficha para contrastar el saldo, el capital y los intereses con el calendario.',
 CALENDARIOS:'Cuotas con estatus pendiente y fecha anterior al corte. Esta lista no descuenta días de gracia ni determina multas.',
 BANCOS:'Selecciona Movimientos para consultar el libro de cada cuenta.',
 PAGOS_PENDIENTES:'Solo pagos pendientes. La aprobación está deshabilitada.',
 CARTERA_JURIDICO:'Los casos terminados con saldo requieren revisión.'
 })[k]||'Detalle del indicador seleccionado.';pintar();$('#visor').scrollTop=0;
}
function abrir(k,filtro){
 hoja.value=k;cargar(filtro);
}
function pintar(){
 const q=$('#buscar').value.trim().toUpperCase();
 const filtradas=datos.filter(f=>!q||normal(nombres.get(f.datos.NOMBRE||f.datos.CLIENTE)).includes(normal(q))||String(f.fila)===q||(/^[CB]\d{6,}$/.test(q)?[f.datos.CLIENTE,f.datos.CUENTA,f.datos.NOMBRE].includes(q):Object.entries(f.datos).some(([k,v])=>formato(k,v).toUpperCase().includes(q))));
 const ini=pagina*40,lista=filtradas.slice(ini,ini+40),t=$('table'),jur=hoja.value==='CARTERA_JURIDICO',car=hoja.value==='CARTERA';
 const keys=[...new Set(datos.flatMap(f=>Object.keys(f.datos)))];
 const top=car?['NOMBRE','FRECUENCIA','SALDO','SALDO CAPITAL','SALDO INTERES']:jur?['CLIENTE','SALDO_MC','SALDO_DEMANDA','ORIGEN']:[];
 const accion=vista&&['CARTERA','CALENDARIOS','BANCOS'].includes(hoja.value);
 const cols=[...top,...keys.filter(k=>!top.includes(k))];
 t.replaceChildren();const head=t.createTHead().insertRow();
 for(const k of ['Fila',...accion?['Consulta']:[],...jur?['Ensayo']:car?['Diferencia']:[],...cols])head.append(nodo('th',k.replaceAll('_',' ')));
 const body=t.createTBody();
 for(const f of lista){
  const tr=body.insertRow();tr.insertCell().textContent=f.fila;
  if(accion){const k=hoja.value,b=nodo('button',k==='BANCOS'?'Movimientos':'Ficha');b.onclick=()=>vista.ficha(f,k);tr.insertCell().append(b)}
  if(car)tr.insertCell().textContent=diferencia(f.datos);
  if(jur){const td=tr.insertCell();if(f.datos.SALDO_MC>0&&f.datos.ESTATUS!=='TERMINADO'){const b=nodo('button','Probar abono');b.onclick=()=>ensayo(f);td.append(b)}}
  for(const k of cols){
   const v=f.datos[k],nombre=['CLIENTE','NOMBRE','CLIENTE_ACTUAL'].includes(k)&&nombres.get(v);
   tr.insertCell().textContent=nombre?nombre+' · '+v:formato(k,v);
  }
 }
 $('#cuenta').textContent=lista.length?(ini+1)+'–'+(ini+lista.length)+' de '+filtradas.length+' registros · MXN · Fila original de Sheets':'Sin registros';
 $('#prev').disabled=!pagina;$('#next').disabled=ini+40>=filtradas.length;
}
async function cargar(filtro=''){
 vista?.marcar(null);$('#titulo').textContent=hoja.value.replaceAll('_',' ');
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
 try{const rows=base[k]||await leerBloque(info,k,(b,i)=>{if(id!==carga)throw Error();return consultar(b,i)});if(carga!==id)return;datos=rows;$('#buscar').value=filtro||'';$('#visor').scrollTop=0;$('#estado').textContent='';pintar()}
 catch{if(carga===id)$('#estado').textContent='No fue posible verificar el bloque completo. Cambia de sección para volver a intentar.'}
}
hoja.onchange=()=>cargar();$('#buscar').oninput=()=>{pagina=0;pintar()};
$('#prev').onclick=()=>{pagina--;pintar();$('#visor').scrollTop=0};
$('#next').onclick=()=>{pagina++;pintar();$('#visor').scrollTop=0};
$('#todas').onclick=()=>cargar();
