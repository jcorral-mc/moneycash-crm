import {candado,turno} from '../js/services/turno.js'
export async function verificar(){
 let n=0
 function comprobar(ok){if(!ok)throw Error('Caso '+(n+1));n++}
 async function falla(fn){let error=false;try{await fn()}catch{error=true}comprobar(error)}
 const p={perfil:'operaciones',facultades:['conciliacion']}
 const item={fila:8,monto:100,tipo:'Cuota'}
 const r={...p,corte:3,pendientes:[item],revisados:[],ok:true}
 comprobar(candado(p,r)===1)
 comprobar(candado({...p,facultades:[]},r)===null)
 comprobar(candado({...p,perfil:'direccion'},r)===null)
 for(const dato of [null,{}, {...r,ok:false},{...r,corte:4},{...r,pendientes:null},{...r,facultades:[]},{...r,pendientes:[item,item]}]){
  const t=turno(3,async()=>dato)
  await falla(()=>t.leer())
  comprobar(t.estado().bloqueo==='error')
  await falla(()=>t.decidir(8,'validado'))
 }
 let llamadas=0
 const t=turno(3,async(id,decision)=>{
  if(!id)return r
  llamadas++
  return {...r,pendientes:[],revisados:[{...item,decision}]}
 })
 await t.leer()
 await falla(()=>t.decidir(7,'rechazado'))
 const a=t.decidir(8,'validado')
 await falla(()=>t.decidir(8,'rechazado'))
 await a
 comprobar(t.estado().bloqueo===null)
 await falla(()=>t.decidir(8,'rechazado'))
 comprobar(llamadas===1)
 let perdido=false
 const u=turno(3,async(id)=>{
  if(id){perdido=true;throw Error()}
  return perdido?{...r,pendientes:[],revisados:[{...item,decision:'rechazado'}]}:r
 })
 await u.leer()
 await falla(()=>u.decidir(8,'rechazado'))
 comprobar(u.estado().bloqueo==='error')
 await u.leer()
 comprobar(u.estado().bloqueo===null)
 return n
}
await verificar()
