#!/bin/zsh
# 맥용 설치 파일(.pkg)을 만든다. 쓰는 법: 만들기.sh <작업 폴더>
# 이 컴퓨터의 파이썬 3.12(python.org 판, 인텔·애플 칩 겸용)를 앱 안에 함께 넣으므로 받는 분은 따로 설치할 것이 없다.
set -e
H="${0:A:h}"; N="${H:h:h}"; W="${1:?작업 폴더를 적어 주세요}"; PY=/Library/Frameworks/Python.framework/Versions/3.12; NAME="글결 스튜디오 v2"; VER=2.3.2
# 설치 파일을 묶는 도구는 한글 이름을 자모를 풀어 쓴 꼴(NFD)로만 찾는다
ND=$(python3 -c "import unicodedata,sys;print(unicodedata.normalize('NFD',sys.argv[1]))" "$NAME")
rm -rf "$W"; mkdir -p "$W/root" "$W/res" "$W/scripts" "$N/설치파일"
A="$W/root/$ND.app/Contents"; R="$A/Resources"; mkdir -p "$A/MacOS" "$R/python/bin" "$R/python/lib" "$R/helper"
cp "$N/도우미/app/"*.(py|html|js|css|json) "$R/helper/"
cp "$PY/Resources/Python.app/Contents/MacOS/Python" "$R/python/bin/python3"; cp "$PY/Python" "$R/python/lib/libpython.dylib"; chmod u+w "$R/python/bin/python3" "$R/python/lib/libpython.dylib"
rsync -a --exclude test --exclude tests --exclude idlelib --exclude tkinter --exclude turtledemo --exclude ensurepip --exclude lib2to3 --exclude pydoc_data --exclude site-packages --exclude 'config-*' --exclude __pycache__ --exclude '_ssl.*' --exclude '_hashlib.*' --exclude '_tkinter.*' --exclude '_curses*' --exclude '_test*' --exclude '_ctypes_test*' --exclude '_sqlite3.*' --exclude sqlite3 --exclude '_gdbm*' --exclude '_dbm*' --exclude 'readline.*' --exclude '_xx*' --exclude 'xx*' "$PY/lib/python3.12" "$R/python/lib/"
install_name_tool -change "$PY/Python" @executable_path/../lib/libpython.dylib "$R/python/bin/python3" 2>/dev/null
install_name_tool -id @executable_path/../lib/libpython.dylib "$R/python/lib/libpython.dylib" 2>/dev/null
for a in arm64 x86_64; do swiftc -O -target $a-apple-macos12 -o "$W/$a" "$H/main.swift"; done
lipo -create "$W/arm64" "$W/x86_64" -output "$A/MacOS/KeulgyeolStudio"
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; mkdir "$W/i.iconset"
"$CH" --headless=new --user-data-dir="$W/prof" --hide-scrollbars --default-background-color=00000000 --window-size=1024,1024 --screenshot="$W/icon.png" "file://$H/../icon.svg" 2>/dev/null
for s in 16 32 128 256 512; do sips -z $s $s "$W/icon.png" --out "$W/i.iconset/icon_${s}x$s.png" >/dev/null; d=$((s*2)); sips -z $d $d "$W/icon.png" --out "$W/i.iconset/icon_${s}x$s@2x.png" >/dev/null; done
iconutil -c icns "$W/i.iconset" -o "$R/icon.icns"; cp "$W/icon.png" "$N/설치파일 만들기/icon.png"
cat > "$A/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict>
<key>CFBundleName</key><string>$NAME</string><key>CFBundleDisplayName</key><string>$NAME</string><key>CFBundleIdentifier</key><string>kr.geulgyeol.studio</string>
<key>CFBundleExecutable</key><string>KeulgyeolStudio</string><key>CFBundleIconFile</key><string>icon</string><key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>$VER</string><key>CFBundleVersion</key><string>$VER</string><key>LSMinimumSystemVersion</key><string>12.0</string><key>CFBundleDevelopmentRegion</key><string>ko</string>
<key>NSHighResolutionCapable</key><true/><key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict></dict></plist>
P
find "$R/python" -type f \( -name '*.so' -o -name '*.dylib' -o -path '*/bin/python3' \) -print0 | xargs -0 -n1 codesign -f -s - 2>/dev/null
xattr -cr "$W/root"; codesign -f -s - "$W/root/$ND.app" 2>/dev/null; codesign --verify --deep --strict "$W/root/$ND.app"
# 설치가 끝나면 앱을 바로 열어 설정 화면을 보여 준다(대시보드 열기 / 처음부터 다시 시작 가운데 고른다)
cat > "$W/scripts/postinstall" <<'P'
#!/bin/sh
APP="$2/글결 스튜디오 v2.app"
# 다시 설치할 때 예전 판이 켜져 있으면 끈다. 그대로 두면 새로 깔아도 예전 프로그램이 계속 돈다
if [ -n "$USER" ] && [ "$USER" != root ]; then
  /usr/bin/pkill -U "$USER" -x KeulgyeolStudio 2>/dev/null
  /usr/bin/pkill -U "$USER" -f "v2.app/Contents/Resources/helper/helper.py" 2>/dev/null
  sleep 1
fi
if [ "$(id -u)" = 0 ] && [ -n "$USER" ] && [ "$USER" != root ]; then
  /bin/launchctl asuser "$(id -u "$USER")" /usr/bin/sudo -u "$USER" /usr/bin/open "$APP" --args setup || true
else
  /usr/bin/open "$APP" --args setup || true
fi
exit 0
P
chmod +x "$W/scripts/postinstall"
pkgbuild --analyze --root "$W/root" "$W/c.plist" >/dev/null; /usr/libexec/PlistBuddy -c "Set :0:BundleIsRelocatable false" "$W/c.plist"
pkgbuild --root "$W/root" --component-plist "$W/c.plist" --scripts "$W/scripts" --identifier kr.geulgyeol.studio --version $VER --install-location /Applications "$W/app.pkg" >/dev/null
cat > "$W/res/welcome.html" <<P
<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font:14px -apple-system;line-height:1.7"><p><b>글결 스튜디오 v2</b>를 설치합니다. 세명고 이동진 제작</p><p>설치가 끝나면 글결 스튜디오가 열리고, 처음 한 번 구글 설정을 안내합니다.</p><p><b>중요: AI 피드백과 채점은 참고용입니다.</b> 반드시 교사가 학생의 글을 직접 읽고 확인한 뒤 사용하세요.</p><p>관리자 암호가 없는 컴퓨터에서는 다음 화면에서 [나만을 위해 설치]를 고르세요.</p></body></html>
P
cat > "$W/res/done.html" <<P
<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font:14px -apple-system;line-height:1.7"><p>설치를 마쳤습니다. 브라우저에 처음 설정 화면이 열립니다.</p><p>다음부터는 Launchpad나 Spotlight에서 <b>글결</b>을 찾아 여세요. Dock의 아이콘을 오른쪽 클릭해 [옵션] &gt; [Dock에 유지]를 눌러 두면 편합니다.</p></body></html>
P
cat > "$W/d.xml" <<P
<?xml version="1.0" encoding="utf-8"?><installer-gui-script minSpecVersion="2"><title>$NAME</title><welcome file="welcome.html" mime-type="text/html"/><conclusion file="done.html" mime-type="text/html"/><options customize="never" require-scripts="false" hostArchitectures="arm64,x86_64"/><domains enable_anywhere="false" enable_currentUserHome="true" enable_localSystem="true"/><volume-check><allowed-os-versions><os-version min="12.0"/></allowed-os-versions></volume-check><choices-outline><line choice="a"/></choices-outline><choice id="a"><pkg-ref id="kr.geulgyeol.studio"/></choice><pkg-ref id="kr.geulgyeol.studio" version="$VER">app.pkg</pkg-ref></installer-gui-script>
P
productbuild --distribution "$W/d.xml" --resources "$W/res" --package-path "$W" "$N/설치파일/글결 스튜디오 v2 (맥).pkg" >/dev/null
du -sh "$W/root/$ND.app" "$N/설치파일/글결 스튜디오 v2 (맥).pkg"
find "$R/python" -name '*.so' | while read f; do if otool -L "$f" | grep -q '/Library/Frameworks/Python'; then echo "바깥 파일에 기댐: ${f:t}"; fi; done
echo 끝
