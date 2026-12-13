#!/usr/bin/env python3
"""시험용 가짜 AI. claude와 codex의 명령 모양을 흉내 내고, 받은 것을 기록한다."""
import json, os, re, sys
name, a = os.path.basename(sys.argv[0]), sys.argv[1:]
if a[:2] == ["auth", "status"]: print(json.dumps({"loggedIn": True, "authMethod": "claude.ai"})); sys.exit()
if a[:2] == ["login", "status"]: print("Logged in using ChatGPT"); sys.exit()
if a[:2] == ["debug", "models"]: print(json.dumps({"models": [{"slug": "gpt-6.2-sol", "display_name": "GPT-6.2-Sol", "visibility": "list"}, {"slug": "gpt-hidden", "visibility": "hide"}]})); sys.exit()
p = sys.stdin.read()
with open(os.path.join(os.environ["HOME"], "fake.log"), "a") as f: f.write(json.dumps({"argv": a, "prompt": p, "env": dict(os.environ)}, ensure_ascii=False) + "\n")
if "한도시험" in p:
    print(json.dumps({"is_error": True, "result": "You've hit your limit"})); print("usage limit", file=sys.stderr); sys.exit(1)
codex = a[0] == "exec"
s = json.load(open(a[a.index("--output-schema") + 1])) if codex else json.loads(a[a.index("--json-schema") + 1])
body = p.split("<학생글>")[-1]
q = next((x.strip() for x in re.split(r"(?<=[.])\s|\n", body) if len(x) > 8 and not x.startswith("#") and "학생글" not in x and "쓰시오" not in x), "")
pair = [{"quote": q, "comment": "이 문장에서 생각이 분명하게 드러나요. 까닭을 한 가지 더 붙이면 힘이 생겨요."}, {"quote": "글에 없는 구절", "comment": "근거가 어디서 왔는지 밝혀 보세요."}]
out = {}
for k, v in s["properties"].items():
    if k == "criteria": out[k] = [{"name": "논리성", "max": 6, "q": 1, "desc": "상 6"}, {"name": "표현", "max": 0, "q": 99, "desc": ""}]
    elif k == "scores": out[k] = [{"no": i + 1, "score": 99 if i == 0 else 3, "quote": q, "comment": "주장은 분명하지만 근거가 하나뿐입니다."} for i in range(p.count("(배점 "))]
    elif k == "rubric": out[k] = [{"criterion": "논리", "level": "중", "comment": "근거를 하나 더 들면 좋아요."}]
    elif v["type"] == "string": out[k] = "[이름1]의 글은 도서관을 바꾸자는 주장이 또렷해요. 근거를 더하면 읽는 사람이 더 잘 받아들일 거예요." if k == "summary" else "통계의 출처를 확인해 주세요."
    elif v["items"]["type"] == "string": out[k] = ["도서관을 쓰는 친구들에게 물어보고 결과를 한 문장으로 넣어 보세요.", "마지막 문단에 바뀐 뒤의 하루를 그려 보세요."]
    else: out[k] = pair
if codex: json.dump(out, open(a[a.index("-o") + 1], "w"), ensure_ascii=False)
else: print(json.dumps({"is_error": False, "structured_output": out}))
