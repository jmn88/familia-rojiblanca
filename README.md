# Familia Rojiblanca 26/27

Concurso de alineaciones del Sevilla FC. Cada participante publica su once antes
del partido y puntúa según los jugadores que acierte del once inicial real.

| Aciertos | 11 | 10 | 9 | 8 | 7 | 6 | ≤5 |
|---|---|---|---|---|---|---|---|
| Puntos | 100 | 50 | 25 | 10 | 5 | 1 | 0 |

## Puesta en marcha

### 1. Supabase (la base de datos) — HECHO ✅

Proyecto creado, los tres scripts SQL ejecutados y `app/config.js` relleno.
Comprobado: la web lee los 6 participantes, los 23 jugadores y la jornada 1, y
las tablas **no** son accesibles con la clave pública.

Si algún día hay que rehacerlo: crear el proyecto en <https://supabase.com>,
ejecutar en el **SQL Editor** los ficheros `sql/01_esquema.sql`, `sql/02_api.sql`,
`sql/03_datos.sql` y `sql/04_calendario.sql` **en ese orden**, y copiar en
`app/config.js` la *Project URL* y la clave `anon public` de
**Project Settings → API**.

### 1 bis. El calendario de las 38 jornadas

`sql/04_calendario.sql` carga el calendario entero del sorteo de LaLiga 26/27.
Se puede ejecutar sobre la base de datos que ya está funcionando y **no pisa
nada**: las jornadas que ya existan las deja como están.

El **día** de cada partido es el del calendario oficial. La **hora** todavía no
la ha fijado LaLiga (la publica unas semanas antes), así que va una tentativa de
las 21:00 y la jornada queda marcada como *hora sin confirmar*: la web lo avisa
con un distintivo amarillo y una nota, tanto a los participantes como a ti.

**La hora la trae sola un robot** (ver «El horario oficial se pone solo»), así
que normalmente no tienes que hacer nada. Si tienes prisa y ya la sabes:
**Admin → Editar** en esa jornada → corriges día y hora y marcas **«hora
oficial»**. El cierre se recalcula solo. Mientras la jornada que toca siga sin
hora confirmada, el panel de Admin te lo recuerda arriba del todo.

> La clave `anon` es pública por diseño: va dentro de la web. La seguridad no
> depende de ella — todas las tablas están bloqueadas y solo se puede operar a
> través de las funciones controladas de `sql/02_api.sql`, que comprueban el PIN
> y la hora de cierre en el servidor.

### 1 ter. Que el SQL se aplique solo (así no hay que pegar nada nunca más)

`.github/workflows/aplicar-sql.yml` hace que **cada vez que se suba un cambio
dentro de `sql/`, GitHub lo aplique a Supabase automáticamente**. Ejecuta en
orden `sql/01_…`, `02_…`, `03_…`, `04_…`; deja fuera la autoprueba a propósito.
Cada ejecución queda registrada en la pestaña **Actions** del repositorio, con su
fecha, su resultado y la lista de ficheros aplicados.

Repetirlo no rompe nada: los scripts están escritos para poder volver a lanzarse
sin duplicar datos ni pisar lo corregido desde Admin, y cada fichero va dentro de
una transacción (si algo falla, ese fichero se deshace entero).

**Se configura una sola vez, y hay que hacerlo a mano** porque implica una
contraseña:

1. En **Supabase**, botón **Connect** (arriba). Busca **Session pooler** y copia
   la cadena que empieza por `postgresql://`. Tiene que ser la del *Session
   pooler*: la conexión directa a la base de datos no funciona desde GitHub.
2. Esa cadena lleva un `[YOUR-PASSWORD]` que hay que sustituir por la contraseña
   de la base de datos. **No es la de tu cuenta de Supabase** (si entras con
   GitHub, ni siquiera tienes una): es la del usuario `postgres` del proyecto, y
   solo se enseña al crearlo. Si no la guardaste, no se puede consultar; hay que
   generar una nueva. Está en la sección **Database** del menú lateral →
   **Settings** (al final de ese apartado), botón *Reset database password*.
   Ojo: **no** está en *Project Settings*, que es donde uno lo buscaría —
   la dirección es `/dashboard/project/<tu-proyecto>/database/settings`.
   Cópiala en ese momento, porque tampoco se vuelve a mostrar.

   Cambiarla es seguro: Supabase actualiza solo sus propios servicios y no hay
   corte. La web no se entera, porque funciona con la clave `anon`, que es otra
   cosa distinta y no se toca.
3. En **GitHub**, en el repositorio: **Settings → Secrets and variables →
   Actions → New repository secret**. Nombre exacto: `SUPABASE_DB_URL`. Valor: la
   cadena ya con la contraseña puesta.

Que el repositorio sea público no afecta: los *secrets* no se ven ni se publican,
y solo los usa GitHub al ejecutar el proceso.

Para lanzarlo a mano en cualquier momento: pestaña **Actions → Aplicar SQL a
Supabase → Run workflow**.

### 2. Comprobar que todo funciona (opcional, 1 minuto)

En el **SQL Editor** de Supabase, ejecuta `sql/99_autoprueba.sql`. Prueba de
punta a punta el PIN, el cierre del plazo, el secreto de las alineaciones, la
convocatoria, la puntuación y el panel de admin, y **deshace todo lo que crea**.
Termina siempre en rojo: si el mensaje dice `AUTOPRUEBA: TODO CORRECTO`, está
todo bien.

**Los cambios de SQL se prueban solos antes de fusionarlos.** Al subir una rama que
toca `sql/`, GitHub monta una base de datos de usar y tirar, aplica los cambios y
pasa esta misma prueba. En el PR sale un tic verde o un aspa roja: **si hay aspa, no
lo fusiones**. El motivo está escrito al pulsar en *Details*. No toca tu base de
datos ni hay que configurar nada.

### 3. Publicar la web

**Opción rápida (sin cuenta, ideal para salir del paso):** entra en
<https://app.netlify.com/drop> y arrastra la carpeta `porra-sevilla` entera. En
segundos te da una dirección pública que ya puedes pegar en el grupo.

**Opción definitiva — GitHub Pages:**

1. Crea una cuenta en <https://github.com> si no la tienes.
2. Crea un repositorio **público** llamado `familia-rojiblanca`.
3. Sube el contenido de esta carpeta (*Add file → Upload files*, arrastrando la
   carpeta entera; o por git si lo prefieres).
4. **Settings → Pages → Source: Deploy from a branch → Branch: `main` / `root`** →
   Save.
5. En un par de minutos tendrás la web en
   `https://TU-USUARIO.github.io/familia-rojiblanca/`. Ese es el enlace que se
   pega en el grupo.

Que el repositorio sea público no es problema: lo único sensible que contiene es
la clave `anon`, que es pública por diseño. Los PIN se guardan cifrados en la
base de datos y nunca salen de ella.

### 4. Primer arranque

- Entra en **Administración** (el enlace de la pantalla de entrar o, si ya has
  entrado, tocando tu nombre arriba a la derecha) y escribe la contraseña de administrador que
  quieras: **la primera que introduzcas queda fijada** como contraseña de admin.
- Cada participante, la primera vez que entra, toca su nombre y escribe un PIN
  de 4 dígitos: **ese PIN queda registrado** como suyo. Si alguien lo olvida, tú
  puedes reiniciarlo desde Admin.

## Cómo funciona

- **Mi once**: eliges 11 jugadores de la plantilla. Puedes cambiarlos las
  veces que quieras hasta el cierre; vale la última versión guardada. Para no
  empezar de cero, un botón pone tu último once y luego cambias lo que quieras.
- **Solo se juega al próximo partido.** Aunque el calendario tenga las 38
  jornadas cargadas, solo se puede alinear a la primera que siga con el plazo
  abierto, para que nadie mande su once a la jornada equivocada. Las demás se
  van abriendo una a una según se disputan. La pestaña **Jornada** enseña las ya
  cerradas y el próximo partido, nada más. Esto lo comprueba la base de datos,
  no la página.
- **Convocatoria** (opcional): cuando el Sevilla publica la lista de convocados,
  el admin la carga y a partir de ese momento **solo se puede alinear a los
  convocados**; los demás salen tachados y no se dejan elegir. Mientras no haya
  convocatoria, vale toda la plantilla. Lo enviado antes de conocerse la
  convocatoria **sigue contando**. Ver más abajo.
- **Cierre**: automático **1 hora antes del inicio** del partido, o **antes si se
  conoce el once** — el club a veces lo confirma minutos antes de esa hora, y en
  cuanto se sabe (aunque sea solo la propuesta del robot, sin confirmar todavía)
  se corta el envío: no tendría sentido dejar cambiar el once ya sabiendo quién
  sale de inicio. El admin puede prorrogar el cierre por hora unos minutos si
  hace falta, pero eso no reabre el envío si el once ya está confirmado. Hasta el
  cierre nadie ve las alineaciones de los demás (solo quién ha enviado ya); esa
  revelación sigue yendo por la hora prevista, no por si el once se conoce antes.
- **Clasificación del día**: al cerrarse se revelan todos los onces. En cuanto
  se conoce el once inicial real (lo lee y lo publica solo el robot; ver más
  abajo), aparecen aciertos y puntos, cuántos
  pusieron a cada jugador y a quién falló cada uno. Debajo de cada
  alineación se ve **a qué hora la envió cada uno** y, si la retocó, cuándo fue
  el último cambio — para las discusiones de después. Esas horas salen al mismo
  tiempo que las alineaciones: antes del cierre nadie las ve.
- **Clasificación general**: acumulado de las 38 jornadas. Los empates se
  muestran como tales (dos primeros, ningún segundo).
- Quien no envía alineación figura como **no participó**, con 0 puntos.
- **Avisos por correo** (opcionales, los activa cada uno): uno en cuanto se
  conoce la convocatoria, con la lista de convocados; otro tres horas antes
  del partido si sigues sin enviar tu once; y otro con los resultados de la
  jornada (el once, tus puntos, las clasificaciones y la imagen del resumen).
  Ver más abajo.
- **Quién juega**: los participantes de siempre y quien pida entrar desde la
  propia web, siempre que el administrador lo apruebe. Ver más abajo.

## El horario oficial se pone solo

LaLiga fija el día y la hora exactos de cada partido pocas semanas antes, y
además los mueve: un partido de sábado puede acabar jugándose el domingo. Eso se
corregía a mano, jornada a jornada.

El club publica su calendario entero en
<https://sevillafc.es/calendario/sevilla>, así que un proceso de GitHub
(`.github/workflows/horario.yml`) lo repasa **los lunes y los jueves** y trae lo
que falte: pone la hora oficial de las jornadas que aún la tenían orientativa y
corrige las que hayan cambiado de día o de hora. El cierre se mueve con el
partido, conservando el margen que tuviera (una hora, salvo que tú lo cambiaras).

Dos veces por semana basta y sobra: los horarios se publican de golpe, con
semanas de antelación. Si algún día quieres que mire más a menudo, es cambiar el
`cron` de ese fichero.

Las reglas son las de siempre:

- **No toca una hora que hayas confirmado tú.** Si el club dice otra cosa, la
  deja apuntada y te sale **en rojo en Admin**, con lo que dice cada uno. La
  miras, pulsas **Editar** en esa fila y guardas: el aviso se quita solo.
  (En cuanto guardas una jornada desde Admin, esa hora pasa a ser tuya y el robot
  ya no la mueve.)
- **No toca nada con el plazo cerrado**, que ahí mover la hora movería el cierre
  de algo que ya pasó.
- **Si el rival o el campo no cuadran con lo que hay aquí, esa jornada se deja en
  paz** y se anota en el registro del proceso.
- Si LaLiga aún no ha dicho la hora, el club publica solo el día. Entonces se
  mueve el día si hace falta y la hora sigue marcada como orientativa.

En la tabla de Admin, debajo de cada partido, pone «la trajo el club» cuando la
hora la ha puesto él, y arriba se ve cuándo fue la última vez que miró.

## La convocatoria se carga sola

El Sevilla FC publica la convocatoria en su propia web, y dentro va **en texto**:
«La lista completa la forman: Odysseas, Fran González…». Un proceso de GitHub
(`.github/workflows/convocatoria.yml`) mira **cada media hora, desde las 10:00 de
la víspera del partido**, si sigue sin convocatoria y con el plazo abierto; cuando
el club la publica, la encuentra, cruza los nombres con la plantilla y la carga.
No tienes que hacer nada.

Esa hora no es casual: el club la publica **tras la rueda de prensa del
entrenador**, que es la mañana anterior al partido. Antes de eso no hay nada que
buscar.

Un par de reglas para que no te sorprenda:

- **Nunca pisa lo que hayas hecho tú.** Si ya la habías cargado a mano, el robot
  no la toca. Y en cuanto tú guardas la convocatoria desde Admin, pasa a constar
  como puesta a mano.
- **No carga nada con el plazo cerrado**, que a esas alturas ya no serviría.
- **Si algo no cuadra, se calla.** Si de los 24 nombres de la noticia casan menos
  de 14 con la plantilla, no guarda nada y lo anota en su registro: es señal de
  que la plantilla está sin actualizar o de que la web del club ha cambiado.
- En Admin verás si la cargó él, con un enlace a la noticia, y puedes corregir
  lo que quieras: manda siempre lo último que guardes tú.

Los nombres no coinciden exactamente con los de la plantilla («Juan Iglesias» por
«Iglesias», «Andrés Castrín» por «A. Castrín»), y eso ya lo resuelve solo. Los
canteranos que no estén dados de alta se quedan fuera y se anotan en el registro
del proceso; si quieres que puedan alinearse, añádelos desde Admin.

## El once inicial se publica solo

El mismo proceso busca también el once. Cuando se confirma la alineación, el club
lo escribe en la noticia **en directo** del partido:

> **20:10 | ¡CONFIRMADO EL ONCE DEL SEVILLA FC!**
> Luis García Plaza sale con Odysseas; Iglesias, Sangante, Kike Salas, Suazo;
> Agoumé, Nico Guillén, Guridi; Miguel Sierra, Oso e Isaac.

Lo busca **cada dos minutos, desde hora y media antes del partido**, y deja de
mirar en cuanto lo encuentra. Si a **45 minutos del inicio** sigue sin aparecer,
**Admin** te lo avisa en rojo para que lo vayas marcando a mano; ahí
verás también a qué hora miró el robot por última vez y con qué se encontró.

De ahí saca los once nombres y **los publica como once oficial**: en ese momento
se reparten los puntos de la jornada y, en cuanto se cierra el plazo, sale el
correo de resultados (ver «Los avisos por correo»). Durante las cinco primeras
jornadas el robot solo lo dejaba propuesto y lo confirmabas tú; como no falló
ni una vez, desde septiembre de 2026 va solo.

Queda **una salvaguarda**: si en el once leído hay alguien que **no estaba en la
convocatoria** (que también la lee un robot, y puede haberla leído mal), no lo
publica. Lo deja como propuesta y en **Admin → Once inicial** aparece un recuadro
rojo con la alineación leída y el motivo. Si ese jugador jugó de verdad, corrige
primero la convocatoria, dale a *Usar esta propuesta* y a *Guardar once
oficial*. Hasta que no lo guardes tú no se puntúa nada.

Si algo no cuadra —que lean diez nombres, o uno que no está en la plantilla— no
publica nada y lo anota en su registro. Tú lo marcas a mano como siempre. Y si
alguna vez el robot se equivoca, se corrige desde Admin: los puntos se recalculan
solos al guardar el once bueno (el correo de resultados, eso sí, ya habrá salido
con el once equivocado; no se manda otro).

Son **dos procesos separados** — *Cargar la convocatoria* y *Cargar el once
inicial*—, cada uno con su botón *Run workflow* en la pestaña **Actions**. Van
aparte a propósito: son cosas distintas y en momentos distintos, y así ninguna
arrastra a la otra si falla.

### Un despertador externo (porque GitHub no arranca el robot a su hora)

El reloj de GitHub Actions no cumple lo que se le pide: en las jornadas 6, 10 y
11 estuvo horas sin arrancar el robot del once, con el partido encima. Por eso un
servicio gratuito, **cron-job.org**, llama a GitHub cada 10 minutos y le dice
«lanza el robot». Si el robot ya está esperando, esa llamada queda en cola y no
estorba. Se monta una sola vez:

1. **Un token de GitHub** que solo sirva para esto. En GitHub: foto de perfil →
   *Settings* → *Developer settings* → *Personal access tokens* → *Fine-grained
   tokens* → *Generate new token*. Nombre `despertador-once`; caducidad, la
   máxima (1 año); *Repository access* → *Only select repositories* →
   `familia-rojiblanca`; en *Permissions* → *Repository permissions* →
   **Actions: Read and write** (nada más). Copia el token que empieza por
   `github_pat_` (solo se enseña una vez).
2. **Una cuenta en <https://cron-job.org>** (gratis) → *Create cronjob*:
   - *Title*: `Once Sevilla`
   - *URL*: `https://api.github.com/repos/jmn88/familia-rojiblanca/actions/workflows/once.yml/dispatches`
   - *Execution schedule*: *Every 10 minutes*. En *Custom* se puede limitar a
     las horas de partido (de 10:00 a 22:00 hora de Madrid) para no llamar de
     madrugada.
   - Pestaña *Advanced*: *Request method* → **POST**; *Request body* →
     `{"ref":"main"}`; y en *Headers* estas tres:
     - `Authorization` = `Bearer github_pat_...` (tu token)
     - `Accept` = `application/vnd.github+json`
     - `User-Agent` = `cron-job-org`
   - Guardar y pulsar *Test run*: tiene que contestar **204**.
3. Comprobarlo: en **Actions → Cargar el once inicial** debe aparecer una
   ejecución nueva con la etiqueta *workflow_dispatch* cada 10 minutos, y las
   que no tengan partido a la vista duran unos segundos.

Si el token caduca o se revoca, cron-job.org empieza a recibir 401 y avisa por
correo; se crea otro y se cambia en la cabecera. El `cron` de `once.yml` se queda
como segundo despertador.

> ¿Y por qué no se leen los tuits de @SevillaFC? Porque desde febrero de 2026 X
> cobra por leer publicaciones y habría que darle una tarjeta. La web del club da
> lo mismo, gratis y en texto limpio.

## Alguien quiere entrar en la porra

En la pantalla de **Mi once**, debajo del botón de entrar, hay un
**«Pedir entrar»**. Quien no esté en la lista rellena su nombre, el
PIN que quiera usar y, si le apetece que le avisemos, su correo. Y ya está: a ti
te llega un correo y lo apruebas cuando puedas.

Hasta que tú lo apruebes, esa persona **no existe** para la web: no sale entre
los nombres de la pantalla de entrar, ni en la clasificación, ni recibe ningún aviso, ni cuenta
como que «no participó» en ninguna jornada.

Para resolverlo: **Admin → Solicitudes para entrar**. Salen el nombre, cuándo lo
pidió y si quiere avisos, con dos botones:

- **Aprobar**: pasa a ser participante y entra con el nombre y el PIN que eligió
  él. Tú no llegas a ver ese PIN en ningún momento: viaja cifrado de la solicitud
  a la ficha, igual que el correo. Avísale de que ya puede entrar.
- **Rechazar**: se le borran el PIN y el correo que puso. Se queda apuntado el
  nombre y la fecha, y esa persona puede volver a pedirlo si quiere.

En esa misma tarjeta eliges **a quién se le avisa por correo** cuando llegue una
solicitud. Viene puesto Jesús, y se usa el correo que esa persona tenga en sus
avisos, así que no hay que escribirlo otra vez. Si esa persona no tiene correo
puesto, el aviso no sale y queda dicho en el registro del proceso.

El correo lo manda el mismo proceso que los demás avisos, así que llega **como
mucho un cuarto de hora después**. Si entran varias solicitudes seguidas, va una
sola carta con todas.

> La puerta está abierta a cualquiera que entre en la web, así que tiene freno:
> como mucho 5 solicitudes por hora y 20 esperando. Si alguien se pone pesado, no
> puede llenarte el panel.

## Los avisos por correo

La web escribe a quien quiera, y solo por tres motivos:

- **«Ya hay convocatoria»**, en cuanto se sabe a quién ha convocado el Sevilla
  (la cargue el robot o la cargues tú a mano). Lleva la lista de convocados, el
  rival y la hora del partido. Va a todo el que tenga avisos: al que no ha
  enviado su once le sirve de aviso de que ya puede, y al que sí, para enterarse
  de si le han dejado fuera a alguno de los suyos — en ese caso el correo se lo
  dice con nombre y apellidos.
- **«Te falta la alineación»**, tres horas antes del partido, solo a quien sigue
  sin enviar nada.
- **«Resultados»**, en cuanto se conoce el once inicial y se cierra el plazo.
  Lleva el once del Sevilla, tu alineación con los aciertos marcados, tus puntos
  y tu puesto, la clasificación de la jornada y la general, y **la imagen del
  resumen a la vista** —la misma que se comparte por WhatsApp desde la web, en
  JPEG ligero (~100 KB)—. Para que se vea dentro del correo, la imagen se
  guarda en la rama `resumenes` del repositorio (una carpeta pública con un
  JPEG por jornada; `main` no se toca) y el correo la enlaza desde ahí. Como el
  once suele saberse antes de la hora de cierre y el correo enseña las
  alineaciones de todos, espera a que se cierre el plazo, igual que la web.

Uno de cada clase por persona y jornada, y nada más. Si a alguien le tocaran la
convocatoria y la alineación a la vez (porque la convocatoria llega ya con el
partido encima), sale primero el de la convocatoria y el otro espera al
siguiente cuarto de hora: dos correos de golpe son uno de más.

El de resultados va en su propio proceso (`.github/workflows/resultados.yml`),
que se lanza solo al terminar el del once y, por si el once lo marcas tú a mano,
también cada cuarto de hora. **Para probarlo sin esperar al partido**: Actions →
*Resultados por correo* → *Run workflow*, y en la casilla el número de una
jornada ya jugada. Así el correo va **solo a ti** (al administrador) y no queda
apuntado como enviado.

Es **voluntario y lo decide cada uno**. La primera vez que entras con tu nombre
te sale la pregunta, con un *Ahora no* que la quita para siempre. Después se
cambia tocando tu nombre, arriba a la derecha: ahí hay un interruptor para encender o apagar los avisos y la
opción de cambiar o borrar el correo.

**El correo se guarda cifrado y no vuelve a salir de la base de datos.** No
aparece en la web, no lo puede leer nadie del grupo y **tú tampoco**: en la tabla
de participantes de Admin verás quién tiene avisos, pero solo como
`j***@gmail.com`. Lo único que lo descifra es el proceso que manda el correo.

Un proceso de GitHub (`.github/workflows/avisos.yml`) mira cada cuarto de hora.
Como en los otros robots, quien decide si toca es la base de datos: fuera de la
ventana se va de vacío en segundos. Y no manda la convocatoria ni el
recordatorio si el once ya se conoce, porque a esas alturas el plazo está
cerrado de hecho y el correo solo fastidiaría.

### Darlo de alta (una vez)

Los correos salen por **Brevo**, que deja mandar 300 al día gratis. Aquí como
mucho salen tres por persona y jornada.

1. Crea la cuenta en <https://www.brevo.com> y verifica tu dirección de correo
   como **remitente** (te llega un correo de confirmación). Es la dirección desde
   la que los demás recibirán el aviso.
2. En Brevo: **SMTP & API → API Keys → Generate a new API key**. Cópiala en ese
   momento, que no se vuelve a enseñar.
3. En **GitHub**, en el repositorio: **Settings → Secrets and variables →
   Actions → New repository secret**, y crea dos:
   - `BREVO_API_KEY` — la clave del paso 2.
   - `BREVO_REMITENTE` — la dirección verificada del paso 1.

Mientras no haya nadie a quien avisar, el proceso ni los mira: puedes dejarlo
para cuando alguien active los avisos. Si llega el momento y faltan, el proceso
se pone en rojo en Actions y te lo dice.

> Si un correo no sale (Brevo caído, clave mal), no se apunta como enviado y se
> reintenta en el siguiente pase, un cuarto de hora después. El fallo se ve en
> rojo en la pestaña Actions, con el nombre de a quién no se le pudo avisar —
> nunca con su dirección: los registros de Actions de un repositorio público los
> puede leer cualquiera.

## La convocatoria a mano, paso a paso

Sigue estando, y es lo que se usa si el club cambia su web o si prefieres
cargarla tú:

El Sevilla publica la convocatoria de cada partido como una imagen con el dorsal
y el apellido de cada jugador. La web la lee sola:

1. **Admin → Convocatoria.** Elige la jornada (viene puesta la del próximo
   partido), abre «Leerla de una foto» y sube la foto, tal cual te llegue por WhatsApp.
2. Pulsa **Leer la foto**. La primera vez tarda algo más (medio minuto,
   según el móvil) porque se descarga el lector de texto; después va rápido.
   La foto **no se sube a ningún sitio**: se lee en tu propio móvil.
3. Te deja marcados los jugadores que ha reconocido, y aparte las líneas que no
   ha sabido casar con nadie. Suelen ser **canteranos que no están en la
   plantilla**: cada uno trae un botón *Añadir a la plantilla* que los da de
   alta y los deja convocados. Si lo que hay es una errata de lectura, a veces
   propone el jugador parecido («¿Es Oso?») para arreglarlo de un toque.
4. **Repasa la lista** contra la foto: un toque quita o pone a cualquiera. Para
   que nada se quede escondido, debajo tienes también **quién se queda sin
   convocar** — si ves ahí a alguien que sí estaba en la foto, márcalo y listo.
5. **Guardar convocatoria.**

A partir de ahí, en «Mi once» los no convocados salen tachados y no se
pueden elegir. Quien ya hubiera enviado un once con alguno de ellos ve un aviso
con los nombres, y ese jugador le sale tachado sobre el campo.

**Su alineación sigue contando tal cual está**, con la puntuación que saque: lo
único que pasa es que ese jugador no puede acertar, porque no va a salir en el
once inicial. Le interesa cambiarlo, pero no pierde la alineación ni figura como
que no participó. Eso sí: para guardar cualquier cambio tendrá que sustituirlo
primero, porque a partir de la convocatoria ya no se admite alinear a nadie de
fuera.

Si te equivocas, **Quitar convocatoria** deja las cosas como estaban y vuelve a
valer toda la plantilla. Y si al final jugó alguien que no figuraba en la lista,
el once oficial no te dejará marcarlo hasta que corrijas la convocatoria: es
deliberado, porque si no habría gente penalizada por un fallo de lectura.

> La comprobación de verdad está en la base de datos, no en la página: aunque
> alguien trastee la web, el servidor rechaza cualquier once con un jugador sin
> convocar.

## Estructura

```
index.html            la web entera
demo.html             la misma web con datos de ejemplo y sin base de datos,
                      para probar sin tocar nada real
app/config.js         URL y clave de Supabase
app/api.js            llamadas a la base de datos
app/demo.js           base de datos de mentira, solo para demo.html
app/convocatoria.js   lee la foto de la convocatoria y la cruza con la plantilla
app/campo.js          decide dónde va cada jugador en el campo
app/resumen.js        dibuja el resumen de la jornada como imagen
app/app.js            lógica de la interfaz
robot/comun.py        lo que comparten los robots (pedir páginas, casar nombres)
robot/convocatoria.py busca la convocatoria en la web del club (lo usa GitHub)
robot/once.py         busca el once inicial en la web del club (lo publica SQL)
robot/horario.py      lee el calendario del club y trae la hora oficial
robot/avisos.py       manda los recordatorios de alineación por correo
robot/resultados.py   manda el correo de resultados, con la imagen adjunta
robot/resumen_imagen.py  dibuja la imagen del resumen con app/resumen.js y un
                      Chrome sin ventana (PNG o JPEG)
robot/solicitudes.py  avisa al administrador de quien ha pedido entrar
robot/orden_sql.py    arma la orden de SQL que guarda lo que han encontrado
robot/resumen_horario.py  el resumen del calendario que sale en Actions
pruebas/probar_robots.py  el examen de los robots: pasa solo en cada PR que los toque
pruebas/robots/       las noticias reales del club con las que se examinan
css/estilos.css
sql/01_esquema.sql    tablas
sql/02_api.sql        funciones (seguridad, cierre, puntuación)
sql/03_datos.sql      participantes, plantilla y jornada 1
sql/04_calendario.sql las 37 jornadas restantes, con la hora aún sin confirmar
sql/05_robot.sql      lo que usa el robot de la convocatoria
sql/06_avisos.sql     los avisos por correo (el correo, cifrado)
sql/07_horario.sql    el robot que trae el horario oficial de los partidos
sql/08_solicitudes.sql  pedir entrar en la porra, y aprobarlo o rechazarlo
sql/09_resultados.sql el correo de resultados: a quién y con qué
sql/99_autoprueba.sql prueba de que todo funciona; no deja rastro
data/seed.json        los mismos datos en JSON, para referencia
```

## Si se te olvida una contraseña

- **El PIN de un participante**: se reinicia desde el panel **Admin**, en la
  tabla de participantes. La próxima vez que entre, elegirá uno nuevo.
- **La contraseña de administrador**: no se puede consultar (se guarda con hash
  bcrypt). Se reinicia ejecutando esto en el SQL Editor de Supabase y entrando
  **acto seguido** en Admin para fijar la nueva:

  ```sql
  delete from config where clave = 'admin_pass_hash';
  delete from sesiones where es_admin;
  ```

  Mientras no haya contraseña puesta, el puesto de administrador lo puede
  reclamar cualquiera que entre en la web, así que no dejes el reinicio a medias.

## Seguridad, en corto

- Las tablas están cerradas: con la clave pública no se puede leer ni escribir
  nada directamente (comprobado).
- El PIN se guarda con *hash* bcrypt; ni viaja de vuelta ni se puede consultar.
- Ocho intentos fallidos por cuarto de hora desde cada conexión, y luego a esperar.
  Los fallos de otro no te dejan a ti sin entrar.
  Un PIN de 4 dígitos con ese límite aguanta de sobra para un grupo de amigos,
  pero no es una cuenta bancaria: no uses un PIN que uses para otra cosa.
- El plazo de cierre lo comprueba la base de datos con su propio reloj, así que
  no vale con cambiar la hora del móvil ni trastear la página. Lo mismo con la
  convocatoria: la lista de convocados se valida en el servidor.
- Las alineaciones ajenas **no salen** de la base de datos hasta el cierre.
- Pedir entrar es lo único que se puede hacer sin haber iniciado sesión, así que
  lleva freno: 5 solicitudes por hora y 20 esperando como mucho. Y una solicitud
  no es un participante: hasta que la apruebas no existe para nada. El PIN que
  eligió va con el mismo *hash* que los demás desde el primer momento, así que
  nadie —tú tampoco— llega a verlo.
- El correo de cada uno se guarda **cifrado** y ninguna función de la web lo
  devuelve: ni al interesado, ni al administrador, que solo ve `j***@gmail.com`.
  Solo lo descifra el proceso que manda el aviso, con la cadena de conexión
  completa. Protege de lo que puede pasar de verdad (que se escape por la web o
  por una copia de la tabla), no de quien tenga las llaves de la base de datos
  entera. La llave vive en la fila `email_clave` de la tabla `config`: **si se
  borra, los correos guardados ya no se pueden descifrar** y hay que volver a
  pedirlos.

## Datos de partida

- Participantes: Andrii, Chiquitín, Javi, Jesús, Tio P, Tito.
- Plantilla: lista oficial de dorsales 2026/27, **pendiente del cierre del
  mercado en septiembre**. Se ajusta desde Admin.
- Jornada 1: **Sevilla – Rayo Vallecano, sábado 15 de agosto 2026, 21:30**
  (cierre a las 20:30). Es la única con hora oficial.
- Jornadas 2 a 38: rival, campo y día del sorteo oficial de LaLiga 26/27; la
  hora, tentativa hasta que LaLiga la publique.
- Las posiciones de los jugadores solo se usan para dibujar el campo; la
  puntuación no depende de ellas. En Admin → Plantilla, cada jugador tiene su
  línea (defensa, medio…), su posición preferida y una secundaria, que se usa
  cuando en la preferida ya hay alguien.
