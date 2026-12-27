param([string]$AndroidTools,[string]$AndroidKeyStore)
$ErrorActionPreference='Stop'
& (Join-Path $PSScriptRoot 'source/build.ps1') @PSBoundParameters
