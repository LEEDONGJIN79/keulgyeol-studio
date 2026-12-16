"""글결 스튜디오 v2를 이 사용자 계정에 설치한다. 관리자 권한을 쓰지 않는다.

하는 일: 프로그램 폴더를 복사하고, 바탕 화면과 시작 메뉴에 바로 가기를 만들고, 앱을 연다.
"""
import os
import shutil
import subprocess
import sys

NAME = "글결 스튜디오 v2"
SRC = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(os.environ.get("LOCALAPPDATA") or os.path.expanduser("~"), "KeulgyeolStudio")
NOWIN = 0x08000000 if sys.platform == "win32" else 0
WHY = []      # 바로 가기를 만들지 못한 까닭


def ps(script, *args):
    """파워셸에 한 줄 명령을 준다. 값은 명령 글에 섞지 않고 환경 변수($env:GG0, $env:GG1 ...)로 따로 넘긴다.

    -Command 뒤에 값을 덧붙이면 파워셸이 모두 한 줄 명령으로 이어 붙여 버려서 $args 로는 받을 수 없다.
    """
    env = dict(os.environ)
    for i, a in enumerate(args):
        env["GG%d" % i] = a
    try:
        r = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", "$ErrorActionPreference='Stop';" + script], capture_output=True, text=True, errors="replace", creationflags=NOWIN, timeout=60, env=env)
    except (OSError, subprocess.TimeoutExpired) as e:
        WHY.append(type(e).__name__)
        return ""
    if r.returncode != 0:
        WHY.append((r.stderr or r.stdout).strip()[:400])
    return r.stdout.strip() if r.returncode == 0 else ""


def folders():
    return [p for p in (ps("[Environment]::GetFolderPath('Desktop')"), ps("[Environment]::GetFolderPath('Programs')")) if p and os.path.isdir(p)]


def stop_old():
    """켜져 있는 도우미를 끈다. 켜져 있으면 파일을 바꿀 수 없다."""
    import urllib.request
    try:
        req = urllib.request.Request("http://127.0.0.1:8765/api/quit", b"{}", {"Content-Type": "application/json", "X-Geulgyeol": "1", "Origin": "http://127.0.0.1:8765"})
        urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=2)
        import time
        time.sleep(1.5)
    except OSError:
        pass


def install():
    if os.path.normcase(SRC) == os.path.normcase(DEST):
        raise RuntimeError("이미 설치된 폴더에서 실행했습니다. 내려받은 묶음의 [설치하기]를 실행해 주세요.")
    stop_old()
    if os.path.isdir(DEST):
        shutil.rmtree(DEST)
    shutil.copytree(SRC, DEST, ignore=shutil.ignore_patterns("__pycache__"))
    for root, _, files in os.walk(DEST):      # 인터넷에서 받았다는 표시를 지워 열 때마다 묻지 않게 한다
        for f in files:
            try:
                os.remove(os.path.join(root, f) + ":Zone.Identifier")
            except OSError:
                pass
    made = 0
    # 바로 가기를 만드는 도구는 한글 윈도우가 아니면 한글 이름으로 저장하지 못한다. 영문 이름으로 만든 뒤 이름을 바꾼다
    make = ("$t=Join-Path (Split-Path -LiteralPath $env:GG0) ('ks-'+[guid]::NewGuid().ToString('N')+'.lnk');"
            "$s=(New-Object -ComObject WScript.Shell).CreateShortcut($t);$s.TargetPath=$env:GG1;$s.Arguments=$env:GG2;"
            "$s.WorkingDirectory=$env:GG3;$s.IconLocation=$env:GG4;$s.Save();"
            "Move-Item -LiteralPath $t -Destination $env:GG0 -Force;'ok'")
    for d in folders():
        if ps(make, os.path.join(d, NAME + ".lnk"), os.path.join(DEST, "python", "pythonw.exe"), '"%s"' % os.path.join(DEST, "launcher.pyw"), DEST, os.path.join(DEST, "icon.ico"), NAME) == "ok":
            made += 1
    for d in folders()[1:]:      # 시작 메뉴에만: 구글 설정을 다시 하는 바로 가기
        ps(make, os.path.join(d, NAME + " 설정.lnk"), os.path.join(DEST, "python", "pythonw.exe"), '"%s" setup' % os.path.join(DEST, "launcher.pyw"), DEST, os.path.join(DEST, "icon.ico"), NAME + " 구글 설정")
    return made


def uninstall():
    stop_old()
    for d in folders():
        for f in (NAME + ".lnk", NAME + " 설정.lnk"):
            try:
                os.remove(os.path.join(d, f))
            except OSError:
                pass
    # 지금 실행 중인 파이썬이 이 폴더 안에 있으므로, 끝난 뒤에 폴더를 지우게 맡긴다
    subprocess.Popen('ping -n 3 127.0.0.1 >nul & rmdir /s /q "%s"' % DEST, shell=True, creationflags=NOWIN, cwd=os.environ.get("TEMP") or "C:\\")


def main():
    if "--uninstall" in sys.argv:
        uninstall()
        print("\n  글결 스튜디오 v2를 지웠습니다. 구글 드라이브의 자료와 설정 기록은 그대로 있습니다.\n")
        return
    print("\n  글결 스튜디오 v2를 설치하고 있습니다. 잠시 기다려 주세요.\n")
    try:
        made = install()
    except Exception as e:  # noqa: BLE001
        print("  설치하지 못했습니다: %s\n  글결 스튜디오 창이나 백신 프로그램을 확인한 뒤 다시 실행해 주세요.\n" % e)
        sys.exit(1)
    print("  설치를 마쳤습니다." + (" 바탕 화면의 [%s] 아이콘으로 엽니다." % NAME if made else "\n  바로 가기를 만들지 못했습니다. 다음 파일을 직접 열어 주세요:\n  %s" % os.path.join(DEST, "launcher.pyw")))
    for w in WHY[:3]:
        print("  (바로 가기 오류: %s)" % w)
    print("\n  중요: AI 피드백과 채점은 참고용입니다. 반드시 교사가 학생의 글을 직접 읽고 확인한 뒤 사용하세요.\n")
    subprocess.Popen([os.path.join(DEST, "python", "pythonw.exe"), os.path.join(DEST, "launcher.pyw"), "setup"], cwd=DEST, creationflags=0x00000008 | 0x00000200 if sys.platform == "win32" else 0, close_fds=True)


if __name__ == "__main__":
    main()
