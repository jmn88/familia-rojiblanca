/* Familia Rojiblanca 26/27 — interfaz.
   El servidor es quien manda: aquí solo se pinta. El PIN y la hora de cierre se
   comprueban en la base de datos, así que tocar esta página no sirve de nada. */

const S = {
  token:      localStorage.getItem("fr_token") || null,
  adminToken: localStorage.getItem("fr_admin") || null,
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
  filtro:     "",     // posición que enseña el banquillo ("" = todos)
  nueva:      null,   // la camiseta recién puesta, para que caiga al campo una sola vez
  entrando:   null,   // el nombre tocado en la pantalla de entrar
  abiertas:   new Set() // apartados de Admin desplegados, que cada repintado los cerraría
};

const POSICIONES = [["POR", "Porteros"], ["DEF", "Defensas"], ["MED", "Centrocampistas"], ["DEL", "Delanteros"]];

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
// el tic de cada segundo, que solo cambia lo de dentro.
function cuenta(cierre) {
  const ms = new Date(cierre).getTime() - ahora().getTime();
  if (ms <= 0) return { clase: "cerrada", html: "Plazo cerrado" };
  const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24,
        m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
  const partes = [[h, h === 1 ? "hora" : "horas"], [m, "min"], [s, "seg"]];
  if (d) partes.unshift([d, d === 1 ? "día" : "días"]);
  return {
    clase: ms < 36e5 ? "urgente" : "",
    html: partes.map(([n, t]) => `<div><b>${String(n).padStart(2, "0")}</b>${t}</div>`).join("")
  };
}
function relojHTML(cierre) {
  const { clase, html } = cuenta(cierre);
  return `<div class="reloj ${clase}" role="timer" aria-label="Tiempo hasta el cierre" data-cierre="${cierre}">${html}</div>`;
}

// <input type="datetime-local"> quiere la hora del reloj del propio móvil
function paraInputFecha(iso) {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function aviso(texto, tipo = "") {
  return texto ? `<div class="aviso ${tipo}">${esc(texto)}</div>` : "";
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

// el partido en grande, con el de casa arriba
function partidoHTML(j) {
  const rival = esc(j.rival);
  return `<p class="sobre">Jornada ${j.numero}, ${cuandoHTML(j)}</p>
    <h1 class="vs">${j.en_casa ? `Sevilla<br>${rival}` : `${rival}<br>Sevilla`}</h1>`;
}

const inicial = nombre => `<span class="inicial" aria-hidden="true">${esc(nombre.trim()[0] || "·")}</span>`;
const marcaTu = id => id === S.sesion?.participante_id ? `<span class="tu">tú</span>` : "";

function baremoHTML() {
  return `<div><h2>Cómo se puntúa</h2><div class="baremo">${
    [["11", 100], ["10", 50], ["9", 25], ["8", 10], ["7", 5], ["6", 1], ["5 o menos", 0]]
      .map(([a, p]) => `<div><b>${p}</b>con ${a}</div>`).join("")}</div>
    <p class="cuando sub">Puntos según los aciertos de tu once.</p></div>`;
}

/* ------------------------------------------------------------------ campo --- */

// La camiseta. tipo: "" llena; "vacia" solo el contorno (falló, o no puede
// acertar); "hueco" a trazos, para el sitio que queda por llenar.
function camisetaSVG(dorsal, posicion, tipo = "") {
  const portero = posicion === "POR";
  const tinta = tipo ? "#fff" : portero ? "#1f1114" : "#c4102c";
  const forma = "M18 4 6 9 1 22l9 4 4-5v26h26V21l4 5 9-4-5-13-12-5q-9 8-18 0Z";
  return `<svg class="cam" viewBox="0 0 54 50" aria-hidden="true">${tipo
    ? `<path d="${forma}" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"${tipo === "hueco" ? ` stroke-dasharray="4 4"` : ""}/>`
    : `<path d="${forma}" fill="${portero ? "#f4b934" : "#fff"}"/>
       <path d="M34 5v42h6V21l4 5 9-4-5-13-12-5Z" fill="#1f1114" opacity=".09"/>
       <path d="M18 4q9 8 18 0M1.8 20l9 4M52.2 20l-9 4" fill="none" stroke="${tinta}" stroke-width="3"/>`}
    <text x="27" y="36" fill="${tinta}">${tipo === "hueco" ? "+" : dorsal ?? "·"}</text></svg>`;
}

const PUESTO = { POR: "Portero", DEF: "Defensa", MED: "Medio", DEL: "Delantero" };

const enX = x => `style="--x:${+(x * 100).toFixed(2)}"`;

/* El once sobre el campo. Dónde va cada uno lo decide CAMPO (campo.js).
   'fuera'  son los que se dibujan en hueco y tachados: los que se han quedado sin
            convocar (siguen en la alineación, pero no pueden acertar) o, con la
            jornada puntuada, los que se fallaron.
   'tocar'  convierte cada camiseta en un botón que la quita.
   'huecos' enseña dónde faltan jugadores; al tocar uno se filtra el banquillo
            por esa posición. Es solo una ayuda: no se obliga a ninguna táctica. */
function campoHTML(ids, { fuera = [], tocar = false, huecos = false, mini = false } = {}) {
  const js = (ids || []).map(jug).filter(Boolean);
  return `<div class="campo${mini ? " mini" : ""}">${CAMPO.colocar(js, huecos && js.length < 11).map(fila =>
    `<div class="linea">${fila.map(({ j, hueco: p, x }) => {
      if (p) return `<button type="button" class="ficha" ${enX(x)} data-hueco="${p}" aria-label="Elegir ${PUESTO[p].toLowerCase()}">${camisetaSVG("", p, "hueco")}<span>${PUESTO[p]}</span></button>`;
      const no = fuera.includes(j.id);
      const clase = `ficha${no ? " fuera" : ""}${tocar && S.nueva === j.id ? " nueva" : ""}`;
      const dentro = `${camisetaSVG(j.dorsal, j.posicion, no ? "vacia" : "")}<span>${esc(j.nombre)}</span>`;
      return tocar
        ? `<button type="button" class="${clase}" ${enX(x)} data-elegir="${j.id}" aria-label="Quitar a ${esc(j.nombre)}">${dentro}</button>`
        : `<div class="${clase}" ${enX(x)}>${dentro}</div>`;
    }).join("")}</div>`).join("")}</div>`;
}

// Un campo vacío, de adorno: en el ordenador llena el escenario cuando no hay
// ningún once que enseñar. En el móvil no sale.
function campoAdornoHTML() {
  const nadie = ["DC", "EI", "MP", "ED", "MC", "MC", "LI", "DFC", "DFC", "LD"].map(pos1 => ({ pos1 }));
  return `<div class="solo-ancho" aria-hidden="true"><div class="campo">${CAMPO.colocar([...nadie, { posicion: "POR" }]).map(fila =>
    `<div class="linea">${fila.map(({ x }) => `<div class="ficha" ${enX(x)}>${camisetaSVG("", "", "vacia")}</div>`).join("")}</div>`).join("")}</div></div>`;
}

/* -------------------------------------------------------------- banquillo --- */

/* Los jugadores para elegir el once. Con convocatoria, los que no están en ella
   salen apagados: se siguen viendo (así se sabe quién se ha quedado fuera) pero
   no se pueden elegir. Si alguien ya los tenía puestos de antes, sí puede
   quitarlos — lo contrario sería dejarle atrapado con un once inválido. */
function selectorHTML(seleccion, { admin = false, convocatoria = null, filtro = "" } = {}) {
  // Al que ha dejado el club no se le ofrece, pero si alguien ya lo tenía
  // puesto sí sale: si no, se queda con once elegidos y sin poder quitar al
  // que sobra. En cuanto lo quita, desaparece de la lista.
  const lista = jugadores(admin).filter(j => (j.activo !== false || seleccion.includes(j.id))
    && (!filtro || j.posicion === filtro));
  const lleno = seleccion.length >= 11;
  return `<div class="banquillo">${POSICIONES.flatMap(([cod]) => lista.filter(j => j.posicion === cod)).map(j => {
    const puesto = seleccion.includes(j.id);
    const baja = j.activo === false;
    const fuera = baja || (Boolean(convocatoria) && !convocatoria.includes(j.id));
    return `<button type="button" class="jug${fuera ? " fuera" : ""}" data-elegir="${j.id}"
              aria-pressed="${puesto}" ${!puesto && (lleno || fuera) ? "disabled" : ""}
              ${baja ? 'title="Ya no está en la plantilla"' : fuera ? 'title="No está en la convocatoria"' : ""}>
              ${camisetaSVG(j.dorsal, j.posicion)}<span>${esc(j.nombre)}</span></button>`;
  }).join("")}</div>`;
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
  if (!S.sesion && S.token) { S.token = null; localStorage.removeItem("fr_token"); }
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
      `<p>El administrador puede añadir la primera desde la pestaña Admin.</p>${cuentaHTML()}`);
    return;
  }

  if (S.jornadaMia !== j.id) {
    v.innerHTML = cargandoHTML();
    const d = await API.rpc("api_jornada", { p_jornada: j.id, p_token: S.token });
    const mia = (d.filas || []).find(f => f.participante_id === S.sesion.participante_id);
    S.guardado = mia?.picks || [];
    S.picks = [...S.guardado];
    S.jornadaMia = j.id;
  }

  // El plazo se cierra por la hora, pero también en cuanto se conoce el once
  // (aunque sea solo la propuesta del robot, sin confirmar todavía): el club a
  // veces lo publica minutos antes del cierre normal, y no tiene sentido
  // seguir dejando cambiar el once sabiendo ya quién sale de inicio. Lo
  // comprueba la base de datos igual: esto es solo para no ofrecer un botón
  // que el servidor va a rechazar.
  const cerradaPorHora = ahora() >= new Date(j.cierre);
  const cerrada = cerradaPorHora || Boolean(j.publicada || j.tiene_propuesta);
  const cambiado = JSON.stringify([...S.picks].sort()) !== JSON.stringify([...S.guardado].sort());

  // La convocatoria puede llegar después de que alguien haya enviado su once.
  // A nadie se le borra nada: se le avisa de a quién tiene que cambiar.
  // Y lo mismo con un traspaso: al que se vende se le quita de la plantilla, y
  // puede haber quien ya lo tuviera puesto. Sin esto se quedaría atrapado, con
  // once elegidos y sin poder quitar al que sobra, porque el banquillo ya no lo
  // enseña.
  const conv   = j.convocatoria && j.convocatoria.length ? j.convocatoria : null;
  const bajas  = S.picks.filter(id => jug(id)?.activo === false);
  const noConv = conv ? S.picks.filter(id => !conv.includes(id) && !bajas.includes(id)) : [];
  const sobran = bajas.concat(noConv);

  const n = S.picks.length, faltan = 11 - n;
  const listo = !faltan && cambiado && !sobran.length;

  const plazo = !cerrada
    ? `${relojHTML(j.cierre)}
       <p class="sub">Para enviar, hasta las ${hora(j.cierre)}, o antes si se conoce el once.</p>`
    : cerradaPorHora ? relojHTML(j.cierre)
    // aquí no va el reloj: seguiría contando y parecería que aún hay tiempo
    : `<p class="reloj cerrada">Plazo cerrado</p>
       <p class="sub">Ya se conoce el once del Sevilla. Las alineaciones de todos se ven a las ${hora(j.cierre)}.</p>`;

  const elegir = `<div>
      <h2>${S.guardado.length ? "Tu once" : "Elige tu once"}</h2>
      <p class="cuando sub">${S.guardado.length
        ? "Está enviado. Puedes cambiarlo hasta el cierre: vale lo último que guardes."
        : "Toca once jugadores. Podrás cambiarlos hasta el cierre."}
        ${conv ? "Los tachados no están convocados." : ""}</p>
      <div class="filtro" role="group" aria-label="Filtrar por posición">${[["", "Todos"], ...POSICIONES].map(([c, t]) =>
        `<button type="button" data-filtro="${c}" aria-pressed="${S.filtro === c}">${c === "MED" ? "Medios" : t}</button>`).join("")}</div>
      <div id="selector">${selectorHTML(S.picks, { convocatoria: conv, filtro: S.filtro })}</div>
      <div class="barra">
        <div id="mensaje-guardar" aria-live="polite"></div>
        <p class="contador"><b>${n}/11</b>${faltan ? `falta${faltan > 1 ? "n" : ""} ${faltan}` : cambiado ? "sin enviar" : "enviado"}</p>
        <button class="principal" id="btn-guardar" ${listo ? "" : "disabled"}>${
          faltan ? "Completa tu once"
          : sobran.length ? "Cambia a los tachados"
          : !cambiado ? "Once enviado"
          : S.guardado.length ? "Guardar los cambios" : "Enviar mi once"}</button>
      </div>
    </div>`;

  const nombres = ids => esc(enumerar(ids.map(nombreJug)));
  const avisos = cerrada ? "" : [
    sinHora(j) ? `<div class="aviso">LaLiga aún no ha fijado la hora: la que ves es orientativa, y el cierre se moverá con ella.</div>` : "",
    j.prorrogada ? `<div class="aviso">El administrador ha prorrogado el plazo.</div>` : "",
    bajas.length ? `<div class="aviso ojo"><b>${nombres(bajas)}</b> ya no ${bajas.length === 1 ? "está" : "están"} en la plantilla del Sevilla, así que no puede${bajas.length === 1 ? "" : "n"} acertar. Toca su camiseta en el campo y elige a otro.</div>` : "",
    noConv.length ? `<div class="aviso ojo"><b>${nombres(noConv)}</b> no ${noConv.length === 1 ? "está convocado" : "están convocados"}, así que no puede${noConv.length === 1 ? "" : "n"} acertar. ${S.guardado.length
      ? "Lo que enviaste cuenta igual, pero te interesa cambiarlo antes del cierre." : "Elige a otro."}</div>` : ""
  ].join("");

  // la primera vez que entras, la pregunta de los avisos va arriba del todo;
  // después vive al final, junto a la salida de sesión
  const preguntar = !S.sesion.avisos_preguntado;

  v.innerHTML = pantalla(
    partidoHTML(j) + plazo + (S.picks.length || !cerrada
      ? campoHTML(S.picks, { fuera: sobran, tocar: !cerrada, huecos: !cerrada })
      : campoAdornoHTML()),
    `${preguntar ? avisosHTML() : ""}
     ${avisos ? `<div>${avisos}</div>` : ""}
     ${cerrada
       ? `<div><h2>${S.guardado.length ? "Tu once está dentro" : "Esta vez no enviaste once"}</h2>
           <p class="cuando sub">${cerradaPorHora
             ? `Ya puedes ver el de todos en <a href="#jornada">Jornada</a>.`
             : "Ya no se admiten envíos ni cambios."}</p></div>`
       : elegir}
     ${baremoHTML()}
     ${cuentaHTML(!preguntar)}`);
  S.nueva = null;
}

// lo tuyo: los avisos y la salida. Aquí lleva el botón con tu nombre.
function cuentaHTML(conAvisos = true) {
  return `<div id="cuenta" class="suelto">
    ${conAvisos ? avisosHTML() : ""}
    <p><button class="enlace" id="btn-salir">Salir de la sesión de ${esc(S.sesion.nombre)}</button></p></div>`;
}

/* Avisos por correo. La primera vez que entras se te pregunta arriba del todo;
   una vez contestado (sea que sí o que no), se queda abajo para poder cambiarlo
   cuando quieras.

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
    <h2>${primera ? "¿Te avisamos por correo?" : "Avisos por correo"}</h2>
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
  await pintarAlineacion();
  const caja = $("#msg-avisos");
  if (caja) caja.innerHTML = aviso(exito(r), "ok");
  $(".interruptor")?.focus({ preventScroll: true });
}

function entrarHTML(j) {
  const escenario = (j ? partidoHTML(j) + relojHTML(j.cierre) : `<h1 class="vs">Familia Rojiblanca</h1>`)
    + campoAdornoHTML();
  if (S.pidiendo) return pantalla(escenario, solicitarHTML());

  const ps = S.estado?.participantes || [];
  const yo = ps.find(p => p.id === S.entrando);
  return pantalla(escenario, `
    <div><h2>¿Quién eres?</h2>
      ${S.solicitado ? `<div class="sub">${aviso(S.solicitado, "ok")}</div>` : ""}
      <div class="nombres">${ps.map(p =>
        `<button type="button" data-soy="${p.id}" data-pin="${p.tiene_pin ? 1 : ""}" aria-pressed="${p.id === S.entrando}">
          ${inicial(p.nombre)}${esc(p.nombre)}${p.tiene_pin ? "" : "<small>primera vez</small>"}</button>`).join("")}</div>
      <label for="inp-pin" id="rotulo-pin" style="margin-top:24px">${rotuloPin(!yo || yo.tiene_pin)}</label>
      <input id="inp-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off">
      <div id="mensaje-login" class="sub" aria-live="polite"></div>
      <div class="botones"><button class="principal ancho" id="btn-entrar">Entrar</button></div></div>
    <div class="fila"><div><b>¿No estás en la lista?</b><p class="cuando">Pide entrar y Jesús lo aprueba.</p></div>
      <button id="btn-pedir-entrar">Pedir entrar</button></div>
    ${baremoHTML()}`);
}
const rotuloPin = tiene => tiene ? "Tu PIN de 4 dígitos" : "Elige un PIN de 4 dígitos: será el tuyo";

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

async function entrar() {
  const caja = $("#mensaje-login");
  const id = S.entrando;
  const pin = $("#inp-pin").value.trim();
  if (!id) { caja.innerHTML = aviso("Toca primero tu nombre.", "error"); $("[data-soy]")?.focus(); return; }
  if (!/^\d{4}$/.test(pin)) { caja.innerHTML = aviso("El PIN son 4 dígitos.", "error"); $("#inp-pin").focus(); return; }

  const r = await API.rpc("api_login", { p_participante: id, p_pin: pin });
  if (!r.ok) { caja.innerHTML = aviso(r.error, "error"); $("#inp-pin").focus(); return; }

  S.token = r.token;
  localStorage.setItem("fr_token", r.token);
  S.jornadaMia = null;
  S.solicitado = null;
  await cargarEstado();
  await pintarAlineacion();
  scrollTo(0, 0);
}

async function guardarAlineacion() {
  const btn = $("#btn-guardar");
  btn.disabled = true;
  let r;
  try {
    r = await API.rpc("api_guardar", { p_token: S.token, p_jornada: S.jornadaMia, p_picks: S.picks });
  } catch (e) { btn.disabled = false; throw e; }
  if (!r.ok) {
    if (/cerrado/i.test(r.error)) { await cargarEstado(); S.jornadaMia = null; await pintarAlineacion(); return; }
    $("#mensaje-guardar").innerHTML = aviso(r.error, "error");
    btn.disabled = false;
    return;
  }
  S.guardado = [...S.picks];
  await pintarAlineacion();          // y el mensaje después, que si no se pierde
  $("#mensaje-guardar").innerHTML = aviso(`Once guardado a las ${hora(r.guardada_en)}. Puedes cambiarlo hasta el cierre.`, "ok");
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

  const tira = `<div class="tira" role="group" aria-label="Jornadas">${js.map(j =>
    `<button type="button" data-jornada="${j.id}" aria-pressed="${j.id === pedida}" aria-label="Jornada ${j.numero}, ${rotulo(j)}">J${j.numero}</button>`).join("")}</div>`;
  if (!d.ok) { v.innerHTML = pantalla(tira, aviso(d.error, "error")); return; }
  S.jornadaDatos = d;

  const j = d.jornada, filas = d.filas || [];
  const mia = filas.find(f => f.participante_id === S.sesion?.participante_id);
  // hasta que haya once oficial, en el escenario va el tuyo
  const miCampo = mia?.picks
    ? `<p class="sub" style="margin-top:18px">Tu once</p>${campoHTML(mia.picks)}` : campoAdornoHTML();
  let escenario, hoja;

  if (!j.cerrada) {
    const enviados = filas.filter(f => f.participo).length;
    escenario = `${partidoHTML(j)}${relojHTML(j.cierre)}
      <p class="sub">Al cerrarse el plazo se descubren todos los onces a la vez.</p>${miCampo}`;
    hoja = `<div><h2>Han enviado ${enviados} de ${filas.length}</h2>
      <ul class="enviados">${filas.map(f => `<li class="${f.participo ? "" : "falta"}">${inicial(f.nombre)}
        <div>${esc(f.nombre)}${marcaTu(f.participante_id)}</div><span>${f.participo ? "Enviado" : "Pendiente"}</span></li>`).join("")}</ul></div>`;
  } else if (!j.publicada) {
    escenario = `${partidoHTML(j)}<p class="sub" style="font-size:18px">Falta el once oficial. En cuanto se conozca salen aquí los aciertos y los puntos.</p>${miCampo}`;
    hoja = `<div><h2>Los onces</h2><p class="cuando sub">Toca un nombre para ver el suyo.</p>
      <div class="lista" style="margin-top:14px">${filas.map(f => filaJornadaHTML(f, null)).join("")}</div></div>`;
  } else {
    const conPuntos = puestos(filas.slice().sort((a, b) => b.puntos - a.puntos || a.nombre.localeCompare(b.nombre)));
    const mejores = conPuntos.filter(f => f.puntos > 0 && f.puesto === 1);
    const titulo = !mejores.length ? "Nadie puntúa"
      : mejores.length > 3 ? `Empate entre ${mejores.length}`
      : `${esc(enumerar(mejores.map(f => f.nombre)))} gana${mejores.length > 1 ? "n" : ""}`;
    escenario = `<p class="sobre">Jornada ${j.numero}, ${rotulo(j)}, ${fechaLarga(j.kickoff)}</p>
      <h1 class="vs">${titulo}</h1>
      <div class="punt">${mejores.length ? `<b>${mejores[0].puntos}</b><p>punto${mejores[0].puntos === 1 ? "" : "s"} con<br>${mejores[0].aciertos} aciertos</p>` : ""}
        <button class="principal" id="btn-resumen">Compartir</button></div>
      <div id="msg-resumen" aria-live="polite"></div>
      ${campoHTML(j.once_oficial)}<p class="sub">El once del Sevilla</p>`;
    hoja = `<div><h2>Clasificación del día</h2><p class="cuando sub">Toca un nombre para ver su once.</p>
      <div class="lista" style="margin-top:14px">${conPuntos.map(f => filaJornadaHTML(f, j.once_oficial)).join("")}</div></div>`;
    // la general y la letra se piden ya, sin esperar, para que el resumen salga al instante
    RESUMEN.letra();
    S.generalPromesa = API.rpc("api_general", {});
    S.generalPromesa.catch(() => {});       // si falla, ya se dirá al compartir
  }

  v.innerHTML = pantalla(tira + escenario, hoja);
  const t = $(".tira", v), b = $('[aria-pressed="true"]', t);
  t.scrollLeft = b.offsetLeft - t.offsetLeft - (t.clientWidth - b.offsetWidth) / 2;
}

// Una persona en la jornada. Se despliega para ver su once; el tuyo ya sale
// abierto. Sin 'oficial' todavía no hay ni puntos ni aciertos que enseñar.
function filaJornadaHTML(f, oficial) {
  const nombre = `<span class="nom">${esc(f.nombre)}${marcaTu(f.participante_id)}</span>`;
  const puesto = oficial ? `<span class="pos">${f.puesto}</span>` : inicial(f.nombre);
  if (!f.picks) {
    return `<div class="puesto-fila">${puesto}<div>${nombre}<div class="det">No participó</div></div>
      ${oficial ? `<span class="pts">${f.puntos}</span>` : ""}</div>`;
  }
  const fallos = oficial ? f.picks.filter(id => !oficial.includes(id)) : [];
  const envio = f.enviada_en ? `Enviado el ${cuandoCorto(f.enviada_en)}${
    retocada(f) ? `; último cambio, el ${cuandoCorto(f.actualizada_en)}` : ""}.` : "";
  return `<details ${f.participante_id === S.sesion?.participante_id ? "open" : ""}>
    <summary class="puesto-fila">${puesto}<div>${nombre}${oficial
      ? `<div class="pips" role="img" aria-label="${f.aciertos} aciertos de 11">${
          Array.from({ length: 11 }, (_, i) => `<i${i < f.aciertos ? ' class="si"' : ""}></i>`).join("")}</div>`
      : ""}</div>${oficial ? `<span class="pts">${f.puntos}</span>` : `<span class="det">Ver once</span>`}</summary>
    <div class="dentro"><p class="cuando">${!oficial ? ""
      : fallos.length ? `${f.aciertos} acierto${f.aciertos === 1 ? "" : "s"}. Falló ${esc(enumerar(fallos.map(nombreJug)))}. `
      : "Pleno: los once. "}${envio}</p>${campoHTML(f.picks, { fuera: fallos, mini: true })}</div>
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
  const foco = tabla.find(t => t.participante_id === S.foco);
  const lideres = tabla.filter(t => t.puesto === 1), segundo = tabla[lideres.length];
  const maximo = Math.max(1, tabla[0].puntos);

  // quién sube y quién baja: la general de hoy contra la de la jornada anterior
  const ultima = numeros[numeros.length - 1];
  const antes = puestos(tabla.map(t => ({ id: t.participante_id,
    puntos: t.puntos - (de(t.participante_id, ultima)?.puntos || 0) })).sort((a, b) => b.puntos - a.puntos));
  const movimiento = t => {
    if (numeros.length < 2) return "";
    const dif = antes.find(a => a.id === t.participante_id).puesto - t.puesto;
    return dif > 0 ? `sube ${dif}` : dif < 0 ? `baja ${-dif}` : "igual";
  };

  const varios = lideres.length > 1;
  const titulo = lideres.length > 3 ? `Empate entre ${lideres.length}`
    : `${esc(enumerar(lideres.map(t => t.nombre)))} va${varios ? "n líderes" : " líder"}`;

  v.innerHTML = pantalla(`
    <p class="sobre">Clasificación general, ${numeros.length} de 38 jornadas</p>
    <h1 class="vs">${titulo}</h1>
    <div class="punt"><b>${tabla[0].puntos}</b><p>puntos${segundo
      ? `, ${tabla[0].puntos - segundo.puntos} más<br>que ${esc(segundo.nombre)}` : ""}</p></div>
    ${yo ? `<div class="cifras"><div><b>${yo.puesto}.º</b>tu puesto</div><div><b>${yo.puntos}</b>tus puntos</div>
      ${yo.jugadas ? `<div><b>${(yo.aciertos / yo.jugadas).toFixed(1).replace(".", ",")}</b>aciertos de media</div>` : ""}</div>` : ""}
    <h3 style="margin-top:26px">Así va la temporada de ${esc(foco.nombre)}</h3>
    <p class="sub">Puntos acumulados. Toca un nombre en la tabla para cambiar.</p>
    <svg id="grafica" role="img" aria-label="Puntos acumulados de cada participante, jornada a jornada"></svg>`,
  `<div><h2>La tabla</h2><div class="lista" style="margin-top:14px">${tabla.map(t => `
      <button type="button" class="puesto-fila" data-foco="${t.participante_id}" aria-pressed="${t.participante_id === S.foco}">
        <span class="pos">${t.puesto}</span>
        <div><span class="nom">${esc(t.nombre)}${marcaTu(t.participante_id)}</span> <span class="det">${movimiento(t)}</span>
          <div class="nivel"><i style="width:${t.puntos / maximo * 100}%"></i></div>
          <span class="det">${t.jugadas} jornada${t.jugadas === 1 ? "" : "s"}, ${t.aciertos} aciertos, mejor día ${t.mejor}</span></div>
        <span class="pts">${t.puntos}</span></button>`).join("")}</div></div>
    <div><h2>Jornada a jornada</h2>
      <div class="tabla-scroll" id="mapa"><table class="mapa">
        <thead><tr><th></th>${numeros.map(n => `<th scope="col">J${n}</th>`).join("")}</tr></thead>
        <tbody>${tabla.map(t => `<tr><th scope="row">${esc(t.nombre)}</th>${numeros.map(n => {
          const c = de(t.participante_id, n);
          return c?.participo ? `<td class="p${c.puntos}" title="${c.aciertos} aciertos">${c.puntos}</td>`
                              : `<td title="No participó">–</td>`;
        }).join("")}</tr>`).join("")}</tbody></table></div>
      <p class="cuando sub">El guion es que no participó.</p></div>
    ${baremoHTML()}`);
  $("#mapa").scrollLeft = 1e4;            // lo último es lo que interesa
  dibujarGrafica();
}

/* Los puntos acumulados, una línea por persona. Va en SVG a su tamaño real (se
   vuelve a dibujar al cambiar el ancho) para que la letra no se deforme. */
function dibujarGrafica() {
  const svg = $("#grafica");
  if (!svg || !svg.clientWidth) return;
  const { tabla, detalle } = S.general;
  const numeros = [...new Set(detalle.map(x => x.numero))].sort((a, b) => a - b);
  const w = svg.clientWidth, h = svg.clientHeight, arriba = 12, abajo = 26, izq = 4;
  const der = Math.min(120, 24 + 8 * Math.max(...tabla.map(t => t.nombre.length)));

  const series = tabla.map(t => {
    let suma = 0;
    return { ...t, foco: t.participante_id === S.foco, v: [0, ...numeros.map(n =>
      suma += detalle.find(x => x.participante_id === t.participante_id && x.numero === n)?.puntos || 0)] };
  });
  const maximo = Math.max(10, ...series.flatMap(s => s.v));
  const n = numeros.length;
  const x = i => izq + i / n * (w - izq - der);
  const y = p => h - abajo - p / maximo * (h - arriba - abajo);

  // los nombres del final, separados para que no se pisen
  const alto = 17, etiquetas = series.map(s => ({ s, y: y(s.v[n]) })).sort((a, b) => a.y - b.y);
  etiquetas.forEach((e, i) => { if (i) e.y = Math.max(e.y, etiquetas[i - 1].y + alto); });
  for (let i = etiquetas.length - 1, tope = h - abajo; i >= 0; i--, tope -= alto) etiquetas[i].y = Math.min(etiquetas[i].y, tope);

  const paso = [10, 25, 50, 100, 200, 250, 500, 1000].find(p => maximo / p <= 4) || 2000;
  const salto = Math.max(1, Math.ceil(n / 5));
  svg.innerHTML =
    Array.from({ length: Math.floor(maximo / paso) + 1 }, (_, i) =>
      `<path d="M${izq} ${y(i * paso)}H${w - der}" stroke="#fff" stroke-opacity=".22"/>`).join("")
    + series.sort((a, b) => a.foco - b.foco).map(s =>
      `<path d="M${s.v.map((p, i) => `${x(i)} ${y(p)}`).join("L")}" fill="none" stroke-linejoin="round" stroke-linecap="round"
         stroke="${s.foco ? "#f4b934" : "#fff"}" stroke-opacity="${s.foco ? 1 : .5}" stroke-width="${s.foco ? 4.5 : 2}"/>`
      + (s.foco ? `<circle cx="${x(n)}" cy="${y(s.v[n])}" r="6" fill="#f4b934"/>` : "")).join("")
    + etiquetas.map(e => `<text x="${w - der + 12}" y="${e.y + 5}"${e.s.foco ? ' class="foco"' : ""}>${esc(e.s.nombre)}</text>`).join("")
    + numeros.map((num, i) => (n - 1 - i) % salto ? ""
      : `<text x="${x(i + 1)}" y="${h - 4}" text-anchor="middle">J${num}</text>`).join("");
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
    S.adminToken = null; localStorage.removeItem("fr_admin");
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
    ${campoHTML(S.adminOnce, { tocar: true })}
    ${convDelOnce ? `<p class="cuando">Los tachados no estaban convocados. Si jugó alguno, corrige antes la convocatoria.</p>` : ""}
    <div id="selector-admin">${selectorHTML(S.adminOnce, { admin: true, convocatoria: convDelOnce })}</div>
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
  const t = ev.target.closest("button");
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
      if (admin) await pintarAdmin(); else await pintarAlineacion();
      // el repintado se lleva por delante el boton pulsado: se le devuelve el
      // foco al mismo jugador, que si no con el teclado hay que bajar otra vez
      const vuelve = $(`${admin ? "#selector-admin" : "#selector"} [data-elegir="${id}"]`);
      if (vuelve && !vuelve.disabled) vuelve.focus({ preventScroll: true });
      return;
    }
    // filtrar el banquillo: con las pastillas, o tocando un hueco del campo
    if ("filtro" in t.dataset || t.dataset.hueco) {
      S.filtro = t.dataset.hueco || t.dataset.filtro;
      await pintarAlineacion();
      const pastilla = $(`[data-filtro="${S.filtro}"]`);
      pastilla.focus({ preventScroll: true });
      // en el móvil el banquillo queda debajo del campo: se baja hasta él
      if (t.dataset.hueco) pastilla.parentElement.scrollIntoView({ block: "start" });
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
      dibujarGeneral();
      $(`[data-foco="${S.foco}"]`).focus({ preventScroll: true });
      return;
    }
    if (t.dataset.soy) {                          // sin repintar, que borraría el PIN
      S.entrando = Number(t.dataset.soy);
      $$("[data-soy]").forEach(b => b.setAttribute("aria-pressed", b === t));
      $("#rotulo-pin").textContent = rotuloPin(Boolean(t.dataset.pin));
      $("#inp-pin").focus();
      return;
    }
    if (t.id === "btn-yo") {                      // a tus avisos y la salida
      if (location.hash.slice(1) !== "alineacion") {
        history.pushState(null, "", "#alineacion");
        await mostrar("alineacion");
      }
      $("#cuenta")?.scrollIntoView({ block: "center" });
      return;
    }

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
      await guardarAvisos({ p_email: null, p_avisos: false },
        () => "De acuerdo, no te avisamos. Si cambias de idea, lo tienes aquí abajo.");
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
      S.entrando = null; S.filtro = "";
      localStorage.removeItem("fr_token");
      await cargarEstado(); await pintarAlineacion(); scrollTo(0, 0); return;
    }

    // --- admin ---
    if (t.id === "btn-admin-entrar") {
      await conBoton(t, async () => {
        const r = await API.rpc("api_admin_login", { p_pass: $("#adm-pass").value });
        if (!r.ok) { $("#msg-admin").innerHTML = aviso(r.error, "error"); $("#adm-pass").focus(); return; }
        S.adminToken = r.token; localStorage.setItem("fr_admin", r.token);
        await pintarAdmin();
      });
      return;
    }
    if (t.id === "btn-salir-admin") {
      await API.rpc("api_logout", { p_token: S.adminToken }).catch(() => {});
      S.adminToken = null; S.estadoAdm = null; S.adminOnce = []; S.adminConv = []; S.lecturaFoto = null;
      localStorage.removeItem("fr_admin");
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

document.addEventListener("keydown", ev => {
  if (ev.key === "Enter" && ev.target.id === "inp-pin") $("#btn-entrar")?.click();
  if (ev.key === "Enter" && ev.target.id === "inp-email") $("#btn-avisos")?.click();
  if (ev.key === "Enter" && ev.target.id === "adm-pass") $("#btn-admin-entrar")?.click();
});

/* -------------------------------------------------------------- navegación --- */

const VISTAS = ["alineacion", "jornada", "general", "admin"];

async function mostrar(vista) {
  if (!VISTAS.includes(vista)) vista = "alineacion";
  VISTAS.forEach(v => {
    $(`#v-${v}`).classList.toggle("activa", v === vista);
    const enlace = $(`nav a[data-vista="${v}"]`);
    enlace.classList.toggle("activa", v === vista);
    if (v === vista) enlace.setAttribute("aria-current", "page");
    else enlace.removeAttribute("aria-current");
  });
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
  mostrar(h);
  scrollTo(0, 0);
});

/* Si has tocado el once y no lo has guardado, el navegador pregunta antes de
   cerrar la pestaña. Solo cuando hay algo que guardar de verdad: con el plazo
   cerrado no existe el botón. */
window.addEventListener("beforeunload", ev => {
  if (!$("#btn-guardar")) return;
  if (JSON.stringify([...S.picks].sort()) === JSON.stringify([...S.guardado].sort())) return;
  ev.preventDefault();
  ev.returnValue = "";
});

/* la cuenta atrás, y recarga automática justo al cumplirse el plazo */
const estadoCierre = new Map();   // cierre -> estaba cerrado en el tic anterior

setInterval(() => {
  let acaba_de_cerrar = false;
  $$("[data-cierre]").forEach(el => {
    const { html, clase } = cuenta(el.dataset.cierre);
    if (el.innerHTML !== html) el.innerHTML = html;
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
  try {
    if (API.configurado()) await cargarEstado();
  } catch (e) {
    $("#v-alineacion").innerHTML = pantalla(`<h1 class="vs">No se ha podido conectar</h1>`, aviso(e.message, "error"));
    $("#v-alineacion").classList.add("activa");
    return;
  }
  await mostrar(location.hash.slice(1) || "alineacion");
})();
