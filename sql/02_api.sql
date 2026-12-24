-- Familia Rojiblanca 26/27 — API
--
-- Todo lo que hace la web pasa por estas funciones. Son SECURITY DEFINER: se
-- ejecutan con permisos del propietario, de modo que son las unicas que pueden
-- leer y escribir en unas tablas que estan cerradas a cal y canto. Aqui dentro,
-- y no en el navegador, se comprueban el PIN y la hora de cierre.

-- ---------------------------------------------------------------- helpers ---

create or replace function f_cierre_efectivo(p_cierre timestamptz, p_prorroga timestamptz)
returns timestamptz language sql immutable as $$
  select coalesce(greatest(p_cierre, p_prorroga), p_cierre)
$$;

create or replace function f_puntos(p_aciertos int)
returns int language sql immutable strict as $$
  select case p_aciertos
           when 11 then 100
           when 10 then 50
           when  9 then 25
           when  8 then 10
           when  7 then 5
           when  6 then 1
           else 0
         end
$$;

create or replace function f_aciertos(p_picks int[], p_oficial int[])
returns int language sql immutable strict as $$
  select count(*)::int from unnest(p_picks) x where x = any(p_oficial)
$$;

create or replace function f_participante(p_token uuid)
returns int language sql stable security definer
set search_path = public, extensions, pg_temp as $$
  select participante_id from sesiones
   where token = p_token and expira > now() and not es_admin
$$;

create or replace function f_es_admin(p_token uuid)
returns boolean language sql stable security definer
set search_path = public, extensions, pg_temp as $$
  select coalesce((select es_admin from sesiones where token = p_token and expira > now()), false)
$$;

-- El proximo partido: la jornada de numero mas bajo cuyo plazo sigue abierto.
-- Es la unica en la que se puede meter alineacion; las demas ni se ofrecen ni se
-- aceptan, para que nadie se lie enviando un once a la jornada equivocada.
create or replace function f_jornada_proxima()
returns int language sql stable security definer
set search_path = public, extensions, pg_temp as $$
  select id from jornadas
   where now() < f_cierre_efectivo(cierre, prorroga_hasta)
   order by numero
   limit 1
$$;

-- ------------------------------------------------------------------ estado ---

create or replace function api_estado(p_token uuid default null)
returns json language sql stable security definer
set search_path = public, extensions, pg_temp as $$
  select json_build_object(
    'ok', true,
    'ahora', now(),
    'participantes', (
      select coalesce(json_agg(json_build_object(
               'id', id, 'nombre', nombre, 'tiene_pin', pin_hash is not null,
               -- quien tiene avisos por correo solo lo ve el administrador, y
               -- aun asi nunca el correo entero: la pista y nada mas
               'avisos', case when f_es_admin(p_token) then avisos end,
               'email_pista', case when f_es_admin(p_token) then email_pista end)
             order by nombre), '[]'::json)
      from participantes where activo),
    'jugadores', (
      select coalesce(json_agg(json_build_object(
               'id', id, 'dorsal', dorsal, 'nombre', nombre, 'posicion', posicion,
               'pos1', pos1, 'pos2', pos2, 'activo', activo)
             order by array_position(array['POR','DEF','MED','DEL'], posicion), dorsal), '[]'::json)
      -- Van TODOS, tambien los dados de baja, y con su marca 'activo' para que
      -- el selector los esconda. No es un descuido: el que se vende sigue
      -- estando en el once oficial y en las alineaciones de las jornadas ya
      -- jugadas, y si la web no sabe quien es el 23, escribe «#23» en vez de
      -- «Oso» y se lo salta al dibujar el campo. Los puntos no se tocan (se
      -- calculan comparando identificadores), pero el historial se lee mal.
      -- Que no se pueda alinear a un jugador de baja lo garantiza api_guardar,
      -- en SQL, que es donde tiene que estar.
      from jugadores),
    'jornadas', (
      select coalesce(json_agg(json_build_object(
               'id', id, 'numero', numero, 'rival', rival, 'en_casa', en_casa,
               'kickoff', kickoff,
               'hora_confirmada', hora_confirmada,
               'cierre', f_cierre_efectivo(cierre, prorroga_hasta),
               'prorrogada', prorroga_hasta is not null,
               'cerrada', now() >= f_cierre_efectivo(cierre, prorroga_hasta),
               'es_proxima', id is not distinct from f_jornada_proxima(),
               'convocatoria', convocatoria,
               'tiene_propuesta', once_propuesto is not null,
               -- el horario que ha visto el robot del calendario: solo le
               -- interesa a quien puede corregirlo
               'horario_aviso',    case when f_es_admin(p_token) then horario_aviso end,
               'horario_del_club', case when f_es_admin(p_token) then horario_fuente is not null end,
               'horario_visto_en', case when f_es_admin(p_token) then horario_visto_en end,
               'publicada', once_oficial is not null)
             order by numero), '[]'::json)
      from jornadas),
    -- Quien ha pedido entrar en la porra y sigue esperando. Solo lo ve el
    -- administrador, que es quien aprueba; y nunca sale de aqui ni el PIN ni el
    -- correo entero, igual que con los participantes.
    'solicitudes', case when f_es_admin(p_token) then (
      select coalesce(json_agg(json_build_object(
               'id', id, 'nombre', nombre, 'email_pista', email_pista,
               'avisos', avisos, 'creada_en', creada_en)
             order by creada_en), '[]'::json)
        from solicitudes where estado = 'pendiente') end,
    -- a quien se le avisa por correo cuando entra una solicitud
    'avisar_a', case when f_es_admin(p_token) then
      (select nullif(btrim(valor), '')::int from config where clave = 'admin_participante') end,
    'sesion', (
      select json_build_object('participante_id', s.participante_id, 'es_admin', s.es_admin,
                               'nombre', p.nombre,
                               -- tus avisos por correo: si estan encendidos, la
                               -- pista de tu direccion y si ya se te pregunto
                               'avisos', coalesce(p.avisos, false),
                               'avisos_preguntado', coalesce(p.avisos_preguntado, false),
                               'email_pista', p.email_pista)
      from sesiones s left join participantes p on p.id = s.participante_id
      where s.token = p_token and s.expira > now())
  )
$$;

-- ------------------------------------------------------------ freno al PIN ---
-- Con la que se hace la huella de la conexion. Se crea sola la primera vez.
insert into config (clave, valor)
values ('conexion_clave', gen_random_uuid()::text || gen_random_uuid()::text)
on conflict (clave) do nothing;

-- La huella de la conexion desde la que llega la peticion, o null si no se sabe.
--
-- Se mira 'cf-connecting-ip', que la escribe Cloudflare (por donde pasa todo lo
-- de Supabase). NO vale 'x-forwarded-for', aunque salga en su documentacion: su
-- primera direccion la escribe quien llama, y puede poner lo que quiera.
-- En IPv6 cada casa tiene millones de direcciones: cuenta el tramo /64 entero.
create or replace function f_conexion()
returns text language plpgsql stable security definer
set search_path = public, extensions, pg_temp as $$
declare v_ip inet;
begin
  v_ip := (nullif(current_setting('request.headers', true), '')::json->>'cf-connecting-ip')::inet;
  if v_ip is null then return null; end if;
  if family(v_ip) = 6 then v_ip := network(set_masklen(v_ip, 64)); end if;
  return (select encode(sha256(convert_to(valor || v_ip::text, 'UTF8')), 'hex')
            from config where clave = 'conexion_clave');
exception when others then
  return null;                       -- una cabecera rara no puede impedir entrar
end $$;

-- ¿Hay que parar este intento de entrar? (p_participante null = el administrador)
--
-- Antes eran 8 fallos por cuarto de hora y nombre, vinieran de donde vinieran:
-- cualquiera podia fallar a proposito y dejar a otro sin entrar. Ahora:
--
--   * cada conexion responde de sus fallos: 8 por cuarto de hora y 20 por hora;
--   * entre todas las conexiones desconocidas, 32 por hora. Es el mismo ritmo que
--     habia antes (8 x 4), asi que probar PIN desde muchos sitios no sale mas a
--     cuenta. Una sola no llega a gastarlos, porque se queda en 20;
--   * a quien ya ha entrado con ese nombre desde esa conexion en los ultimos 90
--     dias, los fallos de los demas no le afectan.
--
-- Sin saber la conexion se queda en lo de antes: 8 por cuarto de hora entre todos.
create or replace function f_freno(p_participante int)
returns boolean language plpgsql stable security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_con       text := f_conexion();
  v_conocidas text[];
  v_cuarto    int;
  v_hora      int;
  v_extranos  int;
begin
  select coalesce(array_agg(distinct conexion), '{}') into v_conocidas
    from intentos_login
   where participante_id is not distinct from p_participante
     and exito and conexion is not null and cuando > now() - interval '90 days';

  select count(*) filter (where conexion is not distinct from v_con
                            and cuando > now() - interval '15 minutes'),
         count(*) filter (where conexion = v_con),
         count(*) filter (where conexion is null or not (conexion = any(v_conocidas)))
    into v_cuarto, v_hora, v_extranos
    from intentos_login
   where participante_id is not distinct from p_participante
     and not exito and cuando > now() - interval '1 hour';

  return v_cuarto >= 8 or v_hora >= 20
      or (v_extranos >= 32 and not coalesce(v_con = any(v_conocidas), false));
end $$;

-- ------------------------------------------------------------------ login ---

create or replace function api_login(p_participante int, p_pin text)
returns json language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v       participantes;
  v_token uuid;
  v_nuevo boolean;
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    return json_build_object('ok', false, 'error', 'El PIN son 4 digitos');
  end if;

  select * into v from participantes where id = p_participante and activo;
  if not found then
    return json_build_object('ok', false, 'error', 'Participante no valido');
  end if;

  if f_freno(p_participante) then
    return json_build_object('ok', false, 'error', 'Demasiados intentos fallidos, prueba dentro de un rato');
  end if;

  v_nuevo := v.pin_hash is null;
  if v_nuevo then
    update participantes set pin_hash = crypt(p_pin, gen_salt('bf')) where id = v.id;
  elsif v.pin_hash <> crypt(p_pin, v.pin_hash) then
    insert into intentos_login(participante_id, exito, conexion) values (p_participante, false, f_conexion());
    return json_build_object('ok', false, 'error', 'PIN incorrecto');
  end if;

  insert into intentos_login(participante_id, exito, conexion) values (p_participante, true, f_conexion());
  insert into sesiones(participante_id) values (v.id) returning token into v_token;

  return json_build_object('ok', true, 'token', v_token, 'nombre', v.nombre,
                           'participante_id', v.id, 'pin_nuevo', v_nuevo);
end $$;

create or replace function api_logout(p_token uuid)
returns json language sql security definer
set search_path = public, extensions, pg_temp as $$
  with x as (delete from sesiones where token = p_token returning 1)
  select json_build_object('ok', true)
$$;

-- ------------------------------------------------------------ alineaciones ---

create or replace function api_guardar(p_token uuid, p_jornada int, p_picks int[])
returns json language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_yo int;
  j    jornadas;
  n    int;
begin
  v_yo := f_participante(p_token);
  if v_yo is null then
    return json_build_object('ok', false, 'error', 'Sesion caducada, vuelve a entrar');
  end if;

  select * into j from jornadas where id = p_jornada;
  if not found then
    return json_build_object('ok', false, 'error', 'Jornada no encontrada');
  end if;

  if now() >= f_cierre_efectivo(j.cierre, j.prorroga_hasta) then
    return json_build_object('ok', false, 'error', 'El plazo esta cerrado');
  end if;

  -- En cuanto se conoce el once (aunque sea solo la propuesta del robot, sin
  -- confirmar todavia) se corta el envio, aunque el reloj del cierre normal no
  -- haya llegado. El club a veces publica la alineacion minutos antes de que
  -- cierre el plazo, y no tendria sentido dejar cambiar el once ya sabiendo
  -- quien juega de verdad.
  if j.once_oficial is not null or j.once_propuesto is not null then
    return json_build_object('ok', false, 'error',
      'Ya se conoce el once del Sevilla: el plazo se ha cerrado antes de tiempo');
  end if;

  -- Solo se juega al proximo partido. Aunque alguien trastee la pagina para
  -- mandar un once a una jornada de dentro de tres meses, aqui se rechaza.
  if j.id <> f_jornada_proxima() then
    return json_build_object('ok', false, 'error',
      'Solo se puede enviar la alineacion del proximo partido');
  end if;

  if coalesce(array_length(p_picks, 1), 0) <> 11 then
    return json_build_object('ok', false, 'error', 'Tienes que elegir exactamente 11 jugadores');
  end if;

  select count(distinct x) into n from unnest(p_picks) x;
  if n <> 11 then
    return json_build_object('ok', false, 'error', 'Hay jugadores repetidos');
  end if;

  select count(*) into n from jugadores where id = any(p_picks) and activo;
  if n <> 11 then
    return json_build_object('ok', false, 'error', 'Algun jugador no esta en la plantilla');
  end if;

  -- Con la convocatoria cargada, el once sale de ella y de ningun otro sitio.
  -- Sin convocatoria (null) vale toda la plantilla, como toda la vida.
  if j.convocatoria is not null
     and exists (select 1 from unnest(p_picks) x where not (x = any(j.convocatoria))) then
    return json_build_object('ok', false, 'error',
      'Solo puedes alinear a jugadores de la convocatoria');
  end if;

  insert into alineaciones (jornada_id, participante_id, picks)
  values (p_jornada, v_yo, p_picks)
  on conflict (jornada_id, participante_id)
  do update set picks = excluded.picks, actualizada_en = now();

  return json_build_object('ok', true, 'guardada_en', now());
end $$;

-- Detalle de una jornada. Antes del cierre solo devuelve tu propia alineacion
-- y quien ha enviado ya; los onces ajenos no salen de la base de datos.
create or replace function api_jornada(p_jornada int, p_token uuid default null)
returns json language plpgsql stable security definer
set search_path = public, extensions, pg_temp as $$
declare
  j         jornadas;
  v_cierre  timestamptz;
  v_cerrada boolean;
  v_yo      int;
  v_filas   json;
begin
  select * into j from jornadas where id = p_jornada;
  if not found then
    return json_build_object('ok', false, 'error', 'Jornada no encontrada');
  end if;

  v_cierre  := f_cierre_efectivo(j.cierre, j.prorroga_hasta);
  v_cerrada := now() >= v_cierre;
  v_yo      := f_participante(p_token);

  select coalesce(json_agg(json_build_object(
           'participante_id', t.id,
           'nombre',         t.nombre,
           'participo',      t.participo,
           'picks',          t.picks,
           'aciertos',       t.aciertos,
           'puntos',         t.puntos,
           'enviada_en',     t.enviada_en,
           'actualizada_en', t.actualizada_en)
         order by t.orden, t.nombre), '[]'::json)
    into v_filas
  from (
    select p.id, p.nombre,
           (a.jornada_id is not null) as participo,
           case when v_cerrada or p.id = v_yo then a.picks end as picks,
           case when j.once_oficial is null then null
                else f_aciertos(a.picks, j.once_oficial) end as aciertos,
           case when j.once_oficial is null then null
                when a.picks is null then 0
                else f_puntos(f_aciertos(a.picks, j.once_oficial)) end as puntos,
           -- las horas de envio se revelan con las alineaciones: al cierre, o
           -- las tuyas propias antes
           case when v_cerrada or p.id = v_yo then a.enviada_en end as enviada_en,
           case when v_cerrada or p.id = v_yo then a.actualizada_en end as actualizada_en,
           case when j.once_oficial is null then 0
                when a.picks is null then 0
                else -f_puntos(f_aciertos(a.picks, j.once_oficial)) end as orden
      from participantes p
      left join alineaciones a on a.jornada_id = j.id and a.participante_id = p.id
     where p.activo
  ) t;

  return json_build_object(
    'ok', true,
    'jornada', json_build_object(
      'id', j.id, 'numero', j.numero, 'rival', j.rival, 'en_casa', j.en_casa,
      'kickoff', j.kickoff, 'hora_confirmada', j.hora_confirmada,
      'cierre', v_cierre, 'prorrogada', j.prorroga_hasta is not null,
      'cerrada', v_cerrada, 'es_proxima', j.id is not distinct from f_jornada_proxima(),
      'convocatoria', j.convocatoria, 'convocatoria_en', j.convocatoria_en,
      'convocatoria_fuente', j.convocatoria_fuente,
      'once_oficial', j.once_oficial,
      'once_propuesto', j.once_propuesto, 'once_propuesto_fuente', j.once_propuesto_fuente,
      'once_robot_intento', j.once_robot_intento, 'once_robot_motivo', j.once_robot_motivo,
      'publicada', j.once_oficial is not null, 'publicada_en', j.publicada_en),
    'filas', v_filas);
end $$;

-- ---------------------------------------------------------------- general ---

create or replace function api_general()
returns json language sql stable security definer
set search_path = public, extensions, pg_temp as $$
  with base as (
    select p.id, p.nombre, j.numero,
           (a.jornada_id is not null) as participo,
           case when a.picks is null then 0
                else f_puntos(f_aciertos(a.picks, j.once_oficial)) end as puntos,
           f_aciertos(a.picks, j.once_oficial) as aciertos
      from participantes p
      cross join jornadas j
      left join alineaciones a on a.jornada_id = j.id and a.participante_id = p.id
     where p.activo and j.once_oficial is not null
  ),
  tot as (
    select p.id, p.nombre,
           coalesce(sum(b.puntos), 0)::int          as puntos,
           count(*) filter (where b.participo)::int as jugadas,
           coalesce(sum(b.aciertos), 0)::int        as aciertos,
           coalesce(max(b.puntos), 0)::int          as mejor
      from participantes p
      left join base b on b.id = p.id
     where p.activo
     group by p.id, p.nombre
  )
  select json_build_object(
    'ok', true,
    'tabla', (
      select coalesce(json_agg(json_build_object(
               'puesto', r.puesto, 'participante_id', r.id, 'nombre', r.nombre,
               'puntos', r.puntos, 'jugadas', r.jugadas,
               'aciertos', r.aciertos, 'mejor', r.mejor)
             order by r.puntos desc, r.nombre), '[]'::json)
      from (select t.*, rank() over (order by t.puntos desc) as puesto from tot t) r),
    'detalle', (
      select coalesce(json_agg(json_build_object(
               'participante_id', b.id, 'numero', b.numero,
               'puntos', b.puntos, 'aciertos', b.aciertos, 'participo', b.participo)), '[]'::json)
      from base b)
  )
$$;

-- ------------------------------------------------------------------ admin ---

create or replace function api_admin_login(p_pass text)
returns json language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare v_hash text; v_token uuid; v_nueva boolean;
begin
  if length(coalesce(p_pass, '')) < 6 then
    return json_build_object('ok', false, 'error', 'La contrasena debe tener al menos 6 caracteres');
  end if;

  if f_freno(null) then
    return json_build_object('ok', false, 'error', 'Demasiados intentos fallidos, prueba dentro de un rato');
  end if;

  select valor into v_hash from config where clave = 'admin_pass_hash';
  v_nueva := v_hash is null;

  if v_nueva then
    insert into config (clave, valor) values ('admin_pass_hash', crypt(p_pass, gen_salt('bf')));
  elsif v_hash <> crypt(p_pass, v_hash) then
    insert into intentos_login(participante_id, exito, conexion) values (null, false, f_conexion());
    return json_build_object('ok', false, 'error', 'Contrasena incorrecta');
  end if;

  insert into intentos_login(participante_id, exito, conexion) values (null, true, f_conexion());
  insert into sesiones(participante_id, es_admin) values (null, true) returning token into v_token;
  return json_build_object('ok', true, 'token', v_token, 'password_nueva', v_nueva);
end $$;

-- Cambia la firma (se le anade p_hora_confirmada), asi que hay que retirar la
-- version antigua: si no, quedarian las dos y PostgREST no sabria cual llamar.
drop function if exists api_admin_jornada(uuid, int, int, text, boolean, timestamptz, int);

create or replace function api_admin_jornada(
  p_token uuid, p_id int, p_numero int, p_rival text,
  p_en_casa boolean, p_kickoff timestamptz, p_minutos_antes int default 60,
  p_hora_confirmada boolean default false)
returns json language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare v_cierre timestamptz; v_id int;
begin
  if not f_es_admin(p_token) then return json_build_object('ok', false, 'error', 'No autorizado'); end if;
  if p_numero is null or p_numero < 1 or p_numero > 38 then
    return json_build_object('ok', false, 'error', 'La jornada va de 1 a 38');
  end if;
  if coalesce(trim(p_rival), '') = '' then
    return json_build_object('ok', false, 'error', 'Falta el rival');
  end if;

  v_cierre := p_kickoff - make_interval(mins => coalesce(p_minutos_antes, 60));

  -- Al guardar desde aqui la hora pasa a ser de una persona (horario_fuente a
  -- null), y el robot del calendario ya no la pisa: si vuelve a ver otra cosa,
  -- lo apunta en horario_aviso y lo enseña en Admin. Y ese aviso, si lo habia,
  -- se da por atendido: para eso acaba de repasarse la jornada.
  if p_id is null then
    insert into jornadas (numero, rival, en_casa, kickoff, cierre, hora_confirmada)
    values (p_numero, trim(p_rival), p_en_casa, p_kickoff, v_cierre, coalesce(p_hora_confirmada, false))
    on conflict (numero) do update
      set rival = excluded.rival, en_casa = excluded.en_casa,
          kickoff = excluded.kickoff, cierre = excluded.cierre,
          hora_confirmada = excluded.hora_confirmada,
          horario_fuente = null, horario_aviso = null
    returning id into v_id;
  else
    update jornadas set numero = p_numero, rival = trim(p_rival), en_casa = p_en_casa,
                        kickoff = p_kickoff, cierre = v_cierre,
                        hora_confirmada = coalesce(p_hora_confirmada, false),
                        horario_fuente = null, horario_aviso = null
     where id = p_id returning id into v_id;
  end if;

  return json_build_object('ok', true, 'id', v_id, 'cierre', v_cierre);
end $$;

create or replace function api_admin_prorrogar(p_token uuid, p_jornada int, p_minutos int)
returns json language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare v timestamptz;
begin
  if not f_es_admin(p_token) then return json_build_object('ok', false, 'error', 'No autorizado'); end if;

  update jornadas
     set prorroga_hasta = greatest(f_cierre_efectivo(cierre, prorroga_hasta), now())
                          + make_interval(mins => p_minutos)
   where id = p_jornada
   returning prorroga_hasta into v;

  if v is null then return json_build_object('ok', false, 'error', 'Jornada no encontrada'); end if;
  return json_build_object('ok', true, 'cierre', v);
end $$;

-- ---------------------------------------------------------- convocatoria ---
-- La lista de convocados del partido. Mientras esta puesta, ni los
-- participantes ni el propio administrador pueden alinear a nadie de fuera.
-- Quitarla (p_jugadores null) deja otra vez disponible toda la plantilla.

create or replace function api_admin_convocatoria(p_token uuid, p_jornada int, p_jugadores int[])
returns json language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare n int; v_total int; v_afectadas int; v_id int;
begin
  if not f_es_admin(p_token) then return json_build_object('ok', false, 'error', 'No autorizado'); end if;

  if p_jugadores is null then
    update jornadas set convocatoria = null, convocatoria_en = null, convocatoria_fuente = null
     where id = p_jornada returning id into v_id;
    if v_id is null then return json_build_object('ok', false, 'error', 'Jornada no encontrada'); end if;
    return json_build_object('ok', true, 'convocatoria', false);
  end if;

  v_total := coalesce(array_length(p_jugadores, 1), 0);
  if v_total < 11 then
    return json_build_object('ok', false, 'error',
      'La convocatoria necesita 11 jugadores como minimo');
  end if;

  select count(distinct x) into n from unnest(p_jugadores) x;
  if n <> v_total then return json_build_object('ok', false, 'error', 'Hay jugadores repetidos'); end if;

  select count(*) into n from jugadores where id = any(p_jugadores) and activo;
  if n <> v_total then
    return json_build_object('ok', false, 'error', 'Algun jugador no esta en la plantilla');
  end if;

  -- Alineaciones ya enviadas que se quedan fuera de juego: no se tocan (nadie
  -- borra el once de nadie), pero se avisa al administrador de cuantas son.
  select count(*) into v_afectadas
    from alineaciones a
   where a.jornada_id = p_jornada
     and exists (select 1 from unnest(a.picks) x where not (x = any(p_jugadores)));

  -- guardada por una persona: deja de constar como cargada sola, aunque
  -- lo unico que haya hecho el administrador sea repasarla y confirmarla
  update jornadas set convocatoria = p_jugadores, convocatoria_en = now(),
                      convocatoria_fuente = null
   where id = p_jornada returning id into v_id;
  if v_id is null then return json_build_object('ok', false, 'error', 'Jornada no encontrada'); end if;

  return json_build_object('ok', true, 'convocatoria', true,
                           'jugadores', v_total, 'afectadas', v_afectadas);
end $$;

create or replace function api_admin_once(p_token uuid, p_jornada int, p_picks int[])
returns json language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare n int; v_conv int[];
begin
  if not f_es_admin(p_token) then return json_build_object('ok', false, 'error', 'No autorizado'); end if;

  if p_picks is null then           -- despublicar
    update jornadas set once_oficial = null, publicada_en = null where id = p_jornada;
    return json_build_object('ok', true, 'publicada', false);
  end if;

  if coalesce(array_length(p_picks, 1), 0) <> 11 then
    return json_build_object('ok', false, 'error', 'El once oficial son 11 jugadores');
  end if;
  select count(distinct x) into n from unnest(p_picks) x;
  if n <> 11 then return json_build_object('ok', false, 'error', 'Hay jugadores repetidos'); end if;
  select count(*) into n from jugadores where id = any(p_picks);
  if n <> 11 then return json_build_object('ok', false, 'error', 'Algun jugador no existe'); end if;

  -- Si hay convocatoria, el once inicial tiene que salir de ella. Si de verdad
  -- jugo alguien que no figuraba, lo que esta mal es la convocatoria: se corrige
  -- primero ahi, y asi nadie queda penalizado por un error de lectura.
  select convocatoria into v_conv from jornadas where id = p_jornada;
  if v_conv is not null
     and exists (select 1 from unnest(p_picks) x where not (x = any(v_conv))) then
    return json_build_object('ok', false, 'error',
      'El once oficial tiene jugadores que no estaban convocados. Corrige antes la convocatoria.');
  end if;

  -- decide una persona: la propuesta del robot ya ha cumplido su papel
  update jornadas set once_oficial = p_picks, publicada_en = now(),
                      once_propuesto = null, once_propuesto_en = null,
                      once_propuesto_fuente = null
   where id = p_jornada;
  return json_build_object('ok', true, 'publicada', true);
end $$;

create or replace function api_admin_reset_pin(p_token uuid, p_participante int)
returns json language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
begin
  if not f_es_admin(p_token) then return json_build_object('ok', false, 'error', 'No autorizado'); end if;
  update participantes set pin_hash = null where id = p_participante;
  delete from sesiones where participante_id = p_participante;
  delete from intentos_login where participante_id = p_participante;
  return json_build_object('ok', true);
end $$;

-- Cambia la firma (se le anaden los dos sitios del campo): hay que retirar la
-- version antigua, o quedarian las dos.
drop function if exists api_admin_jugador(uuid, int, int, text, text, boolean);

create or replace function api_admin_jugador(
  p_token uuid, p_id int, p_dorsal int, p_nombre text, p_posicion text, p_activo boolean,
  p_pos1 text default null, p_pos2 text default null)
returns json language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare
  v_id    int;
  v_sitios text[] := array['LI','DFC','LD','MC','EI','MP','ED','DC'];
  v_pos1  text := nullif(p_pos1, '');
  v_pos2  text := nullif(p_pos2, '');
begin
  if not f_es_admin(p_token) then return json_build_object('ok', false, 'error', 'No autorizado'); end if;
  if coalesce(trim(p_nombre), '') = '' then
    return json_build_object('ok', false, 'error', 'Falta el nombre');
  end if;
  if p_posicion not in ('POR','DEF','MED','DEL')
     or not (coalesce(v_pos1, 'DC') = any(v_sitios) and coalesce(v_pos2, 'DC') = any(v_sitios)) then
    return json_build_object('ok', false, 'error', 'Posicion no valida');
  end if;

  -- el portero solo tiene un sitio; y la secundaria, sin preferida o repetida, no dice nada
  if p_posicion = 'POR' then v_pos1 := null; v_pos2 := null; end if;
  if v_pos1 is null then v_pos1 := v_pos2; v_pos2 := null; end if;
  if v_pos2 = v_pos1 then v_pos2 := null; end if;

  if p_id is null then
    insert into jugadores (dorsal, nombre, posicion, pos1, pos2, activo)
    values (p_dorsal, trim(p_nombre), p_posicion, v_pos1, v_pos2, coalesce(p_activo, true))
    returning id into v_id;
  else
    update jugadores set dorsal = p_dorsal, nombre = trim(p_nombre),
                         posicion = p_posicion, pos1 = v_pos1, pos2 = v_pos2,
                         activo = coalesce(p_activo, true)
     where id = p_id returning id into v_id;
  end if;
  return json_build_object('ok', true, 'id', v_id);
end $$;

create or replace function api_admin_participante(
  p_token uuid, p_id int, p_nombre text, p_activo boolean)
returns json language plpgsql security definer
set search_path = public, extensions, pg_temp as $$
declare v_id int;
begin
  if not f_es_admin(p_token) then return json_build_object('ok', false, 'error', 'No autorizado'); end if;
  if coalesce(trim(p_nombre), '') = '' then
    return json_build_object('ok', false, 'error', 'Falta el nombre');
  end if;

  if p_id is null then
    insert into participantes (nombre, activo) values (trim(p_nombre), coalesce(p_activo, true))
    returning id into v_id;
  else
    update participantes set nombre = trim(p_nombre), activo = coalesce(p_activo, true)
     where id = p_id returning id into v_id;
  end if;
  return json_build_object('ok', true, 'id', v_id);
end $$;

-- ------------------------------------------------------------- permisos ---
-- La web solo puede llamar a las api_*; las tablas siguen cerradas.
--
-- Nunca «grant execute on all functions»: asi estuvo hasta diciembre de 2026, y
-- volvia a abrir las de los robots cada vez que se aplicaba este fichero, hasta
-- que los de detras las cerraban. Lo que no es api_* (robot_*, f_*) se cierra
-- aqui mismo, y a PUBLIC tambien, que anon lo hereda.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as firma, p.proname like 'api\_%' as de_la_web
             from pg_proc p
            where p.pronamespace = 'public'::regnamespace
              and (p.proname like 'api\_%' or p.proname like 'robot\_%' or p.proname like 'f\_%')
  loop
    if f.de_la_web then
      execute format('grant execute on function %s to anon, authenticated', f.firma);
    else
      execute format('revoke execute on function %s from public, anon, authenticated', f.firma);
    end if;
  end loop;
end $$;
