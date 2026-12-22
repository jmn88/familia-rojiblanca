/* Familia Rojiblanca 26/27 — interfaz.
   El servidor es quien manda: aquí solo se pinta. El PIN y la hora de cierre se
   comprueban en la base de datos, así que tocar esta página no sirve de nada. */

// La demo guarda sus sesiones aparte: comparte dirección con la web de verdad, y
// una sesión de mentira la dejaba sin poder conectar.
const CLAVE_SESION = API.demo ? "fr_demo_token" : "fr_token";
const CLAVE_ADMIN  = API.demo ? "fr_demo_admin" : "fr_admin";
if (!API.demo) for (const k of [CLAVE_SESION, CLAVE_ADMIN]) {
  if (/^demo-/.test(localStorage.getItem(k) || "")) localStorage.removeItem(k);
}

const S = {
  token:      localStorage.getItem(CLAVE_SESION) || null,
  adminToken: localStorage.getItem(CLAVE_ADMIN) || null,
  estado:     null,   // api_estado con la sesión del participante
  estadoAdm:  null,   // api_estado con la sesión de admin (incluye jugadores dados de baja)
  skew:       0,      // diferencia entre el reloj del servidor y el del móvil
  sesion:     null,
  picks:      [],     // mi once en edición
  guardado:   [],     // mi once tal y como está en la base de datos
  jornadaMia: null,
  jornadaVer: null,
  adminOnce:  [],
  adminConv:  [],     // convocatoria en edición (admin)
  adminJornada: null, // jornada del once oficial (se marca después del partido)
  convJornada:  null, // jornada de la convocatoria (se carga antes)
  onceCargado: null,
  convCargada: null,
  convFuente: null,   // de dónde salió la convocatoria guardada (null = a mano)
  convDesde:  null,
  oncePropuesto: null,  // el once que el robot leyó pero no publicó (alguien sin convocar)
  onceFuente:    null,
  onceIntento:   null,  // cuándo miró el robot por última vez, y qué encontró
  onceMotivo:    null,
  adminEditando: null,
  lecturaFoto: null,  // lo que ha salido de leer la foto de la convocatoria
  jornadaDatos: null, // lo último que devolvió api_jornada en la pestaña Jornada
  generalPromesa: null, // la general, pedida por adelantado para el resumen
  general:    null,   // lo último que devolvió api_general en la pestaña General
  foco:       null,   // de quién es la línea destacada en la gráfica
  ultimo:     null,   // { numero, picks }: el último once que enviaste, para repetirlo
  nueva:      null,   // la camiseta recién puesta, para que caiga al campo una sola vez
  entrando:   null,   // el nombre tocado en la pantalla de entrar
  avisosVisto: false, // ya se ha preguntado por los avisos en esta visita
  abiertas:   new Set() // apartados de Admin desplegados, que cada repintado los cerraría
};

const POSICIONES = [["POR", "Porteros"], ["DEF", "Defensas"], ["MED", "Medios"], ["DEL", "Delanteros"]];

/* ------------------------------------------------------------- utilidades --- */

const $  = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => Array.from(raiz.querySelectorAll(sel));

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const ahora = () => new Date(Date.now() + S.skew);

function fmt(iso, opciones) {
  return new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", ...opciones }).format(new Date(iso));
}
const fechaLarga = iso => fmt(iso, { weekday: "long", day: "numeric", month: "long" });
const hora       = iso => fmt(iso, { hour: "2-digit", minute: "2-digit" });
// para las horas de envío: «sáb, 15, 20:26»
const cuandoCorto = iso => fmt(iso, { weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

function jugadores(admin = false) {
  return (admin && S.estadoAdm ? S.estadoAdm : S.estado)?.jugadores || [];
}
function jug(id) {
  return jugadores().find(j => j.id === id) || jugadores(true).find(j => j.id === id);
}
function nombreJug(id) {
  const j = jug(id);
  return j ? j.nombre : `#${id}`;
}
const rotulo = j => `${j.en_casa ? "Sevilla" : esc(j.rival)} – ${j.en_casa ? esc(j.rival) : "Sevilla"}`;

// LaLiga fija la hora pocas semanas antes; hasta entonces la que se enseña es
// tentativa. Solo se avisa cuando el servidor lo dice expresamente.
const sinHora = j => j.hora_confirmada === false;
const cuandoHTML = j => `${fechaLarga(j.kickoff)} a las ${hora(j.kickoff)}`
  + (sinHora(j) ? ` <span class="tentativa">hora sin confirmar</span>` : "");

// La cuenta atrás hasta el cierre. La misma función sirve para pintarla y para
// el tic de cada segundo, que solo cambia la cifra.
function cuenta(cierre) {
  const ms = new Date(cierre).getTime() - ahora().getTime();
  if (ms <= 0) return { clase: "cerrada", texto: "Plazo cerrado" };
  const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24,
        m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
  return {
    clase: ms < 36e5 ? "urgente" : "",
    texto: d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min ${String(s).padStart(2, "0")} s`
  };
}
function relojHTML(cierre) {
  const { clase, texto } = cuenta(cierre);
  return `<p class="reloj ${clase}" role="timer" data-cierre="${cierre}"><b>${texto}</b><span>cierra a las ${hora(cierre)}</span></p>`;
}

// <input type="datetime-local"> quiere la hora del reloj del propio móvil
function paraInputFecha(iso) {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function aviso(texto, tipo = "") {
  return texto ? `<div class="aviso ${tipo}">${esc(texto)}</div>` : "";
}

// Un mensaje breve que se va solo, para lo que ya ha salido bien.
let relojNota;
function nota(texto) {
  $("#nota").textContent = texto;
  clearTimeout(relojNota);
  relojNota = setTimeout(() => { $("#nota").textContent = ""; }, 5000);
}

/* Bloquea el boton mientras se habla con el servidor: con conexion lenta se
   puede pulsar dos veces y mandarlo todo dos veces. Si al terminar la pantalla
   se ha repintado, el boton ya no esta en el documento y no hay que devolverlo
   a su sitio. */
async function conBoton(btn, fn) {
  if (!btn || btn.disabled) return;
  const texto = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Un momento…";
  try { return await fn(); }
  finally { if (btn.isConnected) { btn.disabled = false; btn.textContent = texto; } }
}

function puestos(filas, campo = "puntos") {
  // Empates con el mismo puesto: 1, 1, 3…
  let puesto = 0, previo = null, i = 0;
  return filas.map(f => {
    i++;
    if (f[campo] !== previo) { puesto = i; previo = f[campo]; }
    return { ...f, puesto };
  });
}

/* --------------------------------------------------------------- pantalla --- */

// Todas las pantallas son lo mismo: el escenario rojo y la hoja. Ver estilos.css.
const pantalla = (escenario, hoja) =>
  `<div class="esc"><div class="fijo">${escenario}</div></div><div class="hoja">${hoja}</div>`;

const cargandoHTML = () => pantalla("", `<p class="cargando">Cargando…</p>`);

const enumerar = nombres => new Intl.ListFormat("es", { type: "conjunction" }).format(nombres);

// el partido y, a su derecha, la cuenta atrás
function partidoHTML(j, reloj = true) {
  return `<div class="partido"><div>
      <p class="sobre">Jornada ${j.numero}, ${fmt(j.kickoff, { weekday: "short", day: "numeric", month: "short" }).replace(",", "")}, ${hora(j.kickoff)}${
        sinHora(j) ? ` <span class="tentativa">hora sin confirmar</span>` : ""}</p>
      <h1 class="vs">${rotulo(j)}</h1></div>${reloj ? relojHTML(j.cierre)
      : `<p class="reloj cerrada"><b>Plazo cerrado</b></p>`}</div>`;
}

// las cifras de un titular, en albero
const conCifras = texto => esc(texto).replace(/\d+/g, "<b>$&</b>");

const inicial = nombre => `<span class="inicial" aria-hidden="true">${esc(nombre.trim()[0] || "·")}</span>`;
const marcaTu = id => id === S.sesion?.participante_id ? ` <span class="tu">tú</span>` : "";

function baremoHTML() {
  return `<div><h2>Cómo se puntúa</h2><div class="baremo">${
    [["11", 100], ["10", 50], ["9", 25], ["8", 10], ["7", 5], ["6", 1], ["0 a 5", 0]]
      .map(([a, p]) => `<div class="p${p}"><b>${p}</b>${a}</div>`).join("")}</div>
    <p class="cuando sub">Arriba, los puntos; debajo, los aciertos que hacen falta.</p></div>`;
}

/* ------------------------------------------------------------------ campo --- */

// La camiseta. tipo: "" llena; "vacia" solo el contorno (falló, o no puede
// acertar); "hueco" a trazos, para el sitio que queda por llenar.
function camisetaSVG(dorsal, posicion, tipo = "") {
  const portero = posicion === "POR";
  const tinta = tipo ? "#fff" : portero ? "#1f1114" : "#c4102c";
  const forma = "M18 4 6 9 1 22l9 4 4-5v26h26V21l4 5 9-4-5-13-12-5q-9 8-18 0Z";
  return `<svg class="cam" viewBox="0 0 54 50" aria-hidden="true">${tipo
    ? `<path d="${forma}" fill="#8e0a1f" fill-opacity=".35" stroke="#fff" stroke-width="2" stroke-linejoin="round"${tipo === "hueco" ? ` stroke-dasharray="4 4"` : ""}/>`
    : `<ellipse class="sombra" cx="31" cy="48" rx="21" ry="4.5"/><path d="${forma}" fill="${portero ? "#f4b934" : "#fff"}"/>
       <path d="M34 5v42h6V21l4 5 9-4-5-13-12-5Z" fill="#1f1114" opacity=".09"/>
       <path d="M18 4q9 8 18 0M1.8 20l9 4M52.2 20l-9 4" fill="none" stroke="${tinta}" stroke-width="3"/>`}
    <text x="27" y="36" fill="${tinta}">${tipo === "hueco" ? "+" : dorsal ?? "·"}</text></svg>`;
}

const PUESTO = { POR: "Portero", DEF: "Defensa", MED: "Medio", DEL: "Delantero" };

/* El campo, en perspectiva: más estrecho por arriba, y las franjas crecen hacia
   quien mira. Las mismas medidas están en campo() de resumen.js: si cambias unas,
   cambia las otras. */
const medio = y => 37 + 13 * y;       // medio ancho a cada altura (0 arriba, 1 abajo)
const cesped = (() => {
  const franjas = [0, .085, .18, .285, .40, .525, .66, .82, 1];
  const tr = (a, b, k = 1) => `${50 - medio(a) * k} ${a * 100}L${50 + medio(a) * k} ${a * 100}L${50 + medio(b) * k} ${b * 100}L${50 - medio(b) * k} ${b * 100}Z`;
  const raya = `fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2" vector-effect="non-scaling-stroke"`;
  return `<svg class="cesped" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${franjas.slice(1).map((b, i) =>
    `<path d="M${tr(franjas[i], b)}" fill="${i % 2 ? "#c9142f" : "#b30c26"}"/>`).join("")}
    <path d="M${tr(0, 1)}" ${raya}/><path d="M37 0C37 6.5 63 6.5 63 0" ${raya}/><path d="M${tr(.83, 1, .56)}" ${raya}/></svg>`;
})();

// dónde va una ficha: x viene de CAMPO (0 a 1); lo de más cerca, algo más grande
function enCampo(x, fila, filas) {
  const y = filas === 1 ? .5 : .1 + fila / (filas - 1) * .785;
  return `style="left:${(50 + (x - .5) * 1.86 * medio(y)).toFixed(1)}%;top:${(y * 100).toFixed(1)}%;--s:${(.88 + .2 * y).toFixed(2)}"`;
}

/* El once sobre el campo. Dónde va cada uno lo decide CAMPO (campo.js).
   'fuera'   son los que se dibujan en hueco y tachados: los que se han quedado sin
             convocar (siguen en la alineación, pero no pueden acertar) o, con la
             jornada puntuada, los que se fallaron.
   'tocar'   convierte cada camiseta en un botón que la quita.
   'huecos'  enseña dónde faltan jugadores; al tocar uno se va a los de esa línea.
             Es solo una ayuda: no se obliga a ninguna táctica.
   'cuantos' (id -> número) pone en cada camiseta cuántos eligieron a ese jugador. */
function campoHTML(ids, { fuera = [], tocar = false, huecos = false, cuantos = null } = {}) {
  const js = (ids || []).map(jug).filter(Boolean);
  const filas = CAMPO.colocar(js, huecos && js.length < 11);
  return `<div class="campo">${cesped}${filas.flatMap((fila, i) => fila.map(({ j, hueco: p, x }) => {
    const donde = enCampo(x, i, filas.length);
    if (p) return `<button type="button" class="ficha" ${donde} data-linea="${p}" aria-label="Elegir ${PUESTO[p].toLowerCase()}">${camisetaSVG("", p, "hueco")}<span>${PUESTO[p]}</span></button>`;
    const no = fuera.includes(j.id), n = cuantos ? cuantos(j.id) : null;
    const clase = `ficha${no ? " fuera" : ""}${tocar && S.nueva === j.id ? " nueva" : ""}`;
    const dentro = `${camisetaSVG(j.dorsal, j.posicion, no ? "vacia" : "")}<span>${esc(j.nombre)}</span>${
      cuantos ? `<i class="cuantos${n ? "" : " cero"}">${n}</i>` : ""}`;
    return tocar
      ? `<button type="button" class="${clase}" ${donde} data-elegir="${j.id}" aria-label="Quitar a ${esc(j.nombre)}">${dentro}</button>`
      : `<div class="${clase}" ${donde}>${dentro}</div>`;
  })).join("")}</div>`;
}

// Un campo vacío, de adorno: en el ordenador llena el escenario cuando no hay
// ningún once que enseñar. En el móvil no sale.
function campoAdornoHTML() {
  const nadie = ["DC", "EI", "MP", "ED", "MC", "MC", "LI", "DFC", "DFC", "LD"].map(pos1 => ({ pos1 }));
  const filas = CAMPO.colocar([...nadie, { posicion: "POR" }]);
  return `<div class="solo-ancho adorno" aria-hidden="true"><div class="campo">${cesped}${filas.flatMap((fila, i) =>
    fila.map(({ x }) => `<div class="ficha" ${enCampo(x, i, filas.length)}>${camisetaSVG("", "", "vacia")}</div>`)).join("")}</div></div>`;
}

/* -------------------------------------------------------------- banquillo --- */

/* Un jugador del banquillo. Con convocatoria, los que no están en ella salen
   apagados: se siguen viendo (así se sabe quién se ha quedado fuera) pero no se
   pueden elegir. Si alguien ya los tenía puestos de antes, sí puede quitarlos — lo
   contrario sería dejarle atrapado con un once inválido. */
function jugadorHTML(j, seleccion, convocatoria) {
  const puesto = seleccion.includes(j.id), baja = j.activo === false;
  const fuera = baja || (Boolean(convocatoria) && !convocatoria.includes(j.id));
  return `<button type="button" class="jug${fuera ? " fuera" : ""}" data-elegir="${j.id}"
            aria-pressed="${puesto}" ${!puesto && (seleccion.length >= 11 || fuera) ? "disabled" : ""}
            ${baja ? 'title="Ya no está en la plantilla"' : fuera ? 'title="No está en la convocatoria"' : ""}>
            ${camisetaSVG(j.dorsal, j.posicion)}<span>${esc(j.nombre)}</span></button>`;
}

// Al que ha dejado el club no se le ofrece, pero si alguien ya lo tenía puesto sí
// sale: si no, se queda con once elegidos y sin poder quitar al que sobra.
const elegibles = (seleccion, admin) => jugadores(admin).filter(j => j.activo !== false || seleccion.includes(j.id));

// Todos seguidos, para el once oficial de Admin.
function selectorHTML(seleccion, { convocatoria = null } = {}) {
  const lista = elegibles(seleccion, true);
  return `<div class="banquillo">${POSICIONES.flatMap(([cod]) => lista.filter(j => j.posicion === cod))
    .map(j => jugadorHTML(j, seleccion, convocatoria)).join("")}</div>`;
}

/* Por líneas, para tu once: en el móvil es una tira que se desliza, pegada al
   campo; en el ordenador están todos a la vista. Los no convocados, al final. */
function bancosHTML(seleccion, convocatoria) {
  const lista = elegibles(seleccion, false);
  const fuera = j => Number(j.activo === false || Boolean(convocatoria && !convocatoria.includes(j.id)));
  return POSICIONES.map(([cod, titulo]) => `<div class="bloque" data-bloque="${cod}"><h3>${titulo}</h3><div class="banquillo">${
    lista.filter(j => j.posicion === cod).sort((a, b) => fuera(a) - fuera(b))
      .map(j => jugadorHTML(j, seleccion, convocatoria)).join("")}</div></div>`).join("");
}

/* Lo mismo, pero para marcar la convocatoria: sin tope de 11. */
function selectorConvHTML(seleccion) {
  const lista = jugadores(true).filter(j => j.activo !== false);
  return `<div class="banquillo">${lista.map(j =>
    `<button type="button" class="jug" data-convocar="${j.id}" aria-pressed="${seleccion.includes(j.id)}">
       ${camisetaSVG(j.dorsal, j.posicion)}<span>${esc(j.nombre)}</span></button>`).join("")}</div>`;
}

/* ------------------------------------------------------------ carga datos --- */

async function cargarEstado() {
  const e = await API.rpc("api_estado", { p_token: S.token });
  S.estado = e;
  S.skew = new Date(e.ahora).getTime() - Date.now();
  S.sesion = e.sesion && e.sesion.participante_id ? e.sesion : null;
  if (!S.sesion && S.token) { S.token = null; localStorage.removeItem(CLAVE_SESION); }
  // el botón con tu nombre de la cabecera
  const yo = $("#btn-yo");
  yo.hidden = !S.sesion;
  yo.textContent = S.sesion?.nombre || "";
}

// El próximo partido, que es el único en el que se puede alinear. Lo decide el
// servidor (es_proxima); el resto es por si la respuesta viniera sin esa marca.
function jornadaActiva() {
  const js = S.estado?.jornadas || [];
  return js.find(j => j.es_proxima)
      || js.find(j => ahora() < new Date(j.cierre))
      || js[js.length - 1] || null;
}

// En la pestaña Jornada solo se listan las ya cerradas y el próximo partido: las
// jornadas futuras no se ofrecen, para no confundir a nadie sobre a cuál juega.
function jornadasVisibles() {
  const js = S.estado?.jornadas || [];
  const prox = jornadaActiva();
  return js.filter(j => j.cerrada || (prox && j.id === prox.id));
}

/* --------------------------------------------------------- vista: mi once --- */

async function pintarAlineacion() {
  const v = $("#v-alineacion");
  v.classList.remove("encaja");

  if (!API.configurado()) {
    v.innerHTML = pantalla(`<h1 class="vs">Falta configurar la web</h1>`,
      `<p>Abre <code>app/config.js</code> y pega la URL y la clave <code>anon</code> de tu proyecto de Supabase.
      Los pasos están en el <code>README.md</code>.</p>`);
    return;
  }

  const j = jornadaActiva();
  if (!S.sesion) { v.innerHTML = entrarHTML(j); return; }

  if (!j) {
    v.innerHTML = pantalla(`<h1 class="vs">Todavía no hay jornadas</h1>`,
      `<p>El administrador puede añadir la primera desde <a href="#admin">Administración</a>.</p>`);
    return;
  }

  if (S.jornadaMia !== j.id) {
    v.innerHTML = cargandoHTML();
    const d = await API.rpc("api_jornada", { p_jornada: j.id, p_token: S.token });
    const mia = (d.filas || []).find(f => f.participante_id === S.sesion?.participante_id);
    S.guardado = mia?.picks || [];
    S.picks = [...S.guardado];
    S.jornadaMia = j.id;
    S.ultimo = null;
    buscarUltimo(j.id);          // sin esperar: el botón de repetirlo sale cuando llega
  }

  // El plazo se cierra por la hora, pero también en cuanto se conoce el once
  // (aunque sea solo la propuesta del robot, sin confirmar todavía): el club a
  // veces lo publica minutos antes del cierre normal, y no tiene sentido
  // seguir dejando cambiar el once sabiendo ya quién sale de inicio. Lo
  // comprueba la base de datos igual: esto es solo para no ofrecer un botón
  // que el servidor va a rechazar.
  const cerradaPorHora = ahora() >= new Date(j.cierre);
  if (cerradaPorHora || j.publicada || j.tiene_propuesta) {
    v.innerHTML = pantalla(
      // si se ha cerrado antes de tiempo no va el reloj: parecería que aún queda
      partidoHTML(j, cerradaPorHora) + (S.picks.length ? campoHTML(S.picks) : campoAdornoHTML()),
      `<div><h2>${S.guardado.length ? "Plazo cerrado, y tu once está dentro" : "Plazo cerrado: esta vez no enviaste once"}</h2>
        <p class="cuando sub">${cerradaPorHora
          ? `Ya puedes ver el de todos en <a href="#jornada">Jornada</a>.`
          : `Ya se conoce el once del Sevilla. Las alineaciones de todos se ven a las ${hora(j.cierre)}.`}</p></div>
       ${baremoHTML()}`);
    preguntarAvisos();
    return;
  }

  v.classList.add("encaja");
  v.innerHTML = pantalla(`${partidoHTML(j)}<div id="mi-campo"></div>`,
    `<div>
      <div class="solo-ancho"><h2>${S.guardado.length ? "Tu once" : "Elige tu once"}</h2>
        <p class="cuando sub">Toca once jugadores. Podrás cambiarlos hasta las ${hora(j.cierre)}, o hasta que se conozca el once.
          ${j.convocatoria?.length ? "Los tachados no están convocados." : ""}</p></div>
      <div id="avisos-once"></div>
      <div class="lineas" role="group" aria-label="Ir a una línea">${POSICIONES.map(([c, t]) =>
        `<button type="button" data-linea="${c}">${t} <b></b></button>`).join("")}</div>
      <div id="selector">${bancosHTML(S.picks, j.convocatoria?.length ? j.convocatoria : null)}</div>
      <div class="barra"><div id="mensaje-guardar" aria-live="polite"></div>
        <div class="contador"></div><div id="accion-once"></div></div>
    </div>
    <div class="solo-ancho">${baremoHTML()}</div>`);
  $("#selector").addEventListener("scroll", marcarLinea, { passive: true });
  refrescarOnce();
  marcarLinea();
  preguntarAvisos();
}

/* Todo lo que cambia al poner o quitar a alguien. No se repinta la pantalla
   entera a propósito: se perderían el foco y el sitio por donde ibas en la tira. */
function refrescarOnce() {
  const j = jornadaActiva();
  if (!$("#mi-campo") || !j) return;
  const conv = j.convocatoria?.length ? j.convocatoria : null;

  // La convocatoria puede llegar después de que alguien haya enviado su once.
  // A nadie se le borra nada: se le avisa de a quién tiene que cambiar.
  // Y lo mismo con un traspaso: al que se vende se le quita de la plantilla, y
  // puede haber quien ya lo tuviera puesto.
  const vale   = id => jug(id)?.activo !== false && (!conv || conv.includes(id));
  const bajas  = S.picks.filter(id => jug(id)?.activo === false);
  const sobran = S.picks.filter(id => !vale(id)), noConv = sobran.filter(id => !bajas.includes(id));
  const n = S.picks.length, cambiado = onceCambiado();

  $("#mi-campo").innerHTML = campoHTML(S.picks, { fuera: sobran, tocar: true, huecos: true });
  S.nueva = null;
  $$("#selector .jug").forEach(b => {
    const id = Number(b.dataset.elegir), puesto = S.picks.includes(id);
    b.setAttribute("aria-pressed", puesto);
    b.disabled = !puesto && (n >= 11 || !vale(id));
  });
  $$(".lineas button").forEach(b => {
    $("b", b).textContent = S.picks.filter(id => jug(id)?.posicion === b.dataset.linea).length || "";
  });

  const nombres = ids => esc(enumerar(ids.map(nombreJug))), uno = ids => ids.length === 1;
  $("#avisos-once").innerHTML = [
    bajas.length ? `<div class="aviso ojo"><b>${nombres(bajas)}</b> ya no ${uno(bajas) ? "está" : "están"} en la plantilla: toca su camiseta en el campo y elige a otro.</div>` : "",
    noConv.length ? `<div class="aviso ojo"><b>${nombres(noConv)}</b> no ${uno(noConv) ? "está convocado" : "están convocados"}: ${
      uno(noConv) ? "cámbialo" : "cámbialos"} por otro.<span class="solo-ancho">${S.guardado.length
      ? "Lo que enviaste cuenta igual, pero no " : "No "}${uno(noConv) ? "puede" : "pueden"} acertar.</span></div>` : "",
    // en móviles bajitos, o con otro aviso delante, no sale: ya lo dice la etiqueta de arriba
    sinHora(j) ? `<div class="aviso ${sobran.length ? "solo-ancho" : "si-cabe"}">LaLiga aún no ha fijado la hora: es orientativa, y el cierre se moverá con ella.</div>` : "",
    j.prorrogada ? `<div class="aviso">El administrador ha prorrogado el plazo.</div>` : ""
  ].join("");

  $(".contador").innerHTML = `<b>${n}/11</b>${!cambiado && n ? "enviado"
    : S.guardado.length ? `<button type="button" class="enlace" id="btn-deshacer">Deshacer</button>`
    : n ? `<button type="button" class="enlace" id="btn-vaciar">Vaciar</button>` : "elegidos"}`;

  // con huecos se ofrece llenarlos con el último once; completo, enviarlo
  const relleno = n < 11 ? deUltimo() : [];
  $("#accion-once").innerHTML = relleno.length
    ? `<button type="button" class="principal suave" id="btn-repetir">${n ? "Completar" : "Empezar"} con el de la J${S.ultimo.numero}</button>`
    : `<button type="button" class="principal" id="btn-guardar" ${n === 11 && cambiado && !sobran.length ? "" : "disabled"}>${
        n < 11 ? `Te falta${n < 10 ? "n" : ""} ${11 - n}`
        : sobran.length ? "Cambia a los tachados"
        : !cambiado ? "Once enviado"
        : S.guardado.length ? "Guardar los cambios" : "Enviar mi once"}</button>`;
}

const onceCambiado = () => JSON.stringify([...S.picks].sort()) !== JSON.stringify([...S.guardado].sort());

// Los de tu último once que aún caben en este: que sigan en el club, que estén
// convocados y que no hayas puesto ya.
function deUltimo() {
  const conv = jornadaActiva()?.convocatoria;
  return (S.ultimo?.picks || []).filter(id => jug(id) && jug(id).activo !== false
    && (!conv?.length || conv.includes(id)) && !S.picks.includes(id)).slice(0, 11 - S.picks.length);
}

// Tu último once está en la última jornada cerrada en la que jugaste. Si falla o
// no hay ninguno, no pasa nada: simplemente no sale el botón.
async function buscarUltimo(actual) {
  const token = S.token, yo = S.sesion.participante_id;
  const antes = S.estado.jornadas.filter(x => x.cerrada && x.id !== actual).slice(-4).reverse();
  try {
    for (const x of antes) {
      const d = await API.rpc("api_jornada", { p_jornada: x.id, p_token: token });
      const mia = (d.filas || []).find(f => f.participante_id === yo);
      if (S.token !== token || S.jornadaMia !== actual) return;
      if (mia?.picks) { S.ultimo = { numero: x.numero, picks: mia.picks }; refrescarOnce(); return; }
    }
  } catch { /* sin botón */ }
}

// Lleva a los jugadores de una línea: en el móvil desliza la tira.
function irLinea(linea) {
  const caja = $("#selector"), b = $(`[data-bloque="${linea}"]`);
  if (!b) return;
  const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  if (caja.scrollWidth > caja.clientWidth) caja.scrollTo({ left: b.offsetLeft - caja.offsetLeft - 16, behavior });
  else b.scrollIntoView({ block: "start", behavior });
}

// y al deslizarla, marca en qué línea estás
function marcarLinea() {
  const caja = $("#selector"), bs = $$(".bloque", caja);
  const alFinal = caja.scrollLeft + caja.clientWidth >= caja.scrollWidth - 4;
  const b = alFinal ? bs[bs.length - 1]
    : bs.filter(x => x.offsetLeft - caja.offsetLeft <= caja.scrollLeft + 60).pop() || bs[0];
  $$(".lineas button").forEach(t => t.setAttribute("aria-pressed", t.dataset.linea === b.dataset.bloque));
}

/* ---------------------------------------------------------------- lo tuyo --- */

/* La hoja que se abre con el botón de tu nombre: los avisos, Admin y la salida.
   Vive fuera de las pantallas, así que se puede abrir desde cualquiera. */
function abrirCuenta() {
  pintarCuenta();
  if (!$("#cuenta").open) $("#cuenta").showModal();
}

function pintarCuenta() {
  const primera = !S.sesion.avisos_preguntado;
  $("#cuenta").innerHTML = primera ? avisosHTML() : `<h2>${esc(S.sesion.nombre)}</h2>
    ${avisosHTML()}
    <a class="fila linea" href="#admin"><b>Administración</b><span class="cuando">Con su contraseña</span></a>
    <button type="button" class="fila linea" id="btn-salir"><b>Salir de la sesión</b></button>
    <button type="button" class="principal ancho" id="btn-cerrar-cuenta">Listo</button>`;
}

// La primera vez que entras se te pregunta si quieres avisos. Si cierras sin
// contestar, se vuelve a preguntar en otra visita.
function preguntarAvisos() {
  if (S.sesion.avisos_preguntado || S.avisosVisto) return;
  S.avisosVisto = true;
  abrirCuenta();
}

/* Avisos por correo. La primera vez que entras se te pregunta; una vez contestado
   (sea que sí o que no), se queda en la hoja de tu nombre para cambiarlo cuando
   quieras.

   El correo nunca vuelve del servidor: lo único que se sabe aquí es la pista
   («j***@gmail.com»), así que el campo va siempre vacío y con la pista de
   marcador de posición. */
function avisosHTML() {
  const s = S.sesion;
  const pista = s.email_pista || null;
  const primera = !s.avisos_preguntado;

  const campo = `<label for="inp-email">Tu correo</label>
    <input id="inp-email" type="email" inputmode="email" autocomplete="email" spellcheck="false"
           placeholder="${pista ? esc(pista) : "nombre@correo.com"}">
    <p class="cuando sub">Se guarda cifrado. No lo ve nadie del grupo, ni el administrador:
       él solo ve ${esc(pista || "j***@correo.com")}.</p>`;
  const mensaje = `<div id="msg-avisos" class="sub" aria-live="polite"></div>`;

  if (!pista) return `<div>
    ${primera ? "<h2>¿Te avisamos por correo?</h2>" : "<h3>Avisos por correo</h3>"}
    <p class="cuando sub">Tres por jornada como mucho: la convocatoria, si te falta el once tres horas antes, y los resultados.</p>
    ${campo}
    <div class="botones"><button class="principal" id="btn-avisos">Avisadme</button>
      ${primera ? `<button id="btn-avisos-no">Ahora no</button>` : ""}</div>
    ${mensaje}</div>`;

  return `<div>
    <div class="fila"><div><b>Avisos por correo</b>
        <p class="cuando">${s.avisos
          ? `A ${esc(pista)}: la convocatoria, si te falta el once y los resultados.`
          : `Apagados. Tu correo, ${esc(pista)}, sigue guardado.`}</p></div>
      <button type="button" class="interruptor" id="${s.avisos ? "btn-avisos-off" : "btn-avisos-on"}"
              role="switch" aria-checked="${Boolean(s.avisos)}" aria-label="Avisos por correo"><i></i></button></div>
    ${mensaje}
    <details class="desglose"><summary>Cambiar o borrar mi correo</summary>
      ${campo}
      <div class="botones"><button class="principal" id="btn-avisos">Guardar este correo</button>
        <button id="btn-avisos-quitar">Borrar mi correo</button></div></details>
  </div>`;
}

/* Guarda lo que sea y vuelve a pintar. El mensaje se escribe DESPUÉS de
   repintar: al revés se pierde. */
async function guardarAvisos(args, exito) {
  const r = await API.rpc("api_avisos", { p_token: S.token, ...args });
  if (!r.ok) { $("#msg-avisos").innerHTML = aviso(r.error, "error"); return; }
  await cargarEstado();
  pintarCuenta();
  $("#msg-avisos").innerHTML = aviso(exito(r), "ok");
  $("#cuenta .interruptor")?.focus({ preventScroll: true });
}

/* Entrar va en dos pasos: primero tu nombre y luego el PIN, que entra solo al
   poner el cuarto número. La primera vez no: ese PIN queda fijado, y un dedo
   torpe te dejaría con uno que no sabes. */
function entrarHTML(j) {
  const escenario = (j ? partidoHTML(j) : `<h1 class="vs">Familia Rojiblanca</h1>`) + campoAdornoHTML();
  if (S.pidiendo) return pantalla(escenario, solicitarHTML());

  const ps = S.estado?.participantes || [];
  const yo = ps.find(p => p.id === S.entrando);
  if (yo) return pantalla(escenario, `<div>
      <h2>Hola, ${esc(yo.nombre)}</h2>
      <label for="inp-pin">${yo.tiene_pin ? "Tu PIN de 4 dígitos" : "Elige un PIN de 4 dígitos: será el tuyo"}</label>
      <input id="inp-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off"${yo.tiene_pin ? " data-solo" : ""}>
      <div id="mensaje-login" class="sub" aria-live="polite"></div>
      ${yo.tiene_pin ? "" : `<div class="botones"><button class="principal ancho" id="btn-entrar">Entrar con este PIN</button></div>`}
      <p class="sub"><button type="button" class="enlace" data-soy="">No soy ${esc(yo.nombre)}</button></p></div>
    ${baremoHTML()}`);

  return pantalla(escenario, `
    <div><h2>¿Quién eres?</h2>
      ${S.solicitado ? `<div class="sub">${aviso(S.solicitado, "ok")}</div>` : ""}
      <div class="nombres">${ps.map(p =>
        `<button type="button" data-soy="${p.id}">${esc(p.nombre)}${p.tiene_pin ? "" : "<small>primera vez</small>"}</button>`).join("")}</div>
      <p class="sub pie-entrar"><button type="button" class="enlace" id="btn-pedir-entrar">No estoy en la lista</button>
        <a href="#admin">Administración</a></p></div>
    ${baremoHTML()}`);
}

// Pedir entrar. No entra nadie por su cuenta: esto deja una solicitud y es el
// administrador quien la aprueba, así que aquí no se abre ninguna sesión.
function solicitarHTML() {
  return `<div>
    <h2>Pedir entrar en la porra</h2>
    <p class="cuando sub">Le llega un aviso a Jesús. Cuando lo apruebe, entras con tu nombre y el PIN que elijas ahora.</p>
    <label for="sol-nombre">Tu nombre</label>
    <input id="sol-nombre" maxlength="30" autocomplete="off" placeholder="Cómo quieres que te llamemos">
    <label for="sol-pin">Elige un PIN de 4 dígitos</label>
    <input id="sol-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off">
    <p class="cuando sub">Apúntatelo: no se puede consultar, solo reiniciar.</p>
    <label for="sol-email">Tu correo, si quieres avisos</label>
    <input id="sol-email" type="email" inputmode="email" autocomplete="email" spellcheck="false"
           placeholder="nombre@correo.com">
    <p class="cuando sub">Opcional: la convocatoria, si te falta el once y los resultados. Se guarda cifrado y no lo ve nadie, ni el administrador.</p>
    <div id="msg-solicitud" class="sub" aria-live="polite"></div>
    <div class="botones"><button class="principal" id="btn-solicitar">Enviar la solicitud</button>
      <button id="btn-cancelar-solicitud">Volver</button></div>
  </div>`;
}

async function solicitar() {
  const caja = $("#msg-solicitud");
  const nombre = $("#sol-nombre").value.trim();
  const pin = $("#sol-pin").value.trim();
  const email = $("#sol-email").value.trim();

  if (nombre.length < 2) { caja.innerHTML = aviso("Escribe tu nombre.", "error"); $("#sol-nombre").focus(); return; }
  if (!/^\d{4}$/.test(pin)) { caja.innerHTML = aviso("El PIN son 4 dígitos.", "error"); $("#sol-pin").focus(); return; }

  const r = await API.rpc("api_solicitar",
    { p_nombre: nombre, p_pin: pin, p_email: email || null });
  if (!r.ok) { caja.innerHTML = aviso(r.error, "error"); $("#sol-nombre").focus(); return; }

  S.pidiendo = false;
  S.solicitado = `Solicitud enviada como «${r.nombre}». Jesús tiene que aprobarla; en cuanto lo haga, `
    + `entra aquí tocando tu nombre y con el PIN que has puesto.`;
  await pintarAlineacion();
}

let entrando = false;      // el PIN entra solo: que no salga dos veces
async function entrar() {
  const caja = $("#mensaje-login"), pin = $("#inp-pin");
  if (entrando) return;
  const falla = texto => { caja.innerHTML = aviso(texto, "error"); pin.value = ""; pin.focus(); };
  if (!/^\d{4}$/.test(pin.value.trim())) { falla("El PIN son 4 dígitos."); return; }

  entrando = true;
  caja.innerHTML = `<p class="cuando">Entrando…</p>`;
  let r;
  try { r = await API.rpc("api_login", { p_participante: S.entrando, p_pin: pin.value.trim() }); }
  catch (e) { falla(e.message); return; }
  finally { entrando = false; }
  if (!r.ok) { falla(r.error); return; }

  S.token = r.token;
  localStorage.setItem(CLAVE_SESION, r.token);
  S.jornadaMia = null;
  S.solicitado = null;
  S.entrando = null;
  await cargarEstado();
  await pintarAlineacion();
  scrollTo(0, 0);
}

async function guardarAlineacion() {
  const btn = $("#btn-guardar"), enviados = [...S.picks];
  btn.disabled = true;
  let r;
  try {
    r = await API.rpc("api_guardar", { p_token: S.token, p_jornada: S.jornadaMia, p_picks: enviados });
  } catch (e) { btn.disabled = false; throw e; }
  if (!r.ok) {
    if (/cerrado/i.test(r.error)) { await cargarEstado(); S.jornadaMia = null; await pintarAlineacion(); return; }
    $("#mensaje-guardar").innerHTML = aviso(r.error, "error");
    btn.disabled = false;
    return;
  }
  S.guardado = enviados;
  $("#mensaje-guardar").innerHTML = "";
  refrescarOnce();
  nota(`Once guardado a las ${hora(r.guardada_en)}. Puedes cambiarlo hasta el cierre.`);
}

/* ---------------------------------------------------------- vista jornada --- */

async function pintarJornada() {
  const v = $("#v-jornada");
  const js = jornadasVisibles();
  if (!js.length) { v.innerHTML = pantalla(`<h1 class="vs">Todavía no hay jornadas</h1>`, ""); return; }

  if (!S.jornadaVer || !js.some(j => j.id === S.jornadaVer)) {
    const publicadas = js.filter(j => j.publicada);
    S.jornadaVer = (publicadas[publicadas.length - 1] || jornadaActiva() || js[0]).id;
  }
  const pedida = S.jornadaVer;

  // al cambiar de jornada se deja la anterior a la vista, apagada, hasta que
  // llega la nueva: vaciar la pantalla la hacía parpadear
  if ($(".tira", v)) {
    v.classList.add("ocupada");
    $$("[data-jornada]", v).forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.jornada) === pedida));
  } else v.innerHTML = cargandoHTML();

  let d;
  try { d = await API.rpc("api_jornada", { p_jornada: pedida, p_token: S.token }); }
  finally { if (S.jornadaVer === pedida) v.classList.remove("ocupada"); }
  if (S.jornadaVer !== pedida) return;      // ya se ha pedido otra: esta llega tarde

  // la general se pide ya, sin esperar: la usan los puntos de la tira y la imagen
  // del resumen, que tiene que salir al instante
  S.generalPromesa = API.rpc("api_general", {});
  S.generalPromesa.then(g => { S.general = g; puntosEnTira(); }).catch(() => {});

  const tira = `<div class="tira" role="group" aria-label="Jornadas">${js.map(j =>
    `<button type="button" data-jornada="${j.id}" data-numero="${j.numero}" aria-pressed="${j.id === pedida}" aria-label="Jornada ${j.numero}, ${rotulo(j)}"><b>J${j.numero}</b>${S.sesion ? "<span>–</span>" : ""}</button>`).join("")}</div>`;
  if (!d.ok) { v.innerHTML = pantalla(tira, aviso(d.error, "error")); return; }
  S.jornadaDatos = d;

  const j = d.jornada, filas = d.filas || [];
  const mia = filas.find(f => f.participante_id === S.sesion?.participante_id);
  // hasta que haya once oficial, en el escenario va el tuyo
  const miCampo = mia?.picks ? `<p class="sub">Tu once</p>${campoHTML(mia.picks)}` : campoAdornoHTML();
  let escenario, hoja;

  if (!j.cerrada) {
    const enviados = filas.filter(f => f.participo).length;
    escenario = `${partidoHTML(j)}
      <p class="historia">Al cerrarse el plazo se descubren todos los onces a la vez.</p>${miCampo}`;
    hoja = `<div><h2>Han enviado ${enviados} de ${filas.length}</h2>
      <ul class="enviados">${filas.map(f => `<li class="${f.participo ? "" : "falta"}">${inicial(f.nombre)}
        <div>${esc(f.nombre)}${marcaTu(f.participante_id)}</div><span>${f.participo ? "Enviado" : "Pendiente"}</span></li>`).join("")}</ul></div>`;
  } else if (!j.publicada) {
    escenario = `${partidoHTML(j)}<p class="historia">Falta el once oficial. En cuanto se conozca salen aquí los aciertos y los puntos.</p>${miCampo}`;
    hoja = `<div><h2>Los onces</h2><p class="cuando sub">Toca un nombre para ver el suyo.</p>
      <div class="lista" style="margin-top:14px">${filas.map(f => personaHTML(f, null)).join("")}</div></div>`;
  } else {
    const { dia, titular, frase, cuantos } = RESUMEN.relato(filas, j.once_oficial, jug);
    escenario = `<div class="cab-fila"><p class="sobre">${rotulo(j)}, ${fechaLarga(j.kickoff).replace(",", "")}</p>
        <button class="principal" id="btn-resumen">Compartir</button></div>
      <div id="msg-resumen" aria-live="polite"></div>
      <h1 class="vs">${conCifras(titular)}</h1>
      <p class="historia">${esc(frase)} El número de cada camiseta es cuántos lo pusieron.</p>
      ${campoHTML(j.once_oficial, { cuantos })}`;
    // por grupos de puntos: así el empate se ve como empate
    const claves = [...new Set(dia.map(f => `${f.puntos}|${f.participo}`))];
    hoja = `<div><h2>Quién sumó y a quién falló</h2><p class="cuando sub">Toca un nombre para ver su once.</p>${claves.map(k => {
      const g = dia.filter(f => `${f.puntos}|${f.participo}` === k), { puntos, aciertos, participo } = g[0];
      return `<div class="grupo${puntos ? "" : " nada"}"><h3><b>${puntos}</b>${puntos === 1 ? "punto" : "puntos"}${
        participo ? `, con ${aciertos} acierto${aciertos === 1 ? "" : "s"}` : ""}</h3>
        <div class="lista">${g.map(f => personaHTML(f, j.once_oficial)).join("")}</div></div>`;
    }).join("")}</div>`;
    RESUMEN.letra();
  }

  v.innerHTML = pantalla(tira + escenario, hoja);
  puntosEnTira();
  const t = $(".tira", v), b = $('[aria-pressed="true"]', t);
  t.scrollLeft = b.offsetLeft - t.offsetLeft - (t.clientWidth - b.offsetWidth) / 2;
}

// Debajo de cada jornada de la tira, lo que sumaste tú en ella.
function puntosEnTira() {
  if (!S.sesion || !S.general) return;
  $$(".tira [data-numero]").forEach(b => {
    const c = S.general.detalle.find(x => x.participante_id === S.sesion.participante_id && x.numero === Number(b.dataset.numero));
    if (!c?.participo || !$("span", b)) return;
    $("span", b).textContent = c.puntos;
    b.setAttribute("aria-label", `${b.getAttribute("aria-label").replace(/, sumaste .*/, "")}, sumaste ${c.puntos}`);
  });
}

// Una persona en la jornada, con a quién falló. Se despliega para ver su once.
// Sin 'oficial' todavía no hay ni puntos ni aciertos que enseñar.
function personaHTML(f, oficial) {
  const nombre = `<span class="nom">${esc(f.nombre)}${marcaTu(f.participante_id)}</span>`;
  if (!f.picks) return `<div class="uno"><div>${nombre}<span class="det">No participó</span></div></div>`;
  const fallos = oficial ? f.picks.filter(id => !oficial.includes(id)) : [];
  const envio = f.enviada_en ? `Enviado el ${cuandoCorto(f.enviada_en)}${
    retocada(f) ? `; último cambio, el ${cuandoCorto(f.actualizada_en)}` : ""}.` : "";
  return `<details><summary class="uno"><div>${nombre}<span class="det">${!oficial ? "Ver su once"
      : fallos.length ? `Falló ${esc(enumerar(fallos.map(nombreJug)))}` : "Los once, clavados"}</span></div>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 7 6 6 6-6"/></svg></summary>
    <div class="dentro"><p class="cuando">${envio}</p><div class="caja-campo">${campoHTML(f.picks, { fuera: fallos })}</div></div>
  </details>`;
}

/* La imagen del resumen para WhatsApp. En el móvil abre la hoja de compartir
   del sistema; en el ordenador descarga el PNG. Lo que hace falta ya está
   cargado (api_jornada) o pedido por adelantado (api_general), así que no hay
   espera que pueda caducar el permiso de compartir del navegador. */
async function compartirResumen() {
  const caja = $("#msg-resumen");
  const d = S.jornadaDatos;
  const g = await (S.generalPromesa || API.rpc("api_general", {}));
  const j = d.jornada;
  try {
    const blob = await RESUMEN.imagen({
      jornada: j,
      filas: d.filas || [],
      general: g.tabla || [],
      jornadasJugadas: new Set((g.detalle || []).map(x => x.numero)).size,
      jugador: jug,
      fecha: `${fechaLarga(j.kickoff)} · ${hora(j.kickoff)}`
    });
    const como = await RESUMEN.compartir(blob, `familia-rojiblanca-jornada-${j.numero}.png`);
    caja.innerHTML = como === "descargado"
      ? aviso("Imagen descargada. Está en tu carpeta de descargas, lista para mandarla al grupo.", "ok")
      : "";
  } catch (e) {
    caja.innerHTML = aviso(`No se ha podido generar la imagen: ${e.message}`, "error");
  }
}

// ¿la retocó después de enviarla? Se deja un minuto de margen, que guardar
// tarda su poco y no es lo mismo una corrección que el propio envío.
function retocada(f) {
  return f.enviada_en && f.actualizada_en
    && new Date(f.actualizada_en) - new Date(f.enviada_en) > 60000;
}

/* ---------------------------------------------------------- vista general --- */

async function pintarGeneral() {
  if (!S.general) $("#v-general").innerHTML = cargandoHTML();
  S.general = await API.rpc("api_general", {});
  dibujarGeneral();
}

// Aparte de la consulta, para que tocar un nombre no vuelva a pedir nada.
function dibujarGeneral() {
  const v = $("#v-general");
  const tabla = S.general.tabla || [], detalle = S.general.detalle || [];
  const numeros = [...new Set(detalle.map(x => x.numero))].sort((a, b) => a - b);
  if (!numeros.length || !tabla.length) {
    v.innerHTML = pantalla(`<h1 class="vs">Aún no hay puntos</h1>
      <p class="sub">La clasificación empieza con la primera jornada puntuada.</p>${campoAdornoHTML()}`, baremoHTML());
    return;
  }

  const de = (id, n) => detalle.find(x => x.participante_id === id && x.numero === n);
  const yo = tabla.find(t => t.participante_id === S.sesion?.participante_id);
  if (!tabla.some(t => t.participante_id === S.foco)) S.foco = (yo || tabla[0]).participante_id;
  const lideres = tabla.filter(t => t.puesto === 1), segundo = tabla[lideres.length];

  // quién sube y quién baja: la general de hoy contra la de la jornada anterior
  const ultima = numeros[numeros.length - 1];
  const antes = puestos(tabla.map(t => ({ id: t.participante_id,
    puntos: t.puntos - (de(t.participante_id, ultima)?.puntos || 0) })).sort((a, b) => b.puntos - a.puntos));
  const movimiento = t => {
    const dif = numeros.length < 2 ? 0 : antes.find(a => a.id === t.participante_id).puesto - t.puesto;
    return dif ? ` <span class="mov ${dif > 0 ? "sube" : "baja"}" role="img" aria-label="${dif > 0 ? "sube" : "baja"} ${Math.abs(dif)}">${Math.abs(dif)}</span>` : "";
  };

  const titulo = lideres.length > 3 ? `Empate entre ${lideres.length}`
    : lideres.length > 1 ? `${enumerar(lideres.map(t => t.nombre))} van líderes`
    : `${lideres[0].nombre} manda${segundo ? ` por ${lideres[0].puntos - segundo.puntos}` : ""}`;
  const tuyo = !yo ? "" : yo.puesto > 1 ? `Tú vas ${yo.puesto}.º, a ${tabla[0].puntos - yo.puntos} puntos. `
    : lideres.length > 1 ? "Tú eres uno de ellos. " : "El líder eres tú. ";
  const plenos = t => detalle.filter(x => x.participante_id === t.participante_id && x.puntos === 100).length;

  v.innerHTML = pantalla(`
    <p class="sobre">Clasificación general, ${numeros.length} de 38 jornadas</p>
    <h1 class="vs">${conCifras(titulo)}</h1>
    <p class="historia">${tuyo}Arriba del todo, quien iba líder; más abajo, más lejos. Toca un nombre para seguirlo.</p>
    <svg id="grafica" role="group" aria-label="A cuántos puntos del líder iba cada uno en cada jornada"></svg>`,
  `<div><h2>La tabla</h2><p class="cuando sub">Cada cuadro es una jornada: cuanto más fuerte el rojo, más puntos.</p>
      <div class="lista" style="margin-top:14px">${tabla.map(t => `
      <button type="button" class="gen" data-foco="${t.participante_id}">
        <span class="pos">${t.puesto}</span>
        <span class="nom">${esc(t.nombre)}${marcaTu(t.participante_id)}${movimiento(t)}</span>
        <span class="pts">${t.puntos}</span>
        <span class="det">${t.jugadas ? `${plenos(t)} pleno${plenos(t) === 1 ? "" : "s"}, ${(t.aciertos / t.jugadas).toFixed(1).replace(".", ",")} aciertos de media` : "Aún no ha jugado"}</span>
        <span class="det der">${t.puesto === 1 ? "líder" : `a ${tabla[0].puntos - t.puntos}`}</span>
        <span class="temporada" aria-hidden="true">${numeros.map(n => {
          const c = de(t.participante_id, n);
          return `<i class="${c?.participo ? `p${c.puntos}` : "pno"}"></i>`;
        }).join("")}</span></button>`).join("")}</div>
      <details class="desglose"><summary>Ver los puntos de cada jornada</summary>
      <div class="tabla-scroll" id="mapa"><table class="mapa">
        <thead><tr><th></th>${numeros.map(n => `<th scope="col">J${n}</th>`).join("")}</tr></thead>
        <tbody>${tabla.map(t => `<tr><th scope="row">${esc(t.nombre)}</th>${numeros.map(n => {
          const c = de(t.participante_id, n);
          return c?.participo ? `<td class="p${c.puntos}" title="${c.aciertos} aciertos">${c.puntos}</td>`
                              : `<td class="pno" title="No participó">–</td>`;
        }).join("")}</tr>`).join("")}</tbody></table></div>
      <p class="cuando sub">El guion es que no participó.</p></details></div>
    ${baremoHTML()}`);
  // lo último es lo que interesa
  $("#mapa").parentElement.addEventListener("toggle", () => { $("#mapa").scrollLeft = 1e4; });
  dibujarGrafica();
}

/* A cuántos puntos del líder iba cada uno, jornada a jornada. Sumando puntos sin
   más, las líneas iban todas juntas y no se veía quién adelantaba a quién. Va en
   SVG a su tamaño real (se vuelve a dibujar al cambiar el ancho) para que la letra
   no se deforme. */
function dibujarGrafica() {
  const svg = $("#grafica");
  if (!svg || !svg.clientWidth) return;
  const { tabla, detalle } = S.general;
  const numeros = [...new Set(detalle.map(x => x.numero))].sort((a, b) => a - b);
  const n = numeros.length, w = svg.clientWidth, h = svg.clientHeight, arriba = 12, abajo = 30;

  const series = tabla.map(t => {
    let suma = 0;
    return { ...t, foco: t.participante_id === S.foco, v: [0, ...numeros.map(k =>
      suma += detalle.find(x => x.participante_id === t.participante_id && x.numero === k)?.puntos || 0)] };
  });
  const tope = series[0].v.map((_, i) => Math.max(...series.map(s => s.v[i])));
  series.forEach(s => { s.d = s.v.map((p, i) => tope[i] - p); });

  // el último, si va muy descolgado, no aplasta a los demás: su línea se queda abajo
  const fin = series.map(s => s.d[n]).sort((a, b) => b - a);
  const lejos = series.length > 2 && fin[0] > 1.8 * Math.max(20, fin[1]) ? series.find(s => s.d[n] === fin[0]) : null;
  const maximo = Math.max(20, ...series.filter(s => s !== lejos).flatMap(s => s.d)) * 1.06;
  const rotulo = s => s.nombre + (s.d[n] ? ` −${s.d[n]}` : "");
  const der = Math.min(150, 26 + 8 * Math.max(...series.map(s => rotulo(s).length)));
  const x = i => 2 + i / n * (w - der);
  const y = d => arriba + Math.min(d, maximo) / maximo * (h - abajo - arriba - 10);

  // los nombres del final, separados para que no se pisen ni se salgan
  const alto = Math.min(21, (h - abajo) / series.length);
  const etiquetas = series.map(s => ({ s, y: y(s.d[n]) })).sort((a, b) => a.y - b.y);
  etiquetas.forEach((e, i) => { if (i) e.y = Math.max(e.y, etiquetas[i - 1].y + alto); });
  for (let i = etiquetas.length - 1, suelo = h - abajo + 4; i >= 0; i--, suelo -= alto) etiquetas[i].y = Math.min(etiquetas[i].y, suelo);

  const paso = [10, 25, 50, 100, 200, 250, 500, 1000].find(p => maximo / p <= 5) || 2000;
  const salto = Math.max(1, Math.ceil(n / 5));
  const tenia = svg.contains(document.activeElement);      // el foco del teclado, que al repintar se pierde
  svg.innerHTML =
    Array.from({ length: Math.floor(maximo / paso) + 1 }, (_, i) =>
      `<path d="M2 ${y(i * paso)}H${x(n)}" stroke="#fff" stroke-opacity="${i ? .2 : .5}"/>`).join("")
    + series.sort((a, b) => a.foco - b.foco).map(s =>
      `<path d="M${s.d.map((p, i) => `${x(i)} ${y(p)}`).join("L")}" fill="none" stroke-linejoin="round" stroke-linecap="round"
         stroke="${s.foco ? "#f4b934" : "#fff"}" stroke-opacity="${s.foco ? 1 : .5}" stroke-width="${s.foco ? 5 : 2}"/>`
      + (s.foco ? `<circle cx="${x(n)}" cy="${y(s.d[n])}" r="6.5" fill="#f4b934"/>` : "")).join("")
    + etiquetas.map(e => `<g role="button" tabindex="0" data-foco="${e.s.participante_id}" aria-pressed="${e.s.foco}">
        <rect x="${x(n) + 8}" y="${e.y - alto / 2}" width="${der - 8}" height="${alto}" fill="transparent"/>
        <text x="${x(n) + 14}" y="${e.y + 5}"${e.s.foco ? ' class="foco"' : ""}>${esc(rotulo(e.s))}</text></g>`).join("")
    + numeros.map((num, i) => (n - 1 - i) % salto ? ""
      : `<text x="${x(i + 1)}" y="${h - 4}" text-anchor="middle">J${num}</text>`).join("");
  if (tenia) $(`[data-foco="${S.foco}"]`, svg).focus({ preventScroll: true });
  $$(".gen").forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.foco) === S.foco));
}
window.addEventListener("resize", dibujarGrafica);

/* ------------------------------------------------------------ vista admin --- */

async function pintarAdmin() {
  const v = $("#v-admin");

  if (!S.adminToken) { v.innerHTML = adminLoginHTML(); return; }

  // con la pantalla ya pintada no se vacía: se perdería el sitio por donde ibas
  if (!$(".seccion", v)) v.innerHTML = cargandoHTML();
  S.estadoAdm = await API.rpc("api_estado", { p_token: S.adminToken });
  if (!S.estadoAdm.sesion || !S.estadoAdm.sesion.es_admin) {
    S.adminToken = null; localStorage.removeItem(CLAVE_ADMIN);
    v.innerHTML = adminLoginHTML("La sesión de administrador ha caducado.");
    return;
  }

  const js = S.estadoAdm.jornadas || [];
  if (!S.adminJornada || !js.some(j => j.id === S.adminJornada)) {
    S.adminJornada = (js.filter(j => new Date(j.cierre) <= ahora()).pop() || js[0])?.id || null;
    S.adminOnce = [];
  }
  // el once se marca al acabar el partido, así que arranca en la última jornada
  // cerrada; la convocatoria se carga antes, así que arranca en la próxima
  if (!S.convJornada || !js.some(j => j.id === S.convJornada)) {
    S.convJornada = (js.find(j => j.es_proxima) || js[js.length - 1])?.id || null;
    S.adminConv = [];
  }

  const ed = S.adminEditando;   // jornada en edición (objeto) o null = nueva
  const kickoffLocal = ed ? paraInputFecha(ed.kickoff) : "";
  const prox = js.find(j => j.es_proxima);
  // las convocatorias tal y como están guardadas, que son las que mandan
  const convocatoriaDe = id => {
    const j = js.find(x => x.id === id);
    return j?.convocatoria?.length ? j.convocatoria : null;
  };
  const convGuardada = convocatoriaDe(S.convJornada);    // la de la tarjeta Convocatoria
  const convDelOnce  = convocatoriaDe(S.adminJornada);   // la de la jornada del once

  // El robot vigila el once desde hora y media antes del partido. Si a 45
  // minutos no ha aparecido, hay que ir marcandolo a mano: se avisa aquí.
  const enApuros = js.find(j => !j.publicada && !j.tiene_propuesta
    && +ahora() > +new Date(j.kickoff) - 45 * 6e4
    && +ahora() < +new Date(j.kickoff) + 3 * 36e5);

  // El robot del calendario pone solo la hora oficial, pero nunca pisa una que
  // hayas confirmado tú: cuando el club dice otra cosa, la deja apuntada aquí.
  const solicitudes = S.estadoAdm.solicitudes || [];
  const discrepancias = js.filter(j => j.horario_aviso);
  const repasado = js.map(j => j.horario_visto_en).filter(Boolean).sort().pop();

  // --- lo que hay que mirar, arriba del todo: cada cosa lleva a su apartado ---
  const pendientes = [];
  if (enApuros) pendientes.push({ sec: "once", once: enApuros.id,
    texto: `El once de la jornada ${enApuros.numero} sigue sin aparecer y el partido empieza a las ${hora(enApuros.kickoff)}. Ve marcándolo tú.` });
  js.filter(j => j.tiene_propuesta && !j.publicada).forEach(j => pendientes.push({ sec: "once", once: j.id,
    texto: `El robot leyó el once de la jornada ${j.numero}, pero no lo ha publicado. Míralo.` }));
  if (solicitudes.length) pendientes.push({ sec: "solicitudes",
    texto: solicitudes.length === 1 ? `${solicitudes[0].nombre} quiere entrar en la porra.` : `${solicitudes.length} personas quieren entrar en la porra.` });
  discrepancias.forEach(j => pendientes.push({ sec: "jornadas",
    texto: `La hora de la jornada ${j.numero}, contra ${j.rival}, no coincide con la del club.` }));

  // --- piezas ---
  const seccion = (sec, titulo, estado, ojo, cuerpo) =>
    `<details class="seccion" data-sec="${sec}" ${S.abiertas.has(sec) ? "open" : ""}>
      <summary><span class="nom">${titulo}</span><span class="estado${ojo ? " ojo" : ""}">${estado}</span></summary>
      <div class="cuerpo">${cuerpo}</div></details>`;

  const opcionesJornada = (elegida, marcada) => js.map(j =>
    `<option value="${j.id}" ${j.id === elegida ? "selected" : ""}>Jornada ${j.numero} · ${rotulo(j)}${marcada(j) ? " ✓" : ""}</option>`).join("");

  const lineaJornada = j => `<div class="linea-adm">
    <div><b>J${j.numero}, ${rotulo(j)}</b>
      <p class="cuando">${cuandoHTML(j)}${j.horario_del_club ? ", según el club" : ""}<br>
        ${j.publicada ? "Puntuada" : j.cerrada ? "Plazo cerrado" : `Cierra a las ${hora(j.cierre)}`}${j.prorrogada ? " (prorrogado)" : ""}</p></div>
    <div class="botones">
      <button class="menor" data-editar-jornada="${j.id}">Editar</button>
      ${j.cerrada || !j.publicada ? `<button class="menor" data-prorrogar="${j.id}" data-min="10">+10 min</button>
      <button class="menor" data-prorrogar="${j.id}" data-min="30">+30 min</button>` : ""}</div></div>`;

  // a mano, la última jugada y las que vienen; las demás, plegadas
  const donde = prox ? js.indexOf(prox) : js.length - 1;
  const cerca = js.slice(Math.max(0, donde - 1), donde + 3);
  const lejos = js.filter(j => !cerca.includes(j));
  const jOnce = js.find(j => j.id === S.adminJornada);
  const participantes = S.estadoAdm.participantes || [];
  const plantilla = S.estadoAdm.jugadores || [];
  const posiciones = elegida => POSICIONES.map(([c]) =>
    `<option value="${c}" ${elegida === c ? "selected" : ""}>${PUESTO[c]}</option>`).join("");
  const sitios = (elegido, vacio) => [["", vacio], ...CAMPO.SITIOS].map(([c, t]) =>
    `<option value="${c}" ${(elegido || "") === c ? "selected" : ""}>${t}</option>`).join("");

  v.innerHTML = pantalla(`
    <p class="sobre">Solo administrador</p>
    <h1 class="vs">${!pendientes.length ? "Todo en orden"
      : pendientes.length === 1 ? "Una cosa necesita tu atención" : `${pendientes.length} cosas necesitan tu atención`}</h1>
    ${pendientes.length
      ? `<div class="pendientes">${pendientes.map(p => `<button type="button" data-ir="${p.sec}"${p.once ? ` data-once="${p.once}"` : ""}>${esc(p.texto)}</button>`).join("")}</div>`
      : `<p class="sub">La convocatoria, el once y los horarios los cargan solos los robots.</p>`}`,

  `<div class="lista">${

  seccion("convocatoria", "Convocatoria",
    prox ? (prox.convocatoria?.length ? `J${prox.numero}: ${prox.convocatoria.length}` : `J${prox.numero}: sin publicar`) : "–", false, `
    <p class="cuando">Se carga sola de la web del club. Mientras haya convocatoria puesta, nadie puede alinear a quien no esté en ella.</p>
    <div><label for="adm-sel-conv">Jornada</label>
      <select id="adm-sel-conv">${opcionesJornada(S.convJornada, j => j.convocatoria)}</select></div>
    <p>${convGuardada
      ? `<b>${convGuardada.length} convocados</b>`
        + (S.convDesde ? `, desde el ${fechaLarga(S.convDesde)} a las ${hora(S.convDesde)}` : "")
        + (S.convFuente ? `. La cargó sola la web del club: <a href="${esc(S.convFuente)}" target="_blank" rel="noopener">ver la noticia</a>.` : ". Cargada a mano.")
      : "Sin convocatoria: por ahora se puede alinear a toda la plantilla."}</p>
    <details class="desglose" data-sec="foto" ${S.abiertas.has("foto") || S.lecturaFoto ? "open" : ""}><summary>Leerla de una foto</summary>
      <p class="cuando">La foto no se sube a ningún sitio: se lee aquí mismo. La primera vez tarda más porque se descarga el lector de texto.</p>
      <label for="adm-foto">Foto de la convocatoria</label>
      <input type="file" id="adm-foto" accept="image/*">
      <div class="botones"><button id="btn-analizar">Leer la foto</button></div></details>
    <div id="msg-conv" aria-live="polite"></div>
    ${lecturaHTML()}
    <h3>Convocados: <span id="conv-cuenta">${S.adminConv.length}</span></h3>
    <p class="cuando">Un toque quita o pone a cualquiera. No cuenta hasta que lo guardes.</p>
    <div id="selector-conv">${selectorConvHTML(S.adminConv)}</div>
    <div class="botones"><button class="principal" id="btn-conv" ${S.adminConv.length >= 11 ? "" : "disabled"}>Guardar convocatoria</button>
      ${convGuardada ? `<button id="btn-conv-quitar">Quitar convocatoria</button>` : ""}</div>`)

  }${seccion("once", "Once inicial",
    jOnce ? `J${jOnce.numero}: ${jOnce.publicada ? "puesto" : jOnce.tiene_propuesta ? "por revisar" : "pendiente"}` : "–",
    Boolean(enApuros || js.some(j => j.tiene_propuesta && !j.publicada)), `
    <p class="cuando">Lo lee y lo publica solo el robot, y con él se reparten los puntos. Aquí se marca a mano solo si falla, o para corregirlo.</p>
    ${enApuros ? aviso(`El once de la jornada ${enApuros.numero} sigue sin aparecer y el partido empieza a las ${hora(enApuros.kickoff)}. `
      + `El robot lo sigue buscando, pero ve marcándolo tú en cuanto lo sepas: hasta que no haya once oficial no se reparten puntos.`, "error") : ""}
    <div><label for="adm-sel-jornada">Jornada</label>
      <select id="adm-sel-jornada">${opcionesJornada(S.adminJornada, j => j.publicada)}</select></div>
    ${S.oncePropuesto && S.oncePropuesto.length ? `<div class="aviso error">
      <b>El robot ha leído este once en la web del club, pero no lo ha publicado</b>${S.onceMotivo ? `: ${esc(S.onceMotivo)}` : "."}
      Si jugó de verdad, corrige antes la convocatoria; luego dale a «Usar esta propuesta» y a guardar.
      No se puntúa nada hasta que lo guardes tú.
      <ul class="once-lista">${S.oncePropuesto.map(id => `<li>${esc(nombreJug(id))}</li>`).join("")}</ul>
      <div class="botones"><button class="menor" id="btn-usar-propuesta">Usar esta propuesta</button></div>
      ${S.onceFuente ? `<p class="sub"><a href="${esc(S.onceFuente)}" target="_blank" rel="noopener">Ver la noticia</a></p>` : ""}</div>` : ""}
    ${!S.oncePropuesto && S.onceIntento ? `<p class="cuando">El robot miró por última vez a las ${hora(S.onceIntento)}${S.onceMotivo ? `: ${esc(S.onceMotivo)}` : "."}</p>` : ""}
    <div class="caja-campo">${campoHTML(S.adminOnce, { tocar: true })}</div>
    ${convDelOnce ? `<p class="cuando">Los tachados no estaban convocados. Si jugó alguno, corrige antes la convocatoria.</p>` : ""}
    <div id="selector-admin">${selectorHTML(S.adminOnce, { convocatoria: convDelOnce })}</div>
    <div class="barra">
      <div id="msg-once" aria-live="polite"></div>
      <p class="contador"><b>${S.adminOnce.length}/11</b>titulares</p>
      <button class="principal" id="btn-once" ${S.adminOnce.length === 11 ? "" : "disabled"}>Guardar once oficial</button>
      ${jOnce?.publicada ? `<button id="btn-despublicar">Quitar</button>` : ""}
    </div>`)

  }${seccion("solicitudes", "Solicitudes para entrar",
    solicitudes.length ? `${solicitudes.length} nueva${solicitudes.length > 1 ? "s" : ""}` : "ninguna", solicitudes.length > 0, `
    ${solicitudes.length ? `<div>${solicitudes.map(so => `<div class="linea-adm">
        <div><b>${esc(so.nombre)}</b><p class="cuando">Lo pidió el ${fechaLarga(so.creada_en)} a las ${hora(so.creada_en)}.
          ${so.avisos && so.email_pista ? `Quiere avisos en ${esc(so.email_pista)}.` : "Sin avisos."}</p></div>
        <div class="botones">
          <button class="menor" data-solicitud="${so.id}" data-aprobar="1" data-nombre="${esc(so.nombre)}">Aprobar</button>
          <button class="menor" data-solicitud="${so.id}" data-aprobar="0" data-nombre="${esc(so.nombre)}">Rechazar</button></div></div>`).join("")}</div>
      <p class="cuando">Al aprobar entra con el nombre y el PIN que eligió; tú no llegas a verlo. Al rechazar se le borran el PIN y el correo, y puede volver a pedirlo.</p>`
      : `<p class="cuando">No hay ninguna esperando. Se piden desde la pantalla de entrar, y hasta que las apruebes aquí no aparecen en ningún sitio.</p>`}
    <div><label for="sel-avisar-a">¿A quién aviso por correo cuando llegue una?</label>
      <select id="sel-avisar-a">
        <option value="">A nadie</option>
        ${participantes.map(p =>
          `<option value="${p.id}" ${p.id === S.estadoAdm.avisar_a ? "selected" : ""}>${esc(p.nombre)}${p.avisos && p.email_pista ? ` · ${esc(p.email_pista)}` : " · sin correo"}</option>`).join("")}
      </select>
      <p class="cuando sub">Se usa el correo que esa persona tenga puesto en sus avisos. Si no tiene, el aviso no sale.</p></div>
    <div class="botones"><button id="btn-avisar-a">Guardar</button></div>
    <div id="msg-solicitudes" aria-live="polite"></div>`)

  }${seccion("jornadas", "Jornadas y horarios",
    discrepancias.length ? "por revisar" : js.length, discrepancias.length > 0, `
    <p class="cuando">El cierre se calcula solo: una hora antes del inicio. La hora oficial la trae la web del club, los lunes y los jueves${repasado ? `; la última vez, el ${fechaLarga(repasado)} a las ${hora(repasado)}` : ""}.</p>
    ${discrepancias.map(j => aviso(`Jornada ${j.numero}, contra ${j.rival}: ${j.horario_aviso} `
      + `Como esa hora la pusiste tú, no se ha tocado nada. Pulsa Editar en esa jornada: al guardar, el aviso se quita.`, "error")).join("")}
    ${prox && sinHora(prox) ? aviso(`La hora del próximo partido, la jornada ${prox.numero}, todavía es orientativa. El robot la trae en cuanto el club la publique; si ya la sabes, pulsa Editar y marca que es oficial.`) : ""}
    <div>${cerca.map(lineaJornada).join("")}</div>
    ${lejos.length ? `<details class="desglose" data-sec="todas" ${S.abiertas.has("todas") ? "open" : ""}><summary>Ver las demás jornadas</summary>${lejos.map(lineaJornada).join("")}</details>` : ""}
    <h3 id="form-jornada">${ed ? `Editar la jornada ${ed.numero}` : "Añadir una jornada"}</h3>
    <div class="campos">
      <div><label for="adm-num">Jornada</label><input id="adm-num" type="number" inputmode="numeric" min="1" max="38" value="${ed ? ed.numero : ""}"></div>
      <div><label for="adm-rival">Rival</label><input id="adm-rival" value="${ed ? esc(ed.rival) : ""}"></div>
      <div><label for="adm-casa">Campo</label><select id="adm-casa">
        <option value="1" ${!ed || ed.en_casa ? "selected" : ""}>En el Pizjuán</option>
        <option value="0" ${ed && !ed.en_casa ? "selected" : ""}>Fuera</option></select></div>
      <div><label for="adm-kick">Día y hora del partido</label><input id="adm-kick" type="datetime-local" value="${kickoffLocal}"></div>
      <div><label for="adm-antes">Cierre, minutos antes</label><input id="adm-antes" type="number" inputmode="numeric" min="0" max="600" value="60"></div>
    </div>
    <label class="marca-ok"><input id="adm-confirmada" type="checkbox" ${ed && ed.hora_confirmada ? "checked" : ""}> LaLiga ya ha confirmado la hora</label>
    <div id="msg-jornada" aria-live="polite"></div>
    <div class="botones"><button class="principal" id="btn-jornada">${ed ? "Guardar cambios" : "Crear jornada"}</button>
       ${ed ? `<button id="btn-cancelar-jornada">Cancelar</button>` : ""}</div>`)

  }${seccion("participantes", "Participantes", participantes.length, false, `
    <p class="cuando">El correo sale como puedes verlo: nunca entero. Lo pone y lo quita cada cual desde su pantalla.</p>
    <div>${participantes.map(p => `<div class="linea-adm">
      <div><b>${esc(p.nombre)}</b><p class="cuando">${p.tiene_pin ? "PIN puesto" : "Aún sin PIN"}, ${
        p.avisos && p.email_pista ? `avisos en ${esc(p.email_pista)}` : p.email_pista ? "avisos apagados" : "sin avisos"}.</p></div>
      ${p.tiene_pin ? `<button class="menor" data-reset-pin="${p.id}" data-nombre="${esc(p.nombre)}">Reiniciar PIN</button>` : ""}</div>`).join("")}</div>
    <div><label for="adm-part">Añadir participante</label><input id="adm-part" placeholder="Nombre"></div>
    <div class="botones"><button id="btn-part">Añadir</button></div>
    <div id="msg-part" aria-live="polite"></div>`)

  }${seccion("plantilla", "Plantilla", plantilla.filter(g => g.activo !== false).length, false, `
    <p class="cuando">Al que se va, quítale «Activo»: no se borra, para que sus jornadas sigan bien.</p>
    <p class="cuando">Las posiciones solo sirven para dibujar el campo. Debajo de cada nombre van la preferida, a la izquierda, y la secundaria, a la derecha: solo se usa la secundaria si en la otra ya hay alguien. Sin ninguna, se coloca en el centro de su línea.</p>
    <div>${plantilla.map(g => `<div class="ficha-jug" data-jugador="${g.id}">
      <input class="j-dorsal" type="number" inputmode="numeric" value="${g.dorsal ?? ""}" aria-label="Dorsal de ${esc(g.nombre)}">
      <input class="j-nombre" value="${esc(g.nombre)}" aria-label="Nombre de ${esc(g.nombre)}">
      <select class="j-pos" aria-label="Línea de ${esc(g.nombre)}">${posiciones(g.posicion)}</select>
      <div class="sitios"><select class="j-pos1" aria-label="Posición preferida de ${esc(g.nombre)}" ${g.posicion === "POR" ? "disabled" : ""}>${sitios(g.pos1, "Sin preferida")}</select>
      <select class="j-pos2" aria-label="Posición secundaria de ${esc(g.nombre)}" ${g.posicion === "POR" ? "disabled" : ""}>${sitios(g.pos2, "Sin secundaria")}</select></div>
      <label><input class="j-activo" type="checkbox" ${g.activo !== false ? "checked" : ""}
                    aria-label="${esc(g.nombre)} sigue en la plantilla"> Activo</label>
      <button class="menor" data-guardar-jugador="${g.id}">Guardar</button></div>`).join("")}</div>
    <h3>Nuevo jugador</h3>
    <div class="campos">
      <div><label for="adm-jd">Dorsal</label><input id="adm-jd" type="number" inputmode="numeric"></div>
      <div><label for="adm-jn">Nombre</label><input id="adm-jn"></div>
      <div><label for="adm-jp">Línea</label><select id="adm-jp">${posiciones()}</select></div>
      <div><label for="adm-jp1">Posición preferida</label><select id="adm-jp1">${sitios("", "Sin preferida")}</select></div>
      <div><label for="adm-jp2">Posición secundaria</label><select id="adm-jp2">${sitios("", "Sin secundaria")}</select></div>
    </div>
    <div class="botones"><button id="btn-jugador">Añadir</button></div>
    <div id="msg-jug" aria-live="polite"></div>`)
  }</div>
  <p><button class="enlace" id="btn-salir-admin">Salir del modo administrador</button></p>`);

  // uno detrás de otro, no a la vez: cada carga vuelve a pintar
  if (S.onceCargado !== S.adminJornada) await cargarOnceAdmin();
  else if (S.convCargada !== S.convJornada) await cargarConvAdmin();
}

function adminLoginHTML(mensaje) {
  return pantalla(`<h1 class="vs">Administración</h1>
      <p class="sub">Jornadas, convocatoria, once inicial y plantilla.</p>${campoAdornoHTML()}`,
    `<div>${mensaje ? aviso(mensaje) : ""}
      <label for="adm-pass">Contraseña de administrador</label>
      <input id="adm-pass" type="password" autocomplete="off">
      <p class="cuando sub">Mínimo 6 caracteres. Si es la primera vez, la que escribas queda fijada.</p>
      <div id="msg-admin" class="sub" aria-live="polite"></div>
      <div class="botones"><button class="principal ancho" id="btn-admin-entrar">Entrar</button></div></div>`);
}

/* Lo que ha salido de leer la foto, para repasarlo antes de guardar. */
function lecturaHTML() {
  const L = S.lecturaFoto;
  if (!L) return "";

  const sueltas = L.sinReconocer || [];
  const resumen = L.detalles.length
    ? `Se han reconocido ${L.detalles.length} jugadores de la plantilla.`
    : "No se ha reconocido a nadie. Prueba con una foto más nítida o marca los convocados a mano.";

  return `
    ${aviso(resumen + (sueltas.length
      ? ` Hay ${sueltas.length} ${sueltas.length === 1 ? "línea" : "líneas"} que no cuadran con nadie de la plantilla.`
      : ""), L.detalles.length >= 11 ? "ok" : "error")}

    ${L.detalles.length ? `<ul class="once-lista">${L.detalles.map(d =>
      `<li><b>${d.dorsal ?? "·"}</b> ${esc(d.nombre)}</li>`).join("")}</ul>` : ""}

    ${sueltas.length ? `<h3>Sin reconocer</h3>
      <p class="cuando">Líneas de la foto que no ha sabido casar con la plantilla: canteranos que aún no están dados de alta, o nombres que ha leído mal. Añade a los que falten y confirma los que te proponga; si es un borrón, déjalo.</p>
      <div class="tabla-scroll"><table><tbody>
        ${sueltas.map((x, i) => `<tr>
          <td class="num">${x.dorsal ?? "·"}</td>
          <td>${x.nombre ? esc(x.nombre) : `<span class="no-participo">nombre ilegible</span>`}</td>
          <td>${x.sugerencia
            ? `<button class="menor" data-conv-es="${x.sugerencia.id}" data-linea="${i}">¿Es ${esc(x.sugerencia.nombre)}?</button>`
            : ""}</td>
          ${x.nombre ? `<td><select class="conv-pos" aria-label="Posición">${POSICIONES.map(([c]) =>
                `<option value="${c}" ${c === "MED" ? "selected" : ""}>${PUESTO[c]}</option>`).join("")}</select></td>
          <td><button class="menor" data-conv-alta="${i}">Añadir a la plantilla</button></td>`
          : `<td colspan="2"></td>`}
        </tr>`).join("")}
      </tbody></table></div>` : ""}

    ${(() => {
      // Nada puede quedarse invisible: quien no se haya marcado, se enseña aquí.
      const sinMarcar = jugadores(true).filter(g => g.activo !== false && !S.adminConv.includes(g.id));
      return sinMarcar.length ? `<h3>Se quedan sin convocar (${sinMarcar.length})</h3>
        <p class="cuando">Repásalos contra la foto: si alguno debería estar, márcalo abajo.</p>
        <ul class="once-lista">${sinMarcar.map(g =>
          `<li><b>${g.dorsal ?? "·"}</b> ${esc(g.nombre)}</li>`).join("")}</ul>` : "";
    })()}

    <details class="desglose"><summary>Ver el texto que ha leído</summary>
      <pre class="texto-leido">${esc(L.texto)}</pre></details>`;
}

async function cargarOnceAdmin() {
  if (!S.adminJornada) return;
  S.onceCargado = S.adminJornada;
  const d = await API.rpc("api_jornada", { p_jornada: S.adminJornada, p_token: S.adminToken });
  if (d.ok) {
    S.adminOnce     = d.jornada.once_oficial || [];
    S.oncePropuesto = d.jornada.once_propuesto || null;
    S.onceFuente    = d.jornada.once_propuesto_fuente || null;
    S.onceIntento   = d.jornada.once_robot_intento || null;
    S.onceMotivo    = d.jornada.once_robot_motivo || null;
  }
  await pintarAdmin();
}

async function cargarConvAdmin() {
  if (!S.convJornada) return;
  S.convCargada = S.convJornada;
  const d = await API.rpc("api_jornada", { p_jornada: S.convJornada, p_token: S.adminToken });
  if (d.ok) {
    S.adminConv  = d.jornada.convocatoria || [];
    S.convFuente = d.jornada.convocatoria_fuente || null;
    S.convDesde  = d.jornada.convocatoria_en || null;
  }
  await pintarAdmin();
}

async function accionAdmin(fn, args, caja, exito) {
  const r = await API.rpc(fn, { p_token: S.adminToken, ...args });
  const el = $(caja);
  if (!r.ok) { if (el) el.innerHTML = aviso(r.error, "error"); return null; }
  if (el && exito) el.innerHTML = aviso(exito, "ok");
  return r;
}

/* --------------------------------------------------------------- eventos --- */

// La navegación la llevan los enlaces del menú: cambian el hash y eso dispara mostrar().
document.addEventListener("click", async ev => {
  if (ev.target.id === "cuenta") { ev.target.close(); return; }      // fuera de la hoja
  const t = ev.target.closest("button, #grafica g[role=button]");
  if (!t) return;

  try {
    // elegir jugador (mi alineación o once oficial del admin)
    if (t.dataset.elegir) {
      const id = Number(t.dataset.elegir);
      const admin = Boolean(t.closest("#v-admin"));
      const lista = admin ? S.adminOnce : S.picks;
      const i = lista.indexOf(id);
      if (i >= 0) lista.splice(i, 1);
      else if (lista.length < 11) { lista.push(id); S.nueva = id; }
      if (admin) await pintarAdmin(); else refrescarOnce();
      // la camiseta quitada del campo ya no existe, y en Admin se repinta todo:
      // el foco vuelve al mismo jugador, que si no con el teclado hay que bajar otra vez
      if (!t.isConnected) {
        if (!admin) irLinea(jug(id).posicion);
        const vuelve = $(`${admin ? "#selector-admin" : "#selector"} [data-elegir="${id}"]`);
        if (vuelve && !vuelve.disabled) vuelve.focus({ preventScroll: true });
      }
      return;
    }
    if (t.dataset.linea) { irLinea(t.dataset.linea); return; }      // las pestañas, o un hueco del campo
    if (t.id === "btn-repetir") {
      S.picks.push(...deUltimo());
      refrescarOnce();
      const no = S.ultimo.picks.filter(id => !S.picks.includes(id));
      if (S.picks.length < 11 && no.length) nota(`${enumerar(no.map(nombreJug))} no ${no.length === 1 ? "está disponible" : "están disponibles"}: elige a otro${no.length === 1 ? "" : "s"}.`);
      $("#btn-guardar")?.focus({ preventScroll: true });
      return;
    }
    if (t.id === "btn-vaciar" || t.id === "btn-deshacer") {
      S.picks = [...S.guardado];
      refrescarOnce();
      return;
    }
    if (t.dataset.jornada) {
      S.jornadaVer = Number(t.dataset.jornada);
      await pintarJornada();
      $(`[data-jornada="${t.dataset.jornada}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (t.dataset.foco) {
      S.foco = Number(t.dataset.foco);
      dibujarGrafica();
      // en el móvil la gráfica queda arriba, fuera de la vista: se sube hasta ella
      if (t.classList.contains("gen") && $("#grafica").getBoundingClientRect().bottom < 120) {
        scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
      return;
    }
    if ("soy" in t.dataset) {
      S.entrando = Number(t.dataset.soy) || null;
      S.solicitado = null;
      $("#v-alineacion").innerHTML = entrarHTML(jornadaActiva());   // sin esperas: si no, el móvil no abre el teclado
      ($("#inp-pin") || $(".nombres button")).focus();
      return;
    }
    if (t.id === "btn-yo") { abrirCuenta(); return; }
    if (t.id === "btn-cerrar-cuenta") { $("#cuenta").close(); return; }
    if (t.id === "btn-reintentar") { location.reload(); return; }

    // marcar convocados: sin tope de 11, y sin repintar toda la pantalla, que
    // aquí se dan muchos toques seguidos repasando la foto
    if (t.dataset.convocar) {
      const id = Number(t.dataset.convocar);
      const i = S.adminConv.indexOf(id);
      if (i >= 0) S.adminConv.splice(i, 1); else S.adminConv.push(id);
      t.setAttribute("aria-pressed", String(i < 0));
      const cuenta = $("#conv-cuenta");
      if (cuenta) cuenta.textContent = S.adminConv.length;
      const guardar = $("#btn-conv");
      if (guardar) guardar.disabled = S.adminConv.length < 11;
      return;
    }

    if (t.id === "btn-entrar")  { await conBoton(t, entrar); return; }
    if (t.id === "btn-resumen") { await conBoton(t, compartirResumen); return; }
    if (t.id === "btn-guardar") { await guardarAlineacion(); return; }

    // --- pedir entrar en la porra ---
    if (t.id === "btn-pedir-entrar") {
      S.pidiendo = true; S.solicitado = null;
      await pintarAlineacion(); return;
    }
    if (t.id === "btn-cancelar-solicitud") {
      S.pidiendo = false;
      await pintarAlineacion(); return;
    }
    if (t.id === "btn-solicitar") { await conBoton(t, solicitar); return; }

    // --- avisos por correo ---
    if (t.id === "btn-avisos") {
      const email = $("#inp-email").value.trim();
      // sin escribir nada solo se puede encender lo que ya hubiera guardado
      if (!email && !S.sesion.email_pista) {
        $("#msg-avisos").innerHTML = aviso("Escribe tu correo para que podamos avisarte.", "error");
        return;
      }
      await guardarAvisos({ p_email: email || null, p_avisos: true },
        r => `Listo. Te escribiremos a ${r.email_pista} con la convocatoria, si te falta la alineación y con los resultados de cada jornada.`);
      return;
    }
    if (t.id === "btn-avisos-on") {
      await guardarAvisos({ p_email: null, p_avisos: true }, () => "Avisos encendidos.");
      return;
    }
    if (t.id === "btn-avisos-no") {
      await guardarAvisos({ p_email: null, p_avisos: false }, () => "");
      $("#cuenta").close();
      nota("De acuerdo, no te avisamos. Si cambias de idea, toca tu nombre.");
      return;
    }
    if (t.id === "btn-avisos-off") {
      await guardarAvisos({ p_email: null, p_avisos: false },
        () => "Avisos apagados. Tu correo se queda guardado por si quieres volver a encenderlos.");
      return;
    }
    if (t.id === "btn-avisos-quitar") {
      if (!confirm("¿Borrar tu correo? Dejarás de recibir avisos y tendrás que volver a escribirlo si los quieres.")) return;
      await guardarAvisos({ p_email: "", p_avisos: false }, () => "Correo borrado.");
      return;
    }

    if (t.id === "btn-salir") {
      await API.rpc("api_logout", { p_token: S.token }).catch(() => {});
      S.token = null; S.sesion = null; S.jornadaMia = null; S.picks = []; S.guardado = [];
      S.entrando = null; S.ultimo = null; S.avisosVisto = false;
      localStorage.removeItem(CLAVE_SESION);
      $("#cuenta").close();
      history.replaceState(null, "", "#alineacion");
      await cargarEstado(); await mostrar("alineacion"); scrollTo(0, 0); return;
    }

    // --- admin ---
    if (t.id === "btn-admin-entrar") {
      await conBoton(t, async () => {
        const r = await API.rpc("api_admin_login", { p_pass: $("#adm-pass").value });
        if (!r.ok) { $("#msg-admin").innerHTML = aviso(r.error, "error"); $("#adm-pass").focus(); return; }
        S.adminToken = r.token; localStorage.setItem(CLAVE_ADMIN, r.token);
        await pintarAdmin();
      });
      return;
    }
    if (t.id === "btn-salir-admin") {
      await API.rpc("api_logout", { p_token: S.adminToken }).catch(() => {});
      S.adminToken = null; S.estadoAdm = null; S.adminOnce = []; S.adminConv = []; S.lecturaFoto = null;
      localStorage.removeItem(CLAVE_ADMIN);
      await pintarAdmin(); return;
    }
    if (t.dataset.ir) {                           // de «necesita tu atención» a su apartado
      S.abiertas.add(t.dataset.ir);
      const once = Number(t.dataset.once);
      if (once && once !== S.adminJornada) elegirOnceAdmin(once);
      await pintarAdmin();
      const sec = $(`[data-sec="${t.dataset.ir}"]`);
      $("summary", sec).focus({ preventScroll: true });
      sec.scrollIntoView({ block: "start" });
      return;
    }
    if (t.dataset.editarJornada) {
      S.adminEditando = (S.estadoAdm.jornadas || []).find(j => j.id === Number(t.dataset.editarJornada));
      await pintarAdmin();
      $("#adm-kick").focus({ preventScroll: true });
      $("#form-jornada").scrollIntoView({ block: "start" });
      return;
    }
    if (t.id === "btn-cancelar-jornada") { S.adminEditando = null; await pintarAdmin(); return; }

    if (t.id === "btn-jornada") {
      await conBoton(t, async () => {
        const kick = $("#adm-kick").value;
        if (!kick) {
          $("#msg-jornada").innerHTML = aviso("Falta el día y la hora del partido.", "error");
          $("#adm-kick").focus();
          return;
        }
        const r = await accionAdmin("api_admin_jornada", {
          p_id: S.adminEditando?.id ?? null,
          p_numero: Number($("#adm-num").value),
          p_rival: $("#adm-rival").value,
          p_en_casa: $("#adm-casa").value === "1",
          p_kickoff: new Date(kick).toISOString(),
          p_minutos_antes: Number($("#adm-antes").value || 60),
          p_hora_confirmada: $("#adm-confirmada").checked
        }, "#msg-jornada");
        if (r) { S.adminEditando = null; await cargarEstado(); await pintarAdmin(); }
      });
      return;
    }
    if (t.dataset.prorrogar) {
      const r = await accionAdmin("api_admin_prorrogar",
        { p_jornada: Number(t.dataset.prorrogar), p_minutos: Number(t.dataset.min) }, "#msg-jornada");
      if (r) { await cargarEstado(); await pintarAdmin(); }
      return;
    }
    // --- convocatoria ---
    if (t.id === "btn-analizar") {
      const foto = $("#adm-foto").files?.[0];
      const caja = $("#msg-conv");
      if (!foto) { caja.innerHTML = aviso("Elige primero la foto de la convocatoria.", "error"); return; }
      t.disabled = true;
      try {
        const lectura = await CONVOCATORIA.analizarFoto(
          foto,
          jugadores(true).filter(g => g.activo !== false),
          paso => { caja.innerHTML = aviso(`Leyendo la foto: ${paso}`); }
        );
        S.lecturaFoto = lectura;
        // lo leído se suma a lo que ya hubiera marcado, no lo sustituye
        lectura.convocados.forEach(id => { if (!S.adminConv.includes(id)) S.adminConv.push(id); });
        await pintarAdmin();
      } catch (e) {
        caja.innerHTML = aviso(e.message, "error");
        t.disabled = false;
      }
      return;
    }
    if (t.dataset.convEs) {                       // «¿es este?» de una línea dudosa
      const id = Number(t.dataset.convEs);
      if (!S.adminConv.includes(id)) S.adminConv.push(id);
      S.lecturaFoto.sinReconocer.splice(Number(t.dataset.linea), 1);
      S.lecturaFoto.detalles.push({ jugador_id: id, nombre: nombreJug(id), dorsal: jug(id)?.dorsal });
      await pintarAdmin();
      return;
    }
    if (t.dataset.convAlta) {                     // dar de alta a un canterano
      const linea = S.lecturaFoto.sinReconocer[Number(t.dataset.convAlta)];
      // El dorsal de la foto se lee mal a menudo. Si el que ha salido ya lo
      // lleva otro, se da de alta sin dorsal antes que pisárselo a nadie.
      const duena = linea.dorsal == null ? null
        : jugadores(true).find(g => g.dorsal === linea.dorsal);
      const r = await accionAdmin("api_admin_jugador", {
        p_id: null, p_dorsal: duena ? null : linea.dorsal, p_nombre: linea.nombre,
        p_posicion: $(".conv-pos", t.closest("tr")).value, p_activo: true
      }, "#msg-conv");
      if (r) {
        if (r.id) S.adminConv.push(r.id);
        S.lecturaFoto.sinReconocer.splice(Number(t.dataset.convAlta), 1);
        await cargarEstado();
        await pintarAdmin();
        $("#msg-conv").innerHTML = aviso(
          `${linea.nombre} añadido a la plantilla y marcado como convocado.`
          + (duena
            ? ` Se ha quedado sin dorsal: el ${linea.dorsal} que se leyó en la foto ya lo lleva ${duena.nombre}, así que ponle el suyo en la tabla de Plantilla.`
            : " Repasa su posición en la tabla de Plantilla: solo sirve para dibujar el campo."),
          duena ? "" : "ok");
      }
      return;
    }
    if (t.id === "btn-conv") {
      await conBoton(t, async () => {
      const r = await accionAdmin("api_admin_convocatoria",
        { p_jornada: S.convJornada, p_jugadores: S.adminConv }, "#msg-conv");
      if (r) {
        S.lecturaFoto = null;
        await cargarEstado();
        await pintarAdmin();
        $("#msg-conv").innerHTML = aviso(
          `Convocatoria guardada: ${r.jugadores} jugadores. A partir de ahora solo se puede alinear a ellos.`
          + (r.afectadas
            ? ` ${r.afectadas} ${r.afectadas === 1 ? "alineación ya enviada tiene" : "alineaciones ya enviadas tienen"} algún jugador sin convocar:`
              + ` siguen contando tal cual, pero esos jugadores no pueden acertar. La web se lo avisa a cada uno al entrar.`
            : ""),
          r.afectadas ? "" : "ok");
      }
      });
      return;
    }
    if (t.id === "btn-conv-quitar") {
      if (!confirm("¿Quitar la convocatoria de esta jornada? Se podrá volver a alinear a toda la plantilla.")) return;
      const r = await accionAdmin("api_admin_convocatoria",
        { p_jornada: S.convJornada, p_jugadores: null }, "#msg-conv");
      if (r) {
        S.adminConv = []; S.lecturaFoto = null;
        await cargarEstado(); await pintarAdmin();
        $("#msg-conv").innerHTML = aviso("Convocatoria retirada: vuelve a valer toda la plantilla.", "ok");
      }
      return;
    }

    if (t.id === "btn-usar-propuesta") {
      S.adminOnce = [...S.oncePropuesto];
      await pintarAdmin();
      $("#msg-once").innerHTML = aviso("Once cargado en el campo. Repásalo y dale a «Guardar once oficial» para que cuente.");
      return;
    }
    if (t.id === "btn-once") {
      await conBoton(t, async () => {
        const r = await accionAdmin("api_admin_once",
          { p_jornada: S.adminJornada, p_picks: S.adminOnce }, "#msg-once", "Once oficial guardado. Ya están calculadas las puntuaciones.");
        if (r) { S.oncePropuesto = null; S.onceFuente = null; await cargarEstado(); }
      });
      return;
    }
    if (t.id === "btn-despublicar") {
      if (!confirm("¿Quitar el once oficial de esta jornada? Se dejará de puntuar hasta que lo vuelvas a marcar.")) return;
      const r = await accionAdmin("api_admin_once", { p_jornada: S.adminJornada, p_picks: null }, "#msg-once", "Once oficial retirado.");
      if (r) { S.adminOnce = []; await cargarEstado(); await pintarAdmin(); }
      return;
    }
    // --- solicitudes para entrar ---
    if (t.dataset.solicitud) {
      const aprobar = t.dataset.aprobar === "1";
      const nombre = t.dataset.nombre;
      if (!confirm(aprobar
        ? `¿Aprobar a ${nombre}? Podrá entrar con el PIN que eligió y jugará desde la próxima jornada.`
        : `¿Rechazar la solicitud de ${nombre}? Se le borran el PIN y el correo que puso.`)) return;

      const r = await accionAdmin("api_admin_solicitud",
        { p_id: Number(t.dataset.solicitud), p_aprobar: aprobar }, "#msg-solicitudes");
      if (r) {
        await cargarEstado();
        await pintarAdmin();
        $("#msg-solicitudes").innerHTML = aviso(aprobar
          ? `${nombre} ya es participante. Avísale de que puede entrar con su nombre y su PIN.`
          : `Solicitud de ${nombre} rechazada.`, aprobar ? "ok" : "");
      }
      return;
    }
    if (t.id === "btn-avisar-a") {
      const id = $("#sel-avisar-a").value;
      const r = await accionAdmin("api_admin_avisar_a",
        { p_participante: id ? Number(id) : null }, "#msg-solicitudes");
      if (r) {
        await pintarAdmin();
        $("#msg-solicitudes").innerHTML = aviso(id
          ? "Guardado. Ahí llegarán los avisos de las solicitudes nuevas."
          : "Guardado: no se avisa a nadie por correo de las solicitudes nuevas.", "ok");
      }
      return;
    }

    if (t.dataset.resetPin) {
      if (!confirm(`¿Reiniciar el PIN de ${t.dataset.nombre}? La próxima vez que entre elegirá uno nuevo.`)) return;
      const r = await accionAdmin("api_admin_reset_pin", { p_participante: Number(t.dataset.resetPin) }, "#msg-part", "PIN reiniciado.");
      if (r) await pintarAdmin();
      return;
    }
    if (t.id === "btn-part") {
      const r = await accionAdmin("api_admin_participante",
        { p_id: null, p_nombre: $("#adm-part").value, p_activo: true }, "#msg-part", "Participante añadido.");
      if (r) { await cargarEstado(); await pintarAdmin(); }
      return;
    }
    if (t.dataset.guardarJugador) {
      const fila = t.closest("[data-jugador]");
      const r = await accionAdmin("api_admin_jugador", {
        p_id: Number(t.dataset.guardarJugador),
        p_dorsal: $(".j-dorsal", fila).value === "" ? null : Number($(".j-dorsal", fila).value),
        p_nombre: $(".j-nombre", fila).value,
        p_posicion: $(".j-pos", fila).value,
        p_pos1: $(".j-pos1", fila).value || null,
        p_pos2: $(".j-pos2", fila).value || null,
        p_activo: $(".j-activo", fila).checked
      }, "#msg-jug");
      // en el propio botón: el mensaje queda al final de una lista larga y no se ve
      if (r) { $("#msg-jug").innerHTML = ""; t.textContent = "Guardado"; await cargarEstado(); }
      return;
    }
    if (t.id === "btn-jugador") {
      const r = await accionAdmin("api_admin_jugador", {
        p_id: null,
        p_dorsal: $("#adm-jd").value === "" ? null : Number($("#adm-jd").value),
        p_nombre: $("#adm-jn").value,
        p_posicion: $("#adm-jp").value,
        p_pos1: $("#adm-jp1").value || null,
        p_pos2: $("#adm-jp2").value || null,
        p_activo: true
      }, "#msg-jug", "Jugador añadido.");
      if (r) { await cargarEstado(); await pintarAdmin(); }
      return;
    }
  } catch (e) {
    alert(e.message);
  }
});

// Cambiar de jornada en «Once inicial»: lo de la anterior se olvida y se vuelve a pedir.
function elegirOnceAdmin(id) {
  S.adminJornada = id;
  S.adminOnce = [];
  S.oncePropuesto = null;
  S.onceFuente = null;
  S.onceCargado = null;
}

// Qué apartados de Admin están desplegados. 'toggle' no burbujea: hay que cazarlo al bajar.
document.addEventListener("toggle", ev => {
  const sec = ev.target.dataset?.sec;
  if (sec) S.abiertas[ev.target.open ? "add" : "delete"](sec);
}, true);

document.addEventListener("change", async ev => {
  if (ev.target.id === "adm-sel-jornada") {
    elegirOnceAdmin(Number(ev.target.value));
    await pintarAdmin();
  }
  // un portero no tiene más sitio que la portería
  const lin = ev.target.closest(".j-pos, #adm-jp");
  if (lin) {
    const caja = lin.closest(".ficha-jug, .campos");
    for (const s of caja.querySelectorAll(".j-pos1, .j-pos2, #adm-jp1, #adm-jp2")) s.disabled = lin.value === "POR";
  }
  if (ev.target.id === "adm-sel-conv") {
    S.convJornada = Number(ev.target.value);
    S.adminConv = [];
    S.lecturaFoto = null;
    S.convCargada = null;
    S.convFuente = null;
    S.convDesde = null;
    await pintarAdmin();
  }
});

// con el PIN ya puesto otras veces, el cuarto número entra solo
document.addEventListener("input", ev => {
  if (ev.target.id === "inp-pin" && "solo" in ev.target.dataset && ev.target.value.length === 4) {
    entrar().catch(e => alert(e.message));
  }
});

document.addEventListener("keydown", ev => {
  if (ev.key === "Enter" && ev.target.id === "inp-pin") entrar().catch(e => alert(e.message));
  if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches?.("#grafica g")) {
    ev.preventDefault();
    ev.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  }
  if (ev.key === "Enter" && ev.target.id === "inp-email") $("#btn-avisos")?.click();
  if (ev.key === "Enter" && ev.target.id === "adm-pass") $("#btn-admin-entrar")?.click();
});

/* -------------------------------------------------------------- navegación --- */

const VISTAS = ["alineacion", "jornada", "general", "admin"];

// Admin no tiene pestaña: se llega desde tu nombre (o desde la pantalla de entrar).
function activar(vista) {
  if (!VISTAS.includes(vista)) vista = "alineacion";
  VISTAS.forEach(v => {
    $(`#v-${v}`).classList.toggle("activa", v === vista);
    const enlace = $(`nav a[data-vista="${v}"]`);
    if (!enlace) return;
    enlace.classList.toggle("activa", v === vista);
    if (v === vista) enlace.setAttribute("aria-current", "page");
    else enlace.removeAttribute("aria-current");
  });
  return vista;
}

async function mostrar(vista) {
  vista = activar(vista);
  try {
    if (vista === "alineacion") await pintarAlineacion();
    if (vista === "jornada")    await pintarJornada();
    if (vista === "general")    await pintarGeneral();
    if (vista === "admin")      await pintarAdmin();
  } catch (e) {
    $(`#v-${vista}`).innerHTML = pantalla("", aviso(e.message, "error"));
  }
}

window.addEventListener("hashchange", () => {
  const h = location.hash.slice(1);
  if (h === "contenido") return;   // el enlace de saltar al contenido, no una pestaña
  if ($("#cuenta").open) $("#cuenta").close();
  nota("");
  mostrar(h);
  scrollTo(0, 0);
});

/* Si has tocado el once y no lo has guardado, el navegador pregunta antes de
   cerrar la pestaña. Solo cuando hay algo que guardar de verdad: con el plazo
   cerrado no existe el banquillo. */
window.addEventListener("beforeunload", ev => {
  if (!$("#selector") || !onceCambiado()) return;
  ev.preventDefault();
  ev.returnValue = "";
});

/* la cuenta atrás, y recarga automática justo al cumplirse el plazo */
const estadoCierre = new Map();   // cierre -> estaba cerrado en el tic anterior

setInterval(() => {
  let acaba_de_cerrar = false;
  $$("[data-cierre]").forEach(el => {
    const { texto, clase } = cuenta(el.dataset.cierre), b = $("b", el);
    if (b.textContent !== texto) b.textContent = texto;
    el.className = `reloj ${clase}`;
    const cerrado = clase === "cerrada";
    if (estadoCierre.get(el.dataset.cierre) === false && cerrado) acaba_de_cerrar = true;
    estadoCierre.set(el.dataset.cierre, cerrado);
  });
  if (acaba_de_cerrar) {
    S.jornadaMia = null;
    const actual = VISTAS.find(v => $(`#v-${v}`).classList.contains("activa")) || "alineacion";
    cargarEstado().then(() => mostrar(actual));
  }
}, 1000);

/* ------------------------------------------------------------------ inicio --- */

(async function inicio() {
  // la pantalla que toca, ya con su «Cargando…»: antes se quedaba en blanco
  const vista = activar(location.hash.slice(1));
  $(`#v-${vista}`).innerHTML = cargandoHTML();
  try {
    if (API.configurado()) await cargarEstado();
  } catch (e) {
    $(`#v-${vista}`).innerHTML = pantalla(`<h1 class="vs">No se ha podido conectar</h1>`,
      `<div>${aviso(e.message, "error")}<div class="botones"><button class="principal" id="btn-reintentar">Volver a intentarlo</button></div></div>`);
    return;
  }
  await mostrar(vista);
})();
