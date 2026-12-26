import {documentos,preguntas,encuesta} from '../services/expediente25.js'
import {indicadores} from '../services/indicadores25.js'
import {ahorro} from '../services/reglas25.js'
import {rutaCampo} from './ruta25.js'
import {propuesta,consultar,estado,ejecutivos} from '../services/gestion.service.js?v=17'
import {abierta} from '../services/revision.service.js?v=17'
import {accionEtapa} from '../services/tuberia_etapas.service.js?v=17'
import {TIPOS_CREDITO,FRECUENCIAS} from '../services/cotizador.service.js'
import {modelos} from '../services/piloto.service.js'
import {normal} from '../services/ensayo.service.js'
import {pesos,formato} from '../services/corte.service.js'
const tabs={'g-hist':'Historial','g-solicitudes':'Mis solicitudes','g-ahorro':'Ahorro YADEA','g-tuberia':'Tubería','g-mi':'Mi Tubería','g-cot':'Cotizadores','g-reno':'Renovaciones','g-react':'Reactivaciones'}
function el(tag,s='',cls=''){
 const a=document.createElement(tag);a.textContent=s;a.className=cls;return a
}
function btn(s,f){const b=el('button',s);b.type='button';b.onclick=f;return b}
const line=()=>el('div','','gLine'),box=()=>el('div','','gBox')
function campo(parent,t,v,options){
 const l=el('label',t),a=el(options?'select':'input')
 if(options)for(const x of options)a.add(new Option(x,x))
 else{a.type=typeof v==='number'?'number':'search';a.step='0.01'}
 a.value=v;l.append(a);parent.append(l);return a
}
function resumen(q){
 const l=line()
 function add(t,v){if(v!=null){const a=el('div',t,'gStat');a.append(el('b',pesos(v)));l.append(a)}}
 add('Pago puntual',q.pago);add('Impuntual',q.tarde);add('Comisión',q.comision);add('Neto a recibir',q.recibe)
 add(q.tipo==='YADEA'?'Gastos de contratación y placas':'Enganche',q.eng);add('Capital financiado',q.capital??q.montoBaseDeuda)
 if(q.anualidad)add('Anualidad · mes 12',q.anualidad)
 add('Residual',q.final);add(q.tipo==='YADEA'?'Total de mensualidades':'Total puntual',q.total)
 if(q.tipo==='AMERICANO')add('Último pago con capital',q.pago+q.montoBaseDeuda)
 return l
}
export function verGestion(root,g,base,nombres,k,ir,inicial='Nuevo'){
 const nav=line(),bar=line(),body=el('div'),msg=el('p');nav.className='tabsFin';msg.setAttribute('role','status')
 const panel=u=>ir('autorizaciones',u)
 for(const [id,t] of Object.entries(tabs)){
  const a=btn(t,()=>ir(id));a.setAttribute('aria-pressed',String(k===id));nav.append(a)
 }
 if(!['g-ruta','g-visitas','g-hist'].includes(k))bar.append(el('b','Recepción '+(abierta(g.panel.cfg.modo)?'abierta':'pausada')+' · '+g.panel.cfg.modo))
 if(!['g-mi','g-solicitudes','g-ruta','g-hist','g-visitas'].includes(k))bar.append(btn('Panel de pruebas',()=>panel('Panel')))
 root.replaceChildren(...(k==='g-ruta'?[]:[nav]),el('h2',tabs[k]||(k==='g-visitas'?'Historial de visitas':'Rutas de cobranza')),el('small','El corte es de consulta. Los folios G son de prueba. Consulta el estado del guardado arriba. Sin envíos ni depósitos.'),bar,msg,body)
 function cotizador(){
  const card=box(),head=line(),fields=line(),out=el('div')
  const via=campo(head,'Trámite',inicial,['Nuevo','Renovación','Reactivación']),tipo=campo(head,'Producto','PERSONAL',TIPOS_CREDITO),ej=campo(head,'Ejecutivo',ejecutivos[0],ejecutivos)
  card.append(head,fields,out);body.replaceChildren(card)
  function productos(){
   const v=tipo.value
   tipo.replaceChildren()
   for(const x of [...TIPOS_CREDITO,...(via.value==='Nuevo'?['EQUIPO','RENTA','YADEA']:[])])tipo.add(new Option(x,x))
   tipo.value=[...tipo.options].some(o=>o.value===v)?v:'PERSONAL';config()
  }
  function config(){
   fields.replaceChildren()
   const t=tipo.value,moto=t==='YADEA',am=t==='AMERICANO',renta=t==='RENTA'
   const modelo=moto&&campo(fields,'Modelo','Manual',['Manual',...Object.keys(modelos).sort()])
   const monto=campo(fields,moto?'Precio de la moto':'Monto',moto?30000:am?50000:10000)
   const frec=campo(fields,'Frecuencia',am||moto||renta?'MENSUAL':'QUINCENAL',am||moto?['MENSUAL']:renta?['MENSUAL','QUINCENAL']:t==='EQUIPO'?FRECUENCIAS.slice(0,2):FRECUENCIAS)
   const plazo=campo(fields,'Pagos',am||renta?6:12,moto?[12,15,18]:null);plazo.disabled=am
   let ultima
   if(via.value==='Renovación')ultima=campo(fields,'Última cuota de ejemplo','2026-12-31',['2026-12-31','2026-11-30','2027-01-15','Ambigua'])
   const saldo=via.value==='Renovación'&&campo(fields,'Saldo de ejemplo',2000)
   const eng=renta&&campo(fields,'Enganche antes de IVA',1000)
   let com,valor,fin
   if(TIPOS_CREDITO.includes(t)){
    com=campo(fields,'Comisión','Porcentaje',['Porcentaje','Fija en pesos'])
    valor=campo(fields,'Porcentaje o importe',via.value==='Nuevo'?5:3)
    fin=campo(fields,'Cobro','Financiada',['Financiada','Descontada'])
   }
    if(moto)modelo.onchange=()=>{if(modelo.value!=='Manual')monto.value=modelos[modelo.value];monto.readOnly=modelo.value!=='Manual';actualizar()}
   function actualizar(){
    out.replaceChildren();msg.textContent=''
    const d={via:via.value,tipo:t,ejecutivo:ej.value,monto:+monto.value,plazo:+plazo.value,frecuencia:frec.value,adeudo:saldo?+saldo.value:0,
     financiar:fin?.value==='Financiada',comisionTipo:com?.value==='Fija en pesos'?'FIJO':'PCT',comisionValor:valor?valor.valueAsNumber:0,enganche:eng?+eng.value:0,ultima:ultima?.value}
    try{
     const q=propuesta(d)
     out.append(resumen(q))
     if(q.tabla){
      if(moto)out.append(el('p','Del mes 4 al '+(q.plazo-1)+', con tres pagos puntuales y al corriente. La liquidación incluye el interés del mes y sustituye el pago.'))
      q.tabla.forEach((x,i)=>out.append(el('div',(i+1)+' · '+pesos(x.pago)+(x.anualidad?' · Incluye anualidad':'')+(x.liquidar!=null?' · Liquida con '+pesos(x.liquidar)+(x.ahorro!=null?' · Ahorro '+pesos(x.ahorro):''):i===q.tabla.length-1?' · Pago final':' · Sin liquidación'),'gRow')))
     }
     const nuevo=d.via==='Nuevo',pausa=nuevo&&!abierta(g.panel.cfg.modo)
     if(pausa)out.append(el('p','Para ensayar un alta, selecciona ABIERTA en el Panel de pruebas.'))
     const b=btn(nuevo?'Crear prospecto de prueba':'Solicitar revisión de prueba',()=>{
      try{g.crear(d);ir('g-tuberia')}catch(e){msg.textContent=e.message}
     })
     b.disabled=pausa;out.append(b)
    }catch(e){out.append(el('p',e.message))}
   }
   fields.oninput=fields.onchange=ej.onchange=actualizar;actualizar()
  }
  via.onchange=productos;tipo.onchange=config;productos()
 }
 function cartera(){
  const react=k==='g-react',lista=consultar(base,react),l=line(),out=el('div')
  const buscar=campo(l,'Buscar cliente o ejecutivo',''),mes=campo(l,'Última cuota','Todas',['Todas','Diciembre 2026','Por verificar'])
  body.append(el('p',react?'Saldos en cero o negativos. Verifica cualquier saldo a favor.':'Créditos con saldo positivo. Confirma el vencimiento de diciembre antes de renovar.'),
   btn('Cotizar con datos de ejemplo',()=>verGestion(root,g,base,nombres,'g-cot',ir,react?'Reactivación':'Renovación')),l,out)
  function mostrar(n=25){
   const items=lista.filter(d=>normal([d.NOMBRE,nombres.get(d.NOMBRE),d.EJECUTIVO].join(' ')).includes(normal(buscar.value))&&
    (mes.value==='Todas'||(mes.value==='Por verificar'?!d.ultima:formato('FECHA',d.ultima).startsWith('2026-12'))))
   out.replaceChildren(el('b',items.length+' registros · Solo consulta'))
   for(const d of items.slice(0,n)){
    const a=box()
    a.append(el('b',nombres.get(d.NOMBRE)||d.NOMBRE),el('p',[d.EJECUTIVO,d.FRECUENCIA,'Saldo '+pesos(d.SALDO),Number.isFinite(d.CAPITAL)?'Capital '+pesos(d.CAPITAL):''].filter(Boolean).join(' · ')),
     el('small','Última cuota programada · '+(d.ultima?formato('FECHA',d.ultima):'Por verificar')+' · Vencimiento en cartera · '+formato('VENCIMIENTO',d.VENCIMIENTO)))
    out.append(a)
   }
   if(n<items.length)out.append(btn('Ver más',()=>mostrar(n+25)))
  }
  buscar.oninput=mes.onchange=()=>mostrar();mostrar()
 }
 function tuberia(){
  const solicitudes=k==='g-solicitudes',mi=k==='g-mi'||solicitudes,l=line(),out=el('div'),fases=el('div')
  const ej=campo(l,'Ejecutivo',mi?g.filas[0]?.ejecutivo||ejecutivos[0]:'Todos',mi?ejecutivos:['Todos',...ejecutivos])
  const rol=!mi&&campo(l,'Perfil de ensayo','ADMIN',['ADMIN','EJECUTIVO','GERENTE','AUX_ADMIN','JURIDICO','VISITAS','VANESSA','PACO'])
  const buscar=campo(l,'Buscar folio o producto','')
  body.append(el('p',mi?'Consulta por ejecutivo · Solo lectura':'Seguimiento de solicitudes y prospectos de prueba. Cada etapa simula la conclusión de una tarea.'),l,fases,out)
  if(!mi)body.append(btn('Nueva cotización',()=>ir('g-cot')))
  function render(filtro='Todas'){
   const rows=g.filas.filter(p=>(!solicitudes||p.solicitud)&&(ej.value==='Todos'||p.ejecutivo===ej.value)&&normal([p.folio,p.q.tipo,p.via].join(' ')).includes(normal(buscar.value)))
   fases.className='tabsFin';fases.replaceChildren();out.replaceChildren()
   for(const f of new Set(['Todas',...rows.map(estado)])){
    const b=btn(f+' · '+rows.filter(p=>f==='Todas'||estado(p)===f).length,()=>render(f));b.setAttribute('aria-pressed',String(f===filtro));fases.append(b)
   }
   if(!rows.length)out.append(el('p','Sin folios para esta selección. Los prospectos operativos siguen en Script.'))
   for(const p of rows){
    const e=estado(p),a=box(),s=p.solicitud
    if(filtro!=='Todas'&&e!==filtro)continue
    a.append(el('b',p.folio+' · '+p.ejecutivo+' · '+(p.surtido?.via||p.via)),el('h3',e),el('p',[p.q.tipo,pesos(p.q.monto),p.q.plazo+' · '+p.q.frecuencia].join(' · ')))
    const det=el('details'),c=p.cotizacion_json
    det.append(el('summary','Consultar detalle'),el('h3','Información jurídica y financiera'),resumen(p.q))
    if(s)det.append(el('p','Solicitud '+s.id+' · '+s.estatus+' · Vistos buenos · '+(s.vistos.join(' → ')||'Sin revisión')))
    for(const h of p.historial)det.append(el('p',h))
    if(s?.motivo)det.append(el('p','Rechazo · '+s.motivo))
    if(p.ultima)det.append(el('p','Última cuota anterior · '+p.ultima))
    if(p.cotizacion_json.integrado)det.append(el('p','Banco y titular ficticios · '+p.cotizacion_json.integrado.destino))
    if(p.surtido){
     det.append(el('h3','Comprobante '+p.surtido.comprobante+' de prueba · '+p.surtido.via),el('p','Neto de ensayo '+pesos(p.surtido.neto)))
     for(const x of p.surtido.cuotas)det.append(el('div',x.fecha+' · '+pesos(x.pago)+(x.capitalFinal?' + capital '+pesos(x.capitalFinal):''),'gRow'))
    }
    det.append(el('h3','Datos del cliente'),el('p','Prospecto ficticio '+p.folio+' · '+p.ejecutivo),el('h3','Encuesta'))
    if(c.evaluacion?.respuestas)for(const x of preguntas)det.append(el('p',x.q+' · '+c.evaluacion.respuestas[x.key]))
    else det.append(el('p','Pendiente'))
    det.append(el('h3','Expediente'))
    for(const x of c.documentos?.items||[])det.append(el('p',x.nombre+' · '+(x.archivo?'Recibido en ensayo':'Solicitado')))
    a.append(det);out.append(a)
    if(mi||e==='Rechazado por Vigencia')continue
    if(s?.estatus==='PENDIENTE'){a.append(btn('Revisar como '+(s.vistos.length?'Lorena':'Hugo'),()=>panel(s.vistos.length?'Lorena':'Hugo')));continue}
    if(s?.estatus==='RECHAZADA')continue
    const paso=accionEtapa(p)
    if(!paso.accion)continue
    if(!paso.rol.includes(rol.value)){a.append(el('small','Corresponde a '+paso.rol.join(' / ')));continue}
    const acciones=line(),op={},error=el('p')
    if(paso.accion==='EVALUAR'){
     const form=el('details')
     form.append(el('summary','Encuesta de prueba · 20 preguntas'))
     op.respuestas=encuesta()
     for(const x of preguntas){
      const l=line(),s=campo(l,x.q,op.respuestas[x.key],x.opciones)
      s.onchange=()=>op.respuestas[x.key]=s.value
      form.append(l)
     }
     a.append(form,el('small','Respuestas ficticias precargadas y editables. Sin decisión automática de crédito.'))
    }
    if(paso.accion==='SOLICITAR_DOCS'){
     const form=el('details')
     form.append(el('summary','Elegir documentos de prueba · 2 preseleccionados'))
     op.documentos=documentos.slice(0,2)
     for(const x of documentos){
      const l=line(),s=campo(l,x,op.documentos.includes(x)?'Solicitar':'Omitir',['Solicitar','Omitir'])
      s.onchange=()=>{op.documentos=op.documentos.filter(y=>y!==x);if(s.value==='Solicitar')op.documentos.push(x)}
      form.append(l)
     }
     a.append(form)
    }
    if(paso.accion==='INTEGRAR'){
     a.append(el('p','Vanessa · Selecciona datos de prueba. No captures cuentas reales.'))
     const l=line();a.append(l)
     const b=campo(l,'Banco','Pendiente',['Pendiente','Banco de prueba']),t=campo(l,'Titular','Pendiente',['Pendiente','Titular de prueba']),c=campo(l,'Destino','Pendiente',['Pendiente','Cuenta','CLABE'])
     l.onchange=()=>{op.banco=b.value!=='Pendiente';op.titular=t.value!=='Pendiente';op.destino=c.value}
    }
    if(paso.accion==='SURTIR'){
     const l=line(),nota=el('p'),conf=line();a.append(el('p','Paco · Revisa el saldo y el comprobante simulado.'),l,nota,conf)
     const saldo=p.via!=='Nuevo'&&campo(l,'Saldo actual de ensayo',p.q.adeudo)
     const comp=campo(l,'Comprobante ficticio','Pendiente',['Pendiente','PDF','JPG','PNG','WEBP'])
     comp.onchange=()=>op.comprobante=comp.value
     function calcular(){
      op.saldo=saldo?saldo.valueAsNumber:0;op.confirmado=false;conf.replaceChildren()
      comp.value='Pendiente';op.comprobante=''
      try{
       const plan=g.preparar(p,op.saldo)
       nota.textContent=plan.via+' · Neto '+pesos(plan.neto)+(plan.cambio?' · Saldo distinto a la cotización':'')
       if(plan.cambio)conf.append(btn('Confirmar cambio a '+plan.via,()=>{op.confirmado=true;conf.replaceChildren(el('b','Cambio confirmado'))}))
      }catch(e){nota.textContent=e.message}
     }
     if(saldo)saldo.oninput=calcular
     calcular()
    }
    a.append(acciones,error)
    function accion(t,v){acciones.append(btn(t,()=>{try{g.avanzar(p,rol.value,e,v,op);render()}catch(err){error.textContent=err.message}}))}
    accion(({ENVIAR_JURIDICO:'Simular recepción de documentos',VALIDAR:'Aprobar expediente',RESOLVER_VISITA:'Aprobar visita',SURTIR:'Simular surtido'})[paso.accion]||paso.label)
    if(paso.accion==='VALIDAR')accion('Corregir expediente','Corregir')
    if(['VALIDAR','RESOLVER_VISITA'].includes(paso.accion))accion('Rechazar','Rechazar')
   }
  }
  l.oninput=l.onchange=()=>render();render()
 }
 if(['g-hist','g-visitas'].includes(k)){
  const h=base.historia
  if(!h?.grupos){body.append(el('p','No se pudo consultar el historial en Supabase. Vuelve a entrar para reintentar.'));return}
  let seccion=k==='g-visitas'?'Visitas':'Tubería'
  function abrir(){
   const top=line(),l=line(),out=el('div')
   for(const t of ['Tubería','Solicitudes','Visitas']){
    const b=btn(t,()=>{seccion=t;abrir()});b.setAttribute('aria-pressed',String(t===seccion));top.append(b)
   }
   top.className='tabsFin'
   const info=indicadores(h,seccion)
   const mes=campo(l,'Mes','Todos',info.meses),tipo=campo(l,'Tipo','Todos',info.tipos)
   const u=info.actores.length>1?campo(l,'Ejecutivo','Todos',info.actores):null
   function pintar(){
    const r=indicadores(h,seccion,mes.value,u?.value,tipo.value)
    out.replaceChildren(el('h2',seccion+' · '+r.total+' registros'))
    const stats=line()
    for(const [e,v] of r.estados){
     const item=el('div',e,'gStat');item.append(el('b',v));stats.append(item)
    }
    out.append(stats)
    for(const [titulo,grupo] of [['Por ejecutivo',r.equipo],['Por mes',r.periodos]]){
     if(!grupo.size||grupo.has('Todos'))continue
     const card=box();card.append(el('h3',titulo))
     for(const [nombre,n] of [...grupo].sort((a,b)=>grupo===r.periodos?b[0].localeCompare(a[0]):b[1]-a[1])){
      const fila=el('div',nombre,'gRow');fila.append(el('b',n));card.append(fila)
     }
     out.append(card)
    }
   }
   body.replaceChildren(el('p','Resumen de Sheets al '+h.fecha+' · Solo lectura. Cada pestaña cuenta filas de su propia hoja. El mes corresponde al registro original.'),top,l,out)
   l.onchange=pintar;pintar()
  }
  abrir()
 }
 else if(k==='g-ahorro'){
  const l=line(),out=box(),km=campo(l,'Kilómetros al mes',1250),barra=campo(l,'Ajustar distancia',1250)
  barra.type='range';barra.min=100;barra.max=5000;barra.step=50
  function mostrar(){
   try{
    const q=ahorro(+km.value);barra.value=km.value
    out.replaceChildren(el('h3','Ahorro anual estimado · '+pesos(q.ahorro)),el('p',q.km+' km al año · Gasolina y servicio '+pesos(q.gas)+' · YADEA y servicio '+pesos(q.elec)),el('small','Configuración del 25 de diciembre · $25 por litro, 25 km/l y $2,000 de servicio anual. Carga de $10 por 100 km y dos servicios de $600. Excluye financiamiento.'))
   }catch(e){out.textContent=e.message}
  }
  km.oninput=mostrar;barra.oninput=()=>{km.value=barra.value;mostrar()};body.append(l,out);mostrar()
 }
 else if(k==='g-ruta')rutaCampo(body,g)
 else if(k==='g-cot')cotizador()
 else if(['g-reno','g-react'].includes(k))cartera()
 else tuberia()
}
