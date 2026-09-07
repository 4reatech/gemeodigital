param(
  [string]$OutputPath = "build/icon.ico",
  [string]$PngOutputPath = "build/icon.png"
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
$absolutePngPath = [System.IO.Path]::GetFullPath((Join-Path (Get-Location) $PngOutputPath))
[System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($absolutePath)) | Out-Null
[System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($absolutePngPath)) | Out-Null

function New-OncoNexoBitmap([int]$size) {
  $bitmap = New-Object System.Drawing.Bitmap $size, $size
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.Clear([System.Drawing.Color]::Transparent)

  $scale = $size / 256.0
  $red = [System.Drawing.ColorTranslator]::FromHtml("#b30000")
  $white = [System.Drawing.Color]::White
  $whiteBrush = [System.Drawing.SolidBrush]::new($white)
  $redBrush = [System.Drawing.SolidBrush]::new($red)
  $redPen = [System.Drawing.Pen]::new($red, [single](12 * $scale))
  $graphics.FillEllipse($whiteBrush, 12 * $scale, 12 * $scale, 232 * $scale, 232 * $scale)
  $graphics.DrawEllipse($redPen, 18 * $scale, 18 * $scale, 220 * $scale, 220 * $scale)
  $graphics.FillRectangle($redBrush, 104 * $scale, 54 * $scale, 48 * $scale, 148 * $scale)
  $graphics.FillRectangle($redBrush, 54 * $scale, 104 * $scale, 148 * $scale, 48 * $scale)
  $whiteBrush.Dispose()
  $redBrush.Dispose()
  $redPen.Dispose()
  $graphics.Dispose()
  return $bitmap
}

$pngBitmap = New-OncoNexoBitmap 1024
try {
  $pngBitmap.Save($absolutePngPath, [System.Drawing.Imaging.ImageFormat]::Png)
} finally {
  $pngBitmap.Dispose()
}

$bitmap = New-OncoNexoBitmap 256
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)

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
Write-Output $absolutePngPath
