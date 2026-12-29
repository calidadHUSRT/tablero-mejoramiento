/* VISTA · Componentes de Vue que usan todas las páginas.
   Se escriben con funciones h() (sin plantillas): así Vue no necesita compilar en el navegador
   y la página puede mantener su política de seguridad estricta (sin eval). */
(function () {
  "use strict";

  var Vue = window.Vue, h = Vue.h, G = Mejoramiento.vista.Graficos, F = Mejoramiento.controlador.Filtros;
  var AYUDA = "Clic: elige una opción. Ctrl + clic: suma o quita opciones.";
  var ALMERA = "https://sgi.almeraim.com/sgi/secciones/sigspa/mod_estrategico/" +
    "mejoramiento/atender_recomendacion.php?atencionid=";
  var CONFIG = { displayModeBar: false, responsive: true };

  // ---------------------------------------------------------- Filtros
  /** Botones de selección (clic / Ctrl + clic). Emite "elegir" (valor, evento): el controlador decide la lista. */
  var Opciones = {
    name: "Opciones",
    props: { opciones: Array, elegidas: Array, clase: { type: String, default: "botones" }, conCaja: Boolean },
    emits: ["elegir"],
    setup: function (props, ctx) {
      return function () {
        return h("div", { class: props.clase, title: AYUDA, role: "group" }, props.opciones.map(function (o) {
          return h("button", {
            key: String(o), type: "button", class: "opcion",
            "aria-pressed": props.elegidas.indexOf(o) >= 0 ? "true" : "false",
            onClick: function (e) { ctx.emit("elegir", o, e); },
          }, [props.conCaja ? h("span", { class: "caja", "aria-hidden": "true" }) : null, String(o)]);
        }));
      };
    },
  };

  /** Grupo de botones donde siempre hay exactamente una opción elegida. opciones: [[texto, valor], ...] */
  var Radio = {
    name: "Radio",
    props: { opciones: Array, valor: null, clase: { type: String, default: "" } },
    emits: ["cambiar"],
    setup: function (props, ctx) {
      return function () {
        return h("div", { class: "botones " + props.clase, role: "radiogroup" }, props.opciones.map(function (o) {
          var activo = o[1] === props.valor ? "true" : "false";
          return h("button", {
            key: String(o[1]), type: "button", class: "opcion", role: "radio",
            "aria-pressed": activo, "aria-checked": activo,
            onClick: function () { ctx.emit("cambiar", o[1]); },
          }, o[0]);
        }));
      };
    },
  };

  /** Lista desplegable con una opción "vacía" (Todos). Emite "cambiar" con el valor o "". */
  var Desplegable = {
    name: "Desplegable",
    props: { id: String, opciones: Array, vacio: String, valor: null },
    emits: ["cambiar"],
    setup: function (props, ctx) {
      var sel = Vue.ref(null);
      function marcar() { if (sel.value) sel.value.selectedIndex = props.opciones.indexOf(props.valor) + 1; }
      Vue.onMounted(marcar);
      Vue.onUpdated(marcar);
      return function () {
        return h("select", {
          ref: sel, id: props.id, class: "lista",
          onChange: function (e) {
            var o = props.opciones[e.target.selectedIndex - 1];
            ctx.emit("cambiar", o === undefined ? "" : o);
          },
        }, [h("option", { value: "" }, props.vacio)].concat(props.opciones.map(function (o) {
          return h("option", { key: String(o) }, String(o));
        })));
      };
    },
  };

  /** Filtro de botones con su rótulo; objeto[campo] es la lista elegida en el estado */
  function grupo(titulo, opciones, objeto, campo) {
    return h("div", { class: "grupo" }, [h("div", { class: "rotulo" }, titulo),
      h(Opciones, { opciones: opciones, elegidas: objeto[campo],
        onElegir: function (v, e) { F.elegirEn(objeto, campo, e, v); } })]);
  }

  function ayuda() { return h("span", { class: "ayuda" }, AYUDA); }

  // ------------------------------------------------------- Piezas simples
  function tarjeta(valor, texto, icono) {
    return h("div", { class: "tarjeta" }, [
      icono ? h("img", { src: "iconos/" + icono, alt: "" }) : null,
      h("div", [h("div", { class: "numero" }, G.miles(valor)), h("div", { class: "texto" }, texto)])]);
  }

  function tabla(encabezados, filas, vacio, clase) {
    if (!filas.length) return h("p", { class: "aviso" }, vacio || "No hay registros con estos filtros.");
    return h("table", { class: clase || "" }, [
      h("thead", [h("tr", encabezados.map(function (e) { return h("th", e); }))]),
      h("tbody", filas)]);
  }

  function enlace(atencion) {
    if (atencion === null || atencion === undefined) return "—";
    return h("a", { href: ALMERA + encodeURIComponent(atencion), target: "_blank", rel: "noopener noreferrer" },
      String(atencion));
  }

  function panel(titulo) {
    return h("section", { class: "panel" }, [h("h2", titulo)].concat(Array.prototype.slice.call(arguments, 1)));
  }

  function aviso(clase, texto) { return h("p", { class: clase, role: clase === "mal" ? "alert" : "status" }, texto); }

  // ------------------------------------------------------------ Gráfico
  /** Gráfico de Plotly: se vuelve a dibujar cuando cambia la figura y se ajusta a su recuadro.
      Emite "clic" con la etiqueta de la porción o barra. */
  var Grafico = {
    name: "Grafico",
    props: { figura: Object, clase: String },
    emits: ["clic"],
    setup: function (props, ctx) {
      var div = Vue.ref(null), observador = null;
      function dibujar() { if (div.value) window.Plotly.react(div.value, props.figura.data, props.figura.layout, CONFIG); }
      Vue.onMounted(function () {
        var el = div.value;
        dibujar();
        if (el.on) {
          el.on("plotly_click", function (ev) {
            var etiqueta = ev && ev.points && ev.points[0] && ev.points[0].label;
            if (etiqueta !== undefined) ctx.emit("clic", etiqueta);
          });
        }
        observador = new ResizeObserver(function () {
          if (el._fullLayout && el.offsetParent !== null) window.Plotly.Plots.resize(el);
        });
        observador.observe(el);
      });
      Vue.watch(function () { return props.figura; }, dibujar);
      Vue.onBeforeUnmount(function () {
        if (observador) observador.disconnect();
        if (div.value) window.Plotly.purge(div.value);
      });
      return function () { return h("div", { ref: div, class: "grafico " + (props.clase || "") }); };
    },
  };

  // ------------------------------------------- Pastel de fuentes con leyenda
  /** Pastel + leyenda interactiva. Con fuentes elegidas, la tarjeta de resumen reemplaza al pastel.
      todas: serie de todas las fuentes (leyenda y colores) · serie: la filtrada (pastel)
      resumen: {cifra, nombre, total, detalles: [texto]} o null.
      Emite "elegir" (fuente, evento) desde la leyenda y "alternar" (fuente) desde el pastel. */
  var PastelFuentes = {
    name: "PastelFuentes",
    props: { todas: Array, serie: Array, elegidas: Array, unidad: String, resumen: Object },
    emits: ["elegir", "alternar"],
    setup: function (props, ctx) {
      var colores = Vue.computed(function () { return G.coloresDe(props.todas); });
      var figura = Vue.computed(function () { return G.pastel(props.serie, props.unidad, colores.value); });

      function tarjetaResumen(r) {
        return h("div", { class: "resumen" }, [
          h("div", { class: "chips" }, props.elegidas.map(function (f) {
            return h("span", { class: "chip" }, [h("i", { style: { background: colores.value[f] || G.GRIS } }), f]);
          })),
          h("div", { class: "cifra" }, G.miles(r.cifra)),
          h("div", { class: "nombre-cifra" }, r.nombre),
          h("div", { class: "parte" }, G.pct(G.parte(r.cifra, r.total)) + " del total (" + G.miles(r.total) + ")"),
          h("div", { class: "detalles" }, r.detalles.map(function (d) { return h("span", d); })),
          h("div", { class: "pista" }, "Clic otra vez en la fuente para volver al gráfico")]);
      }

      return function () {
        var total = props.todas.reduce(function (s, x) { return s + x[1]; }, 0);
        return h("div", { class: "pastel" }, [
          h("div", { class: "visual" }, [props.resumen
            ? h("div", { style: { height: "100%" } }, [tarjetaResumen(props.resumen)])
            : h(Grafico, { figura: figura.value, clase: "alto-pastel",
                onClic: function (f) { ctx.emit("alternar", f); } })]),
          h("ul", { class: "leyenda" }, props.todas.map(function (x) {
            var f = x[0], activa = props.elegidas.indexOf(f) >= 0;
            return h("li", { key: f }, [h("button", {
              type: "button", class: activa ? "item activo" : "item", "aria-pressed": activa ? "true" : "false",
              title: f + "\nClic: filtrar por esta fuente · Ctrl + clic: sumar o quitar",
              onClick: function (e) { ctx.emit("elegir", f, e); },
            }, [
              h("span", { class: "muestra", style: { background: colores.value[f] } }),
              h("span", { class: "nombre" }, f),
              h("span", { class: "valor" }, G.miles(x[1]) + " · " + G.pct(x[1] / total))])]);
          }))]);
      };
    },
  };

  Mejoramiento.vista.Componentes = {
    AYUDA: AYUDA, Opciones: Opciones, Radio: Radio, Desplegable: Desplegable, Grafico: Grafico,
    PastelFuentes: PastelFuentes, grupo: grupo, ayuda: ayuda, tarjeta: tarjeta, tabla: tabla,
    enlace: enlace, panel: panel, aviso: aviso,
  };
})();
