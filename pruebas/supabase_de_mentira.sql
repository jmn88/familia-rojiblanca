-- Prepara un PostgreSQL vacio para que se parezca a Supabase, y nada mas.
--
-- SOLO para la base de datos de usar y tirar de las pruebas (ver
-- pruebas/probar_sql.sh). No se ejecuta nunca en la de verdad: esta fuera de la
-- carpeta sql/ a proposito, que es la que se aplica sola.
--
-- Lo que Supabase trae de serie y nuestros ficheros dan por hecho: los roles de
-- la web, pgcrypto en el esquema «extensions» y, muy importante, que todo lo
-- que se crea en «public» nace ABIERTO a esos roles. Sin esto ultimo, un
-- permiso olvidado pasaria la prueba aqui y seria un agujero alli.

do $$
declare r text;
begin
  -- los roles son de todo el servidor, no de una base de datos: la segunda vez
  -- ya existen
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    if not exists (select 1 from pg_roles where rolname = r) then
      execute format('create role %I nologin', r);
    end if;
  end loop;
end $$;

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

grant usage on schema public, extensions to anon, authenticated, service_role;

alter default privileges in schema public grant all on tables    to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

do $$ begin
  execute format('alter database %I set search_path = "$user", public, extensions', current_database());
end $$;
