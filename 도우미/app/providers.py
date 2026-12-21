"""AI 세 곳을 각 회사의 공식 프로그램으로 부른다.

로그인 정보는 읽지도 저장하지도 않는다. 로그인은 각 회사의 화면에서 하고, 열쇠는 그 회사의 프로그램이 보관한다.
도구와 검색은 끄고, 빈 폴더에서 글만 주고받는다. API 열쇠 환경변수는 넘기지 않는다.
"""
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

WIN = sys.platform == "win32"
LINUX = sys.platform.startswith("linux")
HOME = os.path.expanduser("~")
NOWIN = {"creationflags": 0x08000000} if WIN else {}


class AIError(Exception):
    def __init__(self, message, kind="error"):
        super().__init__(message)
        self.kind = kind


def _codex_in_app(la):
    """윈도우용 ChatGPT·Codex 앱이 풀어 둔 codex의 폴더. 폴더 이름이 앱 버전마다 바뀌어 최근 것부터 찾는다."""
    found = []
    for p in glob.glob(os.path.join(glob.escape(la), "OpenAI", "Codex", "bin", "*", "codex.exe")):
        try:
            found.append((os.path.getmtime(p), os.path.dirname(p)))
        except OSError:      # 앱이 업데이트하면서 지운 폴더
            pass
    return [d for _, d in sorted(found, reverse=True)]


def _paths():
    if WIN:
        la, ap = os.environ.get("LOCALAPPDATA", ""), os.environ.get("APPDATA", "")
        extra = [HOME + r"\.local\bin", la + r"\agy\bin", la + r"\Programs\OpenAI\Codex\bin", la + r"\Microsoft\WinGet\Links", ap + r"\npm"]
        try:      # 도우미를 켠 뒤에 설치한 프로그램도 찾는다
            import winreg
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as k:
                extra += os.path.expandvars(winreg.QueryValueEx(k, "Path")[0]).split(";")
        except OSError:
            pass
        return extra + os.environ.get("PATH", "").split(";") + (_codex_in_app(la) if la else [])      # 따로 설치한 것이 있으면 그것을 먼저 쓴다
    return [HOME + "/.local/bin", HOME + "/.npm-global/bin", HOME + "/.codex/bin", "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin",
            # ChatGPT 앱을 설치하면 Codex가 그 안에 함께 들어 있다
            "/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin", HOME + "/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin"]


def find(name):
    return os.environ.get("GEULGYEOL_CLI_" + name.upper()) or shutil.which(name, path=os.pathsep.join(p for p in _paths() if p))


def _env():
    # 리눅스에서는 창을 띄우고 브라우저를 여는 데 화면 정보가 필요하다
    keep = ("DISPLAY", "WAYLAND_DISPLAY", "XAUTHORITY", "XDG_RUNTIME_DIR", "XDG_CURRENT_DESKTOP", "XDG_SESSION_TYPE", "DBUS_SESSION_BUS_ADDRESS",
            "HOME", "USER", "LOGNAME", "TMPDIR", "SHELL", "HTTPS_PROXY", "HTTP_PROXY", "NO_PROXY", "NODE_EXTRA_CA_CERTS",
            "SYSTEMROOT", "SYSTEMDRIVE", "WINDIR", "COMSPEC", "PATHEXT", "TEMP", "TMP", "USERPROFILE", "USERNAME", "HOMEDRIVE", "HOMEPATH", "APPDATA", "LOCALAPPDATA", "PROGRAMDATA", "PROGRAMFILES",
            "PROCESSOR_ARCHITECTURE", "PROCESSOR_ARCHITEW6432")      # 없으면 안티그래비티 설치가 "Unsupported CPU architecture"로 멈춘다
    e = {k: v for k, v in os.environ.items() if k.upper() in keep}
    e["PATH"] = os.pathsep.join(p for p in _paths() if p)
    e["LANG"] = "C.UTF-8" if LINUX else "ko_KR.UTF-8"
    return e


def _run(cmd, text=None, timeout=30, cwd=None):
    try:
        return subprocess.run(cmd, input=text or "", capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout, cwd=cwd, env=_env(), **NOWIN)
    except subprocess.TimeoutExpired:
        raise AIError("5분 안에 답이 오지 않았습니다. 다시 시도해 주세요.", "timeout")
    except OSError:
        raise AIError("AI 프로그램을 실행하지 못했습니다.", "missing")


def terminal(command):
    """선생님이 직접 보고 쓰는 명령 창을 연다."""
    if WIN:
        subprocess.Popen('start "AI" cmd /k ' + command, shell=True, env=_env())
        return
    if LINUX:
        fd, p = tempfile.mkstemp(prefix="geulgyeol-", suffix=".sh")
        with os.fdopen(fd, "w") as f:
            f.write('#!/bin/bash\nexport PATH="$HOME/.local/bin:/usr/local/bin:$PATH"\nrm -f "$0"\nclear\n%s\necho\nexec "${SHELL:-/bin/bash}"\n' % command)
        os.chmod(p, 0o700)
        for term in (["x-terminal-emulator", "-e"], ["gnome-terminal", "--"], ["konsole", "-e"], ["xfce4-terminal", "-x"], ["mate-terminal", "-x"], ["xterm", "-e"]):
            exe = shutil.which(term[0])
            if exe:
                subprocess.Popen([exe] + term[1:] + [p], env=_env(), stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                return
        os.remove(p)
        raise AIError("명령 창 프로그램을 찾지 못했습니다. 터미널을 열고 이 명령을 직접 실행해 주세요: " + command)
    fd, p = tempfile.mkstemp(prefix="geulgyeol-", suffix=".command")
    with os.fdopen(fd, "w") as f:
        f.write('#!/bin/zsh\nexport PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"\nrm -f "$0"\nclear\n%s\n' % command)
    os.chmod(p, 0o700)
    subprocess.Popen(["/usr/bin/open", "-a", "Terminal", p])


def _explain(msg):
    low = msg.lower()
    if any(w in low for w in ("authenticat", "401", "log in", "login", "sign in", "signed out", "unauthorized", "expired")):
        raise AIError("AI 로그인이 끝났거나 만료되었습니다. 다시 로그인해 주세요.", "signed-out")
    if any(w in low for w in ("limit", "429", "quota", "exhausted")):
        raise AIError("구독 사용 한도에 닿았습니다. 한도가 풀린 뒤 이어서 하거나 다른 AI를 고르세요.", "limit")
    if "model" in low and any(w in low for w in ("not found", "not supported", "unknown", "invalid", "does not exist", "not available")):
        raise AIError("이 계정에서 쓸 수 없는 모델입니다. 다른 모델을 고르세요.", "model")
    raise AIError("AI가 오류를 냈습니다: " + (re.sub(r"\s+", " ", msg).strip()[:180] or "까닭을 알 수 없습니다."))


class Claude:
    id, name, account, cli = "claude", "Claude", "Claude 계정", "claude"
    install = {"mac": "curl -fsSL https://claude.ai/install.sh | bash", "win": 'powershell -ExecutionPolicy ByPass -c "irm https://claude.ai/install.ps1 | iex"'}
    privacy = "claude.ai의 설정 > 개인정보 보호에서 'Claude 개선에 도움 주기'를 끕니다."
    login_cmd = ["auth", "login"]

    def models(self):
        return [{"id": "sonnet", "name": "Sonnet (균형 잡힌 기본값)"}, {"id": "opus", "name": "Opus (가장 꼼꼼함)"}, {"id": "haiku", "name": "Haiku (가장 빠름)"}]

    def state(self, cli):
        try:
            d = json.loads(_run([cli, "auth", "status"], timeout=25).stdout)
        except ValueError:
            return "signed-out"
        if not d.get("loggedIn"):
            return "signed-out"
        return "ready" if d.get("authMethod") == "claude.ai" else "metered"

    def ask(self, cli, model, system, prompt, schema, d):
        r = _run([cli, "-p", "--model", model, "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--disable-slash-commands", "--no-session-persistence",
                  "--system-prompt", system, "--output-format", "json", "--json-schema", json.dumps(schema, ensure_ascii=False)], prompt, 300, d)
        try:
            out = json.loads(r.stdout)
        except ValueError:
            _explain(r.stderr or r.stdout)
        if out.get("is_error"):
            _explain(str(out.get("result") or ""))
        return out.get("structured_output")


class GPT:
    id, name, account, cli = "gpt", "GPT", "ChatGPT 계정", "codex"
    install = {"mac": "curl -fsSL https://chatgpt.com/codex/install.sh | sh", "win": 'powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"'}
    privacy = "ChatGPT의 설정 > 데이터 제어에서 '모두를 위한 모델 개선'을 끕니다."
    login_cmd = ["login"]
    _models = []

    def models(self):
        return [{"id": "default", "name": "내 구독의 기본 모델"}] + self._models

    def state(self, cli):
        r = _run([cli, "login", "status"], timeout=25)
        t = (r.stdout + r.stderr).lower()
        if r.returncode or "not logged in" in t:
            return "signed-out"
        if "api key" in t:
            return "metered"
        try:      # 이 계정에서 고를 수 있는 모델을 Codex에 물어본다. 실패하면 기본 모델만 보인다
            rows = json.loads(_run([cli, "debug", "models"], timeout=25).stdout)["models"]
            GPT._models = [{"id": m["slug"], "name": m.get("display_name") or m["slug"]} for m in rows if m.get("visibility") == "list"]
        except (AIError, ValueError, KeyError, TypeError):
            pass
        return "ready"

    def ask(self, cli, model, system, prompt, schema, d):
        sp, op = os.path.join(d, "schema.json"), os.path.join(d, "out.json")
        with open(sp, "w", encoding="utf-8") as f:
            json.dump(schema, f, ensure_ascii=False)
        cmd = [cli, "exec", "--sandbox", "read-only", "--skip-git-repo-check", "--ephemeral", "--ignore-user-config"]
        for c in ('web_search="disabled"', "features.shell_tool=false", "features.unified_exec=false", "features.apps=false", "features.plugins=false", "features.memories=false", "project_doc_max_bytes=0", "analytics.enabled=false"):
            cmd += ["-c", c]
        if model != "default":
            cmd += ["--model", model]
        r = _run(cmd + ["--output-schema", sp, "-o", op, "-"], system + "\n\n" + prompt, 300, d)
        try:
            with open(op, encoding="utf-8") as f:
                return json.load(f)
        except (OSError, ValueError):
            _explain(r.stderr[-1500:] or r.stdout[-1500:])


class Gemini:
    id, name, account, cli = "gemini", "안티그래비티", "구글 계정", "agy"
    install = {"mac": "curl -fsSL https://antigravity.google/cli/install.sh | bash", "win": 'powershell -ExecutionPolicy ByPass -c "irm https://antigravity.google/cli/install.ps1 | iex"'}
    privacy = "Antigravity 창에 /config 를 입력해 'Enable Telemetry'를 끕니다. 켜 두면 구글 직원이 글을 볼 수 있습니다."
    login_cmd = None      # 로그인 명령이 따로 없어 창을 열고 그 안에서 로그인한다
    _models = []

    def models(self):
        return self._models or [{"id": "gemini-4-neon-medium", "name": "Gemini 4 Neon (Medium)"}]

    def state(self, cli):
        r = _run([cli, "models"], timeout=40)
        rows = re.findall(r"(?m)^((?:gemini|claude)-[a-z0-9.\-]+)\s+(.+?)\s*$", r.stdout)
        if r.returncode or not rows:
            return "signed-out"
        # 여러 AI를 거느리는 Orchestrator는 한도를 많이 쓰고 글 한 편에는 맞지 않아 뺀다
        Gemini._models = [{"id": i, "name": n} for i, n in rows if "orchestrator" not in i]
        # 처음 고르는 모델은 중간 단계로 둔다. High는 글 한 편에 1분이 넘게 걸린다
        Gemini._models.sort(key=lambda m: m["id"] != "gemini-4-neon-medium")
        return "ready"

    def ask(self, cli, model, system, prompt, schema, d):
        sp = os.path.join(d, "schema.json")
        with open(sp, "w", encoding="utf-8") as f:
            json.dump(schema, f, ensure_ascii=False)
        w = os.path.join(d, "w")
        os.mkdir(w)
        line = json.dumps({"event": "user", "message": {"content": system + "\n\n" + prompt}}, ensure_ascii=False) + "\n"
        r = _run([cli, "--input-format", "stream-json", "--output-format", "stream-json", "--json-schema", sp, "--model", model, "--sandbox", "--disable-slash-commands", "--print-timeout", "290s", "-p="], line, 300, w)
        for ln in reversed(r.stdout.splitlines()):
            try:
                e = json.loads(ln)
            except ValueError:
                continue
            if e.get("event") == "result":
                res = e.get("result") or {}
                if res.get("status") == "SUCCESS":
                    return res.get("structured_output")
                _explain(str(res.get("error") or res.get("status")))
        _explain(r.stderr or r.stdout[-800:])


ALL = {p.id: p for p in (Claude(), GPT(), Gemini())}
_cache = {}
_login = {}


def status(pid, fresh=False):
    p = ALL[pid]
    at, st = _cache.get(pid, (0, None))
    if fresh or time.time() - at > 60 or st is None:
        cli = find(p.cli)
        try:
            st = p.state(cli) if cli else "missing"
        except AIError:
            st = "error"
        _cache[pid] = (time.time(), st)
    job = _login.get(pid)
    return {"id": p.id, "name": p.name, "account": p.account, "state": st, "models": p.models(), "privacy": p.privacy,
            "install": p.install["win" if WIN else "mac"], "waiting": bool(job and job.poll() is None)}


def mark(pid, st):
    _cache[pid] = (time.time(), st)


def login(pid):
    p = ALL[pid]
    cli = find(p.cli)
    if not cli:
        raise AIError("%s 프로그램을 먼저 설치해 주세요." % p.name, "missing")
    old = _login.get(pid)
    if old and old.poll() is None:
        old.terminate()
    if p.login_cmd:
        # 이 명령은 공식 로그인 화면을 브라우저에 열고, 로그인이 끝나면 저절로 끝난다
        _login[pid] = subprocess.Popen([cli] + p.login_cmd, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=_env(), **NOWIN)
    else:
        terminal('"%s"' % cli)


def ask(pid, model, system, prompt, schema):
    p = ALL[pid]
    if not re.fullmatch(r"[a-z0-9][a-z0-9.\-]{1,60}", model or ""):
        raise AIError("모델 이름이 올바르지 않습니다.", "model")
    cli = find(p.cli)
    if not cli:
        raise AIError("%s 프로그램이 설치되어 있지 않습니다." % p.name, "missing")
    with tempfile.TemporaryDirectory(prefix="geulgyeol-") as d:
        try:
            out = p.ask(cli, model, system, prompt, schema, d)
        except AIError as e:
            if e.kind in ("signed-out", "missing"):
                mark(pid, e.kind)
            raise
    if not isinstance(out, dict) or any(k not in out for k in schema["required"]):
        raise AIError("AI가 정해진 형식으로 답하지 않았습니다. 다시 시도해 주세요.")
    mark(pid, "ready")
    return out
