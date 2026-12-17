const key='mc-recovery-pkce-v1';
function base64url(bytes){
 return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
export async function huella(texto){
 return base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(texto))));
}
export function extraerCodigo(valor){
 try{
  const url=new URL(valor),codigo=url.searchParams.get('code');
  if(!['https:','http:'].includes(url.protocol)||url.searchParams.getAll('code').length!==1||!/^[\w-]{20,256}$/.test(codigo||''))return null;
  return codigo;
 }catch{return null}
}
export function enlaceDeCorreo(valor,host){
 try{
  const u=new URL(valor),q=u.searchParams;
  if(u.origin!==host||u.protocol!=='https:'||u.username||u.password||u.hash||u.pathname!=='/auth/v1/verify')return null;
  if(q.getAll('type').length!==1||q.get('type')!=='recovery'||q.getAll('token').length!==1)return null;
  const token=q.get('token');
  return /^[A-Za-z0-9_-]{32,256}$/.test(token)?token:null;
 }catch{return null}
}
export function recuperacion(host,apikey){
 const $=id=>document.getElementById(id);
 const entrada=$('entrada'),clave=$('clave'),correo=entrada.elements[0],ayuda=$('ayuda');
 const [nueva,repetir,guardar]=clave.elements;
 let acceso='',ocupado=false,temporizador;
 const mensaje=t=>$('estado').textContent=t;
 const bloquear=v=>{
  ocupado=v;
  for(const b of [...entrada.querySelectorAll('button'),guardar,$('continuar'),$('cancelar')])b.disabled=v;
 };
 async function pedir(ruta,cuerpo,token='',metodo='POST'){
  const headers={apikey,'Content-Type':'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  const r=await fetch(host+'/auth/v1/'+ruta,{method:metodo,headers,body:JSON.stringify(cuerpo),credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error(String(r.status));
  return r.status===204?{}:r.json();
 }
 function pendiente(){
  try{
   const p=JSON.parse(localStorage.getItem(key));
   if(p&&p.hasta>Date.now()&&typeof p.verificador==='string')return p;
   localStorage.removeItem(key);
  }catch{}
 }
 function limpiar(){
  ayuda.hidden=true;$('retorno').value='';clave.reset();clearTimeout(temporizador);
  try{localStorage.removeItem(key)}catch{}
  const t=acceso;acceso='';
  if(t)pedir('logout?scope=local',{},t).catch(()=>{});
 }
 function volver(t){
  limpiar();clave.hidden=true;entrada.hidden=false;entrada.elements[1].value='';mensaje(t);
 }
 $('cancelar').onclick=()=>volver('Recuperación cancelada.');
 window.addEventListener('pagehide',()=>{if(acceso)limpiar();$('retorno').value='';clave.reset()});
 $('recuperar').onclick=async()=>{
  if(ocupado||!correo.reportValidity())return;
  const email=correo.value.trim().toLowerCase();
  entrada.elements[1].value='';bloquear(true);mensaje('Solicitando el enlace…');
  try{
   const verificador=base64url(crypto.getRandomValues(new Uint8Array(48)));
   const p={verificador,cuenta:await huella(email),hasta:Date.now()+3600000};
   localStorage.setItem(key,JSON.stringify(p));
   const destino=location.origin+'/';
   await pedir('recover?redirect_to='+encodeURIComponent(destino),{email,code_challenge:await huella(verificador),code_challenge_method:'s256'});
   ayuda.hidden=false;ayuda.open=true;
   mensaje('Si tu cuenta está registrada, recibirás un correo de Supabase. Puedes copiar el enlace sin abrirlo y usar el recuadro de abajo.');
  }catch(e){mensaje(e.message==='429'?'Espera unos minutos antes de volver a solicitarlo.':'No se pudo solicitar el enlace. Revisa la conexión y permite el almacenamiento de este sitio.')}
  finally{bloquear(false)}
 };
 async function canjear(codigo,hash=null){
  if(ocupado)return;
  const p=pendiente();
  if((!codigo&&!hash)||!p){mensaje('Abre el enlace más reciente en el navegador donde lo solicitaste o pide uno nuevo.');return}
  bloquear(true);mensaje('Verificando enlace…');
  try{
   const verificar=code=>pedir('token?grant_type=pkce',{auth_code:code,code_verifier:p.verificador});
   let sesion=hash?await pedir('verify',{type:'recovery',token_hash:hash}):await verificar(codigo);
   if(hash&&!sesion.access_token&&sesion.auth_code)sesion=await verificar(sesion.auth_code);
   if(!sesion.access_token||!sesion.user?.email||await huella(sesion.user.email.toLowerCase())!==p.cuenta)throw Error();
   limpiar();acceso=sesion.access_token;entrada.hidden=true;clave.hidden=false;mensaje('');
   temporizador=setTimeout(()=>volver('Sesión vencida. Solicita otro enlace.'),600000);
   nueva.focus();
  }catch{mensaje('El enlace no se pudo verificar. Abre el último correo en el mismo navegador o solicita otro enlace.')}
  finally{bloquear(false)}
 }
 $('continuar').onclick=()=>{
  const valor=$('retorno').value.trim();$('retorno').value='';
  const hash=enlaceDeCorreo(valor,host);
  if(hash)return canjear(null,hash);
  const codigo=extraerCodigo(valor);
  if(codigo&&[location.origin,'https://moneycash-crm-piloto.vercel.app'].includes(new URL(valor).origin))return canjear(codigo);
  mensaje('No se reconoce este enlace. Copia el botón del correo nuevo de Supabase sin abrirlo.');
 };
 clave.onsubmit=async e=>{
  e.preventDefault();if(!acceso||ocupado)return;
  if(nueva.value!==repetir.value){mensaje('Las contraseñas no coinciden.');return}
  bloquear(true);
  try{
   await pedir('user',{password:nueva.value},acceso,'PUT');
   volver('Contraseña actualizada. Entra con tu correo y tu nueva contraseña.');
  }catch(e){if(['401','403'].includes(e.message))volver('El enlace venció. Solicita otro.');else mensaje('No se pudo guardar la contraseña. Prueba con una clave distinta y más larga.')}
  finally{bloquear(false)}
 };
 const u=new URL(location.href);
 ayuda.hidden=!pendiente();
 if(u.searchParams.has('code')||u.searchParams.has('error')||location.hash.includes('error=')){
  history.replaceState(null,'',location.pathname);canjear(extraerCodigo(u.href));
 }
 function cambiar(sesion){
  if(!sesion||ocupado)return;
  limpiar();acceso=sesion;entrada.hidden=true;clave.hidden=false;
  mensaje('Elige una nueva contraseña para el piloto. Al guardar tendrás que entrar de nuevo.');
  temporizador=setTimeout(()=>volver('Sesión vencida. Vuelve a entrar.'),600000);
  nueva.focus();
 }
 return {ocupado:()=>ocupado,limpiar,cambiar};
}
