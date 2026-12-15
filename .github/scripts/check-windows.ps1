# 설치된 글결 스튜디오가 제대로 놓였고 켜지는지 본다.
param([switch]$Launch)
$ErrorActionPreference = 'Stop'
$d = "$env:LOCALAPPDATA\KeulgyeolStudio"
foreach ($f in 'launcher.pyw','icon.ico','python\pythonw.exe','helper\helper.py') { if (-not (Test-Path "$d\$f")) { throw "없음: $f" } }
$lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) '글결 스튜디오 v2.lnk'
Write-Host "바탕 화면: $([Environment]::GetFolderPath('Desktop'))"
Get-ChildItem ([Environment]::GetFolderPath('Desktop')) -Force | ForEach-Object { Write-Host "  바탕 화면에 있는 것: $($_.Name)" }
Get-ChildItem ([Environment]::GetFolderPath('Programs')) -Filter *.lnk | ForEach-Object { Write-Host "  시작 메뉴에 있는 것: $($_.Name)" }
if (-not (Test-Path -LiteralPath $lnk)) { throw "바탕 화면 아이콘이 없습니다" }
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
$item = (New-Object -ComObject Shell.Application).Namespace((Split-Path $lnk)).ParseName((Split-Path $lnk -Leaf))
$link = if ($item -and $item.IsLink) { $item.GetLink } else { $null }
Write-Host "아이콘이 여는 것(1): [$($s.TargetPath)] [$($s.Arguments)]"
Write-Host "아이콘이 여는 것(2): [$($link.Path)] [$($link.Arguments)]"
Write-Host "아이콘 파일 크기: $((Get-Item $lnk).Length)"
# 선생님이 아이콘을 두 번 누르는 것과 똑같이 연다
if ($Launch) { Start-Process -FilePath $lnk }
$ok = $false
foreach ($i in 1..60) {
  try { $r = Invoke-WebRequest http://127.0.0.1:8765/setup -UseBasicParsing -TimeoutSec 3; if ($r.StatusCode -eq 200 -and "$($r.Headers.Server)" -like 'Geulgyeol*') { $ok = $true; break } } catch { }
  Start-Sleep -Milliseconds 500
}
if (-not $ok) { throw "도우미가 켜지지 않았습니다" }
$info = Invoke-RestMethod http://127.0.0.1:8765/api/info -Method Post -Body '{}' -ContentType 'application/json' -Headers @{ 'X-Geulgyeol' = '1'; 'Origin' = 'http://127.0.0.1:8765' }
Write-Host "켜짐. 버전 $($info.version), 윈도우로 인식: $($info.win)"
if (-not $info.win) { throw "윈도우로 인식하지 못했습니다" }
# /open 은 설정 전이면 처음 설정 화면으로 보낸다
$o = Invoke-WebRequest http://127.0.0.1:8765/open -UseBasicParsing -MaximumRedirection 0 -SkipHttpErrorCheck
Write-Host "아이콘을 누르면 가는 곳: $($o.Headers.Location)"
