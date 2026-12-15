/**
 * 글결 스튜디오 v2 — 틀 (Keulgyeol Studio v2 shell)
 *
 * 사본에는 이 파일과 "묶음"(ggb_*.html)만 들어 있다. 실제 프로그램은 묶음 안에 있고,
 * 이 틀이 실행할 때마다 묶음을 읽어 돌린다.
 *
 * 선생님이 [업데이트]를 누를 때만 깃허브에서 새 묶음을 받아 이 사본 안(문서 속성)에 보관한다.
 * 누르지 않으면 아무것도 바뀌지 않고, 받을 때 보내는 정보도 없다.
 * 받은 묶음에 문제가 있으면 사본에 처음부터 들어 있던 묶음으로 돌아간다.
 *
 * 이 파일은 사본을 만든 뒤에는 바뀌지 않으므로 작게, 조심해서 고친다.
 */
var GG_SHELL = 1;                                                        // 틀의 판 번호. 묶음의 minShell 이 이보다 크면 새 사본이 필요하다
var GG_SRC = 'https://leedongjin79.github.io/keulgyeol-studio/';         // 새 묶음을 받는 곳
var GG_VER_RX = /^\d+\.\d+\.\d+$/;
var GG_CHUNK = 8500;                                                     // 속성 하나에 넣는 글자 수(한도 9KB)
var GG_LIMIT = 460000;                                                   // 문서 속성에 넣을 수 있는 묶음 크기(한도 500KB)
var GG_TTL = 21600;                                                      // 캐시 6시간
var GG = { version: '', from: '', meta: null, err: '', ms: 0 };

function ggUnzip_(b64) {
  return Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(b64), 'application/x-gzip')).getDataAsString('UTF-8');
}

/** 사본에 처음부터 들어 있는 묶음의 한 조각. */
function ggEmbedded_(part) {
  return HtmlService.createHtmlOutputFromFile('ggb_' + part.replace(':', '_')).getContent().replace(/\s+/g, '');
}

/** 안내 창의 글을 시트 언어로 바꾼다. 번역은 묶음이 갖고 있다(ggShellText_). {0}, {1} 자리에 값을 넣는다. */
function ggS_(s) {
  var a = arguments;
  try { if (typeof ggShellText_ === 'function') s = ggShellText_(s) || s; } catch (e) {}
  return String(s).replace(/\{(\d)\}/g, function (m, i) { return a[Number(i) + 1] === undefined ? '' : String(a[Number(i) + 1]); });
}
function ggErr_(e) { return ggS_(String(e && e.message || e).slice(0, 300)); }

function ggVerNum_(v) {
  var p = String(v || '').split('.');
  return (Number(p[0]) || 0) * 1e6 + (Number(p[1]) || 0) * 1e3 + (Number(p[2]) || 0);
}

/** 받아 둔 묶음의 정보. 없으면 null. */
function ggActive_() {
  var cache = CacheService.getScriptCache(), s = cache.get('gg:active');
  if (s === null) {
    s = PropertiesService.getDocumentProperties().getProperty('GG_ACTIVE') || '-';
    cache.put('gg:active', s, GG_TTL);
  }
  if (s === '-') return null;
  var m = JSON.parse(s);
  return m && GG_VER_RX.test(m.version) && m.parts && (m.minShell || 1) <= GG_SHELL ? m : null;
}

/** 받아 둔 묶음의 한 조각(gzip+base64 글자). */
function ggStored_(meta, part) {
  var cache = CacheService.getScriptCache(), key = 'gg:' + meta.version + ':' + part, s = cache.get(key);
  if (s) return s;
  var n = meta.parts[part], props = PropertiesService.getDocumentProperties(), a = [];
  if (!n) throw new Error('묶음에 없는 조각: ' + part);
  for (var i = 0; i < n; i++) {
    var c = props.getProperty('GG:' + part + ':' + i);
    if (!c) throw new Error('묶음 조각이 비어 있음: ' + part + ' ' + i);
    a.push(c);
  }
  s = a.join('');
  try { if (s.length < 95000) cache.put(key, s, GG_TTL); } catch (e) {}
  return s;
}

/** 지금 쓰는 묶음의 화면 파일 하나. */
function ggHtml_(name) {
  var part = 'h:' + String(name);
  if (!/^h:[A-Za-z0-9_]+$/.test(part)) throw new Error('잘못된 파일 이름');
  return ggUnzip_(GG.from === 'store' ? ggStored_(GG.meta, part) : ggEmbedded_(part));
}
function ggTemplate_(name) { return HtmlService.createTemplate(ggHtml_(name)); }
function ggOutput_(name) { var t = ggHtml_(name); return { getContent: function () { return t; } }; }

function ggBoot_() {
  var meta = null;
  try {
    meta = ggActive_();
    if (meta) {
      (0, eval)(ggUnzip_(ggStored_(meta, 'server')));
      GG.version = meta.version; GG.from = 'store'; GG.meta = meta;
      return;
    }
  } catch (e) {
    GG.err = String(e && e.message || e).slice(0, 300);
    console.error('받아 둔 묶음을 쓰지 못해 처음 묶음으로 돌아갑니다: ' + GG.err);
  }
  meta = JSON.parse(ggUnzip_(ggEmbedded_('meta')));
  (0, eval)(ggUnzip_(ggEmbedded_('server')));
  GG.version = meta.version; GG.from = 'embedded'; GG.meta = meta;
}
var GG_T0 = Date.now();
try { ggBoot_(); GG.ms = Date.now() - GG_T0; } catch (e) { GG.err = '묶음을 읽지 못했습니다: ' + String(e && e.message || e).slice(0, 300); console.error(GG.err); }

// ───────── 고정 진입점 ─────────

function doGet(e) {
  if (typeof ggDoGet_ !== 'function') throw new Error(GG.err || '프로그램을 읽지 못했습니다.');
  // 문의·점검용: 지금 어떤 판이 돌고 있는지만 알려 준다(개인 정보 없음)
  if (e && e.parameter && e.parameter.__gg === '1') {
    return ContentService.createTextOutput(JSON.stringify({ version: GG.version, from: GG.from, shell: GG_SHELL, ms: GG.ms })).setMimeType(ContentService.MimeType.JSON);
  }
  return ggDoGet_(e);
}

function onOpen(e) {
  try {
    ggOnOpen_(e);
  } catch (err) {
    console.error('메뉴를 만들지 못함: ' + err);
    SpreadsheetApp.getUi().createMenu('글결 스튜디오')
      .addItem('⬆️ 업데이트 확인', 'ggMenuUpdate')
      .addItem('🧯 처음 프로그램으로 되돌리기', 'ggMenuRepair')
      .addToUi();
  }
}

/** 화면이 부르는 모든 요청이 지나가는 문. 묶음이 내놓은 이름만 통과시킨다. */
function gg(name, args) {
  name = String(name || '');
  if (name === 'ggUpdateInfo' || name === 'ggUpdate' || name === 'ggRollback') return globalThis[name].apply(null, args || []);
  if (/_$/.test(name) || !GG.meta || GG.meta.pub.indexOf(name) === -1 || typeof globalThis[name] !== 'function') {
    throw new Error('알 수 없는 요청입니다: ' + name.slice(0, 60));
  }
  return globalThis[name].apply(null, args || []);
}

function ggMenu_(i) {
  var name = GG.meta && GG.meta.menu && GG.meta.menu[i - 1];
  if (!name || typeof globalThis[name] !== 'function') throw new Error('메뉴를 찾지 못했습니다. 시트를 새로 고친 뒤 다시 눌러 주세요.');
  return globalThis[name]();
}
function ggMenu1() { return ggMenu_(1); }
function ggMenu2() { return ggMenu_(2); }
function ggMenu3() { return ggMenu_(3); }
function ggMenu4() { return ggMenu_(4); }
function ggMenu5() { return ggMenu_(5); }
function ggMenu6() { return ggMenu_(6); }
function ggMenu7() { return ggMenu_(7); }
function ggMenu8() { return ggMenu_(8); }
function ggMenu9() { return ggMenu_(9); }
function ggMenu10() { return ggMenu_(10); }
function ggMenu11() { return ggMenu_(11); }
function ggMenu12() { return ggMenu_(12); }
function ggMenu13() { return ggMenu_(13); }
function ggMenu14() { return ggMenu_(14); }
function ggMenu15() { return ggMenu_(15); }
function ggMenu16() { return ggMenu_(16); }
function ggMenu17() { return ggMenu_(17); }
function ggMenu18() { return ggMenu_(18); }
function ggMenu19() { return ggMenu_(19); }
function ggMenu20() { return ggMenu_(20); }

// ───────── 업데이트 ─────────

function ggFetch_(path) {
  var r = UrlFetchApp.fetch(GG_SRC + path, { muteHttpExceptions: true, followRedirects: true });
  if (r.getResponseCode() !== 200) { console.warn('받지 못함 ' + r.getResponseCode() + ' ' + path); throw new Error('새 프로그램을 받지 못했습니다. 인터넷 연결을 확인하고 잠시 뒤 다시 눌러 주세요.'); }
  return r.getContentText('UTF-8');
}

/** 가장 새 판 번호. 한 시간 동안 기억한다. */
function ggLatest_(fresh) {
  var cache = CacheService.getScriptCache(), v = fresh ? null : cache.get('gg:latest');
  if (!v) {
    var j = JSON.parse(ggFetch_('version.json'));
    v = String(j.gas || j.version || '');
    if (!GG_VER_RX.test(v)) throw new Error('받은 프로그램이 온전하지 않습니다.');
    cache.put('gg:latest', v, 3600);
  }
  return v;
}

function ggState_() {
  var s = { version: GG.version, shell: GG_SHELL, from: GG.from, prev: '', latest: '', newer: false, error: '' };
  if (GG.from === 'store') s.prev = (GG.meta.prev && GG.meta.prev !== GG.version) ? GG.meta.prev : JSON.parse(ggUnzip_(ggEmbedded_('meta'))).version;
  if (s.prev === s.version) s.prev = '';
  if (GG.err) s.error = GG.err;
  return s;
}

/** 대시보드가 묻는다: 지금 판과 새 판. */
function ggUpdateInfo(teacherToken) {
  if (!verifyTeacherToken_(teacherToken)) return { error: '교사 인증이 필요합니다.' };
  var s = ggState_();
  try { s.latest = ggLatest_(false); s.newer = ggVerNum_(s.latest) > ggVerNum_(s.version); } catch (e) { s.latest = ''; }
  return s;
}

/** 받아 둔 묶음을 지운다. 그러면 사본에 처음부터 있던 묶음을 쓴다. */
function ggClear_() {
  var props = PropertiesService.getDocumentProperties(), keys = props.getKeys();
  props.deleteProperty('GG_ACTIVE');
  CacheService.getScriptCache().put('gg:active', '-', GG_TTL);
  for (var i = 0; i < keys.length; i++) if (keys[i].indexOf('GG:') === 0) props.deleteProperty(keys[i]);
}

/** 정해진 판의 묶음을 받아 이 사본에 넣는다. */
function ggInstall_(version) {
  if (!GG_VER_RX.test(String(version))) throw new Error('받은 프로그램이 온전하지 않습니다.');
  var emb = JSON.parse(ggUnzip_(ggEmbedded_('meta')));
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('다른 업데이트가 진행 중입니다. 잠시 뒤 다시 눌러 주세요.');
  try {
    var prev = GG.version;
    if (version === emb.version) { ggClear_(); return { success: true, version: version, prev: '' }; }
    var b = JSON.parse(ggFetch_('gas/' + version + '.json'));
    if (b.version !== version) throw new Error('받은 프로그램이 온전하지 않습니다.');
    if ((b.minShell || 1) > GG_SHELL) throw new Error('이 버전은 새 사본에서만 쓸 수 있습니다. 설치 프로그램의 [처음 설정]으로 새 사본을 만들어 주세요.');
    if (!b.server || !b.html || !b.pub || !b.pub.length) throw new Error('받은 프로그램이 온전하지 않습니다.');
    try { new Function(ggUnzip_(b.server)); }                           // 실행하지 않고 문법만 본다
    catch (e2) { console.warn('문법 검사 실패: ' + e2); throw new Error('받은 프로그램이 온전하지 않습니다.'); }
    var parts = {}, data = {}, total = 0, names = Object.keys(b.html), list = [['server', b.server]];
    for (var i = 0; i < names.length; i++) {
      if (!/^[A-Za-z0-9_]+$/.test(names[i])) throw new Error('받은 프로그램이 온전하지 않습니다.');
      list.push(['h:' + names[i], b.html[names[i]]]);
    }
    for (var k = 0; k < list.length; k++) {
      var s = String(list[k][1]), n = Math.ceil(s.length / GG_CHUNK);
      if (!/^[A-Za-z0-9+\/=]+$/.test(s)) throw new Error('받은 프로그램이 온전하지 않습니다.');
      parts[list[k][0]] = n; total += s.length;
      for (var c = 0; c < n; c++) data['GG:' + list[k][0] + ':' + c] = s.substr(c * GG_CHUNK, GG_CHUNK);
    }
    if (total > GG_LIMIT) throw new Error('받은 프로그램이 너무 커서 넣지 못했습니다.');
    ggClear_();                                                          // 이 사이에는 처음 묶음으로 돈다
    var props = PropertiesService.getDocumentProperties(), keys = Object.keys(data), batch = {};
    for (var j = 0; j < keys.length; j++) {
      batch[keys[j]] = data[keys[j]];
      if ((j + 1) % 8 === 0 || j === keys.length - 1) { props.setProperties(batch, false); batch = {}; }
    }
    var meta = { version: version, minShell: b.minShell || 1, pub: b.pub, menu: b.menu || [], parts: parts, prev: prev, at: new Date().toISOString() };
    var text = JSON.stringify(meta);
    if (text.length > 8800) throw new Error('받은 프로그램이 너무 커서 넣지 못했습니다.');
    props.setProperty('GG_ACTIVE', text);
    CacheService.getScriptCache().put('gg:active', text, GG_TTL);
    return { success: true, version: version, prev: prev };
  } finally {
    lock.releaseLock();
  }
}

/** 대시보드의 [업데이트]. */
function ggUpdate(teacherToken) {
  if (!verifyTeacherToken_(teacherToken)) return { error: '교사 인증이 필요합니다.' };
  try {
    var latest = ggLatest_(true);
    if (ggVerNum_(latest) <= ggVerNum_(GG.version)) return { success: true, version: GG.version, same: true };
    return ggInstall_(latest);
  } catch (e) {
    return { error: String(e && e.message || e).slice(0, 300) };
  }
}

/** 대시보드의 [이전 버전으로 되돌리기]. */
function ggRollback(teacherToken) {
  if (!verifyTeacherToken_(teacherToken)) return { error: '교사 인증이 필요합니다.' };
  try {
    var prev = ggState_().prev;
    if (!prev) return { error: '되돌릴 이전 버전이 없습니다.' };
    return ggInstall_(prev);
  } catch (e) {
    return { error: String(e && e.message || e).slice(0, 300) };
  }
}

/** 시트 메뉴의 [업데이트 확인]. 시트를 고칠 수 있는 사람만 메뉴를 쓸 수 있다. */
function ggMenuUpdate() {
  var ui = SpreadsheetApp.getUi(), latest;
  try { latest = ggLatest_(true); } catch (e) { ui.alert(ggS_('새 버전을 확인하지 못했습니다'), ggErr_(e), ui.ButtonSet.OK); return; }
  if (ggVerNum_(latest) <= ggVerNum_(GG.version)) { ui.alert(ggS_('가장 새 버전입니다'), ggS_('지금 버전 {0}', GG.version), ui.ButtonSet.OK); return; }
  if (ui.alert(ggS_('새 버전이 있습니다'), ggS_('지금 버전 {0} → 새 버전 {1}', GG.version, latest) + '\n\n' + ggS_('지금 업데이트할까요? 과제와 학생 글은 그대로 남습니다.') + '\n' + ggS_('수업 중이 아닐 때 하는 것이 좋습니다.'), ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  try { ggInstall_(latest); ui.alert(ggS_('업데이트했습니다'), ggS_('버전 {0}', latest) + '\n\n' + ggS_('열려 있는 대시보드는 새로 고쳐 주세요.'), ui.ButtonSet.OK); }
  catch (e) { ui.alert(ggS_('업데이트하지 못했습니다'), ggErr_(e) + '\n\n' + ggS_('프로그램은 전과 같이 쓸 수 있습니다.'), ui.ButtonSet.OK); }
}

/** 시트 메뉴의 [처음 프로그램으로 되돌리기]. */
function ggMenuRepair() {
  var ui = SpreadsheetApp.getUi();
  if (ui.alert(ggS_('처음 프로그램으로 되돌릴까요?'), ggS_('받아 둔 업데이트를 지우고, 이 사본을 만들 때 들어 있던 프로그램으로 돌아갑니다.') + '\n' + ggS_('과제와 학생 글은 그대로 남습니다.'), ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  ggClear_();
  ui.alert(ggS_('되돌렸습니다'), ggS_('열려 있는 대시보드는 새로 고쳐 주세요.'), ui.ButtonSet.OK);
}
