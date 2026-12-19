// Modelo de comparación. No otorga permisos ni modifica solicitudes.
export const tiposPanel=Object.freeze(['DESCUENTO','MULTA','MULTA_NEG','CAPITALIZACION','COMBINACION','EXTRAORDINARIO','TRANSFERENCIA','INGRESO DIRECTO','SALIDA DIRECTA','CAPITAL ACREEDOR','AJUSTE DE CUENTA','REFINANCIAMIENTO']);
export function pendientesPara(items,asignaciones,usuario){
 if(!usuario)return [];
 return items.filter(x=>x.raw?.estatus==='PENDIENTE'&&tiposPanel.includes(x.tipo)
 &&Array.isArray(asignaciones?.[x.tipo])&&asignaciones[x.tipo].includes(usuario));
}
// Solo para solicitudes que Script identifica como dobles. No decide la elegibilidad.
export function siguienteRevision(s,orden){
 if(!s.doble||s.estatus!=='PENDIENTE')return null;
 if(!Array.isArray(orden)||orden.length!==2||!orden.every(x=>typeof x==='string'&&x.trim())||orden[0]===orden[1])throw Error('Revisores inválidos');
 const vistos=s.vistos??[];
 if(!Array.isArray(vistos)||vistos.length>2||vistos.some((id,i)=>id!==orden[i]))throw Error('Secuencia inconsistente');
 return orden[vistos.length]??null;
}
export function registrarVisto(s,orden,actor){
 if(!actor||siguienteRevision(s,orden)!==actor)throw Error('Fuera de turno');
 return {...s,vistos:[...(s.vistos??[]),actor]};
}
