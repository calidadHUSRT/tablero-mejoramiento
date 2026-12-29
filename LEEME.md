# Tablero de Mejoramiento (versión web)

La misma versión del tablero de Python, hecha solo con HTML y JavaScript. No necesita
servidor con Python ni certificado propio: está publicada en GitHub Pages, que ya da HTTPS:
https://calidadhusrt.github.io/tablero-mejoramiento/

## Cómo se usa

El tablero público solo muestra PUMP, Planes de mejora y Efectividad: no tiene opción para
cargar datos. Muestra los datos publicados a cualquiera que abra el enlace, **sin clave**.
Eso incluye los nombres de responsables y el texto de los hallazgos (los números de documento
siguen ocultos). La página pide a los buscadores que no la indexen, pero no impide que alguien
con el enlace la vea o lo comparta.

## Actualizar los datos (solo quien publica)

La carga de datos está en `actualizar.html`, que vive solo en el equipo de quien publica:
no se sube a GitHub (está en `.gitignore`).

1. Abre `actualizar.html` con doble clic.
2. En **Actualizar datos**, carga la exportación de acciones del SGI tal como se descarga
   (o `Acciones_Mejorado.xlsx`). Revisa el resumen y, si quieres, las páginas del tablero.
3. En **Publicar para todos**, haz clic en **Generar datos.json**. El archivo queda en Descargas.
4. En esta carpeta, ejecuta:

   ```
   powershell -ExecutionPolicy Bypass -File publicar.ps1
   ```

   El script toma `datos.json` de Descargas, lo pone aquí y lo sube a GitHub.
   (Sin el script: https://github.com/calidadHUSRT/tablero-mejoramiento/upload/main,
   arrastra el archivo y **Commit changes**.)
5. En uno o dos minutos todos ven los datos nuevos. Quien tenga el tablero abierto los recibe
   solo, en menos de 3 minutos, sin perder sus filtros.

Solo puede publicar quien tenga permiso de escritura en el repositorio de GitHub.

`datos.json` queda en internet sin cifrar: cualquiera que tenga el enlace puede leerlo.
El Excel nunca se sube: se procesa en el navegador, y solo sale lo que muestra el tablero.

## Editores: actualizar y publicar desde el tablero

Los usuarios de la lista `EDITORES` en `app.js` (hoy: `lmalfonsoc`) ven la pestaña **Actualizar datos**
cuando abren el tablero con su usuario en la dirección:
`https://calidadhusrt.github.io/tablero-mejoramiento/?usuario=lmalfonsoc`.
No es una clave: quien escriba esa dirección también ve la pestaña, pero sin un token de GitHub
con permiso no puede publicar nada.

Para **Publicar ahora para todos**, el editor necesita su propio token de GitHub:
cuenta con acceso a este repositorio → Settings → Developer settings → Personal access tokens →
**Fine-grained tokens** → Resource owner `calidadHUSRT`, solo el repositorio `tablero-mejoramiento`,
permiso **Contents: Read and write**. El token se escribe en el tablero y se guarda solo en ese navegador;
nunca va en el código. El tablero sube `datos.json` a GitHub y todos ven los datos en uno o dos minutos.

`publicar.ps1` hace `git pull` antes de publicar, para traer lo que hayan publicado los editores.

## Publicar cambios del tablero

Desde esta carpeta:

```
powershell -ExecutionPolicy Bypass -File publicar.ps1 "Describe el cambio"
```

El script marca una versión nueva en `version.json`, hace commit y `git push`. Quien tenga el
tablero abierto ve el aviso **Hay una versión nueva del tablero** en menos de 3 minutos (o al
volver a la pestaña), y la página carga los archivos nuevos sin Ctrl + F5.

## Archivos

- `index.html`: el tablero público; solo carga `cargar.js`.
- `actualizar.html`: el tablero con la carga de datos; solo en el equipo de quien publica.
- `cargar.js`: lee `version.json` y carga estilos y scripts con esa versión (evita copias viejas).
- `version.json`: versión del tablero; lo cambia `publicar.ps1`.
- `app.js`: páginas, filtros, gráficos y avisos (equivale a `app.py`).
- `datos.js`: ETL y medidas (equivale a `etl.py`, `datos.py` y `privacidad.py`).
- `compartir.js`: genera y lee `datos.json`.
- `xlsx.js`: lector de Excel, sin librerías.
- `plotly.min.js`: librería de gráficos (Plotly 4.1.1, licencia MIT).
- `estilo.css` e `iconos/`: estilos e íconos.
- `datos.json`: los datos publicados, sin cifrar. No existe hasta la primera publicación.

**No subas archivos .xlsx, .xls ni .csv al repositorio**: el `.gitignore` los bloquea.

## Diferencias con la versión de Python

- No genera `Acciones_Mejorado.xlsx` para descargar.
- Al cambiar las reglas del ETL o de las medidas, hay que cambiarlas en los dos lados.
