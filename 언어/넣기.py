#!/usr/bin/env python3
"""번역 파일(언어/en.json 등)을 설치 앱과 앱스크립트가 읽는 꼴로 옮긴다. 쓰는 법: python3 -I 넣기.py"""
import json, os
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(H)
APP, GAS = os.path.join(ROOT, "도우미", "app"), os.path.join(ROOT, "앱스크립트")
safe = lambda s: s.replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
engine = open(os.path.join(APP, "i18n.js"), encoding="utf-8").read()
assert "</script" not in engine
# 한국어용 줄바꿈(word-break: keep-all)은 띄어쓰기가 없는 일본어·중국어에서 글을 잘리게 하므로 끈다
CJK = '<style>html[lang="ja"] *, html[lang="zh"] * { word-break: normal !important; }</style>\n'
open(os.path.join(GAS, "i18n.html"), "w", encoding="utf-8").write(CJK + "<script>\n" + engine + "</script>\n")
# 화면용 사전: 한국어 원문(열쇠)은 lang_keys.html 에 한 번만 싣고, 언어마다 같은 순서의 번역만 싣는다.
# 원문을 네 번 싣지 않으므로 사본이 받는 프로그램 묶음이 작아진다.
dicts = {}
for lang in ("en", "ja", "de", "zh"):
    p = os.path.join(H, lang + ".json")
    if not os.path.exists(p):
        print(lang, "없음"); continue
    d = {k: v for k, v in json.load(open(p, encoding="utf-8")).items() if isinstance(v, str) and v.strip()}
    dicts[lang] = d
    text = json.dumps(d, ensure_ascii=False, separators=(",", ":"))
    open(os.path.join(APP, "lang-%s.json" % lang), "w", encoding="utf-8").write(text)
    print(lang, len(d), "문구", len(text) // 1024, "KB")
keys = sorted(set().union(*[set(d) for d in dicts.values()]))
dump = lambda x: safe(json.dumps(x, ensure_ascii=False, separators=(",", ":")))
open(os.path.join(GAS, "lang_keys.html"), "w", encoding="utf-8").write("<script>window.GG_KEYS=" + dump(keys) + ";</script>\n")
for lang, d in dicts.items():
    open(os.path.join(GAS, "lang_%s.html" % lang), "w", encoding="utf-8").write(
        "<script>window.GG_DICT=(function(k,v){var d={},i;for(i=0;i<k.length;i++)if(v[i])d[k[i]]=v[i];return d})(window.GG_KEYS||[]," + dump([d.get(k, "") for k in keys]) + ");</script>\n")
