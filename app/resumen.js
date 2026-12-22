/* El resumen de la jornada como imagen, para compartirlo por WhatsApp.

   Se dibuja aquí mismo, en el navegador, sobre un <canvas>: no hace falta
   servidor, ni robot, ni librería. Va con el mismo diseño que la web: arriba,
   el escenario rojo con lo que ha pasado y el once del Sevilla sobre el campo
   (el número de cada camiseta es cuántos lo pusieron); abajo, la hoja blanca a
   dos columnas: el día, por grupos de puntos y con a quién falló cada uno, y la
   general, con lo que le falta a cada uno para el líder y si sube o baja.

   Va casi cuadrada a propósito: una imagen alargada WhatsApp la enseña
   recortada hasta que la abres, y así se ve entera en el propio chat.

   En el móvil se abre la hoja de compartir del sistema (navigator.share), que
   ofrece WhatsApp directamente; donde eso no exista (ordenador) se descarga el
   PNG y se comparte a mano.

   No lleva emojis ni símbolos raros: dependen de las letras que tenga instaladas
   cada equipo, y en el del correo salían cuadraditos. Lo que no es texto normal
   (camisetas, flechas) se dibuja. */

const RESUMEN = (function () {

  const ANCHO  = 1440;   // ancho de sobra para dos columnas; WhatsApp lo reduce solo
  const MARGEN = 56;
  const HUECO  = 72;     // entre las dos columnas
  const SANGRIA = 58;    // lo que ocupa el número del puesto

  // los mismos colores que css/estilos.css
  const C = {
    rojo: "#c4102c", hondo: "#8e0a1f", raya: "#b30c26", claro: "#c9142f", albero: "#f4b934",
    tinta: "#1f1114", suave: "#6f5b5f", borde: "#ecdfe1", papel: "#ffffff", verde: "#1a7a40"
  };

  /* La letra de la web viene de Google Fonts. Si no está cargada se usa la que
     haya: como todo se mide antes de pintarlo, cambia el aspecto pero no se
     descoloca nada. */
  const f = (peso, px) => `${peso} ${px}px "Sofia Sans", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
  const t = px => `800 ${px}px "Sofia Sans Extra Condensed", "Arial Narrow", "Roboto Condensed", Roboto, sans-serif`;

  // Espera a que esté cargada, pero no para siempre: mejor otra letra que nada.
  function letra(tope = 1500) {
    if (!document.fonts) return Promise.resolve();
    return Promise.race([
      Promise.all([t(40), f(500, 28), f(600, 28), f(700, 28)].map(x => document.fonts.load(x))),
      new Promise(listo => setTimeout(listo, tope))
    ]).catch(() => {});
  }

  /* ------------------------------------------------------------ dibujo --- */

  function caja(ctx, x, y, w, h, r, relleno) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fillStyle = relleno; ctx.fill();
  }

  function texto(ctx, s, x, y, fuente, color, alinear = "left") {
    ctx.font = fuente;
    ctx.fillStyle = color;
    ctx.textAlign = alinear;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(s, x, y);
  }

  const ancho = (ctx, s, fuente) => { ctx.font = fuente; return ctx.measureText(s).width; };

  // corta con «…» lo que no quepa
  function recortar(ctx, s, fuente, max) {
    if (ancho(ctx, s, fuente) <= max) return s;
    let r = s;
    while (r.length > 1 && ancho(ctx, r + "…", fuente) > max) r = r.slice(0, -1);
    return r.trimEnd() + "…";
  }

  // parte un texto en renglones que quepan
  function envolver(ctx, s, fuente, max) {
    const lineas = [];
    let actual = "";
    s.split(" ").forEach(p => {
      const prueba = actual ? `${actual} ${p}` : p;
      if (ancho(ctx, prueba, fuente) <= max || !actual) actual = prueba;
      else { lineas.push(actual); actual = p; }
    });
    if (actual) lineas.push(actual);
    return lineas;
  }

  // la letra más grande de la lista con la que el texto cabe en esos renglones
  function encajar(ctx, s, tallas, max, renglones, alto = Infinity) {
    for (const px of tallas) {
      const lineas = envolver(ctx, s, t(px), max);
      if (px === tallas[tallas.length - 1]
          || (lineas.length <= renglones && lineas.length * px * .86 <= alto && lineas.every(l => ancho(ctx, l, t(px)) <= max))) {
        return { px, lineas: lineas.map(l => recortar(ctx, l, t(px), max)) };
      }
    }
  }

  // «A, B y C», con «e» delante de Isaac o de Iglesias
  const enumerar = n => n.length < 2 ? n.join("")
    : `${n.slice(0, -1).join(", ")} ${/^h?i(?!e)/i.test(n[n.length - 1]) ? "e" : "y"}\u00a0${n[n.length - 1]}`;

  // Empates con el mismo puesto: 1, 1, 3…
  function puestos(filas, campo = "puntos") {
    let puesto = 0, previo = null;
    return filas.map((fila, i) => {
      if (fila[campo] !== previo) { puesto = i + 1; previo = fila[campo]; }
      return { ...fila, puesto };
    });
  }

  const NUMERO = ["Cero", "Uno", "Dos", "Tres", "Cuatro", "Cinco", "Seis", "Siete", "Ocho", "Nueve", "Diez"];
  const ni = n => n.length < 2 ? n.join("") : `${n.slice(0, -1).join(", ")} ni\u00a0a\u00a0${n[n.length - 1]}`;

  /* ----------------------------------------------------------- relato --- */

  // el titular: qué ha pasado
  function titularDe(dia) {
    const ganan = dia.filter(d => d.puesto === 1 && d.puntos > 0), n = ganan.length;
    if (!n) return "Nadie puntúa";
    const quien = n > 3 ? (NUMERO[n] || n) : enumerar(ganan.map(g => g.nombre));
    if (ganan[0].aciertos === 11) return `${quien} clava${n > 1 ? "n" : ""} los\u00a011`;
    if (n > 3) return `${n === dia.length ? "Todos" : quien} empatan a\u00a0${ganan[0].puntos}`;
    return `${quien} gana${n > 1 ? "n" : ""} con\u00a0${ganan[0].puntos}`;
  }

  // y la frase: a quién no vio venir nadie, o casi nadie
  function fraseDe(dia, once, jugador, cuantos) {
    const nombre = id => (jugador(id) || { nombre: `#${id}` }).nombre.replace(/ /g, "\u00a0");
    const jugaron = dia.filter(d => d.participo), total = jugaron.length;
    const nadie = once.filter(id => !cuantos(id));
    if (nadie.length) return `Nadie acertó a ${ni(nadie.map(nombre))}.`;
    const menos = Math.min(...once.map(cuantos)), cuales = once.filter(id => cuantos(id) === menos);
    if (menos === total) return "Nadie falló ni uno.";
    if (menos === 1) {
      const quien = jugaron.find(d => d.picks.includes(cuales[0])).nombre;
      const suyos = cuales.filter(id => jugaron.find(d => d.nombre === quien).picks.includes(id));
      return `Solo ${quien} acertó a ${enumerar(suyos.map(nombre)).replace(/ [ye]\u00a0/, " y\u00a0a\u00a0")}.`;
    }
    if (cuales.length > 2) return "";
    return `${cuales.length > 1 ? "Los más difíciles" : "El más difícil"}: ${enumerar(cuales.map(nombre))} (${menos}\u00a0de\u00a0${total}).`;
  }

  /* Lo que ha pasado en la jornada, contado. Lo usan esta imagen y la pestaña
     Jornada, para que las dos digan lo mismo. 'cuantos' dice cuántos pusieron a
     cada jugador. */
  function relato(filas, once, jugador) {
    const dia = puestos(filas.slice().sort((a, b) => b.puntos - a.puntos || a.nombre.localeCompare(b.nombre)));
    const cuantos = id => dia.filter(d => (d.picks || []).includes(id)).length;
    return { dia, cuantos, titular: titularDe(dia), frase: fraseDe(dia, once, jugador, cuantos) };
  }

  /* La camiseta, con la misma forma que camisetaSVG() en app.js: si cambias una,
     cambia la otra. 'hueca' es el color del contorno: la del que se falló. */
  const FORMA = "M18 4 6 9 1 22l9 4 4-5v26h26V21l4 5 9-4-5-13-12-5q-9 8-18 0Z";
  function camiseta(ctx, x, y, w, dorsal, posicion, hueca) {
    const portero = posicion === "POR";
    const tinta = hueca || (portero ? C.tinta : C.rojo);
    const forma = new Path2D(FORMA);
    ctx.save();
    ctx.translate(x, y); ctx.scale(w / 54, w / 54);
    ctx.lineJoin = "round";
    if (hueca) { ctx.strokeStyle = hueca; ctx.lineWidth = 2.6; ctx.stroke(forma); }
    else {
      ctx.fillStyle = portero ? C.albero : C.papel; ctx.fill(forma);
      ctx.fillStyle = "rgba(31,17,20,.09)";
      ctx.fill(new Path2D("M34 5v42h6V21l4 5 9-4-5-13-12-5Z"));
      ctx.strokeStyle = tinta; ctx.lineWidth = 3;
      ctx.stroke(new Path2D("M18 4q9 8 18 0M1.8 20l9 4M52.2 20l-9 4"));
    }
    texto(ctx, dorsal == null ? "·" : String(dorsal), 27, 36, t(23), tinta, "center");
    ctx.restore();
  }

  // flecha hacia arriba o hacia abajo
  function flecha(ctx, x, y, sube, color) {
    const d = sube ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(x, y - 8 * d); ctx.lineTo(x + 20, y - 8 * d); ctx.lineTo(x + 10, y + 8 * d);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }

  // solo mide, sin pintar
  function medir(ctx, dibujar) {
    ctx.save(); ctx.globalAlpha = 0;
    const alto = dibujar(ctx);
    ctx.restore();
    return alto;
  }

  /* ----------------------------------------------------------- piezas --- */


  const medio = v => .37 + .13 * v;               // medio ancho del campo a cada altura
  const FRANJAS = [0, .085, .18, .285, .40, .525, .66, .82, 1];

  // el once sobre el campo en perspectiva; en cada camiseta, cuántos lo pusieron
  function campo(ctx, x, y, w, h, once, jugador, cuantos) {
    const px = (v, k = 1) => [x + w * (.5 - medio(v) * k), x + w * (.5 + medio(v) * k)];
    const trapecio = (a, b, k) => {
      const [a1, a2] = px(a, k), [b1, b2] = px(b, k);
      ctx.beginPath(); ctx.moveTo(a1, y + h * a); ctx.lineTo(a2, y + h * a);
      ctx.lineTo(b2, y + h * b); ctx.lineTo(b1, y + h * b); ctx.closePath();
    };
    FRANJAS.slice(1).forEach((b, i) => {
      trapecio(FRANJAS[i], b); ctx.fillStyle = i % 2 ? C.claro : C.raya; ctx.fill();
    });
    ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 4; ctx.lineJoin = "round";
    trapecio(0, 1); ctx.stroke();
    trapecio(.83, 1, .56); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + w * .37, y);
    ctx.bezierCurveTo(x + w * .37, y + h * .065, x + w * .63, y + h * .065, x + w * .63, y); ctx.stroke();

    const filas = CAMPO.colocar(once.map(id => jugador(id) || { nombre: `#${id}`, dorsal: null, posicion: "MED" }));
    const n = filas.length, paso = h * .785 / Math.max(1, n - 1);
    filas.forEach((fila, i) => {
      const v = n === 1 ? .5 : .1 + i / (n - 1) * .785;
      const cam = Math.min(92, (paso - 46) / .926) * (.88 + .2 * v), alto = cam * .926;
      const cy = y + h * v - (alto + 32) / 2;
      const xs = fila.map(o => x + w * (.5 + (o.x - .5) * 1.86 * medio(v)));
      fila.forEach(({ j }, k) => {
        const cx = xs[k];
        const sitio = Math.min(170, ...[xs[k - 1], xs[k + 1]].filter(Boolean).map(o => Math.abs(o - cx)));
        ctx.fillStyle = "rgba(74,4,16,.34)";
        ctx.beginPath(); ctx.ellipse(cx + 6, cy + alto - 2, cam * .4, cam * .08, 0, 0, 7); ctx.fill();
        camiseta(ctx, cx - cam / 2, cy, cam, j.dorsal, j.posicion);
        const c = cuantos(j.id), r = 17, bx = cx + cam * .46, by = cy + 13;
        ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.fillStyle = c ? C.tinta : C.albero; ctx.fill();
        texto(ctx, String(c), bx, by + 8, f(700, 24), c ? C.papel : C.tinta, "center");
        let t0 = 36;
        while (t0 > 28 && ancho(ctx, j.nombre, t(t0)) > sitio - 8) t0--;
        texto(ctx, recortar(ctx, j.nombre, t(t0), sitio - 8), cx, cy + alto + 31, t(t0), C.papel, "center");
      });
    });
  }

  // un renglón con las cifras en albero
  function conCifras(ctx, s, x, y, fuente) {
    s.split(/(\d+)/).forEach(p => {
      texto(ctx, p, x, y, fuente, /\d/.test(p) ? C.albero : C.papel);
      x += ancho(ctx, p, fuente);
    });
  }

  // el escenario rojo: el partido y qué ha pasado a la izquierda, el campo a la derecha
  function escenario(ctx, j, fecha, { titular, frase, cuantos }, once, jugador) {
    const H = 770, xCampo = 640, w = xCampo - MARGEN - 24;
    const fondo = ctx.createLinearGradient(0, 0, 0, H);
    fondo.addColorStop(0, C.hondo); fondo.addColorStop(.75, C.rojo);
    ctx.fillStyle = fondo; ctx.fillRect(0, 0, ANCHO, H);
    campo(ctx, xCampo, 48, ANCHO - 40 - xCampo, H - 132, once, jugador, cuantos);
    texto(ctx, "El número es cuántos lo pusieron", xCampo + (ANCHO - 40 - xCampo) / 2, H - 36, f(500, 28), C.papel, "center");

    texto(ctx, "Familia Rojiblanca", MARGEN, 84, t(42), C.papel);
    texto(ctx, `Jornada ${j.numero}`, MARGEN + w, 84, t(42), C.papel, "right");
    const partido = encajar(ctx, j.en_casa ? `Sevilla – ${j.rival}` : `${j.rival} – Sevilla`, [60, 54, 48, 42], w, 1);
    texto(ctx, partido.lineas[0], MARGEN, 156, t(partido.px), C.papel);
    texto(ctx, recortar(ctx, fecha, f(500, 28), w), MARGEN, 198, f(500, 28), C.papel);

    let y = H - 48;
    if (frase) {
      envolver(ctx, frase, f(600, 38), w).reverse().forEach(l => { texto(ctx, l, MARGEN, y, f(600, 38), C.papel); y -= 46; });
      y -= 18;
    }
    const tit = encajar(ctx, titular, [156, 144, 132, 120, 108, 96], w, 3, y - 250);
    tit.lineas.slice().reverse().forEach(l => { conCifras(ctx, l, MARGEN, y, t(tit.px)); y -= tit.px * .86; });
    return H;
  }

  // una raya fina, para separar filas
  function raya(ctx, x, y, w) { ctx.fillStyle = C.borde; ctx.fillRect(x, y, w, 2); }

  // columna izquierda: el día, por grupos de puntos; el empate se ve como empate
  const clasificacionDia = (dia, once, jugador, x, y0, w, aire = 0) => ctx => {
    const xN = x + 158, wN = w - 158;
    texto(ctx, "Quién sumó y a quién falló", x, y0 + 46, t(58), C.tinta);
    let y = y0 + 76;
    const grupos = [...new Set(dia.map(d => `${d.puntos}|${d.participo}`))]
      .map(k => dia.filter(d => `${d.puntos}|${d.participo}` === k));
    grupos.forEach((g, n) => {
      ctx.fillStyle = C.tinta; ctx.fillRect(x, y, w, 3);
      const { puntos, aciertos, participo } = g[0];
      texto(ctx, String(puntos), x, y + 84, t(100), !puntos ? C.suave : n ? C.tinta : C.rojo);
      if (participo) texto(ctx, `${aciertos} acierto${aciertos === 1 ? "" : "s"}`, x, y + 118, f(500, 28), C.suave);
      const arriba = y;
      g.forEach((d, i) => {
        if (i) { ctx.fillStyle = C.borde; ctx.fillRect(xN, y, wN, 2); }
        texto(ctx, recortar(ctx, d.nombre, f(700, 38), wN), xN, y + 45 + aire / 2, f(700, 38), participo ? C.tinta : C.suave);
        const mal = (d.picks || []).filter(id => !once.includes(id)).map(id => (jugador(id) || { nombre: `#${id}` }).nombre.replace(/ /g, "\u00a0"));
        const linea = !participo ? "No participó" : mal.length ? `Falló ${enumerar(mal)}` : "Los once, clavados";
        envolver(ctx, linea, f(500, 30), wN).forEach((l, k) => {
          if (k) y += 36;
          texto(ctx, l, xN, y + 82 + aire / 2, f(500, 30), C.suave);
        });
        y += 102 + aire;
      });
      y = Math.max(y, arriba + (participo ? 138 : 102));
    });
    return y - y0;
  };

  // columna derecha: la general. 'alto' es lo que mide cada fila
  const clasificacionGeneral = (general, hoyDe, jugadas, alto, x, y0, w) => ctx => {
    const antes = puestos(general.map(g => ({ id: g.participante_id, puntos: g.puntos - hoyDe(g.participante_id) }))
                            .sort((a, b) => b.puntos - a.puntos));
    const lider = Math.max(0, ...general.map(g => g.puntos)), xN = x + 56;
    texto(ctx, "General", x, y0 + 46, t(58), C.tinta);
    texto(ctx, `${jugadas} de 38`, x + w, y0 + 46, f(500, 30), C.suave, "right");
    let y = y0 + 76;
    general.forEach((g, i) => {
      ctx.fillStyle = i ? C.borde : C.tinta; ctx.fillRect(x, y, w, i ? 2 : 3);
      const yy = y + (alto - 102) / 2, primero = g.puesto === 1;
      texto(ctx, String(g.puesto), x, yy + 48, t(50), primero ? C.rojo : C.suave);
      texto(ctx, String(g.puntos), x + w, yy + 74, t(76), primero ? C.rojo : C.tinta, "right");
      const nom = recortar(ctx, g.nombre, f(700, 38), w - 56 - 220);
      texto(ctx, nom, xN, yy + 45, f(700, 38), C.tinta);
      const dif = jugadas > 1 ? antes.find(a => a.id === g.participante_id).puesto - g.puesto : 0;
      if (dif) {
        const xF = xN + ancho(ctx, nom, f(700, 38)) + 16, color = dif > 0 ? C.verde : C.rojo;
        flecha(ctx, xF, yy + 33, dif > 0, color);
        texto(ctx, String(Math.abs(dif)), xF + 27, yy + 44, f(700, 30), color);
      }
      texto(ctx, primero ? "Líder" : `a ${lider - g.puntos} del líder`, xN, yy + 82, f(500, 30), C.suave);
      y += alto;
    });
    return y - y0;
  };

  /* ------------------------------------------------------------- imagen --- */

  /* datos:
       jornada         { numero, rival, en_casa, once_oficial }
       filas           las de api_jornada: nombre, participo, picks, aciertos, puntos
       general         la tabla de api_general: puesto, nombre, puntos, participante_id
       jornadasJugadas cuántas jornadas van puntuadas
       jugador         id de jugador -> { nombre, dorsal, posicion, pos1, pos2 }
       fecha           el día y la hora ya escritos

     lienzo() devuelve el <canvas> ya pintado, y lo hace de un tirón, sin
     esperas: así lo puede usar también el robot que manda el correo de
     resultados (robot/resumen_imagen.py), que abre esta misma función en un
     Chrome sin ventana y se lleva el PNG. Es la misma imagen que la de
     WhatsApp porque es el mismo código. Quien quiera la letra de la web tiene
     que esperar antes a letra(). imagen() es lo que usa la web: esa espera y
     el mismo lienzo convertido en fichero. */
  function lienzo(datos) {
    const { jornada: j, filas, general, jugador, fecha, jornadasJugadas = 0 } = datos;
    const once = j.once_oficial || [];
    const cuento = relato(filas, once, jugador), dia = cuento.dia;
    const hoyDe = id => (filas.find(x => x.participante_id === id) || {}).puntos || 0;

    // se dibuja en un lienzo de sobra y al final se recorta a lo que ocupe
    const borrador = document.createElement("canvas");
    borrador.width = ANCHO; borrador.height = 5000;
    const ctx = borrador.getContext("2d");
    ctx.fillStyle = C.papel; ctx.fillRect(0, 0, ANCHO, 5000);

    let y = escenario(ctx, j, fecha, cuento, once, jugador) + 36;

    // las dos columnas acaban a la vez: la más corta reparte lo que le sobra
    const w = 700, wG = ANCHO - MARGEN * 2 - HUECO - w, xG = MARGEN + w + HUECO;
    const altoIzq = medir(ctx, clasificacionDia(dia, once, jugador, MARGEN, y, w));
    const altoFila = Math.max(102, (altoIzq - 76) / Math.max(1, general.length));
    const aire = Math.max(0, (76 + altoFila * general.length - altoIzq) / Math.max(1, dia.length));
    y += Math.max(clasificacionDia(dia, once, jugador, MARGEN, y, w, aire)(ctx),
                  clasificacionGeneral(general, hoyDe, jornadasJugadas, altoFila, xG, y, wG)(ctx));

    texto(ctx, "jmn88.github.io/familia-rojiblanca", ANCHO / 2, y + 44, f(500, 26), C.suave, "center");
    y += 68;

    const final = document.createElement("canvas");
    final.width = ANCHO; final.height = Math.ceil(y);
    final.getContext("2d").drawImage(borrador, 0, 0);
    return final;
  }

  async function imagen(datos) {
    await letra();
    const final = lienzo(datos);
    return new Promise((listo, fallo) =>
      final.toBlob(b => b ? listo(b) : fallo(new Error("No se ha podido generar la imagen.")), "image/png"));
  }

  /* --------------------------------------------------------- compartir --- */

  /* Devuelve cómo ha acabado: «compartido», «cancelado» o «descargado». */
  async function compartir(blob, nombreFichero) {
    const fichero = new File([blob], nombreFichero, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [fichero] })) {
      try {
        await navigator.share({ files: [fichero], title: nombreFichero });
        return "compartido";
      } catch (e) {
        if (e.name === "AbortError") return "cancelado";   // cerró la hoja sin elegir
        // cualquier otro fallo: se cae a la descarga
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = nombreFichero;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return "descargado";
  }

  return { lienzo, imagen, compartir, letra, relato };
})();
