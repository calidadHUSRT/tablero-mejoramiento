# Tablero de Mejoramiento (versión web)

La misma versión del tablero de Python, hecha solo con HTML y JavaScript. No necesita
servidor con Python ni certificado propio: se puede publicar en GitHub Pages, que ya da HTTPS.

## Cómo se usa

1. Abre la página.
2. En **Actualizar datos**, carga la exportación de acciones del SGI tal como se descarga, o el
   archivo `Acciones_Mejorado.xlsx` ya procesado.
3. Haz clic en **Ver el reporte**.

El Excel se lee dentro del navegador: **no se sube a ningún servidor**, ni siquiera a GitHub.
Los datos quedan guardados solo en ese equipo y ese navegador, para no cargarlos cada vez. Para quitarlos,
usa **Borrar los datos de este equipo**. Cada persona que abra la página debe cargar su propio Excel.

También funciona sin internet: abre `index.html` con doble clic.

## Publicar en GitHub Pages

1. En GitHub, crea un repositorio nuevo (por ejemplo `tablero-mejoramiento`).
2. Sube **el contenido de esta carpeta** (`index.html` debe quedar en la raíz del repositorio):
   `index.html`, `app.js`, `datos.js`, `xlsx.js`, `plotly.min.js`, `estilo.css` y la carpeta `iconos`.
   Desde la web: **Add file → Upload files**, arrastra los archivos y haz clic en **Commit changes**.
3. Ve a **Settings → Pages**. En **Source** elige **Deploy from a branch**, rama `main`, carpeta `/ (root)`,
   y guarda.
4. En uno o dos minutos la página queda en `https://TU-USUARIO.github.io/tablero-mejoramiento/`.

**No subas archivos .xlsx al repositorio**: el tablero no los necesita y quedarían a la vista.

## Archivos

- `index.html`: la página.
- `app.js`: páginas, filtros y gráficos (equivale a `app.py`).
- `datos.js`: ETL y medidas (equivale a `etl.py`, `datos.py` y `privacidad.py`).
- `xlsx.js`: lector de Excel, sin librerías.
- `plotly.min.js`: librería de gráficos (Plotly 4.1.1, licencia MIT).
- `estilo.css` e `iconos/`: estilos e íconos.

## Diferencias con la versión de Python

- No genera `Acciones_Mejorado.xlsx` para descargar.
- No pide clave de carga: cada persona carga los datos solo en su propio navegador.
- Al cambiar las reglas del ETL o de las medidas, hay que cambiarlas en los dos lados.
