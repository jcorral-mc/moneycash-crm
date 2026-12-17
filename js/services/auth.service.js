// Servicio de autenticación y roles (módulo Login)
// Réplica de: login(usuario,password,deviceId) + lectura de rol del Script.
import { db } from '../lib/supabase.js';

export async function getSession() {
  const { data:{ session } } = await db.auth.getSession();
  return session;
}

export async function login(email, password) {
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  // Bitácora de acceso (hoja ACCESOS del Script)
  try { await db.from('accesos').insert({ usuario: email, resultado: error?'FALLO':'OK', detalle: error?error.message:'' }); } catch(_) {}
  if (error) throw error;
  return data.session;
}

export async function logout() { await db.auth.signOut(); }

import { ROLES } from '../config.js';
export async function getPerfil(session){
 const email=session?.user?.email;
 if(!email)throw Error('Sesión inválida');
 const {data,error}=await db.from('perfiles').select('*').eq('email',email).maybeSingle();
 const rol=String(data?.rol||'').toUpperCase();
 if(error||!Object.hasOwn(ROLES,rol)||data.activo===false||(rol==='EJECUTIVO'&&!data.ejecutivo)){
 await logout();throw Error('Perfil no autorizado')}
 return {...data,rol,email};
}
