$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
$compiler = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$lib = Join-Path $root 'work\webview2\lib\net462'
foreach ($arch in @('x64','x86')) {
  $dest = Join-Path $root "work\portable-$arch"
  New-Item -ItemType Directory -Force $dest | Out-Null
  Copy-Item (Join-Path $lib 'Microsoft.Web.WebView2.Core.dll'), (Join-Path $lib 'Microsoft.Web.WebView2.WinForms.dll') -Destination $dest -Force
  Copy-Item (Join-Path $root "work\webview2\runtimes\win-$arch\native\WebView2Loader.dll") -Destination $dest -Force
  $argsList = @('/nologo','/target:winexe',"/platform:$arch",'/optimize+',"/out:$dest\PrismRead Studio.exe","/win32icon:$root\work\studio.ico","/win32manifest:$root\work\studio.manifest","/resource:$root\work\studio.html,PrismRead.UI","/reference:$lib\Microsoft.Web.WebView2.Core.dll","/reference:$lib\Microsoft.Web.WebView2.WinForms.dll",'/reference:System.dll','/reference:System.Core.dll','/reference:System.Drawing.dll','/reference:System.Windows.Forms.dll','/reference:System.Web.Extensions.dll','/reference:Microsoft.CSharp.dll',"$root\work\PrismRead.cs")
  & $compiler @argsList
  if ($LASTEXITCODE -ne 0) { throw "Compilation failed for $arch" }
  Copy-Item (Join-Path $root 'work\webview2\LICENSE.txt') -Destination $dest -Force
  Copy-Item (Join-Path $root 'work\README-Portable.txt') -Destination $dest -Force
  $qpdfSource = if ($arch -eq 'x64') { 'work\qpdf64\qpdf-12.4.4-msvc64\bin' } else { 'work\qpdf32\qpdf-12.4.4-msvc32\bin' }
  $qpdfDest = Join-Path $dest 'Tools\qpdf'
  New-Item -ItemType Directory -Force $qpdfDest | Out-Null
  $qpdfFiles = @((Join-Path $qpdfSource 'qpdf.exe')) + @((Get-ChildItem $qpdfSource -Filter '*.dll').FullName)
  Copy-Item -LiteralPath $qpdfFiles -Destination $qpdfDest -Force
  $licenses = Join-Path $dest 'Third-Party-Licenses'
  New-Item -ItemType Directory -Force $licenses | Out-Null
  Copy-Item 'work\pdf-lib\package\LICENSE.md' (Join-Path $licenses 'pdf-lib-MIT.txt') -Force
  Copy-Item 'work\tesseract\package\LICENSE.md' (Join-Path $licenses 'Tesseract.js-Apache.txt') -Force
  Copy-Item 'work\tesseract-core\package\LICENSE' (Join-Path $licenses 'Tesseract-Core-Apache.txt') -Force
  Copy-Item 'work\tesseract\package\dist\worker.min.js.LICENSE.txt' (Join-Path $licenses 'Tesseract-worker-notices.txt') -Force
  Copy-Item 'work\pdfjs\package\LICENSE' (Join-Path $licenses 'PDFjs-Apache.txt') -Force
  Copy-Item 'work\OCR-Model-Notices.txt' (Join-Path $licenses 'OCR-Model-Notices.txt') -Force
  Copy-Item 'work\jszip\package\LICENSE.markdown' (Join-Path $licenses 'JSZip-MIT.txt') -Force
  & (Join-Path $qpdfSource 'qpdf.exe') --copyright | Out-File (Join-Path $licenses 'qpdf-notices.txt') -Encoding utf8
  Write-Output "Built $arch"
}
