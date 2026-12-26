export function cent(v){return Number.isFinite(v)?Math.round(100*v):0}
export function sumar(rows,key){return rows.reduce((acc,r)=>acc+cent(r.datos[key]),0)/100}
export function agrupar(rows,k){
 const by=new Map();
 for(const r of rows){const id=r.datos[k];if(!id)continue;if(!by.has(id))by.set(id,[]);by.get(id).push(r)}
 return by;
}
export function analizar(c,cal){
 const cap=c['SALDO CAPITAL'],interes=c['SALDO INTERES'];
 const dif=[c.SALDO,cap,interes].every(Number.isFinite)?(cent(c.SALDO)-cent(cap)-cent(interes))/100:null;
 const ids=new Set(cal.map(r=>r.datos.ID_CREDITO));
 const seguro=ids.size===1&&!!cal[0]?.datos.ID_CREDITO;
 const pendientes=cal.filter(r=>estadoCuota(r.datos.ESTATUS)==='PENDIENTE');
 const incierto=cal.some(r=>!['PENDIENTE','PAGADO'].includes(estadoCuota(r.datos.ESTATUS))||!Number.isFinite(r.datos.INTERES));
 const int=seguro&&!incierto?sumar(pendientes,'INTERES'):null;
 const parciales=cal.filter(({datos:r})=>r.ESTATUS==='PAGADO'&&Number.isFinite(r.PAGADO)&&r.MONTO_PUNTUAL>r.PAGADO);
 const faltan=parciales.reduce((s,{datos:r})=>s+cent(r.MONTO_PUNTUAL)-cent(r.PAGADO),0)/100;
 return {dif,seguro,int,parciales,faltan,coincide:int!==null&&dif!==null&&cent(int)===cent(c.SALDO)-cent(cap)};
}
export function fechaCorte(stamp){
 const a=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(stamp));
 const d=Object.fromEntries(a.map(x=>[x.type,x.value]));
 return Date.UTC(+d.year,+d.month-1,+d.day)/86400000+25569;
}
export function modelo(base,fecha){
 const activos=base.CARTERA.filter(r=>r.datos.SALDO>0);
 const calendario=agrupar(base.CALENDARIOS,'CLIENTE'),clientes=agrupar(activos,'NOMBRE');
 const revision=activos.filter(({datos:c})=>{
 const v=analizar(c,[]).dif;return v===null||Math.abs(v)>.01});
 const dudosos=new Set(),sinVinculo=[];
 for(const f of activos){
  const id=f.datos.NOMBRE,cal=calendario.get(id)||[],ids=new Set(cal.map(x=>x.datos.ID_CREDITO));
  const motivo=clientes.get(id)?.length!==1?'Cliente sin vínculo único':!cal.length?'Sin calendario':ids.size>1?'Varios calendarios':!cal[0].datos.ID_CREDITO?'Sin identificador':'';
  if(motivo){dudosos.add(id);sinVinculo.push({...f,motivo})}
 }
 const dia=fechaCorte(fecha);
 const cobro=base.CALENDARIOS.filter(({datos:r})=>!dudosos.has(r.CLIENTE)&&clientes.get(r.CLIENTE)?.length===1&&estadoCuota(r.ESTATUS)==='PENDIENTE'&&Number.isFinite(r.FECHA)&&r.FECHA<dia&&r.MONTO_PUNTUAL>(r.PAGADO??0)).sort((a,b)=>a.datos.FECHA-b.datos.FECHA);
 const pendientes=base.PAGOS_PENDIENTES.filter(r=>estadoCuota(r.datos.ESTATUS)==='PENDIENTE');
 const juridico=base.CARTERA_JURIDICO.filter(r=>r.datos.SALDO_MC>0);
 return {activos,calendario,clientes,revision,sinVinculo,cobro,pendientes,juridico,bancos:base.BANCOS};
}

// Códigos específicos del corte 2. Nunca extrapolar a otros cortes.
export function traducirCalendario(filas,info){
 if(info.corte!==2||Date.parse(info.fecha)!==Date.parse('2026-12-17T20:22:47.076Z'))return filas;
 const tipos=new Map([['T100423','PAGADO (MÍNIMO)'],['T100424','PENDIENTE (EXT MÍNIMO)'],['T100500','PAGADO (CAPITALIZADO)']]);
 return filas.map(f=>tipos.has(f.datos.ESTATUS)?{...f,datos:{...f.datos,ESTATUS:tipos.get(f.datos.ESTATUS)}}:f);
}
export function estadoCuota(x){
 if(['PAGADO (MÍNIMO)','PAGADO (CAPITALIZADO)'].includes(x))return 'PAGADO';
 return x==='PENDIENTE (EXT MÍNIMO)'?'PENDIENTE':x;
}
