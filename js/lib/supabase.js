import {fechaLocal} from '../services/pronto.service.js';
// Simulador efímero. No importa el cliente de producción.
import {ROLES} from '../config.js';
const day=n=>{let d=new Date(fechaLocal()+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const tablas=Object.create(null);
const perfiles=Object.keys(ROLES).map((rol,i)=>({id:i+1,activo:true,alta_juridica:rol==='JURIDICO',rol,email:rol+'@example.invalid',nombre:ROLES[rol]+' Demo',ejecutivo:rol==='JURIDICO'?'JURIDICO':'EQUIPO A'}));
const cartera=[],calendarios=[];
for(const [i,nombre] of ['DEMO ALFA','DEMO BETA','DEMO GAMMA','DEMO DELTA','DEMO OMEGA','DEMO SIGMA'].entries()){
 const id=i+1, ejecutivo=['EQUIPO A','EQUIPO B','EQUIPO A','EQUIPO A','JURIDICO','EQUIPO B'][i];
 const frecuencia=['QUINCENAL','SEMANAL','AMERICANO','MENSUAL','QUINCENAL','QUINCENAL'][i],am=i===2;
 const capital=am?50000:12000,saldo=am?80000:15000,N=am?6:10,interes=am?5000:300;
 const fecha=k=>day([1,-12,2,8,-45,5][i]+k*[15,7,30,30,15,15][i]);
 if(i!==4)cartera.push({id,id_credito:'PR-'+id,nombre,ejecutivo,frecuencia,capital,cartera:i%2?'C2':'C1',saldo,tasa:am?0.10:0.107,pagos:N,abono:am?5000:1500,surtimiento:day([0,-65,-35,-35,-90,0][i]),comision_apertura:0,saldo_capital:capital,saldo_interes:saldo-capital,pct_cap:capital/saldo,pct_int:1-capital/saldo,pg_int:interes,pg_cap:am?0:1200,pago:am?5000:1500,plazo:N,estatus:'ACTIVO',vencimiento:fecha(N-1),fecha:day(0),tipo:am?'AMERICANO':'PERSONAL'});
 if(i===4){
   calendarios.push({id:500,cliente:nombre,n_pago:1,fecha:day(0),monto_puntual:saldo,monto_impuntual:saldo,capital:saldo,interes:0,pagado:0,estatus:'PENDIENTE'});
   continue;
 }
 for(let k=0;k<N;k++){
 const cap=am?(k===N-1?capital:0):1200;
 calendarios.push({id:100*id+k,cartera_id:id,id_credito:'PR-'+id,cliente:nombre,n_pago:k+1,fecha:fecha(k),monto_puntual:cap+interes,monto_impuntual:cap+interes+150,capital:cap,interes,pagado:0,multa:0,estatus:'PENDIENTE'});
 }
}
Object.assign(tablas,{perfiles,cartera,calendarios,
 liquidados:[{id:1,cliente:"DEMO OMEGA",ejecutivo:"EQUIPO B",tipo:"JURIDICO",capital:12000,fecha:day(0)}],
 cartera_juridico:[{id:1,cliente:'DEMO OMEGA',ejecutivo:'JURIDICO',ejecutivo_origen:'EQUIPO B',saldo_demanda:22000,saldo_enviado:15000,capital_orig:12000,capital_enviado:12000,saldo_mc:15000,fecha_envio:day(0),estatus:'SIN PRESENTAR'}],
 comp_bases:['EQUIPO A','EQUIPO B'].map((ejecutivo,i)=>({id:i+1,ejecutivo,anio:new Date().getFullYear(),mes:new Date().getMonth()+1,cartera_base:i?24000:74000})),
 comisiones:[{id:1,cliente:'DEMO ALFA',monto:600,ejecutivo:'EQUIPO A',fecha:day(0)}],
 bancos:['CAJA DEMO','BANCO DEMO'].map((cuenta,i)=>({id:i+1,cuenta,activo:true,ingresos:0,egresos:0,saldo_inicial:50000,saldo_sistema:50000,saldo_real:50000})),
 desglose:[{id:1,fecha:day(0),cliente:'DEMO HISTÓRICO',pago:1500,capital:1200,interes:300,ejecutivo:'EQUIPO A',tipo:'NORMAL'}],
 prospectos:[{id:1,prospect_id:'P-001',nombre:'PROSPECTO DEMO',ejecutivo:'EQUIPO A',status:'Prospecto / Nuevo',tipo:'PERSONAL',sucursal:'GDL',fecha_creacion:day(0),tipo_cliente:'NUEVO',monto:12000,frecuencia:'QUINCENAL',plazo:12}],
 acreedores:[{id:1,nombre:'FONDO DEMO',monto_debo:10000,saldo:10000,activo:true}]});
let session=null,seq=2000;
const files=new Map();
export const db={
 auth:{
 async getSession(){return {data:{session}}},
 async signInWithPassword({email,password}){
 if(password!=='simulado'||!perfiles.some(p=>p.email===email))return {error:Error('Perfil inválido')};
 session={user:{email}};return {data:{session}}},
 async signOut(){session=null},
 async updateUser(){return {error:Error('Las contraseñas están deshabilitadas en pruebas.')}}
 },
 storage:{from:()=>({async upload(k,b){files.set(k,URL.createObjectURL(b));return {error:null}},getPublicUrl:k=>({data:{publicUrl:files.get(k)}})})},
 from(name){
 const rows=tablas[name]??=[];const filters=[],orders=[];
 let action='read',payload,start=0,end=Infinity,one=false,keys=['id'];
 const where=f=>{filters.push(f);return q};
 const q={
 select(){return q},eq:(k,v)=>where(r=>r[k]===v||(k==='id'&&String(r[k])===String(v))),gt:(k,v)=>where(r=>r[k]>v),gte:(k,v)=>where(r=>r[k]>=v),
 in:(k,v)=>where(r=>v.includes(r[k])),not:(k,op,v)=>where(r=>r[k]!=v),
 ilike:(k,v)=>where(r=>{const a=String(r[k]??'').toLowerCase(),b=String(v).toLowerCase(),s=b.replace(/^%|%$/g,'');return b.startsWith('%')?(b.endsWith('%')?a.includes(s):a.endsWith(s)):(b.endsWith('%')?a.startsWith(s):a===s)}),
 order(k,{ascending=true}={}){orders.push([k,ascending]);return q},
 range(a,b){start=a;end=b+1;return q},limit(n){end=n;return q},
 maybeSingle(){one=true;return q},single(){one=true;return q},
 insert(v){action='insert';payload=v;return q},upsert(v,opt){action='upsert';keys=(opt?.onConflict||'id').split(',');payload=v;return q},
 update(v){action='update';payload=v;return q},delete(){action='delete';return q},
 then(ok,fail){return Promise.resolve().then(()=>{
 let found=rows.filter(r=>filters.every(f=>f(r)));
 if(action==='insert'||action==='upsert')found=[payload].flat().map(v=>{
 const prior=action==='upsert'&&rows.find(r=>keys.every(k=>v[k]!=null&&v[k]===r[k]));
 if(prior)return Object.assign(prior,structuredClone(v));
 const r={id:++seq,created_at:new Date().toISOString(),...structuredClone(v)};rows.push(r);return r});
 if(action==='update'||action==='delete'){
 if(!filters.length)throw Error('Falta el filtro de la operación');
 for(const r of found)if(action==='update')Object.assign(r,structuredClone(payload));else rows.splice(rows.indexOf(r),1)}
 for(const [k,asc] of orders.reverse())found.sort((a,b)=>(asc?1:-1)*(a[k]>b[k]?1:a[k]<b[k]?-1:0));
 const count=found.length;found=found.slice(start,end);
 return {data:structuredClone(one?found[0]??null:found),count,error:null};
 }).then(ok,fail)}
 };return q;
 }};
