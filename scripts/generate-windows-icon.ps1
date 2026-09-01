param(
  [string]$OutputPath = "build/icon.ico"
)

Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class NativeIcon {
  [DllImport("user32.dll", CharSet = CharSet.Auto)]
  public static extern bool DestroyIcon(IntPtr handle);
}
"@

$absolutePath = [System.IO.Path]::GetFullPath((Join-Path (Get-Location) $OutputPath))
[System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($absolutePath)) | Out-Null

$bitmap = New-Object System.Drawing.Bitmap 256, 256
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.Clear([System.Drawing.Color]::Transparent)

$red = [System.Drawing.ColorTranslator]::FromHtml("#b30000")
$white = [System.Drawing.Color]::White
$graphics.FillEllipse((New-Object System.Drawing.SolidBrush $white), 12, 12, 232, 232)
$graphics.DrawEllipse((New-Object System.Drawing.Pen $red, 12), 18, 18, 220, 220)
$graphics.FillRectangle((New-Object System.Drawing.SolidBrush $red), 104, 54, 48, 148)
$graphics.FillRectangle((New-Object System.Drawing.SolidBrush $red), 54, 104, 148, 48)

$handle = $bitmap.GetHicon()
try {
  $icon = [System.Drawing.Icon]::FromHandle($handle)
  $stream = [System.IO.File]::Create($absolutePath)
  try { $icon.Save($stream) } finally { $stream.Dispose() }
} finally {
  [NativeIcon]::DestroyIcon($handle) | Out-Null
  $graphics.Dispose()
  $bitmap.Dispose()
}

Write-Output $absolutePath
