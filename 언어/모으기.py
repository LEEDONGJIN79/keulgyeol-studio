#!/usr/bin/env python3
"""화면에 나오는 한국어 문구를 모아 언어/원문.json 에 적는다. 쓰는 법: python3 -I 모으기.py <작업 폴더>

두 가지를 모은다: (1) HTML에 적힌 글 — 실제 브라우저에서 번역 장치가 보는 그대로, (2) 스크립트 안의 따옴표 글.
AI에게 보내는 지시문(prompting.py, privacy.py)은 화면 글이 아니므로 모으지 않는다.
"""
import json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
GAS, APP = os.path.join(ROOT, "앱스크립트"), os.path.join(ROOT, "도우미", "app")
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
KO = re.compile("[가-힣]")
work = sys.argv[1]; os.makedirs(work, exist_ok=True)
found = {}


def add(s, where):
    k = re.sub(r"\s+", " ", s).strip()
    if len(k) >= 2 and KO.search(k) and len(k) <= 1200:
        found.setdefault(k, where)


def from_page(path, name):
    h = open(path, encoding="utf-8").read()
    h = re.sub(r"<script\b.*?</script>", "", h, flags=re.S); h = re.sub(r"<\?.*?\?>", "", h, flags=re.S)
    engine = open(os.path.join(APP, "i18n.js"), encoding="utf-8").read()
    tail = "<script>window.GG_COLLECT=true;</script><script>%s</script><script>var p=document.createElement('pre');p.id='ggmiss';p.setAttribute('data-raw','');p.textContent=JSON.stringify(Object.keys(GG_MISS));document.body.appendChild(p);</script>" % engine
    h = h.replace("</body>", tail + "</body>") if "</body>" in h else h + tail
    tmp = os.path.join(work, name + ".html"); open(tmp, "w", encoding="utf-8").write(h)
    out = subprocess.run([CHROME, "--headless=new", "--user-data-dir=" + os.path.join(work, "prof"), "--virtual-time-budget=3000", "--dump-dom", "file://" + tmp], capture_output=True, text=True).stdout
    m = re.search(r'<pre id="ggmiss"[^>]*>(.*?)</pre>', out, re.S)
    import html
    for k in json.loads(html.unescape(m.group(1))) if m else []:
        add(k, name)
    if not m: print("못 읽음:", name)


LIT = re.compile(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"|`((?:[^`\\]|\\.)*)`", re.S)


def from_code(text, name, py=False):
    if py:
        text = re.sub(r'"""[\s\S]*?"""', "", text); text = re.sub(r"(?m)^\s*#.*$", "", text)
    else:
        text = re.sub(r"/\*[\s\S]*?\*/", "", text); text = re.sub(r"(?m)^\s*//.*$", "", text); text = re.sub(r"(?m)\s//\s[^'\"`\n]*$", "", text)
    for m in LIT.finditer(text):
        s = m.group(1) or m.group(2) or m.group(3) or ""
        if not KO.search(s): continue
        s = s.replace("\\'", "'").replace('\\"', '"').replace("\\\\", "\\")
        s = re.sub(r"\\u([0-9a-fA-F]{4})", lambda x: chr(int(x.group(1), 16)), s)
        for piece in re.split(r"\\n|\$\{[^}]*\}|%[sd]|%\([a-z_]+\)[sd]|\{[a-z_0-9]*\}|<[^>]+>", s):
            add(piece, name)


for f in sorted(os.listdir(GAS)):
    p = os.path.join(GAS, f)
    if f.startswith(("lang_", "i18n")): continue
    if f.endswith(".html"):
        from_page(p, f)
        for sc in re.findall(r"<script\b[^>]*>(.*?)</script>", open(p, encoding="utf-8").read(), re.S): from_code(sc, f)
    elif f.endswith(".js"): from_code(open(p, encoding="utf-8").read(), f)
for f in ("setup.html", "page.html"): from_page(os.path.join(APP, f), f)
for f in ("setup.js", "page.js"): from_code(open(os.path.join(APP, f), encoding="utf-8").read(), f)
for f in ("helper.py", "providers.py", "extract.py", "hwp.py"): from_code(open(os.path.join(APP, f), encoding="utf-8").read(), f, True)
keys = sorted(found)
json.dump(keys, open(os.path.join(HERE, "원문.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
by = {}
for k in keys: by[found[k]] = by.get(found[k], 0) + 1
print(len(keys), "개,", sum(len(k) for k in keys), "자", by)
