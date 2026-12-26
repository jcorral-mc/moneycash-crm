import test from 'node:test';
import assert from 'node:assert/strict';
import {calcularMontos,construirCalendario} from '../js/services/calendario.service.js';
import {calcularSurtimiento} from '../js/services/surtir.service.js';
import {pronto} from '../js/services/pronto.service.js';
import {registrarPagoPendiente} from '../js/services/pagos.service.js';
import {planAplicarPago} from '../js/services/conciliacion.service.js';
import {getPerfil} from '../js/services/auth.service.js';
import {db} from '../js/lib/supabase.js';
import {ejecutarPlan,fetchPendientes} from '../js/repositories/conciliacion.repo.js';
import {insertPendiente} from '../js/repositories/pagos.repo.js';
const tabla=async n=>(await db.from(n).select('*')).data;
const c=(await tabla('cartera'))[0], cal=(await tabla('calendarios')).filter(x=>x.cartera_id===c.id);
for(const [fin,capital,dispersion] of [[true,12600,12000],[false,12000,11400]])
 test('Comisión '+(fin?'financiada':'descontada'),()=>assert.deepEqual(calcularMontos(12000,600,fin),{capital,dispersion,comision:600}));
test('Renovación con adeudo',()=>assert.equal(calcularSurtimiento({tipo_cliente:'RENOVACION',monto:12000,financiar:true,comision:600,adeudo_actual:1920}).objetivoReparto,10080));
for(const [dia,f,primera,n] of [[7,'SEMANAL',13,10],[9,'SEMANAL',20,10],[4,'QUINCENAL',15,11],[18,'QUINCENAL',31,11]]){
 test(f+' diciembre '+dia,()=>{
 const {filas}=construirCalendario({frecuencia:f,fechaSurtido:'2026-12-'+String(dia).padStart(2,'0'),plazo:10,monto:12000,abonoPuntual:1500});
 assert.equal(filas.length,n);assert.equal(filas[0].fecha,'2026-12-'+primera);assert.equal(filas[0].montoPuntual,n===11?750:1500);assert.equal(filas.reduce((s,x)=>s+x.capital,0),12000)});
}
test('Americano deja el capital para aplicar al final',()=>assert.deepEqual(construirCalendario({tipo:'AMERICANO',frecuencia:'AMERICANO',monto:50000,abonoPuntual:5000,plazo:6}).filas.map(x=>x.montoPuntual+x.capital),[5000,5000,5000,5000,5000,55000]));
test('Mínimo conserva saldo y prorroga capital',()=>{
 const p=planAplicarPago(c,cal,{tipo:'MINIMO',n_pago:1,monto:300});
 assert.equal(p.saldo,c.saldo);assert.equal(p.calInserts[0].capital,1200);assert.equal(p.desglose[0].capital,0)});
test('Perfil ausente sin privilegios',async()=>await assert.rejects(getPerfil({user:{email:'sinperfil@example.invalid'}})));
test('Ejecutivo ajeno sin acceso al cobro',()=>assert.throws(()=>registrarPagoPendiente(c,cal,[],{monto:1500},{rol:'EJECUTIVO',ejecutivo:'OTRO'}),/cartera/));
for(const [mes,fin] of [['2026-12',31],['2027-04',30],['2027-02',28],['2028-02',29]]){
 test('Pronto pago '+mes,()=>{
 const filas=[{...cal[0],fecha:mes+'-'+fin}];
 for(let i=0;i<=4;i++)assert.equal(!!pronto(c,filas,[],mes+'-'+(fin-i)),i>=1&&i<=3);
 const fecha=mes+'-'+(fin-2);
 assert.equal(pronto({...c,tipo:'AMERICANO'},filas,[],fecha),null);
 assert.equal(pronto(c,[{...filas[0],fecha:'2026-01-15'},...filas],[],fecha),null);
 const p=planAplicarPago(c,filas,{n_pago:1,fecha,tipo:'PRONTO',monto:1470});
 assert.equal(p.saldo,13500);assert.equal(p.bancoIngreso,1470);assert.equal(p.desglose[0].interes,270);assert.equal(p.calUpdates[0].pagado,1500);
 });
}
test('Captura, conciliación, saldo, desglose y protección contra doble aprobación',async()=>{
 const {record}=registrarPagoPendiente(c,cal,[],{cliente:c.nombre,cuenta:'BANCO DEMO',tipo:'NORMAL',monto:1500},{rol:'ADMIN'});
 await insertPendiente(record);assert.equal((await tabla('cartera'))[0].saldo,15000);
 const [p]=await fetchPendientes(),plan=planAplicarPago(c,cal,p);
 const aprobar=()=>ejecutarPlan(plan,c.id,p.id,'demo');
 const r=await Promise.allSettled([aprobar(),aprobar()]);
 assert.equal(r[0].status,'fulfilled',r[0].reason?.message);assert.equal(r[1].status,'rejected');
 assert.equal((await tabla('cartera'))[0].saldo,13500);assert.equal((await tabla('bancos'))[1].saldo_sistema,51500);
 assert.equal((await tabla('desglose')).at(-1).interes,300);assert.equal((await fetchPendientes()).length,0)
});
import {construirBalance} from '../js/services/finanzas.service.js';
import {cotizarMoto,colocacion} from '../js/services/piloto.service.js';
import {estaImpuntual} from '../js/services/clientes.service.js';
test('No duplicar apertura ni sumar capital a ingreso',()=>{
 const d=['APERTURA','NORMAL','MINIMO','MULTA'].map((tipo,i)=>({tipo,fecha:'2026-12-03',interes:[600,300,300,150][i],capital:i===1?1200:0}));
 const r=construirBalance(d,[],[{surtimiento:'2026-12-03',comision_apertura:600}],[],11,2026);
 assert.equal(r.ingresos.total,1350);assert.equal(r.ingresos.comision,600);assert.equal(r.ingresos.multas,150);assert.equal(r.capitalRecuperado,1200)
});
test('Colocación mensual',()=>assert.equal(colocacion([{capital:10,nombre:'ALFA',surtimiento:'2026-12-16'},{capital:20,nombre:'BETA',surtimiento:'2027-01-02'}],'2026-12').capital,10));
test('Yadea simulación de cuotas y enganche',()=>{
 const r=cotizarMoto({precio:21300,enganche:1000,placas:600,seguro:700});
 assert.equal(r.inicial,1300);assert.equal(r.mensualidad*11+r.ultimo,r.total);
 assert.throws(()=>cotizarMoto({precio:6000,enganche:0,placas:0,seguro:0}))
});
test('Gracia de tres días',()=>{
 const v=new Date(2026,11,15);
 assert.equal(estaImpuntual(v,new Date(2026,11,18)),false);assert.equal(estaImpuntual(v,new Date(2026,11,19)),true)
});
import {calcular,interesCobrado} from '../js/services/compensaciones.service.js';
import {calcularMes,calcularEjecutivo} from '../js/repositories/compensaciones.repo.js';
const calc=(monto,datos)=>calcular('A',100000,monto,100000,{total:800},null,datos);
test('Precedencia de meta manual, ajuste y base',()=>{
 assert.equal(calc(0,{}).meta,10000);
 assert.equal(calc(0,{ajuste:400}).meta,10400);
 assert.equal(calc(0,{ajuste:400,meta_manual:9100}).meta,9100)
});
test('Límites de comisión y crecimiento individual',()=>{
 assert.deepEqual([7999,8000,9000,10000,11500].map(n=>calc(n,{}).comision),[0,1000,1500,2000,2000]);
 assert.equal(calc(10000,{neto:14999}).bonoApertura,0);
 assert.equal(calc(9999,{neto:16000}).bonoApertura,0);
 assert.equal(calc(10000,{neto:15000}).bonoApertura,800)
});
test('Excluir apertura por banco y tipo',()=>{
 const filas=[{tipo:'APERTURA'},{banco:'apertura'},{tipo:'NORMAL'}].map(x=>({...x,fecha:'2026-12-15',ejecutivo:'A',interes:400}));
 assert.equal(interesCobrado(filas,'A','2026-12'),400)
});
test('Medidor individual coincide con el del equipo',async()=>{
 const b=(await tabla('comp_bases'))[0], {filas}=await calcularMes(b.anio,b.mes);
 const {calc}=await calcularEjecutivo(b.ejecutivo,b.anio,b.mes);
 assert.deepEqual(filas.find(x=>x.ejecutivo===b.ejecutivo),calc)
});
test('Colocación no duplica comisiones ni cruza homónimos',()=>{
 const f='2026-12-09',a={nombre:'José',capital:10000,surtimiento:f},b={...a,cartera:'C2'};
 const r={fecha:f,cliente:'JOSE',monto:500};
 assert.equal(colocacion([a],'2026-12',[r],[{...r,tipo:'APERTURA'}]).comision,500);
 assert.equal(colocacion([a,b],'2026-12',[r],[],'C2').filas[0].estado,'Por verificar');
 assert.equal(colocacion([a],'2026-12',[],[{...r,tipo:'APERTURA'}]).comision,500)
});
test('Yadea conserva centavos y habilita liquidación desde mes cuatro',()=>{
 const r=cotizarMoto({precio:32999,enganche:0,placas:300,seguro:1500});
 assert.equal(r.mensualidad,5554.83);
 assert.equal(r.tabla[2].liquidacion,null);assert.equal(r.tabla[3].liquidacion,24749.25);
 assert.equal(Math.round(r.tabla.reduce((a,x)=>a+x.pago,0)*100),Math.round(r.total*100))
});
test('Pronto pago rechaza duplicados y pagos previamente registrados',()=>{
 const p={...cal[0],fecha:'2026-12-31',interes:300.05,monto_puntual:1500.05};
 const validar=(filas,prev=[])=>pronto(c,filas,prev,'2026-12-29');
 assert.equal(validar([p,p]),null);assert.equal(validar([p],[{n_pago:1}]),null);
 assert.equal(validar([p],[{n_pago:3}]).interes,270.04);
 assert.equal(validar([{...p,id_credito:''}]),null);
});
import {basesAlMes} from '../js/repositories/compensaciones.repo.js';
import {aperturaCobrada} from '../js/services/compensaciones.service.js';
test('Heredar la última base sin repetir el ajuste ni la meta manual',()=>{
 const b={ejecutivo:'A',anio:2026,mes:12,cartera_base:12000,ajuste:500,meta_manual:1600};
 const [r]=basesAlMes([{...b,mes:1,anio:2028,cartera_base:20000},b,{...b,mes:9,cartera_base:8000}],2027,1);
 assert.equal(r.cartera_base,12000);assert.equal(r.ajuste,0);assert.equal(r.meta_manual,0);
});
test('Apertura excluye C2',()=>{
 const x={fecha:'2026-12-01',ejecutivo:'A',banco:'APERTURA',interes:600};
 assert.equal(aperturaCobrada([x,{...x,cartera:'C2'}],'A','2026-12').total,600)
});

import {menu,resumenMes} from '../js/services/inicio.service.js';
import {bonoLegal,planAbono} from '../js/services/juridico.service.js';
import {abonarJuridico,altaManual,fetchCaso} from '../js/repositories/juridico.repo.js';
import {conciliarJuridico} from '../js/repositories/conciliacion.repo.js';
import {aprobar} from '../js/repositories/autorizaciones.repo.js';
const admin27={rol:'ADMIN',email:'admin@example.invalid'};
test('Inicio por permisos y tres secciones',()=>{
 assert.deepEqual(menu('ADMIN').map(g=>g[1].length),[11,21,11]);
 assert.ok(!menu('EJECUTIVO').flat(2).includes('juridico'));
});
test('Bono neto desde diciembre, umbral inclusivo',()=>{
 assert.equal(bonoLegal(34999,'2026-12').falta,1);
 assert.equal(bonoLegal(34999,'2026-12').bono,0);
 assert.equal(bonoLegal(35000,'2026-12').bono,3500);
 assert.equal(bonoLegal(35000,'2026-11').bono,1750);
 assert.equal(bonoLegal(80000,'2027-01').bono,8000);
});
test('Jurídico mensual distingue envío, recuperación, gastos, liquidación y cartera heredada',()=>{
 const fecha='2026-12-02';
 const r=resumenMes({cartera_juridico:[{cliente:'A',fecha_envio:fecha,capital_inicial:14000,capital_enviado:12000,saldo_mc:9000},{cliente:'B',fecha_envio:'2026-09-12',capital_enviado:8000},{cliente:'C',origen:'MANUAL',fecha_envio:fecha,capital_enviado:3000}],
 desglose:[{cliente:'A',fecha,tipo:'JURIDICO',pago:10000,interes:10000},{cliente:'B',fecha,pago:29000},{cliente:'C',fecha,ejecutivo:'JURIDICO',pago:10000}],
 movimientos:[{fecha,tipo:'EGRESO',origen:'JURIDICO',monto:600}],liquidados:[{fecha,tipo:'JURIDICO',capital:17000}]},'2026-12');
 assert.deepEqual([r.enviado,r.recuperado,r.incentivo.bono,r.balance.ingresos,r.balance.gastos,r.neto],[14000,49000,3500,0,600,-17000]);
});
test('Conciliar un abono una sola vez, saldo MC y banco separados de la demanda',async()=>{
 const c=await fetchCaso(1),cuenta='BANCO DEMO',saldo=async()=>(await tabla('bancos')).find(b=>b.cuenta===cuenta).saldo_sistema;
 const inicial=await saldo();
 assert.throws(()=>planAbono(c,15001));
 assert.throws(()=>planAbono(c,500,true));
 await assert.rejects(abonarJuridico(c,{monto:500},admin27));
 await abonarJuridico(c,{monto:2000,cuenta},admin27);
 assert.equal(await saldo(),inicial);
 assert.equal((await fetchCaso(1)).saldo_mc,15000);
 const id=(await fetchPendientes()).find(p=>p.caso_id===1).id;
 const results=await Promise.allSettled([conciliarJuridico(id,admin27),conciliarJuridico(id,admin27)]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
 const caso=await fetchCaso(1);
 assert.deepEqual([caso.saldo_mc,caso.saldo_demanda,await saldo()],[13000,22000,inicial+2000]);
 const p=(await tabla('desglose')).at(-1);
 assert.deepEqual([p.capital,p.interes,p.pago],[0,2000,2000]);
 await abonarJuridico(caso,{monto:13000,cuenta,liquidar:true},admin27);
 await conciliarJuridico((await fetchPendientes()).find(p=>p.caso_id===1).id,admin27);
 assert.equal((await fetchCaso(1)).saldo_mc,0);
 assert.equal((await tabla('calendarios')).find(f=>f.cliente===c.cliente).estatus,'PAGADO');
});
test('Alta manual restringida y sin envío',async()=>{
 const d={cliente:'EJEMPLO PRUEBAS',saldoMC:'12345',estatus:'SIN ASIGNAR'};
 await assert.rejects(altaManual(d,admin27));
 await altaManual(d,{rol:'JURIDICO',alta_juridica:true});
 assert.equal((await tabla('cartera_juridico')).at(-1).origen,'MANUAL');
});
test('Autorizar traspaso conserva historial y unifica el calendario',async()=>{
 const cliente='DEMO DELTA',tipo='JURIDICO';
 await db.from('autorizaciones').insert({tipo,referencia:cliente,estatus:'PENDIENTE'});
 const id=(await tabla('autorizaciones')).at(-1).id;
 await aprobar({id,tipo},admin27);
 assert.equal((await tabla('cartera')).some(c=>c.nombre===cliente),false);
 const c=(await tabla('cartera_juridico')).at(-1);
 assert.equal(c.historial.length,10);
 assert.deepEqual((await tabla('calendarios')).filter(x=>x.cliente===cliente).map(x=>x.monto_puntual),[15000]);
 await assert.rejects(aprobar({id,tipo},admin27));
});
import {marcarPendiente} from '../js/repositories/conciliacion.repo.js';
test('Rechazar un abono no afecta el saldo ni permite aprobación posterior',async()=>{
 const c=(await tabla('cartera_juridico')).find(x=>x.origen==='MANUAL');
 await abonarJuridico(c,{cuenta:'CAJA DEMO',monto:500},admin27);
 const id=(await fetchPendientes()).find(p=>p.caso_id===c.id).id;
 await assert.rejects(conciliarJuridico(id,{rol:'JURIDICO'}));
 await marcarPendiente(id,'RECHAZADO',admin27.email);
 await assert.rejects(conciliarJuridico(id,admin27));
 assert.equal((await fetchCaso(c.id)).saldo_mc,c.saldo_mc);
});
