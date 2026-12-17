create schema ensayo_mc;
revoke all on schema ensayo_mc from public,anon,authenticated,service_role;
create table ensayo_mc.cortes (
 id bigint generated always as identity primary key,
 version_hoja timestamptz not null unique,
 creado timestamptz not null default now(),
 estado text not null default 'cargando' check (estado in ('cargando','revision','validado')),
 control jsonb not null
);
create table ensayo_mc.filas (
 corte bigint not null references ensayo_mc.cortes,
 bloque text not null check (bloque ~ '^[A-Z_]+$'),
 fila integer not null check(fila>1),
 datos jsonb not null check(jsonb_typeof(datos)='object'),
 primary key(corte,bloque,fila)
);
alter table ensayo_mc.cortes enable row level security;
alter table ensayo_mc.filas enable row level security;
revoke all on all tables in schema ensayo_mc from public,anon,authenticated,service_role;
revoke all on all sequences in schema ensayo_mc from public,anon,authenticated,service_role;
