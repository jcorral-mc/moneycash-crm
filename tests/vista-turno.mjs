import test from 'node:test'
import assert from 'node:assert/strict'
import {verTurno,verPerfil} from '../js/views/turno.view.js'
class Nodo{
 constructor(tag){this.tag=tag;this.children=[]}
 setAttribute(k,v){this[k]=v}
 replaceChildren(...nodes){this.children=nodes}
 append(...nodes){this.children.push(...nodes)}
 lista(){return [this,...this.children.flatMap(c=>c.lista())]}
 buscar(t){return this.lista().find(x=>x.textContent?.includes(t))}
 click(t){const b=this.lista().find(x=>x.tag==='button'&&x.textContent===t);assert.ok(b,t);return b.onclick()}
}
globalThis.document={createElement:tag=>new Nodo(tag)}
const p={perfil:'operaciones',facultades:['conciliacion'],corte:3}
const item={fila:21,monto:890.1,fecha:45320,tipo:'Cuota'}
const r={...p,ok:true,pendientes:[item],revisados:[]}
test('Sin facultad no hay petición ni acceso al corte',async()=>{
 const root=new Nodo()
 let n=0
 await verTurno(root,{...p,facultades:[]},()=>n++)
 assert.equal(n,0)
 assert.ok(root.buscar('no tiene permiso'))
})
test('Dirección entra por su perfil y puede cerrar la vista sin decidir',async()=>{
 const root=new Nodo(),dir={...p,perfil:'direccion'}
 let salio=false
 verPerfil(root,dir,()=>verTurno(root,dir,async()=>({...r,perfil:'direccion'}),()=>salio=true))
 await root.click('Abrir turno de conciliación')
 root.click('Validar')
 root.click('Cancelar')
 assert.ok(root.buscar('Validar'))
 root.click('Salir de la vista del turno')
 assert.equal(salio,true)
})
for(const [boton,confirmar,estado] of [['Validar','validación','validado'],['Rechazar','rechazo','rechazado']]){
 test('Turno limitado · '+estado+' con reintento tras error',async()=>{
  const root=new Nodo()
  let intentos=0,escrituras=0
  await verTurno(root,p,async(fila,decision)=>{
   if(++intentos===1)throw Error()
   if(!fila)return r
   escrituras++
   assert.equal(fila,21)
   assert.equal(decision,estado)
   return {...r,pendientes:[],revisados:[{...item,decision,momento:'2026-12-26T10:00:00Z'}]}
  })
  assert.ok(root.buscar('Turno bloqueado'))
  assert.ok(!root.buscar('Salir de la vista'))
  await root.click('Volver a consultar')
  assert.ok(root.buscar('Inicio bloqueado'))
  root.click(boton)
  root.click('Cancelar')
  assert.equal(escrituras,0)
  root.click(boton)
  await root.click('Confirmar '+confirmar)
  assert.equal(escrituras,1)
  assert.ok(root.buscar('Sin pendientes'))
  assert.ok(root.buscar(estado))
  assert.ok(!root.buscar('Confirmar'))
 })
}
