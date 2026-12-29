/* Arranque: pide version.json sin caché y carga estilos y scripts con esa versión en la dirección
   (estilo.css?v=...). Así, cuando se publica un cambio, todos reciben los archivos nuevos sin Ctrl + F5.
   version.json lo escribe publicar.ps1 en cada publicación. */
(function () {
  "use strict";
  // Espacio común de la aplicación, organizada en modelo, vista y controlador (MVC)
  window.Mejoramiento = { modelo: {}, controlador: {}, vista: {} };
  var ESTILOS = ["estilo.css"];
  // En orden: cada capa usa solo lo cargado antes que ella
  var SCRIPTS = [
    "modelo/xlsx.js", "modelo/datos.js", "modelo/compartir.js", "modelo/almacen.js", "modelo/estado.js",
    "controlador/filtros.js", "controlador/consultas.js", "controlador/datos.js", "controlador/novedades.js",
    "vista/graficos.js", "vista/componentes.js", "vista/paginas.js", "vista/app.js",
    "arranque.js",
  ];
  // Librerías: cambian muy poco, conservan su propia versión
  var LIBRERIAS = ["lib/plotly.min.js?v=4.1.1", "lib/vue.runtime.global.prod.js?v=3.5.48"];

  function poner(version) {
    var q = version ? "?v=" + encodeURIComponent(version) : "";
    window.VERSION_TABLERO = version || "";
    ESTILOS.forEach(function (f) {
      var l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = f + q;
      document.head.appendChild(l);
    });
    LIBRERIAS.concat(SCRIPTS.map(function (f) { return f + q; })).forEach(function (src) {
      var s = document.createElement("script");
      s.src = src;
      s.async = false;  // en orden: librerías, modelo, controlador, vista
      document.head.appendChild(s);
    });
  }

  if (location.protocol === "file:") { poner(""); return; }
  fetch("version.json?t=" + Date.now(), { cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : {}; })
    .then(function (j) { poner(j.version || ""); })
    .catch(function () { poner(""); });
})();
