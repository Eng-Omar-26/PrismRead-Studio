param(
 [string]$AndroidTools,
 [string]$AndroidKeyStore
)
$ErrorActionPreference='Stop'
& node (Join-Path $PSScriptRoot 'build-web.cjs')
if($LASTEXITCODE -ne 0){throw 'Web build failed'}
& (Join-Path $PSScriptRoot 'build-windows.ps1')
if($AndroidTools -or $AndroidKeyStore){
 if(!$AndroidTools -or !$AndroidKeyStore){throw 'Provide both AndroidTools and AndroidKeyStore'}
 $android=Join-Path $PSScriptRoot 'work/PrismRead-Android/build.ps1'
 $apk=Join-Path $PSScriptRoot 'outputs/PrismRead-Studio-1.4.1-Latest-Android.apk'
 & $android -Tools $AndroidTools -KeyStore $AndroidKeyStore -Output $apk
}
