import test from 'node:test';
import assert from 'node:assert/strict';
import {areas,rango,opciones} from '../js/services/areas.service.js';
test('La navegación incluye las cinco áreas del piloto',()=>{
 assert.deepEqual(Object.keys(areas),['Inicio','Cobranza','Finanzas','Gestión','Admin']);
});
test('Cobranza separa cortes de 15, 16, 30 y 31 sin mostrar grupos vacíos',()=>{
 assert.deepEqual([0,15,16,30,31,60,61,90,91].map(rango),['','8–15','16–30','16–30','31–60','31–60','61–90','61–90','91+']);
 assert.deepEqual(opciones([70,84,97].map(FECHA=>({datos:{FECHA}})),'CALENDARIOS',100,true).items,['1–7','16–30']);
});
test('El filtro de clientes solo incluye frecuencias presentes',()=>{
 assert.deepEqual(opciones(['SEMANAL','MENSUAL','SEMANAL'].map(FRECUENCIA=>({datos:{FRECUENCIA}})),'CARTERA',100,false).items,['MENSUAL','SEMANAL']);
});
import {camposFicha} from '../js/services/areas.service.js';
test('El detalle de cada KPI muestra la columna que se está sumando',()=>{
 assert.equal(camposFicha('DESGLOCE','Intereses del mes')[1],'INTERES');
 assert.equal(camposFicha('DESGLOCE','Recuperado jurídico')[1],'PAGO');
 assert.equal(camposFicha('CARTERA_JURIDICO','Enviado a jurídico')[1],'CAPITAL_AL_ENVIO');
 assert.equal(camposFicha('CARTERA','Colocado en cartera')[1],'CAPITAL');
 assert.equal(camposFicha('CONVENIOS_JURIDICO','Convenios jurídicos'),undefined);
});
