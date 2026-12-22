/* Dónde va cada jugador en el campo. Lo usan la web (campoHTML, en app.js) y la
   imagen del resumen (resumen.js): así los dos dibujan el mismo once.

   Cada jugador puede tener un sitio preferido (pos1) y otro donde también juega
   (pos2). Va al preferido salvo que esté ocupado y en el otro haga más falta: el
   tercer central que también es lateral izquierdo se va a la izquierda si no hay
   nadie. Quien no tenga sitio puesto se coloca por su línea, en el centro.

   Es solo dibujo: nunca rechaza un once ni quita a nadie, por raro que sea. */

const CAMPO = (function () {

  // en este orden salen en Admin → Plantilla. Las siglas se comprueban en SQL.
  const SITIOS = [
    ["LI", "Lateral izquierdo"], ["LD", "Lateral derecho"], ["DFC", "Central"],
    ["EI", "Extremo izquierdo"], ["ED", "Extremo derecho"], ["MC", "Mediocentro"],
    ["MP", "Mediapunta"], ["DC", "Delantero centro"]
  ];

  const POR_LINEA = { POR: "POR", DEF: "DFC", MED: "MC", DEL: "DC" };

  // de arriba abajo; en cada fila, lo que va a la izquierda, al centro y a la derecha
  const FILAS = [
    { linea: "DEL", sitios: ["", "DC", ""] },
    { linea: null,  sitios: ["EI", "MP", "ED"] },
    { linea: "MED", sitios: ["", "MC", ""] },
    { linea: "DEF", sitios: ["LI", "DFC", "LD"] },
    { linea: "POR", sitios: ["", "POR", ""] }
  ];

  const CABEN = { DFC: 2, MC: 2 };        // en los demás, uno
  const VARIOS = ["DFC", "MC", "DC"];     // donde uno de más no queda raro
  const BANDAS = ["LI", "LD", "EI", "ED", "MP"];

  // cuánto desentona un reparto: lo menos posible gana
  function pega(cuantos, segundas) {
    let p = segundas;
    for (const s in cuantos) {
      const sobran = cuantos[s] - (CABEN[s] || 1);
      if (sobran > 0) p += sobran * sobran * (VARIOS.includes(s) ? .6 : 2);
    }
    // un hueco pesa menos que sacar a alguien de su sitio: solo decide si allí sobraba
    return p + BANDAS.filter(s => !cuantos[s]).length * .9;
  }

  // Prueba todas las combinaciones: con once jugadores son 2.048 como mucho.
  function repartir(js) {
    const opciones = js.map(j => {
      const uno = j.posicion === "POR" ? "POR" : j.pos1 || POR_LINEA[j.posicion] || "MC";
      return j.posicion !== "POR" && j.pos2 && j.pos2 !== uno ? [uno, j.pos2] : [uno];
    });
    let mejor = null, menos = Infinity;
    const cuantos = {}, van = [];
    (function prueba(i, segundas) {
      if (i === js.length) {
        const p = pega(cuantos, segundas);
        if (p < menos - 1e-9) { menos = p; mejor = van.slice(); }
        return;
      }
      opciones[i].forEach((s, k) => {
        cuantos[s] = (cuantos[s] || 0) + 1; van[i] = s;
        prueba(i + 1, segundas + k);
        cuantos[s]--;
      });
    })(0, 0);
    return mejor;
  }

  // a qué altura del ancho (de 0 a 1) va cada uno: las bandas pegadas a la raya
  // y los del centro repartidos en lo que queda
  function anchos(i, c, d) {
    const total = i + c + d, orilla = Math.max(i, d);
    const parejo = 1 - .4 * orilla >= .2 * c - 1e-9;
    const desde = parejo ? .2 * orilla : .2 * i;
    const hasta = 1 - (parejo ? .2 * orilla : .2 * d);
    const paso = Math.min(.24, (hasta - desde) / (c || 1));
    return Array.from({ length: total }, (_, k) =>
      k < i ? .1 + .2 * k
      : k >= i + c ? .9 - .2 * (total - 1 - k)
      : (desde + hasta) / 2 + paso * (k - i - (c - 1) / 2));
  }

  /* Devuelve las filas que tienen a alguien, de arriba abajo, y en cada una sus
     fichas de izquierda a derecha: { j, x }, o { hueco, x } si se piden los
     'huecos', que son los sitios por llenar (uno por línea). */
  function colocar(jugadores, huecos = false) {
    // siempre en el mismo orden, los haya elegido como los haya elegido
    const js = jugadores.slice().sort((a, b) => (a.id || 0) - (b.id || 0));
    const van = repartir(js);
    return FILAS.flatMap(({ linea, sitios }) => {
      const [i, c, d] = sitios.map(s => js.filter((_, k) => s && van[k] === s).map(j => ({ j })));
      if (huecos && linea && i.length + c.length + d.length < (linea === "POR" ? 1 : 5)) c.push({ hueco: linea });
      const todas = [...i, ...c, ...d];
      if (!todas.length) return [];
      if (todas.length <= 5) {
        const xs = anchos(i.length, c.length, d.length);
        return [todas.map((f, k) => ({ ...f, x: xs[k] }))];
      }
      // más de cinco no caben en una fila: se parten en varias
      const partes = Math.ceil(todas.length / 5), por = Math.ceil(todas.length / partes);
      return Array.from({ length: partes }, (_, n) => todas.slice(n * por, (n + 1) * por))
        .map(p => { const xs = anchos(0, p.length, 0); return p.map((f, k) => ({ ...f, x: xs[k] })); });
    });
  }

  return { SITIOS, colocar };
})();
