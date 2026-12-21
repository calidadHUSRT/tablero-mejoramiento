# Tablero de Mejoramiento (versión web)

La misma versión del tablero de Python, hecha solo con HTML y JavaScript. No necesita
servidor con Python ni certificado propio: está publicada en GitHub Pages, que ya da HTTPS:
https://calidadhusrt.github.io/tablero-mejoramiento/

## Cómo se usa

Al abrir la página, el tablero pide la **clave** una vez y muestra los datos publicados.
Con "Recordar la clave en este equipo" no la vuelve a pedir en ese navegador.

## Publicar datos nuevos para todos

1. En **Actualizar datos**, carga la exportación de acciones del SGI tal como se descarga
   (o `Acciones_Mejorado.xlsx`). Revisa el resumen.
2. En **Publicar para todos**, escribe la clave (mínimo 12 caracteres; usa siempre la misma)
   y haz clic en **Generar datos.cifrado**. El archivo se descarga.
3. Abre https://github.com/calidadHUSRT/tablero-mejoramiento/upload/main, arrastra
   `datos.cifrado` y haz clic en **Commit changes**.
4. En uno o dos minutos todos ven los datos nuevos. Quien tenga el tablero abierto los recibe
   solo, en menos de 3 minutos, sin perder sus filtros.

`datos.cifrado` va cifrado con AES-256-GCM y una llave sacada de la clave (PBKDF2-SHA256,
600.000 vueltas). Sin la clave no se puede leer, aunque el archivo esté en internet. El Excel
nunca se sube: se procesa en el navegador.

**La clave no se recupera.** Guárdala en un lugar seguro y compártela solo con quien deba ver
el tablero, nunca en el repositorio. Si la cambias, todos deben escribir la nueva.

## Publicar cambios del tablero

Desde esta carpeta:

```
powershell -ExecutionPolicy Bypass -File publicar.ps1 "Describe el cambio"
```

El script marca una versión nueva en `version.json`, hace commit y `git push`. Quien tenga el
tablero abierto ve el aviso **Hay una versión nueva del tablero** en menos de 3 minutos (o al
volver a la pestaña), y la página carga los archivos nuevos sin Ctrl + F5.

## Archivos

- `index.html`: la página; solo carga `cargar.js`.
- `cargar.js`: lee `version.json` y carga estilos y scripts con esa versión (evita copias viejas).
- `version.json`: versión del tablero; lo cambia `publicar.ps1`.
- `app.js`: páginas, filtros, gráficos, clave y avisos (equivale a `app.py`).
- `datos.js`: ETL y medidas (equivale a `etl.py`, `datos.py` y `privacidad.py`).
- `compartir.js`: cifra y descifra `datos.cifrado`.
- `xlsx.js`: lector de Excel, sin librerías.
- `plotly.min.js`: librería de gráficos (Plotly 4.1.1, licencia MIT).
- `estilo.css` e `iconos/`: estilos e íconos.
- `datos.cifrado`: los datos publicados (cifrados). No existe hasta la primera publicación.

**No subas archivos .xlsx, .xls ni .csv al repositorio**: el `.gitignore` los bloquea.

## Diferencias con la versión de Python

- No genera `Acciones_Mejorado.xlsx` para descargar.
- Al cambiar las reglas del ETL o de las medidas, hay que cambiarlas en los dos lados.
