$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root = (Get-Location).Path
$compiler = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
foreach ($arch in @('x64','x86')) {
  $zip = Join-Path $root "work/PrismRead-1.3.1-$arch.zip"
  if (Test-Path $zip) { Remove-Item -LiteralPath $zip }
  [System.IO.Compression.ZipFile]::CreateFromDirectory((Join-Path $root "work/portable-$arch"), $zip, [System.IO.Compression.CompressionLevel]::Optimal, $false)
}
$argsList = @('/nologo','/target:winexe','/platform:anycpu','/optimize+',
  "/out:$root\work\PrismRead-Studio-1.3.1-Setup.exe","/win32icon:$root\work\studio.ico",
  "/win32manifest:$root\work\studio.manifest",
  "/resource:$root\work\PrismRead-1.3.1-x64.zip,Payload.x64","/resource:$root\work\PrismRead-1.3.1-x86.zip,Payload.x86",
  "/resource:$root\work\selected-H.png,Setup.Logo",
  '/reference:System.dll','/reference:System.Core.dll','/reference:System.Drawing.dll',
  '/reference:System.Windows.Forms.dll','/reference:System.IO.Compression.dll',
  '/reference:System.IO.Compression.FileSystem.dll','/reference:Microsoft.CSharp.dll',"$root\work\PrismSetup.cs")
& $compiler @argsList
if ($LASTEXITCODE -ne 0) { throw 'Setup compilation failed' }
Write-Output 'Installer built'
