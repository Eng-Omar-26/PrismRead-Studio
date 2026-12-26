$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
& ./work/prepare-icon.ps1
& node ./work/studio-build.cjs
if ($LASTEXITCODE -ne 0) { throw 'Interface build failed' }
& ./work/compile.ps1
& ./work/build-installer.ps1
New-Item -ItemType Directory -Force dist | Out-Null
Copy-Item work/PrismRead-1.3.1-x64.zip,work/PrismRead-1.3.1-x86.zip,work/PrismRead-Studio-1.3.1-Setup.exe -Destination dist -Force
Write-Output 'Build complete. Release files are in dist/.'
