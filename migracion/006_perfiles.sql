alter table ensayo_mc.lectores
 add column perfil text not null default 'inactivo' check(perfil in ('direccion','operaciones','inactivo')),
 add column facultades text[] not null default '{}';
do $$ begin
 if exists(select from ensayo_mc.lectores) then
  if (select count(*) from ensayo_mc.lectores)<>1 or not exists(select from ensayo_mc.lectores where corte=3)
  then raise exception 'Revisar lectores antes de migrar'; end if;
  update ensayo_mc.lectores set perfil='direccion',facultades=array['corte','directorio','gestion','conciliacion'] where corte=3;
 end if;
end $$;
create table ensayo_mc.revision_pagos (
 usuario uuid references ensayo_mc.lectores(usuario) on delete cascade,
 corte bigint, bloque text not null default 'PAGOS_PENDIENTES' check(bloque='PAGOS_PENDIENTES'),
 fila integer, decision text not null check(decision in ('validado','rechazado')),
 momento timestamptz not null default now(),
 primary key(usuario,corte,fila),
 foreign key(corte,bloque,fila) references ensayo_mc.filas
);
alter table ensayo_mc.revision_pagos enable row level security;
revoke all on ensayo_mc.revision_pagos from public,anon,authenticated,service_role;
create or replace function ensayo_mc.consulta(p_bloque text,p_desde integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_corte bigint; v_control jsonb; v_fecha timestamptz; resultado jsonb;
begin
 select c.id,c.control,c.version_hoja into v_corte,v_control,v_fecha
 from ensayo_mc.lectores a join ensayo_mc.cortes c on c.id=a.corte
 join auth.users u on a.usuario=u.id
 where a.perfil='direccion' and 'corte'=any(a.facultades) and a.usuario=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<now())
 and c.estado in ('revision','validado');
 if v_corte is null then raise insufficient_privilege; end if;
 if p_bloque='RESUMEN' then
 return jsonb_build_object('corte',v_corte,'fecha',v_fecha,'conteos',v_control,'activos',
 (select count(*) from ensayo_mc.filas where corte=v_corte and bloque='CARTERA' and (datos->>'SALDO')::numeric>0),
 'saldo',(select sum((datos->>'SALDO')::numeric) from ensayo_mc.filas where corte=v_corte and bloque='CARTERA' and (datos->>'SALDO')::numeric>0),
 'legal',(select sum((datos->>'SALDO_MC')::numeric) from ensayo_mc.filas where corte=v_corte and bloque='CARTERA_JURIDICO' and (datos->>'SALDO_MC')::numeric>0),
 'pendientes',(select count(*) from ensayo_mc.filas where corte=v_corte and bloque='PAGOS_PENDIENTES' and datos->>'ESTATUS'='PENDIENTE'));
 end if;
 if not (v_control ? p_bloque) or p_desde is null or p_desde<0 or p_desde>50000 then raise invalid_parameter_value; end if;
 select coalesce(jsonb_agg(jsonb_build_object('fila',q.fila,'datos',jsonb_strip_nulls(q.datos)) order by q.fila),'[]'::jsonb)
 into resultado from (select fila,datos from ensayo_mc.filas where corte=v_corte and bloque=p_bloque and fila>p_desde order by fila limit 400) q;
 return jsonb_build_object('corte',v_corte,'filas',resultado);
end $$;
create or replace function ensayo_mc.directorio() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('corte',l.corte,'lista',jsonb_agg(jsonb_build_array(i.codigo,i.nombre) order by i.bloque,i.fila))
 from ensayo_mc.lectores l join ensayo_mc.identidades i using(usuario,corte)
 join auth.users u on u.id=l.usuario join ensayo_mc.cortes c on c.id=l.corte
 where l.perfil='direccion' and 'directorio'=any(l.facultades) and l.usuario=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<now()) and c.estado in ('revision','validado')
 group by l.corte
$$;
create or replace function ensayo_mc.ensayo(p_corte bigint,p_revision bigint,p_datos jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_usuario uuid:=auth.uid(); v_rev bigint; v_datos jsonb;
begin
 if v_usuario is null or not exists(
 select 1 from ensayo_mc.lectores l join ensayo_mc.cortes c on c.id=l.corte
 join auth.users u on u.id=l.usuario where l.perfil='direccion' and 'gestion'=any(l.facultades) and l.usuario=v_usuario and l.corte=p_corte
 and c.estado in ('revision','validado') and u.email_confirmed_at is not null
 and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())
 ) then raise insufficient_privilege; end if;
 if p_datos is null then
  select revision,datos into v_rev,v_datos from ensayo_mc.sesiones_prueba where usuario=v_usuario and corte=p_corte;
  return jsonb_build_object('rev',coalesce(v_rev,0),'datos',v_datos);
 end if;
 if p_revision is null or p_revision<0 or octet_length(p_datos::text)>1600000
 or (p_datos->>'version') is distinct from '1' or jsonb_typeof(p_datos->'filas') is distinct from 'array'
 or jsonb_typeof(p_datos->'panel') is distinct from 'object' then raise invalid_parameter_value; end if;
 insert into ensayo_mc.sesiones_prueba(usuario,corte) values(v_usuario,p_corte) on conflict do nothing;
 update ensayo_mc.sesiones_prueba set revision=revision+1,datos=p_datos,modificado=now()
 where usuario=v_usuario and corte=p_corte and revision=p_revision returning revision into v_rev;
 if not found then raise exception 'version desactualizada' using errcode='40001'; end if;
 return jsonb_build_object('rev',v_rev);
end $$;
create or replace function ensayo_mc.gestion_lectura() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare respuesta jsonb;
begin
 if not exists(select from ensayo_mc.lectores l where l.usuario=auth.uid() and l.perfil='direccion' and 'gestion'=any(l.facultades)) then raise insufficient_privilege; end if;
 perform ensayo_mc.consulta('RESUMEN',0);
 select jsonb_build_object('fecha',fecha,'grupos',resumen) into respuesta
 from ensayo_mc.indicadores_gestion order by fecha desc limit 1;
 return respuesta;
end $$;
create function ensayo_mc.turno(p_corte bigint,p_fila integer,p_decision text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); lector ensayo_mc.lectores%rowtype; salida jsonb;
begin
 select l.* into lector from ensayo_mc.lectores l join auth.users u on u.id=l.usuario
 join ensayo_mc.cortes c on c.id=l.corte
 where l.usuario=actor and l.perfil in ('direccion','operaciones')
 and u.email_confirmed_at is not null and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<now()) and c.estado in ('revision','validado')
 for share of l;
 if not found then raise insufficient_privilege; end if;
 if p_corte is null and p_fila is null and p_decision is null then
  return jsonb_build_object('perfil',lector.perfil,'facultades',lector.facultades,'corte',lector.corte);
 end if;
 if p_corte is distinct from lector.corte or not coalesce('conciliacion'=any(lector.facultades),false)
 then raise insufficient_privilege; end if;
 if p_fila is not null or p_decision is not null then
  if p_fila is null or p_decision is null or p_decision not in ('validado','rechazado')
  then raise invalid_parameter_value; end if;
  insert into ensayo_mc.revision_pagos(usuario,corte,fila,decision)
  select actor,p_corte,fila,p_decision from ensayo_mc.filas
  where corte=p_corte and bloque='PAGOS_PENDIENTES' and fila=p_fila and datos->>'ESTATUS'='PENDIENTE'
  on conflict do nothing;
  if not found then raise exception 'Actualizar pendientes' using errcode='40001'; end if;
 end if;
 with q as (
 select f.fila,r.decision,jsonb_build_object('fila',f.fila,'tipo',f.datos->>'TIPO',
 'monto',(f.datos->>'MONTO')::numeric,'cuenta',f.datos->>'CUENTA','fecha',f.datos->'FECHA',
 'decision',r.decision,'momento',r.momento) as item
 from ensayo_mc.filas f left join ensayo_mc.revision_pagos r
 on r.usuario=actor and r.corte=f.corte and r.fila=f.fila
 where f.corte=p_corte and f.bloque='PAGOS_PENDIENTES' and f.datos->>'ESTATUS'='PENDIENTE'
 )
 select jsonb_build_object('ok',true,'corte',p_corte,'perfil',lector.perfil,'facultades',lector.facultades,
 'pendientes',coalesce(jsonb_agg(item order by fila) filter(where decision is null),'[]'::jsonb),
 'revisados',coalesce(jsonb_agg(item order by fila) filter(where decision is not null),'[]'::jsonb))
 into salida from q;
 return salida;
end $$;
revoke all on function ensayo_mc.turno(bigint,integer,text) from public,anon,authenticated,service_role;
grant execute on function ensayo_mc.turno(bigint,integer,text) to authenticated;
create function public.mc_turno_piloto(p_corte bigint,p_fila integer,p_decision text)
returns jsonb language sql security invoker set search_path=''
begin atomic
 select ensayo_mc.turno(p_corte,p_fila,p_decision);
end;
revoke all on function public.mc_turno_piloto(bigint,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.mc_turno_piloto(bigint,integer,text) to authenticated;
