export function indicadores(base,seccion,mes='Todos',actor='Todos',tipo='Todos'){
 if(!Array.isArray(base?.grupos))throw Error('Resumen no disponible.')
 const grupos=base.grupos.filter(x=>x[0]===seccion)
 const opciones=i=>['Todos',...new Set(grupos.map(x=>x[i]).filter(s=>s!=='Todos').sort((a,b)=>i===1?b.localeCompare(a):a.localeCompare(b)))]
 const estados=new Map(),equipo=new Map(),periodos=new Map()
 let total=0
 for(const [,m,e,u,t,n] of grupos){
  if(mes!=='Todos'&&m!==mes||actor!=='Todos'&&u!==actor||tipo!=='Todos'&&t!==tipo)continue
  if(!Number.isSafeInteger(n)||n<0)throw Error('Conteo inválido.')
  total+=n
  for(const [mapa,k] of [[estados,e],[equipo,u],[periodos,m]])mapa.set(k,(mapa.get(k)||0)+n)
 }
 return {total,estados,equipo,periodos,meses:opciones(1),actores:opciones(3),tipos:opciones(4)}
}
