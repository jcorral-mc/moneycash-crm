create table ensayo_mc.identidades (
 usuario uuid references ensayo_mc.lectores(usuario) on delete cascade,
 corte bigint, bloque text check(bloque in ('CARTERA','CARTERA_JURIDICO')), fila int,
 codigo text not null, nombre text not null check(length(nombre) between 1 and 250),
 primary key(usuario,corte,bloque,fila),
 foreign key(corte,bloque,fila) references ensayo_mc.filas
);
alter table ensayo_mc.identidades enable row level security;
revoke all on ensayo_mc.identidades from public,anon,authenticated,service_role;
create function ensayo_mc.directorio() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('corte',l.corte,'lista',jsonb_agg(jsonb_build_array(i.codigo,i.nombre) order by i.bloque,i.fila))
 from ensayo_mc.lectores l join ensayo_mc.identidades i using(usuario,corte)
 join auth.users u on u.id=l.usuario join ensayo_mc.cortes c on c.id=l.corte
 where l.usuario=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<now()) and c.estado in ('revision','validado')
 group by l.corte
$$;
revoke all on function ensayo_mc.directorio() from public,anon,service_role,authenticated;
grant execute on function ensayo_mc.directorio() to authenticated;
create function public.mc_directorio_corte() returns jsonb language sql stable security invoker set search_path=''
begin atomic
 select ensayo_mc.directorio();
end;
revoke all on function public.mc_directorio_corte() from public,anon,service_role,authenticated;
grant execute on function public.mc_directorio_corte() to authenticated;
