/* Datos compartidos: el tablero publica los datos en el archivo datos.cifrado del repositorio.
   El archivo va cifrado con AES-256-GCM; la llave sale de una clave con PBKDF2-SHA256 (600.000 vueltas).
   Sin la clave el archivo no se puede leer, aunque esté en internet. Todo ocurre en el navegador
   con la criptografía incluida en él (WebCrypto). */
(function () {
  "use strict";

  var ARCHIVO = "datos.cifrado";
  var VUELTAS = 600000;

  function aBase64(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function deBase64(texto) {
    var s = atob(texto), b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }

  async function comprimir(texto) {
    var flujo = new Blob([texto]).stream().pipeThrough(new CompressionStream("gzip"));
    return new Uint8Array(await new Response(flujo).arrayBuffer());
  }
  async function descomprimir(bytes) {
    var flujo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    return await new Response(flujo).text();
  }

  async function llave(clave, sal, vueltas) {
    var base = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: vueltas },
      base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }

  function disponible() {
    return !!(window.crypto && crypto.subtle && window.CompressionStream && window.DecompressionStream);
  }

  /** {datos, origen} + clave -> texto de datos.cifrado */
  async function cifrar(contenido, clave) {
    var sal = crypto.getRandomValues(new Uint8Array(16));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    var plano = await comprimir(JSON.stringify(contenido));
    var cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv },
      await llave(clave, sal, VUELTAS), plano));
    return JSON.stringify({ formato: "tablero-mejoramiento", version: 1, vueltas: VUELTAS,
      sal: aBase64(sal), iv: aBase64(iv), datos: aBase64(cifrado) });
  }

  /** texto de datos.cifrado + clave -> {datos, origen}. Clave incorrecta -> error "clave". */
  async function descifrar(texto, clave) {
    var s = JSON.parse(texto);
    if (s.formato !== "tablero-mejoramiento") throw new Error("El archivo de datos no es válido.");
    var plano;
    try {
      plano = await crypto.subtle.decrypt({ name: "AES-GCM", iv: deBase64(s.iv) },
        await llave(clave, deBase64(s.sal), s.vueltas), deBase64(s.datos));
    } catch (e) {
      var err = new Error("La clave no es correcta.");
      err.clave = true;
      throw err;
    }
    return JSON.parse(await descomprimir(new Uint8Array(plano)));
  }

  /** Descarga datos.cifrado del sitio (sin caché). null si no hay datos publicados o no se puede leer. */
  async function buscar() {
    if (location.protocol === "file:") return null;
    try {
      var r = await fetch(ARCHIVO + "?t=" + Date.now(), { cache: "no-store" });
      if (!r.ok) return null;
      var texto = await r.text();
      var s = JSON.parse(texto);
      return s.formato === "tablero-mejoramiento" ? { texto: texto, huella: s.iv } : null;
    } catch (e) {
      return null;
    }
  }

  window.Compartir = { ARCHIVO: ARCHIVO, disponible: disponible, cifrar: cifrar, descifrar: descifrar, buscar: buscar };
})();
