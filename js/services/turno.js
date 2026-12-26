// Operaciones corresponde al turno individual de conciliación. El servidor valida la sesión.
export function candado(p,r){
 if(p?.perfil!=='operaciones'||!p.facultades?.includes('conciliacion'))return null
 if(r?.ok!==true||!Array.isArray(r.pendientes))return 'error'
 return r.pendientes.length||null
}
export function turno(corte,rpc){
 let datos=null,ocupado=false
 const perfil={perfil:'operaciones',facultades:['conciliacion']}
 function estado(){return {datos,ocupado,bloqueo:candado(perfil,datos)}}
 async function ejecutar(fila,decision){
  if(ocupado)throw Error('Revisión en curso')
  if(fila!==null&&(!datos?.pendientes.some(x=>x.fila===fila)||!['validado','rechazado'].includes(decision)))throw Error('Revisa la lista')
  ocupado=true
  datos=null
  try{
   const r=await rpc(fila,decision)
   if(r?.corte!==corte||!['direccion','operaciones'].includes(r.perfil)||!Array.isArray(r.facultades)||!r.facultades.includes('conciliacion')||
    candado(perfil,r)==='error'||!Array.isArray(r.revisados))throw Error('Respuesta incompleta')
   const filas=[...r.pendientes,...r.revisados]
   if(new Set(filas.map(x=>x.fila)).size!==filas.length||filas.some(x=>!Number.isInteger(x.fila)||x.fila<2||!Number.isFinite(x.monto))||
    r.revisados.some(x=>!['validado','rechazado'].includes(x.decision))||
    fila!==null&&!r.revisados.some(x=>x.fila===fila&&x.decision===decision))throw Error('Verifica la operación')
   datos=r
  }finally{ocupado=false}
 }
 return {estado,leer:()=>ejecutar(null,null),decidir:(id,d)=>ejecutar(id,d)}
}
