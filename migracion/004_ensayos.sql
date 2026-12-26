create table ensayo_mc.sesiones_prueba(
 usuario uuid not null references ensayo_mc.lectores(usuario) on delete cascade,
 corte bigint not null references ensayo_mc.cortes(id),
 revision bigint not null default 0,
 datos jsonb,
 modificado timestamptz not null default now(),
 primary key(usuario,corte)
);
alter table ensayo_mc.sesiones_prueba enable row level security;
revoke all on ensayo_mc.sesiones_prueba from public,anon,authenticated,service_role;
create function ensayo_mc.ensayo(p_corte bigint,p_revision bigint,p_datos jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_usuario uuid:=auth.uid(); v_rev bigint; v_datos jsonb;
begin
 if v_usuario is null or not exists(
 select 1 from ensayo_mc.lectores l join ensayo_mc.cortes c on c.id=l.corte
 join auth.users u on u.id=l.usuario where l.usuario=v_usuario and l.corte=p_corte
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
revoke all on function ensayo_mc.ensayo(bigint,bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function ensayo_mc.ensayo(bigint,bigint,jsonb) to authenticated;
create function public.mc_ensayo_gestion(p_corte bigint,p_revision bigint,p_datos jsonb)
returns jsonb language sql security invoker set search_path=''
begin atomic
 select ensayo_mc.ensayo(p_corte,p_revision,p_datos);
end;
revoke all on function public.mc_ensayo_gestion(bigint,bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.mc_ensayo_gestion(bigint,bigint,jsonb) to authenticated;
