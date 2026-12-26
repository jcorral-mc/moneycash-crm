import test from 'node:test';
import assert from 'node:assert/strict';
import {tiposPanel,pendientesPara,siguienteRevision,registrarVisto} from '../js/services/revision.service.js';
import {construirBandeja} from '../js/services/autorizaciones.service.js';
import {planAbono} from '../js/services/juridico.service.js';
const orden=['rev1','rev2'],s={doble:true,estatus:'PENDIENTE'};
test('Bandeja por tipo y usuario con datos ficticios',()=>{
 assert.equal(new Set(tiposPanel).size,12);
 for(const tipo of tiposPanel){
 const {items}=construirBandeja([{id:1,tipo,estatus:'PENDIENTE'},{id:2,tipo,estatus:'RECHAZADA'}],[]);
 assert.deepEqual(pendientesPara(items,{[tipo]:['rev1']},'rev1').map(x=>x.id),[1]);
 assert.deepEqual(pendientesPara(items,{[tipo]:['rev1']},'rev2'),[]);
 assert.deepEqual(pendientesPara(items,{},'rev1'),[]);
 }
});
test('Doble visto bueno en orden, sin ejecución automática',()=>{
 assert.equal(siguienteRevision(s,orden),'rev1');
 assert.throws(()=>registrarVisto(s,orden,'rev2'));
 const uno=registrarVisto(s,orden,'rev1');
 assert.throws(()=>registrarVisto(uno,orden,'rev1'));
 const dos=registrarVisto(uno,orden,'rev2');
 assert.equal(siguienteRevision(dos,orden),null);
 assert.throws(()=>registrarVisto(dos,orden,'rev2'));
 assert.equal(s.vistos,undefined);
});
test('Rechazo, resolución previa y orden inconsistente',()=>{
 for(const estatus of ['RECHAZADA','APROBADA'])assert.throws(()=>registrarVisto({...s,estatus},orden,'rev1'));
 assert.throws(()=>siguienteRevision({...s,vistos:['rev2']},orden));
 assert.throws(()=>siguienteRevision(s,['rev1','rev1']));
});
test('Jurídico conserva la demanda y separa el saldo MC',()=>{
 const caso=Object.freeze({saldo_mc:15000,saldo_demanda:22000});
 const p=planAbono(caso,2000);
 assert.equal(p.nuevoSaldo,13000);assert.equal(p.cap,0);assert.equal(p.int,2000);
 assert.equal(caso.saldo_demanda,22000);assert.throws(()=>planAbono(caso,15001));
});

import {bandeja,abierta} from '../js/services/revision.service.js';
test('Pausa permite primera revisión, bloquea la segunda y conserva rechazo',()=>{
 const m=bandeja(),p=m.listar('Hugo').find(x=>x.doble);
 m.modo('PAUSADA',0);m.resolver('Hugo',p.id,true);
 assert.throws(()=>m.resolver('Hugo',p.id,true));
 assert.throws(()=>m.resolver('Lorena',p.id,true));assert.throws(()=>m.modo('ABIERTA',0));
 m.resolver('Lorena',p.id,false,'Falta documentación');
 assert.equal(m.listar('Lorena').some(x=>x.id===p.id),false);
 assert.throws(()=>m.resolver('Lorena',p.id,false));
});
test('Descuento fijo, reasignación y apertura automática por hora de Guadalajara',()=>{
 const m=bandeja();assert.throws(()=>m.asignar('DESCUENTO','Paco'));
 m.asignar('MULTA','Paco');assert(m.listar('Paco').some(x=>x.tipo==='MULTA'));
 assert(!m.listar('Hugo').some(x=>x.tipo==='MULTA'));
 assert.equal(abierta('AUTO',Date.parse('2027-01-02T05:59:59Z')),false);
 assert.equal(abierta('AUTO',Date.parse('2027-01-02T06:00Z')),true);
});
