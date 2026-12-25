# Historia del proyecto

Lo que ya está cerrado: qué se comprobó, cuándo, y el relato entero de los fallos
que en `CLAUDE.md` están resumidos en una regla. **No hace falta leerlo al empezar
una conversación**; se consulta al investigar algo viejo o al tocar los robots, que
aquí están las frases reales con las que el club ha ido publicando.

Son textos tal como se escribieron en su día. Si algo contradice a `CLAUDE.md`,
manda `CLAUDE.md`.

Lo nuevo se añade arriba, con su fecha.

## 24 de diciembre de 2026: permisos y freno por conexión

PR #34, fusionado ese mismo día. Comprobado después en la base de datos real:

- Con la clave pública, `f_clave_email`, `f_conexion`, `f_freno`, `f_jornada_proxima`,
  `robot_avisos_pendientes` y `robot_solicitudes_pendientes` contestan «permission
  denied». La web responde igual que antes.
- Nueve contraseñas de administrador malas seguidas desde la nube, y Jesús entró en Admin
  un minuto después desde la suya. Con el freno anterior se habría quedado fuera. La
  novena mala tampoco se bloqueó, porque la nube cambia de dirección en cada petición: es
  decir, `cf-connecting-ip` sí llega a la base de datos.
- Al día siguiente, nueve malas por una sola conexión abierta (un `curl` con la dirección
  repetida nueve veces, para que no cambie de salida): ocho «incorrecta» y la novena,
  bloqueada.

## 22 de diciembre de 2026: segunda vuelta al diseño

PR #33, fusionado ese mismo día. En la web publicada se vieron bien las tres pestañas a
tamaño de móvil (imitado, sin entrar con ningún nombre). Antes de fusionar se probó en el navegador del ordenador, imitando móviles
(390 × 760 y 360 × 640) y en tamaños de escritorio, en claro y en oscuro:

- Con la demo: entrar (primera vez, PIN malo y PIN bueno), pregunta de los correos,
  elegir, completar, enviar, deshacer, salir, no convocados, hora sin confirmar, cierre
  por reloj, poner el once desde Admin y generar la imagen.
- Con los datos reales, solo mirando y sin guardar nada: las tres pestañas. La imagen
  se generó para las 17 jornadas y también como la hace el robot (JPEG, 101 KB).
- Sin probar: un móvil de verdad, guardar contra la base de datos real, la hoja de
  compartir del teléfono y el correo con la imagen nueva.

## 22 de diciembre de 2026: el examen de los robots

Se recuperaron de la web del club las 17 convocatorias y los 17 directos de LaLiga
jugados hasta entonces: ninguno está reconstruido. Las direcciones antiguas ya no
salen en la portada, pero sí en `sitemap/sitemap1.xml.gz`. De cada noticia se guardó
solo el párrafo de la lista, o el del once con los de al lado.

El robot de entonces acertaba las 17 y los 17. Para ver que el examen sirve se pasó
con las versiones viejas de los robots, y cada una suspendió justo en su jornada: sin
el arreglo de la 11 falla la 11; sin el de la 9, las convocatorias 9 y 10; sin el de
la 6, el once de la 6; sin el del punto de «A. Castrín», la 3.
En GitHub salió en verde a la primera (25 segundos), y una rama de usar y tirar sin el
arreglo de la 11, ya borrada, salió en rojo con el motivo escrito.

**Lo que no funcionaba era la dirección.** Ese mismo día el club empezó a mandar de
`www.sevillafc.es` a `sevillafc.es`, y los robots morían con «redirect error that
would lead to an infinite loop». El horario del lunes 21 aún había salido en verde.
Medido: después de una visita con «www», la misma dirección sin «www» contesta el
bucle durante cerca de un minuto, y con un parámetro distinto contesta bien. Arreglado
en `comun.pedir()` y comprobado contra la web de verdad con los tres robots.
Fusionado ese mismo día (PR #32). Lanzado después el del horario desde GitHub: leyó
`sevillafc.es`, las 21 jornadas que quedaban ya estaban bien y no cambió nada.

De paso se vio que en la jornada 4 la lista venía fuera de los párrafos y solo se
cargó porque la frase que la presenta ya era conocida.

## 22 de diciembre de 2026: las pruebas del SQL

El proceso «Probar el SQL» pasó en verde a la primera (24 segundos) con el SQL que
había en `main`. Para ver que detecta fallos se subieron tres ramas de usar y tirar,
ya borradas, y las tres salieron en rojo con su motivo: 9 aciertos dando 20 puntos,
una tabla nueva sin RLS, y una función a la que se le cambia el tipo de lo que
devuelve, que desde cero funciona y solo falla encima de lo que ya hay.

Fusionado ese mismo día (PR #31), con la prueba en verde dentro del propio PR. Hizo
falta que saltara también con `pull_request`: solo con `push`, un último commit que
no toque el SQL deja el PR sin tic.

## La convocatoria: las frases de las jornadas 1 a 3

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

## La noticia de la convocatoria: jornada 9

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

## El once: jornadas 1 y 2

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

## El once: jornada 6

- **Tampoco el once lo escribe el club dos veces igual: no dependas de la
  frase.** En la jornada 6 (16 de septiembre de 2026) fue «El Sevilla FC sale
  en Riazor con Odysseas, …»: ni «once», ni «confirmado», ni «sale con». El
  robot estuvo hora y media despierto sin verlo, con el partido ya empezado.
  Ahora `once_de()` prueba todas las entradas del directo (cortando por cada
  «con» que lleven) y se queda con la que tiene exactamente once nombres **de
  la plantilla**: la del rival, que va en la entrada de al lado con el mismo
  formato, la descarta el emparejado. Las frases conocidas se quedan solo como
  atajo. Comprobado contra los directos de las jornadas 3 a 6.

## El once: jornada 11

- **Tercera forma de escribir el once (jornada 11, 1 de noviembre de 2026):**
  «12:52: El Getafe, por su parte, alineará a …» y, en párrafo aparte, «Así
  saldrán los blanquirrojos: Odysseas, Juan Iglesias, …, Stassin e Isaac.»: sin
  «con», sin «|» y pegado al once del rival, así que salían 22 nombres juntos y
  se descartaba (el robot decía «todavía no está publicado» con el once ya
  puesto; se marcó a mano). `tras_con()` ahora prueba también lo que va detrás
  de cada «: » (PR #27, fusionado el 1 de noviembre).

## Convocatorias incompletas: jornadas 13 y 16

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

## El cron que no arrancó y el despertador externo: jornadas 10 y 11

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

## Un proceso lanzado mientras se aplicaba el SQL

- **Al fusionar un PR con SQL, «Aplicar SQL a Supabase» tarda medio minuto.**
  Lanzar a mano otro proceso en ese medio minuto lo pilla a medias: pasó el 13
  de septiembre de 2026, la prueba del correo de resultados se lanzó tres
  segundos antes de que terminara de aplicarse el 09 y falló con «function
  robot_resultados_pendientes(integer) does not exist». No era un fallo del
  código: se espera a que el de aplicar SQL esté en verde y se vuelve a lanzar.

## Estado actual, tal como estaba el 22 de diciembre de 2026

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

## Pendiente, tal como estaba el 22 de diciembre de 2026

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
