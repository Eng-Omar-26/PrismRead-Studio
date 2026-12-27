param([Parameter(Mandatory=$true)][string]$Tools)
$ErrorActionPreference='Stop'
$dir=Join-Path $Tools 'libs'
New-Item -ItemType Directory -Force $dir | Out-Null
$base='https://repo.maven.apache.org/maven2'
$items=@(
  @('pdfbox.aar',"$base/com/tom-roush/pdfbox-android/2.0.27.0/pdfbox-android-2.0.27.0.aar",'30277f879cfd571db2a137582c95516a0d4ea6778e945519bc58ca93d57d88c7'),
  @('bcpkix-jdk15to18-1.83.jar',"$base/org/bouncycastle/bcpkix-jdk15to18/1.83/bcpkix-jdk15to18-1.83.jar",'2d0b476e7c2fd8e75a622f287bf2e386b793720e4172eecc4274cf0b84e95197'),
  @('bcprov-jdk15to18-1.83.jar',"$base/org/bouncycastle/bcprov-jdk15to18/1.83/bcprov-jdk15to18-1.83.jar",'048f19e51557d7c08ae9de683cf5ce2b32fda49304afa968ec3737850e228c54'),
  @('bcutil-jdk15to18-1.83.jar',"$base/org/bouncycastle/bcutil-jdk15to18/1.83/bcutil-jdk15to18-1.83.jar",'e3463d037577f1639a618c5140e021965fb5b1be5a57091571a519647b5c2d92')
)
foreach($item in $items){
  $dest=Join-Path $dir $item[0]
  if(!(Test-Path $dest)){Invoke-WebRequest -Uri $item[1] -OutFile $dest}
  if((Get-FileHash $dest -Algorithm SHA256).Hash.ToLowerInvariant() -ne $item[2]){throw "Checksum mismatch: $($item[0])"}
}
Write-Output 'Dependencies verified'
