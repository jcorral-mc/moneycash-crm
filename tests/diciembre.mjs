import test from 'node:test'
import assert from 'node:assert/strict'
import {gestion,estado,propuesta} from '../js/services/gestion.service.js'
import {ahorro,banco,decision,calendario,periodo} from '../js/services/reglas25.js'
const d={via:'Nuevo',tipo:'YADEA',ejecutivo:'Hugo',monto:33000,plazo:12}
for(const plazo of [12,15,18])test('YADEA V7 · '+plazo,()=>{
 const q=propuesta({...d,plazo})
 assert.equal(q.eng,6500);assert.equal(q.tabla.length,plazo)
 assert.equal(q.total,33000+2640*plazo+(plazo>12?2000:0))
 assert.equal(q.tabla.reduce((s,x)=>s+Math.round(x.pago*100),0),q.total*100)
 assert.equal(q.tabla[2].liquidar,null);assert.equal(q.tabla.at(-1).liquidar,null)
 if(plazo>12)assert.equal(q.tabla[11].liquidar,Math.round((33000-33000*11/plazo+4640)*100)/100)
 assert.equal(calendario(q,'2026-12-25')[11].pago,q.tabla[11].pago)
})
test('ahorro configurado en 15 mil km anuales',()=>{
 assert.equal(ahorro(1250).ahorro,14300);assert.throws(()=>ahorro(5001))
})
test('rechazar banco inválido, impedir surtir saldo pendiente y convertir liquidado',()=>{
 assert.throws(()=>banco({banco:'Prueba',titular:'',cuenta:'000000'}))
 assert.throws(()=>banco({banco:'Prueba',titular:'Prueba',clabe:'123'}))
 assert.throws(()=>decision('Reactivación',0,100))
 assert.equal(decision('Renovación',50,0).via,'Reactivación')
 assert.equal(decision('Renovación',50,49.99).cambio,true)
})
test('fecha de última cuota vigente',()=>{
 assert.equal(periodo('2026-11-30','2026-12'),false)
 assert.equal(periodo('2026-12-31','2026-12'),true)
 assert.equal(periodo(null,'2027-01'),false)
 assert.equal(periodo('2027-02-28','2027-01'),true)
})
test('solo Hugo resuelve reactivación y se conserva tras recargar',()=>{
 const g=gestion();g.panel.modo('ABIERTA',0)
 const p=g.crear({...d,tipo:'PERSONAL',via:'Reactivación',frecuencia:'QUINCENAL'})
 assert.throws(()=>g.panel.resolver('Lorena',p.solicitud.id,true))
 assert.throws(()=>g.panel.resolver('Hugo',p.solicitud.id,false))
 g.panel.resolver('Hugo',p.solicitud.id,true)
 const h=gestion(JSON.parse(JSON.stringify(g.exportar())))
 assert.equal(estado(h.filas[0]),'Información')
 assert.throws(()=>h.panel.resolver('Hugo',p.solicitud.id,true))
})
import {turno,operar} from '../js/services/ruta25.js'
import {sincronizar} from '../js/services/reglas25.js'
test('ruta respeta horarios y sábado',()=>{
 assert.equal(turno('2026-12-26','14:00').abierta,false)
 assert.equal(turno('2026-12-27','09:01').abierta,false)
 assert.equal(turno('2026-12-26','09:05').cupo,5)
 assert.equal(turno('2026-12-25','09:06').tarde,true)
})
test('ruta con faltantes, evidencia, autorización y cierre único',()=>{
 const c={},dia='2026-12-26',op=(rol,a,d={})=>operar(c,dia,rol,a,d)
 op('Hugo','Asignar',{tipo:'Verificación'})
 assert.throws(()=>op('Eduardo','Iniciar'))
 op('Paco','Autorizar faltantes')
 op('Eduardo','Iniciar')
 assert.throws(()=>op('Eduardo','Visitar',{i:0,foto:true}))
 assert.throws(()=>op('Hugo','Cerrar'))
 op('Eduardo','Visitar',{i:0,foto:true,gps:true})
 op('Eduardo','Finalizar')
 assert.throws(()=>op('Paco','Cerrar'))
 op('Hugo','Cerrar')
 assert.throws(()=>op('Hugo','Cerrar'))
})
test('las escrituras se serializan y se detienen ante conflicto',async()=>{
 const revs=[],log=[],guardar=sincronizar(0,async v=>{revs.push(v);if(v)throw Error();return {rev:1}},x=>log.push(x))
 await Promise.all([guardar({}),guardar({}),guardar({})])
 assert.deepEqual(revs,[0,1]);assert.match(log.at(-1),/sin guardar/)
})
test('abono acordado sin redistribuir redondeos y medio pago de Script',()=>{
 const q=propuesta({...d,tipo:'PERSONAL',via:'Renovación',adeudo:2000,monto:10000,frecuencia:'QUINCENAL',financiar:true})
 const a=calendario(q,'2026-12-25')
 assert.equal(a.length,12);assert.equal(a.at(-1).pago,1409)
 const b=calendario(q,'2026-12-05')
 assert.equal(b.length,13);assert.equal(b[0].pago,705);assert.equal(b.at(-1).pago,705)
})
test('el calendario americano no duplica capital al liquidar',()=>{
 const q=propuesta({...d,tipo:'AMERICANO',monto:50000,frecuencia:'MENSUAL',plazo:6})
 const a=calendario(q,'2026-12-25')
 assert.equal(a.at(-1).pago,5000);assert.equal(a.at(-1).capitalFinal,50000)
})
import {caducada,encuesta,documentos} from '../js/services/expediente25.js'
test('vigencia de ocho días únicamente antes de visita',()=>{
 const p={inicio:1000}
 assert.equal(caducada(p,'Evaluación',1000+8*86400000-1),false)
 assert.equal(caducada(p,'Validación Jurídica',1000+8*86400000),true)
 assert.equal(caducada(p,'Visita Domiciliaria',1000+8*86400000),false)
})
test('cuestionario sintético y lista de documentos sin datos libres',()=>{
 assert.throws(()=>encuesta({}))
 const a=encuesta()
 assert.equal(Object.keys(a).length,20)
 assert.throws(()=>encuesta({...a,colonia:'Dato externo'}))
 assert.equal(documentos.length,12)
})
test('reanudación tras primer visto y cambio de saldo antes de surtir',()=>{
 const g=gestion();g.panel.modo('ABIERTA',0)
 const p=g.crear({...d,via:'Renovación',adeudo:2000,ultima:'2026-12-31',tipo:'PERSONAL',frecuencia:'QUINCENAL'})
 g.panel.resolver('Hugo',p.solicitud.id,true)
 const h=gestion(structuredClone(g.exportar())),u=h.filas[0]
 h.panel.resolver('Lorena',u.solicitud.id,true)
 assert.equal(estado(u),'Información')
 for(const e of ['Información','Evaluación','Expediente','Documentación','Esperando documentos','Validación Jurídica','Visita Domiciliaria'])h.avanzar(u,'ADMIN',e)
 h.avanzar(u,'VANESSA','Integración de expediente','Avanzar',{banco:true,titular:true,destino:'CLABE'})
 const surtir=op=>h.avanzar(u,'PACO','Listo para Surtir','Avanzar',op)
 assert.throws(()=>surtir({saldo:0,comprobante:'PDF'}))
 assert.throws(()=>surtir({saldo:0,confirmado:true}))
 surtir({saldo:0,confirmado:true,comprobante:'PDF'})
 assert.equal(u.surtido.via,'Reactivación')
 assert.equal(u.surtido.neto,u.q.deposito)
 assert.throws(()=>surtir({saldo:0,confirmado:true,comprobante:'PDF'}))
})
import {indicadores} from '../js/services/indicadores25.js'
test('separación de historia, visibilidad por ejecutivo y filtros por mes',()=>{
 const base={grupos:[['Tubería','2026-11','Surtidos','Hugo','PERSONAL',2],['Tubería','2026-12','Surtidos','Paco','PERSONAL',4],['Visitas','2026-12','REALIZADA','Todos','COBRANZA',7]]}
 assert.equal(indicadores(base,'Tubería').total,6)
 assert.equal(indicadores(base,'Tubería','2026-12','Hugo').total,0)
 assert.equal(indicadores(base,'Visitas','2026-12').total,7)
 assert.throws(()=>indicadores(null,'Tubería'))
})
