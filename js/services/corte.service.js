const fechas=new Set(['FECHA','VENCIMIENTO','SURTIMIENTO','FECHA_INGRESO','FECHA_PROMESA','FECHA_REG','PROX_PAGO','PROX_DILIGENCIA']);
export const pesos=v=>Number(v).toLocaleString('es-MX',{style:'currency',currency:'MXN'});
export function formato(k,v){
 if(v==null)return '—';
 if(typeof v==='number'&&fechas.has(k)&&v>=20000&&v<100000)return new Date((Math.floor(v)-25569)*86400000).toISOString().slice(0,10);
 return String(v);
}
export function diferencia(d){
 if(!(d.SALDO>0))return '';
 if(![d['SALDO CAPITAL'],d['SALDO INTERES']].every(Number.isFinite))return 'Sin desglose';
 const delta=Math.round(100*d.SALDO)-Math.round(100*d['SALDO CAPITAL'])-Math.round(100*d['SALDO INTERES']);
 return delta?pesos(delta/100):'Cuadra';
}
export async function leerBloque(corte,hoja,consulta){
 let filas=[],desde=0;
 const total=corte.conteos[hoja];
 while(filas.length<total){
  const r=await consulta(hoja,desde);
  if(r.corte!==corte.corte||!r.filas?.length)throw Error('Corte incompleto');
  for(const f of r.filas){
   if(!(f.fila>desde))throw Error('Fila repetida');
   desde=f.fila;filas.push(f);
  }
 }
 if(filas.length!==total)throw Error('Conteo distinto del origen');
 return filas;
}
