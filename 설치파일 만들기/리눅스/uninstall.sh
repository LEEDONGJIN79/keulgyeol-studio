#!/bin/bash
# 글결 스튜디오 v2 를 지운다. 구글 드라이브의 글과 시트는 건드리지 않는다.
DEST="${XDG_DATA_HOME:-$HOME/.local/share}/keulgyeol-studio"
APPS="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
CONF="${XDG_CONFIG_HOME:-$HOME/.config}/GeulgyeolHelper"
python3 - <<'PYEOF' 2>/dev/null
import urllib.request
try:
    req = urllib.request.Request("http://127.0.0.1:8765/api/quit", b"{}", {"Content-Type": "application/json", "X-Geulgyeol": "1", "Origin": "http://127.0.0.1:8765"})
    urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=2)
except OSError:
    pass
PYEOF
sleep 1
rm -f "$APPS/keulgyeol-studio.desktop"
D="$(command -v xdg-user-dir >/dev/null 2>&1 && xdg-user-dir DESKTOP 2>/dev/null)"
[ -n "$D" ] && [ "$D" != "$HOME" ] && rm -f "$D/keulgyeol-studio.desktop"
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APPS" >/dev/null 2>&1
case "$DEST" in */keulgyeol-studio) rm -rf "$DEST" ;; esac
echo "프로그램을 지웠습니다 / Removed the program."
if [ -d "$CONF" ]; then
  printf '설정(웹 앱 주소, 언어)도 지울까요? Also delete saved settings? [y/N] '
  read -r a
  case "$a" in y|Y) case "$CONF" in */GeulgyeolHelper) rm -rf "$CONF"; echo "설정을 지웠습니다 / Settings deleted." ;; esac ;; *) echo "설정은 남겨 두었습니다 / Settings kept: $CONF" ;; esac
fi
