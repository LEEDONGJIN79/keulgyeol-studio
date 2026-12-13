# 함께 만들기 / Contributing

## 한국어

고맙습니다. 한 사람이 만드는 도구라 작은 도움도 큽니다.

**가장 도움이 되는 일**

- 윈도우나 리눅스에서 설치해 보고 결과를 알려 주기 (아직 실제 컴퓨터에서 돌려 보지 못했습니다)
- 번역(영어·일본어·독일어·중국어)의 어색한 곳 고치기 — `언어/` 폴더의 `en.json`, `ja.json`, `de.json`, `zh.json`
- 헷갈리는 안내 문구 알려 주기

**꼭 지켜 주세요**

- **실제 학생의 이름, 글, 명단, 점수를 이슈·코드·시험·화면 사진에 넣지 마세요.** 시험에는 지어낸 학생만 씁니다.
- 구글 배포 주소, 비밀번호, API 키, `.clasp.json` 을 올리지 마세요.
- 화면에 나오는 "세명고 이동진 제작"과 "AI 피드백과 채점은 참고용입니다…" 문장은 지우거나 바꾸지 말아 주세요.
- 도우미(`도우미/app/`)는 파이썬 표준 라이브러리만 씁니다. 새 외부 패키지는 넣지 않습니다.
- 폴더 이름은 바꾸지 마세요. 만들기 스크립트와 시험이 이 이름을 씁니다.

**고친 뒤에는**

```
node 시험/test_gas.js
python3 -B 시험/test_helper.py
```

둘 다 "통과"가 나오는지 확인하고 Pull Request를 보내 주세요. 번역 파일을 고쳤다면 `python3 -I 언어/검사.py en` 처럼 언어 이름을 붙여 검사하고, `python3 -I 언어/넣기.py` 로 앱에 넣습니다. 큰 변경은 먼저 이슈로 이야기해 주세요.

사용 조건(라이선스)은 아직 정해지지 않았습니다. 정해지기 전에 보낸 기여를 어떤 조건으로 받을지는 그때 다시 여쭙겠습니다.

## English

Thank you. This is a one-person project, so small help matters.

**Most useful**

- Try installing on Windows or Linux and report what happened (neither has been run on a real machine yet)
- Fix awkward wording in the machine-made translations: `en.json`, `ja.json`, `de.json`, `zh.json` in `언어/`
- Point out instructions that are confusing

**Rules**

- **Never put real student names, writing, rosters, or scores in issues, code, tests, or screenshots.** Tests use made-up students only.
- Do not post Google deployment addresses, passwords, API keys, or `.clasp.json`.
- Please keep the credit line "세명고 이동진 제작" and the sentence that AI feedback and scoring are for reference only.
- The helper (`도우미/app/`) uses the Python standard library only. Do not add outside packages.
- Do not rename folders. The build scripts and tests depend on the Korean names.

**After changing something**

```
node 시험/test_gas.js
python3 -B 시험/test_helper.py
```

Check that both print "통과" (pass), then open a Pull Request. For translation changes, check with a language code, for example `python3 -I 언어/검사.py en`, then run `python3 -I 언어/넣기.py`. For large changes, please open an issue first.

No license has been chosen yet. Contributions sent before one is chosen will be confirmed with you again at that time.
