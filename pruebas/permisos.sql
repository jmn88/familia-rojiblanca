-- Con TODO el SQL aplicado, la clave publica de la web no puede tocar las
-- tablas ni llamar a las funciones de los robots.
--
-- Los ficheros 05 a 09 ya lo miran cada uno por su lado mientras se aplican;
-- esto lo repasa todo, al final y tambien entre fichero y fichero (ver
-- aplicar_vigilando en probar_sql.sh).

do $$
declare
  v_mal  text;
  fallos text := '';
begin
  select string_agg(distinct c.relname, ', ') into v_mal
    from pg_class c
    cross join unnest(array['anon', 'authenticated']) rol
    cross join unnest(array['select', 'insert', 'update', 'delete']) permiso
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm', 'p')
     and has_table_privilege(rol, c.oid, permiso);
  if v_mal is not null then
    fallos := fallos || E'\n- tablas abiertas a la clave publica: ' || v_mal;
  end if;

  select string_agg(relname, ', ') into v_mal
    from pg_class
   where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity;
  if v_mal is not null then
    fallos := fallos || E'\n- tablas sin RLS: ' || v_mal;
  end if;

  select string_agg(distinct p.proname, ', ') into v_mal
    from pg_proc p
    cross join unnest(array['anon', 'authenticated']) rol
   where p.pronamespace = 'public'::regnamespace
     and p.proname not like 'api\_%'
     and has_function_privilege(rol, p.oid, 'execute');
  if v_mal is not null then
    fallos := fallos || E'\n- funciones que no son de la web (api_*) abiertas a la clave publica: ' || v_mal;
  end if;

  if fallos <> '' then
    raise exception 'PERMISOS: HAY FALLOS %', fallos;
  end if;
end $$;
