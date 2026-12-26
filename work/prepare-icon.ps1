$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$source = [System.Drawing.Image]::FromFile((Resolve-Path 'outputs/PrismRead-Icon-H.png').Path)
try {
  foreach ($n in @(16,32,48,64,128,256)) {
    $bitmap = New-Object System.Drawing.Bitmap $n,$n
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    try {
      $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $graphics.DrawImage($source,0,0,$n,$n)
      $bitmap.Save((Join-Path (Get-Location).Path "work/icon-$n.png"),[System.Drawing.Imaging.ImageFormat]::Png)
    } finally { $graphics.Dispose(); $bitmap.Dispose() }
  }
  Copy-Item 'work/icon-256.png' 'work/selected-H.png' -Force
} finally { $source.Dispose() }
