$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root=Join-Path $PSScriptRoot 'work'
$out=Join-Path $PSScriptRoot 'outputs'
New-Item -ItemType Directory -Force $out | Out-Null
$compiler='C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
foreach($arch in @('x64','x86')){
 $dest=Join-Path $root "portable-$arch"
 $argsList=@('/nologo','/target:winexe',"/platform:$arch",'/optimize+',"/out:$dest\PrismRead Studio.exe",
  "/win32icon:$root\studio.ico","/win32manifest:$root\studio.manifest","/resource:$root\studio.html,PrismRead.UI",
  "/reference:$dest\Microsoft.Web.WebView2.Core.dll","/reference:$dest\Microsoft.Web.WebView2.WinForms.dll",
  '/reference:System.dll','/reference:System.Core.dll','/reference:System.Drawing.dll','/reference:System.Windows.Forms.dll',
  '/reference:System.Web.Extensions.dll','/reference:Microsoft.CSharp.dll',"$root\PrismRead.cs")
 & $compiler @argsList
 if($LASTEXITCODE -ne 0){throw "Compilation failed for $arch"}
 $zip=Join-Path $out "PrismRead-Studio-1.4.1-Latest-$arch.zip"
 if(Test-Path -LiteralPath $zip){Remove-Item -LiteralPath $zip}
 [System.IO.Compression.ZipFile]::CreateFromDirectory($dest,$zip,[System.IO.Compression.CompressionLevel]::Optimal,$false)
 Write-Output "Built $arch"
}
$setup=Join-Path $out 'PrismRead-Studio-1.4.1-Latest-Setup.exe'
$argsList=@('/nologo','/target:winexe','/platform:anycpu','/optimize+',"/out:$setup","/win32icon:$root\studio.ico",
 "/win32manifest:$root\studio.manifest","/resource:$out\PrismRead-Studio-1.4.1-Latest-x64.zip,Payload.x64",
 "/resource:$out\PrismRead-Studio-1.4.1-Latest-x86.zip,Payload.x86","/resource:$root\selected-H.png,Setup.Logo",
 '/reference:System.dll','/reference:System.Core.dll','/reference:System.Drawing.dll','/reference:System.Windows.Forms.dll',
 '/reference:System.IO.Compression.dll','/reference:System.IO.Compression.FileSystem.dll','/reference:Microsoft.CSharp.dll',"$root\PrismSetup.cs")
& $compiler @argsList
if($LASTEXITCODE -ne 0){throw 'Setup compilation failed'}
Write-Output 'Built Setup'
