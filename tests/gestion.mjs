import test from 'node:test'
import assert from 'node:assert/strict'
import {gestion,propuesta,consultar,estado} from '../js/services/gestion.service.js'
const dato={tipo:'PERSONAL',monto:10000,plazo:12,frecuencia:'QUINCENAL',via:'Renovación',ultima:'2026-12-31',adeudo:2000,ejecutivo:'Hugo',comisionValor:3}
test('renovación pasa por dos revisiones en la misma solicitud',()=>{
 const g=gestion(),p=g.crear(dato),id=p.solicitud.id
 assert.equal(p.q.recibe,7700)
 assert.throws(()=>g.panel.resolver('Lorena',id,true))
 g.panel.modo('PAUSADA',0)
 g.panel.resolver('Hugo',id,true)
 assert.throws(()=>g.panel.resolver('Lorena',id,true))
 assert.throws(()=>g.avanzar(p,'ADMIN','Información'))
 g.panel.modo('ABIERTA',1)
 g.panel.resolver('Lorena',id,true)
 assert.equal(estado(p),'Información')
 assert.throws(()=>g.panel.resolver('Lorena',id,true))
 assert.equal(g.filas.length,1)
})
test('reactivación rechazada queda cerrada',()=>{
 const g=gestion(),p=g.crear({...dato,via:'Reactivación',adeudo:0})
 g.panel.resolver('Hugo',p.solicitud.id,false,'Falta documentación')
 assert.equal(estado(p),'Rechazada')
 assert.throws(()=>g.avanzar(p,'ADMIN','Rechazada'))
})
test('perfiles, correcciones, documentos y surtido único',()=>{
 const g=gestion(),d={...dato,via:'Nuevo',adeudo:0}
 g.panel.modo('PAUSADA',0)
 assert.throws(()=>g.crear(d))
 g.panel.modo('ABIERTA',1)
 const p=g.crear(d)
 for(const e of ['Información','Evaluación','Expediente','Documentación','Esperando documentos'])g.avanzar(p,'ADMIN',e)
 assert.throws(()=>g.avanzar(p,'EJECUTIVO','Validación Jurídica'))
 g.avanzar(p,'JURIDICO','Validación Jurídica','Corregir')
 for(const e of ['Expediente','Validación Jurídica','Visita Domiciliaria'])g.avanzar(p,'ADMIN',e)
 assert.throws(()=>g.avanzar(p,'PACO','Integración de expediente'))
 assert.throws(()=>g.avanzar(p,'VANESSA','Integración de expediente'))
 g.avanzar(p,'VANESSA','Integración de expediente','Avanzar',{banco:true,titular:true,destino:'Cuenta'})
 assert.throws(()=>g.avanzar(p,'PACO','Listo para Surtir'))
 g.avanzar(p,'PACO','Listo para Surtir','Avanzar',{comprobante:'PDF'})
 assert.equal(estado(p),'Surtido')
 assert.throws(()=>g.avanzar(p,'ADMIN','Surtido'))
})
test('Yadea V7 sin seguro, mes cuatro sustituye la cuota',()=>{
 const q=propuesta({...dato,via:'Nuevo',tipo:'YADEA',monto:36000,seguro:0,adeudo:0})
 assert.equal(q.tabla[2].liquidar,null)
 assert.equal(q.tabla[3].liquidar,29880)
 assert.equal(q.tabla[3].ahorro,23040)
 assert.equal(q.tabla[11].liquidar,null)
 assert.throws(()=>propuesta({...dato,via:'Nuevo',tipo:'YADEA',monto:50000,seguro:1,adeudo:0}))
})
test('no confundir saldo vacío con liquidación ni mezclar calendarios',()=>{
 const b={CARTERA:[null,100,0,-1].map((SALDO,i)=>({datos:{NOMBRE:'C'+i,SALDO}})),CALENDARIOS:[1,2].map(ID_CREDITO=>({datos:{CLIENTE:'C1',ID_CREDITO,FECHA:46000}}))}
 assert.equal(consultar(b,true).length,2)
 assert.equal(consultar(b,false)[0].ultima,null)
})
import {verGestion} from '../js/views/gestion.view.js'
import {panelPrueba} from '../js/views/panel.view.js'
test('navegación desde cotizador hasta surtido, panel y vista de consulta',t=>{
 class Elemento{
  constructor(tag,text){this.tag=tag;this.textContent=text;this.children=[]}
  get valueAsNumber(){return Number(this.value)} get options(){return this.children}
  append(...a){for(const c of a)c.parentElement=this;this.children.push(...a)}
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
 const root=new Elemento('main'),g=gestion(),base={CARTERA:[],CALENDARIOS:[]}
 const ir=(k,u)=>k==='autorizaciones'?panelPrueba(root,g.panel,u,()=>ir('g-tuberia')):verGestion(root,g,base,new Map(),k,ir)
 ir('g-reno')
 for(const x of ['Cotizar con datos de ejemplo','Solicitar revisión de prueba','Revisar como Hugo','Dar visto bueno','Panel'])root.click(x)
 const select=root.nodos().find(n=>n.tag==='select')
 select.value='ABIERTA';select.onchange()
 for(const x of ['Lorena','Aprobar','Ver seguimiento en Gestión','Empezar proceso','Continuar a Expediente','Continuar a Documentación','Solicitar documentos','Simular recepción de documentos','Aprobar expediente','Aprobar visita' ])root.click(x)
 function elegir(nombre,v){
  const l=root.nodos().find(n=>n.tag==='label'&&n.textContent===nombre),s=l.children[0]
  s.value=v;s.onchange?.();l.parentElement.onchange?.()
 }
 elegir('Banco','Banco de prueba');elegir('Titular','Titular de prueba');elegir('Destino','CLABE')
 root.click('Liberar expediente');elegir('Comprobante ficticio','PDF');root.click('Simular surtido');root.click('Mi Tubería')
 assert.match(root.textos(),/Surtido/);assert.doesNotMatch(root.textos(),/Nueva cotización|Panel de pruebas/)
 root.click('Cotizadores')
 const tipo=root.nodos().filter(n=>n.tag==='select')[1]
 for(const x of ['YADEA','EQUIPO','RENTA','PERSONAL','AMERICANO','GOBIERNO','CONVENIO']){
  tipo.value=x;tipo.onchange();assert.match(root.textos(),/Crear prospecto de prueba/)
 }
 root.click('Crear prospecto de prueba');root.click('Mi Tubería')
 assert.doesNotMatch(root.textos(),/Empezar proceso/)
 root.click('Reactivaciones');assert.match(root.textos(),/Solo consulta/)
})
