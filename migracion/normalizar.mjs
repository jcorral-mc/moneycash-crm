// Solo para un proceso privado. Una instancia por versión de hoja.
export const contrato={
 "CARTERA": [
  "VENCIMIENTO",
  "SURTIMIENTO",
  "NOMBRE",
  "CAPITAL",
  "PG CAP",
  "PG INT",
  "INTERES",
  "% INT",
  "% CAP",
  "PAGOS",
  "ABONO",
  "IMPUNTUAL",
  "FRECUENCIA",
  "EJECUTIVO",
  "SALDO",
  "SALDO CAPITAL",
  "SALDO INTERES",
  "TASA"
 ],
 "CALENDARIOS": [
  "ID_CREDITO",
  "CLIENTE",
  "N_PAGO",
  "FECHA",
  "MONTO_PUNTUAL",
  "MONTO_IMPUNTUAL",
  "CAPITAL",
  "INTERES",
  "PAGADO",
  "ESTATUS"
 ],
 "CARTERA_JURIDICO": [
  "CLIENTE",
  "EJECUTIVO",
  "SALDO_MC",
  "SALDO_DEMANDA",
  "ESTATUS",
  "PROX_DILIGENCIA",
  "FECHA_INGRESO",
  "PAGOS_JSON",
  "COMENT_COBRANZA_JSON",
  "EXPEDIENTE",
  "JUZ",
  "CARTERA",
  "CAPITAL_AL_ENVIO",
  "SALDO_AL_ENVIO",
  "ORIGEN"
 ],
 "LIQUIDADOS": [
  "FECHA",
  "CLIENTE",
  "EJECUTIVO",
  "CAPITAL_INICIAL",
  "SALDO_AL_LIQUIDAR",
  "TIPO",
  "CARTERA"
 ],
 "DESGLOCE": [
  "FECHA",
  "BANCO",
  "CLIENTE",
  "EJECUTIVO",
  "PAGO",
  "CAPITAL",
  "INTERES",
  "TIPO"
 ],
 "MOVIMIENTOS": [
  "FECHA",
  "TIPO",
  "CUENTA",
  "MONTO",
  "CONCEPTO",
  "SUBCONCEPTO",
  "REGISTRO",
  "COMENT JC",
  "CARTERA"
 ],
 "BANCOS": [
  "CUENTA",
  "SALDO INICIAL",
  "INGRESOS",
  "EGRESOS",
  "SALDO SISTEMA",
  "CARTERA"
 ],
 "PAGOS_PENDIENTES": [
  "ID",
  "FECHA",
  "CLIENTE",
  "EJECUTIVO",
  "CUENTA",
  "MONTO",
  "TIPO",
  "CAPITAL",
  "INTERES",
  "ESTATUS",
  "REGISTRO"
 ],
 "CAPITALIZACIONES": [
  "FECHA",
  "SOLICITA",
  "CLIENTE",
  "MONTO",
  "CAP_ANTES",
  "CAP_DESPUES",
  "VEZ",
  "ESTATUS",
  "RESUELVE"
 ],
 "ACREEDORES": [
  "ID",
  "NOMBRE",
  "TIPO",
  "MONTO_DEBO",
  "PCT_INTERES",
  "FRECUENCIA",
  "PROX_PAGO",
  "SALDO",
  "NOTAS",
  "ACTIVO"
 ],
 "COMP_BASES": [
  "EJECUTIVO",
  "ANIO",
  "MES",
  "CARTERA_BASE",
  "AJUSTE",
  "META_MANUAL"
 ],
 "CONVENIOS_JURIDICO": [
  "CLIENTE",
  "FECHA",
  "MONTO_ACORDADO",
  "NUM_PAGOS",
  "AUTOR",
  "ESTATUS"
 ],
 "PAGOS_CONVENIO": [
  "CLIENTE",
  "N_PAGO",
  "FECHA",
  "MONTO",
  "PAGADO",
  "ESTATUS"
 ],
 "REFINANCIAMIENTOS": [
  "FECHA",
  "CLIENTE",
  "SALDO_ANTERIOR",
  "MONTO_NUEVO",
  "FRECUENCIA",
  "NUM_PAGOS",
  "AUTORIZADO_POR"
 ],
 "PROMESAS_PAGO": [
  "CLIENTE",
  "FECHA_PROMESA",
  "ENCARGADO",
  "REGISTRO_POR",
  "FECHA_REG",
  "ESTATUS",
  "AVISADO"
 ],
 "SOLICITUDES_RENO": [
  "FECHA",
  "TIPO",
  "CLIENTE_ACTUAL",
  "EJECUTIVO",
  "SALDO_ACTUAL",
  "CAPITAL",
  "MONTO_NUEVO",
  "PLAZO",
  "FRECUENCIA",
  "SOLICITANTE",
  "ESTATUS",
  "NOTAS"
 ],
 "LIBRO_BANCOS": [
  "FECHA",
  "TIPO",
  "CUENTA",
  "MONTO",
  "CONCEPTO",
  "ORIGEN",
  "OBSERVACION"
 ]
};
export function nuevoCorte(){
 const codes=new Map(),unk={};
 function id(p,x){let k=p+'|'+x;if(!codes.has(k))codes.set(k,p+(100001+codes.size));return codes.get(k)}
 function safe(t,h,x){
 if(x===''||x==null)return null;
 let v=String(x).trim().toUpperCase().replace(/\s+/g,' ');
 if(!v)return null;if(/^\$\s*-$/.test(v))return 0;
 if(['CLIENTE','CLIENTE_ACTUAL','NOMBRE'].includes(h))return id(t==='ACREEDORES'?'F':'C',v);
 if(['EJECUTIVO','SOLICITA','ENCARGADO','SOLICITANTE','AUTOR','RESUELVE','AUTORIZADO_POR','REGISTRO_POR'].includes(h))return ['JURIDICO','APERTURA','RENOVACION'].includes(v)?v:id('E',v);
 if(['BANCO','CUENTA'].includes(h))return id('B',v);
 if(['ID','ID_CREDITO'].includes(h))return id('I',String(x));
 if(['REGISTRO','OBSERVACION','NOTAS','COMENT JC','EXPEDIENTE','JUZ','PAGOS_JSON','COMENT_COBRANZA_JSON','CONCEPTO','SUBCONCEPTO'].includes(h))return null;
 if(t==="CONVENIOS_JURIDICO"&&["AUTOR","NUM_PAGOS"].includes(h))return null;if(typeof x==='boolean')return x;
 if(typeof x==='number'&&Math.abs(x)<1e10)return x;
 if(/^(FRECUENCIA|TIPO|ESTATUS|ORIGEN|CARTERA|ACTIVO|AVISADO)$/.test(h)){
 if(/^(?:MANUAL|SUGERIDO|OTRO|COMBO|PAGO|ABONO_CAPITAL|LIQUIDACION|CAPITALIZACION_CAP|CAPITALIZACION_INT|APROBADA|INGRESO|EGRESO|SURTIMIENTO|MOVIMIENTO|INGRESO DIRECTO|REVERSO|TRANSFERENCIA|SALIDA DIRECTA|CAPITALIZACION|C[12]|CARTERA [12]|JURIDICO|SEMANAL|QUINCENAL|AMERICANO|MENSUAL|PAGADO|PENDIENTE|APLICADO|CANCELADO|RECHAZADO|APROBADO|PARCIAL|LIQUIDADO|VENCIDO|ACTIVO|NORMAL|REGULAR|MULTA|MINIMO|APERTURA|LIQUIDAR|RENOVACION|REACTIVACION|REFINANCIAMIENTO|AM_[A-Z_]+|PRONTO PAGO|PRONTO_PAGO|ABONO|CONVENIO|JUICIO|SIN PRESENTAR|SIN ASIGNAR|POR PRESENTAR|DEMANDA PRESENTADA|ESPERANDO FECHA|NO LOCALIZADO|BUSQUEDA|DILIGENCIA PROXIMA|TERMINADO|VIGENTE|NOMINA|INTERESES|GASTOS FIJOS|GASTOS VARIOS|DILIGENCIAS|ENTRADAS EXTRAORDINARIAS|SALIDA DE CAPITAL|SI|NO)$/.test(v))return v;
 return id('T',v)}
 if(/^-?\d{1,9}(\.\d+)?$/.test(v))return Number(v);
 let f=v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(f)return Date.UTC(+f[3],f[2]-1,+f[1])/86400000+25569;
 unk[t+'.'+h]=(unk[t+'.'+h]||0)+1;return null
 }

 return function bloque(k,matriz,inicio=1){
  if(!Object.hasOwn(contrato,k))throw Error('Sección no permitida');
  const hd=contrato[k];
  if(JSON.stringify(matriz[0])!==JSON.stringify(hd))throw Error('Encabezado de '+k+' incompatible');
  const rows=[];
  for(let i=1;i<matriz.length;i++){
    if(k==='BANCOS'&&i+inicio>=30)break;
    const valores=hd.map((h,j)=>safe(k,h,matriz[i][j]));
    if(valores.every(v=>v==null))continue;
    if(k==='BANCOS'&&(!valores[0]||typeof valores[4]!=='number'))continue;
    rows.push([i+inicio,...valores]);
  }
  if(Object.keys(unk).length)throw Error('Revisar tipos de '+Object.keys(unk).join(', '));
  return rows;
 };
}
