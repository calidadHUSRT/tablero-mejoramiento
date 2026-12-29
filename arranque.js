/* Arranque: lee los datos (controlador), monta la aplicación de Vue (vista) y vigila novedades. */
(async function () {
  "use strict";

  var E = Mejoramiento.modelo.Estado, ctl = Mejoramiento.controlador;
  await ctl.Datos.iniciar();
  Mejoramiento.vista.montar("main");
  if (!E.ADMIN) ctl.Novedades.vigilar();

  // Para pruebas desde la consola
  window.Tablero = { estado: E.estado, irA: ctl.Filtros.irA, revisarNovedades: ctl.Novedades.revisar };
})();
