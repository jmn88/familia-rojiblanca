# Contexto para Claude

Léeme entero antes de tocar nada. Este fichero es la memoria del proyecto: está
escrito para que cualquier conversación nueva pueda ponerse al día sin que el
usuario tenga que explicar otra vez de qué va todo esto.

El `README.md` es el manual del usuario (puesta en marcha y uso diario). Aquí
está el porqué de las cosas, las decisiones ya tomadas y las trampas conocidas.

> **Y una regla que vale para toda conversación: cuando hagas algo, actualiza
> este fichero.** Las instrucciones concretas están al final, en «Cómo mantener
> este fichero». No es opcional ni es un extra: es parte del trabajo.

## Qué es esto

Web para el concurso de alineaciones del grupo de WhatsApp «Familia Rojiblanca».
Antes de cada partido del Sevilla FC, cada participante envía su once. Cuando se
conoce el once inicial real se reparten puntos según los aciertos:

| Aciertos | 11 | 10 | 9 | 8 | 7 | 6 | ≤5 |
|---|---|---|---|---|---|---|---|
| Puntos | 100 | 50 | 25 | 10 | 5 | 1 | 0 |

Temporada LaLiga 2026/27, 38 jornadas. Seis participantes: Andrii, Chiquitín,
Javi, Jesús, Tio P y Tito.

## Dónde vive

| Qué | Dónde |
|---|---|
| Código | esta carpeta (raíz del proyecto y del repositorio) |
| Web publicada | <https://jmn88.github.io/familia-rojiblanca/> |
| Repositorio | <https://github.com/jmn88/familia-rojiblanca> (público, rama `main`) |
| Base de datos | proyecto Supabase; URL y clave `anon` en `app/config.js` |
| Pruebas en local | `.claude/launch.json` levanta `py -m http.server 8777` |

## Cómo hablar con el usuario

Responde **en español**. No es programador: explica en términos claros, sin jerga
innecesaria, y di siempre qué tiene que hacer él y qué haces tú.

Trabaja como se ha trabajado hasta ahora, que ha funcionado bien:

- **Comprueba antes de afirmar.** Casi todos los fallos de esta lista se
  encontraron probando en vivo, no leyendo el código. Si dices que algo funciona,
  que sea porque lo has visto funcionar.
- **Cuenta los fallos propios sin adornos.** Ha habido varios (mira «Trampas
  conocidas»); decirlos claramente y arreglarlos es lo que se espera.
- **Código y SQL van por pull request; la documentación, directa a `main`.**
  Decisión del usuario, agosto de 2026. Subir a `main` despliega la web *y*
  aplica el SQL a la base de datos de verdad, así que todo lo que toque `sql/`,
  `app/`, `robot/` o los workflows se queda en una rama y lo fusiona él: déjale
  el enlace del PR con el título y la descripción ya puestos. En cambio, lo que
  solo cambia `CLAUDE.md` o el `README.md` súbelo tú sin preguntar — no despliega
  nada y, esperando un PR propio, acababa colándose en el siguiente y ensuciando
  el diff (pasó dos veces).
  Si te pide que lo abras y lo fusiones tú (pasó con los PR #28, #29 y #30), se hace en la
  página de GitHub con el navegador integrado; si no hay sesión, que entre él ahí.
  Es para esos PR, no un permiso general.
- Y si él dice «no lo pases a prod», eso manda sobre todo lo anterior: commit en
  local y le avisas del comando.

## Qué sabe hacer la web hoy

Cuatro pestañas. Todo lo que importa lo comprueba la base de datos, no el
navegador.

### Mi once (en el código, `alineacion`)
- Entrar tocando tu nombre y con un PIN de 4 dígitos. El primero que
  escribes queda fijado como el tuyo.
- **Pedir entrar**: quien no esté en la lista puede solicitarlo desde esa misma
  pantalla (nombre, PIN y correo si quiere avisos). No entra hasta que Jesús lo
  aprueba, y a él le llega un correo. Ver «Decisiones».
- Elegir 11 jugadores de la plantilla, con el once dibujado sobre un campo.
- Se puede cambiar las veces que haga falta hasta el cierre; vale la última
  versión guardada.
- Si hay convocatoria cargada, los no convocados salen tachados y no se pueden
  elegir. A quien ya hubiera enviado un once con alguno, se le avisa (su
  alineación sigue contando, ver «Decisiones»).
- Cuenta atrás hasta el cierre, y aviso si LaLiga aún no ha confirmado la hora.
- **Avisos por correo**: la primera vez que entras se te pregunta si los
  quieres (con un «Ahora no» que no vuelve a insistir). Después, la tarjeta se
  queda al final para cambiar el correo, apagarlo o borrarlo. Hay tres clases de
  aviso: cuando se conoce la convocatoria, cuando faltan 3 horas y no has
  enviado, y los resultados de la jornada (con la imagen del resumen adjunta).
  Ver «Los robots» y «Decisiones».

### Jornada
- Antes del cierre: solo se ve **quién ha enviado ya**, nunca qué.
- Al cerrarse se revelan todos los onces, con **a qué hora envió cada uno** su
  alineación y, si la retocó, cuándo fue el último cambio.
- Con el once oficial puesto: aciertos, puntos y clasificación del día.
- **Compartir el resumen**: con la jornada puntuada, un botón genera una imagen
  para el grupo de WhatsApp (ganador, el once sobre el campo, clasificación del
  día con la barra de aciertos y a quién falló cada uno, y la general con flechas
  de quién sube y baja). En el móvil abre la hoja de compartir; en
  el ordenador descarga el PNG. Ver «Decisiones».
- Solo se listan las jornadas ya cerradas y el próximo partido.

### General
- Clasificación acumulada, quién sube y baja, gráfica de la temporada (tocando un
  nombre se destaca su línea) y tabla jornada a jornada.
- Empates mostrados como tales (1, 1, 3…), sin criterio de desempate.

### Admin (solo Jesús, con contraseña propia)
- Arriba, **lo que necesita atención** (cada cosa lleva a su apartado); debajo, los
  seis apartados plegados.
- **Jornadas**: crear y editar, marcar la hora como oficial, prorrogar el cierre
  (+10 / +30 min). La hora la trae sola el robot del calendario (ver «Los
  robots»); si la confirmaste tú y el club dice otra cosa, sale el aviso en rojo
  y se quita al guardar esa jornada.
- **Convocatoria**: se carga sola (ver «Los robots»), y si hace falta se sube la
  foto del club y se lee en el propio navegador. Se repasa y se guarda.
- **Once inicial**: lo lee y lo **publica solo el robot**. Solo si el once
  leído lleva a alguien fuera de la convocatoria se queda como propuesta, con
  el motivo en rojo, y el administrador lo resuelve («Usar esta propuesta» +
  Guardar, tras corregir la convocatoria). También se puede marcar a mano.
- **Solicitudes para entrar**: quién ha pedido jugar, con Aprobar y Rechazar, y
  a quién se le avisa por correo cuando llega una.
- **Participantes**: alta y reinicio de PIN, y quién tiene avisos por correo
  (solo la pista, `j***@gmail.com`: el administrador tampoco lo ve entero).
- **Plantilla**: altas, bajas, dorsales, línea (defensa, medio…) y el sitio
  preferido y secundario de cada uno en el campo.

## Decisiones ya tomadas (no volver a preguntarlas)

### Cómo está montado
- **Sin framework y sin paso de compilación.** En este equipo hay Python 3.12 y
  git, pero **no hay Node ni npm**. El sitio son ficheros estáticos que se
  publican tal cual en GitHub Pages.
- **Supabase como base de datos**, con la web hablándole por funciones RPC de
  PostgREST (`POST /rest/v1/rpc/<funcion>`).
- **Identidad**: tu nombre (se toca en una lista) + PIN de 4 dígitos. El primer inicio
  de sesión fija el PIN de esa persona. El administrador tiene contraseña propia
  y la primera que se escribe queda fijada. **Único administrador: Jesús.**
- **La web se queda en la dirección de github.io** (21 de diciembre de 2026). El
  usuario preguntó por una más fácil de recordar, porque la gente se olvida de la
  web; no quiere pagar un dominio, y los atajos gratis (tinyurl y parecidos)
  tampoco le convencieron. No lo vuelvas a proponer si no lo pide.

### El diseño (diciembre de 2026)
- **Rediseño entero a petición del usuario**: la web de tarjetas blancas sobre gris
  le parecía pasada de moda. Aprobó un borrador antes de tocar nada; si pide otro
  cambio grande de aspecto, **enséñale primero un borrador**.
- **Cada pantalla son dos planos**: `esc`, el escenario rojo con lo importante (el
  partido y el campo, quién gana, quién va líder), y `hoja`, donde se hace o se lee
  lo demás. En el móvil van uno debajo del otro, con el menú abajo; en el
  ordenador, lado a lado. Los monta `pantalla()` en `app.js`.
- **El campo es rojo, no verde**, y los jugadores son camisetas (`camisetaSVG`): es
  lo que hace la web reconocible. Camiseta hueca y nombre tachado = falló, o no
  puede acertar. El amarillo albero queda para cifras clave, porteros y avisos.
- **Los huecos del campo son una ayuda, no una táctica**: siguen valiendo once
  jugadores cualesquiera.
- **Cada jugador tiene un sitio preferido y otro secundario** (`jugadores.pos1` y
  `pos2`; petición del usuario, 21 de diciembre de 2026: los extremos salían de
  mediocentros). La línea (POR/DEF/MED/DEL) sigue para ordenar y filtrar; dónde se
  dibuja lo decide `app/campo.js`, el mismo para la web y la imagen. Va al preferido
  salvo que esté ocupado y en el secundario haga más falta; sin sitio puesto, al
  centro de su línea. Solo dibujo: **ni puntúa ni impide ningún once**.
- **La propuesta de sitios la pone `03_datos.sql` una sola vez** (lo recuerda
  `config.sitios_puestos`), sacada de FotMob y FutbolFantasy. Desde ahí manda Admin:
  no la conviertas en algo que se repita, o pisaría lo que él corrija.
- **El círculo del campo acaba antes del primer nombre**: con cinco filas lo cruzaba
  y parecía tachado, que aquí significa «falló».
- La letra (Sofia Sans) viene de Google Fonts; si no carga, se usa la del sistema.
- **La imagen de WhatsApp lleva el mismo diseño** (`app/resumen.js`). La forma de
  la camiseta y los colores están escritos dos veces, ahí y en `camisetaSVG` /
  `estilos.css`: si cambias unos, cambia los otros.

### Reglas del concurso
- **Alineación**: 11 jugadores libres de la plantilla, sin validar posiciones. Se
  dibujan sobre un campo de forma orientativa, pero **la posición no afecta a la
  puntuación**.
- **Empates**: se muestran empatados, sin criterio de desempate.
- **Quien no envía**: 0 puntos y la marca «no participó», distinta de quien envió
  y falló.
- **Solo LaLiga** (ni Copa ni competición europea). Sin histórico de temporadas
  anteriores.
- **Las alineaciones ajenas no se ven hasta el cierre**; antes solo se sabe quién
  ha enviado ya. Las horas de envío se revelan a la vez que las alineaciones.

### El cierre del plazo
- Automático **una hora antes** del inicio, con prórrogas para el administrador.
- **También se cierra en cuanto se conoce el once** (`once_oficial` o
  `once_propuesto`, aunque sea la propuesta del robot sin confirmar),
  independientemente del reloj — comprobado en `api_guardar`, en SQL. Motivo: el
  club a veces publica la alineación minutos antes de la hora normal de cierre, y
  hubo una jornada real con veinte minutos de ventana en la que se podía cambiar
  el once sabiendo ya quién jugaba. **La revelación** de las alineaciones ajenas
  sigue yendo solo por el reloj: eso no se adelanta.
- **Solo se alinea al próximo partido**: la jornada de número más bajo con el
  plazo abierto (`f_jornada_proxima()` en SQL, `es_proxima` en el JSON). Las
  futuras no se ofrecen y `api_guardar` las rechaza, para que nadie mande su once
  a la jornada equivocada teniendo las 38 cargadas.
- **Horas tentativas**: LaLiga fija el horario pocas semanas antes. Las jornadas
  llevan `hora_confirmada`; a `false`, la web enseña «hora sin confirmar» y lo
  explica. La marca el robot del calendario cuando trae la oficial (ver «El
  horario oficial»), y también el administrador si la corrige a mano.

### La convocatoria
- `jornadas.convocatoria` (`int[]`) es opcional. A `null` vale toda la plantilla;
  con lista, `api_guardar` y `api_admin_once` rechazan a cualquiera de fuera.
- **No invalida lo ya enviado.** Una alineación guardada antes de conocerse la
  convocatoria sigue contando y puntuando; el jugador sin convocar simplemente no
  puede acertar, porque no saldrá en el once oficial. Ni se borra, ni cuenta como
  «no participó». Lo que sí se impide es guardar cambios nuevos con alguien de
  fuera. Está cubierto por la autoprueba: **no lo conviertas en un descarte**.
- **Se busca desde las 10:00 (hora de Madrid) de la víspera**, no «24 horas
  antes» como estuvo al principio. Motivo del usuario (agosto de 2026): el club la
  publica tras la rueda de prensa del entrenador, que es la mañana anterior al
  partido, así que con la regla vieja se empezaba a mirar tarde en los partidos de
  tarde-noche. La hora se calcula en SQL sobre `kickoff`, con su huso, así que el
  cambio de hora no la mueve. Comprobado con datos reales: la del Rayo (J1) se
  publico a las 16:19 de la vispera y la del Athletic (J2) a las 09:59:59, un
  segundo antes de que se abriera la ventana. Varia mucho, y las 10:00 son un
  buen borde de abajo.
- **Por foto** (respaldo): `app/convocatoria.js` lee la imagen del club con
  tesseract.js, descargado de jsDelivr solo al usar esa pantalla. La foto no se
  sube a ningún sitio ni se guarda: solo viaja la lista de identificadores, y solo
  al pulsar Guardar. **La lectura siempre la confirma el administrador**.

### El horario oficial (issue #7)
- **Lo trae solo el robot del calendario**, de la web del club
  (`/calendario/sevilla`), donde van las 38 jornadas con día y hora dentro del
  JSON de la página. No hace falta la API de LaLiga ni un navegador.
- **Dos veces por semana** (lunes y jueves). El usuario pidió «cada X días, por
  ejemplo 5»; se dejó en lunes y jueves porque cron no sabe de «cada 5 días» y
  LaLiga publica los horarios de golpe con semanas de antelación. Cambiarlo es
  una línea del `cron`.
- **Al mover la hora se mueve el cierre con ella**, conservando el margen que
  hubiera (`kickoff - cierre`), no una hora fija: el administrador puede haber
  puesto otro para esa jornada.
- **No pisa una hora que haya confirmado una persona.** Quién la puso se sabe por
  `horario_fuente`: null = una persona (`api_admin_jornada` lo pone a null al
  guardar), con dirección = el robot, y esa sí la puede volver a mover. Cuando no
  se atreve, deja la discrepancia en `horario_aviso` y sale en rojo en Admin.
  Es la misma regla de siempre: manda lo que haya puesto una persona.
- **Con el plazo cerrado no toca nada**: mover el kickoff movería el cierre de un
  partido que ya se jugó.
- **La hora sin fijar el club la publica como las 00:00**, no con la marca
  `unknown_datetime` (que venía a `0` en las 37 jornadas, con hora y sin ella).
  Entonces solo se mueve el día y se respeta la hora orientativa.
- **Se casa por número de jornada**, y el rival y el campo solo sirven para
  comprobar que la fila es la que parece («Deportivo Alavés» / «Alavés», con
  `comun.nota`). Si no cuadran, esa jornada se deja en paz.

### El once inicial
- **El robot lo PUBLICA** (`robot_once` en SQL escribe `once_oficial` y
  `publicada_en`), y con él se reparten los puntos en el acto. Decisión del
  usuario, 12 de septiembre de 2026: empezó proponiéndolo para que lo confirmara
  una persona («el once reparte los puntos»), y tras cinco jornadas sin un solo
  fallo pidió que fuera solo, sin confirmación.
- **Única salvaguarda, y no la quites**: si el once leído lleva a alguien fuera
  de la convocatoria, `robot_once` NO publica; lo deja en `once_propuesto` con
  el motivo en `once_robot_motivo`, y Admin lo enseña en rojo. Motivo: la
  convocatoria también la lee un robot y puede estar mal leída; publicar ahí
  repartiría puntos con datos malos. Es la misma regla que ya tenía
  `api_admin_once`. Mientras hay una propuesta esperando, el robot no vuelve a
  tocar esa jornada.
- El resto sigue igual: nunca pisa un once puesto por una persona; si no casan
  11 nombres no guarda nada; y si a 45 min del inicio no hay once ni propuesta,
  Admin lo avisa en rojo (se calcula en el navegador con `kickoff`) y enseña el
  último intento del robot (`once_robot_intento` / `once_robot_motivo`).
- Si el robot publicara un once equivocado, se corrige desde Admin y los puntos
  se recalculan solos. El correo de resultados no se vuelve a mandar.

### El resumen de la jornada para WhatsApp
- **Se dibuja en el navegador y lo comparte la persona**, no un robot. Motivo:
  WhatsApp no admite publicar nada automáticamente, y en el móvil
  `navigator.share` abre la hoja de compartir del sistema con la imagen ya
  hecha, que lleva a WhatsApp en un toque. Sin servidor, sin librerías: un
  `<canvas>` en `app/resumen.js`, de 1440 px de ancho y el alto que haga falta.
- **La general y la letra se piden por adelantado** al pintar la jornada
  (`S.generalPromesa`, `RESUMEN.letra()`) para que al pulsar no haya espera: el permiso de compartir del navegador
  caduca a los pocos segundos del toque, y una consulta lenta lo tiraría a la
  descarga.
- Sin hoja de compartir (ordenador) se descarga el PNG y se avisa.
- **Casi cuadrada, a dos columnas** (decisión del usuario, 12 de septiembre de
  2026): la primera versión era una columna de 1080 × 3000 y WhatsApp la
  enseñaba recortada en el chat hasta abrirla. Desde el rediseño (aprobado sobre
  un borrador, 21 de diciembre de 2026): arriba, en rojo, quién gana y el campo;
  debajo, la jornada y la general lado a lado (~1,2 de alto por cada 1 de ancho).
  Si añades algo, que no vuelva a estirarse.
- **Con más de tres ganadores el titular los cuenta** («Empate entre 6») y los
  nombres van debajo: pasa a menudo y antes salían cortados con «…».
- **Sin emojis ni símbolos raros**: dependen de las letras de cada equipo, y en el
  correo el «＝» de la general llegaba como un cuadradito. Camisetas y flechas se
  dibujan.
- **Un lienzo no se repinta cuando llega la letra**, así que hay que tenerla antes:
  `RESUMEN.letra()` la espera (con tope) y `lienzo()` sigue siendo síncrona. El
  robot la baja de Google Fonts igual que la web; si no contesta, la imagen sale
  con la del equipo (Roboto en GitHub, que por eso se sigue instalando).
- **La misma imagen la dibuja también el robot de los resultados**, para
  adjuntarla al correo, y lo hace con el MISMO `app/resumen.js`: `RESUMEN.lienzo()`
  (síncrona, devuelve el canvas) se abre en un Chrome sin ventana con
  `--dump-dom` (`robot/resumen_imagen.py`) y se recoge el PNG del DOM. Se
  descartó reprogramar el dibujo en Python (Pillow): dos dibujos se desincronizan
  en cuanto uno cambia. Sin Node, sin pip, sin Playwright: solo el Chrome que ya
  traen las máquinas de GitHub (y el de Windows para probar aquí).

### Las solicitudes para entrar (issue #11)
- **Una solicitud NO es un participante.** Vive en su propia tabla
  (`solicitudes`) hasta que se aprueba. Se descartó una columna `aprobado` dentro
  de `participantes` por un motivo concreto: media docena de consultas listan
  participantes (clasificación, jornada, avisos, desplegable de entrar) y basta
  olvidarse de filtrar en una para que alguien sin aprobar aparezca donde no
  debe. Con la tabla aparte eso no puede pasar.
- **El PIN y el correo se guardan ya cifrados en la solicitud** y al aprobar solo
  se mudan de columna. Así el administrador nunca ve el PIN y el nuevo entra con
  el que eligió, sin tener que ponerlo otra vez. Al aprobar se le deja
  `avisos_preguntado` a true: ya dijo si quería avisos al pedir entrar.
- **Al rechazar se le borran el PIN y el correo** y se queda el nombre y la
  fecha, para que conste. Puede volver a pedirlo.
- **`api_solicitar` la puede llamar cualquiera** con la clave pública, así que
  lleva freno: 5 solicitudes por hora y 20 pendientes como mucho. Es la única
  función de la web que escribe sin sesión.
- **El aviso al administrador reutiliza el correo de un participante**, el que
  diga `config.admin_participante` (se deja apuntado Jesús y se cambia desde
  Admin). Se descartó guardar un correo aparte para el administrador: sería un
  segundo sitio donde cifrar y mantener lo mismo, y Jesús ya tiene el suyo.
- **Un solo correo con todas las solicitudes sin avisar**, no uno por cada una,
  y va por el proceso de los avisos (`avisos.yml`, cada cuarto de hora) en su
  propio paso, el primero: si a un aviso de alineación le falla el envío, ese
  paso acaba en rojo y no debe llevarse por delante el de las solicitudes.

### Los avisos por correo (issues #3 y #5)
- **Voluntario y de cada uno.** Se le pregunta la primera vez que entra
  (`avisos_preguntado`, para no volver a insistir a quien dijo que no). El «sí»
  vale para las dos clases de aviso: no se pregunta por separado, que serían dos
  interruptores para seis personas que quieren lo mismo.
- **El correo se guarda cifrado** con `pgp_sym_encrypt` y la llave vive en la
  fila `email_clave` de `config`. Ninguna función `api_*` lo devuelve nunca: solo
  sale `email_pista` (`j***@gmail.com`), que se guarda aparte para poder
  enseñarla sin descifrar. Ni el administrador lo ve entero.
  **Si se borra `email_clave`, los correos guardados son ilegibles.**
  Esto protege de que el correo se escape por la web o por una copia de la tabla,
  no de quien tenga la cadena de conexión — con esa se llega a todo, y no hay
  forma de evitarlo si el aviso tiene que salir solo. Está asumido y dicho.
- **El envío va por Brevo** (decisión del usuario, agosto 2026, frente a un Gmail
  con contraseña de aplicación): 300 correos al día gratis y no depende de su
  cuenta personal de Google. Dos secrets: `BREVO_API_KEY` y `BREVO_REMITENTE`.
- **No se manda si ya se conoce el once** (`once_oficial` o `once_propuesto`):
  a esas alturas el plazo está cerrado de hecho y el aviso solo fastidiaría.
- **Un aviso de cada clase por persona y jornada** (tabla `recordatorios`, con
  columna `tipo`: `'alineacion'` o `'convocatoria'`), apuntado **después** de que
  el correo salga: si falla, se reintenta al cuarto de hora. La tabla nació con
  la clave `(jornada, participante)` y el `tipo` se le metió dentro después: si
  no, el aviso de la convocatoria taparía al de la alineación.
- **El de la convocatoria (issue #5) va a todo el que tenga avisos**, haya
  enviado su once o no: al que no, le sirve de recordatorio; al que sí, para
  enterarse de si le han dejado fuera a alguno de los suyos. El correo lleva la
  lista de convocados, el rival, la hora, y a cada uno lo suyo (`enviada` y
  `fuera`, que los calcula SQL).
- **Nunca dos correos a la vez.** Si a alguien le tocan los dos en el mismo pase,
  sale el de la convocatoria y el otro espera al siguiente cuarto de hora.
- **Se manda aunque la hora no esté confirmada**, diciéndolo en el propio correo.
  `hora_confirmada` es una marca que pone el admin a mano, y si se le olvida el
  partido se juega igual: callarse sería peor.
- **El correo de resultados** (12 de septiembre de 2026, a petición del usuario):
  con el once publicado, a cada uno con avisos le llega el once del Sevilla, su
  alineación con los aciertos marcados, sus puntos y su puesto, la del día, la
  general y la imagen del resumen adjunta. Reglas:
  - **Espera al cierre por reloj** (`cerrada` en `robot_resultados_pendientes`):
    el once suele conocerse antes del cierre y el correo enseña las alineaciones
    de todos, que la web tampoco revela hasta esa hora. `resultados.yml` se queda
    esperando dentro de la ejecución (tope 2 h), como los otros robots.
  - **Solo jornadas publicadas desde `config.resultados_desde`**, que se pone
    sola al aplicar `09_resultados.sql`: las jornadas 1 a 5 ya estaban jugadas y
    no hay que escribir de ellas.
  - Un correo por persona y jornada (`recordatorios` con `tipo = 'resultado'`),
    apuntado después de salir. Corregir el once después no lo vuelve a mandar.
  - Va con el mismo interruptor de avisos que los otros dos: no se pregunta por
    separado.
  - **Modo prueba**: `robot_resultados_pendientes(N)` con el número de una
    jornada ya jugada devuelve solo al administrador (`config.admin_participante`)
    y `prueba: true`; el workflow no apunta nada. Es el botón *Run workflow* con
    la casilla rellena.
  - **La imagen va a la vista, enlazada desde la rama `resumenes`** (13 de
    septiembre de 2026, a petición del usuario: la primera versión la adjuntaba).
    Brevo no admite imágenes incrustadas por su API (confirmado en su
    documentación y en la de Anymail), y Gmail no enseña las metidas en el HTML
    como `data:`; así que `resultados.yml` sube el JPEG a la rama `resumenes`
    del propio repositorio (una carpeta pública con `jornada-N.jpg`, sin tocar
    `main`, con el `github.token` de la ejecución y `permissions: contents:
    write`) y el correo la enlaza desde `raw.githubusercontent.com`. Un push
    con ese token no dispara otros procesos. Si la subida falla o la dirección
    no responde en un minuto, va como adjunto; si ni se puede dibujar, sin
    imagen. Mejor sin foto que sin correo.
  - **JPEG a 900 px y calidad 0,75 (~100 KB)** en vez del PNG de 1440 (700 KB),
    también a petición del usuario. Medido con la jornada 5: PNG 682 KB; JPEG
    1440 q0,8 216 KB; 1080 q0,8 147 KB; 900 q0,75 103 KB; 800 q0,7 81 KB; WebP
    1080 q0,7 62 KB. WebP se descartó porque Outlook de escritorio no lo
    muestra. `robot/resumen_imagen.py --formato jpeg --calidad 0.75 --ancho 900`;
    el PNG de la web no cambia.

## Los robots

Cinco procesos de GitHub, cada uno en su fichero, que van solos. **Quién decide
si toca actuar es SQL, no el cron**: fuera de su ventana, el proceso se va de
vacío en segundos.

| Proceso | Cada | Ventana (la marca SQL) | Qué hace |
|---|---|---|---|
| `convocatoria.yml` | 30 min | desde las 10:00 de la víspera, con el plazo abierto | Carga la convocatoria |
| `once.yml` | 15 min, solo 8-20 UTC | desde 3 h antes hasta que aparece (tope: +3 h) | **Publica el once** (o lo deja propuesto si alguien no está convocado); **espera dentro de la ejecución** |
| `resultados.yml` | 15 min, **y al acabar el del once**; espera al cierre dentro | jornada publicada desde `resultados_desde`, con alguien sin avisar | Dibuja el resumen con Chrome y manda el correo de resultados |
| `avisos.yml` | 15 min, **y al acabar la convocatoria**; espera dentro | próximo partido, plazo abierto y sin once | Escribe a quien tenga avisos: «ya hay convocatoria», y «te falta el once» 3 h antes |
| `avisos.yml` (1er paso) | 15 min | solicitudes pendientes sin avisar | Le dice al administrador que alguien quiere entrar |
| `horario.yml` | lunes y jueves | jornadas con el plazo abierto | Trae el horario oficial del calendario del club |

- Los datos salen de **la web del club**, que publica todo en texto dentro del
  HTML servido: la convocatoria en un párrafo de la noticia (se busca **el
  párrafo con más jugadores de la plantilla**, no una frase concreta, porque el
  club no la redacta dos veces igual), el once en la noticia «en directo»
  («¡CONFIRMADO EL ONCE DEL SEVILLA FC! … sale con Odysseas; Iglesias, …») y el
  calendario entero en `/calendario/sevilla`, como JSON dentro de un `<script>`.
  No hace falta navegador ni OCR.
- **Leer los tuits de @SevillaFC se descartó**: desde febrero de 2026 X cobra por
  publicación leída. No lo replantees sin que el usuario lo pida.
- Reglas: nunca pisan lo que haya puesto una persona; no cargan con el plazo
  cerrado; y si no cuadran los nombres (menos de 14 en la convocatoria, distintos
  de 11 en el once) no guardan nada y lo dejan anotado.
- Los nombres del club no coinciden literalmente con la plantilla («Juan
  Iglesias» → Iglesias, «Andrés Castrín» → A. Castrín, «Miguel Sierra» →
  M. Sierra). De casarlos se encarga `robot/comun.py`.
- **El cron de GitHub no cumple lo que se le pide, y por mucho.** Medido en este
  repositorio en agosto de 2026: pidiendo cada 5 minutos ejecutaba con huecos
  reales de 51 a 173 minutos, y pidiendo cada 15 minutos, huecos de 53 a 217 (uno
  de 34 horas). **Los dos acaban yendo a una vez por hora o menos, pidan lo que
  pidan**: el intervalo del cron ya no manda nada. Las tareas programadas son
  «cuando se pueda», y además los repositorios públicos recién creados entran en
  una cola de baja prioridad hasta que la cuenta coge historial.
  Consecuencia: **no pongas la lógica de tiempo en el cron.** El del once es solo
  un despertador; quien espera es la propia ejecución (ver abajo). Y por eso
  existe el aviso de los 45 minutos, que no depende de GitHub.
- **El aviso de la convocatoria no lo dispara el cron, sino la propia carga**
  (idea del usuario, agosto de 2026): `avisos.yml` se lanza con `workflow_run` al
  terminar «Cargar la convocatoria», así que el correo sale a los segundos. Hizo
  falta porque el 28 de agosto la convocatoria se cargó a las 18:32 y el robot de
  los avisos llevaba **más de veinte horas** sin ejecutarse, así que no le llegó
  a nadie. El de «te falta el once» no se puede disparar por ningún suceso, así
  que ahí la ejecución **espera**: si quedan menos de 5 h para el cierre, repite
  la pasada cada 5 minutos hasta que llegue (`robot/avisos.py --seguir` decide).
- **El robot del once espera dentro de la ejecución** (`robot/once.py --vigilar`,
  decisión del usuario, agosto de 2026). Si hay partido a la vista se queda
  despierto mirando cada dos minutos hasta que la alineación aparece, en vez de
  fiarse de que GitHub lo arranque a tiempo: basta con que lo arranque **una vez**
  en toda la tarde. No pide nada al club hasta 100 min antes del partido, se rinde
  3 h después del inicio y una ejecución no dura más de 5 h (el tope de GitHub son
  6). Por eso la ventana de `robot_pendiente_once()` abre 3 h antes: cuanto más
  ancha, más fácil es que GitHub arranque alguna vez dentro. Los minutos de
  máquina son gratis e ilimitados en repositorios públicos.
  **`once.yml` tiene grupo de concurrencia propio** (`robot-once`): compartía el
  de la convocatoria y el horario, y ahora que puede quedarse horas despierto los
  dejaría esperando detrás.
- **`once.yml` solo se lanza de 8 a 20 UTC** (decisión del usuario, agosto de
  2026). Los demás van todo el día. Motivo: miraba las 24 horas y llenaba el
  registro de Actions de ejecuciones que no hacían nada. El partido más temprano
  es a las 14:00 y el más tardío a las 21:30, así que la banda cubre de sobra las
  3 h previas a cualquiera (la ventana del de las 14:00 abre a las 11:00 de
  Madrid). **El cron va en UTC y no sigue el cambio de hora**, así que la banda es
  9:00–21:55 de Madrid en invierno y 10:00–22:55 en verano; las dos valen. A los
  otros procesos no se les pone banda porque sus ventanas cruzan la madrugada.

## Arquitectura, y por qué importa

La clave `anon` de Supabase es pública y va dentro de la web, así que **la
seguridad no puede depender del navegador**:

- Todas las tablas tienen RLS activado y **ninguna política** para el rol
  anónimo: con la clave pública no se puede leer ni escribir directamente.
- Todo pasa por funciones `SECURITY DEFINER` en `sql/02_api.sql`, las únicas que
  tocan las tablas. Ahí se validan el PIN (bcrypt, con límite de 8 intentos
  fallidos por cuarto de hora), la hora de cierre contra el reloj del servidor y
  la visibilidad de las alineaciones.
- **Regla de oro: cualquier comprobación que importe va en SQL, no en
  JavaScript.** El frontend solo pinta.
- Las puntuaciones **no se almacenan**: se calculan al vuelo comparando los
  `picks` con el `once_oficial`. Corregir el once oficial recalcula todo solo.
- Las funciones `robot_*` están **cerradas al rol anónimo**: se llaman con la
  cadena de conexión desde GitHub, nunca desde la web.

Ficheros:

```
index.html            la web (4 pestañas: Mi once, Jornada, General, Admin)
demo.html             la misma web con datos de ejemplo y sin base de datos
app/config.js         URL y clave de Supabase
app/api.js            llamadas RPC a la base de datos
app/demo.js           base de datos falsa, solo para demo.html
app/convocatoria.js   lee la foto de la convocatoria (imagen -> lista de jugadores)
app/campo.js          decide dónde va cada jugador en el campo (web e imagen)
app/resumen.js        dibuja el resumen de la jornada como imagen (para WhatsApp)
app/app.js            toda la lógica de la interfaz
robot/comun.py        pedir páginas del club y casar nombres con la plantilla
robot/convocatoria.py busca la convocatoria en la web del club; lo lanza GitHub
robot/once.py         busca el once inicial en la web del club (publicarlo lo decide SQL)
robot/horario.py      lee el calendario del club y saca el horario oficial
robot/avisos.py       manda por Brevo los recordatorios que decide SQL
robot/resultados.py   manda el correo de resultados (reutiliza avisos.py); --esperar dice cuánto falta al cierre
robot/resumen_imagen.py  dibuja la imagen del resumen con app/resumen.js en un Chrome sin ventana (--formato/--calidad/--ancho)
robot/solicitudes.py  avisa al administrador de quien ha pedido entrar
robot/orden_sql.py    arma la orden de SQL, ya escapada, que guarda el resultado
robot/resumen_horario.py  el resumen del calendario que sale en Actions
css/estilos.css
sql/01_esquema.sql    tablas y cierre de permisos
sql/02_api.sql        funciones (PIN, cierre, puntuación, admin)
sql/03_datos.sql      participantes, plantilla y jornada 1
sql/04_calendario.sql jornadas 2 a 38 del sorteo oficial, con hora tentativa
sql/05_robot.sql      funciones del robot; cerradas al rol anónimo a propósito
sql/06_avisos.sql     avisos por correo: correo cifrado y a quién toca avisar
sql/07_horario.sql    el robot del horario oficial; cerrado al rol anónimo
sql/08_solicitudes.sql  pedir entrar en la porra y aprobarlo
sql/09_resultados.sql el correo de resultados: qué jornada, a quién y con qué datos
sql/99_autoprueba.sql prueba de extremo a extremo; no deja rastro
data/seed.json        los mismos datos de partida en JSON, como referencia
```

Si tocas `app/demo.js`: sus alineaciones usan **identificadores de jugador** (el
orden de la lista), no dorsales; y al cambiar la forma de los datos hay que subir
el número de `CLAVE` (`fr_demo_vN`), porque si no el navegador sigue con la copia
vieja guardada.

## Cómo llega el SQL a Supabase

**No se pega a mano en el SQL Editor.** `.github/workflows/aplicar-sql.yml`
aplica `sql/0*.sql` (01, 02, 03… — la autoprueba 99 queda fuera a propósito) cada
vez que se sube a `main` un cambio dentro de `sql/`, y también a demanda desde
Actions. Usa el secret `SUPABASE_DB_URL`, la cadena de conexión **Session pooler**
de Supabase (la directa es solo IPv6 y no llega desde GitHub).

Consecuencia práctica: **cambiar un fichero de `sql/` y subirlo ya es aplicarlo.**
Por eso los scripts tienen que seguir siendo repetibles — nada de `insert` sin
`on conflict`, nada de `drop table`, nada que pise lo que el admin haya corregido
desde la web. Si algún cambio no puede cumplir eso, avisa al usuario en vez de
colarlo.

Cada fichero va en su transacción (`--single-transaction`): un error a media
ejecución deshace ese fichero entero.

## Trampas conocidas (errores ya cometidos, no repetirlos)

- **Si cambias `css/` o `app/`, sube el número de `?v=N`** en `index.html` y
  `demo.html`. Sin eso, el navegador mezcla durante un rato la página nueva con el
  estilo viejo guardado y se ve rota: pasó al probar el rediseño, y a los
  participantes les habría pasado al publicarlo.

- **El club no presenta la convocatoria dos veces igual, así que no dependas de
  la frase.** J1: «La lista completa la forman:». J2: «La convocatoria al completo
  la conforman:». J3: «La convocatoria completa la conforman:». Cada jornada era
  una frase nueva que añadir. Ahora `listas_posibles()` mira **todos los párrafos**
  y `mejor_lista()` se queda con el que más jugadores de la plantilla trae: el de
  la convocatoria es el único con veintitantos nombres seguidos, así que gana solo,
  esté donde esté. Las frases conocidas se quedan solo como atajo. **El título de
  la noticia también cambia** (`convocatoria-sevilla-fc-rayo-vallecano-laliga-2026-2027`
  frente a `convocatoria-athletic-club-sevilla-fc-jornada-2-2627`), pero eso ya lo
  aguantaba `buscar_noticia`.
- **La noticia se busca por el rival, y el club no lo escribe como la base de
  datos.** El 17 de octubre de 2026 (jornada 9) el robot decía «todavía no está
  publicada la convocatoria contra Real Madrid» con la noticia ya publicada:
  `buscar_noticia` probaba el nombre entero o su **primera palabra**, que en
  «Real Madrid» es «real» y no sale en una dirección que diga solo «madrid».
  Ahora prueba cada palabra útil del rival (`palabras_rival()`, sin «real»,
  «club», «deportivo»…), y cuando no casa, el motivo lista las direcciones que
  vio con ese prefijo, para ver cómo la ha titulado el club. **Pero la causa
  real era otra**: la noticia se llamaba `lista-de-convocados-sevilla-fc-visita-al-real-madrid-2026`
  y el robot solo aceptaba direcciones que empezaran por `convocatoria`. Ahora
  `PREFIJOS` admite varias formas. Si el motivo vuelve a decir «ninguna», el club
  ha cambiado el título otra vez: añade el prefijo nuevo. Desde el entorno de
  Claude no se llega a sevillafc.es, así que se probó con direcciones simuladas.
- **No cortes una lista de nombres por el primer punto: hay apellidos que lo
  llevan.** En la jornada 3 el club escribió «A. Castrín» de octavo, la lista se
  quedó en ocho nombres —uno de ellos la «A» suelta— y el robot se plantó con
  «solo casan 7 de 8». La lista acaba donde acaba el párrafo. El mismo fallo se
  había arreglado ya en `robot/once.py` («M. Sierra») y se quedó sin arreglar en
  la convocatoria: si tocas uno, mira el otro.
- **El emparejado de nombres ya es permisivo, no lo aflojes más.** «Castrín» casa
  con A. Castrín, «Sierra» con M. Sierra, «Ure» con Robbie Ure, «Isaac» con Isaac
  Romero, «Juan Iglesias» con Iglesias — todos con acierto pleno (`contencion()`
  en `robot/comun.py` tira las iniciales sueltas y compara las palabras largas).
  Lo que no casa es lo que **no debe**: «Romero» a secas es ambiguo entre Rafa e
  Isaac Romero y `casar()` se niega a adivinar a propósito.
- **`psql -c` no sustituye las variables de psql.** `psql -c "select f(:'x')"` se
  manda tal cual al servidor y revienta con `syntax error at or near ":"`. Por eso
  las órdenes del robot se arman en `robot/orden_sql.py`, ya escapadas, y se pasan
  con `-f`.
- **`revoke ... from anon` no basta.** PostgreSQL concede `execute` a `PUBLIC` en
  cada función nueva y `anon` lo hereda: hay que retirárselo también a `PUBLIC`.
  Estuvo abierto en producción hasta que se comprobó desde la web publicada.
  `sql/05_robot.sql` lo verifica solo al aplicarse.
- **El minuto a minuto va del reves y el club no lo escribe siempre igual.** En
  la jornada 1 el once venia junto a su anuncio («¡CONFIRMADO EL ONCE DEL SEVILLA
  FC! … sale con Odysseas; …») y en la 2 en DOS entradas separadas, con los
  nombres en la de ARRIBA, porque el directo va de lo mas reciente a lo mas
  antiguo:

      15:46 | Odysseas, Iglesias, … Peque y Ure.
      15:45 | Once confirmado de Luis Garcia Plaza para el conjunto sevillista.

  El robot miraba el parrafo SIGUIENTE al titular, asi que se volvia de vacio.
  Ahora parte el directo en entradas «HH:MM |», busca la que anuncia el once
  («once» o «alineacion» junto a «confirmad», en cualquier orden) y prueba esa y
  las dos de al lado. Lo que no cuadre lo tumba el filtro de siempre: si no salen
  11 nombres que casen con la plantilla, no se propone nada.
- **Tampoco el once lo escribe el club dos veces igual: no dependas de la
  frase.** En la jornada 6 (16 de septiembre de 2026) fue «El Sevilla FC sale
  en Riazor con Odysseas, …»: ni «once», ni «confirmado», ni «sale con». El
  robot estuvo hora y media despierto sin verlo, con el partido ya empezado.
  Ahora `once_de()` prueba todas las entradas del directo (cortando por cada
  «con» que lleven) y se queda con la que tiene exactamente once nombres **de
  la plantilla**: la del rival, que va en la entrada de al lado con el mismo
  formato, la descarta el emparejado. Las frases conocidas se quedan solo como
  atajo. Comprobado contra los directos de las jornadas 3 a 6.
- **Tercera forma de escribir el once (jornada 11, 1 de noviembre de 2026):**
  «12:52: El Getafe, por su parte, alineará a …» y, en párrafo aparte, «Así
  saldrán los blanquirrojos: Odysseas, Juan Iglesias, …, Stassin e Isaac.»: sin
  «con», sin «|» y pegado al once del rival, así que salían 22 nombres juntos y
  se descartaba (el robot decía «todavía no está publicado» con el once ya
  puesto; se marcó a mano). `tras_con()` ahora prueba también lo que va detrás
  de cada «: » (PR #27, fusionado el 1 de noviembre).
- **La lista de convocados del club puede estar incompleta, y un convocado que
  no esté en la plantilla se pierde sin avisar.** Jornada 13 (Betis, 21 de
  noviembre de 2026): en la web salieron **20** convocados. El robot leyó la
  noticia entera y bien, pero el párrafo del club traía solo 23 nombres —y el
  propio texto decía «ha citado a 24 jugadores»—, así que **el club se dejó a
  Stassin sin escribir**; y de esos 23, tres eran canteranos sin dar de alta
  (Tamiou Kpebane, Marc Scuri y el portero Toscano), que `casar()` no puede
  inventar. Las dos cosas se arreglan igual: dar de alta al que falte en
  Admin → Plantilla y añadirlo a mano en Admin → Convocatoria, porque
  `robot_convocatoria` no pisa una convocatoria ya cargada. **Lo que no se ve
  es el problema**: los nombres que no casan van a `sueltos`, que solo aparece
  en el registro de Actions, y el descuadre entre «cita a N» y los nombres
  escritos no lo mira nadie. El usuario lo descubrió contando. Ojo además con
  que un titular se quede fuera de la convocatoria: entonces `robot_once` no
  publica el once (salvaguarda), lo deja propuesto y hay que resolverlo a mano.
  **Pendiente**: avisar de las dos cosas en Admin.
  **Jornada 16 (Elche, 10 de diciembre de 2026) lo repitió**: salió «Adrián»
  en `sueltos` (no está en la plantilla; probablemente un portero del filial)
  y entraron 23 de 24. Y además **el cron de la convocatoria tampoco arrancó**:
  su último pase fue a las 07:47 UTC, antes de abrir la ventana de las 10:00, y
  nada en las 15 h siguientes; se lanzó a mano con `workflow_dispatch` (por
  `gh api -X POST repos/jmn88/familia-rojiblanca/actions/workflows/convocatoria.yml/dispatches -f ref=main`)
  y cargó bien. El despertador de cron-job.org solo cubre `once.yml`: el mismo
  token vale para `convocatoria.yml` y `avisos.yml` (otra tarea, mismo método).
  **El once de la J16 (11 de diciembre) sí salió solo**: el robot vigiló desde las 18:01 de Madrid
  y lo publicó a las 20:07 (`publicado: true`), en cuanto el club lo escribió; antes de eso
  «todavía no está publicado» era lo normal, no un fallo.
- **El club escribe el once en MAYÚSCULAS.** Buscar «once» en minúsculas solo
  encuentra cadenas de la tienda («LINEUP: Alineaciones»), y por eso se dio por
  hecho —mal— que el club no publicaba la alineación.
- **La foto se interpreta por coordenadas, no por el texto leído.** El cartel va a
  dos columnas y el lector las devuelve pegadas en un renglón («1 ODYSSEAS 17
  SUAZO»); además la fuente del club (Montecatini Pro) deforma las cifras (el 17
  sale como `'`, el 39 como `3`). Partiendo por los números se perdían jugadores
  enteros sin salir siquiera como dudosos. Se parte por el hueco horizontal entre
  palabras (`fichasDe`) y el dorsal es solo un apoyo: manda el apellido.
  **No lo devuelvas a analizar `data.text`.** Para probarlo sin foto está
  `CONVOCATORIA.analizarLectura(data, ancho, plantilla)`.
- **`sql/04_calendario.sql` NO es la base de datos**: es la semilla de partida, con
  las horas tentativas de las 21:00. El administrador lleva meses corrigiendo
  horas desde Admin, así que comparar el calendario del club contra ese fichero da
  discrepancias que no existen (pasó: se avisó de que la jornada 2 iba cuatro
  horas desviada cuando estaba perfecta). Para ver lo que hay de verdad, llama a
  `api_estado` con la clave `anon` de `app/config.js`, igual que hace la web:
  `POST <SUPABASE_URL>rpc/api_estado` con `{}` y las cabeceras `apikey` y
  `Authorization: Bearer`. Devuelve las 38 jornadas con su `kickoff` y su
  `hora_confirmada`.
- **La marca `unknown_datetime` del calendario del club NO dice si la hora está
  fijada**: venía a `0` en las 37 jornadas, tuvieran hora o no. Lo que sí lo dice
  es que el partido esté publicado a las **00:00**, que es como el club deja los
  que LaLiga aún no ha puesto en horario. Si algún día cambia, se nota en que el
  robot marcaría como oficiales horas de madrugada.
- **En Windows, la entrada de los robots se lee con la página de códigos de la
  consola** y «Alavés» llega destrozado, así que el rival no cuadra y el robot se
  calla sin motivo aparente. En GitHub (Linux, UTF-8) no pasa. `horario.py` y
  `orden_sql.py` hacen `sys.stdin.reconfigure(encoding="utf-8")`; los otros dos
  robots todavía no, y por ahí les pasaría lo mismo al probarlos aquí.
- **Al casar nombres, cuidado con los apellidos compartidos**: «Rafa Romero»
  (canterano) no puede hacerse pasar por «Isaac Romero». El listón está alto a
  propósito, tanto en JS como en Python.
- **A un jugador se le da de baja, nunca se le borra**, y la baja no puede
  esconderlo de la web. Los puntos aguantan solos (se calculan comparando
  identificadores, sin mirar la plantilla), pero `api_estado` filtraba por
  `activo` y entonces en las jornadas ya jugadas salía «#23» en vez de «Oso» y
  el campo se dibujaba con diez. Ahora va la plantilla entera con su marca
  `activo` y el que esconde a los de baja es el selector; lo que impide
  alinearlos sigue en `api_guardar`, en SQL. Ojo también con quien ya tuviera al
  vendido puesto en la jornada abierta: si el selector no lo enseña, se queda
  con once elegidos y sin poder quitar al que sobra. Por eso sale tachado
  mientras siga puesto.
- **Los mensajes de éxito se pierden si repintas después.** En Admin, escribe el
  aviso *después* de `pintarAdmin()`, no antes.
- **Probando la demo, el navegador se queda con el `app.js` viejo.** Cambiar el
  fichero y recargar no basta: `navigate` a la misma URL no recarga, y el
  servidor de Python contesta 304. Costó dar por bueno un arreglo que la página
  ni siquiera estaba ejecutando. Para salir de dudas: `selectorHTML.toString()`
  en la consola dice qué código hay cargado de verdad.
- **En YAML, un heredoc dentro de `run: |` rompe la indentación.** Si necesitas
  varias líneas de Python, ponlo en un fichero de `robot/`.
- **`02_api.sql` vuelve a dar permisos a TODAS las funciones cada vez que se
  aplica** (`grant execute on all functions ... to anon`). Por eso una función
  `robot_*` creada en un fichero posterior al 05 se quedaba abierta al rol
  anónimo hasta que el 05 volvía a pasar, y su comprobación final petaba en la
  siguiente ejecución. Arreglado: el 05 ya no lleva una lista escrita a mano,
  sino un bucle que las retira todas. **Una función nueva del robot en un fichero
  posterior tiene que retirarse los permisos ella misma**, además.
- **Una función marcada `stable` no puede escribir.** `f_clave_email()` creaba la
  llave si no existía, y la llama `robot_avisos_pendientes()`, que es `stable`:
  PostgreSQL lo rechaza. Ahora la llave solo la lee, y de crearla se encarga
  `api_avisos`, que sí escribe.
- **Nada de horas en Python.** `zoneinfo` necesita la base de datos de zonas
  horarias del sistema, que en Windows no existe (así que ni se puede probar aquí)
  y en otros sitios es una dependencia más. Las horas ya vienen pasadas a la de
  Madrid y escritas desde SQL (`kickoff_local`, `cierre_local`, `hoy`).
- **26 de octubre de 2026 (jornada 10, Osasuna, 21:00): el cron del once no se
  ejecutó entre las 16:51 y las 20:14 de Madrid**, con la ventana abierta desde
  las 18:00; el «no hay ningún partido esperando el once» que se veía era del
  pase de las 15:51, anterior a la ventana (fue lo que se leyó como fallo). No
  era un fallo del código: GitHub no arrancó el robot en 3 h y media. Se lanzó
  a mano desde Actions y se quedó vigilando. Si se repite, el siguiente paso es
  ensanchar la ventana de `robot_pendiente_once()` o pasar a un despertador
  externo. **1 de noviembre (jornada 11)** pasó otra vez, 14 h sin ninguna
  ejecución; el usuario eligió el despertador externo (cron-job.org llamando
  a `workflow_dispatch` de `once.yml` cada 10 min, con un token de GitHub
  fine-grained solo con «Actions: write»). Pasos en el README, «El once inicial».
  **Pendiente de que él lo monte**: sin código nuevo. Si dispatches encolados
  estorbaran, el grupo `robot-once` ya deja solo uno en espera.
- **Los registros de Actions de un repositorio público los lee cualquiera.** El
  JSON de `robot_avisos_pendientes()` lleva los correos descifrados: `avisos.yml`
  no lo imprime nunca, y `robot/avisos.py` tapa cualquier dirección que pudiera
  venir en un mensaje de error de Brevo. No añadas un `cat pendientes.json`.
- **Repintar la pantalla entera se lleva el foco por delante.** Casi toda la web
  se dibuja con `innerHTML`, así que cualquier acción que repinte destruye el
  elemento que acabas de pulsar y el foco del teclado se va al principio de la
  página. Elegir jugador lo hacía once veces seguidas. Si añades algo que
  repinte, devuelve el foco después (`app.js`, `data-elegir`) o actualiza solo lo
  que cambia, como ya hace el selector de convocatoria.
- **Chrome sin ventana en Windows no arranca con un perfil en una ruta larga**
  (`Lock file can not be created`, salida 21, sin más pista): el `--user-data-dir`
  tiene que ser corto. `robot/resumen_imagen.py` usa `tempfile.mkdtemp`, que
  cae en `%TEMP%`, y va bien. Y sin `--user-data-dir` se engancha al Chrome
  abierto del usuario («Se está abriendo en una sesión existente») y no devuelve
  nada. En GitHub (Linux) ninguna de las dos cosas pasa.
- **`python -c "json.load(open(...))"` en Windows lee con cp1252 y revienta con
  los acentos.** Los `leer()` de los workflows van así y en GitHub (UTF-8) no
  pasa nada; para simularlos aquí, `PYTHONUTF8=1`. El antivirus del usuario
  (Avast) marcó además un `pendientes.json` de esas simulaciones como
  `IDP.Generic`: falso positivo por ser un fichero recién creado por un script.
  No dejes ficheros de simulación en la carpeta del proyecto.
- **Al fusionar un PR con SQL, «Aplicar SQL a Supabase» tarda medio minuto.**
  Lanzar a mano otro proceso en ese medio minuto lo pilla a medias: pasó el 13
  de septiembre de 2026, la prueba del correo de resultados se lanzó tres
  segundos antes de que terminara de aplicarse el 09 y falló con «function
  robot_resultados_pendientes(integer) does not exist». No era un fallo del
  código: se espera a que el de aplicar SQL esté en verde y se vuelve a lanzar.
- **Puede haber más de una sesión de Claude trabajando en esta carpeta.** Ya pasó:
  una sesión hizo commit del trabajo a medias de la otra. Si ves cambios que no
  son tuyos, para y pregunta. (Vuelve a pasar: en agosto de 2026 otra sesión tenía
  levantado el servidor de pruebas en el 8777.)

## Estado actual

**Los sitios en el campo están en producción** desde el 22 de diciembre de 2026
(PR #30). Comprobado: «Aplicar SQL» en verde con los nueve ficheros; `api_estado` ya
devuelve `pos1`/`pos2` y 26 de los 38 jugadores tienen la propuesta; la web publicada
sirve los mismos ficheros que el repositorio y dibuja la jornada 17 con cada uno en
su sitio. La imagen nueva se dibujó aquí con el robot y los datos reales de la J17.

**El rediseño está en producción** desde el 21 de diciembre de 2026: la web (PR #28)
y la imagen del resumen (PR #29). Comprobado en la web publicada: ficheros idénticos
a los del repositorio, Mi once, Jornada y General con los datos reales, y la imagen de
la jornada 17. Antes, en la demo, casi todo lo demás; lo que falta, en «Pendiente».

Todo lo descrito arriba está **funcionando y verificado en vivo**:

- Base de datos al día: el secret `SUPABASE_DB_URL` está puesto y cada push de
  `sql/` se aplica solo (último en verde: `dd65ac0`).
- Web publicada y comprobada: carga y conecta con la base de datos.
- La lectura por foto se usó con un cartel real del Sevilla: falló al principio
  (de ahí las trampas de más arriba) y quedó corregida y probada contra esa misma
  lectura. Los dos robots se probaron con el texto real del club.
- Jornada 1 (Sevilla 15/08/2026) jugada, con once oficial puesto y puntos
  calculados.

**Los avisos por correo (issue #3) están en producción** desde el 16 de agosto de
2026 (PR #4, commit `be7eace`). Comprobado: la autoprueba pasa contra la base de
datos real con las nueve comprobaciones nuevas (el correo cifrado, que no salga
en claro por `api_estado` ni `api_jornada`, a quién toca avisar, que no se avise
dos veces); toda la pantalla de avisos en el navegador contra la demo; el
recorrido de `robot/avisos.py` fingiendo el envío; y la web publicada carga.
Jesús tiene su correo puesto y los secrets de Brevo dados de alta. **El envío
por Brevo funciona de verdad**: el 21 de agosto de 2026 salió el primer correo
(el de «te falta la alineación»), adelantando a mano el `kickoff` de la jornada 2
y lanzando el proceso desde Actions. Llegó.

**El aviso de la convocatoria (issue #5) también está en producción** desde el 21
de agosto de 2026 (PR #6, commit `f860fd6`), con la autoprueba pasada contra la
base de datos real. Reutiliza entero lo del #3: misma tabla, mismo proceso, mismo
correo cifrado; lo nuevo es la columna `tipo` de `recordatorios` (con su
migración de la clave primaria) y la segunda mitad de
`robot_avisos_pendientes()`. **Estrenado de verdad el 28 de agosto de 2026**: la
convocatoria de la jornada 3 se cargó sola desde la web del club y el aviso salió
a los seis participantes con avisos encendidos (Carmen, Chiquitín, Javi, Jesús,
Tio P y Tito). Llegó bien. Lo disparó el `workflow_run` nuevo, no el cron, así
que ese camino también queda comprobado en producción.

La ventana de la convocatoria (10:00 de la víspera, PR #8) también está
aplicada y con la autoprueba pasada.

**El horario automático (issue #7) está en producción** desde el 21 de agosto de
2026 (PR #9). Comprobado: la autoprueba pasa contra la base de datos real con
las trece comprobaciones nuevas, y `robot/horario.py` lee bien el calendario del
club (37 jornadas, ninguna dudosa). **Falta verle hacer un pase de verdad**: el
proceso no se había ejecutado todavía cuando se cerró la issue.

**Las solicitudes para entrar (issue #11) están en producción** y funcionando:
Carmen pidió entrar, se le aprobó y ya juega y recibe avisos por correo.
Comprobado antes en el navegador contra la demo, de punta a punta: pedir entrar con
sus validaciones (nombre corto, PIN corto, nombre repetido, nombre que ya juega,
correo malo), que el que lo pide no aparece en la lista de entrar hasta que se
apruebe, aprobar (pasa a participante, con sus avisos, y entra con SU PIN, que
el equivocado se rechaza), y rechazar. También el recorrido de
`robot/solicitudes.py` fingiendo el envío, con sus tres caminos. Lo que falta,
porque aquí no hay PostgreSQL: **pasar `sql/99_autoprueba.sql`** (lleva
veintisiete comprobaciones nuevas) y ver el primer correo de verdad.

**El repaso contra las guías de interfaz está en producción** (PR #19, 9 de
septiembre de 2026): modo oscuro completo, foco que no se pierde, botones que
no se pulsan dos veces, tamaño de los toques. Comprobado descargando la web
publicada: `app.js` idéntico byte a byte al del repositorio.

**El resumen para WhatsApp está en producción** (PR #20 y #21, 12 de
septiembre de 2026) y **estrenado de verdad**: el usuario lo compartió desde su
Android y la hoja de compartir funcionó. De ahí salió el cambio a dos columnas
(PR #22, fusionado).

**Jornada 11 (Getafe, 1 de noviembre de 2026): primera vez que el once se
publica solo y llega el correo de resultados de verdad.** Comprobado en Actions:
el robot publicó el once (`publicado: true`) tras el arreglo de «: » (PR #27); el
paso de resultados dibujó la imagen (106 KB), la subió a la rama `resumenes`
(`jornada-11.jpg`) y mandó el correo a los participantes con avisos. Lo que no se
ha visto es el correo en una bandeja ni el once en la web; lo mira el usuario.

**El despertador externo del once está montado y funcionando** (1 de noviembre
de 2026): una tarea de cron-job.org (cuenta del usuario, cada 10 min, todo el
día; la hora que enseña va en su zona, no en la de Madrid) hace POST a
`/actions/workflows/once.yml/dispatches` con un token fine-grained de solo
«Actions: write». Comprobado en Actions: ejecuciones `workflow_dispatch` a las
16:30 y 16:40 UTC, solas y en verde. Si dejaran de salir: token caducado (1 año,
da 401 en cron-job.org) o tarea desactivada.

**El mercado de septiembre de 2026 se cierra con la rama
`bajas-sin-borrar-historia`** (2 de septiembre de 2026), pendiente de PR. Antes
de dar de baja a Oso hubo que arreglar que `api_estado` escondía a los jugadores
inactivos: ver la trampa de las bajas, más arriba.

## Pendiente

- **De los sitios en el campo queda**: guardar uno de verdad en Admin → Plantilla
  (con la base de datos real solo se ha probado leerlos), pasar la autoprueba (lleva
  cuatro comprobaciones nuevas) y que el usuario ponga el sitio a los que no se
  encontraron: Iker Muñoz, Tamiou Kpebane, Manuel Ángel, Jesús Cruz, Edu Altozano,
  Ibra Sow y Scuri. Repasar también M. Sierra (banda supuesta), Adrián (se supuso
  Adrián Pérez) y las secundarias de Kike Salas y Oso, que no venían de ninguna fuente.

- **Del rediseño quedan tres cosas por ver**: la web en un móvil de verdad (incluida
  la hoja de compartir), entrar y guardar un once contra la base de datos real, y la
  imagen nueva dibujada en las máquinas de GitHub. Esto último se ve sin molestar a
  nadie lanzando «Resultados por correo» con el número de una jornada ya jugada.

0. **El once automático y el correo de resultados están en `main`** (PR #23,
   fusionado el 13 de septiembre de 2026; el SQL se aplicó en verde). Ver «Decisiones»
   → «El once inicial» y «Los avisos por correo». Comprobado aquí: la imagen
   sale por Chrome sin ventana idéntica a la de la web (con los datos reales de
   la jornada 5); el texto del correo, fingiendo el envío; los tres pasos de
   `resultados.yml` simulados en bash con un `psql` falso (con espera, sin
   jornada, con fallo de Brevo y con éxito); y `demo.html` sigue generando el
   PNG tras el cambio de `resumen.js`. **Sin probar**: la autoprueba (aquí no
   hay PostgreSQL; lleva las comprobaciones nuevas del robot y del correo), las
   fuentes en Linux (`fonts-roboto` y `fonts-noto-color-emoji` se instalan en
   el paso; si el emoji saliera como cuadrado, es eso), y un envío de verdad.
   **El correo de prueba llegó** (13 de septiembre de 2026, jornada 5, con la
   imagen bien dibujada en Linux: fuentes y emojis correctos). De ahí salió el
   PR «Resumen en el correo» (rama `resumen-en-el-correo`): imagen a la vista
   y en JPEG ligero, en vez de PNG adjunto. **Queda**: pasar la autoprueba (la 1 de esta lista). Los
   correos de resultados ya salen de verdad desde la jornada 11; las 1 a 5 no
   reciben (`resultados_desde`).
1. **Pasar `sql/99_autoprueba.sql`** por el SQL Editor de Supabase después de
   tocar el SQL: el proceso automático no la ejecuta a propósito. **Termina
   siempre en rojo** — lanza una excepción para revertir lo que crea; lo que vale
   es el mensaje (`AUTOPRUEBA: TODO CORRECTO`).
2. **El robot del horario no se ha estrenado en un pase de verdad.** Ya está en
   producción, pero su cron es lunes y jueves y aún no le ha tocado. Cuando corra
   (o al lanzarlo a mano desde Actions → «Cargar el horario oficial») debería
   poner la hora oficial de la jornada 3 —el club dice 21:30 y aquí hay 21:00— y
   marcar como oficial la de la 4, que ya coincide. El resumen dice qué ha
   cambiado y qué ha dejado sin tocar.
3. **El aviso de que alguien quiere entrar no se ha estrenado.** Saldrá con la
   primera solicitud de verdad. Para probarlo sin esperar: pedir entrar desde la
   web con un nombre cualquiera, lanzar «Avisos por correo» a mano desde Actions
   y luego rechazar esa solicitud.
4. **La plantilla del cierre del mercado de septiembre de 2026**: se ajusta desde
   Admin → Plantilla, pero **primero hay que fusionar
   `bajas-sin-borrar-historia`**, o al dar de baja a Oso las jornadas 1 y 2 se
   quedan escritas a medias. A los fichajes, alta normal; a Oso, quitarle el
   «Activo» y nada más — borrarlo sí se llevaría por delante los puntos.
6. **Sin historial de alineaciones**: al cambiar un once se sobrescribe el
   anterior y se pierde. Se habló de guardar versiones y quedó en el aire, porque
   el cierre anticipado ya evita el caso que preocupaba.
7. **Las dos esperas nuevas están sin estrenar** (28 de agosto de 2026): que el
   robot del once se quede despierto hasta cazar la alineación, y que el de los
   avisos se quede repitiendo la pasada cuando faltan menos de 5 h para el cierre
   (el correo de «te falta el once»). Las dos se probaron con el reloj acelerado,
   pero aún no las ha ejecutado GitHub de verdad. La primera ocasión es la
   jornada 3.
   Para probar un aviso sin esperar al partido: adelantar el `kickoff` de la
   próxima jornada desde Admin (a unas 2 horas vista: menos de 3 para que entre
   en la ventana, pero más de 1h30 para no despertar al robot del once), lanzar
   el proceso a mano desde Actions, y luego **devolver la hora a su sitio y
   borrar la fila de `recordatorios`** — si no, esa persona se queda sin el aviso
   de verdad de esa jornada. Ya pasó: hubo que borrarla a mano.
8. **Quién tiene avisos por correo cambia solo**, según va entrando cada uno y
   diciendo que sí. No lo apuntes aquí: se mira en Admin → Participantes, que es
   donde está la verdad. A quien no haya entrado todavía no se le pregunta, y
   hasta entonces no recibe nada.

## Cómo mantener este fichero

**Cada vez que hagas algo en este proyecto, deja este fichero al día antes de dar
la tarea por terminada.** El usuario abre conversaciones nuevas a menudo y esto es
lo único que se lleva de una a otra. Un cambio sin documentar aquí es un cambio
que la próxima conversación no sabrá que existe.

Qué actualizar, según lo que hayas hecho:

- **Funcionalidad nueva** → descríbela en «Qué sabe hacer la web hoy», y si trae
  una regla nueva, en «Decisiones ya tomadas».
- **Decisión del usuario** (ha elegido A en vez de B) → apúntala en «Decisiones ya
  tomadas» **con el motivo**. El motivo importa más que la decisión: evita que la
  próxima conversación la deshaga por parecerle mejor idea.
- **Fichero nuevo** → añádelo a la lista de ficheros.
- **Fallo que te ha costado encontrar** → «Trampas conocidas», en una línea, con
  qué pasaba y cómo se evita. Esta sección es la más valiosa del documento.
- **Algo que queda a medias o pendiente del usuario** → «Pendiente».
- **Algo verificado en producción** → «Estado actual», diciendo qué se comprobó.

Cómo escribirlo:

- En español, en el mismo tono: frases claras, sin jerga, explicando el porqué.
- **Breve.** Esto se lee entero en cada conversación. Si una sección crece
  demasiado, resume y quita lo que ya no aplica; borrar lo que ha quedado obsoleto
  es tan importante como añadir.
- No dupliques el `README.md`: allí va cómo se usa, aquí por qué es así.
- No copies aquí lo que ya cuenta el código o el historial de git. Esto es para lo
  que **no** se deduce mirando los ficheros.

Si el usuario pide algo que contradice una decisión de este fichero, díselo,
recuérdale el motivo y **haz lo que él diga**: es su proyecto. Después, actualiza
la decisión aquí.

## Cosas que no están aquí ni debes pedir

La contraseña de administrador y los PIN de los participantes no los sabe nadie
más que ellos: se guardan con hash y no se pueden consultar. Si hace falta
reiniciarlos, el `README.md` explica cómo.
