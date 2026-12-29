/* CONTROLADOR · Datos: de dónde salen los datos del tablero.
   - Tablero público (index.html): solo los datos publicados en datos.json.
   - actualizar.html: el Excel que carga quien publica (guardado en su navegador) y la generación de datos.json. */
(function () {
  "use strict";

  var md = Mejoramiento.modelo, M = md.Datos, Compartir = md.Compartir, Almacen = md.Almacen;
  var E = md.Estado, estado = E.estado;
  var SUBIR_EN_GITHUB = "https://github.com/calidadHUSRT/tablero-mejoramiento/upload/main";

  function miles(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }

  /** Deja los datos publicados (estado.publicado) como datos del tablero */
  function usarPublicados(conservarFiltros) {
    var contenido = Compartir.leer(estado.publicado.texto);
    E.fijarDatos(contenido.datos, "Publicado · " + contenido.origen);
    estado.huella = estado.publicado.huella;
    if (!conservarFiltros) E.valoresPorDefecto();
  }

  /** Carga inicial, antes de mostrar el tablero */
  async function iniciar() {
    try { localStorage.removeItem("tablero-mejoramiento-clave"); } catch (e) { /* de la versión con clave */ }
    estado.publicado = !E.ADMIN && Compartir.disponible() ? await Compartir.buscar() : null;
    if (estado.publicado) {
      try { usarPublicados(false); } catch (e) { E.fijarDatos([], "Sin datos"); }
      return;
    }
    if (!E.ADMIN) return;
    try {
      var guardado = await Almacen.leer();
      if (guardado && guardado.datos && guardado.datos.length) {
        E.fijarDatos(guardado.datos, guardado.origen + " (solo en este equipo)");
        E.valoresPorDefecto();
      }
    } catch (e) { /* el navegador no permite guardar: se carga el Excel cada vez */ }
    if (!estado.datos.length) estado.pagina = "datos";
  }

  function avisar(clase, texto) {
    estado.carga = { avisos: [{ clase: clase, texto: texto }], resumen: null, menos: false, publicado: false };
  }

  /** Lee el Excel (exportación del SGI o Acciones_Mejorado.xlsx), aplica el ETL y lo deja como datos */
  async function cargarArchivo(archivo) {
    avisar("ojo", "Leyendo " + archivo.name + "…");
    if (!/\.xlsx$/i.test(archivo.name)) { avisar("mal", "El archivo debe ser un Excel .xlsx."); return; }
    var r;
    try {
      r = await M.leerExcel(await archivo.arrayBuffer());
    } catch (err) {
      avisar("mal", err && err.message ? err.message : "No se pudo leer el archivo.");
      return;
    }
    var antes = M.acciones(estado.datos), ahora = M.acciones(r.datos);
    var origen = archivo.name + " · " + new Date().toLocaleString("es-CO", {
      day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    E.fijarDatos(r.datos, origen);
    E.valoresPorDefecto();
    try { await Almacen.guardar({ datos: r.datos, origen: origen }); } catch (e) { /* sin almacenamiento: sigue en memoria */ }
    estado.carga = {
      avisos: [{ clase: "bien", texto: "Reporte generado con " + archivo.name }],
      resumen: [["Tipo de archivo", r.tipo], ["Filas en el archivo", miles(r.filasExcel)],
        ["Descartadas por no tener fecha de terminación", miles(r.descartadas)],
        ["Acciones en el reporte (sin 2024)", miles(ahora)], ["Acciones que había antes", miles(antes)]],
      menos: !!antes && ahora < antes,
      publicado: false,
    };
  }

  async function borrarDatos() {
    try { await Almacen.borrar(); } catch (e) { /* nada que borrar */ }
    E.fijarDatos([], "Sin datos");
    avisar("bien", "Listo: se borraron los datos de este equipo.");
  }

  /** Descarga datos.json con los datos cargados, para publicarlo con publicar.ps1 */
  function generarPublicacion() {
    var texto = Compartir.empaquetar({ datos: estado.datos, origen: estado.origen });
    var enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
    enlace.download = Compartir.ARCHIVO;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    estado.carga.publicado = true;
  }

  Mejoramiento.controlador.Datos = {
    ARCHIVO: Compartir.ARCHIVO, SUBIR_EN_GITHUB: SUBIR_EN_GITHUB,
    iniciar: iniciar, usarPublicados: usarPublicados, cargarArchivo: cargarArchivo,
    borrarDatos: borrarDatos, generarPublicacion: generarPublicacion,
  };
})();
