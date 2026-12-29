/* VISTA · Formatos, colores y figuras de Plotly (qué se dibuja; los datos vienen de los controladores). */
(function () {
  "use strict";

  // Colores del tema "Accessible City Park" del .pbix
  var VERDE = "#59A33A", AZUL = "#2D386D", DORADO = "#AD8F21", ROJO = "#C62828", GRIS = "#C9CDD3";
  // Colores de las porciones, de la más grande a la más chica
  var PALETA = ["#2D386D", "#59A33A", "#AD8F21", "#5C97D2", "#8CC56F", "#D9C98A", "#4F5A94",
    "#3E7A26", "#C62828", "#7FB2E5", "#9AA0A8", "#6B4F9E", "#E08E2B", "#B5BCC6"];

  function miles(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function pct(x) { return (x * 100).toFixed(1).replace(".", ",") + "%"; }
  function parte(n, total) { return total ? n / total : 0; }

  /** Color fijo por fuente: el orden de la serie completa (todas las fuentes) */
  function coloresDe(serie) {
    var colores = {};
    serie.forEach(function (x, i) { colores[x[0]] = PALETA[i % PALETA.length]; });
    return colores;
  }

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

  /** Barras de acciones planeadas y terminadas por mes, y línea del % de cumplimiento */
  function meses(d) {
    if (!d.length) return sinDatos();
    var x = d.map(function (f) { return f.mes; });
    var max = Math.max.apply(null, d.map(function (f) { return f.total; }));
    return {
      data: [
        { type: "bar", x: x, y: d.map(function (f) { return f.total; }), name: "Total actividades",
          marker: { color: VERDE }, text: d.map(function (f) { return f.total; }), textposition: "outside", cliponaxis: false },
        { type: "bar", x: x, y: d.map(function (f) { return f.terminadas; }), name: "Acciones terminadas",
          marker: { color: AZUL }, text: d.map(function (f) { return f.terminadas; }), textposition: "outside", cliponaxis: false },
        { type: "scatter", x: x, y: d.map(function (f) { return f.pct; }), name: "% de cumplimiento", yaxis: "y2",
          mode: "lines+markers+text", line: { color: DORADO, width: 3 }, marker: { size: 8 },
          text: d.map(function (f) { return "<b>" + pct(f.pct) + "</b>"; }), textposition: "top center", cliponaxis: false },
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

  /** partes: [[texto, valor, color], ...] */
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

  Mejoramiento.vista.Graficos = {
    VERDE: VERDE, AZUL: AZUL, ROJO: ROJO, GRIS: GRIS,
    miles: miles, pct: pct, parte: parte, coloresDe: coloresDe,
    meses: meses, pastel: pastel, dona: dona,
  };
})();
