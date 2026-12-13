"""글결 스튜디오 v2 (윈도우·리눅스). 아이콘을 누르면 도우미를 켜고 대시보드를 기본 브라우저로 연다."""
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
import webbrowser

HERE = os.path.dirname(os.path.abspath(__file__))
PORT = int(os.environ.get("GEULGYEOL_PORT", "8765"))
BASE = "http://127.0.0.1:%d" % PORT


def look():
    """ours: 새 도우미, old: 예전 도우미, foreign: 다른 프로그램, none: 아무도 없음"""
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        r = opener.open(BASE + "/setup", timeout=2)
        code, server = r.status, r.headers.get("Server", "")
    except urllib.error.HTTPError as e:
        code, server = e.code, e.headers.get("Server", "")
    except OSError:
        return "none"
    if not server.startswith("Geulgyeol"):
        return "foreign"
    return "ours" if code == 200 else "old"


def L(s):
    """설정 화면에서 고른 언어의 문구. 한국어 원문이 열쇠이고, 없으면 한국어 그대로 쓴다."""
    try:
        import json
        if os.environ.get("GEULGYEOL_DATA"):
            data = os.environ["GEULGYEOL_DATA"]
        elif sys.platform == "win32":
            data = os.path.join(os.environ.get("APPDATA", os.path.expanduser("~")), "GeulgyeolHelper")
        else:
            data = os.path.join(os.environ.get("XDG_CONFIG_HOME") or os.path.expanduser("~/.config"), "GeulgyeolHelper")
        lang = json.load(open(os.path.join(data, "config.json"), encoding="utf-8")).get("lang")
        if lang not in ("en", "ja", "de", "zh"):
            return s
        return json.load(open(os.path.join(HERE, "helper", "lang-%s.json" % lang), encoding="utf-8")).get(s, s)
    except Exception:
        return s


def fail(text):
    text = L(text)
    if sys.platform == "win32":
        import ctypes
        ctypes.windll.user32.MessageBoxW(0, text, L("글결 스튜디오를 열지 못했습니다"), 0x30)
    else:      # 리눅스: 있는 알림 프로그램으로 보여 준다
        import shutil
        title = L("글결 스튜디오를 열지 못했습니다")
        for cmd in (["zenity", "--error", "--title", title, "--text", text], ["kdialog", "--title", title, "--error", text], ["notify-send", title, text], ["xmessage", title + "\n\n" + text]):
            if shutil.which(cmd[0]):
                try:
                    subprocess.run(cmd, timeout=120)
                    break
                except (OSError, subprocess.TimeoutExpired):
                    pass
        print(text, file=sys.stderr)
    sys.exit(1)


def main():
    s = look()
    if s == "none":
        flags = 0x00000008 | 0x00000200 | 0x08000000 if sys.platform == "win32" else 0   # 이 창을 닫아도 도우미는 남는다
        try:
            subprocess.Popen([sys.executable, "-B", os.path.join(HERE, "helper", "helper.py"), "--no-browser"], cwd=HERE, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=flags, close_fds=True, start_new_session=sys.platform != "win32")
        except OSError:
            fail("도우미를 켜지 못했습니다. 글결 스튜디오를 다시 설치해 주세요.")
        for _ in range(80):
            time.sleep(0.25)
            s = look()
            if s != "none":
                break
    if s == "old":
        fail("예전 글결 AI 도우미가 켜져 있습니다. 도우미 창에서 [도우미 끄기]를 누르거나 컴퓨터를 다시 켠 뒤 열어 주세요.")
    if s == "foreign":
        fail(L("다른 프로그램이 글결 스튜디오의 연결 자리(#)를 쓰고 있습니다. 컴퓨터를 다시 켠 뒤 열어 주세요.").replace("#", str(PORT)))
    if s != "ours":
        fail("도우미가 켜지지 않았습니다. 백신 프로그램이 막았는지 확인하고 다시 열어 주세요.")
    page = {"ai": "/", "setup": "/setup"}.get(sys.argv[1] if len(sys.argv) > 1 else "", "/open")
    webbrowser.open(BASE + page)


if __name__ == "__main__":
    main()
