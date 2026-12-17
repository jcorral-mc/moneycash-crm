// Corte de fin de mes, con fecha civil de Guadalajara.
export function fechaLocal(){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
 return p.year+'-'+p.month+'-'+p.day;
}
export function pronto(c,cal,pend=[],hoy=fechaLocal()){
 if(c.frecuencia!=='QUINCENAL'||c.tipo==='AMERICANO'||pend.length||!/^\d{4}-\d{2}-\d{2}$/.test(hoy))return null;
 const [y,m,d]=hoy.split('-').map(Number), fin=new Date(Date.UTC(y,m,0)).getUTCDate();
 if(d<fin-3||d>=fin)return null;
 const pago=cal.filter(x=>!String(x.estatus).startsWith('PAGADO')).sort((a,b)=>a.n_pago-b.n_pago)[0];
 if(!pago||pago.fecha!==hoy.slice(0,8)+fin||Number(pago.pagado)||Number(pago.multa))return null;
 const capital=Number(pago.capital), bruto=Number(pago.interes), cuota=Number(pago.monto_puntual);
 if(!(bruto>0&&capital>=0&&Math.abs(capital+bruto-cuota)<0.005))return null;
 const interes=Math.round(bruto*90)/100;
 return {capital,interes,monto:Math.round((capital+interes)*100)/100,pago,cuota};
}
