/* CONTROLADOR · Consultas: cruza el estado (filtros elegidos) con las medidas del modelo y entrega
   a cada vista lo que debe mostrar. Son valores calculados de Vue: se recalculan solo cuando cambia
   algo de lo que usan, y solo mientras la página que los muestra está abierta. */
(function () {
  "use strict";

  var Vue = window.Vue, M = Mejoramiento.modelo.Datos, estado = Mejoramiento.modelo.Estado.estado;
  var computed = Vue.computed;

  function ordenar(lista) { return lista.slice().sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; }); }
  function copia(lista) { return lista.slice(); }  // sin proxy: el filtro recorre miles de filas
  function trimestreDe(mes) { return "T" + (Math.floor(M.MESES.indexOf(mes) / 3) + 1); }
  function mesesPresentes(filas) {
    var presentes = new Set(filas.map(function (x) { return x.mes; }));
    return M.MESES.filter(function (x) { return presentes.has(x); });
  }

  /** Opciones de los filtros, según los datos cargados */
  var opciones = computed(function () {
    var df = estado.datos;
    return {
      anios: ordenar(M.valores(df, "anio")),
      trimestres: ordenar(M.valores(df, "trimestre")),
      meses: mesesPresentes(df),
      unidades: ordenar(M.valores(df, "unidad")),
      fuentes: ordenar(M.valores(df, "fuente")),
      aniosInicio: ordenar(M.valores(df, "anio_inicio")),
      trimestresInicio: ordenar(M.valores(df, "trimestre_inicio")),
    };
  });

  /** Al elegir trimestres, el filtro Mes muestra solo sus meses */
  var mesesVisibles = computed(function () {
    var t = estado.p.trimestre;
    return opciones.value.meses.filter(function (x) { return !t.length || t.indexOf(trimestreDe(x)) >= 0; });
  });

  // ------------------------------------------------------------------ PUMP
  var pumpSinFuente = computed(function () {
    var p = estado.p;
    return M.filtrar(estado.datos, { anio: copia(p.anio), trimestre: copia(p.trimestre), mes: copia(p.mes), unidad: p.unidad });
  });

  var pump = computed(function () {
    var sinFuente = pumpSinFuente.value, fuente = copia(estado.fuentes);
    var df = M.filtrar(sinFuente, { fuente: fuente }), acciones = M.acciones(df);
    return {
      acciones: acciones,
      hallazgos: M.hallazgos(df),
      verificados: M.verificados(df),
      noVerificados: M.noVerificados(df),
      efectivas: M.efectivas(df),
      noEfectivas: M.noEfectivas(df),
      seguimientoFinal: M.seguimientoFinal(df),
      porMes: M.porMes(df),
      todasFuentes: M.porFuente(sinFuente, "actividad"),  // la leyenda muestra siempre todas
      porFuente: M.porFuente(df, "actividad"),
      // Con fuentes elegidas, una tarjeta reemplaza al pastel (un pastel de una porción diría 100%)
      resumen: fuente.length ? {
        cifra: acciones, total: M.acciones(sinFuente),
        hallazgos: M.hallazgos(df), terminadas: M.accionesTerminadas(df),
      } : null,
    };
  });

  /** Como en el .pbix: Rezagos no depende de Año, Trimestre ni Mes de arriba; tiene su año y mes */
  var rezagosBase = computed(function () {
    return M.rezagos(M.filtrar(estado.datos, { fuente: copia(estado.fuentes), unidad: estado.p.unidad }));
  });

  var rezagos = computed(function () {
    var d = rezagosBase.value, r = estado.r;
    var anios = ordenar(Array.from(new Set(d.map(function (x) { return x.anio; }))));
    var meses = mesesPresentes(d);
    var anio = anios.indexOf(r.anio) >= 0 ? r.anio : "todos";
    var mes = meses.indexOf(r.mes) >= 0 ? r.mes : "";
    var filas = M.filtrar(d, { anio: anio === "todos" ? null : [anio], mes: mes ? [mes] : null });
    return { anios: anios, meses: meses, anio: anio, mes: mes, filas: filas,
             total: filas.reduce(function (s, x) { return s + x.rezago; }, 0) };
  });

  // ------------------------------------------------------ Planes de mejora
  var planes = computed(function () {
    var m = estado.m, fuente = copia(m.fuente);
    var sinFuente = M.filtrar(estado.datos, { anio_inicio: copia(m.anio), trimestre_inicio: copia(m.trimestre) });
    var df = M.filtrar(sinFuente, { fuente: fuente }), planes = M.planes(df), acciones = M.acciones(df);
    return {
      planes: planes,
      todasFuentes: M.porFuente(sinFuente, "plan"),
      porFuente: M.porFuente(df, "plan"),
      // Con fuentes elegidas: tarjeta en vez del pastel y la lista de sus planes
      resumen: fuente.length ? {
        cifra: planes, total: M.planes(sinFuente), acciones: acciones,
        terminadas: M.accionesTerminadas(df), planesTerminados: M.planesTerminados(df),
      } : null,
      lista: fuente.length ? M.listaPlanes(df) : [],
    };
  });

  // ------------------------------------------------------------ Efectividad
  var efectividad = computed(function () {
    var e = estado.e;
    var df = M.filtrar(estado.datos, { anio_inicio: copia(e.anio), trimestre_inicio: copia(e.trimestre), fuente: copia(estado.fuentes) });
    var detalle = M.detalleHallazgos(df);
    return {
      verificados: M.verificados(df), noVerificados: M.noVerificados(df),
      efectivas: M.efectivas(df), noEfectivas: M.noEfectivas(df),
      detalleVerificacion: detalle.filter(function (f) { return (f.estado_atencion === "Verificado") === (e.ver === "si"); }),
      detalleEfectividad: detalle.filter(function (f) { return f.efectivo === (e.efe === "si" ? "Si" : "No"); }),
    };
  });

  // Al cambiar de trimestre se sueltan los meses que quedan fuera (al momento, antes de calcular).
  // En Rezagos no hace falta: si el año o mes elegido ya no está, `rezagos` usa "Todos".
  Vue.watch(mesesVisibles, function (visibles) {
    var quedan = estado.p.mes.filter(function (x) { return visibles.indexOf(x) >= 0; });
    if (quedan.length !== estado.p.mes.length) estado.p.mes = quedan;
  }, { flush: "sync" });

  Mejoramiento.controlador.Consultas = {
    opciones: opciones, mesesVisibles: mesesVisibles, pump: pump, rezagos: rezagos,
    planes: planes, efectividad: efectividad,
  };
})();
