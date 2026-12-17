export const modelos = {GT60:32999,OVA:21999,GT70:36999,KEENESS:129999,CL2:29999,K7:24999,F110B:37999,CL8:39999,ET3161:69999,GFX6:19999,MODERN:15999,GB15:15999,GB18:12999,TEENA:9999};
const redondea=n=>Math.round((n+Number.EPSILON)*100)/100;
export function cotizarMoto({precio,enganche,placas,seguro}){
 if([precio,enganche,placas,seguro].some(x=>!Number.isFinite(x)||x<0))throw Error('Revisa los importes.');
 const capital=redondea(redondea(precio)-redondea(enganche));
 if(capital<10000||capital>35000)throw Error('El monto financiado debe quedar entre $10,000 y $35,000.');
 const interesMes=capital*.085,bruto=capital+interesMes*12;
 const mensualidad=redondea(bruto/12),ultimo=redondea(bruto-11*mensualidad);
 const tabla=Array.from({length:12},(_,i)=>({
   mes:i+1,pago:i===11?ultimo:mensualidad,
   liquidacion:i<3?null:redondea(capital-capital/12*i),
   condonado:i<3?null:redondea(interesMes*(12-i))
 }));
 return {capital,inicial:redondea(placas+seguro),enganche,interes:redondea(interesMes*12),total:redondea(bruto),mensualidad,ultimo,tabla};
}
export function colocacion(cartera,mes,comisiones=[],desglose=[],filtro=''){
 const normal=n=>String(n||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase().replace(/\s+/g,' ');
 const clave=(f,n)=>f.slice(0,10)+'|'+normal(n);
 const candidatos=cartera.filter(c=>mes&&c.surtimiento?.startsWith(mes+'-')&&c.capital>0&&normal(c.nombre));
 const contar=new Map();
 for(const c of candidatos){
   const id=clave(c.surtimiento,c.nombre);
   contar.set(id,1+(contar.get(id)||0));
 }
 const indice=rows=>{
   const mapa=new Map();
   for(const r of rows){
     const valor=r.monto??r.pago??r.interes;
     if(!r.fecha?.startsWith(mes+'-')||!r.cliente||valor===''||!(Number(valor)>=0)||!Number.isFinite(+valor))continue;
     const id=clave(r.fecha,r.cliente);
     if(!mapa.has(id))mapa.set(id,[]);
     mapa.get(id).push({...r,monto:+valor});
   }
   return mapa;
 };
 const principal=indice(comisiones),apertura=indice(desglose.filter(x=>[x.tipo,x.banco,x.cuenta].some(t=>normal(t)==='APERTURA')));
 const filas=candidatos.filter(c=>!filtro||(c.cartera==='C2'?'C2':'C1')===filtro).map(c=>{
   const id=clave(c.surtimiento,c.nombre), lista=principal.get(id)||apertura.get(id);
   const ok=lista?.length===1&&contar.get(id)===1;
   return {...c,comision_apertura:ok?lista[0].monto:null,estado:ok?'Registrada':lista?'Por verificar':'Sin registro',responsable:ok?lista[0].ejecutivo:''};
 }).sort((a,b)=>b.surtimiento.localeCompare(a.surtimiento)||a.nombre.localeCompare(b.nombre,'es'));
 const sum=k=>filas.reduce((s,c)=>s+(Number(c[k])||0),0);
 return {filas,capital:sum('capital'),comision:sum('comision_apertura')};
}
