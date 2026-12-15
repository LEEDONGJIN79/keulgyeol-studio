; 글결 스튜디오 v2 윈도우용 설치 파일(.exe). Inno Setup 6으로 만든다.
; 쓰는 법: ISCC /DVer=2.0.2 /DPayload=<app 폴더> /DOut=<결과 폴더> setup.iss
; 관리자 권한 없이 내 계정에만 설치하고, 압축 파일(.zip)로 설치한 것과 같은 자리에 같은 이름으로 놓는다.
#ifndef Ver
  #define Ver "2.0.0"
#endif
#ifndef Payload
  #define Payload "payload"
#endif
#ifndef Out
  #define Out "out"
#endif
#define Name "글결 스튜디오 v2"

[Setup]
AppId={{6B0A2F7E-4C1D-4E53-9B7A-2D6F1C8E5A41}
AppName={#Name}
AppVersion={#Ver}
AppVerName={#Name} {#Ver}
AppPublisher=세명고 이동진
AppPublisherURL=https://github.com/LEEDONGJIN79/keulgyeol-studio
DefaultDirName={localappdata}\KeulgyeolStudio
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableReadyPage=yes
PrivilegesRequired=lowest
OutputDir={#Out}
OutputBaseFilename=KeulgyeolStudio-v2-windows-setup
SetupIconFile={#Payload}\icon.ico
UninstallDisplayIcon={app}\icon.ico
UninstallDisplayName={#Name}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=no
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible

[Languages]
#if FileExists(AddBackslash(CompilerPath) + "Languages\Korean.isl")
Name: "ko"; MessagesFile: "compiler:Languages\Korean.isl"
#endif
Name: "en"; MessagesFile: "compiler:Default.isl"

[Files]
Source: "{#Payload}\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion

[InstallDelete]
; 예전 판의 파일이 남아 섞이지 않게 한다
Type: filesandordirs; Name: "{app}\helper"
Type: filesandordirs; Name: "{app}\python"

[Icons]
Name: "{autodesktop}\{#Name}"; Filename: "{app}\python\pythonw.exe"; Parameters: """{app}\launcher.pyw"""; WorkingDir: "{app}"; IconFilename: "{app}\icon.ico"; Comment: "{#Name}"
Name: "{autoprograms}\{#Name}"; Filename: "{app}\python\pythonw.exe"; Parameters: """{app}\launcher.pyw"""; WorkingDir: "{app}"; IconFilename: "{app}\icon.ico"; Comment: "{#Name}"
Name: "{autoprograms}\{#Name} 설정"; Filename: "{app}\python\pythonw.exe"; Parameters: """{app}\launcher.pyw"" setup"; WorkingDir: "{app}"; IconFilename: "{app}\icon.ico"; Comment: "{#Name} 구글 설정"

[Run]
Filename: "{app}\python\pythonw.exe"; Parameters: """{app}\launcher.pyw"""; WorkingDir: "{app}"; Description: "{#Name} 열기"; Flags: nowait postinstall skipifsilent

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

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  StopHelper(ExpandConstant('{app}'));
  Result := '';
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usUninstall then
    StopHelper(ExpandConstant('{app}'));
end;
