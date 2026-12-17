// Inicio / Dashboard — réplica del acomodo del Script (tarjetas financieras + indicadores +
// alertas por rol + módulos en grupos acordeón con íconos). Estilo CRM nuevo (navy/dorado, SVG de línea).
import { el, money } from '../lib/dom.js';
import { menu } from '../services/inicio.service.js';
import { inicio } from './inicio.view.js';
import { nuevos,abrirModulo } from './modulos.view.js';
import { abrirAlta } from './alta.view.js';
import { contarPendientesConciliar, contarCasosRevision } from '../repositories/dashboard.repo.js';
import { contarPendientes as contarAutorizaciones } from '../repositories/autorizaciones.repo.js';
import { abrirConciliacion } from './conciliacion.view.js';
import { abrirExport } from './export.view.js';
import { abrirBancos } from './bancos.view.js';
import { abrirMovimientos } from './movimientos.view.js';
import { abrirAcreedores } from './acreedores.view.js';
import { abrirClientes } from './clientes.view.js';
import { abrirCobranza } from './cobranza.view.js';
import { abrirVisitas } from './visitas.view.js';
import { abrirJuridico } from './juridico.view.js';
import { abrirEquipo } from './equipo.view.js';
import { abrirAutorizaciones } from './autorizaciones.view.js';
import { abrirFinanzas } from './finanzas.view.js';
import { abrirCuentas } from './cuentas.view.js';
import { abrirCompensaciones } from './compensaciones.view.js';
import { abrirReactivaciones } from './reactivaciones.view.js';
import { abrirReno } from './reno.view.js';
import { abrirAgenda } from './agenda.view.js';
import { abrirDesglose } from './desglose.view.js';
import { abrirTuberia } from './tuberia.view.js';
import { abrirCotizador } from './cotizador.view.js';
import { abrirAplicarPago } from './pago.view.js';
import { abrirMisSolicitudes } from './mis_solicitudes.view.js';
import { abrirPagoAmericano } from './pago_americano.view.js';
import { abrirMisTuberia } from './mistuberia.view.js';
import { abrirBalance } from './balance.view.js';
import { abrirAvisos } from './avisos.view.js';

// Íconos SVG de línea por módulo (estilo del CRM nuevo, sin emojis)
import {extras,abrirExtra} from './piloto.view.js';
const I = Object.create(null);
const iconos = {
  cartera:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/>',
  pago:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  cobranza:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.4-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/>',
  conc:'<path d="M22 11.1V12a10 10 0 1 1-5.9-9.1"/><path d="m9 11 3 3L22 4"/>',
  comision:'<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
  reactiv:'<path d="M3 12a9 9 0 0 1 9-9 9.7 9.7 0 0 1 6.7 2.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.7 9.7 0 0 1-6.7-2.7L3 16"/><path d="M3 21v-5h5"/>',
  desglose:'<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
  tuberia:'<path d="M22 3H2l8 9.5V19l4 2v-8.5L22 3z"/>',
  cotizador:'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h2M12 10h2M16 10h0M8 14h2M12 14h2M16 14h0M8 18h6"/>',
  juridico:'<path d="M12 3v18"/><path d="M5 7h14"/><path d="m5 7-3 6h6Z"/><path d="m19 7-3 6h6Z"/><path d="M8 21h8"/>',
  visitas:'<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  finanzas:'<line x1="12" y1="2" x2="12" y2="22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  bancos:'<path d="m3 21 18 0"/><path d="M3 10h18"/><path d="m5 6 7-3 7 3"/><path d="M4 10v11"/><path d="M20 10v11"/><path d="M8 14v3"/><path d="M12 14v3"/><path d="M16 14v3"/>',
  movs:'<path d="M3 7h14"/><path d="m14 4 3 3-3 3"/><path d="M21 17H7"/><path d="m10 14-3 3 3 3"/>',
  acre:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
  cuentas:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 13h6"/><path d="M9 17h6"/>',
  equipo:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
  compen:'<circle cx="12" cy="8" r="6"/><path d="M15.5 13.6 17 22l-5-3-5 3 1.5-8.4"/>',
  autoriz:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
  export:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
  missol:'<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4Z"/>',
  americano:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/><path d="M6 15h4"/>',
  reno:'<path d="M3 2v6h6"/><path d="M3 13a9 9 0 1 0 3-7.7L3 8"/>',
  agenda:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  mistuberia:'<path d="M3 4h18l-7 8v6l-4 2v-8L3 4z"/>',
  balance:'<path d="M12 3v18"/><path d="M5 7h14"/><path d="m5 7-3 6a3.5 3.5 0 0 0 6 0L5 7z"/><path d="m19 7-3 6a3.5 3.5 0 0 0 6 0l-3-6z"/>',
  avisos:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
};
Object.assign(I,iconos);
for(const [k,,icon] of extras)I[k]=I[icon];
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${I[k]||''}</svg>`;

export async function renderDashboard(perfil) {
  const root = el('<div class="view"><div class="loader">Cargando indicadores…</div></div>');
  const rol=perfil.rol, puedeConciliar=['ADMIN','GERENTE','AUX_ADMIN'].includes(rol),veSolic=['ADMIN','GERENTE'].includes(rol);
  let pendConc=0, nSol=0, nCasos=0;
  if (puedeConciliar) pendConc = await contarPendientesConciliar();
  if (veSolic) nSol = await contarAutorizaciones();
  if (rol==='GERENTE') nCasos = await contarCasosRevision();

  // ── Alertas por rol ──
  const alerta = (id, cls, lab, n, sub) => `<div class="dash-alert ${cls}" id="${id}"><div><div class="al-lab">${lab}</div><div class="al-sub">${sub}</div></div><div class="al-n">${n}</div></div>`;
  let alertasHtml = '';
  if (rol==='GERENTE' && nCasos>0) alertasHtml += alerta('a-casos','amber','Requerimientos de ayuda', nCasos, 'Casos en revisión · toca para verlos en Cobranza');
  if (veSolic && nSol>0) alertasHtml += alerta('a-sol','red','Autorizaciones pendientes', nSol, 'Multas, descuentos y movimientos · toca para revisar');
  if (puedeConciliar && pendConc>0) alertasHtml += alerta('a-conc','steel','Pendientes de conciliar', pendConc, 'Pagos esperando validación · toca para conciliar');

  const grupos=menu(rol);
  const iconos={pj:'juridico',monitor:'cobranza',refi:'reno',judicial:'juridico',pros:'equipo',citas:'agenda',herr:'cotizador',arr:'cotizador',recibo:'cuentas',sol:'missol',alta:'cartera',nomina:'pago',editor:'cartera',visor:'cuentas',metricas:'finanzas',anual:'balance',cal:'agenda'};
  const previo=Array.from(document.querySelectorAll('#content details[open]')).map(x=>x.id);
  const labels=new Map(grupos.flatMap(g=>g[1]));
  const nav=grupos.map(([titulo,items],idx)=>{
    const botones=items.map(([k,t])=>'<button class="mod27" id="m-'+k+'">'+svg(iconos[k]||k)+'<span>'+t+'</span>'+((k==='conc'&&pendConc||k==='autoriz'&&nSol)?'<i></i>':'')+'</button>').join('');
    return '<details id="grupo-'+idx+'" '+(previo.includes('grupo-'+idx)?'open':'')+'><summary>'+titulo+'</summary><div>'+botones+'</div></details>';
  }).join('');
  root.innerHTML=alertasHtml+'<nav class="nav27" aria-label="Grupos de módulos">'+nav+'</nav>';
  await inicio(root,perfil);
  if(previo.includes('metricas27'))root.querySelector('.met27')?.setAttribute('open','');
  // Alertas
  const ac = root.querySelector('#a-casos'); if (ac) ac.addEventListener('click', () => abrirCobranza(perfil));
  const as = root.querySelector('#a-sol'); if (as) as.addEventListener('click', () => abrirAutorizaciones(perfil, () => reload(perfil)));
  const acc = root.querySelector('#a-conc'); if (acc) acc.addEventListener('click', () => abrirConciliacion(perfil, () => reload(perfil)));

  // Módulos
  const on = (k, fn) => { const b=root.querySelector('#m-'+k); if (b) b.addEventListener('click', fn); };
  for(const [k] of extras)on(k,()=>abrirExtra(k,perfil));
  for(const k of nuevos)on(k,()=>abrirModulo(k,labels.get(k),perfil,()=>reload(perfil)));
  on('alta',()=>abrirAlta(perfil,()=>reload(perfil)));
  on('cartera', ()=>abrirClientes(perfil));
  on('pago', ()=>abrirAplicarPago('', perfil, ()=>reload(perfil)));
  on('americano', ()=>abrirPagoAmericano('', perfil, ()=>reload(perfil)));
  on('missol', ()=>abrirMisSolicitudes(perfil));
  on('cobranza', ()=>abrirCobranza(perfil));
  on('conc', ()=>abrirConciliacion(perfil, ()=>reload(perfil)));
  on('reactiv', ()=>abrirReactivaciones(perfil));
  on('reno', ()=>abrirReno(perfil, ()=>reload(perfil)));
  on('agenda', ()=>abrirAgenda(perfil));
  on('comision', ()=>abrirCompensaciones(perfil));
  on('bancos', ()=>abrirBancos(perfil));
  on('movs', ()=>abrirMovimientos(perfil));
  on('desglose', ()=>abrirDesglose(perfil));
  on('acre', ()=>abrirAcreedores(perfil));
  on('cuentas', ()=>abrirCuentas(perfil));
  on('finanzas', ()=>abrirFinanzas(perfil));
  on('tuberia', ()=>abrirTuberia(perfil));
  on('cotizador', ()=>abrirCotizador(perfil));
  on('mistuberia', ()=>abrirMisTuberia(perfil));
  on('balance', ()=>abrirBalance(perfil));
  on('avisos', ()=>abrirAvisos(perfil));
  on('juridico', ()=>abrirJuridico(perfil));
  on('visitas', ()=>abrirVisitas(perfil));
  on('autoriz', ()=>abrirAutorizaciones(perfil, ()=>reload(perfil)));
  on('equipo', ()=>abrirEquipo(perfil));
  on('compen', ()=>abrirCompensaciones(perfil));
  on('export', ()=>abrirExport(perfil));

  return root;
}

function reload(perfil) {
  renderDashboard(perfil).then(n => { const v=document.querySelector('.content'); if(v){ v.innerHTML=''; v.appendChild(n); } });
}
