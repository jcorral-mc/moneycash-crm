// Corte de fin de mes, con fecha civil de Guadalajara.
export function fechaLocal(){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
 return p.year+'-'+p.month+'-'+p.day;
}
export function pronto(c,cal,pend=[],hoy=fechaLocal()){
 if(c.frecuencia!=='QUINCENAL'||c.tipo==='AMERICANO'||hoy<'2026-12-01'||!/^\d{4}-\d{2}-\d{2}$/.test(hoy))return null;
 const [y,m,d]=hoy.split('-').map(Number), fin=new Date(Date.UTC(y,m,0)).getUTCDate();
 if(d<fin-3||d>=fin)return null;
 const cierre=hoy.slice(0,8)+fin;
 const abiertos=cal.filter(x=>!String(x.estatus).toUpperCase().includes('PAGADO'));
 const vencen=abiertos.filter(x=>x.fecha===cierre);
 if(vencen.length!==1)return null;
 const pago=vencen[0];
 if(!String(pago.id_credito||'').trim()||!(pago.n_pago>0)||Number(pago.pagado)||pend.some(x=>+x.n_pago===+pago.n_pago))return null;
 if(abiertos.some(x=>x!==pago&&(!x.fecha||x.fecha<=cierre)))return null;
 const cent=x=>Math.round(Number(x)*100);
 const cap=cent(pago.capital),bruto=cent(pago.interes),cuota=cent(pago.monto_puntual),desc=Math.round(bruto/10);
 if(!(cap>=0&&desc>0&&cap+bruto===cuota))return null;
 return {capital:cap/100,interes:(bruto-desc)/100,monto:(cuota-desc)/100,pago,cuota:cuota/100};
}
