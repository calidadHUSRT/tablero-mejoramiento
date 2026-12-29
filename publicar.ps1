# Publica el tablero en GitHub Pages.
# - Si en Descargas hay un datos.json nuevo (generado con actualizar.html), lo publica.
# - Marca una versión nueva, para que quien tenga el tablero abierto reciba los cambios sin Ctrl + F5.
# Uso (desde esta carpeta):
#   powershell -ExecutionPolicy Bypass -File publicar.ps1 "Describe el cambio"
param([string]$mensaje = "")
Set-Location $PSScriptRoot

# Trae lo que otros publicaron desde el tablero (editores con token), para que el push no sea rechazado
git pull --rebase --autostash
if ($LASTEXITCODE -ne 0) {
  Write-Host "No se pudo traer lo último de GitHub (git pull). Resuélvelo y vuelve a ejecutar. No se publicó nada."
  exit 1
}

try { $descargas = (New-Object -ComObject Shell.Application).NameSpace("shell:Downloads").Self.Path }
catch { $descargas = Join-Path $env:USERPROFILE "Downloads" }
$actual = Join-Path $PSScriptRoot "datos.json"
$nuevo = Get-ChildItem -Path $descargas -Filter "datos*.json" -ErrorAction SilentlyContinue |
  Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($nuevo -and (-not (Test-Path $actual) -or $nuevo.LastWriteTime -gt (Get-Item $actual).LastWriteTime)) {
  $contenido = Get-Content -Raw -Path $nuevo.FullName
  if ($contenido -notmatch '^\{"formato":"tablero-mejoramiento"') {
    Write-Host "El archivo $($nuevo.Name) no parece un datos.json del tablero. No se publicó nada."
    exit 1
  }
  Move-Item -Path $nuevo.FullName -Destination $actual -Force
  Write-Host "Datos nuevos tomados de $($nuevo.FullName)"
  if (-not $mensaje) { $mensaje = "Datos actualizados" }
}
if (-not $mensaje) { $mensaje = "Actualización del tablero" }

$version = Get-Date -Format "yyyyMMdd-HHmmss"
[IO.File]::WriteAllText("$PSScriptRoot\version.json", "{`"version`": `"$version`"}`n")
if (Test-Path "$PSScriptRoot\datos.cifrado") { Remove-Item "$PSScriptRoot\datos.cifrado" }
git add -A
git commit -m $mensaje
git push
Write-Host "Publicado. Versión $($version): todos la verán en unos minutos."
