/* MODELO · ETL de la exportación del SGI, medidas del tablero (las del .pbix) y ocultar documentos de identidad. */
(function () {
  "use strict";

  var MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio",
    "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

  // Nombre corto -> nombre de la columna en Acciones_Mejorado.xlsx
  var COLUMNAS = {
    fuente: "Sistema de Referencia", hallazgo: "Hallazgo", estado_atencion: "Estado Atención",
    atencion: "ID Atención", efectivo: "Efectivo (Verificar)", actividad: "ID de la actividad",
    responsable: "Responsable", anio: "Año", trimestre: "Trimestre", mes: "Mes",
    anio_inicio: "Año Inicio", trimestre_inicio: "Trimestre Inicio", terminada: "TERMINADAS TOTAL",
    unidad: "Unidad Auditable", plan: "Planes",
  };
  var COLUMNAS_SGI = [
    "Sistema de Referencia", "ID del informe", "Informe", "Hallazgo", "Estado Atención",
    "ID Atención", "Proceso", "Efectivo (Verificar)",
    "Se alcanzaron objetivos del plan? (Verificar)", "ID de la actividad", "Acción de Mejora",
    "Avance", "Estado", "Responsable", "Fecha Inicio Planeada", "Aprobar (Fecha)",
    "Fecha de Terminación Planeada", "Unidad Auditable",
  ];
  var TEXTOS = ["fuente", "hallazgo", "estado_atencion", "efectivo", "responsable",
    "trimestre", "mes", "terminada", "unidad"];

  // ------------------------------------------------------------ Privacidad
  // Números de documento o historia clínica escritos dentro de un texto
  var DOCUMENTO = /(\b(?:C\.?C|T\.?I|R\.?C|H\.?C|c[eé]dula|registro civil|historias? cl[ií]nicas?|documento|identificaci[oó]n|identificad[oa])\b[^0-9\n]{0,25})\d[\d.]{4,}\d/gi;
  function ocultarDocumentos(texto) {
    return typeof texto === "string" ? texto.replace(DOCUMENTO, "$1[número oculto]") : texto;
  }

  // --------------------------------------------------------------- Ayudas
  function vacio(v) { return v === null || v === undefined || v === "" || (typeof v === "number" && isNaN(v)); }
  function numero(v) {
    if (vacio(v)) return null;
    var n = typeof v === "number" ? v : Number(String(v).trim().replace(",", "."));
    return isNaN(n) ? null : n;
  }
  function texto(v) { return vacio(v) ? "" : String(v).trim(); }

  /** Fecha de Excel (número de serie) o texto "2026-03-26" / "26/03/2026" -> {anio, mes} o null */
  function fecha(v) {
    if (vacio(v)) return null;
    if (typeof v === "number") {
      var d = new Date(Math.round((v - 25569) * 86400000));  // 25569 = 1970-01-01 en Excel
      return isNaN(d) ? null : { anio: d.getUTCFullYear(), mes: d.getUTCMonth() + 1 };
    }
    var s = String(v).trim(), m;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) return valida(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s))) return valida(+m[3], +m[2], +m[1]);
    return null;
  }
  function valida(anio, mes, dia) {
    var d = new Date(Date.UTC(anio, mes - 1, dia));
    return d.getUTCMonth() === mes - 1 ? { anio: anio, mes: mes } : null;
  }

  /** Filas de la hoja -> lista de objetos con los encabezados de la primera fila */
  function objetos(filas) {
    var encabezados = (filas[0] || []).map(texto);
    return {
      encabezados: encabezados,
      filas: filas.slice(1).map(function (f) {
        var o = {};
        encabezados.forEach(function (e, i) { if (e) o[e] = f[i] === undefined ? null : f[i]; });
        return o;
      }),
    };
  }

  // ------------------------------------------------------------------- ETL
  /** Exportación del SGI -> filas de Acciones_Mejorado (solo las columnas que usa el tablero). */
  function transformar(tabla) {
    var faltan = COLUMNAS_SGI.filter(function (c) { return tabla.encabezados.indexOf(c) < 0; });
    if (faltan.length) throw new Error("No parece la exportación del SGI. Faltan las columnas: " + faltan.join(", "));
    var salida = [];
    tabla.filas.forEach(function (f) {
      var fin = fecha(f["Fecha de Terminación Planeada"]);
      if (!fin) return;  // sin fecha de terminación válida
      var indicadores = f["Sistema de Referencia"] === "Indicadores";
      // Indicadores: inicia en la fecha de aprobación, y cada atención es un plan
      var inicio = fecha(indicadores && !vacio(f["Aprobar (Fecha)"]) ? f["Aprobar (Fecha)"] : f["Fecha Inicio Planeada"]);
      // Ejecución con avance de 100% cuenta como terminada
      var avance = f["Avance"];
      var lista = (avance === "100%" || avance === 1) && f["Estado"] === "Ejecución";
      var o = {};
      o[COLUMNAS.fuente] = f["Sistema de Referencia"];
      o[COLUMNAS.hallazgo] = f["Hallazgo"];
      o[COLUMNAS.estado_atencion] = f["Estado Atención"];
      o[COLUMNAS.atencion] = f["ID Atención"];
      o[COLUMNAS.efectivo] = f["Efectivo (Verificar)"];
      o[COLUMNAS.actividad] = f["ID de la actividad"];
      o[COLUMNAS.responsable] = f["Responsable"];
      o[COLUMNAS.anio] = fin.anio;
      o[COLUMNAS.trimestre] = "T" + Math.ceil(fin.mes / 3);
      o[COLUMNAS.mes] = MESES[fin.mes - 1];
      o[COLUMNAS.anio_inicio] = inicio ? inicio.anio : null;
      o[COLUMNAS.trimestre_inicio] = inicio ? "T" + Math.ceil(inicio.mes / 3) : null;
      o[COLUMNAS.terminada] = lista ? "Terminada" : f["Estado"];
      o[COLUMNAS.unidad] = f["Unidad Auditable"];
      o[COLUMNAS.plan] = indicadores ? f["ID Atención"] : f["ID del informe"];
      o._orden = fin.anio * 100 + fin.mes;
      salida.push(o);
    });
    if (!salida.length) throw new Error("Ninguna fila tiene Fecha de Terminación Planeada válida.");
    // Igual que sort_values(..., kind="stable")
    return salida.map(function (o, i) { return [o, i]; })
      .sort(function (a, b) { return a[0]._orden - b[0]._orden || a[1] - b[1]; })
      .map(function (x) { return x[0]; });
  }

  /** Filas con los nombres del Excel -> filas del tablero (mismos pasos de Power Query) */
  function preparar(filas) {
    var datos = [];
    filas.forEach(function (f) {
      var o = {};
      Object.keys(COLUMNAS).forEach(function (k) { o[k] = f[COLUMNAS[k]]; });
      ["anio", "anio_inicio", "atencion", "actividad"].forEach(function (c) {
        var n = numero(o[c]);
        o[c] = n === null ? null : Math.trunc(n);
      });
      var plan = numero(o.plan);
      o.plan = plan === null ? (vacio(o.plan) ? null : String(o.plan).trim()) : Math.trunc(plan);
      o.trimestre_inicio = vacio(o.trimestre_inicio) ? null : String(o.trimestre_inicio).replace(".0", "");
      if (o.anio === 2024) return;  // sin el año 2024
      TEXTOS.forEach(function (c) { o[c] = texto(o[c]); });
      o.hallazgo = ocultarDocumentos(o.hallazgo);
      datos.push(o);
    });
    return datos;
  }

  /** Lee un .xlsx (la exportación del SGI o Acciones_Mejorado.xlsx) y devuelve los datos del tablero. */
  async function leerExcel(buffer) {
    var tabla = objetos(await Mejoramiento.modelo.Xlsx.leerHoja(buffer));
    var procesado = tabla.encabezados.indexOf("TERMINADAS TOTAL") >= 0;
    var filas;
    if (procesado) {
      var faltan = Object.keys(COLUMNAS).map(function (k) { return COLUMNAS[k]; })
        .filter(function (c) { return tabla.encabezados.indexOf(c) < 0; });
      if (faltan.length) throw new Error("Al Excel le faltan las columnas: " + faltan.join(", "));
      filas = tabla.filas;
    } else {
      filas = transformar(tabla);
    }
    return {
      datos: preparar(filas),
      tipo: procesado ? "Acciones_Mejorado ya procesado" : "Exportación del SGI",
      filasExcel: tabla.filas.length,
      descartadas: tabla.filas.length - filas.length,
    };
  }

  // -------------------------------------------------------------- Medidas
  function filtrar(df, filtros) {
    var claves = Object.keys(filtros).filter(function (k) {
      var v = filtros[k];
      return v !== null && v !== undefined && !(Array.isArray(v) && !v.length) && v !== "";
    });
    if (!claves.length) return df;
    return df.filter(function (f) {
      return claves.every(function (k) {
        var v = filtros[k];
        return Array.isArray(v) ? v.indexOf(f[k]) >= 0 : f[k] === v;
      });
    });
  }
  function unicos(df, col) {
    var s = new Set();
    df.forEach(function (f) { if (!vacio(f[col])) s.add(f[col]); });
    return s.size;
  }
  function donde(df, col, valor) { return df.filter(function (f) { return f[col] === valor; }); }

  var M = {
    MESES: MESES,
    leerExcel: leerExcel,
    filtrar: filtrar,
    acciones: function (df) { return unicos(df, "actividad"); },                                  // Total Actividades Únicas
    accionesTerminadas: function (df) { return unicos(donde(df, "terminada", "Terminada"), "actividad"); },
    hallazgos: function (df) { return unicos(df, "atencion"); },                                  // HALLAZGOS
    verificados: function (df) { return unicos(donde(df, "estado_atencion", "Verificado"), "atencion"); },
    noVerificados: function (df) { return M.hallazgos(df) - M.verificados(df); },
    efectivas: function (df) { return M.verificados(donde(df, "efectivo", "Si")); },
    noEfectivas: function (df) { return M.verificados(donde(df, "efectivo", "No")); },
    seguimientoFinal: function (df) { return unicos(donde(df, "estado_atencion", "Seguimiento final"), "atencion"); },
    planes: function (df) { return unicos(df, "plan"); },                                         // Planes Mejora

    /** Planes cuyas acciones están todas terminadas */
    planesTerminados: function (df) {
      var estado = new Map();
      df.forEach(function (f) {
        if (vacio(f.plan)) return;
        estado.set(f.plan, (estado.has(f.plan) ? estado.get(f.plan) : true) && f.terminada === "Terminada");
      });
      var n = 0;
      estado.forEach(function (v) { if (v) n++; });
      return n;
    },

    porMes: function (df) {
      var filas = [];
      MESES.forEach(function (mes) {
        var d = donde(df, "mes", mes), total = M.acciones(d);
        if (total) {
          var listas = M.accionesTerminadas(d);
          filas.push({ mes: mes, total: total, terminadas: listas, pct: listas / total });
        }
      });
      return filas;
    },

    /** [[fuente, valores únicos de col], ...] de mayor a menor */
    porFuente: function (df, col) {
      var grupos = new Map();
      df.forEach(function (f) {
        if (!grupos.has(f.fuente)) grupos.set(f.fuente, new Set());
        if (!vacio(f[col])) grupos.get(f.fuente).add(f[col]);
      });
      return Array.from(grupos, function (g) { return [g[0], g[1].size]; })
        .filter(function (g) { return g[1] > 0; })
        .sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0], "es"); });
    },

    /** Un renglón por plan: su atención, hallazgo, fuente, proceso y avance de acciones */
    listaPlanes: function (df) {
      var planes = new Map();
      df.forEach(function (f) {
        if (vacio(f.plan)) return;
        var p = planes.get(f.plan);
        if (!p) {
          p = {
            plan: f.plan, atencion: null, hallazgo: null, fuente: null, unidad: null,
            acciones: new Set(), terminadas: new Set()
          };
          planes.set(f.plan, p);
        }
        ["atencion", "hallazgo", "fuente", "unidad"].forEach(function (c) {
          if (p[c] === null && f[c] !== null && f[c] !== undefined) p[c] = f[c];
        });
        if (!vacio(f.actividad)) {
          p.acciones.add(f.actividad);
          if (f.terminada === "Terminada") p.terminadas.add(f.actividad);
        }
      });
      return Array.from(planes.values()).map(function (p) {
        return Object.assign({}, p, { acciones: p.acciones.size, terminadas: p.terminadas.size });
      }).sort(function (a, b) {
        return a.fuente.localeCompare(b.fuente, "es") || (a.plan < b.plan ? -1 : a.plan > b.plan ? 1 : 0);
      });
    },

    /** HTML_Mejoramiento: acciones sin terminar por atención, año, mes, responsable y fuente */
    rezagos: function (df) {
      var grupos = new Map();
      df.forEach(function (f) {
        if (f.terminada === "Terminada" || vacio(f.atencion) || vacio(f.anio)) return;
        var clave = [f.atencion, f.anio, f.mes, f.responsable, f.fuente].join("\u0001");
        var g = grupos.get(clave);
        if (!g) {
          g = {
            atencion: f.atencion, anio: f.anio, mes: f.mes, responsable: f.responsable,
            fuente: f.fuente, acciones: new Set()
          };
          grupos.set(clave, g);
        }
        if (!vacio(f.actividad)) g.acciones.add(f.actividad);
      });
      return Array.from(grupos.values()).map(function (g) {
        return Object.assign({}, g, { rezago: g.acciones.size });
      }).sort(function (a, b) { return b.rezago - a.rezago || a.anio - b.anio || a.atencion - b.atencion; });
    },

    /** Un renglón por hallazgo, ordenado por ID de atención */
    detalleHallazgos: function (df) {
      var vistos = new Set(), salida = [];
      df.forEach(function (f) {
        if (vacio(f.atencion) || vistos.has(f.atencion)) return;
        vistos.add(f.atencion);
        salida.push(f);
      });
      return salida.sort(function (a, b) { return a.atencion - b.atencion; });
    },

    valores: function (df, col) {
      var s = new Set();
      df.forEach(function (f) { if (!vacio(f[col])) s.add(f[col]); });
      return Array.from(s);
    },
  };

  Mejoramiento.modelo.Datos = M;
})();
