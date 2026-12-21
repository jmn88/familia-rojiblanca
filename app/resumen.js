/* El resumen de la jornada como imagen, para compartirlo por WhatsApp.

   Se dibuja aquí mismo, en el navegador, sobre un <canvas>: no hace falta
   servidor, ni robot, ni librería. Va con el mismo diseño que la web: arriba,
   el escenario rojo con quién gana y el once del Sevilla sobre el campo; abajo,
   la hoja blanca a dos columnas, con la clasificación del día (los aciertos de
   cada uno y a quién falló, en camiseta hueca y con el nombre tachado) y la
   general (lo que sumó cada uno y si sube o baja).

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
    rojo: "#c4102c", raya: "#b40c26", luz: "#d92440", albero: "#f4b934",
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
  function encajar(ctx, s, tallas, max, renglones) {
    for (const px of tallas) {
      const lineas = envolver(ctx, s, t(px), max);
      if (px === tallas[tallas.length - 1]
          || (lineas.length <= renglones && lineas.every(l => ancho(ctx, l, t(px)) <= max))) {
        return { px, lineas: lineas.map(l => recortar(ctx, l, t(px), max)) };
      }
    }
  }

  const enumerar = n => n.length < 2 ? n.join("") : `${n.slice(0, -1).join(", ")} y ${n[n.length - 1]}`;

  // Empates con el mismo puesto: 1, 1, 3…
  function puestos(filas, campo = "puntos") {
    let puesto = 0, previo = null;
    return filas.map((fila, i) => {
      if (fila[campo] !== previo) { puesto = i + 1; previo = fila[campo]; }
      return { ...fila, puesto };
    });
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

  // el once sobre el campo, colocado igual que en la web (campo.js)
  function campo(ctx, x, y, w, h, once, jugador) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? C.rojo : C.raya;
      ctx.fillRect(x, y + h / 8 * i, w, h / 8 + 1);
    }
    // el círculo, por encima del primer nombre: si lo cruza, parece tachado
    ctx.strokeStyle = "rgba(255,255,255,.42)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x + w / 2, y, 72, 0, Math.PI); ctx.stroke();
    ctx.strokeRect(x + w * .21, y + h * .81, w * .58, h * .19 + 4);
    ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 6;
    ctx.strokeRect(x, y, w, h);
    ctx.restore();

    const js = once.map(id => jugador(id) || { nombre: `#${id}`, dorsal: null, posicion: "MED" });
    const filas = CAMPO.colocar(js);
    // con muchas filas la camiseta encoge, para que el nombre no pise la de abajo
    const alto = (h - 24) / filas.length;
    const cam = Math.min(82, (alto - 34) / .926), pie = cam * .926 + 28;
    filas.forEach((fila, i) => {
      const cy = y + 12 + alto * i + (alto - pie - 8) / 2;
      fila.forEach(({ j, x: donde }, k) => {
        const cx = x + w * donde;
        // lo que puede ocupar el nombre: hasta el de al lado
        const paso = Math.min(156, ...[fila[k - 1], fila[k + 1]].filter(Boolean).map(o => Math.abs(o.x - donde) * w));
        camiseta(ctx, cx - cam / 2, cy, cam, j.dorsal, j.posicion);
        let px = 31;
        while (px > 26 && ancho(ctx, j.nombre, t(px)) > paso - 6) px--;
        texto(ctx, recortar(ctx, j.nombre, t(px), paso - 6), cx, cy + pie, t(px), C.papel, "center");
      });
    });
  }

  // el escenario rojo: el partido y quién gana a la izquierda, el campo a la derecha
  function escenario(ctx, j, fecha, dia, once, jugador) {
    const H = 640, xCampo = 716, w = xCampo - MARGEN - 48;
    ctx.fillStyle = C.rojo; ctx.fillRect(0, 0, ANCHO, H);
    const luz = ctx.createRadialGradient(ANCHO / 2, 0, 0, ANCHO / 2, 0, ANCHO * .62);
    luz.addColorStop(0, C.luz); luz.addColorStop(1, "rgba(217,36,64,0)");
    ctx.fillStyle = luz; ctx.fillRect(0, 0, ANCHO, H);
    campo(ctx, xCampo, MARGEN, ANCHO - MARGEN - xCampo, H - MARGEN * 2, once, jugador);

    // de arriba abajo: de qué jornada va esto…
    texto(ctx, "Familia Rojiblanca", MARGEN, 86, t(42), C.papel);
    texto(ctx, `Jornada ${j.numero}`, MARGEN + w, 86, t(42), C.papel, "right");
    const partido = encajar(ctx, j.en_casa ? `Sevilla – ${j.rival}` : `${j.rival} – Sevilla`, [64, 56, 48], w, 1);
    texto(ctx, partido.lineas[0], MARGEN, 162, t(partido.px), C.papel);
    texto(ctx, recortar(ctx, fecha, f(500, 28), w), MARGEN, 202, f(500, 28), C.papel);

    // …y, pegado abajo, quién la gana
    const ganan = dia.filter(d => d.puesto === 1 && d.puntos > 0);
    const nombres = ganan.map(g => g.nombre), suelo = H - MARGEN;
    if (!ganan.length) {
      texto(ctx, "Nadie puntúa", MARGEN, suelo - 46, t(132), C.papel);
      texto(ctx, "La próxima será.", MARGEN, suelo, f(500, 30), C.papel);
      return H;
    }
    const cifra = String(ganan[0].puntos), xDet = MARGEN + ancho(ctx, cifra, t(190)) + 22;
    texto(ctx, cifra, MARGEN, suelo, t(190), C.albero);
    texto(ctx, `punto${ganan[0].puntos === 1 ? "" : "s"} con`, xDet, suelo - 40, f(600, 32), C.papel);
    texto(ctx, `${ganan[0].aciertos} aciertos${ganan[0].aciertos === 11 ? ", ¡pleno!" : ""}`, xDet, suelo, f(600, 32), C.papel);

    // con más de tres ganadores el titular los cuenta y los nombres van debajo
    let y = suelo - 168;
    if (nombres.length > 3) {
      envolver(ctx, enumerar(nombres), f(600, 32), w).reverse()
        .forEach(l => { texto(ctx, l, MARGEN, y, f(600, 32), C.papel); y -= 40; });
      y -= 10;
    }
    const titular = nombres.length > 3
      ? encajar(ctx, `Empate entre ${nombres.length}`, [116, 100, 88], w, 1)
      : encajar(ctx, `${enumerar(nombres)} gana${nombres.length > 1 ? "n" : ""}`, [112, 100, 88, 76, 64], w, 2);
    titular.lineas.slice().reverse().forEach(l => { texto(ctx, l, MARGEN, y, t(titular.px), C.papel); y -= titular.px * .88; });
    return H;
  }

  // una raya fina, para separar filas
  function raya(ctx, x, y, w) { ctx.fillStyle = C.borde; ctx.fillRect(x, y, w, 2); }

  // columna izquierda: el día
  const clasificacionDia = (dia, once, jugador, x, y0, w) => ctx => {
    const xN = x + SANGRIA, wN = w - SANGRIA - 120;
    texto(ctx, "Clasificación del día", x, y0 + 44, t(58), C.tinta);
    let y = y0 + 72;
    dia.forEach(fila => {
      const gana = fila.puesto === 1 && fila.puntos > 0;
      raya(ctx, x, y, w);
      texto(ctx, String(fila.puesto), x, y + 46, t(46), C.suave);
      const nom = recortar(ctx, fila.nombre, f(700, 34), wN - 160);
      texto(ctx, nom, xN, y + 42, f(700, 34), fila.participo ? C.tinta : C.suave);
      texto(ctx, String(fila.puntos), x + w, y + 64, t(66), gana ? C.rojo : fila.puntos ? C.tinta : C.suave, "right");
      if (!fila.participo) {
        texto(ctx, "No participó", xN, y + 78, f(500, 27), C.suave);
        y += 98;
        return;
      }
      texto(ctx, `${fila.aciertos} acierto${fila.aciertos === 1 ? "" : "s"}`,
            xN + ancho(ctx, nom, f(700, 34)) + 14, y + 42, f(500, 27), C.suave);
      // once casillas: rojas las acertadas
      for (let i = 0, c = (wN - 40) / 11; i < 11; i++) {
        caja(ctx, xN + i * (c + 4), y + 55, c, 13, 3, i < fila.aciertos ? C.rojo : C.borde);
      }
      y += 79;

      const fallos = (fila.picks || []).filter(id => !once.includes(id));
      if (!fallos.length) {
        const wP = ancho(ctx, "Pleno: los once", f(700, 26)) + 28;
        caja(ctx, xN, y, wP, 38, 19, C.albero);
        texto(ctx, "Pleno: los once", xN + 14, y + 28, f(700, 26), C.tinta);
      }
      let xF = xN;
      fallos.forEach(id => {
        const j = jugador(id) || { nombre: `#${id}`, dorsal: null };
        const nom = recortar(ctx, j.nombre, f(600, 27), w - SANGRIA - 52);
        const wF = 50 + ancho(ctx, nom, f(600, 27));
        if (xF > xN && xF + wF > x + w) { xF = xN; y += 44; }
        camiseta(ctx, xF, y, 42, j.dorsal, j.posicion, C.suave);
        texto(ctx, nom, xF + 50, y + 28, f(600, 27), C.suave);
        ctx.fillStyle = C.rojo; ctx.fillRect(xF + 50, y + 19, wF - 50, 2);
        xF += wF + 24;
      });
      y += 49;
    });
    return y - y0;
  };

  // columna derecha: la general. 'alto' es lo que mide cada fila
  const clasificacionGeneral = (general, hoyDe, jugadas, alto, x, y0, w) => ctx => {
    const antes = puestos(general.map(g => ({ id: g.participante_id, puntos: g.puntos - hoyDe(g.participante_id) }))
                            .sort((a, b) => b.puntos - a.puntos));
    const maximo = Math.max(1, ...general.map(g => g.puntos));
    const xN = x + SANGRIA, wN = w - SANGRIA - 140;

    texto(ctx, "General", x, y0 + 44, t(58), C.tinta);
    texto(ctx, `${jugadas} de 38 jornadas`, x + w, y0 + 44, f(500, 27), C.suave, "right");
    let y = y0 + 72;
    general.forEach(g => {
      const lider = g.puesto === 1, aire = (alto - 104) / 2;
      raya(ctx, x, y, w);
      const yy = y + aire;
      texto(ctx, String(g.puesto), x, yy + 44, t(46), lider ? C.rojo : C.suave);
      texto(ctx, recortar(ctx, g.nombre, f(700, 34), wN), xN, yy + 40, f(700, 34), C.tinta);
      texto(ctx, String(g.puntos), x + w, yy + 72, t(66), lider ? C.rojo : C.tinta, "right");
      caja(ctx, xN, yy + 55, wN, 13, 3, C.borde);
      if (g.puntos) caja(ctx, xN, yy + 55, Math.max(8, wN * g.puntos / maximo), 13, 3, lider ? C.rojo : C.suave);

      const hoy = `+${hoyDe(g.participante_id)}`;
      texto(ctx, hoy, xN, yy + 99, f(700, 27), hoyDe(g.participante_id) ? C.tinta : C.suave);
      if (jugadas > 1) {
        const dif = antes.find(a => a.id === g.participante_id).puesto - g.puesto;
        let xM = xN + ancho(ctx, hoy, f(700, 27)) + 22;
        const color = dif > 0 ? C.verde : dif < 0 ? C.rojo : C.suave;
        if (dif) { flecha(ctx, xM, yy + 90, dif > 0, color); xM += 28; }
        texto(ctx, dif > 0 ? `sube ${dif}` : dif < 0 ? `baja ${-dif}` : "igual", xM, yy + 99, f(600, 27), color);
      }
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
    const dia = puestos(filas.slice().sort((a, b) => b.puntos - a.puntos || a.nombre.localeCompare(b.nombre)));
    const hoyDe = id => (filas.find(x => x.participante_id === id) || {}).puntos || 0;

    // se dibuja en un lienzo de sobra y al final se recorta a lo que ocupe
    const borrador = document.createElement("canvas");
    borrador.width = ANCHO; borrador.height = 5000;
    const ctx = borrador.getContext("2d");
    ctx.fillStyle = C.papel; ctx.fillRect(0, 0, ANCHO, 5000);

    let y = escenario(ctx, j, fecha, dia, once, jugador) + 36;

    // las dos columnas acaban a la vez: las filas de la general se reparten el
    // alto de la del día, y si no caben manda la general
    const w = (ANCHO - MARGEN * 2 - HUECO) / 2;
    const izq = clasificacionDia(dia, once, jugador, MARGEN, y, w);
    const altoIzq = medir(ctx, izq);
    const altoFila = Math.max(108, Math.min(190, (altoIzq - 72) / Math.max(1, general.length)));
    izq(ctx);
    const altoDer = clasificacionGeneral(general, hoyDe, jornadasJugadas, altoFila, MARGEN + w + HUECO, y, w)(ctx);
    y += Math.max(altoIzq, altoDer);

    raya(ctx, MARGEN, y, w); raya(ctx, MARGEN + w + HUECO, y, w);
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

  return { lienzo, imagen, compartir, letra };
})();
