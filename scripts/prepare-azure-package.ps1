param(
  [string]$ArchivePath = "onconexo-azure.zip"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Archive = Join-Path $Root $ArchivePath
$TempRoot = [System.IO.Path]::GetFullPath([System.IO.Path]::GetTempPath())
$Output = [System.IO.Path]::GetFullPath((Join-Path $TempRoot "onconexo-azure-package-$PID"))

if (-not $Output.StartsWith($TempRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "O diretório temporário de empacotamento é inválido."
}

Push-Location $Root
try {
  npm.cmd run build

  if (Test-Path -LiteralPath $Output) {
    Remove-Item -LiteralPath $Output -Recurse -Force
  }
  New-Item -ItemType Directory -Path $Output | Out-Null

  Copy-Item -LiteralPath (Join-Path $Root "dist") -Destination (Join-Path $Output "dist") -Recurse
  $ExcludedBackendEntries = @("node_modules", "tests", ".env", ".env.example", ".env.openai.local", ".pgdata")
  Get-ChildItem -LiteralPath (Join-Path $Root "backend") | Where-Object {
    $ExcludedBackendEntries -notcontains $_.Name
  } | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $Output -Recurse
  }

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
  Remove-Item -LiteralPath $Output -Recurse -Force -ErrorAction SilentlyContinue
}
