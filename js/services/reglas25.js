import {generarFechas,construirCalendario} from './calendario.service.js?v=17'
const r=n=>Math.round((n+Number.EPSILON)*100)/100
export const hoy=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City'}).format(new Date())
export function periodo(fecha,mes=hoy().slice(0,7)){
 return /^\d{4}-\d\d-\d\d$/.test(fecha)&&Number.isFinite(Date.parse(fecha))&&new Date(fecha).toISOString().slice(0,10)===fecha&&(mes!=='2026-12'||fecha.startsWith('2026-12'))
}
export function moto(monto,plazo){
 if(![12,15,18].includes(plazo)||!Number.isFinite(monto)||monto<10000||monto>50000)throw Error('Elige 12, 15 o 18 meses y de $10,000 a $50,000.')
 const cap=r(monto),i=cap*.08,total=cap+i*plazo,pago=r(total/plazo),anualidad=plazo>12?2000:0
 const tabla=Array.from({length:plazo},(_,j)=>{
  const extra=j===11?anualidad:0,aplica=j>=3&&j<plazo-1
  return {pago:r((j===plazo-1?total-pago*j:pago)+extra),anualidad:extra,
   liquidar:aplica?r(r(cap-cap/plazo*j)+r(i)+extra):null,ahorro:aplica?r(i*(plazo-1-j)):null}
 })
 return {tipo:'YADEA',tarifa:'YADEA-V7',monto:cap,capital:cap,eng:6500,plazo,frecuencia:'MENSUAL',pago,total:r(total+anualidad),anualidad,tabla}
}
export function ahorro(k){
 if(!Number.isFinite(k)||k<100||k>5000)throw Error('Indica de 100 a 5,000 km por mes.')
 const km=k*12,gas=km/25*25+2000,elec=km/100*10+1200
 return {km,gas:r(gas),elec:r(elec),ahorro:r(gas-elec)}
}
export function banco({banco='',titular='',cuenta='',clabe=''}={}){
 banco=banco.trim();titular=titular.trim();cuenta=cuenta.replace(/[\s-]/g,'');clabe=clabe.replace(/[\s-]/g,'')
 if(!banco||!titular||banco.length>100||titular.length>180||[banco,titular].some(s=>/^[=+@-]/.test(s)))throw Error('Verifica banco y titular.')
 if(!cuenta&&!clabe||cuenta&&!/^\d{6,19}$/.test(cuenta)||clabe&&!/^\d{18}$/.test(clabe))throw Error('Cuenta o tarjeta de 6 a 19 dígitos o CLABE de 18.')
 return true
}
export function decision(via,anterior,vigente){
 if(![anterior,vigente].every(x=>Number.isFinite(x)&&x>=0))throw Error('Saldo inválido.')
 if(via==='Reactivación'&&vigente!==0)throw Error('Reactivación con saldo. Revisa autorización.')
 const ren=via==='Renovación'
 return {via:ren&&!vigente?'Reactivación':via,cambio:ren&&(!vigente||r(anterior)!==r(vigente)),adeudo:ren?vigente:0}
}
export function calendario(q,dia=hoy()){
 if(q.abonoPuntual!=null){
  const x=construirCalendario({...q,fechaSurtido:dia,tipoComision:q.financiar?'FINANCIADA':'DESCONTADA'})
  return x.filas.map(f=>({fecha:f.fecha,pago:f.montoPuntual,capitalFinal:x.esAmericano?f.capital:0}))
 }
 const fechas=generarFechas(q.frecuencia,q.plazo,q.tipo,dia)
 let resta=Math.round((q.total-(q.final||0)-(q.tipo==='RENTA'?q.eng:0))*100)
 return fechas.map(({fecha,esMedio},i)=>{
  const v=q.tabla?.[i]?.pago??q.pago
  const cent=i===fechas.length-1?resta:Math.round(v*(esMedio?50:100))
  resta-=cent
  return {fecha:[fecha.getFullYear(),String(fecha.getMonth()+1).padStart(2,'0'),String(fecha.getDate()).padStart(2,'0')].join('-'),pago:cent/100}
 })
}
export function sincronizar(rev,enviar,avisar){
 let cola=Promise.resolve(),fallo=false,pendientes=0
 return datos=>{
  const copia=structuredClone(datos)
  pendientes++;avisar('Guardando ensayo…')
  cola=cola.then(async()=>{
   if(fallo)throw Error()
   const r=await enviar(rev,copia)
   if(r?.rev!==rev+1)throw Error()
   rev++;if(!--pendientes)avisar('Ensayo guardado · versión '+rev)
  }).catch(()=>{fallo=true;avisar('Cambios sin guardar. Hay otra versión o falló la conexión. Vuelve a entrar para recuperar el último ensayo guardado.')})
  return cola
 }
}
