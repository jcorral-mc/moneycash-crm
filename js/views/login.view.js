import { login } from '../services/auth.service.js';
import { el } from '../lib/dom.js';
import { ROLES } from '../config.js';
export function renderLogin(onSuccess){
 const root=el(`<div class="login-screen"><div class="login-box">
 <h1 style="color:#102b48;letter-spacing:-1px">MONEY<span style="color:#ab7b32">CASH</span></h1>
 <p style="color:#546577;margin:10px 0 24px;line-height:1.5">CRM de pruebas · Datos ficticios<br>Elige un perfil para simular la operación.</p>
 <label for="perfil">Perfil de prueba</label>
 <select id="perfil" style="width:100%;padding:12px;border:1px solid #ccc;border-radius:9px">${Object.entries(ROLES).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')}</select>
 <button id="lg-btn">Entrar al simulador</button>
 <p style="font-size:13px;line-height:1.5;color:#657388;margin-top:18px">No ingreses datos reales. Recarga para restablecer los ejemplos. No se envían mensajes.</p>
 <p style="margin-top:18px"><a href="./corte.html" style="color:#174f76;font-weight:700">Comparar corte de Sheets · Acceso privado →</a></p><div role="alert"></div></div></div>`);
 root.querySelector('button').onclick=async()=>{try{await onSuccess(await login(root.querySelector('select').value+'@example.invalid','simulado'))}catch(e){root.querySelector('[role=alert]').textContent=e.message}};
 return root;
}
