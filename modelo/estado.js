/* MODELO · Estado del tablero (reactivo con Vue): los datos cargados y lo que cada persona eligió.
   Las vistas leen este estado y se vuelven a pintar solas cuando cambia; solo los controladores lo cambian. */
(function () {
  "use strict";

  var Vue = window.Vue, M = Mejoramiento.modelo.Datos;

  // actualizar.html (solo en el equipo de quien publica) abre el tablero en modo de actualización
  var ADMIN = document.documentElement.getAttribute("data-modo") === "admin";
  var PAGINAS = [["pump", "PUMP"], ["planes", "Planes de mejora"], ["efectividad", "Efectividad"],
    ["datos", "Actualizar datos"]].filter(function (x) { return ADMIN || x[0] !== "datos"; });

  var estado = Vue.reactive({
    datos: Vue.markRaw([]),            // filas del reporte (sin proxy: son miles y no cambian por dentro)
    origen: "Sin datos",
    pagina: "pump",
    publicado: null,                   // último datos.json leído del sitio {texto, huella}
    huella: null,                      // huella de los datos publicados que se están mostrando
    p: { anio: [], trimestre: [], mes: [], unidad: "" },   // PUMP
    fuentes: [],                       // Fuentes de mejora: compartidas entre PUMP y Efectividad
    r: { anio: "todos", mes: "" },     // Rezagos
    m: { anio: [], trimestre: [], fuente: [] },            // Planes de mejora
    e: { anio: [], trimestre: [], ver: "si", efe: "si" },  // Efectividad
    carga: { avisos: [], resumen: null, menos: false, publicado: false },  // página Actualizar datos
    anuncio: null,                     // aviso de versión o datos nuevos {texto, boton, accion}
  });

  function fijarDatos(datos, origen) {
    estado.datos = Vue.markRaw(datos || []);
    estado.origen = origen;
  }

  /** Filtros al abrir: PUMP el año en curso; Planes y Efectividad el año en curso y T3 (como el .pbix) */
  function valoresPorDefecto() {
    var anio = new Date().getFullYear(), df = estado.datos;
    var anios = M.valores(df, "anio"), aniosInicio = M.valores(df, "anio_inicio");
    var trimestres = M.valores(df, "trimestre_inicio");
    function inicio() {
      return { anio: aniosInicio.indexOf(anio) >= 0 ? [anio] : [],
               trimestre: trimestres.indexOf("T3") >= 0 ? ["T3"] : [] };
    }
    estado.p = { anio: anios.indexOf(anio) >= 0 ? [anio] : [], trimestre: [], mes: [], unidad: "" };
    estado.fuentes = [];
    estado.r = { anio: "todos", mes: "" };
    estado.m = Object.assign(inicio(), { fuente: [] });
    estado.e = Object.assign(inicio(), { ver: "si", efe: "si" });
  }

  Mejoramiento.modelo.Estado = {
    ADMIN: ADMIN, PAGINAS: PAGINAS, estado: estado,
    fijarDatos: fijarDatos, valoresPorDefecto: valoresPorDefecto,
  };
})();
