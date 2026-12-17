// Repositorio de Jurídico — casos, abonos, convenios, bitácora, diligencias.
import { fechaLocal } from '../services/pronto.service.js';
import { db } from '../lib/supabase.js';
import { logAudit } from '../lib/audit.js';

import { planAbono, planConvenio, JUR_ESTADOS } from '../services/juridico.service.js';

const money = n => '$'+Number(n||0).toLocaleString('es-MX',{maximumFractionDigits:0});

export async function fetchCarteraJuridico() {
  const { data } = await db.from('cartera_juridico').select('*').order('cliente');
  return data || [];
}
export async function fetchCaso(id) {
  const { data } = await db.from('cartera_juridico').select('*').eq('id', id).maybeSingle();
  return data;
}
export async function fetchBitacora(cliente) {
  const { data } = await db.from('cartera_juridico_bitacora').select('*').ilike('cliente', cliente).order('created_at',{ascending:false});
  return data || [];
}
export async function fetchConvenios(cliente) {
  const { data } = await db.from('convenios_juridico').select('*').ilike('cliente', cliente).order('created_at',{ascending:false});
  return data || [];
}
export async function fetchPagosConvenio(cliente) {
  const { data } = await db.from('pagos_convenio').select('*').ilike('cliente', cliente).order('n_pago');
  return data || [];
}

async function crearCaso(datos,perfil,nota){
 const {cliente,estatus}=datos;
 if((await fetchCarteraJuridico()).some(c=>c.cliente.toUpperCase()===cliente.toUpperCase()))throw Error('Ya existe un expediente');
 await db.from('cartera_juridico').insert({...datos,ejecutivo:'JURIDICO',fecha_envio:fechaLocal(),n_abonos:0});
 await db.from('cartera_juridico_bitacora').insert({cliente,autor:perfil.email,estatus,nota});
 await logAudit(perfil,'JURIDICO_ALTA_CASO',cliente,datos.origen);
}

export async function trasladar(cliente,perfil){
 if(!['ADMIN','JURIDICO'].includes(perfil.rol))throw Error('Sin permiso para autorizar el envío');
 const {data:rows}=await db.from('cartera').select('*').eq('nombre',cliente).gt('saldo',0);
 if(rows.length!==1)throw Error('Se necesita un crédito activo identificable');
 const c=rows[0],saldo=Math.round(c.saldo),fecha=fechaLocal();
 const {data:historial}=await db.from('calendarios').select('*').eq('cliente',cliente);
 const pendiente=+c.saldo_capital>0?+c.saldo_capital:Math.max(0,c.capital-(+c.cap_pagado||0));
 await crearCaso({cliente,origen:'COBRANZA',estatus:'SIN PRESENTAR',ejecutivo_origen:c.ejecutivo,cartera:c.cartera,
   capital_orig:c.capital,capital_enviado:Math.round(pendiente),saldo_mc:saldo,saldo_enviado:saldo,saldo_demanda:null,historial},perfil,'Recibido de cobranza');
 await db.from('liquidados').insert({cliente,fecha,capital:c.capital,ejecutivo:c.ejecutivo,cartera:c.cartera,saldo,tipo:'JURIDICO',surtimiento:c.surtimiento});
 await db.from('cartera').delete().eq('id',c.id);
 await db.from('calendarios').delete().eq('cliente',cliente);
 await db.from('calendarios').insert({cliente,fecha,n_pago:1,monto_puntual:saldo,monto_impuntual:saldo,capital:saldo,interes:0,pagado:0,estatus:'PENDIENTE'});
 await db.from('revision_cobranza').update({estatus:'RESUELTO'}).eq('cliente',cliente).eq('estatus','EN AUTORIZACION');
}

export async function altaManual(d,perfil){
 if(perfil.rol!=='JURIDICO'||!perfil.alta_juridica)throw Error('Sin permiso para alta manual');
 const cliente=d.cliente.trim().toUpperCase().replace(/\s+/g,' '),tel=(d.telefono||'').replace(/[()\s-]/g,'');
 if(!/^\p{L}[\p{L}\p{M} .’'-]{3,139}$/u.test(cliente)||!cliente.includes(' '))throw Error('Escribe el nombre completo');
 if(!/^\d{1,10}$/.test(d.saldoMC)||+d.saldoMC<=0||d.demanda&&!/^\d{1,10}$/.test(d.demanda))throw Error('Usa pesos enteros y saldo positivo');
 if(!JUR_ESTADOS.includes(d.estatus)||['TERMINADO','CONVENIO'].includes(d.estatus))throw Error('Etapa no disponible');
 if(tel&&!/^\d{10}$/.test(tel)||d.juzgado&&!/^([1-9]|1\d|20)$/.test(d.juzgado)||d.expediente&&!/^[\p{L}\p{N}][\p{L}\p{N} ./-]{0,79}$/u.test(d.expediente))throw Error('Revisa teléfono, juzgado y expediente');
 if((d.nota||'').length>1000)throw Error('Máximo 1000 caracteres');
 await crearCaso({cliente,origen:'MANUAL',saldo_mc:+d.saldoMC,saldo_demanda:d.demanda?+d.demanda:null,estatus:d.estatus,telefono:tel,expediente:d.expediente,juzgado:d.juzgado},perfil,d.nota||'Alta manual');
}

export async function abonarJuridico(caso,d,perfil){
 const actual=await fetchCaso(caso.id);
 const {monto}=planAbono(actual,d.monto,d.liquidar);
 const banco=(await db.from('bancos').select('*').eq('cuenta',d.cuenta).maybeSingle()).data;
 if(!banco||banco.activo===false)throw Error('Selecciona una cuenta activa');
 const {error}=await db.from('pagos_pendientes').insert({
   cliente:actual.cliente,caso_id:actual.id,convenio_pago_id:d.convenioId,fecha:fechaLocal(),
   cuenta:banco.cuenta,forma_pago:d.forma||'',tipo:'JURIDICO',ejecutivo:'JURIDICO',
   estatus:'PENDIENTE',monto,capital:0,interes:monto
 });
 if(error)throw error;
 await logAudit(perfil,'JURIDICO_PENDIENTE',actual.cliente,money(monto));
 return {ok:true,msg:'Abono enviado a Conciliación. El saldo cambia al aprobarlo.'};
}

export async function agregarNota(cliente, nota, perfil) {
  if (!String(nota||'').trim()) throw new Error('Nota vacía.');
  await db.from('cartera_juridico_bitacora').insert({ cliente, autor:(perfil&&perfil.email)||'', estatus:'', nota:String(nota) });
  await logAudit(perfil, 'JURIDICO_NOTA', cliente, nota);
  return { ok:true, msg:'Nota agregada.' };
}

/** Actualizar estatus y/o próxima diligencia del caso. */
export async function actualizarCaso(caso, d, perfil) {
  const upd = {};
  if (d.estatus) { if (JUR_ESTADOS.indexOf(d.estatus)<0) throw new Error('Estatus inválido.'); upd.estatus = d.estatus; }
  if (d.proxDiligencia !== undefined) upd.prox_diligencia = d.proxDiligencia || null;
  if(upd.estatus==='TERMINADO')upd.prox_diligencia=null;
  if (d.saldoDemanda !== undefined && d.saldoDemanda !== '') upd.saldo_demanda = parseFloat(d.saldoDemanda)||0;
  if (!Object.keys(upd).length) return { ok:true };
  await db.from('cartera_juridico').update(upd).eq('id', caso.id);
  const detalle = (d.estatus?('Estatus → '+d.estatus):'') + (d.proxDiligencia?(' · Diligencia '+d.proxDiligencia):'');
  await db.from('cartera_juridico_bitacora').insert({ cliente:caso.cliente, autor:(perfil&&perfil.email)||'', estatus:d.estatus||caso.estatus, nota:detalle||'Actualización' });
  await logAudit(perfil, 'JURIDICO_ACTUALIZA', caso.cliente, detalle);
  return { ok:true, msg:'✅ Caso actualizado.' };
}

/** Crear convenio: cierra vigentes, genera mini calendario, pone estatus CONVENIO. */
export async function crearConvenio(caso, d, perfil) {
  const plan = planConvenio(d.monto, d.numPagos, d.fechaInicio);
  // cerrar convenios vigentes previos
  await db.from('convenios_juridico').update({ estatus:'REEMPLAZADO' }).ilike('cliente', caso.cliente).eq('estatus','VIGENTE');
  await db.from('convenios_juridico').insert({ cliente:caso.cliente, fecha:new Date().toISOString().slice(0,10), monto_acordado:parseFloat(d.monto)||0, num_pagos:parseInt(d.numPagos)||0, autor:(perfil&&perfil.email)||'', estatus:'VIGENTE' });
  // mini calendario
  const rows = plan.pagos.map(p => ({ cliente:caso.cliente, n_pago:p.nPago, fecha:p.fecha, monto:p.monto, pagado:0, estatus:'PENDIENTE' }));
  await db.from('pagos_convenio').insert(rows);
  // estatus caso + bitácora
  await db.from('cartera_juridico').update({ estatus:'CONVENIO' }).eq('id', caso.id);
  await db.from('cartera_juridico_bitacora').insert({ cliente:caso.cliente, autor:(perfil&&perfil.email)||'', estatus:'CONVENIO', nota:'Convenio creado: '+money(d.monto)+' en '+d.numPagos+' pagos de '+money(plan.montoPago) });
  await logAudit(perfil, 'JURIDICO_CONVENIO', caso.cliente, money(d.monto)+' en '+d.numPagos+' pagos');
  return { ok:true, msg:'✅ Convenio creado.' };
}


export async function pagarConvenioPago(cliente,pago,cuenta,perfil){
 const caso=(await fetchCarteraJuridico()).find(c=>c.cliente===cliente);
 return abonarJuridico(caso,{monto:pago.monto,cuenta,convenioId:pago.id},perfil);
}
