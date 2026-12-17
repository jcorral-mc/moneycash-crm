export function cotizarMoto({precio,enganche,placas,seguro}){
 if([precio,enganche,placas,seguro].some(x=>!Number.isFinite(x)||x<0))throw Error('Revisa los importes.');
 const capital=precio-enganche;
 if(capital<10000||capital>35000)throw Error('El monto financiado debe quedar entre $10,000 y $35,000.');
 const interes=Math.round(capital*.085*12*100)/100,total=capital+interes;
 const mensualidad=Math.round(total/12);
 return {capital,inicial:enganche+placas+seguro,interes,total,mensualidad,ultimo:Math.round((total-mensualidad*11)*100)/100};
}
export function colocacion(cartera,mes){
 const filas=cartera.filter(c=>mes&&c.surtimiento?.slice(0,7)===mes);
 const sum=k=>filas.reduce((s,c)=>s+(Number(c[k])||0),0);
 return {filas,capital:sum('capital'),comision:sum('comision_apertura')};
}
