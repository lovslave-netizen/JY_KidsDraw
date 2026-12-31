# 갤럭시용 APK 를 만들어 W: 에 보관한다. 한글 경로에서는 안드로이드 빌드가 실패하므로 E:\dev\build 에 복사해서 빌드한다.
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot
$work = 'E:\dev\build\JY_KidsDraw'
$signing = 'W:\JYDashBoard\signing\JY_KidsDraw.properties'
$shelf = 'W:\JYDashBoard\apk\JY_KidsDraw'

$jdk = @('E:\dev\jdk\jdk-17.0.21+9') + @(Get-ChildItem 'E:\dev\jdk' -Directory -Filter 'jdk-17*' -ErrorAction SilentlyContinue | Select-Object -ExpandProperty FullName) |
    Where-Object { $_ -and (Test-Path "$_\bin\javac.exe") } | Select-Object -First 1
if (-not $jdk) { throw 'JDK 17 을 찾을 수 없습니다.' }
$sdk = @('E:\dev\Android\Sdk', "$env:LOCALAPPDATA\Android\Sdk") |
    Where-Object { $_ -and (Test-Path "$_\platforms") } | Select-Object -First 1
if (-not $sdk) { throw 'Android SDK 를 찾을 수 없습니다.' }

$env:JAVA_HOME = $jdk
$env:ANDROID_HOME = $sdk
$gradle = (Get-ChildItem "$env:USERPROFILE\.gradle\wrapper\dists\gradle-9.6.0-bin\*\gradle-9.6.0\bin\gradle.bat")[0].FullName
function Assert-Ok($what) { if ($LASTEXITCODE -ne 0) { throw "$what 실패" } }

$version = (Get-Content "$repo\package.json" -Raw | ConvertFrom-Json).version
Push-Location $repo
try { npm.cmd run build; Assert-Ok '웹 빌드' } finally { Pop-Location }

New-Item -ItemType Directory -Force -Path $work | Out-Null
robocopy "$repo\android" $work /MIR /XD build .gradle /NFL /NDL /NJH /NJS | Out-Null
robocopy "$repo\dist" "$work\app\src\main\assets\www" /MIR /NFL /NDL /NJH /NJS | Out-Null
Copy-Item "$repo\public\icon-512.png" "$work\app\src\main\res\drawable\chick.png" -Force

& $gradle -p $work --no-daemon -q ":app:assembleRelease" "-PappVersion=$version" "-PsigningFile=$signing"
Assert-Ok 'APK 빌드'

New-Item -ItemType Directory -Force $shelf | Out-Null
$name = "JY_KidsDraw-$version.apk"
Copy-Item "$work\app\build\outputs\apk\release\app-release.apk" "$shelf\$name" -Force
Get-ChildItem "$shelf\JY_KidsDraw-*.apk" | Where-Object Name -ne $name | Remove-Item -Confirm:$false
$p = $version.Split('.') | ForEach-Object { [int]$_ }
$info = [ordered]@{ versionCode = $p[0] * 10000 + $p[1] * 100 + $p[2]; versionName = $version; file = $name
    sha256 = (Get-FileHash "$shelf\$name" -Algorithm SHA256).Hash.ToLower() }
[IO.File]::WriteAllText("$shelf\version.json", ($info | ConvertTo-Json))
"완성: $shelf\$name"
