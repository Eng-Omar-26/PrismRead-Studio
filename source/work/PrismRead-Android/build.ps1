param(
  [string]$Tools = (Join-Path $PSScriptRoot '../android-tools'),
  [string]$KeyStore = (Join-Path $PSScriptRoot '../android-signing/prismread-release.p12'),
  [string]$Output = (Join-Path $PSScriptRoot 'build/PrismRead-Studio.apk')
)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$Tools=(Resolve-Path $Tools).Path
$env:JAVA_HOME=Join-Path $Tools 'jdk'
$env:Path="$env:JAVA_HOME/bin;$env:Path"
$sdk=Join-Path $Tools 'sdk'
$bt=Join-Path $sdk 'build-tools/35.0.0'
$android=Join-Path $sdk 'platforms/android-35/android.jar'
$build=Join-Path $PSScriptRoot 'build'
New-Item -ItemType Directory -Force $build,"$build/classes","$build/dex","$build/assets" | Out-Null
if(!(Test-Path "$build/pdfbox")){[System.IO.Compression.ZipFile]::ExtractToDirectory("$Tools/libs/pdfbox.aar","$build/pdfbox")}
Copy-Item "$PSScriptRoot/app/src/main/assets/index.html" "$build/assets/index.html" -Force
Copy-Item "$PSScriptRoot/licenses" "$build/assets/PrismRead-Licenses" -Recurse -Force
Copy-Item "$build/pdfbox/assets/*" "$build/assets" -Recurse -Force
$jars=@("$build/pdfbox/classes.jar") + @((Get-ChildItem "$Tools/libs" -Filter '*.jar').FullName)
$classPath=($jars -join ';')+';'+$android
$sources=@((Get-ChildItem "$PSScriptRoot/app/src/main/java" -Recurse -Filter '*.java').FullName)
& "$env:JAVA_HOME/bin/javac.exe" -encoding UTF-8 -source 8 -target 8 -classpath $classPath -d "$build/classes" @sources
if($LASTEXITCODE -ne 0){throw 'Java compilation failed'}
& "$env:JAVA_HOME/bin/jar.exe" cf "$build/app.jar" -C "$build/classes" .
if($LASTEXITCODE -ne 0){throw 'JAR creation failed'}
& "$bt/d8.bat" --release --min-api 26 --lib $android --output "$build/dex" "$build/app.jar" @jars
if($LASTEXITCODE -ne 0){throw 'DEX compilation failed'}
& "$bt/aapt2.exe" compile --dir "$PSScriptRoot/app/src/main/res" -o "$build/resources.zip"
if($LASTEXITCODE -ne 0){throw 'Resource compilation failed'}
& "$bt/aapt2.exe" link -o "$build/base.apk" -I $android --manifest "$PSScriptRoot/app/src/main/AndroidManifest.xml" --min-sdk-version 26 --target-sdk-version 35 --version-code 142 --version-name '1.4.1' -A "$build/assets" -R "$build/resources.zip"
if($LASTEXITCODE -ne 0){throw 'APK linking failed'}
$zip=[System.IO.Compression.ZipFile]::Open("$build/base.apk",[System.IO.Compression.ZipArchiveMode]::Update)
try {
  foreach($dex in Get-ChildItem "$build/dex" -Filter '*.dex'){
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$dex.FullName,$dex.Name) | Out-Null
  }
}finally{$zip.Dispose()}
& "$bt/zipalign.exe" -f 4 "$build/base.apk" "$build/aligned.apk"
if($LASTEXITCODE -ne 0){throw 'APK alignment failed'}
if(!$env:PRISM_SIGN_PASSWORD){throw 'Set PRISM_SIGN_PASSWORD to the release keystore password'}
$outDir=Split-Path -Parent $Output
New-Item -ItemType Directory -Force $outDir | Out-Null
& "$bt/apksigner.bat" sign --v4-signing-enabled false --ks $KeyStore --ks-key-alias prismread --ks-pass env:PRISM_SIGN_PASSWORD --key-pass env:PRISM_SIGN_PASSWORD --out $Output "$build/aligned.apk"
if($LASTEXITCODE -ne 0){throw 'APK signing failed'}
& "$bt/apksigner.bat" verify --verbose $Output
if($LASTEXITCODE -ne 0){throw 'APK verification failed'}
Write-Output "Built $Output"
