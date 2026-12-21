/* Arranque: pide version.json sin caché y carga estilos y scripts con esa versión en la dirección
   (estilo.css?v=...). Así, cuando se publica un cambio, todos reciben los archivos nuevos sin Ctrl + F5.
   version.json lo escribe publicar.ps1 en cada publicación. */
(function () {
  "use strict";
  var ESTILOS = ["estilo.css"];
  var SCRIPTS = ["xlsx.js", "datos.js", "compartir.js", "app.js"];
  var PLOTLY = "plotly.min.js?v=4.1.1";  // cambia muy poco: conserva su propia versión

  function poner(version) {
    var q = version ? "?v=" + encodeURIComponent(version) : "";
    window.VERSION_TABLERO = version || "";
    ESTILOS.forEach(function (f) {
      var l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = f + q;
      document.head.appendChild(l);
    });
    [PLOTLY].concat(SCRIPTS.map(function (f) { return f + q; })).forEach(function (src) {
      var s = document.createElement("script");
      s.src = src;
      s.async = false;  // en orden: plotly, lector, datos, compartir, app
      document.head.appendChild(s);
    });
  }

  if (location.protocol === "file:") { poner(""); return; }
  fetch("version.json?t=" + Date.now(), { cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : {}; })
    .then(function (j) { poner(j.version || ""); })
    .catch(function () { poner(""); });
})();
