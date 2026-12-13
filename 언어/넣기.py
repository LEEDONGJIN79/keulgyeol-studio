#!/usr/bin/env python3
"""번역 파일(언어/en.json 등)을 설치 앱과 앱스크립트가 읽는 꼴로 옮긴다. 쓰는 법: python3 -I 넣기.py"""
import json, os
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(H)
APP, GAS = os.path.join(ROOT, "도우미", "app"), os.path.join(ROOT, "앱스크립트")
safe = lambda s: s.replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
engine = open(os.path.join(APP, "i18n.js"), encoding="utf-8").read()
assert "</script" not in engine
open(os.path.join(GAS, "i18n.html"), "w", encoding="utf-8").write("<script>\n" + engine + "</script>\n")
for lang in ("en", "ja", "de", "zh"):
    p = os.path.join(H, lang + ".json")
    if not os.path.exists(p):
        print(lang, "없음"); continue
    d = {k: v for k, v in json.load(open(p, encoding="utf-8")).items() if isinstance(v, str) and v.strip()}
    text = json.dumps(d, ensure_ascii=False, separators=(",", ":"))
    open(os.path.join(APP, "lang-%s.json" % lang), "w", encoding="utf-8").write(text)
    open(os.path.join(GAS, "lang_%s.html" % lang), "w", encoding="utf-8").write("<script>window.GG_DICT=" + safe(text) + ";</script>\n")
    print(lang, len(d), "문구", len(text) // 1024, "KB")
