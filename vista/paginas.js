/* VISTA · Páginas del tablero: PUMP, Planes de mejora y Efectividad.
   Cada página lee lo que le entrega el controlador de consultas y, en cada clic, llama al de filtros. */
(function () {
  "use strict";

  var Vue = window.Vue, h = Vue.h;
  var estado = Mejoramiento.modelo.Estado.estado;
  var C = Mejoramiento.controlador.Consultas, F = Mejoramiento.controlador.Filtros;
  var G = Mejoramiento.vista.Graficos, K = Mejoramiento.vista.Componentes;

  /** Año y Trimestre de inicio (Planes y Efectividad) */
  function filtrosInicio(f) {
    var o = C.opciones.value;
    return h("div", { class: "fila-filtros" }, [
      K.grupo("Año de inicio", o.aniosInicio, f, "anio"),
      K.grupo("Trimestre de inicio", o.trimestresInicio, f, "trimestre"),
      K.ayuda()]);
  }

  /** Fuentes de mejora como casillas (compartidas entre PUMP y Efectividad) */
  function casillasFuentes() {
    return [h("div", { class: "rotulo" }, "Fuentes de mejora"),
      h(K.Opciones, { opciones: C.opciones.value.fuentes, elegidas: estado.fuentes, clase: "casillas", conCaja: true,
        onElegir: function (v, e) { F.elegirEn(estado, "fuentes", e, v); } })];
  }

  // ------------------------------------------------------------------ PUMP
  var PaginaPump = {
    name: "PaginaPump",
    setup: function () {
      var figuraMeses = Vue.computed(function () { return G.meses(C.pump.value.porMes); });
      return function () {
        var d = C.pump.value, o = C.opciones.value, p = estado.p, rz = C.rezagos.value;
        var resumen = d.resumen && {
          cifra: d.resumen.cifra, nombre: "acciones", total: d.resumen.total,
          detalles: ["Hallazgos: " + G.miles(d.resumen.hallazgos),
            "Terminadas: " + G.pct(G.parte(d.resumen.terminadas, d.resumen.cifra))],
        };
        return h("div", { id: "pagina-pump", class: "pagina" }, [
          h("div", { class: "fila-filtros" }, [
            K.grupo("Año", o.anios, p, "anio"),
            K.grupo("Trimestre", o.trimestres, p, "trimestre"),
            K.grupo("Mes", C.mesesVisibles.value, p, "mes"),
            K.ayuda()]),
          h("div", { class: "con-lateral" }, [
            h("aside", [
              h("label", { class: "rotulo", for: "p-unidad" }, "Proceso / Subproceso"),
              h(K.Desplegable, { id: "p-unidad", opciones: o.unidades, vacio: "Todos", valor: p.unidad,
                onCambiar: function (v) { F.fijar(p, "unidad", v); } }),
              h("button", { type: "button", class: "refrescar", onClick: F.refrescarPump }, "Refrescar")]
              .concat(casillasFuentes())),
            h("div", { class: "contenido" }, [
              h("div", { class: "tarjetas" }, [
                K.tarjeta(d.acciones, "Total acciones", "suma.png"),
                K.tarjeta(d.hallazgos, "Hallazgos", "buscar.png"),
                K.tarjeta(d.verificados, "Hallazgos verificados", "estrella.png"),
                K.tarjeta(d.noVerificados, "Hallazgos no verificados", "portapapeles.png"),
                K.tarjeta(d.efectivas, "Efectivas", "efectivas.png"),
                K.tarjeta(d.noEfectivas, "No efectivas", "ineficaz.png"),
                K.tarjeta(d.seguimientoFinal, "Seguimiento final", "lapiz.png")]),
              K.panel("Acciones planeadas, terminadas y % de cumplimiento",
                h(K.Grafico, { figura: figuraMeses.value, clase: "alto-meses" })),
              h("div", { class: "dos" }, [
                K.panel("Acciones por fuente (clic en el pastel o en la lista para filtrar)",
                  h(K.PastelFuentes, { todas: d.todasFuentes, serie: d.porFuente, elegidas: estado.fuentes,
                    unidad: "acciones", resumen: resumen,
                    onElegir: function (v, e) { F.elegirEn(estado, "fuentes", e, v); },
                    onAlternar: function (v) { F.alternarEn(estado, "fuentes", v); } })),
                K.panel("Rezagos: acciones sin terminar",
                  h("div", { class: "fila-rezago" }, [
                    h("div", [h(K.Radio, { clase: "chicos", valor: rz.anio,
                      opciones: [["Todos", "todos"]].concat(rz.anios.map(function (a) { return [String(a), a]; })),
                      onCambiar: function (v) { F.fijar(estado.r, "anio", v); } })]),
                    h("div", [h(K.Desplegable, { id: "r-mes", opciones: rz.meses, vacio: "Todos los meses", valor: rz.mes,
                      onCambiar: function (v) { F.fijar(estado.r, "mes", v); } })])]),
                  h("div", { class: "desplazar" }, [K.tabla(["Rezago", "ID Atención", "Responsable", "Fuente de mejora"],
                    rz.filas.map(function (f) {
                      return h("tr", [h("td", { class: "centro" }, String(f.rezago)), h("td", [K.enlace(f.atencion)]),
                        h("td", f.responsable || "Sin responsable"), h("td", f.fuente)]);
                    }), "No hay acciones pendientes.")]),
                  h("div", { class: "total" }, "Total de rezagos: " + G.miles(rz.total)))])])])]);
      };
    },
  };

  // ------------------------------------------------------ Planes de mejora
  function tablaPlanes(lista) {
    return K.tabla(["Plan", "ID Atención", "Hallazgo", "Proceso", "Acciones terminadas"], lista.map(function (r) {
      return h("tr", [
        h("td", { class: "centro" }, String(r.plan)),
        h("td", [K.enlace(r.atencion)]),
        h("td", [h("div", { class: "recorte", title: r.hallazgo }, r.hallazgo)]),
        h("td", r.unidad || "—"),
        h("td", { class: "centro", title: G.pct(G.parte(r.terminadas, r.acciones)) + " de las acciones terminadas" },
          G.miles(r.terminadas) + " de " + G.miles(r.acciones))]);
    }), null, "lista-planes");
  }

  function tablaPorFuente(serie, planes) {
    var filas = serie.map(function (x) { return h("tr", [h("td", x[0]), h("td", { class: "centro" }, G.miles(x[1]))]); });
    if (filas.length) {
      filas.push(h("tr", { class: "fila-total" }, [h("td", "Total"), h("td", { class: "centro" }, G.miles(planes))]));
    }
    return K.tabla(["Fuente de mejora", "Planes"], filas);
  }

  var PaginaPlanes = {
    name: "PaginaPlanes",
    setup: function () {
      return function () {
        var d = C.planes.value, m = estado.m, r = d.resumen;
        var resumen = r && {
          cifra: r.cifra, nombre: "planes de mejora", total: r.total,
          detalles: ["Acciones: " + G.miles(r.acciones),
            "Terminadas: " + G.pct(G.parte(r.terminadas, r.acciones)),
            "Planes terminados: " + G.miles(r.planesTerminados)],
        };
        return h("div", { id: "pagina-planes", class: "pagina" }, [
          filtrosInicio(m),
          h("div", { class: "tarjetas" }, [K.tarjeta(d.planes, "Planes de mejora", "repetir.png")]),
          h("div", { class: "dos" }, [
            K.panel("Planes por fuente de mejora (clic en el pastel o en la lista para filtrar)",
              h(K.PastelFuentes, { todas: d.todasFuentes, serie: d.porFuente, elegidas: m.fuente,
                unidad: "planes", resumen: resumen,
                onElegir: function (v, e) { F.elegirEn(m, "fuente", e, v); },
                onAlternar: function (v) { F.alternarEn(m, "fuente", v); } })),
            K.panel(r ? "Planes de " + m.fuente.join(", ") + " (" + G.miles(d.planes) + ")" : "Detalle",
              h("div", { class: "desplazar" }, [r ? tablaPlanes(d.lista) : tablaPorFuente(d.porFuente, d.planes)]))])]);
      };
    },
  };

  // ------------------------------------------------------------ Efectividad
  var PaginaEfectividad = {
    name: "PaginaEfectividad",
    setup: function () {
      var figVerificados = Vue.computed(function () {
        var d = C.efectividad.value;
        return G.dona([["Verificados", d.verificados, G.VERDE], ["No verificados", d.noVerificados, G.GRIS]]);
      });
      var figEfectivos = Vue.computed(function () {
        var d = C.efectividad.value;
        return G.dona([["Efectivos", d.efectivas, G.VERDE], ["No efectivos", d.noEfectivas, G.ROJO]]);
      });
      return function () {
        var d = C.efectividad.value, e = estado.e;
        return h("div", { id: "pagina-efectividad", class: "pagina" }, [
          filtrosInicio(e),
          h("div", { class: "con-lateral" }, [
            h("aside", casillasFuentes()),
            h("div", { class: "dos cuatro" }, [
              K.panel("Hallazgos verificados y no verificados", h(K.Grafico, { figura: figVerificados.value, clase: "alto-efectividad" })),
              K.panel("Hallazgos efectivos y no efectivos", h(K.Grafico, { figura: figEfectivos.value, clase: "alto-efectividad" })),
              K.panel("Detalle de verificación",
                h(K.Radio, { clase: "chicos", valor: e.ver, opciones: [["Verificados", "si"], ["No verificados", "no"]],
                  onCambiar: function (v) { F.fijar(e, "ver", v); } }),
                h("div", { class: "desplazar" }, [K.tabla(["Fuente de mejora", "ID Atención", "Hallazgo", "Estado"],
                  d.detalleVerificacion.map(function (f) {
                    return h("tr", [h("td", f.fuente), h("td", [K.enlace(f.atencion)]), h("td", f.hallazgo), h("td", f.estado_atencion)]);
                  }), null, "larga")])),
              K.panel("Detalle de efectividad",
                h(K.Radio, { clase: "chicos", valor: e.efe, opciones: [["Efectivos", "si"], ["No efectivos", "no"]],
                  onCambiar: function (v) { F.fijar(e, "efe", v); } }),
                h("div", { class: "desplazar" }, [K.tabla(["Fuente de mejora", "ID Atención", "Hallazgo"],
                  d.detalleEfectividad.map(function (f) {
                    return h("tr", [h("td", f.fuente), h("td", [K.enlace(f.atencion)]), h("td", f.hallazgo)]);
                  }), null, "larga")]))])])]);
      };
    },
  };

  Mejoramiento.vista.Paginas = { PaginaPump: PaginaPump, PaginaPlanes: PaginaPlanes, PaginaEfectividad: PaginaEfectividad };
})();
