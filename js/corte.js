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
function salir(){
 const old=token;token='';carga++;clearTimeout(reloj);datos=[];info=null;entrada.reset();
 for(const s of ['#cifras','table','#resultado','#caso','#cuenta','#fecha','#hoja','#estado','#aviso'])$(s).replaceChildren();
 $('#buscar').value='';$('#monto').value='';$('#monto').oninput=null;
 $('#ensayo').hidden=panel.hidden=$('#salir').hidden=true;entrada.hidden=false;
 if(old)post('/auth/v1/logout?scope=local',{},old).catch(()=>{});
}
$('#salir').onclick=salir;
window.addEventListener('pagehide',salir);
function consultar(p_bloque,p_desde=0){
 return post('/rest/v1/rpc/mc_corte_lectura',{p_bloque,p_desde},token);
}
entrada.onsubmit=async e=>{
 e.preventDefault();if(apikey==='PUBLICABLE'+'_PILOTO'){ $('#estado').textContent='La consulta está habilitada únicamente en el despliegue privado.';return;}
 const [email,pass,btn]=entrada.elements;
 btn.disabled=true;$('#estado').textContent='Consultando el piloto…';
 try{
 const pending=post('/auth/v1/token?grant_type=password',{email:email.value.trim(),password:pass.value});pass.value='';
 const auth=await pending;token=auth.access_token;
 if(!token)throw Error();
 info=await consultar('RESUMEN');
 if(!token)return;
 reloj=setTimeout(salir,Math.min(900000,(auth.expires_in||900)*1000));
 entrada.hidden=true;panel.hidden=$('#salir').hidden=false;
 $('#fecha').textContent='SOLO LECTURA · Versión de Sheets del '+new Date(info.fecha).toLocaleString('es-MX',{timeZone:'America/Mexico_City'})+' · Guadalajara';
 for(const [titulo,v] of [['Con saldo positivo',info.activos],['Saldo de cartera',pesos(info.saldo)],['Saldo MC jurídico',pesos(info.legal)],['Pagos pendientes',info.pendientes]]){
  const card=nodo('div',titulo);card.append(nodo('strong',v));$('#cifras').append(card);
 }
 for(const k of Object.keys(info.conteos).sort())hoja.add(new Option(k.replaceAll('_',' ')+' · '+info.conteos[k],k));
 hoja.value='CARTERA';await cargar();
 }catch{salir();$('#estado').textContent='No se pudo acceder. Revisa la cuenta autorizada y la conexión al piloto.'}
 finally{btn.disabled=false}
};
function ensayo(f){
 const d=f.datos,box=$('#ensayo'),input=$('#monto');
 box.hidden=false;$('#caso').textContent=d.CLIENTE+' · Saldo MC '+pesos(d.SALDO_MC)+' · Demanda '+(d.SALDO_DEMANDA==null?'sin captura':pesos(d.SALDO_DEMANDA));
 input.value='';$('#resultado').textContent='Solo simulación. No se envía a conciliación.';
 input.oninput=()=>{
 try{const r=planAbono({saldo_mc:d.SALDO_MC},input.value);$('#resultado').textContent='Saldo al conciliar '+pesos(r.nuevoSaldo)+' · Recuperación '+pesos(r.monto)+' · Demanda sin cambios.'}
 catch{$('#resultado').textContent='Captura un importe entre $1 y el saldo MC.'}};
 box.scrollIntoView({block:'center'});input.focus();
}
function pintar(){
 const q=$('#buscar').value.trim().toUpperCase();
 const filtradas=datos.filter(f=>!q||String(f.fila)===q||Object.entries(f.datos).some(([k,v])=>formato(k,v).toUpperCase().includes(q)));
 const ini=pagina*40,lista=filtradas.slice(ini,ini+40),t=$('table'),jur=hoja.value==='CARTERA_JURIDICO',car=hoja.value==='CARTERA';
 const keys=[...new Set(datos.flatMap(f=>Object.keys(f.datos)))];
 const top=car?['NOMBRE','FRECUENCIA','SALDO','SALDO CAPITAL','SALDO INTERES']:jur?['CLIENTE','SALDO_MC','SALDO_DEMANDA','ORIGEN']:[];
 const cols=[...top,...keys.filter(k=>!top.includes(k))];
 t.replaceChildren();const head=t.createTHead().insertRow();
 for(const k of ['Fila',...jur?['Ensayo']:car?['Diferencia']:[],...cols])head.append(nodo('th',k.replaceAll('_',' ')));
 const body=t.createTBody();
 for(const f of lista){
  const tr=body.insertRow();tr.insertCell().textContent=f.fila;
  if(car)tr.insertCell().textContent=diferencia(f.datos);
  if(jur){const td=tr.insertCell();if(f.datos.SALDO_MC>0&&f.datos.ESTATUS!=='TERMINADO'){const b=nodo('button','Probar abono');b.onclick=()=>ensayo(f);td.append(b)}}
  for(const k of cols)tr.insertCell().textContent=formato(k,f.datos[k]);
 }
 $('#cuenta').textContent=lista.length?(ini+1)+'–'+(ini+lista.length)+' de '+filtradas.length+' registros · MXN · Fila original de Sheets':'Sin registros';
 $('#prev').disabled=!pagina;$('#next').disabled=ini+40>=filtradas.length;
}
async function cargar(){
 const id=++carga,k=hoja.value;
 datos=[];pagina=0;$('#buscar').value='';$('#ensayo').hidden=true;pintar();
 $('#aviso').textContent=({
 CARTERA:'Diferencia = saldo menos capital e interés pendientes. Revisa los americanos antes de ajustar cifras.',
 CARTERA_JURIDICO:'El ensayo calcula el saldo después de conciliar. La copia permanece intacta.',
 CONVENIOS_JURIDICO:'En revisión. La posición de los campos difiere de los encabezados. No usar para validar convenios.',
 BANCOS:'Saldos registrados. Revisa el detalle por separado en Libro Bancos.',
 PAGOS_PENDIENTES:'Historial completo. Filtra por PENDIENTE para ver lo que falta conciliar.'
 })[k]||'Corte para revisión. Se omiten notas, datos personales y campos no validados. Los códigos T representan categorías pendientes de homologar.';
 $('#estado').textContent='Leyendo '+k.replaceAll('_',' ')+'…';
 try{const rows=await leerBloque(info,k,consultar);if(carga!==id)return;datos=rows;$('#estado').textContent='';pintar()}
 catch{if(carga===id)$('#estado').textContent='No fue posible verificar el bloque completo. Cambia de sección para volver a intentar.'}
}
hoja.onchange=cargar;$('#buscar').oninput=()=>{pagina=0;pintar()};
$('#prev').onclick=()=>{pagina--;pintar();$('#visor').scrollTop=0};
$('#next').onclick=()=>{pagina++;pintar();$('#visor').scrollTop=0};
