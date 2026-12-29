/* CONTROLADOR · Novedades: cada 3 minutos (y al volver a la pestaña) revisa si hay una versión nueva
   del tablero (version.json) o datos nuevos publicados (datos.json) y lo avisa. */
(function () {
  "use strict";

  var md = Mejoramiento.modelo, estado = md.Estado.estado, Compartir = md.Compartir;
  var Datos = Mejoramiento.controlador.Datos;
  var recargarAlVolver = false;

  function anunciar(texto, boton, accion) {
    estado.anuncio = { texto: texto, boton: boton || null, accion: accion || null };
  }
  function cerrarAnuncio() { estado.anuncio = null; }
  function recargar() { location.reload(); }

  async function revisar() {
    if (location.protocol === "file:") return;
    // 1. Versión del tablero (la escribe publicar.ps1 en version.json)
    try {
      var r = await fetch("version.json?t=" + Date.now(), { cache: "no-store" });
      var v = r.ok ? (await r.json()).version : "";
      if (v && window.VERSION_TABLERO && v !== window.VERSION_TABLERO) {
        if (document.hidden) { recargar(); return; }
        recargarAlVolver = true;
        anunciar("Hay una versión nueva del tablero.", "Actualizar ahora", recargar);
        return;
      }
    } catch (e) { /* sin conexión: se intenta más tarde */ }
    // 2. Datos publicados nuevos (cada publicación tiene una huella distinta)
    var nuevo = await Compartir.buscar();
    if (!nuevo || nuevo.huella === estado.huella) return;
    var anterior = estado.publicado;
    estado.publicado = nuevo;
    try {
      Datos.usarPublicados(estado.datos.length > 0);  // conserva los filtros de quien está mirando
      anunciar("Se publicaron datos nuevos: " + estado.origen.replace("Publicado · ", "") + ".");
    } catch (e) { estado.publicado = anterior; /* archivo dañado: se sigue con los datos anteriores */ }
  }

  function vigilar() {
    setInterval(revisar, 3 * 60 * 1000);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) return;
      if (recargarAlVolver) { recargar(); return; }
      revisar();
    });
  }

  Mejoramiento.controlador.Novedades = { revisar: revisar, vigilar: vigilar, cerrarAnuncio: cerrarAnuncio };
})();
