/* CONTROLADOR · Filtros y navegación: traduce los clics de la persona en cambios del estado. */
(function () {
  "use strict";

  var E = Mejoramiento.modelo.Estado, estado = E.estado;

  /** Selección como en Power BI: clic = solo esa opción (otra vez = ninguna); Ctrl + clic = suma o quita. */
  function elegir(evento, actuales, valor) {
    if (evento && (evento.ctrlKey || evento.metaKey)) {
      return actuales.indexOf(valor) >= 0
        ? actuales.filter(function (v) { return v !== valor; })
        : actuales.concat([valor]);
    }
    return alternar(actuales, valor);
  }

  /** Clic en una porción del pastel: solo esa fuente, u otra vez para quitarla */
  function alternar(actuales, valor) {
    return actuales.length === 1 && actuales[0] === valor ? [] : [valor];
  }

  /** fijar(estado.p, "unidad", "Calidad") */
  function fijar(objeto, campo, valor) { objeto[campo] = valor; }

  /** Clic en una opción de un filtro de varias: elegirEn(estado.p, "anio", evento, 2026).
      Parte de lo que hay en el estado en ese momento, no de lo que la vista pintó. */
  function elegirEn(objeto, campo, evento, valor) { objeto[campo] = elegir(evento, objeto[campo], valor); }
  function alternarEn(objeto, campo, valor) { objeto[campo] = alternar(objeto[campo], valor); }

  /** Como el marcador LIMPIO del .pbix: quita los filtros de PUMP y conserva el Año */
  function refrescarPump() {
    estado.p.trimestre = [];
    estado.p.mes = [];
    estado.p.unidad = "";
    estado.fuentes = [];
  }

  function irA(pagina) { estado.pagina = pagina; }

  Mejoramiento.controlador.Filtros = {
    elegir: elegir, alternar: alternar, fijar: fijar, elegirEn: elegirEn, alternarEn: alternarEn, refrescarPump: refrescarPump, irA: irA,
  };
})();
