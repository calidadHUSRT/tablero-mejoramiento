/* MODELO · Datos guardados en este navegador (IndexedDB), para no cargar el Excel cada vez.
   Solo lo usa actualizar.html (el equipo de quien publica). */
(function () {
  "use strict";

  function abrir() {
    return new Promise(function (ok, mal) {
      var pedido = indexedDB.open("tablero-mejoramiento", 1);
      pedido.onupgradeneeded = function () { pedido.result.createObjectStore("datos"); };
      pedido.onsuccess = function () { ok(pedido.result); };
      pedido.onerror = function () { mal(pedido.error); };
    });
  }

  function operar(modo, accion) {
    return abrir().then(function (db) {
      return new Promise(function (ok, mal) {
        var t = db.transaction("datos", modo), pedido = accion(t.objectStore("datos"));
        t.oncomplete = function () { db.close(); ok(pedido && pedido.result); };
        t.onerror = function () { db.close(); mal(t.error); };
      });
    });
  }

  Mejoramiento.modelo.Almacen = {
    leer: function () { return operar("readonly", function (s) { return s.get("actual"); }); },
    guardar: function (v) { return operar("readwrite", function (s) { return s.put(v, "actual"); }); },
    borrar: function () { return operar("readwrite", function (s) { return s.delete("actual"); }); },
  };
})();
