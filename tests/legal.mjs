import test from 'node:test';
import assert from 'node:assert/strict';
import {resumenLegal,abonosCaso} from '../js/services/legal.service.js';
const f=(fila,datos)=>({fila,datos});
const caso=f(2,{CLIENTE:'C1',SALDO_MC:200,FECHA_INGRESO:46000.8,ESTATUS:'JUICIO',PROX_DILIGENCIA:46030});
const terminado=f(3,{CLIENTE:'C2',SALDO_MC:30,SALDO_DEMANDA:0,ESTATUS:'TERMINADO',PROX_DILIGENCIA:46001});
const sinSaldo=f(4,{CLIENTE:'C3',SALDO_MC:0,ESTATUS:'TERMINADO'});
const pago=(fila,FECHA,PAGO,TIPO='JURIDICO',CLIENTE='C1')=>f(fila,{FECHA,TIPO,PAGO,CLIENTE});
test('No confunde demandas sin capturar con importe cero, ni cierra saldos por estado',()=>{
 const r=resumenLegal([caso,terminado,sinSaldo],46030);
 assert.deepEqual(r.activos,[caso,terminado]);assert.deepEqual(r.alertas,[terminado]);
 assert.deepEqual(r.sinDemanda,[caso]);assert.equal(r.saldo,230);
 assert.deepEqual(r.agenda,[caso]);assert.deepEqual(r.anteriores,[]);
});
test('Ordena diligencias por día civil del corte y conserva el original',()=>{
 const t=f(5,{...caso.datos,PROX_DILIGENCIA:46029.9});
 const r=resumenLegal([caso,t],46030);assert.deepEqual(r.agenda,[t,caso]);assert.deepEqual(r.anteriores,[t]);
 assert.equal(t.datos.PROX_DILIGENCIA,46029.9);
});
test('Abonos positivos etiquetados, desde el alta hasta el corte, sin mezclar créditos',()=>{
 const base={CARTERA_JURIDICO:[caso],DESGLOCE:[pago(3,45999,10),pago(4,46000,1.01),pago(5,46001,30,'NORMAL'),pago(6,46001,50,'JURIDICO','C2'),pago(7,46010,2.02),pago(8,46005,-1),pago(9,46020,20)]};
 const r=abonosCaso(caso,base,46010);assert.deepEqual(r.filas.map(x=>x.fila),[7,4]);assert.equal(r.total,3.03);
 base.CARTERA_JURIDICO.push(f(10,{...caso.datos}));assert.equal(abonosCaso(caso,base,46010).estado,'ambiguo');
});
test('Una carga incompleta no se interpreta como historial vacío',()=>{
 assert.equal(abonosCaso(caso,{CARTERA_JURIDICO:[caso]},46040).estado,'pendiente');
 assert.equal(abonosCaso(caso,{CARTERA_JURIDICO:[caso],DESGLOCE:[]},46040).estado,'listo');
});
import {auditoriaLegal} from '../js/services/legal.service.js';
test('La revisión separa registros sin caso, anteriores, válidos y no jurídicos',()=>{
 const base={CARTERA_JURIDICO:[caso],DESGLOCE:[pago(2,46001,100),pago(3,45999,25),pago(4,46001,10,'JURIDICO','C9'),pago(5,46001,28,'NORMAL')]};
 const pendientes=auditoriaLegal(base,46002);
 assert.deepEqual(pendientes.map(x=>x.motivo),['Anterior al ingreso','Sin caso en la copia']);
 assert.equal(base.DESGLOCE[1].motivo,undefined);
});
import {legal} from '../js/views/legal.view.js';
test('Ficha, carga tardía, diligencias, revisión de abonos y bloqueo del terminado',t=>{
 class Elemento {
  children=[];isConnected=true;
  append(...items){this.children.push(...items)}
  replaceChildren(...items){this.children=items}
  get firstElementChild(){return this.children[0]}
  setAttribute(k,v){this[k]=v}
  showModal(){this.open=true}
  close(){this.open=false}
  textos(){return [this.textContent,...this.children.flatMap(el=>el.textos())].join(' ')}
 }
 const dialog=new Elemento(),root=new Elemento(),ficha=new Elemento(),prev=globalThis.document;
 globalThis.document={createElement:()=>new Elemento(),querySelector:k=>k==='#detalle'?dialog:ficha};
 t.after(()=>{if(prev)globalThis.document=prev;else delete globalThis.document});
 const base={CARTERA_JURIDICO:[caso,terminado]},info={fecha:'2026-12-17T20:22:47Z'};
 let elegido,grupo;
 const v=legal(base,info,new Map([['C1','Ejemplo']]),f=>elegido=f,(k,rows)=>{grupo=rows});
 v.barra(root);v.ficha(caso);assert(dialog.open);assert.match(ficha.textos(),/Sin captura/);
 assert.match(ficha.textos(),/pendiente de verificación/);assert(root.children.at(-1).disabled);
 base.DESGLOCE=[pago(3,46001,100),pago(4,45999,50)];v.refrescar();
 assert.match(ficha.textos(),/100.00/);assert(!root.children.at(-1).disabled);
 ficha.children.find(x=>x.textContent==='Ensayar abono').onclick();assert.equal(elegido,caso);assert(!dialog.open);
 root.children.find(x=>x.textContent.startsWith('Diligencias')).onclick();assert.deepEqual(grupo,[caso]);
 root.children.at(-1).onclick();assert.equal(grupo[0].motivo,'Anterior al ingreso');
 v.ficha(terminado);assert.doesNotMatch(ficha.textos(),/Ensayar abono/);
});
