# Publica los cambios del tablero en GitHub Pages y marca una versión nueva,
# para que quien tenga el tablero abierto reciba los archivos nuevos sin Ctrl + F5.
# Uso (desde esta carpeta):
#   powershell -ExecutionPolicy Bypass -File publicar.ps1 "Describe el cambio"
param([string]$mensaje = "Actualización del tablero")
Set-Location $PSScriptRoot
$version = Get-Date -Format "yyyyMMdd-HHmmss"
[IO.File]::WriteAllText("$PSScriptRoot\version.json", "{`"version`": `"$version`"}`n")
git add -A
git commit -m $mensaje
git push
Write-Host "Publicado. Versión $($version): todos la verán en unos minutos."
