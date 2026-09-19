param(
  [string]$ApiUrl = "https://onconexo-piloto-0f77a3.azurewebsites.net",
  [string]$ArchivePath = "onconexo-validacao-web.zip"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Archive = Join-Path $Root $ArchivePath
$TempRoot = [System.IO.Path]::GetFullPath([System.IO.Path]::GetTempPath())
$Output = [System.IO.Path]::GetFullPath((Join-Path $TempRoot "onconexo-validation-web-$PID"))
$PreviousApiUrl = $env:VITE_API_URL

if (-not $Output.StartsWith($TempRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "O diretório temporário de empacotamento é inválido."
}

Push-Location $Root
try {
  $env:VITE_API_URL = $ApiUrl
  npm.cmd run build

  if (Test-Path -LiteralPath $Output) {
    Remove-Item -LiteralPath $Output -Recurse -Force
  }
  New-Item -ItemType Directory -Path $Output | Out-Null

  Copy-Item -LiteralPath (Join-Path $Root "dist") -Destination (Join-Path $Output "dist") -Recurse
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot "azure-static-server.mjs") -Destination (Join-Path $Output "server.mjs")
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot "azure-static.package.json") -Destination (Join-Path $Output "package.json")

  if (Test-Path -LiteralPath $Archive) {
    Remove-Item -LiteralPath $Archive -Force
  }
  & tar.exe -a -c -f $Archive -C $Output .
  if ($LASTEXITCODE -ne 0) {
    throw "Não foi possível criar o pacote ZIP portátil para o Azure."
  }
  Write-Output $Archive
} finally {
  Pop-Location
  $env:VITE_API_URL = $PreviousApiUrl
  Remove-Item -LiteralPath $Output -Recurse -Force -ErrorAction SilentlyContinue
}
