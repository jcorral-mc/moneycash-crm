create table ensayo_mc.lectores (
 usuario uuid primary key references auth.users(id) on delete cascade,
 corte bigint not null references ensayo_mc.cortes(id)
);
alter table ensayo_mc.lectores enable row level security;
revoke all on ensayo_mc.lectores from public,anon,authenticated,service_role;

create function ensayo_mc.consulta(p_bloque text,p_desde integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_corte bigint; v_control jsonb; v_fecha timestamptz; resultado jsonb;
begin
 select c.id,c.control,c.version_hoja into v_corte,v_control,v_fecha
 from ensayo_mc.lectores a join ensayo_mc.cortes c on c.id=a.corte
 join auth.users u on a.usuario=u.id
 where a.usuario=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null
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
revoke all on function ensayo_mc.consulta(text,integer) from public,anon,service_role,authenticated;
grant execute on function ensayo_mc.consulta(text,integer) to authenticated;
create function public.mc_corte_lectura(p_bloque text, p_desde integer default 0)
returns jsonb language sql stable security invoker set search_path='' 
begin atomic
 select ensayo_mc.consulta(p_bloque,p_desde);
end;
revoke all on function public.mc_corte_lectura(text,integer) from public,anon,service_role,authenticated;
grant execute on function public.mc_corte_lectura(text,integer) to authenticated;
