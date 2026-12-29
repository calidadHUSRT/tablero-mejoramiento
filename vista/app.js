/* VISTA · Página "Actualizar datos" (solo actualizar.html) y la aplicación: encabezado, pestañas,
   página elegida y aviso de novedades. */
(function () {
  "use strict";

  var Vue = window.Vue, h = Vue.h;
  var E = Mejoramiento.modelo.Estado, estado = E.estado;
  var ctl = Mejoramiento.controlador, F = ctl.Filtros, D = ctl.Datos, N = ctl.Novedades;
  var K = Mejoramiento.vista.Componentes, P = Mejoramiento.vista.Paginas;

  // ------------------------------------------------------ Actualizar datos
  var PaginaDatos = {
    name: "PaginaDatos",
    setup: function () {
      var encima = Vue.ref(false);

      function elegido(e) {
        if (e.target.files[0]) D.cargarArchivo(e.target.files[0]);
        e.target.value = "";
      }
      function soltar(e) {
        e.preventDefault();
        encima.value = false;
        if (e.dataTransfer.files[0]) D.cargarArchivo(e.dataTransfer.files[0]);
      }
      function borrar() {
        if (window.confirm("¿Borrar los datos guardados en este equipo? Tendrás que cargar el Excel otra vez.")) D.borrarDatos();
      }

      function bloquePublicar() {
        return h("section", { class: "publicar" }, [
          h("h2", "Publicar para todos"),
          h("p", "Estos datos solo se ven en este equipo. Al publicarlos, cualquiera con el enlace del tablero " +
            "podrá verlos, incluidos los nombres de responsables y el texto de los hallazgos."),
          h("div", [h("button", { type: "button", class: "ver", onClick: D.generarPublicacion }, "Generar " + D.ARCHIVO)]),
          h("div", estado.carga.publicado ? [
            K.aviso("bien", "Se descargó " + D.ARCHIVO + ". Falta publicarlo:"),
            h("ol", [
              h("li", ["En la carpeta web, ejecuta ", h("b", "publicar.ps1"), ": toma el archivo de Descargas y lo sube a GitHub."]),
              h("li", ["O, sin el script: abre ", h("a", { href: D.SUBIR_EN_GITHUB, target: "_blank", rel: "noopener noreferrer" },
                "Subir archivos al repositorio"), ", arrastra ", h("b", D.ARCHIVO), " y haz clic en ", h("b", "Commit changes"), "."]),
              h("li", "En uno o dos minutos todos ven los datos nuevos; quien tenga el tablero abierto, en unos minutos más.")])] : [])]);
      }

      return function () {
        var c = estado.carga;
        return h("div", { id: "pagina-datos", class: "pagina" }, [h("section", { class: "panel carga" }, [
          h("h2", "Actualizar datos"),
          h("p", ["Carga la exportación de acciones del SGI tal como se descarga, o el archivo ",
            h("b", "Acciones_Mejorado.xlsx"), " ya procesado. El tablero aplica las mismas reglas del ETL."]),
          h("label", { class: encima.value ? "subir encima" : "subir",
            onDragover: function (e) { e.preventDefault(); encima.value = true; },
            onDragleave: function () { encima.value = false; },
            onDrop: soltar,
          }, [h("input", { type: "file", accept: ".xlsx", onChange: elegido }),
            "Arrastra aquí el archivo .xlsx o ", h("b", "haz clic para elegirlo")]),
          h("div", { class: "resultado" }, c.avisos.map(function (a) { return K.aviso(a.clase, a.texto); }).concat(c.resumen ? [
            h("table", [h("tbody", c.resumen.map(function (f) {
              return h("tr", [h("td", f[0]), h("td", { class: "centro" }, String(f[1]))]);
            }))]),
            c.menos ? K.aviso("ojo", "Hay menos acciones que antes. Revisa que no sea una exportación antigua o con filtros.") : null,
            h("button", { type: "button", class: "ver", onClick: function () { F.irA("pump"); } }, "Ver el reporte"),
            bloquePublicar()] : [])),
          h("p", { class: "privado" }, "El archivo se procesa en este navegador: no se sube a ningún servidor. " +
            "Para que todos vean los datos nuevos, publícalos después de cargarlos."),
          h("button", { type: "button", class: "borrar", onClick: borrar }, "Borrar los datos de este equipo")])]);
      };
    },
  };

  // ----------------------------------------------------------- Aplicación
  function sinDatos(id) {
    if (!E.ADMIN) {
      return h("div", { id: id, class: "pagina" }, [h("section", { class: "panel sin-datos" }, [
        h("h2", "Aún no hay datos publicados"),
        h("p", "Los datos aparecerán aquí cuando el área de calidad los publique.")])]);
    }
    return h("div", { id: id, class: "pagina" }, [h("section", { class: "panel sin-datos" }, [
      h("h2", "Aún no hay datos en este equipo"),
      h("p", "Carga la exportación de acciones del SGI para ver el tablero."),
      h("button", { type: "button", class: "ver", onClick: function () { F.irA("datos"); } }, "Cargar el Excel")])]);
  }

  var PAGINAS = { pump: P.PaginaPump, planes: P.PaginaPlanes, efectividad: P.PaginaEfectividad };

  var App = {
    name: "TableroMejoramiento",
    setup: function () {
      return function () {
        var pagina = estado.pagina, a = estado.anuncio;
        var cuerpo = pagina === "datos" ? h(PaginaDatos)
          : estado.datos.length ? h(PAGINAS[pagina], { key: pagina }) : sinDatos("pagina-" + pagina);
        return [
          h("header", [
            h("h1", E.ADMIN ? "Mejoramiento · Actualizar datos" : "Mejoramiento"),
            h(K.Radio, { clase: "pestanas", valor: pagina, opciones: E.PAGINAS.map(function (x) { return [x[1], x[0]]; }),
              onCambiar: F.irA }),
            h("span", { class: "origen" }, "Datos: " + estado.origen)]),
          cuerpo,
          h(Vue.Teleport, { to: "body" }, a ? [h("div", { class: "anuncio", role: "status" }, [
            h("span", a.texto),
            a.boton ? h("button", { type: "button", onClick: a.accion }, a.boton) : null,
            h("button", { type: "button", class: "cerrar", "aria-label": "Cerrar", onClick: N.cerrarAnuncio }, "×")])] : [])];
      };
    },
  };

  Mejoramiento.vista.montar = function (donde) { return Vue.createApp(App).mount(donde); };
})();
