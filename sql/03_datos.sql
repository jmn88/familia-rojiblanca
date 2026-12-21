-- Familia Rojiblanca 26/27 — datos de partida
-- Se puede volver a ejecutar sin duplicar nada.

-- ---------------------------------------------------------- participantes ---

insert into participantes (nombre) values
  ('Andrii'), ('Chiquitín'), ('Javi'), ('Jesús'), ('Tio P'), ('Tito')
on conflict (nombre) do nothing;

-- --------------------------------------------------------------- plantilla ---
-- Lista oficial de dorsales 2026/27, pendiente del cierre del mercado.
-- La posición solo sirve para dibujar el campo: no influye en la puntuación.
-- Solo se cargan si la tabla está vacía; a partir de ahí se gestiona desde Admin.

insert into jugadores (dorsal, nombre, posicion)
select * from (values
  ( 1, 'Odysseas',     'POR'),
  (13, 'Fran González','POR'),
  (12, 'Sangante',     'DEF'),
  ( 2, 'Iglesias',     'DEF'),
  ( 3, 'Julio Díaz',   'DEF'),
  ( 4, 'Kike Salas',   'DEF'),
  ( 5, 'A. Castrín',   'DEF'),
  (23, 'Marcao',       'DEF'),
  (22, 'Carmona',      'DEF'),
  (17, 'Suazo',        'DEF'),
  ( 6, 'Agoumé',       'MED'),
  (10, 'Peque',        'MED'),
  (18, 'Guridi',       'MED'),
  (26, 'Manuel Ángel', 'MED'),
  (28, 'Manu Bueno',   'MED'),
  (30, 'M. Sierra',    'MED'),
  (27, 'Nico Guillén', 'MED'),
  ( 7, 'Alfon',        'DEL'),
  (11, 'Vargas',       'DEL'),
  (21, 'Ejuke',        'DEL'),
  (16, 'Isaac Romero', 'DEL'),
  ( 9, 'Robbie Ure',   'DEL'),
  (19, 'Oso',          'DEL')
) as v(dorsal, nombre, posicion)
where not exists (select 1 from jugadores);

-- ---------------------------------------------------------------- jornada ---
-- Jornada 1: Sevilla - Rayo Vallecano, sábado 15 de agosto de 2026, 21:30.
-- Cierre automático una hora antes: 20:30.

insert into jornadas (numero, rival, en_casa, kickoff, cierre) values
  (1, 'Rayo Vallecano', true,
   timestamptz '2026-08-15 21:30:00+02',
   timestamptz '2026-08-15 21:30:00+02' - interval '1 hour')
on conflict (numero) do nothing;

-- --------------------------------------------------- el sitio en el campo ---
-- Propuesta de partida del sitio preferido y el secundario de cada uno (21 de
-- diciembre de 2026, segun FotMob y FutbolFantasy). Se pone UNA sola vez, y lo
-- recuerda en config: desde entonces manda lo que se guarde en Admin, tambien si
-- alguien lo deja en blanco. Los que no salen aqui se colocan por su linea.

with primera as (
  insert into config (clave, valor) values ('sitios_puestos', now()::text)
  on conflict (clave) do nothing
  returning 1)
update jugadores g set pos1 = v.pos1, pos2 = v.pos2
  from (values
    ('Iglesias',      'LD',  'DFC'),
    ('Carmona',       'LD',  'DFC'),
    ('Adrián',        'LD',  null),
    ('Suazo',         'LI',  'EI'),
    ('Julio Díaz',    'LI',  null),
    ('Kike Salas',    'DFC', 'LI'),
    ('Sangante',      'DFC', 'LD'),
    ('A. Castrín',    'DFC', null),
    ('Cardoso',       'DFC', null),
    ('Marcao',        'DFC', null),
    ('Agoumé',        'MC',  null),
    ('Kochorashvili', 'MC',  null),
    ('Manu Bueno',    'MC',  null),
    ('Nico Guillén',  'MC',  null),
    ('Fofana',        'MC',  'MP'),
    ('Guridi',        'MC',  'MP'),
    ('Peque',         'MP',  'MC'),
    ('Félix Correia', 'EI',  'ED'),
    ('Ejuke',         'EI',  'ED'),
    ('Alfon',         'EI',  'ED'),
    ('Oso',           'EI',  'LI'),
    ('Vargas',        'ED',  'EI'),
    ('M. Sierra',     'ED',  'EI'),
    ('Isaac Romero',  'DC',  'MP'),
    ('Robbie Ure',    'DC',  null),
    ('Stassin',       'DC',  null)
  ) as v(nombre, pos1, pos2)
 where exists (select 1 from primera)
   and g.nombre = v.nombre and g.pos1 is null and g.posicion <> 'POR';
