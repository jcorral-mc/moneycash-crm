import {getPreguntas,validarEvaluacion} from './evaluacion.service.js'
export const documentos=['Identificación oficial','Comprobante de domicilio reciente','Arraigo de dos años','Predial o boleta registral','Firma de familiar directo o cónyuge','Firma de aval','Licencia municipal','Tarjetón institucional','Últimos tres recibos de nómina','Domicilio a nombre del titular','Renovación de pagaré','Documentos de referencia']
export const preguntas=getPreguntas().map(x=>({...x,opciones:x.opciones||(x.tipo==='sino'?['Sí','No']:x.key==='colonia'?['Zona ficticia A','Zona ficticia B']:['1000','2000','3000'])}))
export function encuesta(datos){
 const a=datos??Object.fromEntries(preguntas.map(x=>[x.key,x.opciones[0]]))
 if(!validarEvaluacion(a).completa||preguntas.some(x=>!x.opciones.includes(a[x.key])))throw Error('Completa la encuesta de prueba.')
 return Object.fromEntries(preguntas.map(x=>[x.key,a[x.key]]))
}
export function caducada(p,etapa,ahora=Date.now()){
 return Number.isFinite(p.inicio)&&ahora-p.inicio>=8*86400000&&['Información','Evaluación','Expediente','Documentación','Esperando documentos','Validación Jurídica'].includes(etapa)
}
