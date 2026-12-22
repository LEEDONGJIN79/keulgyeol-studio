#!/usr/bin/env python3
"""예전 사본(업데이트 단추가 없는 2.0 사본) 알아보기 시험. 쓰는 법: python3 -B 시험/test_stale.py"""
import os, sys, tempfile, shutil
d = tempfile.mkdtemp(); os.environ["GEULGYEOL_DATA"] = d
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "도우미", "app"))
import helper
try:
    calls = []
    def fake(answers):
        def f(u):
            calls.append(u)
            a = answers[u.split("/s/")[1].split("/")[0]]
            if isinstance(a, Exception): raise a
            return a
        helper.fetch = f
    U = "https://script.google.com/macros/s/%s/exec?mode=teacher"
    fake({"OLD": ("<html>글결 스튜디오 화면</html>", "https://script.googleusercontent.com/macros/echo?x"),
          "NEW": ('{"version":"2.3.1","from":"embedded","shell":1}', "https://script.googleusercontent.com/macros/echo?x"),
          "LOGIN": ("<html>로그인 글결</html>", "https://accounts.google.com/ServiceLogin"),
          "ERR": ("<html>Google Drive error</html>", "https://script.google.com/macros/s/ERR/exec"),
          "OFF": helper.Bad("인터넷 없음")})
    assert helper.stale(U % "OLD") is True, "예전 사본을 알아보지 못함"
    assert calls[-1].endswith("/exec?__gg=1"), calls[-1]
    n = len(calls); assert helper.stale(U % "OLD") is True and len(calls) == n, "같은 주소를 또 물음"
    assert helper.stale(U % "NEW") is False and helper.conf().get("shellOk") == U % "NEW", "새 사본을 적어 두지 않음"
    n = len(calls); assert helper.stale(U % "NEW") is False and len(calls) == n, "새 사본을 또 물음"
    assert helper.stale(U % "LOGIN") is False, "로그인 화면을 예전 사본으로 봄"
    assert helper.stale(U % "ERR") is False, "오류 화면을 예전 사본으로 봄"
    assert helper.stale(U % "OFF") is False, "인터넷이 없을 때 예전 사본으로 봄"
    n = len(calls); helper.stale(U % "OFF"); assert len(calls) == n + 1, "인터넷이 없던 주소는 다음에 다시 물어야 함"
    assert helper.stale("") is False
    helper.save_conf(dashboard=U % "OLD"); helper.keep_old({}); assert helper.conf().get("keepOld") == U % "OLD"
    print("예전 사본 시험 통과")
finally:
    shutil.rmtree(d, ignore_errors=True)
