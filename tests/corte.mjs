import test from 'node:test';
import assert from 'node:assert/strict';
import {diferencia,formato,leerBloque} from '../js/services/corte.service.js';
test('Fechas civiles y diferencia sin sobrescribir',()=>{
 assert.equal(formato('FECHA',25569),'1970-01-01');
 assert.equal(diferencia({SALDO:15,'SALDO CAPITAL':12,'SALDO INTERES':3}),'Cuadra');
 assert.equal(diferencia({SALDO:15}),'Sin desglose');
});
test('Consulta por fila y corte fijo con espacios en la numeración',async()=>{
 let r=await leerBloque({corte:1,conteos:{a:2}},'a',async(k,d)=>({corte:1,filas:[{fila:d+4}]}));
 assert.deepEqual(r.map(x=>x.fila),[4,8]);
});
test('Interrumpe cambios de versión, faltantes y duplicados',async()=>{
 for(const b of [{corte:2,filas:[{fila:1}]},{corte:1,filas:[]},{corte:1,filas:[{fila:1},{fila:1}]}])
 await assert.rejects(leerBloque({corte:1,conteos:{a:2}},'a',async()=>b));
});
import {contrato,nuevoCorte} from '../migracion/normalizar.mjs';
test('Sin origen jurídico no se admite una copia antigua',()=>{
 const b=nuevoCorte();
 assert.throws(()=>b('CARTERA_JURIDICO',[contrato.CARTERA_JURIDICO.slice(0,-1)]));
 assert.throws(()=>b('USUARIOS',[['clave']]));
});
test('Conserva enlace seudónimo y elimina comentarios y expediente',()=>{
 const b=nuevoCorte();
 const [a]=b('CARTERA_JURIDICO',[contrato.CARTERA_JURIDICO,['CLIENTE EJEMPLO','AGENTE',420,500,'JUICIO',null,46000,'secreto','secreto','secreto',1,'C1',400,420,'MANUAL']]);
 const [p]=b('DESGLOCE',[contrato.DESGLOCE,[46001,'BANCO LOCAL','cliente ejemplo','AGENTE',100,0,100,'JURIDICO']]);
 assert.equal(a[1],p[3]);assert.equal(a[15],'MANUAL');
 assert.doesNotMatch(JSON.stringify([a,p]),/EJEMPLO|secreto|BANCO LOCAL|AGENTE/);
});
test('No trata una categoría no reconocida como un importe',()=>{
 assert.throws(()=>nuevoCorte()('CARTERA',[contrato.CARTERA,[45000,45000,'DEMO','incorrecto']]));
});
import {modelo,analizar,fechaCorte} from '../js/services/tablero.service.js';
const cuota=(id,estado,i,pago=0)=>({datos:{ID_CREDITO:id,CLIENTE:'C1',ESTATUS:estado,INTERES:i,MONTO_PUNTUAL:i,PAGADO:pago,FECHA:45001}});
const credito={NOMBRE:'C1',SALDO:1100,'SALDO CAPITAL':1000,'SALDO INTERES':0};
test('Separa interés del calendario y diferencia de cartera',()=>{
 const a=analizar(credito,[cuota(1,'PENDIENTE',100)]);
 assert.equal(a.dif,100);assert.equal(a.coincide,true);
 assert.equal(analizar(credito,[cuota(1,'PAGADO',100,50)]).faltan,50);
});
test('Créditos diferentes, estatus desconocidos o sin calendario no generan coincidencia',()=>{
 for(const lista of [[],[cuota(1,'PENDIENTE',50),cuota(2,'PENDIENTE',50)],[cuota(1,'T123',100)]])assert.equal(analizar(credito,lista).coincide,false);
});
test('Corte de Guadalajara y cobranza por fecha sin incluir cuotas pagadas',()=>{
 const fecha='2026-12-17T05:39:16Z';
 assert.equal(fechaCorte(fecha),fechaCorte('2026-12-16T18:00:00Z'));
 const m=modelo({CARTERA:[{datos:credito}],PAGOS_PENDIENTES:[],CARTERA_JURIDICO:[],BANCOS:[],CALENDARIOS:[cuota(1,'PAGADO',10),cuota(1,'PENDIENTE',5)]},fecha);
 assert.equal(m.cobro.length,1);assert.equal(m.revision.length,1);
});
import {readFileSync} from 'node:fs';
test('Inicio y enlace anterior abren la misma cartera privada sin cargar ejemplos',()=>{
 const html=n=>readFileSync(new URL('../'+n+'.html',import.meta.url),'utf8');
 const inicio=html('index');
 assert.equal(inicio,html('corte'));
 assert.match(inicio,/js\/corte\.js/);
 assert.doesNotMatch(inicio,/js\/app\.js|Entrar al simulador/);
 assert.match(inicio,/href="\.\/simulador\.html"/);
 assert.match(html('simulador'),/js\/app\.js/);
 assert.match(html('simulador'),/connect-src 'none'/);
});
