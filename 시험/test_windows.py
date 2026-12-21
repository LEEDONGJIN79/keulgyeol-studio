"""python 시험/test_windows.py : 윈도우에서 AI 프로그램을 찾고 설치 창을 여는 부분의 시험. 윈도우에서만 돈다."""
import os, subprocess, sys, tempfile
if sys.platform != "win32": sys.exit("윈도우에서만 돌리는 시험입니다.")
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "도우미", "app"))
import providers as P
# 설치 창에 CPU 종류가 넘어간다. 비밀 열쇠는 넘어가지 않는다
os.environ["OPENAI_API_KEY"] = "비밀열쇠"; e = P._env()
out = subprocess.run(["powershell", "-NoProfile", "-Command", "$env:PROCESSOR_ARCHITECTURE"], env=e, capture_output=True, text=True).stdout.strip()
assert out in ("AMD64", "ARM64", "x86"), "CPU 종류가 비었다: %r" % out
assert "OPENAI_API_KEY" not in e
with tempfile.TemporaryDirectory() as la:
    assert P._codex_in_app(la) == []
    def put(*a, at=None):
        p = os.path.join(la, *a); os.makedirs(os.path.dirname(p)); open(p, "w").close()
        if at: os.utime(p, (at, at))
        return p
    old, new = put("OpenAI", "Codex", "bin", "zzz", "codex.exe", at=1000), put("OpenAI", "Codex", "bin", "aaa", "codex.exe", at=2000); put("OpenAI", "Codex", "bin", "rg", "rg.exe")
    assert P._codex_in_app(la) == [os.path.dirname(new), os.path.dirname(old)], "최근 것이 먼저다"
    os.environ["LOCALAPPDATA"] = la; tail = P._paths()[-2:]
    assert tail == [os.path.dirname(new), os.path.dirname(old)], tail
    own = put("Programs", "OpenAI", "Codex", "bin", "codex.exe")
    assert P.find("codex").lower() == own.lower(), "따로 설치한 codex가 먼저다"
print("윈도우 시험 통과")
