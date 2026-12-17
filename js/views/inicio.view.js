import {capitalCaso,esRecuperacion} from '../services/juridico.service.js';
import {el,money} from '../lib/dom.js';
import {db} from '../lib/supabase.js';
import {fechaLocal} from '../services/pronto.service.js';
import {indicadores,suma} from '../services/inicio.service.js';
import {calcularMes,calcularEjecutivo} from '../repositories/compensaciones.repo.js';
export const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export async function leerDatos(){
 const names=['cartera','calendarios','desglose','movimientos','cartera_juridico','liquidados','capitalizaciones','bancos'];
 const datos=Object.fromEntries(await Promise.all(names.map(async k=>[k,(await db.from(k).select('*')).data])));
 for(const c of datos.cartera_juridico)c.capital_liquidado=datos.liquidados.find(l=>l.tipo==='JURIDICO'&&l.cliente===c.cliente)?.capital;
 return datos;
}
export function tablaIngresos(a,b,vs){
 const filas=[...Object.keys(a.k).map(k=>[k,a.k[k],b.k[k]]),['Ingresos',a.balance.ingresos,b.balance.ingresos],['Capital recuperado',suma(a.pagos,'capital'),suma(b.pagos,'capital')]];
 return '<table class="tabla27"><thead><tr><th>Concepto</th><th>Mes actual</th>'+(vs?'<th>Anterior</th><th>Var.</th>':'')+'</tr></thead><tbody>'+filas.map(([k,x,y])=>'<tr><td>'+k+'</td><td>'+money(x)+'</td>'+(vs?'<td>'+money(y)+'</td><td>'+(y?((x/y-1)*100).toFixed(1)+'%':'—')+'</td>':'')+'</tr>').join('')+'</tbody></table>';
}
const linea=(a,b)=>'<div class="linea27"><span>'+esc(a)+'</span><b>'+esc(b)+'</b></div>';
const filas=(arr,label,monto)=>arr.map(x=>linea(label(x),money(monto(x)))).join('')||'<p class="mt">Sin movimientos en el periodo.</p>';
const avanzar=(k,t)=>'<button class="accion27" data-ir="'+k+'">'+t+' ›</button>';
export async function inicio(root,perfil){
 const rol=perfil.rol;
 if(!['ADMIN','GERENTE','EJECUTIVO'].includes(rol))return;
 const d=await leerDatos(),hoy=fechaLocal(),[a,m,dia]=hoy.split('-').map(Number);
 const {activos,vigente,capital,actual:r,anterior:b,mora}=indicadores(d,hoy);
 const cards=[],bal=r.balance;
 const add=(nombre,valor,nota,detalle,color='')=>cards.push({nombre,valor,nota,detalle,color});
 const team=rol!=='EJECUTIVO'?await calcularMes(a,m):null;
 const comps=()=>{
   const {cobrado,meta,comision}=team.totales;
   return linea('Cobrado',money(cobrado))+linea('Meta',money(meta))+linea('Falta cobrar',money(Math.max(0,meta-cobrado)))+
   team.filas.map(f=>'<h4>'+esc(f.ejecutivo)+' · '+f.pct+'%</h4><progress max="100" value="'+f.pct+'"></progress>'+linea('Cobrado / meta',money(f.cobrado)+' / '+money(f.meta))+linea('Faltante',money(Math.max(0,f.meta-f.cobrado)))+linea('Comisión',money(f.comision))).join('')+
   linea('Comisiones del equipo',money(comision))+avanzar('compen','Ver compensaciones');
 };
 if(rol==='ADMIN'){
 const agrupar=(rs,valor,fmt=money)=>{const map=new Map();for(const c of rs)map.set(c.ejecutivo,(map.get(c.ejecutivo)||0)+valor(c));return [...map].map(([e,v])=>linea(e,fmt(v))+'<progress max="'+Math.max(1,...map.values())+'" value="'+v+'"></progress>').join('')};
 add('Cartera Activa',activos.length,'préstamos activos',linea('Capital pendiente',money(suma(activos,'saldo_capital')))+linea('Interés pendiente',money(suma(activos,'saldo_interes')))+linea('Deuda total',money(suma(activos,'saldo')))+agrupar(activos,()=>1,String)+avanzar('cartera','Ver clientes'));
 const regular=suma(activos,'saldo_capital'),intereses=suma(activos,'saldo_interes'),caja=suma(d.bancos,'saldo_sistema');
 const juridica=d.cartera_juridico.reduce((a,c)=>a+Math.max(0,capitalCaso(c)-suma(d.desglose.filter(p=>p.cliente===c.cliente&&esRecuperacion(p,[c])),'pago')),0);
 add('Capital Inicial Vigente',money(capital),'',linea('Capital cartera regular',money(regular))+linea('Capital cartera jurídica',money(juridica))+linea('Capital total',money(regular+juridica))+linea('Interés pendiente',money(intereses))+linea('Caja y bancos',money(caja))+linea('Total',money(regular+juridica+intereses+caja))+'<h4>Capital inicial vigente por ejecutivo</h4>'+agrupar(activos,vigente));
 add('Colocado del Mes',money(r.colocado),r.colocados.length+' créditos',agrupar(r.colocados,c=>+c.capital)+filas(r.colocados,c=>c.nombre||c.cliente,c=>c.capital)+avanzar('colocacion','Ver colocación'));
 add('Crecimiento Neto',money(r.neto),'colocado + capitalizado − liquidado − jurídico',linea('Colocación',money(r.colocado))+linea('Capitalizaciones',money(r.capitalizado))+linea('Liquidaciones',money(-r.liquidado))+linea('Enviado a jurídico',money(-r.salida))+linea('Crecimiento',money(r.neto)),r.neto>=0?'pos':'neg');
 add('Utilidad Neta',money(bal.ganancia),'resultado del mes · '+bal.margen+'%',linea('Intereses y mínimos',money(bal.interes))+linea('Multas',money(bal.multas))+linea('Comisiones',money(bal.apertura))+linea('Gastos',money(-bal.gastos))+linea('Resultado',money(bal.ganancia))+avanzar('balance','Ver balance'),bal.ganancia<0?'neg':'');
 add('Jurídico del Mes',money(r.recuperado-r.enviado),'recuperado − capital enviado',
 linea('Recuperado',money(r.recuperado))+linea('Capital enviado',money(r.enviado))+
 (r.casos.some(c=>!capitalCaso(c))?'<p>Resultado provisional. Falta capital en uno o más envíos.</p>':'')+
 linea('Bono · '+Math.round(r.incentivo.tasa*100)+'%',money(r.incentivo.bono))+
 (r.incentivo.falta?linea('Falta para el bono',money(r.incentivo.falta)):'')+
 '<details><summary>Envíos ('+r.casos.length+')</summary>'+filas(r.casos,c=>c.cliente,capitalCaso)+'</details>'+
 '<details><summary>Recuperaciones ('+r.legal.length+')</summary>'+filas(r.legal,c=>c.fecha+' · '+c.cliente,c=>c.pago)+'</details>'+
 '<details><summary>Gastos · '+money(suma(r.egresos,'monto'))+'</summary>'+filas(r.egresos,c=>c.concepto,c=>c.monto)+'</details>'+
 avanzar('juridico','Abrir jurídico'),r.recuperado<r.enviado?'neg':'');
 }else if(rol==='GERENTE'){
 const t=team.totales,k=mora.kpis;
 if(t.meta)add('Cobranza del Equipo',(100*t.cobrado/t.meta).toFixed(1)+'%','Cobrado '+money(t.cobrado)+' de '+money(t.meta)+' · Faltan '+money(Math.max(0,t.meta-t.cobrado)),comps());
 for(const [label,v] of [['Total vencido',money(k.totalVencido)],['Clientes vencidos',k.totalClientes],['Crítico 45+',money(k.critico45)],['Ejecutivos',k.nEjecutivos]])add(label,v,'',filas(mora.ejecutivos,x=>x.ejecutivo,x=>x.totalVencido)+avanzar('cobranza','Abrir cobranza'));
 }else{
 const {calc:f}=await calcularEjecutivo(perfil.ejecutivo,a,m);
 add('Compensación del Mes',money(f.comision),'comisión + bonos ganados',linea('Comisión base',money(f.comisionBase))+linea('Apertura',money(f.bonoApertura))+linea('Meta',money(f.meta))+linea('Cobrado',money(f.cobrado))+linea('Faltante',money(Math.max(0,f.meta-f.cobrado)))+avanzar('compen','Mi medidor'));
 }
 const div=el('<section class="inicio27"><div class="cards27"></div><section class="detalle27" hidden></section></section>');
 root.prepend(div);
 const panel=div.querySelector('.detalle27');
 for(const c of cards){
 const btn=el('<button class="kpi27 '+c.color+'" aria-expanded="false"><span>'+c.nombre+'<i>+</i></span><strong>'+c.valor+'</strong><small>'+c.nota+'</small></button>');
 div.firstChild.append(btn);
 btn.onclick=()=>{
 const open=btn.getAttribute('aria-expanded')==='false';
 div.querySelectorAll('.kpi27').forEach(x=>{x.setAttribute('aria-expanded',String(open&&x===btn));x.querySelector('i').textContent=open&&x===btn?'−':'+'});
 panel.hidden=!open;panel.innerHTML=open?'<h4>'+c.nombre+'</h4>'+c.detalle:'';
 };
 }
 if(rol==='ADMIN'){
 const mes=new Date(a,m-1,1).toLocaleDateString('es-MX',{month:'long',year:'numeric'});
 const mt=el('<details id="metricas27" class="met27"><summary>Métricas del mes <span>'+mes+'</span></summary><div class="tabs27"><button>Ingresos</button><button>Compensaciones</button></div><label><input type="checkbox"> vs mes pasado · al día '+dia+'</label><article></article></details>');
 div.append(mt);
 let tab=0;const tabs=mt.querySelectorAll('button'),check=mt.querySelector('input');
 const paint=()=>{tabs.forEach((x,i)=>x.setAttribute('aria-pressed',String(i===tab)));mt.querySelector('label').hidden=!!tab;mt.querySelector('article').innerHTML=tab?comps():tablaIngresos(r,b,check.checked)+linea('Total cobrado',money(suma(r.pagos,'pago')))+avanzar('metricas','Comparar periodos')};
 tabs.forEach((x,i)=>x.onclick=()=>{tab=i;paint()});check.onchange=paint;paint();
 }
 div.onclick=e=>{const k=e.target.closest('[data-ir]')?.dataset.ir;if(k)root.querySelector('#m-'+k)?.click()};
}
