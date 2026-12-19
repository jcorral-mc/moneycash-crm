import {propuesta,consultar,estado,ejecutivos} from '../services/gestion.service.js'
import {abierta} from '../services/revision.service.js?v=16'
import {accionEtapa} from '../services/tuberia_etapas.service.js'
import {TIPOS_CREDITO,FRECUENCIAS} from '../services/cotizador.service.js'
import {modelos} from '../services/piloto.service.js'
import {normal} from '../services/ensayo.service.js'
import {pesos,formato} from '../services/corte.service.js'
const tabs={'g-tuberia':'Tubería','g-mi':'Mi Tubería','g-cot':'Cotizadores','g-reno':'Renovaciones','g-react':'Reactivaciones'}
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
 add(q.tipo==='YADEA'?'Placas y gestoría':'Enganche',q.eng);add('Capital financiado',q.capital??q.montoBaseDeuda)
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
 bar.append(el('b','Recepción '+(abierta(g.panel.cfg.modo)?'abierta':'pausada')+' · '+g.panel.cfg.modo))
 if(k!=='g-mi')bar.append(btn('Panel de pruebas',()=>panel('Panel')))
 root.replaceChildren(nav,el('h2',tabs[k]),el('small','El corte es de consulta. Los folios G son ensayos locales que se borran al recargar o salir. Sin envíos ni depósitos.'),bar,msg,body)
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
   const plazo=campo(fields,'Pagos',am||renta?6:12);plazo.disabled=am||moto
   const saldo=via.value==='Renovación'&&campo(fields,'Saldo de ejemplo',2000)
   const eng=renta&&campo(fields,'Enganche antes de IVA',1000)
   let com,valor,fin,seg,importe
   if(TIPOS_CREDITO.includes(t)){
    com=campo(fields,'Comisión','Porcentaje',['Porcentaje','Fija en pesos'])
    valor=campo(fields,'Porcentaje o importe',via.value==='Nuevo'?5:3)
    fin=campo(fields,'Cobro','Financiada',['Financiada','Descontada'])
   }
   if(moto){
    seg=campo(fields,'Seguro','Sin seguro',['Sin seguro','Financiado'])
    importe=campo(fields,'Costo del seguro',0)
    modelo.onchange=()=>{if(modelo.value!=='Manual')monto.value=modelos[modelo.value];monto.readOnly=modelo.value!=='Manual';actualizar()}
   }
   function actualizar(){
    out.replaceChildren();msg.textContent=''
    if(moto)importe.parentElement.hidden=seg.value==='Sin seguro'
    const d={via:via.value,tipo:t,ejecutivo:ej.value,monto:+monto.value,plazo:+plazo.value,frecuencia:frec.value,adeudo:saldo?+saldo.value:0,
     financiar:fin?.value==='Financiada',comisionTipo:com?.value==='Fija en pesos'?'FIJO':'PCT',comisionValor:valor?valor.valueAsNumber:0,enganche:eng?+eng.value:0,seguro:seg?.value==='Financiado'?+importe.value:0}
    try{
     if(seg?.value==='Financiado'&&!(d.seguro>0))throw Error('Captura el importe del seguro.')
     const q=propuesta(d)
     out.append(resumen(q))
     if(q.tabla){
      if(moto)out.append(el('p','Del mes 4 al 11, con tres pagos puntuales y al corriente. La liquidación incluye el interés del mes y sustituye el pago.'))
      q.tabla.forEach((x,i)=>out.append(el('div',(i+1)+' · '+pesos(x.pago)+(x.liquidar!=null?' · Liquida con '+pesos(x.liquidar)+(x.ahorro!=null?' · Ahorro '+pesos(x.ahorro):''):i===q.tabla.length-1?' · Pago final':' · Sin liquidación'),'gRow')))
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
  const mi=k==='g-mi',l=line(),out=el('div'),fases=el('div')
  const ej=campo(l,'Ejecutivo',mi?g.filas[0]?.ejecutivo||ejecutivos[0]:'Todos',mi?ejecutivos:['Todos',...ejecutivos])
  const rol=!mi&&campo(l,'Perfil de ensayo','ADMIN',['ADMIN','EJECUTIVO','GERENTE','AUX_ADMIN','JURIDICO','VISITAS'])
  const buscar=campo(l,'Buscar folio o producto','')
  body.append(el('p',mi?'Consulta por ejecutivo · Solo lectura':'Seguimiento de solicitudes y prospectos de esta sesión. Cada etapa simula la conclusión de una tarea.'),l,fases,out)
  if(!mi)body.append(btn('Nueva cotización',()=>ir('g-cot')))
  function render(filtro='Todas'){
   const rows=g.filas.filter(p=>(ej.value==='Todos'||p.ejecutivo===ej.value)&&normal([p.folio,p.q.tipo,p.via].join(' ')).includes(normal(buscar.value)))
   fases.className='tabsFin';fases.replaceChildren();out.replaceChildren()
   for(const f of new Set(['Todas',...rows.map(estado)])){
    const b=btn(f+' · '+rows.filter(p=>f==='Todas'||estado(p)===f).length,()=>render(f));b.setAttribute('aria-pressed',String(f===filtro));fases.append(b)
   }
   if(!rows.length)out.append(el('p','Sin folios para esta selección. Los prospectos operativos siguen en Script.'))
   for(const p of rows){
    const e=estado(p),a=box(),s=p.solicitud
    if(filtro!=='Todas'&&e!==filtro)continue
    a.append(el('b',p.folio+' · '+p.ejecutivo+' · '+p.via),el('h3',e),el('p',[p.q.tipo,pesos(p.q.monto),p.q.plazo+' · '+p.q.frecuencia].join(' · ')))
    const det=el('details')
    det.append(el('summary','Cotización e historial'),resumen(p.q))
    if(s)det.append(el('p','Solicitud '+s.id+' · '+s.estatus+' · Vistos buenos · '+(s.vistos.join(' → ')||'Sin revisión')))
    for(const h of p.historial)det.append(el('p',h))
    a.append(det);out.append(a)
    if(mi)continue
    if(s?.estatus==='PENDIENTE'){a.append(btn('Revisar como '+(s.vistos.length?'Lorena':'Hugo'),()=>panel(s.vistos.length?'Lorena':'Hugo')));continue}
    if(s?.estatus==='RECHAZADA')continue
    const paso=accionEtapa(p)
    if(!paso.accion)continue
    if(!paso.rol.includes(rol.value)){a.append(el('small','Corresponde a '+paso.rol.join(' / ')));continue}
    const acciones=line();a.append(acciones)
    function accion(t,v){acciones.append(btn(t,()=>{try{g.avanzar(p,rol.value,e,v);render()}catch(err){msg.textContent=err.message}}))}
    accion(({ENVIAR_JURIDICO:'Simular recepción de documentos',VALIDAR:'Aprobar expediente',RESOLVER_VISITA:'Aprobar visita',SURTIR:'Simular surtido'})[paso.accion]||paso.label)
    if(paso.accion==='VALIDAR')accion('Corregir expediente','Corregir')
    if(['VALIDAR','RESOLVER_VISITA'].includes(paso.accion))accion('Rechazar','Rechazar')
   }
  }
  l.oninput=l.onchange=()=>render();render()
 }
 if(k==='g-cot')cotizador()
 else if(['g-reno','g-react'].includes(k))cartera()
 else tuberia()
}
