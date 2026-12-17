import {fechaLocal} from '../services/pronto.service.js';
// Repositorio de Conciliación — lee pendientes y EJECUTA el plan de aplicación.
import { db } from '../lib/supabase.js';
import { agregarMovimientoBanco } from './bancos.repo.js';

export async function fetchPendientes() {
  const { data } = await db.from('pagos_pendientes').select('*').eq('estatus','PENDIENTE').order('created_at',{ascending:true});
  return data || [];
}

export async function marcarPendiente(id, estatus, por) {
  if(estatus==='RECHAZADO'){
    const tarea=cola.then(async()=>{
      const {data:p}=await db.from('pagos_pendientes').select('*').eq('id',id).maybeSingle();
      if(p?.estatus!=='PENDIENTE')throw Error('El pago ya fue resuelto');
      await db.from('pagos_pendientes').update({estatus,conciliado_por:por}).eq('id',id);
    });
    cola=tarea.catch(()=>{});
    return tarea;
  }
  const { error } = await db.from('pagos_pendientes').update({ estatus, conciliado_por: por||'' }).eq('id', id);
  if (error) throw error;
}

/** Ejecuta el plan calculado por planAplicarPago: calendario, saldo, banco, desglose, y marca APLICADO. */
async function aplicar(plan, carteraId, pendienteId, por) {
  // 1) Actualizar pagos del calendario
  for (const u of plan.calUpdates) {
    const patch = { pagado: u.pagado };
    if (u.estatus) patch.estatus = u.estatus;
    // Campos recalculados (solo americano los manda; el flujo normal no, así que no se tocan).
    if (u.monto_puntual != null) patch.monto_puntual = u.monto_puntual;
    if (u.monto_impuntual != null) patch.monto_impuntual = u.monto_impuntual;
    if (u.capital != null) patch.capital = u.capital;
    if (u.interes != null) patch.interes = u.interes;
    const { error } = await db.from('calendarios').update(patch).eq('id', u.id);
    if (error) throw error;
  }
  // 2) Insertar pagos nuevos (EXT mínimo)
  if (plan.calInserts && plan.calInserts.length) {
    const { error } = await db.from('calendarios').insert(plan.calInserts);
    if (error) throw error;
  }
  // 3) Actualizar saldo del cliente
  if (carteraId) {
    const patch = { saldo: plan.saldo };
    if (plan.saldo_capital != null) patch.saldo_capital = plan.saldo_capital;
    if (plan.saldo_interes != null) patch.saldo_interes = plan.saldo_interes;
    const { error } = await db.from('cartera').update(patch).eq('id', carteraId);
    if (error) throw error;
  }
  // 4) Banco (ingreso por cobranza) → libro mayor de movimientos + saldo, y banco_id para el desglose
  let bancoId = null;
  if (plan.cuenta) {
    const { data: b0 } = await db.from('bancos').select('id').ilike('cuenta', plan.cuenta).maybeSingle();
    bancoId = b0 ? b0.id : null;
    if (plan.bancoIngreso > 0) {
      await agregarMovimientoBanco({ tipo:'INGRESO', cuenta:plan.cuenta, monto:plan.bancoIngreso,
        concepto:'Cobranza '+plan.cliente, origen:'COBRANZA', obs:plan.detalle||'' }, { email: por });
    }
  }
  // 5) Desglose (uno por concepto: abono y multa van separados)
  const hoy = fechaLocal();
  for (const d of plan.desglose) {
    await db.from('desglose').insert({ cartera_id:carteraId, banco_id:bancoId, fecha:hoy, cliente:plan.cliente,
      ejecutivo:plan.ejecutivo, pago:d.pago, capital:d.capital, interes:d.interes, tipo:d.tipo, forma_pago:'' });
  }
  // 6) Marcar el pendiente como APLICADO
  await marcarPendiente(pendienteId, 'APLICADO', por);
  return { ok:true, detalle: plan.detalle };
}

// Serializa aprobaciones en una sola pestaña del simulador.
let cola=Promise.resolve();
export function ejecutarPlan(plan,carteraId,pendienteId,por){
 const tarea=cola.then(async()=>{
   const {data:p}=await db.from('pagos_pendientes').select('*').eq('id',pendienteId).maybeSingle();
   if(p?.estatus!=='PENDIENTE'||p.tipo==='JURIDICO'||p.cliente!==plan.cliente)throw Error('El pago no está pendiente');
   if(plan.cuenta){
     const {data:b}=await db.from('bancos').select('*').ilike('cuenta',plan.cuenta).maybeSingle();
     if(!b||b.activo===false)throw Error('Cuenta no disponible');
   }
   return aplicar(plan,carteraId,pendienteId,por);
 });
 cola=tarea.catch(()=>{});
 return tarea;
}

import {planAbono} from '../services/juridico.service.js';
import {fetchCaso} from './juridico.repo.js';
import {logAudit} from '../lib/audit.js';

export function conciliarJuridico(id,perfil){
 if(!['ADMIN','GERENTE','AUX_ADMIN'].includes(perfil?.rol))return Promise.reject(Error('Sin permiso de conciliación'));
 const tarea=cola.then(async()=>{
   const {data:p}=await db.from('pagos_pendientes').select('*').eq('id',id).maybeSingle();
   if(p?.estatus!=='PENDIENTE'||p.tipo!=='JURIDICO')throw Error('El abono no está pendiente');
   const c=await fetchCaso(p.caso_id);
   if(c?.cliente!==p.cliente)throw Error('Caso no encontrado');
   const {monto,nuevoSaldo}=planAbono(c,p.monto);
   const {data:b}=await db.from('bancos').select('*').eq('cuenta',p.cuenta).maybeSingle();
   if(!b||b.activo===false)throw Error('Cuenta no disponible');
   if(p.convenio_pago_id){
     const {data:f}=await db.from('pagos_convenio').select('*').eq('id',p.convenio_pago_id).maybeSingle();
     if(f?.estatus!=='PENDIENTE'||f.cliente!==p.cliente)throw Error('Revisa el convenio');
     await db.from('pagos_convenio').update({pagado:monto,estatus:'PAGADO'}).eq('id',f.id);
   }
   const {cliente,cuenta,fecha,forma_pago}=p;
   const {data:filas}=await db.from('calendarios').select('*').eq('cliente',cliente).order('fecha');
   let resta=monto;
   for(const f of filas){
     if(!['PENDIENTE','PARCIAL'].includes(f.estatus))continue;
     const abono=Math.min(resta,Math.max(0,+f.monto_puntual-(+f.pagado||0)));
     resta-=abono;
     const pagado=(+f.pagado||0)+abono;
     if(abono||!nuevoSaldo)await db.from('calendarios').update({pagado,estatus:!nuevoSaldo||pagado>=f.monto_puntual?'PAGADO':'PARCIAL'}).eq('id',f.id);
   }
   await db.from('cartera_juridico').update({saldo_mc:nuevoSaldo,n_abonos:(+c.n_abonos||0)+1,int_pagado:(+c.int_pagado||0)+monto}).eq('id',c.id);
   await agregarMovimientoBanco({tipo:'INGRESO',cuenta,monto,fecha,concepto:'Recuperación '+cliente,origen:'JURIDICO'},perfil);
   await db.from('desglose').insert({cliente,banco_id:b.id,fecha,forma_pago,pago:monto,capital:0,interes:monto,ejecutivo:'JURIDICO',tipo:'JURIDICO'});
   await marcarPendiente(id,'APLICADO',perfil.email);
   await db.from('cartera_juridico_bitacora').insert({cliente,autor:perfil.email,nota:'Recuperación conciliada $'+monto});
   await logAudit(perfil,'JURIDICO_CONCILIADO',cliente,String(monto));
 });
 cola=tarea.catch(()=>{});
 return tarea;
}
