/**
 * 구글 문서 AI·붙여넣기 글쓰기 점검기 v2.1
 *
 * 주요 기능:
 * 1. 교사가 과제명과 복수의 글쓰기 문제(문항 1, 2, 3...)를 설정해 링크를 생성하면 내 Google Drive에:
 *    <과제명>/
 *      ├── 학생 문서/                  (학생별 Google 문서 자동 생성·자동 저장)
 *      └── [점검 결과] <과제명>        (명단·점검요약 + 붙여넣기·이탈 상세로그 스프레드시트)
 *    가 자동으로 만들어지고 학생용 웹앱 링크가 발급됩니다.
 *
 * 2. 학생이 링크에서 학번·이름·비밀번호를 입력해 문서를 열고 [▶ 글쓰기 시작]을 누르면:
 *    - 즉시 전체화면 집중 모드로 진입하며, [나가기] 버튼을 누르기 전까지 전체화면 해제나 다른 창 전환 시
 *      화면이 잠기고 이탈 기록이 교사 대시보드에 실시간 전송됩니다.
 *    - 문항별 작성 내용은 교사의 Google Drive(학생별 Google Docs + 점검 스프레드시트)에 실시간 자동 저장됩니다.
 */

// ─────────────────────────────────────────────────────────
// 상수 정의
// ─────────────────────────────────────────────────────────

// 구글 쪽 프로그램의 버전. 설치 파일의 버전과 함께 올린다
const APP_VERSION = '2.3.4';
const PROP_HMAC_SECRET = 'HMAC_SECRET_V2';
const PROP_TEACHER_PIN = 'TEACHER_PIN_V2';
const PROP_WEBAPP_BASE_URL = 'WEBAPP_BASE_URL_V2';
const PROP_WEBAPP_VERIFIED_PAIR = 'WEBAPP_VERIFIED_PAIR_V1';
const PROP_DEAD_SERVICE_URL = 'DEAD_SERVICE_URL_V1';
const PROP_ACTIVE_AID = 'ACTIVE_ASSIGNMENT_ID_V2';
const PROP_ASSIGNMENT_IDS = 'ASSIGNMENT_IDS_V2';
const PROP_ASSIGNMENT_PREFIX = 'ASSIGNMENT_ITEM_';
const PROP_SHARE_FILE_ID = 'SHARE_TEMPLATE_FILE_ID_V12';
const PROP_ROOT_DASH_HTML_ID = 'ROOT_DASH_HTML_ID_V1';
const PROP_SHEET_THEME_VER = 'SHEET_THEME_WONGOJI_VER';
const CURRENT_SHEET_THEME_VER = 'WONGOJI_V3';

const MASTER_ASSIGNMENTS_TAB = '과제목록';
const SUMMARY_TAB = '점검요약_명단';
const PASTE_LOG_TAB = '붙여넣기_상세로그';
const RAW_DATA_TAB = '_학생데이터';

const SUMMARY_HEADER_ROW = 3;
const SUMMARY_DATA_START_ROW = 4;

// 미색 원고지 스프레드시트 테마 팔레트
const WONGOJI_SHEET_BG = '#FAF6EC';
const WONGOJI_PAPER_BG = '#FFFDF9';
const WONGOJI_BANNER_BG = '#F3ECE0';
const WONGOJI_HEADER_BG = '#9E4726';
const WONGOJI_LOG_HEADER_BG = '#85381C';
const WONGOJI_BORDER = '#DFD3BE';
const WONGOJI_ACCENT = '#9E4726';
const WONGOJI_INK = '#2B251F';
const WONGOJI_MUTED = '#6E6253';

// _학생데이터 컬럼 인덱스 (1-based, v2.0 21컬럼 시트와 100% 하위 호환)
const DCOL_KEY = 1;
const DCOL_GRADE = 2;
const DCOL_CLASS = 3;
const DCOL_NUMBER = 4;
const DCOL_NAME = 5;
const DCOL_PASSWORD = 6;
const DCOL_REG_AT = 7;
const DCOL_DOC_ID = 8;
const DCOL_DOC_URL = 9;
const DCOL_STARTED = 10;
const DCOL_ACTIVE_SEC = 11;
const DCOL_EXT_PASTE_CNT = 12;
const DCOL_EXT_PASTE_CHARS = 13;
const DCOL_INT_PASTE_CNT = 14;
const DCOL_BLK_PASTE_CNT = 15;
const DCOL_BLUR_CNT = 16;
const DCOL_AWAY_SEC = 17;
const DCOL_SAVED_AT = 18;
const DCOL_CHAR_CNT = 19;
const DCOL_CONTENT = 20;
const DCOL_EVENTS_JSON = 21;
const DCOL_ANSWERS_JSON = 22;
const DCOL_TOTAL = 22;
// 저장 번호. '번호|편집 창|그 창에서 몇 번째 저장' 꼴로 남겨 늦게 온 옛 글이 새 글을 덮지 않게 한다
const DCOL_REV = 23;
const ANSWERS_MAX = 44000;

// ─────────────────────────────────────────────────────────
// 1. 스프레드시트 상단 메뉴
// ─────────────────────────────────────────────────────────

/** 시트 메뉴와 안내 탭의 다른 언어 문구. 시트는 앱에서 고른 언어를 알 수 없으므로 구글 계정의 언어를 따른다. */
const SHEET_I18N = {
  en: { tab: 'Guide (English)', menu: ['Keulgyeol Studio', '📊 Dashboard · assignments', '🔗 Show current assignment link', '✏️ Allow writing (current assignment)', '🔒 Lock writing (current assignment)', '🎁 Make a copy to share with other teachers', '🔑 Set or reset the teacher password', '🏠 Show my dashboard address', '⬆️ Check for updates'], lines: [
    'Keulgyeol Studio v2 — 1-minute first setup for teachers (made by Lee Dongjin, Semyeong High School)',
    'Once this file is copied to your own Drive, do the three steps below just once. After that you can create assignments without limit.',
    '',
    '01. In the top menu, click [Extensions] → [Apps Script].',
    '02. At the top right, click [Deploy] → [New deployment], set it as below, then click [Deploy].',
    '    • Select type (gear icon on the left): [Web app]',
    '    • Execute as: [Me]',
    '    • Who has access: [Anyone]  (required: it must be Anyone)',
    '    ※ When asked for permission: choose your account → in the red box click the underlined [Go to 글결 스튜디오 v2 (unsafe)] (the name is shown in Korean) → [Allow]. If you see [Advanced], click it first.',
    '03. In the finished window, click [Copy] next to [Web app URL], then open that URL to see the teacher dashboard.',
    '    • Set a dashboard password, then paste the Web app URL (.../exec) once into the address box at the top and save. Done!',
    '    • (Or reload this sheet and open the dashboard from the menu at the right end of the top menu bar.)',
    '',
    'After this first deployment you never need to open Apps Script again.',
    'In the teacher dashboard, [New assignment] creates the folder, student documents, review sheet, student link and QR code in your Drive.',
    '',
    '[Important] AI feedback and scoring are for reference only. The teacher must read and check each student\'s writing before using them.'] },
  ja: { tab: 'ガイド (日本語)', menu: ['Keulgyeol Studio', '📊 ダッシュボード · 課題の管理', '🔗 現在の課題リンクを見る', '✏️ 現在の課題の作成を許可', '🔒 現在の課題の作成をロック', '🎁 他の先生に配る共有用コピーを作る', '🔑 教師用パスワードの設定・リセット', '🏠 自分のダッシュボードのアドレスを見る', '⬆️ アップデートを確認'], lines: [
    'Keulgyeol Studio v2 — 先生用 はじめの1分設定ガイド (セミョン高校 イ・ドンジン制作)',
    'このファイルのコピーを自分のドライブに作ったら、下の3ステップを一度だけ行ってください。その後は課題をいくつでも作れます。',
    '',
    '01. 上のメニューで [拡張機能] → [Apps Script] をクリックします。',
    '02. 右上の [デプロイ] → [新しいデプロイ] を押し、下のように設定して [デプロイ] を押します。',
    '    • 種類の選択(左の歯車アイコン): [ウェブアプリ]',
    '    • 次のユーザーとして実行: [自分]',
    '    • アクセスできるユーザー: [全員]  (必須: 必ず全員にします)',
    '    ※ 権限の確認が出たら: アカウントを選ぶ → 赤い枠の中の下線付き [글결 스튜디오 v2(安全ではないページ)に移動] (名前は韓国語で表示されます) → [許可]。[詳細] が見えたら先に押します。',
    '03. 完了画面の [ウェブアプリ URL] の横の [コピー] を押し、その URL を開いて教師用ダッシュボードを表示します。',
    '    • ダッシュボードのパスワードを設定し、上のアドレス欄にコピーした URL(.../exec) を一度だけ貼り付けて保存すれば完了です。',
    '    • (または、このシートを再読み込みして、上のメニューバーの右端のメニューからダッシュボードを開いても構いません。)',
    '',
    '最初の1回のデプロイが終われば、Apps Script を開く必要はもうありません。',
    '教師用ダッシュボードで [新しい課題] を押すだけで、課題フォルダ・生徒の文書・点検シート・生徒用リンクと QR がドライブに自動で作られます。',
    '',
    '[重要] AI のフィードバックと採点は参考用です。必ず教師が生徒の文章を直接読んで確認してから使ってください。'] },
  de: { tab: 'Anleitung (Deutsch)', menu: ['Keulgyeol Studio', '📊 Dashboard · Aufgaben verwalten', '🔗 Link der aktuellen Aufgabe anzeigen', '✏️ Schreiben freigeben (aktuelle Aufgabe)', '🔒 Schreiben sperren (aktuelle Aufgabe)', '🎁 Kopie zum Weitergeben an Kolleg:innen erstellen', '🔑 Passwort für Lehrkräfte setzen oder zurücksetzen', '🏠 Meine Dashboard-Adresse anzeigen', '⬆️ Nach Updates suchen'], lines: [
    'Keulgyeol Studio v2 — Ersteinrichtung in 1 Minute für Lehrkräfte (erstellt von Lee Dongjin, Semyeong High School)',
    'Wenn Sie diese Datei in Ihr eigenes Drive kopiert haben, führen Sie die drei Schritte unten nur einmal aus. Danach können Sie beliebig viele Aufgaben anlegen.',
    '',
    '01. Klicken Sie im oberen Menü auf [Erweiterungen] → [Apps Script].',
    '02. Klicken Sie oben rechts auf [Bereitstellen] → [Neue Bereitstellung], stellen Sie alles wie unten ein und klicken Sie auf [Bereitstellen].',
    '    • Typ auswählen (Zahnrad links): [Web-App]',
    '    • Ausführen als: [Ich]',
    '    • Zugriff: [Jeder]  (Pflicht: unbedingt Jeder)',
    '    ※ Bei der Berechtigungsabfrage: Konto wählen → im roten Kasten den unterstrichenen Link [Zu 글결 스튜디오 v2 (unsicher)] anklicken (der Name erscheint auf Koreanisch) → [Zulassen]. Falls [Erweitert] erscheint, zuerst darauf klicken.',
    '03. Klicken Sie im Abschlussfenster neben [Web-App-URL] auf [Kopieren] und öffnen Sie diese URL, um das Dashboard zu sehen.',
    '    • Legen Sie ein Dashboard-Passwort fest, fügen Sie die Web-App-URL (.../exec) einmal oben in das Adressfeld ein und speichern Sie. Fertig!',
    '    • (Oder laden Sie diese Tabelle neu und öffnen Sie das Dashboard über das Menü ganz rechts in der oberen Menüleiste.)',
    '',
    'Nach dieser ersten Bereitstellung müssen Sie Apps Script nie wieder öffnen.',
    'Im Dashboard erzeugt [Neue Aufgabe] automatisch Ordner, Schülerdokumente, Kontrolltabelle sowie Link und QR-Code in Ihrem Drive.',
    '',
    '[Wichtig] KI-Feedback und Bewertung dienen nur als Orientierung. Die Lehrkraft muss jeden Text selbst lesen und prüfen, bevor sie verwendet werden.'] },
  zh: { tab: '指南 (中文)', menu: ['Keulgyeol Studio', '📊 控制台 · 作业管理', '🔗 查看当前作业链接', '✏️ 允许写作(当前作业)', '🔒 锁定写作(当前作业)', '🎁 制作分享给其他教师的副本', '🔑 设置或重置教师密码', '🏠 查看我的控制台地址', '⬆️ 检查更新'], lines: [
    'Keulgyeol Studio v2 — 教师初次设置指南(1分钟) (世明高中 李东镇 制作)',
    '把本文件的副本保存到自己的云端硬盘后，只需完成下面三步一次，之后即可无限创建作业。',
    '',
    '01. 在顶部菜单点击 [扩展程序] → [Apps Script]。',
    '02. 点击右上角 [部署] → [新建部署]，按下面设置后点击 [部署]。',
    '    • 选择类型(左侧齿轮图标): [Web 应用]',
    '    • 执行身份: [我]',
    '    • 有权访问的用户: [任何人]  (必须选择任何人)',
    '    ※ 出现授权窗口时: 选择账号 → 点击红框内带下划线的 [转到 글결 스튜디오 v2(不安全)] (名称以韩语显示) → [允许]。如果看到 [高级]，请先点击它。',
    '03. 在完成窗口中点击 [Web 应用网址] 旁的 [复制]，然后打开该网址进入教师控制台。',
    '    • 设置控制台密码后，把复制的网址(.../exec)粘贴到顶部地址栏并保存一次即可。',
    '    • (也可以刷新本表格，从顶部菜单栏最右侧的菜单打开控制台。)',
    '',
    '完成首次部署后，无需再打开 Apps Script。',
    '在教师控制台点击 [新建作业]，作业文件夹、学生文档、检查表、学生链接和二维码会自动创建在您的云端硬盘中。',
    '',
    '[重要] AI 反馈和评分仅供参考。教师必须亲自阅读并确认学生的文章后再使用。'] }
};
// 틀(Shell.js)이 시트 메뉴에서 띄우는 안내 창의 번역. 틀은 사본에 고정되므로 번역은 여기(묶음)에 둔다.
const SHELL_I18N = {
  en: {"새 버전을 확인하지 못했습니다": "Could not check for a new version", "가장 새 버전입니다": "You have the newest version", "지금 버전 {0}": "Current version {0}", "새 버전이 있습니다": "A new version is available", "지금 버전 {0} → 새 버전 {1}": "Current version {0} → new version {1}", "지금 업데이트할까요? 과제와 학생 글은 그대로 남습니다.": "Update now? Assignments and student writing stay as they are.", "수업 중이 아닐 때 하는 것이 좋습니다.": "It is best to update when no class is in session.", "업데이트했습니다": "Updated", "버전 {0}": "Version {0}", "열려 있는 대시보드는 새로 고쳐 주세요.": "Please refresh any open dashboard.", "업데이트하지 못했습니다": "Could not update", "프로그램은 전과 같이 쓸 수 있습니다.": "You can keep using the program as before.", "처음 프로그램으로 되돌릴까요?": "Go back to the original program?", "받아 둔 업데이트를 지우고, 이 사본을 만들 때 들어 있던 프로그램으로 돌아갑니다.": "This removes the downloaded update and returns to the program that came with this copy.", "과제와 학생 글은 그대로 남습니다.": "Assignments and student writing stay as they are.", "되돌렸습니다": "Restored", "새 프로그램을 받지 못했습니다. 인터넷 연결을 확인하고 잠시 뒤 다시 눌러 주세요.": "Could not download the new program. Check the internet connection and try again in a moment.", "받은 프로그램이 온전하지 않습니다.": "The downloaded program is incomplete.", "받은 프로그램이 너무 커서 넣지 못했습니다.": "The downloaded program is too large to install.", "이 버전은 새 사본에서만 쓸 수 있습니다. 설치 프로그램의 [처음 설정]으로 새 사본을 만들어 주세요.": "This version only works in a new copy. Make a new copy with [First setup] in the installed program.", "다른 업데이트가 진행 중입니다. 잠시 뒤 다시 눌러 주세요.": "Another update is in progress. Please try again in a moment.", "되돌릴 이전 버전이 없습니다.": "There is no previous version to go back to."},
  ja: {"새 버전을 확인하지 못했습니다": "新しいバージョンを確認できませんでした", "가장 새 버전입니다": "最新のバージョンです", "지금 버전 {0}": "現在のバージョン {0}", "새 버전이 있습니다": "新しいバージョンがあります", "지금 버전 {0} → 새 버전 {1}": "現在のバージョン {0} → 新しいバージョン {1}", "지금 업데이트할까요? 과제와 학생 글은 그대로 남습니다.": "今アップデートしますか？課題と生徒の文章はそのまま残ります。", "수업 중이 아닐 때 하는 것이 좋습니다.": "授業中でないときに行うことをおすすめします。", "업데이트했습니다": "アップデートしました", "버전 {0}": "バージョン {0}", "열려 있는 대시보드는 새로 고쳐 주세요.": "開いているダッシュボードは再読み込みしてください。", "업데이트하지 못했습니다": "アップデートできませんでした", "프로그램은 전과 같이 쓸 수 있습니다.": "プログラムはこれまでどおり使えます。", "처음 프로그램으로 되돌릴까요?": "最初のプログラムに戻しますか？", "받아 둔 업데이트를 지우고, 이 사본을 만들 때 들어 있던 프로그램으로 돌아갑니다.": "受け取ったアップデートを消し、このコピーを作ったときに入っていたプログラムに戻ります。", "과제와 학생 글은 그대로 남습니다.": "課題と生徒の文章はそのまま残ります。", "되돌렸습니다": "元に戻しました", "새 프로그램을 받지 못했습니다. 인터넷 연결을 확인하고 잠시 뒤 다시 눌러 주세요.": "新しいプログラムを受け取れませんでした。インターネット接続を確認し、しばらくしてからもう一度押してください。", "받은 프로그램이 온전하지 않습니다.": "受け取ったプログラムが不完全です。", "받은 프로그램이 너무 커서 넣지 못했습니다.": "受け取ったプログラムが大きすぎて入れられませんでした。", "이 버전은 새 사본에서만 쓸 수 있습니다. 설치 프로그램의 [처음 설정]으로 새 사본을 만들어 주세요.": "このバージョンは新しいコピーでのみ使えます。インストールしたプログラムの［初期設定］で新しいコピーを作ってください。", "다른 업데이트가 진행 중입니다. 잠시 뒤 다시 눌러 주세요.": "別のアップデートが進行中です。しばらくしてからもう一度押してください。", "되돌릴 이전 버전이 없습니다.": "戻せる前のバージョンがありません。"},
  de: {"새 버전을 확인하지 못했습니다": "Neue Version konnte nicht geprüft werden", "가장 새 버전입니다": "Sie haben die neueste Version", "지금 버전 {0}": "Aktuelle Version {0}", "새 버전이 있습니다": "Eine neue Version ist verfügbar", "지금 버전 {0} → 새 버전 {1}": "Aktuelle Version {0} → neue Version {1}", "지금 업데이트할까요? 과제와 학생 글은 그대로 남습니다.": "Jetzt aktualisieren? Aufgaben und Schülertexte bleiben erhalten.", "수업 중이 아닐 때 하는 것이 좋습니다.": "Am besten außerhalb des Unterrichts aktualisieren.", "업데이트했습니다": "Aktualisiert", "버전 {0}": "Version {0}", "열려 있는 대시보드는 새로 고쳐 주세요.": "Bitte laden Sie geöffnete Dashboards neu.", "업데이트하지 못했습니다": "Aktualisierung fehlgeschlagen", "프로그램은 전과 같이 쓸 수 있습니다.": "Sie können das Programm wie bisher verwenden.", "처음 프로그램으로 되돌릴까요?": "Zum ursprünglichen Programm zurückkehren?", "받아 둔 업데이트를 지우고, 이 사본을 만들 때 들어 있던 프로그램으로 돌아갑니다.": "Das heruntergeladene Update wird entfernt und das Programm dieser Kopie wiederhergestellt.", "과제와 학생 글은 그대로 남습니다.": "Aufgaben und Schülertexte bleiben erhalten.", "되돌렸습니다": "Wiederhergestellt", "새 프로그램을 받지 못했습니다. 인터넷 연결을 확인하고 잠시 뒤 다시 눌러 주세요.": "Das neue Programm konnte nicht geladen werden. Prüfen Sie die Internetverbindung und versuchen Sie es gleich noch einmal.", "받은 프로그램이 온전하지 않습니다.": "Das heruntergeladene Programm ist unvollständig.", "받은 프로그램이 너무 커서 넣지 못했습니다.": "Das heruntergeladene Programm ist zu groß für die Installation.", "이 버전은 새 사본에서만 쓸 수 있습니다. 설치 프로그램의 [처음 설정]으로 새 사본을 만들어 주세요.": "Diese Version funktioniert nur in einer neuen Kopie. Erstellen Sie mit [Ersteinrichtung] im installierten Programm eine neue Kopie.", "다른 업데이트가 진행 중입니다. 잠시 뒤 다시 눌러 주세요.": "Ein anderes Update läuft gerade. Bitte versuchen Sie es gleich noch einmal.", "되돌릴 이전 버전이 없습니다.": "Es gibt keine vorherige Version."},
  zh: {"새 버전을 확인하지 못했습니다": "无法检查新版本", "가장 새 버전입니다": "已是最新版本", "지금 버전 {0}": "当前版本 {0}", "새 버전이 있습니다": "有新版本", "지금 버전 {0} → 새 버전 {1}": "当前版本 {0} → 新版本 {1}", "지금 업데이트할까요? 과제와 학생 글은 그대로 남습니다.": "现在更新吗？作业和学生的文章会原样保留。", "수업 중이 아닐 때 하는 것이 좋습니다.": "建议在没有课的时候更新。", "업데이트했습니다": "已更新", "버전 {0}": "版本 {0}", "열려 있는 대시보드는 새로 고쳐 주세요.": "请刷新已打开的控制台。", "업데이트하지 못했습니다": "更新失败", "프로그램은 전과 같이 쓸 수 있습니다.": "程序仍可照常使用。", "처음 프로그램으로 되돌릴까요?": "要恢复到最初的程序吗？", "받아 둔 업데이트를 지우고, 이 사본을 만들 때 들어 있던 프로그램으로 돌아갑니다.": "将删除已下载的更新，并恢复到制作此副本时自带的程序。", "과제와 학생 글은 그대로 남습니다.": "作业和学生的文章会原样保留。", "되돌렸습니다": "已恢复", "새 프로그램을 받지 못했습니다. 인터넷 연결을 확인하고 잠시 뒤 다시 눌러 주세요.": "无法下载新程序。请检查网络连接，稍后再试。", "받은 프로그램이 온전하지 않습니다.": "下载的程序不完整。", "받은 프로그램이 너무 커서 넣지 못했습니다.": "下载的程序过大，无法安装。", "이 버전은 새 사본에서만 쓸 수 있습니다. 설치 프로그램의 [처음 설정]으로 새 사본을 만들어 주세요.": "此版本只能在新副本中使用。请用安装程序的［初次设置］制作新副本。", "다른 업데이트가 진행 중입니다. 잠시 뒤 다시 눌러 주세요.": "另一项更新正在进行。请稍后再试。", "되돌릴 이전 버전이 없습니다.": "没有可恢复的上一个版本。"},
};
function ggShellText_(s) {
  const l = sheetLang_();
  return (l !== 'ko' && SHELL_I18N[l] && SHELL_I18N[l][s]) || s;
}

const GUIDE_TAB_KO = '처음 사용 안내 (1분 설정)';

function sheetLang_() {
  try {      // 설치 앱이 사본 이름 끝에 붙여 준 언어 표시([ja] 등)가 있으면 그것을 따른다
    const m = /\[(en|ja|de|zh)\]/.exec(SpreadsheetApp.getActiveSpreadsheet().getName());
    if (m) return m[1];
  } catch (e) {}
  try {
    const l = String(Session.getActiveUserLocale() || '').toLowerCase().substring(0, 2);
    return SHEET_I18N[l] ? l : 'ko';
  } catch (e) { return 'ko'; }
}

function onOpen(e) {
  try {
    const lang = sheetLang_(), m = lang === 'ko' ? null : SHEET_I18N[lang].menu;
    SpreadsheetApp.getUi()
      .createMenu(m ? m[0] : '글쓰기 점검 관리')
      .addItem(m ? m[1] : '📊 점검 대시보드 · 과제/문제 관리', 'showDashboardModal')
      .addItem(m ? m[2] : '🔗 현재 과제 링크 보기', 'showActiveLinksDialog')
      .addItem(m && m[7] ? m[7] : '🏠 내 대시보드 주소 보기', 'showMyDashboardAddress')
      .addSeparator()
      .addItem(m ? m[3] : '✏️ 현재 과제 작성 허용', 'allowWritingFromMenu')
      .addItem(m ? m[4] : '🔒 현재 과제 작성 잠금', 'lockWritingFromMenu')
      .addSeparator()
      .addItem(m ? m[5] : '🎁 다른 선생님 공유용 배포판 만들기', 'createShareableCopyFromMenu')
      .addItem(m ? m[6] : '🔑 교사용 웹 비밀번호 설정·초기화', 'resetTeacherPinFromMenu')
      .addSeparator()
      .addItem(m && m[8] ? m[8] : '⬆️ 업데이트 확인', 'ggMenuUpdate')
      .addToUi();
    // 안내 탭이 있는 파일(공유용 사본과 그 사본)에는 다른 언어 안내 탭을 붙이고, 계정 언어의 탭을 먼저 보여 준다
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss && ss.getSheetByName(GUIDE_TAB_KO)) {
      addGuideTabs_(ss);
      if (lang !== 'ko' && ss.getSheetByName(SHEET_I18N[lang].tab)) ss.setActiveSheet(ss.getSheetByName(SHEET_I18N[lang].tab));
    }
  } catch (err) {
    console.log('onOpen 무시: ' + err);
  }
}

/** 한국어 안내 탭 옆에 영어·일본어·독일어·중국어 안내 탭을 만든다. 이미 있으면 제목 줄만 맞춘다. */
function addGuideTabs_(ss) {
  Object.keys(SHEET_I18N).forEach(function(lang) {
    const t = SHEET_I18N[lang];
    const old = ss.getSheetByName(t.tab);
    if (old) {      // 이름이 바뀌었으면 제목 줄만 새것으로 고친다
      if (old.getRange('B2').getValue() !== t.lines[0]) old.getRange('B2').setValue(t.lines[0]);
      return;
    }
    const sh = ss.insertSheet(t.tab, ss.getNumSheets());
    styleGuideSheet_(sh, t.lines.map(function(x) { return ['', x]; }));
  });
  // 모든 안내 탭 맨 위에 언어 고르는 줄을 둔다. 누르면 그 언어의 탭으로 간다
  const tabs = [['한국어', GUIDE_TAB_KO]].concat(Object.keys(SHEET_I18N).map(function(l) { return [{ en: 'English', ja: '日本語', de: 'Deutsch', zh: '中文' }[l], SHEET_I18N[l].tab]; }))
    .map(function(t) { return [t[0], ss.getSheetByName(t[1])]; }).filter(function(t) { return t[1]; });
  const text = tabs.map(function(t) { return t[0]; }).join('   |   ');
  tabs.forEach(function(me) {
    const cell = me[1].getRange('B1');
    if (cell.getValue() === text) return;
    const b = SpreadsheetApp.newRichTextValue().setText(text);
    let at = 0;
    tabs.forEach(function(t) { b.setLinkUrl(at, at + t[0].length, '#gid=' + t[1].getSheetId()); at += t[0].length + 7; });
    cell.setRichTextValue(b.build()).setFontSize(11).setHorizontalAlignment('right');
  });
}

function styleGuideSheet_(guideSheet, lines) {
  guideSheet.setTabColor(WONGOJI_HEADER_BG);
  guideSheet.setColumnWidth(1, 32);
  guideSheet.setColumnWidth(2, 760);
  guideSheet.setColumnWidth(3, 32);
  guideSheet.getRange(1, 1, 22, 3).setBackground(WONGOJI_SHEET_BG).setFontColor(WONGOJI_INK);
  guideSheet.getRange(2, 1, lines.length, 2).setValues(lines);
  guideSheet.getRange('B2').setFontSize(15).setFontWeight('bold').setFontColor(WONGOJI_ACCENT);
  guideSheet.getRange('B3').setFontSize(11).setFontColor(WONGOJI_MUTED);
  guideSheet.getRange('B5:B13')
    .setFontSize(11)
    .setBackground(WONGOJI_PAPER_BG)
    .setBorder(true, true, true, true, false, false, WONGOJI_BORDER, SpreadsheetApp.BorderStyle.SOLID);
  guideSheet.getRange('B5').setFontWeight('bold');
  guideSheet.getRange('B6').setFontWeight('bold');
  guideSheet.getRange('B9').setFontColor('#A63A2B').setFontWeight('bold');
  guideSheet.getRange('B11').setFontWeight('bold');
  guideSheet.getRange('B15:B16').setFontSize(11).setFontWeight('bold').setFontColor('#276749');
  guideSheet.getRange('B18').setFontSize(12).setFontWeight('bold').setFontColor('#A63A2B').setBackground('#FBEAE7');
  guideSheet.getRange('B2:B18').setWrap(true);
}

function createShareableCopyFromMenu() {
  const ui = SpreadsheetApp.getUi();
  const res = ensureShareableTemplate_(false);
  if (res.error) {
    ui.alert('오류', res.error, ui.ButtonSet.OK);
    return;
  }
  const targetUrl = res.sharePageUrl || res.copyLink;
  const html = HtmlService.createHtmlOutput(
    '<div style="font-family:-apple-system,\'Noto Sans KR\',sans-serif;padding:22px;background:#faf6ec;color:#2b251f;line-height:1.6;border-top:3px solid #b85c38;">' +
    '<h3 style="margin:0 0 8px;color:#2b251f;">동료 선생님 전달용 안내 페이지 링크</h3>' +
    '<p style="margin:0 0 14px;font-size:13px;color:#5e5448;">아래 링크를 동료 선생님께 보내주시면, 간단한 사용 설명과 함께 <b>[사본 만들기]</b> 버튼이 있는 안내 페이지가 열립니다.</p>' +
    '<input id="cpUrl" readonly value="' + escapeHtml_(targetUrl) + '" onclick="this.select()" ' +
    'style="width:100%;padding:10px;background:#fffdf9;border:1.5px solid #c8baa2;border-radius:6px;font-family:monospace;font-size:13px;color:#2b251f;box-sizing:border-box;margin-bottom:12px;">' +
    '<div style="display:flex;gap:8px;">' +
    '<button onclick="var e=document.getElementById(\'cpUrl\');e.select();document.execCommand(\'copy\');document.getElementById(\'m\').style.display=\'block\';" style="background:#a84e2e;color:#fff;border:none;padding:9px 16px;border-radius:6px;cursor:pointer;font-weight:700;">링크 복사</button>' +
    '<button onclick="google.script.host.close()" style="margin-left:auto;background:#fffdf9;color:#2b251f;border:1px solid #c8baa2;padding:9px 14px;border-radius:6px;cursor:pointer;">닫기</button>' +
    '</div>' +
    '<div id="m" style="display:none;margin-top:10px;color:#276749;font-size:13px;font-weight:600;">복사되었습니다. 메신저로 바로 전달하시면 됩니다.</div>' +
    '</div>'
  ).setWidth(560).setHeight(275);
  ui.showModalDialog(html, '다른 선생님 공유용 링크');
}

function showDashboardModal() {
  const boot = {
    fromSheetModal: true,
    appVersion: APP_VERSION,
    hasPin: !!getTeacherPin_(),
    autoTeacherToken: createTeacherToken_(),
    initialAid: getActiveAid_() || '',
    webAppBaseUrl: resolveWebAppBaseUrl_('')
  };
  const tpl = HtmlService.createTemplateFromFile('dashboard');
  tpl.i18n = i18nTag_(uiLang_(typeof params === 'undefined' ? null : params));
  tpl.bootJson = safeJsonForHtml_(boot);
  const html = tpl.evaluate()
    .setWidth(1180)
    .setHeight(800);
  SpreadsheetApp.getUi().showModalDialog(html, '글결 스튜디오 v2 — 교사용 점검 대시보드');
}

/** 컴퓨터를 바꾸었을 때 설치 프로그램에 붙여넣을 주소를 보여 준다. */
function showMyDashboardAddress() {
  const ui = SpreadsheetApp.getUi();
  const base = resolveWebAppBaseUrl_('');
  if (!base) {
    ui.alert('아직 대시보드 주소가 없습니다', '이 사본을 아직 배포하지 않았거나 주소를 등록하지 않았습니다. 설치 프로그램의 [처음 설정] 안내에 따라 배포해 주세요.', ui.ButtonSet.OK);
    return;
  }
  const html = HtmlService.createHtmlOutput(
    '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Noto Sans KR\',sans-serif;padding:22px;background:#faf6ec;color:#2b251f;line-height:1.6;border-top:3px solid #b85c38;">' +
    '<p style="margin:0 0 12px;font-size:13.5px;">컴퓨터를 바꾸었거나 다시 설치했다면, 이 주소를 설치 프로그램의 [전에 쓰던 대시보드 다시 연결하기]에 붙여넣으세요.</p>' +
    '<input id="u" readonly value="' + escapeHtml_(base) + '" onclick="this.select()" style="width:100%;padding:10px;background:#fffdf9;border:1.5px solid #b85c38;border-radius:6px;font-family:monospace;font-size:13px;color:#2b251f;box-sizing:border-box;">' +
    '<div style="display:flex;gap:8px;align-items:center;margin-top:12px;">' +
    '<button onclick="var e=document.getElementById(\'u\');e.select();document.execCommand(\'copy\');document.getElementById(\'m\').style.display=\'inline\';" style="background:#a84e2e;color:#fff;border:none;padding:9px 15px;border-radius:6px;cursor:pointer;font-weight:600;">주소 복사</button>' +
    '<a href="' + escapeHtml_(base + '?mode=teacher') + '" target="_blank" style="background:#fffdf9;color:#2b251f;border:1px solid #c8baa2;text-decoration:none;padding:9px 14px;border-radius:6px;font-size:13px;font-weight:600;">대시보드 열기</a>' +
    '<span id="m" style="display:none;color:#276749;font-size:13px;font-weight:600;">복사했습니다.</span>' +
    '<button onclick="google.script.host.close()" style="margin-left:auto;background:#fffdf9;color:#2b251f;border:1px solid #c8baa2;padding:9px 14px;border-radius:6px;cursor:pointer;">닫기</button>' +
    '</div><p style="margin:12px 0 0;font-size:12px;color:#6e6253;">버전 ' + APP_VERSION + '</p></div>'
  ).setWidth(560).setHeight(250);
  ui.showModalDialog(html, '내 대시보드 주소');
}

function showActiveLinksDialog() {
  const ui = SpreadsheetApp.getUi();
  const aid = getActiveAid_();
  if (!aid) {
    ui.alert(
      '아직 생성된 과제가 없습니다',
      '메뉴 [글쓰기 점검 관리] → [📊 점검 대시보드 · 과제/문제 관리]에서 첫 과제를 생성해 주세요.',
      ui.ButtonSet.OK
    );
    return;
  }
  const assignment = getAssignmentById_(aid);
  if (!assignment) {
    ui.alert('과제 정보를 찾을 수 없습니다.');
    return;
  }
  const links = buildAssignmentLinks_(assignment, '');
  const html = HtmlService.createHtmlOutput(
    '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Noto Sans KR\',sans-serif;padding:22px;background:#faf6ec;color:#2b251f;line-height:1.6;border-top:3px solid #b85c38;">' +
    '<h3 style="margin:0 0 6px;font-size:18px;color:#2b251f;">' + escapeHtml_(assignment.name) + '</h3>' +
    '<p style="margin:0 0 16px;font-size:13px;color:#6e6253;">학생에게는 [학생 전달용 링크]만 공유하세요.</p>' +
    '<label style="font-size:12px;font-weight:700;color:#2b251f;">학생 전달용 링크</label>' +
    '<input id="stuUrl" readonly value="' + escapeHtml_(links.studentLink) + '" onclick="this.select()" ' +
    'style="width:100%;padding:10px;margin:6px 0 14px;background:#fffdf9;border:1.5px solid #b85c38;border-radius:6px;font-family:monospace;font-size:13px;color:#2b251f;box-sizing:border-box;">' +
    '<label style="font-size:12px;font-weight:700;color:#2b251f;">교사용 웹 대시보드 링크</label>' +
    '<input id="tchUrl" readonly value="' + escapeHtml_(links.teacherDashboardLink) + '" onclick="this.select()" ' +
    'style="width:100%;padding:10px;margin:6px 0 14px;background:#fffdf9;border:1px solid #c8baa2;border-radius:6px;font-family:monospace;font-size:13px;color:#2b251f;box-sizing:border-box;">' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">' +
    '<button onclick="copyEl(\'stuUrl\')" style="background:#a84e2e;color:#fff;border:none;padding:9px 15px;border-radius:6px;cursor:pointer;font-weight:600;">학생 링크 복사</button>' +
    '<a href="' + escapeHtml_(assignment.parentFolderUrl) + '" target="_blank" style="background:#fffdf9;color:#2b251f;border:1px solid #c8baa2;text-decoration:none;padding:9px 14px;border-radius:6px;font-size:13px;font-weight:600;">과제 폴더 열기</a>' +
    '<a href="' + escapeHtml_(assignment.resultSheetUrl) + '" target="_blank" style="background:#fffdf9;color:#2b251f;border:1px solid #c8baa2;text-decoration:none;padding:9px 14px;border-radius:6px;font-size:13px;font-weight:600;">점검 시트 열기</a>' +
    '<button onclick="google.script.host.close()" style="margin-left:auto;background:#fffdf9;color:#2b251f;border:1px solid #c8baa2;padding:9px 14px;border-radius:6px;cursor:pointer;">닫기</button>' +
    '</div>' +
    '<div id="msg" style="margin-top:10px;color:#276749;font-size:13px;font-weight:600;display:none;">클립보드에 복사되었습니다.</div>' +
    '<script>function copyEl(id){var e=document.getElementById(id);e.select();document.execCommand("copy");document.getElementById("msg").style.display="block";}</script>' +
    '</div>'
  ).setWidth(580).setHeight(345);
  ui.showModalDialog(html, '과제 링크 및 폴더 안내');
}

function allowWritingFromMenu() {
  toggleActiveWritingFromMenu_(true);
}

function lockWritingFromMenu() {
  toggleActiveWritingFromMenu_(false);
}

function toggleActiveWritingFromMenu_(allow) {
  const ui = SpreadsheetApp.getUi();
  const aid = getActiveAid_();
  if (!aid) {
    ui.alert('아직 생성된 과제가 없습니다.');
    return;
  }
  const a = getAssignmentById_(aid);
  if (!a) {
    ui.alert('과제 정보를 찾을 수 없습니다.');
    return;
  }
  a.writingAllowed = allow;
  saveAssignmentObj_(a);
  syncMasterAssignmentsSheet_();
  ui.alert(
    allow ? '✏️ 작성 허용 완료' : '🔒 작성 잠금 완료',
    '[' + a.name + '] 과제가 ' + (allow ? '작성 가능 상태로 전환되었습니다.' : '작성 잠금(읽기 전용) 상태로 전환되었습니다.'),
    ui.ButtonSet.OK
  );
}

function resetTeacherPinFromMenu() {
  const ui = SpreadsheetApp.getUi();
  const resp = ui.prompt(
    '교사용 웹 비밀번호 설정',
    '웹 브라우저에서 교사용 대시보드에 접속할 때 사용할 비밀번호(6자 이상)를 입력하세요:',
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() !== ui.Button.OK) return;
  const pin = String(resp.getResponseText() || '').trim();
  if (pin.length < 6) {
    ui.alert('비밀번호는 6자 이상이어야 합니다.');
    return;
  }
  PropertiesService.getScriptProperties().setProperty(PROP_TEACHER_PIN, pin);
  ui.alert('✓ 교사용 웹 비밀번호가 저장되었습니다.');
}

function showSettingsDialog() {
  showDashboardModal();
}
function showStudentLinkDialog() {
  showActiveLinksDialog();
}

// ─────────────────────────────────────────────────────────
// 2. 웹앱 진입점 (doGet)
// ─────────────────────────────────────────────────────────

// ── 화면 언어 ─────────────────────────────────────────────
const UI_LANGS = ['ko', 'en', 'ja', 'de', 'zh'];
const PROP_UI_LANG = 'UI_LANG';

/** 주소에 lang 이 있으면 그 언어, 없으면 선생님이 저장한 언어. 학생 화면도 선생님이 고른 언어를 따른다. */
function uiLang_(params) {
  const asked = params && String(params.lang || '');
  if (asked && UI_LANGS.indexOf(asked) !== -1) return asked;
  const saved = PropertiesService.getScriptProperties().getProperty(PROP_UI_LANG);
  return UI_LANGS.indexOf(saved) !== -1 ? saved : 'ko';
}

/** 화면의 한국어를 고른 언어로 바꾸는 스크립트. 한국어면 아무것도 넣지 않는다. */
function i18nTag_(lang) {
  if (lang === 'ko') return '';
  try {
    return '<script>window.GG_LANG=' + JSON.stringify(lang) + ';<\/script>' + include_('lang_keys') + include_('lang_' + lang) + include_('i18n');
  } catch (e) {
    console.log('언어 파일을 읽지 못함: ' + e);
    return '<!-- i18n: ' + String(e).replace(/-->/g, '') .substring(0, 200) + ' -->';
  }
}

const PROP_UI_THEME = 'UI_THEME';
const UI_THEMES = ['', 'ink', 'indigo', 'pine', 'plum', 'teal'];
function uiTheme_() {
  const t = String(PropertiesService.getScriptProperties().getProperty(PROP_UI_THEME) || '');
  return UI_THEMES.indexOf(t) === -1 ? '' : t;
}
function setUiTheme(teacherToken, theme) {
  if (!verifyTeacherToken_(teacherToken)) return { error: '교사 인증이 필요합니다.' };
  if (UI_THEMES.indexOf(String(theme)) === -1) return { error: '고를 수 없는 색입니다.' };
  PropertiesService.getScriptProperties().setProperty(PROP_UI_THEME, String(theme));
  return { success: true };
}

function setUiLang(teacherToken, lang) {
  if (!verifyTeacherToken_(teacherToken)) return { error: '교사 인증이 필요합니다.' };
  if (UI_LANGS.indexOf(String(lang)) === -1) return { error: '고를 수 없는 언어입니다.' };
  PropertiesService.getScriptProperties().setProperty(PROP_UI_LANG, String(lang));
  return { success: true };
}

function doGet(e) {
  const params = (e && e.parameter) ? e.parameter : {};

  if (params.__ping === '1') {
    return ContentService.createTextOutput(getCurrentContainerId_());
  }

  const mode = String(params.mode || '').trim();
  const requestedAid = String(params.aid || '').trim();

  if (mode === 'share') {
    const shareInfo = existingShareInfo_() || { error: '아직 만든 공유용 사본이 없습니다. 선생님이 대시보드의 [동료 교사 공유]에서 먼저 만들어 주세요.' };
    const boot = {
      copyLink: shareInfo.copyLink || '',
      error: shareInfo.error || ''
    };
    const tpl = HtmlService.createTemplateFromFile('share');
    tpl.i18n = i18nTag_(uiLang_(typeof params === 'undefined' ? null : params));
    tpl.bootJson = safeJsonForHtml_(boot);
    return tpl.evaluate()
      .setTitle('글결 스튜디오 v2 — 교사용 사본 받기')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }

  const isTeacherRoute =
    mode === 'teacher' ||
    mode === 'dashboard' ||
    mode === 'admin' ||
    (!mode && !requestedAid);

  if (isTeacherRoute) {
    // 설치 프로그램이 처음 설정 때 넘겨준 주소. 이 시트의 주소가 맞는지 검사한 뒤에만 저장된다.
    const resolvedBase = resolveWebAppBaseUrl_(String(params.base || '').slice(0, 300));
    if (resolvedBase) {
      checkDriveFiles_(resolvedBase);
    }
    const boot = {
      fromSheetModal: false,
      appVersion: APP_VERSION,
      lang: uiLang_(params),
      theme: uiTheme_(),
      langAsked: UI_LANGS.indexOf(String(params.lang || '')) !== -1,
      hasPin: !!getTeacherPin_(),
      autoTeacherToken: '',
      initialAid: requestedAid || getActiveAid_() || '',
      co: requestedAid ? String(params.co || '').replace(/[^a-z0-9]/gi, '').slice(0, 40) : '',
      webAppBaseUrl: resolvedBase
    };
    const tpl = HtmlService.createTemplateFromFile('dashboard');
    tpl.i18n = i18nTag_(uiLang_(typeof params === 'undefined' ? null : params));
    tpl.bootJson = safeJsonForHtml_(boot);
    // 설치 앱이 이 화면을 자기 창 안에 넣어 보여 줄 수 있게 한다(구글 안내 띠가 나오지 않는다). 학생 화면은 허용하지 않는다
    return tpl.evaluate()
      .setTitle('글결 스튜디오 v2 — 교사용 점검 대시보드')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }

  const targetAid = requestedAid || getActiveAid_() || '';
  const assignment = targetAid ? getAssignmentById_(targetAid) : null;
  const baseUrl = resolveWebAppBaseUrl_('');
  const questions = assignment ? normalizeQuestions_(assignment) : [];

  const studentBoot = {
    configured: !!assignment,
    requestedAid: requestedAid,
    aid: assignment ? assignment.aid : '',
    assignmentName: assignment ? assignment.name : '글쓰기 과제',
    questions: questions,
    writingAllowed: assignment ? (assignment.writingAllowed !== false) : true,
    blockExternalPaste: assignment ? !!assignment.blockExternalPaste : false,
    requireFullscreen: assignment ? (assignment.requireFullscreen !== false) : true,
    teacherUrl: baseUrl ? (baseUrl + '?mode=teacher' + (assignment ? '&aid=' + encodeURIComponent(assignment.aid) : '')) : ''
  };

  const tpl = HtmlService.createTemplateFromFile('index');
  tpl.i18n = i18nTag_(uiLang_(typeof params === 'undefined' ? null : params));
  tpl.bootJson = safeJsonForHtml_(studentBoot);
  const pageTitle = assignment ? ('글쓰기 과제 — ' + assignment.name) : '글쓰기 과제';
  return tpl.evaluate()
    .setTitle(pageTitle)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// ─────────────────────────────────────────────────────────
// 3. 교사 인증 및 과제·문항 생성·관리 API
// ─────────────────────────────────────────────────────────

function setupOrVerifyTeacherPin(pin, isNewSetup, rawWebAppUrl) {
  const cleanPin = String(pin || '').trim();
  const props = PropertiesService.getScriptProperties();
  const existingPin = getTeacherPin_();
  // 새로 정할 때는 6자부터, 예전에 정한 짧은 비밀번호는 그대로 쓸 수 있다
  if (cleanPin.length < (existingPin ? 1 : 6)) {
    return { error: existingPin ? '교사용 비밀번호를 입력해 주세요.' : '교사용 비밀번호는 6자 이상으로 정해 주세요.' };
  }

  if (!existingPin) {
    let savedBaseUrl = resolveWebAppBaseUrl_('');
    const trimmedUrl = String(rawWebAppUrl || '').trim();

    if (!savedBaseUrl) {
      if (!trimmedUrl) {
        return {
          error: '배포 완료 창에서 복사한 웹 앱 URL(.../exec)을 함께 입력해 주세요.'
        };
      }
      if (/\/dev(\?|$|#)/.test(trimmedUrl)) {
        return {
          error: '테스트용 주소(/dev) 대신 [배포] → [새 배포]에서 발급된 정식 웹 앱 주소(/exec)를 붙여넣어 주세요.'
        };
      }
      const cleanUrl = normalizeExecUrl_(trimmedUrl);
      if (!cleanUrl) {
        return { error: '올바른 웹 앱 URL 형식이 아닙니다. (https://script.google.com/macros/s/.../exec)' };
      }
      const myId = getCurrentContainerId_();
      const check = verifyWebAppUrlForThisSheet_(cleanUrl, myId);
      if (!check.ok) {
        return { error: check.error };
      }
      props.setProperty(PROP_WEBAPP_BASE_URL, cleanUrl);
      props.setProperty(PROP_WEBAPP_VERIFIED_PAIR, myId + '|' + cleanUrl);
      savedBaseUrl = cleanUrl;
    }

    props.setProperty(PROP_TEACHER_PIN, cleanPin);
    if (savedBaseUrl) {
      syncMasterAssignmentsSheet_();
      repairAllAssignmentLinks_(savedBaseUrl);
    }
    return {
      success: true,
      teacherToken: createTeacherToken_(),
      isFirstSetup: true,
      webAppBaseUrl: savedBaseUrl
    };
  }

  const pinWait = tooManyTries_('PIN');
  if (pinWait) return { error: pinWait };
  if (existingPin !== cleanPin) {
    countWrong_('PIN');
    return {
      error: '교사용 비밀번호가 일치하지 않습니다.\n(비밀번호 분실 시 마스터 스프레드시트 상단 [글쓰기 점검 관리] → [🔑 교사용 웹 비밀번호 설정·초기화]에서 재설정할 수 있습니다.)'
    };
  }

  return {
    success: true,
    teacherToken: createTeacherToken_(),
    webAppBaseUrl: resolveWebAppBaseUrl_('')
  };
}

function createAssignmentFromTeacher(teacherToken, form) {
  if (!verifyTeacherToken_(teacherToken)) {
    return { error: '교사 인증이 만료되었습니다. 비밀번호를 다시 입력해 주세요.', authExpired: true };
  }

  const rawName = form && form.name ? String(form.name).trim() : '';
  if (!rawName) {
    return { error: '과제명을 입력해 주세요.' };
  }

  const questions = sanitizeQuestionsInput_(form ? form.questions : null, form ? form.prompt : '');
  const blockExternalPaste = !!(form && form.blockExternalPaste);
  const requireFullscreen = form ? (form.requireFullscreen !== false) : true;
  const clientBaseUrl = form && form.clientBaseUrl ? String(form.clientBaseUrl).trim() : '';
  const baseUrl = resolveWebAppBaseUrl_(clientBaseUrl);
  if (!baseUrl) {
    return {
      error: '학생 접속 링크가 정상 작동하려면 먼저 배포하신 본인 웹 앱 주소(/exec)를 1회 등록해 주세요.',
      needWebAppUrl: true
    };
  }

  try {
    const aid = generateAid_();
    const nowStr = formatNowKst_();

    // 1. 내 구글 드라이브에 <과제명> 폴더 생성
    const parentFolder = DriveApp.createFolder(rawName);

    // 2. 학생 문서가 모이는 폴더 생성
    const studentFolder = parentFolder.createFolder('학생 문서');

    // 3. 점검 결과가 나오는 전용 구글 스프레드시트 생성 및 이동
    const resultSS = SpreadsheetApp.create('[점검 결과] ' + rawName);
    const resultFile = DriveApp.getFileById(resultSS.getId());
    resultFile.moveTo(parentFolder);

    const assignment = {
      aid: aid,
      name: rawName,
      questions: questions,
      prompt: questions.length > 0 ? questions[0].title : '',
      parentFolderId: parentFolder.getId(),
      parentFolderUrl: parentFolder.getUrl(),
      studentFolderId: studentFolder.getId(),
      studentFolderUrl: studentFolder.getUrl(),
      resultSheetId: resultSS.getId(),
      resultSheetUrl: resultSS.getUrl(),
      writingAllowed: true,
      blockExternalPaste: blockExternalPaste,
      requireFullscreen: requireFullscreen,
      peer: peerOpts_({ peer: form && form.peer }),
      createdAt: nowStr
    };

    const links = buildAssignmentLinks_(assignment, baseUrl);
    initResultSpreadsheet_(resultSS, assignment, links);
    // 첫 시간에 30명이 한꺼번에 만들지 않도록 기록 탭을 미리 만든다
    ensureRawDataSheet_(resultSS);
    traceTab_(resultSS);
    submitTab_(resultSS);

    // 과제 복사: 피드백·채점 설정을 함께 가져온다. 학생과 글은 가져오지 않는다
    const source = form && form.copyFrom ? getAssignmentById_(String(form.copyFrom)) : null;
    if (source && source.resultSheetId) {
      try {
        const json = JSON.stringify(readFeedbackSettings_(SpreadsheetApp.openById(source.resultSheetId)));
        if (json.length <= CELL_MAX) appendText_(feedbackTab_(resultSS), [FEEDBACK_SETTINGS_KEY, '', '', json, '']);
      } catch (copyErr) { console.log('피드백 설정 복사: ' + copyErr); }
    }

    // 4. <과제명> 폴더 안에 클릭 시 대시보드로 바로 들어가는 HTML 문서 생성
    if (links.teacherDashboardLink) {
      const dashHtmlFile = createDashboardHtmlFileInFolder_(
        parentFolder,
        '[대시보드 열기] ' + rawName + '.html',
        rawName + ' — 교사용 점검 대시보드',
        links.teacherDashboardLink
      );
      if (dashHtmlFile) {
        assignment.dashboardHtmlFileId = dashHtmlFile.getId();
        assignment.dashboardHtmlFileUrl = dashHtmlFile.getUrl();
      }
      ensureRootDashboardHtmlFile_(baseUrl);
    }

    saveAssignmentObj_(assignment);
    addAidToIndex_(aid);
    PropertiesService.getScriptProperties().setProperty(PROP_ACTIVE_AID, aid);
    syncMasterAssignmentsSheet_();

    return {
      success: true,
      assignment: enrichAssignmentWithLinks_(assignment, baseUrl)
    };
  } catch (e) {
    return { error: '과제 폴더 및 시트 생성 중 오류가 발생했습니다: ' + String(e).substring(0, 220) };
  }
}

function getTeacherDashboardData(teacherToken, requestedAid, clientBaseUrl) {
  // 함께 보는 선생님은 초대받은 과제 하나만 본다
  const co = verifyTeacherToken_(teacherToken) ? null : coToken_(teacherToken);
  if (!verifyTeacherToken_(teacherToken) && !co) {
    return { error: '교사 인증이 필요합니다.', authExpired: true };
  }

  const baseUrl = resolveWebAppBaseUrl_(co ? '' : (clientBaseUrl || ''));
  if (baseUrl && !co) {
    checkDriveFiles_(baseUrl);
  }

  // 보관한 과제는 선택창에 나오지 않는다
  const allAssignments = listAllAssignments_().filter(function(a) {
    return a.archived !== true && (!co || a.aid === co.aid);
  }).map(function(a) {
    const one = enrichAssignmentWithLinks_(a, baseUrl);
    if (co) { one.teacherDashboardLink = ''; one.isDefault = false; }
    return one;
  });
  if (co) requestedAid = co.aid;

  if (allAssignments.length === 0) {
    return {
      success: true,
      webAppBaseUrl: baseUrl,
      assignments: [],
      currentAssignment: null,
      students: []
    };
  }

  let targetAid = String(requestedAid || '').trim() || getActiveAid_();
  let current = allAssignments.find(function(a) { return a.aid === targetAid; });
  if (!current) {
    current = allAssignments[0];
  }

  const students = loadStudentsForDashboard_(current);
  const feedbackMap = feedbackSummary_(current);
  const submitted = submittedTexts_(current.resultSheetId);
  const flowMap = writingFlow_(current);
  students.forEach(function(s) {
    s.flow = flowMap[s.studentKey] || null;
    const sent = submitted[s.studentKey];
    s.fb = feedbackMap[s.studentKey] || null;
    s.submittedAt = sent ? sent.at : '';
    // 낸 뒤에 더 고친 학생만 낸 글을 따로 보낸다
    if (sent && Array.isArray(sent.answers) && JSON.stringify(sent.answers) !== JSON.stringify(s.answers)) s.submittedAnswers = sent.answers;
  });

  return {
    success: true,
    webAppBaseUrl: baseUrl,
    assignments: allAssignments,
    currentAssignment: current,
    students: students,
    co: co ? { name: co.name } : null
  };
}

function buildLauncherHtmlString_(title, targetUrl) {
  const safeTitle = escapeHtml_(title);
  const safeUrl = escapeHtml_(targetUrl);
  return (
    '<!--\n' +
    '  [' + title + ']\n' +
    '  대시보드 바로가기 주소: ' + targetUrl + '\n' +
    '  (컴퓨터에 다운로드하거나 Google Drive 데스크톱 폴더에서 더블클릭하면 브라우저에서 즉시 열립니다.)\n' +
    '-->\n' +
    '<!DOCTYPE html>\n' +
    '<html lang="ko">\n' +
    '<head>\n' +
    '  <meta charset="utf-8">\n' +
    '  <meta http-equiv="refresh" content="0; url=' + safeUrl + '">\n' +
    '  <title>' + safeTitle + '</title>\n' +
    '  <style>\n' +
    '    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f6f2e8;font-family:-apple-system,BlinkMacSystemFont,"Malgun Gothic",sans-serif;color:#2b251f;}\n' +
    '    .card{background:#fffdf9;border:1.5px solid #d2c6af;border-top:4px solid #b85c38;border-radius:10px;padding:34px 38px;text-align:center;max-width:440px;box-shadow:0 12px 30px rgba(60,45,30,0.08);}\n' +
    '    h1{font-size:19px;margin:0 0 10px;}\n' +
    '    p{font-size:13.5px;color:#5e5448;margin:0 0 22px;line-height:1.6;}\n' +
    '    a.btn{display:inline-block;background:#a84e2e;color:#fff;text-decoration:none;font-weight:700;font-size:14.5px;padding:13px 26px;border-radius:7px;}\n' +
    '  </style>\n' +
    '  <script>window.location.replace(' + JSON.stringify(targetUrl) + ');</script>\n' +
    '</head>\n' +
    '<body>\n' +
    '  <div class="card">\n' +
    '    <h1>' + safeTitle + '</h1>\n' +
    '    <p>교사용 점검 대시보드로 이동하고 있습니다.<br>자동으로 열리지 않으면 아래 버튼을 클릭하세요.</p>\n' +
    '    <a class="btn" href="' + safeUrl + '">교사용 대시보드 열기 →</a>\n' +
    '    <div style="margin-top:20px;font-size:12px;color:#8f8475;">글결 스튜디오 v2 · 세명고 이동진 제작</div>\n' +
    '  </div>\n' +
    '</body>\n' +
    '</html>\n'
  );
}

function createDashboardHtmlFileInFolder_(folder, fileName, title, targetUrl) {
  return null;   // 2.2.1부터 바로가기 html 파일을 만들지 않는다(드라이브에서는 눌러도 열리지 않아 쓸모가 적었다)
  try {
    const htmlStr = buildLauncherHtmlString_(title, targetUrl);
    return folder.createFile(fileName, htmlStr, MimeType.HTML);
  } catch (e) {
    console.log('대시보드 HTML 파일 생성 실패: ' + e);
    return null;
  }
}

function ensureRootDashboardHtmlFile_(baseUrl) {
  return null;   // 2.2.1부터 만들지 않는다
  if (!baseUrl) return null;
  try {
    const props = PropertiesService.getScriptProperties();
    const existingId = props.getProperty(PROP_ROOT_DASH_HTML_ID) || '';
    if (existingId) {
      try {
        const f = DriveApp.getFileById(existingId);
        if (!f.isTrashed()) return f;
      } catch (err) {}
    }
    const htmlStr = buildLauncherHtmlString_('글결 스튜디오 v2 — 교사용 통합 대시보드', baseUrl);
    const created = DriveApp.createFile('글결 스튜디오 v2 — 교사용 대시보드 열기.html', htmlStr, MimeType.HTML);
    props.setProperty(PROP_ROOT_DASH_HTML_ID, created.getId());
    return created;
  } catch (e) {
    console.log('루트 대시보드 HTML 생성 실패: ' + e);
    return null;
  }
}

/** 바로가기 파일 확인은 과제 수만큼 드라이브를 읽어 느리므로 6시간에 한 번만 한다. */
function checkDriveFiles_(baseUrl) {
  const cache = CacheService.getScriptCache(), key = 'DRIVE_OK_' + getAssignmentIds_().length;
  if (cache.get(key) === baseUrl) return;
  ensureAllDriveDashboardHtmlFiles_(baseUrl);
  ensureWongojiSheetThemeApplied_(baseUrl);
  cache.put(key, baseUrl, 21600);
}

/** 예전에 이 프로그램이 만들어 둔 바로가기 html 파일을 드라이브 휴지통으로 보낸다. 번호를 적어 둔 파일만 건드린다. */
function removeDashboardHtmlFiles_() {
  const props = PropertiesService.getScriptProperties(), trash = function(id) {
    try { const f = DriveApp.getFileById(id); if (!f.isTrashed()) f.setTrashed(true); } catch (e) {}
  };
  const rootId = props.getProperty(PROP_ROOT_DASH_HTML_ID);
  if (rootId) { trash(rootId); props.deleteProperty(PROP_ROOT_DASH_HTML_ID); }
  listAllAssignments_().forEach(function(a) {
    if (!a.dashboardHtmlFileId) return;
    trash(a.dashboardHtmlFileId);
    delete a.dashboardHtmlFileId;
    delete a.dashboardHtmlFileUrl;
    saveAssignmentObj_(a);
  });
}

function ensureAllDriveDashboardHtmlFiles_(baseUrl) {
  try { removeDashboardHtmlFiles_(); } catch (e) { console.log('바로가기 파일 지우기: ' + e); }
  return;
  if (!baseUrl) return;
  ensureRootDashboardHtmlFile_(baseUrl);

  const list = listAllAssignments_();
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (!a.parentFolderId) continue;

    let needCreate = !a.dashboardHtmlFileId;
    if (a.dashboardHtmlFileId) {
      try {
        const existing = DriveApp.getFileById(a.dashboardHtmlFileId);
        if (existing.isTrashed()) needCreate = true;
      } catch (err) {
        needCreate = true;
      }
    }

    if (needCreate) {
      try {
        const folder = DriveApp.getFolderById(a.parentFolderId);
        const links = buildAssignmentLinks_(a, baseUrl);
        const target = links.teacherDashboardLink || baseUrl;
        const created = createDashboardHtmlFileInFolder_(
          folder,
          '[대시보드 열기] ' + a.name + '.html',
          a.name + ' — 교사용 점검 대시보드',
          target
        );
        if (created) {
          a.dashboardHtmlFileId = created.getId();
          a.dashboardHtmlFileUrl = created.getUrl();
          saveAssignmentObj_(a);
        }
      } catch (folderErr) {}
    }
  }
}

function updateAssignmentSettings(teacherToken, aid, patch, clientBaseUrl) {
  if (!verifyTeacherToken_(teacherToken)) {
    return { error: '교사 인증이 만료되었습니다.', authExpired: true };
  }

  const assignment = getAssignmentById_(aid);
  if (!assignment) {
    return { error: '해당 과제를 찾을 수 없습니다.' };
  }

  if (patch && typeof patch.writingAllowed === 'boolean') {
    assignment.writingAllowed = patch.writingAllowed;
  }
  if (patch && typeof patch.blockExternalPaste === 'boolean') {
    assignment.blockExternalPaste = patch.blockExternalPaste;
  }
  if (patch && typeof patch.requireFullscreen === 'boolean') {
    assignment.requireFullscreen = patch.requireFullscreen;
  }
  if (patch && Array.isArray(patch.questions)) {
    assignment.questions = sanitizeQuestionsInput_(patch.questions, '');
    assignment.prompt = assignment.questions.length > 0 ? assignment.questions[0].title : '';
  } else if (patch && typeof patch.prompt === 'string') {
    assignment.prompt = patch.prompt.trim();
    assignment.questions = sanitizeQuestionsInput_(null, assignment.prompt);
  }
  if (patch && patch.makeDefault === true) {
    PropertiesService.getScriptProperties().setProperty(PROP_ACTIVE_AID, assignment.aid);
  }

  saveAssignmentObj_(assignment);
  syncMasterAssignmentsSheet_();

  const baseUrl = resolveWebAppBaseUrl_(clientBaseUrl || '');
  return {
    success: true,
    assignment: enrichAssignmentWithLinks_(assignment, baseUrl)
  };
}

/**
 * 사본을 받은 동료 선생님이 최초 1회 배포한 본인 웹앱 URL(/exec)을 검증 후 저장한다.
 */
function saveTeacherWebAppUrl(teacherToken, rawUrl) {
  if (!verifyTeacherToken_(teacherToken)) {
    return { error: '교사 인증이 만료되었습니다.', authExpired: true };
  }

  const trimmed = String(rawUrl || '').trim();
  if (/\/dev(\?|$|#)/.test(trimmed)) {
    return {
      error: '테스트용 주소(/dev)가 입력되었습니다.\n학생이 오류 없이 접속하려면 [배포] → [새 배포]에서 발급된 정식 웹 앱 주소(/exec)를 붙여넣어 주세요.'
    };
  }

  const cleanUrl = normalizeExecUrl_(trimmed);
  if (!cleanUrl) {
    return { error: '올바른 웹 앱 URL 형식이 아닙니다. (https://script.google.com/macros/s/.../exec 형식의 주소를 붙여넣어 주세요.)' };
  }

  const myId = getCurrentContainerId_();
  const check = verifyWebAppUrlForThisSheet_(cleanUrl, myId);
  if (!check.ok) {
    return { error: check.error };
  }

  const props = PropertiesService.getScriptProperties();
  props.setProperty(PROP_WEBAPP_BASE_URL, cleanUrl);
  props.setProperty(PROP_WEBAPP_VERIFIED_PAIR, myId + '|' + cleanUrl);

  // 기존 개설된 과제들의 시트 링크 및 드라이브 HTML 바로가기도 새 주소로 즉시 갱신
  syncMasterAssignmentsSheet_();
  repairAllAssignmentLinks_(cleanUrl);

  return {
    success: true,
    webAppBaseUrl: cleanUrl,
    teacherDashboardUrl: cleanUrl
  };
}

/**
 * 다른 선생님께 전달할 수 있는 깨끗한 배포용 사본과 /copy 전용 링크를 자동 생성한다.
 */
function createShareableTemplate(teacherToken, forceRefresh) {
  if (!verifyTeacherToken_(teacherToken)) {
    return { error: '교사 인증이 만료되었습니다.', authExpired: true };
  }
  return ensureShareableTemplate_(!!forceRefresh);
}

/** 이미 만들어 둔 공유용 사본의 주소. 로그인하지 않은 사람의 방문으로는 새로 만들지 않는다. */
function existingShareInfo_() {
  const id = PropertiesService.getScriptProperties().getProperty(PROP_SHARE_FILE_ID) || '';
  if (!id) return null;
  try {
    if (DriveApp.getFileById(id).isTrashed()) return null;
  } catch (e) {
    return null;
  }
  return { copyLink: 'https://docs.google.com/spreadsheets/d/' + id + '/copy' };
}

function ensureShareableTemplate_(forceRecreate) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const props = PropertiesService.getScriptProperties();
    const baseUrl = resolveWebAppBaseUrl_('');
    const sharePageUrl = baseUrl ? (baseUrl + '?mode=share') : '';

    if (!forceRecreate) {
      const existingId = props.getProperty(PROP_SHARE_FILE_ID) || '';
      if (existingId) {
        try {
          const existingFile = DriveApp.getFileById(existingId);
          if (!existingFile.isTrashed()) {
            return {
              success: true,
              fileId: existingId,
              copyLink: 'https://docs.google.com/spreadsheets/d/' + existingId + '/copy',
              viewLink: existingFile.getUrl(),
              sharePageUrl: sharePageUrl
            };
          }
        } catch (chkErr) {}
      }
    }

    const built = buildCleanShareableSheet_();
    if (built.error) return built;

    if (built.fileId) {
      const legacyKeys = [
        'SHARE_TEMPLATE_FILE_ID',
        'SHARE_TEMPLATE_FILE_ID_V2',
        'SHARE_TEMPLATE_FILE_ID_V3',
        'SHARE_TEMPLATE_FILE_ID_V4',
        'SHARE_TEMPLATE_FILE_ID_V5',
        'SHARE_TEMPLATE_FILE_ID_V6',
        'SHARE_TEMPLATE_FILE_ID_V7',
        'SHARE_TEMPLATE_FILE_ID_V8'
      ];
      for (let k = 0; k < legacyKeys.length; k++) {
        const oldId = props.getProperty(legacyKeys[k]) || '';
        if (oldId && oldId !== built.fileId) {
          try { DriveApp.getFileById(oldId).setTrashed(true); } catch (te) {}
          props.deleteProperty(legacyKeys[k]);
        }
      }
      props.setProperty(PROP_SHARE_FILE_ID, built.fileId);
    }
    built.sharePageUrl = sharePageUrl;
    return built;
  } finally {
    lock.releaseLock();
  }
}

function buildCleanShareableSheet_() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) {
      return { error: '원본 마스터 스프레드시트를 찾을 수 없습니다.' };
    }

    const copyFile = DriveApp.getFileById(ss.getId()).makeCopy('[배포용] 글결 스튜디오 v2');
    const copyId = copyFile.getId();
    const copySS = SpreadsheetApp.openById(copyId);

    const tempName = '__tmp_guide_' + Date.now();
    const guideSheet = copySS.insertSheet(tempName, 0);

    const sheets = copySS.getSheets();
    for (let i = 0; i < sheets.length; i++) {
      if (sheets[i].getName() !== tempName) {
        copySS.deleteSheet(sheets[i]);
      }
    }
    guideSheet.setName(GUIDE_TAB_KO);

    const lines = [
      ['', '글결 스튜디오 v2 — 선생님용 초기 1분 설정 안내 (세명고 이동진 제작)'],
      ['', '이 파일의 사본을 내 드라이브로 가져오셨다면, 아래 3단계만 딱 한 번 진행하시면 평생 무제한으로 과제를 만드실 수 있습니다.'],
      ['', ''],
      ['', '01. 상단 메뉴에서 [확장 프로그램] → [Apps Script]를 클릭합니다.'],
      ['', '02. 우측 상단 [배포] → [새 배포]를 누르고 아래와 같이 설정 후 [배포]를 누릅니다.'],
      ['', '    • 유형 선택(왼쪽 톱니 아이콘): [웹 앱]'],
      ['', '    • 다음 사용자로 실행: [나]'],
      ['', '    • 액세스 권한이 있는 사용자: [모든 사용자]  (필수: 반드시 모든 사용자로 지정)'],
      ['', '    ※ 권한 승인 창이 뜨면: 계정 선택 → 빨간 상자 안의 밑줄 친 [글결 스튜디오 v2(으)로 이동(안전하지 않음)] (영어: Go to … (unsafe)) → [허용]을 차례로 누릅니다. [고급]이 보이면 먼저 누릅니다.'],
      ['', '03. 배포 완료 창의 [웹 앱 URL] 옆 [복사]를 누른 뒤, 그 URL을 클릭해 교사용 대시보드를 엽니다.'],
      ['', '    • 대시보드 비밀번호를 설정한 뒤, 상단 주소 등록창에 복사한 웹 앱 URL(.../exec)을 딱 한 번 붙여넣고 저장하면 끝납니다!'],
      ['', '    • (또는 이 시트를 새로고침하고 상단 메뉴 [글쓰기 점검 관리] → [📊 점검 대시보드]를 열어 붙여넣어도 됩니다.)'],
      ['', ''],
      ['', '초기 1회 배포가 끝나면 다시는 Apps Script를 열 필요가 없습니다.'],
      ['', '교사용 대시보드에서 [새 과제 개설]만 누르면 선생님 드라이브에 과제별 폴더·학생문서·점검시트와 학생용 링크·QR이 자동 생성됩니다.'],
      ['', ''],
      ['', '[중요] AI 피드백과 채점은 참고용입니다. 반드시 교사가 학생 글을 직접 읽고 확인·점검한 뒤 사용해 주세요.']
    ];

    styleGuideSheet_(guideSheet, lines);
    addGuideTabs_(copySS);
    SpreadsheetApp.flush();

    copyFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    return {
      success: true,
      fileId: copyId,
      copyLink: 'https://docs.google.com/spreadsheets/d/' + copyId + '/copy',
      viewLink: copyFile.getUrl()
    };
  } catch (e) {
    return { error: '배포판 사본 생성 중 오류: ' + String(e).substring(0, 180) };
  }
}

// ─────────────────────────────────────────────────────────
// 4. 학생 등록 / 로그인 / 자동저장 / 붙여넣기·화면잠금 기록 API
// ─────────────────────────────────────────────────────────

function studentLoginOrRegister(payload) {
  if (!payload) return { error: '잘못된 요청입니다.' };

  const targetAid = String(payload.aid || '').trim() || getActiveAid_();
  const assignment = targetAid ? getAssignmentById_(targetAid) : null;
  if (!assignment) {
    return { error: '아직 활성화된 과제가 없습니다. 선생님께 과제 링크를 확인해 주세요.' };
  }

  const questions = normalizeQuestions_(assignment);

  // 01번과 1번을 같은 학생으로 본다
  const inG = plainNo_(payload.grade);
  const inC = plainNo_(payload.classNum);
  const inN = plainNo_(payload.number);
  const inName = String(payload.name || '').trim();
  const inPassword = String(payload.password || '').trim();

  if (!inG || !inC || !inN || !inName || !inPassword) {
    return { error: '학년·반·번호·이름·비밀번호를 모두 입력해 주세요.' };
  }
  if (!/^\d{4,8}$/.test(inPassword)) {
    return { error: '비밀번호는 숫자 4~8자리로 입력해 주세요.' };
  }

  const studentIdLabel = inG + '-' + inC + '-' + inN;
  const studentKey = studentIdLabel + '|' + inName;
  const tryKey = assignment.aid + '_' + studentIdLabel;

  try {
    const resultSS = SpreadsheetApp.openById(assignment.resultSheetId);
    const dataSheet = ensureRawDataSheet_(resultSS);

    // 이미 등록한 학생은 줄을 서지 않고 들어온다
    let found = findStudentRow_(dataSheet, inG, inC, inN);
    if (!found) {
      if (![inG, inC, inN].every(function(v) { return /^[0-9A-Za-z가-힣]{1,8}$/.test(v); })) {
        return { error: '학년, 반, 번호는 숫자나 글자로만 입력해 주세요.' };
      }
      if (inName.length > 20 || /[|<>=+@"\t\r\n]/.test(inName) || /^[-']/.test(inName)) {
        return { error: '이름에는 기호를 쓸 수 없습니다. 이름만 입력해 주세요.' };
      }
      const mine = holdStudent_(tryKey, 15000);
      if (!mine) return { busy: true, error: '지금 접속이 몰려 있습니다. 잠시 뒤 다시 눌러 주세요.' };
      try {
        found = findStudentRow_(dataSheet, inG, inC, inN);
        if (!found) {
          const nowStr = formatNowKst_();
          const emptyAnswers = questions.map(function() { return ''; });
          // 구글 문서는 만드는 데 오래 걸려, 처음 글을 저장할 때 만든다
          CacheService.getScriptCache().remove(movedName_(assignment.aid, studentKey));
          appendAlone_(dataSheet, [
            studentKey, inG, inC, inN, inName, hashPassword_(assignment.aid, studentIdLabel, inPassword), nowStr,
            '', '', false, 0, 0, 0, 0, 0, 0, 0, nowStr, 0, '', '[]', JSON.stringify(emptyAnswers), '0||0'
          ]);
          const summarySheet = resultSS.getSheetByName(SUMMARY_TAB);
          if (summarySheet) {
            writeSummaryRow_(summarySheet, {
              grade: inG, classNum: inC, number: inN, name: inName, regAt: nowStr, docUrl: '', started: false, savedAt: '-',
              charCount: 0, activeSeconds: 0, extPasteCount: 0, extPasteChars: 0, blurCount: 0,
              verdict: '시작 전', verdictBg: '#F3EDE0', verdictFg: '#6E6253'
            });
          }
          SpreadsheetApp.flush();
          return {
            success: true,
            isNew: true,
            sessionToken: signStudentToken_(assignment.aid, studentKey, '', assignment.resultSheetId),
            assignment: assignmentForStudent_(assignment, questions),
            student: {
              studentKey: studentKey, studentIdLabel: studentIdLabel, grade: inG, classNum: inC, number: inN, name: inName, docUrl: '',
              started: false, activeSeconds: 0, externalPasteCount: 0, externalPasteChars: 0, blurCount: 0, awaySeconds: 0,
              lastSavedAt: nowStr, content: '', answers: emptyAnswers, rev: 0, lastEditId: ''
            }
          };
        }
      } finally {
        letStudentGo_(tryKey, mine);
      }
    }

    const r = found.row;
    if (String(r[DCOL_NAME - 1]).trim() !== inName) {
      return { error: '이미 ' + studentIdLabel + ' 번호로 다른 이름이 등록되어 있습니다. 학번과 이름을 다시 확인해 주세요.' };
    }
    const wait = tooManyTries_(tryKey);
    if (wait) return { error: wait };
    const savedLabel = String(r[DCOL_KEY - 1]).split('|')[0];
    const stored = safePassword_(assignment.aid, savedLabel, r[DCOL_PASSWORD - 1]);
    if (!passwordMatches_(assignment.aid, savedLabel, stored, inPassword)) {
      countWrong_(tryKey);
      return { error: '비밀번호가 일치하지 않습니다. 잊었다면 선생님께 새 비밀번호를 받아 주세요.' };
    }

    const docId = String(r[DCOL_DOC_ID - 1] || '');
    let content = String(r[DCOL_CONTENT - 1] || '');
    if (!content && docId && !r[DCOL_ANSWERS_JSON - 1]) {
      content = readBodyFromStudentDoc_(docId);
    }
    const key = String(r[DCOL_KEY - 1]);
    const rev = readRev_(r[DCOL_REV - 1]);

    return {
      success: true,
      isNew: false,
      sessionToken: signStudentToken_(assignment.aid, key, docId, assignment.resultSheetId),
      feedback: studentBundle_(resultSS, key),
      submittedAt: submissionsOf_(assignment.resultSheetId)[key] || '',
      feedbackAt: assignment.feedbackAt || '',
      assignment: assignmentForStudent_(assignment, questions),
      student: {
        studentKey: key,
        studentIdLabel: studentIdLabel,
        grade: inG,
        classNum: inC,
        number: inN,
        name: inName,
        docUrl: String(r[DCOL_DOC_URL - 1] || ''),
        started: r[DCOL_STARTED - 1] === true || String(r[DCOL_STARTED - 1]) === 'true',
        activeSeconds: Number(r[DCOL_ACTIVE_SEC - 1]) || 0,
        externalPasteCount: Number(r[DCOL_EXT_PASTE_CNT - 1]) || 0,
        externalPasteChars: Number(r[DCOL_EXT_PASTE_CHARS - 1]) || 0,
        blurCount: Number(r[DCOL_BLUR_CNT - 1]) || 0,
        awaySeconds: Number(r[DCOL_AWAY_SEC - 1]) || 0,
        lastSavedAt: cellTime_(r[DCOL_SAVED_AT - 1]),
        content: content,
        answers: parseStudentAnswers_(r[DCOL_ANSWERS_JSON - 1], content, questions.length),
        rev: rev.rev,
        lastEditId: rev.editId
      }
    };
  } catch (e) {
    return { error: '등록 처리 중 오류가 발생했습니다: ' + String(e).substring(0, 180) };
  }
}

/**
 * 학생 한 명의 차례표. 전체 잠금과 달리 다른 학생은 기다리지 않고, 같은 학생의 두 창만 차례로 저장한다.
 * 30명이 함께 저장할 때 한 줄로 서지 않게 하려고 쓴다.
 */
function holdStudent_(key, waitMs) {
  const cache = CacheService.getScriptCache(), name = 'HOLD_' + key, mine = Utilities.getUuid(), until = Date.now() + waitMs;
  do {
    if (!cache.get(name)) {
      cache.put(name, mine, 40);
      if (cache.get(name) === mine) return mine;
    }
    Utilities.sleep(250 + Math.floor(Math.random() * 250));
  } while (Date.now() < until);
  return '';
}
function letStudentGo_(key, mine) {
  const cache = CacheService.getScriptCache();
  if (cache.get('HOLD_' + key) === mine) cache.remove('HOLD_' + key);
}

/**
 * 줄을 덧붙이는 짧은 순간만 차례를 세운다.
 * 실제로 30명이 함께 appendRow를 부르면 줄이 겹쳐 학생이 사라지므로(2026-12-13 시험) 잠금이 꼭 필요하다.
 */
function appendAlone_(sheet, row) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    sheet.appendRow(row);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

function assignmentForStudent_(assignment, questions) {
  return {
    aid: assignment.aid,
    name: assignment.name,
    questions: questions,
    writingAllowed: assignment.writingAllowed !== false,
    blockExternalPaste: !!assignment.blockExternalPaste,
    requireFullscreen: assignment.requireFullscreen !== false,
    peer: peerOpts_(assignment)
  };
}

function plainNo_(v) {
  const s = String(v === null || v === undefined ? '' : v).normalize('NFKC').trim();
  return /^\d+$/.test(s) ? s.replace(/^0+(?=\d)/, '') : s;
}

function findStudentRow_(dataSheet, g, c, n) {
  const last = dataSheet.getLastRow();
  if (last < 2) return null;
  const ids = dataSheet.getRange(2, 2, last - 1, 3).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (plainNo_(ids[i][0]) === plainNo_(g) && plainNo_(ids[i][1]) === plainNo_(c) && plainNo_(ids[i][2]) === plainNo_(n)) {
      return { idx: i + 2, row: dataSheet.getRange(i + 2, 1, 1, DCOL_REV).getValues()[0] };
    }
  }
  return null;
}

/** 시트가 날짜로 바꾸어 둔 칸도 '2026-12-13 20:29:11' 꼴로 읽는다. */
function cellTime_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
  return String(v || '');
}

// ── 비밀번호: 되돌릴 수 없는 꼴로만 남긴다 ────────────────
function hashPassword_(aid, label, pw) {
  return 'h1:' + computeHmacHex_('PW|' + aid + '|' + label + '|' + pw);
}

/** 예전에 그대로 적어 둔 비밀번호를 바꾼다. 숫자로 바뀐 칸은 맨 앞의 0이 사라졌을 수 있어 h0으로 구별한다. */
function safePassword_(aid, label, cell) {
  const v = String(cell === null || cell === undefined ? '' : cell).replace(/^'/, '').trim();
  if (/^h[0-2]:/.test(v)) return v;
  const hashed = hashPassword_(aid, label, v);
  return typeof cell === 'number' ? 'h0:' + hashed.substring(3) : hashed;
}

function passwordMatches_(aid, label, stored, pw) {
  // 선생님이 학번을 고친 학생은 비밀번호를 만들 때의 학번이 함께 적혀 있다: h2:<학번>:<0|1>:<값>
  const moved = /^h2:([^:]*):([01]):(.*)$/.exec(stored);
  if (moved) { label = moved[1]; stored = 'h' + moved[2] + ':' + moved[3]; }
  const same = function(p) { return hashPassword_(aid, label, p).substring(3) === stored.substring(3); };
  return same(pw) || (stored.indexOf('h0:') === 0 && same(pw.replace(/^0+/, '')));
}

/** 열 번 틀리면 3분 동안 막는다. */
function tooManyTries_(key) {
  return (Number(CacheService.getScriptCache().get('WRONG_' + key)) || 0) >= 10 ? '비밀번호를 여러 번 틀려 잠시 막았습니다. 3분 뒤 다시 시도해 주세요.' : '';
}
function countWrong_(key) {
  const cache = CacheService.getScriptCache();
  cache.put('WRONG_' + key, String((Number(cache.get('WRONG_' + key)) || 0) + 1), 180);
}

/** 학생이 비밀번호를 잊었을 때 선생님이 새 번호를 만들어 준다. */
function resetStudentPassword(teacherToken, aid, studentKey) {
  return asTeacher_(teacherToken, aid, true, function(a, ss) {
    const sheet = ss.getSheetByName(RAW_DATA_TAB), keys = rowsOf_(sheet, 1);
    for (let i = 0; i < keys.length; i++) {
      if (String(keys[i][0]) !== studentKey) continue;
      const label = studentKey.split('|')[0];
      const pw = String(100000 + parseInt(Utilities.getUuid().replace(/-/g, '').substring(0, 8), 16) % 900000);
      sheet.getRange(i + 2, DCOL_PASSWORD).setValue(hashPassword_(a.aid, label, pw));
      CacheService.getScriptCache().remove('WRONG_' + a.aid + '_' + label);
      return { success: true, password: pw };
    }
    return { error: '학생을 찾을 수 없습니다.' };
  });
}

/** 학번이 바뀌어도 쓰던 비밀번호가 그대로 통하게, 비밀번호를 만들 때의 학번을 함께 적어 둔다. */
function movePassword_(aid, oldLabel, cell) {
  const v = safePassword_(aid, oldLabel, cell);
  return /^h2:/.test(v) ? v : 'h2:' + oldLabel + ':' + v.charAt(1) + ':' + v.substring(3);
}

/** 학번을 고치기 전에 들어와 있던 학생이 쓰던 글을 잃지 않게, 옛 열쇠를 새 열쇠로 여섯 시간 동안 이어 준다. */
function movedName_(aid, key) { return 'MV_' + computeHmacHex_('MV|' + aid + '|' + key).substring(0, 32); }
function movedKey_(aid, key) {
  const cache = CacheService.getScriptCache();
  for (let i = 0; i < 3; i++) {
    const to = cache.get(movedName_(aid, key));
    if (!to) break;
    key = to;
  }
  return key;
}

function renameKeyInTab_(ss, tabName, cols, oldKey, newKey) {
  const sh = ss.getSheetByName(tabName);
  if (!sh || sh.getLastRow() < 2) return;
  cols.forEach(function(col) {
    const range = sh.getRange(2, col, sh.getLastRow() - 1, 1), v = range.getValues();
    let hit = false;
    v.forEach(function(r) { if (String(r[0]) === oldKey) { r[0] = newKey; hit = true; } });
    if (hit) range.setValues(v);
  });
}

/**
 * 학생이 학번이나 이름을 잘못 넣고 들어왔을 때 선생님이 고친다.
 * 쓴 글, 기록, 피드백, 댓글, 비밀번호는 그대로 두고 학번과 이름만 바꾼다.
 */
function updateStudentInfo(teacherToken, aid, studentKey, info) {
  return asTeacher_(teacherToken, aid, true, function(a, ss) {
    info = info || {};
    const g = plainNo_(info.grade), c = plainNo_(info.classNum), n = plainNo_(info.number), name = String(info.name || '').trim();
    if (!g || !c || !n || !name) return { error: '학년·반·번호·이름을 모두 입력해 주세요.' };
    if (![g, c, n].every(function(v) { return /^[0-9A-Za-z가-힣]{1,8}$/.test(v); })) return { error: '학년, 반, 번호는 숫자나 글자로만 입력해 주세요.' };
    if (name.length > 20 || /[|<>=+@"\t\r\n]/.test(name) || /^[-']/.test(name)) return { error: '이름에는 기호를 쓸 수 없습니다. 이름만 입력해 주세요.' };

    studentKey = String(studentKey || '');
    const sheet = ss.getSheetByName(RAW_DATA_TAB), rows = rowsOf_(sheet, DCOL_REV);
    let at = -1;
    for (let i = 0; i < rows.length; i++) if (studentKey && String(rows[i][0]) === studentKey) { at = i; break; }
    if (at < 0) return { error: '학생을 찾을 수 없습니다.' };

    const old = rows[at], oldLabel = studentKey.split('|')[0], newLabel = g + '-' + c + '-' + n, newKey = newLabel + '|' + name;
    if (newKey === studentKey) return { success: true, studentKey: studentKey, studentIdLabel: newLabel, name: name, same: true };
    for (let i = 0; i < rows.length; i++) {
      if (i === at || !rows[i][0]) continue;
      if (plainNo_(rows[i][DCOL_GRADE - 1]) === g && plainNo_(rows[i][DCOL_CLASS - 1]) === c && plainNo_(rows[i][DCOL_NUMBER - 1]) === n) {
        return { error: '그 번호에는 이미 다른 학생이 있습니다. 그 학생의 번호를 먼저 고쳐 주세요.', taken: String(rows[i][DCOL_NAME - 1]) };
      }
    }

    // 이 학생이 저장하는 중이거나, 옮겨 갈 번호로 누가 등록하는 중이면 끝나기를 기다린다
    const holds = [a.aid + '_' + oldLabel].concat(newLabel === oldLabel ? [] : [a.aid + '_' + newLabel]), mine = [];
    for (let i = 0; i < holds.length; i++) {
      const m = holdStudent_(holds[i], 8000);
      if (!m) { mine.forEach(function(x, k) { letStudentGo_(holds[k], x); }); return { error: '이 학생이 지금 글을 저장하고 있습니다. 잠시 뒤 다시 눌러 주세요.' }; }
      mine.push(m);
    }
    try {
      const rowNo = at + 2, docUrl = String(old[DCOL_DOC_URL - 1] || ''), docId = String(old[DCOL_DOC_ID - 1] || '');
      sheet.getRange(rowNo, DCOL_KEY, 1, 5).setValues([[newKey, g, c, n, name]]);
      if (newLabel !== oldLabel) sheet.getRange(rowNo, DCOL_PASSWORD).setValue(movePassword_(a.aid, oldLabel, old[DCOL_PASSWORD - 1]));

      [FEEDBACK_TAB, VERSION_TAB, '_제출', TRACE_TAB, '_읽은글', '_지난피드백'].forEach(function(t) { renameKeyInTab_(ss, t, [1], studentKey, newKey); });
      renameKeyInTab_(ss, PEER_TAB, [3, 4], studentKey, newKey);

      const summary = ss.getSheetByName(SUMMARY_TAB);
      if (summary) {
        const found = findSummaryRow_(summary, old[DCOL_GRADE - 1], old[DCOL_CLASS - 1], old[DCOL_NUMBER - 1]);
        if (!found.isNew) {
          summary.getRange(found.idx, 1, 1, 4).setValues([[g, c, n, docUrl ? makeHyperlinkFormula_(docUrl, name) : safeCell_(name)]]);
          if (docUrl) summary.getRange(found.idx, 7).setValue(makeHyperlinkFormula_(docUrl, name));
        }
      }
      if (newLabel !== oldLabel) renameKeyInTab_(ss, PASTE_LOG_TAB, [2], oldLabel, newLabel);
      if (docId) {
        try { DriveApp.getFileById(docId).setName('[' + newLabel + '] ' + name + ' — ' + a.name); } catch (docErr) { console.log('문서 이름 바꾸기: ' + docErr); }
      }

      const cache = CacheService.getScriptCache();
      cache.remove(movedName_(a.aid, newKey));
      cache.put(movedName_(a.aid, studentKey), newKey, 21600);
      cache.remove('WRONG_' + a.aid + '_' + oldLabel);
      SpreadsheetApp.flush();
      return { success: true, studentKey: newKey, studentIdLabel: newLabel, name: name };
    } finally {
      mine.forEach(function(x, k) { letStudentGo_(holds[k], x); });
    }
  });
}

/** 줄을 없애지 않고 비운다. 줄을 없애면 그 순간 저장하던 다른 학생의 글이 한 줄 밀려 엉뚱한 학생에게 적힐 수 있다. */
function blankRows_(sheet, cols, value) {
  if (!sheet || sheet.getLastRow() < 2) return 0;
  const width = sheet.getLastColumn(), n = sheet.getLastRow() - 1, empty = [];
  for (let i = 0; i < width; i++) empty.push('');
  const hit = {};
  cols.forEach(function(col) {
    sheet.getRange(2, col, n, 1).getValues().forEach(function(r, i) { if (String(r[0]) === value) hit[i] = true; });
  });
  Object.keys(hit).forEach(function(i) { sheet.getRange(Number(i) + 2, 1, 1, width).setValues([empty]); });
  return Object.keys(hit).length;
}

/**
 * 잘못 들어온 학생을 명단에서 지운다. 과제를 만든 선생님만 할 수 있다.
 * 쓴 글은 숨긴 탭 '_지운학생'에 한 줄 남겨 두고, 학생의 구글 문서는 휴지통으로 보낸다.
 */
function deleteStudent(teacherToken, aid, studentKey) {
  if (!verifyTeacherToken_(teacherToken)) return { error: '교사 인증이 만료되었습니다. 다시 로그인해 주세요.', authExpired: true };
  return asTeacher_(teacherToken, aid, true, function(a, ss) {
    studentKey = String(studentKey || '');
    const sheet = ss.getSheetByName(RAW_DATA_TAB), rows = rowsOf_(sheet, DCOL_REV);
    let at = -1;
    for (let i = 0; i < rows.length; i++) if (studentKey && String(rows[i][0]) === studentKey) { at = i; break; }
    if (at < 0) return { error: '학생을 찾을 수 없습니다.' };
    const old = rows[at], label = studentKey.split('|')[0], hold = a.aid + '_' + label;
    const mine = holdStudent_(hold, 8000);
    if (!mine) return { error: '이 학생이 지금 글을 저장하고 있습니다. 잠시 뒤 다시 눌러 주세요.' };
    try {
      appendText_(hiddenTab_(ss, '_지운학생', ['studentKey', 'deletedAt', 'registeredAt', 'lastSavedAt', 'answersJson']),
        [studentKey, formatNowKst_(), cellTime_(old[DCOL_REG_AT - 1]), cellTime_(old[DCOL_SAVED_AT - 1]), cut_(old[DCOL_ANSWERS_JSON - 1] || old[DCOL_CONTENT - 1], CELL_MAX)]);
      blankRows_(sheet, [DCOL_KEY], studentKey);
      [FEEDBACK_TAB, VERSION_TAB, '_제출', TRACE_TAB, '_읽은글', '_지난피드백'].forEach(function(t) { blankRows_(ss.getSheetByName(t), [1], studentKey); });
      blankRows_(ss.getSheetByName(PEER_TAB), [3, 4], studentKey);
      blankRows_(ss.getSheetByName(PASTE_LOG_TAB), [2], label);
      const summary = ss.getSheetByName(SUMMARY_TAB);
      if (summary) {
        const found = findSummaryRow_(summary, old[DCOL_GRADE - 1], old[DCOL_CLASS - 1], old[DCOL_NUMBER - 1]);
        if (!found.isNew) {
          const blank = []; for (let i = 0; i < 15; i++) blank.push('');
          summary.getRange(found.idx, 1, 1, 15).setValues([blank]);
        }
      }
      const docId = String(old[DCOL_DOC_ID - 1] || '');
      if (docId) {
        try { DriveApp.getFileById(docId).setTrashed(true); } catch (docErr) { console.log('문서 휴지통: ' + docErr); }
      }
      const cache = CacheService.getScriptCache();
      cache.remove(movedName_(a.aid, studentKey));
      cache.remove('WRONG_' + a.aid + '_' + label);
      SpreadsheetApp.flush();
      return { success: true };
    } finally {
      letStudentGo_(hold, mine);
    }
  });
}

/** 예전 과제의 시트에 그대로 보이는 비밀번호를 가린다. */
function hideOldPasswords_(assignment, resultSS, dataSheet, rows) {
  if (!rows.some(function(r) { return r[DCOL_KEY - 1] && !/^h[0-2]:/.test(String(r[DCOL_PASSWORD - 1])); })) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    const fresh = rowsOf_(dataSheet, DCOL_PASSWORD);
    dataSheet.getRange(2, DCOL_PASSWORD, fresh.length, 1).setValues(fresh.map(function(r) {
      return [r[0] ? safePassword_(assignment.aid, String(r[0]).split('|')[0], r[DCOL_PASSWORD - 1]) : ''];
    }));
    const summary = resultSS.getSheetByName(SUMMARY_TAB);
    const n = summary ? summary.getLastRow() - SUMMARY_DATA_START_ROW + 1 : 0;
    if (n > 0) {
      const ids = summary.getRange(SUMMARY_DATA_START_ROW, 1, n, 3).getValues();
      summary.getRange(SUMMARY_DATA_START_ROW, 5, n, 1).setValues(ids.map(function(x) { return [x.join('') ? '설정됨' : '']; }));
    }
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

function saveStudentWriting(payload) {
  if (!payload || !payload.sessionToken) {
    return { error: '세션 정보가 없습니다. 페이지를 새로고침 해주세요.' };
  }

  const verified = verifyStudentToken_(payload.sessionToken);
  if (!verified) {
    return { authExpired: true, error: '로그인한 지 오래되었습니다. 다시 로그인해 주세요.' };
  }

  const assignment = getAssignmentById_(verified.aid);
  if (!assignment) {
    return { error: '과제 정보를 찾을 수 없습니다.' };
  }

  // 작성을 마감했어도 선생님이 고쳐 쓰기를 열어 준 학생은 저장할 수 있다
  if (assignment.writingAllowed === false && !isRevisionOpen_(verified.resultSheetId, verified.studentKey)) {
    return {
      locked: true,
      blockExternalPaste: !!assignment.blockExternalPaste,
      requireFullscreen: assignment.requireFullscreen !== false,
      error: '선생님이 작성을 잠금 처리하여 현재 읽기 전용 상태입니다.'
    };
  }

  const questions = normalizeQuestions_(assignment);
  let answers = [];
  if (Array.isArray(payload.answers)) {
    answers = payload.answers.map(function(a) { return String(a || ''); });
  } else {
    answers = [String(payload.content || '')];
  }
  while (answers.length < questions.length) {
    answers.push('');
  }

  // 시트 한 칸에 다 담기지 않는 글은 자르지 않고 알린다. 글은 학생 화면과 기기에 남아 있다
  const overBy = JSON.stringify(answers).length - ANSWERS_MAX;
  if (overBy > 0) {
    return { tooLong: true, overBy: overBy, error: '글이 너무 길어 저장하지 못했습니다. ' + overBy + '자쯤 줄여 주세요.' };
  }

  const edit = {
    id: /^[a-z0-9]{6,24}$/.test(String(payload.editId || '')) ? String(payload.editId) : '',
    seq: Number(payload.editSeq) || 0,
    baseRev: Number(payload.baseRev) || 0
  };
  const nowStr = formatNowKst_();
  const keyParts = verified.studentKey.split('|');
  const studentIdLabel = keyParts[0] || '';
  const studentName = keyParts[1] || '';

  // 1. 시트에 먼저 저장한다. 시트의 글이 기준이다
  let docJob = null, result;
  const resultSS = SpreadsheetApp.openById(verified.resultSheetId);
  const dataSheet = ensureRawDataSheet_(resultSS);
  const summarySheet = resultSS.getSheetByName(SUMMARY_TAB);
  const logSheet = resultSS.getSheetByName(PASTE_LOG_TAB);
  const holdKey = verified.aid + '_' + studentIdLabel;
  const mine = holdStudent_(holdKey, 15000);
  if (!mine) return { busy: true, error: '다른 창에서 저장하고 있습니다. 잠시 뒤 저절로 다시 저장합니다.' };

  try {
    const lastRow = dataSheet.getLastRow();
    if (lastRow < 2) {
      return { error: '명단에서 학생 정보를 찾을 수 없습니다.' };
    }

    const keys = dataSheet.getRange(2, 1, lastRow - 1, 1).getValues();
    let rowIdx = -1;
    for (let i = 0; i < keys.length; i++) {
      if (String(keys[i][0]) === verified.studentKey) {
        rowIdx = i + 2;
        break;
      }
    }
    if (rowIdx === -1) {
      return { error: '등록된 학생 행을 찾을 수 없습니다.' };
    }

    const row = dataSheet.getRange(rowIdx, 1, 1, DCOL_REV).getValues()[0];
    // 선생님이 학번을 고친 뒤 같은 학번·이름으로 다른 학생이 새로 등록했다면, 옛 창은 그 학생의 글을 건드리지 못한다
    if (timeMs_(row[DCOL_REG_AT - 1]) > Number(verified.iat) + 2000) {
      return { error: '학번이 바뀌었습니다. 쓴 글을 복사해 두고, 새 학번으로 다시 들어와 주세요.' };
    }

    const saved = parseStudentAnswers_(row[DCOL_ANSWERS_JSON - 1], String(row[DCOL_CONTENT - 1] || ''), questions.length);
    const now = readRev_(row[DCOL_REV - 1]);
    let rev = now.rev, owner = now;
    if (edit.id) {
      const sameText = JSON.stringify(saved) === JSON.stringify(answers);
      if (now.editId === edit.id && edit.seq <= now.seq) {
        // 같은 창에서 먼저 보낸 글이 늦게 도착했다. 더 새로운 글을 그대로 둔다
        return { success: true, stale: true, savedAt: cellTime_(row[DCOL_SAVED_AT - 1]), rev: rev, acceptedEventIds: [] };
      }
      if (payload.unchanged === true) {
        // 글은 그대로이고 시간과 기록만 보낸 것이다. 다른 창에서 쓴 글을 건드리지 않는다
        answers = saved;
      } else if (!sameText && now.editId !== edit.id && edit.baseRev !== now.rev) {
        return { conflict: true, rev: rev, answers: saved, savedAt: cellTime_(row[DCOL_SAVED_AT - 1]), error: '다른 창이나 기기에서 쓴 글이 있습니다.' };
      } else {
        if (!sameText) rev++;
        owner = { editId: edit.id, seq: edit.seq };
      }
    } else if (JSON.stringify(saved) !== JSON.stringify(answers)) {
      rev++;
      owner = { editId: '', seq: 0 };
    }
    let revText = rev + '|' + owner.editId + '|' + owner.seq;
    const prevCharCount = saved.reduce(function(acc, cur) { return acc + cur.length; }, 0);
    const combinedContent = buildCombinedContent_(questions, answers);
    const totalCharCount = answers.reduce(function(acc, cur) { return acc + cur.length; }, 0);

    let existingEvents = [];
    try {
      existingEvents = JSON.parse(String(row[DCOL_EVENTS_JSON - 1] || '[]'));
      if (!Array.isArray(existingEvents)) existingEvents = [];
    } catch (parseErr) {
      existingEvents = [];
    }

    const existingIds = {};
    for (let i = 0; i < existingEvents.length; i++) {
      if (existingEvents[i] && existingEvents[i].id) {
        existingIds[existingEvents[i].id] = true;
      }
    }

    const incomingEvents = Array.isArray(payload.newEvents) ? payload.newEvents : [];
    const newlyAcceptedEvents = [];

    for (let i = 0; i < incomingEvents.length; i++) {
      const ev = incomingEvents[i];
      if (!ev || !ev.id || existingIds[ev.id] || EVENT_TYPES.indexOf(String(ev.type)) === -1) continue;

      const cleanEv = {
        id: String(ev.id).substring(0, 60),
        time: String(ev.time || nowStr).substring(0, 25),
        type: String(ev.type || 'EXTERNAL_PASTE'),
        qNum: Number(ev.qNum) || 1,
        charCount: Number(ev.charCount) || 0,
        afterAway: !!ev.afterAway,
        awaySec: Number(ev.awaySec) || 0,
        text: String(ev.text || '').substring(0, 1800)
      };

      existingIds[cleanEv.id] = true;
      existingEvents.push(cleanEv);
      newlyAcceptedEvents.push(cleanEv);
    }

    let extPasteCount = 0;
    let extPasteChars = 0;
    let intPasteCount = 0;
    let blkPasteCount = 0;
    let fsExitCount = 0;

    for (let i = 0; i < existingEvents.length; i++) {
      const ev = existingEvents[i];
      if (ev.type === 'EXTERNAL_PASTE' || ev.type === 'EXTERNAL_DROP' || ev.type === 'BULK_INSERT') {
        extPasteCount++;
        extPasteChars += Number(ev.charCount) || 0;
      } else if (ev.type === 'INTERNAL_PASTE') {
        intPasteCount++;
      } else if (ev.type === 'BLOCKED_PASTE') {
        blkPasteCount++;
      } else if (ev.type === 'FULLSCREEN_EXIT' || ev.type === 'WINDOW_SWITCH') {
        fsExitCount++;
      }
    }

    const started = (row[DCOL_STARTED - 1] === true || String(row[DCOL_STARTED - 1]) === 'true' || payload.started === true);
    const activeSeconds = Math.max(Number(row[DCOL_ACTIVE_SEC - 1]) || 0, Number(payload.activeSeconds) || 0);
    const blurCount = Math.max(Number(row[DCOL_BLUR_CNT - 1]) || 0, Number(payload.blurCount) || 0, fsExitCount);
    const awaySeconds = Math.max(Number(row[DCOL_AWAY_SEC - 1]) || 0, Number(payload.awaySeconds) || 0);

    let trimmedEvents = existingEvents.slice(-140);
    let eventsJson = JSON.stringify(trimmedEvents);
    while (eventsJson.length > 44000 && trimmedEvents.length > 10) {
      trimmedEvents = trimmedEvents.slice(Math.ceil(trimmedEvents.length * 0.25));
      eventsJson = JSON.stringify(trimmedEvents);
    }

    const nowMs = Date.now();
    const oddNow = oddGrowth_(prevCharCount, totalCharCount, newlyAcceptedEvents, now.t || timeMs_(row[DCOL_REG_AT - 1]), nowMs);
    const oddN = now.oddN + (oddNow ? 1 : 0), oddChars = now.oddChars + oddNow;
    revText += '|' + nowMs + '|' + oddN + '|' + oddChars + (now.imp ? '|' + now.imp : '');

    const safeCellContent = combinedContent.length > 44000 ? combinedContent.substring(0, 44000) : combinedContent;
    const answersJson = JSON.stringify(answers);

    row[DCOL_STARTED - 1] = started;
    row[DCOL_ACTIVE_SEC - 1] = activeSeconds;
    row[DCOL_EXT_PASTE_CNT - 1] = extPasteCount;
    row[DCOL_EXT_PASTE_CHARS - 1] = extPasteChars;
    row[DCOL_INT_PASTE_CNT - 1] = intPasteCount;
    row[DCOL_BLK_PASTE_CNT - 1] = blkPasteCount;
    row[DCOL_BLUR_CNT - 1] = blurCount;
    row[DCOL_AWAY_SEC - 1] = awaySeconds;
    row[DCOL_SAVED_AT - 1] = nowStr;
    row[DCOL_CHAR_CNT - 1] = totalCharCount;
    row[DCOL_CONTENT - 1] = safeCell_(safeCellContent);
    row[DCOL_EVENTS_JSON - 1] = eventsJson;
    row[DCOL_ANSWERS_JSON - 1] = answersJson;
    row[DCOL_REV - 1] = revText;
    const safePw = safePassword_(assignment.aid, studentIdLabel, row[DCOL_PASSWORD - 1]);
    if (safePw !== row[DCOL_PASSWORD - 1]) dataSheet.getRange(rowIdx, DCOL_PASSWORD).setValue(safePw);

    // 이름과 문서 주소 칸은 건드리지 않고, 글과 기록 칸만 쓴다
    dataSheet.getRange(rowIdx, DCOL_STARTED, 1, DCOL_REV - DCOL_STARTED + 1).setValues([row.slice(DCOL_STARTED - 1)]);

    const verdictInfo = evaluateStudentVerdict_({
      started: started,
      charCount: totalCharCount,
      extPasteCount: extPasteCount,
      extPasteChars: extPasteChars,
      blkPasteCount: blkPasteCount,
      blurCount: blurCount,
      fsExitCount: fsExitCount,
      odd: oddN > 0 || tooFast_(totalCharCount - now.imp, extPasteChars, activeSeconds),
      imported: now.imp > 0
    });

    if (summarySheet) {
      writeSummaryRow_(summarySheet, {
        grade: row[DCOL_GRADE - 1],
        classNum: row[DCOL_CLASS - 1],
        number: row[DCOL_NUMBER - 1],
        name: row[DCOL_NAME - 1],
        regAt: row[DCOL_REG_AT - 1],
        docUrl: row[DCOL_DOC_URL - 1],
        started: started,
        savedAt: nowStr,
        charCount: totalCharCount,
        activeSeconds: activeSeconds,
        extPasteCount: extPasteCount,
        extPasteChars: extPasteChars,
        blurCount: blurCount,
        verdict: verdictInfo.label,
        verdictBg: verdictInfo.sheetBg,
        verdictFg: verdictInfo.sheetFg
      });
    }

    if (logSheet && newlyAcceptedEvents.length > 0) {
      const multiQ = questions.length > 1;
      const stuDocUrl = String(row[DCOL_DOC_URL - 1] || '');
      const stuShortLink = stuDocUrl ? makeHyperlinkFormula_(stuDocUrl, studentName) : studentName;
      const logRows = newlyAcceptedEvents.map(function(ev) {
        const qPrefix = (multiQ && ev.qNum && ev.type !== 'FULLSCREEN_EXIT' && ev.type !== 'WINDOW_SWITCH')
          ? ('[문항 ' + ev.qNum + '] ')
          : '';
        return [
          safeCell_(ev.time),
          "'" + studentIdLabel,   // 1-3-1이 날짜로 바뀌지 않게 글자로 적는다
          stuShortLink,
          qPrefix + formatEventTypeLabel_(ev.type),
          ev.charCount,
          ev.afterAway ? ('예 (' + ev.awaySec + '초 이탈 직후)') : (ev.awaySec > 0 ? (ev.awaySec + '초 이탈') : '아니오'),
          safeCell_(ev.text)
        ];
      });
      const logLock = LockService.getScriptLock();
      logLock.waitLock(20000);
      try {
      const logStartRow = logSheet.getLastRow() + 1;
      const logRange = logSheet.getRange(logStartRow, 1, logRows.length, 7);
      logRange.setValues(logRows);
      logRange
        .setBackground(WONGOJI_PAPER_BG)
        .setFontColor(WONGOJI_INK)
        .setVerticalAlignment('middle')
        .setBorder(true, true, true, true, true, true, WONGOJI_BORDER, SpreadsheetApp.BorderStyle.SOLID);
      logSheet.getRange(logStartRow, 3, logRows.length, 1)
        .setFontColor(WONGOJI_ACCENT)
        .setFontWeight('bold')
        .setHorizontalAlignment('center');
      SpreadsheetApp.flush();
      } finally {
        logLock.releaseLock();
      }
    }

    const traceSeq = appendTrace_(resultSS, verified.studentKey, payload.trace);

    if (payload.updateDoc !== false) docJob = { docId: String(row[DCOL_DOC_ID - 1] || ''), rowIdx: rowIdx, revText: revText, combined: combinedContent };
    result = {
      success: true,
      savedAt: nowStr,
      rev: rev,
      locked: false,
      traceSeq: traceSeq,
      feedbackAt: assignment.feedbackAt || '',
      peer: peerOpts_(assignment),
      blockExternalPaste: !!assignment.blockExternalPaste,
      requireFullscreen: assignment.requireFullscreen !== false,
      acceptedEventIds: newlyAcceptedEvents.map(function(ev) { return ev.id; }),
      stats: {
        externalPasteCount: extPasteCount,
        externalPasteChars: extPasteChars,
        blockedPasteCount: blkPasteCount,
        verdict: verdictInfo.label
      }
    };
  } catch (e) {
    return { error: '자동 저장 중 오류 발생: ' + String(e).substring(0, 180) };
  } finally {
    SpreadsheetApp.flush();
    letStudentGo_(holdKey, mine);
  }

  // 2. 학생별 Google 문서는 차례를 넘긴 뒤에 고친다. 그사이 더 새로운 글이 저장되었으면 쓰지 않는다
  if (docJob) {
    try {
      const docId = docJob.docId || createStudentDoc_(resultSS, dataSheet, assignment, verified.studentKey);
      if (String(dataSheet.getRange(docJob.rowIdx, DCOL_REV).getValue()) === docJob.revText) {
        const doc = DocumentApp.openById(docId);
        writeStudentDocBody_(doc, assignment.name, studentIdLabel, studentName, questions, answers, docJob.combined, nowStr);
        doc.saveAndClose();
      }
    } catch (docErr) {
      console.log('학생 Google 문서 저장 오류: ' + docErr);
      result.docFailed = true;
    }
  }
  return result;
}

// ─────────────────────────────────────────────────────────
// 다른 곳에서 받은 글 가져오기
// ─────────────────────────────────────────────────────────

/** 주소나 번호에서 드라이브 폴더 번호를 꺼낸다. */
function driveFolderId_(raw) {
  const s = String(raw || '').trim();
  const m = s.match(/\/folders\/([\w-]{15,})/) || s.match(/[?&]id=([\w-]{15,})/) || s.match(/^([\w-]{15,})$/);
  return m ? m[1] : '';
}

/**
 * 파일 이름에서 학년·반·번호·이름을 짐작한다. 못 찾은 칸은 비워 두고, 선생님이 화면에서 채운다.
 * '10312 김가상', '김가상_10312', '1-3-12 김가상', '1학년 3반 12번 김가상', '1312 김가상' 을 알아본다.
 */
function parseImportName_(fileName) {
  let s = String(fileName || '').normalize('NFC').replace(/\.(docx?|hwpx?|pdf|txt)$/i, '').replace(/의 사본|사본\s*\d*|\(\d+\)|copy of/gi, ' ');
  const out = { grade: '', classNum: '', number: '', name: '' };
  const take = function(m, g, c, n) { out.grade = plainNo_(g); out.classNum = plainNo_(c); out.number = plainNo_(n); s = s.replace(m, ' '); };
  let m;
  if ((m = s.match(/(\d{1,2})\s*학년\s*(\d{1,2})\s*반\s*(\d{1,2})\s*번?/))) take(m[0], m[1], m[2], m[3]);
  else if ((m = s.match(/(?:^|\D)(\d{1,2})\s*[-.]\s*(\d{1,2})\s*[-.]\s*(\d{1,2})(?!\d)/))) take(m[0], m[1], m[2], m[3]);
  else if ((m = s.match(/(?:^|\D)(\d)(\d{2})(\d{2})(?!\d)/))) take(m[0], m[1], m[2], m[3]);
  else if ((m = s.match(/(?:^|\D)(\d)(\d)(\d{2})(?!\d)/))) take(m[0], m[1], m[2], m[3]);
  // 이름: 남은 글에서 한글 두 자에서 다섯 자, 없으면 영문 이름
  const words = s.split(/[\s_\-.,()\[\]]+/).filter(function(w) { return w; });
  const ko = words.filter(function(w) { return /^[가-힣]{2,5}$/.test(w) && !/(학년|과제|논술|서술|글쓰기|수행|평가|제출|최종|수정|활동지|학습지|답안|문서|제목|사본|국어|독서|문학)/.test(w); });
  const en = words.filter(function(w) { return /^[A-Za-z]{2,20}$/.test(w); });
  out.name = ko.length ? ko[0] : en.join(' ').substring(0, 20);
  return out;
}

/** 구글 문서의 글. 표 안의 글도 줄마다 나온다. 구글 문서가 아니면 던진다. */
function importDocText_(fileId) {
  if (DriveApp.getFileById(String(fileId)).getMimeType() !== MimeType.GOOGLE_DOCS) throw new Error('구글 문서만 가져올 수 있습니다.');
  const text = DocumentApp.openById(String(fileId)).getBody().getText();
  return String(text).normalize('NFC').replace(/\r\n?/g, '\n').replace(/\u000b/g, '\n').replace(/[ \t\u00a0]+\n/g, '\n');
}
function importNorm_(line) { return String(line).replace(/\s+/g, ' ').trim(); }
/** 제목을 견줄 때는 앞의 번호('1.', '2)', '[문항 3]')와 띄어쓰기 차이를 보지 않는다. */
function importKey_(line) {
  return importNorm_(line).replace(/^[\[(<]?\s*문항\s*\d+\s*[\])>]?\s*[.:)]?\s*/, '').replace(/^\d{1,2}\s*[.)]\s*/, '').replace(/\s+/g, '');
}

/**
 * 문서 안에 적힌 학번과 이름을 찾는다('학번' 다음 줄, '학번: 20411' 꼴). 찾은 줄 번호도 돌려주어 글에서 뺄 수 있게 한다.
 */
function importDocId_(lines) {
  const out = { grade: '', classNum: '', number: '', name: '', skip: {} };
  const valueOf = function(i, label) {
    const m = importNorm_(lines[i]).match(new RegExp('^(?:' + label + ')\\s*(?:[:：]\\s*(.*))?$'));   // '이름'만 있는 줄이나 '이름: …' 꼴만. '이름이 …'로 시작하는 글은 아니다
    if (!m) return null;
    if (m[1]) return { v: m[1], at: [i] };
    // 표에서는 칸마다 한 줄이다. 값은 바로 다음 줄이고, 비어 있으면 빈 값이다(그다음 줄을 값으로 잘못 읽지 않는다)
    const next = i + 1 < lines.length ? importNorm_(lines[i + 1]) : '';
    return next && !/^(학번|이름|성명)\s*[:：]?$/.test(next) ? { v: next, at: [i, i + 1] } : { v: '', at: [i] };
  };
  let idText = '', nameText = '';
  for (let i = 0; i < lines.length && i < 60; i++) {
    const id = !idText && valueOf(i, '학번'), nm = !nameText && valueOf(i, '이름|성명');
    if (id && /\d/.test(id.v) && id.v.length <= 20) { idText = id.v; id.at.forEach(function(k) { out.skip[k] = true; }); }
    else if (id && !id.v) out.skip[i] = true;                       // 값이 빈 '학번' 칸: 이름표만 글에서 뺀다
    else if (nm && nm.v && nm.v.length <= 20 && /^[가-힣A-Za-z][가-힣A-Za-z .·-]*$/.test(nm.v)) { nameText = nm.v; nm.at.forEach(function(k) { out.skip[k] = true; }); }
    else if (nm && !nm.v) out.skip[i] = true;
  }
  if (idText) { const g = parseImportName_(idText); out.grade = g.grade; out.classNum = g.classNum; out.number = g.number; }
  if (nameText && !/[|<>=+@"\t]/.test(nameText)) out.name = nameText;
  return out;
}

/**
 * 글을 문항 제목을 기준으로 나눈다. 제목 줄과 그다음 제목 줄 사이가 그 문항의 답이다.
 * 제목을 차례대로 모두 찾았을 때만 나눈다. 하나라도 못 찾으면 나누지 않고 통째로 첫 문항에 넣는다(조용히 틀리게 넣지 않는다).
 *  drop: 제목 바로 아래에 있는 안내 문장들. 답의 맨 앞에 그대로 있으면 뺀다.
 *  preface: 첫 제목 앞의 글(학번·이름 줄은 빼고)을 첫 문항 답의 앞에 붙일지.
 */
function splitImportText_(text, titles, drop, preface) {
  const lines = String(text).split('\n'), id = importDocId_(lines);
  const clean = function(list) { return list.join('\n').replace(/\n{3,}/g, '\n\n').trim(); };
  const body = lines.filter(function(l, i) { return !id.skip[i]; });
  titles = (titles || []).map(importKey_).filter(function(t) { return t; });
  const whole = function(missing) { return { split: false, missing: missing, answers: [clean(body)], id: id }; };
  if (titles.length < 1) return whole([]);
  const at = [], missing = [];
  let pos = 0;
  for (let t = 0; t < titles.length; t++) {
    let hit = -1;
    for (let i = pos; i < body.length; i++) { if (importKey_(body[i]) === titles[t]) { hit = i; break; } }
    if (hit === -1) { missing.push(t); continue; }
    at[t] = hit; pos = hit + 1;
  }
  if (missing.length) return whole(missing);
  const dropSet = {};
  (drop || []).forEach(function(d) { const k = importKey_(d); if (k) dropSet[k] = true; });
  const answers = titles.map(function(t, i) {
    const part = body.slice(at[i] + 1, i + 1 < titles.length ? at[i + 1] : body.length);
    while (part.length && (!importNorm_(part[0]) || dropSet[importKey_(part[0])])) part.shift();
    return clean(part);
  });
  if (preface !== false) {
    const head = clean(body.slice(0, at[0]));
    if (head) answers[0] = head + (answers[0] ? '\n\n' + answers[0] : '');
  }
  return { split: true, missing: [], answers: answers, id: id };
}

/**
 * 폴더 안의 구글 문서 목록, 학번·이름(파일 이름에서, 없으면 문서 안의 '학번'·'이름' 칸에서),
 * 그리고 여러 문서에 똑같이 들어 있는 줄(활동지에 원래 있던 제목·안내문)을 돌려준다. 학생이 쓴 글은 돌려주지 않는다.
 * aid 를 주면 그 과제에 이미 있는 학번을 알려 준다.
 */
function scanImportFolder(teacherToken, folderUrl, aid) {
  if (!verifyTeacherToken_(teacherToken)) return { error: '교사 인증이 만료되었습니다. 다시 로그인해 주세요.', authExpired: true };
  const assignment = aid ? getAssignmentById_(aid) : null;
  if (aid && !assignment) return { error: '해당 과제를 찾을 수 없습니다.' };
  const id = driveFolderId_(folderUrl);
  if (!id) return { error: '구글 드라이브 폴더 주소를 붙여넣어 주세요. 주소에 /folders/ 가 들어 있습니다.' };
  let folder;
  try { folder = DriveApp.getFolderById(id); folder.getName(); } catch (e) {
    return { error: '폴더를 열지 못했습니다. 이 대시보드를 만든 구글 계정으로 볼 수 있는 폴더인지 확인해 주세요.' };
  }
  try {
    const t0 = Date.now(), files = [], it = folder.getFilesByType(MimeType.GOOGLE_DOCS);
    let more = false;
    while (it.hasNext()) {
      if (files.length >= 200) { more = true; break; }
      const f = it.next();
      const g = parseImportName_(f.getName());
      files.push({ id: f.getId(), file: f.getName(), grade: g.grade, classNum: g.classNum, number: g.number, name: g.name });
    }
    let others = 0;
    const all = folder.getFiles();
    for (let n = 0; all.hasNext() && n < 400; n++) { if (all.next().getMimeType() !== MimeType.GOOGLE_DOCS) others++; }

    // 문서를 읽는 것은 느리다. 견줄 문서 몇 개와, 파일 이름만으로 학번·이름을 알 수 없는 문서만 시간 안에서 읽는다
    const texts = {};
    const linesOf = function(f) {
      if (!(f.id in texts)) { try { texts[f.id] = importDocText_(f.id).split('\n'); } catch (e) { texts[f.id] = null; } }
      return texts[f.id];
    };
    const sample = files.slice(0, 6).map(linesOf).filter(function(l) { return l && l.some(importNorm_); });
    files.forEach(function(f) {
      if (f.grade && f.classNum && f.number && f.name) return;
      if (!(f.id in texts) && Date.now() - t0 > 90000) return;
      const lines = linesOf(f);
      if (!lines) return;
      const d = importDocId_(lines);
      // 파일 이름에 학번이 없으면 이름도 믿기 어렵다('활동지 - 가' 같은 이름). 문서 안에 적힌 것을 쓴다
      if (!f.grade || !f.classNum || !f.number) {
        if (d.grade) { f.grade = d.grade; f.classNum = d.classNum; f.number = d.number; }
        if (d.name) f.name = d.name;
      } else if (!f.name && d.name) f.name = d.name;
    });

    // 견준 문서에 모두(넷 이상이면 하나쯤 빠져도) 들어 있는 줄
    let common = [];
    if (sample.length >= 2) {
      const sets = sample.map(function(lines) { const s = {}; lines.forEach(function(l) { const k = importKey_(l); if (k) s[k] = true; }); return s; });
      const need = sample.length >= 4 ? sample.length - 1 : sample.length, seen = {};
      const skip = importDocId_(sample[0]).skip;
      let lastCommon = false;
      sample[0].forEach(function(l, i) {
        const text = importNorm_(l), k = importKey_(l);
        if (!text) return;
        const ok = !skip[i] && text.length >= 2 && text.length <= 200 && !seen[k] && sets.filter(function(s) { return s[k]; }).length >= need;
        if (ok) { seen[k] = true; common.push({ text: text, adj: lastCommon }); }
        lastCommon = ok;
      });
      common = common.slice(0, 60);
    }

    files.sort(function(a, b) {
      return (Number(a.grade) - Number(b.grade)) || (Number(a.classNum) - Number(b.classNum)) || (Number(a.number) - Number(b.number)) || String(a.file).localeCompare(String(b.file));
    });
    const out = { success: true, folderName: folder.getName(), files: files, more: more, others: others, common: common, sampled: sample.length };
    if (assignment) {
      const have = {};
      const dataSheet = SpreadsheetApp.openById(assignment.resultSheetId).getSheetByName(RAW_DATA_TAB);
      if (dataSheet && dataSheet.getLastRow() > 1) {
        dataSheet.getRange(2, 2, dataSheet.getLastRow() - 1, 3).getValues().forEach(function(r) { have[plainNo_(r[0]) + '-' + plainNo_(r[1]) + '-' + plainNo_(r[2])] = true; });
      }
      files.forEach(function(f) { f.exists = !!(f.grade && have[f.grade + '-' + f.classNum + '-' + f.number]); });
      const qs = normalizeQuestions_(assignment);
      out.questions = qs.length; out.titles = qs.map(function(q) { return q.title; }); out.locked = assignment.writingAllowed === false;
    }
    return out;
  } catch (e) {
    return { error: '폴더를 읽지 못했습니다: ' + String(e).substring(0, 160) };
  }
}
/** 2.3.2의 이름. 화면이 예전 것일 때를 위해 남겨 둔다. */
function listImportFiles(teacherToken, aid, folderUrl) { return scanImportFolder(teacherToken, folderUrl, aid); }

/** 과제에서 쓸 나누기 기준. 화면이 보낸 것이 없으면, 문항이 둘 이상인 과제는 그 문항 제목으로 나눈다. */
function importPlan_(questions, opts) {
  opts = opts || {};
  if (opts.whole === true) return { titles: [], drop: [], preface: true };
  if (Array.isArray(opts.titles) && opts.titles.length) return { titles: opts.titles.slice(0, 30).map(String), drop: (opts.drop || []).slice(0, 120).map(String), preface: opts.preface !== false };
  if (questions.length < 2) return { titles: [], drop: [], preface: true };
  const drop = [];
  questions.forEach(function(q) { String(q.guide || '').split('\n').forEach(function(l) { if (importNorm_(l)) drop.push(l); }); });
  return { titles: questions.map(function(q) { return q.title; }), drop: drop, preface: true };
}

/** 가져오기 전에, 문서 하나가 문항별로 어떻게 나뉘는지 선생님에게 보여 준다. */
function previewImportSplit(teacherToken, fileId, opts, aid) {
  if (!verifyTeacherToken_(teacherToken)) return { error: '교사 인증이 만료되었습니다. 다시 로그인해 주세요.', authExpired: true };
  const assignment = aid ? getAssignmentById_(aid) : null;
  let text;
  try { text = importDocText_(fileId); } catch (e) { return { error: /구글 문서만/.test(String(e)) ? '구글 문서만 가져올 수 있습니다.' : '문서를 열지 못했습니다.' }; }
  // 과제를 주면 그 과제의 문항 제목과 작성 조건으로, 아니면 화면이 보낸 기준으로 나눠 본다
  const plan = importPlan_(assignment ? normalizeQuestions_(assignment) : [''], opts);
  const r = splitImportText_(text, plan.titles, plan.drop, plan.preface);
  return { success: true, split: r.split, missing: r.missing, answers: r.answers.map(function(a) { return a.length > 1200 ? a.substring(0, 1200) + ' …' : a; }), chars: r.answers.map(function(a) { return a.length; }) };
}

/**
 * 구글 문서 하나를 학생 한 명의 글로 들여온다. 문서의 글은 이 사본의 시트로만 옮겨지고 다른 곳으로 가지 않는다.
 * 학생이 직접 쓴 글과 같은 길(등록 → 저장 → 제출)로 넣고, 쓰는 과정의 기록이 없으므로 '가져온 글'이라고 적어 둔다.
 * 이미 있는 학번은 건드리지 않는다. 문항 제목을 문서에서 모두 찾으면 문항별로 나눠 넣고, 못 찾으면 통째로 첫 문항에 넣는다.
 */
function importStudentDoc(teacherToken, aid, fileId, info, opts) {
  if (!verifyTeacherToken_(teacherToken)) return { error: '교사 인증이 만료되었습니다. 다시 로그인해 주세요.', authExpired: true };
  const assignment = getAssignmentById_(aid);
  if (!assignment) return { error: '해당 과제를 찾을 수 없습니다.' };
  if (assignment.writingAllowed === false) return { error: '작성을 마감한 과제에는 가져올 수 없습니다. [작성 허용]으로 바꾼 뒤 다시 해 주세요.' };
  info = info || {};
  const g = plainNo_(info.grade), c = plainNo_(info.classNum), n = plainNo_(info.number), name = String(info.name || '').trim();
  if (!g || !c || !n || !name) return { error: '학년·반·번호·이름을 모두 채워 주세요.' };
  try {
    const resultSS = SpreadsheetApp.openById(assignment.resultSheetId);
    const dataSheet = ensureRawDataSheet_(resultSS);
    if (findStudentRow_(dataSheet, g, c, n)) return { exists: true, error: '이미 있는 학번입니다. 건너뛰었습니다.' };
    let text = '';
    try { text = importDocText_(fileId); } catch (e) {
      return { error: /구글 문서만/.test(String(e)) ? '구글 문서만 가져올 수 있습니다.' : '문서를 열지 못했습니다.' };
    }
    const questions = normalizeQuestions_(assignment);
    const plan = importPlan_(questions, opts);
    const wantSplit = plan.titles.length > 0 && plan.titles.length === questions.length;
    const parts = splitImportText_(text, wantSplit ? plan.titles : [], plan.drop, plan.preface);
    const answers = questions.map(function(q, i) { return parts.answers[i] || ''; });
    const chars = answers.reduce(function(a, b) { return a + b.length; }, 0);
    if (!chars) return { error: '문서에 글이 없습니다.' };
    const overBy = JSON.stringify(answers).length - ANSWERS_MAX;
    if (overBy > 0) return { error: '글이 너무 길어 가져오지 못했습니다(' + overBy + '자쯤 넘침).' };

    // 비밀번호는 아무도 모르는 값으로 둔다. 학생이 이어 쓰게 하려면 선생님이 [비밀번호 다시 정하기]로 새로 준다
    const reg = studentLoginOrRegister({ aid: aid, grade: g, classNum: c, number: n, name: name, password: String(100000 + Math.floor(Math.random() * 900000)) });
    if (reg.error || !reg.isNew) return { exists: !reg.error, error: reg.error || '이미 있는 학번입니다. 건너뛰었습니다.' };
    const saved = saveStudentWriting({ sessionToken: reg.sessionToken, answers: answers, started: true });
    if (!saved || !saved.success) return { error: (saved && saved.error) || '글을 저장하지 못했습니다.' };

    // 한꺼번에 들어온 글이라 '기록과 글이 맞지 않음'으로 잡힌다. 가져온 글이라고 적어 그 표시를 지운다
    const found = findStudentRow_(dataSheet, g, c, n);
    if (found) {
      const rev = readRev_(found.row[DCOL_REV - 1]);
      dataSheet.getRange(found.idx, DCOL_REV).setValue([rev.rev, rev.editId, rev.seq, rev.t || Date.now(), 0, 0, chars].join('|'));
      const summarySheet = resultSS.getSheetByName(SUMMARY_TAB);
      if (summarySheet) {
        const row = dataSheet.getRange(found.idx, 1, 1, DCOL_REV).getValues()[0];
        const v = evaluateStudentVerdict_({ started: true, charCount: chars, extPasteCount: 0, extPasteChars: 0, blkPasteCount: 0, blurCount: 0, fsExitCount: 0, odd: false, imported: true });
        writeSummaryRow_(summarySheet, {
          grade: g, classNum: c, number: n, name: name, regAt: row[DCOL_REG_AT - 1], docUrl: row[DCOL_DOC_URL - 1], started: true, savedAt: saved.savedAt,
          charCount: chars, activeSeconds: 0, extPasteCount: 0, extPasteChars: 0, blurCount: 0, verdict: v.label, verdictBg: v.sheetBg, verdictFg: v.sheetFg
        });
      }
    }
    const sub = submitWork(reg.sessionToken);
    return { success: true, chars: chars, studentKey: g + '-' + c + '-' + n + '|' + name, submitted: !!(sub && sub.success), docFailed: !!saved.docFailed,
      split: parts.split, unsplit: wantSplit && !parts.split };
  } catch (e) {
    return { error: '가져오지 못했습니다: ' + String(e).substring(0, 160) };
  }
}

/** 학생의 구글 문서를 만들고 시트에 주소를 적는다. 만드는 동안에는 다른 학생을 기다리게 하지 않는다. */
function createStudentDoc_(ss, dataSheet, assignment, studentKey) {
  const label = studentKey.split('|')[0], name = studentKey.split('|')[1] || '', docKey = 'DOC_' + assignment.aid + '_' + label;
  const mine = holdStudent_(docKey, 20000);
  if (!mine) throw new Error('다른 창에서 문서를 만들고 있습니다.');
  try {
  const p = label.split('-');
  const found = findStudentRow_(dataSheet, p[0], p[1], p[2]);
  if (!found) throw new Error('명단에 없는 학생입니다.');
  if (found.row[DCOL_DOC_ID - 1]) return String(found.row[DCOL_DOC_ID - 1]);
  const doc = DocumentApp.create('[' + label + '] ' + name + ' — ' + assignment.name);
  const docId = doc.getId(), docUrl = doc.getUrl();
  doc.saveAndClose();
  const file = DriveApp.getFileById(docId);
  file.moveTo(DriveApp.getFolderById(assignment.studentFolderId));
    dataSheet.getRange(found.idx, DCOL_DOC_ID, 1, 2).setValues([[docId, docUrl]]);
    const summary = ss.getSheetByName(SUMMARY_TAB);
    if (summary) {
      const idx = findSummaryRow_(summary, p[0], p[1], p[2]).idx;
      summary.getRange(idx, 4).setValue(makeHyperlinkFormula_(docUrl, name));
      summary.getRange(idx, 7).setValue(makeHyperlinkFormula_(docUrl, name)).setFontColor(WONGOJI_ACCENT).setFontWeight('bold').setFontLine('underline');
    }
    SpreadsheetApp.flush();
    return docId;
  } finally {
    letStudentGo_(docKey, mine);
  }
}

function readRev_(v) {
  const p = String(v || '').split('|');
  // 뒤의 넷: 지난 저장 시각(ms), 기록과 맞지 않게 글이 늘어난 횟수, 그 글자 수, 선생님이 다른 곳에서 가져온 글자 수
  return { rev: Number(p[0]) || 0, editId: p[1] || '', seq: Number(p[2]) || 0, t: Number(p[3]) || 0, oddN: Number(p[4]) || 0, oddChars: Number(p[5]) || 0, imp: Number(p[6]) || 0 };
}

// 사람이 칠 수 있는 속도보다 넉넉히 잡는다. 빠른 사람도 1초에 서너 자다
const ODD_CPS = 6, ODD_SLACK = 200, ODD_MIN = 250;

function timeMs_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return v.getTime();
  return Date.parse(String(v || '').replace(' ', 'T') + '+09:00') || 0;
}

/**
 * 지난 저장 뒤로 글이 늘어난 양이, 그 사이 흐른 시간에 칠 수 있는 양과 알려 온 붙여넣기를 넘는지 본다.
 * 학생 화면이 알려 주는 값이 아니라 서버의 시계로 재므로, 화면의 감지를 꺼도 남는다.
 */
function oddGrowth_(prevLen, newLen, events, sinceMs, nowMs) {
  const growth = newLen - prevLen;
  if (!sinceMs || growth < ODD_MIN) return 0;
  let pasted = 0, moved = 0;
  events.forEach(function(ev) {
    const n = Math.max(0, Number(ev.charCount) || 0);
    if (ev.type === 'EXTERNAL_PASTE' || ev.type === 'EXTERNAL_DROP' || ev.type === 'BULK_INSERT') pasted += n;
    else if (ev.type === 'INTERNAL_PASTE') moved += n;
  });
  const told = pasted + Math.min(moved, prevLen);
  const can = Math.max(0, (nowMs - sinceMs) / 1000) * ODD_CPS + ODD_SLACK;
  return growth - told > can ? growth - told : 0;
}


// ─────────────────────────────────────────────────────────
// 5. 문항 정규화 · 문서 본문 포맷 · 판정 헬퍼
// ─────────────────────────────────────────────────────────

function sanitizeQuestionsInput_(rawQuestions, fallbackPrompt) {
  const out = [];
  if (Array.isArray(rawQuestions)) {
    for (let i = 0; i < rawQuestions.length; i++) {
      const q = rawQuestions[i];
      if (!q) continue;
      const title = String(q.title || '').trim();
      const guide = String(q.guide || '').trim();
      if (title || guide) {
        out.push({ title: title, guide: guide });
      }
    }
  }
  if (out.length === 0) {
    const fb = String(fallbackPrompt || '').trim();
    out.push({ title: fb, guide: '' });
  }
  return out;
}

function normalizeQuestions_(assignment) {
  if (!assignment) return [{ title: '', guide: '' }];
  if (Array.isArray(assignment.questions) && assignment.questions.length > 0) {
    return assignment.questions.map(function(q) {
      return {
        title: String((q && q.title) || '').trim(),
        guide: String((q && q.guide) || '').trim()
      };
    });
  }
  return [{ title: String(assignment.prompt || '').trim(), guide: '' }];
}

function parseStudentAnswers_(rawAnswersJson, fallbackContent, questionCount) {
  let arr = null;
  if (rawAnswersJson) {
    try {
      const parsed = JSON.parse(String(rawAnswersJson));
      if (Array.isArray(parsed)) {
        arr = parsed.map(function(x) { return String(x || ''); });
      }
    } catch (e) {}
  }
  if (!arr) {
    arr = [String(fallbackContent || '')];
  }
  while (arr.length < Math.max(1, questionCount)) {
    arr.push('');
  }
  return arr;
}

function buildCombinedContent_(questions, answers) {
  if (questions.length <= 1) {
    return String(answers[0] || '');
  }
  const blocks = [];
  for (let i = 0; i < questions.length; i++) {
    const qTitle = questions[i].title ? (' — ' + questions[i].title) : '';
    blocks.push('[문제 ' + (i + 1) + ']' + qTitle + '\n' + String(answers[i] || ''));
  }
  return blocks.join('\n\n────────────────────────────────\n\n');
}

const DOC_BODY_DIVIDER = '────────────────────────────────────────';

function writeStudentDocBody_(doc, assignmentName, studentIdLabel, studentName, questions, answers, combinedFallback, savedAt) {
  let totalChars = 0;
  let totalNoSpace = 0;
  answers.forEach(function(a) {
    const s = String(a || '');
    totalChars += s.length;
    totalNoSpace += s.replace(/\s/g, '').length;
  });

  const headerBlock =
    '[' + assignmentName + ']\n' +
    '학번: ' + studentIdLabel + '   |   이름: ' + studentName + '\n' +
    '마지막 자동저장: ' + savedAt + '   |   총 글자수: ' + totalChars + '자 (공백 제외 ' + totalNoSpace + '자)\n' +
    DOC_BODY_DIVIDER + '\n\n';

  let bodyText = '';
  if (questions.length <= 1) {
    if (questions[0] && questions[0].title) {
      bodyText += '■ 문제: ' + questions[0].title + '\n\n';
    }
    bodyText += String(answers[0] || combinedFallback || '');
  } else {
    const sections = [];
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const ans = String(answers[i] || '');
      let sec = '■ 문제 ' + (i + 1) + (q.title ? '. ' + q.title : '') +
                (q.guide ? ' (' + q.guide + ')' : '') +
                '  [' + ans.length + '자]\n\n' +
                (ans || '(미작성)');
      sections.push(sec);
    }
    bodyText = sections.join('\n\n\n');
  }

  doc.getBody().setText(headerBlock + bodyText);
}

function readBodyFromStudentDoc_(docId) {
  try {
    const fullText = DocumentApp.openById(docId).getBody().getText();
    const idx = fullText.indexOf(DOC_BODY_DIVIDER);
    if (idx === -1) return fullText;
    return fullText.substring(idx + DOC_BODY_DIVIDER.length).replace(/^\r?\n\r?\n/, '');
  } catch (e) {
    return '';
  }
}

function makeHyperlinkFormula_(url, label) {
  const cleanUrl = String(url || '').trim();
  const cleanLabel = String(label || '열기').trim() || '열기';
  if (!cleanUrl) return '';
  return '=HYPERLINK("' + cleanUrl.replace(/"/g, '""') + '", "' + cleanLabel.replace(/"/g, '""') + '")';
}

function styleResultSpreadsheetWongoji_(ss, assignment, links) {
  const sheets = ss.getSheets();
  let summarySheet = ss.getSheetByName(SUMMARY_TAB);
  if (!summarySheet) {
    summarySheet = sheets[0];
    summarySheet.setName(SUMMARY_TAB);
  }
  summarySheet.setTabColor(WONGOJI_HEADER_BG);

  // 상단 표제 배너 (단축 하이퍼링크 + 미색 원고지 이중 주홍선)
  const bannerRange = summarySheet.getRange(1, 1, 2, 15);
  bannerRange
    .setBackground(WONGOJI_BANNER_BG)
    .setFontColor(WONGOJI_INK)
    .setVerticalAlignment('middle')
    .setBorder(false, false, true, false, false, false, '#B85C38', SpreadsheetApp.BorderStyle.DOUBLE);

  summarySheet.setRowHeight(1, 30);
  summarySheet.setRowHeight(2, 24);

  summarySheet.getRange('A1').setValue('과제명: ' + assignment.name).setFontWeight('bold').setFontSize(12).setFontColor(WONGOJI_INK);
  summarySheet.getRange('D1').setValue('학생 배포 링크:').setFontWeight('bold').setFontSize(10).setFontColor(WONGOJI_MUTED);
  if (links && links.studentLink) {
    summarySheet.getRange('E1')
      .setValue(makeHyperlinkFormula_(links.studentLink, '학생 링크 열기'))
      .setFontColor(WONGOJI_ACCENT)
      .setFontWeight('bold')
      .setFontLine('underline');
  } else {
    summarySheet.getRange('E1').setValue('(웹앱 URL 확인 필요)').setFontColor(WONGOJI_MUTED);
  }

  summarySheet.getRange('H1').setValue('관리 콘솔:').setFontWeight('bold').setFontSize(10).setFontColor(WONGOJI_MUTED);
  if (links && links.teacherDashboardLink) {
    summarySheet.getRange('I1')
      .setValue(makeHyperlinkFormula_(links.teacherDashboardLink, '교사용 대시보드 열기'))
      .setFontColor(WONGOJI_ACCENT)
      .setFontWeight('bold')
      .setFontLine('underline');
  } else {
    summarySheet.getRange('I1').setValue('');
  }

  summarySheet.getRange('A2')
    .setValue('학생이 [글쓰기 시작] 후 작성하면 이 시트와 [학생 문서] 폴더의 원고가 실시간 저장됩니다. [학생글 링크]의 학생 이름을 클릭하면 원고가 바로 열립니다.')
    .setFontColor(WONGOJI_MUTED)
    .setFontSize(10);

  // 헤더 행 (미색 원고지 적갈·주홍색 헤더)
  const summaryHeaders = [
    '학년', '반', '번호', '이름', '비밀번호', '등록시각', '학생글 링크',
    '집필상태', '마지막 저장', '총 글자수', '집필시간', '외부 복붙(회)', '외부 복붙(자)', '화면이탈(회)', '점검 판정'
  ];
  summarySheet.setRowHeight(SUMMARY_HEADER_ROW, 34);
  summarySheet.getRange(SUMMARY_HEADER_ROW, 1, 1, summaryHeaders.length)
    .setValues([summaryHeaders])
    .setFontWeight('bold')
    .setFontSize(10)
    .setBackground(WONGOJI_HEADER_BG)
    .setFontColor('#FFFDF9')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#85381C', SpreadsheetApp.BorderStyle.SOLID);
  summarySheet.setFrozenRows(SUMMARY_HEADER_ROW);

  // 미색 원고지 격자 바탕 사전 적용
  const summaryCanvasRows = Math.max(40, summarySheet.getLastRow() - SUMMARY_DATA_START_ROW + 12);
  summarySheet.getRange(SUMMARY_DATA_START_ROW, 1, summaryCanvasRows, summaryHeaders.length)
    .setBackground(WONGOJI_SHEET_BG)
    .setFontColor(WONGOJI_INK)
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, WONGOJI_BORDER, SpreadsheetApp.BorderStyle.SOLID);

  const widths = [55, 55, 55, 92, 85, 135, 105, 80, 135, 85, 85, 95, 95, 105, 105];
  for (let c = 0; c < widths.length; c++) {
    summarySheet.setColumnWidth(c + 1, widths[c]);
  }

  // 붙여넣기·이탈 상세로그 탭
  let logSheet = ss.getSheetByName(PASTE_LOG_TAB);
  if (!logSheet) logSheet = ss.insertSheet(PASTE_LOG_TAB);
  logSheet.setTabColor(WONGOJI_LOG_HEADER_BG);

  const logHeaders = ['발생시각', '학번', '학생글(이름)', '감지 유형 · 문항', '글자수', '창이탈 정보', '붙여넣은 원문 / 상세'];
  logSheet.setRowHeight(1, 34);
  logSheet.getRange(1, 1, 1, logHeaders.length)
    .setValues([logHeaders])
    .setFontWeight('bold')
    .setFontSize(10)
    .setBackground(WONGOJI_LOG_HEADER_BG)
    .setFontColor('#FFFDF9')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#6E2C14', SpreadsheetApp.BorderStyle.SOLID);
  logSheet.setFrozenRows(1);

  const logCanvasRows = Math.max(40, logSheet.getLastRow() + 10);
  logSheet.getRange(2, 1, logCanvasRows, logHeaders.length)
    .setBackground(WONGOJI_PAPER_BG)
    .setFontColor(WONGOJI_INK)
    .setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, WONGOJI_BORDER, SpreadsheetApp.BorderStyle.SOLID);

  const logWidths = [140, 85, 100, 195, 75, 145, 500];
  for (let c = 0; c < logWidths.length; c++) {
    logSheet.setColumnWidth(c + 1, logWidths[c]);
  }
}

function initResultSpreadsheet_(ss, assignment, links) {
  styleResultSpreadsheetWongoji_(ss, assignment, links);
  ensureRawDataSheet_(ss);
  SpreadsheetApp.flush();
}

function ensureRawDataSheet_(ss) {
  let sheet = ss.getSheetByName(RAW_DATA_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(RAW_DATA_TAB);
    const headers = [
      'studentKey', 'grade', 'classNum', 'number', 'name', 'password', 'registeredAt',
      'docId', 'docUrl', 'started', 'activeSeconds', 'externalPasteCount', 'externalPasteChars',
      'internalPasteCount', 'blockedPasteCount', 'blurCount', 'awaySeconds', 'lastSavedAt',
      'charCount', 'content', 'eventsJson', 'answersJson'
    ];
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.hideSheet();
  }
  return sheet;
}

/** 선생님이 명단을 정렬해도 맞는 줄을 찾도록 학년·반·번호로 찾는다. */
function findSummaryRow_(sheet, g, c, n) {
  const count = sheet.getLastRow() - SUMMARY_DATA_START_ROW + 1;
  const ids = count > 0 ? sheet.getRange(SUMMARY_DATA_START_ROW, 1, count, 3).getValues() : [];
  for (let i = 0; i < ids.length; i++) {
    if (plainNo_(ids[i][0]) === plainNo_(g) && plainNo_(ids[i][1]) === plainNo_(c) && plainNo_(ids[i][2]) === plainNo_(n)) return { idx: SUMMARY_DATA_START_ROW + i, isNew: false };
  }
  return { idx: SUMMARY_DATA_START_ROW + ids.length, isNew: true };
}

function writeSummaryRow_(summarySheet, d, atRow) {
  const at = atRow ? { idx: atRow, isNew: true } : findSummaryRow_(summarySheet, d.grade, d.classNum, d.number), rowIdx = at.idx;
  const stuLabel = String(d.name || '원고').trim() || '원고';
  const nameFormulaOrText = d.docUrl ? makeHyperlinkFormula_(d.docUrl, stuLabel) : safeCell_(stuLabel);
  const shortDocLink = d.docUrl ? makeHyperlinkFormula_(d.docUrl, stuLabel) : '';

  const rowValues = [[
    d.grade,
    d.classNum,
    d.number,
    nameFormulaOrText,
    '설정됨',
    d.regAt,
    shortDocLink,
    d.started ? '집필 중' : '대기',
    d.savedAt,
    d.charCount,
    formatDurationKo_(d.activeSeconds),
    d.extPasteCount,
    d.extPasteChars,
    d.blurCount,
    d.verdict
  ]];

  const rowBg = (rowIdx % 2 === 0) ? WONGOJI_PAPER_BG : WONGOJI_SHEET_BG;
  if (at.isNew && !atRow) {
    // 새 줄은 한꺼번에 붙어도 겹치지 않게 덧붙인 뒤, 다시 찾아 모양을 잡는다
    appendAlone_(summarySheet, rowValues[0]);
    const added = findSummaryRow_(summarySheet, d.grade, d.classNum, d.number);
    if (!added.isNew) writeSummaryRow_(summarySheet, d, added.idx);
    return;
  }
  const fullRange = summarySheet.getRange(rowIdx, 1, 1, 15);
  fullRange.setValues(rowValues);
  if (!at.isNew) {
    // 모양은 처음 한 번만 잡고, 그 뒤에는 판정 색만 바꿔 저장을 빠르게 한다
    summarySheet.getRange(rowIdx, 15).setBackground(d.verdictBg || WONGOJI_PAPER_BG).setFontColor(d.verdictFg || WONGOJI_INK);
    return;
  }
  summarySheet.setRowHeight(rowIdx, 29);

  summarySheet.getRange(rowIdx, 1, 1, 14)
    .setBackground(rowBg)
    .setFontColor(WONGOJI_INK)
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, WONGOJI_BORDER, SpreadsheetApp.BorderStyle.SOLID);

  summarySheet.getRange(rowIdx, 4)
    .setFontColor(WONGOJI_INK)
    .setFontWeight('bold')
    .setFontLine('none');

  if (d.docUrl) {
    summarySheet.getRange(rowIdx, 7)
      .setFontColor(WONGOJI_ACCENT)
      .setFontWeight('bold')
      .setFontLine('underline');
  }

  summarySheet.getRange(rowIdx, 15)
    .setBackground(d.verdictBg || WONGOJI_PAPER_BG)
    .setFontColor(d.verdictFg || WONGOJI_INK)
    .setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle')
    .setBorder(true, true, true, true, false, false, WONGOJI_BORDER, SpreadsheetApp.BorderStyle.SOLID);
}

/** 붙여넣은 글을 빼고도, 글을 쓴 시간에 견주어 글이 너무 많은지. */
function tooFast_(charCount, extPasteChars, activeSeconds) {
  const typed = charCount - extPasteChars;
  return typed >= ODD_MIN && typed > activeSeconds * ODD_CPS + ODD_SLACK;
}

function evaluateStudentVerdict_(m) {
  if (!m.started && (!m.charCount || m.charCount === 0)) {
    return { code: 'IDLE', label: '시작 전', sheetBg: '#F3EDE0', sheetFg: '#6E6253' };
  }
  const ratio = m.charCount >= 40 ? (m.extPasteChars / m.charCount) : 0;
  if (m.extPasteChars >= 30 || m.extPasteCount >= 2 || m.blkPasteCount >= 2 || ratio >= 0.15) {
    return { code: 'SUSPECT', label: '복붙 의심', sheetBg: '#FBEAE7', sheetFg: '#A63A2B' };
  }
  if (m.odd) {
    return { code: 'WARN', label: '확인 필요 (기록과 글이 맞지 않음)', sheetBg: '#FCF3DC', sheetFg: '#9C4221' };
  }
  if (m.extPasteCount >= 1 || m.blkPasteCount >= 1 || (m.fsExitCount && m.fsExitCount >= 1) || m.blurCount >= 3) {
    return { code: 'WARN', label: '확인 필요', sheetBg: '#FCF3DC', sheetFg: '#9C4221' };
  }
  // 선생님이 다른 곳에서 가져온 글은 쓰는 과정의 기록이 없다. 정상 작성이라고 적지 않는다
  if (m.imported) return { code: 'CLEAN', label: '가져온 글', sheetBg: '#F3EDE0', sheetFg: '#6E6253' };
  return { code: 'CLEAN', label: '정상 작성', sheetBg: '#EBF5EE', sheetFg: '#276749' };
}

const EVENT_TYPES = ['EXTERNAL_PASTE', 'EXTERNAL_DROP', 'BULK_INSERT', 'BLOCKED_PASTE', 'INTERNAL_PASTE', 'FULLSCREEN_EXIT', 'WINDOW_SWITCH'];

function formatEventTypeLabel_(type) {
  switch (type) {
    case 'EXTERNAL_PASTE': return '외부 붙여넣기 (Ctrl+V/우클릭)';
    case 'EXTERNAL_DROP': return '외부 텍스트 드래그 삽입';
    case 'BULK_INSERT': return '일괄 대량 입력 (클립보드바 추정)';
    case 'BLOCKED_PASTE': return '외부 붙여넣기 시도 (차단됨)';
    case 'INTERNAL_PASTE': return '문서 내부 복사·이동';
    case 'FULLSCREEN_EXIT': return '전체화면 무단 해제 감지';
    case 'WINDOW_SWITCH': return '다른 창/앱 전환 감지';
    default: return type;
  }
}

function loadStudentsForDashboard_(assignment) {
  try {
    const questions = normalizeQuestions_(assignment);
    const resultSS = SpreadsheetApp.openById(assignment.resultSheetId);
    const dataSheet = resultSS.getSheetByName(RAW_DATA_TAB);
    if (!dataSheet || dataSheet.getLastRow() < 2) return [];

    const rows = dataSheet.getRange(2, 1, dataSheet.getLastRow() - 1, DCOL_REV).getValues();
    const list = [];
    try { hideOldPasswords_(assignment, resultSS, dataSheet, rows); } catch (pwErr) { console.log('비밀번호 가리기: ' + pwErr); }

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r[DCOL_KEY - 1]) continue;

      let events = [];
      try {
        events = JSON.parse(String(r[DCOL_EVENTS_JSON - 1] || '[]'));
        if (!Array.isArray(events)) events = [];
      } catch (err) {
        events = [];
      }

      let fsExitCount = 0;
      for (let k = 0; k < events.length; k++) {
        if (events[k] && (events[k].type === 'FULLSCREEN_EXIT' || events[k].type === 'WINDOW_SWITCH')) {
          fsExitCount++;
        }
      }

      const content = String(r[DCOL_CONTENT - 1] || '');
      const answers = parseStudentAnswers_(r[DCOL_ANSWERS_JSON - 1], content, questions.length);
      const totalAnswerChars = answers.reduce(function(acc, cur) { return acc + cur.length; }, 0);
      const totalNoSpace = answers.reduce(function(acc, cur) { return acc + cur.replace(/\s/g, '').length; }, 0);
      // 문항 제목까지 든 content의 길이를 글자 수로 잘못 세지 않는다
      const charCount = r[DCOL_ANSWERS_JSON - 1] ? totalAnswerChars : (Number(r[DCOL_CHAR_CNT - 1]) || content.length);

      const started = r[DCOL_STARTED - 1] === true || String(r[DCOL_STARTED - 1]) === 'true';
      const extPasteCount = Number(r[DCOL_EXT_PASTE_CNT - 1]) || 0;
      const extPasteChars = Number(r[DCOL_EXT_PASTE_CHARS - 1]) || 0;
      const intPasteCount = Number(r[DCOL_INT_PASTE_CNT - 1]) || 0;
      const blkPasteCount = Number(r[DCOL_BLK_PASTE_CNT - 1]) || 0;
      const blurCount = Math.max(Number(r[DCOL_BLUR_CNT - 1]) || 0, fsExitCount);
      const awaySeconds = Number(r[DCOL_AWAY_SEC - 1]) || 0;
      const activeSeconds = Number(r[DCOL_ACTIVE_SEC - 1]) || 0;

      const oddRec = readRev_(r[DCOL_REV - 1]);
      const verdictInfo = evaluateStudentVerdict_({
        started: started,
        charCount: charCount,
        extPasteCount: extPasteCount,
        extPasteChars: extPasteChars,
        blkPasteCount: blkPasteCount,
        blurCount: blurCount,
        fsExitCount: fsExitCount,
        odd: oddRec.oddN > 0 || tooFast_(charCount - oddRec.imp, extPasteChars, activeSeconds),
        imported: oddRec.imp > 0
      });

      list.push({
        odd: verdictInfo.code !== 'IDLE' && (oddRec.oddN > 0 || tooFast_(charCount - oddRec.imp, extPasteChars, activeSeconds))
          ? { count: oddRec.oddN, chars: oddRec.oddChars, fast: tooFast_(charCount - oddRec.imp, extPasteChars, activeSeconds) } : null,
        imported: oddRec.imp > 0,
        studentKey: String(r[DCOL_KEY - 1]),
        grade: String(r[DCOL_GRADE - 1]),
        classNum: String(r[DCOL_CLASS - 1]),
        number: String(r[DCOL_NUMBER - 1]),
        studentIdLabel: r[DCOL_GRADE - 1] + '-' + r[DCOL_CLASS - 1] + '-' + r[DCOL_NUMBER - 1],
        name: String(r[DCOL_NAME - 1]),
        registeredAt: cellTime_(r[DCOL_REG_AT - 1]),
        docId: String(r[DCOL_DOC_ID - 1] || ''),
        docUrl: String(r[DCOL_DOC_URL - 1] || ''),
        started: started,
        activeSeconds: activeSeconds,
        externalPasteCount: extPasteCount,
        externalPasteChars: extPasteChars,
        internalPasteCount: intPasteCount,
        blockedPasteCount: blkPasteCount,
        blurCount: blurCount,
        awaySeconds: awaySeconds,
        lastSavedAt: cellTime_(r[DCOL_SAVED_AT - 1]),
        charCount: charCount,
        charCountNoSpace: totalNoSpace,
        verdictCode: verdictInfo.code,
        verdictLabel: verdictInfo.label,
        content: content,
        answers: answers,
        events: events
      });
    }

    list.sort(function(a, b) {
      const dg = (Number(a.grade) || 0) - (Number(b.grade) || 0);
      if (dg !== 0) return dg;
      const dc = (Number(a.classNum) || 0) - (Number(b.classNum) || 0);
      if (dc !== 0) return dc;
      return (Number(a.number) || 0) - (Number(b.number) || 0);
    });

    return list;
  } catch (e) {
    console.log('대시보드 학생 데이터 로드 실패: ' + e);
    return [];
  }
}

// ─────────────────────────────────────────────────────────
// 6. 과제 저장소 및 마스터 시트 동기화
// ─────────────────────────────────────────────────────────

function generateAid_() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let rand = '';
  for (let i = 0; i < 7; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return 'a_' + rand;
}

const PROP_ARCHIVE_FOLDER = 'ARCHIVE_FOLDER_ID_V1';
const ARCHIVE_FOLDER_NAME = '글결 스튜디오 보관함';

/** 보관한 과제의 폴더를 모아 두는 드라이브 폴더. 없거나 휴지통에 있으면 새로 만든다. */
function archiveFolder_() {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty(PROP_ARCHIVE_FOLDER);
  if (id) {
    try {
      const f = DriveApp.getFolderById(id);
      if (!f.isTrashed()) return f;
    } catch (e) {}
  }
  const made = DriveApp.createFolder(ARCHIVE_FOLDER_NAME);
  props.setProperty(PROP_ARCHIVE_FOLDER, made.getId());
  return made;
}

function getArchivedAssignments(teacherToken) {
  if (!verifyTeacherToken_(teacherToken)) return { error: '교사 인증이 만료되었습니다. 다시 로그인해 주세요.', authExpired: true };
  return {
    success: true,
    items: listAllAssignments_().filter(function(a) { return a.archived === true; }).map(function(a) {
      return { aid: a.aid, name: a.name, createdAt: a.createdAt || '', archivedAt: a.archivedAt || '', folderUrl: a.parentFolderUrl || '' };
    })
  };
}

/**
 * 평가가 끝난 과제를 보관함으로 옮기거나 다시 꺼낸다. 과제를 만든 선생님만 할 수 있다.
 * 보관하면 선택창에서 빠지고 작성이 마감되며, 드라이브의 과제 폴더가 '글결 스튜디오 보관함'으로 옮겨진다. 지워지는 것은 없다.
 */
function setAssignmentArchived(teacherToken, aid, archived) {
  if (!verifyTeacherToken_(teacherToken)) return { error: '교사 인증이 만료되었습니다. 다시 로그인해 주세요.', authExpired: true };
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const a = getAssignmentById_(String(aid || ''));
    if (!a) return { error: '해당 과제를 찾을 수 없습니다.' };
    const on = archived === true;
    let moved = true;
    try {
      const folder = DriveApp.getFolderById(a.parentFolderId);
      folder.moveTo(on ? archiveFolder_() : DriveApp.getRootFolder());
    } catch (moveErr) { moved = false; console.log('과제 폴더 옮기기: ' + moveErr); }
    if (on) {
      a.archived = true;
      a.archivedAt = formatNowKst_();
      a.writingAllowed = false;
      if (a.co) a.co.on = false;
      const props = PropertiesService.getScriptProperties();
      if (props.getProperty(PROP_ACTIVE_AID) === a.aid) {
        const next = listAllAssignments_().filter(function(x) { return x.aid !== a.aid && x.archived !== true; }).pop();
        if (next) props.setProperty(PROP_ACTIVE_AID, next.aid); else props.deleteProperty(PROP_ACTIVE_AID);
      }
    } else {
      delete a.archived;
      delete a.archivedAt;
    }
    saveAssignmentObj_(a);
    try { syncMasterAssignmentsSheet_(); } catch (syncErr) { console.log('과제목록 고치기: ' + syncErr); }
    return { success: true, archived: on, folderMoved: moved };
  } catch (e) {
    return { error: '처리하지 못했습니다: ' + String(e).substring(0, 160) };
  } finally {
    lock.releaseLock();
  }
}

/** 새 버전 번호를 한 시간 동안 기억해 둔 것을 지운다. 선생님이 [새 버전 확인]을 눌렀을 때, 바로 다시 묻게 하려는 것이다. */
function forgetLatestVersion(teacherToken) {
  if (!verifyTeacherToken_(teacherToken)) return { error: '교사 인증이 필요합니다.' };
  const cache = CacheService.getScriptCache();
  cache.remove('gg:latest'); cache.remove('gg:notes');
  return { success: true };
}

/** 버전마다 바뀐 것. 업데이트 안내에 보여 준다. 받지 못하면 빈 목록을 준다. */
function getUpdateNotes(teacherToken) {
  if (!verifyTeacherToken_(teacherToken)) return { error: '교사 인증이 필요합니다.' };
  const cache = CacheService.getScriptCache();
  let text = cache.get('gg:notes');
  if (!text) {
    try {
      const src = typeof GG_SRC === 'string' ? GG_SRC : 'https://leedongjin79.github.io/keulgyeol-studio/';
      const r = UrlFetchApp.fetch(src + 'notes.json', { muteHttpExceptions: true, followRedirects: true });
      text = r.getResponseCode() === 200 ? r.getContentText('UTF-8') : '';
      if (text && text.length < 20000) { JSON.parse(text); cache.put('gg:notes', text, 3600); } else text = '';
    } catch (e) { text = ''; }
  }
  let notes = {};
  try { notes = text ? JSON.parse(text) : {}; } catch (e) {}
  return { success: true, notes: notes };
}

function getActiveAid_() {
  return PropertiesService.getScriptProperties().getProperty(PROP_ACTIVE_AID) || '';
}

function getAssignmentIds_() {
  const raw = PropertiesService.getScriptProperties().getProperty(PROP_ASSIGNMENT_IDS);
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function addAidToIndex_(aid) {
  const ids = getAssignmentIds_().filter(function(id) { return id !== aid; });
  ids.unshift(aid);
  PropertiesService.getScriptProperties().setProperty(PROP_ASSIGNMENT_IDS, JSON.stringify(ids));
}

function saveAssignmentObj_(assignment) {
  PropertiesService.getScriptProperties().setProperty(
    PROP_ASSIGNMENT_PREFIX + assignment.aid,
    JSON.stringify(assignment)
  );
}

function getAssignmentById_(aid) {
  if (!aid) return null;
  const raw = PropertiesService.getScriptProperties().getProperty(PROP_ASSIGNMENT_PREFIX + aid);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function listAllAssignments_() {
  const ids = getAssignmentIds_();
  const out = [];
  for (let i = 0; i < ids.length; i++) {
    const item = getAssignmentById_(ids[i]);
    if (item) out.push(item);
  }
  return out;
}

function getCurrentContainerId_() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss) return ss.getId();
  } catch (e) {}
  return 'standalone';
}

function normalizeExecUrl_(rawUrl) {
  let clean = String(rawUrl || '').trim().split('?')[0].split('#')[0];
  clean = clean.replace(
    /^https:\/\/script\.google\.com\/(?:a\/macros\/[^/]+\/|macros\/u\/\d+\/)s\//,
    'https://script.google.com/macros/s/'
  );
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(clean)) {
    return '';
  }
  return clean;
}

function verifyWebAppUrlForThisSheet_(cleanUrl, myId) {
  if (!cleanUrl) {
    return { ok: false, error: '유효한 웹 앱 URL이 아닙니다.' };
  }
  try {
    const resp = UrlFetchApp.fetch(cleanUrl + '?__ping=1', {
      muteHttpExceptions: true,
      followRedirects: true
    });
    const code = resp.getResponseCode();
    const body = String(resp.getContentText() || '').trim();

    if (code !== 200 || body.indexOf('<!DOCTYPE') !== -1 || body.indexOf('<html') !== -1) {
      return {
        ok: false,
        error: '웹 앱 주소에 공개 접속할 수 없습니다.\n배포 시 [액세스 권한이 있는 사용자]를 반드시 [모든 사용자]로 선택했는지, 그리고 정식 배포된 /exec 주소인지 확인해 주세요.'
      };
    }
    if (myId && myId !== 'standalone' && body && body !== 'standalone' && body !== myId) {
      return {
        ok: false,
        error: '입력하신 주소는 다른 스프레드시트의 웹 앱 주소입니다.\n현재 스프레드시트의 [확장 프로그램] → [Apps Script] → [배포] → [새 배포]에서 발급된 주소를 붙여넣어 주세요.'
      };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: '웹 앱 주소 확인 중 오류: ' + String(e).substring(0, 140) };
  }
}

function resolveWebAppBaseUrl_(clientBaseUrl) {
  const props = PropertiesService.getScriptProperties();
  const myId = getCurrentContainerId_();

  // 1순위: 이미 검증되어 저장된 웹앱 URL 확인 (절대 ScriptApp.getService().getUrl()로 덮어쓰지 않음)
  const storedRaw = props.getProperty(PROP_WEBAPP_BASE_URL) || '';
  const storedClean = normalizeExecUrl_(storedRaw);
  const verifiedPair = props.getProperty(PROP_WEBAPP_VERIFIED_PAIR) || '';

  if (storedClean && verifiedPair === (myId + '|' + storedClean)) {
    return storedClean;
  }

  if (storedClean) {
    const chk = verifyWebAppUrlForThisSheet_(storedClean, myId);
    if (chk.ok) {
      props.setProperty(PROP_WEBAPP_BASE_URL, storedClean);
      props.setProperty(PROP_WEBAPP_VERIFIED_PAIR, myId + '|' + storedClean);
      return storedClean;
    }
    // 유효하지 않은 가짜/타 파일 URL이 들어있던 경우 즉시 폐기
    props.deleteProperty(PROP_WEBAPP_BASE_URL);
    props.deleteProperty(PROP_WEBAPP_VERIFIED_PAIR);
  } else if (storedRaw) {
    props.deleteProperty(PROP_WEBAPP_BASE_URL);
  }

  // 2순위: 클라이언트에서 전달된 후보 URL 검증
  const clientClean = normalizeExecUrl_(clientBaseUrl);
  if (clientClean) {
    const chkClient = verifyWebAppUrlForThisSheet_(clientClean, myId);
    if (chkClient.ok) {
      props.setProperty(PROP_WEBAPP_BASE_URL, clientClean);
      props.setProperty(PROP_WEBAPP_VERIFIED_PAIR, myId + '|' + clientClean);
      return clientClean;
    }
  }

  // 3순위: ScriptApp.getService().getUrl()은 반드시 실제 __ping=1 응답이 성공할 때만 채택
  // (사본 시트의 미배포 가짜 56자 주소는 404를 반환하므로 자동 차단 및 캐시)
  try {
    const svcRaw = ScriptApp.getService().getUrl();
    const svcClean = normalizeExecUrl_(svcRaw);
    const knownDead = props.getProperty(PROP_DEAD_SERVICE_URL) || '';
    if (svcClean && svcClean !== knownDead) {
      const chkSvc = verifyWebAppUrlForThisSheet_(svcClean, myId);
      if (chkSvc.ok) {
        props.setProperty(PROP_WEBAPP_BASE_URL, svcClean);
        props.setProperty(PROP_WEBAPP_VERIFIED_PAIR, myId + '|' + svcClean);
        return svcClean;
      }
      props.setProperty(PROP_DEAD_SERVICE_URL, svcClean);
    }
  } catch (e) {}

  return '';
}

function repairAllAssignmentLinks_(cleanBaseUrl) {
  if (!cleanBaseUrl) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const rootId = props.getProperty(PROP_ROOT_DASH_HTML_ID) || '';
    if (rootId) {
      try {
        const rf = DriveApp.getFileById(rootId);
        if (!rf.isTrashed()) {
          rf.setContent(buildLauncherHtmlString_('글결 스튜디오 v2 — 교사용 통합 대시보드', cleanBaseUrl));
        }
      } catch (e) {}
    } else {
      ensureRootDashboardHtmlFile_(cleanBaseUrl);
    }

    const list = listAllAssignments_();
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      const links = buildAssignmentLinks_(a, cleanBaseUrl);

      if (a.resultSheetId) {
        try {
          const rss = SpreadsheetApp.openById(a.resultSheetId);
          const sSheet = rss.getSheetByName(SUMMARY_TAB);
          if (sSheet) {
            sSheet.getRange('E1')
              .setValue(makeHyperlinkFormula_(links.studentLink, '학생 링크 열기'))
              .setFontColor(WONGOJI_ACCENT)
              .setFontWeight('bold')
              .setFontLine('underline');
            sSheet.getRange('I1')
              .setValue(makeHyperlinkFormula_(links.teacherDashboardLink, '교사용 대시보드 열기'))
              .setFontColor(WONGOJI_ACCENT)
              .setFontWeight('bold')
              .setFontLine('underline');
          }
        } catch (se) {}
      }

      if (a.dashboardHtmlFileId) {
        try {
          const df = DriveApp.getFileById(a.dashboardHtmlFileId);
          if (!df.isTrashed()) {
            df.setContent(buildLauncherHtmlString_(a.name + ' — 교사용 점검 대시보드', links.teacherDashboardLink || cleanBaseUrl));
          }
        } catch (de) {}
      }
    }
    ensureAllDriveDashboardHtmlFiles_(cleanBaseUrl);
  } catch (err) {
    console.log('repairAllAssignmentLinks_ 오류: ' + err);
  }
}

function buildAssignmentLinks_(assignment, baseUrl) {
  const base = baseUrl || resolveWebAppBaseUrl_('');
  if (!base) {
    return { studentLink: '', teacherDashboardLink: '' };
  }
  return {
    studentLink: base + '?aid=' + encodeURIComponent(assignment.aid),
    teacherDashboardLink: base + '?mode=teacher&aid=' + encodeURIComponent(assignment.aid)
  };
}

function enrichAssignmentWithLinks_(assignment, baseUrl) {
  const links = buildAssignmentLinks_(assignment, baseUrl);
  const copy = {};
  Object.keys(assignment).forEach(function(k) { copy[k] = assignment[k]; });
  copy.questions = normalizeQuestions_(assignment);
  copy.requireFullscreen = assignment.requireFullscreen !== false;
  copy.studentLink = links.studentLink;
  copy.teacherDashboardLink = links.teacherDashboardLink;
  copy.isDefault = (assignment.aid === getActiveAid_());
  copy.coOn = !!coInfo_(assignment);
  delete copy.co;   // 함께 보기 초대 정보는 화면으로 보내지 않는다
  return copy;
}

function syncMasterAssignmentsSheet_() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) return;
    let sheet = ss.getSheetByName(MASTER_ASSIGNMENTS_TAB);
    if (!sheet) {
      sheet = ss.insertSheet(MASTER_ASSIGNMENTS_TAB, 0);
    }
    sheet.setTabColor(WONGOJI_HEADER_BG);

    const headers = [
      '개설일시', '과제명', '문항수', '학생 전달용 링크', '학생 문서함',
      '드라이브 과제 폴더', '점검 결과 시트', '작성 상태', '외부 복붙 정책', '집중 잠금'
    ];
    const totalCols = headers.length;
    const clearRows = Math.max(40, sheet.getLastRow() + 8);

    sheet.getRange(1, 1, clearRows, totalCols).clearContent().clearFormat();

    const list = listAllAssignments_();
    const baseUrl = resolveWebAppBaseUrl_('');

    // 1행: 미색 원고지 상단 표제 바
    sheet.setRowHeight(1, 36);
    sheet.getRange(1, 1, 1, totalCols)
      .setBackground(WONGOJI_BANNER_BG)
      .setFontColor(WONGOJI_INK)
      .setVerticalAlignment('middle')
      .setBorder(false, false, true, false, false, false, '#B85C38', SpreadsheetApp.BorderStyle.DOUBLE);

    sheet.getRange('A1')
      .setValue('글결 스튜디오 v2 — 개설 과제 및 단축 링크 원장 · 세명고 이동진 제작')
      .setFontWeight('bold')
      .setFontSize(12)
      .setFontColor(WONGOJI_INK);

    if (baseUrl) {
      sheet.getRange('I1')
        .setValue('통합 콘솔:')
        .setFontWeight('bold')
        .setFontSize(10)
        .setFontColor(WONGOJI_MUTED)
        .setHorizontalAlignment('right');
      sheet.getRange('J1')
        .setValue(makeHyperlinkFormula_(baseUrl, '대시보드 열기'))
        .setFontWeight('bold')
        .setFontSize(10)
        .setFontColor(WONGOJI_ACCENT)
        .setFontLine('underline')
        .setHorizontalAlignment('center');
    }

    // 2행: 미색 원고지 주홍·적갈색 헤더
    sheet.setRowHeight(2, 34);
    sheet.getRange(2, 1, 1, totalCols)
      .setValues([headers])
      .setFontWeight('bold')
      .setFontSize(10)
      .setBackground(WONGOJI_HEADER_BG)
      .setFontColor('#FFFDF9')
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle')
      .setBorder(true, true, true, true, true, true, '#85381C', SpreadsheetApp.BorderStyle.SOLID);
    sheet.setFrozenRows(2);

    // 본문 미색 원고지 격자 바탕
    const canvasRows = Math.max(32, list.length + 12);
    sheet.getRange(3, 1, canvasRows, totalCols)
      .setBackground(WONGOJI_SHEET_BG)
      .setFontColor(WONGOJI_INK)
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle')
      .setBorder(true, true, true, true, true, true, WONGOJI_BORDER, SpreadsheetApp.BorderStyle.SOLID);

    const colWidths = [138, 200, 68, 155, 105, 145, 115, 92, 125, 105];
    for (let c = 0; c < colWidths.length; c++) {
      sheet.setColumnWidth(c + 1, colWidths[c]);
    }

    if (list.length === 0) return;

    const rows = list.map(function(a) {
      const links = buildAssignmentLinks_(a, baseUrl);
      const qs = normalizeQuestions_(a);
      const shortName = String(a.name || '과제').trim();
      return [
        a.createdAt || '',
        shortName,
        qs.length + '문항',
        links.studentLink ? makeHyperlinkFormula_(links.studentLink, shortName + ' (학생용)') : '',
        a.studentFolderUrl ? makeHyperlinkFormula_(a.studentFolderUrl, '학생 문서함') : '',
        a.parentFolderUrl ? makeHyperlinkFormula_(a.parentFolderUrl, shortName + ' 폴더') : '',
        a.resultSheetUrl ? makeHyperlinkFormula_(a.resultSheetUrl, '점검 시트') : '',
        a.writingAllowed !== false ? '작성 허용' : '작성 마감',
        a.blockExternalPaste ? '원천 차단' : '기록 · 하이라이트',
        a.requireFullscreen !== false ? '전체화면 잠금' : '일반 화면'
      ];
    });

    const dataRange = sheet.getRange(3, 1, rows.length, totalCols);
    dataRange.setValues(rows);

    for (let r = 0; r < rows.length; r++) {
      const rowNum = 3 + r;
      const rowBg = (r % 2 === 0) ? WONGOJI_PAPER_BG : WONGOJI_SHEET_BG;
      sheet.setRowHeight(rowNum, 30);
      sheet.getRange(rowNum, 1, 1, totalCols).setBackground(rowBg);
      const allowed = list[r].writingAllowed !== false;
      sheet.getRange(rowNum, 8)
        .setBackground(allowed ? '#EBF5EE' : '#FBEAE7')
        .setFontColor(allowed ? '#276749' : '#A63A2B')
        .setFontWeight('bold');
    }

    sheet.getRange(3, 1, rows.length, 1).setFontColor(WONGOJI_MUTED);
    sheet.getRange(3, 2, rows.length, 1).setFontWeight('bold').setHorizontalAlignment('left');
    sheet.getRange(3, 4, rows.length, 4)
      .setFontColor(WONGOJI_ACCENT)
      .setFontWeight('bold')
      .setFontLine('underline');
  } catch (e) {
    console.log('syncMasterAssignmentsSheet_ 오류: ' + e);
  }
}

function ensureWongojiSheetThemeApplied_(baseUrl) {
  try {
    const props = PropertiesService.getScriptProperties();
    if (props.getProperty(PROP_SHEET_THEME_VER) === CURRENT_SHEET_THEME_VER) {
      return;
    }

    syncMasterAssignmentsSheet_();

    const list = listAllAssignments_();
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a || !a.resultSheetId) continue;

      try {
        const rss = SpreadsheetApp.openById(a.resultSheetId);
        const links = buildAssignmentLinks_(a, baseUrl);
        styleResultSpreadsheetWongoji_(rss, a, links);

        const summarySheet = rss.getSheetByName(SUMMARY_TAB);
        const dataSheet = rss.getSheetByName(RAW_DATA_TAB);
        const nameToDocUrl = {};

        if (summarySheet && dataSheet && dataSheet.getLastRow() >= 2) {
          const colCount = Math.min(DCOL_TOTAL, Math.max(21, dataSheet.getLastColumn()));
          const rawRows = dataSheet.getRange(2, 1, dataSheet.getLastRow() - 1, colCount).getValues();

          for (let r = 0; r < rawRows.length; r++) {
            const row = rawRows[r];
            if (!row[DCOL_KEY - 1]) continue;

            const stuName = String(row[DCOL_NAME - 1] || '');
            const docUrl = String(row[DCOL_DOC_URL - 1] || '');
            if (stuName && docUrl) {
              // 이름이 같은 학생이 있으면 이름만으로는 잇지 않는다
              nameToDocUrl[stuName] = stuName in nameToDocUrl && nameToDocUrl[stuName] !== docUrl ? '' : docUrl;
            }

            let events = [];
            try {
              events = JSON.parse(String(row[DCOL_EVENTS_JSON - 1] || '[]'));
              if (!Array.isArray(events)) events = [];
            } catch (err) { events = []; }

            let fsExitCount = 0;
            for (let k = 0; k < events.length; k++) {
              if (events[k] && (events[k].type === 'FULLSCREEN_EXIT' || events[k].type === 'WINDOW_SWITCH')) {
                fsExitCount++;
              }
            }

            const started = row[DCOL_STARTED - 1] === true || String(row[DCOL_STARTED - 1]) === 'true';
            const charCount = Number(row[DCOL_CHAR_CNT - 1]) || 0;
            const activeSeconds = Number(row[DCOL_ACTIVE_SEC - 1]) || 0;
            const extPasteCount = Number(row[DCOL_EXT_PASTE_CNT - 1]) || 0;
            const extPasteChars = Number(row[DCOL_EXT_PASTE_CHARS - 1]) || 0;
            const blkPasteCount = Number(row[DCOL_BLK_PASTE_CNT - 1]) || 0;
            const blurCount = Math.max(Number(row[DCOL_BLUR_CNT - 1]) || 0, fsExitCount);

            const verdictInfo = evaluateStudentVerdict_({
              started: started,
              charCount: charCount,
              extPasteCount: extPasteCount,
              extPasteChars: extPasteChars,
              blkPasteCount: blkPasteCount,
              blurCount: blurCount,
              fsExitCount: fsExitCount
            });

            writeSummaryRow_(summarySheet, {
              grade: row[DCOL_GRADE - 1],
              classNum: row[DCOL_CLASS - 1],
              number: row[DCOL_NUMBER - 1],
              name: stuName,
              regAt: row[DCOL_REG_AT - 1],
              docUrl: docUrl,
              started: started,
              savedAt: row[DCOL_SAVED_AT - 1] || '-',
              charCount: charCount,
              activeSeconds: activeSeconds,
              extPasteCount: extPasteCount,
              extPasteChars: extPasteChars,
              blurCount: blurCount,
              verdict: verdictInfo.label,
              verdictBg: verdictInfo.sheetBg,
              verdictFg: verdictInfo.sheetFg
            }, SUMMARY_DATA_START_ROW + r);
          }
        }

        const logSheet = rss.getSheetByName(PASTE_LOG_TAB);
        if (logSheet && logSheet.getLastRow() >= 2) {
          const logCount = logSheet.getLastRow() - 1;
          const nameColVals = logSheet.getRange(2, 3, logCount, 1).getValues();
          const nameFormulas = logSheet.getRange(2, 3, logCount, 1).getFormulas();
          let updatedAny = false;
          for (let lr = 0; lr < logCount; lr++) {
            const plainName = String(nameColVals[lr][0] || '').trim();
            if (!nameFormulas[lr][0] && plainName && nameToDocUrl[plainName]) {
              nameColVals[lr][0] = makeHyperlinkFormula_(nameToDocUrl[plainName], plainName);
              updatedAny = true;
            }
          }
          if (updatedAny) {
            logSheet.getRange(2, 3, logCount, 1).setValues(nameColVals);
          }
          logSheet.getRange(2, 3, logCount, 1)
            .setFontColor(WONGOJI_ACCENT)
            .setFontWeight('bold')
            .setHorizontalAlignment('center');
        }
      } catch (sheetErr) {
        console.log('기존 결과 시트 테마 업그레이드 건너뜀 (' + a.resultSheetId + '): ' + sheetErr);
      }
    }

    SpreadsheetApp.flush();
    props.setProperty(PROP_SHEET_THEME_VER, CURRENT_SHEET_THEME_VER);
  } catch (e) {
    console.log('ensureWongojiSheetThemeApplied_ 오류: ' + e);
  }
}

// ─────────────────────────────────────────────────────────
// 7. 암호화 서명 토큰 & 유틸리티
// ─────────────────────────────────────────────────────────

function getHmacSecret_() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty(PROP_HMAC_SECRET);
  if (!secret) {
    secret = Utilities.getUuid() + '-' + Utilities.getUuid();
    props.setProperty(PROP_HMAC_SECRET, secret);
  }
  return secret;
}

function getTeacherPin_() {
  return PropertiesService.getScriptProperties().getProperty(PROP_TEACHER_PIN) || '';
}

function computeHmacHex_(message) {
  const sig = Utilities.computeHmacSha256Signature(message, getHmacSecret_(), Utilities.Charset.UTF_8);
  return sig.map(function(b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function createTeacherToken_() {
  const exp = Date.now() + (1000 * 60 * 60 * 24 * 7);
  const payload = 'TEACHER|' + exp;
  return Utilities.base64EncodeWebSafe(payload, Utilities.Charset.UTF_8) + '.' + computeHmacHex_(payload);
}

function verifyTeacherToken_(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  try {
    const payload = Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString('UTF-8');
    if (computeHmacHex_(payload) !== parts[1]) return false;
    const segs = payload.split('|');
    if (segs[0] !== 'TEACHER') return false;
    return Number(segs[1]) > Date.now();
  } catch (e) {
    return false;
  }
}

function signStudentToken_(aid, studentKey, docId, resultSheetId) {
  const payload = JSON.stringify({
    aid: aid,
    studentKey: studentKey,
    docId: docId,
    resultSheetId: resultSheetId,
    iat: Date.now()
  });
  const encoded = Utilities.base64EncodeWebSafe(payload, Utilities.Charset.UTF_8);
  return encoded + '.' + computeHmacHex_(encoded);
}

function verifyStudentToken_(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  try {
    if (computeHmacHex_(parts[0]) !== parts[1]) return null;
    const jsonStr = Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString('UTF-8');
    const obj = JSON.parse(jsonStr);
    if (!obj || !obj.aid || !obj.studentKey || !obj.resultSheetId) return null;
    if (!(Date.now() - Number(obj.iat) < 1000 * 60 * 60 * 24)) return null;   // 하루가 지나면 다시 로그인한다
    obj.studentKey = movedKey_(obj.aid, obj.studentKey);   // 선생님이 학번을 고친 학생은 새 열쇠로 잇는다
    return obj;
  } catch (e) {
    return null;
  }
}

function formatNowKst_() {
  return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
}

function formatDurationKo_(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m === 0) return rem + '초';
  return m + '분 ' + (rem < 10 ? '0' + rem : rem) + '초';
}

function safeJsonForHtml_(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function escapeHtml_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
