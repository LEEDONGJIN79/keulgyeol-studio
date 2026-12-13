#!/usr/bin/env python3
"""번역 파일을 검사한다. 쓰는 법: python3 -I 검사.py en  (빠진 문구, 남은 한글, 깨진 태그를 알린다)"""
import json, os, re, sys
H = os.path.dirname(os.path.abspath(__file__)); lang = sys.argv[1]
src = json.load(open(os.path.join(H, "원문.json"), encoding="utf-8"))
d = json.load(open(os.path.join(H, lang + ".json"), encoding="utf-8"))
tags = lambda s: sorted(re.findall(r"</?[a-zA-Z][^>]*>", s))
bad = 0
missing = [k for k in src if k not in d or not isinstance(d[k], str) or not d[k].strip()]
for k in missing[:15]: print("빠짐:", k[:70])
bad += len(missing)
for k in src:
    v = d.get(k)
    if not isinstance(v, str): continue
    if tags(k) != tags(v): bad += 1; print("태그 다름:", k[:60], "→", v[:60])
    if re.search("[가-힣]", v.replace("글결 스튜디오", "").replace("글결", "").replace("한국어", "")) : bad += 1; print("한글 남음:", k[:50], "→", v[:60])
print(lang, "문구", len(src), "빠짐", len(missing), "문제", bad)
sys.exit(1 if bad else 0)
