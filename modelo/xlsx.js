/* Lector mínimo de archivos .xlsx, sin librerías.
   Un .xlsx es un .zip con XML adentro: se lee el índice del zip, se descomprime cada
   parte con DecompressionStream (incluido en Edge, Chrome, Firefox y Safari recientes)
   y se arma la primera hoja como una lista de filas.
   Todo ocurre en el navegador: el archivo no se envía a ningún lado. */
(function () {
  "use strict";

  function u16(v, i) { return v.getUint16(i, true); }
  function u32(v, i) { return v.getUint32(i, true); }

  /** Devuelve { nombre: {metodo, inicio, tamano} } con las partes del zip. */
  function indiceZip(buf) {
    var v = new DataView(buf);
    var fin = -1;
    for (var i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) {
      if (u32(v, i) === 0x06054b50) { fin = i; break; }
    }
    if (fin < 0) throw new Error("El archivo no es un .xlsx válido.");
    var total = u16(v, fin + 10), p = u32(v, fin + 16), partes = {};
    var texto = new TextDecoder();
    for (var n = 0; n < total; n++) {
      if (u32(v, p) !== 0x02014b50) throw new Error("El archivo .xlsx está dañado.");
      var metodo = u16(v, p + 10), tamano = u32(v, p + 20);
      var largoNombre = u16(v, p + 28), largoExtra = u16(v, p + 30), largoComentario = u16(v, p + 32);
      var local = u32(v, p + 42);
      var nombre = texto.decode(new Uint8Array(buf, p + 46, largoNombre));
      var inicio = local + 30 + u16(v, local + 26) + u16(v, local + 28);
      partes[nombre] = { metodo: metodo, inicio: inicio, tamano: tamano };
      p += 46 + largoNombre + largoExtra + largoComentario;
    }
    return partes;
  }

  async function leerParte(buf, partes, nombre) {
    var e = partes[nombre];
    if (!e) return null;
    var datos = new Uint8Array(buf, e.inicio, e.tamano);
    if (e.metodo === 0) return new TextDecoder().decode(datos);
    if (e.metodo !== 8) throw new Error("El .xlsx usa una compresión que no se puede leer.");
    if (typeof DecompressionStream === "undefined") {
      throw new Error("Este navegador es muy antiguo para leer Excel. Usa Edge o Chrome actualizados.");
    }
    var flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return await new Response(flujo).text();
  }

  function xml(texto) {
    var doc = new DOMParser().parseFromString(texto, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("El .xlsx está dañado.");
    return doc;
  }
  function hijos(nodo, nombre) { return nodo.getElementsByTagNameNS("*", nombre); }
  function textoDe(nodo) {
    // Une todos los <t> (un texto con formatos viene partido en varios)
    var ts = hijos(nodo, "t"), s = "";
    for (var i = 0; i < ts.length; i++) s += ts[i].textContent;
    return s;
  }

  /** "AB12" -> 27 (columna desde 0) */
  function columna(ref) {
    var n = 0;
    for (var i = 0; i < ref.length; i++) {
      var c = ref.charCodeAt(i);
      if (c < 65 || c > 90) break;
      n = n * 26 + (c - 64);
    }
    return n - 1;
  }

  /** Lee la primera hoja. Devuelve una lista de filas (listas de valores: texto, número o null). */
  async function leerHoja(buf) {
    var partes = indiceZip(buf);
    var ruta = null;
    var libro = await leerParte(buf, partes, "xl/workbook.xml");
    var relaciones = await leerParte(buf, partes, "xl/_rels/workbook.xml.rels");
    if (libro && relaciones) {
      var hoja = hijos(xml(libro), "sheet")[0];
      var id = hoja && (hoja.getAttribute("r:id") ||
        hoja.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id"));
      var rels = hijos(xml(relaciones), "Relationship");
      for (var i = 0; i < rels.length; i++) {
        if (rels[i].getAttribute("Id") === id) {
          var destino = rels[i].getAttribute("Target").replace(/^\//, "");
          ruta = destino.indexOf("xl/") === 0 ? destino : "xl/" + destino;
        }
      }
    }
    if (!ruta || !partes[ruta]) {
      ruta = Object.keys(partes).filter(function (n) { return /^xl\/worksheets\/[^/]+\.xml$/.test(n); }).sort()[0];
    }
    if (!ruta) throw new Error("El .xlsx no tiene hojas.");

    var compartidos = [];
    var textoCompartidos = await leerParte(buf, partes, "xl/sharedStrings.xml");
    if (textoCompartidos) {
      var si = hijos(xml(textoCompartidos), "si");
      for (var k = 0; k < si.length; k++) compartidos.push(textoDe(si[k]));
    }

    var filas = [];
    var renglones = hijos(xml(await leerParte(buf, partes, ruta)), "row");
    for (var r = 0; r < renglones.length; r++) {
      var fila = [], celdas = hijos(renglones[r], "c");
      for (var c = 0; c < celdas.length; c++) {
        var celda = celdas[c], tipo = celda.getAttribute("t") || "n";
        var ref = celda.getAttribute("r");
        var col = ref ? columna(ref) : fila.length;
        var vNodo = hijos(celda, "v")[0];
        var v = vNodo ? vNodo.textContent : null, valor = null;
        if (tipo === "s") valor = v === null ? null : compartidos[Number(v)];
        else if (tipo === "inlineStr") valor = textoDe(celda);
        else if (tipo === "str") valor = v;
        else if (tipo === "b") valor = v === "1";
        else if (tipo === "e") valor = null;
        else valor = v === null || v === "" ? null : Number(v);
        fila[col] = valor;
      }
      for (var j = 0; j < fila.length; j++) if (fila[j] === undefined) fila[j] = null;
      filas.push(fila);
    }
    return filas;
  }

  Mejoramiento.modelo.Xlsx = { leerHoja: leerHoja };
})();
