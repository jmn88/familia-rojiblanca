#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""El examen de los robots que leen la web del club.

    python pruebas/probar_robots.py              todos los casos
    python pruebas/probar_robots.py once-11      solo los que contengan «once-11»

Pasa robot/convocatoria.py y robot/once.py, enteros, por los textos con los que
el club ha publicado de verdad cada convocatoria y cada once, y mira que saquen
lo que tenian que sacar. Sin internet ni base de datos: la web del club la hace
este mismo fichero (ver WebDeMentira). Solo biblioteca estandar.

Cada caso es un fichero de pruebas/robots/, «convocatoria-NN.txt» u «once-NN.txt»,
donde NN es la jornada:

    rival: Betis                      como se llama en la base de datos
    noticia: convocatoria-derbi-...   el final de la direccion de la noticia
    origen: real                      o que se le ha cambiado
    esperado: Odysseas, Iglesias, ... como se llaman en la plantilla, o «nada»
    sueltos: Toscano                  nombres que no tienen que casar con nadie
    ---
    el trozo de la noticia, tal cual lo sirve el club, con sus \\u003cp\\u003e

y, solo si hace falta: «motivo» (algo que tiene que decir al no cargar nada),
«plantilla_sin» (jugadores que quitar de la plantilla), «portada_desde» (cuando no
hay noticia: la ultima que se habia publicado) y «nota» (que se comprueba).

Para añadir una jornada: el fichero nuevo, y su direccion arriba del todo de
portada.txt. Si un robot falla con una noticia nueva, primero se añade el caso, se
ve en rojo, y luego se arregla el robot.
"""

import contextlib
import io
import json
import os
import sys
import traceback
import urllib.error
import urllib.parse
from pathlib import Path

AQUI = Path(__file__).resolve().parent
CASOS = AQUI / "robots"
sys.path.insert(0, str(AQUI.parent / "robot"))

import comun            # noqa: E402
import convocatoria     # noqa: E402
import once             # noqa: E402

ROBOTS = {"convocatoria": convocatoria, "once": once}
CAMPOS = {"rival", "noticia", "portada_desde", "origen", "nota", "plantilla_sin",
          "esperado", "sueltos", "motivo"}


class Suspenso(Exception):
    """El robot no ha hecho lo que tenia que hacer."""


# ------------------------------------------------------- la web de mentira ---

class WebDeMentira:
    """Contesta como la web del club: la portada, y la noticia del caso.

    Imita tambien lo que hace desde el 22 de diciembre de 2026: con «www» manda a
    la direccion sin «www», y esa respuesta se la queda guardada un minuto para
    todo el que pida lo mismo, asi que quien repite direccion acaba en un bucle."""

    def __init__(self, portada, noticia=None, html=""):
        self.portada, self.noticia, self.html = portada, noticia, html
        self.pedidas = set()

    def __call__(self, peticion, timeout=None):
        url = peticion.full_url
        partes = urllib.parse.urlsplit(url)
        if partes.hostname != "sevillafc.es" or not partes.query or url in self.pedidas:
            raise urllib.error.HTTPError(url, 301, "bucle de redirecciones: la web del club "
                                         "va sin «www» y no se puede repetir direccion", None, None)
        self.pedidas.add(url)

        if partes.path == "/actualidad/noticias":
            return self.pagina("".join('<a href="/actualidad/noticias/%s">.</a>' % s
                                       for s in self.portada))
        if self.noticia and partes.path == "/actualidad/noticias/" + self.noticia:
            return self.pagina(self.html)
        raise Suspenso("ha abierto la noticia que no era: " + partes.path.rsplit("/", 1)[-1])

    @staticmethod
    def pagina(texto):
        return contextlib.closing(io.BytesIO(texto.encode("utf-8")))


# -------------------------------------------------------------- los casos ---

def lista(texto):
    return [n.strip() for n in (texto or "").split(",") if n.strip()]


def lineas(nombre):
    texto = (CASOS / nombre).read_text(encoding="utf-8")
    return [r.strip() for r in texto.splitlines() if r.strip() and not r.startswith("#")]


def leer_caso(fichero):
    cabecera, separador, html = fichero.read_text(encoding="utf-8").partition("\n---\n")
    if not separador:
        raise Suspenso("al caso le falta la raya «---» que separa la ficha de la noticia")
    caso = {}
    for renglon in cabecera.splitlines():
        campo, _, valor = renglon.partition(":")
        caso[campo.strip()] = valor.strip()
    if set(caso) - CAMPOS:
        raise Suspenso("campos que no existen: " + ", ".join(sorted(set(caso) - CAMPOS)))
    for campo in ("rival", "origen", "esperado"):
        if not caso.get(campo):
            raise Suspenso("al caso le falta «%s»" % campo)
    return caso, html


def quitar(plantilla, nombres):
    faltan = set(nombres) - {j["nombre"] for j in plantilla}
    if faltan:
        raise Suspenso("no estan en plantilla.json: " + ", ".join(sorted(faltan)))
    return [j for j in plantilla if j["nombre"] not in nombres]


def ejecutar(robot, web, datos):
    """El robot entero, como lo lanza GitHub: JSON por la entrada y por la salida."""
    guardado = sys.stdin, sys.stdout, sys.argv, comun.urllib.request.urlopen
    salida = io.TextIOWrapper(io.BytesIO(), encoding="utf-8")
    try:
        sys.stdin, sys.stdout = io.StringIO(json.dumps(datos)), salida
        sys.argv = ["robot"]
        comun.urllib.request.urlopen = web
        robot.main()
        salida.flush()
        return json.loads(salida.buffer.getvalue().decode("utf-8"))
    finally:
        sys.stdin, sys.stdout, sys.argv, comun.urllib.request.urlopen = guardado


def diferencia(que, esperado, leido):
    """Lo que falta y lo que sobra, o nada si son los mismos."""
    faltan = [n for n in esperado if n not in leido]
    sobran = [n for n in leido if n not in esperado]
    if not faltan and not sobran and len(esperado) == len(leido):
        return []
    return ["%s: faltan %s; sobran %s" % (que, ", ".join(faltan) or "ninguno",
                                          ", ".join(sobran) or "ninguno")]


def examinar(fichero, plantilla, portada):
    caso, html = leer_caso(fichero)
    robot = ROBOTS[fichero.stem.split("-")[0]]
    plantilla = quitar(plantilla, lista(caso.get("plantilla_sin")))

    # Ese dia solo estaba publicado lo de esa noticia hacia abajo.
    ultima = caso.get("noticia") or caso.get("portada_desde")
    if ultima not in portada:
        raise Suspenso("la direccion de la noticia no esta en portada.txt")
    web = WebDeMentira(portada[portada.index(ultima):], caso.get("noticia"), html)

    resultado = ejecutar(robot, web, {
        "jornada": {"id": 1, "numero": 1, "rival": caso["rival"],
                    "kickoff": "2026-12-19T14:00:00+01:00"},
        "ahora": "2026-12-19T13:00:00+01:00",
        "plantilla": plantilla})

    nombre_de = {j["id"]: j["nombre"] for j in plantilla}
    leidos = [nombre_de[i] for i in resultado.get("ids", [])]
    motivo = resultado.get("motivo", "")
    fallos = []

    if caso["esperado"] == "nada":
        if resultado["ok"]:
            fallos.append("no tenia que cargar nada y ha cargado: " + ", ".join(leidos))
        elif caso.get("motivo", "") not in motivo:
            fallos.append("no ha cargado nada, como debia, pero por otro motivo: " + motivo)
        elif "sueltos" in caso:
            fallos += diferencia("nombres sin casar", lista(caso["sueltos"]),
                                 resultado.get("sueltos", []))
    elif not resultado["ok"]:
        fallos.append("no ha cargado nada: " + motivo)
    else:
        fallos += diferencia("jugadores", lista(caso["esperado"]), leidos)
        fallos += diferencia("nombres sin casar", lista(caso.get("sueltos")),
                             resultado.get("sueltos", []))
    if fallos:
        raise Suspenso("\n".join(fallos))


def examinar_nombre(renglon, plantilla):
    """Un renglon de nombres.txt: «Ure = Robbie Ure», «Romero = nadie | sin X»."""
    pareja, _, condicion = renglon.partition("|")
    escrito, _, esperado = (p.strip() for p in pareja.partition("="))
    if condicion:
        plantilla = quitar(plantilla, [condicion.strip().removeprefix("sin ")])
    casados, _ = comun.casar([escrito], plantilla)
    leido = casados[0]["nombre"] if casados else "nadie"
    if leido != esperado:
        raise Suspenso("«%s» tenia que ser %s y es %s" % (escrito, esperado, leido))


# -------------------------------------------------------------- el examen ---

def anotar(titulo, texto):
    """En GitHub, el motivo como anotacion: se lee en el PR sin abrir registros."""
    if os.environ.get("GITHUB_ACTIONS"):
        for viejo, nuevo in (("%", "%25"), ("\r", ""), ("\n", "%0A")):
            texto = texto.replace(viejo, nuevo)
        print("::error title=%s::%s" % (titulo.replace(":", " ").replace(",", " "), texto))


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    filtro = sys.argv[1] if len(sys.argv) > 1 else ""
    plantilla = json.loads((CASOS / "plantilla.json").read_text(encoding="utf-8"))
    portada = lineas("portada.txt")

    pruebas = []
    for robot in ROBOTS:
        ficheros = sorted(CASOS.glob(robot + "-*.txt"))
        if not ficheros:             # un examen sin preguntas no se aprueba
            sys.exit("No hay ningun caso de %s en %s" % (robot, CASOS))
        pruebas += [(f.stem, examinar, (f, plantilla, portada)) for f in ficheros]
    pruebas += [("nombre: " + r, examinar_nombre, (r, plantilla)) for r in lineas("nombres.txt")]
    pruebas = [p for p in pruebas if filtro in p[0]]
    if not pruebas:
        sys.exit("Ningun caso contiene «%s»" % filtro)

    fallados = 0
    for titulo, prueba, datos in pruebas:
        try:
            prueba(*datos)
        except Exception as error:
            fallados += 1
            texto = str(error) if isinstance(error, Suspenso) else \
                "el robot ha reventado.\n" + traceback.format_exc(limit=-3)
            print("FALLA  %s\n         %s" % (titulo, texto.replace("\n", "\n         ")))
            anotar(titulo, texto)
        else:
            print("bien   " + titulo)

    print("\n%d de %d bien." % (len(pruebas) - fallados, len(pruebas)))
    if fallados:
        sys.exit(1)


if __name__ == "__main__":
    main()
