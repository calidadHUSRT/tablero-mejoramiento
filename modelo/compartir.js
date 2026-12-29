/* Datos compartidos: el tablero publica los datos en el archivo datos.json del repositorio,
   y todos los que abren la página los ven. Sin clave: cualquiera con el enlace puede verlos. */
(function () {
  "use strict";

  var ARCHIVO = "datos.json";

  function disponible() { return true; }

  /** {datos, origen} -> texto de datos.json. "publicado" distingue cada publicación. */
  function empaquetar(contenido) {
    return JSON.stringify({ formato: "tablero-mejoramiento", version: 2,
      publicado: new Date().toISOString() + "-" + Math.random().toString(36).slice(2, 8),
      origen: contenido.origen, datos: contenido.datos });
  }

  /** texto de datos.json -> {datos, origen} */
  function leer(texto) {
    var s = JSON.parse(texto);
    if (s.formato !== "tablero-mejoramiento") throw new Error("El archivo de datos no es válido.");
    return { datos: s.datos || [], origen: s.origen || "" };
  }

  /** Descarga datos.json del sitio (sin caché). null si no hay datos publicados o no se puede leer. */
  async function buscar() {
    if (location.protocol === "file:") return null;
    try {
      var r = await fetch(ARCHIVO + "?t=" + Date.now(), { cache: "no-store" });
      if (!r.ok) return null;
      var texto = await r.text();
      var s = JSON.parse(texto);
      return s.formato === "tablero-mejoramiento" ? { texto: texto, huella: s.publicado } : null;
    } catch (e) {
      return null;
    }
  }

  Mejoramiento.modelo.Compartir = { ARCHIVO: ARCHIVO, disponible: disponible, empaquetar: empaquetar, leer: leer, buscar: buscar };
})();
