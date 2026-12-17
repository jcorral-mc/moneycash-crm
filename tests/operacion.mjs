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
test('Americano devuelve capital al final',()=>assert.deepEqual(construirCalendario({tipo:'AMERICANO',frecuencia:'AMERICANO',monto:50000,abonoPuntual:5000,plazo:6}).filas.map(x=>x.montoPuntual),[5000,5000,5000,5000,5000,55000]));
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
test('Colocación mensual',()=>assert.equal(colocacion([{capital:10,surtimiento:'2026-12-16'},{capital:20,surtimiento:'2027-01-02'}],'2026-12').capital,10));
test('Yadea simulación de cuotas y enganche',()=>{
 const r=cotizarMoto({precio:21300,enganche:1000,placas:600,seguro:700});
 assert.equal(r.inicial,2300);assert.equal(r.mensualidad*11+r.ultimo,r.total);
 assert.throws(()=>cotizarMoto({precio:6000,enganche:0,placas:0,seguro:0}))
});
test('Gracia de tres días',()=>{
 const v=new Date(2026,11,15);
 assert.equal(estaImpuntual(v,new Date(2026,11,18)),false);assert.equal(estaImpuntual(v,new Date(2026,11,19)),true)
});
