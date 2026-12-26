import test from 'node:test';
import assert from 'node:assert/strict';
import {diferencia,formato,leerBloque} from '../js/services/corte.service.js';
test('Fechas civiles y diferencia sin sobrescribir',()=>{
 assert.equal(formato('FECHA',25569),'1970-01-01');
 assert.equal(diferencia({SALDO:15,'SALDO CAPITAL':12,'SALDO INTERES':3}),'Cuadra');
 assert.equal(diferencia({SALDO:15}),'Sin desglose');
});
test('Consulta por fila y corte fijo con espacios en la numeración',async()=>{
 let r=await leerBloque({corte:1,conteos:{a:2}},'a',async(k,d)=>({corte:1,filas:[{fila:d+4}]}));
 assert.deepEqual(r.map(x=>x.fila),[4,8]);
});
test('Interrumpe cambios de versión, faltantes y duplicados',async()=>{
 for(const b of [{corte:2,filas:[{fila:1}]},{corte:1,filas:[]},{corte:1,filas:[{fila:1},{fila:1}]}])
 await assert.rejects(leerBloque({corte:1,conteos:{a:2}},'a',async()=>b));
});
import {contrato,nuevoCorte} from '../migracion/normalizar.mjs';
test('Sin origen jurídico no se admite una copia antigua',()=>{
 const b=nuevoCorte();
 assert.throws(()=>b('CARTERA_JURIDICO',[contrato.CARTERA_JURIDICO.slice(0,-1)]));
 assert.throws(()=>b('USUARIOS',[['clave']]));
});
test('Conserva enlace seudónimo y elimina comentarios y expediente',()=>{
 const b=nuevoCorte();
 const [a]=b('CARTERA_JURIDICO',[contrato.CARTERA_JURIDICO,['CLIENTE EJEMPLO','AGENTE',420,500,'JUICIO',null,46000,'secreto','secreto','secreto',1,'C1',400,420,'MANUAL']]);
 const [p]=b('DESGLOCE',[contrato.DESGLOCE,[46001,'BANCO LOCAL','cliente ejemplo','AGENTE',100,0,100,'JURIDICO']]);
 assert.equal(a[1],p[3]);assert.equal(a[15],'MANUAL');
 assert.doesNotMatch(JSON.stringify([a,p]),/EJEMPLO|secreto|BANCO LOCAL|AGENTE/);
});
test('No trata una categoría no reconocida como un importe',()=>{
 assert.throws(()=>nuevoCorte()('CARTERA',[contrato.CARTERA,[45000,45000,'DEMO','incorrecto']]));
});
import {modelo,analizar,fechaCorte} from '../js/services/tablero.service.js';
const cuota=(id,estado,i,pago=0)=>({datos:{ID_CREDITO:id,CLIENTE:'C1',ESTATUS:estado,INTERES:i,MONTO_PUNTUAL:i,PAGADO:pago,FECHA:45001}});
const credito={NOMBRE:'C1',SALDO:1100,'SALDO CAPITAL':1000,'SALDO INTERES':0};
test('Separa interés del calendario y diferencia de cartera',()=>{
 const a=analizar(credito,[cuota(1,'PENDIENTE',100)]);
 assert.equal(a.dif,100);assert.equal(a.coincide,true);
 assert.equal(analizar(credito,[cuota(1,'PAGADO',100,50)]).faltan,50);
});
test('Créditos diferentes, estatus desconocidos o sin calendario no generan coincidencia',()=>{
 for(const lista of [[],[cuota(1,'PENDIENTE',50),cuota(2,'PENDIENTE',50)],[cuota(1,'T123',100)]])assert.equal(analizar(credito,lista).coincide,false);
});
test('Corte de Guadalajara y cobranza por fecha sin incluir cuotas pagadas',()=>{
 const fecha='2026-12-17T05:39:16Z';
 assert.equal(fechaCorte(fecha),fechaCorte('2026-12-16T18:00:00Z'));
 const m=modelo({CARTERA:[{datos:credito}],PAGOS_PENDIENTES:[],CARTERA_JURIDICO:[],BANCOS:[],CALENDARIOS:[cuota(1,'PAGADO',10),cuota(1,'PENDIENTE',5)]},fecha);
 assert.equal(m.cobro.length,1);assert.equal(m.revision.length,1);
});
import {readFileSync} from 'node:fs';
test('Inicio y enlace anterior abren la misma cartera privada sin cargar ejemplos',()=>{
 const html=n=>readFileSync(new URL('../'+n+'.html',import.meta.url),'utf8');
 const inicio=html('index');
 assert.equal(inicio,html('corte'));
 assert.match(inicio,/js\/corte\.js/);
 assert.doesNotMatch(inicio,/js\/app\.js|Entrar al simulador/);
 assert.doesNotMatch(inicio,/href="\.\/simulador\.html"/);
 assert.match(html('simulador'),/js\/app\.js/);
 assert.match(html('simulador'),/connect-src 'none'/);
});
import {huella,extraerCodigo} from '../js/services/recuperacion.js';
test('PKCE usa SHA256 y base64url según RFC 7636',async()=>{
 assert.equal(await huella('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'),'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
});
test('Solo acepta el código de retorno y no el enlace de verificación',()=>{
 const code='12345678-1234-1234-1234-123456789012';
 assert.equal(extraerCodigo('https://example.invalid/?code='+code),code);
 for(const s of ['https://example.invalid/?token=x','https://example.invalid/?code=1','https://example.invalid/?code='+code+'&code='+code,'javascript:example'])assert.equal(extraerCodigo(s),null);
});
import {recuperacion} from '../js/services/recuperacion.js';
test('Recuperación de punta a punta con servicio ficticio sin red',async t=>{
 const orig=new Map();
 const mock=(k,v)=>{orig.set(k,globalThis[k]);globalThis[k]=v};
 t.after(()=>{for(const [k,v] of orig)if(v===undefined)delete globalThis[k];else globalThis[k]=v});
 const input=()=>({value:'',reportValidity:()=>true,focus(){}});
 const form=()=>({elements:[input(),input(),input()],reset(){this.elements[0].value=this.elements[1].value=''},querySelectorAll(){return []}});
 const els={entrada:form(),clave:form(),ayuda:{},estado:{},recuperar:{},continuar:{},cancelar:{},retorno:input()};
 const email='demo@example.invalid';els.entrada.elements[0].value=email;
 const storage=new Map(),calls=[];
 mock('document',{getElementById:k=>els[k]});mock('window',{addEventListener(){}});
 mock('location',new URL('https://example.invalid/'));mock('history',{replaceState(){}});
 mock('localStorage',{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)});
 mock('fetch',async (url,opts)=>{
  calls.push({url,opts});return {ok:true,status:200,json:async()=>(url.includes('pkce')||url.endsWith('/verify'))?{access_token:'demo',user:{email}}:{}};
 });
 let cuentaPiloto=recuperacion('https://example.invalid','test');await els.recuperar.onclick();
 assert.equal(calls.length,1);assert.match(calls[0].url,/recover\?redirect_to=/);
 assert.equal(JSON.parse(calls[0].opts.body).email,email);
 globalThis.location=new URL('https://example.invalid/?code=12345678-1234-1234-1234-123456789012');
 cuentaPiloto=recuperacion('https://example.invalid','test');
 for(let i=0;i<50&&!els.entrada.hidden;i++)await new Promise(r=>setTimeout(r,2));
 assert.equal(els.entrada.hidden,true);assert.equal(storage.size,0);
 const ev={preventDefault(){}};
 els.clave.elements[0].value='example test 123';await els.clave.onsubmit(ev);assert.equal(calls.length,2);
 els.clave.elements[1].value='example test 123';await els.clave.onsubmit(ev);
 assert.equal(calls[2].opts.method,'PUT');assert.equal(calls[2].opts.headers.Authorization,'Bearer demo');
 assert.equal(els.entrada.hidden,false);assert.equal(els.clave.elements[0].value,'');

 await els.recuperar.onclick();
 els.retorno.value='https://example.invalid/auth/v1/verify?type=recovery&token='+'a'.repeat(64);
 await els.continuar.onclick();
 assert.equal(els.retorno.value,'');assert.equal(els.entrada.hidden,true);
 assert.equal(calls.at(-1).url,'https://example.invalid/auth/v1/verify');
 assert.equal(JSON.parse(calls.at(-1).opts.body).type,'recovery');
 els.cancelar.onclick();
 cuentaPiloto.cambiar('');
 assert.equal(els.clave.hidden,true);
 cuentaPiloto.cambiar('sesion-ficticia');
 assert.equal(els.clave.hidden,false);
 els.clave.elements[0].value=els.clave.elements[1].value='test local solo 123';
 await els.clave.onsubmit(ev);
 assert.equal(calls.at(-2).opts.method,'PUT');
 assert.equal(calls.at(-2).opts.headers.Authorization,'Bearer sesion-ficticia');
 assert.equal(els.clave.hidden,true);
 assert.equal(els.entrada.hidden,false);
});
import {enlaceDeCorreo} from '../js/services/recuperacion.js';
test('Solo admite recuperación del proyecto exacto sin reenviar destinos del correo',()=>{
 const host='https://example.invalid',token='pkce_'+'a'.repeat(64),u=host+'/auth/v1/verify?type=recovery&token='+token;
 assert.equal(enlaceDeCorreo(u+'&redirect_to=https://otro.invalid',host),token);
 for(const link of [u.replace('recovery','signup'),u.replace('example','otro'),u+'#extra',u+'&token=otro',u.replace('https','http'),u.replace('verify','otro')])assert.equal(enlaceDeCorreo(link,host),null);
});

import {laboratorio} from '../js/services/ensayo.service.js';
import {mesCorte} from '../js/services/mes.service.js';
function muestra(){
 const f=(datos,fila=2)=>({fila,datos});
 return {CARTERA:[f({NOMBRE:'C1',FRECUENCIA:'SEMANAL',SALDO:200,'SALDO CAPITAL':160,'SALDO INTERES':40,'% CAP':80,'% INT':20})],
 CARTERA_JURIDICO:[f({CLIENTE:'C1',SALDO_MC:450,SALDO_DEMANDA:900})],
 BANCOS:[f({CUENTA:'B1','SALDO SISTEMA':500})],
 CALENDARIOS:[1,2].map(i=>f({CLIENTE:'C1',ID_CREDITO:'I1',N_PAGO:i,ESTATUS:'PENDIENTE',MONTO_PUNTUAL:100,CAPITAL:80,INTERES:20},i+1))};
}
test('Homónimos, rechazo, doble clic, segunda cuota y corte inmutable',()=>{
 const base=muestra(),original=structuredClone(base),m=laboratorio(base,new Map([['C1','José Prueba']]));
 const [c,j]=m.buscar('jose');assert.equal(j.legal,true);assert.equal(m.buscar('prueba sem').length,1);
 const h=m.enviar(c,2);assert.equal(c.saldo,200);assert.throws(()=>m.enviar(c,2));m.resolver(h,false);
 assert.equal(m.bancos.get(2).saldo,500);const k=m.enviar(c,2);m.resolver(k,true);assert.throws(()=>m.resolver(k,true));
 assert.equal(c.saldo,100);assert.equal(m.calcular(c).cuota,2);assert.equal(m.bancos.get(2).saldo,600);
 assert.throws(()=>m.enviar(j,2,451));m.resolver(m.enviar(j,2,30),true);assert.equal(j.saldo,420);assert.equal(j.d.SALDO_DEMANDA,900);
 assert.deepEqual(base,original);
});
test('Americano conserva capital y exige tasa verificable',()=>{
 const base=muestra();Object.assign(base.CARTERA[0].datos,{FRECUENCIA:'AMERICANO',SALDO:1200,'SALDO CAPITAL':1000,TASA:.1});
 for(const x of base.CALENDARIOS)Object.assign(x.datos,{CAPITAL:0,INTERES:100});
 const m=laboratorio(base,new Map()),c=m.buscar('americano')[0];
 const h=m.enviar(c,2);m.resolver(h,true);assert.equal(c.saldo,1100);assert.equal(c.d['SALDO CAPITAL'],1000);
 c.d.TASA=.3;assert.throws(()=>m.calcular(c));
});
test('Solo remanente de cuota y porcentaje registrado, calendario ambiguo bloqueado',()=>{
 const base=muestra();base.CALENDARIOS[0].datos.PAGADO=25;Object.assign(base.CARTERA[0].datos,{SALDO:175,'SALDO CAPITAL':140,'SALDO INTERES':35});
 const m=laboratorio(base,new Map()),c=m.buscar('sem')[0],p=m.calcular(c);
 assert.equal(p.bancoIngreso,75);assert.equal(p.desglose[0].capital,60);
 base.CALENDARIOS[1].datos.ID_CREDITO='I2';assert.throws(()=>m.calcular(c));
});
test('El mes excluye altas manuales, separa multas y no duplica recuperación',()=>{
 const base=muestra();base.CARTERA_JURIDICO[0].datos.ORIGEN='MANUAL';
 base.DESGLOCE=['JURIDICO','MULTA','NORMAL'].map(TIPO=>({datos:{FECHA:46369,TIPO,PAGO:100,INTERES:20}}));
 const filas=mesCorte(base,'2026-12-17T19:00:00Z');
 assert.deepEqual(filas.map(r=>r[4].length),[0,1,1,1,0]);
});
test('Parcial regular, complemento y saldo calculado desde cuotas',()=>{
 const b=muestra(),m=laboratorio(b,new Map()),c=m.buscar('sem')[0];
 const h=m.enviar(c,2,35,'PARCIAL');m.resolver(h,true);
 assert.equal(c.saldo,165);assert.equal(m.calcular(c).bancoIngreso,65);
 m.resolver(m.enviar(c,2),true);assert.equal(c.saldo,100);assert.equal(m.calcular(c).cuota,2);
});
test('Mínimo repone el periodo al final y no amortiza capital',()=>{
 const b=muestra();b.CALENDARIOS.forEach((x,i)=>Object.assign(x.datos,{FECHA:46000+i*7,MONTO_IMPUNTUAL:115}));
 const m=laboratorio(b,new Map()),c=m.buscar('sem')[0];
 const h=m.enviar(c,2,null,'MINIMO');m.resolver(h,true);
 assert.equal(c.saldo,200);assert.equal(m.bancos.get(2).saldo,520);
 m.resolver(m.enviar(c,2),true);assert.equal(m.calcular(c).fecha,46014);
});
test('Americano acumula interés sin tocar capital',()=>{
 const b=muestra();Object.assign(b.CARTERA[0].datos,{FRECUENCIA:'AMERICANO',SALDO:1200,'SALDO CAPITAL':1000,TASA:.1});
 for(const x of b.CALENDARIOS)Object.assign(x.datos,{CAPITAL:0,INTERES:100});
 const m=laboratorio(b,new Map()),c=m.buscar('americano')[0];
 m.resolver(m.enviar(c,2,40,'PARCIAL'),true);assert.equal(m.calcular(c).bancoIngreso,60);
 m.resolver(m.enviar(c,2),true);assert.equal(c.saldo,1100);assert.equal(c.d['SALDO CAPITAL'],1000);
});
test('Americano final forzoso, sin duplicar parciales ni conciliar saldos discordantes',()=>{
 const b=muestra();b.CALENDARIOS.pop();Object.assign(b.CARTERA[0].datos,{FRECUENCIA:'AMERICANO',SALDO:1100,'SALDO CAPITAL':1000,TASA:.1});
 Object.assign(b.CALENDARIOS[0].datos,{CAPITAL:1000,INTERES:100});
 const m=laboratorio(b,new Map()),c=m.buscar('americano')[0];
 assert.throws(()=>m.calcular(c,30,'PARCIAL'));
 b.CALENDARIOS[0].datos.PAGADO=30;assert.throws(()=>m.calcular(c));
 b.CALENDARIOS[0].datos.PAGADO=0;c.saldo=1110;assert.throws(()=>m.calcular(c));
 c.saldo=1100;const h=m.enviar(c,2);m.resolver(h,true);
 assert.equal(h.plan.bancoIngreso,1100);assert.equal(c.saldo,0);assert.equal(h.plan.desglose[0].capital,1000);
});
import {traducirCalendario} from '../js/services/tablero.service.js';
test('Códigos de estados solo para la versión identificada, sin tocar el origen',()=>{
 const filas=[{datos:{ESTATUS:'T100423'}},{datos:{ESTATUS:'T100424'}},{datos:{ESTATUS:'T100500'}},{datos:{ESTATUS:'T100688'}}],fecha='2026-12-17T20:22:47.076Z';
 assert.equal(traducirCalendario(filas,{corte:3,fecha}),filas);
 assert.deepEqual(traducirCalendario(filas,{corte:2,fecha}).map(f=>f.datos.ESTATUS),['PAGADO (MÍNIMO)','PENDIENTE (EXT MÍNIMO)','PAGADO (CAPITALIZADO)','T100688']);
 assert.equal(filas[0].datos.ESTATUS,'T100423');
});
test('Un parcial sin reflejar en el saldo se identifica para revisión',()=>{
 const b=muestra();b.CALENDARIOS[0].datos.PAGADO=25;
 const m=laboratorio(b,new Map());assert.throws(()=>m.calcular(m.buscar('sem')[0]),/difieren/);
});
test('pronto pago de ensayo descuenta interés, extingue cuota y permite el siguiente pago',()=>{
 const b=muestra();b.CARTERA[0].datos.FRECUENCIA='QUINCENAL'
 b.CALENDARIOS.forEach((x,i)=>x.datos.FECHA=Date.parse(i?'2027-01-15':'2026-12-31')/86400000+25569)
 const m=laboratorio(b,new Map(),()=> '2026-12-28'),c=m.buscar('C1')[0]
 const p=m.enviar(c,2,0,'PRONTO')
 assert.equal(p.plan.bancoIngreso,98);assert.equal(p.plan.desglose[0].interes,18)
 m.resolver(p,true);assert.equal(c.saldo,100);assert.equal(m.bancos.get(2).saldo,598)
 assert.throws(()=>m.enviar(c,2,0,'PRONTO'))
 assert.equal(m.calcular(c).cuota,2)
})
test('Calendarios ausentes o múltiples se revisan aparte del saldo',()=>{
 const base={CARTERA:[{fila:2,datos:credito},{fila:3,datos:{...credito,NOMBRE:'C2'}}],CALENDARIOS:[cuota(1,'PENDIENTE',5),cuota(2,'PENDIENTE',5)],BANCOS:[],PAGOS_PENDIENTES:[],CARTERA_JURIDICO:[]}
 const m=modelo(base,'2026-12-26T07:00:00Z')
 assert.deepEqual(m.sinVinculo.map(x=>x.motivo),['Varios calendarios','Sin calendario'])
 assert.equal(m.cobro.length,0);assert.equal(base.CARTERA[0].motivo,undefined)
})
