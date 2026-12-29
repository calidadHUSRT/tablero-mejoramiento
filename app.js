/* Tablero de Mejoramiento (PUMP, Planes de mejora y Efectividad) en JavaScript.
   Versión estática de app.py: no necesita servidor con Python. Los datos se cargan desde
   el Excel en el navegador de cada persona y se guardan solo en ese equipo (IndexedDB). */
(function () {
  "use strict";

  var M = window.Datos;
  // Colores del tema "Accessible City Park" del .pbix
  var VERDE = "#59A33A", AZUL = "#2D386D", DORADO = "#AD8F21", ROJO = "#C62828", GRIS = "#C9CDD3";
  var ALMERA = "https://sgi.almeraim.com/sgi/secciones/sigspa/mod_estrategico/" +
    "mejoramiento/atender_recomendacion.php?atencionid=";
  // actualizar.html (solo en el equipo de quien publica) abre el tablero en modo de actualización
  var ADMIN = document.documentElement.getAttribute("data-modo") === "admin";
  // Usuarios (de Almera) que en el tablero público también ven "Actualizar datos".
  // El usuario llega en la dirección: ...?usuario=lmalfonsoc (lo pone el iframe de Almera o el enlace).
  // No es una clave: quien escriba la dirección también ve la pestaña. Pero solo procesa el Excel en su
  // propio navegador; para publicar para todos hace falta permiso de escritura en GitHub.
  var EDITORES = ["lmalfonsoc","easichacag"];
  var USUARIO = "";
  try { USUARIO = (new URLSearchParams(location.search).get("usuario") || "").trim().toLowerCase(); } catch (e) { /* sin parámetros */ }
  var EDITOR = !ADMIN && EDITORES.indexOf(USUARIO) >= 0;
  var PAGINAS = [["pump", "PUMP"], ["planes", "Planes de mejora"], ["efectividad", "Efectividad"],
    ["datos", "Actualizar datos"]];
  if (!ADMIN && !EDITOR) PAGINAS = PAGINAS.filter(function (x) { return x[0] !== "datos"; });
  var AYUDA = "Clic: elige una opción. Ctrl + clic: suma o quita opciones.";
  var CONFIG = { displayModeBar: false, responsive: true };
  // Colores de las porciones, de la más grande a la más chica
  var PALETA = ["#2D386D", "#59A33A", "#AD8F21", "#5C97D2", "#8CC56F", "#D9C98A", "#4F5A94",
    "#3E7A26", "#C62828", "#7FB2E5", "#9AA0A8", "#6B4F9E", "#E08E2B", "#B5BCC6"];

  var estado = {
    datos: [], origen: "Sin datos", pagina: "pump",
    p: { anio: [], trimestre: [], mes: [], unidad: "" },
    fuentes: [],                       // Fuentes de mejora: compartidas entre PUMP y Efectividad
    r: { anio: "todos", mes: "" },     // Rezagos
    m: { anio: [], trimestre: [], fuente: [] },
    e: { anio: [], trimestre: [], ver: "si", efe: "si" },
  };
  var pintables = [];  // controles que se vuelven a marcar en cada actualización
  var ui = {};         // nodos que se llenan en cada actualización

  // ------------------------------------------------------------ Formatos
  function miles(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function pct(x) { return (x * 100).toFixed(1).replace(".", ",") + "%"; }
  function parte(n, total) { return total ? n / total : 0; }
  function colorPorcion(i) { return PALETA[i % PALETA.length]; }
  function ordenar(lista) { return lista.slice().sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; }); }

  // ---------------------------------------------------------- Elementos
  /** h("div", {className: "x", onclick: f, "data-a": 1}, hijos...) */
  function h(etiqueta, props) {
    var el = document.createElement(etiqueta);
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "style") Object.assign(el.style, v);
      else if (k.indexOf("on") === 0) el.addEventListener(k.slice(2), v);
      else if (k === "className" || k === "textContent" || k === "htmlFor" || k === "value") el[k] = v;
      else el.setAttribute(k, v === true ? "" : v);
    });
    poner(el, Array.prototype.slice.call(arguments, 2));
    return el;
  }
  function poner(el, hijos) {
    hijos.forEach(function (c) {
      if (c === null || c === undefined || c === false) return;
      if (Array.isArray(c)) poner(el, c);
      else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    });
  }
  function llenar(el) {
    el.replaceChildren();
    poner(el, Array.prototype.slice.call(arguments, 1));
  }
  function ver(el, si) { el.style.display = si ? "" : "none"; }

  // ---------------------------------------------------------- Controles
  /** Selección como en Power BI: clic = solo esa opción (otra vez = ninguna); Ctrl + clic = suma o quita. */
  function elegir(e, actuales, valor) {
    if (e.ctrlKey || e.metaKey) {
      return actuales.indexOf(valor) >= 0
        ? actuales.filter(function (v) { return v !== valor; })
        : actuales.concat([valor]);
    }
    return actuales.length === 1 && actuales[0] === valor ? [] : [valor];
  }

  function seleccion(opciones, obtener, fijar, clase, conCaja) {
    var cont = h("div", { className: clase, title: AYUDA, role: "group" });
    var botones = opciones.map(function (o) {
      var b = h("button", {
        type: "button", className: "opcion",
        onclick: function (e) { fijar(elegir(e, obtener(), o)); actualizar(); },
      }, conCaja ? h("span", { className: "caja", "aria-hidden": "true" }) : null, String(o));
      cont.appendChild(b);
      return [b, o];
    });
    cont.pintar = function () {
      var v = obtener();
      botones.forEach(function (x) { x[0].setAttribute("aria-pressed", v.indexOf(x[1]) >= 0 ? "true" : "false"); });
    };
    pintables.push(cont);
    return cont;
  }

  function botones(titulo, opciones, obtener, fijar) {
    return h("div", { className: "grupo" }, h("div", { className: "rotulo" }, titulo),
      seleccion(opciones, obtener, fijar, "botones"));
  }

  /** Grupo de botones donde siempre hay exactamente una opción elegida */
  function radio(opciones, obtener, fijar, clase) {
    var cont = h("div", { className: "botones " + (clase || ""), role: "radiogroup" });
    var lista = opciones.map(function (o) {
      var b = h("button", {
        type: "button", className: "opcion", role: "radio",
        onclick: function () { fijar(o[1]); actualizar(); },
      }, o[0]);
      cont.appendChild(b);
      return [b, o[1]];
    });
    cont.pintar = function () {
      var v = obtener();
      lista.forEach(function (x) {
        x[0].setAttribute("aria-pressed", x[1] === v ? "true" : "false");
        x[0].setAttribute("aria-checked", x[1] === v ? "true" : "false");
      });
    };
    pintables.push(cont);
    return cont;
  }

  function desplegable(id, opciones, vacio, obtener, fijar) {
    var sel = h("select", { id: id, className: "lista", onchange: function () {
      var o = opciones[sel.selectedIndex - 1];
      fijar(o === undefined ? "" : o);
      actualizar();
    } }, h("option", { value: "" }, vacio), opciones.map(function (o) { return h("option", {}, String(o)); }));
    sel.pintar = function () { sel.selectedIndex = opciones.indexOf(obtener()) + 1; };
    pintables.push(sel);
    return sel;
  }

  function tarjeta(valor, texto, icono) {
    return h("div", { className: "tarjeta" },
      icono ? h("img", { src: "iconos/" + icono, alt: "" }) : null,
      h("div", {}, h("div", { className: "numero" }, miles(valor)), h("div", { className: "texto" }, texto)));
  }

  function tabla(encabezados, filas, vacio, clase) {
    if (!filas.length) return h("p", { className: "aviso" }, vacio || "No hay registros con estos filtros.");
    return h("table", { className: clase || "" },
      h("thead", {}, h("tr", {}, encabezados.map(function (e) { return h("th", {}, e); }))),
      h("tbody", {}, filas));
  }

  function enlace(atencion) {
    if (atencion === null || atencion === undefined) return "—";
    return h("a", { href: ALMERA + encodeURIComponent(atencion), target: "_blank", rel: "noopener noreferrer" },
      String(atencion));
  }

  function panel(titulo) {
    return h("section", { className: "panel" }, h("h2", {}, titulo), Array.prototype.slice.call(arguments, 1));
  }

  // ------------------------------------------------------------ Gráficos
  function base(layout) {
    return Object.assign({
      margin: { l: 10, r: 10, t: 10, b: 10 },
      paper_bgcolor: "rgba(0,0,0,0)", plot_bgcolor: "rgba(0,0,0,0)",
      font: { family: "Segoe UI, Arial, sans-serif", size: 12, color: "#222" },
      separators: ",.", showlegend: false,
    }, layout);
  }

  function sinDatos(texto) {
    return { data: [], layout: base({
      xaxis: { visible: false }, yaxis: { visible: false },
      annotations: [{ text: texto || "No hay datos con estos filtros", showarrow: false,
        font: { size: 14, color: "#666" } }],
    }) };
  }

  // Los gráficos se ajustan cuando cambia el tamaño de su recuadro (ventana, página o tarjeta)
  var observador = new ResizeObserver(function (entradas) {
    entradas.forEach(function (e) {
      var div = e.target;
      if (div._fullLayout && div.offsetParent !== null) window.Plotly.Plots.resize(div);
    });
  });

  function dibujar(div, fig) {
    window.Plotly.react(div, fig.data, fig.layout, CONFIG);
    if (!div._observado) { div._observado = true; observador.observe(div); }
  }

  function graficoMeses(df) {
    var d = M.porMes(df);
    if (!d.length) return sinDatos();
    var meses = d.map(function (x) { return x.mes; });
    var max = Math.max.apply(null, d.map(function (x) { return x.total; }));
    return {
      data: [
        { type: "bar", x: meses, y: d.map(function (x) { return x.total; }), name: "Total actividades",
          marker: { color: VERDE }, text: d.map(function (x) { return x.total; }), textposition: "outside", cliponaxis: false },
        { type: "bar", x: meses, y: d.map(function (x) { return x.terminadas; }), name: "Acciones terminadas",
          marker: { color: AZUL }, text: d.map(function (x) { return x.terminadas; }), textposition: "outside", cliponaxis: false },
        { type: "scatter", x: meses, y: d.map(function (x) { return x.pct; }), name: "% de cumplimiento", yaxis: "y2",
          mode: "lines+markers+text", line: { color: DORADO, width: 3 }, marker: { size: 8 },
          text: d.map(function (x) { return "<b>" + pct(x.pct) + "</b>"; }), textposition: "top center", cliponaxis: false },
      ],
      // La línea ocupa la franja de arriba y las barras la de abajo: no se tapan
      layout: base({
        barmode: "group", bargap: 0.35, showlegend: true, hovermode: "x unified",
        legend: { orientation: "h", y: 1.02, yanchor: "bottom", x: 0 },
        margin: { l: 10, r: 10, t: 34, b: 24 },
        xaxis: { fixedrange: true },
        yaxis: { visible: false, range: [0, max * 1.75], fixedrange: true },
        yaxis2: { visible: false, overlaying: "y", range: [-2.6, 1.55], fixedrange: true, tickformat: ".1%" },
      }),
    };
  }

  function pastel(serie, unidad, colores) {
    if (!serie.length) return sinDatos();
    var total = serie.reduce(function (s, x) { return s + x[1]; }, 0);
    return {
      data: [{
        type: "pie", labels: serie.map(function (x) { return x[0]; }), values: serie.map(function (x) { return x[1]; }),
        sort: false, direction: "clockwise", rotation: 0,
        marker: { colors: serie.map(function (x) { return colores[x[0]]; }), line: { color: "white", width: 1.5 } },
        // % dentro solo en las porciones que tienen espacio; el resto está en la leyenda y al pasar el ratón
        text: serie.map(function (x) { return x[1] / total >= 0.04 ? pct(x[1] / total) : ""; }),
        textinfo: "text", textposition: "inside", insidetextorientation: "horizontal",
        textfont: { color: "white", size: 12 },
        customdata: serie.map(function (x) { return miles(x[1]) + " " + unidad + " (" + pct(x[1] / total) + ")"; }),
        hovertemplate: "%{label}<br>%{customdata}<extra></extra>",
      }],
      layout: base({ margin: { l: 4, r: 4, t: 4, b: 4 } }),
    };
  }

  function dona(partes) {
    var total = partes.reduce(function (s, p) { return s + p[1]; }, 0);
    if (!total) return sinDatos();
    return {
      data: [{
        type: "pie", labels: partes.map(function (p) { return p[0]; }), values: partes.map(function (p) { return p[1]; }),
        hole: 0.58, sort: false,
        marker: { colors: partes.map(function (p) { return p[2]; }), line: { color: "white", width: 3 } },
        text: partes.map(function (p) { return p[1] ? p[0] + "<br><b>" + miles(p[1]) + "</b> (" + pct(p[1] / total) + ")" : ""; }),
        textinfo: "text", textposition: "outside", hoverinfo: "skip", automargin: true,
      }],
      layout: base({ margin: { l: 10, r: 10, t: 24, b: 24 }, annotations: [
        { text: "<b>" + miles(total) + "</b>", x: 0.5, y: 0.5, showarrow: false, font: { size: 24 } }] }),
    };
  }

  // ---------------------------------------- Pastel de fuentes con leyenda
  /** Pastel + leyenda interactiva. obtener/fijar: las fuentes elegidas de esa página. */
  function pastelConLeyenda(obtener, fijar) {
    var grafico = h("div", { className: "grafico alto-pastel" });
    var resumen = h("div", { style: { display: "none", height: "100%" } });
    var leyenda = h("ul", { className: "leyenda" });
    var nodo = h("div", { className: "pastel" }, h("div", { className: "visual" }, grafico, resumen), leyenda);
    return { nodo: nodo, grafico: grafico, resumen: resumen, leyenda: leyenda, obtener: obtener, fijar: fijar };
  }

  function pintarLeyenda(pz, serie, colores) {
    var elegidas = pz.obtener(), total = serie.reduce(function (s, x) { return s + x[1]; }, 0);
    llenar(pz.leyenda, serie.map(function (x) {
      var f = x[0], activa = elegidas.indexOf(f) >= 0;
      return h("li", {}, h("button", {
        type: "button", className: activa ? "item activo" : "item", "aria-pressed": activa ? "true" : "false",
        title: f + "\nClic: filtrar por esta fuente · Ctrl + clic: sumar o quitar",
        onclick: function (e) { pz.fijar(elegir(e, pz.obtener(), f)); actualizar(); },
      },
      h("span", { className: "muestra", style: { background: colores[f] } }),
      h("span", { className: "nombre" }, f),
      h("span", { className: "valor" }, miles(x[1]) + " · " + pct(x[1] / total))));
    }));
  }

  function dibujarPastel(pz, serie, unidad, colores) {
    dibujar(pz.grafico, pastel(serie, unidad, colores));
    if (!pz.grafico._clicConectado && pz.grafico.on) {
      pz.grafico._clicConectado = true;
      pz.grafico.on("plotly_click", function (ev) {
        var f = ev && ev.points && ev.points[0] && ev.points[0].label;
        if (f === undefined) return;
        var elegidas = pz.obtener();
        pz.fijar(elegidas.length === 1 && elegidas[0] === f ? [] : [f]);
        actualizar();
      });
    }
  }

  /** Tarjeta que reemplaza al pastel cuando hay fuentes elegidas (un pastel de una porción diría 100%) */
  function tarjetaResumen(elegidas, colores, cifra, nombre, total, detalles) {
    return h("div", { className: "resumen" },
      h("div", { className: "chips" }, elegidas.map(function (f) {
        return h("span", { className: "chip" }, h("i", { style: { background: colores[f] || GRIS } }), f);
      })),
      h("div", { className: "cifra" }, miles(cifra)),
      h("div", { className: "nombre-cifra" }, nombre),
      h("div", { className: "parte" }, pct(parte(cifra, total)) + " del total (" + miles(total) + ")"),
      h("div", { className: "detalles" }, detalles.map(function (d) { return h("span", {}, d); })),
      h("div", { className: "pista" }, "Clic otra vez en la fuente para volver al gráfico"));
  }

  /** Muestra el pastel o, con fuentes elegidas, la tarjeta de resumen */
  function mostrarPastelOResumen(pz, conResumen, tarjeta) {
    ver(pz.grafico, !conResumen);
    ver(pz.resumen, conResumen);
    llenar(pz.resumen, conResumen ? tarjeta : null);
  }

  // -------------------------------------------------------------- Páginas
  function filtrosInicio(f) {
    var anios = ordenar(M.valores(estado.datos, "anio_inicio"));
    var trimestres = ordenar(M.valores(estado.datos, "trimestre_inicio"));
    return h("div", { className: "fila-filtros" },
      botones("Año de inicio", anios, function () { return f.anio; }, function (v) { f.anio = v; }),
      botones("Trimestre de inicio", trimestres, function () { return f.trimestre; }, function (v) { f.trimestre = v; }),
      h("span", { className: "ayuda" }, AYUDA));
  }

  function construirPump() {
    var df = estado.datos, p = estado.p;
    var anios = ordenar(M.valores(df, "anio"));
    var presentes = new Set(M.valores(df, "mes"));
    var meses = M.MESES.filter(function (x) { return presentes.has(x); });
    var fuentes = function () { return estado.fuentes; };
    ui.p = {
      tarjetas: h("div", { className: "tarjetas" }),
      meses: h("div", { className: "grafico alto-meses" }),
      pastel: pastelConLeyenda(fuentes, function (v) { estado.fuentes = v; }),
      rAnio: h("div"), rMes: h("div"),
      rTabla: h("div", { className: "desplazar" }), rTotal: h("div", { className: "total" }),
      mesGrupo: h("div", { className: "grupo" }), listaMeses: meses, mesesVisibles: null,
    };
    return h("div", { id: "pagina-pump", className: "pagina" },
      h("div", { className: "fila-filtros" },
        botones("Año", anios, function () { return p.anio; }, function (v) { p.anio = v; }),
        botones("Trimestre", ordenar(M.valores(df, "trimestre")), function () { return p.trimestre; }, function (v) { p.trimestre = v; }),
        ui.p.mesGrupo,
        h("span", { className: "ayuda" }, AYUDA)),
      h("div", { className: "con-lateral" },
        h("aside", {},
          h("label", { className: "rotulo", htmlFor: "p-unidad" }, "Proceso / Subproceso"),
          desplegable("p-unidad", ordenar(M.valores(df, "unidad")), "Todos",
            function () { return p.unidad; }, function (v) { p.unidad = v; }),
          h("button", { type: "button", className: "refrescar", onclick: function () {
            // Igual que el marcador LIMPIO: quita los filtros y conserva el Año
            p.trimestre = []; p.mes = []; p.unidad = ""; estado.fuentes = [];
            actualizar();
          } }, "Refrescar"),
          h("div", { className: "rotulo" }, "Fuentes de mejora"),
          seleccion(ordenar(M.valores(df, "fuente")), fuentes, function (v) { estado.fuentes = v; }, "casillas", true)),
        h("div", { className: "contenido" },
          ui.p.tarjetas,
          panel("Acciones planeadas, terminadas y % de cumplimiento", ui.p.meses),
          h("div", { className: "dos" },
            panel("Acciones por fuente (clic en el pastel o en la lista para filtrar)", ui.p.pastel.nodo),
            panel("Rezagos: acciones sin terminar",
              h("div", { className: "fila-rezago" }, ui.p.rAnio, ui.p.rMes),
              ui.p.rTabla, ui.p.rTotal)))));
  }

  /** Al elegir trimestre, el filtro Mes muestra solo sus meses y suelta los que quedan fuera */
  function pintarMeses() {
    var p = estado.p;
    var visibles = ui.p.listaMeses.filter(function (x) {
      return !p.trimestre.length || p.trimestre.indexOf("T" + (Math.floor(M.MESES.indexOf(x) / 3) + 1)) >= 0;
    });
    p.mes = p.mes.filter(function (x) { return visibles.indexOf(x) >= 0; });
    if (ui.p.mesesVisibles && ui.p.mesesVisibles.join() === visibles.join()) return;
    ui.p.mesesVisibles = visibles;
    pintables = pintables.filter(function (c) { return !ui.p.mesGrupo.contains(c); });
    llenar(ui.p.mesGrupo, h("div", { className: "rotulo" }, "Mes"),
      seleccion(visibles, function () { return p.mes; }, function (v) { p.mes = v; }, "botones"));
  }

  function actualizarPump() {
    pintarMeses();
    var p = estado.p, fuente = estado.fuentes;
    var sinFuente = M.filtrar(estado.datos, { anio: p.anio, trimestre: p.trimestre, mes: p.mes, unidad: p.unidad });
    var df = M.filtrar(sinFuente, { fuente: fuente });
    llenar(ui.p.tarjetas,
      tarjeta(M.acciones(df), "Total acciones", "suma.png"),
      tarjeta(M.hallazgos(df), "Hallazgos", "buscar.png"),
      tarjeta(M.verificados(df), "Hallazgos verificados", "estrella.png"),
      tarjeta(M.noVerificados(df), "Hallazgos no verificados", "portapapeles.png"),
      tarjeta(M.efectivas(df), "Efectivas", "efectivas.png"),
      tarjeta(M.noEfectivas(df), "No efectivas", "ineficaz.png"),
      tarjeta(M.seguimientoFinal(df), "Seguimiento final", "lapiz.png"));
    dibujar(ui.p.meses, graficoMeses(df));

    // La leyenda muestra siempre todas las fuentes, cada una con su color fijo
    var todas = M.porFuente(sinFuente, "actividad"), colores = {};
    todas.forEach(function (x, i) { colores[x[0]] = colorPorcion(i); });
    pintarLeyenda(ui.p.pastel, todas, colores);
    if (fuente.length) {
      var acciones = M.acciones(df);
      mostrarPastelOResumen(ui.p.pastel, true, tarjetaResumen(fuente, colores, acciones, "acciones",
        M.acciones(sinFuente), ["Hallazgos: " + miles(M.hallazgos(df)),
          "Terminadas: " + pct(parte(M.accionesTerminadas(df), acciones))]));
    } else {
      mostrarPastelOResumen(ui.p.pastel, false);
      dibujarPastel(ui.p.pastel, M.porFuente(df, "actividad"), "acciones", colores);
    }
    actualizarRezagos();
  }

  /** Como en el .pbix: Rezagos no depende de Año, Trimestre ni Mes de arriba */
  function actualizarRezagos() {
    var r = estado.r;
    var d = M.rezagos(M.filtrar(estado.datos, { fuente: estado.fuentes, unidad: estado.p.unidad }));
    var anios = ordenar(Array.from(new Set(d.map(function (x) { return x.anio; }))));
    var presentes = new Set(d.map(function (x) { return x.mes; }));
    var meses = M.MESES.filter(function (x) { return presentes.has(x); });
    if (anios.indexOf(r.anio) < 0) r.anio = "todos";
    if (meses.indexOf(r.mes) < 0) r.mes = "";
    d = M.filtrar(d, { anio: r.anio === "todos" ? null : [r.anio], mes: r.mes ? [r.mes] : null });

    pintables = pintables.filter(function (c) { return !ui.p.rAnio.contains(c) && !ui.p.rMes.contains(c); });
    var opciones = [["Todos", "todos"]].concat(anios.map(function (a) { return [String(a), a]; }));
    llenar(ui.p.rAnio, radio(opciones, function () { return r.anio; }, function (v) { r.anio = v; }, "chicos"));
    llenar(ui.p.rMes, desplegable("r-mes", meses, "Todos los meses", function () { return r.mes; }, function (v) { r.mes = v; }));
    llenar(ui.p.rTabla, tabla(["Rezago", "ID Atención", "Responsable", "Fuente de mejora"], d.map(function (f) {
      return h("tr", {}, h("td", { className: "centro" }, f.rezago), h("td", {}, enlace(f.atencion)),
        h("td", {}, f.responsable || "Sin responsable"), h("td", {}, f.fuente));
    }), "No hay acciones pendientes."));
    llenar(ui.p.rTotal, "Total de rezagos: " + miles(d.reduce(function (s, x) { return s + x.rezago; }, 0)));
  }

  function construirPlanes() {
    var m = estado.m;
    ui.m = {
      tarjetas: h("div", { className: "tarjetas" }),
      pastel: pastelConLeyenda(function () { return m.fuente; }, function (v) { m.fuente = v; }),
      titulo: h("span", {}, "Detalle"),
      tabla: h("div", { className: "desplazar" }),
    };
    return h("div", { id: "pagina-planes", className: "pagina" },
      filtrosInicio(m),
      ui.m.tarjetas,
      h("div", { className: "dos" },
        panel("Planes por fuente de mejora (clic en el pastel o en la lista para filtrar)", ui.m.pastel.nodo),
        panel(ui.m.titulo, ui.m.tabla)));
  }

  function tablaPlanes(lista) {
    return tabla(["Plan", "ID Atención", "Hallazgo", "Proceso", "Acciones terminadas"], lista.map(function (r) {
      return h("tr", {},
        h("td", { className: "centro" }, String(r.plan)),
        h("td", {}, enlace(r.atencion)),
        h("td", {}, h("div", { className: "recorte", title: r.hallazgo }, r.hallazgo)),
        h("td", {}, r.unidad || "—"),
        h("td", { className: "centro", title: pct(parte(r.terminadas, r.acciones)) + " de las acciones terminadas" },
          miles(r.terminadas) + " de " + miles(r.acciones)));
    }), null, "lista-planes");
  }

  function actualizarPlanes() {
    var m = estado.m, fuente = m.fuente;
    var sinFuente = M.filtrar(estado.datos, { anio_inicio: m.anio, trimestre_inicio: m.trimestre });
    var df = M.filtrar(sinFuente, { fuente: fuente });
    var todas = M.porFuente(sinFuente, "plan"), colores = {};
    todas.forEach(function (x, i) { colores[x[0]] = colorPorcion(i); });
    pintarLeyenda(ui.m.pastel, todas, colores);
    var planes = M.planes(df);
    llenar(ui.m.tarjetas, tarjeta(planes, "Planes de mejora", "repetir.png"));
    if (fuente.length) {  // con fuentes elegidas: tarjeta en vez del pastel y la lista de sus planes
      var acciones = M.acciones(df);
      mostrarPastelOResumen(ui.m.pastel, true, tarjetaResumen(fuente, colores, planes, "planes de mejora",
        M.planes(sinFuente), ["Acciones: " + miles(acciones),
          "Terminadas: " + pct(parte(M.accionesTerminadas(df), acciones)),
          "Planes terminados: " + miles(M.planesTerminados(df))]));
      llenar(ui.m.titulo, "Planes de " + fuente.join(", ") + " (" + miles(planes) + ")");
      llenar(ui.m.tabla, tablaPlanes(M.listaPlanes(df)));
      return;
    }
    var s = M.porFuente(df, "plan");
    mostrarPastelOResumen(ui.m.pastel, false);
    dibujarPastel(ui.m.pastel, s, "planes", colores);
    var filas = s.map(function (x) { return h("tr", {}, h("td", {}, x[0]), h("td", { className: "centro" }, miles(x[1]))); });
    if (filas.length) {
      filas.push(h("tr", { className: "fila-total" }, h("td", {}, "Total"), h("td", { className: "centro" }, miles(planes))));
    }
    llenar(ui.m.titulo, "Detalle");
    llenar(ui.m.tabla, tabla(["Fuente de mejora", "Planes"], filas));
  }

  function construirEfectividad() {
    var e = estado.e;
    ui.e = {
      verificados: h("div", { className: "grafico alto-efectividad" }),
      efectivos: h("div", { className: "grafico alto-efectividad" }),
      tablaVer: h("div", { className: "desplazar" }),
      tablaEfe: h("div", { className: "desplazar" }),
    };
    return h("div", { id: "pagina-efectividad", className: "pagina" },
      filtrosInicio(e),
      h("div", { className: "con-lateral" },
        h("aside", {},
          h("div", { className: "rotulo" }, "Fuentes de mejora"),
          seleccion(ordenar(M.valores(estado.datos, "fuente")), function () { return estado.fuentes; },
            function (v) { estado.fuentes = v; }, "casillas", true)),
        h("div", { className: "dos cuatro" },
          panel("Hallazgos verificados y no verificados", ui.e.verificados),
          panel("Hallazgos efectivos y no efectivos", ui.e.efectivos),
          panel("Detalle de verificación",
            radio([["Verificados", "si"], ["No verificados", "no"]], function () { return e.ver; }, function (v) { e.ver = v; }, "chicos"),
            ui.e.tablaVer),
          panel("Detalle de efectividad",
            radio([["Efectivos", "si"], ["No efectivos", "no"]], function () { return e.efe; }, function (v) { e.efe = v; }, "chicos"),
            ui.e.tablaEfe))));
  }

  function actualizarEfectividad() {
    var e = estado.e;
    var df = M.filtrar(estado.datos, { anio_inicio: e.anio, trimestre_inicio: e.trimestre, fuente: estado.fuentes });
    var detalle = M.detalleHallazgos(df);
    var dVer = detalle.filter(function (f) { return (f.estado_atencion === "Verificado") === (e.ver === "si"); });
    var dEfe = detalle.filter(function (f) { return f.efectivo === (e.efe === "si" ? "Si" : "No"); });
    dibujar(ui.e.verificados, dona([["Verificados", M.verificados(df), VERDE], ["No verificados", M.noVerificados(df), GRIS]]));
    dibujar(ui.e.efectivos, dona([["Efectivos", M.efectivas(df), VERDE], ["No efectivos", M.noEfectivas(df), ROJO]]));
    llenar(ui.e.tablaVer, tabla(["Fuente de mejora", "ID Atención", "Hallazgo", "Estado"], dVer.map(function (f) {
      return h("tr", {}, h("td", {}, f.fuente), h("td", {}, enlace(f.atencion)), h("td", {}, f.hallazgo), h("td", {}, f.estado_atencion));
    }), null, "larga"));
    llenar(ui.e.tablaEfe, tabla(["Fuente de mejora", "ID Atención", "Hallazgo"], dEfe.map(function (f) {
      return h("tr", {}, h("td", {}, f.fuente), h("td", {}, enlace(f.atencion)), h("td", {}, f.hallazgo));
    }), null, "larga"));
  }

  // ------------------------------------------------------ Actualizar datos
  function construirDatos() {
    ui.d = { resultado: h("div", { className: "resultado" }) };
    var entrada = h("input", { type: "file", accept: ".xlsx", onchange: function () {
      if (entrada.files[0]) cargarArchivo(entrada.files[0]);
      entrada.value = "";
    } });
    var zona = h("label", { className: "subir" }, entrada,
      "Arrastra aquí el archivo .xlsx o ", h("b", {}, "haz clic para elegirlo"));
    zona.addEventListener("dragover", function (e) { e.preventDefault(); zona.classList.add("encima"); });
    zona.addEventListener("dragleave", function () { zona.classList.remove("encima"); });
    zona.addEventListener("drop", function (e) {
      e.preventDefault();
      zona.classList.remove("encima");
      if (e.dataTransfer.files[0]) cargarArchivo(e.dataTransfer.files[0]);
    });
    return h("div", { id: "pagina-datos", className: "pagina" }, h("section", { className: "panel carga" },
      h("h2", {}, "Actualizar datos"),
      h("p", {}, "Carga la exportación de acciones del SGI tal como se descarga, o el archivo ",
        h("b", {}, "Acciones_Mejorado.xlsx"), " ya procesado. El tablero aplica las mismas reglas del ETL."),
      zona,
      ui.d.resultado,
      h("p", { className: "privado" }, "El archivo se procesa en este navegador: no se sube a ningún servidor. ",
        "Para que todos vean los datos nuevos, publícalos después de cargarlos."),
      h("button", { type: "button", className: "borrar", onclick: borrarDatos }, "Borrar los datos de este equipo")));
  }

  function aviso(clase, texto) { return h("p", { className: clase, role: clase === "mal" ? "alert" : "status" }, texto); }

  async function cargarArchivo(archivo) {
    llenar(ui.d.resultado, aviso("ojo", "Leyendo " + archivo.name + "…"));
    if (!/\.xlsx$/i.test(archivo.name)) {
      llenar(ui.d.resultado, aviso("mal", "El archivo debe ser un Excel .xlsx."));
      return;
    }
    var r;
    try {
      r = await M.leerExcel(await archivo.arrayBuffer());
    } catch (err) {
      llenar(ui.d.resultado, aviso("mal", err && err.message ? err.message : "No se pudo leer el archivo."));
      return;
    }
    var antes = M.acciones(estado.datos), ahora = M.acciones(r.datos);
    var origen = archivo.name + " · " + new Date().toLocaleString("es-CO", {
      day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    estado.datos = r.datos;
    estado.origen = origen;
    try { await Almacen.guardar({ datos: r.datos, origen: origen }); } catch (e) { /* sin almacenamiento: sigue en memoria */ }
    construir();
    var filas = [["Tipo de archivo", r.tipo], ["Filas en el archivo", miles(r.filasExcel)],
      ["Descartadas por no tener fecha de terminación", miles(r.descartadas)],
      ["Acciones en el reporte (sin 2024)", miles(ahora)], ["Acciones que había antes", miles(antes)]];
    llenar(ui.d.resultado,
      aviso("bien", "Reporte generado con " + archivo.name),
      h("table", {}, h("tbody", {}, filas.map(function (f) {
        return h("tr", {}, h("td", {}, f[0]), h("td", { className: "centro" }, f[1]));
      }))),
      antes && ahora < antes ? aviso("ojo", "Hay menos acciones que antes. Revisa que no sea una exportación antigua o con filtros.") : null,
      h("button", { type: "button", className: "ver", onclick: function () { irA("pump"); } }, "Ver el reporte"),
      EDITOR ? bloquePublicarDirecto() : bloquePublicar());
  }

  // ------------------------------------------------- Publicar para todos
  var SUBIR_EN_GITHUB = "https://github.com/calidadHUSRT/tablero-mejoramiento/upload/main";
  var REPO_API = "https://api.github.com/repos/calidadHUSRT/tablero-mejoramiento";
  var RAMA = "main";
  var LLAVE_TOKEN = "tablero-mejoramiento-token-github";

  // Token personal de GitHub de quien publica: se escribe en el tablero y se guarda SOLO en su navegador.
  // Nunca va en el código (el repositorio es público).
  function tokenGuardado() {
    try { return sessionStorage.getItem(LLAVE_TOKEN) || localStorage.getItem(LLAVE_TOKEN) || ""; } catch (e) { return ""; }
  }
  function guardarToken(token, recordar) {
    try {
      sessionStorage.setItem(LLAVE_TOKEN, token);
      if (recordar) localStorage.setItem(LLAVE_TOKEN, token); else localStorage.removeItem(LLAVE_TOKEN);
    } catch (e) { /* el navegador no deja guardar: se pide cada vez */ }
  }
  function olvidarToken() {
    try { sessionStorage.removeItem(LLAVE_TOKEN); localStorage.removeItem(LLAVE_TOKEN); } catch (e) { /* nada */ }
  }

  /** texto -> base64 (UTF-8), por partes para no reventar con archivos grandes */
  function aBase64(texto) {
    var bytes = new TextEncoder().encode(texto), partes = [];
    for (var i = 0; i < bytes.length; i += 0x8000) {
      partes.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)));
    }
    return btoa(partes.join(""));
  }

  async function llamarGitHub(token, metodo, ruta, cuerpo) {
    var r = await fetch(REPO_API + ruta, {
      method: metodo, cache: "no-store",
      headers: { "Authorization": "Bearer " + token, "Accept": "application/vnd.github+json",
                 "X-GitHub-Api-Version": "2022-11-28" },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    var datos = null;
    try { datos = await r.json(); } catch (e) { /* sin cuerpo */ }
    if (!r.ok) {
      var err = new Error((datos && datos.message) || ("HTTP " + r.status));
      err.estado = r.status;
      throw err;
    }
    return datos;
  }

  /** sha actual de datos.json en la rama (null si no existe). La lista de la carpeta sirve aunque el archivo pase de 1 MB. */
  async function shaActual(token) {
    var lista = await llamarGitHub(token, "GET", "/contents/?ref=" + RAMA);
    var f = (lista || []).filter(function (x) { return x.name === Compartir.ARCHIVO; })[0];
    return f ? f.sha : null;
  }

  async function publicarEnGitHub(token, texto) {
    var cuerpo = { message: "Datos actualizados por " + (USUARIO || "editor") + " desde el tablero",
                   content: aBase64(texto), branch: RAMA };
    for (var intento = 1; intento <= 2; intento++) {
      var sha = await shaActual(token);
      if (sha) cuerpo.sha = sha; else delete cuerpo.sha;
      try {
        return await llamarGitHub(token, "PUT", "/contents/" + Compartir.ARCHIVO, cuerpo);
      } catch (e) {
        if ((e.estado === 409 || e.estado === 422) && intento === 1) continue;  // alguien publicó justo antes
        throw e;
      }
    }
  }

  function mensajeError(e) {
    if (e.estado === 401) return "El token no es válido o ya venció. Escribe uno nuevo.";
    if (e.estado === 403 || e.estado === 404)
      return "Ese token no tiene permiso para escribir en el repositorio calidadHUSRT/tablero-mejoramiento " +
        "(necesita acceso a ese repositorio con permiso Contents: Read and write).";
    if (e instanceof TypeError) return "No se pudo conectar con GitHub. Revisa la conexión a internet.";
    return "GitHub no aceptó la publicación: " + (e.message || e);
  }

  /** Publicar directo desde el navegador (editores): sube datos.json al repositorio con el token de la persona */
  function bloquePublicarDirecto() {
    var salida = h("div", {});
    var campo = h("input", { type: "password", className: "clave token", placeholder: "Token de GitHub (github_pat_…)",
      autocomplete: "off", spellcheck: "false" });
    var recordar = h("input", { type: "checkbox" });
    var cajaToken = h("div", { className: "caja-token" },
      h("label", { className: "etiqueta-token" }, "Token de GitHub", campo),
      h("label", { className: "recordar" }, recordar, " Recordar en este equipo"));
    var olvidar = h("button", { type: "button", className: "borrar", onclick: function () {
      olvidarToken(); ver(cajaToken, true); ver(olvidar, false);
      llenar(salida, aviso("bien", "Se borró el token de este navegador."));
    } }, "Olvidar el token");
    var guardado = tokenGuardado();
    ver(cajaToken, !guardado); ver(olvidar, !!guardado);

    var boton = h("button", { type: "button", className: "ver", onclick: async function () {
      var token = (campo.value || "").trim() || tokenGuardado();
      if (!token) { llenar(salida, aviso("mal", "Escribe tu token de GitHub para publicar.")); campo.focus(); return; }
      if (!window.confirm("¿Publicar estos datos para todos? Cualquiera con el enlace del tablero los verá.")) return;
      boton.disabled = true;
      llenar(salida, aviso("ojo", "Publicando en GitHub…"));
      try {
        var texto = Compartir.empaquetar({ datos: estado.datos, origen: estado.origen });
        var r = await publicarEnGitHub(token, texto);
        if (campo.value) guardarToken(token, recordar.checked);
        campo.value = "";
        ver(cajaToken, false); ver(olvidar, true);
        var enlace = r && r.commit && r.commit.html_url;
        llenar(salida, aviso("bien", "Listo: se publicaron los datos. En uno o dos minutos todos los ven; " +
          "quien tenga el tablero abierto los recibe solo en unos minutos."),
          enlace ? h("p", {}, h("a", { href: enlace, target: "_blank", rel: "noopener noreferrer" }, "Ver la publicación en GitHub")) : null);
      } catch (e) {
        if (e.estado === 401) { olvidarToken(); ver(cajaToken, true); ver(olvidar, false); }
        llenar(salida, aviso("mal", mensajeError(e)));
      } finally {
        boton.disabled = false;
      }
    } }, "Publicar ahora para todos");

    return h("section", { className: "publicar" },
      h("h2", {}, "Publicar para todos"),
      h("p", {}, "Al publicar, cualquiera con el enlace del tablero podrá ver estos datos, incluidos los nombres ",
        "de responsables y el texto de los hallazgos."),
      cajaToken,
      h("div", {}, boton, " ", olvidar),
      salida,
      h("details", { className: "ayuda-token" },
        h("summary", {}, "¿Cómo obtengo el token?"),
        h("ol", {},
          h("li", {}, "Necesitas una cuenta de GitHub con acceso al repositorio calidadHUSRT/tablero-mejoramiento."),
          h("li", {}, "En GitHub: tu foto → Settings → Developer settings → Personal access tokens → ",
            h("b", {}, "Fine-grained tokens"), " → Generate new token."),
          h("li", {}, "Resource owner: ", h("b", {}, "calidadHUSRT"), ". Repository access: ", h("b", {}, "Only select repositories"),
            " → tablero-mejoramiento. Permissions → Repository → ", h("b", {}, "Contents: Read and write"), "."),
          h("li", {}, "Copia el token y pégalo aquí. No lo compartas ni lo pegues en otro lado."))));
  }

  /** Descarga datos.json con los datos cargados, para publicarlo en el repositorio */
  function bloquePublicar() {
    var salida = h("div", {});
    var boton = h("button", { type: "button", className: "ver", onclick: function () {
      var texto = Compartir.empaquetar({ datos: estado.datos, origen: estado.origen });
      var enlace = h("a", { href: URL.createObjectURL(new Blob([texto], { type: "application/json" })),
        download: Compartir.ARCHIVO });
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      llenar(salida, aviso("bien", "Se descargó " + Compartir.ARCHIVO + ". Falta publicarlo:"),
        h("ol", {},
          h("li", {}, "En la carpeta web, ejecuta ", h("b", {}, "publicar.ps1"),
            ": toma el archivo de Descargas y lo sube a GitHub."),
          h("li", {}, "O, sin el script: abre ", h("a", { href: SUBIR_EN_GITHUB, target: "_blank", rel: "noopener noreferrer" },
            "Subir archivos al repositorio"), ", arrastra ", h("b", {}, Compartir.ARCHIVO), " y haz clic en ",
            h("b", {}, "Commit changes"), "."),
          h("li", {}, "En uno o dos minutos todos ven los datos nuevos; quien tenga el tablero abierto, en unos minutos más.")));
    } }, "Generar " + Compartir.ARCHIVO);
    return h("section", { className: "publicar" },
      h("h2", {}, "Publicar para todos"),
      h("p", {}, "Estos datos solo se ven en este equipo. Al publicarlos, cualquiera con el enlace del tablero ",
        "podrá verlos, incluidos los nombres de responsables y el texto de los hallazgos."),
      h("div", {}, boton), salida);
  }

  async function borrarDatos() {
    if (!window.confirm("¿Borrar los datos guardados en este equipo? Tendrás que cargar el Excel otra vez.")) return;
    try { await Almacen.borrar(); } catch (e) { /* nada que borrar */ }
    estado.datos = [];
    estado.origen = "Sin datos";
    if (EDITOR && estado.publicado) {
      try { usarPublicados(); } catch (e) { /* archivo dañado: queda sin datos */ }
    }
    construir();
    llenar(ui.d.resultado, aviso("bien", EDITOR && estado.datos.length
      ? "Listo: se borraron los datos de este equipo. Ves otra vez los datos publicados."
      : "Listo: se borraron los datos de este equipo."));
  }

  // Datos guardados en este navegador (IndexedDB), para no cargar el Excel cada vez
  var Almacen = {
    abrir: function () {
      return new Promise(function (ok, mal) {
        var pedido = indexedDB.open("tablero-mejoramiento", 1);
        pedido.onupgradeneeded = function () { pedido.result.createObjectStore("datos"); };
        pedido.onsuccess = function () { ok(pedido.result); };
        pedido.onerror = function () { mal(pedido.error); };
      });
    },
    operar: function (modo, accion) {
      return Almacen.abrir().then(function (db) {
        return new Promise(function (ok, mal) {
          var t = db.transaction("datos", modo), pedido = accion(t.objectStore("datos"));
          t.oncomplete = function () { db.close(); ok(pedido && pedido.result); };
          t.onerror = function () { db.close(); mal(t.error); };
        });
      });
    },
    leer: function () { return Almacen.operar("readonly", function (s) { return s.get("actual"); }); },
    guardar: function (v) { return Almacen.operar("readwrite", function (s) { return s.put(v, "actual"); }); },
    borrar: function () { return Almacen.operar("readwrite", function (s) { return s.delete("actual"); }); },
  };

  // ------------------------------------------------------------ Armado
  function sinDatosPagina(id) {
    if (!ADMIN && !EDITOR) {
      return h("div", { id: id, className: "pagina" }, h("section", { className: "panel sin-datos" },
        h("h2", {}, "Aún no hay datos publicados"),
        h("p", {}, "Los datos aparecerán aquí cuando el área de calidad los publique.")));
    }
    return h("div", { id: id, className: "pagina" }, h("section", { className: "panel sin-datos" },
      h("h2", {}, "Aún no hay datos en este equipo"),
      h("p", {}, "Carga la exportación de acciones del SGI para ver el tablero."),
      h("button", { type: "button", className: "ver", onclick: function () { irA("datos"); } }, "Cargar el Excel")));
  }

  /** Deja los datos publicados como datos del tablero */
  function usarPublicados() {
    var contenido = Compartir.leer(estado.publicado.texto);
    estado.datos = contenido.datos;
    estado.origen = "Publicado · " + contenido.origen;
    estado.huella = estado.publicado.huella;
  }

  function valoresPorDefecto() {
    var anio = new Date().getFullYear();
    var anios = M.valores(estado.datos, "anio"), aniosInicio = M.valores(estado.datos, "anio_inicio");
    var trimestres = M.valores(estado.datos, "trimestre_inicio");
    estado.p = { anio: anios.indexOf(anio) >= 0 ? [anio] : [], trimestre: [], mes: [], unidad: "" };
    estado.fuentes = [];
    estado.r = { anio: "todos", mes: "" };
    var inicio = function () {
      return { anio: aniosInicio.indexOf(anio) >= 0 ? [anio] : [],
               trimestre: trimestres.indexOf("T3") >= 0 ? ["T3"] : [] };  // como el .pbix
    };
    estado.m = Object.assign(inicio(), { fuente: [] });
    estado.e = Object.assign(inicio(), { ver: "si", efe: "si" });
  }

  function construir(conservarFiltros) {
    pintables = [];
    ui = {};
    var hay = estado.datos.length > 0;
    if (hay && !conservarFiltros) valoresPorDefecto();
    var main = document.querySelector("main");
    llenar(main,
      h("header", {},
        h("h1", {}, ADMIN ? "Mejoramiento · Actualizar datos" : EDITOR ? "Mejoramiento · " + USUARIO : "Mejoramiento"),
        radio(PAGINAS.map(function (x) { return [x[1], x[0]]; }), function () { return estado.pagina; },
          function (v) { estado.pagina = v; }, "pestanas"),
        h("span", { className: "origen" }, "Datos: " + estado.origen)),
      hay ? construirPump() : sinDatosPagina("pagina-pump"),
      hay ? construirPlanes() : sinDatosPagina("pagina-planes"),
      hay ? construirEfectividad() : sinDatosPagina("pagina-efectividad"),
      ADMIN || EDITOR ? construirDatos() : null);
    actualizar();
  }

  function irA(pagina) { estado.pagina = pagina; actualizar(); }

  /** Vuelve a pintar la página visible con el estado actual */
  function actualizar() {
    PAGINAS.forEach(function (x) { ver(document.getElementById("pagina-" + x[0]), x[0] === estado.pagina); });
    if (estado.datos.length) {
      if (estado.pagina === "pump") actualizarPump();
      else if (estado.pagina === "planes") actualizarPlanes();
      else if (estado.pagina === "efectividad") actualizarEfectividad();
    }
    pintables.forEach(function (c) { if (c.isConnected) c.pintar(); });
  }

  async function iniciar() {
    // El tablero público solo muestra datos publicados; cargar un Excel es solo de actualizar.html
    estado.publicado = !ADMIN && window.Compartir && Compartir.disponible() ? await Compartir.buscar() : null;
    try { localStorage.removeItem("tablero-mejoramiento-clave"); } catch (e) { /* de la versión con clave */ }
    if (estado.publicado) {
      try { usarPublicados(); } catch (e) { estado.datos = []; }
    } else if (ADMIN) {
      try {
        var guardado = await Almacen.leer();
        if (guardado && guardado.datos && guardado.datos.length) {
          estado.datos = guardado.datos;
          estado.origen = guardado.origen + " (solo en este equipo)";
        }
      } catch (e) { /* el navegador no permite guardar: se carga el Excel cada vez */ }
      if (!estado.datos.length) estado.pagina = "datos";
    }
    construir();
    if (!ADMIN) vigilarNovedades();
  }

  // ------------------------------------- Novedades: versión nueva y datos nuevos
  function anunciar(texto, boton, accion) {
    var viejo = document.querySelector(".anuncio");
    if (viejo) viejo.remove();
    var cerrar = h("button", { type: "button", className: "cerrar", "aria-label": "Cerrar",
      onclick: function () { caja.remove(); } }, "×");
    var caja = h("div", { className: "anuncio", role: "status" }, h("span", {}, texto),
      boton ? h("button", { type: "button", onclick: accion }, boton) : null, cerrar);
    document.body.appendChild(caja);
  }

  var recargarAlVolver = false;

  async function revisarNovedades() {
    if (location.protocol === "file:") return;
    // 1. Versión del tablero (la escribe publicar.ps1 en version.json)
    try {
      var r = await fetch("version.json?t=" + Date.now(), { cache: "no-store" });
      var v = r.ok ? (await r.json()).version : "";
      if (v && window.VERSION_TABLERO && v !== window.VERSION_TABLERO) {
        if (document.hidden) { location.reload(); return; }
        recargarAlVolver = true;
        anunciar("Hay una versión nueva del tablero.", "Actualizar ahora", function () { location.reload(); });
        return;
      }
    } catch (e) { /* sin conexión: se intenta más tarde */ }
    // 2. Datos publicados nuevos (cada publicación tiene una huella distinta)
    var nuevo = await Compartir.buscar();
    if (!nuevo || nuevo.huella === estado.huella) return;
    estado.publicado = nuevo;
    try {
      var hayAntes = estado.datos.length > 0;
      usarPublicados();
      construir(hayAntes);
      anunciar("Se publicaron datos nuevos: " + estado.origen.replace("Publicado · ", "") + ".");
    } catch (e) { /* archivo dañado: se sigue con los datos anteriores */ }
  }

  function vigilarNovedades() {
    setInterval(revisarNovedades, 3 * 60 * 1000);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) return;
      if (recargarAlVolver) { location.reload(); return; }
      revisarNovedades();
    });
  }

  // Para pruebas desde la consola
  window.Tablero = { estado: estado, actualizar: actualizar, irA: irA, revisarNovedades: revisarNovedades };
  iniciar();
})();
