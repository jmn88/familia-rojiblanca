#!/usr/bin/env bash
# Prueba el SQL de esta rama en un PostgreSQL de usar y tirar.
#
#   probar_sql.sh <carpeta con el sql/ que hay ahora en main>
#
# Se hace dos veces, porque fallan cosas distintas:
#   - desde cero, como si se montara la web entera de nuevo;
#   - encima de lo que hay en main, que es lo que pasara al fusionar.
# En cada una se aplica dos veces (los scripts tienen que poder repetirse), se
# repasan los permisos y se pasa la autoprueba.
#
# La conexion va en PGHOST, PGUSER y PGPASSWORD. NUNCA la de Supabase: este
# script borra y crea bases de datos.
set -euo pipefail

SQL_DE_MAIN="${1:?falta la carpeta con el sql/ de main}"
AQUI="$(cd "$(dirname "$0")" && pwd)"
SQL_NUEVO="$AQUI/../sql"
SALIDA="$(mktemp)"

case "${PGHOST:-}" in
  localhost|127.0.0.1) ;;
  *) echo "::error::Esto solo se ejecuta contra una base de datos local (PGHOST=${PGHOST:-vacio})"; exit 1 ;;
esac

# Deja el motivo como anotacion, que se lee en el propio PR sin abrir registros.
fallo() {
  local texto
  texto="$(sed -n '/ERROR:/,/^CONTEXT:/p' "$SALIDA" | grep -v '^CONTEXT:' || true)"
  [ -n "$texto" ] || texto="$(tail -20 "$SALIDA")"
  echo "::error title=$1::$(printf '%s' "$texto" | sed 's/%/%25/g' | sed ':a;N;$!ba;s/\n/%0A/g')"
  exit 1
}

aplicar() {  # aplicar <base> <carpeta sql> <descripcion>
  local f
  for f in "$2"/0*.sql; do
    echo "   $3: $(basename "$f")"
    psql -d "$1" -X -q -v ON_ERROR_STOP=1 --single-transaction -f "$f" >"$SALIDA" 2>&1 \
      || fallo "$3: no se puede aplicar $(basename "$f")"
  done
}

# Lo mismo, sobre una base de datos que ya esta en marcha, repasando los permisos
# despues de cada fichero. Cada uno va en su transaccion: lo que uno deje abierto
# lo esta DE VERDAD hasta que otro lo cierre, y si el siguiente falla, se queda
# asi. Se mira a partir del 02, que es el que reparte los permisos.
aplicar_vigilando() {  # aplicar_vigilando <base> <descripcion>
  local f
  for f in "$SQL_NUEVO"/0*.sql; do
    echo "   $2: $(basename "$f")"
    psql -d "$1" -X -q -v ON_ERROR_STOP=1 --single-transaction -f "$f" >"$SALIDA" 2>&1 \
      || fallo "$2: no se puede aplicar $(basename "$f")"
    case "$(basename "$f")" in 01*) continue ;; esac
    psql -d "$1" -X -q -v ON_ERROR_STOP=1 -f "$AQUI/permisos.sql" >"$SALIDA" 2>&1 \
      || fallo "$2: permisos abiertos despues de $(basename "$f")"
  done
}

probar() {  # probar <base> <descripcion>
  psql -d "$1" -X -q -v ON_ERROR_STOP=1 -f "$AQUI/permisos.sql" >"$SALIDA" 2>&1 \
    || fallo "$2: permisos"

  # La autoprueba termina SIEMPRE en error, para deshacer lo que crea. Que haya
  # ido bien solo lo dice el mensaje.
  psql -d "$1" -X -q -v ON_ERROR_STOP=1 -f "$SQL_NUEVO/99_autoprueba.sql" >"$SALIDA" 2>&1 || true
  grep -q 'AUTOPRUEBA: TODO CORRECTO' "$SALIDA" || fallo "$2: autoprueba"
  echo "   $2: permisos y autoprueba, TODO CORRECTO"
}

preparar() {  # preparar <base>
  psql -d postgres -X -q -v ON_ERROR_STOP=1 -c "drop database if exists $1" -c "create database $1" >"$SALIDA" 2>&1 \
    || fallo "crear la base de datos de prueba"
  psql -d "$1" -X -q -v ON_ERROR_STOP=1 -f "$AQUI/supabase_de_mentira.sql" >"$SALIDA" 2>&1 \
    || fallo "preparar la base de datos de prueba"
}

echo "── Desde cero"
preparar prueba_cero
aplicar prueba_cero "$SQL_NUEVO" "Desde cero"
aplicar_vigilando prueba_cero "Desde cero, repetido"
probar  prueba_cero "Desde cero"

echo "── Encima de lo que hay en main"
preparar prueba_main
aplicar prueba_main "$SQL_DE_MAIN" "Lo que hay en main"
aplicar_vigilando prueba_main "Encima de main"
aplicar_vigilando prueba_main "Encima de main, repetido"
probar  prueba_main "Encima de main"

echo "::notice title=SQL probado::Se aplica bien desde cero y encima de main, los permisos estan cerrados y la autoprueba dice TODO CORRECTO."
