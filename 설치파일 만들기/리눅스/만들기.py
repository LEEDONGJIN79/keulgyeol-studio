#!/usr/bin/env python3
"""리눅스용 설치 묶음(.tar.gz)을 만든다. 쓰는 법: python3 -I 만들기.py <작업 폴더>

파이썬은 담지 않는다(리눅스에 들어 있는 python3를 쓴다). 실행 파일은 윈도우용 launcher.pyw 와 같은 것을 쓴다.
"""
import os
import shutil
import sys
import tarfile
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
TOP = "keulgyeol-studio-v2-linux"
NAME = "글결 스튜디오 v2 (리눅스).tar.gz"


def main():
    work = sys.argv[1]
    shutil.rmtree(work, ignore_errors=True)
    top = os.path.join(work, TOP)
    app = os.path.join(top, "app")
    os.makedirs(os.path.join(app, "helper"))
    src = os.path.join(ROOT, "도우미", "app")
    for f in sorted(os.listdir(src)):
        if f.endswith((".py", ".html", ".js", ".css", ".json")):
            shutil.copy(os.path.join(src, f), os.path.join(app, "helper", f))
    shutil.copy(os.path.join(os.path.dirname(HERE), "윈도우", "launcher.pyw"), os.path.join(app, "launcher.py"))
    shutil.copy(os.path.join(os.path.dirname(HERE), "icon.png"), os.path.join(app, "icon.png"))
    for f in ("install.sh", "uninstall.sh", "읽어주세요.txt"):
        shutil.copy(os.path.join(HERE, f), os.path.join(top, f))
    out = os.path.join(ROOT, "설치파일", NAME)
    os.makedirs(os.path.dirname(out), exist_ok=True)

    def clean(t):      # 만든 사람의 계정 이름과 시간을 담지 않고, 실행 권한을 맞춘다
        t.name = unicodedata.normalize('NFC', t.name)      # 맥에서 만든 한글 이름을 리눅스에서 바르게 보이게 한다
        t.uid = t.gid = 0
        t.uname = t.gname = ""
        t.mtime = 0
        t.mode = 0o755 if t.isdir() or t.name.endswith((".sh", "launcher.py")) else 0o644
        return t
    with tarfile.open(out, "w:gz", format=tarfile.PAX_FORMAT, compresslevel=9) as z:
        z.add(top, arcname=TOP, filter=clean)
    print(out, os.path.getsize(out))


if __name__ == "__main__":
    main()
