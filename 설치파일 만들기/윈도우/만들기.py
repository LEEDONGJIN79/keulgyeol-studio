#!/usr/bin/env python3
"""윈도우용 설치 묶음(.zip)을 만든다. 쓰는 법: python3 -I 만들기.py <python-3.12.x-embed-amd64.zip> <작업 폴더>

파이썬 묶음은 python.org에서 받아 확인값을 맞춰 본 것을 쓴다. 윈도우 프로그램은 여기서 실행하지 않고 담기만 한다.
"""
import os
import shutil
import struct
import subprocess
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
TOP = "글결 스튜디오 v2 (윈도우)"


def ico(png, work):
    """크기별 PNG를 그대로 담은 아이콘 파일을 만든다."""
    parts = []
    for s in (16, 24, 32, 48, 64, 256):
        p = os.path.join(work, "i%d.png" % s)
        subprocess.run(["sips", "-z", str(s), str(s), png, "--out", p], check=True, capture_output=True)
        with open(p, "rb") as f:
            parts.append((s, f.read()))
    head, body, at = struct.pack("<HHH", 0, 1, len(parts)), b"", 6 + 16 * len(parts)
    for s, d in parts:
        head += struct.pack("<BBBBHHII", s % 256, s % 256, 0, 0, 1, 32, len(d), at)
        body += d
        at += len(d)
    return head + body


def main():
    pyzip, work = sys.argv[1], sys.argv[2]
    shutil.rmtree(work, ignore_errors=True)
    app = os.path.join(work, TOP, "app")
    os.makedirs(os.path.join(app, "helper"))
    with zipfile.ZipFile(pyzip) as z:
        for n in z.namelist():      # 폴더 밖으로 나가는 이름은 받지 않는다
            if n.startswith(("/", "\\")) or ".." in n.replace("\\", "/").split("/"):
                raise SystemExit("수상한 파일 이름: " + n)
        z.extractall(os.path.join(app, "python"))
    src = os.path.join(ROOT, "도우미", "app")
    for f in sorted(os.listdir(src)):
        if f.endswith((".py", ".html", ".js", ".css", ".json")):
            shutil.copy(os.path.join(src, f), os.path.join(app, "helper", f))
    for f in ("launcher.pyw", "install.py"):
        shutil.copy(os.path.join(HERE, f), os.path.join(app, f))
    with open(os.path.join(app, "icon.ico"), "wb") as f:
        f.write(ico(os.path.join(os.path.dirname(HERE), "icon.png"), work))
    top = os.path.join(work, TOP)
    shutil.copy(os.path.join(HERE, "install.cmd"), os.path.join(top, "설치하기.cmd"))
    shutil.copy(os.path.join(HERE, "uninstall.cmd"), os.path.join(top, "지우기.cmd"))
    with open(os.path.join(HERE, "읽어주세요.txt"), encoding="utf-8") as f:      # 메모장이 한글을 바로 읽게 한다
        text = f.read()
    with open(os.path.join(top, "읽어주세요.txt"), "w", encoding="utf-8-sig", newline="\r\n") as f:
        f.write(text)
    out = os.path.join(ROOT, "설치파일", TOP + ".zip")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for d, _, files in os.walk(top):
            for f in sorted(files):
                p = os.path.join(d, f)
                z.write(p, os.path.relpath(p, work).replace(os.sep, "/"))
    print(out, os.path.getsize(out))


if __name__ == "__main__":
    main()
