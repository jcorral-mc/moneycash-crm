export const areas={
 Inicio:[],
 Cobranza:[['Clientes activos',0],['Rutas de cobranza','g-ruta'],['Historial de visitas','g-visitas'],['Renovaciones','g-reno'],['Reactivaciones','g-react'],['Aplicar pago','pagos'],['Cuotas vencidas por fecha',2],['Jurídico',4],['Promesas de pago','PROMESAS_PAGO'],['Calendarios','CALENDARIOS'],['Créditos liquidados','LIQUIDADOS'],['Revisar saldos',6]],
 Finanzas:[['Turno de conciliación','turno'],['Estado de resultados','finanzas'],['Bancos','fin-bancos'],['Colocación','fin-col'],['Cruce de gastos','fin-cruce'],['Acreedores','fin-acreedores'],['Ensayar movimiento','fin-ensayo'],['Cuentas del corte',3],['Conciliación del corte',5],['Conciliar ensayo','pagos'],['Movimientos','MOVIMIENTOS'],['Desglose','DESGLOCE'],['Libro de bancos','LIBRO_BANCOS'],['Capitalizaciones','CAPITALIZACIONES']],
 Gestión:[['Historial de Gestión','g-hist'],['Tubería','g-tuberia'],['Mi Tubería','g-mi'],['Cotizadores','g-cot'],['Ahorro YADEA','g-ahorro'],['Mis solicitudes','g-solicitudes'],['Colocación','fin-col'],['Renovaciones','g-reno'],['Reactivaciones','g-react'],['Solicitudes del corte','SOLICITUDES_RENO'],['Refinanciamientos','REFINANCIAMIENTOS'],['Convenios jurídicos','CONVENIOS_JURIDICO'],['Pagos de convenios','PAGOS_CONVENIO']],
 Admin:[['Mi perfil y permisos','perfil'],['Panel y autorizaciones','autorizaciones'],['Consultar todas las tablas','tablas']]
};
export const etiquetas={ACREEDORES:'Acreedores',CARTERA:'Clientes',CARTERA_JURIDICO:'Jurídico',PAGOS_PENDIENTES:'Pagos registrados',COMP_BASES:'Bases de compensación',...Object.fromEntries(Object.values(areas).flat().filter(x=>/^[A-Z_]+$/.test(x[1])).map(([label,k])=>[k,label]))};
export function rango(dias){
 return dias>90?'91+':dias>60?'61–90':dias>30?'31–60':dias>15?'16–30':dias>7?'8–15':dias>0?'1–7':'';
}
export function opciones(rows,k,dia,cobro){
 const valor=d=>cobro?rango(dia-Math.floor(d.FECHA)):k==='CARTERA'?d.FRECUENCIA:k==='CARTERA_JURIDICO'?d.ESTATUS:null;
 const valores=new Set(rows.map(x=>valor(x.datos)).filter(Boolean));
 const items=cobro?['1–7','8–15','16–30','31–60','61–90','91+'].filter(x=>valores.has(x)):[...valores].sort();
 return {valor,items};
}
const fichas={
 CARTERA:['NOMBRE','SALDO','FRECUENCIA','Saldo'],CARTERA_JURIDICO:['CLIENTE','SALDO_MC','ESTATUS','Saldo MC'],
 BANCOS:['CUENTA','SALDO SISTEMA','CARTERA','Saldo sistema'],CALENDARIOS:['CLIENTE','MONTO_PUNTUAL','ESTATUS','Cuota puntual'],
 PAGOS_PENDIENTES:['CLIENTE','MONTO','ESTATUS','Importe'],DESGLOCE:['CLIENTE','PAGO','TIPO','Pago'],
 LIQUIDADOS:['CLIENTE','CAPITAL_INICIAL','TIPO','Capital inicial'],MOVIMIENTOS:['CUENTA','MONTO','TIPO','Importe'],
 CAPITALIZACIONES:['CLIENTE','MONTO','ESTATUS','Capitalización'],ACREEDORES:['NOMBRE','SALDO','FRECUENCIA','Saldo'],
 COMP_BASES:['EJECUTIVO','CARTERA_BASE','MES','Cartera base'],PAGOS_CONVENIO:['CLIENTE','MONTO','ESTATUS','Cuota'],
 REFINANCIAMIENTOS:['CLIENTE','MONTO_NUEVO','FRECUENCIA','Monto nuevo'],PROMESAS_PAGO:['CLIENTE',null,'ESTATUS','Promesa'],
 SOLICITUDES_RENO:['CLIENTE_ACTUAL','MONTO_NUEVO','TIPO','Monto solicitado'],LIBRO_BANCOS:['CUENTA','MONTO','TIPO','Importe']
};
export function camposFicha(k,titulo){
 if(k==='DESGLOCE'&&['Intereses del mes','Multas del mes'].includes(titulo))return ['CLIENTE','INTERES','TIPO',titulo==='Multas del mes'?'Multa':'Interés'];
 if(k==='CARTERA_JURIDICO'&&titulo==='Enviado a jurídico')return ['CLIENTE','CAPITAL_AL_ENVIO','ESTATUS','Capital enviado'];
 if(k==='CARTERA'&&titulo==='Colocado en cartera')return ['NOMBRE','CAPITAL','FRECUENCIA','Capital colocado'];
 if(k==='CARTERA'&&titulo==='Capital inicial vigente')return ['NOMBRE','CAPITAL','FRECUENCIA','Capital vigente'];
 return fichas[k];
}
