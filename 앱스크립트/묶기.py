#!/usr/bin/env python3
"""앱스크립트 소스를 "틀 + 묶음"으로 만든다.

쓰는 법: python3 묶기.py [결과 폴더]        (기본: 이 폴더의 dist)
  결과 폴더/            구글에 올릴 파일: appsscript.json, Shell.js, ggb_*.html(사본에 처음부터 들어가는 묶음)
  결과 폴더/../gas.json  깃허브 Pages 의 docs/gas/<버전>.json 으로 올릴 묶음(사본이 [업데이트] 때 받는다)

소스(Code.js, Feedback.js, *.html)는 고치지 않는다. 묶을 때만 다음을 바꾼다.
  - 화면이 서버를 부르는 google.script.run → ggRun (틀의 gg() 하나를 거쳐 간다)
  - 화면 파일 읽기(HtmlService.create…FromFile) → 묶음에서 읽기
  - doGet, onOpen → 틀이 부르는 이름으로, 메뉴가 부르는 함수 → 틀의 ggMenu1… 로
"""
import base64, gzip, json, os, re, shutil, sys

H = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(H, 'dist')
MIN_SHELL = 1
TEST = os.environ.get('GG_TEST_VERSION', '')
SKIP_HTML = {'settings', 'webapp_url'}        # 지금은 쓰지 않는 화면
SHIM = ("<script>window.ggRun=window.ggRun||(function(){var H={withSuccessHandler:1,withFailureHandler:1,withUserObject:1,withLogger:1};"
        "function w(r){return new Proxy({},{get:function(t,k){if(typeof k!=='string')return undefined;"
        "if(H[k])return function(a){return w((r||google.script.run)[k](a))};"
        "return function(){var a=Array.prototype.slice.call(arguments);while(a.length&&a[a.length-1]===undefined)a.pop();"
        "return (r||google.script.run).gg(k,a)}}})}return w(null)})();</script>")


def read(name):
    with open(os.path.join(H, name), encoding='utf-8') as f:
        return f.read()


def pack(text):
    return base64.b64encode(gzip.compress(text.encode('utf-8'), 9, mtime=0)).decode('ascii')


def sub1(pattern, repl, text, what):
    text, n = re.subn(pattern, repl, text)
    assert n == 1, '%s: %d곳' % (what, n)
    return text


def server():
    s = read('Code.js') + '\n;\n' + read('Feedback.js')
    assert 'use strict' not in s
    version = re.search(r"^const APP_VERSION = '(\d+\.\d+\.\d+)';", s, re.M).group(1)
    s = sub1(r'^function doGet\(', 'function ggDoGet_(', s, 'doGet') if False else re.sub(r'(?m)^function doGet\(', 'function ggDoGet_(', s, count=1)
    assert 'function ggDoGet_(' in s
    # 메뉴: onOpen 안의 .addItem(…, '함수이름') 을 틀의 번호 붙은 함수로 바꾼다
    a = s.index('function onOpen('); b = s.index('\n}\n', a)
    body, menu = s[a:b], []

    def item(m):
        if m.group(2).startswith('gg'):
            return m.group(0)
        menu.append(m.group(2))
        return "%s'ggMenu%d')" % (m.group(1), len(menu))
    body = re.sub(r"(\.addItem\([^\n]*?,\s*)'(\w+)'\)", item, body)
    assert 1 <= len(menu) <= 20, menu
    s = s[:a] + body.replace('function onOpen(', 'function ggOnOpen_(', 1) + s[b:]
    s = s.replace('HtmlService.createTemplateFromFile(', 'ggTemplate_(').replace('HtmlService.createHtmlOutputFromFile(', 'ggOutput_(')
    s = s.replace('google.script.run', 'ggRun')
    assert 'FromFile(' not in s
    if TEST:                                   # 틀을 실제 구글에서 시험할 때만 쓰는 묶음. 출시용에는 들어가지 않는다
        version = TEST
        s = re.sub(r"(?m)^const APP_VERSION = '[^']*';", "const APP_VERSION = '%s';" % TEST, s) + '\n;\n' + read('틀시험.js').replace('/*SHIM*/', json.dumps(SHIM)[1:-1].replace("'", "\\'"))
    pub = sorted(set(n for n in re.findall(r'(?m)^function (\w+)\s*\(', s) if not n.endswith('_') and (TEST and n.startswith('ggTest') or not n.startswith('gg'))))
    for n in menu:
        assert n in pub, n
    return version, s, pub, menu


def pages():
    out = {}
    for f in sorted(os.listdir(H)):
        name, ext = os.path.splitext(f)
        if ext != '.html' or name in SKIP_HTML or name.startswith('ggb_'):
            continue
        assert re.match(r'^[A-Za-z0-9_]+$', name), name
        t = read(f)
        if 'google.script.run' in t:
            t = t.replace('google.script.run', 'ggRun')
            if '<head>' in t:
                t = t.replace('<head>', '<head>' + SHIM, 1)
        out[name] = t
    for name, t in out.items():       # 끼워 넣는 조각(feedback 등)은 자기를 품는 화면의 중계 스크립트를 쓴다
        if 'ggRun' in t and SHIM not in t:
            assert any(SHIM in u and ("include_('%s')" % name) in u for u in out.values()), name
    return out


def main():
    version, src, pub, menu = server()
    html = pages()
    meta = {'version': version, 'minShell': MIN_SHELL, 'pub': pub, 'menu': menu}
    bundle = dict(meta, server=pack(src), html={k: pack(v) for k, v in html.items()})
    if os.path.isdir(OUT):
        for f in os.listdir(OUT):
            if f.startswith('ggb_') or f in ('Shell.js', 'appsscript.json'):
                os.remove(os.path.join(OUT, f))
    os.makedirs(OUT, exist_ok=True)
    shutil.copy(os.path.join(H, 'appsscript.json'), OUT)
    shutil.copy(os.path.join(H, 'Shell.js'), OUT)

    def put(name, text):
        with open(os.path.join(OUT, 'ggb_' + name + '.html'), 'w', encoding='ascii') as f:
            f.write(text)
    put('meta', pack(json.dumps(meta, ensure_ascii=False)))
    put('server', bundle['server'])
    for k, v in bundle['html'].items():
        put('h_' + k, v)
    with open(os.path.join(os.path.dirname(OUT), 'gas.json'), 'w', encoding='utf-8') as f:
        json.dump(bundle, f, ensure_ascii=False, separators=(',', ':'))
    total = len(bundle['server']) + sum(len(v) for v in bundle['html'].values())
    assert total < 440000, '묶음이 너무 큽니다: %d' % total
    assert max(len(v) for v in bundle['html'].values()) < 95000 and len(bundle['server']) < 95000, '캐시에 들어가지 않는 조각이 있습니다'
    print('버전 %s, 공개 함수 %d개, 메뉴 %d개, 화면 %d개, 묶음 %dKB (한도 440KB)' % (version, len(pub), len(menu), len(html), total // 1024))


if __name__ == '__main__':
    main()
