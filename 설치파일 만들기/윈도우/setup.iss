; 글결 스튜디오 v2 윈도우용 설치 파일(.exe). Inno Setup 6으로 만든다.
; 쓰는 법: ISCC /DAppVer=2.0.2 /DSrc=<app 폴더> /DOutTo=<결과 폴더> setup.iss
; 관리자 권한 없이 내 계정에만 설치하고, 압축 파일(.zip)로 설치한 것과 같은 자리에 같은 이름으로 놓는다.
#ifndef AppVer
  #define AppVer "2.0.0"
#endif
#ifndef Src
  #define Src "payload"
#endif
#ifndef OutTo
  #define OutTo "out"
#endif
#define Name "글결 스튜디오 v2"

[Setup]
AppId={{6B0A2F7E-4C1D-4E53-9B7A-2D6F1C8E5A41}
AppName={#Name}
AppVersion={#AppVer}
AppVerName={#Name} {#AppVer}
AppPublisher=세명고 이동진
AppPublisherURL=https://github.com/LEEDONGJIN79/keulgyeol-studio
DefaultDirName={localappdata}\KeulgyeolStudio
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableReadyPage=yes
PrivilegesRequired=lowest
OutputDir={#OutTo}
OutputBaseFilename=KeulgyeolStudio-v2-windows-setup
SetupIconFile={#Src}\icon.ico
UninstallDisplayIcon={app}\icon.ico
UninstallDisplayName={#Name}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=no
UsePreviousTasks=no
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible

[Languages]
#if FileExists(AddBackslash(CompilerPath) + "Languages\Korean.isl")
Name: "ko"; MessagesFile: "compiler:Languages\Korean.isl"
#endif
Name: "en"; MessagesFile: "compiler:Default.isl"

[Files]
Source: "{#Src}\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion

[Tasks]
Name: "reset"; Description: "이 컴퓨터에 저장된 대시보드 주소와 설정도 지우고 처음부터 시작하기 (구글 드라이브의 과제와 학생 글은 사라지지 않습니다)"; Flags: unchecked

[InstallDelete]
; 기존 프로그램은 아래 PrepareToInstall 에서 통째로 지운다. 저장된 주소와 설정은 선생님이 고른 때만 지운다
Type: files; Name: "{userappdata}\GeulgyeolHelper\config.json"; Tasks: reset

[Icons]
Name: "{autodesktop}\{#Name}"; Filename: "{app}\python\pythonw.exe"; Parameters: """{app}\launcher.pyw"""; WorkingDir: "{app}"; IconFilename: "{app}\icon.ico"; Comment: "{#Name}"
Name: "{autoprograms}\{#Name}"; Filename: "{app}\python\pythonw.exe"; Parameters: """{app}\launcher.pyw"""; WorkingDir: "{app}"; IconFilename: "{app}\icon.ico"; Comment: "{#Name}"
Name: "{autoprograms}\{#Name} 설정"; Filename: "{app}\python\pythonw.exe"; Parameters: """{app}\launcher.pyw"" setup"; WorkingDir: "{app}"; IconFilename: "{app}\icon.ico"; Comment: "{#Name} 구글 설정"

[Run]
; 예전 대시보드 주소가 남은 컴퓨터에서도 [대시보드 열기]와 [처음부터 다시 시작]을 고를 수 있게 설정 화면을 연다
Filename: "{app}\python\pythonw.exe"; Parameters: """{app}\launcher.pyw"" setup"; WorkingDir: "{app}"; Description: "{#Name} 열기"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
Type: filesandordirs; Name: "{app}"

[Code]
// 켜져 있는 도우미를 끈다. 켜져 있으면 파일을 바꾸거나 지울 수 없다.
procedure StopHelper(Dir: String);
var
  Code: Integer;
  Py: String;
begin
  Py := Dir + '\python\pythonw.exe';
  if FileExists(Py) then
  begin
    Exec(Py, '-c "import urllib.request as u;u.build_opener(u.ProxyHandler({})).open(u.Request(''http://127.0.0.1:8765/api/quit'',b''{}'',{''Content-Type'':''application/json'',''X-Geulgyeol'':''1'',''Origin'':''http://127.0.0.1:8765''}),timeout=2)"',
      '', SW_HIDE, ewWaitUntilTerminated, Code);
    Sleep(1500);
  end;
end;

// 기존 프로그램을 지운다. exe로 설치한 것은 그 제거 프로그램으로, 압축 파일로 설치한 것과 남은 파일은 폴더째 지운다.
function RemoveOld(Dir: String): Boolean;
var
  Un: String;
  Code, I: Integer;
begin
  if RegQueryStringValue(HKCU, 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{6B0A2F7E-4C1D-4E53-9B7A-2D6F1C8E5A41}_is1', 'UninstallString', Un) then
  begin
    Un := RemoveQuotes(Un);
    if FileExists(Un) then
      Exec(Un, '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART', '', SW_HIDE, ewWaitUntilTerminated, Code);
  end;
  for I := 1 to 20 do
  begin
    if not DirExists(Dir) then
      Break;
    DelTree(Dir, True, True, True);
    if DirExists(Dir) then
      Sleep(500);
  end;
  Result := not DirExists(Dir);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  if DirExists(ExpandConstant('{app}')) then
  begin
    StopHelper(ExpandConstant('{app}'));
    if not RemoveOld(ExpandConstant('{app}')) then
      Result := '기존 프로그램을 지우지 못했습니다. 글결 스튜디오 창을 닫고 [글결 스튜디오 끄기]를 누른 뒤 설치 파일을 다시 실행해 주세요.';
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usUninstall then
    StopHelper(ExpandConstant('{app}'));
end;
