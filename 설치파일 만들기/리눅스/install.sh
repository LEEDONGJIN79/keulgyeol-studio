#!/bin/bash
# 글결 스튜디오 v2 (Keulgyeol Studio v2) 를 이 사용자 계정에 설치한다. 관리자 권한(sudo)을 쓰지 않는다.
# 하는 일: 프로그램 폴더를 복사하고, 앱 목록(과 바탕 화면)에 아이콘을 만들고, 앱을 연다.
set -u
SRC="$(cd "$(dirname "$0")" && pwd)/app"
DEST="${XDG_DATA_HOME:-$HOME/.local/share}/keulgyeol-studio"
APPS="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
say() { printf '%s\n' "$*"; }
stop() { say ""; say "$*"; say "(Enter 를 누르면 닫힙니다 / Press Enter to close)"; read -r _ 2>/dev/null; exit 1; }

[ -f "$SRC/launcher.py" ] || stop "app 폴더를 찾지 못했습니다. 압축을 모두 푼 뒤 다시 실행해 주세요. / The app folder is missing. Extract the whole archive first."
PY="$(command -v python3 || true)"
[ -n "$PY" ] || stop "python3 가 없습니다. 먼저 설치해 주세요 (예: sudo apt install python3). / python3 is required."
"$PY" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)' || stop "파이썬 3.8 이상이 필요합니다. / Python 3.8 or newer is required."
[ "$SRC" = "$DEST" ] && stop "이미 설치된 폴더에서 실행했습니다. 내려받은 묶음의 install.sh 를 실행해 주세요."

# 켜져 있는 도우미를 끈다
"$PY" - <<'PYEOF' 2>/dev/null
import urllib.request
try:
    req = urllib.request.Request("http://127.0.0.1:8765/api/quit", b"{}", {"Content-Type": "application/json", "X-Geulgyeol": "1", "Origin": "http://127.0.0.1:8765"})
    urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=2)
except OSError:
    pass
PYEOF
sleep 1

rm -rf "$DEST" && mkdir -p "$DEST" "$APPS" || stop "설치 폴더를 만들지 못했습니다: $DEST"
cp -R "$SRC/." "$DEST/" || stop "파일을 복사하지 못했습니다."
find "$DEST" -name __pycache__ -type d -prune -exec rm -rf {} + 2>/dev/null
cp "$(dirname "$0")/uninstall.sh" "$DEST/uninstall.sh" 2>/dev/null; chmod +x "$DEST/uninstall.sh" 2>/dev/null

DESK="$APPS/keulgyeol-studio.desktop"
cat > "$DESK" <<EOF
[Desktop Entry]
Type=Application
Version=1.0
Name=Keulgyeol Studio v2
Name[ko]=글결 스튜디오 v2
Comment=Classroom writing studio for teachers
Comment[ko]=쓰는 과정까지 읽는 교실 글쓰기 스튜디오
Exec="$PY" -B "$DEST/launcher.py"
Icon=$DEST/icon.png
Terminal=false
Categories=Education;
StartupNotify=false
Actions=ai;setup;

[Desktop Action ai]
Name=AI sign-in
Name[ko]=AI 로그인
Exec="$PY" -B "$DEST/launcher.py" ai

[Desktop Action setup]
Name=Google setup (start over)
Name[ko]=구글 설정 · 처음부터 다시
Exec="$PY" -B "$DEST/launcher.py" setup
EOF
chmod +x "$DESK"
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APPS" >/dev/null 2>&1

# 바탕 화면 폴더가 있으면 거기에도 아이콘을 둔다
D="$(command -v xdg-user-dir >/dev/null 2>&1 && xdg-user-dir DESKTOP 2>/dev/null)"
if [ -n "$D" ] && [ "$D" != "$HOME" ] && [ -d "$D" ]; then
  cp "$DESK" "$D/keulgyeol-studio.desktop" && chmod +x "$D/keulgyeol-studio.desktop"
  command -v gio >/dev/null 2>&1 && gio set "$D/keulgyeol-studio.desktop" metadata::trusted true >/dev/null 2>&1
fi

say "설치했습니다 / Installed: $DEST"
say "앱 목록에서 '글결 스튜디오 v2' (Keulgyeol Studio v2) 를 찾아 여세요."
if [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
  (nohup "$PY" -B "$DEST/launcher.py" >/dev/null 2>&1 &)
fi
exit 0
