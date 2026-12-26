import test from 'node:test';
import assert from 'node:assert/strict';
import {reporte,acreedores,ensayos,cuentas} from '../js/services/finanzas-corte.service.js';
const f=(fila,datos)=>({fila,datos:{FECHA:46357,...datos}});
const banco=(fila,CUENTA,n)=>f(fila,{CUENTA,'SALDO SISTEMA':n,'SALDO INICIAL':n,INGRESOS:0,EGRESOS:0});
const b=()=>({BANCOS:[banco(3,'A',500),banco(4,'B',100)],ACREEDORES:[f(2,{ACTIVO:'SI',NOMBRE:'F1',SALDO:200,MONTO_DEBO:230}),f(3,{ACTIVO:'NO',SALDO:400})],CARTERA_JURIDICO:[],MOVIMIENTOS:[],DESGLOCE:[],LIBRO_BANCOS:[]});
const mov=(i,MONTO,TIPO='NOMINA',CUENTA='A')=>f(i,{MONTO,TIPO,CUENTA});
const libro=(i,MONTO,ORIGEN='MOVIMIENTO',TIPO='EGRESO',CUENTA='A')=>f(i,{MONTO,ORIGEN,TIPO,CUENTA});
test('Traspasos afectan ambas cuentas y no inflan el flujo ni el resultado',()=>{
 const x=b();x.LIBRO_BANCOS=[libro(31,50,'TRANSFERENCIA'),libro(32,50,'TRANSFERENCIA','INGRESO','B'),libro(33,30,'SALIDA DE CAPITAL')];
 const r=reporte(x,'2026-12',46373);assert.equal(r.entradas,0);assert.equal(r.salidas,30);assert.equal(r.resultado,0);assert.equal(r.traspasos,50);
 assert.equal(reporte(x,'2026-12',46373,'A').neto,-30);
});
test('Resultados excluyen capital y jurídico e incluyen mínimos, aperturas y multas solo una vez',()=>{
 const x=b();x.DESGLOCE=[f(2,{INTERES:10.23,CAPITAL:80}),f(3,{TIPO:'MINIMO',INTERES:8}),f(4,{TIPO:'MULTA',INTERES:2}),f(5,{TIPO:'APERTURA',INTERES:5}),f(6,{TIPO:'JURIDICO',INTERES:300}),f(7,{FECHA:46374,INTERES:500})];
 x.MOVIMIENTOS=[mov(2,10.12),mov(3,1,'JURIDICO')];
 const r=reporte(x,'2026-12',46373);assert.equal(r.ingresos,25.23);assert.equal(r.gastos,11.12);assert.equal(r.resultado,14.11);
});
test('Cruce uno a uno conserva diferencias por cuenta aunque neteen a cero',()=>{
 const x=b();x.MOVIMIENTOS=[mov(2,100),mov(3,100)];x.LIBRO_BANCOS=[libro(31,100),libro(32,100,'MOVIMIENTO','EGRESO','B')];
 const r=reporte(x,'2026-12',46373);assert.equal(r.diferencia,0);assert.equal(r.revisar.length,2);
});
test('Saldo en inactivo se revisa aparte y datos bancarios faltantes no se interpretan como cero',()=>{
 const x=b();assert.equal(acreedores(x).saldo,200);assert.equal(acreedores(x).revisar.length,1);
 delete x.BANCOS[0].datos.INGRESOS;assert.equal(cuentas(x)[0].diferencia,null);
});
test('Ensayo aislado de transferencia, entrada, salida y devolución sin borrar historia',()=>{
 const x=b(),m=ensayos(x);m.aplicar('TRASPASO',3,4,'40.05');m.aplicar('ENTRADA',3,null,'10');m.aplicar('SALIDA',4,null,'10');
 m.aplicar('CAPITAL',3,2,'200');assert.equal(m.saldos.get(3),26995);assert.equal(m.saldos.get(4),13005);assert.equal(m.deudas.get(2),0);assert.equal(m.historial.length,4);
 assert.equal(x.BANCOS[0].datos['SALDO SISTEMA'],500);assert.equal(x.ACREEDORES[0].datos.SALDO,200);
});
test('Rechazo atómico ante importe inválido, misma cuenta, exceso o acreedor inactivo',()=>{
 const m=ensayos(b());for(const p of [['TRASPASO',3,3,'2'],['SALIDA',3,null,'500.01'],['CAPITAL',3,2,'201'],['CAPITAL',3,3,'1'],['ENTRADA',3,null,'1.234']])assert.throws(()=>m.aplicar(...p));
 assert.equal(m.saldos.get(3),50000);assert.equal(m.historial.length,0);
});
import {montarFinanzas} from '../js/views/finanzas-corte.view.js';
test('Navegación, desglose de diferencia, confirmación única y reinicio',t=>{
 class Elemento{
  constructor(tag,text){this.tag=tag;this.textContent=text;this.children=[]}
  append(...a){this.children.push(...a)}
  replaceChildren(...a){this.children=a}
  add(item){this.append(item)}
  setAttribute(k,v){this[k]=v}
  nodos(){return [this,...this.children.flatMap(c=>c.nodos())]}
  textos(){return this.nodos().map(c=>c.textContent).join(' ')}
  click(txt){this.nodos().find(n=>n.tag==='button'&&n.textContent===txt).onclick()}
 }
 const doc=globalThis.document,opt=globalThis.Option;
 globalThis.document={createElement:tag=>new Elemento(tag)};globalThis.Option=class extends Elemento{constructor(t,v){super('option',t);this.value=v}};
 t.after(()=>{globalThis.document=doc;globalThis.Option=opt});
 const x=b(),root=new Elemento('main');x.MOVIMIENTOS=[mov(2,150)];x.LIBRO_BANCOS=[libro(44,50)];
 x.CARTERA=[f(2,{NOMBRE:'CC',CAPITAL:2000,SURTIMIENTO:46357,EJECUTIVO:'E1'})];
 const ir=montarFinanzas(root,x,{fecha:'2026-12-17T18:00:00Z'},new Map());
 assert.match(root.textos(),/Resultado preliminar/);ir('Cruce de gastos');assert.match(root.textos(),/Fila 44/);
 ir('Colocación');assert.match(root.textos(),/Detalle de colocación/);assert.match(root.textos(),/E1/);ir('Acreedores');assert.match(root.textos(),/F1/);ir('Bancos');assert.match(root.textos(),/Flujo neto/);
 ir('Ensayar movimiento');
 const [,origen,destino]=root.nodos().filter(n=>n.tag==='select');
 origen.value='3';origen.onchange();destino.value='4';destino.onchange();
 const monto=root.nodos().find(n=>n.tag==='input');monto.value='10';monto.oninput();
 root.click('Revisar movimiento');const btn=root.nodos().find(n=>n.textContent==='Confirmar solo en ensayo');
 btn.onclick();btn.onclick();assert.match(root.textos(),/490.00/);assert.doesNotMatch(root.textos(),/480.00/);
 root.click('Reiniciar movimientos de prueba');assert.doesNotMatch(root.textos(),/Historial de ensayo/);
});
test('Gastos y transferencias no se duplican entre meses ni al cambiar el filtro de cuenta',()=>{
 const x=b();x.LIBRO_BANCOS=[libro(31,100),libro(32,30,'TRANSFERENCIA','INGRESO')];
 x.MOVIMIENTOS=[mov(2,100),mov(3,350,'SALIDA DE CAPITAL'),mov(4,25,'ENTRADAS EXTRAORDINARIAS')];
 x.DESGLOCE=[f(5,{FECHA:46356,INTERES:900})];
 const r=reporte(x,'2026-12',46373,'B');assert.equal(r.gastos,100);assert.equal(r.ingresos,25);assert.equal(r.deltaTr,30);assert.equal(r.neto,0);assert.equal(r.revisar.length,0);
});
