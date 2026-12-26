begin;
do $$ begin
 if (select count(*) from ensayo_mc.lectores)<>1 then raise exception 'Solo piloto individual'; end if;
 perform set_config('request.jwt.claim.sub',(select usuario::text from ensayo_mc.lectores),true);
 if has_function_privilege('anon','public.mc_turno_piloto(bigint,integer,text)','execute')
 or has_table_privilege('authenticated','ensayo_mc.revision_pagos','select') then raise exception 'Privilegios'; end if;
end $$;
set local role authenticated;
do $$ begin
 if public.mc_turno_piloto(null,null,null)->>'perfil' is distinct from 'direccion'
 or public.mc_corte_lectura('RESUMEN',0)->>'corte' is distinct from '3'
 or public.mc_directorio_corte() is null or public.mc_gestion_lectura() is null
 or public.mc_ensayo_gestion(3,null,null) is null then raise exception 'Acceso inicial'; end if;
end $$;
reset role;
insert into ensayo_mc.filas values(3,'PAGOS_PENDIENTES',999999,'{"ESTATUS":"PENDIENTE","MONTO":35,"TIPO":"PRUEBA"}');
update ensayo_mc.lectores set perfil='operaciones',facultades=array['conciliacion'];
set local role authenticated;
do $$ declare r jsonb; n int; begin
 begin perform public.mc_corte_lectura('CARTERA',0); raise exception 'Cartera'; exception when insufficient_privilege then null; end;
 begin perform public.mc_gestion_lectura(); raise exception 'Historia'; exception when insufficient_privilege then null; end;
 begin perform public.mc_ensayo_gestion(3,null,null); raise exception 'Ensayo'; exception when insufficient_privilege then null; end;
 if public.mc_directorio_corte() is not null then raise exception 'Directorio'; end if;
 begin perform public.mc_turno_piloto(2,null,null); raise exception 'Corte'; exception when insufficient_privilege then null; end;
 r:=public.mc_turno_piloto(3,null,null);
 n:=jsonb_array_length(r->'pendientes');
 if n<1 or r::text ilike '%"cliente":%' then raise exception 'Cola'; end if;
 r:=public.mc_turno_piloto(3,999999,'validado');
 if jsonb_array_length(r->'pendientes') is distinct from n-1 then raise exception 'No descontado'; end if;
 begin perform public.mc_turno_piloto(3,999999,'rechazado'); raise exception 'Duplicado'; exception when serialization_failure then null; end;
end $$;
reset role;
update ensayo_mc.lectores set facultades='{}';
set local role authenticated;
do $$ begin
 begin perform public.mc_turno_piloto(3,null,null); raise exception 'Sin facultad'; exception when insufficient_privilege then null; end;
end $$;
reset role;
update ensayo_mc.lectores set perfil='inactivo';
set local role authenticated;
do $$ begin
 begin perform public.mc_turno_piloto(null,null,null); raise exception 'Inactivo'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select true as pruebas_correctas;
rollback;
