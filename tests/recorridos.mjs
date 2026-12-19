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
