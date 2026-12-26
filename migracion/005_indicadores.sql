create table ensayo_mc.indicadores_gestion (
  fecha date primary key,
  resumen jsonb not null check(jsonb_typeof(resumen)='array')
);
alter table ensayo_mc.indicadores_gestion enable row level security;
revoke all on ensayo_mc.indicadores_gestion from public, anon, authenticated, service_role;
create function ensayo_mc.gestion_lectura() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare respuesta jsonb;
begin
 perform ensayo_mc.consulta('RESUMEN',0);
 select jsonb_build_object('fecha',fecha,'grupos',resumen) into respuesta
 from ensayo_mc.indicadores_gestion order by fecha desc limit 1;
 return respuesta;
end $$;
revoke all on function ensayo_mc.gestion_lectura() from public,anon,authenticated,service_role;
grant execute on function ensayo_mc.gestion_lectura() to authenticated;
create function public.mc_gestion_lectura() returns jsonb language sql stable security invoker set search_path=''
begin atomic
 select ensayo_mc.gestion_lectura();
end;
revoke all on function public.mc_gestion_lectura() from public,anon,authenticated,service_role;
grant execute on function public.mc_gestion_lectura() to authenticated;
