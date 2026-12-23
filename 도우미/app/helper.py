#!/usr/bin/env python3
"""글결 AI 도우미. 선생님 컴퓨터 안에서만 열리는 작은 서버다.

글결 대시보드(앱스크립트)는 이 컴퓨터의 AI 프로그램을 직접 부를 수 없다. 그래서 도우미 창이 대시보드와 글을 주고받고,
이름을 가린 뒤 선생님이 고른 AI 프로그램에 넘긴다. 원래 이름과 가린 말의 짝은 이 컴퓨터의 메모리에만 있다.
"""
import base64
import hashlib
import html
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
import threading
import time
import urllib.parse
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import extract  # noqa: E402
import prompting  # noqa: E402
import providers  # noqa: E402
from privacy import Masker, PrivacyError, assert_clean, unmask, warnings  # noqa: E402

VERSION = "2.3.6"
# 새 버전 번호가 적힌 작은 파일. 읽기만 하고 아무것도 보내지 않는다
VERSION_URL = "https://leedongjin79.github.io/keulgyeol-studio/version.json"
DOWNLOAD = "https://github.com/LEEDONGJIN79/keulgyeol-studio/releases/latest/download/KeulgyeolStudio-v2-"
# 선생님들이 자기 드라이브로 가져갈 원본. 고칠 때는 이 파일 안의 코드를 새로 넣어 주소가 바뀌지 않게 한다
TEMPLATE = "https://docs.google.com/spreadsheets/d/1wtuQNSLonRH3ZUTkycDnawCfVMfnOw2JBCAkeoGDlUw/copy"
PORT = int(os.environ.get("GEULGYEOL_PORT", "8765"))
if os.environ.get("GEULGYEOL_DATA"):
    DATA = os.environ["GEULGYEOL_DATA"]
elif sys.platform == "win32":
    DATA = os.path.join(os.environ.get("APPDATA", os.path.expanduser("~")), "GeulgyeolHelper")
elif sys.platform == "darwin":
    DATA = os.path.expanduser("~/Library/Application Support/GeulgyeolHelper")
else:      # 리눅스
    DATA = os.path.join(os.environ.get("XDG_CONFIG_HOME") or os.path.expanduser("~/.config"), "GeulgyeolHelper")
CONF = os.path.join(DATA, "config.json")
lock, ai_lock = threading.Lock(), threading.BoundedSemaphore(3)  # AI는 한 번에 세 명까지
previews = {}


class Bad(Exception):
    pass


def conf():
    try:
        with open(CONF, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def save_conf(**kw):
    with lock:
        c = dict(conf(), **kw)
        os.makedirs(DATA, exist_ok=True)
        with open(CONF + ".tmp", "w", encoding="utf-8") as f:
            json.dump(c, f, ensure_ascii=False)
        os.replace(CONF + ".tmp", CONF)
    return c


def txt(v, top):
    return (v if isinstance(v, str) else "").replace("\x00", "").strip()[:top]


def words(v):
    v = v if isinstance(v, list) else re.split(r"[,\n]", v if isinstance(v, str) else "")
    return [w for w in (txt(x, 300) for x in v[:500]) if w]


def provider(v):
    if v not in providers.ALL:
        raise Bad("AI를 골라 주세요.")
    return v


def whole(v, low, top, default):
    try:
        return max(low, min(top, int(v)))
    except (TypeError, ValueError):
        return default


def state(b):
    c, only = conf(), b.get("only")
    ids = [only] if only in providers.ALL else list(providers.ALL)
    jobs, out = [], {}
    for i in ids:      # 세 곳을 한꺼번에 확인한다
        t = threading.Thread(target=lambda i=i: out.__setitem__(i, providers.status(i, b.get("fresh") is True)))
        t.start()
        jobs.append(t)
    for t in jobs:
        t.join()
    for i in ids:
        out[i]["agreed"] = i in c.get("agreed", [])
    cur = c.get("provider") if c.get("provider") in providers.ALL else "claude"
    return {"version": VERSION, "provider": cur, "models": c.get("models", {}), "dashboard": c.get("dashboard", ""), "ai": [out[i] for i in ids],
            "modes": {k: v[0] for k, v in prompting.MODES.items()}}


def choose(b):
    p, c = provider(b.get("provider")), conf()
    ch = {"provider": p}
    if b.get("model"):
        m = txt(b["model"], 60)
        if not re.fullmatch(r"[a-z0-9][a-z0-9.\-]{1,60}", m):
            raise Bad("모델 이름이 올바르지 않습니다.")
        ch["models"] = dict(c.get("models", {}), **{p: m})
    if isinstance(b.get("agreed"), bool):
        ch["agreed"] = sorted((set(c.get("agreed", [])) | {p}) if b["agreed"] else (set(c.get("agreed", [])) - {p}))
    save_conf(**ch)
    return {"ok": True}


def points(v, other=5):
    """배점. 0.5점 단위까지 받는다."""
    try:
        v = round(float(v) * 2) / 2
    except (TypeError, ValueError, OverflowError):
        return other
    return other if not 0 < v <= 1000 else int(v) if v == int(v) else v


def clean_task(a):
    modes = [m for m in prompting.MODES if m in (a.get("modes") or [])]
    crit = []
    for c in (a.get("criteria") or [])[:30]:
        if isinstance(c, dict) and txt(c.get("name"), 200):
            crit.append({"name": txt(c["name"], 200), "max": points(c.get("max")), "q": whole(c.get("q"), 0, 30, 0), "desc": txt(c.get("desc"), 3000), "kind": "check" if c.get("kind") == "check" else "points"})
    if not modes:
        raise Bad("피드백 모드를 하나 이상 골라 주세요.")
    if "score" in modes and not crit:
        raise Bad("채점하려면 채점 요소와 배점을 넣어 주세요.")
    if "rubric" in modes and not txt(a.get("rubric"), 20000):
        raise Bad("채점 기준별 피드백을 하려면 채점 기준표를 넣어 주세요.")
    anchors = [{"text": txt(x.get("text"), 6000), "score": txt(x.get("score"), 1500)} for x in (a.get("anchors") or [])[:3] if isinstance(x, dict) and txt(x.get("text"), 6000) and txt(x.get("score"), 1500)]
    qs = [{"title": txt(q.get("title"), 2000), "guide": txt(q.get("guide"), 2000)} for q in (a.get("questions") or [])[:30] if isinstance(q, dict)]
    return {"title": txt(a.get("title"), 300), "grade": txt(a.get("grade"), 40), "rubric": txt(a.get("rubric"), 20000), "answerKey": txt(a.get("answerKey"), 20000),
            "extra": txt(a.get("extra"), 3000), "modes": modes, "strength": whole(a.get("strength"), 1, 3, 2), "tone": a.get("tone") if a.get("tone") in prompting.TONES else "warm",
            "criteria": crit, "questions": qs or [{"title": "", "guide": ""}], "lang": lang(), "anchors": anchors, "double": a.get("double") is True}


def mask_task(a, m):
    c = dict(a)
    for k in ("title", "grade", "rubric", "answerKey", "extra"):
        c[k] = m.mask(a[k])
    c["questions"] = [{k: m.mask(v) for k, v in q.items()} for q in a["questions"]]
    c["criteria"] = [dict(x, name=m.mask(x["name"]), desc=m.mask(x["desc"])) for x in a["criteria"]]
    c["anchors"] = [{"text": m.mask(x["text"]), "score": m.mask(x["score"])} for x in a["anchors"]]
    return c


def preview(b):
    """가린 글을 만든다. 아무것도 밖으로 보내지 않는다."""
    a, names, ids, hide = clean_task(b.get("task") or {}), words(b.get("names")), words(b.get("ids")), words(b.get("hide"))
    out = []
    for s in (b.get("students") or [])[:60]:
        key = txt(s.get("key"), 120)
        ans = [x.replace("\x00", "")[:20000] if isinstance(x, str) else "" for x in (s.get("answers") or [])][:30]
        ans += [""] * (len(a["questions"]) - len(ans))
        if any(isinstance(x, str) and len(x) > 20000 for x in (s.get("answers") or [])):
            out.append({"key": key, "error": "한 문항이 2만 자를 넘어 보낼 수 없습니다."})
            continue
        if not any(x.strip() for x in ans):
            out.append({"key": key, "error": "쓴 글이 없습니다."})
            continue
        allow = words(s.get("allow"))
        m = Masker(names, ids, hide, allow)
        masked = [m.mask(x) for x in ans]
        task = mask_task(a, m)
        jobs = prompting.jobs(task, masked)
        prompt = "\n\n".join(j["prompt"] for j in jobs)
        row = {"key": key, "answers": masked, "hidden": [{"mark": k, "word": v} for k, v in m.mapping.items()], "warnings": warnings("\n".join(masked), names)}
        try:
            assert_clean(prompt, names, ids, allow)
            digest = hashlib.sha256(prompt.encode()).hexdigest()
            row["ticket"] = digest[:32] + secrets.token_hex(4)
            with lock:
                previews[row["ticket"]] = {"task": a, "masked": masked, "prompt": prompt, "jobs": jobs, "map": dict(m.mapping), "names": names, "ids": ids, "allow": allow}
                while len(previews) > 400:
                    previews.pop(next(iter(previews)))
        except PrivacyError as e:
            row["error"] = str(e)
        out.append(row)
    return {"students": out}


def restore(v, mapping):
    if isinstance(v, str):
        # AI가 지어낸 표시는 되돌릴 말이 없으므로 그대로 내보이지 않는다
        return re.sub(r"\[(?:이름|사람|학번|학교|가림|이메일|주소|주민번호|전화|계정|반|생일|집주소)\d+\]", "○○", unmask(v, mapping))
    if isinstance(v, list):
        return [restore(x, mapping) for x in v]
    if isinstance(v, dict):
        return {k: restore(x, mapping) for k, x in v.items()}
    return v


def generate(b):
    """선생님이 확인한 바로 그 글만 보낸다. 표(ticket)는 한 번 쓰면 사라진다."""
    p, c = provider(b.get("provider")), conf()
    if p not in c.get("agreed", []):
        raise providers.AIError("도우미 창에서 학습 활용 설정을 확인해 주세요.", "agree")
    with lock:
        t = previews.get(b.get("ticket"))
    if not t:
        raise Bad("보낼 글을 다시 확인해 주세요.")
    assert_clean(t["prompt"], t["names"], t["ids"], t["allow"])
    parts = {}
    for j in t["jobs"]:                      # 피드백과 채점을 따로 묻는다
        with ai_lock:
            parts[j["kind"]] = providers.ask(p, txt(b.get("model"), 60), j["system"], j["prompt"], j["schema"])
    fb = prompting.finish(prompting.merge(parts), t["task"], t["masked"])
    with lock:
        previews.pop(b.get("ticket"), None)
    return {"feedback": restore(fb, t["map"]), "modes": t["task"]["modes"], "strength": t["task"]["strength"]}


def read_file(b):
    try:
        data = base64.b64decode(b.get("data") or "", validate=True)
    except ValueError:
        raise Bad("파일을 읽지 못했습니다.")
    return {"text": extract.text(txt(b.get("name"), 200), data)[:20000]}


def organize(b):
    """기준표의 글에서 개인정보를 가린 뒤 AI에 보내 채점 요소로 정리한다."""
    p, c = provider(b.get("provider")), conf()
    if p not in c.get("agreed", []):
        raise providers.AIError("도우미 창에서 학습 활용 설정을 확인해 주세요.", "agree")
    names, ids, text = words(b.get("names")), words(b.get("ids")), txt(b.get("text"), 12000)
    if not text:
        raise Bad("정리할 기준표가 없습니다.")
    m = Masker(names, ids, words(b.get("hide")), [])
    qs = [m.mask(txt(q, 2000)) for q in (b.get("questions") or [])[:30]]
    prompt = prompting.organize(m.mask(text), qs)
    assert_clean(prompt, names, ids, [])
    # 처음에는 보낼 글만 보여 주고, 선생님이 확인한 바로 그 글일 때만 보낸다
    ticket = hashlib.sha256(prompt.encode()).hexdigest()
    if b.get("ticket") != ticket:
        return {"ticket": ticket, "text": m.mask(text), "hidden": [{"mark": k, "word": v} for k, v in m.mapping.items()]}
    with ai_lock:
        r = providers.ask(p, txt(b.get("model"), 60), prompting.ORGANIZE_SYSTEM, prompt, prompting.ORGANIZE_SCHEMA)
    rows = []
    for x in (r["criteria"] if isinstance(r["criteria"], list) else [])[:30]:
        if isinstance(x, dict) and txt(x.get("name"), 100):
            mx, q = x.get("max"), x.get("q")
            rows.append({"name": txt(x["name"], 100), "max": points(mx, 0), "q": q if isinstance(q, int) and 0 < q <= len(qs) else 0, "desc": txt(x.get("desc"), 3000)})
    return restore({"rubric": txt(r["rubric"], 12000), "criteria": rows, "note": txt(r["note"], 600)}, m.mapping)


def set_dashboard(b):
    u = txt(b.get("url"), 400)
    if u and not re.fullmatch(r"https://script\.google\.com/(?:a/macros/[\w.\-]+|macros)/s/[\w\-]+/(?:exec|dev)(?:\?[\w=&%\-]*)?", u):
        raise Bad("https://script.google.com/ 으로 시작하고 /exec 로 끝나는 주소를 넣어 주세요.")
    save_conf(dashboard=u)
    return {"ok": True}


def fetch(u):
    """주소를 열어 본문과 마지막에 닿은 주소를 돌려준다. 맥의 파이썬에는 인증서 묶음이 없을 수 있어 curl을 먼저 쓴다.

    학교 인터넷에서는 윈도우의 curl이 막히는 일이 있어, curl이 실패하면 파이썬으로 한 번 더 열어 본다.
    """
    no = Bad("주소를 확인하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.")
    curl = shutil.which("curl", path=None if providers.WIN else "/usr/bin")
    if curl:
        try:
            r = subprocess.run([curl, "-sL", "--max-time", "30", "-w", "\n%{url_effective}", u], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=40, **providers.NOWIN)
        except (OSError, subprocess.TimeoutExpired):
            r = None
        if r and not r.returncode:
            body, _, last = r.stdout.rpartition("\n")
            return body, last
    try:
        with urllib.request.urlopen(u, timeout=30) as r:
            return r.read(2_000_000).decode("utf-8", "replace"), r.geturl()
    except (OSError, ValueError):
        raise no


_frames = {}


def frames(u):
    """이 주소의 화면을 앱 창 안에 넣어 보여 줄 수 있는지. 예전 판의 사본은 구글이 막으므로 그때는 그냥 연다."""
    if conf().get("shellOk") == u:
        return True           # 새 사본으로 확인된 주소는 언제나 넣을 수 있다. 인터넷에 다시 묻지 않는다
    if u not in _frames:
        ok = None
        try:
            curl = shutil.which("curl", path=None if providers.WIN else "/usr/bin")
            if curl:
                r = subprocess.run([curl, "-sL", "--max-time", "20", "-o", os.devnull, "-D", "-", u], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=30, **providers.NOWIN)
                if r.returncode == 0:
                    last = re.split(r"\r?\n\r?\n", r.stdout.strip())[-1].lower()
                    ok = last.startswith("http") and " 200" in last.split("\n")[0] and "x-frame-options" not in last
        except (OSError, subprocess.TimeoutExpired):
            pass
        if ok is None:        # curl이 없거나 막혔으면(학교 인터넷) 파이썬으로 다시 본다
            try:
                with urllib.request.urlopen(u, timeout=20) as r:
                    ok = r.status == 200 and not r.headers.get("X-Frame-Options")
            except (OSError, ValueError):
                return False  # 인터넷이 잠깐 안 된 것일 수 있으니 기억해 두지 않는다
        _frames[u] = ok
    return _frames[u]


DASH = ('<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>글결 스튜디오 v2</title>'
        '<link rel="stylesheet" href="/page.css"></head><body class="dash"><iframe title="글결 스튜디오 대시보드" src="%s" allow="clipboard-read; clipboard-write; fullscreen"></iframe><script src="/i18n.js"></script><script src="/update.js"></script></body></html>')


LANGS = ("ko", "en", "ja", "de", "zh")


def lang():
    v = conf().get("lang")
    return v if v in LANGS else "ko"


def set_lang(b):
    v = b.get("lang")
    if v not in LANGS:
        raise Bad("고를 수 없는 언어입니다.")
    save_conf(lang=v)
    return {"ok": True}


def i18n_js(collect=False):
    """화면 글을 고른 언어로 바꾸는 스크립트. 사전은 lang-<언어>.json 에 있다."""
    v, d = lang(), None
    if v != "ko":
        try:
            with open(os.path.join(HERE, "lang-%s.json" % v), encoding="utf-8") as f:
                d = json.load(f)
        except (OSError, ValueError):
            d = {}
    if collect:
        d = None
    with open(os.path.join(HERE, "i18n.js"), encoding="utf-8") as f:
        engine = f.read()
    head = "window.GG_LANG=%s;window.GG_DICT=%s;window.GG_COLLECT=%s;\n" % (json.dumps(v), json.dumps(d, ensure_ascii=False), "true" if collect else "false")
    return (head + engine).encode()


def info(b):
    return {"version": VERSION, "dashboard": conf().get("dashboard", ""), "template": TEMPLATE + ("" if lang() == "ko" else "?title=" + urllib.parse.quote("Keulgyeol Studio v2 [%s]" % lang())), "win": sys.platform == "win32", "linux": sys.platform.startswith("linux"), "lang": lang(), "langSet": conf().get("lang") in LANGS}


def setup(b):
    """붙여넣은 웹 앱 주소가 정말 열리는지 본 뒤에 저장한다."""
    m = re.search(r"https://script\.google\.com/(?:a/macros/[\w.\-]+|macros)/s/[\w\-]+/(exec|dev)\b", txt(b.get("url"), 600))
    if not m:
        raise Bad("https://script.google.com/ 으로 시작하고 /exec 로 끝나는 주소를 붙여넣어 주세요.")
    if m.group(1) == "dev":
        raise Bad("이 주소는 시험용(/dev)입니다. [배포] 완료 창에 나온 /exec 로 끝나는 주소를 붙여넣어 주세요.")
    u = m.group(0) + "?mode=teacher"
    # 주소를 함께 넘겨, 구글 쪽 사본이 자기 주소를 알게 한다(비밀번호 화면에서 또 묻지 않도록). 사본은 이 주소가 자기 것인지 검사한 뒤에만 저장한다.
    body, last = fetch(u + "&base=" + urllib.parse.quote(m.group(0), safe=""))
    if last.startswith("https://accounts.google.com/"):
        raise Bad("이 주소는 로그인한 사람만 열 수 있습니다. Apps Script의 [배포] > [배포 관리]에서 액세스 권한을 [모든 사용자]로 바꿔 주세요.")
    if "글결" not in body:
        raise Bad("글결 스튜디오 화면이 열리지 않습니다. 배포할 때 권한을 [허용]했는지, 주소를 끝까지 복사했는지 확인해 주세요.")
    save_conf(dashboard=u)
    return {"ok": True, "dashboard": u}


_stale = {}


def stale(u):
    """저장된 대시보드가 [업데이트]를 받지 못하는 예전 사본(2.0)인지 본다. 알 수 없으면 아니라고 본다.

    새 사본은 '?__gg=1'에 짧은 JSON으로 답하고, 예전 사본은 그 말을 몰라 평소 화면을 내준다.
    한 번 새 사본으로 확인된 주소는 적어 두고 다시 묻지 않는다.
    """
    if not u or conf().get("shellOk") == u:
        return False
    if u not in _stale:
        try:
            body, last = fetch(u.split("?")[0] + "?__gg=1")
        except Bad:
            return False                      # 인터넷이 안 될 때는 판단하지 않는다(다음에 다시 본다)
        head = body.lstrip()[:400]
        if head.startswith("{") and '"shell"' in head:
            save_conf(shellOk=u)
            return False
        # 로그인 화면이나 구글의 오류 화면은 예전 사본으로 치지 않는다
        _stale[u] = last.startswith("https://script.google") and "accounts.google.com" not in last and "글결" in body
    return _stale[u]


def keep_old(b):
    """예전 사본 안내를 그만 본다. 이 주소에 한해서다."""
    save_conf(keepOld=conf().get("dashboard", ""))
    return {"ok": True}


_latest = {"at": 0.0, "v": "", "busy": False}


def vt(s):
    return tuple(int(x) for x in re.findall(r"\d+", s or "")[:4])


def check_update():
    """새 버전이 나왔는지 본다. 인터넷이 안 되면 조용히 넘어간다."""
    try:
        body, _ = fetch(os.environ.get("GEULGYEOL_VERSION_URL") or VERSION_URL)
        v = json.loads(body).get("version")
        if isinstance(v, str) and re.fullmatch(r"\d+(?:\.\d+){1,3}", v):
            _latest["v"] = v
    except (Bad, ValueError, AttributeError):
        pass
    finally:
        _latest["busy"] = False


def update(b):
    """새 버전 알림에 쓸 정보. 여섯 시간에 한 번만 다시 묻고, 묻는 동안 화면을 기다리게 하지 않는다."""
    if time.time() - _latest["at"] > 6 * 3600 and not _latest["busy"]:
        _latest["at"], _latest["busy"] = time.time(), True
        threading.Thread(target=check_update, daemon=True).start()
    kind = "windows-setup.exe" if sys.platform == "win32" else "mac.pkg" if sys.platform == "darwin" else "linux.tar.gz"
    return {"version": VERSION, "latest": _latest["v"], "newer": vt(_latest["v"]) > vt(VERSION), "url": DOWNLOAD + kind, "checking": _latest["busy"]}


def login(b):
    providers.login(provider(b.get("provider")))
    return {"ok": True}


def open_terminal(b):
    """설치와 Gemini 설정은 선생님이 보는 명령 창에서 한다. 명령은 여기 적힌 것만 연다."""
    p = providers.ALL[provider(b.get("provider"))]
    if b.get("what") == "install":
        providers.terminal(p.install["win" if providers.WIN else "mac"])
    elif p.id == "gemini" and providers.find(p.cli):
        providers.terminal('"%s"' % providers.find(p.cli))
    else:
        raise Bad("열 수 있는 창이 없습니다.")
    return {"ok": True}


def quit_(b):
    threading.Timer(0.4, lambda: os._exit(0)).start()
    return {"ok": True}


OPS = {"state": state, "choose": choose, "preview": preview, "generate": generate, "file": read_file, "organize": organize, "dashboard": set_dashboard, "setup": setup, "keepold": keep_old, "info": info, "lang": set_lang, "login": login, "update": update, "terminal": open_terminal, "quit": quit_}
FILES = {"/": ("page.html", "text/html"), "/page.js": ("page.js", "text/javascript"), "/page.css": ("page.css", "text/css"), "/setup": ("setup.html", "text/html"), "/setup.js": ("setup.js", "text/javascript"), "/update.js": ("update.js", "text/javascript")}


class H(BaseHTTPRequestHandler):
    server_version, sys_version = "Geulgyeol", ""

    def log_message(self, *a):
        pass

    def out(self, code, body, kind="application/json", more=""):
        data = body if isinstance(body, bytes) else json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        for k, v in (("Content-Type", kind + "; charset=utf-8"), ("Content-Length", str(len(data))), ("Cache-Control", "no-store"), ("X-Content-Type-Options", "nosniff"), ("X-Frame-Options", "DENY"), ("Referrer-Policy", "no-referrer"),
                     ("Content-Security-Policy", more + "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")):
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)

    def ok_host(self):
        return self.headers.get("Host") == "127.0.0.1:%d" % PORT

    def do_GET(self):
        p = self.path.split("?")[0]
        if self.ok_host() and p == "/open":
            # 아이콘을 누르면 여는 주소. 구글 설정을 마쳤으면 대시보드로, 아니면 안내 화면으로 보낸다
            self.send_response(302)
            u = conf().get("dashboard")
            keep = "keep=1" in self.path.partition("?")[2].split("&") or conf().get("keepOld") == u
            if u and not keep and stale(u):   # 예전 사본이면 바로 열지 않고, 새로 설정하라고 먼저 알린다
                self.send_header("Location", "/setup?old=1")
            else:
                self.send_header("Location", ("/dash" if frames(u) else u) if u else "/setup")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        if self.ok_host() and p == "/dash" and conf().get("dashboard"):
            u = conf()["dashboard"]
            u += ("&" if "?" in u else "?") + "lang=" + lang()
            return self.out(200, ((DASH if lang() == "ko" else DASH.replace("글결 스튜디오 대시보드", "Keulgyeol Studio").replace("글결 스튜디오", "Keulgyeol Studio").replace('lang="ko"', 'lang="%s"' % lang())) % html.escape(u, quote=True)).encode(), "text/html", "frame-src https://script.google.com https://*.googleusercontent.com; ")
        if self.ok_host() and p == "/i18n.js":
            return self.out(200, i18n_js("collect=1" in self.path), "text/javascript")
        if not self.ok_host() or p not in FILES:
            return self.out(404, {"error": "없는 주소입니다."})
        with open(os.path.join(HERE, FILES[p][0]), "rb") as f:
            self.out(200, f.read(), FILES[p][1])

    def do_POST(self):
        # 다른 사이트가 도우미를 몰래 부르지 못하게 한다
        if not self.ok_host() or self.headers.get("Origin") != "http://127.0.0.1:%d" % PORT or self.headers.get("X-Geulgyeol") != "1":
            return self.out(403, {"error": "허용하지 않은 요청입니다."})
        op = OPS.get(self.path[5:] if self.path.startswith("/api/") else "")
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if not op or not 0 < n <= 30_000_000:
                return self.out(404, {"error": "없는 주소이거나 너무 큰 파일입니다."})
            b = json.loads(self.rfile.read(n))
            if not isinstance(b, dict):
                raise Bad("잘못된 요청입니다.")
            self.out(200, op(b))
        except (Bad, PrivacyError, extract.ExtractError) as e:
            self.out(400, {"error": str(e)})
        except providers.AIError as e:
            self.out(400, {"error": str(e), "kind": e.kind})
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as e:  # noqa: BLE001
            print("오류:", type(e).__name__, file=sys.stderr)
            self.out(500, {"error": "도우미에서 문제가 생겼습니다."})


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = sys.platform != "win32"


def follow_app():
    """글결 스튜디오 앱이 켠 도우미는 앱이 사라지면 함께 꺼진다."""
    first = os.getppid()
    while os.getppid() == first:
        time.sleep(2)
    os._exit(0)


def main():
    url = "http://127.0.0.1:%d/" % PORT
    show = "--no-browser" not in sys.argv
    try:
        srv = Server(("127.0.0.1", PORT), H)
    except OSError:
        # 이미 켜져 있으면 그 창을 보여 준다
        try:
            mine = urllib.request.urlopen(url, timeout=3).headers.get("Server", "").startswith("Geulgyeol")
        except OSError:
            mine = False
        if mine and show:
            webbrowser.open(url)
        sys.exit(0 if mine else 1)
    if show:
        threading.Timer(0.3, webbrowser.open, [url]).start()
    if os.environ.get("GEULGYEOL_APP"):
        threading.Thread(target=follow_app, daemon=True).start()
    srv.serve_forever()


if __name__ == "__main__":
    main()
